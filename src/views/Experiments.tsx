import { useEffect, useRef, useState } from "react";
import {
  Play,
  RotateCcw,
  Download,
  Upload,
  Save,
  FolderOpen,
  Check,
  ArrowRight,
  FlaskConical,
  Shuffle,
  Plus,
} from "lucide-react";
import type { Snapshot, Config, Metric, Checkpoint } from "../engine/types";
import { DEFAULT_CONFIG } from "../engine/types";
import { SCENARIOS, scenarioConfig, validateConfig } from "../engine/scenarios";
import { send, download, checkpoint, saveConfig } from "../store";
import { Panel, Badge, Chart } from "../components/ui";
import {
  validateCheckpoint,
  saveLocalCheckpoint,
  loadLocalCheckpoint,
} from "../engine/persistence";
type Field = {
  key: keyof Config;
  label: string;
  min: number;
  max: number;
  step: number;
  live?: boolean;
  unit?: string;
};
const fields: Field[] = [
  {
    key: "initialPopulation",
    label: "Initial organisms",
    min: 10,
    max: 250,
    step: 1,
  },
  {
    key: "hunterRatio",
    label: "Hunter proportion",
    min: 0,
    max: 0.6,
    step: 0.01,
  },
  {
    key: "worldSize",
    label: "World dimensions",
    min: 600,
    max: 3000,
    step: 100,
  },
  {
    key: "foodDensity",
    label: "Resource capacity",
    min: 0,
    max: 1000,
    step: 10,
    live: true,
  },
  {
    key: "foodRegeneration",
    label: "Resources regenerated / s",
    min: 0,
    max: 40,
    step: 0.5,
    live: true,
  },
  {
    key: "hazardDensity",
    label: "Initial hazard zones",
    min: 0,
    max: 12,
    step: 1,
  },
  {
    key: "sensingRadius",
    label: "Base sensing radius",
    min: 40,
    max: 400,
    step: 5,
    live: true,
  },
  {
    key: "movementCost",
    label: "Movement energy cost",
    min: 0,
    max: 0.04,
    step: 0.001,
    live: true,
  },
  {
    key: "metabolicCost",
    label: "Metabolic energy / s",
    min: 0,
    max: 2,
    step: 0.05,
    live: true,
  },
  {
    key: "reproductionThreshold",
    label: "Reproduction energy threshold",
    min: 70,
    max: 175,
    step: 1,
    live: true,
  },
  {
    key: "reproductionCost",
    label: "Reproduction energy cost",
    min: 20,
    max: 90,
    step: 1,
    live: true,
  },
  {
    key: "mutationProbability",
    label: "Parameter mutation probability",
    min: 0,
    max: 0.5,
    step: 0.005,
    live: true,
  },
  {
    key: "mutationMagnitude",
    label: "Mutation magnitude (σ)",
    min: 0,
    max: 1,
    step: 0.01,
    live: true,
  },
  {
    key: "genomeVariation",
    label: "Founder genome variation",
    min: 0,
    max: 0.8,
    step: 0.01,
  },
  {
    key: "populationCap",
    label: "Living population cap",
    min: 30,
    max: 400,
    step: 10,
    live: true,
  },
];
type Result = {
  config: Config;
  metrics: Metric[];
  final: Metric;
  behaviours: Record<string, number>;
  extinct: boolean;
};
export function Experiments({
  s,
  notify,
}: {
  s: Snapshot;
  notify: (m: string) => void;
}) {
  const [config, setConfig] = useState<Config>({ ...s.config }),
    [selected, setSelected] = useState(s.config.scenario),
    [b, setB] = useState("The Hunger Experiment"),
    [seconds, setSeconds] = useState(60),
    [progress, setProgress] = useState<number | null>(null),
    [results, setResults] = useState<Result[] | null>(null);
  const file = useRef<HTMLInputElement>(null),
    comparisonWorker = useRef<Worker | null>(null);
  useEffect(() => () => comparisonWorker.current?.terminate(), []);
  const restart = (c: Config) => {
    try {
      const next = validateConfig(c);
      send({ type: "reset", config: next });
      setConfig(next);
      notify(`Started ${next.scenario} with seed ${next.seed}`);
    } catch (e) {
      notify(String(e));
    }
  };
  const applyLive = () => {
    const patch: Partial<Config> = {};
    fields
      .filter((f) => f.live)
      .forEach((f) => Object.assign(patch, { [f.key]: config[f.key] }));
    send({ type: "config", config: patch });
    notify(
      "Live parameters applied. Initial conditions are unchanged until restart.",
    );
  };
  const importFile = async (f: File) => {
    try {
      const data = JSON.parse(await f.text());
      if (data.organisms && data.archive) {
        validateCheckpoint(data);
        send({ type: "restore", data: data as Checkpoint });
        setConfig(data.config);
        notify("Snapshot restored in paused state.");
      } else {
        const next = validateConfig(data.config ?? data);
        setConfig(next);
        setSelected(next.scenario);
        notify(
          "Configuration loaded into editor. Restart to use all settings.",
        );
      }
    } catch (e) {
      notify(`Import failed: ${String(e)}`);
    }
  };
  const runCompare = () => {
    comparisonWorker.current?.terminate();
    const w = new Worker(
      new URL("../engine/comparison.worker.ts", import.meta.url),
      { type: "module" },
    );
    comparisonWorker.current = w;
    setProgress(0);
    setResults(null);
    w.onmessage = (e) => {
      if (e.data.type === "progress") setProgress(e.data.progress);
      if (e.data.type === "result") {
        setResults(e.data.results);
        setProgress(null);
        w.terminate();
      }
      if (e.data.type === "error") {
        notify(e.data.message);
        setProgress(null);
        w.terminate();
      }
    };
    w.onerror = (e) => {
      notify(e.message);
      setProgress(null);
      w.terminate();
    };
    w.postMessage({
      a: validateConfig(config),
      b: scenarioConfig(b, config.seed),
      seconds,
    });
  };
  return (
    <div className="view experiments">
      <div className="experiment-intro">
        <div>
          <div className="eyebrow">
            CHANGE THE CONDITIONS. OBSERVE THE CONSEQUENCES.
          </div>
          <h2>Every world begins with a question.</h2>
          <p>
            Choose a starting point, shape its pressures, and let the experiment
            unfold.
          </p>
        </div>
        <Badge>LOCAL · REPRODUCIBLE · NO ACCOUNT</Badge>
      </div>
      <div className="scenario-grid">
        {SCENARIOS.map((sc) => (
          <button
            className={`scenario ${selected === sc.name ? "selected" : ""}`}
            key={sc.name}
            onClick={() => {
              setSelected(sc.name);
              setConfig(scenarioConfig(sc.name, config.seed));
            }}
          >
            <div className="scenario-top">
              <span>{sc.icon}</span>
              {selected === sc.name ? (
                <Check size={17} />
              ) : (
                <ArrowRight size={15} />
              )}
            </div>
            <h3>{sc.name}</h3>
            <span className="scenario-subtitle">{sc.subtitle}</span>
            <p>{sc.description}</p>
          </button>
        ))}
      </div>
      <Panel
        title="The conditions of existence"
        eyebrow="EXPERIMENT CONFIGURATION"
        action={
          <div className="button-row">
            <button
              onClick={() => {
                setConfig({ ...s.config });
                setSelected(s.config.scenario);
                notify("Editor reset to running configuration.");
              }}
            >
              <RotateCcw size={13} /> Undo edits
            </button>
            <button className="primary-button" onClick={applyLive}>
              Apply live settings
            </button>
          </div>
        }
      >
        <div className="parameter-grid">
          {fields.map((f) => (
            <label className="parameter" key={f.key}>
              <div>
                <span>{f.label}</span>
                <small className={f.live ? "live-setting" : ""}>
                  {f.live ? "LIVE" : "RESTART"}
                </small>
              </div>
              <div className="parameter-input">
                <input
                  type="range"
                  min={f.min}
                  max={f.max}
                  step={f.step}
                  value={Number(config[f.key])}
                  onChange={(e) =>
                    setConfig({ ...config, [f.key]: Number(e.target.value) })
                  }
                />
                <output>
                  {Number(config[f.key]).toFixed(
                    f.step < 0.01 ? 3 : f.step < 1 ? 2 : 0,
                  )}
                </output>
              </div>
            </label>
          ))}
        </div>
        <div className="experiment-run">
          <label>
            Random seed
            <input
              aria-label="Random seed"
              type="number"
              min="0"
              max="4294967295"
              value={config.seed}
              onChange={(e) => setConfig({ ...config, seed: +e.target.value })}
            />
          </label>
          <button className="primary-button" onClick={() => restart(config)}>
            <Play size={14} /> Begin experiment
          </button>
          <button
            onClick={() =>
              restart({
                ...config,
                seed: crypto.getRandomValues(new Uint32Array(1))[0],
              })
            }
          >
            <Shuffle size={14} /> New seed
          </button>
          <span>
            Restart replaces the current world and its in-memory history.
          </span>
        </div>
      </Panel>
      <div className="research-grid two">
        <Panel
          title="Preserve your experiment"
          eyebrow="BROWSER STORAGE & PORTABLE FILES"
        >
          <p className="muted">
            Save settings locally, export a complete resumable world, or import
            an ECHO configuration or checkpoint.
          </p>
          <div className="storage-buttons">
            <button
              onClick={() => {
                try {
                  saveConfig(config);
                  notify("Configuration saved in this browser.");
                } catch (e) {
                  notify(`Save failed: ${String(e)}`);
                }
              }}
            >
              <Save size={17} />
              <span>Save configuration</span>
            </button>
            <button
              onClick={() => {
                try {
                  const raw = localStorage.getItem("echo-config");
                  if (!raw)
                    throw new Error("No saved configuration in this browser.");
                  const next = validateConfig(JSON.parse(raw).config);
                  setConfig(next);
                  setSelected(next.scenario);
                  notify("Saved configuration loaded into editor.");
                } catch (e) {
                  notify(String(e));
                }
              }}
            >
              <FolderOpen size={17} />
              <span>Load saved settings</span>
            </button>
            <button
              onClick={() =>
                download({ version: 1, config }, "echo-configuration.json")
              }
            >
              <Download size={17} />
              <span>Export configuration</span>
            </button>
            <button
              onClick={async () => {
                const c = await checkpoint();
                download(c, `echo-snapshot-${c.tick}.json`);
                notify("Complete experiment snapshot exported.");
              }}
            >
              <Save size={17} />
              <span>Export world snapshot</span>
            </button>
            <button onClick={() => file.current?.click()}>
              <Upload size={17} />
              <span>Import configuration / world</span>
            </button>
            <button
              onClick={() =>
                download(
                  { config: s.config, metrics: s.metrics, events: s.events },
                  "echo-results.json",
                )
              }
            >
              <Download size={17} />
              <span>Export measured results</span>
            </button>
          </div>
          <div className="local-checkpoints">
            <button
              onClick={async () => {
                try {
                  await saveLocalCheckpoint(await checkpoint());
                  notify("Checkpoint saved in this browser’s IndexedDB.");
                } catch (e) {
                  notify(`Local save failed: ${String(e)}`);
                }
              }}
            >
              <Save size={14} /> Save local checkpoint
            </button>
            <button
              onClick={async () => {
                try {
                  const c = await loadLocalCheckpoint();
                  send({ type: "restore", data: c });
                  setConfig(c.config);
                  notify("Local checkpoint restored in paused state.");
                } catch (e) {
                  notify(String(e));
                }
              }}
            >
              <FolderOpen size={14} /> Restore local checkpoint
            </button>
          </div>
          <input
            ref={file}
            type="file"
            accept=".json,application/json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void importFile(f);
              e.target.value = "";
            }}
          />
        </Panel>
        <Panel
          title="Intervene in the living world"
          eyebrow="APPLIES IMMEDIATELY"
        >
          <p className="muted">
            Introduce a disturbance and watch neural activity respond. Every
            intervention is recorded in the event stream.
          </p>
          <div className="interventions">
            <button
              onClick={() => {
                send({ type: "food" });
                notify("50 resources introduced.");
              }}
            >
              <Plus size={16} /> Add 50 resources
            </button>
            <button
              onClick={() => {
                send({ type: "hazard" });
                notify("A hazard zone was introduced.");
              }}
            >
              <Plus size={16} /> Introduce hazard
            </button>
            <button
              onClick={() => {
                send({ type: "spawn", role: "forager" });
                notify(
                  "Forager founder requested (subject to population cap).",
                );
              }}
            >
              <Plus size={16} /> Spawn forager
            </button>
            <button
              onClick={() => {
                send({ type: "spawn", role: "hunter" });
                notify("Hunter founder requested (subject to population cap).");
              }}
            >
              <Plus size={16} /> Spawn hunter
            </button>
          </div>
          <p className="fine-print">
            Founder organisms receive seeded initial networks. Recovery is an
            explicit intervention, never an invisible automatic respawn.
          </p>
        </Panel>
      </div>
      <Panel
        title="Two worlds. One controlled starting seed."
        eyebrow="INDEPENDENT EXPERIMENT COMPARISON"
      >
        <p className="muted">
          Run the editor configuration and a preset in a separate worker for the
          same fixed duration. Your live biosphere continues undisturbed.
        </p>
        <div className="comparison-controls">
          <span>
            A <b>{config.scenario} · current editor</b>
          </span>
          <ArrowRight size={16} />
          <label>
            B{" "}
            <select value={b} onChange={(e) => setB(e.target.value)}>
              {SCENARIOS.map((sc) => (
                <option key={sc.name}>{sc.name}</option>
              ))}
            </select>
          </label>
          <label>
            Duration{" "}
            <select
              value={seconds}
              onChange={(e) => setSeconds(+e.target.value)}
            >
              <option value={60}>60 simulation seconds</option>
              <option value={180}>180 simulation seconds</option>
            </select>
          </label>
          <button
            className="primary-button"
            disabled={progress !== null}
            onClick={runCompare}
          >
            <FlaskConical size={14} />
            {progress !== null
              ? `Running ${Math.round(progress * 100)}%`
              : "Run comparison"}
          </button>
        </div>
        {progress !== null && <progress value={progress} max="1" />}
        {results && (
          <>
            <div className="research-grid two">
              {results.map((r, i) => (
                <div key={i}>
                  <div className="chart-legend">
                    <span>
                      {i ? "B" : "A"} · {r.config.scenario} · seed{" "}
                      {r.config.seed}
                    </span>
                    <span>{r.extinct ? "EXTINCT" : "SURVIVING"}</span>
                  </div>
                  <Chart data={r.metrics} />
                </div>
              ))}
            </div>
            <table>
              <thead>
                <tr>
                  <th>Measurement after {seconds}s</th>
                  <th>A · {results[0].config.scenario}</th>
                  <th>B · {results[1].config.scenario}</th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    "population",
                    "births",
                    "deaths",
                    "energy",
                    "fitness",
                    "diversity",
                    "generation",
                  ] as const
                ).map((k) => (
                  <tr key={k}>
                    <td>{k}</td>
                    {results.map((r, i) => (
                      <td key={i}>{r.final[k].toFixed(3)}</td>
                    ))}
                  </tr>
                ))}
                {Array.from(
                  new Set(results.flatMap((r) => Object.keys(r.behaviours))),
                ).map((k) => (
                  <tr key={k}>
                    <td>{k} organisms</td>
                    {results.map((r, i) => (
                      <td key={i}>{r.behaviours[k] ?? 0}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="fine-print">
              A single seeded run per condition. This is a descriptive
              comparison; it does not estimate statistical confidence or
              extinction risk across seeds.
            </p>
            <button onClick={() => download(results, "echo-comparison.json")}>
              <Download size={13} /> Export comparison & seeds
            </button>
          </>
        )}
      </Panel>
    </div>
  );
}
