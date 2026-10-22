import { LAYERS, type Brain, type Mutation, type Role } from "./types";
export class Random {
  constructor(public state: number) {}
  next() {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    this.state >>>= 0;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number) {
    return a + (b - a) * this.next();
  }
  normal() {
    return (
      Math.sqrt(-2 * Math.log(Math.max(1e-10, this.next()))) *
      Math.cos(2 * Math.PI * this.next())
    );
  }
}
export const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
export const cloneBrain = (b: Brain): Brain => ({
  weights: b.weights.map((w) => [...w]),
  biases: b.biases.map((w) => [...w]),
});
export function infer(brain: Brain, inputs: number[]): number[][] {
  if (inputs.length !== LAYERS[0])
    throw new Error("ECHO expects exactly 24 sensory inputs.");
  const activations = [inputs.slice()];
  for (let l = 0; l < LAYERS.length - 1; l++) {
    const prev = activations[l],
      n = LAYERS[l + 1],
      m = LAYERS[l],
      a = new Array<number>(n);
    for (let j = 0; j < n; j++) {
      let sum = brain.biases[l][j];
      for (let i = 0; i < m; i++) sum += prev[i] * brain.weights[l][j * m + i];
      a[j] = l === 3 && j !== 1 ? sigmoid(sum) : Math.tanh(sum);
    }
    activations.push(a);
  }
  return activations;
}
// A disclosed sensor-seeking prior gives founders viable starting behaviour.
// All actions still come exclusively from dense neural inference; descendants inherit it.
export function createBrain(rng: Random, role: Role, variation: number): Brain {
  const b: Brain = { weights: [], biases: [] };
  for (let l = 0; l < 4; l++) {
    b.weights.push(
      Array.from(
        { length: LAYERS[l] * LAYERS[l + 1] },
        () => rng.normal() * variation * 0.25,
      ),
    );
    b.biases.push(
      Array.from(
        { length: LAYERS[l + 1] },
        () => rng.normal() * variation * 0.1,
      ),
    );
    if (l < 3)
      for (let i = 0; i < Math.min(LAYERS[l], LAYERS[l + 1]); i++)
        b.weights[l][i * LAYERS[l] + i] += 1.7;
  }
  const w = (out: number, input: number, value: number) =>
    (b.weights[3][out * 16 + input] = value);
  w(0, 5, 1);
  b.biases[3][0] = 1.6;
  w(1, 4, 3.6);
  w(1, 8, role === "forager" ? -3.8 : 0);
  b.biases[3][1] = rng.range(-0.12, 0.12);
  w(2, 9, 1.8);
  b.biases[3][2] = 0.5;
  b.biases[3][3] = 2.6;
  b.biases[3][4] = -4;
  w(4, 0, 0.3);
  w(5, 12, 1.5);
  w(6, 0, 2);
  b.biases[3][6] = 0.2;
  // Obstacle lateral input enters the turn pathway before the 16-neuron bottleneck.
  b.weights[1][4 * 32 + 17] = -1.8;
  return b;
}
export function mutateBrain(
  parent: Brain,
  rng: Random,
  probability: number,
  magnitude: number,
): { brain: Brain; mutations: Mutation[] } {
  const brain = cloneBrain(parent),
    mutations: Mutation[] = [];
  for (const kind of ["weight", "bias"] as const) {
    const arrays = kind === "weight" ? brain.weights : brain.biases;
    arrays.forEach((a, layer) =>
      a.forEach((before, index) => {
        if (rng.next() < probability) {
          const after = Math.max(
            -8,
            Math.min(8, before + rng.normal() * magnitude),
          );
          a[index] = after;
          if (after !== before)
            mutations.push({ layer, index, before, after, kind });
        }
      }),
    );
  }
  return { brain, mutations };
}
export const parameterCount = () =>
  LAYERS.slice(1).reduce((n, s, i) => n + s * (LAYERS[i] + 1), 0);
