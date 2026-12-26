import { describe, it, expect } from "vitest";
import { Simulation, DT } from "./simulation";
import {
  Random,
  createBrain,
  infer,
  mutateBrain,
  parameterCount,
} from "../../../shared/neural";
import { DEFAULT_CONFIG, LAYERS } from "../../../shared/types";
import { validateConfig, scenarioConfig } from "../../../shared/scenarios";
const config = {
  ...DEFAULT_CONFIG,
  initialPopulation: 20,
  foodDensity: 90,
  worldSize: 800,
  hazardDensity: 1,
};
const advance = (s: Simulation, n: number) => {
  for (let i = 0; i < n; i++) s.step();
};
describe("deterministic artificial life", () => {
  it("produces identical complete states from the same seed and configuration", () => {
    const a = new Simulation(config),
      b = new Simulation(config);
    advance(a, 240);
    advance(b, 240);
    expect(a.checkpoint()).toEqual(b.checkpoint());
  });
  it("changes initial states for different seeds", () => {
    expect(new Simulation(config).organisms[0].brain).not.toEqual(
      new Simulation({ ...config, seed: config.seed + 1 }).organisms[0].brain,
    );
  });
  it("restores a checkpoint and continues with identical random state, lineage, and physics", () => {
    const a = new Simulation(config);
    advance(a, 140);
    const saved = a.checkpoint(),
      b = Simulation.restore(saved);
    advance(a, 180);
    advance(b, 180);
    expect(b.checkpoint()).toEqual(a.checkpoint());
    expect(saved.tick).toBe(140);
  });
  it("reports counts and metrics from the actual population", () => {
    const s = new Simulation(config);
    advance(s, 100);
    const m = s.metrics.at(-1)!;
    expect(m.population).toBe(s.organisms.length);
    expect(m.foragers + m.hunters).toBe(m.population);
    expect(m.food).toBe(s.food.length);
    expect(m.energy).toBeCloseTo(
      s.organisms.reduce((a, o) => a + o.energy, 0) / s.organisms.length,
      10,
    );
  });
  it("preserves a deceased selected organism for inspection", () => {
    const s = new Simulation(config),
      o = s.organisms[0];
    s.selectedId = o.id;
    s.kill(o, "Test death");
    s.step();
    expect(s.organisms.find((a) => a.id === o.id)).toBeUndefined();
    expect(s.snapshot().selected?.alive).toBe(false);
    expect(s.snapshot().selected?.id).toBe(o.id);
  });
  it("senses exact food directions and distance without decorative inputs", () => {
    const s = new Simulation({
      ...config,
      initialPopulation: 1,
      hunterRatio: 0,
    });
    const o = s.organisms[0];
    o.x = 200;
    o.y = 200;
    o.angle = 0;
    const r = s.config.sensingRadius * o.genes.sensing;
    s.sense(o, [{ id: 1, x: 200 + r / 2, y: 200, energy: 20 }], []);
    expect(o.sensors.length).toBe(24);
    expect(o.sensors[3]).toBeCloseTo(0.5);
    expect(o.sensors[4]).toBeCloseTo(0);
    expect(o.sensors[5]).toBeCloseTo(0.5);
    expect(o.sensors[9]).toBe(0);
  });
  it("makes neural thrust and turning change physical action", () => {
    const a = new Simulation({
        ...config,
        initialPopulation: 1,
        hunterRatio: 0,
        hazardDensity: 0,
      }),
      b = Simulation.restore(a.checkpoint());
    for (const s of [a, b]) {
      const o = s.organisms[0];
      o.x = 200;
      o.y = 200;
      o.angle = 0;
      o.brain.weights.forEach((w) => w.fill(0));
      o.brain.biases.forEach((w) => w.fill(0));
      o.brain.biases[3][4] = -10;
    }
    a.organisms[0].brain.biases[3][0] = 8;
    b.organisms[0].brain.biases[3][0] = -8;
    a.organisms[0].brain.biases[3][1] = 0.8;
    advance(a, 10);
    advance(b, 10);
    expect(a.organisms[0].distance).toBeGreaterThan(
      b.organisms[0].distance * 100,
    );
    expect(a.organisms[0].angle).toBeGreaterThan(b.organisms[0].angle);
  });
  it("consumes energy through metabolism and movement and replenishes it only on interaction", () => {
    const s = new Simulation({
      ...config,
      initialPopulation: 1,
      hunterRatio: 0,
      hazardDensity: 0,
      foodDensity: 0,
      foodRegeneration: 0,
    });
    const o = s.organisms[0],
      before = o.energy;
    s.step();
    expect(o.energy).toBeLessThan(before);
    s.food = [{ id: 999, x: o.x, y: o.y, energy: 28 }];
    s.step();
    expect(o.food).toBe(1);
    expect(o.gained).toBe(28);
    expect(o.energy).toBeGreaterThan(before);
    expect(s.food).toHaveLength(0);
  });
  it("enforces death from starvation, health depletion, and lifespan", () => {
    for (const cause of ["starvation", "health", "age"]) {
      const s = new Simulation({
        ...config,
        initialPopulation: 1,
        hunterRatio: 0,
        foodDensity: 0,
        foodRegeneration: 0,
      });
      const o = s.organisms[0];
      if (cause === "starvation") o.energy = 0.0001;
      if (cause === "health") o.health = -1;
      if (cause === "age") o.age = o.genes.lifespan;
      s.step();
      expect(o.alive).toBe(false);
      expect(s.deaths).toBe(1);
      expect(s.organisms.length).toBe(0);
    }
  });
  it("gates reproduction and keeps parent-child lineage consistent", () => {
    const s = new Simulation({
      ...config,
      initialPopulation: 1,
      hunterRatio: 0,
      mutationProbability: 0,
    });
    const p = s.organisms[0];
    p.age = 30;
    p.energy = 170;
    p.lastBirth = -30;
    s.step();
    expect(p.children.length).toBe(1);
    const child = s.archive.get(p.children[0])!;
    expect(child.parent).toBe(p.id);
    expect(child.generation).toBe(p.generation + 1);
    expect(child.brain).toEqual(p.brain);
    expect(child.brain.weights[0]).not.toBe(p.brain.weights[0]);
    expect(s.births).toBe(1);
    expect(p.energy).toBeLessThan(170 - s.config.reproductionCost);
  });
  it("keeps archived snapshots immutable and selected IDs synchronized across snapshots", () => {
    const s = new Simulation(config);
    s.selectedId = s.organisms[3].id;
    const record = structuredClone(s.snapshot()),
      pos = record.selected!.x;
    advance(s, 20);
    expect(record.selected!.x).toBe(pos);
    expect(s.snapshot().selected?.id).toBe(record.selected?.id);
    expect(record.tick).toBe(0);
  });
  it("records exact inference activations for every observed action trace", () => {
    const s = new Simulation({
      ...config,
      initialPopulation: 30,
      sensingRadius: 400,
    });
    advance(s, 180);
    const traces = s.events.filter((e) => e.trace);
    expect(traces.length).toBeGreaterThan(0);
    for (const event of traces) {
      const t = event.trace!;
      expect(t.activations).toEqual(infer(t.brain, t.sensors));
      expect(t.outputs).toEqual(t.activations[4]);
    }
  });
});
describe("neural mathematics and inheritance", () => {
  it("implements a real dense feedforward pass with documented activation ranges", () => {
    const brain = createBrain(new Random(1), "forager", 0);
    brain.weights.forEach((w) => w.fill(0));
    brain.biases.forEach((w) => w.fill(0));
    brain.biases[0][0] = 1;
    brain.weights[1][0] = 2;
    const a = infer(brain, Array(24).fill(0));
    expect(a.map((a) => a.length)).toEqual(LAYERS);
    expect(a[1][0]).toBe(Math.tanh(1));
    expect(a[2][0]).toBe(Math.tanh(2 * Math.tanh(1)));
    expect(a[4]).toEqual([0.5, 0, 0.5, 0.5, 0.5, 0.5, 0.5]);
    expect(parameterCount()).toBe(2111);
  });
  it("rejects mismatched input vectors", () => {
    expect(() =>
      infer(createBrain(new Random(2), "forager", 0.1), [0, 1]),
    ).toThrow("24");
  });
  it("copies every inherited parameter exactly with zero mutation probability", () => {
    const parent = createBrain(new Random(7), "hunter", 0.2),
      result = mutateBrain(parent, new Random(3), 0, 0.5);
    expect(result.brain).toEqual(parent);
    expect(result.mutations).toHaveLength(0);
  });
  it("records every actual weight and bias change with probability one", () => {
    const parent = createBrain(new Random(7), "hunter", 0.2),
      result = mutateBrain(parent, new Random(3), 1, 0.5);
    expect(result.mutations).toHaveLength(2111);
    for (const m of result.mutations) {
      const a = m.kind === "weight" ? "weights" : "biases";
      expect(parent[a][m.layer][m.index]).toBe(m.before);
      expect(result.brain[a][m.layer][m.index]).toBe(m.after);
    }
    expect(parent).not.toEqual(result.brain);
  });
  it("validates imported configuration ranges and preserves scenario seeds", () => {
    expect(() => validateConfig({ ...config, worldSize: -1 })).toThrow();
    expect(() =>
      validateConfig({ ...config, mutationProbability: NaN }),
    ).toThrow();
    expect(scenarioConfig("The Garden", 45).seed).toBe(45);
  });
});

