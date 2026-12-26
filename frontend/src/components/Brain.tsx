import { useEffect, useRef, useState } from "react";
import { mountNeuralScene } from "./neural/scene";
import { RotateCcw, ZoomIn, ZoomOut, Move3D } from "lucide-react";
import { LAYERS, INPUTS, OUTPUTS, type Organism } from "../../../shared/types";
export type BrainMode =
  "activity" | "connectome" | "heatmap" | "influence" | "difference";
export type Neuron = { layer: number; index: number };
export function Brain({
  organism,
  comparison,
  mini = false,
  mode = "activity",
  showEdges = true,
  signals = true,
  motion = true,
  strong = false,
  isolate = -1,
  neuron,
  onNeuron,
  quality = "high",
}: {
  organism: Organism;
  comparison?: Organism | null;
  mini?: boolean;
  mode?: BrainMode;
  showEdges?: boolean;
  signals?: boolean;
  motion?: boolean;
  strong?: boolean;
  isolate?: number;
  neuron?: Neuron | null;
  onNeuron?: (n: Neuron) => void;
  quality?: string;
}) {
  const container = useRef<HTMLDivElement>(null),
    data = useRef({
      organism,
      comparison,
      mode,
      showEdges,
      signals,
      motion,
      strong,
      isolate,
      neuron,
      quality,
    });
  data.current = {
    organism,
    comparison,
    mode,
    showEdges,
    signals,
    motion,
    strong,
    isolate,
    neuron,
    quality,
  };
  const api = useRef<{
    reset: () => void;
    zoom: (factor: number) => void;
  } | null>(null);
  const [fallback, setFallback] = useState(false);
  const pick = useRef(onNeuron);
  pick.current = onNeuron;
  useEffect(() => {
    const host = container.current;
    if (!host) return;
    try {
      const scene = mountNeuralScene(
        host,
        () => data.current,
        mini,
        (n) => pick.current?.(n),
      );
      api.current = scene;
      setFallback(false);
      return () => {
        api.current = null;
        scene.dispose();
      };
    } catch (error) {
      console.warn(
        "Neural field unavailable; using the accessible SVG view.",
        error,
      );
      setFallback(true);
    }
  }, [mini, quality]);
  return (
    <div className={`brain-view ${mini ? "mini" : ""}`}>
      <div className="brain-atmosphere" aria-hidden="true" />
      <div className="brain-canvas" ref={container} />
      {!mini && (
        <div className="field-coordinate" aria-hidden="true">
          <i /> NEURAL FIELD <span>24 : 32 : 24 : 16 : 7</span>
        </div>
      )}
      {fallback && (
        <div className="brain-fallback">
          <span>WebGL unavailable · exact 2D neural view</span>
          <svg viewBox="0 0 600 360">
            {LAYERS.slice(0, -1).flatMap((count, l) =>
              Array.from({ length: count }, (_, i) =>
                Array.from({ length: LAYERS[l + 1] }, (_, j) => (
                  <path
                    key={`${l}-${i}-${j}`}
                    d={`M ${40 + l * 130} ${20 + (i / (count - 1)) * 320} C ${105 + l * 130} ${20 + (i / (count - 1)) * 320 + 15}, ${105 + l * 130} ${20 + (j / (LAYERS[l + 1] - 1)) * 320 - 15}, ${40 + (l + 1) * 130} ${20 + (j / (LAYERS[l + 1] - 1)) * 320}`}
                    fill="none"
                    stroke={
                      organism.brain.weights[l][j * count + i] > 0
                        ? "#96bdaa"
                        : "#9daeb7"
                    }
                    opacity={Math.min(
                      0.3,
                      Math.abs(organism.brain.weights[l][j * count + i]) * 0.1,
                    )}
                  />
                )),
              ),
            )}
            {LAYERS.flatMap((count, l) =>
              Array.from({ length: count }, (_, i) => (
                <circle
                  key={`${l}-${i}`}
                  cx={40 + l * 130}
                  cy={20 + (i / (count - 1)) * 320}
                  r="3"
                  fill="#b6c9bd"
                  opacity={
                    0.2 + Math.abs(organism.activations[l]?.[i] ?? 0) * 0.8
                  }
                  onClick={() => onNeuron?.({ layer: l, index: i })}
                />
              )),
            )}
          </svg>
        </div>
      )}
      {!mini && (
        <>
          <div className="brain-caption">
            <Move3D size={13} /> Orbit the field · scroll to explore · select a
            neuron
          </div>
          <div className="brain-tools">
            <button
              title="Zoom in on brain"
              onClick={() => api.current?.zoom(0.85)}
            >
              <ZoomIn size={14} />
            </button>
            <button
              title="Zoom out of brain"
              onClick={() => api.current?.zoom(1.18)}
            >
              <ZoomOut size={14} />
            </button>
            <button
              title="Reset neural camera"
              onClick={() => api.current?.reset()}
            >
              <RotateCcw size={14} />
            </button>
          </div>
          <div className="brain-layer-labels">
            {LAYERS.map((n, i) => (
              <span key={i}>
                {i === 0 ? "SENSORY" : i === 4 ? "MOTOR" : `HIDDEN ${i}`}
                <b>{n} neurons</b>
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
export function NeuronDetails({
  organism,
  neuron,
}: {
  organism: Organism;
  neuron: Neuron;
}) {
  const { layer, index } = neuron,
    activation = organism.activations[layer]?.[index] ?? 0;
  const bias = layer ? organism.brain.biases[layer - 1][index] : 0;
  const terms = layer
    ? Array.from({ length: LAYERS[layer - 1] }, (_, i) => ({
        i,
        w: organism.brain.weights[layer - 1][index * LAYERS[layer - 1] + i],
        a: organism.activations[layer - 1][i],
      })).sort((a, b) => Math.abs(b.w * b.a) - Math.abs(a.w * a.a))
    : [];
  return (
    <div className="microscope">
      <div className="eyebrow">NEURAL MICROSCOPE</div>
      <h3>
        {layer === 0
          ? INPUTS[index]
          : layer === 4
            ? OUTPUTS[index]
            : `Hidden ${layer} · neuron ${index}`}
      </h3>
      <div className="key-values">
        <span>
          Activation<b>{activation.toFixed(6)}</b>
        </span>
        <span>
          Bias<b>{bias.toFixed(6)}</b>
        </span>
        <span>
          Function
          <b>
            {layer === 0
              ? "Sensory encoding"
              : layer === 4 && index !== 1
                ? "sigmoid"
                : "tanh"}
          </b>
        </span>
      </div>
      {layer > 0 && (
        <>
          <code>
            a = {layer === 4 && index !== 1 ? "σ" : "tanh"}(Σ wᵢaᵢ + b)
          </code>
          <div className="eyebrow">STRONGEST LOCAL CONTRIBUTIONS</div>
          {terms.slice(0, 5).map((t) => (
            <div className="contribution" key={t.i}>
              <span>{layer === 1 ? INPUTS[t.i] : `Neuron ${t.i}`}</span>
              <code>
                {t.w.toFixed(3)} × {t.a.toFixed(3)}
              </code>
              <b>{(t.w * t.a).toFixed(4)}</b>
            </div>
          ))}
          <p className="fine-print">
            Local weighted contributions, not a complete causal explanation.
          </p>
        </>
      )}
    </div>
  );
}
