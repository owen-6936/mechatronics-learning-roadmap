import type {
  CppChallengeSpec,
  CurriculumNode,
  DrillOption,
  DrillQuestion,
  FeynmanRubric,
  SchematicAuditSpec,
} from "../schemas/curriculum.js";
import type { MasteryRank, NodeStatus } from "../schemas/common.js";
import type { Gamification } from "../schemas/profile.js";
import type { FeynmanGradeResponse, UserProgress } from "../schemas/progress.js";
import {
  CPP_CHALLENGES,
  NODE_SPECIFIC_MCQS,
  SCHEMATIC_SPECS,
} from "../curriculum/assessments.js";
import { resolveRankForXp } from "./mastery.js";
import { evaluateMagicSmoke } from "./penalties.js";

// ===================== SEEDED PRNG =====================

function hashSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createSeededRng(seed: string): () => number {
  let state = hashSeed(seed) || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

// ===================== CONCEPT & EDGE-CASE DRILLS =====================

export interface DrillAnswer {
  questionId: string;
  selectedOptionId?: string;
  numericValue?: number;
}

export interface DrillGradeResult {
  score: number;
  passed: boolean;
  magicSmokeTriggered: boolean;
  mistakeTags: string[];
  questionResults: Array<{
    questionId: string;
    correct: boolean;
    mistakeTag?: string;
    explanation: string;
  }>;
}

export interface RemedialDrillQuestion {
  tag: string;
  prompt: string;
  options: DrillOption[];
  expectedOptionId: "root_cause_fix";
  explanation: string;
}

function buildParameterizedNumericQuestion(
  node: CurriculumNode,
  rng: () => number
): DrillQuestion | null {
  switch (node._id) {
    case "node_p0_multimeter": {
      const currentA = [1.5, 2.0, 3.0][Math.floor(rng() * 3)];
      const rShuntMohm = [10, 20, 50][Math.floor(rng() * 3)];
      const dropMv = Number((currentA * rShuntMohm).toFixed(1));
      return {
        id: "q_param_shunt_drop",
        kind: "numeric",
        prompt: `A ${rShuntMohm} mΩ current-sense shunt carries ${currentA} A DC. Calculate the expected millivolt drop across the shunt (V = I * R) in mV.`,
        expectedNumber: dropMv,
        tolerance: 0.5,
        unit: "mV",
        mistakeTag: "shunt_ohm_unit_error",
        explanation: `V = ${currentA} A * ${rShuntMohm} mΩ = ${dropMv} mV.`,
      };
    }
    case "node_p1_ohms_kirchhoff": {
      const vin = [12, 18, 24][Math.floor(rng() * 3)];
      const r1 = [47, 68, 82, 100][Math.floor(rng() * 4)];
      const r2 = [10, 12, 15][Math.floor(rng() * 3)];
      const vout = Number(((vin * r2) / (r1 + r2)).toFixed(2));
      return {
        id: "q_param_divider",
        kind: "numeric",
        prompt: `A resistive voltage divider scales Vin = ${vin}V with R1 = ${r1}kΩ (top) and R2 = ${r2}kΩ (bottom). Calculate Vout in Volts (2 decimals).`,
        expectedNumber: vout,
        tolerance: 0.08,
        unit: "V",
        mistakeTag: "divider_ratio_inverted",
        explanation: `Vout = Vin * R2 / (R1 + R2) = ${vin} * ${r2} / (${r1} + ${r2}) = ${vout}V.`,
      };
    }
    case "node_p1_mosfet_switching":
    case "node_p1_boss_brownout": {
      const current = [4, 6, 8, 10][Math.floor(rng() * 4)];
      const rdsMohm = [15, 25, 40][Math.floor(rng() * 3)];
      const watts = Number((current * current * (rdsMohm / 1000)).toFixed(2));
      return {
        id: "q_param_mosfet_pd",
        kind: "numeric",
        prompt: `A MOSFET with Rds(on) = ${rdsMohm} mΩ conducts I = ${current} A continuously. Calculate conduction heat dissipation P = I² * R in Watts.`,
        expectedNumber: watts,
        tolerance: 0.05,
        unit: "W",
        mistakeTag: "i2r_thermal_underestimate",
        explanation: `P = ${current}² * ${rdsMohm / 1000}Ω = ${watts} W.`,
      };
    }
    case "node_p1_power_protection": {
      const vin = [12, 15, 24][Math.floor(rng() * 3)];
      const vout = [3.3, 5.0][Math.floor(rng() * 2)];
      const currentA = [0.3, 0.5, 0.8][Math.floor(rng() * 3)];
      const watts = Number(((vin - vout) * currentA).toFixed(2));
      return {
        id: "q_param_ldo_heat",
        kind: "numeric",
        prompt: `A linear LDO drops Vin = ${vin}V down to Vout = ${vout}V at load current I = ${currentA}A. Compute heat dissipated P = (Vin - Vout) * I in Watts.`,
        expectedNumber: watts,
        tolerance: 0.08,
        unit: "W",
        mistakeTag: "ldo_thermal_runaway",
        explanation: `P = (${vin} - ${vout}) * ${currentA} = ${watts} W.`,
      };
    }
    case "node_p2_peripherals": {
      const exp = [10, 11, 12][Math.floor(rng() * 3)];
      const dutyPct = [25, 50, 75][Math.floor(rng() * 3)];
      const maxVal = (1 << exp) - 1;
      const ticks = Math.round((dutyPct / 100) * maxVal);
      return {
        id: "q_param_pwm_ticks",
        kind: "numeric",
        prompt: `An ESP32-S3 LEDC channel uses ${exp}-bit resolution (max = ${maxVal}). What integer duty count equals ${dutyPct}% duty cycle?`,
        expectedNumber: ticks,
        tolerance: 2,
        unit: "ticks",
        mistakeTag: "pwm_resolution_overflow",
        explanation: `Duty ticks = round(${dutyPct / 100} * ${maxVal}) = ${ticks}.`,
      };
    }
    case "node_p2_protocols": {
      const rPullK = [2.2, 4.7, 10][Math.floor(rng() * 3)];
      const cBusPf = [100, 150, 200][Math.floor(rng() * 3)];
      // I2C rise time tr ~ 0.8473 * Rp * Cbus (ns)
      const trNs = Number((0.8473 * rPullK * cBusPf).toFixed(0));
      return {
        id: "q_param_i2c_rise",
        kind: "numeric",
        prompt: `An I2C line has pull-up R = ${rPullK}kΩ and bus capacitance C = ${cBusPf}pF. Estimate 30%-to-70% rise time tr = 0.85 * R * C in nanoseconds.`,
        expectedNumber: trNs,
        tolerance: Math.max(15, trNs * 0.08),
        unit: "ns",
        mistakeTag: "i2c_slew_nack",
        explanation: `tr ≈ 0.85 * ${rPullK}e3 * ${cBusPf}e-12 ≈ ${trNs} ns.`,
      };
    }
    case "node_p3_statics_thermal": {
      const armCm = [20, 25, 30][Math.floor(rng() * 3)];
      const forceN = [10, 15, 20][Math.floor(rng() * 3)];
      const torque = Number(((armCm / 100) * forceN).toFixed(2));
      return {
        id: "q_param_torque",
        kind: "numeric",
        prompt: `A robotic arm of length r = ${armCm} cm holds a perpendicular load F = ${forceN} N. Calculate required static torque (τ = r * F) in N·m.`,
        expectedNumber: torque,
        tolerance: 0.05,
        unit: "N·m",
        mistakeTag: "torque_unit_error",
        explanation: `τ = (${armCm} / 100) m * ${forceN} N = ${torque} N·m.`,
      };
    }
    case "node_p3_dfm_tolerances": {
      const shaftMm = [6, 8, 10][Math.floor(rng() * 3)];
      const radialClearMm = [0.2, 0.3][Math.floor(rng() * 2)];
      const holeDiamMm = Number((shaftMm + 2 * radialClearMm).toFixed(2));
      return {
        id: "q_param_fdm_clearance",
        kind: "numeric",
        prompt: `To fit a ${shaftMm}.0mm cylindrical plug freely into an FDM 3D-printed socket with ${radialClearMm}mm radial clearance per side, what CAD hole diameter in mm is required?`,
        expectedNumber: holeDiamMm,
        tolerance: 0.05,
        unit: "mm",
        mistakeTag: "zero_clearance_fit",
        explanation: `Hole diameter = ${shaftMm} + 2 * ${radialClearMm} = ${holeDiamMm} mm.`,
      };
    }
    case "node_p4_sensor_calibration": {
      const raw = [1024, 2048, 3072][Math.floor(rng() * 3)];
      const vrefMv = 3300;
      const mv = Math.round((raw * vrefMv) / 4095);
      return {
        id: "q_param_adc_mv",
        kind: "numeric",
        prompt: `An ideal 12-bit ADC (0–4095) referenced to ${vrefMv} mV reads raw = ${raw}. Calculate the corresponding voltage in mV (nearest integer).`,
        expectedNumber: mv,
        tolerance: 5,
        unit: "mV",
        mistakeTag: "int16_math_overflow",
        explanation: `mV = round(${raw} * ${vrefMv} / 4095) = ${mv} mV.`,
      };
    }
    case "node_p4_signal_filtering": {
      const rOhm = [1000, 2200, 10000][Math.floor(rng() * 3)];
      const cNf = [100, 47][Math.floor(rng() * 2)];
      const fcHz = Number((1 / (2 * Math.PI * rOhm * (cNf * 1e-9))).toFixed(1));
      return {
        id: "q_param_rc_fc",
        kind: "numeric",
        prompt: `Compute the -3dB cutoff frequency fc = 1 / (2π * R * C) in Hz for a sensor anti-aliasing filter with R = ${rOhm}Ω and C = ${cNf}nF.`,
        expectedNumber: fcHz,
        tolerance: Math.max(5, fcHz * 0.06),
        unit: "Hz",
        mistakeTag: "excessive_filter_phase_lag",
        explanation: `fc = 1 / (2π * ${rOhm} * ${cNf}e-9) ≈ ${fcHz} Hz.`,
      };
    }
    case "node_p5_discrete_pid_cpp": {
      const kp = [1.5, 2.0, 2.5][Math.floor(rng() * 3)];
      const err = [4, 6, 8][Math.floor(rng() * 3)];
      const ki = 0.5;
      const dt = 0.01;
      const out = Number((kp * err + ki * err * dt).toFixed(3));
      return {
        id: "q_param_pid",
        kind: "numeric",
        prompt: `With Kp = ${kp}, Ki = ${ki}, Kd = 0, dt = ${dt}s, initial integral = 0, and current error = ${err}, compute the discrete PI output.`,
        expectedNumber: out,
        tolerance: 0.02,
        unit: "",
        mistakeTag: "missing_dt_normalization",
        explanation: `P + I = (${kp} * ${err}) + (${ki} * ${err} * ${dt}) = ${out}.`,
      };
    }
    case "node_p5_boss_drone_flight": {
      const massG = [500, 600, 800][Math.floor(rng() * 3)];
      const motorThrustG = [450, 500, 600][Math.floor(rng() * 3)];
      const twr = Number(((motorThrustG * 4) / massG).toFixed(2));
      return {
        id: "q_param_twr",
        kind: "numeric",
        prompt: `A ${massG}g quadcopter uses 4 BLDC motors each delivering ${motorThrustG}gf max static thrust. Calculate total thrust-to-weight ratio (2 decimals).`,
        expectedNumber: twr,
        tolerance: 0.05,
        unit: ":1",
        mistakeTag: "insufficient_thrust_headroom",
        explanation: `TWR = (4 * ${motorThrustG}) / ${massG} = ${twr}.`,
      };
    }
    case "node_p6_battery_bms": {
      const cells = [6, 7, 8][Math.floor(rng() * 3)];
      const capAh = [4, 5, 10][Math.floor(rng() * 3)];
      const nomWh = Number((cells * 3.2 * capAh).toFixed(1));
      return {
        id: "q_param_pack_wh",
        kind: "numeric",
        prompt: `A ${cells}S LiFePO4 battery pack (3.2V nominal per cell) is rated ${capAh} Ah. Calculate total nominal Watt-hour (Wh) energy.`,
        expectedNumber: nomWh,
        tolerance: 0.5,
        unit: "Wh",
        mistakeTag: "battery_energy_miscalc",
        explanation: `Wh = ${cells} * 3.2V * ${capAh}Ah = ${nomWh} Wh.`,
      };
    }
    case "node_p7_boss_compute_pool": {
      const nodes = [3, 4, 6][Math.floor(rng() * 3)];
      const tpsPerNode = [18, 25, 30][Math.floor(rng() * 3)];
      const aggTps = nodes * tpsPerNode;
      return {
        id: "q_param_cluster_tps",
        kind: "numeric",
        prompt: `A WireGuard + Ray cluster runs ${nodes} homogeneous worker nodes each sustained at ${tpsPerNode} jobs/sec with linear scaling. What is total cluster throughput in jobs/sec?`,
        expectedNumber: aggTps,
        tolerance: 1,
        unit: "jobs/s",
        mistakeTag: "cluster_resource_oom",
        explanation: `Total throughput = ${nodes} * ${tpsPerNode} = ${aggTps} jobs/s.`,
      };
    }
    default:
      return null;
  }
}

export function generateConceptDrill(
  node: CurriculumNode,
  seed: string,
  mode: "standard" | "hardcore" = "standard"
): DrillQuestion[] {
  const rng = createSeededRng(`${node._id}:${seed}`);
  const questions: DrillQuestion[] = [];

  const paramQ = buildParameterizedNumericQuestion(node, rng);
  if (paramQ) {
    questions.push(paramQ);
  }

  const customOrBank =
    node.drillBank && node.drillBank.length > 0
      ? node.drillBank
      : NODE_SPECIFIC_MCQS[node._id] ?? [];

  if (customOrBank.length > 0) {
    questions.push(...customOrBank);
  }

  // Hardcore mode appends an extra edge-case failure/invariant verification prompt
  if (mode === "hardcore" || questions.length < 2) {
    const primaryTest = node.tests[0];
    const safetyRule = node.safetyCriticalRules[0];
    questions.push({
      id: `q_${node._id}_hardcore_edge`,
      kind: "mcq",
      prompt: `Hardcore Invariant Check — "${node.title}": Under fault or boundary stress, which verification holds true?`,
      options: [
        { id: "a", label: primaryTest?.rubric ?? node.feynmanRubric.referenceSummary },
        {
          id: "b",
          label: `Bypass ${node.feynmanRubric.keyConcepts[0] ?? "safety invariant"} during transient spikes and recover manually after reset`,
        },
        {
          id: "c",
          label: `Double operating current margin without re-checking ${node.feynmanRubric.keyConcepts[1] ?? "thermal/timing limits"}`,
        },
      ],
      expectedOptionId: "a",
      mistakeTag:
        primaryTest?.mistakeTags[0] ??
        safetyRule ??
        `${node._id}_hardcore_invariant_gap`,
      ...(safetyRule ? { optionSafetyRules: { b: safetyRule, c: safetyRule } } : {}),
      explanation: node.feynmanRubric.referenceSummary,
    });
  }

  // Deterministically shuffle MCQ option ordering per question seed
  return questions.map((q) => {
    if (q.kind === "mcq" && q.options && q.options.length > 1) {
      const optRng = createSeededRng(`${node._id}:${seed}:${q.id}`);
      return {
        ...q,
        options: shuffleWithRng(q.options, optRng),
      };
    }
    return q;
  });
}

export function gradeConceptDrill(
  node: CurriculumNode,
  questions: DrillQuestion[],
  answers: DrillAnswer[],
  mode: "standard" | "hardcore" = "standard"
): DrillGradeResult {
  const answerMap = new Map(answers.map((a) => [a.questionId, a]));
  const mistakeTags: string[] = [];
  const triggeredSafetyRules: string[] = [];
  const questionResults: DrillGradeResult["questionResults"] = [];
  let correctCount = 0;

  for (const q of questions) {
    const ans = answerMap.get(q.id);
    let correct = false;

    if (q.kind === "mcq") {
      correct = ans?.selectedOptionId === q.expectedOptionId;
      if (!correct && ans?.selectedOptionId && q.optionSafetyRules?.[ans.selectedOptionId]) {
        triggeredSafetyRules.push(q.optionSafetyRules[ans.selectedOptionId]);
      }
    } else if (q.kind === "numeric") {
      if (
        typeof ans?.numericValue === "number" &&
        Number.isFinite(ans.numericValue) &&
        q.expectedNumber !== undefined
      ) {
        const tol = q.tolerance ?? 0.05;
        correct = Math.abs(ans.numericValue - q.expectedNumber) <= tol;
      }
    }

    if (correct) {
      correctCount++;
      questionResults.push({
        questionId: q.id,
        correct: true,
        explanation: q.explanation,
      });
    } else {
      mistakeTags.push(q.mistakeTag);
      questionResults.push({
        questionId: q.id,
        correct: false,
        mistakeTag: q.mistakeTag,
        explanation: q.explanation,
      });
    }
  }

  const magicSmoke = evaluateMagicSmoke(node, triggeredSafetyRules);
  if (magicSmoke.triggered) {
    return {
      score: 0,
      passed: false,
      magicSmokeTriggered: true,
      mistakeTags: Array.from(new Set([...mistakeTags, ...magicSmoke.mistakeTags])),
      questionResults,
    };
  }

  const score =
    questions.length > 0 ? Math.round((correctCount / questions.length) * 100) : 0;
  const passThreshold = node.isGatekeeper || mode === "hardcore" ? 85 : 75;

  return {
    score,
    passed: score >= passThreshold,
    magicSmokeTriggered: false,
    mistakeTags: Array.from(new Set(mistakeTags)),
    questionResults,
  };
}

// ===================== TARGETED REMEDIAL DIAGNOSTICS =====================

export function getRemedialDrillForTag(
  node: CurriculumNode,
  tag: string,
  seed = "remedial"
): RemedialDrillQuestion {
  const readableTag = tag.replace(/_/g, " ");
  const bankQuestions =
    node.drillBank && node.drillBank.length > 0
      ? node.drillBank
      : NODE_SPECIFIC_MCQS[node._id] ?? [];
  const matched =
    bankQuestions.find((q) => q.mistakeTag === tag) ?? bankQuestions[0];

  const fixLabel =
    matched?.explanation ??
    `Apply root-cause fix for "${readableTag}" aligned with: ${node.feynmanRubric.referenceSummary}`;

  const rng = createSeededRng(`${node._id}:${tag}:${seed}`);
  const options = shuffleWithRng<DrillOption>(
    [
      { id: "root_cause_fix", label: fixLabel },
      {
        id: "increase_voltage",
        label: `Raise supply rail voltage or bypass protection checks to mask "${readableTag}"`,
      },
      {
        id: "ignore_symptom",
        label: `Disable telemetry warnings and retry full power without addressing "${readableTag}"`,
      },
    ],
    rng
  );

  return {
    tag,
    prompt: matched
      ? `Remedial Diagnosis (${readableTag}): ${matched.prompt}`
      : `Remedial Diagnosis for "${readableTag}" in ${node.title}: What is the sound engineering fix?`,
    options,
    expectedOptionId: "root_cause_fix",
    explanation: fixLabel,
  };
}

// ===================== SCHEMATIC & PINOUT AUDITS =====================

export function getSchematicAuditSpec(node: CurriculumNode): SchematicAuditSpec {
  if (node.schematicAudit) {
    return node.schematicAudit;
  }
  if (SCHEMATIC_SPECS[node._id]) {
    return SCHEMATIC_SPECS[node._id];
  }
  const criticalRule = node.safetyCriticalRules[0];
  return {
    nodeId: node._id,
    title: `${node.title} — Wiring & System Audit`,
    instructions: "Select the hazardous fault node before powering on.",
    hotspots: [
      {
        id: "hs_default_fault",
        label: node.tests[0]?.mistakeTags[0]?.replace(/_/g, " ") || "Faulty Pin/Rail Config",
        x: 130,
        y: 58,
        description: node.tests[0]?.rubric ?? "Hazardous wiring or boundary violation.",
        isFault: true,
        mistakeTag: node.tests[0]?.mistakeTags[0] ?? "wiring_fault",
        ...(criticalRule ? { safetyCriticalRule: criticalRule } : {}),
      },
      {
        id: "hs_default_ok_1",
        label: "3.3V Regulated Logic Bus",
        x: 310,
        y: 58,
        description: "Decoupled 3.3V regulator output.",
        isFault: false,
      },
      {
        id: "hs_default_ok_2",
        label: "Common Reference GND",
        x: 220,
        y: 162,
        description: "Verified continuous ground return.",
        isFault: false,
      },
    ],
  };
}

export interface SchematicGradeResult {
  score: number;
  passed: boolean;
  magicSmokeTriggered: boolean;
  mistakeTags: string[];
  missedFaultIds: string[];
  falsePositiveIds: string[];
}

export function gradeSchematicAudit(
  node: CurriculumNode,
  spec: SchematicAuditSpec,
  selectedHotspotIds: string[]
): SchematicGradeResult {
  const selected = new Set(selectedHotspotIds);
  const faults = spec.hotspots.filter((h) => h.isFault);
  const safeNodes = spec.hotspots.filter((h) => !h.isFault);

  const missedFaults = faults.filter((f) => !selected.has(f.id));
  const falsePositives = safeNodes.filter((s) => selected.has(s.id));

  const missedCriticalRules = missedFaults
    .map((f) => f.safetyCriticalRule)
    .filter((r): r is string => Boolean(r));

  const mistakeTags = missedFaults
    .map((f) => f.mistakeTag ?? "missed_schematic_fault")
    .concat(falsePositives.length > 0 ? ["false_positive_fault"] : []);

  const magicSmoke = evaluateMagicSmoke(node, missedCriticalRules);
  if (magicSmoke.triggered) {
    return {
      score: 0,
      passed: false,
      magicSmokeTriggered: true,
      mistakeTags: Array.from(new Set([...mistakeTags, ...magicSmoke.mistakeTags])),
      missedFaultIds: missedFaults.map((f) => f.id),
      falsePositiveIds: falsePositives.map((f) => f.id),
    };
  }

  const totalFaults = Math.max(1, faults.length);
  const caught = totalFaults - missedFaults.length;
  const rawScore =
    (caught / totalFaults) * 100 - falsePositives.length * 20;
  const score = Math.max(0, Math.round(rawScore));
  const threshold = node.isGatekeeper ? 85 : 75;

  return {
    score,
    passed: score >= threshold,
    magicSmokeTriggered: false,
    mistakeTags: Array.from(new Set(mistakeTags)),
    missedFaultIds: missedFaults.map((f) => f.id),
    falsePositiveIds: falsePositives.map((f) => f.id),
  };
}

// ===================== C++ BROKEN-FIRMWARE DEBUGGING =====================

export function getCppChallenge(
  nodeOrId: CurriculumNode | string
): CppChallengeSpec | null {
  if (typeof nodeOrId !== "string") {
    if (nodeOrId.cppChallenge) return nodeOrId.cppChallenge;
    return CPP_CHALLENGES[nodeOrId._id] ?? null;
  }
  return CPP_CHALLENGES[nodeOrId] ?? null;
}

// ===================== DETERMINISTIC FEYNMAN GRADER =====================

function normalizeTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length >= 2);
}

