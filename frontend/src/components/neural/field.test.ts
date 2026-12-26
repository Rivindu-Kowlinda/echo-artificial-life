import { describe, expect, it } from "vitest";
import { createTopology, drift, filamentGeometry } from "./field";
import { LAYERS } from "../../../../shared/types";
import * as THREE from "three";

describe("neural field scientific fidelity", () => {
  it("maps every real weight exactly once to its actual source and destination neuron", () => {
    const { neurons, edges } = createTopology();
    expect(neurons).toHaveLength(103);
    expect(edges).toHaveLength(2032);
    const parameters = new Set<string>();
    for (const edge of edges) {
      const source = neurons[edge.from],
        target = neurons[edge.to];
      expect(source.layer).toBe(edge.layer);
      expect(target.layer).toBe(edge.layer + 1);
      expect(edge.index).toBe(
        target.index * LAYERS[source.layer] + source.index,
      );
      parameters.add(`${edge.layer}:${edge.index}`);
    }
    expect(parameters.size).toBe(2032);
  });
  it("retains the complete architecture in reduced detail, changing only tessellation", () => {
    const { edges } = createTopology();
    const high = filamentGeometry(edges, 28),
      low = filamentGeometry(edges, 12);
    for (const field of [high, low]) {
      expect(field.geometry.instanceCount).toBe(2032);
      expect(field.geometry.attributes.aStart.count).toBe(2032);
      expect(field.geometry.attributes.aEnd.count).toBe(2032);
      expect(field.geometry.attributes.aT.getX(0)).toBe(0);
      expect(field.geometry.attributes.aT.getX(field.verticesPerEdge - 1)).toBe(
        1,
      );
      expect(Math.max(...field.geometry.index!.array)).toBeLessThan(
        field.verticesPerEdge,
      );
      for (let k = 0; k < edges.length; k++) {
        expect(field.geometry.attributes.aStart.getX(k)).toBeCloseTo(
          edges[k].start.x,
          5,
        );
        expect(field.geometry.attributes.aEnd.getZ(k)).toBeCloseTo(
          edges[k].end.z,
          5,
        );
      }
      field.geometry.dispose();
    }
    expect(low.verticesPerEdge).toBeLessThan(high.verticesPerEdge);
  });
  it("keeps display motion bounded and does not mutate the network's anchor coordinates", () => {
    const { points } = createTopology();
    const before = points.map((p) => p.toArray());
    const output = new THREE.Vector3();
    for (const t of [0, 1, 25, 1000])
      for (const p of points) {
        drift(p, t, output);
        expect(output.distanceTo(p)).toBeLessThan(0.1);
      }
    expect(points.map((p) => p.toArray())).toEqual(before);
  });
});
