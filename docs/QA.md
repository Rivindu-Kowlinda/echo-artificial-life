# Validation record

## Automated

Run `npm test` for the authoritative current result. The suite includes 28 tests spanning deterministic continuation, neural mathematics and action effects, world sensing, lifecycle, inheritance, snapshots, metric fidelity, event traces, mutation records, and import validation.

`npm run build` checks strict TypeScript and produces separate Vite frontend and Node backend builds. Runtime dependencies and the test runner are locked in `package-lock.json`; the dependency audit was clean during implementation.

## Original browser-only interface exercises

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

## Separate backend validation

The integration suite starts a real HTTP/WebSocket server on an ephemeral loopback port with isolated temporary storage. It verifies that the world advances with zero connected browsers, reconnects to the same world, shares pause/step state across clients, rejects invalid commands and unrelated web origins, writes and restores settings/checkpoints across server restarts, and completes a comparison in a backend child process without replacing the live world.

Manual checks on the separated services:

- Loaded the production frontend at `127.0.0.1:5187` with a distinct Node process listening on `127.0.0.1:3001`.
- Paused and stepped the backend through the UI; opened Neural Lab and inspected actual streamed neural state.
- Saved configuration and a full checkpoint through the interface; confirmed JSON files in `backend/data`. Restored the disk checkpoint through the UI.
- Completed a 60-second production comparison: Genesis population 247, Hunger population 170, while the live world remained paused at 10 seconds.
- Stopped the backend and verified the frontend's offline/reconnection screen. Restarted it and observed automatic reconnection to the saved world, still paused at 10 seconds.
- Started both development commands independently and reloaded the frontend successfully.

## Cinematic neural refinement

- TypeScript and the production frontend build pass. The test suite includes three additional fidelity checks: exact one-to-one indexing of all 2,032 weights, full topology at both detail levels, and bounded display drift that does not mutate anchor data.
- Inspected the actual GPU renderer, corrected transparent-canvas darkening, and checked for WebGL shader errors.
- Selected a living organism, inspected a motor neuron and its numeric contributions, cleared focus, and compared two brains on the same sensory vector.
- Froze a complete observation and verified its tick remained fixed while the backend continued. Pulse flow stopped; ambient filament motion remained independently switchable.
- Checked the 390 × 844 layout: the neural scene leads the composition, subject selection remains accessible, tabs scroll horizontally, and the document has no horizontal overflow.
- Checked the 612-pixel layout retains the world and motor monitor below the neural field, and the 1440 × 1000 layout keeps the three-part observation chamber without horizontal overflow.
- Switched rendering detail in the UI, used arrow keys to change neural modes, and entered immersive view before exiting with Escape.
- Opened all eight other research views with the same selected organism. Both frontend and backend production builds pass after the refinement.

## Dense filament and mineral instrument pass — 22 October 2026

- Preserved all 103 neurons and 2,032 actual weights. Tests verify destination-major indices, per-instance endpoint mapping, both detail levels and bounded anchor drift. Instanced ribbon geometry shares only tessellation, never the scientific data.
- Checked full and reduced rendering, all six neural modes, parent differences and two-brain comparison in the browser. No WebGL errors or warnings were reported. Zero-difference connections are invisible.
- Clicked sensory and motor channel rows and verified their exact activation and weighted contributions in the existing microscope. Channel buttons expose selection state to keyboard and assistive-technology users.
- Held a complete frontend observation: the observation tick and world measurements remained fixed while the top-level simulation continued. Pulse flow paused independently of ambient filament motion. Restored the live view and exercised motion, pulse, strong-path and layer controls.
- Inspected the three-part desktop chamber, immersive view, and the 390 × 844 phone layout. The phone retains the world and motor monitor below the neural field and has no horizontal document overflow.
- Frontend and backend remain separate local processes on ports 5187 and 3001. The running world and its saved data were preserved.
