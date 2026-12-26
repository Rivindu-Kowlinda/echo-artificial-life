import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import type { Organism } from "../../../../shared/types";
import type { BrainMode, Neuron } from "../Brain";
import {
  createTopology,
  drift,
  filamentGeometry,
  filamentVertex,
  filamentFragment,
  nodeVertex,
  nodeFragment,
} from "./field";

export type SceneData = {
  organism: Organism;
  comparison?: Organism | null;
  mode: BrainMode;
  showEdges: boolean;
  signals: boolean;
  motion: boolean;
  strong: boolean;
  isolate: number;
  neuron?: Neuron | null;
  quality: string;
};
export function mountNeuralScene(
  host: HTMLDivElement,
  read: () => SceneData,
  mini: boolean,
  onNeuron: (n: Neuron) => void,
) {
  const low = read().quality === "low";
  const renderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: !low,
    powerPreference: "high-performance",
  });
  const ratio = Math.min(devicePixelRatio, low ? 1 : 1.65);
  renderer.setPixelRatio(ratio);
  // An opaque dark field keeps additive filaments luminous. A transparent canvas
  // accumulates alpha along faint overlapping wires and composites a dark veil.
  renderer.setClearColor(0x0c1011, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const canvas = renderer.domElement;
  canvas.setAttribute(
    "aria-label",
    "Interactive neural field: 103 neurons and 2,032 real weighted connections",
  );
  canvas.setAttribute("role", "img");
  canvas.dataset.renderer = "filament-field";
  host.appendChild(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  const initialDirection = new THREE.Vector3(4.2, 2.4, 13.6).normalize();
  camera.position.copy(initialDirection).multiplyScalar(14);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.045;
  controls.enablePan = !mini;
  controls.enableZoom = !mini;
  controls.rotateSpeed = 0.48;
  controls.zoomSpeed = 0.65;
  controls.minDistance = 5;
  controls.maxDistance = 45;
  controls.autoRotate = false;
  const topology = createTopology();
  const { points, neurons, offsets, edges } = topology;
  const segments = low || mini ? 12 : 28;
  const field = filamentGeometry(edges, segments);
  const targetColors = new Float32Array(edges.length * 3);
  const targetEnergy = new Float32Array(edges.length);
  const sharedUniforms = { uTime: { value: 0 }, uReveal: { value: 0 } };
  const filamentMaterial = new THREE.ShaderMaterial({
    vertexShader: filamentVertex,
    fragmentShader: filamentFragment,
    uniforms: {
      ...sharedUniforms,
      uFlow: { value: 0 },
      uSignals: { value: 0 },
      uPass: { value: 1 },
      uExposure: { value: mini ? 0.45 : 1 },
      uResolution: { value: new THREE.Vector2(1, 1) },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  // Both passes trace the same 2,032 weights: a quiet structural underglow
  // keeps inactive routes legible, and a finer core carries live contribution.
  const underlayMaterial = new THREE.ShaderMaterial({
    vertexShader: filamentVertex,
    fragmentShader: filamentFragment,
    uniforms: {
      ...sharedUniforms,
      uFlow: { value: 0 },
      uSignals: { value: 0 },
      uPass: { value: 0 },
      uExposure: { value: mini ? 0.45 : 1 },
      uResolution: { value: new THREE.Vector2(1, 1) },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const underlay = new THREE.Mesh(field.geometry, underlayMaterial);
  underlay.frustumCulled = false;
  scene.add(underlay);
  const wires = new THREE.Mesh(field.geometry, filamentMaterial);
  wires.frustumCulled = false;
  scene.add(wires);
  const nodePositions = new Float32Array(points.length * 3);
  const nodeColors = new Float32Array(points.length * 3),
    nodeEnergy = new Float32Array(points.length),
    nodePhase = new Float32Array(points.length);
  points.forEach((p, i) => {
    p.toArray(nodePositions, i * 3);
    nodePhase[i] = i * 1.618;
  });
  const targetNodeColors = new Float32Array(nodeColors.length);
  const targetNodeEnergy = new Float32Array(nodeEnergy.length);
  const nodeGeometry = new THREE.BufferGeometry();
  nodeGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(nodePositions, 3),
  );
  nodeGeometry.setAttribute("aColor", new THREE.BufferAttribute(nodeColors, 3));
  nodeGeometry.setAttribute(
    "aEnergy",
    new THREE.BufferAttribute(nodeEnergy, 1),
  );
  nodeGeometry.setAttribute("aPhase", new THREE.BufferAttribute(nodePhase, 1));
  const nodeMaterial = new THREE.ShaderMaterial({
    vertexShader: nodeVertex,
    fragmentShader: nodeFragment,
    uniforms: {
      ...sharedUniforms,
      uPixelRatio: { value: ratio },
      uScale: { value: mini ? 0.65 : 1 },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
  });
  const nodes = new THREE.Points(nodeGeometry, nodeMaterial);
  nodes.frustumCulled = false;
  scene.add(nodes);
  const guides: THREE.LineLoop[] = [];
  const guideMaterial = new THREE.LineBasicMaterial({
    color: 0x839b91,
    transparent: true,
    opacity: 0.075,
    depthWrite: false,
  });
  if (!mini) {
    for (let layer = 0; layer < 5; layer++) {
      const ring = [1.48, 1.84, 1.76, 1.6, 0.96][layer];
      const path = Array.from({ length: 96 }, (_, i) => {
        const angle = (i / 96) * Math.PI * 2;
        return new THREE.Vector3(
          (layer - 2) * 2.15,
          Math.cos(angle) * ring,
          Math.sin(angle) * ring * 0.86,
        );
      });
      const guide = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(path),
        guideMaterial,
      );
      guides.push(guide);
      scene.add(guide);
    }
  }
  const selection = new THREE.Mesh(
    new THREE.RingGeometry(0.145, 0.154, 48),
    new THREE.MeshBasicMaterial({
      color: 0xb9c9bb,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  );
  selection.visible = false;
  scene.add(selection);

  // Low-luminance dust is environmental decoration, never an extra neuron or data mark.
  const dustPositions = new Float32Array((mini || low ? 20 : 64) * 3);
  for (let i = 0; i < dustPositions.length / 3; i++) {
    dustPositions[i * 3] = Math.sin(i * 127.1) * 8;
    dustPositions[i * 3 + 1] = Math.cos(i * 311.7) * 4.3;
    dustPositions[i * 3 + 2] = Math.sin(i * 74.7) * 5 - 1.5;
  }
  const dustGeometry = new THREE.BufferGeometry();
  dustGeometry.setAttribute(
    "position",
    new THREE.BufferAttribute(dustPositions, 3),
  );
  const dustMaterial = new THREE.PointsMaterial({
    color: 0x687d71,
    size: 0.016,
    transparent: true,
    opacity: 0.23,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dust = new THREE.Points(dustGeometry, dustMaterial);
  scene.add(dust);

  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  let reduced = motionPreference.matches,
    inView = true,
    disposed = false;
  const motionChanged = () => {
    reduced = motionPreference.matches;
  };
  motionPreference.addEventListener("change", motionChanged);
  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
  });
  visibility.observe(host);
  let fittedDistance = 14,
    previousFit = 0;
  let resetTarget: THREE.Vector3 | null = null,
    zoomTarget: THREE.Vector3 | null = null;
  const resize = new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect;
    renderer.setSize(width, height);
    camera.aspect = Math.max(1, width) / Math.max(1, height);
    // Fit the whole sculptural envelope, with room around its luminous silhouette.
    fittedDistance = Math.max(
      10.5,
      4.9 /
        (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect),
    );
    if (width > 0 && height > 0) {
      camera.position
        .sub(controls.target)
        .multiplyScalar(
          previousFit
            ? fittedDistance / previousFit
            : fittedDistance / camera.position.length(),
        )
        .add(controls.target);
      previousFit = fittedDistance;
    }
    camera.updateProjectionMatrix();
    const exposure = mini ? 0.45 : THREE.MathUtils.clamp(width / 650, 0.6, 1);
    filamentMaterial.uniforms.uExposure.value = exposure;
    underlayMaterial.uniforms.uExposure.value = exposure;
    filamentMaterial.uniforms.uResolution.value.set(
      Math.max(1, width),
      Math.max(1, height),
    );
    underlayMaterial.uniforms.uResolution.value.set(
      Math.max(1, width),
      Math.max(1, height),
    );
  });
  resize.observe(host);
  const raycaster = new THREE.Raycaster();
  raycaster.params.Points = { threshold: 0.13 };
  let startX = 0,
    startY = 0;
  const pointerDown = (event: PointerEvent) => {
    startX = event.clientX;
    startY = event.clientY;
    resetTarget = null;
    zoomTarget = null;
  };
  const pick = (event: PointerEvent) => {
    if (Math.hypot(event.clientX - startX, event.clientY - startY) > 4) return;
    const rect = canvas.getBoundingClientRect();
    raycaster.setFromCamera(
      new THREE.Vector2(
        ((event.clientX - rect.left) / rect.width) * 2 - 1,
        (-(event.clientY - rect.top) / rect.height) * 2 + 1,
      ),
      camera,
    );
    const hit = raycaster.intersectObject(nodes)[0];
    if (hit?.index !== undefined) onNeuron(neurons[hit.index]);
  };
  canvas.addEventListener("pointerdown", pointerDown);
  canvas.addEventListener("pointerup", pick);
  let frame = 0,
    previousTime = 0,
    visualTime = 0,
    flowTime = 0,
    lastUpdate = -1000,
    subject = read().organism.id,
    reveal = 0;
  const positive = new THREE.Color("#96bdaa"),
    negative = new THREE.Color("#9daeb7"),
    motor = new THREE.Color("#d1ad7d");
  const color = new THREE.Color(),
    p = new THREE.Vector3();
  let elapsed = 0,
    frames = 0;
  function render(time: number) {
    if (disposed) return;
    frame = requestAnimationFrame(render);
    const dt = Math.min(0.05, (time - previousTime) / 1000 || 0.016);
    previousTime = time;
    if (document.hidden || !inView) return;
    const started = performance.now(),
      d = read();
    if (subject !== d.organism.id) {
      subject = d.organism.id;
      reveal = 0.24;
      lastUpdate = -1000;
      field.colors.fill(0);
      field.energy.fill(0);
      nodeColors.fill(0);
      nodeEnergy.fill(0);
    }
    if (!reduced && d.motion) visualTime += dt;
    if (!reduced && d.signals && d.organism.alive) flowTime += dt;
    reveal += (1 - reveal) * (reduced ? 1 : 1 - Math.exp(-dt * 3.7));
    sharedUniforms.uTime.value = visualTime;
    sharedUniforms.uReveal.value = reveal;
    filamentMaterial.uniforms.uFlow.value = flowTime;
    filamentMaterial.uniforms.uSignals.value =
      !reduced && d.signals && d.organism.alive ? 1 : 0;
    wires.visible = d.showEdges;
    underlay.visible = d.showEdges;
    canvas.dataset.motion = reduced ? "reduced" : d.motion ? "ambient" : "held";
    canvas.dataset.flow =
      !reduced && d.signals && d.organism.alive ? "running" : "paused";
    if (time - lastUpdate > 65) {
      lastUpdate = time;
      const activations = d.organism.activations;
      neurons.forEach((n, k) => {
        const value = activations[n.layer]?.[n.index] ?? 0;
        const visible = d.isolate < 0 || d.isolate === n.layer;
        const focus =
          !d.neuron ||
          (d.neuron.layer === n.layer && d.neuron.index === n.index);
        color
          .copy(n.layer === 4 ? motor : value < 0 ? negative : positive)
          .multiplyScalar(visible ? (focus ? 1 : 0.65) : 0.045);
        color.toArray(targetNodeColors, k * 3);
        targetNodeEnergy[k] = visible ? Math.abs(value) : 0;
      });
      edges.forEach((edge, k) => {
        const weight = d.organism.brain.weights[edge.layer][edge.index];
        const activation = activations[edge.layer][neurons[edge.from].index];
        const contribution = Math.abs(weight * activation);
        let intensity =
          d.mode === "connectome"
            ? 0.085 + Math.min(0.48, Math.abs(weight) * 0.28)
            : 0.085 + Math.min(0.62, contribution * 0.48);
        let sign = weight,
          visible =
            d.isolate < 0 ||
            edge.layer === d.isolate ||
            edge.layer + 1 === d.isolate;
        if (d.mode === "difference") {
          const previous = d.comparison?.brain.weights[edge.layer][edge.index];
          sign = previous === undefined ? 0 : weight - previous;
          intensity =
            previous === undefined ? 0 : Math.min(0.72, Math.abs(sign) * 1.6);
        }
        if (d.strong && contribution < 0.22) visible = false;
        if (d.neuron) {
          const adjacent =
            (edge.layer + 1 === d.neuron.layer &&
              neurons[edge.to].index === d.neuron.index) ||
            (edge.layer === d.neuron.layer &&
              neurons[edge.from].index === d.neuron.index);
          intensity *= adjacent ? 2.4 : 0.04;
        }
        if (d.mode === "influence") {
          const output = d.neuron?.layer === 4 ? d.neuron.index : 0;
          if (edge.layer !== 3 || neurons[edge.to].index !== output)
            intensity *= 0.025;
          else intensity *= 1.65;
        }
        color
          .copy(d.mode === "heatmap" ? motor : sign >= 0 ? positive : negative)
          .multiplyScalar(visible ? intensity : 0);
        color.toArray(targetColors, k * 3);
        targetEnergy[k] =
          visible && intensity > 0.0001
            ? Math.min(1, contribution) * Math.min(1, intensity * 5)
            : 0;
        // Filters remove both light and pulse energy immediately.
        if (!visible || intensity === 0) {
          field.colors.fill(0, k * 3, k * 3 + 3);
          field.energy[k] = 0;
        }
      });
    }
    // Interpolate measured activity; no random activation is introduced. The
    // shared ribbon keeps these uploads to one colour and energy per weight.
    const blend = reduced ? 1 : 1 - Math.exp(-dt * 16);
    for (let k = 0; k < field.colors.length; k++)
      field.colors[k] += (targetColors[k] - field.colors[k]) * blend;
    for (let k = 0; k < field.energy.length; k++)
      field.energy[k] += (targetEnergy[k] - field.energy[k]) * blend;
    for (let k = 0; k < nodeColors.length; k++)
      nodeColors[k] += (targetNodeColors[k] - nodeColors[k]) * blend;
    for (let k = 0; k < nodeEnergy.length; k++)
      nodeEnergy[k] += (targetNodeEnergy[k] - nodeEnergy[k]) * blend;
    for (const name of ["aColor", "aEnergy"]) {
      field.geometry.attributes[name].needsUpdate = true;
      nodeGeometry.attributes[name].needsUpdate = true;
    }
    points.forEach((point, k) =>
      drift(point, visualTime, p).toArray(nodePositions, k * 3),
    );
    nodeGeometry.attributes.position.needsUpdate = true;
    nodeGeometry.computeBoundingSphere();
    if (d.neuron) {
      selection.visible = true;
      drift(
        points[offsets[d.neuron.layer] + d.neuron.index],
        visualTime,
        selection.position,
      );
      selection.quaternion.copy(camera.quaternion);
    } else selection.visible = false;
    dust.rotation.y = Math.sin(visualTime * 0.035) * 0.12;
    dust.rotation.z = Math.sin(visualTime * 0.045) * 0.035;
    if (resetTarget) {
      camera.position.lerp(resetTarget, reduced ? 1 : 0.085);
      controls.target.lerp(new THREE.Vector3(), reduced ? 1 : 0.1);
      if (camera.position.distanceTo(resetTarget) < 0.01) resetTarget = null;
    }
    if (zoomTarget) {
      camera.position.lerp(zoomTarget, reduced ? 1 : 0.14);
      if (camera.position.distanceTo(zoomTarget) < 0.01) zoomTarget = null;
    }
    controls.update();
    renderer.render(scene, camera);
    elapsed += performance.now() - started;
    frames++;
    if (frames === 90) {
      canvas.dataset.renderMs = (elapsed / frames).toFixed(2);
      canvas.dataset.fieldTime = visualTime.toFixed(2);
      canvas.dataset.flowTime = flowTime.toFixed(2);
      elapsed = 0;
      frames = 0;
    }
  }
  frame = requestAnimationFrame(render);
  return {
    reset() {
      resetTarget = initialDirection.clone().multiplyScalar(fittedDistance);
      zoomTarget = null;
    },
    zoom(factor: number) {
      zoomTarget = camera.position
        .clone()
        .sub(controls.target)
        .multiplyScalar(factor)
        .clampLength(controls.minDistance, controls.maxDistance)
        .add(controls.target);
      resetTarget = null;
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      resize.disconnect();
      visibility.disconnect();
      motionPreference.removeEventListener("change", motionChanged);
      canvas.removeEventListener("pointerdown", pointerDown);
      canvas.removeEventListener("pointerup", pick);
      controls.dispose();
      field.geometry.dispose();
      filamentMaterial.dispose();
      underlayMaterial.dispose();
      nodeGeometry.dispose();
      nodeMaterial.dispose();
      guides.forEach((guide) => guide.geometry.dispose());
      guideMaterial.dispose();
      selection.geometry.dispose();
      (selection.material as THREE.Material).dispose();
      dustGeometry.dispose();
      dustMaterial.dispose();
      renderer.dispose();
      canvas.remove();
    },
  };
}
