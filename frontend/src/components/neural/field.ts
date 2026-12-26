import * as THREE from "three";
import { LAYERS } from "../../../../shared/types";

export type Filament = {
  layer: number;
  index: number;
  from: number;
  to: number;
  phase: number;
  start: THREE.Vector3;
  end: THREE.Vector3;
  bend: THREE.Vector3;
};
export const TAU = Math.PI * 2;

// Layer membership and parameter indexing are unchanged; only the display coordinates vary.
export function neuronPosition(layer: number, index: number) {
  const count = LAYERS[layer];
  // Ring-like layer volumes restore the network's readable input-to-output
  // structure. Small offsets avoid a sterile, perfectly repeated lattice.
  const angle = (index / count) * TAU + layer * 0.32;
  const extent = [1.48, 1.84, 1.76, 1.6, 0.96][layer];
  return new THREE.Vector3(
    (layer - 2) * 2.15 + Math.cos(angle * 3 + layer) * 0.09,
    Math.cos(angle) * extent + Math.sin(angle * 2 + layer) * 0.045,
    Math.sin(angle) * extent * 0.86 + Math.cos(angle * 3) * 0.045,
  );
}
export function drift(p: THREE.Vector3, time: number, out: THREE.Vector3) {
  return out.set(
    p.x + Math.sin(time * 0.24 + p.y * 1.7) * 0.014,
    p.y + Math.sin(time * 0.32 + p.z * 1.3 + p.x) * 0.028,
    p.z + Math.cos(time * 0.27 + p.y + p.x * 0.6) * 0.024,
  );
}
export function createTopology() {
  const points: THREE.Vector3[] = [],
    offsets: number[] = [],
    neurons: { layer: number; index: number }[] = [];
  LAYERS.forEach((count, layer) => {
    offsets.push(points.length);
    for (let index = 0; index < count; index++) {
      points.push(neuronPosition(layer, index));
      neurons.push({ layer, index });
    }
  });
  const edges: Filament[] = [];
  for (let l = 0; l < 4; l++)
    for (let j = 0; j < LAYERS[l + 1]; j++)
      for (let i = 0; i < LAYERS[l]; i++) {
        const from = offsets[l] + i,
          to = offsets[l + 1] + j;
        edges.push({
          layer: l,
          index: j * LAYERS[l] + i,
          from,
          to,
          start: points[from],
          end: points[to],
          phase: i * 0.71 + j * 0.29 + l * 1.3,
          bend: new THREE.Vector3(
            0,
            Math.sin(i * 0.63 + j * 0.43) * 0.13,
            Math.cos(i * 0.41 - j * 0.52) * 0.17,
          ),
        });
      }
  return { points, offsets, neurons, edges };
}

// The entire filament, including its pulse, is displaced in the same shader.
// Endpoint drift matches the CPU node positions used for picking.
export const filamentVertex = `
attribute vec3 aStart;
attribute vec3 aEnd;
attribute vec3 aBend;
attribute vec3 aColor;
attribute float aT;
attribute float aSide;
attribute float aPhase;
attribute float aSourcePhase;
attribute float aLayer;
attribute float aEnergy;
uniform float uTime;
uniform float uPass;
uniform vec2 uResolution;
varying vec3 vColor;
varying float vT;
varying float vSide;
varying float vEnergy;
varying float vPhase;
varying float vSourcePhase;
varying float vLayer;
varying float vDepth;
vec3 drift(vec3 p) {
 return p + vec3(sin(uTime*.24+p.y*1.7)*.014, sin(uTime*.32+p.z*1.3+p.x)*.028, cos(uTime*.27+p.y+p.x*.6)*.024);
}
vec3 path(float t) {
 vec3 a = drift(aStart), b = drift(aEnd);
 float envelope = sin(3.14159265*t);
 vec3 p = mix(a,b,t) + aBend*envelope;
 p.y += envelope*(sin(t*9.42478+aPhase-uTime*.72)*.047 + sin(t*18.84956+aPhase*.6+uTime*.43)*.012);
 p.z += envelope*cos(t*9.42478+aPhase+uTime*.54)*.041;
 return p;
}
void main() {
 vec4 mv = modelViewMatrix*vec4(path(aT),1.);
 vec4 clip = projectionMatrix*mv;
 vec4 before = projectionMatrix*modelViewMatrix*vec4(path(max(0.,aT-.008)),1.);
 vec4 after = projectionMatrix*modelViewMatrix*vec4(path(min(1.,aT+.008)),1.);
 vec2 tangent = normalize((after.xy/after.w-before.xy/before.w)*uResolution + vec2(.00001));
 vec2 normal = vec2(-tangent.y,tangent.x);
 float width = (uPass < .5 ? 4.2 : 1.5) + min(1.,aEnergy)*(uPass < .5 ? 1. : .5);
 clip.xy += normal*aSide*width*2./uResolution*clip.w;
 gl_Position=clip;
 vColor=aColor; vT=aT; vSide=aSide; vEnergy=aEnergy; vPhase=aPhase; vLayer=aLayer;
 vSourcePhase=aSourcePhase;
 vDepth=clamp(pow(14./max(7.,-mv.z),2.),.4,1.35);
}`;
export const filamentFragment = `
uniform float uFlow;
uniform float uSignals;
uniform float uReveal;
uniform float uPass;
uniform float uTime;
uniform float uExposure;
varying vec3 vColor;
varying float vT;
varying float vSide;
varying float vEnergy;
varying float vPhase;
varying float vSourcePhase;
varying float vLayer;
varying float vDepth;
void main() {
 float crossSection=abs(vSide);
 float core=exp(-crossSection*crossSection*35.);
 float halo=exp(-crossSection*crossSection*4.);
 // Shared source phase makes active branches glow together. Travel is illustrative.
 float phase=fract(uFlow*.22-vLayer*.19-vSourcePhase);
 float distance=abs(vT-phase);
 float pulse=exp(-distance*distance*330.)*uSignals*min(1.,vEnergy*2.5);
 float tail=exp(-pow(vT-phase+.1,2.)*75.)*uSignals*min(1.,vEnergy*1.3);
 float shimmer=1.+.08*sin(vT*22.-uTime*1.35+vPhase)*min(1.,vEnergy*2.);
 float alpha=uPass < .5
   ? (core*.08+halo*.025)*vDepth*uReveal*uExposure
   : (core*.8+halo*.08)*(1.+pulse*1.8+tail*.6)*vDepth*uReveal*uExposure;
 vec3 light=vColor*shimmer + vec3(.14,.17,.15)*pulse*vEnergy;
 gl_FragColor=vec4(light,alpha);
}`;

