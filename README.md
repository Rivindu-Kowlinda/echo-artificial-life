# ECHO — The Artificial Life Experiment

A local-first artificial-life observatory. Neural networks drive the organisms; the interface exposes the actual computation, inheritance, environmental interactions, and recorded history.

![ECHO Neural Lab: the living world, its neural computation and motor outputs](docs/media/echo-neural-lab.jpg)

**React · TypeScript · Node.js · Three.js · WebGL · Canvas · WebSockets**

Every organism has a custom `24 → 32 → 24 → 16 → 7` feedforward neural network. The visual field maps all 2,032 actual weighted connections. Descendants inherit mutated parameters; brains do not train during an organism's lifetime. ECHO is an artificial-life experiment, not an LLM-powered agent.

[Model specification](docs/MODEL.md) · [Validation notes](docs/QA.md)

## Run the two services separately

Requires Node.js 22.12+ and npm. From the `echo` directory, install dependencies once:

```sh
npm ci
```

Terminal 1 — backend (simulation, API, WebSocket, persistence):

```sh
npm run dev:backend
```

Terminal 2 — frontend (React/Vite):

```sh
npm run dev:frontend
```

Open **http://127.0.0.1:5187**. The backend listens independently at **http://127.0.0.1:3001**; its health endpoint is `/api/health`. Both bind to loopback on your Mac. No login, API key, cloud service, or hosted deployment is required.

Closing the browser or stopping the frontend does not stop the backend. Refreshing reconnects to the existing world. If the backend is stopped, the frontend shows an offline screen and reconnects automatically when it returns. Stop each service with Ctrl+C in its own terminal. A sleeping or shut-down Mac cannot advance the simulation.

The packages can also be run from their own directories with `npm run dev`. The backend never serves the frontend files.

```sh
npm test                  # engine and backend integration tests
npm run build             # type-check and build both packages
npm run start:backend     # compiled backend, terminal 1
npm run preview:frontend  # built frontend, terminal 2
npm run format
```

Optional settings:

- Backend: `PORT` (default 3001), `ECHO_DATA_DIR` (default `backend/data`), `ECHO_FRONTEND_ORIGINS` (comma-separated allowed frontend origins; defaults to localhost and 127.0.0.1 on port 5187).
- Frontend: set `VITE_BACKEND_URL` in `frontend/.env.local` before starting or building to change the API address. The default is `http://127.0.0.1:3001`.
- If changing the frontend port, update `ECHO_FRONTEND_ORIGINS` too. These are local development services, without public authentication.

## Local data

The backend writes atomic JSON files into `backend/data/` (ignored by Git):

- `autosave.json`: current world every 30 seconds and on graceful shutdown. The backend restores it **paused** on startup; press Play to resume. A crash can lose work since the last autosave.
- `checkpoint.json`: your explicit **Save local checkpoint** slot; restoring it pauses the world.
- `configuration.json`: the settings saved in Experiment Lab.

Downloaded JSON checkpoints from the earlier browser-only version can be imported into the backend through Experiment Lab. Old browser storage is not migrated automatically. Download anything you want to retain from the hosted version before deleting it.

All connected local tabs share one world, including play/pause, selection, and replay controls. Replay history is held in backend memory and starts fresh on backend restart; the complete saved world includes its organism archive, events, and metrics.

## Explore

- **Observatory:** real population telemetry, the living world, a selected organism, its neural preview, and recent events.
- **Ecosystem:** click to select, double-click to follow, drag to pan, scroll to zoom; toggle paths, vectors, sensory vision, and species/energy/age/density/resource overlays.
- **Neural Lab:** 3D field of all 103 neurons and 2,032 real connections, animated curved filaments, layered glow and contribution-driven pulses, orbit/pan/zoom, activation and weight encodings, strong-path filtering, layer isolation, neuron microscope, synchronized live/frozen world and inference, input-controlled brain comparisons, parent differences, and explicit parameter surgery.
- **Organism Inspector:** biology, inherited traits, resource and survival measurements, observed behaviour frequencies, relationships, life stories, and paired comparisons.
- **Behaviour Monitor:** exact recorded sensory vectors, activations, outputs, and post-action consequences. Click an event to inspect its trace.
- **Evolution Lab:** real families, ancestry selection, mutation tables, and descriptive generational comparisons.
- **Intelligence Analytics:** measured time series, population composition, energy, resource acquisition, age, lifespan, trait variation, and CSV export.
- **Timeline & Replay:** up to 120 exact sampled world frames, selected-organism neural snapshots, event bookmarks, frame stepping, and archive playback.
- **Experiment Lab:** eight scenarios, live and restart-only parameters, deterministic seeds, manual interventions, backend configuration saving, disk checkpoints, portable JSON snapshots, and independent backend-process experiment comparisons.
- **Spectator mode:** ecosystem documentary, follow a life, inside the brain, actual predator encounters, time-lapse, and a dual world/brain view.

