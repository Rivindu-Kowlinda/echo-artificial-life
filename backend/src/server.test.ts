import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WebSocket } from "ws";
import { startServer } from "./server";
import { DEFAULT_CONFIG } from "../../shared/types";

let directory: string;
let backend: Awaited<ReturnType<typeof startServer>>;
const sockets: WebSocket[] = [];
let nextId = 0;
const base = () => `http://127.0.0.1:${backend.port}`;
const get = async (path: string): Promise<any> =>
  (await fetch(base() + path)).json();
async function client() {
  const ws = new WebSocket(`ws://127.0.0.1:${backend.port}/ws`, {
    origin: "http://127.0.0.1:5187",
  });
  sockets.push(ws);
  const first = await new Promise<any>((resolve, reject) => {
    ws.once("message", (raw) => resolve(JSON.parse(raw.toString())));
    ws.once("error", reject);
  });
  return { ws, first };
}
function request(ws: WebSocket, content: object) {
  const id = String(++nextId);
  return new Promise<any>((resolve, reject) => {
    const timer = setTimeout(() => {
      ws.off("message", receive);
      reject(new Error("Timed out"));
    }, 10_000);
    const receive = (raw: Buffer) => {
      const message = JSON.parse(raw.toString());
      if (message.id !== id || message.type === "progress") return;
      clearTimeout(timer);
      ws.off("message", receive);
      resolve(message);
    };
    ws.on("message", receive);
    ws.send(JSON.stringify({ ...content, id }));
  });
}
const command = (ws: WebSocket, command: object) =>
  request(ws, { type: "command", command });
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "echo-server-test-"));
  backend = await startServer({ port: 0, dataDir: directory });
});
afterEach(async () => {
  sockets.splice(0).forEach((ws) => ws.terminate());
  await backend.close();
  await rm(directory, { recursive: true, force: true });
});

describe("independent simulation backend", () => {
  it("keeps advancing with no browser and reconnects clients to the same world", async () => {
    const { ws, first } = await client();
    const seed = first.snapshot.config.seed;
    ws.close();
    await vi.waitFor(async () =>
      expect((await get("/api/health")).clients).toBe(0),
    );
    const tick = (await get("/api/health")).tick;
    await vi.waitFor(async () =>
      expect((await get("/api/health")).tick).toBeGreaterThan(tick + 2),
    );
    const second = await client();
    expect(second.first.snapshot.config.seed).toBe(seed);
    expect(second.first.snapshot.tick).toBeGreaterThan(tick);
  });
  it("shares pause/step state and rejects invalid commands without corrupting the world", async () => {
    const { ws } = await client();
    await command(ws, { type: "pause", value: true });
    const tick = (await get("/api/health")).tick;
    await command(ws, { type: "step" });
    const second = await client();
    expect(second.first.snapshot.paused).toBe(true);
    expect(second.first.snapshot.tick).toBe(tick + 1);
    for (const invalid of [
      { type: "speed", value: null },
      { type: "pause", value: "no" },
      { type: "config", config: { worldSize: 900 } },
      { type: "select", id: 999999 },
      { type: "restore", data: {} },
      { type: "surgery", layer: 8, index: 0, kind: "weight", value: 1 },
    ])
      expect((await command(ws, invalid)).type).toBe("error");
    expect((await get("/api/health")).tick).toBe(tick + 1);
    expect((await command(ws, { type: "step" })).type).toBe("result");
  });
  it("persists settings and checkpoints on disk and restores the world across backend restarts", async () => {
    const { ws } = await client();
    await command(ws, { type: "pause", value: true });
    await command(ws, { type: "step" });
    const original = await get("/api/checkpoint");
    expect(
      (await fetch(base() + "/api/checkpoints/latest", { method: "POST" })).ok,
    ).toBe(true);
    const config = { ...DEFAULT_CONFIG, seed: 1234 };
    expect(
      (
        await fetch(base() + "/api/config", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(config),
        })
      ).ok,
    ).toBe(true);
    await command(ws, { type: "step" });
    const latest = await get("/api/checkpoint");
    await backend.close();
    backend = await startServer({ port: 0, dataDir: directory });
    expect(await get("/api/config")).toEqual(config);
    expect(await get("/api/checkpoints/latest")).toEqual(original);
    expect(await get("/api/checkpoint")).toEqual(latest);
    expect((await get("/api/health")).paused).toBe(true);
  });
  it("runs comparisons in a backend child process without replacing the live world", async () => {
    const { ws } = await client();
    await command(ws, { type: "pause", value: true });
    const original = await get("/api/checkpoint");
    const config = {
      ...DEFAULT_CONFIG,
      initialPopulation: 10,
      foodDensity: 20,
    };
    const result = await request(ws, {
      type: "comparison",
      a: config,
      b: { ...config, seed: 12 },
      seconds: 2,
    });
    expect(result.type).toBe("result");
    expect(result.results).toHaveLength(2);
    expect(result.results[0].final.time).toBe(2);
    expect(result.results[1].config.seed).toBe(12);
    expect(await get("/api/checkpoint")).toEqual(original);
  });
  it("rejects web requests from unrelated origins and malformed stored configurations", async () => {
    expect(
      (
        await fetch(base() + "/api/checkpoint", {
          headers: { Origin: "https://unrelated.example" },
        })
      ).status,
    ).toBe(403);
    expect(
      (
        await fetch(base() + "/api/config", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: '{"seed":-2}',
        })
      ).status,
    ).toBe(400);
    expect((await fetch(base() + "/api/config")).status).toBe(404);
  });
});
