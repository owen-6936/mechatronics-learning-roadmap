import type { PhaseDefinition } from "../schemas/curriculum.js";

export const PHASES: PhaseDefinition[] = [
  {
    phase: 0,
    slug: "bench-craft",
    title: "Phase 0: Bench Craft, Schematics & Virtual Sandboxes",
    subtitle: "Physical Confidence & Blueprint Literacy",
    goal: "Build physical confidence with tools and learn to read the blueprints of electronics before powering anything up.",
    targetHoursRange: "~8–12 hours",
    hardwareModeLabel:
      "Hybrid (Virtual-Ready for schematics & Wokwi; Bench-Required for soldering & multimeter)",
    unlocksSummary: "Unlocks safe bench habits & Wokwi/Falstad sandboxing",
    bossNodeId: "node_p0_boss_sandbox",
    isOptionalTrack: false,
  },
  {
    phase: 1,
    slug: "power-interfacing",
    title: "Phase 1: Power, Circuits & Interfacing (The Nervous System)",
    subtitle: "3.3V Logic to High-Current Loads",
    goal: "Safely bridge 3.3V logic (ESP32-S3) with high-current loads (motors, fans, PD power rails).",
    targetHoursRange: "~15–20 hours",
    hardwareModeLabel:
      "Hybrid (Virtual-Ready in Wokwi and Falstad; Bench-Required for Stage 1 MOSFET fan rig)",
    unlocksSummary: "Unlocks Stage 1 of the USB-C PD Power Station",
    bossNodeId: "node_p1_boss_brownout",
    isOptionalTrack: false,
  },
  {
    phase: 2,
    slug: "rtos-architecture",
    title: "Phase 2: Real-Time Embedded Architecture (The Brain)",
    subtitle: "Deterministic Dual-Core Firmware",
    goal: "Abandon blocking delay() loops and build deterministic, dual-core firmware.",
    targetHoursRange: "~25–30 hours",
    hardwareModeLabel:
      "Virtual-Ready (Wokwi ESP32-S3 and FreeRTOS), then Bench-Verified",
    unlocksSummary:
      "Unlocks Stage 2 of the Power Station + Core Firmware for the AI Agent & Drone",
    bossNodeId: "node_p2_boss_telemetry",
    isOptionalTrack: false,
  },
  {
    phase: 3,
    slug: "mechanical-cad",
    title: "Phase 3: Mechanical Fundamentals & Parametric CAD (The Skeleton)",
    subtitle: "Structures, Actuators & Tolerances",
    goal: "Design enclosures, mounts, and moving linkages that survive real-world forces.",
    targetHoursRange: "~15–20 hours",
    hardwareModeLabel:
      "Virtual-Ready (100% FreeCAD or Onshape; Bench-Optional for 3D printing and assembly)",
    unlocksSummary:
      "Unlocks Ventilated Power Station Enclosure + Drone Frame Mechanics",
    bossNodeId: "node_p3_boss_cad_enclosure",
    isOptionalTrack: false,
  },
  {
    phase: 4,
    slug: "sensing-audio-dsp",
    title: "Phase 4: Sensing, Audio & Signal Processing (The Senses)",
    subtitle: "Clean Physical State & Edge AI Audio",
    goal: "Turn noisy raw sensor data into clean, reliable physical state.",
    targetHoursRange: "~20–25 hours",
    hardwareModeLabel:
      "Hybrid (IMU and filtering Virtual-Ready; I2S audio and ESP-SR Bench-Required)",
    unlocksSummary:
      "Unlocks Project B ('Tony Stark' AI Agent Node) + Drone Attitude Estimation",
    bossNodeId: "node_p4_boss_ai_agent",
    isOptionalTrack: false,
  },
  {
    phase: 5,
    slug: "control-theory",
    title: "Phase 5: Control Theory & Closed-Loop Systems (The Reflexes)",
    subtitle: "Discrete-Time PID & Safety FSMs",
    goal: "Use sensor feedback to automatically stabilize and control physical motion.",
    targetHoursRange: "~30–40 hours",
    hardwareModeLabel:
      "Hybrid (PID simulation Virtual-Ready; 1-axis balance rig and drone Bench-Required)",
    unlocksSummary: "Unlocks Project C (Custom ESP32-S3 Quadcopter Drone)",
    bossNodeId: "node_p5_boss_drone_flight",
    isOptionalTrack: false,
  },
  {
    phase: 6,
    slug: "pcb-battery-reliability",
    title: "Phase 6: PCB Design, Battery Systems & Reliability",
    subtitle: "Custom KiCad Hardware & High-Current Packs",
    goal: "Move off fragile breadboards onto custom, durable hardware.",
    targetHoursRange: "~25–30 hours",
    hardwareModeLabel:
      "Hybrid (KiCad PCB design Virtual-Ready; LiFePO4/Li-ion pack and BMS Bench-Required)",
    unlocksSummary:
      "Unlocks Final Production-Grade Power Station & Custom Flight Controller",
    bossNodeId: "node_p6_boss_carrier_pcb",
    isOptionalTrack: false,
  },
  {
    phase: 7,
    slug: "embedded-linux-compute",
    title: "Phase 7 (Optional Capstone): Embedded Linux & Distributed Compute Pooling",
    subtitle: "Kernel Interfaces, Mesh & Orchestration",
    goal: "Graduate from microcontrollers to full Linux systems, kernel networking, and distributed compute.",
    targetHoursRange: "~40+ hours",
    hardwareModeLabel:
      "Bench-Required (Embedded Linux SBCs or networked x86/GPU nodes)",
    unlocksSummary:
      "Unlocks Project D (Distributed Compute-Pooling / Advanced Connectivity Device)",
    bossNodeId: "node_p7_boss_compute_pool",
    isOptionalTrack: true,
  },
];
