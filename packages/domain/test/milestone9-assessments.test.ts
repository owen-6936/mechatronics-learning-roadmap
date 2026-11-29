import { describe, expect, it } from "vitest";
import {
  AMATEUR_NODE_MCQS,
  CPP_CHALLENGES,
  CURRICULUM_NODES,
  NODE_SPECIFIC_MCQS,
  PHASES,
  SCHEMATIC_SPECS,
  STARTER_PARTS_CATALOG,
  generateConceptDrill,
  generateMutatedConceptDrill,
  getCppChallenge,
  getRemedialDrillForTag,
  getSchematicAuditSpec,
  gradeConceptDrill,
} from "../src/index.js";

const NUMERIC_NODE_IDS = [
  "node_p0_multimeter",
  "node_p1_ohms_kirchhoff",
  "node_p1_mosfet_switching",
  "node_p1_power_protection",
  "node_p2_peripherals",
  "node_p2_protocols",
  "node_p3_statics_thermal",
  "node_p3_dfm_tolerances",
  "node_p4_sensor_calibration",
  "node_p4_signal_filtering",
  "node_p5_discrete_pid_cpp",
  "node_p5_boss_drone_flight",
  "node_p6_battery_bms",
  "node_p7_boss_compute_pool",
] as const;

describe("Milestone 9: 34-Node Assessments, C++ Bank & Hardcore Differentiation", () => {
  it("provides custom MCQs and schematic fault audits for all 34 nodes plus 10 C++ debug labs", () => {
    expect(CURRICULUM_NODES).toHaveLength(34);
    expect(STARTER_PARTS_CATALOG).toHaveLength(24);
    expect(Object.keys(CPP_CHALLENGES)).toHaveLength(10);

    for (const node of CURRICULUM_NODES) {
      const mcqs = NODE_SPECIFIC_MCQS[node._id];
      expect(mcqs, `missing MCQs for ${node._id}`).toBeDefined();
      expect(mcqs.length).toBeGreaterThanOrEqual(2);

      const spec = SCHEMATIC_SPECS[node._id];
      expect(spec, `missing schematic spec for ${node._id}`).toBeDefined();
      expect(spec.hotspots.some((h) => h.isFault)).toBe(true);

      // Generated concept drills must never emit placeholder options
      const generated = generateConceptDrill(node, "audit-seed-1", "standard");
      expect(generated.length).toBeGreaterThanOrEqual(2);
      for (const q of generated) {
        if (q.options) {
          for (const opt of q.options) {
            expect(opt.label).not.toMatch(/Option [ABC]/);
          }
        }
      }
    }

    for (const challenge of Object.values(CPP_CHALLENGES)) {
      expect(challenge.starterCode.length).toBeGreaterThan(20);
      expect(challenge.harnessCpp).toContain("CHECK(");
    }

    const phase7 = PHASES.find((p) => p.phase === 7);
    expect(phase7?.isOptionalTrack).toBe(true);
    for (const phase of PHASES.filter((p) => p.phase < 7)) {
      expect(phase.isOptionalTrack).toBe(false);
    }
  });

  it("generates parameterized numeric drills across all 14 numeric nodes and varies values with seed", () => {
    for (const nodeId of NUMERIC_NODE_IDS) {
      const node = CURRICULUM_NODES.find((n) => n._id === nodeId);
      expect(node, `node ${nodeId} exists`).toBeDefined();
      const drill = generateConceptDrill(node!, "seed-num-1", "standard");
      const numericQ = drill.find((q) => q.kind === "numeric");
      expect(numericQ, `numeric drill missing on ${nodeId}`).toBeDefined();
      expect(typeof numericQ?.expectedNumber).toBe("number");
      expect(numericQ?.tolerance).toBeGreaterThan(0);
    }

    const calNode = CURRICULUM_NODES.find(
      (n) => n._id === "node_p4_sensor_calibration"
    )!;
    const calA = generateConceptDrill(calNode, "seed-alpha", "standard").find(
      (q) => q.kind === "numeric"
    );
    const calB = generateConceptDrill(calNode, "seed-omega", "standard").find(
      (q) => q.kind === "numeric"
    );
    expect(calA?.prompt).not.toBe(calB?.prompt);
  });

  it("adds an extra edge-case question in hardcore mode and deterministically shuffles MCQ options across seeds", () => {
    const node = CURRICULUM_NODES.find(
      (n) => n._id === "node_p1_power_protection"
    )!;
    const standard = generateConceptDrill(node, "same-seed", "standard");
    const hardcore = generateConceptDrill(node, "same-seed", "hardcore");

    expect(hardcore.length).toBe(standard.length + 1);
    expect(hardcore[hardcore.length - 1].id).toContain("hardcore_edge");

    // Find a seed pair that produces at least one different MCQ first-option order
    const orders = new Set<string>();
    for (const s of ["s-1", "s-2", "s-3", "s-4", "s-5", "s-6"]) {
      const d = generateConceptDrill(node, s, "standard");
      const mcq = d.find((q) => q.kind === "mcq");
      orders.add((mcq?.options ?? []).map((o) => o.id).join(","));
    }
    expect(orders.size).toBeGreaterThan(1);

    // Correct grading still matches expectedOptionId regardless of option order
    const perfectAnswers = hardcore.map((q) =>
      q.kind === "numeric"
        ? { questionId: q.id, numericValue: q.expectedNumber }
        : { questionId: q.id, selectedOptionId: q.expectedOptionId }
    );
    const graded = gradeConceptDrill(node, hardcore, perfectAnswers, "hardcore");
    expect(graded.passed).toBe(true);
    expect(graded.score).toBe(100);
  });

  it("honors MongoDB node overrides for drillBank, schematicAudit, and cppChallenge", () => {
    const base = CURRICULUM_NODES.find(
      (n) => n._id === "node_p0_soldering"
    )!;
    const overridden = {
      ...base,
      drillBank: [
        {
          id: "cms_override_q1",
          kind: "mcq" as const,
          prompt: "Custom CMS question stored in MongoDB?",
          options: [
            { id: "a", label: "Custom correct choice" },
            { id: "b", label: "Wrong choice 1" },
            { id: "c", label: "Wrong choice 2" },
          ],
          expectedOptionId: "a",
          mistakeTag: "cms_custom_gap",
          explanation: "Verified custom MongoDB override.",
        },
      ],
      schematicAudit: {
        nodeId: base._id,
        title: "Custom CMS Schematic",
        instructions: "Click custom fault.",
        hotspots: [
          {
            id: "hs_custom_fault",
            label: "Custom Fault",
            x: 120,
            y: 120,
            isFault: true,
            mistakeTag: "cms_schematic_gap",
            description: "Custom description",
          },
        ],
      },
      cppChallenge: {
        challengeId: "cpp_cms_override",
        nodeId: base._id,
        title: "Custom CMS C++ Challenge",
        prompt: "Fix custom stub",
        starterCode: "inline int customFn() { return 0; }",
        harnessCpp: "#include \"esp_mock.hpp\"\nint main(){ return 0; }",
      },
    };

    const drills = generateConceptDrill(overridden, "seed-cms", "standard");
    expect(drills.some((q) => q.id === "cms_override_q1")).toBe(true);
    expect(getSchematicAuditSpec(overridden).title).toBe("Custom CMS Schematic");
    expect(getCppChallenge(overridden)?.challengeId).toBe("cpp_cms_override");
  });

  it("generates genuine 3-option root-cause remedial drills", () => {
    const node = CURRICULUM_NODES.find(
      (n) => n._id === "node_p1_mosfet_switching"
    )!;
    const rem = getRemedialDrillForTag(
      node,
      "flyback_diode_required",
      "rem-seed-1"
    );
    expect(rem.options).toHaveLength(3);
    expect(rem.expectedOptionId).toBe("root_cause_fix");
    expect(rem.options.some((o) => o.id === "root_cause_fix")).toBe(true);
    expect(rem.explanation.length).toBeGreaterThan(10);
  });

  it("assigns 68 unique verified video tutorials and >=2 deep-linked readings across all 34 nodes", () => {
    const allVideoUrls: string[] = [];
    const forbiddenLegacyUrls = [
      "CEhBN5_fF5o",
      "9Y8N6f0x7J8",
      "t_3PIeB_2iE",
      "nkHFn6Ns1aE",
      "docs.wokwi.com/guides/esp32-s3",
      "adc_cali.html",
    ];

    for (const node of CURRICULUM_NODES) {
      expect(
        node.resources.videos.length,
        `${node._id} needs >=2 videos`
      ).toBeGreaterThanOrEqual(2);
      expect(
        node.resources.readings.length,
        `${node._id} needs >=2 readings`
      ).toBeGreaterThanOrEqual(2);

      for (const vid of node.resources.videos) {
        allVideoUrls.push(vid.url);
        for (const bad of forbiddenLegacyUrls) {
          expect(vid.url).not.toContain(bad);
        }
      }
      for (const reading of node.resources.readings) {
        for (const bad of forbiddenLegacyUrls) {
          expect(reading.url).not.toContain(bad);
        }
      }
    }

    expect(allVideoUrls).toHaveLength(68);
    expect(new Set(allVideoUrls).size).toBe(68);
  });

  it("generates genuinely new questions via generateMutatedConceptDrill across nodes", () => {
    for (const id of [
      "node_p0_soldering",
      "node_p1_mosfet_switching",
      "node_p4_signal_filtering",
      "node_p6_battery_bms",
    ]) {
      const node = CURRICULUM_NODES.find((n) => n._id === id)!;
      const basePrompts = new Set(
        generateConceptDrill(node, "standard-v1", "standard").map((q) => q.prompt)
      );
      const mutated = generateMutatedConceptDrill(node, "mut-seed-42", "standard");
      expect(mutated.questions.length).toBeGreaterThanOrEqual(2);
      expect(mutated.scenarioPrompt.length).toBeGreaterThan(20);
      for (const mq of mutated.questions) {
        expect(basePrompts.has(mq.prompt)).toBe(false);
      }
    }
  });

  it("provides Amateur MCQs, resource tier tags, and quickReferenceTips across all 34 nodes, and scales tiers cleanly", () => {
    for (const node of CURRICULUM_NODES) {
      const amateurBank = AMATEUR_NODE_MCQS[node._id];
      expect(amateurBank?.length, `Missing AMATEUR_NODE_MCQS for ${node._id}`).toBeGreaterThanOrEqual(2);
      expect(node.quickReferenceTips?.length, `Missing quickReferenceTips for ${node._id}`).toBeGreaterThanOrEqual(2);
      for (const vid of node.resources.videos) {
        expect(["essentials", "extras", "expert"]).toContain(vid.tier);
      }
      for (const rd of node.resources.readings) {
        expect(["essentials", "extras", "expert"]).toContain(rd.tier);
      }
    }

    const solderNode = CURRICULUM_NODES.find((n) => n._id === "node_p0_soldering")!;
    const amateurDrills = generateConceptDrill(solderNode, "tier-seed", "standard", "amateur");
    const proDrills = generateConceptDrill(solderNode, "tier-seed", "standard", "pro");
    const expertDrills = generateConceptDrill(solderNode, "tier-seed", "standard", "expert");

    expect(amateurDrills.some((q) => q.id.startsWith("q_ama_"))).toBe(true);
    expect(proDrills.some((q) => q.id.startsWith("q_solder"))).toBe(true);
    expect(expertDrills.length).toBe(proDrills.length + 1);

    // Amateur tier skips Magic Smoke traps on wrong answers
    const amateurWrongAnswers = amateurDrills.map((q) => ({
      questionId: q.id,
      selectedOptionId: q.options?.find((o) => o.id !== q.expectedOptionId)?.id ?? "c",
    }));
    const amateurGraded = gradeConceptDrill(solderNode, amateurDrills, amateurWrongAnswers, "standard", "amateur");
    expect(amateurGraded.magicSmokeTriggered).toBe(false);

    // Amateur mutated drill uses plain-English amateur mutation bank
    const mutatedAma = generateMutatedConceptDrill(solderNode, "mut-ama-1", "standard", "amateur");
    expect(mutatedAma.scenarioPrompt).toContain("AMATEUR");
    expect(mutatedAma.questions.length).toBeGreaterThanOrEqual(2);
  });
});