export function filamentGeometry(edges: Filament[], segments: number) {
  // One reusable ribbon, one instance per real weight. Per-edge attributes allow
  // smooth live luminance without rewriting every tessellated vertex each frame.
  const vertexCount = (segments + 1) * 2;
  const t = new Float32Array(vertexCount),
    sides = new Float32Array(vertexCount);
  for (let step = 0; step <= segments; step++) {
    t[step * 2] = t[step * 2 + 1] = step / segments;
    sides[step * 2] = -1;
    sides[step * 2 + 1] = 1;
  }
  const count = edges.length;
  const arrays = {
    aStart: new Float32Array(count * 3),
    aEnd: new Float32Array(count * 3),
    aBend: new Float32Array(count * 3),
    aColor: new Float32Array(count * 3),
    aPhase: new Float32Array(count),
    aSourcePhase: new Float32Array(count),
    aLayer: new Float32Array(count),
    aEnergy: new Float32Array(count),
  };
  const indices = new Uint16Array(segments * 6);
  edges.forEach((edge, k) => {
    edge.start.toArray(arrays.aStart, k * 3);
    edge.end.toArray(arrays.aEnd, k * 3);
    edge.bend.toArray(arrays.aBend, k * 3);
    arrays.aPhase[k] = edge.phase;
    arrays.aSourcePhase[k] = (edge.from * 0.618033989) % 1;
    arrays.aLayer[k] = edge.layer;
  });
  for (let step = 0; step < segments; step++) {
    const v = step * 2;
    indices.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], step * 6);
  }
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.instanceCount = edges.length;
  geometry.setAttribute(
    "position",
    new THREE.BufferAttribute(new Float32Array(vertexCount * 3), 3),
  );
  geometry.setAttribute("aT", new THREE.BufferAttribute(t, 1));
  geometry.setAttribute("aSide", new THREE.BufferAttribute(sides, 1));
  for (const [name, array] of Object.entries(arrays))
    geometry.setAttribute(
      name,
      new THREE.InstancedBufferAttribute(
        array,
        ["aStart", "aEnd", "aBend", "aColor"].includes(name) ? 3 : 1,
      ).setUsage(
        ["aColor", "aEnergy"].includes(name)
          ? THREE.DynamicDrawUsage
          : THREE.StaticDrawUsage,
      ),
    );
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  return {
    geometry,
    colors: arrays.aColor,
    energy: arrays.aEnergy,
    verticesPerEdge: (segments + 1) * 2,
  };
}

export const nodeVertex = `
attribute vec3 aColor;
attribute float aEnergy;
attribute float aPhase;
uniform float uTime;
uniform float uPixelRatio;
uniform float uScale;
varying vec3 vColor;
varying float vEnergy;
varying float vBreath;
void main(){
 vec4 mv=modelViewMatrix*vec4(position,1.);
 vBreath=1.+sin(uTime*1.15+aPhase)*.055;
 gl_PointSize=clamp((10.+aEnergy*13.)*uScale*uPixelRatio*vBreath*12./(-mv.z),2.,64.);
 gl_Position=projectionMatrix*mv;
 vColor=aColor; vEnergy=aEnergy;
}`;
export const nodeFragment = `
uniform float uReveal;
varying vec3 vColor;
varying float vEnergy;
varying float vBreath;
void main(){
 float r=length(gl_PointCoord-vec2(.5))*2.;
 if(r>1.) discard;
 float halo=exp(-r*r*5.)*.09;
 float middle=exp(-r*r*23.)*.31;
 float core=exp(-r*r*170.);
 float alpha=(halo+middle+core)*uReveal;
 gl_FragColor=vec4(mix(vColor,vec3(.83,.9,.82),core*.72)*(0.6+vEnergy*.55)*vBreath,alpha);
}`;
