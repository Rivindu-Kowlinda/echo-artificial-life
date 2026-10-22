import { useSyncExternalStore } from "react";
import type { Snapshot, Command, Config, Checkpoint } from "./engine/types";
let snapshot: Snapshot | null = null;
const subscribers = new Set<() => void>();
export const worker = new Worker(
  new URL("./engine/simulation.worker.ts", import.meta.url),
  { type: "module" },
);
let error = "";
let exportResolve: ((c: Checkpoint) => void) | null = null;
worker.onmessage = (e) => {
  if (e.data.type === "snapshot") {
    snapshot = e.data.snapshot;
    subscribers.forEach((f) => f());
  }
  if (e.data.type === "error") {
    error = e.data.message;
    window.dispatchEvent(new CustomEvent("echo-error", { detail: error }));
  }
  if (e.data.type === "checkpoint") {
    exportResolve?.(e.data.data);
    exportResolve = null;
  }
};
worker.onerror = (e) => {
  window.dispatchEvent(
    new CustomEvent("echo-error", {
      detail: `Simulation worker: ${e.message}`,
    }),
  );
};
export const send = (command: Command) => worker.postMessage(command);
export const useSimulation = () =>
  useSyncExternalStore(
    (f) => {
      subscribers.add(f);
      return () => subscribers.delete(f);
    },
    () => snapshot,
  );
export const current = () => snapshot;
export const checkpoint = () =>
  new Promise<Checkpoint>((resolve) => {
    exportResolve = resolve;
    send({ type: "export" });
  });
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
export function saveConfig(config: Config) {
  localStorage.setItem("echo-config", JSON.stringify({ version: 1, config }));
}
export function formatTime(t: number) {
  return `${String(Math.floor(t / 3600)).padStart(2, "0")}:${String(Math.floor(t / 60) % 60).padStart(2, "0")}:${String(Math.floor(t) % 60).padStart(2, "0")}`;
}
export function fmt(n: number, d = 0) {
  return n.toLocaleString("en-GB", { maximumFractionDigits: d });
}
export const eid = (id: number) => `E-${String(id).padStart(3, "0")}`;
