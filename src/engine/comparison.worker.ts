/// <reference lib="webworker" />
import { Simulation } from "./simulation";
import type { Config } from "./types";
self.onmessage = (
  e: MessageEvent<{ a: Config; b: Config; seconds: number }>,
) => {
  const { a, b, seconds } = e.data;
  const sims = [new Simulation(a), new Simulation(b)];
  let tick = 0;
  const total = seconds * 20;
  function batch() {
    try {
      const end = Math.min(total, tick + 100);
      while (tick < end) {
        sims.forEach((s) => s.step());
        tick++;
      }
      self.postMessage({ type: "progress", progress: tick / total });
      if (tick < total) setTimeout(batch, 0);
      else
        self.postMessage({
          type: "result",
          results: sims.map((s) => ({
            config: s.config,
            metrics: s.metrics,
            final: s.metrics.at(-1),
            behaviours: s.organisms.reduce<Record<string, number>>((a, o) => {
              a[o.behaviour] = (a[o.behaviour] ?? 0) + 1;
              return a;
            }, {}),
            extinct: s.organisms.length === 0,
          })),
        });
    } catch (err) {
      self.postMessage({ type: "error", message: String(err) });
    }
  }
  batch();
};
