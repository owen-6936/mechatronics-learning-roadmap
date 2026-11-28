import type { CatalogPart } from "../schemas/curriculum.js";
import type { InventoryItem } from "../schemas/profile.js";

export const STARTER_PARTS_CATALOG: CatalogPart[] = [
  {
    sku: "soldering_iron_kit",
    name: "Temperature-Controlled Soldering Iron + Flux + Wick",
    category: "tools",
    notes: "Used for Phase 0 perfboard headers and XT60 connectors.",
  },
  {
    sku: "digital_multimeter",
    name: "Digital Multimeter (Continuity, DC V, 10A Current)",
    category: "tools",
    notes: "Mandatory for pre-power continuity and rail triage.",
  },
  {
    sku: "perfboard_headers",
    name: "Perfboard + 2.54mm Pin Headers + XT60 Connectors",
    category: "tools",
    notes: "Phase 0 soldering milestone.",
  },
  {
    sku: "esp32_s3_n8r8",
    name: "ESP32-S3 Dev Board (N8R8)",
    category: "mcu",
    notes: "Primary dual-core microcontroller across Phases 0–7.",
  },
  {
    sku: "mosfet_n_chan",
    name: "Logic-Level N-Channel MOSFET (e.g. IRLZ44N / AOD4184)",
    category: "switching",
    notes: "Low-side PWM switching for fans and DC loads.",
  },
  {
    sku: "flyback_diode_1n5819",
    name: "Schottky / Fast Flyback Diode (1N5819 / SS34)",
    category: "switching",
    notes: "Mandatory inductive kickback clamp across fans/motors/relays.",
  },
  {
    sku: "ntc_thermistor_10k",
    name: "10k NTC Thermistor + 10k Reference Resistor",
    category: "sensor",
    notes: "Thermal sensing for Power Station Stage 1.",
  },
  {
    sku: "dc_fan_12v",
    name: "12V DC Cooling Fan",
    category: "actuator",
    notes: "Inductive PWM cooling load for Phase 1 & Power Station.",
  },
  {
    sku: "psu_12v_24v",
    name: "12V / 24V Benchtop DC Power Supply + Inline Fuse",
    category: "power",
    notes: "High-current rail for Power Station rigs.",
  },
  {
    sku: "hbridge_tb6612",
    name: "Dual H-Bridge Motor Driver (TB6612FNG / DRV8833)",
    category: "switching",
    notes: "Bidirectional brushed DC motor control.",
  },
  {
    sku: "ina226_module",
    name: "INA226 I2C Current/Power Sensor Module",
    category: "sensor",
    notes: "100Hz Watt-hour & overcurrent monitoring for Power Station Stage 2.",
  },
  {
    sku: "oled_ssd1306",
    name: "0.96\" I2C OLED Display (SSD1306)",
    category: "sensor",
    notes: "Local status readout for Power Station and Cluster monitor.",
  },
  {
    sku: "ip2368_pd_board",
    name: "100W Two-Way USB-C PD Power Bank Module (IP2368)",
    category: "power",
    notes: "Core USB-C PD power stage for Dream Project A.",
  },
  {
    sku: "rotary_encoder",
    name: "Quadrature Rotary Encoder",
    category: "sensor",
    notes: "Hardware pulse counter (PCNT) proprioception.",
  },
  {
    sku: "imu_mpu6050",
    name: "6-Axis IMU Module (MPU6050 / ICM-42688)",
    category: "sensor",
    notes: "Attitude estimation for Phase 4 filtering and Phase 5 drone PID.",
  },
  {
    sku: "inmp441_mic",
    name: "INMP441 I2S MEMS Microphone",
    category: "audio",
    notes: "ESP-SR wake-word capture for Dream Project B AI Agent.",
  },
  {
    sku: "max98357a_amp",
    name: "MAX98357A I2S Class-D Audio Amplifier + Speaker",
    category: "audio",
    notes: "Spoken response playback for Dream Project B AI Agent.",
  },
  {
    sku: "relay_or_servo",
    name: "5V Relay Module / Micro Servo (SG90)",
    category: "actuator",
    notes: "Physical desk actuation for Dream Project B AI Agent.",
  },
  {
    sku: "bldc_esc_kit",
    name: "Brushless Motor (BLDC) + ESC + Propellers",
    category: "actuator",
    notes: "1-axis PID balance rig & Quadcopter propulsion.",
  },
  {
    sku: "drone_frame_kit",
    name: "Quadcopter Frame + 1-Axis Balance Rig Hardware",
    category: "mechanical",
    notes: "Dream Project C mechanical airframe & tethered test stand.",
  },
  {
    sku: "lifepo4_bms_pack",
    name: "6S Li-ion / 7S–8S LiFePO4 Battery Pack + 30A+ BMS",
    category: "power",
    notes: "High-energy battery integration for production Power Station.",
  },
  {
    sku: "linux_sbc_node",
    name: "Embedded Linux SBC / Networked Compute Node (RPi / OPi / x86)",
    category: "linux",
    notes: "Phase 7 Linux kernel interfaces, WireGuard mesh, and Ray/Slurm pool.",
  },
  {
    sku: "logic_analyzer_24mhz",
    name: "24MHz 8-Channel USB Logic Analyzer + PulseView",
    category: "tools",
    notes: "Inspect I2C ACK/NACK, SPI clock polarity, I2S timing, and PWM pulses.",
  },
  {
    sku: "buck_converter_5v",
    name: "5V 3A Synchronous Buck Converter + TVS / Reverse-Polarity Protection",
    category: "power",
    notes: "Efficiently step 12V/24V down to 5V without LDO thermal runaway.",
  },
];

export const DEFAULT_STARTER_INVENTORY: InventoryItem[] = [
  {
    sku: "esp32_s3_n8r8",
    name: "ESP32-S3 Dev Board (N8R8)",
    category: "mcu",
    quantity: 1,
    notes: "Primary microcontroller board.",
  },
  {
    sku: "ina226_module",
    name: "INA226 I2C Power Sensor Module",
    category: "sensor",
    quantity: 2,
    notes: "For dual-rail Watt-hour telemetry.",
  },
];
