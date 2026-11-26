import type {
  CurriculumNode,
  FeynmanRubric,
} from "../schemas/curriculum.js";
import type { MasteryRank, NodeStatus } from "../schemas/common.js";
import type { Gamification } from "../schemas/profile.js";
import type { FeynmanGradeResponse, UserProgress } from "../schemas/progress.js";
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

// ===================== CONCEPT & EDGE-CASE DRILLS =====================

export interface DrillOption {
  id: string;
  label: string;
}

export interface DrillQuestion {
  id: string;
  kind: "mcq" | "numeric";
  prompt: string;
  options?: DrillOption[];
  expectedOptionId?: string;
  expectedNumber?: number;
  tolerance?: number;
  unit?: string;
  mistakeTag: string;
  safetyCriticalRule?: string;
  optionSafetyRules?: Record<string, string>;
  explanation: string;
}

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

const NODE_SPECIFIC_MCQS: Record<string, DrillQuestion[]> = {
  node_p0_soldering: [
    {
      id: "q_solder_xt60",
      kind: "mcq",
      prompt:
        "You try soldering a 12AWG wire into an XT60 cup with a fine conical tip at 300C and no flux; the solder balls up and looks dull. Why?",
      options: [
        { id: "a", label: "Insufficient thermal transfer + oxidized copper without flux wetting" },
        { id: "b", label: "XT60 brass cups require AC soldering iron power" },
        { id: "c", label: "Lead-free solder only bonds below 200C" },
      ],
      expectedOptionId: "a",
      mistakeTag: "thermal_mass_insufficient",
      explanation:
        "Heavy copper sinks heat rapidly; a wider chisel tip, adequate temperature, and active flux ensure proper wetting into a shiny concave fillet.",
    },
    {
      id: "q_solder_bridge",
      kind: "mcq",
      prompt:
        "Before powering a freshly soldered perfboard, you notice solder bridging two adjacent 2.54mm GPIO headers. What is the safest fix?",
      options: [
        { id: "a", label: "Power the board briefly to burn away the thin bridge" },
        { id: "b", label: "Apply flux and wick the excess solder away, then re-test continuity" },
        { id: "c", label: "Leave it if the pins are both configured as INPUT" },
      ],
      expectedOptionId: "b",
      mistakeTag: "solder_bridge",
      optionSafetyRules: { a: "verify_iron_stand_and_fume_extraction" },
      explanation:
        "Always remove bridges unpowered using flux + solder wick and verify zero continuity before applying power.",
    },
  ],
  node_p0_multimeter: [
    {
      id: "q_dmm_10a_short",
      kind: "mcq",
      prompt:
        "What happens if you leave your multimeter's red probe in the 10A current jack and touch it across a 12V battery's + and - terminals?",
      options: [
        { id: "a", label: "It safely reads 12.0V with slight loading" },
        { id: "b", label: "Dead short through the meter's low-ohm shunt — blows the fuse or sparks dangerously" },
        { id: "c", label: "It measures battery internal capacitance" },
      ],
      expectedOptionId: "b",
      mistakeTag: "ammeter_parallel_short",
      optionSafetyRules: { a: "never_probe_voltage_in_amps_jack" },
      explanation:
        "The 10A jack connects through a near-zero-ohm shunt; placing it across a voltage source creates a dead short.",
    },
    {
      id: "q_dmm_continuity",
      kind: "mcq",
      prompt: "When running multimeter continuity (beep mode) on a new PCB, what must be true?",
      options: [
        { id: "a", label: "The board must be completely unpowered and capacitors discharged" },
        { id: "b", label: "The 3.3V rail must be powered so logic gates respond" },
        { id: "c", label: "Red lead must be in the 10A jack" },
      ],
      expectedOptionId: "a",
      mistakeTag: "powered_continuity_probe",
      optionSafetyRules: { c: "never_probe_voltage_in_amps_jack" },
      explanation:
        "Continuity mode injects its own tiny test voltage; external power skews readings and can damage the meter.",
    },
  ],
  node_p1_mosfet_switching: [
    {
      id: "q_mosfet_flyback",
      kind: "mcq",
      prompt:
        "What happens when you switch a 12V inductive cooling fan off via a MOSFET without a flyback diode across the fan?",
      options: [
        { id: "a", label: "Fan coasts down faster with zero electrical side effects" },
        { id: "b", label: "Inductive kickback (V = L * dI/dt) spikes drain voltage and can destroy the MOSFET" },
        { id: "c", label: "The 3.3V GPIO automatically clamps the 12V rail" },
      ],
      expectedOptionId: "b",
      mistakeTag: "missing_flyback_diode",
      optionSafetyRules: { a: "flyback_diode_required", c: "flyback_diode_required" },
      explanation:
        "Coil inductance resists abrupt current drop, generating a huge reverse voltage spike unless clamped by a flyback diode.",
    },
  ],
};

