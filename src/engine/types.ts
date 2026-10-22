export const LAYERS = [24, 32, 24, 16, 7];
export const INPUTS = [
  "Energy reserves",
  "Health",
  "Lifespan progress",
  "Food · forward",
  "Food · lateral",
  "Food proximity",
  "Food concentration",
  "Threat · forward",
  "Threat · lateral",
  "Threat proximity",
  "Neighbour · forward",
  "Neighbour · lateral",
  "Neighbour proximity",
  "Population density",
  "Movement speed",
  "Angular velocity",
  "Obstacle · forward",
  "Obstacle · lateral",
  "Obstacle proximity",
  "Temperature",
  "Season abundance",
  "Sensing trait",
  "Speed trait",
  "Ecological role",
];
export const OUTPUTS = [
  "Forward thrust",
  "Turning",
  "Locomotion effort",
  "Consume / attack",
  "Rest",
  "Social signal",
  "Reproduce",
];
export type Role = "forager" | "hunter";
export type Brain = { weights: number[][]; biases: number[][] };
export type Mutation = {
  layer: number;
  index: number;
  before: number;
  after: number;
  kind: "weight" | "bias";
};
export type Genes = {
  speed: number;
  sensing: number;
  size: number;
  lifespan: number;
  metabolism: number;
};
export type Organism = {
  id: number;
  name: string;
  role: Role;
  x: number;
  y: number;
  angle: number;
  speed: number;
  turn: number;
  energy: number;
  health: number;
  age: number;
  generation: number;
  parent: number | null;
  children: number[];
  genes: Genes;
  brain: Brain;
  activations: number[][];
  sensors: number[];
  outputs: number[];
  behaviour: string;
  alive: boolean;
  birth: number;
  death: number | null;
  deathCause: string | null;
  food: number;
  distance: number;
  encounters: number;
  escapes: number;
  kills: number;
  spent: number;
  gained: number;
  lastBirth: number;
  mutations: Mutation[];
  trail: [number, number][];
  signature: Record<string, number>;
  edited: boolean;
  inheritedEdit: boolean;
  originalBrain?: Brain;
  threatSeen: boolean;
  actionUntil: number;
};
export type OrganismView = Omit<
  Organism,
  "brain" | "originalBrain" | "activations" | "sensors" | "mutations"
>;
export type Food = { id: number; x: number; y: number; energy: number };
export type Zone = { x: number; y: number; radius: number };
export type Config = {
  seed: number;
  initialPopulation: number;
  hunterRatio: number;
  worldSize: number;
  foodDensity: number;
  foodRegeneration: number;
  hazardDensity: number;
  sensingRadius: number;
  movementCost: number;
  metabolicCost: number;
  reproductionThreshold: number;
  reproductionCost: number;
  mutationProbability: number;
  mutationMagnitude: number;
  genomeVariation: number;
  populationCap: number;
  scenario: string;
};
export const DEFAULT_CONFIG: Config = {
  seed: 48291,
  initialPopulation: 96,
  hunterRatio: 0.13,
  worldSize: 1600,
  foodDensity: 460,
  foodRegeneration: 12,
  hazardDensity: 3,
  sensingRadius: 190,
  movementCost: 0.007,
  metabolicCost: 0.34,
  reproductionThreshold: 125,
  reproductionCost: 55,
  mutationProbability: 0.045,
  mutationMagnitude: 0.22,
  genomeVariation: 0.16,
  populationCap: 260,
  scenario: "Genesis",
};
export type Trace = {
  sensors: number[];
  outputs: number[];
  activations: number[][];
  x: number;
  y: number;
  energy: number;
  speed: number;
  angle: number;
  brain: Brain;
};
export type SimEvent = {
  id: number;
  time: number;
  type:
    | "birth"
    | "death"
    | "feed"
    | "hunt"
    | "escape"
    | "threat"
    | "change"
    | "extinction"
    | "surgery";
  organism?: number;
  other?: number;
  message: string;
  trace?: Trace;
};
export type Metric = {
  time: number;
  population: number;
  foragers: number;
  hunters: number;
  births: number;
  deaths: number;
  energy: number;
  age: number;
  food: number;
  generation: number;
  fitness: number;
  diversity: number;
  distance: number;
  consumed: number;
  lifespan: number;
};
export type Snapshot = {
  tick: number;
  time: number;
  config: Config;
  organisms: OrganismView[];
  food: Food[];
  hazards: Zone[];
  obstacles: Zone[];
  events: SimEvent[];
  metrics: Metric[];
  selected: Organism | null;
  comparison: Organism | null;
  births: number;
  deaths: number;
  archived: {
    id: number;
    parent: number | null;
    children: number[];
    generation: number;
    role: Role;
    alive: boolean;
    age: number;
    food: number;
    mutations: number;
  }[];
  history: { tick: number; time: number }[];
  paused: boolean;
  speed: number;
  replay: boolean;
};
export type Command =
  | { type: "pause"; value: boolean }
  | { type: "speed"; value: number }
  | { type: "step" }
  | { type: "select"; id: number | null }
  | { type: "compare"; id: number | null }
  | { type: "reset"; config: Config }
  | { type: "config"; config: Partial<Config> }
  | { type: "food" }
  | { type: "hazard" }
  | { type: "spawn"; role: Role }
  | { type: "replay"; index: number }
  | { type: "live" }
  | {
      type: "surgery";
      layer: number;
      index: number;
      value: number;
      kind: "weight" | "bias";
    }
  | { type: "restoreBrain" }
  | { type: "export" }
  | { type: "restore"; data: Checkpoint };
export type Checkpoint = {
  version: 1;
  config: Config;
  tick: number;
  rngState: number;
  organisms: Organism[];
  archive: Organism[];
  food: Food[];
  hazards: Zone[];
  obstacles: Zone[];
  events: SimEvent[];
  metrics: Metric[];
  births: number;
  deaths: number;
  nextId: number;
  nextFood: number;
  eventId: number;
  foodBudget: number;
  selectedId: number | null;
};
