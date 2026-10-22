# Validation record

## Automated

Run `npm test` for the authoritative current result. The suite includes 19 tests spanning deterministic continuation, neural mathematics and action effects, world sensing, lifecycle, inheritance, snapshots, metric fidelity, event traces, mutation records, and import validation.

`npm run build` checks strict TypeScript and produces a static Vite build. Runtime dependencies and the test runner are locked in `package-lock.json`; the dependency audit was clean during implementation.

## Browser exercises

- Opened the application in the actual browser and entered the observatory.
- Checked the 1440 × 1000 desktop layout and actual Canvas/Three.js output.
- Observed births, deaths, resource consumption, changing generations, and real event messages.
- Paused the worker and retained the same simulation time while navigating all research views.
- Selected E-001 and verified its persistent selection in Neural Lab, Organism Inspector, Behaviour Monitor, Evolution Lab, Intelligence Analytics, and Timeline & Replay.
- Selected an output neuron and inspected its numeric activation, bias, sigmoid function, and strongest weighted contributions.
- Froze/unfroze inference and verified the frozen-state label.
- Compared two actual brains under one shared sensory vector.
- Moved into a prior replay checkpoint and verified its earlier timestamp and recorded-state indicator; returned to live state.
- Saved a configuration in browser storage.
- Saved and restored a full IndexedDB checkpoint in the production build.
- Applied a real neural weight edit, observed its new numerical value, restored it, and verified the exact original value returned.
- Entered and exited the dual world/brain spectator view.
- Verified the 390 × 844 mobile layout has no horizontal overflow.
- Ran an independent 60-second comparison of Genesis and The Hunger Experiment with seed 48291. Both runs finished and returned distinct measured populations, reproduction, behaviour distributions, and resource acquisition. The live simulation remained paused at its original time.

## Deliberate limitations

Replay is sampled rather than arbitrary-tick rewind. Browser event logs and metrics are bounded. No 60 FPS claim is made for all devices: rendering quality, viewport, browser, and population matter. No cross-platform floating-point identity, learned-from-scratch intelligence, ecological conservation, cooperation detector, sonification, or statistical significance is claimed.
