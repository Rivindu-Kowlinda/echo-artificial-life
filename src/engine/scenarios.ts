import { DEFAULT_CONFIG, type Config } from "./types";
export const SCENARIOS: {
  name: string;
  subtitle: string;
  description: string;
  icon: string;
  config: Partial<Config>;
}[] = [
  {
    name: "Genesis",
    subtitle: "A balanced beginning",
    description:
      "A resource-rich biosphere with moderate predator pressure. Watch the first generations take shape.",
    icon: "◎",
    config: {},
  },
  {
    name: "The Hunger Experiment",
    subtitle: "Survival under scarcity",
    description:
      "Fewer resources and slower regeneration put energy efficiency under pressure.",
    icon: "◌",
    config: { foodDensity: 120, foodRegeneration: 3 },
  },
  {
    name: "Predator's World",
    subtitle: "The cost of an encounter",
    description:
      "A larger hunter population tests forager avoidance and predator sustainability.",
    icon: "△",
    config: { hunterRatio: 0.35, initialPopulation: 120 },
  },
  {
    name: "Mutation Storm",
    subtitle: "Explore the adjacent possible",
    description:
      "Increased parameter mutations create more variable inherited networks.",
    icon: "✳",
    config: {
      mutationProbability: 0.2,
      mutationMagnitude: 0.6,
      genomeVariation: 0.4,
    },
  },
  {
    name: "Population Collapse",
    subtitle: "A fragile equilibrium",
    description:
      "A crowded world with few resources and extra hazards. Extinction is possible.",
    icon: "◈",
    config: {
      initialPopulation: 160,
      foodDensity: 80,
      foodRegeneration: 1.5,
      hazardDensity: 6,
    },
  },
  {
    name: "The Garden",
    subtitle: "Space to flourish",
    description:
      "Abundant resources, gentle metabolism, and fewer predators favour reproduction.",
    icon: "❋",
    config: {
      foodDensity: 700,
      foodRegeneration: 24,
      hunterRatio: 0.04,
      metabolicCost: 0.2,
      hazardDensity: 0,
    },
  },
  {
    name: "Adaptation Challenge",
    subtitle: "Nothing stays constant",
    description:
      "Resource regeneration follows a 157-second seasonal cycle, adding changing selection pressure.",
    icon: "◐",
    config: { foodRegeneration: 18, foodDensity: 350 },
  },
  {
    name: "Emergence Lab",
    subtitle: "Observe without assumptions",
    description:
      "A larger biosphere and varied founders for longer observation of population patterns.",
    icon: "⌘",
    config: {
      worldSize: 2000,
      initialPopulation: 150,
      populationCap: 350,
      genomeVariation: 0.3,
      foodDensity: 650,
    },
  },
];
export const scenarioConfig = (
  name: string,
  seed: number = DEFAULT_CONFIG.seed,
): Config => ({
  ...DEFAULT_CONFIG,
  ...SCENARIOS.find((s) => s.name === name)?.config,
  seed,
  scenario: name,
});
export function validateConfig(input: unknown): Config {
  if (!input || typeof input !== "object")
    throw new Error("Configuration must be an object.");
  const c = { ...DEFAULT_CONFIG, ...input };
  const ranges: Partial<Record<keyof Config, [number, number]>> = {
    seed: [0, 4294967295],
    initialPopulation: [1, 350],
    hunterRatio: [0, 1],
    worldSize: [600, 4000],
    foodDensity: [0, 1500],
    foodRegeneration: [0, 50],
    hazardDensity: [0, 15],
    sensingRadius: [40, 400],
    movementCost: [0, 0.1],
    metabolicCost: [0, 3],
    reproductionThreshold: [70, 180],
    reproductionCost: [20, 100],
    mutationProbability: [0, 1],
    mutationMagnitude: [0, 2],
    genomeVariation: [0, 1],
    populationCap: [10, 500],
  };
  for (const [key, [min, max]] of Object.entries(ranges)) {
    const n = c[key as keyof Config];
    if (typeof n !== "number" || !Number.isFinite(n) || n < min || n > max)
      throw new Error(`Invalid ${key}: expected ${min}–${max}.`);
  }
  if (typeof c.scenario !== "string") throw new Error("Invalid scenario.");
  for (const key of [
    "seed",
    "initialPopulation",
    "worldSize",
    "foodDensity",
    "hazardDensity",
    "populationCap",
  ] as const)
    if (!Number.isInteger(c[key]))
      throw new Error(`${key} must be an integer.`);
  return c;
}
