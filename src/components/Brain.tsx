import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RotateCcw, ZoomIn, ZoomOut, Move3D } from "lucide-react";
import { LAYERS, INPUTS, OUTPUTS, type Organism } from "../engine/types";
export type BrainMode =
  "activity" | "connectome" | "heatmap" | "influence" | "difference";
export type Neuron = { layer: number; index: number };
type Edge = {
  layer: number;
  index: number;
  from: number;
  to: number;
  curve: THREE.QuadraticBezierCurve3;
};
function position(layer: number, index: number) {
  const count = LAYERS[layer],
    angle = (index / count) * Math.PI * 2 + layer * 0.32;
  const ring = layer === 0 ? 1.48 : layer === 4 ? 0.9 : 1.8;
  return new THREE.Vector3(
    (layer - 2) * 2.25 + Math.cos(angle * 3) * 0.09,
    Math.cos(angle) * ring,
    Math.sin(angle) * ring * 0.85,
  );
}
export function Brain({
  organism,
  comparison,
  mini = false,
  mode = "activity",
  showEdges = true,
  signals = true,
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
  useEffect(() => {
    const host = container.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      setFallback(true);
      return;
    }
    const canvas = renderer.domElement;
    host.appendChild(canvas);
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, quality === "low" ? 1 : 1.75),
    );
    renderer.setClearColor(0x080d14, 0);
    const scene = new THREE.Scene(),
      camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(mini ? 1 : 3.6, mini ? 0.8 : 2.4, mini ? 13.5 : 13.6);
    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.065;
    controls.enablePan = !mini;
    controls.enableZoom = !mini;
    controls.minDistance = 4;
    controls.maxDistance = 60;
    let fittedDistance = 14;
    controls.autoRotate = mini;
    controls.autoRotateSpeed = 0.22;
    api.current = {
      reset: () => {
        camera.position
          .set(3.6, 2.4, 13.6)
          .normalize()
          .multiplyScalar(fittedDistance);
        controls.target.set(0, 0, 0);
      },
      zoom: (f) =>
        camera.position
          .sub(controls.target)
          .multiplyScalar(f)
          .add(controls.target),
    };
    const neurons: Neuron[] = [],
      points: THREE.Vector3[] = [],
      offsets: number[] = [];
    for (let l = 0; l < 5; l++) {
      offsets.push(points.length);
      for (let i = 0; i < LAYERS[l]; i++) {
        points.push(position(l, i));
        neurons.push({ layer: l, index: i });
      }
    }
    const glowCanvas = document.createElement("canvas");
    glowCanvas.width = 64;
    glowCanvas.height = 64;
    const gc = glowCanvas.getContext("2d")!;
    const gradient = gc.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "white");
    gradient.addColorStop(0.16, "rgba(255,255,255,.9)");
    gradient.addColorStop(0.33, "rgba(255,255,255,.25)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    gc.fillStyle = gradient;
    gc.fillRect(0, 0, 64, 64);
    const texture = new THREE.CanvasTexture(glowCanvas);
    const nodeGeometry = new THREE.BufferGeometry().setFromPoints(points),
      nodeColors = new Float32Array(points.length * 3);
    nodeGeometry.setAttribute(
      "color",
      new THREE.BufferAttribute(nodeColors, 3),
    );
    const nodeMaterial = new THREE.PointsMaterial({
      size: mini ? 0.16 : 0.2,
      map: texture,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const nodes = new THREE.Points(nodeGeometry, nodeMaterial);
    scene.add(nodes);
    const coreMaterial = new THREE.PointsMaterial({
      size: 0.045,
      vertexColors: true,
    });
    scene.add(new THREE.Points(nodeGeometry, coreMaterial));
    const edges: Edge[] = [],
      segments = 8;
    const edgePositions: number[] = [];
    for (let l = 0; l < 4; l++)
      for (let j = 0; j < LAYERS[l + 1]; j++)
        for (let i = 0; i < LAYERS[l]; i++) {
          const from = offsets[l] + i,
            to = offsets[l + 1] + j,
            a = points[from],
            b = points[to];
          const mid = a.clone().lerp(b, 0.5);
          mid.y += Math.sin((i + j) * 0.37) * 0.22;
          mid.z += Math.cos((i - j) * 0.29) * 0.3;
          const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
          edges.push({ layer: l, index: j * LAYERS[l] + i, from, to, curve });
          const pts = curve.getPoints(segments);
          for (let k = 0; k < segments; k++)
            edgePositions.push(...pts[k].toArray(), ...pts[k + 1].toArray());
        }
    const edgeGeometry = new THREE.BufferGeometry();
    edgeGeometry.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(edgePositions, 3),
    );
    const edgeColors = new Float32Array(edgePositions.length);
    edgeGeometry.setAttribute(
      "color",
      new THREE.BufferAttribute(edgeColors, 3),
    );
    const edgeMaterial = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lines = new THREE.LineSegments(edgeGeometry, edgeMaterial);
    scene.add(lines);
    const pulseCount = 160,
      pulseGeometry = new THREE.BufferGeometry(),
      pulsePositions = new Float32Array(pulseCount * 3),
      pulseColors = new Float32Array(pulseCount * 3);
    pulseGeometry.setAttribute(
      "position",
      new THREE.BufferAttribute(pulsePositions, 3),
    );
    pulseGeometry.setAttribute(
      "color",
      new THREE.BufferAttribute(pulseColors, 3),
    );
    const pulseMaterial = new THREE.PointsMaterial({
      size: 0.09,
      map: texture,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
    const pulses = new THREE.Points(pulseGeometry, pulseMaterial);
    scene.add(pulses);
    const ringGeometry = new THREE.BufferGeometry().setFromPoints(
      Array.from(
        { length: 97 },
        (_, i) =>
          new THREE.Vector3(
            0,
            Math.cos((i / 96) * Math.PI * 2) * 2.1,
            Math.sin((i / 96) * Math.PI * 2) * 2.1,
          ),
      ),
    );
    const ringMaterial = new THREE.LineBasicMaterial({
      color: 0x72a899,
      transparent: true,
      opacity: 0.1,
    });
    for (let l = 0; l < 5; l++) {
      const ring = new THREE.Line(ringGeometry, ringMaterial);
      ring.position.x = (l - 2) * 2.25;
      scene.add(ring);
    }
    const grid = new THREE.GridHelper(16, 32, 0x142a2b, 0x102022);
    grid.position.y = -2.75;
    (grid.material as THREE.Material).transparent = true;
    (grid.material as THREE.Material).opacity = 0.22;
    scene.add(grid);
    const selection = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        wireframe: true,
        transparent: true,
        opacity: 0.7,
      }),
    );
    selection.visible = false;
    scene.add(selection);
    const raycaster = new THREE.Raycaster();
    raycaster.params.Points = { threshold: 0.16 };
    let startX = 0,
      startY = 0;
    const down = (e: PointerEvent) => {
      startX = e.clientX;
      startY = e.clientY;
    };
    const pick = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - startX, e.clientY - startY) > 4) return;
      const r = canvas.getBoundingClientRect();
      raycaster.setFromCamera(
        new THREE.Vector2(
          ((e.clientX - r.left) / r.width) * 2 - 1,
          (-(e.clientY - r.top) / r.height) * 2 + 1,
        ),
        camera,
      );
      const hit = raycaster.intersectObject(nodes)[0];
      if (hit?.index !== undefined) onNeuron?.(neurons[hit.index]);
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointerup", pick);
    let previousFit = 0;
    const resize = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      renderer.setSize(width, height);
      camera.aspect = Math.max(1, width) / Math.max(1, height);
      fittedDistance = Math.max(
        12,
        5.4 /
          (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect),
      );
      if (width > 0 && height > 0) {
        if (previousFit)
          camera.position
            .sub(controls.target)
            .multiplyScalar(fittedDistance / previousFit)
            .add(controls.target);
        else camera.position.normalize().multiplyScalar(fittedDistance);
        previousFit = fittedDistance;
      }
      camera.updateProjectionMatrix();
    });
    resize.observe(host);
    let frame = 0,
      lastUpdate = 0,
      ranked: { edge: Edge; strength: number }[] = [];
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const color = new THREE.Color(),
      positive = new THREE.Color("#63cbd3"),
      negative = new THREE.Color("#9f7ade"),
      hot = new THREE.Color("#eac593");
    const animate = (time: number) => {
      frame = requestAnimationFrame(animate);
      const d = data.current,
        b = d.organism.brain,
        a = d.organism.activations;
      if (time - lastUpdate > 85) {
        lastUpdate = time;
        neurons.forEach((n, k) => {
          const value = a[n.layer]?.[n.index] ?? 0;
          const visible = d.isolate < 0 || d.isolate === n.layer;
          const c = n.layer === 4 ? hot : value < 0 ? negative : positive;
          color
            .copy(c)
            .multiplyScalar(visible ? 0.35 + Math.abs(value) * 2.2 : 0.025);
          color.toArray(nodeColors, k * 3);
        });
        nodeGeometry.attributes.color.needsUpdate = true;
        ranked = [];
        edges.forEach((e, k) => {
          const weight = b.weights[e.layer][e.index],
            act = a[e.layer]?.[neurons[e.from].index] ?? 0,
            contribution = weight * act;
          let intensity =
            d.mode === "connectome"
              ? Math.min(0.8, Math.abs(weight) * 0.25 + 0.04)
              : Math.min(0.8, Math.abs(contribution) * 0.4 + 0.026);
          let visible =
            d.isolate < 0 || e.layer === d.isolate || e.layer + 1 === d.isolate;
          const target = d.neuron;
          if (target) {
            const incoming =
                e.layer + 1 === target.layer &&
                neurons[e.to].index === target.index,
              outgoing =
                e.layer === target.layer &&
                neurons[e.from].index === target.index;
            if (!incoming && !outgoing) intensity *= 0.025;
            else intensity = Math.max(0.25, intensity * 2);
          }
          if (d.mode === "influence") {
            const out = target?.layer === 4 ? target.index : 0;
            if (e.layer !== 3 || neurons[e.to].index !== out) intensity *= 0.02;
          }
          if (d.mode === "difference") {
            const old = d.comparison?.brain.weights[e.layer][e.index];
            intensity =
              old === undefined ? 0 : Math.min(1, Math.abs(weight - old) * 2);
          }
          if (d.strong && Math.abs(contribution) < 0.22) visible = false;
          if (d.quality === "low" && k % 3 !== 0) visible = false;
          color
            .copy(
              d.mode === "heatmap" ? hot : weight >= 0 ? positive : negative,
            )
            .multiplyScalar(visible ? intensity : 0);
          for (let j = 0; j < segments * 2; j++)
            color.toArray(edgeColors, (k * segments * 2 + j) * 3);
          if (visible && Math.abs(contribution) > 0.1)
            ranked.push({ edge: e, strength: Math.abs(contribution) });
        });
        edgeGeometry.attributes.color.needsUpdate = true;
        ranked.sort((a, b) => b.strength - a.strength);
        lines.visible = d.showEdges;
        if (d.neuron) {
          selection.visible = true;
          selection.position.copy(
            points[offsets[d.neuron.layer] + d.neuron.index],
          );
        } else selection.visible = false;
      }
      pulses.visible = d.signals && d.organism.alive && !reduced;
      for (let i = 0; i < pulseCount; i++) {
        const active = ranked[i % Math.max(1, ranked.length)];
        if (!active) {
          pulseColors.fill(0, i * 3, i * 3 + 3);
          continue;
        }
        const t = (time * 0.00035 + i * 0.618) % 1,
          p = active.edge.curve.getPoint(t);
        p.toArray(pulsePositions, i * 3);
        color.copy(positive).multiplyScalar(Math.min(1, active.strength) * 0.8);
        color.toArray(pulseColors, i * 3);
      }
      pulseGeometry.attributes.position.needsUpdate = true;
      pulseGeometry.attributes.color.needsUpdate = true;
      controls.autoRotate = mini && !reduced;
      controls.update();
      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(animate);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      controls.dispose();
      renderer.dispose();
      nodeGeometry.dispose();
      edgeGeometry.dispose();
      pulseGeometry.dispose();
      ringGeometry.dispose();
      texture.dispose();
      nodeMaterial.dispose();
      coreMaterial.dispose();
      edgeMaterial.dispose();
      pulseMaterial.dispose();
      ringMaterial.dispose();
      selection.geometry.dispose();
      (selection.material as THREE.Material).dispose();
      grid.geometry.dispose();
      (grid.material as THREE.Material).dispose();
      canvas.remove();
    };
  }, [mini]);
  return (
    <div className={`brain-view ${mini ? "mini" : ""}`}>
      <div className="brain-canvas" ref={container} />
      {fallback && (
        <div className="brain-fallback">
          <span>WebGL unavailable · exact 2D neural view</span>
          <svg viewBox="0 0 600 360">
            {LAYERS.slice(0, -1).flatMap((count, l) =>
              Array.from({ length: count }, (_, i) =>
                Array.from({ length: LAYERS[l + 1] }, (_, j) => (
                  <line
                    key={`${l}-${i}-${j}`}
                    x1={40 + l * 130}
                    y1={20 + (i / (count - 1)) * 320}
                    x2={40 + (l + 1) * 130}
                    y2={20 + (j / (LAYERS[l + 1] - 1)) * 320}
                    stroke={
                      organism.brain.weights[l][j * count + i] > 0
                        ? "#71d1c5"
                        : "#a18add"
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
                  fill="#8be5d4"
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
            <Move3D size={13} /> Drag to orbit · scroll to explore · click a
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
