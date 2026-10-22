import { useMemo, useState } from "react";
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
import type { Snapshot, Organism } from "../engine/types";
import { LAYERS, INPUTS, OUTPUTS } from "../engine/types";
import { infer, parameterCount } from "../engine/neural";
import {
  Brain,
  NeuronDetails,
  type Neuron,
  type BrainMode,
} from "../components/Brain";
import { World } from "../components/World";
import { Panel, Meter, Badge, EmptySelection } from "../components/ui";
import { send, download, eid } from "../store";
export function NeuralLab({ s, quality }: { s: Snapshot; quality: string }) {
  const [display, setDisplay] = useState("activity"),
    [frozen, setFrozen] = useState<Organism | null>(null),
    [edges, setEdges] = useState(true),
    [signals, setSignals] = useState(true),
    [strong, setStrong] = useState(false),
    [isolate, setIsolate] = useState(-1),
    [neuron, setNeuron] = useState<Neuron | null>(null),
    [immersive, setImmersive] = useState(false),
    [split, setSplit] = useState(true),
    [surgery, setSurgery] = useState(false),
    [weightIndex, setWeightIndex] = useState(0),
    [weight, setWeight] = useState("0");
  const o = frozen ?? s.selected;
  const compare = useMemo(
    () =>
      s.comparison && o
        ? {
            ...s.comparison,
            sensors: o.sensors,
            activations: infer(s.comparison.brain, o.sensors),
            outputs: infer(s.comparison.brain, o.sensors)[4],
          }
        : null,
    [s.comparison, o],
  );
  if (!o) return <EmptySelection />;
  const mode = (display === "comparison" ? "activity" : display) as BrainMode;
  return (
    <div className={`view neural-lab ${immersive ? "immersive-lab" : ""}`}>
      <div className="lab-toolbar">
        <div className="segmented">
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
              setFrozen(frozen ? null : structuredClone(s.selected))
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
              value={s.comparison?.id ?? ""}
              onChange={(e) =>
                send({ type: "compare", id: Number(e.target.value) })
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
              01 <span>THE LIVING WORLD</span>
            </div>
            <World snapshot={s} follow />
            <div className="signature-world-info">
              <Badge>{o.behaviour}</Badge>
              <span>{o.speed.toFixed(2)} units/s</span>
            </div>
            <div className="sensory-mini">
              <div className="eyebrow">WHAT IT CAN PERCEIVE</div>
              {[0, 5, 9, 13, 18].map((i) => (
                <Meter
                  key={i}
                  label={INPUTS[i]}
                  value={o.sensors[i]}
                  color={i === 9 ? "purple" : "mint"}
                />
              ))}
            </div>
          </div>
        )}
        <div className="signature-brain">
          <div className="section-label">
            02 <span>THE NEURAL BRAIN</span>
            <b>
              {quality === "low"
                ? "103 neurons / edges sampled 1:3"
                : "103 neurons / 2,032 connections"}
            </b>
          </div>
          <Brain
            organism={o}
            comparison={compare}
            mode={mode}
            showEdges={edges}
            signals={signals && !frozen && !s.paused && o.alive && !s.replay}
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
                signals={
                  signals && !frozen && !s.paused && compare.alive && !s.replay
                }
                quality={quality}
              />
            </div>
          )}
          <div className="brain-legend">
            <span>
              <i className="blue" />
              Positive weight
            </span>
            <span>
              <i className="purple" />
              Negative weight
            </span>
            <span>
              <i className="amber" />
              Motor output
            </span>
          </div>
        </div>
        <div className="intelligence-monitor">
          <div className="section-label">
            03 <span>INTELLIGENCE MONITOR</span>
          </div>
          <div className="monitor-block">
            <div className="eyebrow">CONTROL OUTPUTS</div>
            {OUTPUTS.map((label, i) => (
              <Meter
                key={label}
                label={label}
                value={o.outputs[i]}
                color={i === 1 ? "purple" : i === 6 ? "amber" : "mint"}
              />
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
              Signals depict numerical inference. Pulse travel time is
              illustrative.
            </p>
          </div>
        </div>
      </div>
      <div className="neural-controls">
        <label>
          <input
            type="checkbox"
            checked={edges}
            onChange={(e) => setEdges(e.target.checked)}
          />{" "}
          All connections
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
