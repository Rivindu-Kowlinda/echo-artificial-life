import { useSyncExternalStore } from "react";
import type {
  Snapshot,
  Command,
  Config,
  Checkpoint,
  Metric,
} from "../../shared/types";

export const backendURL = (
  import.meta.env.VITE_BACKEND_URL || "http://127.0.0.1:3001"
).replace(/\/$/, "");
type Connection = "connecting" | "connected" | "disconnected";
let snapshot: Snapshot | null = null;
let connection: Connection = "connecting";
let socket: WebSocket;
let retry: ReturnType<typeof setTimeout>;
let disposed = false;
let attempts = 0;
const subscribers = new Set<() => void>();
const connectionSubscribers = new Set<() => void>();
const pending = new Map<
  string,
  {
    resolve: (v: any) => void;
    reject: (e: Error) => void;
    timer: ReturnType<typeof setTimeout>;
    progress?: (v: number) => void;
  }
>();
const report = (error: unknown) =>
  window.dispatchEvent(
    new CustomEvent("echo-error", { detail: String(error) }),
  );
function setConnection(value: Connection) {
  connection = value;
  connectionSubscribers.forEach((f) => f());
}
function connect() {
  if (disposed) return;
  const url = new URL("/ws", backendURL);
  url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
  socket = new WebSocket(url);
  socket.onopen = () => {
    attempts = 0;
  };
  socket.onmessage = (event) => {
    const message = JSON.parse(event.data);
    if (message.type === "snapshot") {
      snapshot = message.snapshot;
      setConnection("connected");
      subscribers.forEach((f) => f());
      return;
    }
    const request = pending.get(message.id);
    if (!request) {
      if (message.type === "error") report(message.message);
      return;
    }
    if (message.type === "progress") {
      request.progress?.(message.progress);
      return;
    }
    clearTimeout(request.timer);
    pending.delete(message.id);
    if (message.type === "error") request.reject(new Error(message.message));
    else request.resolve(message.results ?? message.result);
  };
  socket.onclose = () => {
    setConnection("disconnected");
    snapshot = null;
    subscribers.forEach((f) => f());
    for (const request of pending.values()) {
      clearTimeout(request.timer);
      request.reject(
        new Error(
          "Backend disconnected. Reconnect before retrying the action.",
        ),
      );
    }
    pending.clear();
    if (!disposed)
      retry = setTimeout(connect, Math.min(5000, 500 * 2 ** attempts++));
  };
  socket.onerror = () => socket.close();
}
connect();
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    disposed = true;
    clearTimeout(retry);
    socket.close();
  });

function request<T>(
  message: object,
  progress?: (value: number) => void,
  timeout = 30_000,
) {
  const id = crypto.randomUUID();
  const promise = new Promise<T>((resolve, reject) => {
    if (socket.readyState !== WebSocket.OPEN) {
      reject(new Error("Backend is offline. Start npm run dev:backend."));
      return;
    }
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error("The backend request timed out."));
    }, timeout);
    pending.set(id, { resolve, reject, timer, progress });
    socket.send(JSON.stringify({ ...message, id }));
  });
  return { id, promise };
}
export const command = (value: Command) =>
  request<void>({ type: "command", command: value }).promise;
export const send = (value: Command) => {
  void command(value).catch(report);
};
export const useSimulation = () =>
  useSyncExternalStore(
    (f) => {
      subscribers.add(f);
      return () => subscribers.delete(f);
    },
    () => snapshot,
  );
export const useConnection = () =>
  useSyncExternalStore(
    (f) => {
      connectionSubscribers.add(f);
      return () => connectionSubscribers.delete(f);
    },
    () => connection,
  );
export const current = () => snapshot;

async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(backendURL + path, {
    ...options,
    headers: { "Content-Type": "application/json", ...options.headers },
    signal: AbortSignal.timeout(30_000),
  });
  const data = await response.json();
  if (!response.ok)
    throw new Error(data.error || `Backend returned ${response.status}.`);
  return data;
}
export const checkpoint = () => api<Checkpoint>("/api/checkpoint");
export const saveConfig = (config: Config) =>
  api<Config>("/api/config", { method: "PUT", body: JSON.stringify(config) });
export const loadConfig = () => api<Config>("/api/config");
export const saveLocalCheckpoint = () =>
  api("/api/checkpoints/latest", { method: "POST" });
export const loadLocalCheckpoint = () =>
  api<Checkpoint>("/api/checkpoints/latest");
export type ComparisonResult = {
  config: Config;
  metrics: Metric[];
  final: Metric;
  behaviours: Record<string, number>;
  extinct: boolean;
};
export function compareExperiments(
  a: Config,
  b: Config,
  seconds: number,
  progress: (value: number) => void,
) {
  const job = request<ComparisonResult[]>(
    { type: "comparison", a, b, seconds },
    progress,
    185_000,
  );
  return {
    promise: job.promise,
    cancel() {
      const request = pending.get(job.id);
      if (!request) return;
      clearTimeout(request.timer);
      pending.delete(job.id);
      request.reject(new Error("Comparison cancelled."));
      if (socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify({ type: "cancelComparison", id: job.id }));
    },
  };
}
export function download(
  data: unknown,
  name: string,
  type = "application/json",
) {
  const blob = new Blob(
    [typeof data === "string" ? data : JSON.stringify(data)],
    { type },
  );
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function formatTime(t: number) {
  return `${String(Math.floor(t / 3600)).padStart(2, "0")}:${String(Math.floor(t / 60) % 60).padStart(2, "0")}:${String(Math.floor(t) % 60).padStart(2, "0")}`;
}
export function fmt(n: number, d = 0) {
  return n.toLocaleString("en-GB", { maximumFractionDigits: d });
}
export const eid = (id: number) => `E-${String(id).padStart(3, "0")}`;
