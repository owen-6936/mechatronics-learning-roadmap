import { describe, expect, it } from "vitest";
import {
  CURRICULUM_NODES,
  CurriculumNodeSchema,
  PHASES,
  PhaseDefinitionSchema,
  STARTER_PARTS_CATALOG,
} from "../src/index.js";

describe("Curriculum Seed Invariants", () => {
  it("validates all 8 phases and 34 curriculum nodes against Zod schemas", () => {
    expect(PHASES).toHaveLength(8);
    expect(CURRICULUM_NODES).toHaveLength(34);

    for (const phase of PHASES) {
      expect(() => PhaseDefinitionSchema.parse(phase)).not.toThrow();
    }
    for (const node of CURRICULUM_NODES) {
      expect(() => CurriculumNodeSchema.parse(node)).not.toThrow();
    }
  });

  it("ensures curriculumWeight sums to exactly 100.0 across Phases 0–7", () => {
    const totalWeight = CURRICULUM_NODES.reduce(
      (sum, node) => sum + node.curriculumWeight,
      0
    );
    expect(totalWeight).toBeCloseTo(100, 6);
  });

  it("ensures every node's domainWeights sum to 1.0", () => {
    for (const node of CURRICULUM_NODES) {
      const sum =
        node.domainWeights.programming +
        node.domainWeights.electrical +
        node.domainWeights.mechanical +
        node.domainWeights.math +
        node.domainWeights.physics;
      expect(sum).toBeCloseTo(1.0, 6);
    }
  });

  it("ensures unique node IDs, valid prerequisite references, and an acyclic DAG", () => {
    const nodeMap = new Map(CURRICULUM_NODES.map((n) => [n._id, n]));
    expect(nodeMap.size).toBe(CURRICULUM_NODES.length);

    for (const node of CURRICULUM_NODES) {
      for (const prereq of node.prerequisites) {
        expect(nodeMap.has(prereq)).toBe(true);
        expect(prereq).not.toBe(node._id);
      }
    }

    // Kahn's topological sort cycle detection
    const inDegree = new Map<string, number>();
    const dependents = new Map<string, string[]>();
    for (const node of CURRICULUM_NODES) {
      inDegree.set(node._id, node.prerequisites.length);
      for (const p of node.prerequisites) {
        const list = dependents.get(p) ?? [];
        list.push(node._id);
        dependents.set(p, list);
      }
    }

    const queue = CURRICULUM_NODES.filter(
      (n) => (inDegree.get(n._id) ?? 0) === 0
    ).map((n) => n._id);

    let visited = 0;
    while (queue.length > 0) {
      const curr = queue.shift()!;
      visited++;
      for (const next of dependents.get(curr) ?? []) {
        const d = (inDegree.get(next) ?? 0) - 1;
        inDegree.set(next, d);
        if (d === 0) queue.push(next);
      }
    }

    expect(visited).toBe(CURRICULUM_NODES.length);
  });

  it("covers all 8 phases, 4 Dream Projects, and valid catalog SKUs", () => {
    const phasesPresent = new Set(CURRICULUM_NODES.map((n) => n.phase));
    expect(Array.from(phasesPresent).sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);

    const projects = new Set(
      CURRICULUM_NODES.flatMap((n) => n.unlocksDreamProjects)
    );
    expect(projects).toEqual(
      new Set(["pd_power_station", "ai_agent", "drone", "compute_pooler"])
    );

    const catalogSkus = new Set(STARTER_PARTS_CATALOG.map((p) => p.sku));
    for (const node of CURRICULUM_NODES) {
      for (const sku of node.requiredSkus) {
        expect(catalogSkus.has(sku)).toBe(true);
      }
    }
  });
});
