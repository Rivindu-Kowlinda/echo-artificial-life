import { useEffect, useState, useCallback } from "react";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Atom,
  BarChart3,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronsRight,
  Command,
  Compass,
  Dna,
  Download,
  FlaskConical,
  Focus,
  Globe2,
  HelpCircle,
  History,
  Maximize2,
  Menu,
  Microscope,
  Orbit,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCcw,
  Settings2,
  SkipForward,
  Sparkles,
  Volume2,
  X,
} from "lucide-react";
import {
  useSimulation,
  useConnection,
  backendURL,
  send,
  eid,
  formatTime,
  download,
  checkpoint,
} from "./store";
import { Overview } from "./views/Overview";
import { NeuralLab } from "./views/NeuralLab";
import {
  Inspector,
  Behaviour,
  Evolution,
  Analytics,
  Replay,
} from "./views/Research";
import { Experiments } from "./views/Experiments";
import { Spectator } from "./views/Spectator";
import { World } from "./components/World";
import { Brain } from "./components/Brain";
import { Badge, Panel, EventFeed, Meter } from "./components/ui";
const navigation = [
  { name: "Observatory", icon: Compass, key: "01" },
  { name: "Ecosystem", icon: Globe2, key: "02" },
  { name: "Neural Lab", icon: Atom, key: "03" },
  { name: "Organism Inspector", icon: Focus, key: "04" },
  { name: "Behaviour Monitor", icon: Activity, key: "05" },
  { name: "Evolution Lab", icon: Dna, key: "06" },
  { name: "Intelligence Analytics", icon: BarChart3, key: "07" },
  { name: "Timeline & Replay", icon: History, key: "08" },
  { name: "Experiment Lab", icon: FlaskConical, key: "09" },
];
const headings: Record<string, [string, string, string]> = {
  Observatory: [
    "THE ARTIFICIAL LIFE EXPERIMENT",
    "A world, becoming.",
    "Observe life. Explore intelligence. Discover what emerges.",
  ],
  Ecosystem: [
    "THE LIVING BIOSPHERE",
    "Life in the open.",
    "A continuous world, shaped by neural decisions and physical consequences.",
  ],
  "Neural Lab": [
    "INSIDE THE COMPUTATION",
    "The shape of a decision.",
    "The living world, its neural brain, and the observable chain between them.",
  ],
  "Organism Inspector": [
    "A LIFE UNDER THE LENS",
    "Meet a digital lifeform.",
    "One organism. Its biology, inherited circuitry, and recorded story.",
  ],
  "Behaviour Monitor": [
    "FROM PERCEPTION TO ACTION",
    "Follow the signal.",
    "Exact sensory readings, numerical inference, and measurable consequences.",
  ],
  "Evolution Lab": [
    "INHERITANCE, VARIATION, SELECTION",
    "Life writes the next chapter.",
    "Trace ancestry and inspect what changes across real generations.",
  ],
  "Intelligence Analytics": [
    "MEASUREMENT BEFORE MEANING",
    "Patterns in the living world.",
    "Explore measured trends without assuming that change means improvement.",
  ],
  "Timeline & Replay": [
    "THE MEMORY OF A WORLD",
    "Return to a moment.",
    "Travel through recorded states and inspect the activity that actually happened.",
  ],
  "Experiment Lab": [
    "THE CONDITIONS OF EXISTENCE",
    "Make room for discovery.",
    "Reproducible worlds. Controlled interventions. Open-ended outcomes.",
  ],
};
export default function App() {
  const s = useSimulation();
  const connection = useConnection();
  const [view, setView] = useState("Observatory"),
    [spectator, setSpectator] = useState(false),
    [help, setHelp] = useState(false),
    [settings, setSettings] = useState(false),
    [sidebar, setSidebar] = useState(false),
    [quality, setQuality] = useState("high"),
    [toast, setToast] = useState(""),
    [intro, setIntro] = useState(() => !localStorage.getItem("echo-entered")),
    [tour, setTour] = useState(0);
  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);
  const navigate = (v: string) => {
    setView(v);
    setSidebar(false);
    document
      .querySelector(".workspace")
      ?.scrollTo({ top: 0, behavior: "smooth" });
  };
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 5200);
    return () => clearTimeout(t);
  }, [toast]);
  useEffect(() => {
    const handler = (e: Event) => notify((e as CustomEvent).detail);
    window.addEventListener("echo-error", handler);
    return () => window.removeEventListener("echo-error", handler);
  }, [notify]);
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (
        (e.target as HTMLElement).closest("input,select,textarea") ||
        e.metaKey ||
        e.ctrlKey
      )
        return;
      if (e.code === "Space") {
        e.preventDefault();
        if (s) send({ type: "pause", value: !s.paused });
      }
      if (e.key === ".") send({ type: "step" });
      if (e.key === "Escape") {
        setSpectator(false);
        setHelp(false);
        setSettings(false);
        setTour(0);
      }
      if (["1", "2", "3"].includes(e.key))
        navigate(navigation[+e.key - 1].name);
      if (e.key === "?") setHelp((v) => !v);
    };
    window.addEventListener("keydown", handle);
    return () => window.removeEventListener("keydown", handle);
  }, [s?.paused]);
  if (!s)
    return (
      <div className="loading">
        <Orbit size={40} />
        <h1>ECHO</h1>
        <p>
          {connection === "disconnected"
            ? "The local backend is offline."
            : "Connecting to the local backend…"}
        </p>
        <code>{backendURL}</code>
        <p>Start it in a separate terminal:</p>
        <code>npm run dev:backend</code>
        <p>Reconnecting automatically. Your world belongs to the backend.</p>
      </div>
    );
  const heading = headings[view];
  const enter = () => {
    localStorage.setItem("echo-entered", "1");
    setIntro(false);
  };
  return (
    <div className={`app ${quality === "low" ? "low-quality" : ""}`}>
      <aside className={`sidebar ${sidebar ? "open" : ""}`}>
        <a
          className="brand"
          href="#"
          onClick={(e) => {
            e.preventDefault();
            navigate("Observatory");
          }}
        >
          <div className="brand-icon">
            <Orbit size={31} strokeWidth={1.2} />
          </div>
          <div>
            <strong>
              ECHO<span>®</span>
            </strong>
            <small>ARTIFICIAL LIFE EXPERIMENT</small>
          </div>
        </a>
        <div className="experiment-card">
          <span className="experiment-symbol">
            <FlaskConical size={17} />
          </span>
          <div>
            <b>{s.config.scenario}</b>
            <span>Experiment / {String(s.config.seed).padStart(6, "0")}</span>
          </div>
          <button
            title="Configure experiment"
            onClick={() => navigate("Experiment Lab")}
          >
            <ChevronDown size={13} />
          </button>
        </div>
        <div className="nav-label">OBSERVE</div>
        <nav>
          {navigation.map((item, i) => (
            <div key={item.name}>
              {i === 5 && (
                <div className="nav-label research-label">INVESTIGATE</div>
              )}
              <button
                title={item.name}
                aria-label={item.name}
                className={`nav-item ${view === item.name ? "active" : ""}`}
                onClick={() => navigate(item.name)}
              >
                <item.icon size={17} strokeWidth={1.6} />
                <span>{item.name}</span>
                {view === item.name && <span className="nav-active-dot" />}
              </button>
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button
            className="spectator-entry"
            onClick={() => setSpectator(true)}
          >
            <Maximize2 size={16} />
            <span>Spectator mode</span>
            <ArrowUpRight size={13} />
          </button>
          <div className="sidebar-line" />
          <button className="sidebar-small" onClick={() => setSettings(true)}>
            <Settings2 size={15} />
            Display settings
          </button>
          <button className="sidebar-small" onClick={() => setHelp(true)}>
            <HelpCircle size={15} />
            Field guide <kbd>?</kbd>
          </button>
          <div className="engine-status">
            <span className="live-dot" />
            <span>
              LOCAL BACKEND<span>Connected · v2.0</span>
            </span>
            <i>20 Hz</i>
          </div>
        </div>
      </aside>
      <main
        className={`workspace ${view === "Neural Lab" ? "neural-workspace" : ""}`}
      >
        <header className="topbar">
          <div className="breadcrumb">
            <button
              className="mobile-menu icon-button"
              onClick={() => setSidebar(!sidebar)}
              title="Toggle navigation"
            >
              <Menu size={18} />
            </button>
            <span>Workspace</span>
            <ChevronRight size={12} />
            <b>{view}</b>
          </div>
          <div className="topbar-controls">
            <Badge tone={s.replay ? "amber" : s.paused ? "amber" : "green"}>
              {s.replay ? "REPLAY" : s.paused ? "PAUSED" : "SIMULATION LIVE"}
            </Badge>
            <span className="simulation-time">{formatTime(s.time)}</span>
            <div className="play-controls">
              <button
                title={
                  s.paused
                    ? "Resume simulation (Space)"
                    : "Pause simulation (Space)"
                }
                aria-label={s.paused ? "Resume simulation" : "Pause simulation"}
                onClick={() => send({ type: "pause", value: !s.paused })}
              >
                {s.paused ? <Play size={14} /> : <Pause size={14} />}
              </button>
              <button
                title="Advance one simulation tick (.)"
                aria-label="Single step"
                disabled={s.replay}
                onClick={() => send({ type: "step" })}
              >
                <SkipForward size={14} />
              </button>
              <select
                aria-label="Simulation speed"
                value={s.speed}
                onChange={(e) =>
                  send({ type: "speed", value: +e.target.value })
                }
              >
                {[0.25, 0.5, 1, 2, 4, 8].map((v) => (
                  <option value={v} key={v}>
                    {v}×
                  </option>
                ))}
              </select>
            </div>
            <button
              className="icon-button restart-button"
              title="Restart with same seed and configuration"
              disabled={s.replay}
              onClick={() => {
                send({ type: "reset", config: s.config });
                notify("Experiment restarted with the same seed and settings.");
              }}
            >
              <RotateCcw size={15} />
            </button>
          </div>
        </header>
        <div className="page-content">
          {(view !== "Neural Lab" || !s.selected) && (
            <div className="page-heading">
              <div>
                <div className="eyebrow">
                  {heading[0]}
                  <span className="heading-line" />
                </div>
                <h1>{heading[1]}</h1>
                <p>{heading[2]}</p>
              </div>
              <div className="page-actions">
                {view === "Observatory" ? (
                  <>
                    <button
                      className="secondary-button"
                      onClick={async () => {
                        try {
                          const data = await checkpoint();
                          download(data, `echo-world-${data.tick}.json`);
                          notify("World snapshot exported.");
                        } catch (error) {
                          notify(`Export failed: ${String(error)}`);
                        }
                      }}
                    >
                      <Download size={14} /> Snapshot
                    </button>
                    <button
                      className="primary-button"
                      onClick={() => setSpectator(true)}
                    >
                      <Maximize2 size={14} /> Go immersive
                    </button>
                  </>
                ) : (
                  <label className="organism-select">
                    <Focus size={14} />
                    <select
                      aria-label="Selected organism across all views"
                      value={s.selected?.id ?? ""}
                      disabled={s.replay}
                      onChange={(e) =>
                        send({
                          type: "select",
                          id: e.target.value ? +e.target.value : null,
                        })
                      }
                    >
                      <option value="">Select organism</option>
                      {s.archived.map((o) => (
                        <option value={o.id} key={o.id}>
                          {eid(o.id)} · {o.role} · G{o.generation}
                          {o.alive ? "" : " · deceased"}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </div>
          )}
          {s.replay && view !== "Timeline & Replay" && (
            <div className="replay-notice">
              <History size={14} /> Viewing recorded state at{" "}
              {formatTime(s.time)}. World edits are disabled.
              <button onClick={() => send({ type: "live" })}>
                Return to live
              </button>
            </div>
          )}
          {view === "Observatory" && <Overview s={s} navigate={navigate} />}
          {view === "Ecosystem" && (
            <div className="view ecosystem-view">
              <div className="ecosystem-actions">
                <div className="legend">
                  <span>
                    <i className="status-dot" />
                    {s.organisms.length} living organisms
                  </span>
                  <span>{s.food.length} resources</span>
                </div>
                <div className="button-row">
                  <button onClick={() => send({ type: "food" })}>
                    <Plus size={13} /> Resources
                  </button>
                  <button onClick={() => send({ type: "hazard" })}>
                    <Plus size={13} /> Hazard
                  </button>
                  <button
                    onClick={() => send({ type: "spawn", role: "forager" })}
                  >
                    <Plus size={13} /> Forager
                  </button>
                  <button
                    onClick={() => send({ type: "spawn", role: "hunter" })}
                  >
                    <Plus size={13} /> Hunter
                  </button>
                  <button onClick={() => setSpectator(true)}>
                    <Maximize2 size={13} /> Immersive
                  </button>
                </div>
              </div>
              <World snapshot={s} large />
              <div className="ecosystem-footer">
                <div>
                  <span className="eyebrow">UNDER OBSERVATION</span>
                  <h3>
                    {s.selected
                      ? `${eid(s.selected.id)} · ${s.selected.name}`
                      : "Select an organism"}
                  </h3>
                  <p>
                    {s.selected?.behaviour} · Click to select. Double-click to
                    follow. Drag to pan.
                  </p>
                </div>
                {s.selected && (
                  <>
                    <div>
                      <Meter
                        label="Energy"
                        value={s.selected.energy}
                        max={180}
                        detail={`${s.selected.energy.toFixed(1)} / 180`}
                      />
                    </div>
                    <button
                      className="primary-button"
                      onClick={() => navigate("Neural Lab")}
                    >
                      <Atom size={16} /> Enter its brain{" "}
                      <ArrowRight size={14} />
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
          {view === "Neural Lab" && (
            <NeuralLab s={s} quality={quality} onQualityChange={setQuality} />
          )}
          {view === "Organism Inspector" && (
            <Inspector s={s} navigate={navigate} />
          )}
          {view === "Behaviour Monitor" && <Behaviour s={s} />}
          {view === "Evolution Lab" && <Evolution s={s} navigate={navigate} />}
          {view === "Intelligence Analytics" && <Analytics s={s} />}
          {view === "Timeline & Replay" && <Replay s={s} />}
          {view === "Experiment Lab" && <Experiments s={s} notify={notify} />}
          <footer className="app-footer">
            <span>
              ECHO <i>/</i> THE ARTIFICIAL LIFE EXPERIMENT
            </span>
            <span>Life is a system. Intelligence is an experiment.</span>
            <span>
              <i className="status-dot" /> All measurements from simulation
              state
            </span>
          </footer>
        </div>
      </main>
      {spectator && <Spectator s={s} onClose={() => setSpectator(false)} />}
      {intro && (
        <div className="intro">
          <div className="intro-network">
            {s.selected && <Brain organism={s.selected} />}
          </div>
          <button className="intro-skip" onClick={enter}>
            Skip introduction <ArrowRight size={14} />
          </button>
          <div className="intro-content">
            <div className="eyebrow">THE ARTIFICIAL LIFE EXPERIMENT</div>
            <h1>ECHO</h1>
            <p>
              Life is a system.
              <br />
              Intelligence is an experiment.
            </p>
            <button className="primary-button" onClick={enter}>
              Enter Observatory <ArrowRight size={16} />
            </button>
            <span>
              Real neural networks. Open-ended evolution. A world to discover.
            </span>
          </div>
          <div className="intro-bottom">
            <span>103 NEURONS · 2,032 CONNECTIONS</span>
            <span>A LIVING EXPERIMENT / SEED {s.config.seed}</span>
          </div>
        </div>
      )}
      {(help || settings || tour > 0) && (
        <div
          className="modal-backdrop"
          onClick={() => {
            setHelp(false);
            setSettings(false);
            setTour(0);
          }}
        >
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="modal-close icon-button"
              title="Close dialog"
              onClick={() => {
                setHelp(false);
                setSettings(false);
                setTour(0);
              }}
            >
              <X size={18} />
            </button>
            {settings ? (
              <>
                <div className="eyebrow">DISPLAY PREFERENCES</div>
                <h2 id="modal-title">Tune the observation.</h2>
                <p>
                  Render quality changes the display, never the simulation
                  results.
                </p>
                <label className="setting-row">
                  Neural rendering quality
                  <select
                    value={quality}
                    onChange={(e) => setQuality(e.target.value)}
                  >
                    <option value="high">High · all 2,032 connections</option>
                    <option value="low">Low · sample 1 in 3 connections</option>
                  </select>
                </label>
                <p className="fine-print">
                  Reduced-motion preferences are respected automatically. Sound
                  is off; neural sonification is not implemented.
                </p>
                <button
                  onClick={() => {
                    setSettings(false);
                    setIntro(true);
                  }}
                >
                  Replay opening experience
                </button>
              </>
            ) : tour > 0 ? (
              <>
                <div className="eyebrow">FIELD TOUR / {tour} OF 4</div>
                <h2 id="modal-title">
                  {
                    [
                      "",
                      "Start with a living world.",
                      "Select one life.",
                      "Open the computation.",
                      "Change the conditions.",
                    ][tour]
                  }
                </h2>
                <p>
                  {
                    [
                      "",
                      "The Observatory shows real populations, resources, events, and energy. Space pauses the experiment.",
                      "Click a lifeform in the world. Selection follows you across every view; deceased organisms remain inspectable.",
                      "Neural Lab connects sensors, dense neural inference, and motor outputs. Click a neuron to inspect its exact mathematics.",
                      "Experiment Lab offers seeded scenarios, parameter controls, snapshots, and independent comparisons. Discover outcomes without assuming progress.",
                    ][tour]
                  }
                </p>
                <button
                  className="primary-button"
                  onClick={() => {
                    if (tour === 4) {
                      setTour(0);
                      navigate("Experiment Lab");
                    } else {
                      setTour(tour + 1);
                      navigate(
                        [
                          "Observatory",
                          "Ecosystem",
                          "Neural Lab",
                          "Experiment Lab",
                        ][tour],
                      );
                    }
                  }}
                >
                  {tour === 4 ? "Begin exploring" : "Next"}
                  <ArrowRight size={14} />
                </button>
              </>
            ) : (
              <>
                <div className="eyebrow">ECHO FIELD GUIDE</div>
                <h2 id="modal-title">Watch closely. Ask questions.</h2>
                <p>
                  Each organism uses a 24 → 32 → 24 → 16 → 7 feedforward
                  network. Outputs directly control actions. Offspring inherit
                  mutated parameters; no within-lifetime learning occurs.
                </p>
                <div className="guide-note">
                  <b>A disclosed starting prior</b>
                  <p>
                    Founders begin with seeded, sensor-seeking neural pathways
                    plus random variation. Survival is not evidence of
                    intelligence learned from scratch.
                  </p>
                </div>
                <div className="shortcuts">
                  <span>
                    Pause / resume<kbd>Space</kbd>
                  </span>
                  <span>
                    Single simulation tick<kbd>.</kbd>
                  </span>
                  <span>
                    Observatory / ecosystem / brain<kbd>1 / 2 / 3</kbd>
                  </span>
                  <span>
                    Exit spectator / close dialog<kbd>Esc</kbd>
                  </span>
                  <span>
                    Open field guide<kbd>?</kbd>
                  </span>
                </div>
                <button
                  className="primary-button"
                  onClick={() => {
                    setHelp(false);
                    setTour(1);
                  }}
                >
                  Take the short tour <ArrowRight size={14} />
                </button>
                <p className="fine-print">
                  All observations are local. Export snapshots to preserve
                  experiments. Replay retains 120 sampled world frames and exact
                  recorded action traces within bounded history.
                </p>
              </>
            )}
          </section>
        </div>
      )}
      {toast && (
        <div className="toast" role="status">
          <Check size={16} />
          <span>{toast}</span>
          <button
            className="icon-button"
            title="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
