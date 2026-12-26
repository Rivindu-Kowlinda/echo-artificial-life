import { Simulation } from "./engine/simulation";
import type { Config } from "../../shared/types";
process.on(
  "message",
  ({ a, b, seconds }: { a: Config; b: Config; seconds: number }) => {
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
        process.send?.({ type: "progress", progress: tick / total });
        if (tick < total) setImmediate(batch);
        else {
          process.send?.(
            {
              type: "result",
              results: sims.map((s) => ({
                config: s.config,
                metrics: s.metrics,
                final: s.metrics.at(-1),
                behaviours: s.organisms.reduce<Record<string, number>>(
                  (a, o) => {
                    a[o.behaviour] = (a[o.behaviour] ?? 0) + 1;
                    return a;
                  },
                  {},
                ),
                extinct: s.organisms.length === 0,
              })),
            },
            () => process.disconnect(),
          );
        }
      } catch (err) {
        process.send?.({ type: "error", message: String(err) }, () =>
          process.disconnect(),
        );
      }
    }
    batch();
  },
);