describe("safe persistence and zero-magnitude mutation", () => {
  it("does not report unchanged parameters as mutations", () => {
    const b = createBrain(new Random(3), "forager", 0.2);
    const r = mutateBrain(b, new Random(4), 1, 0);
    expect(r.brain).toEqual(b);
    expect(r.mutations).toHaveLength(0);
  });
  it("validates complete checkpoints and rejects corrupt networks or lineage", async () => {
    const { validateCheckpoint } = await import("../../../shared/persistence");
    const s = new Simulation(config);
    advance(s, 30);
    expect(validateCheckpoint(s.checkpoint()).tick).toBe(30);
    const corrupt = s.checkpoint();
    corrupt.archive[0].brain.biases[0] = [NaN];
    expect(() => validateCheckpoint(corrupt)).toThrow();
    const lineage = s.checkpoint();
    lineage.archive[0].parent = 99999;
    expect(() => validateCheckpoint(lineage)).toThrow();
  });
});

// A checkpoint is a network payload now; it must never overwrite engine methods.
it("rejects checkpoint fields that would override engine behaviour", async () => {
  const { validateCheckpoint } = await import("../../../shared/persistence");
  const saved = new Simulation(config).checkpoint();
  expect(() => validateCheckpoint({ ...saved, step: null })).toThrow(
    "Unknown checkpoint field",
  );
  const broken = structuredClone(saved);
  broken.archive[0].genes = {} as (typeof broken.archive)[number]["genes"];
  expect(() => validateCheckpoint(broken)).toThrow("Invalid organism biology");
});