Keyboard: **Space** pauses/resumes; **.** advances one fixed tick; **1/2/3** opens Observatory/Ecosystem/Neural Lab; **?** opens the field guide; **Esc** closes dialogs or exits spectator mode. Interactive canvas controls have companion controls and accessible organism/neuron selectors.

## Scientific model

**Inference is real.** The architecture is `24 → 32 → 24 → 16 → 7`: 103 activations, 2,032 weights, 79 biases, 2,111 trainable parameters. Hidden units use tanh. Turning uses tanh; other outputs use sigmoid. Neural outputs control thrust, turn rate, effort, consumption/attack intention, rest, a scalar social signal, and reproductive intention. Physics gates the consequences.

**The founder prior is explicit.** Founders receive seeded sensor-seeking neural pathways plus Gaussian variation. This supplies viable initial motion and foraging/pursuit. It is not claimed that founders learn from nothing. All actions still pass through the same dense network. Descendants inherit their parent's parameters and receive independently sampled, bounded Gaussian mutations. Inherited physiological traits can also mutate.

**Adaptation is an experiment.** There is no backpropagation, reinforcement learning, or within-lifetime training. Changes in resource acquisition, survival, or variation are measurements, not proof of intelligence or improvement. The interface does not infer emotions, motives, or cooperation.

See [the model specification](docs/MODEL.md) for every sensor and output, timing, reproduction, event semantics, and reproducibility boundaries.

## Architecture

```text
backend/
  src/index.ts               Standalone Node server entry point
  src/server.ts              HTTP API, WebSocket streaming, comparison jobs
  src/runtime.ts             Authoritative world, commands, replay history
  src/storage.ts             Atomic JSON persistence on local disk
  src/validation.ts          Command validation at the API boundary
  src/engine/                Fixed-step biology, physics and engine tests
  src/comparison-process.ts  Isolated paired-experiment child process
  src/server.test.ts         Transport, persistence and lifecycle tests
frontend/
  src/components/            Canvas world, Three.js brain, UI components
  src/views/                 Interconnected research views
  src/store.ts               WebSocket/API client and reconnection
  src/App.tsx                Navigation and global controls
shared/                      Model types, pure neural maths, scenarios, validation
```

The backend owns the 20 Hz fixed-step simulation and streams snapshots at up to 10 Hz. The frontend renders Canvas and Three.js views and sends validated commands over WebSocket. It does not create or advance a world. Pure neural maths in `shared/` is also used by the frontend to explain recorded traces and compare brains with the same sensory input; those display calculations never mutate the simulation. Paired experiment runs execute in a child process of the backend.

HTTP routes are `GET /api/health`, `GET /api/checkpoint`, `GET/POST /api/checkpoints/latest`, and `GET/PUT /api/config`. The `/ws` protocol uses request IDs for command acknowledgements, errors and comparison progress. Unrelated browser origins are rejected. Slow clients skip streaming frames instead of accumulating an unbounded queue.

## Hosting

This project is now local-only. The former Sites deployment configuration has been removed. Do not publish or recreate cloud hosting unless explicitly requested. Deleting the already published copy is a separate action in ChatGPT Sites; removing local configuration does not delete that remote site.

## Persistence and limits

