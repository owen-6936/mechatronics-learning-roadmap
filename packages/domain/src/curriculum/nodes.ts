import type { CurriculumNode } from "../schemas/curriculum.js";

export const CURRICULUM_NODES: CurriculumNode[] = [
  // ===================== PHASE 0 (Total Weight = 7.0) =====================
  {
    _id: "node_p0_soldering",
    phase: 0,
    order: 1,
    isBoss: false,
    isGatekeeper: false,
    title: "Soldering Mastery & Joint Inspection",
    summary:
      "Master iron temperature control, tip tinning, flux activation, identifying cold joints vs. shiny concave fillets, desoldering with wick/solder sucker, and soldering heavy-gauge XT60 connectors.",
    estimatedHours: 3,
    requiresPhysicalHardware: true,
    requiredSkus: ["soldering_iron_kit", "perfboard_headers"],
    curriculumWeight: 1.75,
    domainWeights: {
      programming: 0.0,
      electrical: 0.65,
      mechanical: 0.25,
      math: 0.0,
      physics: 0.1,
    },
    safetyCriticalRules: ["verify_iron_stand_and_fume_extraction"],
    preFlightSafetyChecks: [],
    prerequisites: [],
    unlocksDreamProjects: ["pd_power_station", "ai_agent", "drone"],
    xpReward: 150,
    justInTimeCppTopics: [],
    quickReferenceTips: [
      "Wet copper cleanly: flux removes oxides and lowers surface tension; use ~350C chisel tip on heavy 12AWG wire.",
      "Visual check: good joints form a smooth, shiny concave fillet; dull/balled joints are cold joints.",
      "Bridge rule: NEVER power a solder bridge to clear it — wick it off unpowered and verify open circuit with DMM.",
    ],
    resources: {
      videos: [
        {
          title: "EEVblog #180 — Soldering Tutorial Part 1: Tools",
          url: "https://www.youtube.com/watch?v=J5Sb21qbpEQ",
          durationMin: 27,
          tier: "essentials",
        },
        {
          title: "EEVblog #183 — Soldering Tutorial Part 2: Through-Hole Technique",
          url: "https://www.youtube.com/watch?v=fYz5nIHH0iY",
          durationMin: 34,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Adafruit Guide to Excellent Soldering — Common Problems & Joint Inspection",
          url: "https://learn.adafruit.com/adafruit-guide-excellent-soldering/common-problems",
          tier: "essentials",
        },
        {
          title: "All About Circuits — DC Basics & Circuit Continuity",
          url: "https://www.allaboutcircuits.com/textbook/direct-current/chpt-2/voltage-current-resistance-relate/",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "falstad",
        templateUrl: "https://www.falstad.com/circuit/circuitjs.html",
      },
    },
    tests: [
      {
        id: "t_p0_solder_concept",
        type: "concept_drill",
        title: "Cold Joint & Thermal Mass Diagnostics",
        prompt:
          "Explain why soldering a 12AWG XT60 connector fails when using a fine conical tip at 300C without extra flux.",
        rubric:
          "Identifies thermal mass heat sinking, recommends chisel tip + higher thermal transfer + flux, and contrasts dull fractured cold joint against concave shiny fillet.",
        mistakeTags: ["thermal_mass_insufficient", "cold_solder_joint"],
        safetyCriticalRules: [],
      },
      {
        id: "t_p0_solder_hil",
        type: "hil_proof",
        title: "Clean 10-Pin Header & XT60 Bench Proof",
        prompt:
          "Upload a macro photo of 10 soldered header pins showing concave shiny fillets and continuity verification.",
        rubric: "Zero solder bridges, full pad wetting, no melted insulation.",
        mistakeTags: ["solder_bridge"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "In 2–3 sentences, explain what flux actually does during soldering and how to visually distinguish a cold joint from a reliable fillet.",
      referenceSummary:
        "Flux chemically removes metal oxides and reduces surface tension so molten solder wets both pad and pin cleanly. A good joint forms a smooth, shiny concave fillet, whereas a cold joint looks dull, grainy, or balled up and risks intermittent resistance.",
      keyConcepts: ["oxide removal", "wetting", "concave fillet", "cold joint"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p0_multimeter",
    phase: 0,
    order: 2,
    isBoss: false,
    isGatekeeper: false,
    title: "Multimeter Triage & Safe Probing",
    summary:
      "Perform continuity tests (beep mode) before power-on, measure DC bus voltage in parallel, and measure current in series without blowing the meter fuse.",
    estimatedHours: 2.5,
    requiresPhysicalHardware: true,
    requiredSkus: ["digital_multimeter"],
    curriculumWeight: 1.75,
    domainWeights: {
      programming: 0.0,
      electrical: 0.7,
      mechanical: 0.0,
      math: 0.15,
      physics: 0.15,
    },
    safetyCriticalRules: ["never_probe_voltage_in_amps_jack"],
    preFlightSafetyChecks: [],
    prerequisites: [],
    unlocksDreamProjects: ["pd_power_station", "ai_agent", "drone"],
    xpReward: 150,
    justInTimeCppTopics: [],
    quickReferenceTips: [
      "Shunt voltage drop: V_drop (mV) = I (A) * R_shunt (mOhm). Example: 2A across 20 mOhm = 40 mV.",
      "Safety jack rule: red lead in VOhmMA for voltage/continuity (parallel); Amps jack is a near-0 Ohm shunt in series only.",
      "Check continuity (power OFF) across VCC-GND before energizing any new board.",
    ],
    resources: {
      videos: [
        {
          title: "EEVblog #1636 — Ultimate Multimeter Beginners Guide",
          url: "https://www.youtube.com/watch?v=52w3xeXrMU8",
          durationMin: 26,
          tier: "essentials",
        },
        {
          title: "EEVblog #1622 — The Big Beginner Mistake with Multimeters (10A Jack & Fuses)",
          url: "https://www.youtube.com/watch?v=1LH3ICvIpL0",
          durationMin: 12,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "SparkFun — How to Use a Multimeter (Voltage, Current, Continuity)",
          url: "https://learn.sparkfun.com/tutorials/how-to-use-a-multimeter",
          tier: "essentials",
        },
        {
          title: "All About Circuits — Kirchhoff's Voltage Law & Measurement Loops",
          url: "https://www.allaboutcircuits.com/textbook/direct-current/chpt-6/kirchhoffs-voltage-law-kvl/",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "falstad",
        templateUrl: "https://www.falstad.com/circuit/circuitjs.html",
      },
    },
    tests: [
      {
        id: "t_p0_dmm_concept",
        type: "concept_drill",
        title: "Series Current vs. Parallel Voltage Probing",
        prompt:
          "What happens if you leave the red probe in the 10A jack and touch it across a 12V battery's + and - terminals?",
        rubric:
          "Identifies near-zero-ohm internal shunt creating a dead short, blowing the meter fuse or damaging the battery/leads.",
        mistakeTags: ["ammeter_parallel_short"],
        safetyCriticalRules: ["never_probe_voltage_in_amps_jack"],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain why voltage is measured in parallel while current must be measured in series, and why continuity beep mode is always run unpowered.",
      referenceSummary:
        "A voltmeter has high internal impedance so it draws negligible current when placed across two nodes, whereas an ammeter has a near-zero-ohm shunt that must sit in series with the load or it creates a dead short. Continuity injects a small test voltage and only reads accurately when the board is unpowered.",
      keyConcepts: [
        "high impedance parallel",
        "low resistance shunt series",
        "dead short",
        "unpowered continuity",
      ],
      passingScore: 75,
    },
  },
  {
    _id: "node_p0_schematics",
    phase: 0,
    order: 3,
    isBoss: false,
    isGatekeeper: false,
    title: "Reading Schematics & Component Datasheets",
    summary:
      "Decode component designators (R, C, U, Q, D), net labels, ground symbols, ESP32-S3 pinout strapping tables, and absolute maximum ratings.",
    estimatedHours: 2.5,
    requiresPhysicalHardware: false,
    requiredSkus: [],
    curriculumWeight: 1.75,
    domainWeights: {
      programming: 0.1,
      electrical: 0.65,
      mechanical: 0.05,
      math: 0.1,
      physics: 0.1,
    },
    safetyCriticalRules: ["respect_3v3_gpio_abs_max"],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p0_multimeter"],
    unlocksDreamProjects: ["pd_power_station", "ai_agent", "drone"],
    xpReward: 175,
    justInTimeCppTopics: [],
    quickReferenceTips: [
      "Crossing schematic wires only connect when a solid junction dot or shared net label is present.",
      "Absolute Maximum Ratings in a datasheet are destruction thresholds (3.3V ESP32-S3 GPIOs are NOT 5V tolerant).",
    ],
    resources: {
      videos: [
        {
          title: "Collin's Lab — Reading Schematics & Reference Designators",
          url: "https://www.youtube.com/watch?v=9cps7Q_IrX0",
          durationMin: 5,
          tier: "essentials",
        },
        {
          title: "CircuitBread — How to Read Any Component Datasheet",
          url: "https://www.youtube.com/watch?v=of_cS6MF45g",
          durationMin: 19,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "SparkFun — How to Read a Schematic",
          url: "https://learn.sparkfun.com/tutorials/how-to-read-a-schematic",
          tier: "essentials",
        },
        {
          title: "Espressif — ESP32-S3 Series Datasheet (Pinout & Electrical Ratings)",
          url: "https://www.espressif.com/sites/default/files/documentation/esp32-s3_datasheet_en.pdf",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
      },
    },
    tests: [
      {
        id: "t_p0_schematic_audit",
        type: "schematic_audit",
        title: "Designators & Strapping Pin Audit",
        prompt:
          "Spot the 3 wiring/datasheet errors in an ESP32-S3 schematic: missing current-limiting resistor on LED D1, 5V applied directly to GPIO4, and GPIO0 pulled low permanently.",
        rubric:
          "Identifies 3.3V max GPIO limit, LED series resistor requirement, and GPIO0 boot-mode strapping conflict.",
        mistakeTags: ["gpio_overvoltage", "missing_led_resistor", "strapping_pin_conflict"],
        safetyCriticalRules: ["respect_3v3_gpio_abs_max"],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain the difference between a datasheet's Recommended Operating Conditions and Absolute Maximum Ratings, and what net labels do in a schematic.",
      referenceSummary:
        "Net labels electrically connect nodes sharing the same name without drawing long crossing wires. Recommended operating conditions guarantee normal behavior, while Absolute Maximum Ratings are stress limits beyond which permanent silicon damage can occur.",
      keyConcepts: [
        "net labels",
        "recommended operating",
        "absolute maximum ratings",
        "permanent damage",
      ],
      passingScore: 75,
    },
  },
  {
    _id: "node_p0_boss_sandbox",
    phase: 0,
    order: 4,
    isBoss: true,
    isGatekeeper: true,
    title: "Phase 0 Boss: Wokwi/Falstad Sandbox & Zero-Bridge Perfboard",
    summary:
      "Pass the Schematic Audit quiz, simulate an ESP32-S3 LED + button circuit in Wokwi, explore analog RC charging in Falstad, and solder 10 clean header pins onto a perfboard with zero bridges.",
    estimatedHours: 3,
    requiresPhysicalHardware: true,
    requiredSkus: [
      "soldering_iron_kit",
      "digital_multimeter",
      "perfboard_headers",
      "esp32_s3_n8r8",
    ],
    curriculumWeight: 1.75,
    domainWeights: {
      programming: 0.25,
      electrical: 0.55,
      mechanical: 0.1,
      math: 0.05,
      physics: 0.05,
    },
    safetyCriticalRules: ["continuity_zero_bridges_before_power"],
    preFlightSafetyChecks: [
      {
        id: "pf_p0_continuity",
        label: "Adjacent Pin Continuity Check",
        description:
          "Probe every pair of adjacent soldered header pins in beep mode to confirm zero solder bridges.",
      },
      {
        id: "pf_p0_vcc_gnd",
        label: "3V3-to-GND Isolation Check",
        description:
          "Confirm no dead short between 3.3V and GND rails prior to plugging USB-C.",
      },
      {
        id: "pf_p0_polarity",
        label: "LED & Button Polarity Check",
        description:
          "Verify LED cathode orientation and pull-up/pull-down wiring match Wokwi schematic.",
      },
    ],
    prerequisites: ["node_p0_soldering", "node_p0_schematics"],
    unlocksDreamProjects: ["pd_power_station", "ai_agent", "drone"],
    xpReward: 300,
    justInTimeCppTopics: ["pinMode", "digitalRead", "digitalWrite"],
    quickReferenceTips: [
      "LED series resistor: R = (V_supply - V_f) / I_led (e.g., (3.3V - 2.0V) / 0.01A = 130 Ohm minimum).",
      "Pre-power check: measure resistance/continuity across VCC-GND first; zero ohms means stop and wick bridges.",
    ],
    resources: {
      videos: [
        {
          title: "Mr. Thesing — How to Use the Falstad Circuit Simulator",
          url: "https://www.youtube.com/watch?v=6M1pqnqkYuo",
          durationMin: 10,
          tier: "essentials",
        },
        {
          title: "Wokwi — Test Digital & ESP32 Circuits in Your Browser",
          url: "https://www.youtube.com/watch?v=yzdCS3A4DvU",
          durationMin: 15,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Wokwi Official ESP32 Simulation Guide",
          url: "https://docs.wokwi.com/guides/esp32",
          tier: "essentials",
        },
        {
          title: "Falstad Circuit Simulator Interactive Examples Index",
          url: "https://www.falstad.com/circuit/e-index.html",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "BTN_LED_OK",
        requiredParts: ["board-esp32-s3-devkitc-1", "wokwi-led", "wokwi-pushbutton"],
      },
    },
    tests: [
      {
        id: "t_p0_boss_wokwi",
        type: "virtual_lab",
        title: "Wokwi ESP32-S3 Button + LED Verification",
        prompt:
          "Simulate an ESP32-S3 reading a debounced pushbutton to toggle an LED and print BTN_LED_OK to Serial.",
        rubric: "diagram.json contains ESP32-S3, LED with resistor, button; serial matches BTN_LED_OK.",
        mistakeTags: ["missing_current_limit_resistor", "floating_button_input"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain your pre-power-on checklist when moving a circuit from Wokwi simulation onto a freshly soldered perfboard.",
      referenceSummary:
        "First perform visual inspection for cold joints or bridged pads, then run unpowered multimeter continuity checks across adjacent pins and between power and ground rails, and finally verify component polarity before applying power.",
      keyConcepts: ["visual inspection", "continuity check", "power-to-ground short", "polarity"],
      passingScore: 75,
    },
  },

  // ===================== PHASE 1 (Total Weight = 13.0) =====================
  {
    _id: "node_p1_ohms_kirchhoff",
    phase: 1,
    order: 1,
    isBoss: false,
    isGatekeeper: false,
    title: "Ohm's Law, Kirchhoff's Laws, Dividers & Pull-Ups",
    summary:
      "Apply V=IR, KVL/KCL, resistive voltage dividers for ADC scaling, and pull-up/pull-down resistors to prevent floating inputs and unintended MOSFET turn-on.",
    estimatedHours: 4,
    requiresPhysicalHardware: false,
    requiredSkus: ["digital_multimeter"],
    curriculumWeight: 2.0,
    domainWeights: {
      programming: 0.05,
      electrical: 0.5,
      mechanical: 0.0,
      math: 0.3,
      physics: 0.15,
    },
    safetyCriticalRules: ["adc_input_max_3v3"],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p0_boss_sandbox"],
    unlocksDreamProjects: ["pd_power_station", "ai_agent", "drone"],
    xpReward: 200,
    justInTimeCppTopics: ["float", "constexpr"],
    quickReferenceTips: [
      "Ohm Law: V = I * R | Power: P = V * I = I^2 * R.",
      "Voltage divider: Vout = Vin * R2 / (R1 + R2) (R1 top to Vin, R2 bottom to GND).",
      "Always wire a pull-up or pull-down resistor on mechanical buttons so CMOS inputs never float.",
    ],
    resources: {
      videos: [
        {
          title: "The Organic Chemistry Tutor — Kirchhoff's Voltage Law, Loop Rule & Ohm's Law",
          url: "https://www.youtube.com/watch?v=6F_rmZ1nXFQ",
          durationMin: 24,
          tier: "essentials",
        },
        {
          title: "DiodeMate Electronics — Ohm's Law, Resistors & Voltage Dividers",
          url: "https://www.youtube.com/watch?v=s4b6FC0u8q8",
          durationMin: 5,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "SparkFun — Voltage Dividers & Loaded Output Calculation",
          url: "https://learn.sparkfun.com/tutorials/voltage-dividers",
          tier: "essentials",
        },
        {
          title: "SparkFun — Pull-Up & Pull-Down Resistors for CMOS GPIOs",
          url: "https://learn.sparkfun.com/tutorials/pull-up-resistors",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "falstad",
        templateUrl: "https://www.falstad.com/circuit/circuitjs.html",
      },
    },
    tests: [
      {
        id: "t_p1_ohm_drill",
        type: "concept_drill",
        title: "Voltage Divider & Power Dissipation Calculation",
        prompt:
          "Size a voltage divider to scale a 24V battery bus safely below 3.1V for an ESP32-S3 ADC pin while keeping divider current under 1mA.",
        rubric: "Uses Vout = Vin * R2 / (R1 + R2) and checks P = I^2 * R.",
        mistakeTags: ["divider_ratio_inverted", "adc_overvoltage"],
        safetyCriticalRules: ["adc_input_max_3v3"],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain why an unconnected GPIO or MOSFET gate behaves unpredictably ('floating') and how a pull-down resistor fixes it without shorting the signal.",
      referenceSummary:
        "A high-impedance input picks up ambient electromagnetic noise and stray capacitance, causing random logic flips. A high-value pull-down resistor (e.g., 10k–100k) weakly holds the node at 0V when un-driven while drawing negligible current when driven to 3.3V.",
      keyConcepts: ["high impedance", "electromagnetic noise", "known logic state", "negligible current"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p1_mosfet_switching",
    phase: 1,
    order: 2,
    isBoss: false,
    isGatekeeper: false,
    title: "High-Current MOSFET Switching & Flyback Protection",
    summary:
      "Drive inductive 12V/24V loads (fans, motors, relays) from 3.3V ESP32-S3 GPIOs using logic-level N-channel MOSFETs, gate resistors, pull-downs, decoupling capacitors, and flyback diodes.",
    estimatedHours: 4.5,
    requiresPhysicalHardware: true,
    requiredSkus: [
      "esp32_s3_n8r8",
      "mosfet_n_chan",
      "flyback_diode_1n5819",
      "dc_fan_12v",
    ],
    curriculumWeight: 3.0,
    domainWeights: {
      programming: 0.2,
      electrical: 0.45,
      mechanical: 0.05,
      math: 0.15,
      physics: 0.15,
    },
    safetyCriticalRules: ["flyback_diode_required"],
    preFlightSafetyChecks: [
      {
        id: "pf_mosfet_v_gnd",
        label: "V+ to GND Continuity Check",
        description:
          "Verify 12V/24V supply rail is not shorted to common GND with multimeter in beep mode.",
      },
      {
        id: "pf_mosfet_flyback",
        label: "Flyback Diode Polarity Check",
        description:
          "Confirm diode cathode stripe faces +12V/+24V supply and anode faces MOSFET drain.",
      },
      {
        id: "pf_mosfet_common_gnd",
        label: "Common Ground & Inline Fuse Check",
        description:
          "Verify ESP32-S3 GND is tied to load PSU GND and inline fuse is installed on V+.",
      },
    ],
    prerequisites: ["node_p1_ohms_kirchhoff"],
    unlocksDreamProjects: ["pd_power_station", "drone"],
    xpReward: 250,
    justInTimeCppTopics: ["uint8_t", "constexpr", "ledcWrite"],
    quickReferenceTips: [
      "MOSFET conduction heat: P = I^2 * Rds(on). Convert mOhm to Ohms (divide by 1000) before multiplying!",
      "Use logic-level N-FETs rated for Vgs <= 3.3V (do not confuse threshold Vgs(th) with full saturation).",
      "Inductive loads (motors/solenoids/relays) ALWAYS need a reverse-biased flyback diode across the coil.",
    ],
    resources: {
      videos: [
        {
          title: "GreatScott! — Electronic Basics #23: MOSFET as a Switch",
          url: "https://www.youtube.com/watch?v=o4_NeqlJgOs",
          durationMin: 6,
          tier: "essentials",
        },
        {
          title: "Ben Finio — Flyback Diodes & Inductive Kickback Protection",
          url: "https://www.youtube.com/watch?v=ET4x6s9VBfI",
          durationMin: 8,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Infineon — IRLZ44N Logic-Level N-Channel MOSFET Datasheet",
          url: "https://www.infineon.com/dgdl/Infineon-IRLZ44N-DataSheet-v01_01-EN.pdf?fileId=5546d462533600a4015356721cb12725",
          tier: "essentials",
        },
        {
          title: "SparkFun — Transistors & Inductive Load Switching",
          url: "https://learn.sparkfun.com/tutorials/transistors",
          tier: "extras",
        },
        {
          title: "SparkFun — Diodes & Flyback Protection",
          url: "https://learn.sparkfun.com/tutorials/diodes",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "FAN_PWM_OK: 75%",
      },
    },
    tests: [
      {
        id: "t_p1_mosfet_audit",
        type: "schematic_audit",
        title: "Inductive Load MOSFET Schematic Audit",
        prompt:
          "Inspect the low-side 12V fan switching schematic and identify the fatal omissions (missing flyback diode, missing 100k gate pull-down, non-logic-level Vgs(th)).",
        rubric:
          "Must catch missing flyback diode (magic smoke rule), gate pull-down, and 3.3V Vgs saturation requirement.",
        mistakeTags: [
          "missing_flyback_diode",
          "missing_gate_pulldown",
          "insufficient_vgs",
        ],
        safetyCriticalRules: ["flyback_diode_required"],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain what happens physically inside a 12V fan coil the instant a MOSFET turns off without a flyback diode, and why V = L * (dI/dt) causes magic smoke.",
      referenceSummary:
        "An inductive coil resists sudden current drop, generating a large reverse voltage spike (V = L * dI/dt) across the MOSFET drain-source that can exceed breakdown voltage and destroy the transistor. A reverse-biased flyback diode gives the coil current a safe recirculation path.",
      keyConcepts: [
        "inductive kickback",
        "L dI/dt",
        "drain breakdown",
        "recirculation path",
      ],
      passingScore: 75,
    },
  },
  {
    _id: "node_p1_power_protection",
    phase: 1,
    order: 3,
    isBoss: false,
    isGatekeeper: false,
    title: "Power Architecture: LDO vs. Buck Converters, Decoupling & Protection",
    summary:
      "Size 5V synchronous buck converters vs. linear LDO thermal limits, place 100nF/470uF decoupling capacitors, add TVS/reverse-polarity PFET protection, and bring up boards safely with current limiting.",
    estimatedHours: 4,
    requiresPhysicalHardware: true,
    requiredSkus: ["digital_multimeter", "psu_12v_24v", "buck_converter_5v"],
    curriculumWeight: 2.5,
    domainWeights: {
      programming: 0.05,
      electrical: 0.55,
      mechanical: 0.0,
      math: 0.2,
      physics: 0.2,
    },
    safetyCriticalRules: [
      "verify_polarity_and_current_limit",
      "buck_output_voltage_before_mcu",
    ],
    preFlightSafetyChecks: [
      {
        id: "pf_pwr_polarity",
        label: "Input Polarity & Fuse Continuity",
        description:
          "Verify 12V/24V bench supply polarity with multimeter before connecting buck input.",
      },
      {
        id: "pf_pwr_unload",
        label: "Unloaded Output Rail Trim (5.0V)",
        description:
          "Measure buck converter Vout under no load (4.9-5.1V) BEFORE wiring to ESP32-S3 5V pin.",
      },
      {
        id: "pf_pwr_curr_limit",
        label: "Bench PSU Current Limit Set",
        description:
          "Set benchtop PSU current limit to ~300mA for initial smoke-free bring-up.",
      },
    ],
    prerequisites: ["node_p1_ohms_kirchhoff"],
    unlocksDreamProjects: ["pd_power_station", "ai_agent", "drone"],
    xpReward: 250,
    justInTimeCppTopics: ["brownout detector thresholds"],
    quickReferenceTips: [
      "LDO heat dissipation: P_heat = (Vin - Vout) * I_load (Watts). High delta-V + high current needs a Buck converter.",
      "Reverse-polarity P-MOSFET: Drain faces battery +in, Source faces load, Gate pulls to GND on valid polarity.",
      "Place 100nF ceramic decoupling capacitors physically adjacent (<3mm) to IC VCC/GND pins.",
    ],
    resources: {
      videos: [
        {
          title: "GreatScott! — Best Reverse Voltage Protection Circuits",
          url: "https://www.youtube.com/watch?v=7Tk5ghH_U2s",
          durationMin: 9,
          tier: "essentials",
        },
        {
          title: "The Organic Chemistry Tutor — Buck Converter Working Principle",
          url: "https://www.youtube.com/watch?v=rfChSvb8FX0",
          durationMin: 12,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "All About Circuits — Clean Power for Every IC: Understanding Bypass Capacitors",
          url: "https://www.allaboutcircuits.com/technical-articles/clean-power-for-every-ic-part-1-understanding-bypass-capacitors/",
          tier: "essentials",
        },
        {
          title: "Texas Instruments — Understanding Buck Power Stages (SLVA057)",
          url: "https://www.ti.com/lit/an/slva057/slva057.pdf",
          tier: "extras",
        },
        {
          title: "Texas Instruments — Basics of Linear LDO Regulators (SLVA079)",
          url: "https://www.ti.com/lit/an/slva079/slva079.pdf",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "falstad",
        templateUrl: "https://www.falstad.com/circuit/circuitjs.html",
      },
    },
    tests: [
      {
        id: "t_p1_power_arch",
        type: "concept_drill",
        title: "LDO Thermal Limit & Reverse-Polarity Audit",
        prompt:
          "Calculate LDO heat loss when dropping 24V to 5V at 400mA vs a 90% buck converter, and identify missing input TVS/decoupling protection.",
        rubric:
          "Recognizes (Vin - Vout)*I thermal overload on an LDO and chooses a synchronous buck + unloaded trim before MCU attach.",
        mistakeTags: [
          "ldo_thermal_runaway",
          "unverified_buck_rail",
          "reverse_polarity_short",
        ],
        safetyCriticalRules: ["buck_output_voltage_before_mcu"],
      },
    ],
    feynmanRubric: {
      prompt:
        "Why does dropping 24V to 3.3V at 500mA with an LDO overheat violently while a synchronous buck converter stays cool, and why verify Vout unloaded first?",
      referenceSummary:
        "An LDO burns the entire voltage drop times current as heat ((24 - 3.3)*0.5 = 10.35W), exceeding small package thermal limits. A switching buck pulses an inductor to transfer energy efficiently (~85-92%), and testing unloaded ensures a misadjusted feedback pot cannot send 24V into the ESP32-S3.",
      keyConcepts: [
        "excess voltage dissipated as heat",
        "switching efficiency",
        "inductor energy transfer",
        "protect MCU before connect",
      ],
      passingScore: 75,
    },
  },
  {
    _id: "node_p1_motor_drivers_cpp",
    phase: 1,
    order: 4,
    isBoss: false,
    isGatekeeper: false,
    title: "H-Bridges (TB6612FNG / DRV8833) & Just-in-Time C++",
    summary:
      "Contrast unidirectional low-side MOSFET switching against bidirectional H-bridges while mastering fixed-width C++ types (uint8_t, int16_t, float) and #define vs constexpr.",
    estimatedHours: 4,
    requiresPhysicalHardware: true,
    requiredSkus: ["esp32_s3_n8r8", "hbridge_tb6612"],
    curriculumWeight: 2.5,
    domainWeights: {
      programming: 0.4,
      electrical: 0.35,
      mechanical: 0.1,
      math: 0.1,
      physics: 0.05,
    },
    safetyCriticalRules: ["prevent_hbridge_shoot_through"],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p1_mosfet_switching"],
    unlocksDreamProjects: ["drone", "ai_agent"],
    xpReward: 225,
    justInTimeCppTopics: ["uint8_t", "int16_t", "constexpr", "functions"],
    quickReferenceTips: [
      "H-Bridge isolation: keep noisy high-voltage motor rail (VM) separate from 3.3V logic (VCC), sharing a single clean GND reference.",
      "PWM speed clamp pattern in C++: clamp duty cleanly to [min, max] before casting to uint16_t/ledc ticks.",
    ],
    resources: {
      videos: [
        {
          title: "DroneBot Workshop — TB6612FNG H-Bridge Motor Controller vs L298N",
          url: "https://www.youtube.com/watch?v=JPPTRj0KWbg",
          durationMin: 25,
          tier: "essentials",
        },
        {
          title: "Afrotechmods — Transistor & MOSFET Switching Fundamentals",
          url: "https://www.youtube.com/watch?v=Te5YYVZiOKs",
          durationMin: 7,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "SparkFun — TB6612FNG Dual H-Bridge Hookup Guide",
          url: "https://learn.sparkfun.com/tutorials/tb6612fng-hookup-guide",
          tier: "essentials",
        },
        {
          title: "Texas Instruments — DRV8833 Dual H-Bridge Motor Driver Datasheet",
          url: "https://www.ti.com/lit/ds/symlink/drv8833.pdf",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "HBRIDGE_DIR_OK",
      },
    },
    tests: [
      {
        id: "t_p1_cpp_types",
        type: "code_debug",
        title: "Fix Signed Overflow in PWM Duty Scaling",
        prompt:
          "Fix the C++ motor throttle clamp function where uint8_t underflows and #define macro double-evaluates.",
        rubric: "Uses int16_t clamping + constexpr helper instead of unsafe macro.",
        mistakeTags: ["unsigned_underflow", "unsafe_macro_side_effect"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain why an H-bridge is required to reverse a DC motor and what 'shoot-through' means.",
      referenceSummary:
        "An H-bridge arranges four switches around the motor so diagonal pairs reverse current polarity through the windings. Shoot-through occurs if both high-side and low-side switches on the same leg close simultaneously, shorting V+ straight to GND.",
      keyConcepts: [
        "reverse polarity",
        "diagonal pairs",
        "shoot-through",
        "short V+ to GND",
      ],
      passingScore: 75,
    },
  },
  {
    _id: "node_p1_boss_brownout",
    phase: 1,
    order: 5,
    isBoss: true,
    isGatekeeper: true,
    title: "Phase 1 Boss (Power Station Stage 1): The Brownout Boss",
    summary:
      "Build a 12V/24V benchtop rig where the ESP32-S3 reads an NTC thermistor and drives a cooling fan at 100% duty cycle via MOSFET + flyback + PWM for 60s with zero brownout resets.",
    estimatedHours: 5,
    requiresPhysicalHardware: true,
    requiredSkus: [
      "esp32_s3_n8r8",
      "mosfet_n_chan",
      "flyback_diode_1n5819",
      "ntc_thermistor_10k",
      "dc_fan_12v",
      "psu_12v_24v",
      "ip2368_pd_board",
    ],
    curriculumWeight: 3.0,
    domainWeights: {
      programming: 0.25,
      electrical: 0.45,
      mechanical: 0.05,
      math: 0.1,
      physics: 0.15,
    },
    safetyCriticalRules: [
      "flyback_diode_required",
      "bulk_decoupling_prevents_brownout",
    ],
    preFlightSafetyChecks: [
      {
        id: "pf_boss1_continuity",
        label: "V+ to GND Continuity Check",
        description: "Verify 12V/24V input and 5V/3.3V buck rails are short-free.",
      },
      {
        id: "pf_boss1_polarity",
        label: "Supply & Flyback Polarity Check",
        description: "Verify PSU polarity, XT60 keying, and flyback diode cathode orientation.",
      },
      {
        id: "pf_boss1_fuse",
        label: "Inline Fuse & Bulk Cap Check",
        description: "Confirm inline fuse rating and decoupling capacitors on 5V/3.3V rail.",
      },
    ],
    prerequisites: [
      "node_p1_mosfet_switching",
      "node_p1_power_protection",
      "node_p1_motor_drivers_cpp",
    ],
    unlocksDreamProjects: ["pd_power_station"],
    xpReward: 450,
    justInTimeCppTopics: ["ADC voltage divider", "PWM duty cycle", "brownout detector"],
    quickReferenceTips: [
      "Brownout prevention: separate 3.3V logic supply from 5V-24V motor/load rails + pair local 100nF ceramic + low-ESR bulk electrolytic caps.",
      "MOSFET power heat: P = I^2 * Rds(on); ramp PWM smoothly to avoid instantaneous stall-current dips.",
    ],
    resources: {
      videos: [
        {
          title: "GreatScott! — How USB Type-C Power Delivery Works for Electronics",
          url: "https://www.youtube.com/watch?v=OwAZqJ4wpJg",
          durationMin: 9,
          tier: "essentials",
        },
        {
          title: "GreatScott! — USB Type-C Power Delivery Trigger Boards & Supply Design",
          url: "https://www.youtube.com/watch?v=DQLrZA5RMjQ",
          durationMin: 11,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "SparkFun — Capacitors & Bulk Decoupling for High-Current Rails",
          url: "https://learn.sparkfun.com/tutorials/capacitors",
          tier: "essentials",
        },
        {
          title: "Texas Instruments — Basic Calculation of a Buck Converter's Power Stage (SLVA477B)",
          url: "https://www.ti.com/lit/an/slva477b/slva477b.pdf",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "THERM_OK.*FAN_100_ZERO_RESET",
      },
    },
    tests: [
      {
        id: "t_p1_boss_gate",
        type: "schematic_audit",
        title: "Stage 1 Power Station Gatekeeper Audit",
        prompt:
          "Audit the Stage 1 NTC + MOSFET Fan + 12V/3.3V rail schematic for brownout resilience and flyback safety.",
        rubric: "Checks flyback diode, bulk decoupling capacitor, inline fuse, NTC divider.",
        mistakeTags: ["missing_flyback_diode", "missing_decoupling_cap"],
        safetyCriticalRules: ["flyback_diode_required"],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain why switching a heavy inductive load can trigger an ESP32-S3 brownout reset and how decoupling capacitors + proper star grounding prevent it.",
      referenceSummary:
        "Inrush current and switching transients create sudden voltage dips (V = I*R + L*dI/dt) across shared supply traces. Local decoupling capacitors supply transient current spikes while separate high-current return paths keep ground bounce away from the 3.3V MCU rail.",
      keyConcepts: ["inrush voltage dip", "decoupling capacitor", "ground bounce", "star ground"],
      passingScore: 75,
    },
  },

  // ===================== PHASE 2 (Total Weight = 15.5) =====================
  {
    _id: "node_p2_toolchain_pointers",
    phase: 2,
    order: 1,
    isBoss: false,
    isGatekeeper: false,
    title: "PlatformIO / Native ESP-IDF, Pointers, volatile & Bitwise",
    summary:
      "Transition to VS Code + PlatformIO / native ESP-IDF with clean .h/.cpp separation, pointers, volatile ISR shared state, bitwise masking (&, |, <<, >>), and structs.",
    estimatedHours: 5,
    requiresPhysicalHardware: false,
    requiredSkus: ["esp32_s3_n8r8"],
    curriculumWeight: 2.0,
    domainWeights: {
      programming: 0.7,
      electrical: 0.1,
      mechanical: 0.0,
      math: 0.2,
      physics: 0.0,
    },
    safetyCriticalRules: ["volatile_required_for_isr_shared_vars"],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p1_boss_brownout"],
    unlocksDreamProjects: ["pd_power_station", "ai_agent", "drone"],
    xpReward: 250,
    justInTimeCppTopics: ["pointers", "volatile", ".h/.cpp separation", "bitwise", "structs"],
    quickReferenceTips: [
      "Use volatile for any variable shared between an ISR and main/task code so the compiler re-reads RAM every access.",
      "GPIO clear/set bitmask pattern: mask &= ~(1U << pin) clears a bit safely using unsigned shifts.",
    ],
    resources: {
      videos: [
        {
          title: "Low Level — C Pointers Explained Clearly",
          url: "https://www.youtube.com/watch?v=2ybLD6_2gKM",
          durationMin: 8,
          tier: "essentials",
        },
        {
          title: "Siemens Embedded — The volatile Keyword in Embedded C",
          url: "https://www.youtube.com/watch?v=W3pFxSBkeJ8",
          durationMin: 6,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Espressif — ESP-IDF Get Started for ESP32-S3",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/get-started/",
          tier: "essentials",
        },
        {
          title: "PlatformIO — ESP32-S3-DevKitC-1 Board & Toolchain Reference",
          url: "https://docs.platformio.org/en/latest/boards/espressif32/esp32-s3-devkitc-1.html",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "ISR_VOLATILE_OK",
      },
    },
    tests: [
      {
        id: "t_p2_volatile_debug",
        type: "code_debug",
        title: "Fix Missing volatile in Encoder ISR Loop",
        prompt:
          "Fix the C++ ISR pulse counter snippet where compiler -O2 optimization caches the counter in a register and stalls the main loop.",
        rubric: "Adds volatile and atomic critical section read.",
        mistakeTags: ["missing_volatile_keyword"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain why a C++ compiler optimization breaks an interrupt-updated flag without volatile, and what volatile actually tells the compiler.",
      referenceSummary:
        "Without volatile, the compiler assumes normal control flow cannot alter a variable mid-loop and caches it in a CPU register. volatile forces every read and write to hit actual RAM so updates made by an ISR or hardware register are always observed.",
      keyConcepts: ["compiler optimization", "register caching", "RAM reload", "ISR"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p2_freertos_dualcore",
    phase: 2,
    order: 2,
    isBoss: false,
    isGatekeeper: false,
    title: "FreeRTOS Dual-Core Architecture: Tasks, Queues & Mutexes",
    summary:
      "Replace delay() with deterministic FreeRTOS tasks, queues, mutexes, and semaphores. Pin strict real-time sensing/control to Core 1 and Wi-Fi/Display/Logging to Core 0.",
    estimatedHours: 6,
    requiresPhysicalHardware: false,
    requiredSkus: ["esp32_s3_n8r8"],
    curriculumWeight: 3.0,
    domainWeights: {
      programming: 0.75,
      electrical: 0.1,
      mechanical: 0.0,
      math: 0.15,
      physics: 0.0,
    },
    safetyCriticalRules: ["no_blocking_in_isr_or_control_task"],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p2_toolchain_pointers"],
    unlocksDreamProjects: ["pd_power_station", "ai_agent", "drone"],
    xpReward: 325,
    justInTimeCppTopics: ["xTaskCreatePinnedToCore", "vTaskDelayUntil", "xQueueSend", "xSemaphoreTake"],
    quickReferenceTips: [
      "Never spin-wait in tight while(1) loops — yield via vTaskDelay() or block on xQueueReceive() so Core Idle feeds TWDT.",
      "Guard shared structs with a FreeRTOS Mutex or copy messages cleanly through xQueueSend / xQueueReceive.",
    ],
    resources: {
      videos: [
        {
          title: "DigiKey / Shawn Hymel — Intro to RTOS Part 1: What is an RTOS?",
          url: "https://www.youtube.com/watch?v=F321087yYy4",
          durationMin: 12,
          tier: "essentials",
        },
        {
          title: "DigiKey / Shawn Hymel — Intro to RTOS Part 3: Task Scheduling on ESP32",
          url: "https://www.youtube.com/watch?v=95yUbClyf3E",
          durationMin: 11,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Espressif — ESP-IDF FreeRTOS SMP Dual-Core Guide (ESP32-S3)",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/system/freertos_idf.html",
          tier: "essentials",
        },
        {
          title: "FreeRTOS Official Docs — Queues, Mutexes & Inter-Task Sync",
          url: "https://www.freertos.org/Documentation/02-Kernel/02-Kernel-features/02-Queues-mutexes-and-semaphores/01-Queues",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "CORE1_RT_OK",
      },
    },
    tests: [
      {
        id: "t_p2_rtos_debug",
        type: "code_debug",
        title: "Fix Task Stack Overflow & Priority Inversion",
        prompt:
          "Resolve the FreeRTOS deadlock where two tasks acquire I2C and Telemetry mutexes in opposite order.",
        rubric: "Enforces consistent lock ordering or queue-based actor ownership.",
        mistakeTags: ["freertos_deadlock", "stack_overflow"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Why do we pin real-time control loops to Core 1 and Wi-Fi/WebSockets to Core 0 on the ESP32-S3, and why use vTaskDelayUntil instead of vTaskDelay?",
      referenceSummary:
        "Espressif's Wi-Fi and Bluetooth stacks run high-priority tasks on Core 0 that can introduce jitter, so isolating control loops on Core 1 keeps loop timing deterministic. vTaskDelayUntil schedules against an absolute wake tick to prevent cumulative period drift.",
      keyConcepts: ["Core 0 Wi-Fi jitter", "Core 1 isolation", "vTaskDelayUntil", "drift"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p2_peripherals",
    phase: 2,
    order: 3,
    isBoss: false,
    isGatekeeper: false,
    title: "ESP32-S3 Peripherals: LEDC/MCPWM, PCNT, Timers & ADC Cal",
    summary:
      "Offload timing-critical signals to ESP32-S3 silicon peripherals: LEDC/MCPWM for high-resolution motor PWM, PCNT for zero-CPU encoder counting, Hardware Timers, and ADC calibration.",
    estimatedHours: 5.5,
    requiresPhysicalHardware: false,
    requiredSkus: ["esp32_s3_n8r8"],
    curriculumWeight: 2.5,
    domainWeights: {
      programming: 0.55,
      electrical: 0.25,
      mechanical: 0.05,
      math: 0.1,
      physics: 0.05,
    },
    safetyCriticalRules: [],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p2_toolchain_pointers"],
    unlocksDreamProjects: ["pd_power_station", "drone"],
    xpReward: 275,
    justInTimeCppTopics: ["mcpwm_driver", "pcnt_unit", "esp_adc_cal"],
    quickReferenceTips: [
      "LEDC PWM duty ticks = round((dutyPct / 100) * ((1 << resolutionBits) - 1)). Example: 10-bit max = 1023; 50% ~ 512.",
      "Use hardware PCNT (Pulse Counter) for fast quadrature edges and hardware ADC curve-fitting calibration over raw counts.",
    ],
    resources: {
      videos: [
        {
          title: "DroneBot Workshop — ESP32 PWM Fan Control (LEDC & Tachometer)",
          url: "https://www.youtube.com/watch?v=A0j7BsLcnxg",
          durationMin: 31,
          tier: "essentials",
        },
        {
          title: "DigiKey / Shawn Hymel — Intro to RTOS Part 8: Hardware & Software Timers",
          url: "https://www.youtube.com/watch?v=b1f1Iex0Tso",
          durationMin: 13,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Espressif — ESP32-S3 LEDC PWM Driver Reference",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/peripherals/ledc.html",
          tier: "essentials",
        },
        {
          title: "Espressif — ESP32-S3 ADC Oneshot Driver Reference",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/peripherals/adc_oneshot.html",
          tier: "extras",
        },
        {
          title: "Espressif — ESP32-S3 High-Resolution esp_timer Reference",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/system/esp_timer.html",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "MCPWM_PCNT_OK",
      },
    },
    tests: [
      {
        id: "t_p2_periph_drill",
        type: "concept_drill",
        title: "PWM Resolution vs. Carrier Frequency Tradeoff",
        prompt:
          "Given an 80MHz APB clock, explain how increasing PWM frequency from 1kHz to 25kHz affects maximum bit resolution and audible fan whine.",
        rubric: "25kHz eliminates audible whine while capping timer bit depth via f_clk / (f_pwm).",
        mistakeTags: ["pwm_resolution_overflow"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain why using the ESP32-S3 PCNT hardware peripheral is superior to GPIO attachInterrupt() for high-speed motor encoders.",
      referenceSummary:
        "High-RPM encoders generate tens of thousands of pulses per second that would starve the CPU with ISR context-switch overhead. The PCNT peripheral counts quadrature edges directly in dedicated hardware silicon without CPU intervention.",
      keyConcepts: ["ISR overhead", "hardware counter", "quadrature", "zero CPU load"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p2_protocols",
    phase: 2,
    order: 4,
    isBoss: false,
    isGatekeeper: false,
    title: "Buses & Protocols: I2C, SPI, UART & CAN Concepts",
    summary:
      "Interface INA226 power monitors, OLEDs, IMUs, BMS UART telemetry, and high-speed SPI displays while diagnosing missing I2C pull-ups, bus lockups, and clock stretching.",
    estimatedHours: 5.5,
    requiresPhysicalHardware: true,
    requiredSkus: ["esp32_s3_n8r8", "ina226_module", "oled_ssd1306"],
    curriculumWeight: 2.5,
    domainWeights: {
      programming: 0.45,
      electrical: 0.4,
      mechanical: 0.0,
      math: 0.1,
      physics: 0.05,
    },
    safetyCriticalRules: ["i2c_pullup_to_3v3_not_5v"],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p2_freertos_dualcore"],
    unlocksDreamProjects: ["pd_power_station", "ai_agent", "drone"],
    xpReward: 275,
    justInTimeCppTopics: ["i2c_master_transmit", "spi_device_polling_transmit", "uart_read_bytes"],
    quickReferenceTips: [
      "I2C 30%-70% rise time: t_r (ns) ~= 0.85 * R_pullup (kOhm) * C_bus (pF). Example: 4.7 kOhm * 100 pF * 0.85 ~= 400 ns.",
      "I2C lines are open-drain and require external pull-ups; stuck SDA recovery sends up to 9 SCL clock pulses before STOP.",
    ],
    resources: {
      videos: [
        {
          title: "Electronoobs — Serial Communications Explained: UART, I2C, and SPI",
          url: "https://www.youtube.com/watch?v=IyGwvGzrqp8",
          durationMin: 14,
          tier: "essentials",
        },
        {
          title: "Electronoobs — CAN Bus Serial Communication Explained",
          url: "https://www.youtube.com/watch?v=JZSCzRT9TTo",
          durationMin: 11,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Espressif — ESP32-S3 I2C Driver API Reference",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/peripherals/i2c.html",
          tier: "essentials",
        },
        {
          title: "Espressif — ESP32-S3 SPI Master Driver Reference",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/peripherals/spi_master.html",
          tier: "extras",
        },
        {
          title: "Espressif — ESP32-S3 TWAI (CAN 2.0) Driver Reference",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/peripherals/twai.html",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "I2C_SCAN_0x40_OK",
      },
    },
    tests: [
      {
        id: "t_p2_i2c_debug",
        type: "code_debug",
        title: "Diagnose Open-Drain I2C NACK & Bus Deadlock",
        prompt:
          "Fix the multi-task I2C driver sharing INA226 + SSD1306 that corrupts transactions and hangs when a slave holds SDA low.",
        rubric: "Protects I2C bus with mutex, sets timeout, and adds 9-clock bus recovery.",
        mistakeTags: ["i2c_bus_deadlock", "missing_i2c_pullup"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Why does I2C require external pull-up resistors while SPI push-pull lines do not, and when do you choose SPI over I2C?",
      referenceSummary:
        "I2C uses open-drain drivers that can only pull SDA/SCL low, relying on pull-up resistors to return lines high and enable multi-device arbitration. SPI uses push-pull drivers for much higher multi-MHz throughput (displays/IMUs) at the cost of extra CS pins.",
      keyConcepts: ["open-drain", "pull-up resistor", "push-pull", "throughput vs pin count"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p2_logic_analyzer_ota",
    phase: 2,
    order: 5,
    isBoss: false,
    isGatekeeper: false,
    title: "Logic Analyzer Triage, Watchdogs (TWDT), NVS & Wi-Fi OTA",
    summary:
      "Capture PWM, I2C ACK/NACK, and SPI timing with a logic analyzer, guard firmware loops against hangs with Task Watchdog Timers (TWDT), persist calibration in NVS flash, and deploy field Wi-Fi OTA updates safely.",
    estimatedHours: 4.5,
    requiresPhysicalHardware: false,
    requiredSkus: ["esp32_s3_n8r8", "logic_analyzer_24mhz"],
    curriculumWeight: 2.5,
    domainWeights: {
      programming: 0.65,
      electrical: 0.25,
      mechanical: 0.0,
      math: 0.05,
      physics: 0.05,
    },
    safetyCriticalRules: ["rollback_ota_partition_on_boot_fail"],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p2_protocols"],
    unlocksDreamProjects: ["pd_power_station", "ai_agent", "drone"],
    xpReward: 300,
    justInTimeCppTopics: ["esp_task_wdt_reset", "nvs_handle_t", "esp_ota_ops"],
    quickReferenceTips: [
      "TWDT (Task Watchdog) triggers if high-priority tasks starve IDLE. Use blocking RTOS waits instead of busy loops.",
      "With bootloader rollback enabled, new OTA apps stay PENDING_VERIFY until esp_ota_mark_app_valid_cancel_rollback() runs.",
    ],
    resources: {
      videos: [
        {
          title: "OpenTechLab — Sigrok & PulseView Logic Analyzer Protocol Decoding",
          url: "https://www.youtube.com/watch?v=dobU-b0_L1I",
          durationMin: 22,
          tier: "essentials",
        },
        {
          title: "Andreas Spiess #332 — ESP32 OTA Updates & Debugging Best Practices",
          url: "https://www.youtube.com/watch?v=1pwqS_NUG7Q",
          durationMin: 10,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Espressif — ESP32-S3 Over-The-Air (OTA) & Rollback Guide",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/system/ota.html",
          tier: "essentials",
        },
        {
          title: "Espressif — Non-Volatile Storage (NVS) Flash Reference",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/storage/nvs_flash.html",
          tier: "extras",
        },
        {
          title: "sigrok — PulseView Logic Analyzer Documentation",
          url: "https://sigrok.org/wiki/PulseView",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "TWDT_ARMED.*NVS_OK",
      },
    },
    tests: [
      {
        id: "t_p2_logic_ota",
        type: "concept_drill",
        title: "Protocol Capture, Watchdog Recovery & Dual-Slot OTA",
        prompt:
          "Identify why dual OTA partitions protect remote drones/agents from bricking and how a logic analyzer separates pull-up RC slew errors from firmware address bugs.",
        rubric:
          "Requires external 4.7k pull-up rise-time inspection + automatic OTA rollback when new image fails health confirmation.",
        mistakeTags: ["single_slot_ota_brick", "twdt_starvation"],
        safetyCriticalRules: ["rollback_ota_partition_on_boot_fail"],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain how an ESP-IDF Task Watchdog Timer (TWDT) and dual OTA partitions prevent a bug from permanently locking up a deployed field robot.",
      referenceSummary:
        "If a critical task deadlocks and stops petting TWDT, hardware resets the SoC into a clean state; if a newly flashed OTA slot crashes before calling esp_ota_mark_app_valid_cancel_rollback(), the bootloader automatically reverts to the previous working factory/OTA image.",
      keyConcepts: [
        "deadlock recovery reset",
        "dual partitions",
        "boot validation",
        "automatic rollback",
      ],
      passingScore: 75,
    },
  },
  {
    _id: "node_p2_boss_telemetry",
    phase: 2,
    order: 6,
    isBoss: true,
    isGatekeeper: true,
    title: "Phase 2 Boss (Power Station Stage 2): 100Hz INA226 + WebSockets",
    summary:
      "Write dual-core firmware where Core 1 polls an INA226 over I2C at a strict 100Hz to integrate Watt-hours and enforce thermal/voltage cutoffs, while Core 0 serves a live WebSockets telemetry dashboard.",
    estimatedHours: 6,
    requiresPhysicalHardware: true,
    requiredSkus: ["esp32_s3_n8r8", "ina226_module", "oled_ssd1306"],
    curriculumWeight: 3.0,
    domainWeights: {
      programming: 0.55,
      electrical: 0.3,
      mechanical: 0.0,
      math: 0.1,
      physics: 0.05,
    },
    safetyCriticalRules: ["ina226_voltage_rating"],
    preFlightSafetyChecks: [
      {
        id: "pf_boss2_vbus",
        label: "INA226 VBUS Max Rating Check (<= 36V)",
        description:
          "Verify sensed rail voltage never exceeds INA226 36V VBUS absolute maximum and shunt polarity is valid.",
      },
      {
        id: "pf_boss2_i2c_level",
        label: "3.3V I2C Pull-up Level Check",
        description:
          "Confirm INA226 VCC and pull-ups reference 3.3V (not 5V) before connecting ESP32-S3 SDA/SCL.",
      },
      {
        id: "pf_boss2_cutoff",
        label: "Over-Temp & Over-Current Cutoff Dry Run",
        description:
          "Verify MOSFET gate drops to 0V when simulated cutoff threshold is crossed.",
      },
    ],
    prerequisites: [
      "node_p2_freertos_dualcore",
      "node_p2_peripherals",
      "node_p2_protocols",
      "node_p2_logic_analyzer_ota",
    ],
    unlocksDreamProjects: ["pd_power_station", "ai_agent", "drone"],
    xpReward: 500,
    justInTimeCppTopics: ["100Hz deterministic timer", "lock-free/queue telemetry", "WebSockets"],
    quickReferenceTips: [
      "INA226 shunt voltage: V_shunt = I * R_shunt; keep Kelvin sense traces symmetrical and low-inductance.",
      "Stream high-rate telemetry over persistent WebSockets from a queue rather than polling full HTTP requests.",
    ],
    resources: {
      videos: [
        {
          title: "Open Green Energy — ESP32 DC Energy & Current Monitoring System",
          url: "https://www.youtube.com/watch?v=uPzeszB0OkI",
          durationMin: 10,
          tier: "essentials",
        },
        {
          title: "Rui Santos — Build an ESP32 Web Server & Real-Time Control",
          url: "https://www.youtube.com/watch?v=ApGwxX6VVzk",
          durationMin: 8,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Texas Instruments — INA226 High-Side/Low-Side I2C Current & Power Monitor Datasheet",
          url: "https://www.ti.com/lit/ds/symlink/ina226.pdf",
          tier: "essentials",
        },
        {
          title: "Espressif — ESP-IDF HTTP & WebSocket Server Reference",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/protocols/esp_http_server.html",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "CORE1_100HZ_WH_OK",
      },
    },
    tests: [
      {
        id: "t_p2_boss_gate",
        type: "schematic_audit",
        title: "INA226 High-Side Shunt & Rating Gatekeeper",
        prompt:
          "Verify INA226 shunt sizing, 36V VBUS limit, and 3.3V I2C interface before flashing Stage 2 firmware.",
        rubric: "Catches INA226 VBUS overvoltage (magic smoke) and verifies Wh integration dt.",
        mistakeTags: ["ina226_overvoltage", "i2c_5v_level_mismatch"],
        safetyCriticalRules: ["ina226_voltage_rating"],
      },
    ],
    feynmanRubric: {
      prompt:
        "How does decoupling Core 1's 100Hz safety loop from Core 0's WebSocket broadcasting guarantee thermal/overvoltage cutoffs even if Wi-Fi drops?",
      referenceSummary:
        "Core 1 runs the 100Hz INA226 polling and cutoff logic autonomously with vTaskDelayUntil and only pushes non-blocking snapshots to a FreeRTOS queue. Even if Core 0's Wi-Fi stack stalls or disconnects, Core 1 never blocks and still trips the MOSFET cutoff deterministically.",
      keyConcepts: ["non-blocking queue", "Wi-Fi decoupling", "deterministic cutoff", "Core 1"],
      passingScore: 75,
    },
  },

  // ===================== PHASE 3 (Total Weight = 11.0) =====================
  {
    _id: "node_p3_statics_thermal",
    phase: 3,
    order: 1,
    isBoss: false,
    isGatekeeper: false,
    title: "Statics, Torque, Gear Ratios, CoM & Thermal Airflow",
    summary:
      "Calculate torque (tau = r * F), gear reduction tradeoffs, center-of-mass stability, bearing friction, and convective airflow paths for 100W power electronics.",
    estimatedHours: 5,
    requiresPhysicalHardware: false,
    requiredSkus: [],
    curriculumWeight: 2.5,
    domainWeights: {
      programming: 0.0,
      electrical: 0.1,
      mechanical: 0.5,
      math: 0.2,
      physics: 0.2,
    },
    safetyCriticalRules: [],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p2_boss_telemetry"],
    unlocksDreamProjects: ["pd_power_station", "drone"],
    xpReward: 250,
    justInTimeCppTopics: [],
    quickReferenceTips: [
      "Mechanical torque: tau = r (meters) * F (Newtons). Convert cm to meters first (r_m = r_cm / 100)!",
      "Thermal rise: T_j = T_amb + P_diss * (R_jc + R_cs + R_sa); lower thermal resistance with heatsinks & airflow.",
    ],
    resources: {
      videos: [
        {
          title: "EEVblog #105 — Electronics Thermal Heatsink Design Tutorial",
          url: "https://www.youtube.com/watch?v=8ruFVmxf0zs",
          durationMin: 32,
          tier: "essentials",
        },
        {
          title: "Brogan M. Pratt — How to Calculate Gear Ratios, Torque & RPM",
          url: "https://www.youtube.com/watch?v=8AXEKKXDXNM",
          durationMin: 14,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Texas Instruments — Semiconductor & IC Package Thermal Metrics (SPRA953C)",
          url: "https://www.ti.com/lit/an/spra953c/spra953c.pdf",
          tier: "essentials",
        },
        {
          title: "FreeCAD — Sketcher Workbench Parametric Constraints Guide",
          url: "https://wiki.freecad.org/Sketcher_Workbench",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "freecad",
        templateUrl: "https://wiki.freecad.org/PartDesign_Workbench",
      },
    },
    tests: [
      {
        id: "t_p3_torque_drill",
        type: "concept_drill",
        title: "Torque & Thermal Dissipation Sizing",
        prompt:
          "Compute required arm torque for a 0.25m lever lifting 1.2kg and power dissipated in a 40mOhm MOSFET at 12A (P = I^2 * R).",
        rubric: "tau = 0.25 * 1.2 * 9.81 = 2.94 Nm; P = 144 * 0.04 = 5.76 W needing active airflow.",
        mistakeTags: ["torque_unit_error", "i2r_thermal_underestimate"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain why placing exhaust vents high and intake vents low across the hot IP2368/MOSFET heatsink improves cooling compared to random holes.",
      referenceSummary:
        "Hot air rises by natural buoyancy and forced fan pressure needs an unobstructed cross-flow channel directly across heatsink fins. Low intake and high exhaust eliminate recirculation dead zones and maximize convective delta-T.",
      keyConcepts: ["convection path", "intake to exhaust", "recirculation dead zone", "heatsink fins"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p3_actuators",
    phase: 3,
    order: 2,
    isBoss: false,
    isGatekeeper: false,
    title: "Actuator Selection: Brushed DC, BLDC + ESC, Stepper & Servos",
    summary:
      "Select the optimal actuator for torque, RPM, precision, and mass budgets across Brushed DC, Brushless (BLDC + ESC), Stepper (TMC2209), and hobby/digital servos.",
    estimatedHours: 5,
    requiresPhysicalHardware: false,
    requiredSkus: ["relay_or_servo"],
    curriculumWeight: 2.5,
    domainWeights: {
      programming: 0.1,
      electrical: 0.25,
      mechanical: 0.45,
      math: 0.1,
      physics: 0.1,
    },
    safetyCriticalRules: [],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p3_statics_thermal"],
    unlocksDreamProjects: ["ai_agent", "drone"],
    xpReward: 250,
    justInTimeCppTopics: ["ESC DShot/PWM", "TMC2209 step/dir"],
    quickReferenceTips: [
      "Steppers hold precise open-loop angle steps; BLDC motors require 3-phase ESCs; Brushed DC swaps polarity via H-bridge.",
      "Size actuator continuous torque with >= 2x safety margin above steady load so windings avoid overheating.",
    ],
    resources: {
      videos: [
        {
          title: "GreatScott! — Electronic Basics #18: DC & Brushless DC Motor + ESC",
          url: "https://www.youtube.com/watch?v=UteZJ_7C4Mg",
          durationMin: 7,
          tier: "essentials",
        },
        {
          title: "Motion And Mind — Servo vs DC vs Stepper Motor Selection Guide",
          url: "https://www.youtube.com/watch?v=Yh8I0JUwGQs",
          durationMin: 8,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "SparkFun — Motors and Selecting the Right One",
          url: "https://learn.sparkfun.com/tutorials/motors-and-selecting-the-right-one",
          tier: "essentials",
        },
        {
          title: "SparkFun — Pulse Width Modulation (PWM) Control Basics",
          url: "https://learn.sparkfun.com/tutorials/pulse-width-modulation",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "freecad",
        templateUrl: "https://wiki.freecad.org/PartDesign_Workbench",
      },
    },
    tests: [
      {
        id: "t_p3_actuator_drill",
        type: "concept_drill",
        title: "Actuator Tradeoff Matrix",
        prompt:
          "Choose between BLDC+ESC, TMC2209 Stepper, and Servo for (a) drone lift, (b) CNC precision linear axis, and (c) desk relay/pointer flap.",
        rubric: "Matches BLDC to high power-to-weight thrust, Stepper to open-loop angular steps, Servo to bounded position.",
        mistakeTags: ["wrong_actuator_for_power_to_weight"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Why do quadcopters use BLDC motors with ESCs instead of brushed DC motors or steppers?",
      referenceSummary:
        "BLDC motors eliminate brush friction and sparking, yielding far higher continuous power-to-weight ratio and efficiency at high RPM. An electronic speed controller (ESC) sequences three-phase stator fields dynamically using rotor back-EMF feedback.",
      keyConcepts: ["power-to-weight", "no brush wear", "three-phase ESC", "efficiency"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p3_dfm_tolerances",
    phase: 3,
    order: 3,
    isBoss: false,
    isGatekeeper: false,
    title: "DFM, 3D-Printing Tolerances, Fasteners & Vibration Damping",
    summary:
      "Design manufacturable enclosures with 0.2–0.4mm FDM clearance fits, M2.5/M3 heat-set threaded inserts, strain relief for high-current XT60 harnesses, and silicone vibration isolation for flight IMUs.",
    estimatedHours: 4,
    requiresPhysicalHardware: false,
    requiredSkus: [],
    curriculumWeight: 2.5,
    domainWeights: {
      programming: 0.0,
      electrical: 0.05,
      mechanical: 0.75,
      math: 0.1,
      physics: 0.1,
    },
    safetyCriticalRules: ["maintain_3d_print_clearance_02_04mm"],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p3_statics_thermal"],
    unlocksDreamProjects: ["pd_power_station", "drone"],
    xpReward: 250,
    justInTimeCppTopics: [],
    quickReferenceTips: [
      "FDM clearance hole diameter: D_hole = D_shaft + 2 * radial_clearance (remember BOTH sides need radial clearance!).",
      "Use brass heat-set inserts instead of self-tapping screws into soft PLA/PETG for serviceable panels.",
    ],
    resources: {
      videos: [
        {
          title: "Maker's Muse — 3D Printer Clearance and Tolerance Testing",
          url: "https://www.youtube.com/watch?v=XnJBpCWf9Mc",
          durationMin: 5,
          tier: "essentials",
        },
        {
          title: "CNC Kitchen — Threaded Heat-Set Inserts in 3D Prints: Strength & Sizing",
          url: "https://www.youtube.com/watch?v=iR6OBlSzp7I",
          durationMin: 12,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Prusa Knowledge Base — Design Guidelines for 3D Printing (Walls, Clearances, Threads)",
          url: "https://help.prusa3d.com/article/design-guidelines-for-3d-printing_1796",
          tier: "essentials",
        },
        {
          title: "FreeCAD — PartDesign Workbench Parametric Modeling",
          url: "https://wiki.freecad.org/PartDesign_Workbench",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "freecad",
        templateUrl: "https://wiki.freecad.org/PartDesign_Workbench",
      },
    },
    tests: [
      {
        id: "t_p3_dfm",
        type: "concept_drill",
        title: "Heat-Set Insert Bosses, Clearance & Vibration Isolation",
        prompt:
          "Size an M3 heat-set insert hole boss, add extrusion clearance for snap lids, and isolate flight controller IMUs from frame resonance.",
        rubric:
          "Adds 0.2-0.4mm radial clearance, minimum 2x screw diameter wall boss around heat-set inserts, and soft silicone grommets.",
        mistakeTags: ["zero_clearance_fit", "imu_frame_resonance"],
        safetyCriticalRules: ["maintain_3d_print_clearance_02_04mm"],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain why soft elastomeric grommets mount a quadcopter flight controller instead of rigid metal standoffs, and why threaded brass inserts outperform plastic self-tapping.",
      referenceSummary:
        "Soft grommets mechanically low-pass filter high-frequency propeller vibrations before they alias or saturate the MEMS gyro. Knurled brass heat-set inserts embed metal threads into thermoplastic so panels can be opened repeatedly without stripping.",
      keyConcepts: ["mechanical low-pass vibration isolation", "prevent gyro saturation", "brass heat-set durability"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p3_boss_cad_enclosure",
    phase: 3,
    order: 4,
    isBoss: true,
    isGatekeeper: true,
    title: "Phase 3 Boss: Parametric CAD Ventilated Power Station Enclosure",
    summary:
      "Model a fully constrained parametric enclosure in FreeCAD 1.0 for the 100W/65W/45W USB-C PD Power Station with 0.2–0.4mm 3D-printing tolerances, standoffs, USB-C/OLED/fan cutouts, and XT60 mount.",
    estimatedHours: 7,
    requiresPhysicalHardware: false,
    requiredSkus: [],
    curriculumWeight: 3.5,
    domainWeights: {
      programming: 0.05,
      electrical: 0.1,
      mechanical: 0.65,
      math: 0.1,
      physics: 0.1,
    },
    safetyCriticalRules: ["maintain_3d_print_clearance_02_04mm"],
    preFlightSafetyChecks: [],
    prerequisites: [
      "node_p3_statics_thermal",
      "node_p3_actuators",
      "node_p3_dfm_tolerances",
    ],
    unlocksDreamProjects: ["pd_power_station", "drone"],
    xpReward: 450,
    justInTimeCppTopics: [],
    quickReferenceTips: [
      "Drive enclosure walls, standoffs, and connector cutouts from parametric spreadsheets so tolerance tweaks update everything.",
      "Add PCB standoffs (>=3mm bottom clearance) plus intake/exhaust vent paths across hot buck/MOSFET zones.",
    ],
    resources: {
      videos: [
        {
          title: "MangoJelly — FreeCAD 1.0 Electronics Enclosure Project for 3D Printing",
          url: "https://www.youtube.com/watch?v=zEKnaifbI6I",
          durationMin: 34,
          tier: "essentials",
        },
        {
          title: "MangoJelly — FreeCAD 1.0 Box & Snap-Fit Lid with Shape Binders",
          url: "https://www.youtube.com/watch?v=NVwrt9QaW4A",
          durationMin: 26,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "FreeCAD 1.0 — Built-In Assembly Workbench Guide",
          url: "https://wiki.freecad.org/Assembly_Workbench",
          tier: "essentials",
        },
        {
          title: "FreeCAD — PartDesign Workbench Reference",
          url: "https://wiki.freecad.org/PartDesign_Workbench",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "freecad",
        templateUrl: "https://wiki.freecad.org/PartDesign_Workbench",
      },
    },
    tests: [
      {
        id: "t_p3_boss_cad",
        type: "virtual_lab",
        title: "Parametric Enclosure Tolerance & Airflow Audit",
        prompt:
          "Verify PCB standoff clearances, 0.2mm–0.4mm snap-fit/port tolerances, USB-C/OLED/XT60 cutouts, and fan airflow channel in your FreeCAD model.",
        rubric: "Fully constrained sketches, spreadsheet-driven tolerances (0.2-0.4mm), M3 brass insert bosses.",
        mistakeTags: ["zero_clearance_fit", "unconstrained_sketch"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Why must 3D-printed enclosures add 0.2mm–0.4mm clearance around PCB ports and lids, and why drive CAD dimensions from constraints/spreadsheets?",
      referenceSummary:
        "FDM extrusion swells slightly around perimeters and holes shrink, so exact 0mm nominal fits bind during assembly. Fully constrained parametric dimensions let you adjust wall thickness or clearances globally without breaking downstream fillets or cutouts.",
      keyConcepts: ["extrusion tolerance", "0.2-0.4mm clearance", "fully constrained", "parametric"],
      passingScore: 75,
    },
  },

  // ===================== PHASE 4 (Total Weight = 13.5) =====================
  {
    _id: "node_p4_proprioception",
    phase: 4,
    order: 1,
    isBoss: false,
    isGatekeeper: false,
    title: "Proprioception: Encoders (PCNT), 6-Axis IMUs & Current Sensing",
    summary:
      "Read physical motion and load torque via quadrature encoders (ESP32-S3 PCNT), 6-axis IMUs (MPU6050/ICM-42688) over SPI/I2C, and inline shunt current sensors.",
    estimatedHours: 5,
    requiresPhysicalHardware: true,
    requiredSkus: ["esp32_s3_n8r8", "rotary_encoder", "imu_mpu6050"],
    curriculumWeight: 2.5,
    domainWeights: {
      programming: 0.4,
      electrical: 0.25,
      mechanical: 0.1,
      math: 0.15,
      physics: 0.1,
    },
    safetyCriticalRules: [],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p3_boss_cad_enclosure"],
    unlocksDreamProjects: ["drone", "ai_agent"],
    xpReward: 275,
    justInTimeCppTopics: ["signed 16-bit sensor scaling", "rad/s conversion"],
    quickReferenceTips: [
      "Quadrature channels A & B sit 90 deg out of phase: lead/lag sequence determines forward vs reverse direction.",
      "6-axis IMU = 3-axis Accelerometer (m/s^2 gravity + linear accel) + 3-axis Gyroscope (deg/s angular velocity).",
    ],
    resources: {
      videos: [
        {
          title: "DroneBot Workshop — Using Quadrature Rotary Encoders",
          url: "https://www.youtube.com/watch?v=V1txmR8GXzE",
          durationMin: 32,
          tier: "essentials",
        },
        {
          title: "RoboXpert — MPU6050 6-Axis IMU with ESP32 I2C Tutorial",
          url: "https://www.youtube.com/watch?v=agU0-NZxYVA",
          durationMin: 7,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Espressif — ESP32-S3 Pulse Counter (PCNT) Quadrature Encoder API",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/peripherals/pcnt.html",
          tier: "essentials",
        },
        {
          title: "TDK InvenSense — MPU-6000 / MPU-6050 6-Axis IMU Datasheet",
          url: "https://invensense.tdk.com/wp-content/uploads/2015/02/MPU-6000-Datasheet1.pdf",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "IMU_WHOAMI_OK",
      },
    },
    tests: [
      {
        id: "t_p4_imu_drill",
        type: "concept_drill",
        title: "Gyro Integration Drift vs. Accelerometer Vibration",
        prompt:
          "Explain why integrating raw gyroscope rad/s alone drifts over 30 seconds while an accelerometer alone fails during motor vibration.",
        rubric: "Gyro bias integrates into unbounded angle drift; accelerometer reads dynamic linear acceleration + motor vibration noise.",
        mistakeTags: ["gyro_drift_ignored"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Contrast the complementary weaknesses of a MEMS gyroscope and accelerometer when estimating drone tilt angle.",
      referenceSummary:
        "A gyroscope tracks fast rotations accurately in the short term but its tiny zero-rate bias integrates into steady angle drift over time. An accelerometer provides an absolute gravity reference long-term, but is corrupted by high-frequency vibration and linear acceleration.",
      keyConcepts: ["short-term gyro accuracy", "bias integration drift", "gravity reference", "vibration noise"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p4_sensor_calibration",
    phase: 4,
    order: 2,
    isBoss: false,
    isGatekeeper: false,
    title: "Sensor Calibration: ADC Curves, IMU Bias & INA226 Shunt Error",
    summary:
      "Eliminate systematic hardware offsets using ESP-IDF ADC curve fitting (eFuse calibration), multi-sample stationary IMU zero-rate gyro bias calibration stored in NVS, and INA226 shunt gain calibration.",
    estimatedHours: 4.5,
    requiresPhysicalHardware: false,
    requiredSkus: ["esp32_s3_n8r8", "imu_mpu6050", "ina226_module"],
    curriculumWeight: 2.5,
    domainWeights: {
      programming: 0.4,
      electrical: 0.2,
      mechanical: 0.0,
      math: 0.3,
      physics: 0.1,
    },
    safetyCriticalRules: ["calibrate_gyro_stationary_before_arming"],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p4_proprioception"],
    unlocksDreamProjects: ["pd_power_station", "drone"],
    xpReward: 275,
    justInTimeCppTopics: ["fixed-point offset", "ADC line fitting", "ring average"],
    quickReferenceTips: [
      "12-bit ADC to mV: mV = round(raw * 3300 / 4095). Example: raw = 2048 -> 1650 mV.",
      "C++ integer scaling rule: ALWAYS cast up via static_cast<uint32_t>(raw) * 3300u BEFORE dividing — 4095 * 3300 overflows int16_t!",
      "Capture stationary gyro bias at boot and subtract zero-rate offset on every sample.",
    ],
    resources: {
      videos: [
        {
          title: "MATLAB — Understanding Sensor Fusion Part 2: Calibrating & Fusing Accel, Gyro & Mag",
          url: "https://www.youtube.com/watch?v=0rlvvYgmTvI",
          durationMin: 16,
          tier: "essentials",
        },
        {
          title: "Scott Lobdell — Implementing & Calibrating an IMU (Accel, Gyro & Bias)",
          url: "https://www.youtube.com/watch?v=T9jXoG0QYIA",
          durationMin: 13,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Espressif — ESP32-S3 ADC Calibration Driver (Curve Fitting)",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/peripherals/adc_calibration.html",
          tier: "essentials",
        },
        {
          title: "SparkFun — Analog-to-Digital Conversion (Resolution, Noise & Reference)",
          url: "https://learn.sparkfun.com/tutorials/analog-to-digital-conversion",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "CALIBRATION_OFFSET_SAVED",
      },
    },
    tests: [
      {
        id: "t_p4_calibration",
        type: "code_debug",
        title: "Fix Zero-Rate Gyro Bias & Deadband Calibration",
        prompt:
          "Fix the C++ IMU startup calibrator that resets bias after partial samples and clips tiny motion improperly.",
        rubric: "Averages N stationary samples and applies deadband around bias-subtracted rate.",
        mistakeTags: ["uncalibrated_gyro_bias", "integer_truncation"],
        safetyCriticalRules: ["calibrate_gyro_stationary_before_arming"],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain why ESP32-S3 raw ADC readings deviate near rail bounds and why stationary IMU zero-rate calibration must happen before arming.",
      referenceSummary:
        "ESP32 SAR ADC exhibits non-linearity and per-chip Vref tolerances corrected via eFuse curve calibration. A stationary gyro reads non-zero bias that must be measured undisturbed and subtracted so attitude estimates do not immediately drift.",
      keyConcepts: ["SAR ADC non-linearity", "Vref eFuse calibration", "stationary zero-rate bias"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p4_signal_filtering",
    phase: 4,
    order: 3,
    isBoss: false,
    isGatekeeper: false,
    title: "Filtering & Sensor Fusion: LPF, Complementary & Kalman Intro",
    summary:
      "Eliminate high-frequency motor noise and drift using moving average, exponential low-pass filters, Complementary Filters (fusing gyro + accel), and Kalman filter intuition.",
    estimatedHours: 6,
    requiresPhysicalHardware: false,
    requiredSkus: ["esp32_s3_n8r8", "imu_mpu6050"],
    curriculumWeight: 3.0,
    domainWeights: {
      programming: 0.35,
      electrical: 0.05,
      mechanical: 0.05,
      math: 0.35,
      physics: 0.2,
    },
    safetyCriticalRules: [],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p4_proprioception", "node_p4_sensor_calibration"],
    unlocksDreamProjects: ["drone"],
    xpReward: 325,
    justInTimeCppTopics: ["atan2f", "LPF alpha", "fixed dt fusion"],
    quickReferenceTips: [
      "RC low-pass -3dB cutoff: fc (Hz) = 1 / (2 * pi * R * C). Watch units: nF = 1e-9 F!",
      "Complementary fusion: angle = alpha * (angle + gyro * dt) + (1 - alpha) * accel_angle balances fast response vs drift.",
    ],
    resources: {
      videos: [
        {
          title: "Phil's Lab — IMU Sensor Fusion: Kalman vs Complementary Filter",
          url: "https://www.youtube.com/watch?v=euytlGa4WFw",
          durationMin: 3,
          tier: "essentials",
        },
        {
          title: "Visually Explained — Kalman Filters Intuition & Math",
          url: "https://www.youtube.com/watch?v=IFeCIbljreY",
          durationMin: 11,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Espressif — ESP-DSP Signal Processing & Filtering Library",
          url: "https://docs.espressif.com/projects/esp-dsp/en/latest/",
          tier: "essentials",
        },
        {
          title: "Espressif — ESP-DSP FIR / IIR / Kalman API Reference",
          url: "https://docs.espressif.com/projects/esp-dsp/en/latest/esp-dsp-apis.html",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "COMP_FILTER_PITCH_OK",
      },
    },
    tests: [
      {
        id: "t_p4_filter_code",
        type: "code_debug",
        title: "Fix Complementary Filter Weighting & Radians/Degrees Mismatch",
        prompt:
          "Fix the C++ complementary filter blending gyro degrees/sec with atan2f radians output.",
        rubric: "Converts units consistently and enforces alpha + (1 - alpha) = 1.0.",
        mistakeTags: ["rad_deg_unit_mismatch", "dt_missing"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain how a Complementary Filter (`angle = 0.98 * (angle + gyro * dt) + 0.02 * accelAngle`) fuses two noisy sensors cleanly in 1 line of math.",
      referenceSummary:
        "It acts as a high-pass filter on the integrated gyroscope (trusting 98% of fast dynamic changes) and a low-pass filter on the accelerometer (gently nudging 2% each step toward true gravity to cancel gyro drift without passing vibration spikes).",
      keyConcepts: ["high-pass gyro", "low-pass accel", "cancels drift", "rejects vibration"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p4_i2s_audio_espsr",
    phase: 4,
    order: 4,
    isBoss: false,
    isGatekeeper: false,
    title: "ESP32-S3 I2S Audio (INMP441 / MAX98357A) & ESP-SR Wake Word",
    summary:
      "Configure DMA-backed I2S audio capture (INMP441 MEMS mic) and Class-D playback (MAX98357A), run local wake-word inference with ESP-SR, and stream PCM chunks over WebSockets.",
    estimatedHours: 6,
    requiresPhysicalHardware: true,
    requiredSkus: ["esp32_s3_n8r8", "inmp441_mic", "max98357a_amp"],
    curriculumWeight: 2.5,
    domainWeights: {
      programming: 0.6,
      electrical: 0.25,
      mechanical: 0.0,
      math: 0.1,
      physics: 0.05,
    },
    safetyCriticalRules: [],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p2_boss_telemetry"],
    unlocksDreamProjects: ["ai_agent"],
    xpReward: 300,
    justInTimeCppTopics: ["I2S DMA ring buffers", "PSRAM allocation", "ESP-SR WakeNet"],
    quickReferenceTips: [
      "I2S pins: BCLK (bit clock), WS/LRCLK (word select), SD/DOUT (data); tie INMP441 L/R pin cleanly to GND or VCC.",
      "Run ESP-SR WakeNet locally so microphone audio stays private and streams over Wi-Fi only after wake detection.",
    ],
    resources: {
      videos: [
        {
          title: "DroneBot Workshop — ESP32 Sound: Working with I2S (INMP441 & MAX98357A)",
          url: "https://www.youtube.com/watch?v=m-MPBjScNRk",
          durationMin: 46,
          tier: "essentials",
        },
        {
          title: "atomic14 — ESP32 MEMS I2S Microphone Showdown (INMP441)",
          url: "https://www.youtube.com/watch?v=3g7l5bm7fZ8",
          durationMin: 7,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Espressif — ESP32-S3 I2S Peripheral Driver Reference",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/peripherals/i2s.html",
          tier: "essentials",
        },
        {
          title: "Adafruit — MAX98357A I2S Class-D Mono Amplifier Wiring & Pinout Guide",
          url: "https://learn.adafruit.com/adafruit-max98357-i2s-class-d-mono-amp",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "I2S_DMA_STREAM_OK",
      },
    },
    tests: [
      {
        id: "t_p4_i2s_drill",
        type: "concept_drill",
        title: "I2S L/R Channel Pin & DMA Buffer Sizing",
        prompt:
          "Why does an INMP441 output all zeros if its L/R pin is left floating, and why does ESP-SR need DMA + PSRAM?",
        rubric: "L/R must tie to GND or 3.3V to select left/right TDM slot; DMA avoids per-sample CPU interrupts while PSRAM holds WakeNet weights.",
        mistakeTags: ["floating_lr_select", "i2s_dma_underrun"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain why ESP32-S3 audio streaming uses I2S DMA ring buffers instead of polling ADC samples in a loop.",
      referenceSummary:
        "Audio at 16kHz–48kHz requires jitter-free timing; DMA transfers PCM frames directly between the I2S peripheral and memory buffers in the background so FreeRTOS tasks process blocks asynchronously without audio dropouts.",
      keyConcepts: ["DMA", "ring buffer", "jitter-free", "block processing"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p4_boss_ai_agent",
    phase: 4,
    order: 5,
    isBoss: true,
    isGatekeeper: true,
    title: "Phase 4 Boss (Project B): 'Tony Stark' Edge-to-Cloud AI Agent",
    summary:
      "Build an ESP32-S3 desk node that listens locally for a wake word (ESP-SR), streams audio via WebSockets to your Linux/Python AI brain, plays back spoken TTS, and physically toggles a desk relay or servo on command.",
    estimatedHours: 6,
    requiresPhysicalHardware: true,
    requiredSkus: [
      "esp32_s3_n8r8",
      "inmp441_mic",
      "max98357a_amp",
      "relay_or_servo",
    ],
    curriculumWeight: 3.0,
    domainWeights: {
      programming: 0.55,
      electrical: 0.25,
      mechanical: 0.1,
      math: 0.05,
      physics: 0.05,
    },
    safetyCriticalRules: ["flyback_diode_required", "isolate_ac_relay_if_mains"],
    preFlightSafetyChecks: [
      {
        id: "pf_boss4_power",
        label: "5V Audio Amp & Servo Rail Check",
        description:
          "Ensure MAX98357A and Servo draw from stable 5V rail with decoupling caps so ESP32-S3 does not brown out on speech/actuation.",
      },
      {
        id: "pf_boss4_flyback",
        label: "Relay Coil Protection Check",
        description: "Verify relay module has flyback diode and opto/transistor driver.",
      },
      {
        id: "pf_boss4_mic",
        label: "INMP441 3.3V & L/R Strap Check",
        description: "Confirm INMP441 VCC is 3.3V (never 5V) and L/R is tied to GND.",
      },
    ],
    prerequisites: ["node_p4_signal_filtering", "node_p4_i2s_audio_espsr"],
    unlocksDreamProjects: ["ai_agent"],
    xpReward: 550,
    justInTimeCppTopics: ["WebSocket binary audio frames", "JSON tool-call actuator handler"],
    quickReferenceTips: [
      "Allocate PSRAM ring buffers for I2S DMA capture so Wi-Fi TCP stalls never drop voice frames.",
      "Separate audio capture and cloud WebSocket/HTTP streaming into decoupled FreeRTOS tasks.",
    ],
    resources: {
      videos: [
        {
          title: "Smart Home Circle — ESP32-S3 Voice Assistant with On-Device Wake Word",
          url: "https://www.youtube.com/watch?v=aPP2alIU7Gg",
          durationMin: 19,
          tier: "essentials",
        },
        {
          title: "Tech Panda — ESP32 AI Voice Assistant with Custom Wake Word",
          url: "https://www.youtube.com/watch?v=4RvgAwG7ydo",
          durationMin: 11,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Espressif — ESP-SR Speech Recognition & WakeNet Framework (ESP32-S3)",
          url: "https://docs.espressif.com/projects/esp-sr/en/latest/esp32s3/",
          tier: "essentials",
        },
        {
          title: "Espressif — ESP32-S3 Wi-Fi Driver & Low-Latency Streaming Reference",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/network/esp_wifi.html",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "WAKEWORD_TRIGGERED.*ACTUATOR_OK",
      },
    },
    tests: [
      {
        id: "t_p4_boss_gate",
        type: "concept_drill",
        title: "Half-Duplex Echo Suppression & Actuator Safety",
        prompt:
          "How do you prevent the AI Agent's speaker output from triggering its own wake word or executing unvalidated actuator commands?",
        rubric: "Mutes/gates mic capture during playback state and validates command schema + safe state bounds.",
        mistakeTags: ["audio_feedback_loop", "unbounded_actuator_cmd"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain the end-to-end state flow of your ESP32-S3 AI desk node from local wake-word detection to physical servo/relay actuation.",
      referenceSummary:
        "ESP-SR continuously scans local I2S mic frames on-device for zero-latency wake-word detection. Once triggered, the S3 streams audio over WebSockets to the Linux LLM server, receives spoken PCM audio + structured actuator command, plays TTS while gating mic feedback, and drives the relay/servo safely.",
      keyConcepts: ["on-device wake word", "WebSocket streaming", "playback gating", "structured command"],
      passingScore: 75,
    },
  },

  // ===================== PHASE 5 (Total Weight = 13.5) =====================
  {
    _id: "node_p5_control_fsm",
    phase: 5,
    order: 1,
    isBoss: false,
    isGatekeeper: false,
    title: "Closed-Loop Control & Safety Finite State Machines",
    summary:
      "Contrast open-loop vs. closed-loop feedback and architect deterministic safety Finite State Machines (IDLE -> ARMED -> ACTIVE -> FAILSAFE) with dead-man watchdog cutoffs.",
    estimatedHours: 8,
    requiresPhysicalHardware: false,
    requiredSkus: ["esp32_s3_n8r8"],
    curriculumWeight: 3.5,
    domainWeights: {
      programming: 0.45,
      electrical: 0.1,
      mechanical: 0.15,
      math: 0.15,
      physics: 0.15,
    },
    safetyCriticalRules: ["failsafe_zero_throttle_on_signal_loss"],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p4_boss_ai_agent"],
    unlocksDreamProjects: ["drone"],
    xpReward: 350,
    justInTimeCppTopics: ["enum class FlightState", "watchdog timers"],
    quickReferenceTips: [
      "Safety FSM rule: critical faults latch immediately into DISARMED/FAULT cutting motor power until intentional operator reset.",
      "Never auto-arm actuators on boot; gate arming behind sensor calibration & RC/host heartbeat checks.",
    ],
    resources: {
      videos: [
        {
          title: "Quantum Leaps (Miro Samek) — State Machines Part 1: Embedded FSM Architecture",
          url: "https://www.youtube.com/watch?v=EBSxZKjgBXI",
          durationMin: 24,
          tier: "essentials",
        },
        {
          title: "Gary Explains — How to Implement a Finite State Machine in C",
          url: "https://www.youtube.com/watch?v=AR-y2Kw0THw",
          durationMin: 7,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Espressif — ESP32-S3 Task & Interrupt Watchdog Timers (TWDT)",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/system/wdts.html",
          tier: "essentials",
        },
        {
          title: "Wikipedia — Finite-State Machine Formal Specification & Safety Transitions",
          url: "https://en.wikipedia.org/wiki/Finite-state_machine",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "FSM_FAILSAFE_OK",
      },
    },
    tests: [
      {
        id: "t_p5_fsm_debug",
        type: "code_debug",
        title: "Fix Armed-On-Boot Safety Bypass in FSM",
        prompt:
          "Fix the flight FSM that transitions straight from IDLE to ACTIVE when throttle > 0 at power-on instead of enforcing zero-throttle arming interlock.",
        rubric: "Requires zero throttle + valid IMU calibration before ARMED transition.",
        mistakeTags: ["unsafe_arm_on_boot", "missing_failsafe_timeout"],
        safetyCriticalRules: ["failsafe_zero_throttle_on_signal_loss"],
      },
    ],
    feynmanRubric: {
      prompt:
        "Why must an autonomous or radio-controlled drone implement IDLE -> ARMED -> ACTIVE -> FAILSAFE instead of driving motors directly from throttle input?",
      referenceSummary:
        "An explicit FSM enforces safety interlocks so motors cannot spin unexpectedly on boot or during sensor calibration. If telemetry drops or tilt exceeds safe bounds, FAILSAFE immediately disarms or cuts actuators deterministically.",
      keyConcepts: ["arming interlock", "zero-throttle boot", "watchdog timeout", "deterministic failsafe"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p5_discrete_pid_cpp",
    phase: 5,
    order: 2,
    isBoss: false,
    isGatekeeper: false,
    title: "Discrete-Time PID & Clean C++ Control Classes",
    summary:
      "Implement Proportional, Integral, and Derivative control inside clean C++ classes (PIDController, MotorDriver, IMUSensor) with integral anti-windup, derivative-on-measurement (no derivative kick), and dt normalization.",
    estimatedHours: 12,
    requiresPhysicalHardware: false,
    requiredSkus: ["esp32_s3_n8r8", "imu_mpu6050"],
    curriculumWeight: 4.5,
    domainWeights: {
      programming: 0.35,
      electrical: 0.1,
      mechanical: 0.15,
      math: 0.25,
      physics: 0.15,
    },
    safetyCriticalRules: ["clamp_integral_anti_windup"],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p5_control_fsm"],
    unlocksDreamProjects: ["drone"],
    xpReward: 450,
    justInTimeCppTopics: ["C++ classes", "PIDController", "MotorDriver", "IMUSensor"],
    quickReferenceTips: [
      "Discrete PI step: out = Kp * err + Ki * (integral + err * dt). Watch dt in seconds (e.g. 0.01s)!",
      "Anti-windup C++ rule: clamp integral BEFORE adding unbounded error, and clamp final output to [outMin, outMax].",
    ],
    resources: {
      videos: [
        {
          title: "MATLAB / Brian Douglas — What Is PID Control? (Part 1)",
          url: "https://www.youtube.com/watch?v=wkfEZmsQqiA",
          durationMin: 10,
          tier: "essentials",
        },
        {
          title: "Phil's Lab #6 — Discrete PID Controller Implementation in Software (Anti-Windup)",
          url: "https://www.youtube.com/watch?v=zOByx3Izf5U",
          durationMin: 20,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Espressif — ESP32-S3 MCPWM Motor Control Peripheral Reference",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/peripherals/mcpwm.html",
          tier: "essentials",
        },
        {
          title: "Wikipedia — PID Controller (Discrete Form, Anti-Windup & Derivative Filtering)",
          url: "https://en.wikipedia.org/wiki/Proportional%E2%80%93integral%E2%80%93derivative_controller",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "PID_ANTIWINDUP_OK",
      },
    },
    tests: [
      {
        id: "t_p5_pid_code",
        type: "code_debug",
        title: "Fix Integral Windup & Missing dt Normalization in PIDController",
        prompt:
          "Fix the C++ PIDController::update() class where integral grows unbounded during actuator saturation and derivative ignores dt.",
        rubric: "Normalizes I by * dt and D by / dt, clamps integral accumulator, and takes derivative on measurement.",
        mistakeTags: ["integral_windup_unclamped", "missing_dt_normalization", "derivative_kick"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain what integral windup and derivative kick are in a discrete PID controller, and how your C++ class prevents both.",
      referenceSummary:
        "Integral windup happens when actuators saturate yet error keeps accumulating in the integral sum, causing massive overshoot later; clamping the integral or conditional integration fixes it. Derivative kick is a sharp output spike on sudden setpoint steps, fixed by differentiating the measured process variable instead of error.",
      keyConcepts: ["actuator saturation", "integral clamping", "setpoint step spike", "derivative on measurement"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p5_boss_drone_flight",
    phase: 5,
    order: 3,
    isBoss: true,
    isGatekeeper: true,
    title: "Phase 5 Boss (Project C): 1-Axis PID Rig -> Dual-Loop Drone",
    summary:
      "Tune PID safely on a tethered 1-axis balance rig first, then graduate to a full dual-loop (angle outer + rate inner) PID quadcopter flight controller on the ESP32-S3.",
    estimatedHours: 14,
    requiresPhysicalHardware: true,
    requiredSkus: [
      "esp32_s3_n8r8",
      "imu_mpu6050",
      "bldc_esc_kit",
      "drone_frame_kit",
    ],
    curriculumWeight: 5.5,
    domainWeights: {
      programming: 0.35,
      electrical: 0.1,
      mechanical: 0.15,
      math: 0.2,
      physics: 0.2,
    },
    safetyCriticalRules: ["props_off_for_bench_esc_test", "tethered_1axis_first"],
    preFlightSafetyChecks: [
      {
        id: "pf_boss5_props",
        label: "Propellers Removed / Tether Secured Check",
        description:
          "Confirm propellers are removed during firmware/ESC calibration or rig is physically tethered.",
      },
      {
        id: "pf_boss5_kill",
        label: "Hardware Kill Switch & Failsafe Test",
        description:
          "Verify radio/WebSocket kill switch forces motor PWM to 1000us idle within 100ms.",
      },
      {
        id: "pf_boss5_battery",
        label: "LiPo Voltage & ESC BEC Isolation Check",
        description:
          "Check pack polarity and confirm ESC BEC voltages do not conflict with ESP32-S3 5V rail.",
      },
    ],
    prerequisites: ["node_p5_discrete_pid_cpp"],
    unlocksDreamProjects: ["drone"],
    xpReward: 750,
    justInTimeCppTopics: ["cascaded angle+rate PID", "400Hz+ motor mixing", "blackbox telemetry"],
    quickReferenceTips: [
      "Thrust-to-Weight Ratio (TWR) = (4 * single_motor_thrust_g) / total_mass_g. Aim for >= 2.0 for stable hover headroom.",
      "Always test PID tuning with props off or bolted to a 1-axis tether rig with an instant RC disarm switch.",
    ],
    resources: {
      videos: [
        {
          title: "Brian Douglas — Drone Control and the Complementary Filter",
          url: "https://www.youtube.com/watch?v=whSw42XddsU",
          durationMin: 11,
          tier: "essentials",
        },
        {
          title: "MATLAB — Drone Simulation and Control Part 1: Cascaded Loops",
          url: "https://www.youtube.com/watch?v=hGcGPUqB67Q",
          durationMin: 14,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Espressif — ESP32-S3 MCPWM ESC Output & DShot/PWM Timing",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/peripherals/mcpwm.html",
          tier: "essentials",
        },
        {
          title: "Espressif — ESP-IDF High-Resolution Control Loop Timers (esp_timer)",
          url: "https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/system/esp_timer.html",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "wokwi",
        templateUrl: "https://wokwi.com/projects/new/esp32-s3",
        expectedSerialOutput: "DUAL_LOOP_PID_STABLE",
      },
    },
    tests: [
      {
        id: "t_p5_boss_mixer",
        type: "concept_drill",
        title: "Quad-X Motor Mixing & Cascaded Loop Tuning",
        prompt:
          "Why do we tune the inner angular-rate PID loop before the outer attitude-angle loop on a quadcopter?",
        rubric: "Outer angle loop outputs target deg/s into inner rate loop; if inner rate loop oscillates, outer loop cannot stabilize.",
        mistakeTags: ["wrong_cascaded_tuning_order"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain why a quadcopter flight controller uses a cascaded dual-loop PID (outer angle -> inner rate) and why we start on a tethered 1-axis balance rig.",
      referenceSummary:
        "The outer loop converts desired tilt angle into a target angular velocity, and the fast inner rate loop drives motor mixing against gyro measurements to reject gusts rapidly. A tethered 1-axis rig isolates roll/pitch tuning safely without risking runaway multi-axis crashes.",
      keyConcepts: ["outer angle loop", "inner gyro rate loop", "motor mixing", "safe 1-axis isolation"],
      passingScore: 75,
    },
  },

  // ===================== PHASE 6 (Total Weight = 12.0) =====================
  {
    _id: "node_p6_battery_bms",
    phase: 6,
    order: 1,
    isBoss: false,
    isGatekeeper: false,
    title: "Battery Pack Engineering: 6S Li-ion / 7S–8S LiFePO4 & 30A+ BMS",
    summary:
      "Design safe high-energy battery packs with 30A+ BMS balance wiring, proper AWG current ampacity sizing, inline fusing, and thermal runaway prevention.",
    estimatedHours: 6,
    requiresPhysicalHardware: true,
    requiredSkus: ["lifepo4_bms_pack", "digital_multimeter"],
    curriculumWeight: 3.5,
    domainWeights: {
      programming: 0.05,
      electrical: 0.6,
      mechanical: 0.1,
      math: 0.1,
      physics: 0.15,
    },
    safetyCriticalRules: ["no_lithium_short", "bms_balance_order"],
    preFlightSafetyChecks: [
      {
        id: "pf_bms_voltages",
        label: "Cell Group Voltage Balance Check",
        description:
          "Measure every cell group with DMM to ensure delta < 0.05V before paralleling or connecting BMS.",
      },
      {
        id: "pf_bms_balance",
        label: "Balance Harness Pin-by-Pin Polarity Check",
        description:
          "Verify B0, B1..Bn harness pins increment monotonically in voltage before plugging into BMS.",
      },
      {
        id: "pf_bms_fuse",
        label: "Main Discharge Inline Fuse & Insulated Tools Check",
        description:
          "Confirm main fuse is removed during assembly and tools/rings cannot bridge pack terminals.",
      },
    ],
    prerequisites: ["node_p5_boss_drone_flight"],
    unlocksDreamProjects: ["pd_power_station", "drone"],
    xpReward: 350,
    justInTimeCppTopics: [],
    quickReferenceTips: [
      "Pack stored energy (Wh) = cell_count * nominal_cell_V * capacity_Ah (LiFePO4 ~ 3.2V/cell, Li-ion ~ 3.6-3.7V/cell).",
      "BMS UVLO latch hysteresis: once minCellMv <= 2800mV trips off, keep discharge OFF until minCellMv recovers >= 3150mV.",
      "Spot-weld nickel strips safely; never solder irons straight onto cell cans.",
    ],
    resources: {
      videos: [
        {
          title: "GreatScott! — Make Your Own Li-Ion Battery Pack (Spot Welding & BMS)",
          url: "https://www.youtube.com/watch?v=hwhqn4BmC2I",
          durationMin: 7,
          tier: "essentials",
        },
        {
          title: "GreatScott! — High-Current Battery Pack Engineering (Nickel Strips & BMS)",
          url: "https://www.youtube.com/watch?v=b2sBhDxmPmA",
          durationMin: 11,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Battery University BU-205 — Types of Lithium-ion (NMC vs LiFePO4)",
          url: "https://batteryuniversity.com/article/bu-205-types-of-lithium-ion",
          tier: "essentials",
        },
        {
          title: "Battery University BU-808 — Prolonging Lithium-Based Battery Life & Safe Cutoffs",
          url: "https://batteryuniversity.com/article/bu-808-how-to-prolong-lithium-based-batteries",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "falstad",
        templateUrl: "https://www.falstad.com/circuit/circuitjs.html",
      },
    },
    tests: [
      {
        id: "t_p6_bms_audit",
        type: "schematic_audit",
        title: "6S LiFePO4 BMS Wiring & Fuse Audit",
        prompt:
          "Spot the lethal BMS wiring faults: swapped B2/B3 balance tap, missing main B+ fuse, and 22AWG wire on a 35A continuous discharge path.",
        rubric: "Catches short-circuit/balance tap fault (magic smoke) and undersized AWG heating.",
        mistakeTags: ["lithium_pack_short", "undersized_awg", "missing_main_fuse"],
        safetyCriticalRules: ["no_lithium_short", "bms_balance_order"],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain why balance leads must be verified sequentially with a multimeter before plugging into a BMS, and why cell temperature monitoring is mandatory.",
      referenceSummary:
        "Swapping two adjacent balance pins creates a direct cell-to-cell short through the thin harness or BMS PCB traces, risking fire. Temperature cutoffs prevent charging Li-ion/LiFePO4 below 0C (lithium plating) or discharging into thermal runaway.",
      keyConcepts: ["cell-to-cell short", "sequential voltage check", "thermal cutoff", "ampacity"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p6_kicad_schematic",
    phase: 6,
    order: 2,
    isBoss: false,
    isGatekeeper: false,
    title: "KiCad 9 Schematic Capture, ERC & Footprint Assignment",
    summary:
      "Capture clean hierarchical schematics in KiCad 9, assign verified physical footprints/3D models, add decoupling & ESD protection, and pass Electrical Rules Check (ERC) with zero warnings.",
    estimatedHours: 6,
    requiresPhysicalHardware: false,
    requiredSkus: [],
    curriculumWeight: 2.5,
    domainWeights: {
      programming: 0.05,
      electrical: 0.75,
      mechanical: 0.1,
      math: 0.05,
      physics: 0.05,
    },
    safetyCriticalRules: ["verify_pin1_and_footprint_courtyard"],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p6_battery_bms"],
    unlocksDreamProjects: ["pd_power_station", "drone"],
    xpReward: 325,
    justInTimeCppTopics: [],
    quickReferenceTips: [
      "Run ERC (Electrical Rules Check) cleanly before PCB layout — add PWR_FLAG on power rails to avoid false floating-pin errors.",
      "Cross-verify schematic symbol pin numbers against datasheet footprint pad orientation (especially FETs & regulators).",
    ],
    resources: {
      videos: [
        {
          title: "Phil's Lab #165 — KiCad 9 Hardware Design Tutorial (1/2 Schematic Capture)",
          url: "https://www.youtube.com/watch?v=O-zNn5k5Bn4",
          durationMin: 116,
          tier: "essentials",
        },
        {
          title: "DIY Hideout — KiCad Step-by-Step Beginner Schematic Guide",
          url: "https://www.youtube.com/watch?v=d9_-lQq8ShE",
          durationMin: 24,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "KiCad 9 Official Documentation — Eeschema Schematic Editor & ERC",
          url: "https://docs.kicad.org/9.0/en/eeschema/eeschema.html",
          tier: "essentials",
        },
        {
          title: "KiCad 9 — Getting Started Workflow & Footprints",
          url: "https://docs.kicad.org/9.0/en/getting_started_in_kicad/getting_started_in_kicad.html",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "kicad",
        templateUrl: "https://docs.kicad.org/9.0/en/eeschema/eeschema.html",
      },
    },
    tests: [
      {
        id: "t_p6_erc_drill",
        type: "concept_drill",
        title: "KiCad ERC Power Flags & Footprint Pin Mapping",
        prompt:
          "Why does KiCad ERC fail with 'Input Power pin not driven' on an external XT60 rail, and how do you verify custom MOSFET footprints?",
        rubric: "Uses PWR_FLAG on external power nets and cross-checks GDS pin numbering against datasheet mechanical drawing.",
        mistakeTags: ["missing_pwr_flag", "swapped_mosfet_footprint_pins"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Why must you verify symbol-to-footprint pin numbers against the component datasheet before routing a PCB?",
      referenceSummary:
        "Generic schematic symbols (like MOSFETs or SOT-23 regulators) often have different physical pinouts across manufacturers. A single GDS mismatch cannot be fixed by ERC alone and requires cutting traces or re-spinning the board.",
      keyConcepts: ["symbol vs footprint", "datasheet mechanical drawing", "ERC blind spot", "respin"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p6_pcb_layout_drc",
    phase: 6,
    order: 3,
    isBoss: false,
    isGatekeeper: false,
    title: "High-Current PCB Layout, Ground Planes, DRC & Gerbers",
    summary:
      "Calculate trace width & copper weight (IPC-2152) for high currents, lay out uninterrupted ground planes, minimize switching loop area, pass DRC, and export fab-ready Gerbers.",
    estimatedHours: 6,
    requiresPhysicalHardware: false,
    requiredSkus: [],
    curriculumWeight: 2.5,
    domainWeights: {
      programming: 0.0,
      electrical: 0.65,
      mechanical: 0.15,
      math: 0.1,
      physics: 0.1,
    },
    safetyCriticalRules: ["high_current_trace_width_and_clearance"],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p6_kicad_schematic"],
    unlocksDreamProjects: ["pd_power_station", "drone"],
    xpReward: 325,
    justInTimeCppTopics: [],
    quickReferenceTips: [
      "Size power traces/pours for continuous current + keep an unbroken reference GND plane under fast switching/SPI loops.",
      "Configure KiCad DRC netclass rules matching your fab house before routing.",
    ],
    resources: {
      videos: [
        {
          title: "Phil's Lab #166 — KiCad 9 Hardware Design Tutorial (2/2 PCB Layout & Routing)",
          url: "https://www.youtube.com/watch?v=igQWdVGZGpI",
          durationMin: 152,
          tier: "essentials",
        },
        {
          title: "Phil's Lab #112 — PCB Traces 101 (Current Capacity, Ground Planes & Impedance)",
          url: "https://www.youtube.com/watch?v=xEVntmYLARw",
          durationMin: 30,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "KiCad 9 Official Documentation — PCBnew Layout, Zones & DRC",
          url: "https://docs.kicad.org/9.0/en/pcbnew/pcbnew.html",
          tier: "essentials",
        },
        {
          title: "Texas Instruments — PCB Design Guidelines for Reduced EMI & High Current (SLYT169)",
          url: "https://www.ti.com/lit/an/slyt169/slyt169.pdf",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "kicad",
        templateUrl: "https://docs.kicad.org/9.0/en/pcbnew/pcbnew.html",
      },
    },
    tests: [
      {
        id: "t_p6_pcb_drill",
        type: "concept_drill",
        title: "Ground Plane Return Path & Antenna Keepout",
        prompt:
          "Why must the ESP32-S3 PCB antenna overhang or have copper keepout on all layers, and why avoid splitting the ground plane under fast SPI lines?",
        rubric: "Copper detunes 2.4GHz antenna; ground slot forces large return loop creating EMI.",
        mistakeTags: ["copper_under_rf_antenna", "split_ground_return_loop"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain how ground planes reduce EMI/inductance and why high-current switching loops (buck/MOSFET) must be routed as compactly as possible.",
      referenceSummary:
        "A continuous ground plane gives high-frequency return currents the lowest-inductance path directly beneath signal traces. Shrinking the high-dI/dt switching loop minimizes radiated EMI and inductive voltage ringing.",
      keyConcepts: ["lowest inductance return", "compact switching loop", "EMI", "ground plane"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p6_boss_carrier_pcb",
    phase: 6,
    order: 4,
    isBoss: true,
    isGatekeeper: true,
    title: "Phase 6 Boss: Custom ESP32-S3 Power Station Carrier PCB",
    summary:
      "Design a production-ready KiCad 9 carrier PCB integrating the ESP32-S3, dual INA226 current sensors, fan MOSFET + flyback driver, thermistor headers, and OLED connector with clean ERC/DRC and Gerbers.",
    estimatedHours: 8,
    requiresPhysicalHardware: false,
    requiredSkus: ["esp32_s3_n8r8", "ina226_module"],
    curriculumWeight: 3.5,
    domainWeights: {
      programming: 0.05,
      electrical: 0.7,
      mechanical: 0.15,
      math: 0.05,
      physics: 0.05,
    },
    safetyCriticalRules: ["flyback_diode_required", "ina226_voltage_rating"],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p6_pcb_layout_drc"],
    unlocksDreamProjects: ["pd_power_station", "drone"],
    xpReward: 600,
    justInTimeCppTopics: [],
    quickReferenceTips: [
      "Maintain strict ESP32-S3 PCB antenna keepout: NO copper pours, traces, or ground planes under/near the RF antenna.",
      "Run full DRC checks and inspect Gerber/drill plots visually before ordering.",
    ],
    resources: {
      videos: [
        {
          title: "Phil's Lab #90 — ESP32 + PCB Antenna Hardware Design Tutorial",
          url: "https://www.youtube.com/watch?v=yxU_Kw2de08",
          durationMin: 34,
          tier: "essentials",
        },
        {
          title: "Predictable Designs — How to Design an ESP32 Custom PCB with KiCad",
          url: "https://www.youtube.com/watch?v=jiJGbWOSdMo",
          durationMin: 23,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Espressif — ESP32-S3 Official Hardware Design Guidelines (Keepout, Power & USB)",
          url: "https://www.espressif.com/sites/default/files/documentation/esp32-s3_hardware_design_guidelines_en.pdf",
          tier: "essentials",
        },
        {
          title: "KiCad 9 — Gerber & Drill Fabrication Output Reference",
          url: "https://docs.kicad.org/9.0/en/pcbnew/pcbnew.html",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "kicad",
        templateUrl: "https://docs.kicad.org/9.0/en/pcbnew/pcbnew.html",
      },
    },
    tests: [
      {
        id: "t_p6_boss_pcb",
        type: "schematic_audit",
        title: "Carrier PCB Pre-Fab Sign-Off Audit",
        prompt:
          "Audit the final carrier board for RF antenna keepout, Kelvin sense routing to INA226 shunts, flyback diode placement, and zero DRC errors.",
        rubric: "Checks RF keepout, Kelvin shunt traces, flyback diode, mounting holes matching Phase 3 CAD.",
        mistakeTags: ["missing_kelvin_routing", "missing_flyback_diode"],
        safetyCriticalRules: ["flyback_diode_required", "ina226_voltage_rating"],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain Kelvin (4-wire) sense routing for the INA226 shunt resistor on a PCB and why it prevents current-measurement errors.",
      referenceSummary:
        "High load current creates voltage drops across copper pads and traces leading to the shunt. Routing separate, zero-current sense traces directly from the inner pads of the shunt resistor ensures the INA226 measures only the true shunt voltage drop.",
      keyConcepts: ["4-wire Kelvin sense", "pad trace IR drop", "true shunt voltage", "high current"],
      passingScore: 75,
    },
  },

  // ===================== PHASE 7 (Total Weight = 14.5) =====================
  {
    _id: "node_p7_embedded_linux",
    phase: 7,
    order: 1,
    isBoss: false,
    isGatekeeper: false,
    title: "Embedded Linux SBCs, systemd Daemons & /dev/i2c /dev/spidev",
    summary:
      "Operate Raspberry Pi / Orange Pi / Linux nodes headlessly, author resilient systemd watchdog services, and talk directly to hardware sensors via Linux kernel interfaces (/dev/i2c, /dev/spidev).",
    estimatedHours: 12,
    requiresPhysicalHardware: true,
    requiredSkus: ["linux_sbc_node"],
    curriculumWeight: 4.5,
    domainWeights: {
      programming: 0.7,
      electrical: 0.15,
      mechanical: 0.0,
      math: 0.1,
      physics: 0.05,
    },
    safetyCriticalRules: [],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p6_boss_carrier_pcb"],
    unlocksDreamProjects: ["compute_pooler", "ai_agent"],
    xpReward: 450,
    justInTimeCppTopics: ["Linux ioctl /dev/i2c", "systemd Restart=always", "cgroups"],
    quickReferenceTips: [
      "Linux userspace hardware access goes through kernel nodes like /dev/i2c-* and /dev/spidev*.",
      "Package always-on robotics services as systemd units with Restart=always and journalctl logging.",
    ],
    resources: {
      videos: [
        {
          title: "DigiKey / Shawn Hymel — Introduction to Embedded Linux Part 1 (Buildroot)",
          url: "https://www.youtube.com/watch?v=9vsu67uMcko",
          durationMin: 25,
          tier: "essentials",
        },
        {
          title: "DigiKey / Shawn Hymel — Introduction to Embedded Linux Part 2 (Yocto Project)",
          url: "https://www.youtube.com/watch?v=2-PwskQrZac",
          durationMin: 32,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Linux Kernel Docs — I2C Userspace Device Interface (/dev/i2c)",
          url: "https://docs.kernel.org/i2c/dev-interface.html",
          tier: "essentials",
        },
        {
          title: "Linux Kernel Docs — SPI Userspace API (/dev/spidev)",
          url: "https://docs.kernel.org/spi/spidev.html",
          tier: "extras",
        },
        {
          title: "freedesktop.org — systemd.service Unit Configuration Manual",
          url: "https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "linux",
        templateUrl: "https://docs.kernel.org/i2c/dev-interface.html",
      },
    },
    tests: [
      {
        id: "t_p7_linux_drill",
        type: "concept_drill",
        title: "MCU Bare-Metal/RTOS vs. Embedded Linux Determinism",
        prompt:
          "Why does a standard Linux kernel struggle with 10us bit-banging compared to an ESP32-S3, and how do /dev/i2c and systemd compensate for system-level orchestration?",
        rubric: "Preemptive non-RT Linux scheduler introduces millisecond latency jitter; kernel drivers + systemd excel at networking, filesystems, and daemon supervision.",
        mistakeTags: ["assumed_hard_rt_on_stock_linux"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain the architectural split between using an ESP32-S3 microcontroller for hardware reflexes and an Embedded Linux SBC for high-level compute and orchestration.",
      referenceSummary:
        "Microcontrollers run deterministic microsecond-level loops without OS paging or scheduler preemption, while Embedded Linux brings virtual memory, full TCP/IP stacks, containers, and GPU/AI runtimes. Pairing them combines hard real-time safety with rich compute.",
      keyConcepts: ["determinism vs virtual memory", "OS scheduler jitter", "full networking/containers", "hybrid split"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p7_mesh_ebpf",
    phase: 7,
    order: 2,
    isBoss: false,
    isGatekeeper: false,
    title: "Encrypted Mesh Tunnels (WireGuard/Tailscale) & eBPF Concepts",
    summary:
      "Connect multi-site SBC and GPU nodes over zero-trust WireGuard/Tailscale encrypted meshes, tune low-latency packet routing, and inspect kernel packet paths with eBPF concepts.",
    estimatedHours: 14,
    requiresPhysicalHardware: true,
    requiredSkus: ["linux_sbc_node"],
    curriculumWeight: 5.0,
    domainWeights: {
      programming: 0.75,
      electrical: 0.05,
      mechanical: 0.0,
      math: 0.15,
      physics: 0.05,
    },
    safetyCriticalRules: [],
    preFlightSafetyChecks: [],
    prerequisites: ["node_p7_embedded_linux"],
    unlocksDreamProjects: ["compute_pooler"],
    xpReward: 500,
    justInTimeCppTopics: ["WireGuard peer keys", "MTU sizing", "eBPF XDP hooks"],
    quickReferenceTips: [
      "Set WireGuard interface MTU ~1420 (or 1380) to leave room for outer UDP/encryption headers and prevent packet blackholes.",
      "eBPF programs pass in-kernel verifier safety checks before running XDP/tracing hooks natively.",
    ],
    resources: {
      videos: [
        {
          title: "Christian Lempa — WireGuard & Tailscale Encrypted Mesh VPN Explained",
          url: "https://www.youtube.com/watch?v=Kzyolu9yn0E",
          durationMin: 16,
          tier: "essentials",
        },
        {
          title: "CNCF / Liz Rice — A Beginner's Guide to eBPF Programming for Networking",
          url: "https://www.youtube.com/watch?v=0p987hCplbk",
          durationMin: 30,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "WireGuard Official Quick Start & Cryptokey Routing",
          url: "https://www.wireguard.com/quickstart/",
          tier: "essentials",
        },
        {
          title: "eBPF.io — What Is eBPF? Kernel Verification & XDP Overview",
          url: "https://ebpf.io/what-is-ebpf/",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "linux",
        templateUrl: "https://www.wireguard.com/quickstart/",
      },
    },
    tests: [
      {
        id: "t_p7_net_drill",
        type: "concept_drill",
        title: "Mesh MTU Fragmentation & eBPF Packet Filtering",
        prompt:
          "Why does setting a 1500-byte MTU inside a WireGuard tunnel over a 1500-byte WAN link kill throughput, and how does eBPF XDP drop bad packets earlier than iptables?",
        rubric: "Outer UDP+ChaCha20 headers exceed 1500 causing fragmentation (use ~1420 MTU); XDP runs in NIC driver ring before sk_buff allocation.",
        mistakeTags: ["wireguard_mtu_fragmentation"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Explain why WireGuard runs inside kernel space and how eBPF XDP achieves ultra-low-latency packet inspection.",
      referenceSummary:
        "Running WireGuard in the kernel avoids expensive user-space/kernel-space packet copies during encryption. eBPF XDP executes sandboxed bytecode right at the network driver receive hook before the kernel allocates full socket buffers.",
      keyConcepts: ["avoid user-kernel copy", "sandboxed kernel bytecode", "driver hook", "before sk_buff"],
      passingScore: 75,
    },
  },
  {
    _id: "node_p7_boss_compute_pool",
    phase: 7,
    order: 3,
    isBoss: true,
    isGatekeeper: true,
    title: "Phase 7 Boss (Project D): Distributed Compute-Pooling Cluster",
    summary:
      "Pool heterogeneous CPU/GPU nodes over your encrypted mesh using Ray, Slurm, or a lightweight task scheduler, paired with ESP32-S3 hardware health monitors and OLED cluster displays.",
    estimatedHours: 16,
    requiresPhysicalHardware: true,
    requiredSkus: ["linux_sbc_node", "esp32_s3_n8r8", "oled_ssd1306", "ina226_module"],
    curriculumWeight: 5.0,
    domainWeights: {
      programming: 0.6,
      electrical: 0.15,
      mechanical: 0.05,
      math: 0.1,
      physics: 0.1,
    },
    safetyCriticalRules: ["cluster_thermal_power_telemetry_active"],
    preFlightSafetyChecks: [
      {
        id: "pf_boss7_power",
        label: "Cluster PSU & Node Grounding Check",
        description: "Verify aggregate PSU wattage headroom and common grounding for S3 monitor.",
      },
      {
        id: "pf_boss7_mesh",
        label: "WireGuard Peer Auth & Firewall Check",
        description: "Confirm Ray/Slurm control ports are bound strictly to encrypted mesh interface.",
      },
      {
        id: "pf_boss7_thermal",
        label: "ESP32-S3 Hardware Health Watchdog Check",
        description: "Verify S3 OLED reports real-time node wattage and trips alert on thermal spike.",
      },
    ],
    prerequisites: ["node_p7_mesh_ebpf"],
    unlocksDreamProjects: ["compute_pooler"],
    xpReward: 1000,
    justInTimeCppTopics: ["Ray worker actor scheduling", "MQTT/WebSocket health heartbeat"],
    quickReferenceTips: [
      "Cluster throughput (jobs/s) scales linearly for embarrassingly parallel work: total = node_count * jobs_per_node.",
      "Configure Ray worker CPU/RAM limits and health heartbeats so rogue workloads never OOM-crash edge SBCs.",
    ],
    resources: {
      videos: [
        {
          title: "GOTO Conferences (Dean Wampler) — Ray: A System for Distributed Applications",
          url: "https://www.youtube.com/watch?v=uPeCk7Wx8HU",
          durationMin: 15,
          tier: "essentials",
        },
        {
          title: "The Data and AI Guy — Beginner's Guide to Ray Distributed Python",
          url: "https://www.youtube.com/watch?v=FhXfEXUUQp0",
          durationMin: 12,
          tier: "extras",
        },
      ],
      readings: [
        {
          title: "Ray Core Documentation — Distributed Tasks, Actors & Object Store",
          url: "https://docs.ray.io/en/latest/ray-core/walkthrough.html",
          tier: "essentials",
        },
        {
          title: "Ray Cluster Documentation — Launching & Managing Multi-Node Clusters",
          url: "https://docs.ray.io/en/latest/cluster/getting-started.html",
          tier: "expert",
        },
      ],
      virtualLab: {
        simulator: "linux",
        templateUrl: "https://docs.ray.io/en/latest/ray-core/walkthrough.html",
      },
    },
    tests: [
      {
        id: "t_p7_boss_cluster",
        type: "concept_drill",
        title: "Fault-Tolerant Task Scheduling & Out-of-Band Hardware Monitoring",
        prompt:
          "How does decoupling cluster telemetry onto an ESP32-S3 + INA226 + OLED protect a multi-node GPU pool if a Linux worker kernel panics?",
        rubric: "Out-of-band MCU keeps measuring real current/thermals independently of host OS hang and can cycle power or alert.",
        mistakeTags: ["in_band_only_monitoring"],
        safetyCriticalRules: [],
      },
    ],
    feynmanRubric: {
      prompt:
        "Summarize how your Dream Project D combines encrypted mesh networking, distributed task orchestration, and out-of-band ESP32-S3 telemetry into one resilient system.",
      referenceSummary:
        "WireGuard creates a private low-latency overlay across heterogeneous CPU/GPU nodes so Ray or Slurm can schedule workloads securely anywhere. Meanwhile, dedicated ESP32-S3 hardware monitors provide out-of-band power, thermal, and OLED status visibility independent of Linux node crashes.",
      keyConcepts: ["encrypted overlay", "distributed scheduler", "out-of-band telemetry", "fault isolation"],
      passingScore: 75,
    },
  },
];