export function gradeFeynmanDeterministic(
  rubric: FeynmanRubric,
  explanation: string
): FeynmanGradeResponse {
  const trimmed = explanation.trim();
  const normalized = trimmed.toLowerCase();
  const userTokens = new Set(normalizeTokens(trimmed));

  const matchedConcepts: string[] = [];
  const missingConcepts: string[] = [];

  for (const concept of rubric.keyConcepts) {
    const conceptClean = concept.toLowerCase();
    const conceptTokens = normalizeTokens(conceptClean).filter(
      (t) => t.length >= 3
    );

    const directHit = normalized.includes(conceptClean);
    const tokenHits = conceptTokens.filter((ct) => {
      if (userTokens.has(ct)) return true;
      const stem = ct.slice(0, Math.min(5, ct.length));
      for (const ut of userTokens) {
        if (ut.startsWith(stem) || ct.startsWith(ut.slice(0, 5))) {
          return true;
        }
      }
      return false;
    });

    const tokenRatio =
      conceptTokens.length > 0 ? tokenHits.length / conceptTokens.length : 0;

    if (directHit || tokenRatio >= 0.5) {
      matchedConcepts.push(concept);
    } else {
      missingConcepts.push(concept);
    }
  }

  const conceptCoverage =
    rubric.keyConcepts.length > 0
      ? matchedConcepts.length / rubric.keyConcepts.length
      : 1;

  const hasSubstance = trimmed.length >= 60;
  const sentenceCount = trimmed
    .split(/[.!?]+/)
    .filter((s) => s.trim().length > 5).length;
  const clarityBonus = (hasSubstance ? 10 : 0) + (sentenceCount >= 2 ? 10 : 0);

  const rawScore =
    trimmed.length < 15
      ? 0
      : Math.min(100, Math.round(conceptCoverage * 80 + clarityBonus));

  const passed = rawScore >= rubric.passingScore && missingConcepts.length <= 1;

  const followUpQuestion = passed
    ? "Strong first-principles explanation — concept verified for mastery."
    : missingConcepts.length > 0
      ? `Your explanation missed "${missingConcepts[0]}". How does ${missingConcepts[0]} fit into this circuit/system's behavior?`
      : "Expand your explanation to 2–3 complete sentences covering both mechanism and failure mode.";

  return {
    passed,
    score: rawScore,
    missingConcepts,
    followUpQuestion,
    provider: "deterministic",
  };
}

