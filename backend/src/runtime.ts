import { validateCommand } from "./validation";
import { Simulation } from "./engine/simulation";
import { type Snapshot, type Checkpoint } from "../../shared/types";
import { cloneBrain, infer } from "../../shared/neural";
import { validateCheckpoint } from "../../shared/persistence";
export function createRuntime(initial?: Checkpoint) {
  let sim = initial
      ? Simulation.restore(validateCheckpoint(initial))
      : new Simulation(),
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
  function snapshot() {
    const historical = replayIndex >= 0 ? history[replayIndex] : null;
    const s = historical
      ? structuredClone(historical)
      : sim.snapshot(comparisonId);
    s.paused = paused;
    s.speed = speed;
    s.replay = !!historical;
    s.history = history.map((s) => ({ tick: s.tick, time: s.time }));
    return s;
  }
  capture();
  function advance() {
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
  }
  function command(input: unknown) {
    const c = validateCommand(input, sim.config);
    if (
      replayIndex >= 0 &&
      !["replay", "live", "export", "pause", "speed"].includes(c.type)
    )
      throw new Error("Return to live mode before changing the world.");
    switch (c.type) {
      case "pause":
        paused = sim.archive.size >= 5000 ? true : c.value;
        break;
      case "speed":
        speed = Math.max(0.25, Math.min(8, c.value));
        break;
      case "step":
        if (sim.archive.size >= 5000)
          throw new Error("Archive limit reached; export and reset the world.");
        paused = true;
        sim.step();
        capture();
        break;
      case "select":
        if (c.id !== null && !sim.archive.has(c.id))
          throw new Error("Organism not found.");
        sim.selectedId = c.id;
        break;
      case "compare":
        if (c.id !== null && !sim.archive.has(c.id))
          throw new Error("Organism not found.");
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
        if (sim.food.length >= 5000) throw new Error("Resource limit reached.");
        for (let i = 0; i < 50; i++) sim.addFood();
        sim.log("change", "Intervention · 50 resources introduced");
        break;
      case "hazard":
        if (sim.hazards.length >= 100) throw new Error("Hazard limit reached.");
        sim.hazards.push({
          x: sim.rng.range(100, sim.config.worldSize - 100),
          y: sim.rng.range(100, sim.config.worldSize - 100),
          radius: 45,
        });
        sim.log("change", "Intervention · new hazard introduced");
        break;
      case "spawn":
        if (
          sim.archive.size >= 5000 ||
          sim.organisms.length >= sim.config.populationCap
        )
          throw new Error("Population limit reached.");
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
        return sim.checkpoint();
      case "restore":
        sim = Simulation.restore(validateCheckpoint(c.data));
        history = [];
        comparisonId = null;
        replayIndex = -1;
        paused = true;
        accumulator = 0;
        capture();
        break;
    }
  }
  return { advance, command, snapshot, checkpoint: () => sim.checkpoint() };
}
