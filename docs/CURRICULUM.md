# Curriculum Matrix (Phases 0–7)

Total Curriculum Weight: **100.0** across **30 DAG nodes** (~180–220 estimated hours).

| Phase | Node ID | Title | Weight | HW Req | Boss | Unlocks |
| :---: | :--- | :--- | :---: | :---: | :---: | :--- |
| 0 | `node_p0_soldering` | Soldering Mastery & Joint Inspection | 2.0 | Yes | — | A, B, C |
| 0 | `node_p0_multimeter` | Multimeter Triage & Safe Probing | 2.0 | Yes | — | A, B, C |
| 0 | `node_p0_schematics` | Reading Schematics & Component Datasheets | 2.0 | No | — | A, B, C |
| 0 | `node_p0_boss_sandbox` | Phase 0 Boss: Wokwi/Falstad Sandbox & Zero-Bridge Perfboard | 2.0 | Yes | Yes | A, B, C |
| 1 | `node_p1_ohms_kirchhoff` | Ohm's Law, Kirchhoff's Laws, Dividers & Pull-Ups | 2.5 | No | — | A, B, C |
| 1 | `node_p1_mosfet_switching` | High-Current MOSFET Switching & Flyback Protection | 3.5 | Yes | — | A, C |
| 1 | `node_p1_motor_drivers_cpp` | H-Bridges (TB6612FNG / DRV8833) & Just-in-Time C++ | 2.5 | Yes | — | B, C |
| 1 | `node_p1_boss_brownout` | Phase 1 Boss (Power Station Stage 1): The Brownout Boss | 3.5 | Yes | Yes | A |
| 2 | `node_p2_toolchain_pointers` | PlatformIO / Native ESP-IDF, Pointers, volatile & Bitwise | 2.5 | No | — | A, B, C |
| 2 | `node_p2_freertos_dualcore` | FreeRTOS Dual-Core Architecture: Tasks, Queues & Mutexes | 3.5 | No | — | A, B, C |
| 2 | `node_p2_peripherals` | ESP32-S3 Peripherals: LEDC/MCPWM, PCNT, Timers & ADC Cal | 3.0 | No | — | A, C |
| 2 | `node_p2_protocols` | Buses & Protocols: I2C, SPI, UART & CAN Concepts | 2.5 | Yes | — | A, B, C |
| 2 | `node_p2_boss_telemetry` | Phase 2 Boss (Power Station Stage 2): 100Hz INA226 + WebSockets | 3.5 | Yes | Yes | A, B, C |
| 3 | `node_p3_statics_thermal` | Statics, Torque, Gear Ratios, CoM & Thermal Airflow | 3.0 | No | — | A, C |
| 3 | `node_p3_actuators` | Actuator Selection: Brushed DC, BLDC + ESC, Stepper & Servos | 3.0 | No | — | B, C |
| 3 | `node_p3_boss_cad_enclosure` | Phase 3 Boss: Parametric CAD Ventilated Power Station Enclosure | 4.0 | No | Yes | A, C |
| 4 | `node_p4_proprioception` | Proprioception: Encoders (PCNT), 6-Axis IMUs & Current Sensing | 3.0 | Yes | — | B, C |
| 4 | `node_p4_signal_filtering` | Filtering & Sensor Fusion: LPF, Complementary & Kalman Intro | 3.5 | No | — | C |
| 4 | `node_p4_i2s_audio_espsr` | ESP32-S3 I2S Audio (INMP441 / MAX98357A) & ESP-SR Wake Word | 3.0 | Yes | — | B |
| 4 | `node_p4_boss_ai_agent` | Phase 4 Boss (Project B): 'Tony Stark' Edge-to-Cloud AI Agent | 3.5 | Yes | Yes | B |
| 5 | `node_p5_control_fsm` | Closed-Loop Control & Safety Finite State Machines | 4.0 | No | — | C |
| 5 | `node_p5_discrete_pid_cpp` | Discrete-Time PID & Clean C++ Control Classes | 5.0 | No | — | C |
| 5 | `node_p5_boss_drone_flight` | Phase 5 Boss (Project C): 1-Axis PID Rig -> Dual-Loop Drone | 6.0 | Yes | Yes | C |
| 6 | `node_p6_battery_bms` | Battery Pack Engineering: 6S Li-ion / 7S–8S LiFePO4 & 30A+ BMS | 3.5 | Yes | — | A, C |
| 6 | `node_p6_kicad_schematic` | KiCad 9 Schematic Capture, ERC & Footprint Assignment | 3.0 | No | — | A, C |
| 6 | `node_p6_pcb_layout_drc` | High-Current PCB Layout, Ground Planes, DRC & Gerbers | 3.0 | No | — | A, C |
| 6 | `node_p6_boss_carrier_pcb` | Phase 6 Boss: Custom ESP32-S3 Power Station Carrier PCB | 3.5 | No | Yes | A, C |
| 7 | `node_p7_embedded_linux` | Embedded Linux SBCs, systemd Daemons & /dev/i2c /dev/spidev | 4.5 | Yes | — | B, D |
| 7 | `node_p7_mesh_ebpf` | Encrypted Mesh Tunnels (WireGuard/Tailscale) & eBPF Concepts | 4.5 | Yes | — | D |
| 7 | `node_p7_boss_compute_pool` | Phase 7 Boss (Project D): Distributed Compute-Pooling Cluster | 5.0 | Yes | Yes | D |

**Key:** `A` = `pd_power_station`, `B` = `ai_agent`, `C` = `drone`, `D` = `compute_pooler`.