- Configurations and full checkpoints are stored by the backend on disk. Downloadable JSON includes RNG state, archive, neural parameters, resources, events, measurements, and timing. Browser localStorage is used only for the introductory-screen preference. Checkpoint uploads are bounded to 128 MB.
- Replay holds the latest 120 one-second world samples (single-step also records a frame). It is sampled history, **not arbitrary tick-level rewind**. The organism selected at capture time retains its exact neural state. Other organisms' historical brains are not reconstructed or invented.
- Engine events retain the latest 350 records; the live UI receives the latest 90. Historical world frames retain the latest 15 event descriptions without full action traces. Export full checkpoints to preserve longer work.
- Metric history holds up to 1,800 one-second measurements. Full life histories remain available for up to 5,000 organisms; the backend pauses at that archive limit so the world can be exported and restarted. Living population defaults to a maximum of 260 and is configurable up to 500 in validated configurations.
- Two-condition comparisons use the same seed and exact duration. A single pair of runs is descriptive, not a statistical estimate of extinction risk.
- Recorded events expose the brain and inputs used for an action, alongside post-action position/energy. They do not imply that post-action energy equals the pre-action energy sensor.
- Genomes have fixed topology. There is no crossover, structural topology mutation, automatic rescue, proven cooperation detector, or audio sonification. Signal travel time is a visualization, not a biological propagation measurement.
- The initial implementation uses axis-aligned spatial hash queries and non-wrapping boundaries. Browser background throttling does not control the backend clock. Heavy machine load may slow wall-clock progress without changing fixed-step rules.
- Brain activity falls back to an exact 2D SVG network when WebGL cannot initialize. Reduced-motion preferences disable CSS motion and neural pulses.

## Validation

The automated suite covers identical-seed determinism, different seeds, checkpoint continuation, counts and metric fidelity, archived deaths, exact sensory direction/proximity, output-controlled movement, energy balance, lifecycle death rules, inheritance and lineage, snapshot immutability, action-trace inference equivalence, activation functions, input-vector shape, mutation probability/magnitude, and imported data validation.

The application was also exercised through its actual browser interface: cross-view selection, pause, neuron inspection, inference freeze, brain comparison, replay, saved configuration, and independent scenario comparisons. Further browser verification is recorded in [QA notes](docs/QA.md).

## Neural field rendering

The neural renderer is in `frontend/src/components/neural/`. Each displayed filament maps one-to-one to an actual weight using the engine's destination-major parameter index. One instanced GPU ribbon per weight follows an endpoint-anchored curve with low-amplitude waves; the pulse and wire use the same displaced path. Layer membership and neuron counts are unchanged. Reduced detail lowers tessellation (28 to 12 segments per filament) without dropping connections.

A quiet underglow and fine luminous core trace the same weights, preserving faint structure beneath active routes. Ring-shaped layer volumes and an oblique camera retain spatial depth. Per-edge colour and energy interpolate between measured snapshots; related outgoing strands share an illustrative pulse phase. Light encodes real activation and weighted input contribution. The connectome mode shows weight magnitude; difference mode shows actual parameter differences and hides unchanged connections. Breathing, drift, dust and pulse travel are illustrative visual treatments, not additional simulated biology or measured processing latency. The Filament motion and Signal pulses controls are independent. The renderer respects system reduced-motion preferences, suspends offscreen drawing, and disposes GPU resources when the view closes.

Freeze now captures one complete frontend observation so the world, sensors, brain, outputs, and event strip remain synchronized. It does not pause the backend. Selecting another organism clears that held observation. Archived neural state is labelled separately from the current world, with its death timestamp.

The graphite instrument theme uses sea-glass for positive weights, slate for negative weights, cool bone highlights and restrained amber for motor emphasis. Sensory and motor rows select their exact neurons and expose the existing microscope. The observation strip compares external proximity channels only; it does not mistake internal health or directional encodings for environmental stimuli.

## Project screenshots

The images are captured from the running application, with real simulation state.

![ECHO Observatory: the ecosystem and selected organism](docs/media/echo-observatory.jpg)

## Record local demo footage

With both development services running, open `http://127.0.0.1:5187/capture.html`. Enter Spectator mode, choose **Inside the brain** or **Ecosystem documentary**, and press the matching **Record canvas** button. The utility records 12 seconds directly from the live Canvas/WebGL stream and downloads a silent video in a browser-supported format. It does not alter neural parameters or simulation rules.

The capture page is a separate development entry point, not imported by the normal application. Raw recordings and portfolio export bundles are not versioned. Keep private worlds in `backend/data/`; share screenshots or deliberately exported checkpoints separately.

## Repository checks

GitHub Actions runs `npm ci`, `npm test`, and `npm run build` for pushes to `main` and pull requests. Use the Node version in `.nvmrc`. Both services must still be started separately for local development; CI does not publish or deploy the app.
