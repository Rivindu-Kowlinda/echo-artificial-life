import {
  DEFAULT_CONFIG,
  type Config,
  type Organism,
  type Food,
  type Zone,
  type SimEvent,
  type Metric,
  type Snapshot,
  type Role,
  type Checkpoint,
  type Trace,
  type OrganismView,
} from "../../../shared/types";
import {
  Random,
  createBrain,
  infer,
  mutateBrain,
  cloneBrain,
} from "../../../shared/neural";
import { SpatialHash } from "./spatial";
export const DT = 1 / 20;
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);
const names = [
  "Aster",
  "Vela",
  "Iris",
  "Nova",
  "Lyra",
  "Orion",
  "Atlas",
  "Mira",
  "Sol",
  "Io",
  "Ceres",
  "Eos",
];
export class Simulation {
  config: Config;
  rng: Random;
  tick = 0;
  organisms: Organism[] = [];
  archive = new Map<number, Organism>();
  food: Food[] = [];
  hazards: Zone[] = [];
  obstacles: Zone[] = [];
  events: SimEvent[] = [];
  metrics: Metric[] = [];
  births = 0;
  deaths = 0;
  nextId = 1;
  nextFood = 1;
  eventId = 1;
  foodBudget = 0;
  selectedId: number | null = 1;
  constructor(config: Config = DEFAULT_CONFIG) {
    this.config = { ...config };
    this.rng = new Random(config.seed);
    const s = config.worldSize;
    this.obstacles = [
      { x: s * 0.34, y: s * 0.38, radius: 55 },
      { x: s * 0.67, y: s * 0.63, radius: 65 },
      { x: s * 0.75, y: s * 0.24, radius: 35 },
    ];
    for (let i = 0; i < config.hazardDensity; i++)
      this.hazards.push({
        x: this.rng.range(120, s - 120),
        y: this.rng.range(120, s - 120),
        radius: this.rng.range(28, 60),
      });
    for (let i = 0; i < config.foodDensity; i++) this.addFood();
    for (let i = 0; i < config.initialPopulation; i++)
      this.spawn(
        i < Math.round(config.initialPopulation * config.hunterRatio)
          ? "hunter"
          : "forager",
      );
    const safety = (o: Organism) =>
      Math.min(
        ...this.organisms
          .filter((n) => n.role === "hunter")
          .map((n) => distance(o, n)),
        ...this.hazards.map((z) => distance(o, z) - z.radius),
        1000,
      );
    this.selectedId =
      this.organisms
        .filter((o) => o.role === "forager")
        .sort((a, b) => safety(b) - safety(a))[0]?.id ?? 1;
    this.recordMetric();
    this.log(
      "change",
      `Genesis initialized · seed ${config.seed} · ${this.organisms.length} founders`,
    );
  }
  get time() {
    return this.tick * DT;
  }
  addFood(x?: number, y?: number) {
    const s = this.config.worldSize;
    for (let attempt = 0; attempt < 5; attempt++) {
      const p = {
        id: this.nextFood++,
        x: x ?? this.rng.range(15, s - 15),
        y: y ?? this.rng.range(15, s - 15),
        energy: 28,
      };
      if (!this.obstacles.some((z) => distance(z, p) < z.radius + 10)) {
        this.food.push(p);
        return;
      }
    }
  }
  spawn(role: Role, parent?: Organism) {
    if (
      this.organisms.length >= this.config.populationCap ||
      this.archive.size >= 5000
    )
      return null;
    const id = this.nextId++,
      s = this.config.worldSize;
    const mutation = parent
      ? mutateBrain(
          parent.brain,
          this.rng,
          this.config.mutationProbability,
          this.config.mutationMagnitude,
        )
      : null;
    const genes = parent
      ? (Object.fromEntries(
          Object.entries(parent.genes).map(([k, v]) => [
            k,
            v *
              (this.rng.next() < this.config.mutationProbability
                ? clamp(1 + this.rng.normal() * 0.06, 0.7, 1.3)
                : 1),
          ]),
        ) as Organism["genes"])
      : {
          speed: this.rng.range(0.85, 1.15),
          sensing: this.rng.range(0.85, 1.15),
          size: this.rng.range(0.85, 1.15),
          lifespan: this.rng.range(260, 420),
          metabolism: this.rng.range(0.9, 1.1),
        };
    const o: Organism = {
      id,
      name: `${names[(id - 1) % names.length]}-${String(id).padStart(3, "0")}`,
      role,
      x: parent
        ? clamp(parent.x + this.rng.range(-20, 20), 10, s - 10)
        : this.rng.range(50, s - 50),
      y: parent
        ? clamp(parent.y + this.rng.range(-20, 20), 10, s - 10)
        : this.rng.range(50, s - 50),
      angle: this.rng.range(-Math.PI, Math.PI),
      speed: 0,
      turn: 0,
      energy: parent ? 65 : this.rng.range(80, 125),
      health: 100,
      age: 0,
      generation: parent ? parent.generation + 1 : 0,
      parent: parent?.id ?? null,
      children: [],
      genes,
      brain:
        mutation?.brain ??
        createBrain(this.rng, role, this.config.genomeVariation),
      activations: [],
      sensors: Array(24).fill(0),
      outputs: Array(7).fill(0),
      behaviour: "Exploring",
      alive: true,
      birth: this.time,
      death: null,
      deathCause: null,
      food: 0,
      distance: 0,
      encounters: 0,
      escapes: 0,
      kills: 0,
      spent: 0,
      gained: 0,
      lastBirth: this.time,
      mutations: mutation?.mutations ?? [],
      trail: [],
      signature: {},
      edited: parent?.edited ?? false,
      inheritedEdit: parent?.edited ?? false,
      threatSeen: false,
      actionUntil: 0,
    };
    o.activations = infer(o.brain, o.sensors);
    o.outputs = o.activations[4];
    this.organisms.push(o);
    this.archive.set(id, o);
    if (parent) {
      parent.children.push(id);
      this.births++;
      this.log(
        "birth",
        `${parent.name} produced ${o.name} · ${o.mutations.length} parameter mutations`,
        o,
        parent.id,
      );
    }
    return o;
  }
  log(type: SimEvent["type"], message: string, o?: Organism, other?: number) {
    const e: SimEvent = {
      id: this.eventId++,
      time: this.time,
      type,
      message,
      organism: o?.id,
      other,
    };
    if (o) e.trace = this.trace(o);
    this.events.push(e);
    if (this.events.length > 350) this.events.shift();
  }
  trace(o: Organism): Trace {
    return {
      sensors: [...o.sensors],
      outputs: [...o.outputs],
      activations: o.activations.map((a) => [...a]),
      x: o.x,
      y: o.y,
      energy: o.energy,
      speed: o.speed,
      angle: o.angle,
      brain: cloneBrain(o.brain),
    };
  }
  sense(o: Organism, foods: Food[], neighbors: Organism[]) {
    const r = this.config.sensingRadius * o.genes.sensing,
      near = neighbors.filter((n) => n.id !== o.id && n.alive);
    const closest = <T extends { x: number; y: number }>(a: T[]) =>
      a.reduce<T | undefined>(
        (best, p) => (!best || distance(o, p) < distance(o, best) ? p : best),
        undefined,
      );
    const target =
      o.role === "hunter"
        ? closest(near.filter((n) => n.role === "forager"))
        : closest(foods);
    const threat =
      o.role === "forager"
        ? closest(near.filter((n) => n.role === "hunter"))
        : undefined;
    const neighbor = closest(near);
    const obstacle = closest(
      this.obstacles.filter((z) => distance(o, z) < r + z.radius),
    );
    const encode = (p: { x: number; y: number } | undefined) => {
      if (!p) return [0, 0, 0];
      const d = distance(o, p),
        a = Math.atan2(p.y - o.y, p.x - o.x) - o.angle,
        intensity = clamp(1 - d / r);
      return [Math.cos(a) * intensity, Math.sin(a) * intensity, intensity];
    };
    const f = encode(target),
      t = encode(threat),
      n = encode(neighbor),
      b = encode(obstacle);
    const season =
      this.config.scenario === "Adaptation Challenge"
        ? 0.6 + 0.4 * Math.cos(this.time / 25)
        : 1;
    o.sensors = [
      clamp(o.energy / 180),
      o.health / 100,
      clamp(o.age / o.genes.lifespan),
      ...f,
      clamp(foods.length / 20),
      ...t,
      ...n,
      clamp(near.length / 15),
      clamp(o.speed / 70),
      o.turn / 3,
      ...b,
      0.5,
      season,
      clamp(o.genes.sensing / 2),
      clamp(o.genes.speed / 2),
      o.role === "hunter" ? 1 : 0,
    ];
    const entered = !!threat && !o.threatSeen,
      left = !threat && o.threatSeen && o.health > 0;
    o.threatSeen = !!threat;
    return { target, threat, entered, left };
  }
  step() {
    this.tick++;
    const c = this.config,
      foodIndex = new SpatialHash<Food>(),
      organismIndex = new SpatialHash<Organism>();
    this.food.forEach((f) => foodIndex.insert(f));
    this.organisms.forEach((o) => organismIndex.insert(o));
    const eaten = new Set<number>();
    // Sensor/inference phase sees one consistent world, before any movement or interactions.
    for (const o of this.organisms) {
      if (!o.alive) continue;
      const r = c.sensingRadius * o.genes.sensing;
      const sensed = this.sense(
        o,
        foodIndex.query(o.x, o.y, r),
        organismIndex.query(o.x, o.y, r),
      );
      o.activations = infer(o.brain, o.sensors);
      o.outputs = o.activations[4];
      if (sensed.entered && sensed.threat) {
        o.encounters++;
        this.log(
          "threat",
          `${o.name} detected a hunter at ${distance(o, sensed.threat).toFixed(0)} units`,
          o,
          sensed.threat.id,
        );
      }
      if (sensed.left) {
        o.escapes++;
        this.log("escape", `${o.name} left hunter detection range`, o);
      }
    }
    for (const o of [...this.organisms]) {
      if (!o.alive) continue;
      o.age += DT;
      const a = o.outputs;
      o.turn = a[1] * 3;
      o.angle += o.turn * DT;
      const maxSpeed = (o.role === "hunter" ? 64 : 48) * o.genes.speed;
      const targetSpeed =
        a[0] * (0.25 + 0.75 * a[2]) * (1 - 0.85 * a[4]) * maxSpeed;
      o.speed += (targetSpeed - o.speed) * 0.2;
      const dx = Math.cos(o.angle) * o.speed * DT,
        dy = Math.sin(o.angle) * o.speed * DT;
      const ox = o.x,
        oy = o.y;
      o.x = clamp(o.x + dx, 8, c.worldSize - 8);
      o.y = clamp(o.y + dy, 8, c.worldSize - 8);
      // Boundaries and obstacle collisions are physical constraints, not steering decisions.
      if (o.x === 8 || o.x === c.worldSize - 8) o.angle = Math.PI - o.angle;
      if (o.y === 8 || o.y === c.worldSize - 8) o.angle = -o.angle;
      for (const z of this.obstacles) {
        const d = distance(o, z);
        if (d < z.radius + 7) {
          const ang = Math.atan2(o.y - z.y, o.x - z.x);
          o.x = z.x + Math.cos(ang) * (z.radius + 7);
          o.y = z.y + Math.sin(ang) * (z.radius + 7);
          o.speed *= 0.5;
        }
      }
      o.distance += Math.hypot(o.x - ox, o.y - oy);
      const cost =
        (c.metabolicCost *
          o.genes.metabolism *
          (o.role === "hunter" ? 1.35 : 1) +
          c.movementCost * o.speed) *
        DT;
      o.energy -= cost;
      o.spent += cost;
      for (const z of this.hazards)
        if (distance(o, z) < z.radius) o.health -= 8 * DT;
      let action =
        o.speed < 6
          ? "Resting"
          : o.sensors[9] > 0.05 && o.role === "forager"
            ? "Evading"
            : o.sensors[5] > 0.05
              ? o.role === "hunter"
                ? "Pursuing"
                : "Foraging"
              : "Exploring";
      if (a[3] > 0.5) {
        if (o.role === "forager") {
          const f = foodIndex.query(o.x, o.y, 14).find((f) => !eaten.has(f.id));
          if (f) {
            eaten.add(f.id);
            const gain = Math.min(f.energy, 180 - o.energy);
            o.energy += gain;
            o.gained += gain;
            o.food++;
            action = "Feeding";
            o.actionUntil = this.time + 1;
            this.log(
              "feed",
              `${o.name} consumed a resource · +${gain.toFixed(1)} energy`,
              o,
            );
          }
        } else {
          const prey = organismIndex
            .query(o.x, o.y, 17)
            .find((n) => n.role === "forager" && n.alive);
          if (prey) {
            prey.health -= 40 * DT;
            o.energy = Math.min(180, o.energy + 15 * DT);
            o.gained += 15 * DT;
            action = "Hunting";
            if (prey.health <= 0) {
              o.kills++;
              o.food++;
              o.energy = Math.min(180, o.energy + 35);
              o.gained += 35;
              this.log("hunt", `${o.name} hunted ${prey.name}`, o, prey.id);
              this.kill(prey, "Predation");
            }
          }
        }
      }
      if (o.energy > 100 && o.health < 100)
        o.health = Math.min(100, o.health + 0.8 * DT);
      if (
        o.energy >= c.reproductionThreshold &&
        o.age > 12 &&
        this.time - o.lastBirth > 18 &&
        a[6] > 0.5 &&
        this.organisms.length < c.populationCap
      ) {
        const child = this.spawn(o.role, o);
        if (child) {
          o.energy -= c.reproductionCost;
          o.spent += c.reproductionCost;
          o.lastBirth = this.time;
          action = "Reproducing";
          o.actionUntil = this.time + 1;
        }
      }
      if (
        o.actionUntil > this.time &&
        o.behaviour === "Feeding" &&
        action !== "Reproducing"
      )
        action = "Feeding";
      o.behaviour = action;
      o.signature[action] = (o.signature[action] ?? 0) + 1;
      if (this.tick % 4 === 0) {
        o.trail.push([o.x, o.y]);
        if (o.trail.length > 45) o.trail.shift();
      }
      if (o.energy <= 0) this.kill(o, "Energy depletion");
      else if (o.health <= 0) this.kill(o, "Hazard exposure");
      else if (o.age >= o.genes.lifespan) this.kill(o, "Lifespan reached");
    }
    this.organisms = this.organisms.filter((o) => o.alive);
    this.food = this.food.filter((f) => !eaten.has(f.id));
    const season =
      c.scenario === "Adaptation Challenge"
        ? 0.6 + 0.4 * Math.cos(this.time / 25)
        : 1;
    this.foodBudget += c.foodRegeneration * season * DT;
    while (this.foodBudget >= 1) {
      if (this.food.length < c.foodDensity) this.addFood();
      this.foodBudget--;
    }
    if (this.tick % 20 === 0) this.recordMetric();
    if (this.tick % 100 === 0) {
      for (const role of ["forager", "hunter"] as Role[]) {
        if (
          !this.organisms.some((o) => o.role === role) &&
          !this.events.some(
            (e) => e.type === "extinction" && e.message.startsWith(role),
          )
        )
          this.log(
            "extinction",
            `${role} population is extinct. Introduce founders to study recovery.`,
          );
      }
    }
  }
  kill(o: Organism, cause: string) {
    if (!o.alive) return;
    o.alive = false;
    o.death = this.time;
    o.deathCause = cause;
    o.behaviour = "Deceased";
    o.health = Math.max(0, o.health);
    o.energy = Math.max(0, o.energy);
    this.deaths++;
    this.log(
      "death",
      `${o.name} died · ${cause.toLowerCase()} · age ${o.age.toFixed(1)}s`,
      o,
    );
  }
  recordMetric() {
    const a = this.organisms,
      n = a.length,
      avg = (f: (o: Organism) => number) =>
        n ? a.reduce((s, o) => s + f(o), 0) / n : 0;
    const mean = avg((o) => o.genes.speed);
    const dead = [...this.archive.values()].filter((o) => !o.alive);
    this.metrics.push({
      time: this.time,
      population: n,
      foragers: a.filter((o) => o.role === "forager").length,
      hunters: a.filter((o) => o.role === "hunter").length,
      births: this.births,
      deaths: this.deaths,
      energy: avg((o) => o.energy),
      age: avg((o) => o.age),
      food: this.food.length,
      generation: Math.max(0, ...a.map((o) => o.generation)),
      fitness: avg((o) => (o.food / Math.max(1, o.age)) * 60),
      diversity: Math.sqrt(avg((o) => (o.genes.speed - mean) ** 2)),
      distance: avg((o) => o.distance),
      consumed: [...this.archive.values()].reduce((s, o) => s + o.food, 0),
      lifespan: dead.length
        ? dead.reduce((s, o) => s + o.age, 0) / dead.length
        : 0,
    });
    if (this.metrics.length > 1800) this.metrics.shift();
  }
  snapshot(comparisonId: number | null = null): Snapshot {
    const select = (id: number | null) =>
      id === null ? null : (this.archive.get(id) ?? null);
    return {
      tick: this.tick,
      time: this.time,
      config: { ...this.config },
      organisms: this.organisms.map(
        ({ brain, originalBrain, activations, sensors, mutations, ...o }) =>
          o as OrganismView,
      ),
      food: this.food,
      hazards: this.hazards,
      obstacles: this.obstacles,
      events: this.events.slice(-90),
      metrics: this.metrics,
      selected: select(this.selectedId),
      comparison: select(comparisonId),
      births: this.births,
      deaths: this.deaths,
      archived: [...this.archive.values()].map((o) => ({
        id: o.id,
        parent: o.parent,
        children: o.children,
        generation: o.generation,
        role: o.role,
        alive: o.alive,
        age: o.age,
        food: o.food,
        mutations: o.mutations.length,
      })),
      history: [],
      paused: false,
      speed: 1,
      replay: false,
    };
  }
  checkpoint(): Checkpoint {
    return structuredClone({
      version: 1,
      config: this.config,
      tick: this.tick,
      rngState: this.rng.state,
      organisms: this.organisms,
      archive: [...this.archive.values()],
      food: this.food,
      hazards: this.hazards,
      obstacles: this.obstacles,
      events: this.events,
      metrics: this.metrics,
      births: this.births,
      deaths: this.deaths,
      nextId: this.nextId,
      nextFood: this.nextFood,
      eventId: this.eventId,
      foodBudget: this.foodBudget,
      selectedId: this.selectedId,
    });
  }
  static restore(c: Checkpoint) {
    if (c.version !== 1) throw new Error("Unsupported ECHO snapshot version.");
    const s = Object.create(Simulation.prototype) as Simulation;
    Object.assign(s, structuredClone(c));
    s.rng = new Random(c.rngState);
    s.archive = new Map(c.archive.map((o) => [o.id, structuredClone(o)]));
    s.organisms = c.organisms.map((o) => s.archive.get(o.id)!);
    return s;
  }
}
