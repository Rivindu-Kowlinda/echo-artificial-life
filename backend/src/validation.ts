import { LAYERS, type Command, type Config } from "../../shared/types";
import { validateConfig } from "../../shared/scenarios";
import { validateCheckpoint } from "../../shared/persistence";

const liveKeys = new Set([
  "foodDensity",
  "foodRegeneration",
  "sensingRadius",
  "movementCost",
  "metabolicCost",
  "reproductionThreshold",
  "reproductionCost",
  "mutationProbability",
  "mutationMagnitude",
  "populationCap",
]);

export function validateCommand(input: unknown, config: Config): Command {
  if (!input || typeof input !== "object")
    throw new Error("Expected a command object.");
  const c = input as Record<string, unknown>;
  const integer = (v: unknown, max = Number.MAX_SAFE_INTEGER) =>
    typeof v === "number" && Number.isInteger(v) && v >= 0 && v <= max;
  switch (c.type) {
    case "pause":
      if (typeof c.value !== "boolean") throw new Error("Invalid pause value.");
      break;
    case "speed":
      if (
        typeof c.value !== "number" ||
        !Number.isFinite(c.value) ||
        c.value < 0.25 ||
        c.value > 8
      )
        throw new Error("Speed must be between 0.25 and 8.");
      break;
    case "select":
    case "compare":
      if (c.id !== null && !integer(c.id))
        throw new Error("Invalid organism ID.");
      break;
    case "reset":
      return { type: "reset", config: validateConfig(c.config) };
    case "restore":
      return { type: "restore", data: validateCheckpoint(c.data) };
    case "config": {
      if (!c.config || typeof c.config !== "object" || Array.isArray(c.config))
        throw new Error("Invalid configuration patch.");
      if (Object.keys(c.config).some((k) => !liveKeys.has(k)))
        throw new Error("These initial conditions require a restart.");
      const next = validateConfig({ ...config, ...c.config });
      return {
        type: "config",
        config: Object.fromEntries(
          Object.keys(c.config).map((k) => [k, next[k as keyof Config]]),
        ),
      };
    }
    case "spawn":
      if (c.role !== "forager" && c.role !== "hunter")
        throw new Error("Invalid species.");
      break;
    case "replay":
      if (!integer(c.index, 119)) throw new Error("Invalid replay frame.");
      break;
    case "surgery": {
      if (!integer(c.layer, 3) || (c.kind !== "weight" && c.kind !== "bias"))
        throw new Error("Invalid neural layer.");
      const l = c.layer as number;
      const size =
        c.kind === "weight" ? LAYERS[l] * LAYERS[l + 1] : LAYERS[l + 1];
      if (
        !integer(c.index, size - 1) ||
        typeof c.value !== "number" ||
        !Number.isFinite(c.value)
      )
        throw new Error("Invalid neural parameter.");
      break;
    }
    case "step":
    case "food":
    case "hazard":
    case "live":
    case "restoreBrain":
    case "export":
      break;
    default:
      throw new Error("Unknown command.");
  }
  return c as Command;
}