// ===================== NODE PROGRESSION & GAMIFICATION =====================

export function evaluateNodeStatus(
  node: Pick<CurriculumNode, "isGatekeeper" | "requiresPhysicalHardware">,
  progress: Pick<
    UserProgress,
    | "status"
    | "examDebugScore"
    | "virtualLabCompleted"
    | "hardwareLabVerified"
    | "feynmanPassed"
    | "notes"
  >
): NodeStatus {
  if (progress.status === "locked") {
    return "locked";
  }

  const examThreshold = node.isGatekeeper ? 85 : 75;
  const examOk = progress.examDebugScore >= examThreshold;
  const virtualOk =
    progress.virtualLabCompleted || progress.hardwareLabVerified;
  const fullLabOk = node.requiresPhysicalHardware
    ? progress.hardwareLabVerified
    : virtualOk;

  if (examOk && fullLabOk && progress.feynmanPassed) {
    return "mastered";
  }
  if (examOk && virtualOk) {
    return "virtual_passed";
  }
  if (
    progress.examDebugScore > 0 ||
    progress.virtualLabCompleted ||
    progress.hardwareLabVerified ||
    progress.feynmanPassed ||
    progress.notes.trim().length > 0
  ) {
    return "in_progress";
  }
  return "available";
}

export function computeUnlockedNodeIds(
  nodes: CurriculumNode[],
  progressMap: Map<string, UserProgress>
): string[] {
  const nodeMap = new Map(nodes.map((n) => [n._id, n]));
  const unlocked: string[] = [];

  for (const node of nodes) {
    const curr = progressMap.get(node._id);
    if (!curr || curr.status !== "locked") continue;

    const allPrereqsMet = node.prerequisites.every((prereqId) => {
      const pNode = nodeMap.get(prereqId);
      const pProg = progressMap.get(prereqId);
      if (!pNode || !pProg) return false;
      const statusOk =
        pProg.status === "virtual_passed" || pProg.status === "mastered";
      if (!statusOk) return false;
      if (pNode.isGatekeeper) {
        return pProg.examDebugScore >= 85;
      }
      return true;
    });

    if (allPrereqsMet) {
      unlocked.push(node._id);
    }
  }

  return unlocked;
}

