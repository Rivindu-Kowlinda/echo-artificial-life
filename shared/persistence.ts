import { LAYERS, type Checkpoint, type Organism } from "./types";
import { validateConfig } from "./scenarios";
export function validateCheckpoint(value: unknown): Checkpoint {
  if (!value || typeof value !== "object")
    throw new Error("Expected an ECHO checkpoint object.");
  const c = value as Checkpoint;
  if (c.version !== 1) throw new Error("Unsupported snapshot version.");
  const config = validateConfig(c.config);
  const allowed = new Set([
    "version",
    "config",
    "tick",
    "rngState",
    "organisms",
    "archive",
    "food",
    "hazards",
    "obstacles",
    "events",
    "metrics",
    "births",
    "deaths",
    "nextId",
    "nextFood",
    "eventId",
    "foodBudget",
    "selectedId",
  ]);
  if (Object.keys(c).some((key) => !allowed.has(key)))
    throw new Error("Unknown checkpoint field.");
  for (const key of [
    "tick",
    "rngState",
    "births",
    "deaths",
    "nextId",
    "nextFood",
    "eventId",
    "foodBudget",
  ] as const)
    if (!Number.isFinite(c[key]) || c[key] < 0)
      throw new Error(`Invalid snapshot ${key}.`);
  for (const key of [
    "organisms",
    "archive",
    "food",
    "hazards",
    "obstacles",
    "events",
    "metrics",
  ] as const)
    if (!Array.isArray(c[key])) throw new Error(`Missing snapshot ${key}.`);
  if (
    c.archive.length > 5000 ||
    c.food.length > 10000 ||
    c.metrics.length > 1800 ||
    c.events.length > 350 ||
    c.organisms.length > 500 ||
    c.hazards.length > 100 ||
    c.obstacles.length > 100
  )
    throw new Error("Snapshot exceeds supported memory limits.");
  const ids = new Set<number>();
  for (const o of c.archive) {
    if (!Number.isInteger(o.id) || ids.has(o.id))
      throw new Error("Duplicate or invalid organism ID.");
    ids.add(o.id);
    for (const key of [
      "x",
      "y",
      "angle",
      "speed",
      "turn",
      "energy",
      "health",
      "age",
      "generation",
      "birth",
      "food",
      "distance",
      "spent",
      "gained",
      "lastBirth",
      "encounters",
      "escapes",
      "kills",
      "actionUntil",
    ] as const)
      if (!Number.isFinite(o[key])) throw new Error(`Invalid organism ${key}.`);
    if (
      !["forager", "hunter"].includes(o.role) ||
      typeof o.alive !== "boolean" ||
      !o.genes ||
      [
        o.genes.speed,
        o.genes.sensing,
        o.genes.size,
        o.genes.lifespan,
        o.genes.metabolism,
      ].some((v) => !Number.isFinite(v) || v <= 0)
    )
      throw new Error("Invalid organism biology.");
    for (const kind of ["weights", "biases"] as const) {
      const layers = o.brain?.[kind];
      if (!Array.isArray(layers) || layers.length !== 4)
        throw new Error("Invalid neural layer count.");
      layers.forEach((a, l) => {
        if (
          a.length !==
            (kind === "weights" ? LAYERS[l] * LAYERS[l + 1] : LAYERS[l + 1]) ||
          !a.every(Number.isFinite)
        )
          throw new Error("Invalid neural parameters.");
      });
    }
    if (
      o.sensors?.length !== 24 ||
      o.outputs?.length !== 7 ||
      !o.sensors.every(Number.isFinite) ||
      !o.outputs.every(Number.isFinite) ||
      o.activations?.length !== 5 ||
      !o.activations.every(
        (a, l) => a.length === LAYERS[l] && a.every(Number.isFinite),
      ) ||
      !Array.isArray(o.children) ||
      !Array.isArray(o.trail) ||
      !Array.isArray(o.mutations) ||
      !o.signature
    )
      throw new Error("Invalid organism observations.");
  }
  for (const o of c.archive) {
    if (o.parent !== null && !ids.has(o.parent))
      throw new Error("Broken parent reference.");
    if (o.children.some((id) => !ids.has(id)))
      throw new Error("Broken offspring reference.");
  }
  const aliveIds = new Set(c.organisms.map((o) => o.id));
  if (
    aliveIds.size !== c.organisms.length ||
    c.organisms.some((o) => !ids.has(o.id)) ||
    c.archive.some((o) => o.alive !== aliveIds.has(o.id))
  )
    throw new Error("Inconsistent living population.");
  if (c.selectedId !== null && !ids.has(c.selectedId))
    throw new Error("Invalid selected organism.");
  for (const entity of [...c.food, ...c.obstacles, ...c.hazards])
    if (!Number.isFinite(entity.x) || !Number.isFinite(entity.y))
      throw new Error("Invalid world coordinates.");
  for (const zone of [...c.obstacles, ...c.hazards])
    if (!Number.isFinite(zone.radius) || zone.radius <= 0)
      throw new Error("Invalid zone radius.");
  for (const food of c.food)
    if (
      !Number.isFinite(food.energy) ||
      food.energy < 0 ||
      !Number.isInteger(food.id)
    )
      throw new Error("Invalid resource.");
  if (!Number.isInteger(c.tick) || c.nextId <= Math.max(0, ...ids))
    throw new Error("Invalid checkpoint counters.");
  return { ...c, config };
}