function buildParameterizedNumericQuestion(
  node: CurriculumNode,
  rng: () => number
): DrillQuestion | null {
  switch (node._id) {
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
    default:
      return null;
  }
}

export function generateConceptDrill(
  node: CurriculumNode,
  seed: string,
  _mode: "standard" | "hardcore" = "standard"
): DrillQuestion[] {
  const rng = createSeededRng(`${node._id}:${seed}`);
  const questions: DrillQuestion[] = [];

  const paramQ = buildParameterizedNumericQuestion(node, rng);
  if (paramQ) {
    questions.push(paramQ);
  }

  const specific = NODE_SPECIFIC_MCQS[node._id];
  if (specific && specific.length > 0) {
    questions.push(...specific);
  } else {
    const primaryTest = node.tests[0];
    questions.push({
      id: `q_${node._id}_core`,
      kind: "mcq",
      prompt: `${primaryTest.title}: ${primaryTest.prompt}`,
      options: [
        { id: "a", label: primaryTest.rubric },
        {
          id: "b",
          label: "Skip hardware/software verification and apply full power immediately",
        },
        {
          id: "c",
          label: "Disable protection checks to maximize raw throughput",
        },
      ],
      expectedOptionId: "a",
      mistakeTag: primaryTest.mistakeTags[0] ?? `${node._id}_concept_gap`,
      optionSafetyRules:
        node.safetyCriticalRules.length > 0
          ? { b: node.safetyCriticalRules[0] }
          : undefined,
      explanation: primaryTest.rubric,
    });
  }

  // Add Feynman key-concept check as a rigorous edge-case question
  if (questions.length < 2) {
    const k1 = node.feynmanRubric.keyConcepts[0] ?? "first principles";
    const k2 = node.feynmanRubric.keyConcepts[1] ?? "safety bounds";
    questions.push({
      id: `q_${node._id}_principles`,
      kind: "mcq",
      prompt: `Which engineering principle is mandatory for "${node.title}"?`,
      options: [
        { id: "a", label: `${k1} paired with ${k2}` },
        { id: "b", label: "Relying on unbounded open-loop defaults without telemetry" },
        { id: "c", label: "Omitting decoupling and error handling during prototyping" },
      ],
      expectedOptionId: "a",
      mistakeTag: node.tests[0]?.mistakeTags[0] ?? `${node._id}_principles_gap`,
      explanation: node.feynmanRubric.referenceSummary,
    });
  }

  return questions;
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

// ===================== SCHEMATIC & PINOUT AUDITS =====================

export interface SchematicHotspot {
  id: string;
  label: string;
  x: number; // SVG 0..420
  y: number; // SVG 0..220
  description: string;
  isFault: boolean;
  mistakeTag?: string;
  safetyCriticalRule?: string;
}

export interface SchematicAuditSpec {
  nodeId: string;
  title: string;
  instructions: string;
  hotspots: SchematicHotspot[];
}

const SCHEMATIC_SPECS: Record<string, SchematicAuditSpec> = {
  node_p0_schematics: {
    nodeId: "node_p0_schematics",
    title: "ESP32-S3 GPIO & Boot Strapping Audit",
    instructions: "Select ALL 3 fatal wiring/datasheet faults in this ESP32-S3 schematic.",
    hotspots: [
      {
        id: "hs_led_no_res",
        label: "D1 -> GPIO5 (Direct)",
        x: 310,
        y: 55,
        description: "LED connected to GPIO5 without a series current-limiting resistor.",
        isFault: true,
        mistakeTag: "missing_led_resistor",
      },
      {
        id: "hs_5v_gpio4",
        label: "5V Rail -> GPIO4",
        x: 130,
        y: 55,
        description: "5V rail wired straight to 3.3V-tolerant GPIO4 (exceeds Abs Max).",
        isFault: true,
        mistakeTag: "gpio_overvoltage",
        safetyCriticalRule: "respect_3v3_gpio_abs_max",
      },
      {
        id: "hs_gpio0_gnd",
        label: "GPIO0 -> Solid GND",
        x: 130,
        y: 165,
        description: "GPIO0 strapping pin permanently shorted to GND (traps ESP32-S3 in ROM download mode).",
        isFault: true,
        mistakeTag: "strapping_pin_conflict",
      },
      {
        id: "hs_decoupling",
        label: "C1 100nF (3V3-GND)",
        x: 310,
        y: 165,
        description: "100nF ceramic decoupling capacitor next to 3V3 pin.",
        isFault: false,
      },
    ],
  },
  node_p1_mosfet_switching: {
    nodeId: "node_p1_mosfet_switching",
    title: "12V Inductive Fan MOSFET Low-Side Driver Audit",
    instructions: "Identify the fatal circuit omissions before applying 12V power.",
    hotspots: [
      {
        id: "hs_flyback_missing",
        label: "12V Fan Coil (Open)",
        x: 315,
        y: 55,
        description: "No flyback diode across the 12V inductive fan coil.",
        isFault: true,
        mistakeTag: "missing_flyback_diode",
        safetyCriticalRule: "flyback_diode_required",
      },
      {
        id: "hs_gate_pulldown",
        label: "MOSFET Gate (Floating)",
        x: 135,
        y: 120,
        description: "Missing 100kΩ gate-to-GND pull-down (fan spins randomly during ESP32 boot).",
        isFault: true,
        mistakeTag: "missing_gate_pulldown",
      },
      {
        id: "hs_gate_res",
        label: "R1 220Ω Gate Resistor",
        x: 135,
        y: 55,
        description: "220Ω series resistor limiting GPIO peak charging current.",
        isFault: false,
      },
      {
        id: "hs_common_gnd",
        label: "Star GND Tie",
        x: 315,
        y: 170,
        description: "Common ground linking ESP32-S3 GND and 12V PSU return.",
        isFault: false,
      },
    ],
  },
  node_p1_boss_brownout: {
    nodeId: "node_p1_boss_brownout",
    title: "Stage 1 Power Station Brownout Gatekeeper Audit",
    instructions: "Catch every fault that causes ESP32-S3 brownout resets or magic smoke.",
    hotspots: [
      {
        id: "hs_boss1_flyback",
        label: "Cooling Fan Header",
        x: 315,
        y: 55,
        description: "Missing reverse-biased Schottky flyback diode across fan terminals.",
        isFault: true,
        mistakeTag: "missing_flyback_diode",
        safetyCriticalRule: "flyback_diode_required",
      },
      {
        id: "hs_boss1_bulkcap",
        label: "5V Buck Output (No Bulk Cap)",
        x: 135,
        y: 55,
        description: "Missing 470uF+ bulk electrolytic capacitor on 5V rail to absorb inrush dips.",
        isFault: true,
        mistakeTag: "missing_decoupling_cap",
      },
      {
        id: "hs_boss1_ntc",
        label: "10k NTC Divider -> ADC1",
        x: 135,
        y: 165,
        description: "10k NTC + 10k reference divider referenced to 3.3V.",
        isFault: false,
      },
    ],
  },
  node_p2_boss_telemetry: {
    nodeId: "node_p2_boss_telemetry",
    title: "Stage 2 INA226 High-Side Shunt & I2C Audit",
    instructions: "Audit VBUS voltage limits and I2C pull-up voltage levels.",
    hotspots: [
      {
        id: "hs_ina_vbus",
        label: "INA226 VBUS = 48V Pack",
        x: 135,
        y: 55,
        description: "48V rail wired to INA226 VBUS (exceeds 36V absolute max rating!).",
        isFault: true,
        mistakeTag: "ina226_overvoltage",
        safetyCriticalRule: "ina226_voltage_rating",
      },
      {
        id: "hs_i2c_5v",
        label: "SDA/SCL Pull-ups -> 5V",
        x: 315,
        y: 55,
        description: "4.7kΩ I2C pull-ups tied to 5V instead of 3.3V.",
        isFault: true,
        mistakeTag: "i2c_5v_level_mismatch",
      },
      {
        id: "hs_shunt",
        label: "10mΩ Shunt (V+/V-)",
        x: 225,
        y: 165,
        description: "High-side 10mΩ current shunt connected to IN+ and IN-.",
        isFault: false,
      },
    ],
  },
  node_p6_battery_bms: {
    nodeId: "node_p6_battery_bms",
    title: "6S LiFePO4 30A+ BMS Safety Audit",
    instructions: "Identify lethal balance tap and wire-gauge faults before connecting pack.",
    hotspots: [
      {
        id: "hs_bms_swap",
        label: "Balance Harness B2/B3 Swapped",
        x: 135,
        y: 55,
        description: "Adjacent balance taps B2 and B3 swapped — direct cell-to-cell short!",
        isFault: true,
        mistakeTag: "lithium_pack_short",
        safetyCriticalRule: "no_lithium_short",
      },
      {
        id: "hs_bms_awg",
        label: "22AWG Main Discharge Lead",
        x: 315,
        y: 55,
        description: "22AWG wire rated < 7A used on a 35A continuous discharge path.",
        isFault: true,
        mistakeTag: "undersized_awg",
      },
      {
        id: "hs_bms_fuse",
        label: "40A Inline ANL/MIDI Fuse",
        x: 225,
        y: 165,
        description: "Main positive inline fuse positioned close to B+ terminal.",
        isFault: false,
      },
    ],
  },
  node_p6_boss_carrier_pcb: {
    nodeId: "node_p6_boss_carrier_pcb",
    title: "ESP32-S3 Carrier PCB Pre-Fab Sign-Off Audit",
    instructions: "Audit RF keepout, Kelvin shunt routing, and inductive protection.",
    hotspots: [
      {
        id: "hs_pcb_flyback",
        label: "Fan Driver Header (No D1)",
        x: 315,
        y: 55,
        description: "Fan MOSFET drain missing onboard flyback diode footprint.",
        isFault: true,
        mistakeTag: "missing_flyback_diode",
        safetyCriticalRule: "flyback_diode_required",
      },
      {
        id: "hs_pcb_kelvin",
        label: "INA226 Sense on Pour",
        x: 135,
        y: 165,
        description: "Sense traces tap wide copper pour instead of inner shunt pads (loses Kelvin accuracy).",
        isFault: true,
        mistakeTag: "missing_kelvin_routing",
      },
      {
        id: "hs_pcb_rf",
        label: "S3 Antenna Keepout Zone",
        x: 135,
        y: 55,
        description: "All copper layers cleared under the ESP32-S3 PCB antenna.",
        isFault: false,
      },
    ],
  },
};

export function getSchematicAuditSpec(node: CurriculumNode): SchematicAuditSpec {
  if (SCHEMATIC_SPECS[node._id]) {
    return SCHEMATIC_SPECS[node._id];
  }
  const criticalRule = node.safetyCriticalRules[0];
  return {
    nodeId: node._id,
    title: `${node.title} — Wiring & Pinout Audit`,
    instructions: "Select the hazardous fault node before powering on.",
    hotspots: [
      {
        id: "hs_default_fault",
        label: "Unprotected Rail / Pin Fault",
        x: 140,
        y: 70,
        description: node.tests[0]?.rubric ?? "Hazardous wiring violation.",
        isFault: true,
        mistakeTag: node.tests[0]?.mistakeTags[0] ?? "wiring_fault",
        ...(criticalRule ? { safetyCriticalRule: criticalRule } : {}),
      },
      {
        id: "hs_default_ok_1",
        label: "3.3V Regulated Logic Bus",
        x: 300,
        y: 70,
        description: "Decoupled 3.3V regulator output.",
        isFault: false,
      },
      {
        id: "hs_default_ok_2",
        label: "Common Reference GND",
        x: 220,
        y: 165,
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

export interface CppChallengeSpec {
  challengeId: string;
  nodeId: string;
  title: string;
  prompt: string;
  starterCode: string;
  harnessCpp: string;
  expectedMistakeTags: string[];
}

const CPP_CHALLENGES: Record<string, CppChallengeSpec> = {
  node_p1_motor_drivers_cpp: {
    challengeId: "cpp_p1_clamp",
    nodeId: "node_p1_motor_drivers_cpp",
    title: "Fix Signed Motor Throttle Clamp",
    prompt:
      "clampPwmDuty() currently uses uint8_t so negative values underflow to 255 (full forward!). Fix clampPwmDuty(int16_t raw) so values < 0 return 0 and values > 255 return 255.",
    starterCode: `#include <cstdint>

inline uint8_t clampPwmDuty(int16_t raw) {
  // BUG: casts negative raw straight to uint8_t (e.g. -5 becomes 251!)
  uint8_t duty = static_cast<uint8_t>(raw);
  if (duty > 255) return 255;
  return duty;
}
`,
    harnessCpp: `#include "esp_mock.hpp"
#include "solution.hpp"

int main() {
  CHECK(clampPwmDuty(-10) == 0, "unsigned_underflow");
  CHECK(clampPwmDuty(0) == 0, "zero_clamp");
  CHECK(clampPwmDuty(128) == 128, "mid_clamp");
  CHECK(clampPwmDuty(400) == 255, "max_clamp");
  return g_failed == 0 ? 0 : 1;
}
`,
    expectedMistakeTags: ["unsigned_underflow"],
  },
  node_p2_toolchain_pointers: {
    challengeId: "cpp_p2_volatile",
    nodeId: "node_p2_toolchain_pointers",
    title: "Fix Missing volatile & Bitwise Register Mask",
    prompt:
      "1) Mark g_isrReady volatile so -O2 does not hoist waitForPulse() into an infinite loop. 2) Fix setControlBit() so it sets bit `bitIndex` without clearing other bits.",
    starterCode: `#include <cstdint>

// BUG 1: missing volatile
inline bool g_isrReady = false;

inline bool waitForPulse(const volatile bool* flagPtr) {
  return *flagPtr;
}

inline uint8_t setControlBit(uint8_t reg, uint8_t bitIndex) {
  // BUG 2: overwrites entire register instead of OR-ing bitIndex
  return static_cast<uint8_t>(1u << bitIndex);
}
`,
    harnessCpp: `#include <type_traits>
#include "esp_mock.hpp"
#include "solution.hpp"

int main() {
  CHECK(std::is_volatile_v<decltype(g_isrReady)>, "missing_volatile_keyword");
  g_isrReady = true;
  CHECK(waitForPulse(&g_isrReady) == true, "isr_flag_read");
  CHECK(setControlBit(0b00001001, 2) == 0b00001101, "bitwise_or_preserve");
  return g_failed == 0 ? 0 : 1;
}
`,
    expectedMistakeTags: ["missing_volatile_keyword", "bitwise_or_preserve"],
  },
  node_p2_freertos_dualcore: {
    challengeId: "cpp_p2_lock_order",
    nodeId: "node_p2_freertos_dualcore",
    title: "Resolve Dual-Task Mutex Lock Ordering Deadlock",
    prompt:
      "Task A locks (i2cMutex, telemetryMutex) while Task B locks (telemetryMutex, i2cMutex), risking deadlock. Enforce canonical ascending id lock ordering inside acquireBothOrder().",
    starterCode: `#include <utility>

struct LockPair {
  int firstId;
  int secondId;
};

inline LockPair acquireBothOrder(int mutexAId, int mutexBId) {
  // BUG: preserves caller order instead of canonical ascending mutex ID order
  return { mutexAId, mutexBId };
}
`,
    harnessCpp: `#include "esp_mock.hpp"
#include "solution.hpp"

int main() {
  auto p1 = acquireBothOrder(1, 2);
  auto p2 = acquireBothOrder(2, 1);
  CHECK(p1.firstId == 1 && p1.secondId == 2, "canonical_order_ab");
  CHECK(p2.firstId == 1 && p2.secondId == 2, "freertos_deadlock");
  return g_failed == 0 ? 0 : 1;
}
`,
    expectedMistakeTags: ["freertos_deadlock"],
  },
  node_p2_protocols: {
    challengeId: "cpp_p2_ina226",
    nodeId: "node_p2_protocols",
    title: "Decode Big-Endian INA226 16-Bit Bus Voltage Register",
    prompt:
      "INA226 transmits MSB first (byte0 = MSB, byte1 = LSB), with 1.25mV per LSB. Fix decodeBusVoltageMv() from byte order swap.",
    starterCode: `#include <cstdint>

inline float decodeBusVoltageMv(uint8_t msb, uint8_t lsb) {
  // BUG: shifts lsb instead of msb
  uint16_t raw = static_cast<uint16_t>((static_cast<uint16_t>(lsb) << 8) | msb);
  return static_cast<float>(raw) * 1.25f;
}
`,
    harnessCpp: `#include "esp_mock.hpp"
#include "solution.hpp"

int main() {
  // 0x2580 = 9600 * 1.25mV = 12000.0 mV (12.0V)
  float mv = decodeBusVoltageMv(0x25, 0x80);
  CHECK(std::fabs(mv - 12000.0f) < 0.1f, "endian_swap_i2c");
  return g_failed == 0 ? 0 : 1;
}
`,
    expectedMistakeTags: ["endian_swap_i2c"],
  },
  node_p4_signal_filtering: {
    challengeId: "cpp_p4_comp_filter",
    nodeId: "node_p4_signal_filtering",
    title: "Fix Complementary Filter Weighting & dt Integration",
    prompt:
      "Fix complementaryFilter(prevAngleDeg, gyroDegPerSec, accelAngleDeg, dtSec) so weights sum to 1.0 (0.98 gyro + 0.02 accel) and gyro rate multiplies by dtSec.",
    starterCode: `inline float complementaryFilter(float prevAngleDeg, float gyroDegPerSec, float accelAngleDeg, float dtSec) {
  // BUG: forgets dtSec and uses mismatched weights 0.98 + 0.20 != 1.0
  float gyroAngle = prevAngleDeg + gyroDegPerSec;
  return 0.98f * gyroAngle + 0.20f * accelAngleDeg;
}
`,
    harnessCpp: `#include "esp_mock.hpp"
#include "solution.hpp"

int main() {
  float out = complementaryFilter(10.0f, 50.0f, 12.0f, 0.01f);
  // 0.98 * (10 + 0.5) + 0.02 * 12 = 10.29 + 0.24 = 10.53
  CHECK(std::fabs(out - 10.53f) < 0.01f, "dt_missing");
  return g_failed == 0 ? 0 : 1;
}
`,
    expectedMistakeTags: ["dt_missing"],
  },
  node_p5_control_fsm: {
    challengeId: "cpp_p5_fsm",
    nodeId: "node_p5_control_fsm",
    title: "Enforce Zero-Throttle Arming Interlock & Failsafe",
    prompt:
      "Fix nextFlightState() so IDLE -> ARMED requires throttle == 0.0f && imuHealthy, and any signalLost immediately forces FAILSAFE.",
    starterCode: `enum class FlightState { IDLE, ARMED, ACTIVE, FAILSAFE };

inline FlightState nextFlightState(FlightState current, bool armSwitch, float throttle, bool imuHealthy, bool signalLost) {
  // BUG: allows arming with non-zero throttle and ignores signalLost
  if (current == FlightState::IDLE && armSwitch) {
    return FlightState::ARMED;
  }
  if (current == FlightState::ARMED && throttle > 0.05f) {
    return FlightState::ACTIVE;
  }
  return current;
}
`,
    harnessCpp: `#include "esp_mock.hpp"
#include "solution.hpp"

int main() {
  CHECK(nextFlightState(FlightState::IDLE, true, 0.4f, true, false) == FlightState::IDLE, "unsafe_arm_on_boot");
  CHECK(nextFlightState(FlightState::IDLE, true, 0.0f, false, false) == FlightState::IDLE, "imu_interlock");
  CHECK(nextFlightState(FlightState::IDLE, true, 0.0f, true, false) == FlightState::ARMED, "safe_arm");
  CHECK(nextFlightState(FlightState::ACTIVE, true, 0.5f, true, true) == FlightState::FAILSAFE, "missing_failsafe_timeout");
  return g_failed == 0 ? 0 : 1;
}
`,
    expectedMistakeTags: ["unsafe_arm_on_boot", "missing_failsafe_timeout"],
  },
  node_p5_discrete_pid_cpp: {
    challengeId: "cpp_p5_pid",
    nodeId: "node_p5_discrete_pid_cpp",
    title: "Fix Integral Anti-Windup & dt Normalization in PIDController",
    prompt:
      "Fix PIDController::update(setpoint, measurement, dt): normalize integral with * dt, clamp integral within [-maxI, maxI], and compute derivative on measurement (-kd * (measurement - prevMeasurement) / dt) to prevent derivative kick.",
    starterCode: `#include <algorithm>

class PIDController {
public:
  float kp, ki, kd, maxI;
  float integral = 0.0f;
  float prevMeasurement = 0.0f;
  bool hasPrev = false;

  PIDController(float p, float i, float d, float maxIntegral)
      : kp(p), ki(i), kd(d), maxI(maxIntegral) {}

  float update(float setpoint, float measurement, float dt) {
    float error = setpoint - measurement;
    // BUG 1 & 2: forgets dt and never clamps integral
    integral += error;
    float dTerm = 0.0f;
    if (hasPrev && dt > 0.0f) {
      // BUG 3: differentiates error (causes derivative kick on setpoint step)
      dTerm = kd * (error - prevMeasurement) / dt;
    }
    prevMeasurement = measurement;
    hasPrev = true;
    return kp * error + ki * integral + dTerm;
  }
};
`,
    harnessCpp: `#include "esp_mock.hpp"
#include "solution.hpp"

int main() {
  PIDController pid(2.0f, 1.0f, 0.5f, 5.0f);
  float u1 = pid.update(10.0f, 10.0f, 0.01f);
  CHECK(std::fabs(u1) < 0.001f, "initial_zero");

  // Sudden setpoint step from 10 -> 20 while measurement stays 10: derivative on measurement must be 0!
  float u2 = pid.update(20.0f, 10.0f, 0.01f);
  // P = 20, I = 1 * (10 * 0.01) = 0.1, D = 0 -> 20.1
  CHECK(std::fabs(u2 - 20.1f) < 0.02f, "derivative_kick");

  // Saturate integral repeatedly
  for (int i = 0; i < 200; ++i) {
    pid.update(20.0f, 10.0f, 0.1f);
  }
  CHECK(pid.integral <= 5.0f && pid.integral >= -5.0f, "integral_windup_unclamped");
  return g_failed == 0 ? 0 : 1;
}
`,
    expectedMistakeTags: [
      "integral_windup_unclamped",
      "missing_dt_normalization",
      "derivative_kick",
    ],
  },
};

export function getCppChallenge(nodeId: string): CppChallengeSpec | null {
  return CPP_CHALLENGES[nodeId] ?? null;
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
      // Simple stem match (first 4+ chars)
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
