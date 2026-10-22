/// <reference lib="webworker" />
import { Simulation } from "./simulation";
import { DEFAULT_CONFIG, type Command, type Snapshot } from "./types";
import { cloneBrain, infer } from "./neural";
import { validateCheckpoint } from "./persistence";
let sim = new Simulation(),
  paused = false,
  speed = 1,
  comparisonId: number | null = null,
  replayIndex = -1,
  history: Snapshot[] = [],
  accumulator = 0;
function capture() {
  const s = structuredClone(sim.snapshot(comparisonId));
  s.metrics = s.metrics.slice(-240);
  s.events = s.events.slice(-15).map(({ trace, ...e }) => e);
  s.archived = [];
  s.history = [];
  history.push(s);
  if (history.length > 120) history.shift();
}
function emit() {
  const historical = replayIndex >= 0 ? history[replayIndex] : null;
  const s = historical
    ? structuredClone(historical)
    : sim.snapshot(comparisonId);
  s.paused = paused;
  s.speed = speed;
  s.replay = !!historical;
  s.history = history.map((s) => ({ tick: s.tick, time: s.time }));
  self.postMessage({ type: "snapshot", snapshot: s });
}
capture();
emit();
let pulses = 0;
setInterval(() => {
  if (!paused && replayIndex < 0) {
    accumulator += speed;
    while (accumulator >= 1) {
      sim.step();
      accumulator--;
      if (sim.archive.size >= 5000) {
        paused = true;
        accumulator = 0;
        sim.log(
          "change",
          "Archive limit reached: 5,000 life histories. Export this world and begin a new experiment.",
        );
        break;
      }
      if (sim.tick % 20 === 0) capture();
    }
  }
  if (++pulses % 2 === 0) emit();
}, 50);
self.onmessage = (e: MessageEvent<Command>) => {
  try {
    const c = e.data;
    if (
      replayIndex >= 0 &&
      !["replay", "live", "export", "pause", "speed"].includes(c.type)
    )
      return;
    switch (c.type) {
      case "pause":
        paused = sim.archive.size >= 5000 ? true : c.value;
        break;
      case "speed":
        speed = Math.max(0.25, Math.min(8, c.value));
        break;
      case "step":
        paused = true;
        sim.step();
        capture();
        break;
      case "select":
        sim.selectedId = c.id;
        break;
      case "compare":
        comparisonId = c.id;
        break;
      case "reset":
        sim = new Simulation(c.config);
        comparisonId = null;
        history = [];
        replayIndex = -1;
        accumulator = 0;
        paused = false;
        capture();
        break;
      case "config":
        sim.config = { ...sim.config, ...c.config };
        sim.log("change", "Live environment parameters updated");
        break;
      case "food":
        for (let i = 0; i < 50; i++) sim.addFood();
        sim.log("change", "Intervention · 50 resources introduced");
        break;
      case "hazard":
        sim.hazards.push({
          x: sim.rng.range(100, sim.config.worldSize - 100),
          y: sim.rng.range(100, sim.config.worldSize - 100),
          radius: 45,
        });
        sim.log("change", "Intervention · new hazard introduced");
        break;
      case "spawn":
        sim.spawn(c.role);
        sim.log("change", `Intervention · ${c.role} founder introduced`);
        break;
      case "replay":
        paused = true;
        replayIndex = Math.max(0, Math.min(history.length - 1, c.index));
        break;
      case "live":
        replayIndex = -1;
        break;
      case "surgery": {
        const o = sim.archive.get(sim.selectedId ?? -1);
        if (o?.alive && Number.isFinite(c.value)) {
          o.originalBrain ??= cloneBrain(o.brain);
          const a = c.kind === "weight" ? o.brain.weights : o.brain.biases;
          if (a[c.layer]?.[c.index] !== undefined) {
            a[c.layer][c.index] = Math.max(-8, Math.min(8, c.value));
            o.edited = true;
            o.activations = infer(o.brain, o.sensors);
            o.outputs = o.activations[4];
            sim.log(
              "surgery",
              `Manual ${c.kind} edit · ${o.name} marked as an experimental variant`,
              o,
            );
          }
        }
        break;
      }
      case "restoreBrain": {
        const o = sim.archive.get(sim.selectedId ?? -1);
        if (o?.alive && o.originalBrain) {
          o.brain = cloneBrain(o.originalBrain);
          o.edited = o.inheritedEdit ?? false;
          o.activations = infer(o.brain, o.sensors);
          o.outputs = o.activations[4];
          sim.log(
            "surgery",
            `Restored ${o.name}'s parameters before surgery`,
            o,
          );
        }
        break;
      }
      case "export":
        self.postMessage({ type: "checkpoint", data: sim.checkpoint() });
        break;
      case "restore":
        sim = Simulation.restore(validateCheckpoint(c.data));
        history = [];
        comparisonId = null;
        replayIndex = -1;
        paused = true;
        capture();
        break;
    }
    emit();
  } catch (error) {
    self.postMessage({ type: "error", message: String(error) });
  }
};
