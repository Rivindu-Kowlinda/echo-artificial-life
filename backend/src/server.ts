import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import { fork, type ChildProcess } from "node:child_process";
import { WebSocketServer, WebSocket } from "ws";
import { createRuntime } from "./runtime";
import { createStorage } from "./storage";
import { validateConfig } from "../../shared/scenarios";
import { validateCheckpoint } from "../../shared/persistence";

type Options = {
  port?: number;
  dataDir: string;
  origins?: string[];
  autosaveMs?: number;
};
export async function startServer(options: Options) {
  const storage = createStorage(options.dataDir);
  const saved = await storage.read("autosave");
  const runtime = createRuntime(saved ? validateCheckpoint(saved) : undefined);
  if (saved) runtime.command({ type: "pause", value: true });
  const origins = new Set(
    options.origins ?? ["http://127.0.0.1:5187", "http://localhost:5187"],
  );
  const jobs = new Set<ChildProcess>();
  let closing = false;
  const allowed = (req: IncomingMessage) => {
    const host = (req.headers.host ?? "").split(":")[0];
    return (
      ["127.0.0.1", "localhost"].includes(host) &&
      (!req.headers.origin || origins.has(req.headers.origin))
    );
  };
  function json(res: ServerResponse, status: number, body: unknown) {
    res.writeHead(status, {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    });
    res.end(JSON.stringify(body));
  }
  async function body(req: IncomingMessage) {
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 1024 * 1024) throw new Error("Request exceeds 1 MB.");
      chunks.push(chunk);
    }
    return JSON.parse(Buffer.concat(chunks).toString());
  }
  const server = createServer(async (req, res) => {
    if (!allowed(req))
      return json(res, 403, { error: "Origin is not allowed." });
    if (req.headers.origin) {
      res.setHeader("Access-Control-Allow-Origin", req.headers.origin);
      res.setHeader("Vary", "Origin");
    }
    if (req.method === "OPTIONS") {
      res.writeHead(204, {
        "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
      });
      return res.end();
    }
    const route = (req.url ?? "").split("?")[0];
    try {
      if (req.method === "GET" && route === "/api/health") {
        const s = runtime.snapshot();
        return json(res, 200, {
          status: "ok",
          service: "echo-backend",
          tick: s.tick,
          paused: s.paused,
          clients: wss.clients.size,
        });
      }
      if (req.method === "GET" && route === "/api/checkpoint")
        return json(res, 200, runtime.checkpoint());
      if (route === "/api/checkpoints/latest" && req.method === "POST") {
        await storage.write("checkpoint", runtime.checkpoint());
        return json(res, 200, { saved: true });
      }
      if (route === "/api/checkpoints/latest" && req.method === "GET") {
        const value = await storage.read("checkpoint");
        if (!value)
          return json(res, 404, {
            error: "No checkpoint has been saved on this backend yet.",
          });
        return json(res, 200, validateCheckpoint(value));
      }
      if (route === "/api/config" && req.method === "PUT") {
        const config = validateConfig(await body(req));
        await storage.write("configuration", config);
        return json(res, 200, config);
      }
      if (route === "/api/config" && req.method === "GET") {
        const value = await storage.read("configuration");
        if (!value)
          return json(res, 404, {
            error: "No configuration has been saved on this backend yet.",
          });
        return json(res, 200, validateConfig(value));
      }
      return json(res, 404, { error: "Unknown API route." });
    } catch (error) {
      json(res, 400, { error: String(error) });
    }
  });
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 128 * 1024 * 1024,
  });
  server.on("upgrade", (req, socket, head) => {
    if (!allowed(req) || req.url !== "/ws") {
      socket.end("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) =>
      wss.emit("connection", ws, req),
    );
  });
  const send = (ws: WebSocket, value: unknown) => {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(value));
  };
  function broadcast() {
    if (!wss.clients.size) return;
    const message = JSON.stringify({
      type: "snapshot",
      snapshot: runtime.snapshot(),
    });
    for (const ws of wss.clients) {
      // Slow renderers receive the next frame instead of an unbounded snapshot queue.
      if (
        ws.readyState === WebSocket.OPEN &&
        ws.bufferedAmount < 2 * 1024 * 1024
      )
        ws.send(message);
    }
  }
  wss.on("connection", (ws) => {
    let job: ChildProcess | undefined;
    send(ws, { type: "snapshot", snapshot: runtime.snapshot() });
    ws.on("error", () => ws.terminate());
    ws.on("close", () => job?.kill());
    ws.on("message", (raw) => {
      let id: string | undefined;
      try {
        const message = JSON.parse(raw.toString());
        if (typeof message.id !== "string" || message.id.length > 100)
          throw new Error("Request ID is required.");
        id = message.id;
        if (message.type === "cancelComparison") {
          job?.kill();
          return;
        }
        if (message.type === "comparison") {
          if (jobs.size >= 2)
            throw new Error(
              "Two comparisons are already running. Please wait.",
            );
          if (job)
            throw new Error(
              "A comparison is already running for this connection.",
            );
          const a = validateConfig(message.a),
            b = validateConfig(message.b);
          if (
            !Number.isInteger(message.seconds) ||
            message.seconds < 1 ||
            message.seconds > 180
          )
            throw new Error("Comparison duration must be 1–180 seconds.");
          const source = import.meta.url.endsWith(".ts");
          const child = fork(
            new URL(
              source ? "./comparison-process.ts" : "./comparison-process.js",
              import.meta.url,
            ),
            [],
            {
              execArgv: source ? ["--import", "tsx"] : [],
              stdio: ["ignore", "ignore", "inherit", "ipc"],
            },
          );
          job = child;
          jobs.add(child);
          let completed = false;
          const timeout = setTimeout(() => child.kill(), 180_000);
          child.on("message", (result: any) => {
            if (["result", "error"].includes(result.type)) completed = true;
            send(ws, { ...result, id });
          });
          child.on("error", (error) => {
            completed = true;
            send(ws, { type: "error", id, message: String(error) });
          });
          child.on("exit", () => {
            clearTimeout(timeout);
            jobs.delete(child);
            if (job === child) job = undefined;
            if (!completed)
              send(ws, {
                type: "error",
                id,
                message: "Comparison stopped before completion.",
              });
          });
          child.send({ a, b, seconds: message.seconds });
          return;
        }
        if (message.type !== "command")
          throw new Error("Unknown message type.");
        const result = runtime.command(message.command);
        send(ws, { type: "result", id, result });
        broadcast();
      } catch (error) {
        send(ws, { type: "error", id, message: String(error) });
      }
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(options.port ?? 3001, "127.0.0.1", () => {
      server.off("error", reject);
      resolve();
    });
  });
  const ticker = setInterval(() => runtime.advance(), 50);
  const stream = setInterval(broadcast, 100);
  let saving: Promise<void> | null = null;
  const save = () =>
    saving ??
    (saving = storage.write("autosave", runtime.checkpoint()).finally(() => {
      saving = null;
    }));
  const autosave = setInterval(() => {
    void save().catch((error) => console.error("Autosave failed:", error));
  }, options.autosaveMs ?? 30_000);
  const address = server.address();
  return {
    port: typeof address === "object" && address ? address.port : 3001,
    runtime,
    async close() {
      if (closing) return;
      closing = true;
      clearInterval(ticker);
      clearInterval(stream);
      clearInterval(autosave);
      for (const child of jobs) child.kill();
      for (const ws of wss.clients) ws.terminate();
      wss.close();
      await new Promise<void>((resolve) => server.close(() => resolve()));
      if (saving) await saving;
      await save();
    },
  };
}