export const BOSS_BADGES: Record<string, { badgeId: string; name: string }> = {
  node_p0_boss_sandbox: {
    badgeId: "clean_solder_10",
    name: "Zero Cold Joints",
  },
  node_p1_boss_brownout: {
    badgeId: "brownout_slayer",
    name: "Brownout Boss Slayer",
  },
  node_p2_boss_telemetry: {
    badgeId: "core1_determinism",
    name: "Core 1 Determinism",
  },
  node_p3_boss_cad_enclosure: {
    badgeId: "cad_architect",
    name: "Parametric Enclosure Architect",
  },
  node_p4_boss_ai_agent: {
    badgeId: "stark_voice",
    name: "Edge-to-Cloud AI Node",
  },
  node_p5_boss_drone_flight: {
    badgeId: "pid_tamer",
    name: "PID Tamer",
  },
  node_p6_boss_carrier_pcb: {
    badgeId: "pcb_fabricator",
    name: "Custom Silicon Carrier",
  },
  node_p7_boss_compute_pool: {
    badgeId: "cluster_grandmaster",
    name: "Compute Cluster Grandmaster",
  },
};

export interface HardwareBadgeSpec {
  nodeId: string;
  phase: number;
  badgeId: string;
  name: string;
}

export const HARDWARE_BADGE_CATALOG: HardwareBadgeSpec[] = [
  { nodeId: "node_p0_boss_sandbox", phase: 0, ...BOSS_BADGES.node_p0_boss_sandbox },
  { nodeId: "node_p1_boss_brownout", phase: 1, ...BOSS_BADGES.node_p1_boss_brownout },
  { nodeId: "node_p2_boss_telemetry", phase: 2, ...BOSS_BADGES.node_p2_boss_telemetry },
  { nodeId: "node_p3_boss_cad_enclosure", phase: 3, ...BOSS_BADGES.node_p3_boss_cad_enclosure },
  { nodeId: "node_p4_boss_ai_agent", phase: 4, ...BOSS_BADGES.node_p4_boss_ai_agent },
  { nodeId: "node_p5_boss_drone_flight", phase: 5, ...BOSS_BADGES.node_p5_boss_drone_flight },
  { nodeId: "node_p6_boss_carrier_pcb", phase: 6, ...BOSS_BADGES.node_p6_boss_carrier_pcb },
  { nodeId: "node_p7_boss_compute_pool", phase: 7, ...BOSS_BADGES.node_p7_boss_compute_pool },
];

