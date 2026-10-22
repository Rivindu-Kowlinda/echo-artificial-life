# ECHO — The Artificial Life Experiment

A local-first artificial-life observatory. Neural networks drive the organisms; the interface exposes the actual computation, inheritance, environmental interactions, and recorded history.

## Run it

Requires Node.js 22.12+ (or 20.19+).

```sh
npm ci
npm run dev -- --port 5187
```

Open the URL printed by Vite. All simulation, storage, and rendering run in the browser. No API keys, accounts, or backend are needed. Fonts use an optional Google Fonts stylesheet, with system-font fallbacks.

```sh
npm test          # deterministic engine and scientific-integrity checks
npm run build    # strict TypeScript validation and production bundle
npm run preview  # serve the built static application
npm run format   # format the source
```

## Explore

- **Observatory:** real population telemetry, the living world, a selected organism, its neural preview, and recent events.
- **Ecosystem:** click to select, double-click to follow, drag to pan, scroll to zoom; toggle paths, vectors, sensory vision, and species/energy/age/density/resource overlays.
- **Neural Lab:** 3D view of all 103 neurons and 2,032 real connections, orbit/pan/zoom, activation and weight encodings, strong-path filtering, layer isolation, neuron microscope, live/frozen inference, input-controlled brain comparisons, parent differences, and explicit parameter surgery.
- **Organism Inspector:** biology, inherited traits, resource and survival measurements, observed behaviour frequencies, relationships, life stories, and paired comparisons.
- **Behaviour Monitor:** exact recorded sensory vectors, activations, outputs, and post-action consequences. Click an event to inspect its trace.
- **Evolution Lab:** real families, ancestry selection, mutation tables, and descriptive generational comparisons.
- **Intelligence Analytics:** measured time series, population composition, energy, resource acquisition, age, lifespan, trait variation, and CSV export.
- **Timeline & Replay:** up to 120 exact sampled world frames, selected-organism neural snapshots, event bookmarks, frame stepping, and archive playback.
- **Experiment Lab:** eight scenarios, live and restart-only parameters, deterministic seeds, manual interventions, local configuration saving, IndexedDB checkpoints, portable JSON snapshots, and independent worker-based experiment comparisons.
- **Spectator mode:** ecosystem documentary, follow a life, inside the brain, actual predator encounters, time-lapse, and a dual world/brain view.

Keyboard: **Space** pauses/resumes; **.** advances one fixed tick; **1/2/3** opens Observatory/Ecosystem/Neural Lab; **?** opens the field guide; **Esc** closes dialogs or exits spectator mode. Interactive canvas controls have companion controls and accessible organism/neuron selectors.

## Scientific model

**Inference is real.** The architecture is `24 → 32 → 24 → 16 → 7`: 103 activations, 2,032 weights, 79 biases, 2,111 trainable parameters. Hidden units use tanh. Turning uses tanh; other outputs use sigmoid. Neural outputs control thrust, turn rate, effort, consumption/attack intention, rest, a scalar social signal, and reproductive intention. Physics gates the consequences.

**The founder prior is explicit.** Founders receive seeded sensor-seeking neural pathways plus Gaussian variation. This supplies viable initial motion and foraging/pursuit. It is not claimed that founders learn from nothing. All actions still pass through the same dense network. Descendants inherit their parent's parameters and receive independently sampled, bounded Gaussian mutations. Inherited physiological traits can also mutate.

**Adaptation is an experiment.** There is no backpropagation, reinforcement learning, or within-lifetime training. Changes in resource acquisition, survival, or variation are measurements, not proof of intelligence or improvement. The interface does not infer emotions, motives, or cooperation.

See [the model specification](docs/MODEL.md) for every sensor and output, timing, reproduction, event semantics, and reproducibility boundaries.

## Architecture

```text
src/engine/
  types.ts               Shared model and worker protocol
  neural.ts              Seeded RNG, inference, founder prior, mutation
  spatial.ts             Spatial hash for nearby entities
  simulation.ts          Fixed-step world, sensing, physics, lifecycle
  simulation.worker.ts   Authoritative world, commands, bounded replay
  comparison.worker.ts   Paired fixed-duration simulations
  persistence.ts         Checkpoint validation and IndexedDB
  scenarios.ts           Scenario configurations and input validation
  simulation.test.ts     Automated engine tests
src/components/
  World.tsx              Canvas ecosystem, camera, overlays and picking
  Brain.tsx              Three.js connectome and numerical microscope
  ui.tsx                 Shared panels, charts, glyphs and event feed
src/views/                Nine interconnected research views
src/store.ts              Worker transport and React external-store subscription
src/App.tsx               Navigation, global controls, introduction and accessibility
```

The engine is independent of React, Canvas, and Three.js. It can run without graphics. A 20 Hz fixed-step worker controls inference and physics. The main thread receives snapshots at up to 10 Hz; Canvas interpolates positions independently. The 3D renderer updates measured connection intensity and neuron activations, with illustrative signal pulses. Graphics quality never changes numerical results.

## Persistence and limits

- Browser configuration: `localStorage`. Latest full local checkpoint: IndexedDB. Downloadable JSON checkpoints include RNG state, archive, neural parameters, resources, events, measurements, and timing.
- Replay holds the latest 120 one-second world samples (single-step also records a frame). It is sampled history, **not arbitrary tick-level rewind**. The organism selected at capture time retains its exact neural state. Other organisms' historical brains are not reconstructed or invented.
- Engine events retain the latest 350 records; the live UI receives the latest 90. Historical world frames retain the latest 15 event descriptions without full action traces. Export full checkpoints to preserve longer work.
- Metric history holds up to 1,800 one-second measurements. Full life histories remain available for up to 5,000 organisms; the worker pauses at that archive limit so the world can be exported and restarted. Living population defaults to a maximum of 260 and is configurable up to 500 in validated configurations.
- Two-condition comparisons use the same seed and exact duration. A single pair of runs is descriptive, not a statistical estimate of extinction risk.
- Recorded events expose the brain and inputs used for an action, alongside post-action position/energy. They do not imply that post-action energy equals the pre-action energy sensor.
- Genomes have fixed topology. There is no crossover, structural topology mutation, automatic rescue, proven cooperation detector, or audio sonification. Signal travel time is a visualization, not a biological propagation measurement.
- The initial implementation uses axis-aligned spatial hash queries and non-wrapping boundaries. Browser background throttling slows wall-clock progress without changing fixed-step rules.
- Brain activity falls back to an exact 2D SVG network when WebGL cannot initialize. Reduced-motion preferences disable CSS motion and neural pulses.

## Validation

The automated suite covers identical-seed determinism, different seeds, checkpoint continuation, counts and metric fidelity, archived deaths, exact sensory direction/proximity, output-controlled movement, energy balance, lifecycle death rules, inheritance and lineage, snapshot immutability, action-trace inference equivalence, activation functions, input-vector shape, mutation probability/magnitude, and imported data validation.

The application was also exercised through its actual browser interface: cross-view selection, pause, neuron inspection, inference freeze, brain comparison, replay, saved configuration, and independent scenario comparisons. Further browser verification is recorded in [QA notes](docs/QA.md).
