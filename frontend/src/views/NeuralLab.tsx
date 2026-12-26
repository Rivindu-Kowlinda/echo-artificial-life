import { useEffect, useMemo, useState } from "react";
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Download,
  Focus,
  Columns2,
  Scissors,
  RefreshCcw,
} from "lucide-react";
import type { Snapshot, Organism } from "../../../shared/types";
import { LAYERS, INPUTS, OUTPUTS } from "../../../shared/types";
import { infer, parameterCount } from "../../../shared/neural";
import {
  Brain,
  NeuronDetails,
  type Neuron,
  type BrainMode,
} from "../components/Brain";
import { World } from "../components/World";
import { Panel, Meter, Badge, EmptySelection } from "../components/ui";
import { send, download, eid, formatTime } from "../store";
export function NeuralLab({
  s,
  quality,
  onQualityChange,
}: {
  s: Snapshot;
  quality: string;
  onQualityChange: (value: string) => void;
}) {
  const [display, setDisplay] = useState("activity"),
    [frozen, setFrozen] = useState<Snapshot | null>(null),
    [edges, setEdges] = useState(true),
    [signals, setSignals] = useState(true),
    [motion, setMotion] = useState(true),
    [strong, setStrong] = useState(false),
    [isolate, setIsolate] = useState(-1),
    [neuron, setNeuron] = useState<Neuron | null>(null),
    [immersive, setImmersive] = useState(false),
    [split, setSplit] = useState(true),
    [surgery, setSurgery] = useState(false),
    [weightIndex, setWeightIndex] = useState(0),
    [weight, setWeight] = useState("0");
  useEffect(() => {
    setFrozen(null);
    setNeuron(null);
  }, [s.selected?.id]);
  useEffect(() => {
    const exit = (event: KeyboardEvent) => {
      if (event.key === "Escape") setImmersive(false);
    };
    window.addEventListener("keydown", exit);
    return () => window.removeEventListener("keydown", exit);
  }, []);
  const frame = frozen ?? s;
  const o = frame.selected;
  const compare = useMemo(
    () =>
      frame.comparison && o
        ? {
            ...frame.comparison,
            sensors: o.sensors,
            activations: infer(frame.comparison.brain, o.sensors),
            outputs: infer(frame.comparison.brain, o.sensors)[4],
          }
        : null,
    [frame.comparison, o],
  );
  if (!o) return <EmptySelection />;
  // Compare only external proximity channels, not health, bias or bearings.
  const strongestInput = [5, 9, 12, 18].reduce(
    (best, i) => (o.sensors[i] > o.sensors[best] ? i : best),
    5,
  );
  const inspectChannel = (layer: number, index: number) =>
    setNeuron(
      neuron?.layer === layer && neuron.index === index
        ? null
        : { layer, index },
    );
  const strongestOutput = o.outputs.reduce(
    (best, value, i) =>
      Math.abs(value) > Math.abs(o.outputs[best]) ? i : best,
    0,
  );
  const activity =
    o.activations
      .slice(1)
      .flat()
      .reduce((sum, a) => sum + Math.abs(a), 0) / 79;
  const event = [...frame.events]
    .reverse()
    .find((e) => e.organism === o.id || e.other === o.id);
  const observationTime = !o.alive ? (o.death ?? frame.time) : frame.time;
  const observation = frozen
    ? "HELD FRAME"
    : frame.replay
      ? "RECORDED"
      : !o.alive
        ? "ARCHIVED"
        : frame.paused
          ? "PAUSED"
          : "LIVE";
  const mode = (display === "comparison" ? "activity" : display) as BrainMode;
  return (
    <div
      className={`view neural-lab ${immersive ? "immersive-lab" : ""}`}
      data-observation-tick={frame.tick}
      data-subject-id={o.id}
    >
      <div className="neural-intro">
        <div>
          <div className="eyebrow">ECHO / EXPERIMENTAL INTELLIGENCE</div>
          <h1>
            Neural observatory<span>.</span>
          </h1>
          <p>One organism, observed from perception to action.</p>
        </div>
        <div className="neural-specimen">
          <span>SUBJECT UNDER OBSERVATION</span>
          <strong>
            {eid(o.id)}
            <i> / G{o.generation}</i>
          </strong>
          <label>
            <select
              aria-label="Selected organism across all views"
              value={o.id}
              disabled={s.replay}
              onChange={(e) =>
                send({ type: "select", id: Number(e.target.value) })
              }
            >
              <optgroup label="Living organisms">
                {s.archived
                  .filter((a) => a.alive)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {eid(a.id)} · {a.role} · G{a.generation}
                    </option>
                  ))}
              </optgroup>
              <optgroup label="Archived organisms">
                {s.archived
                  .filter((a) => !a.alive)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {eid(a.id)} · G{a.generation} · deceased
                    </option>
                  ))}
              </optgroup>
            </select>
          </label>
        </div>
      </div>
      <div className="lab-toolbar">
        <div
          className="segmented"
          role="tablist"
          aria-label="Neural visualization mode"
          onKeyDown={(event) => {
            if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
              return;
            event.preventDefault();
            const tabs = Array.from(
              event.currentTarget.querySelectorAll<HTMLButtonElement>(
                '[role="tab"]',
              ),
            );
            const current = tabs.indexOf(event.target as HTMLButtonElement);
            const next =
              event.key === "Home"
                ? 0
                : event.key === "End"
                  ? tabs.length - 1
                  : (current +
                      (event.key === "ArrowRight" ? 1 : -1) +
                      tabs.length) %
                    tabs.length;
            tabs[next].focus();
            tabs[next].click();
          }}
        >
          {[
            ["activity", "Live activity"],
            ["connectome", "Connectome"],
            ["heatmap", "Heatmap"],
            ["influence", "Influence"],
            ["comparison", "Compare brains"],
            ["difference", "Evolution difference"],
          ].map(([value, label]) => (
            <button
              className={display === value ? "active" : ""}
              role="tab"
              aria-selected={display === value}
              tabIndex={display === value ? 0 : -1}
              onClick={() => {
                setDisplay(value);
                if (value === "difference" && o.parent)
                  send({ type: "compare", id: o.parent });
              }}
              key={value}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="toolbar-actions">
          <button
            title="Freeze this inference frame"
            className={frozen ? "active" : ""}
            onClick={() =>
              setFrozen(frozen ? null : { ...structuredClone(s), paused: true })
            }
          >
            {frozen ? <Play size={15} /> : <Pause size={15} />}
            <span>{frozen ? "Unfreeze" : "Freeze"}</span>
          </button>
          <button
            title="Toggle world and brain split view"
            className={split ? "active" : ""}
            onClick={() => setSplit(!split)}
          >
            <Columns2 size={15} />
          </button>
          <button
            title={
              immersive
                ? "Exit immersive neural view"
                : "Enter immersive neural view"
            }
            onClick={() => setImmersive(!immersive)}
          >
            {immersive ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
        </div>
      </div>
      <div className="lab-status">
        <span>
          <i className="status-dot" />
          {eid(o.id)} <i>·</i> {o.name} <i>·</i> {o.role}
        </span>
        <span>
          {frozen
            ? "FROZEN INFERENCE FRAME"
            : !o.alive
              ? "FINAL INFERENCE · DECEASED"
              : s.replay
                ? "RECORDED INFERENCE"
                : s.paused
                  ? "PAUSED INFERENCE"
                  : "LIVE NEURAL INFERENCE"}{" "}
          <i>·</i> {parameterCount().toLocaleString()} parameters
        </span>
      </div>
      {(display === "comparison" || display === "difference") && (
        <div className="comparison-select">
          <label>
            Compare {eid(o.id)} with{" "}
            <select
              aria-label="Comparison organism"
              disabled={!!frozen}
              value={frame.comparison?.id ?? ""}
              onChange={(e) =>
                send({
                  type: "compare",
                  id: e.target.value ? Number(e.target.value) : null,
                })
              }
            >
              <option value="">Choose an organism</option>
              {s.archived
                .filter((a) => a.id !== o.id)
                .map((a) => (
                  <option key={a.id} value={a.id}>
                    {eid(a.id)} · gen {a.generation}
                    {a.id === o.parent ? " · parent" : ""}
                    {a.alive ? "" : " · deceased"}
                  </option>
                ))}
            </select>
          </label>
          <span>
            {display === "comparison"
              ? "Both brains evaluated on the selected organism’s identical sensory input."
              : "Connection brightness encodes absolute parameter difference."}
          </span>
        </div>
      )}
      <div
        className={`signature-layout ${split ? "" : "without-world"} ${display === "comparison" ? "compare-layout" : ""}`}
      >
        {split && (
          <div className="signature-world">
            <div className="section-label">
              01 <span>STIMULUS / WORLD</span>
            </div>
            <div className="subject-lock" key={o.id}>
              <span className="subject-reticle" aria-hidden="true" />
              <World snapshot={frame} follow />
            </div>
            <div className="subject-coordinates">
              <span>
                {eid(o.id)} / {o.alive ? "SUBJECT LOCK" : "LAST POSITION"}
              </span>
              <b>
                {o.x.toFixed(0)} : {o.y.toFixed(0)}
              </b>
            </div>
            <div className="signature-world-info">
              <Badge>{o.behaviour}</Badge>
              <span>{o.speed.toFixed(2)} units/s</span>
            </div>
            <div className="sensory-mini">
              <div className="eyebrow">WHAT IT CAN PERCEIVE</div>
              {[0, 5, 9, 13, 18].map((i) => (
                <button
                  key={i}
                  className="channel-inspect"
                  aria-label={`Inspect sensory channel: ${INPUTS[i]}`}
                  aria-pressed={neuron?.layer === 0 && neuron.index === i}
                  onClick={() => inspectChannel(0, i)}
                >
                  <Meter
                    label={INPUTS[i]}
                    value={o.sensors[i]}
                    color={i === 9 ? "purple" : "mint"}
                  />
                </button>
              ))}
              <p className="channel-hint">
                Select a channel to trace its connections.
              </p>
            </div>
          </div>
        )}
        <div className="signature-brain">
          <div className="section-label">
            02 <span>INFERENCE / NEURAL FIELD</span>
            <b>
              {quality === "low"
                ? "103 / 2,032 · reduced detail"
                : "103 neurons · 2,032 filaments"}
            </b>
          </div>
          <div className="field-readout">
            <span>
              <i className={observation === "LIVE" ? "live-dot" : ""} />
              {observation} / {formatTime(observationTime)}
            </span>
            <span>
              MEAN |ACTIVATION| <b>{activity.toFixed(3)}</b>
            </span>
          </div>
          <Brain
            organism={o}
            comparison={compare}
            mode={mode}
            showEdges={edges}
            motion={motion}
            signals={
              signals && !frozen && !frame.paused && o.alive && !frame.replay
            }
            strong={strong}
            isolate={isolate}
            neuron={neuron}
            onNeuron={setNeuron}
            quality={quality}
          />
          {display === "comparison" && compare && (
            <div className="comparison-brain">
              <div className="section-label">
                {eid(compare.id)} <span>SAME SENSORY INPUT</span>
              </div>
              <Brain
                organism={compare}
                mode={mode}
                showEdges={edges}
                motion={motion}
                signals={
                  signals && !frozen && !s.paused && compare.alive && !s.replay
                }
                quality={quality}
              />
            </div>
          )}
          <div className="brain-legend">
            {mode === "heatmap" ? (
              <>
                <span>
                  <i className="amber" />
                  Weighted input magnitude
                </span>
                <span>Brighter = greater contribution</span>
              </>
            ) : (
              <>
                <span>
                  <i className="blue" />
                  {mode === "difference"
                    ? "Positive change"
                    : "Positive weight"}
                </span>
                <span>
                  <i className="purple" />
                  {mode === "difference"
                    ? "Negative change"
                    : "Negative weight"}
                </span>
                <span>
                  <i className="amber" />
                  Motor output
                </span>
              </>
            )}
          </div>
        </div>
        <div className="intelligence-monitor">
          <div className="section-label">
            03 <span>RESPONSE / MOTOR</span>
          </div>
          <div className="response-heading">
            <span>INTELLIGENCE MONITOR</span>
            <strong>{o.behaviour}</strong>
            <small>Observed behaviour · {eid(o.id)}</small>
          </div>
          <div className="monitor-block">
            <div className="eyebrow">
              CONTROL OUTPUTS <span>0 — 1 / TURN ±1</span>
            </div>
            {OUTPUTS.map((label, i) => (
              <button
                key={label}
                className="channel-inspect"
                aria-label={`Inspect motor channel: ${label}`}
                aria-pressed={neuron?.layer === 4 && neuron.index === i}
                onClick={() => inspectChannel(4, i)}
              >
                <Meter
                  label={label}
                  value={o.outputs[i]}
                  color={i === 1 ? "purple" : i === 6 ? "amber" : "mint"}
                />
              </button>
            ))}
          </div>
          <div className="monitor-block">
            <div className="eyebrow">PHYSICAL CONSEQUENCES</div>
            <div className="key-values">
              <span>
                Speed<b>{o.speed.toFixed(3)} u/s</b>
              </span>
              <span>
                Turning<b>{o.turn.toFixed(3)} rad/s</b>
              </span>
              <span>
                Energy gained<b>+{o.gained.toFixed(2)}</b>
              </span>
              <span>
                Energy spent<b>−{o.spent.toFixed(2)}</b>
              </span>
            </div>
          </div>
          <div className="monitor-note">
            <i className="status-dot" /> Sensors → inference → action
            <p>
              {!o.alive && (
                <>Archived inference; world shows the current population. </>
              )}
              Brightness follows measured activity. Filament sway is ambient;
              pulse travel illustrates flow, not inference latency.
            </p>
          </div>
        </div>
      </div>
      <div
        className="observation-chain"
        aria-label="Observed stimulus to action"
      >
        <div>
          <small>01 / EXTERNAL STIMULUS</small>
          <span>
            {o.sensors[strongestInput] > 0
              ? INPUTS[strongestInput]
              : "No nearby stimulus"}
          </span>
          <b>{o.sensors[strongestInput].toFixed(3)}</b>
        </div>
        <i aria-hidden="true">⟶</i>
        <div>
          <small>02 / INFERENCE</small>
          <span>24 → 32 → 24 → 16 → 7</span>
          <b>
            {activity.toFixed(3)} <em>mean |a|</em>
          </b>
        </div>
        <i aria-hidden="true">⟶</i>
        <div>
          <small>03 / STRONGEST OUTPUT</small>
          <span>{OUTPUTS[strongestOutput]}</span>
          <b>{o.outputs[strongestOutput].toFixed(3)}</b>
        </div>
        <i aria-hidden="true">⟶</i>
        <div>
          <small>04 / PHYSICAL STATE</small>
          <span>{o.behaviour}</span>
          <b>
            {o.speed.toFixed(2)} <em>u/s</em>
          </b>
        </div>
      </div>
      <div className="neural-event" key={`${o.id}-${event?.id ?? "waiting"}`}>
        <span className="event-mark" aria-hidden="true" />
        <small>LATEST SUBJECT EVENT</small>
        <p>
          {event?.message ??
            "No event for this organism in the retained stream."}
        </p>
        <time>{event ? formatTime(event.time) : "—"}</time>
      </div>
      <div className="neural-controls">
        <label>
          <input
            type="checkbox"
            checked={edges}
            onChange={(e) => setEdges(e.target.checked)}
          />{" "}
          Show filaments
        </label>
        <label>
          <input
            type="checkbox"
            checked={signals}
            onChange={(e) => setSignals(e.target.checked)}
          />{" "}
          Signal pulses
        </label>
        <label>
          <input
            type="checkbox"
            checked={motion}
            onChange={(e) => setMotion(e.target.checked)}
          />{" "}
          Filament motion
        </label>
        <label>
          <input
            type="checkbox"
            checked={strong}
            onChange={(e) => setStrong(e.target.checked)}
          />{" "}
          Strong pathways only
        </label>
        <label>
          Isolate layer{" "}
          <select value={isolate} onChange={(e) => setIsolate(+e.target.value)}>
            <option value={-1}>All layers</option>
            {LAYERS.map((n, i) => (
              <option key={i} value={i}>
                {i === 0 ? "Inputs" : i === 4 ? "Outputs" : `Hidden ${i}`}
              </option>
            ))}
          </select>
        </label>
        <label>
          Detail{" "}
          <select
            aria-label="Neural rendering detail"
            value={quality}
            onChange={(e) => onQualityChange(e.target.value)}
          >
            <option value="high">Full</option>
            <option value="low">Reduced</option>
          </select>
        </label>
        <button onClick={() => setNeuron(null)}>Clear neuron focus</button>
        <button
          onClick={() =>
            download(
              {
                id: o.id,
                brain: o.brain,
                sensors: o.sensors,
                activations: o.activations,
              },
              `${eid(o.id)}-neural-data.json`,
            )
          }
        >
          <Download size={13} /> Neural data
        </button>
      </div>
      {!immersive && (
        <div className="neural-detail-grid">
          <Panel
            title="A window into the computation"
            eyebrow="NEURAL MICROSCOPE"
          >
            {neuron ? (
              <NeuronDetails organism={o} neuron={neuron} />
            ) : (
              <div className="microscope-placeholder">
                <Focus size={28} />
                <div>
                  <h3>Select any neuron in the network</h3>
                  <p>
                    Inspect its activation, bias, incoming signals, and exact
                    weighted contributions.
                  </p>
                </div>
                <select
                  aria-label="Inspect a neuron"
                  value=""
                  onChange={(e) => {
                    const [layer, index] = e.target.value
                      .split("-")
                      .map(Number);
                    setNeuron({ layer, index });
                  }}
                >
                  <option value="">Or select a neuron…</option>
                  {LAYERS.flatMap((n, l) =>
                    Array.from({ length: n }, (_, i) => (
                      <option key={`${l}-${i}`} value={`${l}-${i}`}>
                        {l === 0
                          ? INPUTS[i]
                          : l === 4
                            ? OUTPUTS[i]
                            : `Hidden ${l} · ${i}`}
                      </option>
                    )),
                  )}
                </select>
              </div>
            )}
          </Panel>
          <Panel
            title="Experimental intervention"
            eyebrow="BRAIN SURGERY"
            action={<Scissors size={16} />}
          >
            <p className="muted">
              Edit one real parameter and observe the consequences. Manual
              variants and their descendants are labelled separately from
              evolved mutations.
            </p>
            <button
              className="secondary-button"
              disabled={!o.alive || s.replay || !!frozen}
              onClick={() => setSurgery(!surgery)}
            >
              {surgery ? "Close editor" : "Open parameter editor"}
            </button>
            {surgery && o.alive && !s.replay && !frozen && (
              <div className="surgery-editor">
                <label>
                  Layer{" "}
                  <select
                    value={neuron?.layer ? neuron.layer - 1 : 0}
                    onChange={(e) =>
                      setNeuron({ layer: +e.target.value + 1, index: 0 })
                    }
                  >
                    {[0, 1, 2, 3].map((i) => (
                      <option key={i} value={i}>
                        Connection layer {i + 1}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Weight index
                  <input
                    type="number"
                    min="0"
                    max={
                      (o.brain.weights[(neuron?.layer || 1) - 1]?.length ?? 1) -
                      1
                    }
                    value={weightIndex}
                    onChange={(e) => setWeightIndex(+e.target.value)}
                  />
                </label>
                <label>
                  Value (−8…8)
                  <input
                    type="number"
                    min="-8"
                    max="8"
                    step=".05"
                    value={weight}
                    onChange={(e) => setWeight(e.target.value)}
                  />
                </label>
                <div className="button-row">
                  <button
                    onClick={() =>
                      send({
                        type: "surgery",
                        layer: (neuron?.layer || 1) - 1,
                        index: weightIndex,
                        value: Number(weight),
                        kind: "weight",
                      })
                    }
                  >
                    Apply weight
                  </button>
                  <button
                    onClick={() =>
                      send({
                        type: "surgery",
                        layer: (neuron?.layer || 1) - 1,
                        index: neuron?.index ?? 0,
                        value: Number(weight),
                        kind: "bias",
                      })
                    }
                  >
                    Apply bias
                  </button>
                  <button onClick={() => send({ type: "restoreBrain" })}>
                    <RefreshCcw size={12} /> Restore
                  </button>
                </div>
                <small>
                  Current weight:{" "}
                  {o.brain.weights[(neuron?.layer || 1) - 1]?.[
                    weightIndex
                  ]?.toFixed(5) ?? "invalid index"}
                </small>
              </div>
            )}
            {o.edited && (
              <Badge tone="amber">MANUAL EXPERIMENTAL VARIANT</Badge>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
}