function toCalendarDate(now: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export function updateStreakAndGamification(
  current: Gamification,
  timezone: string,
  xpDelta: number,
  completedBossOrMasteredNodeId: string | null,
  now: Date
): Gamification {
  const totalXp = Math.max(0, current.totalXp + xpDelta);
  const rank: MasteryRank = resolveRankForXp(totalXp);

  const todayStr = toCalendarDate(now, timezone);
  let currentStreak = current.currentStreak;
  let longestStreak = current.longestStreak;
  let streakFreezesAvailable = current.streakFreezesAvailable;
  let weeklyMilestoneProgress = current.weeklyMilestoneProgress;

  if (!current.lastActivityDate) {
    currentStreak = 1;
    weeklyMilestoneProgress = 1;
  } else if (current.lastActivityDate !== todayStr) {
    const prevMs = new Date(`${current.lastActivityDate}T00:00:00Z`).getTime();
    const todayMs = new Date(`${todayStr}T00:00:00Z`).getTime();
    const dayDiff = Math.round((todayMs - prevMs) / (24 * 60 * 60 * 1000));

    if (dayDiff === 1) {
      currentStreak += 1;
    } else if (dayDiff === 2 && streakFreezesAvailable > 0) {
      streakFreezesAvailable -= 1;
      currentStreak += 1;
    } else if (dayDiff > 1) {
      currentStreak = 1;
    }

    weeklyMilestoneProgress += 1;
    if (weeklyMilestoneProgress >= 7) {
      streakFreezesAvailable += 1;
      weeklyMilestoneProgress = 0;
    }
  }

  longestStreak = Math.max(longestStreak, currentStreak);

  const badges = [...current.badges];
  if (
    completedBossOrMasteredNodeId &&
    BOSS_BADGES[completedBossOrMasteredNodeId]
  ) {
    const spec = BOSS_BADGES[completedBossOrMasteredNodeId];
    if (!badges.some((b) => b.badgeId === spec.badgeId)) {
      badges.push({
        badgeId: spec.badgeId,
        name: spec.name,
        earnedAt: now.toISOString(),
      });
    }
  }

  return {
    totalXp,
    rank,
    currentStreak,
    longestStreak,
    lastActivityDate: todayStr,
    streakFreezesAvailable,
    weeklyMilestoneProgress,
    badges,
  };
}
