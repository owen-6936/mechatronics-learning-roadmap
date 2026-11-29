import type {
  CppChallengeSpec,
  CurriculumNode,
  DrillOption,
  DrillQuestion,
  FeynmanRubric,
  SchematicAuditSpec,
} from "../schemas/curriculum.js";
import type { DifficultyTier, MasteryRank, NodeStatus } from "../schemas/common.js";
import type { Gamification } from "../schemas/profile.js";
import type { FeynmanGradeResponse, UserProgress } from "../schemas/progress.js";
import {
  AMATEUR_NODE_MCQS,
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
  mode: "standard" | "hardcore" = "standard",
  tier: DifficultyTier = "pro"
): DrillQuestion[] {
  const rng = createSeededRng(`${node._id}:${seed}`);
  const questions: DrillQuestion[] = [];

  const paramQ = buildParameterizedNumericQuestion(node, rng);
  if (paramQ) {
    questions.push(paramQ);
  }

  const proOrCustomBank =
    node.drillBank && node.drillBank.length > 0
      ? node.drillBank
      : NODE_SPECIFIC_MCQS[node._id] ?? [];

  const selectedBank =
    tier === "amateur" && AMATEUR_NODE_MCQS[node._id]?.length
      ? AMATEUR_NODE_MCQS[node._id]
      : proOrCustomBank;

  if (selectedBank.length > 0) {
    if (tier === "amateur" && mode !== "hardcore") {
      // Strip safety trap triggers in standard Amateur tier so beginners learn safely without punitive Magic Smoke locks
      questions.push(
        ...selectedBank.map((q) => {
          const { optionSafetyRules: _ignored, ...rest } = q;
          return rest;
        })
      );
    } else {
      questions.push(...selectedBank);
    }
  }

  // Hardcore mode or Expert tier appends an extra edge-case failure/invariant verification prompt
  if (mode === "hardcore" || tier === "expert" || questions.length < 2) {
    const primaryTest = node.tests[0];
    const safetyRule = node.safetyCriticalRules[0];
    questions.push({
      id: `q_${node._id}_hardcore_edge`,
      kind: "mcq",
      prompt: `${tier === "expert" ? "Expert" : "Hardcore"} Invariant Check — "${node.title}": Under fault or boundary stress, which verification holds true?`,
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

const PHASE_MUTATION_BANK: Record<
  number,
  Array<{
    slug: string;
    prompt: string;
    correct: string;
    wrong1: string;
    wrong2: string;
    mistakeTag: string;
    explanation: string;
  }>
> = {
  0: [
    {
      slug: "p0_pad_delam",
      prompt:
        "During bench rework on a prototype carrier, holding a 400°C iron on a small pad for 12 seconds causes the copper ring to detach from FR4. What failed and how do you prevent it?",
      correct:
        "Excessive dwell time broke down the epoxy adhesive; use flux, a broader chisel tip for rapid transfer (<3s), and let the pad cool before re-heating",
      wrong1:
        "Rosin flux dissolved the copper foil; solder lead-free joints dry without any external flux",
      wrong2:
        "Increase iron temperature to 480°C so the epoxy cures around the joint before solder melts",
      mistakeTag: "pad_delamination_dwell",
      explanation:
        "Broad contact area transfers heat fast so solder wets in ~2 seconds before heat soaks into and delaminates the PCB substrate.",
    },
    {
      slug: "p0_fuse_burden",
      prompt:
        "Your DMM reads 0.00A in series on the 400mA jack even though the LED strip is visibly lit. Before tearing down the circuit, what should you inspect first?",
      correct:
        "Confirm probes didn't bypass the meter or inspect the internal 400mA ceramic fuse via the meter's own Ω resistance self-check",
      wrong1:
        "Switch the selector dial to Continuity while the circuit remains powered to beep-test the shunt",
      wrong2:
        "Bridge the COM and mA jacks with a paperclip to reset the internal Hall sensor",
      mistakeTag: "blown_ammeter_fuse",
      explanation:
        "If the load runs elsewhere or the mA fuse tripped earlier, probing mA fails to register current safely; testing fuse continuity unpowered catches blown meter fuses immediately.",
    },
    {
      slug: "p0_net_tie",
      prompt:
        "Tracing a multi-block schematic, two pins share an identical local label `MOTOR_EN` on separate hierarchical sub-sheets with no Hierarchical Pin connecting them. Are they electrically connected in netlist?",
      correct:
        "No — local net labels stay isolated per sub-sheet unless bridged explicitly via Hierarchical Pins or Global Labels",
      wrong1:
        "Yes — matching net strings anywhere in the project merge automatically during ERC",
      wrong2:
        "Only if both wires share the same schematic color",
      mistakeTag: "net_scope_confusion",
      explanation:
        "Local net labels only scope within one sheet; hierarchical pins or global labels are mandatory for inter-sheet connectivity.",
    },
  ],
  1: [
    {
      slug: "p1_vgs_linear",
      prompt:
        "Driving a 5A solenoid with a power MOSFET rated Vgs(th)=2.5–4.0V from a 3.3V ESP32-S3 GPIO causes the MOSFET tab to overheat within 8 seconds. Why?",
      correct:
        "Vgs=3.3V barely crosses Vgs(th), trapping the FET in its ohmic/linear transition region with high Rds(on) and I²R heat; choose a true 3.3V logic-level FET",
      wrong1:
        "A 100kΩ gate pull-down resistor shorts the 3.3V GPIO current into ground",
      wrong2:
        "The flyback diode is backwards and forces AC oscillation into the gate oxide",
      mistakeTag: "mosfet_linear_region_heat",
      explanation:
        "Vgs(th) is only where microamps begin to flow; full saturation requires checking datasheet Rds(on) specified at Vgs <= 3.3V or using a gate driver.",
    },
    {
      slug: "p1_pfet_revpol",
      prompt:
        "For high-current reverse-polarity protection on a 12V bench rail without wasting a 0.5V Schottky drop, why must a P-MOSFET be oriented with Drain toward +12V input and Source toward load?",
      correct:
        "So its internal body diode conducts initially on valid polarity, lifting Source to turn Vgs negative and fully enhance the low-Rds(on) channel while blocking reversed voltage",
      wrong1:
        "Because P-MOSFET gates require +24V relative to Source to turn on",
      wrong2:
        "Orienting Source toward +12V lets the body diode clamp reversed battery leads safely",
      mistakeTag: "reverse_polarity_fet_orientation",
      explanation:
        "Reversing a P-MOSFET's Drain/Source puts the body diode forward-biased when input polarity is backwards, defeating reverse-polarity protection.",
    },
    {
      slug: "p1_inrush_sag",
      prompt:
        "When an H-bridge reverses a stalled brushed DC motor abruptly, the ESP32-S3 logs a Brownout Reset even though steady-state USB supply voltage measures 5.05V. What fixes the transient?",
      correct:
        "Separate high-current motor power from logic 3.3V, ramp PWM instead of instantaneous reversal, and add low-ESR bulk electrolytic + 100nF ceramic decoupling near the driver",
      wrong1:
        "Remove all bypass capacitors near ESP32-S3 3V3 so the regulator responds instantaneously",
      wrong2:
        "Disable Brownout Detector in menuconfig so 2.2V rail dips are ignored",
      mistakeTag: "inrush_brownout_sag",
      explanation:
        "Instant reversal draws nearly double stall current and collapses supply inductance; local bulk capacitance + ramped commutation + clean logic regulation prevent rail collapse.",
    },
  ],
  2: [
    {
      slug: "p2_i2c_stuck_bus",
      prompt:
        "After an unexpected ESP32-S3 reset mid-I2C read, the INA226 holds SDA LOW forever and every `i2c_master_transmit` times out. How do you recover cleanly at boot?",
      correct:
        "Clock up to 9 SCL pulses while SDA is released (or configure open-drain recovery) until SDA returns HIGH before issuing a STOP condition",
      wrong1:
        "Reassign I2C pins to analog ADC inputs at 80MHz",
      wrong2:
        "Set `enable_internal_pullup = false` and drive SDA actively HIGH in push-pull mode",
      mistakeTag: "i2c_bus_hang_recovery",
      explanation:
        "An interrupted slave stays mid-byte waiting for clock edges; clocking up to 9 SCL pulses lets it finish shifting out bits and release SDA.",
    },
    {
      slug: "p2_twdt_starvation",
      prompt:
        "A tight `while(1)` polling loop pinned to Core 0 triggers `task_wdt: Task watchdog got triggered` after 5 seconds. Why does the ESP32-S3 panic and how do you resolve it?",
      correct:
        "The highest-priority busy loop starved Core 0's IDLE task from feeding the Task Watchdog; yield via `vTaskDelay()` or block cleanly on a queue/semaphore",
      wrong1:
        "FreeRTOS only permits tasks to run on Core 1 while Core 0 is reserved for Wi-Fi hardware",
      wrong2:
        "Declare the loop counter `volatile` so the compiler automatically yields every millisecond",
      mistakeTag: "twdt_idle_starvation",
      explanation:
        "Blocking primitives (`vTaskDelay`, `xQueueReceive`) let lower-priority IDLE tasks reset the Task Watchdog without busy-waiting.",
    },
    {
      slug: "p2_ota_rollback",
      prompt:
        "You flash a buggy OTA image that boots, initializes Wi-Fi, then crashes 2 seconds later before calling `esp_ota_mark_app_valid_cancel_rollback()`. What happens next?",
      correct:
        "Once the RTC/watchdog resets the device, the bootloader rolls back to the previously confirmed healthy ota partition automatically",
      wrong1:
        "The ESP32-S3 bricks permanently and erases the NVS partition",
      wrong2:
        "The ROM bootloader compiles the older Git commit over serial UART",
      mistakeTag: "ota_rollback_lifecycle",
      explanation:
        "With `CONFIG_BOOTLOADER_APP_ROLLBACK_ENABLE`, a new OTA image stays in `PENDING_VERIFY` until self-checks pass and mark it valid.",
    },
  ],
  3: [
    {
      slug: "p3_thermal_derate",
      prompt:
        "An LDO dissipating 2.4W uses a heatsink with R_theta_SA = 18 °C/W plus thermal pad (1.5 °C/W) and R_theta_JC = 3 °C/W at 40°C ambient. Roughly what junction temperature results?",
      correct:
        "Tj ≈ 40 + 2.4 × (3 + 1.5 + 18) = 94°C — approaching thermal limits under warm enclosure airflow",
      wrong1:
        "Tj ≈ 40 + 2.4 / 22.5 = 40.1°C because parallel airflow cancels junction resistance",
      wrong2:
        "Tj stays fixed at 40°C whenever a metal heatsink is attached",
      mistakeTag: "thermal_resistance_chain",
      explanation:
        "Thermal resistances add in series (R_JC + R_CS + R_SA): ΔT = P × ΣR_θ above local enclosure ambient.",
    },
    {
      slug: "p3_heatset_boss",
      prompt:
        "When adding brass M3 heat-set inserts into a PETG 3D-printed enclosure standoff, your boss cracks radially when pressed in. What CAD adjustment fixes it?",
      correct:
        "Increase wall perimeters/boss OD around the bore (at least ~2x insert OD) and match the tapered pilot bore diameter to the insert datasheet",
      wrong1:
        "Print with 10% infill and shrink wall loops to 1 perimeter so plastic flexes freely",
      wrong2:
        "Freeze the brass insert at -20°C and hammer it into an undersized PLA hole",
      mistakeTag: "dfm_boss_wall_cracking",
      explanation:
        "Sufficient solid radial wall thickness and a correctly sized pilot bore give displaced molten polymer room to flow without bursting the boss.",
    },
  ],
  4: [
    {
      slug: "p4_aliasing_lpf",
      prompt:
        "Propeller vibration at 180 Hz shows up as a slow 20 Hz wobble on an IMU sampled at 200 Hz without a hardware or high-rate pre-filter. What phenomenon is occurring?",
      correct:
        "Nyquist aliasing folds frequencies above fs/2 (100 Hz) down into lower apparent frequencies; raise sampling or apply an analog/higher-rate LPF before decimation",
      wrong1:
        "I2C pull-up capacitance integrates 180 Hz acceleration linearly into DC voltage",
      wrong2:
        "Integral gain windup shifts the IMU resonant pole upward by 160 Hz",
      mistakeTag: "nyquist_aliasing_error",
      explanation:
        "Signal energy above Nyquist (fs/2) aliases back at |f - k*fs| (|180 - 200| = 20 Hz) and cannot be removed after slow sampling.",
    },
    {
      slug: "p4_i2s_framing",
      prompt:
        "Your INMP441 I2S microphone returns all zeros except faint clicking while connected with L/R tied to GND. What clock/pin wiring mistake most often causes silence?",
      correct:
        "Reading the wrong stereo slot (Right instead of Left for L/R=GND) or swapping BCLK, WS (LRCLK), and SD pins",
      wrong1:
        "Missing 100kΩ pulldown on the analog speaker coil inside MAX98357A",
      wrong2:
        "Enabling DMA buffers larger than 64 bytes on ESP32-S3",
      mistakeTag: "i2s_channel_clock_mismatch",
      explanation:
        "INMP441 outputs left-channel audio only when L/R=GND and requires clean synchronized BCLK and WS framing from the ESP32-S3 I2S peripheral.",
    },
  ],
  5: [
    {
      slug: "p5_derivative_kick",
      prompt:
        "When the operator changes target pitch setpoint in a step from 0° to 15°, your quadcopter motors slam to max for 1 cycle before stabilizing. What causes 'derivative kick'?",
      correct:
        "Differentiating `error = setpoint - measured` creates an impulse when setpoint jumps; compute the D term on `-d(measured)/dt` instead",
      wrong1:
        "P-gain saturates because `dt` was measured in seconds rather than microseconds",
      wrong2:
        "Failsafe FSM transitions straight from DISARMED to CALIBRATE during step inputs",
      mistakeTag: "pid_derivative_kick",
      explanation:
        "Because plant physical rate is continuous, taking derivative-on-measurement eliminates setpoint step spikes cleanly while keeping disturbance damping.",
    },
    {
      slug: "p5_cascaded_rate",
      prompt:
        "In a cascaded quadcopter flight controller, why does the inner angular-rate PID run at 1kHz+ while the outer attitude-angle loop runs slower around 250Hz?",
      correct:
        "Fast gyro rate feedback stabilizes rapid disturbances and motor response before the outer angle loop commands target rotation rates",
      wrong1:
        "ESP32-S3 MCPWM outputs cannot exceed 50 Hz unless inner loops throttle down",
      wrong2:
        "Running the outer loop faster reduces gyro drift without calibrating accelerometer offsets",
      mistakeTag: "cascaded_loop_separation",
      explanation:
        "Cascaded control separates fast inner actuator/gyro dynamics from slower outer attitude trajectory tracking so neither loop fights the other.",
    },
  ],
  6: [
    {
      slug: "p6_series_bms",
      prompt:
        "You spot-weld a 6S Li-ion pack where Cell 3 sits at 4.21V while the other five cells sit at 4.05V during charging. What must a safe BMS do?",
      correct:
        "Monitor every individual cell tap, bleed/balance high cells, and trip charge cutoff the moment ANY single cell hits overvoltage rather than judging only pack total voltage",
      wrong1:
        "Average total voltage (24.46V < 25.2V) and keep pumping full CC current until Cell 3 hits 4.5V",
      wrong2:
        "Short Cell 3 directly across the main pack XT60 negative bus through a 10mΩ shunt",
      mistakeTag: "cell_imbalance_ovp",
      explanation:
        "Pack-total voltage hides overcharged single cells; per-cell monitoring and balancing protect against thermal runaway.",
    },
    {
      slug: "p6_antenna_keepout",
      prompt:
        "On a custom ESP32-S3-WROOM-1 carrier PCB, your Wi-Fi range drops below 2 meters despite passing ERC/DRC. Inspecting Gerbers shows solid copper ground pour under the PCB trace antenna. Why?",
      correct:
        "Copper planes directly beneath the RF keepout zone detune and shield the 2.4 GHz monopole; keep all copper/traces out and overhang the antenna past the board edge",
      wrong1:
        "You forgot to set trace width to 4mm on GPIO UART TX/RX lines",
      wrong2:
        "FR4 fiberglass stops working above 240 MHz unless coated in lead-free HASL",
      mistakeTag: "rf_keepout_violation",
      explanation:
        "Espressif Hardware Design Guidelines require an explicit no-copper keepout zone under and around the PCB antenna (or overhanging off the PCB edge).",
    },
  ],
  7: [
    {
      slug: "p7_systemd_restart",
      prompt:
        "Your Raspberry Pi edge telemetry daemon crashes on a transient `/dev/i2c-1` error right after boot and never recovers. How should its `systemd` unit handle resilient startup and recovery?",
      correct:
        "Configure `Restart=on-failure`, `RestartSec=3`, and order with `After=network-online.target` alongside clean userspace error handling",
      wrong1:
        "Run the script inside `/root/.bashrc` so it runs whenever SSH disconnects",
      wrong2:
        "Grant `chmod 777 /dev/mem` and reboot the kernel on every failed I2C ACK",
      mistakeTag: "systemd_daemon_resilience",
      explanation:
        "Proper systemd dependencies and bounded `Restart=` policies keep field Linux daemons resilient without crash-loop thrashing.",
    },
    {
      slug: "p7_wireguard_mtu",
      prompt:
        "Over a WireGuard mesh link bridging your compute nodes, small SSH keystrokes work immediately while large Ray object transfers stall. What WireGuard parameter typically fixes stalled large packets?",
      correct:
        "Lowering tunnel interface MTU (e.g. `MTU = 1420` or `1380`) to account for WireGuard UDP encapsulation overhead and avoid path MTU blackholes",
      wrong1:
        "Switching WireGuard from ChaCha20 to unencrypted telnet inside eBPF",
      wrong2:
        "Disabling `AllowedIPs` routing so every peer broadcasts every frame",
      mistakeTag: "wireguard_mtu_encapsulation",
      explanation:
        "WireGuard adds outer IP/UDP/crypto headers; if tunnel MTU matches 1500, oversized encapsulated frames drop silently when ICMP Fragmentation Needed is blocked.",
    },
  ],
};

const AMATEUR_PHASE_MUTATION_BANK: Record<
  number,
  Array<{
    slug: string;
    prompt: string;
    correct: string;
    wrong1: string;
    wrong2: string;
    mistakeTag: string;
    explanation: string;
  }>
> = {
  0: [
    {
      slug: "ama_p0_chisel",
      prompt: "When soldering thick power wires into a connector cup, which iron tip transfers heat most effectively?",
      correct: "A wider chisel/bevel tip coated cleanly with a tiny dab of solder for contact",
      wrong1: "The finest needle point pressed cold without any flux",
      wrong2: "Plastic hot-glue gun tip",
      mistakeTag: "thermal_mass_insufficient",
      explanation: "Greater tip contact area transfers heat swiftly before wire insulation melts.",
    },
    {
      slug: "ama_p0_continuity",
      prompt: "What does a continuous beep on a multimeter in continuity mode mean between 5V and GND while unpowered?",
      correct: "Low-resistance short circuit — inspect and fix before applying power",
      wrong1: "The battery inside the multimeter is fully charged",
      wrong2: "USB data drivers are already installed",
      mistakeTag: "power_without_continuity_check",
      explanation: "A continuity beep across supply rails warns you of a short before turning power on.",
    },
  ],
  1: [
    {
      slug: "ama_p1_current_dir",
      prompt: "If a 10V bench supply feeds a 100 Ohm resistor, how much current flows through it (I = V / R)?",
      correct: "0.1 A (100 mA)",
      wrong1: "1000 A",
      wrong2: "10 A",
      mistakeTag: "ohms_law_misapplied",
      explanation: "I = 10V / 100 Ohm = 0.1A = 100mA.",
    },
    {
      slug: "ama_p1_gate_pull",
      prompt: "Why put a 10k–100k resistor between a MOSFET Gate and Ground?",
      correct: "To hold the MOSFET cleanly OFF while the microcontroller is booting or pins float",
      wrong1: "To short the battery straight to ground continuously",
      wrong2: "To multiply 3.3V up to 24V",
      mistakeTag: "floating_gate_turnon",
      explanation: "A gate pull-down guarantees loads don't stutter ON before firmware configures GPIO pins.",
    },
  ],
  2: [
    {
      slug: "ama_p2_debounce",
      prompt: "Why avoid calling slow `delay()` pauses or `Serial.println()` inside a fast hardware Interrupt Service Routine (ISR)?",
      correct: "ISRs must finish in microseconds so timers, Wi-Fi, and other interrupts aren't stalled",
      wrong1: "Serial printing works only on AC power",
      wrong2: "C++ forbids using integers inside interrupts",
      mistakeTag: "isr_blocking_delay",
      explanation: "Set a short `volatile` flag or push to a FromISR queue, then handle heavy logic in a task.",
    },
    {
      slug: "ama_p2_spi_cs",
      prompt: "How does an ESP32-S3 select which sensor listens when two SPI devices share MOSI, MISO, and SCLK?",
      correct: "By pulling that specific sensor's CS (Chip Select) pin LOW while leaving others HIGH",
      wrong1: "By sending an I2C 7-bit address over MISO",
      wrong2: "By unplugging the unused sensor's ground wire",
      mistakeTag: "i2c_vs_spi_addressing",
      explanation: "Each SPI device listens only when its individual CS line is asserted active-low.",
    },
  ],
  3: [
    {
      slug: "ama_p3_gear_torque",
      prompt: "When a gearbox steps motor speed down by 5:1 (output spins 5x slower), what happens to ideal output torque?",
      correct: "Output torque increases roughly 5x",
      wrong1: "Output torque drops 5x",
      wrong2: "Output voltage doubles to 24V",
      mistakeTag: "torque_unit_error",
      explanation: "Gears trade speed for mechanical torque (Power = Torque * Angular Speed).",
    },
    {
      slug: "ama_p3_print_orient",
      prompt: "Which layer direction in a standard FDM 3D print is weakest when pulled apart by screws or loads?",
      correct: "Tension pulling perpendicular across layer lines (Z-axis)",
      wrong1: "Compression pushing flat along solid X/Y infill paths",
      wrong2: "Brass inserts melted flush into X/Y bosses",
      mistakeTag: "zero_clearance_fit",
      explanation: "Printed parts delaminate easiest along interlayer Z bonds.",
    },
  ],
  4: [
    {
      slug: "ama_p4_gyro_integrate",
      prompt: "What physical quantity does a gyroscope directly output?",
      correct: "Rate of rotation (degrees/sec or rad/s) — angle requires integrating over `dt`",
      wrong1: "Absolute compass heading from North without calibration",
      wrong2: "Battery state of charge percentage",
      mistakeTag: "gyro_bias_uncalibrated",
      explanation: "Gyros report angular speed; summing rate * dt tracks angle change over short spans.",
    },
    {
      slug: "ama_p4_adc_noise",
      prompt: "Why take the average of multiple quick ADC samples instead of acting on a single noisy analog read?",
      correct: "Averaging smooths random high-frequency electrical jitter for cleaner measurements",
      wrong1: "Averaging changes a 12-bit ADC into a 1-bit switch",
      wrong2: "Single reads blow the 3.3V regulator fuse",
      mistakeTag: "noisy_adc_unfiltered",
      explanation: "Oversampling attenuates uncorrelated white noise around true analog DC level.",
    },
  ],
  5: [
    {
      slug: "ama_p5_p_gain",
      prompt: "In a PID loop, what happens if proportional gain `Kp` is cranked much too high?",
      correct: "The system overshoots target repeatedly and oscillates violently",
      wrong1: "The system never moves at all even on huge errors",
      wrong2: "The derivative term automatically becomes zero",
      mistakeTag: "excessive_kp_oscillation",
      explanation: "High `Kp` reacts aggressively to error, causing overshoot and sustained ringing.",
    },
    {
      slug: "ama_p5_d_term",
      prompt: "What role does the Derivative (`D`) term play in tuning a clean PID controller?",
      correct: "Damps rapid error changes to brake overshoot like a shock absorber",
      wrong1: "Steadily accumulates past error even while motors are unplugged",
      wrong2: "Bypasses the Finite State Machine safety stop",
      mistakeTag: "pid_d_role_misunderstood",
      explanation: "Derivative opposes fast rate-of-change of error, smoothing approach toward setpoint.",
    },
  ],
  6: [
    {
      slug: "ama_p6_lifepo4",
      prompt: "Why choose LiFePO4 cells (~3.2V nominal) over standard Li-ion NMC (~3.6V nominal) for a stationary bench power station?",
      correct: "Much higher cycle life (2000+ cycles) and greater thermal/safety stability",
      wrong1: "Because LiFePO4 cells output 240V AC natively without inverters",
      wrong2: "Because LiFePO4 packs never need any fuse or BMS protection",
      mistakeTag: "cell_chemistry_mismatch",
      explanation: "LiFePO4 excels at longevity and thermal safety for rugged field power boxes.",
    },
    {
      slug: "ama_p6_erc_drc",
      prompt: "What is the correct order of checks in KiCad before sending a custom PCB for fabrication?",
      correct: "Schematic ERC clean -> PCB layout & ground plane -> PCB DRC clean -> inspect Gerbers",
      wrong1: "Export random Gerbers first, then solder components to see if traces overlap",
      wrong2: "Skip ERC and DRC because fab houses auto-rewire nets for free",
      mistakeTag: "drc_skipped_before_gerber",
      explanation: "Clean ERC confirms logical wiring while clean DRC enforces manufacturable spacing and clearances.",
    },
  ],
  7: [
    {
      slug: "ama_p7_journalctl",
      prompt: "On Linux, how do you inspect crash output or logs from a background `systemd` service named `worker.service`?",
      correct: "Run `journalctl -u worker.service -n 100` (or `-f` to follow)",
      wrong1: "Check `/dev/spidev0.0` with a voltmeter",
      wrong2: "Format the SD card to read boot errors",
      mistakeTag: "linux_logging_unknown",
      explanation: "`journalctl` captures stdout/stderr and exit codes from managed systemd units.",
    },
    {
      slug: "ama_p7_worker_cap",
      prompt: "Why pin CPU/memory caps on distributed Ray jobs running across 4GB/8GB SBCs?",
      correct: "To stop heavy jobs from exhausting RAM and crashing SSH/networking via Linux OOM killer",
      wrong1: "To make Python compile without indentation",
      wrong2: "Because WireGuard rejects packets larger than 1 byte",
      mistakeTag: "cluster_resource_oom",
      explanation: "Memory reservations prevent one job from starving the Linux kernel on memory-constrained SBCs.",
    },
  ],
};

const DREAM_CONTEXTS = [
  "100W USB-C PD Power Station build",
  "ESP32-S3 Quadcopter flight rig",
  "Edge-to-Cloud AI Agent voice node",
  "Distributed Compute-Pooler Linux cluster",
];

export function generateMutatedConceptDrill(
  node: CurriculumNode,
  seed: string,
  mode: "standard" | "hardcore" = "standard",
  tier: DifficultyTier = "pro"
): { scenarioPrompt: string; questions: DrillQuestion[] } {
  const rng = createSeededRng(`${node._id}:mutated:${seed}`);
  const contextLabel =
    DREAM_CONTEXTS[Math.floor(rng() * DREAM_CONTEXTS.length)];
  const questions: DrillQuestion[] = [];

  // 1. Fresh parameterized numeric drill if supported by node
  const paramQ = buildParameterizedNumericQuestion(node, rng);
  if (paramQ) {
    questions.push({
      ...paramQ,
      id: `q_${node._id}_mut_${seed}_num`,
      prompt: `[${contextLabel}] ${paramQ.prompt}`,
    });
  }

  // 2. Phase-specific fresh troubleshooting scenarios (never duplicating base MCQs)
  const bankSource =
    tier === "amateur"
      ? AMATEUR_PHASE_MUTATION_BANK[node.phase] ?? AMATEUR_PHASE_MUTATION_BANK[0]
      : PHASE_MUTATION_BANK[node.phase] ?? PHASE_MUTATION_BANK[0];
  const pickedPool = shuffleWithRng(bankSource, rng).slice(0, 2);
  pickedPool.forEach((item, idx) => {
    const rawOpts: DrillOption[] = [
      { id: "a", label: item.correct },
      { id: "b", label: item.wrong1 },
      { id: "c", label: item.wrong2 },
    ];
    questions.push({
      id: `q_${node._id}_mut_${seed}_${item.slug}_${idx}`,
      kind: "mcq",
      prompt: `[${contextLabel}] ${item.prompt}`,
      options: rawOpts,
      expectedOptionId: "a",
      mistakeTag: item.mistakeTag,
      explanation: item.explanation,
    });
  });

  // 3. Dynamic module-specific verification question from rubric & concepts (for Expert/Hardcore or <2 fallback)
  if (mode === "hardcore" || tier === "expert" || questions.length < 2) {
    const c1 = node.feynmanRubric.keyConcepts[0] ?? "core signal/power integrity";
    const c2 = node.feynmanRubric.keyConcepts[1] ?? "thermal/timing verification";
    const primaryTest = node.tests[0];
    const safetyRule = node.safetyCriticalRules[0];
    questions.push({
      id: `q_${node._id}_mut_${seed}_invariant`,
      kind: "mcq",
      prompt: `[${contextLabel} — Edge Stress] On "${node.title}", which verification guarantees safe operation when boundary loads peak?`,
      options: [
        {
          id: "a",
          label: `${primaryTest?.rubric ?? node.feynmanRubric.referenceSummary}`,
        },
        {
          id: "b",
          label: `Ignore ${c1} during transient spikes and validate only ${c2} on battery idle`,
        },
        {
          id: "c",
          label: `Skip pre-power bench checks and rely on firmware reboot recovery if ${c2} fails`,
        },
      ],
      expectedOptionId: "a",
      mistakeTag:
        primaryTest?.mistakeTags[0] ??
        safetyRule ??
        `${node._id}_mutated_invariant_gap`,
      ...(safetyRule ? { optionSafetyRules: { b: safetyRule, c: safetyRule } } : {}),
      explanation: node.feynmanRubric.referenceSummary,
    });
  }

  const shuffled = questions.map((q) => {
    if (q.kind === "mcq" && q.options && q.options.length > 1) {
      const optRng = createSeededRng(`${node._id}:mut:${seed}:${q.id}`);
      return {
        ...q,
        options: shuffleWithRng(q.options, optRng),
      };
    }
    return q;
  });

  return {
    scenarioPrompt: `Mutated Bench Scenario (${tier.toUpperCase()} · ${contextLabel} · Seed ${seed}): Fresh troubleshooting questions generated for "${node.title}".`,
    questions: shuffled,
  };
}

export function gradeConceptDrill(
  node: CurriculumNode,
  questions: DrillQuestion[],
  answers: DrillAnswer[],
  mode: "standard" | "hardcore" = "standard",
  tier: DifficultyTier = "pro"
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

  // Amateur tier (non-hardcore) never triggers destructive Magic Smoke XP/lock penalties
  const magicSmoke =
    tier === "amateur" && mode !== "hardcore"
      ? { triggered: false, mistakeTags: [] as string[] }
      : evaluateMagicSmoke(node, triggeredSafetyRules);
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
  const passThreshold =
    mode === "hardcore" || tier === "expert"
      ? 85
      : tier === "amateur"
        ? 75
        : node.isGatekeeper
          ? 85
          : 75;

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
