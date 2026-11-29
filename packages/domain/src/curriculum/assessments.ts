import type {
  CppChallengeSpec,
  DrillQuestion,
  SchematicAuditSpec,
} from "../schemas/curriculum.js";

/**
 * Hand-crafted, realistic concept and failure-mode MCQs for all 34 curriculum nodes.
 * Every question has specific engineering distractors and real mistake tags.
 */
export const NODE_SPECIFIC_MCQS: Record<string, DrillQuestion[]> = {
  // ===================== PHASE 0 =====================
  node_p0_soldering: [
    {
      id: "q_solder_xt60",
      kind: "mcq",
      prompt:
        "You try soldering a 12AWG wire into an XT60 cup with a fine conical tip at 300C and no flux; the solder balls up and looks dull. Why?",
      options: [
        { id: "a", label: "Insufficient thermal transfer and oxidized copper preventing flux wetting" },
        { id: "b", label: "XT60 brass cups require high-voltage AC soldering irons" },
        { id: "c", label: "Rosin-core solder only wets nickel surfaces above 480C" },
      ],
      expectedOptionId: "a",
      mistakeTag: "thermal_mass_insufficient",
      explanation:
        "Heavy copper sinks heat rapidly; a wider chisel tip (~350C), pre-tinned strands, and active rosin flux produce proper wetting into a shiny concave fillet.",
    },
    {
      id: "q_solder_bridge",
      kind: "mcq",
      prompt:
        "Before powering a freshly soldered perfboard, you spot a tiny solder whisker bridging two adjacent 2.54mm GPIO headers. What is the correct remediation?",
      options: [
        { id: "a", label: "Power the board via USB for 1 second to fuse the thin bridge open" },
        { id: "b", label: "Apply flux and solder wick while unpowered, then confirm open circuit with a multimeter" },
        { id: "c", label: "Leave the bridge in place as long as both GPIOs are configured as INPUT" },
      ],
      expectedOptionId: "b",
      mistakeTag: "solder_bridge",
      optionSafetyRules: { a: "verify_iron_stand_and_fume_extraction" },
      explanation:
        "Never power a suspected short to clear it; always wick away excess solder unpowered and verify infinite resistance before energizing.",
    },
  ],
  node_p0_multimeter: [
    {
      id: "q_dmm_10a_short",
      kind: "mcq",
      prompt:
        "What happens if you leave your multimeter's red probe in the 10A current jack and touch it across a 12V battery's + and - terminals?",
      options: [
        { id: "a", label: "It safely reads 12.0V with negligible meter loading" },
        { id: "b", label: "Dead short through the meter's milliohm current shunt — blows the fuse or sparks dangerously" },
        { id: "c", label: "It measures battery internal ESR capacitance" },
      ],
      expectedOptionId: "b",
      mistakeTag: "ammeter_parallel_short",
      optionSafetyRules: { a: "never_probe_voltage_in_amps_jack" },
      explanation:
        "Current jacks connect through a near-zero-ohm shunt; placing an ammeter in parallel with a voltage source creates a high-current dead short.",
    },
    {
      id: "q_dmm_continuity",
      kind: "mcq",
      prompt: "When running multimeter continuity (beep mode) on a freshly assembled PCB, what precondition is mandatory?",
      options: [
        { id: "a", label: "The board must be completely unpowered and bulk capacitors discharged" },
        { id: "b", label: "The 3.3V logic rail must stay powered so silicon paths conduct" },
        { id: "c", label: "The red lead must stay in the 10A unfused jack" },
      ],
      expectedOptionId: "a",
      mistakeTag: "powered_continuity_probe",
      optionSafetyRules: { c: "never_probe_voltage_in_amps_jack" },
      explanation:
        "Continuity mode injects its own small test current; external rail voltage corrupts readings and can damage the multimeter front end.",
    },
  ],
  node_p0_schematics: [
    {
      id: "q_sch_netlabel",
      kind: "mcq",
      prompt:
        "On a multi-sheet KiCad schematic, GPIO12 has a local label `FAN_PWM` on Sheet 1 and no wire connecting directly to Q1 Gate on Sheet 2. How are they linked?",
      options: [
        { id: "a", label: "Only Global Labels or Hierarchical Sheet Pins connect nets across sheets; a local net label stops at Sheet 1" },
        { id: "b", label: "Any label starting with uppercase automatically bridges all sheets globally" },
        { id: "c", label: "Designator `Q1` automatically routes to GPIO12 during PCB layout" },
      ],
      expectedOptionId: "a",
      mistakeTag: "net_scope_confusion",
      explanation:
        "Local labels only connect within the same schematic sheet; cross-sheet signals require Global Labels or matching Hierarchical Pins.",
    },
    {
      id: "q_sch_absmax",
      kind: "mcq",
      prompt:
        "A sensor datasheet lists Supply Voltage Recommended = 3.0–3.6V and Absolute Maximum = 4.0V. Running it continuously on a 4.0V LDO is unsafe because:",
      options: [
        { id: "a", label: "Absolute Maximum is a non-damage reliability threshold at the edge of oxide breakdown, not a guaranteed operating spec" },
        { id: "b", label: "SPI clock speed doubles above 3.6V and causes timing violations" },
        { id: "c", label: "Decoupling capacitors become inductive past 3.8V" },
      ],
      expectedOptionId: "a",
      mistakeTag: "abs_max_vs_recommended",
      optionSafetyRules: { b: "respect_3v3_gpio_abs_max" },
      explanation:
        "Recommended Operating Conditions are where electrical timing and longevity hold; sustained exposure to Absolute Maximum degrades or destroys silicon.",
    },
  ],
  node_p0_boss_sandbox: [
    {
      id: "q_boss0_button",
      kind: "mcq",
      prompt:
        "In Wokwi, you wire a pushbutton from GPIO14 to GND without configuring `INPUT_PULLUP` or adding an external 10k resistor. What do Serial readings show when unpressed?",
      options: [
        { id: "a", label: "Clean constant LOW (0) because GND holds the pin down" },
        { id: "b", label: "Erratic random HIGH/LOW transitions because the unpressed CMOS input pin is floating" },
        { id: "c", label: "The ESP32-S3 triggers a brownout reset whenever the pin is sampled" },
      ],
      expectedOptionId: "b",
      mistakeTag: "floating_input_pin",
      explanation:
        "CMOS GPIO inputs have ultra-high input impedance (~MΩ–GΩ) and pick up ambient EMI unless held at a defined voltage by a pull-up or pull-down resistor.",
    },
    {
      id: "q_boss0_rc",
      kind: "mcq",
      prompt:
        "In Falstad, you double resistor R while keeping capacitor C constant in a simple 3.3V RC debounce filter. What happens to the 63.2% time constant tau = R * C?",
      options: [
        { id: "a", label: "The time constant doubles, slowing rise/fall transitions and smoothing faster glitches" },
        { id: "b", label: "The time constant halves, increasing switching bandwidth" },
        { id: "c", label: "Steady-state final capacitor voltage drops to 1.65V" },
      ],
      expectedOptionId: "a",
      mistakeTag: "rc_time_constant_error",
      explanation:
        "Because tau = R * C, doubling R doubles charging time linearly while steady-state open-circuit capacitor voltage remains Vin.",
    },
  ],

  // ===================== PHASE 1 =====================
  node_p1_ohms_kirchhoff: [
    {
      id: "q_ohm_divider_load",
      kind: "mcq",
      prompt:
        "You use a 1MΩ / 1MΩ divider to scale 5V to 2.5V for an analog amplifier with 100kΩ input impedance. Why does the measured voltage sag far below 2.5V?",
      options: [
        { id: "a", label: "The 100kΩ load sits in parallel with the bottom 1MΩ resistor, pulling the effective lower leg to ~91kΩ" },
        { id: "b", label: "Kirchhoff's Voltage Law fails above 1MΩ" },
        { id: "c", label: "Resistors above 500kΩ behave like zener diodes at 2.5V" },
      ],
      expectedOptionId: "a",
      mistakeTag: "divider_loading_effect",
      explanation:
        "Divider Thévenin resistance (R1 || R2 = 500kΩ) must be at least 10x smaller than the load impedance; otherwise the load shunts the lower resistor.",
    },
    {
      id: "q_ohm_kcl",
      kind: "mcq",
      prompt:
        "An ESP32-S3 GPIO drives an LED (Vf = 2.0V) from 3.3V through a 130Ω resistor. Roughly how much current enters the LED?",
      options: [
        { id: "a", label: "10 mA — since (3.3V - 2.0V) / 130Ω = 1.3V / 130Ω = 0.01A" },
        { id: "b", label: "25.4 mA — since 3.3V / 130Ω = 0.0254A" },
        { id: "c", label: "1.3 mA — because LED drops multiply current" },
      ],
      expectedOptionId: "a",
      mistakeTag: "kvl_led_drop_ignored",
      explanation:
        "By KVL around the loop, resistor voltage equals V_gpio - Vf = 1.3V, yielding I = 1.3V / 130Ω = 10 mA.",
    },
  ],
  node_p1_mosfet_switching: [
    {
      id: "q_mosfet_flyback",
      kind: "mcq",
      prompt:
        "What happens the instant a low-side N-channel MOSFET switches off a 12V inductive cooling fan without a flyback diode?",
      options: [
        { id: "a", label: "The fan coasts down faster with zero drain voltage overshoot" },
        { id: "b", label: "Inductive kickback (V = L * dI/dt) spikes drain voltage far above 12V and can avalanche-destroy the MOSFET" },
        { id: "c", label: "The 3.3V GPIO clamp diode safely absorbs the 12V coil energy" },
      ],
      expectedOptionId: "b",
      mistakeTag: "missing_flyback_diode",
      optionSafetyRules: { a: "flyback_diode_required", c: "flyback_diode_required" },
      explanation:
        "Coil inductance opposes abrupt current cutoff, driving drain voltage sharply positive until something breaks down—unless clamped to +12V via a reverse-biased Schottky flyback diode.",
    },
    {
      id: "q_mosfet_vgs",
      kind: "mcq",
      prompt:
        "Why does an IRF540N (Vgs(th) = 2–4V, specified Rds(on) at Vgs = 10V) overheat when switched directly from a 3.3V ESP32-S3 GPIO at 5A?",
      options: [
        { id: "a", label: "At Vgs = 3.3V the MOSFET operates in linear/ohmic starvation with high Rds(on), dissipating huge I²R heat" },
        { id: "b", label: "Logic-level MOSFETs only accept negative gate voltages" },
        { id: "c", label: "A 220Ω gate resistor drops the steady-state gate voltage to 0.5V" },
      ],
      expectedOptionId: "a",
      mistakeTag: "insufficient_vgs",
      explanation:
        "Threshold voltage Vgs(th) only marks microamp turn-on; fully saturating a MOSFET with 3.3V logic requires a logic-level part (Rds(on) rated at Vgs <= 2.5–3.3V) or a gate driver.",
    },
  ],
  node_p1_power_protection: [
    {
      id: "q_pwr_ldo_vs_buck",
      kind: "mcq",
      prompt:
        "You step a 24V battery down to 3.3V for an ESP32-S3 + Wi-Fi (500mA peak). Why does a tiny SOT-223 linear LDO shut down thermally while a synchronous buck barely warms up?",
      options: [
        { id: "a", label: "The LDO burns (24V - 3.3V) * 0.5A = 10.35W as heat; a 90% buck converts voltage via inductor storage and wastes <0.2W" },
        { id: "b", label: "LDOs cannot step down voltages higher than 12V without a transformer" },
        { id: "c", label: "A buck converter eliminates all inrush current spikes automatically" },
      ],
      expectedOptionId: "a",
      mistakeTag: "ldo_thermal_runaway",
      explanation:
        "Linear regulators act like variable resistors whose power dissipation scales directly with (Vin - Vout) * Iout.",
    },
    {
      id: "q_pwr_trim",
      kind: "mcq",
      prompt:
        "Before connecting an adjustable buck converter module to your ESP32-S3 board for the very first time, which step prevents instant silicon death?",
      options: [
        { id: "a", label: "Power the buck unloaded with a current-limited PSU and measure Vout = 5.0V with a multimeter before wiring the MCU" },
        { id: "b", label: "Wire the ESP32-S3 immediately so the chip loads down the adjustable feedback loop" },
        { id: "c", label: "Disable input bulk capacitors so voltage settles faster" },
      ],
      expectedOptionId: "a",
      mistakeTag: "unverified_buck_rail",
      optionSafetyRules: { b: "buck_output_voltage_before_mcu" },
      explanation:
        "Pre-set factory trimmers are often near Vin or 12V; always verify buck output unloaded before connecting 3.3V/5V logic boards.",
    },
  ],
  node_p1_motor_drivers_cpp: [
    {
      id: "q_hbridge_shootthrough",
      kind: "mcq",
      prompt:
        "What causes destructive 'shoot-through' inside a discrete H-bridge when switching motor direction?",
      options: [
        { id: "a", label: "Turning ON the high-side and low-side FETs on the same half-bridge leg simultaneously without dead-time" },
        { id: "b", label: "Coasting the motor with all four switches open while spinning" },
        { id: "c", label: "Using PWM frequencies above 10 kHz on brushed DC windings" },
      ],
      expectedOptionId: "a",
      mistakeTag: "hbridge_shoot_through",
      optionSafetyRules: { c: "prevent_hbridge_shoot_through" },
      explanation:
        "If upper and lower transistors conduct even for microseconds together, V+ shorts directly through both devices to GND.",
    },
    {
      id: "q_cpp_underflow",
      kind: "mcq",
      prompt:
        "In embedded C++, what happens if `int16_t raw = -5;` is cast directly via `uint8_t duty = raw;` and passed to motor PWM?",
      options: [
        { id: "a", label: "Unsigned wraparound turns -5 into 251 (~98% sudden full-speed forward surge!)" },
        { id: "b", label: "uint8_t saturates negative numbers safely to 0" },
        { id: "c", label: "The C++ compiler automatically rejects signed-to-unsigned conversions by default" },
      ],
      expectedOptionId: "a",
      mistakeTag: "unsigned_underflow",
      explanation:
        "Modulo-256 wraparound turns small negative errors into huge positive PWM commands unless explicitly clamped before casting.",
    },
  ],
  node_p1_boss_brownout: [
    {
      id: "q_boss1_brownout",
      kind: "mcq",
      prompt:
        "Whenever the 12V cooling fan kicks on at 100% duty, the ESP32-S3 prints `Brownout detector was triggered` and reboots. What electrical fix directly stabilizes the MCU rail?",
      options: [
        { id: "a", label: "Separate heavy load return to star ground and place low-ESR 470uF+ bulk + 100nF ceramic decoupling near the buck/ESP32 rail" },
        { id: "b", label: "Increase ADC sampling rate on the NTC thermistor" },
        { id: "c", label: "Remove the inline fuse from the 12V PSU" },
      ],
      expectedOptionId: "a",
      mistakeTag: "missing_decoupling_cap",
      optionSafetyRules: { c: "bulk_decoupling_prevents_brownout" },
      explanation:
        "Stall/inrush current drops upstream wire voltage momentarily; a star ground plus local bulk and high-frequency decoupling capacitance bridges transient dips.",
    },
    {
      id: "q_boss1_ntc",
      kind: "mcq",
      prompt:
        "An NTC thermistor sits on the top leg (to 3.3V) and a fixed 10k resistor on the bottom leg (to GND) into ADC1. As board temperature rises, ADC voltage:",
      options: [
        { id: "a", label: "Increases, because NTC resistance drops as temperature rises, raising current through the bottom fixed 10k resistor" },
        { id: "b", label: "Decreases linearly to 0V at 100C" },
        { id: "c", label: "Stays fixed at 1.65V regardless of temperature" },
      ],
      expectedOptionId: "a",
      mistakeTag: "ntc_polarity_inverted",
      explanation:
        "Negative Temperature Coefficient (NTC) resistance falls when heated; when on the high side, Vout climbs closer to 3.3V.",
    },
  ],

  // ===================== PHASE 2 =====================
  node_p2_toolchain_pointers: [
    {
      id: "q_p2_volatile",
      kind: "mcq",
      prompt:
        "Under `-O2` optimization, an encoder pulse ISR increments `bool pulseSeen = true;`, yet `while (!pulseSeen) {}` hangs forever. Why does adding `volatile` fix it?",
      options: [
        { id: "a", label: "It tells the compiler not to cache `pulseSeen` in a CPU register, forcing a fresh RAM read every iteration" },
        { id: "b", label: "It makes `pulseSeen` automatically thread-safe with hardware mutex locks" },
        { id: "c", label: "It pins the variable inside ESP32-S3 PSRAM instead of DRAM" },
      ],
      expectedOptionId: "a",
      mistakeTag: "missing_volatile_keyword",
      explanation:
        "Without `volatile`, the optimizer sees nothing inside the `while` loop modifying `pulseSeen` and hoists the check out of the loop.",
    },
    {
      id: "q_p2_bitmask",
      kind: "mcq",
      prompt:
        "You want to set bit 3 of an 8-bit control register `reg` HIGH without disturbing bits 0–2 or 4–7. Which C++ expression is safe?",
      options: [
        { id: "a", label: "`reg |= (1U << 3);`" },
        { id: "b", label: "`reg = (1U << 3);`" },
        { id: "c", label: "`reg &= (1U << 3);`" },
      ],
      expectedOptionId: "a",
      mistakeTag: "bitwise_or_preserve",
      explanation:
        "`|=` performs read-modify-write preserving existing bits, whereas `=` or `&=` zeros out unrelated bits.",
    },
  ],
  node_p2_freertos_dualcore: [
    {
      id: "q_p2_core_pin",
      kind: "mcq",
      prompt:
        "Why do ESP32-S3 flight/motor projects pin the deterministic control task to Core 1 while leaving Wi-Fi / WebSockets on Core 0?",
      options: [
        { id: "a", label: "Espressif's Wi-Fi/BLE stacks preempt tasks on Core 0 with variable bursts, whereas Core 1 keeps control jitter low" },
        { id: "b", label: "Core 0 on ESP32-S3 lacks hardware floating-point units" },
        { id: "c", label: "FreeRTOS queues can only transmit from Core 1 to Core 0" },
      ],
      expectedOptionId: "a",
      mistakeTag: "core_affinity_jitter",
      explanation:
        "Isolating time-critical sensor+PID loops on Core 1 avoids packet-burst preemption from networking tasks running on Core 0.",
    },
    {
      id: "q_p2_delayuntil",
      kind: "mcq",
      prompt:
        "Why does a 200Hz telemetry/PID task use `vTaskDelayUntil(&lastWake, pdMS_TO_TICKS(5))` instead of `vTaskDelay(pdMS_TO_TICKS(5))`?",
      options: [
        { id: "a", label: "`vTaskDelayUntil` tracks absolute wake timestamps so loop execution time does not cause cumulative period drift" },
        { id: "b", label: "`vTaskDelay` disables interrupts on all cores during sleep" },
        { id: "c", label: "`vTaskDelayUntil` bypasses the FreeRTOS tick timer completely" },
      ],
      expectedOptionId: "a",
      mistakeTag: "periodic_loop_drift",
      explanation:
        "Relative `vTaskDelay(5ms)` sleeps 5ms *after* work finishes (making the period 5ms + workTime), whereas `vTaskDelayUntil` schedules fixed period intervals.",
    },
  ],
  node_p2_peripherals: [
    {
      id: "q_p2_pcnt",
      kind: "mcq",
      prompt:
        "Why use the ESP32-S3 PCNT peripheral instead of `attachInterrupt()` on high-RPM quadrature motor encoders?",
      options: [
        { id: "a", label: "PCNT counts quadrature edges in dedicated hardware silicon with zero CPU ISR load or missed edges" },
        { id: "b", label: "PCNT works only for analog sine encoders over I2C" },
        { id: "c", label: "GPIO interrupts cannot detect falling edges on ESP32-S3" },
      ],
      expectedOptionId: "a",
      mistakeTag: "encoder_isr_overload",
      explanation:
        "Tens of thousands of encoder transitions per second saturate CPU ISR entry/exit overhead; PCNT tracks direction and counts purely in hardware.",
    },
    {
      id: "q_p2_adc_overflow",
      kind: "mcq",
      prompt:
        "When converting 12-bit `uint16_t raw = 3500` to mV (`raw * 3300 / 4095`), why does naive `uint16_t` math produce garbage?",
      options: [
        { id: "a", label: "`3500 * 3300 = 11,550,000` overflows 16-bit `uint16_t` max (65,535); intermediate product must be `uint32_t`" },
        { id: "b", label: "12-bit ADCs output gray-code binary that cannot be multiplied" },
        { id: "c", label: "Dividing by 4095 returns negative signed floats" },
      ],
      expectedOptionId: "a",
      mistakeTag: "int16_math_overflow",
      explanation:
        "Always promote operands to `uint32_t` (or float) before multiplying raw ADC values by millivolt reference.",
    },
  ],
  node_p2_protocols: [
    {
      id: "q_p2_i2c_pullup",
      kind: "mcq",
      prompt:
        "Why does an I2C bus fail to communicate if no external 4.7kΩ resistors pull SDA and SCL up to 3.3V (even when powered)?",
      options: [
        { id: "a", label: "I2C drivers are open-drain and can only pull lines LOW; pull-up resistors are mandatory to return lines HIGH" },
        { id: "b", label: "I2C uses differential current loops like RS-485" },
        { id: "c", label: "Without 5V pull-ups, SDA cannot trigger ACK bits on 3.3V MCUs" },
      ],
      expectedOptionId: "a",
      mistakeTag: "missing_i2c_pullup",
      optionSafetyRules: { c: "i2c_pullup_to_3v3_not_5v" },
      explanation:
        "Open-drain outputs pull low actively and float high; pull-up resistors to the MCU's 3.3V logic rail define logic HIGH and rise time.",
    },
    {
      id: "q_p2_spi_vs_i2c",
      kind: "mcq",
      prompt:
        "When sampling a fast IMU at 1kHz–4kHz alongside an OLED display, why choose SPI for the IMU over sharing a 100kHz I2C bus?",
      options: [
        { id: "a", label: "SPI push-pull lines run at 10–20+ MHz full-duplex with minimal protocol overhead, slashing control-loop read latency" },
        { id: "b", label: "SPI requires only 1 shared wire for clock, data, and chip select" },
        { id: "c", label: "I2C cannot transmit 16-bit signed integers" },
      ],
      expectedOptionId: "a",
      mistakeTag: "bus_latency_mismatch",
      explanation:
        "High-frequency control loops cannot afford multi-millisecond slow I2C transactions; push-pull SPI completes bursts in microseconds.",
    },
  ],
  node_p2_logic_analyzer_ota: [
    {
      id: "q_p2_ota_rollback",
      kind: "mcq",
      prompt:
        "You deploy Wi-Fi OTA firmware to a ceiling-mounted AI node using dual `ota_0` / `ota_1` partitions with `CONFIG_BOOTLOADER_APP_ROLLBACK_ENABLE`. What happens if the new firmware panics before verifying Wi-Fi?",
      options: [
        { id: "a", label: "Because `esp_ota_mark_app_valid_cancel_rollback()` was never called, the bootloader reverts to the previous working OTA partition" },
        { id: "b", label: "The bootloader erases NVS flash and waits over UART forever" },
        { id: "c", label: "Dual OTA splits the chip's SRAM across both tasks simultaneously" },
      ],
      expectedOptionId: "a",
      mistakeTag: "single_slot_ota_brick",
      optionSafetyRules: { b: "rollback_ota_partition_on_boot_fail" },
      explanation:
        "ESP-IDF bootloader flags new OTA images as PENDING_VERIFY and automatically rolls back on WDT/panic reset unless marked valid.",
    },
    {
      id: "q_p2_logic_nack",
      kind: "mcq",
      prompt:
        "On a logic analyzer capture of I2C at 400kHz, SDA rises slowly like a rounded shark-fin and bit 9 stays HIGH after writing address `0x40`. What is happening?",
      options: [
        { id: "a", label: "Too-weak pull-up resistance (high RC rise time) and the slave NACKed address 0x40" },
        { id: "b", label: "SPI clock polarity CPOL=1 needs inversion" },
        { id: "c", label: "The slave confirmed ACK properly and entered DMA sleep" },
      ],
      expectedOptionId: "a",
      mistakeTag: "i2c_slew_nack",
      explanation:
        "Rounded rising edges reveal overly large pull-up resistance vs bus capacitance, and HIGH on the 9th clock is a NACK (no device pulled SDA low to ACK).",
    },
  ],
  node_p2_boss_telemetry: [
    {
      id: "q_boss2_ina_shunt",
      kind: "mcq",
      prompt:
        "To measure current accurately on a 24V USB-C PD rail, where can the INA226's `VBUS` pin and 10mΩ shunt reside without exceeding its 36V limit?",
      options: [
        { id: "a", label: "High-side 24V rail (within 0–36V common-mode limit) with IN+/IN- routed directly across the 10mΩ shunt" },
        { id: "b", label: "Directly on a 48V e-bike battery pack without scaling" },
        { id: "c", label: "With SDA/SCL pulled up to 12V for noise immunity" },
      ],
      expectedOptionId: "a",
      mistakeTag: "ina226_overvoltage",
      optionSafetyRules: { b: "ina226_voltage_rating", c: "ina226_voltage_rating" },
      explanation:
        "INA226 supports up to 36V common-mode bus voltage while communicating over 3.3V I2C.",
    },
    {
      id: "q_boss2_ws_queue",
      kind: "mcq",
      prompt:
        "Why should Core 1 INA226 sampling push telemetry packets into an RTOS queue for Core 0's WebSocket task instead of sending TCP packets inside the 100Hz loop?",
      options: [
        { id: "a", label: "Network stalls or dropped Wi-Fi frames would block Core 1 and break deterministic 100Hz Watt-hour integration" },
        { id: "b", label: "Core 1 has no access to ESP-IDF SRAM queues" },
        { id: "c", label: "WebSockets only support 1Hz updates globally" },
      ],
      expectedOptionId: "a",
      mistakeTag: "blocking_network_in_rt_loop",
      explanation:
        "Decoupling measurement from slow I/O via a non-blocking queue guarantees deterministic 10ms energy integration even during Wi-Fi congestion.",
    },
  ],

  // ===================== PHASE 3 =====================
  node_p3_statics_thermal: [
    {
      id: "q_p3_airflow",
      kind: "mcq",
      prompt:
        "Where should intake and exhaust vents sit on a 100W Power Station enclosure cooled by a small fan?",
      options: [
        { id: "a", label: "Intake low near cool air and exhaust high across the hot MOSFET/IP2368 heatsink so natural convection aids forced cross-flow" },
        { id: "b", label: "Place both intake and exhaust directly adjacent on the top lid" },
        { id: "c", label: "Seal the case airtight to keep dust off the heatsink fins" },
      ],
      expectedOptionId: "a",
      mistakeTag: "airflow_recirculation_deadzone",
      explanation:
        "Adjacent vents short-circuit airflow; low-to-high cross-flow sweeps cool air across hot fins and avoids stagnant hot pockets.",
    },
    {
      id: "q_p3_gear",
      kind: "mcq",
      prompt:
        "Adding a 4:1 gearbox reduction to a brushed DC motor ideally transforms motor shaft speed and output torque by:",
      options: [
        { id: "a", label: "Dividing speed by 4 while multiplying output torque by ~4 (minus gear efficiency losses)" },
        { id: "b", label: "Multiplying both speed and torque by 4 simultaneously" },
        { id: "c", label: "Eliminating electrical back-EMF completely" },
      ],
      expectedOptionId: "a",
      mistakeTag: "gear_ratio_inversion",
      explanation:
        "Conservation of mechanical power (P = tau * omega) trades higher shaft speed for higher output torque.",
    },
  ],
  node_p3_actuators: [
    {
      id: "q_p3_actuator_pick",
      kind: "mcq",
      prompt:
        "Which actuator combination gives high thrust-to-weight ratio and millisecond RPM response for a custom quadcopter rotor?",
      options: [
        { id: "a", label: "Outrunner Brushless DC motor (BLDC) driven by a fast DShot/OneShot ESC" },
        { id: "b", label: "NEMA-17 hybrid stepper motor driven at 1/16 microstepping" },
        { id: "c", label: "Coreless micro hobby servo with internal potentiometer feedback" },
      ],
      expectedOptionId: "a",
      mistakeTag: "wrong_actuator_topology",
      explanation:
        "Steppers are too heavy/low-RPM and standard servos rotate limited angles; low-KV/high-KV BLDC outrunners deliver the power density flight requires.",
    },
    {
      id: "q_p3_esc_bec",
      kind: "mcq",
      prompt:
        "Four quadcopter ESCs each include an internal linear 5V BEC on their servo wire. What happens if you connect all four 5V red BEC wires together into the ESP32-S3 5V rail?",
      options: [
        { id: "a", label: "Competing regulators fight slight voltage differences, overheating/oscillating; leave at most one BEC or use a dedicated buck" },
        { id: "b", label: "Output voltage multiplies to 20V automatically" },
        { id: "c", label: "The ESC PWM signal pins stop sharing common ground" },
      ],
      expectedOptionId: "a",
      mistakeTag: "parallel_bec_contention",
      explanation:
        "Never parallel uncoordinated voltage regulators; keep signal grounds linked and power the FC from one clean 5V buck source.",
    },
  ],
  node_p3_dfm_tolerances: [
    {
      id: "q_p3_fdm_fit",
      kind: "mcq",
      prompt:
        "An enclosure lid designed with exact 0.00mm CAD clearance around a USB-C connector won't assemble after FDM 3D printing because:",
      options: [
        { id: "a", label: "Plastic extrusion squish and outer perimeter shrinkage require ~0.2–0.4mm radial clearance per mating face" },
        { id: "b", label: "PLA expands by 20% permanently after cooling to room temperature" },
        { id: "c", label: "FreeCAD exports metric STEP units scaled in inches" },
      ],
      expectedOptionId: "a",
      mistakeTag: "zero_clearance_fit",
      explanation:
        "Nozzle width tolerances, elephant's foot, and thermal contraction make 0mm nominal fits bind; design 0.2–0.4mm clearance gaps.",
    },
    {
      id: "q_p3_imu_mount",
      kind: "mcq",
      prompt:
        "Why mount a quadcopter flight controller PCB on soft silicone grommets rather than rigid aluminum standoffs bolted straight to carbon arms?",
      options: [
        { id: "a", label: "Soft grommets mechanically damp high-frequency motor/prop vibration before it aliases the MEMS gyro" },
        { id: "b", label: "Carbon fiber conducts RF energy into the SPI bus unless isolated" },
        { id: "c", label: "Silicone grommets increase frame torsional stiffness by 5x" },
      ],
      expectedOptionId: "a",
      mistakeTag: "imu_frame_resonance",
      explanation:
        "Propeller harmonics inject high-frequency noise that clips or aliases gyros; compliant elastomers attenuate high frequencies mechanically.",
    },
  ],
  node_p3_boss_cad_enclosure: [
    {
      id: "q_boss3_parametric",
      kind: "mcq",
      prompt:
        "In FreeCAD PartDesign, why drive standoff heights and wall thicknesses via a Spreadsheet/VarSet instead of unlinked hardcoded numbers?",
      options: [
        { id: "a", label: "Global constraints keep mounting bosses, screw holes, and lid lips aligned automatically when one dimension changes" },
        { id: "b", label: "3D slicers reject STL files without embedded FreeCAD spreadsheets" },
        { id: "c", label: "VarSets reduce STL triangle count by 90%" },
      ],
      expectedOptionId: "a",
      mistakeTag: "unconstrained_sketch",
      explanation:
        "Parametric sketches and shared variables prevent broken pockets and mismatched fastener holes across revisions.",
    },
    {
      id: "q_boss3_insert",
      kind: "mcq",
      prompt:
        "An M3 brass heat-set insert has a 4.0mm outer knurl diameter. What boss outer diameter (wall around hole) keeps PLA/PETG from cracking during installation?",
      options: [
        { id: "a", label: "At least ~8.0–9.0mm boss OD so ~2mm+ plastic wall surrounds the heated brass knurl" },
        { id: "b", label: "4.2mm boss OD (0.1mm wall) for minimum material" },
        { id: "c", label: "Drill a 4.5mm hole so the insert slides freely without heat" },
      ],
      expectedOptionId: "a",
      mistakeTag: "thin_insert_boss",
      explanation:
        "Thin walls split under hoop stress as molten plastic displaces around knurls; generous boss OD (~2x insert OD) prevents delamination.",
    },
  ],

  // ===================== PHASE 4 =====================
  node_p4_proprioception: [
    {
      id: "q_p4_drift",
      kind: "mcq",
      prompt:
        "Why does integrating a MEMS gyroscope alone drift away from true horizon within 30–60 seconds while an accelerometer alone jumps wildly on a spinning drone?",
      options: [
        { id: "a", label: "Gyro zero-rate bias integrates linearly into angle drift; accelerometers mix gravity with frame vibration and linear acceleration" },
        { id: "b", label: "Gyroscopes only read yaw while accelerometers only read roll" },
        { id: "c", label: "I2C wraps 16-bit signed integers past 180 degrees every 10 seconds" },
      ],
      expectedOptionId: "a",
      mistakeTag: "gyro_drift_ignored",
      explanation:
        "Gyros excel short-term (fast edges, immune to linear motion) while accelerometers anchor long-term average tilt to gravity.",
    },
    {
      id: "q_p4_sign",
      kind: "mcq",
      prompt:
        "You read high+low bytes of a 16-bit accelerometer axis into `uint16_t u = (hi << 8) | lo;` and cast `(float)u` without `int16_t`. What fails when tilting backward?",
      options: [
        { id: "a", label: "Two's-complement negative readings wrap to huge positive values (~65,000) instead of negative acceleration" },
        { id: "b", label: "Bitwise OR automatically sign-extends 16-bit registers to 64-bit floats" },
        { id: "c", label: "Accelerometer LSBs become big-endian only when negative" },
      ],
      expectedOptionId: "a",
      mistakeTag: "twos_complement_unsigned_bug",
      explanation:
        "Combine bytes into `uint16_t` and cast to `int16_t` first so bit 15 is interpreted as the two's-complement sign bit.",
    },
  ],
  node_p4_sensor_calibration: [
    {
      id: "q_p4_adc_cali",
      kind: "mcq",
      prompt:
        "Two identical ESP32-S3 boards measure the same 1.500V reference on GPIO4 and report 1810 vs 1875 raw counts. How does ESP-IDF eliminate this chip-to-chip spread?",
      options: [
        { id: "a", label: "Use `esp_adc/adc_cali.h` curve/line fitting seeded with factory eFuse Vref calibration parameters" },
        { id: "b", label: "Increase `vTaskDelay` to 500ms before each `adc_oneshot_read()`" },
        { id: "c", label: "Wire GPIO4 directly to 5V momentarily to calibrate the top bin" },
      ],
      expectedOptionId: "a",
      mistakeTag: "uncalibrated_adc_vref",
      optionSafetyRules: { c: "respect_3v3_gpio_abs_max" },
      explanation:
        "Espressif trims internal ADC reference variation into eFuse at factory test; applying the curve calibration API maps raw ticks to accurate mV.",
    },
    {
      id: "q_p4_gyro_cal",
      kind: "mcq",
      prompt:
        "Why must quadcopter gyro zero-rate bias calibration abort if excessive accelerometer variance is detected while sampling?",
      options: [
        { id: "a", label: "Moving the airframe during calibration bakes real motion into the subtracted offset, causing constant drift in flight" },
        { id: "b", label: "SPI writes corrupt flash if the frame tilts more than 2 degrees" },
        { id: "c", label: "Gravity only affects gyroscope MEMS proof-masses when stationary" },
      ],
      expectedOptionId: "a",
      mistakeTag: "uncalibrated_gyro_bias",
      optionSafetyRules: { b: "calibrate_gyro_stationary_before_arming" },
      explanation:
        "Zero-rate offset assumes true angular velocity = 0; averaging while bumped injects false continuous rotation bias.",
    },
  ],
  node_p4_signal_filtering: [
    {
      id: "q_p4_comp",
      kind: "mcq",
      prompt:
        "In a Complementary Filter (`angle = alpha * (angle + gyro * dt) + (1 - alpha) * accelAngle`), choosing `alpha = 0.98` vs `alpha = 0.50` does what?",
      options: [
        { id: "a", label: "Trusts integrated gyro more for fast maneuvers and heavily suppresses high-frequency accelerometer vibration spikes" },
        { id: "b", label: "Makes the filter ignore gyroscope measurements completely above 10Hz" },
        { id: "c", label: "Requires accelerometer samples to arrive 50x faster than gyro samples" },
      ],
      expectedOptionId: "a",
      mistakeTag: "filter_alpha_mismatch",
      explanation:
        "Higher alpha increases the crossover time constant (tau), trusting short-term gyro response while slowly bleeding out drift toward gravity.",
    },
    {
      id: "q_p4_lpf",
      kind: "mcq",
      prompt:
        "Why does setting an exponential low-pass cutoff frequency `fc` way too low (e.g., 2Hz) ruin a fast drone attitude loop running at 500Hz?",
      options: [
        { id: "a", label: "Aggressive low-pass filtering introduces severe phase lag, turning PID corrections late and causing oscillation" },
        { id: "b", label: "Cutoffs below 10Hz exceed single-precision float range" },
        { id: "c", label: "Low-pass filters amplify high-frequency PWM noise" },
      ],
      expectedOptionId: "a",
      mistakeTag: "excessive_filter_phase_lag",
      explanation:
        "Every low-pass pole adds phase delay near/above cutoff; too much lag shrinks stability phase margin in closed-loop control.",
    },
  ],
  node_p4_i2s_audio_espsr: [
    {
      id: "q_p4_inmp441",
      kind: "mcq",
      prompt:
        "An INMP441 I2S MEMS microphone is wired for BCLK, WS, and SD, yet `i2s_channel_read` returns all zeros. What pin was likely left floating?",
      options: [
        { id: "a", label: "`L/R` channel select pin (must tie to GND for Left slot or 3.3V for Right slot, never floating)" },
        { id: "b", label: "`MCLK` at 25MHz (mandatory for INMP441)" },
        { id: "c", label: "I2C `SDA` pull-up resistor" },
      ],
      expectedOptionId: "a",
      mistakeTag: "floating_lr_select",
      explanation:
        "Without L/R tied high or low, the INMP441 never claims either I2S stereo TDM frame or chatters inconsistently.",
    },
    {
      id: "q_p4_dma",
      kind: "mcq",
      prompt:
        "Why does ESP32-S3 I2S audio rely on DMA descriptor ring buffers rather than reading samples synchronously inside a FreeRTOS task?",
      options: [
        { id: "a", label: "DMA streams PCM frames continuously without timing jitter while allowing the CPU to process audio blocks safely" },
        { id: "b", label: "ESP-IDF forbids calling `xQueueSend` from core 1 when I2S is enabled" },
        { id: "c", label: "DMA automatically compresses raw PCM into MP3 in hardware" },
      ],
      expectedOptionId: "a",
      mistakeTag: "i2s_dma_underrun",
      explanation:
        "Block DMA transfers eliminate sample-to-sample jitter and drop CPU interrupt frequency from 16kHz–48kHz down to buffer-rate chunks.",
    },
  ],
  node_p4_boss_ai_agent: [
    {
      id: "q_boss4_echo",
      kind: "mcq",
      prompt:
        "When your AI desk agent speaks a TTS response through the MAX98357A speaker, how do you stop its own voice from falsely triggering WakeNet?",
      options: [
        { id: "a", label: "Gate/mute wake-word detection state (half-duplex turn-taking or AEC) while TTS playback is active" },
        { id: "b", label: "Lower MAX98357A supply rail from 5V to 1.8V during speech" },
        { id: "c", label: "Disable FreeRTOS preemption during WebSocket frames" },
      ],
      expectedOptionId: "a",
      mistakeTag: "audio_feedback_loop",
      explanation:
        "Without acoustic echo cancellation or playback mic-gating, speaker output loops straight back into the wake-word detector.",
    },
    {
      id: "q_boss4_actuator",
      kind: "mcq",
      prompt:
        "The LLM replies with a JSON tool call `{ action: 'set_servo', angle: 240 }`. Why must the ESP32-S3 validate & clamp commands locally before writing PWM?",
      options: [
        { id: "a", label: "Physical servos stall/strip gears against end-stops; local firmware invariants protect hardware from malformed LLM output" },
        { id: "b", label: "JSON numbers above 180 crash cJSON parser on ESP32-S3" },
        { id: "c", label: "LEDC wraps 240 degrees cleanly back to 0 degrees safely" },
      ],
      expectedOptionId: "a",
      mistakeTag: "unbounded_actuator_cmd",
      optionSafetyRules: { c: "flyback_diode_required" },
      explanation:
        "Treat cloud/LLM outputs as untrusted inputs; hardware safety limits and rate bounds must always be enforced locally on the MCU.",
    },
  ],

  // ===================== PHASE 5 =====================
  node_p5_control_fsm: [
    {
      id: "q_p5_arm",
      kind: "mcq",
      prompt:
        "A radio receiver powers on with throttle stick bumped to 40%, or the IMU failed init. What must the drone FSM do when the Arm switch flips ON?",
      options: [
        { id: "a", label: "Refuse to enter ARMED (stay IDLE) until throttle == 0 AND IMU health checks pass" },
        { id: "b", label: "Enter ARMED immediately and ramp motors smoothly to 40%" },
        { id: "c", label: "Enter FAILSAFE permanently requiring flash erase" },
      ],
      expectedOptionId: "a",
      mistakeTag: "unsafe_arm_on_boot",
      optionSafetyRules: { b: "arm_only_at_zero_throttle" },
      explanation:
        "Zero-throttle + healthy-sensor arming interlocks guarantee propellers never spin unexpectedly on power-up or arming.",
    },
    {
      id: "q_p5_failsafe",
      kind: "mcq",
      prompt:
        "While hovering (`ACTIVE`), radio telemetry packets stop arriving for >250ms. Why is holding the last valid throttle value catastrophic?",
      options: [
        { id: "a", label: "The aircraft flies away uncontrollably until battery exhaustion; a failsafe timeout must cut/controlled-land immediately" },
        { id: "b", label: "PID derivative terms grow to infinity when telemetry pauses" },
        { id: "c", label: "FreeRTOS deletes the control task after 250ms of identical values" },
      ],
      expectedOptionId: "a",
      mistakeTag: "missing_failsafe_timeout",
      explanation:
        "Dead-man command timeouts transition ACTIVE -> FAILSAFE automatically whenever radio link heartbeats expire.",
    },
  ],
  node_p5_discrete_pid_cpp: [
    {
      id: "q_p5_dkick",
      kind: "mcq",
      prompt:
        "Whenever the operator steps the target setpoint abruptly from 0° to 15°, motors slam violently for one tick even before the drone moves. Why does Derivative-on-Measurement eliminate this 'derivative kick'?",
      options: [
        { id: "a", label: "Step changes in setpoint make d(error)/dt huge; differentiating `-Kd * d(measurement)/dt` reacts only to physical motion" },
        { id: "b", label: "Derivative-on-Measurement disables the proportional gain during step inputs" },
        { id: "c", label: "Integral windup drops to zero instantaneously on setpoint changes" },
      ],
      expectedOptionId: "a",
      mistakeTag: "derivative_kick",
      explanation:
        "Target angle steps create an infinite impulse in `d(setpoint - measurement)/dt`, whereas `-d(measurement)/dt` smoothly damps rotation rate.",
    },
    {
      id: "q_p5_windup",
      kind: "mcq",
      prompt:
        "A tethered drone sits tilted against a strap while armed, causing integral error to grow enormous. When untethered, it flips violently over setpoint. What prevents this?",
      options: [
        { id: "a", label: "Integral anti-windup clamping (`[-maxI, +maxI]`) and resetting/gating `I` when idle/disarmed or actuator saturated" },
        { id: "b", label: "Dropping `dt` from the integral update equation" },
        { id: "c", label: "Multiplying `Ki` by 10 so integral catches up sooner" },
      ],
      expectedOptionId: "a",
      mistakeTag: "integral_windup_unclamped",
      optionSafetyRules: { b: "clamp_integral_anti_windup" },
      explanation:
        "Sustained error during saturation winds up the integrator far beyond motor authority; clamping keeps I within recoverable bounds.",
    },
  ],
  node_p5_boss_drone_flight: [
    {
      id: "q_boss5_twr",
      kind: "mcq",
      prompt:
        "A 600g quadcopter produces 2.4 kgf total maximum static thrust (4:1 TWR) vs another producing 700gf (1.17:1). Why is 2:1+ TWR critical for stable PID flight?",
      options: [
        { id: "a", label: "Hover uses <=50% throttle, leaving generous headroom for tilt thrust loss and differential PID attitude corrections without saturating motors" },
        { id: "b", label: "Motors cannot spin smoothly below 80% throttle on ESCs" },
        { id: "c", label: "2:1 TWR cuts battery Wh consumption in half at hover" },
      ],
      expectedOptionId: "a",
      mistakeTag: "insufficient_thrust_headroom",
      explanation:
        "If hover already demands ~85% throttle, any sudden roll/pitch PID correction clips against 100% saturation and loses control authority.",
    },
    {
      id: "q_boss5_bench_safety",
      kind: "mcq",
      prompt:
        "You are tuning raw PID gains on a new flight controller with propellers mounted indoors. Which safety sequence is mandatory before bench spin-up?",
      options: [
        { id: "a", label: "Verify motor spin/direction & mixer signs with PROPS OFF first, then test on a mechanically tethered 1-axis/safety rig with LiPo alarm & clear zone" },
        { id: "b", label: "Hold the armed drone firmly above your head with both hands while sweeping P gain" },
        { id: "c", label: "Disable arming failsafe timeout so motors stay hot between flashes" },
      ],
      expectedOptionId: "a",
      mistakeTag: "props_on_bench_hazard",
      optionSafetyRules: { b: "props_off_before_firmware_flash" },
      explanation:
        "A single reversed gyro axis or motor index sends a quadcopter spinning full-throttle instantly; verify directions props-off and tune tethered.",
    },
  ],

  // ===================== PHASE 6 =====================
  node_p6_battery_bms: [
    {
      id: "q_p6_bms_swap",
      kind: "mcq",
      prompt:
        "When wiring a 6S BMS balance harness onto LiFePO4 cells, why must you verify each balance pin voltage progressively with a multimeter BEFORE plugging into the BMS?",
      options: [
        { id: "a", label: "Swapping two adjacent balance taps directly dead-shorts a lithium cell or blows BMS balance traces immediately" },
        { id: "b", label: "Balance wires carry the full 30A discharge current to the load" },
        { id: "c", label: "Cells must all read 0.0V prior to initial BMS attachment" },
      ],
      expectedOptionId: "a",
      mistakeTag: "lithium_pack_short",
      optionSafetyRules: { b: "no_lithium_short" },
      explanation:
        "Measuring sequential harness steps (`3.2V, 6.4V, 9.6V...`) prevents catastrophic cell shorts before mating the JST connector.",
    },
    {
      id: "q_p6_hyst",
      kind: "mcq",
      prompt:
        "A BMS disconnects the load at 2.80V per cell under heavy load. Without voltage sag hysteresis, the unloaded cell bounces back to 3.05V and causes rapid connect/disconnect chatter. How do you fix this?",
      options: [
        { id: "a", label: "Latch under-voltage cutoff OFF until cell voltage recovers above a higher hysteresis threshold (e.g. >= 3.15V or charger attached)" },
        { id: "b", label: "Lower cutoff voltage below 1.5V per cell" },
        { id: "c", label: "Remove the BMS discharge FET completely" },
      ],
      expectedOptionId: "a",
      mistakeTag: "bms_chatter_no_hysteresis",
      explanation:
        "Internal cell resistance (IR * I) causes voltage sag under load; hysteresis keeps cutoff cleanly latched until genuine recovery.",
    },
  ],
  node_p6_kicad_schematic: [
    {
      id: "q_p6_pwrflag",
      kind: "mcq",
      prompt:
        "KiCad ERC reports `Error: Input Power pin not driven by any Output Power pins` on a net fed from a screw terminal `J1`. How is this fixed properly?",
      options: [
        { id: "a", label: "Attach a `PWR_FLAG` symbol to the external +24V and GND nets to declare that power enters via connector `J1`" },
        { id: "b", label: "Suppress all power-pin ERC warnings globally in project settings" },
        { id: "c", label: "Short `+24V` directly to `+3V3` so ERC sees an internal regulator output" },
      ],
      expectedOptionId: "a",
      mistakeTag: "missing_pwr_flag",
      explanation:
        "Passive connectors don't carry Power Output electrical types; `PWR_FLAG` explicitly informs ERC which nets are energized.",
    },
    {
      id: "q_p6_pin_map",
      kind: "mcq",
      prompt:
        "You assign a generic TO-220 or SOT-23 symbol to a specialized FET/LDO without checking the datasheet pinout table. Why won't ERC catch a swapped Drain/Source/Gate or Vin/Vout?",
      options: [
        { id: "a", label: "ERC checks pin electrical rules on the symbol, not whether pad numbers 1/2/3 match the vendor's mechanical silicon package" },
        { id: "b", label: "ERC only validates differential USB trace lengths" },
        { id: "c", label: "All SOT-23 regulators share an identical pinout worldwide" },
      ],
      expectedOptionId: "a",
      mistakeTag: "swapped_mosfet_footprint_pins",
      optionSafetyRules: { c: "verify_pin1_and_footprint_courtyard" },
      explanation:
        "Always cross-verify Pin 1/2/3 numbering between the schematic symbol, footprint pads, and vendor datasheet mechanical page.",
    },
  ],
  node_p6_pcb_layout_drc: [
    {
      id: "q_p6_loop_area",
      kind: "mcq",
      prompt:
        "On a 24V-to-5V buck stage and 12V MOSFET driver PCB, why minimize high-di/dt switching loop area and preserve an unbroken ground plane underneath?",
      options: [
        { id: "a", label: "Smaller loop inductance curbs voltage ringing, EMI emission, and ground bounce into sensitive 3.3V ADCs/IMUs" },
        { id: "b", label: "Splitting ground planes under buck inductors eliminates copper weight requirements" },
        { id: "c", label: "Long thin traces add inductance that speeds up MOSFET gate rise times" },
      ],
      expectedOptionId: "a",
      mistakeTag: "high_di_dt_loop_emi",
      explanation:
        "Compact switching loops + solid return plane minimize parasitic loop inductance ($V = L \\cdot di/dt$) and radiated noise.",
    },
    {
      id: "q_p6_kelvin_pcb",
      kind: "mcq",
      prompt:
        "Why route INA226 `IN+` and `IN-` traces differentially straight from the inner copper pads of the 10mΩ shunt rather than tapping a wide 30A copper pour downstream?",
      options: [
        { id: "a", label: "Kelvin sensing avoids measuring voltage drop across PCB trace resistance, preserving true mΩ shunt accuracy" },
        { id: "b", label: "Wide copper pours block I2C clock synchronization pulses" },
        { id: "c", label: "Inner shunt pads halve peak power dissipation in the resistor" },
      ],
      expectedOptionId: "a",
      mistakeTag: "missing_kelvin_routing",
      explanation:
        "At 20A, even a few milliohms of PCB trace adds huge error unless voltage-sense traces tap the shunt resistor terminals directly.",
    },
  ],
  node_p6_boss_carrier_pcb: [
    {
      id: "q_boss6_rf",
      kind: "mcq",
      prompt:
        "On a custom ESP32-S3-WROOM carrier PCB, placing a solid ground pour directly under the module's PCB trace antenna results in:",
      options: [
        { id: "a", label: "Detuned/shielded RF antenna and severely collapsed Wi-Fi/BLE range — antenna zone must be kept copper-free on all layers" },
        { id: "b", label: "Doubled Wi-Fi transmit gain (+6 dBi) due to ground reflection" },
        { id: "c", label: "Zero impact because 2.4GHz signals ignore FR4 inner ground layers" },
      ],
      expectedOptionId: "a",
      mistakeTag: "antenna_keepout_violated",
      explanation:
        "Espressif guidelines mandate an explicit copper/component keepout zone (often hanging off board edge) around the PCB antenna.",
    },
    {
      id: "q_boss6_drc",
      kind: "mcq",
      prompt:
        "Before zipping Gerbers for fab on your Power Station carrier board, DRC passes cleanly, yet the board shorts 24V at high current or fails solderability. What pre-fab check catches this?",
      options: [
        { id: "a", label: "Inspect IPC-2152 current-carrying trace width, silkscreen polarity markings, solder-mask openings, and thermal reliefs in Gerber Viewer" },
        { id: "b", label: "Confirm the `.kicad_sch` file has zero comments" },
        { id: "c", label: "Set all 30A tracks to 0.25mm minimum fab clearance width" },
      ],
      expectedOptionId: "a",
      mistakeTag: "gerber_prefab_oversight",
      optionSafetyRules: { c: "high_current_trace_width_and_clearance" },
      explanation:
        "DRC checks geometry clearances, not ampacity or mechanical assembly clearances; always inspect rendered Gerbers + BOM/footprint fit.",
    },
  ],

  // ===================== PHASE 7 =====================
  node_p7_embedded_linux: [
    {
      id: "q_p7_linux_split",
      kind: "mcq",
      prompt:
        "Why pair an ESP32-S3 MCU over UART/SPI with a Linux SBC instead of running 1kHz motor ESC PWM loops directly in Python user-space on Linux?",
      options: [
        { id: "a", label: "Standard Linux OS preemptions cause multi-millisecond scheduling jitter; the MCU guarantees hard microsecond determinism while Linux handles networking/AI" },
        { id: "b", label: "Linux SBC kernels have no GPIO or I2C character device drivers" },
        { id: "c", label: "ESP32-S3 cannot talk over UART unless Linux runs `iptables`" },
      ],
      expectedOptionId: "a",
      mistakeTag: "realtime_os_split_confusion",
      explanation:
        "Delegating tight control loops to dedicated RTOS/bare-metal MCUs keeps timing safe regardless of Linux GC pauses or disk I/O.",
    },
    {
      id: "q_p7_systemd",
      kind: "mcq",
      prompt:
        "Why run your telemetry collector or AI bridge under a `systemd` service with `Restart=on-failure` and `WatchdogSec=` rather than inside a manual tmux shell?",
      options: [
        { id: "a", label: "Automatic boot startup, clean journald logs, cgroup memory bounds, and watchdog auto-restart after crashes or power cycles" },
        { id: "b", label: "`systemd` grants root DMA privileges automatically to Python scripts" },
        { id: "c", label: "Processes inside tmux cannot open UDP sockets" },
      ],
      expectedOptionId: "a",
      mistakeTag: "unmanaged_background_process",
      explanation:
        "Production SBC appliances require declarative supervision so headless nodes recover cleanly after reboots and faults.",
    },
  ],
  node_p7_mesh_ebpf: [
    {
      id: "q_p7_wireguard",
      kind: "mcq",
      prompt:
        "What makes WireGuard especially well-suited for linking field robotics and distributed compute nodes across NATs vs legacy IPsec/OpenVPN?",
      options: [
        { id: "a", label: "Stateless in-kernel UDP cryptography with tiny codebase, fast roaming on IP changes, and low handshake/packet overhead" },
        { id: "b", label: "It disables encryption internally on private LAN subnets" },
        { id: "c", label: "It requires heavyweight Java user-space proxies per TCP socket" },
      ],
      expectedOptionId: "a",
      mistakeTag: "mesh_tunnel_overhead",
      explanation:
        "WireGuard lives inside the Linux kernel network stack with modern ChaCha20/Curve25519 primitives and seamless endpoint roaming.",
    },
    {
      id: "q_p7_ebpf",
      kind: "mcq",
      prompt:
        "Why attach an eBPF/XDP telemetry counter at the NIC driver layer instead of spawning `tcpdump` pipelines in user space on a busy cluster node?",
      options: [
        { id: "a", label: "XDP executes safely verified kernel-space bytecode before sk_buff allocation, enabling line-rate packet inspection/drops with tiny CPU cost" },
        { id: "b", label: "eBPF completely bypasses the Linux kernel verifier at runtime" },
        { id: "c", label: "User-space `tcpdump` cannot inspect UDP packets" },
      ],
      expectedOptionId: "a",
      mistakeTag: "ebpf_vs_userspace_copy",
      explanation:
        "Avoiding kernel-to-userspace packet copies per packet lets eBPF measure or drop flood traffic at near wire speed safely.",
    },
  ],
  node_p7_boss_compute_pool: [
    {
      id: "q_boss7_ray",
      kind: "mcq",
      prompt:
        "When dispatching parallel sensor-fusion or LLM inference jobs across heterogeneous nodes in a Ray/Slurm cluster, how do you prevent memory OOM crashes on smaller SBC workers?",
      options: [
        { id: "a", label: "Declare explicit CPU/RAM/GPU resource requests + placement constraints per task and reject oversized jobs at admission" },
        { id: "b", label: "Enable unlimited swap files on microSD cards" },
        { id: "c", label: "Send every job blindly to all nodes simultaneously in broadcast mode" },
      ],
      expectedOptionId: "a",
      mistakeTag: "cluster_resource_oom",
      explanation:
        "Resource-aware scheduling matches workloads to node RAM/accelerator capacity and keeps tiny edge nodes from thrashing swap.",
    },
    {
      id: "q_boss7_power_budget",
      kind: "mcq",
      prompt:
        "An ESP32-S3 INA226 rack monitor reports total cluster DC draw approaching the power supply fuse limit while temperature climbs. What closed-loop action preserves uptime?",
      options: [
        { id: "a", label: "Report power headroom over MQTT/WebSocket to drain low-priority Ray worker queues and throttle fan cooling up before trip" },
        { id: "b", label: "Increase OLED brightness and disable thermal telemetry polling" },
        { id: "c", label: "Bridge two independent buck outputs together dynamically under peak load" },
      ],
      expectedOptionId: "a",
      mistakeTag: "unmanaged_power_envelope",
      explanation:
        "Closing the telemetry loop from physical Watt sensors back to the cluster scheduler prevents hard breaker/fuse shutdowns.",
    },
  ],
};

/**
 * Custom interactive schematic / architecture fault audits for EVERY node (34/34).
 * Boxes are spaced safely across 440x220 SVG viewport at (130/310, 58/162).
 */
export const SCHEMATIC_SPECS: Record<string, SchematicAuditSpec> = {
  node_p0_soldering: {
    nodeId: "node_p0_soldering",
    title: "Perfboard Soldering & XT60 Pre-Power Audit",
    instructions: "Select the 2 soldering/assembly faults that must be fixed before power-on.",
    hotspots: [
      { id: "hs_p0s_bridge", label: "GPIO12–13 Solder Bridge", x: 130, y: 58, description: "Visible solder blob bridging adjacent 2.54mm header pins.", isFault: true, mistakeTag: "solder_bridge" },
      { id: "hs_p0s_cold", label: "XT60 Cold Ball Joint", x: 310, y: 58, description: "Dull, fractured rosin-starved XT60 cup joint that wiggles.", isFault: true, mistakeTag: "thermal_mass_insufficient", safetyCriticalRule: "verify_iron_stand_and_fume_extraction" },
      { id: "hs_p0s_fillet", label: "Concave Wetted Pin", x: 130, y: 162, description: "Shiny concave solder fillet wetting both pad and pin.", isFault: false },
      { id: "hs_p0s_heatshrink", label: "XT60 Heatshrink Sleeve", x: 310, y: 162, description: "Dual-wall heatshrink insulating both exposed XT60 cups.", isFault: false },
    ],
  },
  node_p0_multimeter: {
    nodeId: "node_p0_multimeter",
    title: "Multimeter Probing Setup Audit",
    instructions: "Catch ALL unsafe multimeter configurations before touching probes to a live 12V battery.",
    hotspots: [
      { id: "hs_p0m_10a", label: "Red Lead in 10A Jack (Parallel)", x: 130, y: 58, description: "Probes placed directly across +12V and GND with lead in 10A current shunt jack.", isFault: true, mistakeTag: "ammeter_parallel_short", safetyCriticalRule: "never_probe_voltage_in_amps_jack" },
      { id: "hs_p0m_live_cont", label: "Beep Mode on Live 12V Rail", x: 310, y: 58, description: "Continuity beep test started while 12V PSU switch is still ON.", isFault: true, mistakeTag: "powered_continuity_probe" },
      { id: "hs_p0m_vdc", label: "Red Lead in VΩmA (DC Volts)", x: 220, y: 162, description: "Dial on DC Volts (20V range), probes across +12V and GND.", isFault: false },
    ],
  },
  node_p0_schematics: {
    nodeId: "node_p0_schematics",
    title: "ESP32-S3 GPIO & Boot Strapping Audit",
    instructions: "Select ALL 3 fatal wiring/datasheet faults in this ESP32-S3 schematic.",
    hotspots: [
      { id: "hs_led_no_res", label: "D1 -> GPIO5 (Direct)", x: 310, y: 58, description: "LED connected to GPIO5 without a series current-limiting resistor.", isFault: true, mistakeTag: "missing_led_resistor" },
      { id: "hs_5v_gpio4", label: "5V Rail -> GPIO4", x: 130, y: 58, description: "5V rail wired straight to 3.3V-tolerant GPIO4 (exceeds Abs Max).", isFault: true, mistakeTag: "gpio_overvoltage", safetyCriticalRule: "respect_3v3_gpio_abs_max" },
      { id: "hs_gpio0_gnd", label: "GPIO0 -> Solid GND", x: 130, y: 162, description: "GPIO0 strapping pin permanently shorted to GND (traps ESP32-S3 in ROM download mode).", isFault: true, mistakeTag: "strapping_pin_conflict" },
      { id: "hs_decoupling", label: "C1 100nF (3V3-GND)", x: 310, y: 162, description: "100nF ceramic decoupling capacitor next to 3V3 pin.", isFault: false },
    ],
  },
  node_p0_boss_sandbox: {
    nodeId: "node_p0_boss_sandbox",
    title: "Phase 0 Boss Perfboard & Wokwi Sign-Off",
    instructions: "Catch the continuity and floating-input wiring hazards before USB power-on.",
    hotspots: [
      { id: "hs_p0b_short", label: "3V3–GND Beep = 0.2Ω", x: 130, y: 58, description: "Continuity beep between 3.3V header and GND return.", isFault: true, mistakeTag: "power_rail_short", safetyCriticalRule: "continuity_zero_bridges_before_power" },
      { id: "hs_p0b_float", label: "Button Pin (No Pull-Up)", x: 310, y: 58, description: "Tactile switch to GND on GPIO14 with no pull-up configured.", isFault: true, mistakeTag: "floating_input_pin" },
      { id: "hs_p0b_led_r", label: "GPIO6 -> 220Ω -> LED", x: 220, y: 162, description: "Series current-limited indicator LED referenced cleanly to GND.", isFault: false },
    ],
  },
  node_p1_ohms_kirchhoff: {
    nodeId: "node_p1_ohms_kirchhoff",
    title: "24V-to-ADC Voltage Divider Audit",
    instructions: "Spot the overvoltage and impedance errors on this battery sense divider.",
    hotspots: [
      { id: "hs_p1o_ratio", label: "R1=10k / R2=10k (24V In)", x: 130, y: 58, description: "Scales 24V down to 12.0V straight into ESP32-S3 ADC1 (destroys 3.3V silicon!).", isFault: true, mistakeTag: "adc_overvoltage", safetyCriticalRule: "adc_input_max_3v3" },
      { id: "hs_p1o_10m", label: "R1=10MΩ / R2=1MΩ (Unbuffered)", x: 310, y: 58, description: "Megaohm divider source impedance distorts SAR ADC sampling cap.", isFault: true, mistakeTag: "divider_loading_effect" },
      { id: "hs_p1o_good", label: "R1=82k / R2=10k + 100nF", x: 220, y: 162, description: "24V * 10 / 92 = 2.61V max with local 100nF sampling cap.", isFault: false },
    ],
  },
  node_p1_mosfet_switching: {
    nodeId: "node_p1_mosfet_switching",
    title: "12V Inductive Fan MOSFET Low-Side Driver Audit",
    instructions: "Identify the fatal circuit omissions before applying 12V power.",
    hotspots: [
      { id: "hs_flyback_missing", label: "12V Fan Coil (Open)", x: 310, y: 58, description: "No flyback diode across the 12V inductive fan coil.", isFault: true, mistakeTag: "missing_flyback_diode", safetyCriticalRule: "flyback_diode_required" },
      { id: "hs_gate_pulldown", label: "MOSFET Gate (Floating)", x: 130, y: 162, description: "Missing 100kΩ gate-to-GND pull-down (fan spins randomly during ESP32 boot).", isFault: true, mistakeTag: "missing_gate_pulldown" },
      { id: "hs_gate_res", label: "R1 220Ω Gate Resistor", x: 130, y: 58, description: "220Ω series resistor limiting GPIO peak charging current.", isFault: false },
      { id: "hs_common_gnd", label: "Star GND Tie", x: 310, y: 162, description: "Common ground linking ESP32-S3 GND and 12V PSU return.", isFault: false },
    ],
  },
  node_p1_power_protection: {
    nodeId: "node_p1_power_protection",
    title: "24V Power Input & Buck Regulation Audit",
    instructions: "Flag every thermal runaway or rail-damage hazard before attaching the ESP32-S3.",
    hotspots: [
      { id: "hs_p1p_ldo", label: "AMS1117 24V -> 3.3V (500mA)", x: 130, y: 58, description: "Drops 20.7V * 0.5A = 10.35W across tiny SOT-223 linear LDO.", isFault: true, mistakeTag: "ldo_thermal_runaway" },
      { id: "hs_p1p_untrim", label: "Unverified Buck Pot -> MCU", x: 310, y: 58, description: "Adjustable buck output wired to 5V pin without unloaded multimeter check.", isFault: true, mistakeTag: "unverified_buck_rail", safetyCriticalRule: "buck_output_voltage_before_mcu" },
      { id: "hs_p1p_tvs", label: "Inline Fuse + TVS + 470uF", x: 220, y: 162, description: "Fused input with transient clamp and local bulk capacitor.", isFault: false },
    ],
  },
  node_p1_motor_drivers_cpp: {
    nodeId: "node_p1_motor_drivers_cpp",
    title: "H-Bridge Motor Power & Control Audit",
    instructions: "Catch the logic-power mismatch and shoot-through wiring errors.",
    hotspots: [
      { id: "hs_p1c_vm", label: "12V VM Tied to VCC Logic", x: 130, y: 58, description: "Motor VM rail bridged into 3.3V logic VCC input on driver.", isFault: true, mistakeTag: "hbridge_vcc_overvoltage", safetyCriticalRule: "prevent_hbridge_shoot_through" },
      { id: "hs_p1c_dec", label: "VM Bulk Cap Omitted", x: 310, y: 58, description: "Zero bulk capacitor on VM near H-bridge for back-EMF regeneration.", isFault: true, mistakeTag: "missing_vm_bulk_cap" },
      { id: "hs_p1c_stby", label: "STBY Pulled to 3.3V Safely", x: 220, y: 162, description: "TB6612FNG logic VCC=3.3V, VM=12V, shared star GND.", isFault: false },
    ],
  },
  node_p1_boss_brownout: {
    nodeId: "node_p1_boss_brownout",
    title: "Stage 1 Power Station Brownout Gatekeeper Audit",
    instructions: "Catch every fault that causes ESP32-S3 brownout resets or magic smoke.",
    hotspots: [
      { id: "hs_boss1_flyback", label: "Cooling Fan Header (No D1)", x: 310, y: 58, description: "Missing reverse-biased Schottky flyback diode across fan terminals.", isFault: true, mistakeTag: "missing_flyback_diode", safetyCriticalRule: "flyback_diode_required" },
      { id: "hs_boss1_bulkcap", label: "5V Buck Out (No Bulk Cap)", x: 130, y: 58, description: "Missing 470uF+ bulk electrolytic capacitor on 5V rail to absorb inrush dips.", isFault: true, mistakeTag: "missing_decoupling_cap", safetyCriticalRule: "bulk_decoupling_prevents_brownout" },
      { id: "hs_boss1_ntc", label: "10k NTC Divider -> ADC1", x: 220, y: 162, description: "10k NTC + 10k reference divider referenced to 3.3V.", isFault: false },
    ],
  },
  node_p2_toolchain_pointers: {
    nodeId: "node_p2_toolchain_pointers",
    title: "Interrupt-Shared Architecture Audit",
    instructions: "Identify the concurrency and ISR bugs in this firmware module architecture.",
    hotspots: [
      { id: "hs_p2t_nonvol", label: "g_pulseCount (No volatile)", x: 130, y: 58, description: "Shared counter mutated in IRAM ISR without `volatile` or atomic read.", isFault: true, mistakeTag: "missing_volatile_keyword", safetyCriticalRule: "volatile_required_for_isr_shared_vars" },
      { id: "hs_p2t_printf", label: "ESP_LOGI Inside ISR", x: 310, y: 58, description: "Blocking UART printf/heap alloc invoked directly inside hardware ISR.", isFault: true, mistakeTag: "blocking_call_in_isr" },
      { id: "hs_p2t_notify", label: "xTaskNotifyFromISR -> Task", x: 220, y: 162, description: "Minimal IRAM ISR signals worker task cleanly.", isFault: false },
    ],
  },
  node_p2_freertos_dualcore: {
    nodeId: "node_p2_freertos_dualcore",
    title: "ESP32-S3 Dual-Core RTOS Task Audit",
    instructions: "Spot the task pinning and blocking anti-patterns that break control determinism.",
    hotspots: [
      { id: "hs_p2f_core0", label: "500Hz PID Pinned Core 0", x: 130, y: 58, description: "Time-critical loop shares Core 0 with Wi-Fi driver spikes.", isFault: true, mistakeTag: "core_affinity_jitter" },
      { id: "hs_p2f_deadlock", label: "AB vs BA Mutex Lock Order", x: 310, y: 58, description: "Task 1 locks I2C->Log; Task 2 locks Log->I2C.", isFault: true, mistakeTag: "freertos_deadlock", safetyCriticalRule: "no_blocking_in_isr_or_control_task" },
      { id: "hs_p2f_queue", label: "Core1 -> xQueue -> Core0", x: 220, y: 162, description: "Non-blocking lock-free snapshot queue bridging sensing and UI.", isFault: false },
    ],
  },
  node_p2_peripherals: {
    nodeId: "node_p2_peripherals",
    title: "ESP32-S3 Silicon Peripheral Pin Assignment Audit",
    instructions: "Catch the strapping/flash pin conflicts on this ESP32-S3 peripheral map.",
    hotspots: [
      { id: "hs_p2p_flash", label: "Motor PWM on GPIO29 (SPI Flash)", x: 130, y: 58, description: "Toggling internal Octal SPI flash/PSRAM pins (GPIO26–37) crashes firmware instantly.", isFault: true, mistakeTag: "flash_pin_conflict" },
      { id: "hs_p2p_adc2", label: "Wi-Fi ON + ADC2 Read", x: 310, y: 58, description: "Using ADC2 while Wi-Fi radio is active causes read contention.", isFault: true, mistakeTag: "adc2_wifi_conflict" },
      { id: "hs_p2p_pcnt", label: "Encoder A/B -> PCNT GPIO4/5", x: 220, y: 162, description: "Dedicated hardware PCNT inputs on clean GPIOs 4 & 5.", isFault: false },
    ],
  },
  node_p2_protocols: {
    nodeId: "node_p2_protocols",
    title: "I2C / SPI Shared Bus Wiring Audit",
    instructions: "Flag the bus level-shift and termination errors on this sensor bus.",
    hotspots: [
      { id: "hs_p2pr_5v", label: "4.7k Pull-Ups Tied to 5.0V", x: 130, y: 58, description: "Pulling open-drain SDA/SCL up to 5V exceeds ESP32-S3 3.3V GPIO limit.", isFault: true, mistakeTag: "i2c_5v_level_mismatch", safetyCriticalRule: "i2c_pullup_to_3v3_not_5v" },
      { id: "hs_p2pr_cs", label: "Shared CS Line Across 2 SPI Slaves", x: 310, y: 58, description: "Two SPI devices share one CS pin, causing MISO bus contention.", isFault: true, mistakeTag: "spi_shared_cs_contention" },
      { id: "hs_p2pr_3v3", label: "4.7k Pull-Ups -> 3.3V", x: 220, y: 162, description: "Clean 3.3V pull-ups with separate SPI CS pins per device.", isFault: false },
    ],
  },
  node_p2_logic_analyzer_ota: {
    nodeId: "node_p2_logic_analyzer_ota",
    title: "Logic Capture, Watchdog & OTA Partition Table Audit",
    instructions: "Select the bugs that cause silent bus lockups or unrecoverable field bricks.",
    hotspots: [
      { id: "hs_p2o_single", label: "Single Factory Slot Only", x: 130, y: 58, description: "Partition table omits second OTA slot — failed flash bricks device.", isFault: true, mistakeTag: "single_slot_ota_brick", safetyCriticalRule: "rollback_ota_partition_on_boot_fail" },
      { id: "hs_p2o_nognd", label: "Logic Probe (Data Only, No GND)", x: 310, y: 58, description: "Logic analyzer probes connected to SDA/SCL without black GND clip.", isFault: true, mistakeTag: "floating_probe_ground" },
      { id: "hs_p2o_twdt", label: "Dual OTA + 3s TWDT Armed", x: 220, y: 162, description: "Boot rollback verified after self-check and TWDT petting active.", isFault: false },
    ],
  },
  node_p2_boss_telemetry: {
    nodeId: "node_p2_boss_telemetry",
    title: "Stage 2 INA226 High-Side Shunt & I2C Audit",
    instructions: "Audit VBUS voltage limits and I2C pull-up voltage levels.",
    hotspots: [
      { id: "hs_ina_vbus", label: "INA226 VBUS = 48V Pack", x: 130, y: 58, description: "48V rail wired to INA226 VBUS (exceeds 36V absolute max rating!).", isFault: true, mistakeTag: "ina226_overvoltage", safetyCriticalRule: "ina226_voltage_rating" },
      { id: "hs_i2c_5v", label: "SDA/SCL Pull-ups -> 5V", x: 310, y: 58, description: "4.7kΩ I2C pull-ups tied to 5V instead of 3.3V.", isFault: true, mistakeTag: "i2c_5v_level_mismatch" },
      { id: "hs_shunt", label: "10mΩ Shunt (V+/V-)", x: 220, y: 162, description: "High-side 10mΩ current shunt connected to IN+ and IN-.", isFault: false },
    ],
  },
  node_p3_statics_thermal: {
    nodeId: "node_p3_statics_thermal",
    title: "Thermal Convection & Mechanical Load Audit",
    instructions: "Identify the airflow and center-of-mass defects in this rig.",
    hotspots: [
      { id: "hs_p3s_dead", label: "Blocked Top/Side Vents", x: 130, y: 58, description: "Intake and exhaust placed 15mm apart on same wall (air short-circuits).", isFault: true, mistakeTag: "airflow_recirculation_deadzone" },
      { id: "hs_p3s_com", label: "Heavy Battery Far Aft CoM", x: 310, y: 58, description: "Battery CoM shifted 40mm off quadcopter center of thrust.", isFault: true, mistakeTag: "unbalanced_com" },
      { id: "hs_p3s_flow", label: "Low Intake -> Heatsink -> High Out", x: 220, y: 162, description: "Direct convective path across FET fins with balanced CoM.", isFault: false },
    ],
  },
  node_p3_actuators: {
    nodeId: "node_p3_actuators",
    title: "ESC / BEC & Servo Power Harness Audit",
    instructions: "Catch the regulator contention and current overload faults.",
    hotspots: [
      { id: "hs_p3a_bec", label: "4x ESC 5V BECs Shorted Together", x: 130, y: 58, description: "All four ESC 5V BEC red wires connected in parallel onto FC rail.", isFault: true, mistakeTag: "parallel_bec_contention" },
      { id: "hs_p3a_servo", label: "SG90 Servo Fed from S3 3.3V LDO", x: 310, y: 58, description: "800mA stall-current servo driven by onboard 3.3V devkit LDO.", isFault: true, mistakeTag: "servo_brownout_mcu" },
      { id: "hs_p3a_signal", label: "Signal + GND + Dedicated 5V Buck", x: 220, y: 162, description: "Clean 3A 5V buck powers servos while ESC signal grounds share reference.", isFault: false },
    ],
  },
  node_p3_dfm_tolerances: {
    nodeId: "node_p3_dfm_tolerances",
    title: "FDM Enclosure Tolerance & IMU Mounting Audit",
    instructions: "Catch the mechanical fit and vibration coupling bugs before 3D printing.",
    hotspots: [
      { id: "hs_p3d_fit", label: "USB-C Cutout 0.00mm Clearance", x: 130, y: 58, description: "Exact nominal cutout binds against FDM perimeter expansion.", isFault: true, mistakeTag: "zero_clearance_fit", safetyCriticalRule: "maintain_3d_print_clearance_02_04mm" },
      { id: "hs_p3d_rigid", label: "Rigid Steel Standoffs on Flight IMU", x: 310, y: 58, description: "Flight controller bolted metal-on-carbon with zero silicone damping.", isFault: true, mistakeTag: "imu_frame_resonance" },
      { id: "hs_p3d_insert", label: "8.5mm Boss + M3 Brass Insert", x: 220, y: 162, description: "Generous boss wall with 0.3mm lid clearance and silicone FC grommets.", isFault: false },
    ],
  },
  node_p3_boss_cad_enclosure: {
    nodeId: "node_p3_boss_cad_enclosure",
    title: "Power Station Enclosure CAD Review",
    instructions: "Flag structural and strain-relief issues before exporting manufacturing STLs.",
    hotspots: [
      { id: "hs_p3b_xt60", label: "Unsupported Floating XT60 Cutout", x: 130, y: 58, description: "XT60 soldered straight to thin PCB with no frame strain-relief clamp.", isFault: true, mistakeTag: "missing_connector_strain_relief" },
      { id: "hs_p3b_free", label: "Sketch With 12 Unconstrained DoF", x: 310, y: 58, description: "Key PCB standoff sketch moves unpredictably when enclosure depth edits.", isFault: true, mistakeTag: "unconstrained_sketch" },
      { id: "hs_p3b_param", label: "VarSet Tolerances (+0.3mm) + Bosses", x: 220, y: 162, description: "Fully constrained parametric case with M3 heat-set standoffs.", isFault: false },
    ],
  },
  node_p4_proprioception: {
    nodeId: "node_p4_proprioception",
    title: "IMU & Encoder Sensor Wiring Audit",
    instructions: "Spot the 3.3V interface and noisy signal routing errors.",
    hotspots: [
      { id: "hs_p4p_5v", label: "5V Quadrature Encoder -> GPIO4", x: 130, y: 58, description: "5V push-pull encoder channel wired straight into 3.3V ESP32-S3 PCNT pin.", isFault: true, mistakeTag: "gpio_overvoltage" },
      { id: "hs_p4p_wire", label: "Unshielded 30cm I2C Next to ESC", x: 310, y: 58, description: "I2C wires bundled against high-current switched BLDC phase leads.", isFault: true, mistakeTag: "i2c_emi_corruption" },
      { id: "hs_p4p_spi", label: "Short 3.3V SPI Bus to IMU", x: 220, y: 162, description: "Compact 4-wire 3.3V SPI harness with local 100nF IMU decoupling.", isFault: false },
    ],
  },
  node_p4_sensor_calibration: {
    nodeId: "node_p4_sensor_calibration",
    title: "Calibration Pipeline & Startup Interlock Audit",
    instructions: "Select the flaws that invalidate field ADC and gyro calibration.",
    hotspots: [
      { id: "hs_p4c_motion", label: "Calibrate Gyro While Held in Hand", x: 130, y: 58, description: "Averages zero-rate gyro offset during arming without checking stillness.", isFault: true, mistakeTag: "uncalibrated_gyro_bias", safetyCriticalRule: "calibrate_gyro_stationary_before_arming" },
      { id: "hs_p4c_raw", label: "Assume Ideal 3300mV Vref Raw ADC", x: 310, y: 58, description: "Ignores ESP32-S3 eFuse ADC curve calibration causing 5–10% voltage error.", isFault: true, mistakeTag: "uncalibrated_adc_vref" },
      { id: "hs_p4c_nvs", label: "Store Verified Offsets in NVS", x: 220, y: 162, description: "Applies eFuse ADC curve fit and stationary-checked IMU offsets.", isFault: false },
    ],
  },
  node_p4_signal_filtering: {
    nodeId: "node_p4_signal_filtering",
    title: "Sensor Fusion & Filter Chain Audit",
    instructions: "Catch the unit conversion and phase-lag traps in this attitude estimator.",
    hotspots: [
      { id: "hs_p4s_units", label: "Sum rad/s Gyro + deg Accel", x: 130, y: 58, description: "Combines `atan2f` radians directly with deg/s gyroscope readings.", isFault: true, mistakeTag: "rad_deg_unit_mismatch" },
      { id: "hs_p4s_lpf", label: "1.5Hz Aggressive LPF on 500Hz Gyro", x: 310, y: 58, description: "Heavy low-pass introduces >45deg phase lag in inner rate loop.", isFault: true, mistakeTag: "excessive_filter_phase_lag" },
      { id: "hs_p4s_comp", label: "0.98*(ang + g*dt) + 0.02*acc", x: 220, y: 162, description: "Matched degree units with fixed dt integration.", isFault: false },
    ],
  },
  node_p4_i2s_audio_espsr: {
    nodeId: "node_p4_i2s_audio_espsr",
    title: "ESP32-S3 I2S Audio Hardware & Pinout Audit",
    instructions: "Identify the fatal audio wiring errors on INMP441 and MAX98357A.",
    hotspots: [
      { id: "hs_p4i_lr", label: "INMP441 L/R Pin Left Floating", x: 130, y: 58, description: "Left/Right slot pin left unconnected on breadboard.", isFault: true, mistakeTag: "floating_lr_select" },
      { id: "hs_p4i_5v", label: "INMP441 VDD Tied to 5.0V", x: 310, y: 58, description: "Microphone VDD wired to 5V instead of 3.3V (kills mic & back-feeds GPIO).", isFault: true, mistakeTag: "mic_5v_overvoltage" },
      { id: "hs_p4i_amp", label: "MAX98357A on 5V + 470uF Cap", x: 220, y: 162, description: "Class-D amp fed by decoupled 5V rail while mic VDD & L/R tie to 3.3V/GND.", isFault: false },
    ],
  },
  node_p4_boss_ai_agent: {
    nodeId: "node_p4_boss_ai_agent",
    title: "AI Desk Agent Audio + Relay Hardware Audit",
    instructions: "Identify the speaker feedback and inductive coil flyback hazards.",
    hotspots: [
      { id: "hs_p4b_relay", label: "Bare 5V Relay Coil -> FET (No Diode)", x: 130, y: 58, description: "Relay solenoid driven without reverse flyback diode.", isFault: true, mistakeTag: "missing_flyback_diode", safetyCriticalRule: "flyback_diode_required" },
      { id: "hs_p4b_echo", label: "WakeNet Armed During TTS Output", x: 310, y: 58, description: "Speaker output re-triggers wake word in continuous self-loop.", isFault: true, mistakeTag: "audio_feedback_loop" },
      { id: "hs_p4b_gate", label: "Gated Mic + Opto Relay + Clamped Servo", x: 220, y: 162, description: "Bounded servo range [10..170] and playback mic gate.", isFault: false },
    ],
  },
  node_p5_control_fsm: {
    nodeId: "node_p5_control_fsm",
    title: "Flight Safety FSM Transition Audit",
    instructions: "Spot every dangerous state-machine shortcut.",
    hotspots: [
      { id: "hs_p5f_arm", label: "IDLE -> ARMED at Any Throttle", x: 130, y: 58, description: "Allows arming even when throttle stick is >50%.", isFault: true, mistakeTag: "unsafe_arm_on_boot", safetyCriticalRule: "arm_only_at_zero_throttle" },
      { id: "hs_p5f_los", label: "Hold Last Command Forever on RC Loss", x: 310, y: 58, description: "Ignores radio heartbeat timeout beyond 250ms.", isFault: true, mistakeTag: "missing_failsafe_timeout" },
      { id: "hs_p5f_safe", label: "Zero-Throttle + Healthy IMU -> ARMED", x: 220, y: 162, description: "Forces FAILSAFE instantly if signalLost or flip-angle limit trips.", isFault: false },
    ],
  },
  node_p5_discrete_pid_cpp: {
    nodeId: "node_p5_discrete_pid_cpp",
    title: "Discrete PID Loop Stability Audit",
    instructions: "Catch the windup and derivative-kick traps inside this PID block.",
    hotspots: [
      { id: "hs_p5p_windup", label: "Unbounded Integral Accumulator", x: 130, y: 58, description: "Integral sums without `dt` scaling or `[-maxI, maxI]` clamp.", isFault: true, mistakeTag: "integral_windup_unclamped", safetyCriticalRule: "clamp_integral_anti_windup" },
      { id: "hs_p5p_kick", label: "D-Term on d(Error)/dt", x: 310, y: 58, description: "Setpoint step spikes D output wildly against physical inertia.", isFault: true, mistakeTag: "derivative_kick" },
      { id: "hs_p5p_clean", label: "Clamped I*dt + D-on-Measurement", x: 220, y: 162, description: "Fixed dt update with anti-windup and measurement derivative.", isFault: false },
    ],
  },
  node_p5_boss_drone_flight: {
    nodeId: "node_p5_boss_drone_flight",
    title: "Quadcopter Pre-Flight Airframe & Mixer Audit",
    instructions: "Catch the pre-flight hazards before untethered bench hover.",
    hotspots: [
      { id: "hs_p5b_props", label: "USB Telemetry Tuning With Props On", x: 130, y: 58, description: "Flashing and testing untested mixer code indoors with propellers attached.", isFault: true, mistakeTag: "props_on_bench_hazard", safetyCriticalRule: "props_off_before_firmware_flash" },
      { id: "hs_p5b_mix", label: "All 4 Motors Spin CW Direction", x: 310, y: 58, description: "Opposite corner pairs lack CCW counter-rotation for yaw balance.", isFault: true, mistakeTag: "motor_spin_direction_error" },
      { id: "hs_p5b_tether", label: "Props-Off Mixer Check + Tethered Rig", x: 220, y: 162, description: "Verified X-quad CW/CCW spin before tethered balance testing.", isFault: false },
    ],
  },
  node_p6_battery_bms: {
    nodeId: "node_p6_battery_bms",
    title: "6S LiFePO4 30A+ BMS Safety Audit",
    instructions: "Identify lethal balance tap and wire-gauge faults before connecting pack.",
    hotspots: [
      { id: "hs_bms_swap", label: "Balance Harness B2/B3 Swapped", x: 130, y: 58, description: "Adjacent balance taps B2 and B3 swapped — direct cell-to-cell short!", isFault: true, mistakeTag: "lithium_pack_short", safetyCriticalRule: "no_lithium_short" },
      { id: "hs_bms_awg", label: "22AWG Main Discharge Lead", x: 310, y: 58, description: "22AWG wire rated < 7A used on a 35A continuous discharge path.", isFault: true, mistakeTag: "undersized_awg" },
      { id: "hs_bms_fuse", label: "40A Inline ANL/MIDI Fuse", x: 220, y: 162, description: "Main positive inline fuse positioned close to B+ terminal.", isFault: false },
    ],
  },
  node_p6_kicad_schematic: {
    nodeId: "node_p6_kicad_schematic",
    title: "KiCad Hierarchical Schematic ERC Audit",
    instructions: "Spot the symbol/ERC issues before moving into PCB layout.",
    hotspots: [
      { id: "hs_p6k_fet", label: "Unverified TO-220 GDS Pin Map", x: 130, y: 58, description: "Generic schematic symbol pin 1/2/3 contradicts selected MOSFET datasheet.", isFault: true, mistakeTag: "swapped_mosfet_footprint_pins", safetyCriticalRule: "verify_pin1_and_footprint_courtyard" },
      { id: "hs_p6k_flag", label: "External XT60 Rail (No PWR_FLAG)", x: 310, y: 58, description: "ERC fails with undriven Power Input pin error.", isFault: true, mistakeTag: "missing_pwr_flag" },
      { id: "hs_p6k_strap", label: "10k Pull-Up on GPIO0 + EN RC", x: 220, y: 162, description: "Clean auto-reset strapping + 100nF decoupling per VDD pin.", isFault: false },
    ],
  },
  node_p6_pcb_layout_drc: {
    nodeId: "node_p6_pcb_layout_drc",
    title: "High-Current 2oz Copper PCB Layout Audit",
    instructions: "Identify trace ampacity and switching-noise violations.",
    hotspots: [
      { id: "hs_p6l_thin", label: "0.25mm Trace Carrying 25A Discharge", x: 130, y: 58, description: "Thin signal trace acts like a PCB heater/fuse at 25A.", isFault: true, mistakeTag: "undersized_power_trace", safetyCriticalRule: "high_current_trace_width_and_clearance" },
      { id: "hs_p6l_split", label: "Split Ground Under Buck Switch Node", x: 310, y: 58, description: "Routing unrelated traces through ground plane right under inductor loop.", isFault: true, mistakeTag: "high_di_dt_loop_emi" },
      { id: "hs_p6l_pour", label: "Continuous Ground Plane + Polygon Pour", x: 220, y: 162, description: "Wide stitched copper pours sized to IPC-2152 with tight loop area.", isFault: false },
    ],
  },
  node_p6_boss_carrier_pcb: {
    nodeId: "node_p6_boss_carrier_pcb",
    title: "ESP32-S3 Carrier PCB Pre-Fab Sign-Off Audit",
    instructions: "Audit RF keepout, Kelvin shunt routing, and inductive protection.",
    hotspots: [
      { id: "hs_pcb_flyback", label: "Fan Driver Header (No D1)", x: 310, y: 58, description: "Fan MOSFET drain missing onboard flyback diode footprint.", isFault: true, mistakeTag: "missing_flyback_diode", safetyCriticalRule: "flyback_diode_required" },
      { id: "hs_pcb_kelvin", label: "INA226 Sense on Pour", x: 130, y: 162, description: "Sense traces tap wide copper pour instead of inner shunt pads (loses Kelvin accuracy).", isFault: true, mistakeTag: "missing_kelvin_routing" },
      { id: "hs_pcb_rf", label: "S3 Antenna Pour Zone (Copper Under)", x: 130, y: 58, description: "Ground copper accidentally poured underneath ESP32-S3 PCB antenna.", isFault: true, mistakeTag: "antenna_keepout_violated" },
      { id: "hs_pcb_uvlo", label: "Fused Input + TVSs + Shunt Stitches", x: 310, y: 162, description: "Clean input protection and stitched thermal vias.", isFault: false },
    ],
  },
  node_p7_embedded_linux: {
    nodeId: "node_p7_embedded_linux",
    title: "Hybrid Linux + MCU Edge Architecture Audit",
    instructions: "Catch the real-time determinism and process management faults.",
    hotspots: [
      { id: "hs_p7l_rt", label: "Python User-Space 1kHz Rotor PID", x: 130, y: 58, description: "Running hard real-time ESC control directly in non-RT Python.", isFault: true, mistakeTag: "realtime_os_split_confusion" },
      { id: "hs_p7l_tmux", label: "Manual Shell Script (No Restart Policy)", x: 310, y: 58, description: "Cluster agent dies permanently after reboot or transient error.", isFault: true, mistakeTag: "unmanaged_background_process" },
      { id: "hs_p7l_sysd", label: "Systemd Watchdog + S3 RT UART Bridge", x: 220, y: 162, description: "ESP32-S3 owns real-time hardware; Linux supervises network/AI cleanly.", isFault: false },
    ],
  },
  node_p7_mesh_ebpf: {
    nodeId: "node_p7_mesh_ebpf",
    title: "WireGuard Mesh & Cluster Security Audit",
    instructions: "Identify exposed cluster surfaces and monitoring bottlenecks.",
    hotspots: [
      { id: "hs_p7m_plain", label: "Unencrypted Redis/Ray Port on WAN", x: 130, y: 58, description: "Exposing Ray head dashboard/ports directly on public NIC without mesh ACLs.", isFault: true, mistakeTag: "unencrypted_cluster_exposure" },
      { id: "hs_p7m_copy", label: "User-Space Packet Regex on 10Gbps NIC", x: 310, y: 58, description: "Saturates SBC CPU copying every packet to user-space instead of XDP/eBPF.", isFault: true, mistakeTag: "ebpf_vs_userspace_copy" },
      { id: "hs_p7m_wg", label: "wg0 Mesh + XDP Kernel Counters", x: 220, y: 162, description: "Traffic bound exclusively to encrypted WireGuard `wg0` interface.", isFault: false },
    ],
  },
  node_p7_boss_compute_pool: {
    nodeId: "node_p7_boss_compute_pool",
    title: "Compute Cluster + Power Telemetry Safety Audit",
    instructions: "Catch OOM/power-trip failure modes across hardware and orchestration.",
    hotspots: [
      { id: "hs_p7b_oom", label: "Unbounded GPU/RAM Worker Jobs", x: 130, y: 58, description: "Dispatching unbounded memory jobs onto 4GB ARM SBCs without resource tags.", isFault: true, mistakeTag: "cluster_resource_oom" },
      { id: "hs_p7b_fuse", label: "Ignore 95% Power Rail Telemetry Warning", x: 310, y: 58, description: "No throttle hook wired from INA226 power station monitor to Ray scheduler.", isFault: true, mistakeTag: "unmanaged_power_envelope" },
      { id: "hs_p7b_drain", label: "Telemetry-Triggered Queue Shed + Temp Safe", x: 220, y: 162, description: "Gracefully drains low-priority work before exceeding DC rail budget.", isFault: false },
    ],
  },
};

/**
 * 10 interactive C++ firmware debugging labs verified inside Docker/native g++.
 */
export const CPP_CHALLENGES: Record<string, CppChallengeSpec> = {
  node_p1_motor_drivers_cpp: {
    challengeId: "cpp_p1_clamp",
    nodeId: "node_p1_motor_drivers_cpp",
    title: "Fix Signed Motor Throttle Clamp",
    prompt:
      "clampPwmDuty() currently casts negative values straight to uint8_t so -5 wraps to 251 (full forward!). Fix clampPwmDuty(int16_t raw) so values < 0 return 0 and values > 255 return 255.",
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
  node_p2_peripherals: {
    challengeId: "cpp_p2_adc_mv",
    nodeId: "node_p2_peripherals",
    title: "Fix 16-Bit ADC Millivolt Multiplication Overflow",
    prompt:
      "adcRawToMv(raw, vrefMv) overflows uint16_t because 3500 * 3300 > 65535. Promote multiplication to uint32_t and clamp raw <= 4095.",
    starterCode: `#include <cstdint>

inline uint16_t adcRawToMv(uint16_t raw, uint16_t vrefMv) {
  // BUG: 16-bit multiplication wraps and raw > 4095 isn't clamped
  uint16_t prod = raw * vrefMv;
  return static_cast<uint16_t>(prod / 4095);
}
`,
    harnessCpp: `#include "esp_mock.hpp"
#include "solution.hpp"

int main() {
  CHECK(adcRawToMv(0, 3300) == 0, "adc_zero");
  CHECK(adcRawToMv(4095, 3300) == 3300, "int16_math_overflow");
  CHECK(adcRawToMv(2047, 3300) >= 1648 && adcRawToMv(2047, 3300) <= 1651, "adc_midpoint");
  CHECK(adcRawToMv(5000, 3300) == 3300, "adc_overrange_clamp");
  return g_failed == 0 ? 0 : 1;
}
`,
    expectedMistakeTags: ["int16_math_overflow", "adc_overrange_clamp"],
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
  node_p4_sensor_calibration: {
    challengeId: "cpp_p4_gyro_bias",
    nodeId: "node_p4_sensor_calibration",
    title: "Fix Zero-Rate Gyro Bias Averaging & Deadband",
    prompt:
      "computeGyroBias() currently divides by (count - 1) and applyDeadband() compares rawRate without subtracting bias first. Fix both functions safely.",
    starterCode: `#include <cmath>

inline float computeGyroBias(const float* samples, int count) {
  if (!samples || count <= 0) return 0.0f;
  float sum = 0.0f;
  for (int i = 0; i < count; ++i) sum += samples[i];
  // BUG 1: off-by-one divisor (crashes when count == 1 and skews mean)
  return sum / static_cast<float>(count - 1);
}

inline float applyGyroCalibration(float rawRate, float bias, float deadband) {
  // BUG 2: subtracts deadband check before subtracting bias!
  if (std::fabs(rawRate) < deadband) return 0.0f;
  return rawRate - bias;
}
`,
    harnessCpp: `#include "esp_mock.hpp"
#include "solution.hpp"

int main() {
  float s[4] = {1.2f, 1.4f, 1.3f, 1.3f};
  float b = computeGyroBias(s, 4);
  CHECK(std::fabs(b - 1.3f) < 0.001f, "uncalibrated_gyro_bias");
  float one[1] = {0.5f};
  CHECK(std::fabs(computeGyroBias(one, 1) - 0.5f) < 0.001f, "single_sample_div_zero");
  CHECK(applyGyroCalibration(1.32f, 1.3f, 0.05f) == 0.0f, "deadband_before_bias");
  CHECK(std::fabs(applyGyroCalibration(5.3f, 1.3f, 0.05f) - 4.0f) < 0.001f, "active_rate_ok");
  return g_failed == 0 ? 0 : 1;
}
`,
    expectedMistakeTags: ["uncalibrated_gyro_bias", "deadband_before_bias"],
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
  node_p6_battery_bms: {
    challengeId: "cpp_p6_bms_hyst",
    nodeId: "node_p6_battery_bms",
    title: "Fix BMS Under-Voltage Latch Hysteresis",
    prompt:
      "Cut off discharge (`return true` meaning latchedOff) whenever minCellMv <= 2800.0f. Once latchedOff == true, KEEP discharge cut off until minCellMv >= 3150.0f so unloaded cell rebound does not chatter!",
    starterCode: `inline bool shouldLatchBmsOff(bool currentlyLatchedOff, float minCellMv) {
  // BUG: lacks hysteresis; reconnects immediately at 2801mV causing load-sag chatter
  return minCellMv <= 2800.0f;
}
`,
    harnessCpp: `#include "esp_mock.hpp"
#include "solution.hpp"

int main() {
  CHECK(shouldLatchBmsOff(false, 2750.0f) == true, "uvlo_trip");
  CHECK(shouldLatchBmsOff(false, 2900.0f) == false, "healthy_cell_stay_on");
  CHECK(shouldLatchBmsOff(true, 3050.0f) == true, "bms_chatter_no_hysteresis");
  CHECK(shouldLatchBmsOff(true, 3200.0f) == false, "hysteresis_recovery_ok");
  return g_failed == 0 ? 0 : 1;
}
`,
    expectedMistakeTags: ["bms_chatter_no_hysteresis"],
  },
};

/**
 * Beginner-friendly ("amateur" tier) concept checks across all 34 modules.
 * Directly answerable from each module's "essentials" resources and core rules.
 */
export const AMATEUR_NODE_MCQS: Record<string, DrillQuestion[]> = {
  node_p0_soldering: [
    {
      id: "q_ama_p0_solder_1",
      kind: "mcq",
      prompt: "What does a healthy, reliable through-hole solder joint look like?",
      options: [
        { id: "a", label: "Smooth, shiny, and slightly concave around the pin and pad" },
        { id: "b", label: "Dull, chalky, and shaped like a round ball sitting on top of the pad" },
        { id: "c", label: "Spreading across neighboring pins so they are electrically joined" },
      ],
      expectedOptionId: "a",
      mistakeTag: "cold_solder_joint",
      explanation: "A proper solder fillet is bright and concave because molten solder wetted both the copper pad and pin cleanly.",
    },
    {
      id: "q_ama_p0_solder_2",
      kind: "mcq",
      prompt: "Why do we apply soldering flux when joining copper wires or header pins?",
      options: [
        { id: "a", label: "To melt plastic insulation off the wire automatically" },
        { id: "b", label: "To remove surface oxides so molten solder flows and wets the metal" },
        { id: "c", label: "To insulate the finished joint like heat-shrink tubing" },
      ],
      expectedOptionId: "b",
      mistakeTag: "thermal_mass_insufficient",
      explanation: "Flux strips oxidation and lowers surface tension so solder flows smoothly into a strong joint.",
    },
  ],
  node_p0_multimeter: [
    {
      id: "q_ama_p0_dmm_1",
      kind: "mcq",
      prompt: "Before plugging in power on a newly built board, how do you check if 5V and GND are shorted together?",
      options: [
        { id: "a", label: "Set the multimeter to continuity/ohms with all power disconnected and probe 5V to GND" },
        { id: "b", label: "Connect USB power and watch if the laptop reboots" },
        { id: "c", label: "Set the meter to DC Amps and touch 5V to GND directly" },
      ],
      expectedOptionId: "a",
      mistakeTag: "power_without_continuity_check",
      explanation: "Always check continuity or resistance unpowered first so a dead short never sees power.",
    },
    {
      id: "q_ama_p0_dmm_2",
      kind: "mcq",
      prompt: "Which multimeter dial setting and probe jacks measure battery DC voltage safely?",
      options: [
        { id: "a", label: "DC Volts (V⎓) with red lead in VΩmA and black lead in COM, probed in parallel" },
        { id: "b", label: "10A jack with red and black leads across + and - terminals" },
        { id: "c", label: "Continuity beep mode across a powered 12V battery" },
      ],
      expectedOptionId: "a",
      mistakeTag: "never_probe_voltage_in_amps_jack",
      explanation: "Voltage is always measured in parallel using the VΩmA jack on DC Volts; probing voltage on the 10A jack creates a dead short.",
    },
  ],
  node_p0_schematics: [
    {
      id: "q_ama_p0_sch_1",
      kind: "mcq",
      prompt: "On a schematic, how do you tell whether two crossing wires are electrically connected or simply passing over each other?",
      options: [
        { id: "a", label: "A solid junction dot means connected; no dot means they pass without touching" },
        { id: "b", label: "Every crossing line in a schematic is automatically soldered together" },
        { id: "c", label: "Only dashed lines represent electrical connections" },
      ],
      expectedOptionId: "a",
      mistakeTag: "schematic_junction_confusion",
      explanation: "Standard schematics only connect crossing wires where an explicit junction dot (or shared net label) appears.",
    },
    {
      id: "q_ama_p0_sch_2",
      kind: "mcq",
      prompt: "When checking an ESP32-S3 or IC datasheet before wiring it to a 5V rail, which section tells you if 5V will destroy a 3.3V GPIO pin?",
      options: [
        { id: "a", label: "Absolute Maximum Ratings table" },
        { id: "b", label: "Mechanical tape-and-reel packaging diagram" },
        { id: "c", label: "Ordering part number suffix guide" },
      ],
      expectedOptionId: "a",
      mistakeTag: "datasheet_abs_max_ignored",
      explanation: "Absolute Maximum Ratings specify hard voltage/current limits that cause permanent silicon damage if exceeded.",
    },
  ],
  node_p0_boss_sandbox: [
    {
      id: "q_ama_p0_boss_1",
      kind: "mcq",
      prompt: "Why should a microcontroller GPIO pin driving a standard LED always have a series current-limiting resistor?",
      options: [
        { id: "a", label: "To limit current so neither the LED nor the GPIO pin burns out" },
        { id: "b", label: "To boost a 3.3V GPIO up to 12V" },
        { id: "c", label: "To invert digital LOW into digital HIGH" },
      ],
      expectedOptionId: "a",
      mistakeTag: "missing_current_limit_resistor",
      explanation: "Once forward voltage is reached, LEDs draw excessive current unless limited by a series resistor.",
    },
    {
      id: "q_ama_p0_boss_2",
      kind: "mcq",
      prompt: "What must always be verified between a perfboard's supply rail and ground before applying bench power for the first time?",
      options: [
        { id: "a", label: "No dead short exists between power and ground (high resistance / no beep)" },
        { id: "b", label: "Power and ground buzz together on continuity mode" },
        { id: "c", label: "Every GPIO pin reads 0Ω directly to 5V" },
      ],
      expectedOptionId: "a",
      mistakeTag: "pre_power_short_unverified",
      explanation: "Verifying an open circuit (or normal high resistance) between power and ground catches solder bridges before power-on.",
    },
  ],
  node_p1_ohms_kirchhoff: [
    {
      id: "q_ama_p1_ohm_1",
      kind: "mcq",
      prompt: "According to Ohm's Law (V = I × R), if resistance stays the same and you double the voltage across a resistor, what happens to current?",
      options: [
        { id: "a", label: "Current doubles" },
        { id: "b", label: "Current drops by half" },
        { id: "c", label: "Current stays exactly zero" },
      ],
      expectedOptionId: "a",
      mistakeTag: "ohms_law_misapplied",
      explanation: "Since I = V / R, current scales linearly with voltage for a fixed resistor.",
    },
    {
      id: "q_ama_p1_ohm_2",
      kind: "mcq",
      prompt: "Why do we add a pull-up or pull-down resistor to a mechanical push-button connected to a microcontroller input?",
      options: [
        { id: "a", label: "So the input pin stays at a known HIGH or LOW state instead of floating randomly when open" },
        { id: "b", label: "To convert DC battery power into AC" },
        { id: "c", label: "To make the button press faster in mechanical springs" },
      ],
      expectedOptionId: "a",
      mistakeTag: "floating_input_no_pullup",
      explanation: "An unconnected CMOS input floats and picks up electrical noise; a pull resistor defines its idle logic level.",
    },
  ],
  node_p1_mosfet_switching: [
    {
      id: "q_ama_p1_fet_1",
      kind: "mcq",
      prompt: "Why do we use a MOSFET between an ESP32-S3 GPIO pin and a 12V high-current solenoid or motor instead of powering the load directly from the GPIO?",
      options: [
        { id: "a", label: "A microcontroller GPIO can only supply ~20–40mA at 3.3V, whereas a MOSFET switches amps safely" },
        { id: "b", label: "A MOSFET generates 12V electricity from air" },
        { id: "c", label: "GPIO pins only work on AC voltages" },
      ],
      expectedOptionId: "a",
      mistakeTag: "gpio_overcurrent_overload",
      explanation: "A GPIO provides only a small logic signal to the MOSFET gate, letting the MOSFET carry heavy load current.",
    },
    {
      id: "q_ama_p1_fet_2",
      kind: "mcq",
      prompt: "What does a flyback (freewheeling) diode connected in reverse parallel across an inductive coil (relay, solenoid, DC motor) prevent?",
      options: [
        { id: "a", label: "High-voltage inductive spikes when switching off from damaging the MOSFET" },
        { id: "b", label: "The battery from charging too slowly" },
        { id: "c", label: "The MOSFET gate from heating during steady on-time" },
      ],
      expectedOptionId: "a",
      mistakeTag: "missing_flyback_diode",
      explanation: "Coils fight sudden current cut-off with large voltage spikes; the flyback diode safely recirculates that energy.",
    },
  ],
  node_p1_power_protection: [
    {
      id: "q_ama_p1_pwr_1",
      kind: "mcq",
      prompt: "When stepping 24V down to 3.3V at 500mA+, why is a switching buck converter preferred over a linear LDO regulator?",
      options: [
        { id: "a", label: "An LDO wastes the extra voltage as heat (P = (Vin - Vout) × I), whereas a buck switches efficiently" },
        { id: "b", label: "Linear LDOs cannot step voltages down, only up" },
        { id: "c", label: "Buck converters require zero inductors or capacitors" },
      ],
      expectedOptionId: "a",
      mistakeTag: "ldo_thermal_runaway",
      explanation: "Dropping 20.7V at 0.5A in an LDO burns over 10W of heat, while a buck converter achieves ~85–95% efficiency.",
    },
    {
      id: "q_ama_p1_pwr_2",
      kind: "mcq",
      prompt: "Where should small 100nF (0.1µF) ceramic decoupling capacitors be placed on a PCB?",
      options: [
        { id: "a", label: "As close as possible to the IC's VCC and GND pins" },
        { id: "b", label: "Six inches away at the far end of the power cable" },
        { id: "c", label: "Connected only in series with the I2C data line" },
      ],
      expectedOptionId: "a",
      mistakeTag: "decoupling_far_from_ic",
      explanation: "Placing 100nF ceramic caps right next to IC supply pins minimizes trace inductance and supplies fast current bursts.",
    },
  ],
  node_p1_motor_drivers_cpp: [
    {
      id: "q_ama_p1_hbr_1",
      kind: "mcq",
      prompt: "What does an H-bridge motor driver (like TB6612FNG or DRV8833) allow a microcontroller to do that a single MOSFET cannot?",
      options: [
        { id: "a", label: "Reverse motor spin direction (forward & reverse) as well as control speed via PWM" },
        { id: "b", label: "Step 3.3V up to 240V AC mains" },
        { id: "c", label: "Compile C++ code directly on the motor shaft" },
      ],
      expectedOptionId: "a",
      mistakeTag: "hbridge_direction_confusion",
      explanation: "Four switches arranged in an H let current flow either direction through the motor terminals.",
    },
    {
      id: "q_ama_p1_hbr_2",
      kind: "mcq",
      prompt: "Why do motor driver boards separate VM (motor power) from VCC (logic power)?",
      options: [
        { id: "a", label: "So high motor voltages and noise don't fry the 3.3V logic circuitry inside the driver or MCU" },
        { id: "b", label: "So the user can omit connecting a common ground reference completely" },
        { id: "c", label: "Because VCC runs only on alternating current" },
      ],
      expectedOptionId: "a",
      mistakeTag: "vm_vcc_rail_confusion",
      explanation: "Motors run cleanly at higher voltages (e.g., 6–12V on VM) while control inputs stay safe at 3.3V (VCC).",
    },
  ],
  node_p1_boss_brownout: [
    {
      id: "q_ama_p1_boss_1",
      kind: "mcq",
      prompt: "Why does an ESP32-S3 suddenly reboot with a 'Brownout Reset' when a DC motor or Wi-Fi radio kicks on?",
      options: [
        { id: "a", label: "A sudden current spike pulled the 3.3V rail below the chip's safe minimum voltage" },
        { id: "b", label: "The LED brightness was set above 50% PWM" },
        { id: "c", label: "Flash memory filled up with comments from source code" },
      ],
      expectedOptionId: "a",
      mistakeTag: "inrush_brownout_sag",
      explanation: "Inrush currents dip weak power rails; adequate regulator current capacity plus bulk/ceramic decoupling stabilizes 3.3V.",
    },
    {
      id: "q_ama_p1_boss_2",
      kind: "mcq",
      prompt: "What should ALWAYS be connected together across separate 12V motor power and 3.3V USB logic supplies unless optically isolated?",
      options: [
        { id: "a", label: "A shared common ground (GND) reference" },
        { id: "b", label: "The 12V positive wire tied directly to 3.3V" },
        { id: "c", label: "A fuse linking GPIO0 straight to motor +12V" },
      ],
      expectedOptionId: "a",
      mistakeTag: "missing_common_ground",
      explanation: "Voltage signals only make sense relative to a shared ground reference between controller and driver.",
    },
  ],
  node_p2_toolchain_pointers: [
    {
      id: "q_ama_p2_ptr_1",
      kind: "mcq",
      prompt: "In embedded C/C++, what does adding the `volatile` keyword to a variable shared with an interrupt (ISR) tell the compiler?",
      options: [
        { id: "a", label: "Re-read the variable from memory every time because hardware or an ISR can change it unexpectedly" },
        { id: "b", label: "Store the variable permanently inside flash even after power loss" },
        { id: "c", label: "Automatically multiply the integer by 3.3V" },
      ],
      expectedOptionId: "a",
      mistakeTag: "missing_volatile_isr_shared",
      explanation: "Without `volatile`, the compiler can cache a register value and never notice an ISR updated the variable.",
    },
    {
      id: "q_ama_p2_ptr_2",
      kind: "mcq",
      prompt: "In C++, what does `&x` evaluate to when `x` is a normal `int` variable?",
      options: [
        { id: "a", label: "The memory address where `x` is stored" },
        { id: "b", label: "The value of `x` doubled" },
        { id: "c", label: "A hardware GPIO pin interrupt" },
      ],
      expectedOptionId: "a",
      mistakeTag: "pointer_address_confusion",
      explanation: "`&` is the address-of operator, giving a pointer (`int*`) pointing to `x`'s location in RAM.",
    },
  ],
  node_p2_freertos_dualcore: [
    {
      id: "q_ama_p2_rtos_1",
      kind: "mcq",
      prompt: "Why is `vTaskDelay()` preferred over a blocking busy loop like `for(volatile int i=0; i<1e7; i++);` inside a FreeRTOS task?",
      options: [
        { id: "a", label: "`vTaskDelay()` yields the CPU so other tasks (and the idle watchdog) can run while waiting" },
        { id: "b", label: "`vTaskDelay()` puts the entire microcontroller permanently to sleep until reset" },
        { id: "c", label: "Busy loops draw zero milliamps on battery" },
      ],
      expectedOptionId: "a",
      mistakeTag: "twdt_idle_starvation",
      explanation: "Yielding allows the RTOS scheduler to run lower-priority tasks and feed the idle watchdog cleanly.",
    },
    {
      id: "q_ama_p2_rtos_2",
      kind: "mcq",
      prompt: "When two FreeRTOS tasks both want to read or modify the same shared sensor struct, what primitive prevents corrupted half-written data?",
      options: [
        { id: "a", label: "A mutex or queue protecting access" },
        { id: "b", label: "Printing text to UART faster" },
        { id: "c", label: "Using shorter variable names" },
      ],
      expectedOptionId: "a",
      mistakeTag: "shared_state_race_condition",
      explanation: "Queues pass copies safely between tasks, and mutexes ensure only one task modifies shared data at a time.",
    },
  ],
  node_p2_peripherals: [
    {
      id: "q_ama_p2_periph_1",
      kind: "mcq",
      prompt: "What does increasing PWM duty cycle from 25% to 75% do to average power delivered to a DC motor or LED?",
      options: [
        { id: "a", label: "Increases average ON time from one-quarter to three-quarters, raising speed or brightness" },
        { id: "b", label: "Changes the microcontroller supply voltage from 3.3V to 7.5V" },
        { id: "c", label: "Stops the PWM timer completely" },
      ],
      expectedOptionId: "a",
      mistakeTag: "pwm_duty_misunderstood",
      explanation: "Duty cycle is the percentage of each switching period spent HIGH (ON).",
    },
    {
      id: "q_ama_p2_periph_2",
      kind: "mcq",
      prompt: "Why does an ESP32-S3 hardware Pulse Counter (PCNT) count fast encoder edges more reliably than `digitalRead()` polling?",
      options: [
        { id: "a", label: "PCNT counts pulses directly in dedicated silicon hardware without waiting on CPU loops" },
        { id: "b", label: "PCNT only works for Wi-Fi packets" },
        { id: "c", label: "PCNT requires unplugging the USB cable first" },
      ],
      expectedOptionId: "a",
      mistakeTag: "software_polling_missed_edges",
      explanation: "Hardware counters latch edges autonomously even while CPU tasks handle networking or math.",
    },
  ],
  node_p2_protocols: [
    {
      id: "q_ama_p2_bus_1",
      kind: "mcq",
      prompt: "Why do I2C SDA and SCL lines require pull-up resistors to VCC (e.g., 3.3V)?",
      options: [
        { id: "a", label: "I2C devices only pull lines LOW (open-drain), so pull-ups are needed to bring lines back HIGH" },
        { id: "b", label: "To limit 240V AC spikes on I2C sensors" },
        { id: "c", label: "Because I2C transmits at 100MHz using push-pull RF signals" },
      ],
      expectedOptionId: "a",
      mistakeTag: "i2c_missing_pullups",
      explanation: "Open-drain outputs pull low cleanly without bus contention; passive pull-ups return idle lines high.",
    },
    {
      id: "q_ama_p2_bus_2",
      kind: "mcq",
      prompt: "How does an I2C master tell multiple sensors sharing the same two wires (SDA, SCL) which sensor it wants to talk to?",
      options: [
        { id: "a", label: "By sending each sensor's unique 7-bit I2C address at the start of the transaction" },
        { id: "b", label: "By wiring a separate CS (Chip Select) pin for every I2C device" },
        { id: "c", label: "By changing UART baud rate between sensors" },
      ],
      expectedOptionId: "a",
      mistakeTag: "i2c_vs_spi_addressing",
      explanation: "I2C addresses devices in software over the bus, whereas SPI uses dedicated hardware CS lines per peripheral.",
    },
  ],
  node_p2_logic_analyzer_ota: [
    {
      id: "q_ama_p2_la_1",
      kind: "mcq",
      prompt: "What happens if your ESP32 code never yields or feeds the Task Watchdog Timer (TWDT) in a tight loop?",
      options: [
        { id: "a", label: "The watchdog triggers a reset so a hung embedded device recovers automatically" },
        { id: "b", label: "Clock frequency automatically doubles to 480MHz" },
        { id: "c", label: "I2C pull-up resistors disconnect in hardware" },
      ],
      expectedOptionId: "a",
      mistakeTag: "twdt_idle_starvation",
      explanation: "Watchdogs exist to catch frozen firmware loops and force a clean system recovery reset.",
    },
    {
      id: "q_ama_p2_la_2",
      kind: "mcq",
      prompt: "What is the main advantage of NVS (Non-Volatile Storage) over normal RAM variables on ESP32-S3?",
      options: [
        { id: "a", label: "Values saved in NVS (Wi-Fi credentials, calibration) survive reboots and power loss" },
        { id: "b", label: "NVS executes faster than CPU registers" },
        { id: "c", label: "NVS erases itself automatically every 10ms" },
      ],
      expectedOptionId: "a",
      mistakeTag: "ram_vs_nvs_persistence",
      explanation: "RAM clears whenever power drops; NVS writes key-value settings safely into flash storage.",
    },
  ],
  node_p2_boss_telemetry: [
    {
      id: "q_ama_p2_boss_1",
      kind: "mcq",
      prompt: "Why do high-side current sensors like the INA226 measure the small voltage drop across a precision shunt resistor?",
      options: [
        { id: "a", label: "By Ohm's Law (I = Vshunt / Rshunt), measuring small millivolts reveals load current cleanly" },
        { id: "b", label: "Because shunt resistors step down 100W into radio frequency" },
        { id: "c", label: "To block all DC current from reaching the load" },
      ],
      expectedOptionId: "a",
      mistakeTag: "shunt_ohm_unit_error",
      explanation: "Precision low-value shunts produce a small, proportional voltage drop without wasting excessive power.",
    },
    {
      id: "q_ama_p2_boss_2",
      kind: "mcq",
      prompt: "Why are WebSockets used instead of reloading an entire HTTP webpage every 10ms for live telemetry plots?",
      options: [
        { id: "a", label: "WebSockets keep a single open connection so the ESP32 can push lightweight updates smoothly" },
        { id: "b", label: "HTTP cannot transfer numbers or JSON text" },
        { id: "c", label: "WebSockets bypass Wi-Fi antennas completely" },
      ],
      expectedOptionId: "a",
      mistakeTag: "http_polling_overhead",
      explanation: "A persistent WebSocket connection avoids repeated TCP/HTTP headers when streaming live 100Hz data.",
    },
  ],
  node_p3_statics_thermal: [
    {
      id: "q_ama_p3_mech_1",
      kind: "mcq",
      prompt: "If you double the length of a robot arm holding a weight at the tip, what happens to the required motor torque at the shoulder joint?",
      options: [
        { id: "a", label: "Required torque doubles (τ = r × F)" },
        { id: "b", label: "Required torque cuts in half" },
        { id: "c", label: "Torque stays identical regardless of arm length" },
      ],
      expectedOptionId: "a",
      mistakeTag: "torque_unit_error",
      explanation: "Torque equals lever arm length times perpendicular force, so longer arms multiply motor load.",
    },
    {
      id: "q_ama_p3_mech_2",
      kind: "mcq",
      prompt: "Why do hot power regulators and MOSFETs need heatsinks or airflow inside a closed plastic enclosure?",
      options: [
        { id: "a", label: "Still air traps heat and raises silicon junction temperature until parts throttle or burn out" },
        { id: "b", label: "Airflow increases wire voltage above 3.3V" },
        { id: "c", label: "Plastic enclosures conduct heat better than aluminum" },
      ],
      expectedOptionId: "a",
      mistakeTag: "enclosure_thermal_soak",
      explanation: "Heatsinks add surface area and airflow lowers thermal resistance to ambient air.",
    },
  ],
  node_p3_actuators: [
    {
      id: "q_ama_p3_act_1",
      kind: "mcq",
      prompt: "Which actuator moves in discrete fixed step angles cleanly without needing an encoder for basic open-loop positioning?",
      options: [
        { id: "a", label: "Stepper motor" },
        { id: "b", label: "Brushless drone motor (BLDC)" },
        { id: "c", label: "Simple 2-wire brushed DC toy motor" },
      ],
      expectedOptionId: "a",
      mistakeTag: "actuator_type_mismatch",
      explanation: "Steppers advance a known angle per electrical step pulse, ideal for 3D printers and linear stages.",
    },
    {
      id: "q_ama_p3_act_2",
      kind: "mcq",
      prompt: "Why does a 3-wire brushless (BLDC) drone motor require an Electronic Speed Controller (ESC) instead of connecting directly to a LiPo battery?",
      options: [
        { id: "a", label: "An ESC switches DC battery power into timed 3-phase pulses to spin the rotor electronically" },
        { id: "b", label: "Because LiPo batteries produce AC power while BLDC motors need DC" },
        { id: "c", label: "To step battery voltage down below 1V" },
      ],
      expectedOptionId: "a",
      mistakeTag: "bldc_missing_esc",
      explanation: "Without mechanical brushes, BLDC motors rely on an ESC for 3-phase electronic commutation.",
    },
  ],
  node_p3_dfm_tolerances: [
    {
      id: "q_ama_p3_dfm_1",
      kind: "mcq",
      prompt: "If you want an 8.0mm bolt to slide easily through a 3D-printed FDM hole, why shouldn't you model the CAD hole at exactly 8.0mm?",
      options: [
        { id: "a", label: "FDM plastic expands slightly inward on circular walls, so modeling clearance (~0.2–0.3mm per side) prevents binding" },
        { id: "b", label: "3D slicers automatically enlarge every hole by 5mm" },
        { id: "c", label: "Steel bolts shrink 20% in room air" },
      ],
      expectedOptionId: "a",
      mistakeTag: "zero_clearance_fit",
      explanation: "Adding real-world radial clearance accounts for extrusion squishing and printer tolerances.",
    },
    {
      id: "q_ama_p3_dfm_2",
      kind: "mcq",
      prompt: "Why are brass heat-set inserts preferred over threading an M3 screw straight into soft PLA/PETG when panels are opened repeatedly?",
      options: [
        { id: "a", label: "Metal threads don't strip out after repeated assembly and hold tighter clamp force" },
        { id: "b", label: "Brass inserts weigh more than the frame" },
        { id: "c", label: "Plastic threads rust in dry air" },
      ],
      expectedOptionId: "a",
      mistakeTag: "plastic_thread_stripping",
      explanation: "Heat-set brass inserts anchor into plastic ridges and provide durable metal machine threads.",
    },
  ],
  node_p3_boss_cad_enclosure: [
    {
      id: "q_ama_p3_cad_1",
      kind: "mcq",
      prompt: "What makes a CAD enclosure model 'parametric'?",
      options: [
        { id: "a", label: "Key dimensions (wall thickness, hole spacing, tolerances) are driven by named parameters so updates stay aligned" },
        { id: "b", label: "The mesh contains only raw triangles with no sketch history" },
        { id: "c", label: "Every part is printed at 100% solid infill" },
      ],
      expectedOptionId: "a",
      mistakeTag: "non_parametric_cad_brittle",
      explanation: "Parameter tables let you tweak tolerances or PCB dimensions once and regenerate cleanly.",
    },
    {
      id: "q_ama_p3_cad_2",
      kind: "mcq",
      prompt: "Why do internal PCBs inside a ventilated enclosure sit on standoffs/bosses rather than flat against the bottom plastic wall?",
      options: [
        { id: "a", label: "To give solder pins, bottom parts, and airflow safe clearance without shorting or overheating" },
        { id: "b", label: "So screws stick out past the exterior rubber feet" },
        { id: "c", label: "To eliminate the need for wire connectors" },
      ],
      expectedOptionId: "a",
      mistakeTag: "pcb_standoff_clearance_missing",
      explanation: "Standoffs protect under-board leads/components and let air circulate beneath hot zones.",
    },
  ],
  node_p4_proprioception: [
    {
      id: "q_ama_p4_prop_1",
      kind: "mcq",
      prompt: "Why does a quadrature encoder have TWO output channels (A and B) shifted by 90 degrees instead of a single pulse wire?",
      options: [
        { id: "a", label: "To detect direction of rotation (which channel leads) in addition to speed and distance" },
        { id: "b", label: "To send audio music alongside motor pulses" },
        { id: "c", label: "Because one wire always carries 12V motor power" },
      ],
      expectedOptionId: "a",
      mistakeTag: "quadrature_direction_confusion",
      explanation: "Whether channel A rises before B or B before A tells the controller clockwise vs counterclockwise spin.",
    },
    {
      id: "q_ama_p4_prop_2",
      kind: "mcq",
      prompt: "In a 6-axis IMU (like MPU6050), what are the two built-in sensors that measure 3D linear acceleration and angular rotation rate?",
      options: [
        { id: "a", label: "3-axis Accelerometer + 3-axis Gyroscope" },
        { id: "b", label: "3-axis Barometer + 3-axis Thermocouple" },
        { id: "c", label: "GPS receiver + Ultrasonic sonar" },
      ],
      expectedOptionId: "a",
      mistakeTag: "imu_sensor_confusion",
      explanation: "A 6-axis IMU pairs a 3-axis accelerometer (gravity/tilt/motion) with a 3-axis gyroscope (deg/s spin).",
    },
  ],
  node_p4_sensor_calibration: [
    {
      id: "q_ama_p4_cal_1",
      kind: "mcq",
      prompt: "If a stationary gyroscope sits completely still on your desk yet outputs +1.8 deg/s on the Z axis, how should firmware handle it at startup?",
      options: [
        { id: "a", label: "Average stationary samples at boot to measure and subtract that zero-rate bias offset" },
        { id: "b", label: "Multiply every reading by 10 to cancel out the offset" },
        { id: "c", label: "Set the MCU clock frequency to 1MHz" },
      ],
      expectedOptionId: "a",
      mistakeTag: "gyro_bias_uncalibrated",
      explanation: "Subtracting stationary startup bias stops integrated yaw/pitch angles from drifting rapidly.",
    },
    {
      id: "q_ama_p4_cal_2",
      kind: "mcq",
      prompt: "When scaling a 12-bit ADC count (0–4095) into millivolts in integer C++ math (`raw * 3300 / 4095`), why must we use `uint32_t` (32-bit) instead of `int16_t`?",
      options: [
        { id: "a", label: "`4095 * 3300` exceeds 32,767 and overflows a signed 16-bit integer before division" },
        { id: "b", label: "32-bit integers automatically calibrate temperature drift" },
        { id: "c", label: "16-bit variables cannot be divided on ESP32" },
      ],
      expectedOptionId: "a",
      mistakeTag: "int16_math_overflow",
      explanation: "Intermediate products above 32,767 wrap around into negative or garbage numbers in `int16_t`.",
    },
  ],
  node_p4_signal_filtering: [
    {
      id: "q_ama_p4_filt_1",
      kind: "mcq",
      prompt: "Why do we combine (fuse) gyroscope and accelerometer data instead of relying purely on one or the other for tilt angle?",
      options: [
        { id: "a", label: "The gyro tracks fast turns cleanly without vibration noise, while the accel corrects slow gyro drift using gravity" },
        { id: "b", label: "Neither sensor works on DC battery power" },
        { id: "c", label: "Combining them doubles I2C bus clock speed" },
      ],
      expectedOptionId: "a",
      mistakeTag: "complementary_fusion_misunderstood",
      explanation: "Sensor fusion gets the best of both worlds: crisp short-term response from gyro + drift-free gravity reference from accel.",
    },
    {
      id: "q_ama_p4_filt_2",
      kind: "mcq",
      prompt: "What happens to a control loop if you add an overly heavy low-pass filter (very low cutoff frequency) to a sensor reading?",
      options: [
        { id: "a", label: "Noise drops, but phase lag (delay) increases, which can make fast feedback loops oscillate" },
        { id: "b", label: "Sensor noise gets amplified 100x" },
        { id: "c", label: "The CPU executes twice as many loops per second" },
      ],
      expectedOptionId: "a",
      mistakeTag: "excessive_filter_phase_lag",
      explanation: "Every smoothing filter introduces delay; too much lag causes the controller to react to stale measurements.",
    },
  ],
  node_p4_i2s_audio_espsr: [
    {
      id: "q_ama_p4_i2s_1",
      kind: "mcq",
      prompt: "What are the three core clock/data lines used in standard I2S digital audio between ESP32-S3 and a MEMS mic like INMP441?",
      options: [
        { id: "a", label: "BCLK (Bit Clock), WS/LRCLK (Left/Right Word Select), and SD/DIN/DOUT (Serial Audio Data)" },
        { id: "b", label: "CANH, CANL, and VBUS" },
        { id: "c", label: "TXD, RXD, and DTR only" },
      ],
      expectedOptionId: "a",
      mistakeTag: "i2s_pin_mapping_error",
      explanation: "I2S synchronizes audio samples via Bit Clock, Left/Right Word Select, and a dedicated serial data line.",
    },
    {
      id: "q_ama_p4_i2s_2",
      kind: "mcq",
      prompt: "Why does the ESP32-S3 run an on-device Wake Word engine (ESP-SR) before opening a cloud AI audio stream?",
      options: [
        { id: "a", label: "To stay private and save bandwidth/power by streaming audio only after hearing the wake phrase" },
        { id: "b", label: "Because Wi-Fi cannot transmit sound unless WakeNet runs first" },
        { id: "c", label: "To increase speaker amplifier gain above 50W" },
      ],
      expectedOptionId: "a",
      mistakeTag: "wakeword_privacy_bandwidth",
      explanation: "Local wake-word detection avoids continuously uploading room audio to cloud servers.",
    },
  ],
  node_p4_boss_ai_agent: [
    {
      id: "q_ama_p4_boss_1",
      kind: "mcq",
      prompt: "Why does an ESP32-S3 voice agent use PSRAM buffers or ring buffers when streaming microphone audio over Wi-Fi?",
      options: [
        { id: "a", label: "So audio capture stays smooth without dropping samples during brief Wi-Fi network stalls" },
        { id: "b", label: "Because PSRAM converts digital I2S directly into analog sound" },
        { id: "c", label: "To double battery voltage while speaking" },
      ],
      expectedOptionId: "a",
      mistakeTag: "audio_buffer_underrun",
      explanation: "Buffering decouples fixed-rate I2S DMA capture from variable-latency TCP/WebSocket transmission.",
    },
    {
      id: "q_ama_p4_boss_2",
      kind: "mcq",
      prompt: "Why shouldn't high-rate I2S audio reading directly block the Wi-Fi networking task inside one synchronous function call?",
      options: [
        { id: "a", label: "Blocking on network responses starves audio reads and causes choppy clicks or missed wake audio" },
        { id: "b", label: "I2S and Wi-Fi cannot physically exist on the same ESP32-S3 chip" },
        { id: "c", label: "TCP sockets automatically mute microphones" },
      ],
      expectedOptionId: "a",
      mistakeTag: "blocking_network_starves_i2s",
      explanation: "Separating capture and networking across queues/tasks keeps real-time audio intact.",
    },
  ],
  node_p5_control_fsm: [
    {
      id: "q_ama_p5_fsm_1",
      kind: "mcq",
      prompt: "In a robot or power-station safety Finite State Machine (FSM), what should happen whenever a critical fault (over-current, comms timeout) occurs?",
      options: [
        { id: "a", label: "Transition cleanly into a safe `FAULT` / `DISARMED` state that cuts actuator power and requires explicit reset" },
        { id: "b", label: "Stay in `RUN` state and retry max motor torque silently" },
        { id: "c", label: "Delete all sensor logs so memory clears" },
      ],
      expectedOptionId: "a",
      mistakeTag: "missing_fault_latch_state",
      explanation: "Safety FSMs always fail safe: enter a disarmed/fault state, cut power, and stay off until intentionally cleared.",
    },
    {
      id: "q_ama_p5_fsm_2",
      kind: "mcq",
      prompt: "Why do drone and robot FSMs require an explicit `ARMING` sequence rather than spinning motors the instant battery power is plugged in?",
      options: [
        { id: "a", label: "So spinning propellers or actuators never start unexpectedly when sensors aren't ready or hands are near" },
        { id: "b", label: "Because LiPo batteries take 5 minutes to warm up" },
        { id: "c", label: "To let FreeRTOS finish formatting flash" },
      ],
      expectedOptionId: "a",
      mistakeTag: "unsafe_auto_arm_on_boot",
      explanation: "Explicit arming gates prevent sudden motor spin-up during boot, plugging in batteries, or mid-calibration.",
    },
  ],
  node_p5_discrete_pid_cpp: [
    {
      id: "q_ama_p5_pid_1",
      kind: "mcq",
      prompt: "In a PID controller, what is 'integral windup' and how do we prevent it cleanly?",
      options: [
        { id: "a", label: "The integral term grows huge while outputs are saturated; clamping/stopping integration avoids big overshoot" },
        { id: "b", label: "A mechanical spring inside the motor coils up" },
        { id: "c", label: "Increasing Kp to zero when error is large" },
      ],
      expectedOptionId: "a",
      mistakeTag: "integral_windup_unclamped",
      explanation: "Anti-windup clamps the integral accumulator whenever actuator output hits saturation limits.",
    },
    {
      id: "q_ama_p5_pid_2",
      kind: "mcq",
      prompt: "Why must a discrete C++ PID class multiply the integral term by `dt` and divide derivative error change by `dt`?",
      options: [
        { id: "a", label: "So controller tuning stays consistent in real physical seconds even if loop speed changes slightly" },
        { id: "b", label: "Because C++ prohibits floating-point multiplication without `dt`" },
        { id: "c", label: "To make the motor spin backwards every second sample" },
      ],
      expectedOptionId: "a",
      mistakeTag: "missing_dt_normalization",
      explanation: "True calculus integration (`* dt`) and differentiation (`/ dt`) keep PID gains physically meaningful across loop rates.",
    },
  ],
  node_p5_boss_drone_flight: [
    {
      id: "q_ama_p5_boss_1",
      kind: "mcq",
      prompt: "Before testing a quadcopter PID loop indoors with propellers mounted, what critical safety step is mandatory?",
      options: [
        { id: "a", label: "Bolt the rig onto a 1-axis/test tether stand (or props off first) with an instant hardware/radio kill switch" },
        { id: "b", label: "Stand directly above the spinning props with no kill switch" },
        { id: "c", label: "Disable ESC failsafe timeouts" },
      ],
      expectedOptionId: "a",
      mistakeTag: "unrestrained_prop_test",
      explanation: "Restrained 1-axis testing and props-off verification prevent severe prop strikes while tuning gains.",
    },
    {
      id: "q_ama_p5_boss_2",
      kind: "mcq",
      prompt: "Why should a flight controller's motors immediately cut throttle (`DISARM`) if radio control link packets stop arriving for 500ms?",
      options: [
        { id: "a", label: "A failsafe prevents a runaway flyaway or crash if radio signal is lost" },
        { id: "b", label: "Because Wi-Fi batteries recharge faster when disconnected" },
        { id: "c", label: "It boosts ESC switching efficiency above 100%" },
      ],
      expectedOptionId: "a",
      mistakeTag: "missing_rc_failsafe",
      explanation: "Timeout failsafes guarantee motors shut down cleanly rather than holding the last throttle command blindly.",
    },
  ],
  node_p6_battery_bms: [
    {
      id: "q_ama_p6_bms_1",
      kind: "mcq",
      prompt: "Why must multi-cell lithium packs (like 6S Li-ion or 8S LiFePO4) use a BMS with individual cell voltage monitoring and balancing?",
      options: [
        { id: "a", label: "To prevent any single cell from over-charging or over-discharging into thermal runaway or permanent damage" },
        { id: "b", label: "To turn DC battery cells into AC wall power" },
        { id: "c", label: "So you can solder directly onto battery cases at 450°C" },
      ],
      expectedOptionId: "a",
      mistakeTag: "unbalanced_cell_overdischarge",
      explanation: "Series cells drift over cycles; a BMS guards every cell against overvoltage, undervoltage, and short circuits.",
    },
    {
      id: "q_ama_p6_bms_2",
      kind: "mcq",
      prompt: "When building a multi-cell pack, why do builders spot-weld nickel strips instead of soldering battery cell terminals directly with an iron?",
      options: [
        { id: "a", label: "Sustained soldering heat can damage internal cell separators and trigger venting or fire" },
        { id: "b", label: "Nickel cannot conduct DC current unless melted completely" },
        { id: "c", label: "Soldering lowers cell voltage permanently to 1V" },
      ],
      expectedOptionId: "a",
      mistakeTag: "direct_cell_soldering_hazard",
      explanation: "Millisecond spot-welds fuse strips without soaking dangerous heat into battery chemistry.",
    },
  ],
  node_p6_kicad_schematic: [
    {
      id: "q_ama_p6_kisch_1",
      kind: "mcq",
      prompt: "What does running ERC (Electrical Rules Check) in KiCad's schematic editor catch before moving to PCB layout?",
      options: [
        { id: "a", label: "Unconnected pins, missing power flags, and conflicting output pins tied together" },
        { id: "b", label: "Whether your aluminum heatsink fits inside the shipping box" },
        { id: "c", label: "Wi-Fi throughput in megabits per second" },
      ],
      expectedOptionId: "a",
      mistakeTag: "erc_not_run_before_pcb",
      explanation: "ERC validates electrical sanity—flagging shorted outputs, floating inputs, and missing `PWR_FLAG` definitions.",
    },
    {
      id: "q_ama_p6_kisch_2",
      kind: "mcq",
      prompt: "What is a KiCad 'footprint' and why must you double-check its pin numbering against the datasheet?",
      options: [
        { id: "a", label: "The physical copper pads on the PCB; mismatched pin numbers wire your chip backwards on manufactured boards" },
        { id: "b", label: "The folder size of Gerber zip exports" },
        { id: "c", label: "A 3D-printer bed adhesion brim" },
      ],
      expectedOptionId: "a",
      mistakeTag: "footprint_pin_mismatch",
      explanation: "Always verify symbol-to-footprint pin mapping (e.g. Gate/Drain/Source) against the real component datasheet.",
    },
  ],
  node_p6_pcb_layout_drc: [
    {
      id: "q_ama_p6_pcb_1",
      kind: "mcq",
      prompt: "Why do high-current power traces (like 10A+ battery rails) need wide copper traces or solid copper pours instead of thin 0.25mm signal traces?",
      options: [
        { id: "a", label: "Thin traces have higher resistance, heat up dangerously under heavy current, and cause large voltage drops" },
        { id: "b", label: "Thin traces carry higher voltage than wide traces" },
        { id: "c", label: "Wide traces prevent Gerber files from exporting" },
      ],
      expectedOptionId: "a",
      mistakeTag: "undersized_power_trace",
      explanation: "Cross-sectional copper area dictates resistance and temperature rise; wide pours keep high-current paths cool.",
    },
    {
      id: "q_ama_p6_pcb_2",
      kind: "mcq",
      prompt: "What does a continuous solid ground plane underneath high-speed signals provide?",
      options: [
        { id: "a", label: "A low-impedance return path that minimizes electrical noise and EMI" },
        { id: "b", label: "A short circuit directly between 12V and GND" },
        { id: "c", label: "Automatic voltage boosting from 3.3V to 5V" },
      ],
      expectedOptionId: "a",
      mistakeTag: "split_ground_return_loop",
      explanation: "Return currents follow directly under fast signals; an unbroken ground plane shrinks loop area and noise.",
    },
  ],
  node_p6_boss_carrier_pcb: [
    {
      id: "q_ama_p6_boss_1",
      kind: "mcq",
      prompt: "When placing an ESP32-S3 module with a PCB antenna onto your carrier board, what must go directly underneath the antenna area?",
      options: [
        { id: "a", label: "Empty PCB keepout space (no copper pours, traces, or ground planes) or protruding past the board edge" },
        { id: "b", label: "Solid ground copper on every layer directly touching the antenna" },
        { id: "c", label: "A high-current buck inductor right underneath the antenna" },
      ],
      expectedOptionId: "a",
      mistakeTag: "antenna_keepout_violated",
      explanation: "Copper under a PCB trace antenna detunes its impedance and severely kills Wi-Fi range.",
    },
    {
      id: "q_ama_p6_boss_2",
      kind: "mcq",
      prompt: "Before uploading Gerber files to a PCB fab house, what must pass with zero unexplained errors inside KiCad PCBnew?",
      options: [
        { id: "a", label: "DRC (Design Rule Check) configured to your fab house's trace/clearance limits" },
        { id: "b", label: "Only checking the 3D viewer without running DRC" },
        { id: "c", label: "Deleting all drill files so holes stay solid" },
      ],
      expectedOptionId: "a",
      mistakeTag: "drc_skipped_before_gerber",
      explanation: "DRC enforces fab clearances, trace widths, and unrouted nets so your manufactured boards aren't DOA.",
    },
  ],
  node_p7_embedded_linux: [
    {
      id: "q_ama_p7_lin_1",
      kind: "mcq",
      prompt: "How do userspace Linux programs on a Raspberry Pi or embedded SBC typically talk to I2C or SPI hardware devices?",
      options: [
        { id: "a", label: "Through kernel device files like `/dev/i2c-*` and `/dev/spidev*`" },
        { id: "b", label: "By disabling the Linux kernel completely at runtime" },
        { id: "c", label: "Through `/dev/random` audio sockets" },
      ],
      expectedOptionId: "a",
      mistakeTag: "linux_devfs_misunderstood",
      explanation: "Linux exposes hardware bus controllers cleanly through device nodes under `/dev`.",
    },
    {
      id: "q_ama_p7_lin_2",
      kind: "mcq",
      prompt: "Why run a robotics worker daemon as a `systemd` service (`Restart=always`) instead of typing `python app.py &` in SSH?",
      options: [
        { id: "a", label: "`systemd` starts it automatically at boot, restarts crashes cleanly, and captures logs in `journalctl`" },
        { id: "b", label: "SSH background jobs survive forever even after SSH closes or crashes without `nohup`/units" },
        { id: "c", label: "`systemd` compiles Python into FPGA bitstreams" },
      ],
      expectedOptionId: "a",
      mistakeTag: "unmanaged_ssh_daemon",
      explanation: "Service managers ensure robotics software boots reliably unattended and restarts automatically after faults.",
    },
  ],
  node_p7_mesh_ebpf: [
    {
      id: "q_ama_p7_net_1",
      kind: "mcq",
      prompt: "What does WireGuard / Tailscale provide when linking edge robotics boards across separate networks?",
      options: [
        { id: "a", label: "An encrypted peer-to-peer mesh VPN tunnel with minimal latency overhead" },
        { id: "b", label: "Plaintext unencrypted Wi-Fi broadcasting to all neighbors" },
        { id: "c", label: "Physical Ethernet copper cables" },
      ],
      expectedOptionId: "a",
      mistakeTag: "unencrypted_mesh_assumption",
      explanation: "Modern mesh VPNs build encrypted point-to-point UDP tunnels cleanly even across NAT routers.",
    },
    {
      id: "q_ama_p7_net_2",
      kind: "mcq",
      prompt: "What is eBPF used for in modern Linux networking and observability?",
      options: [
        { id: "a", label: "Safely running sandboxed verified programs inside the Linux kernel for fast packet inspection and tracing" },
        { id: "b", label: "Formatting FAT32 SD cards from BIOS" },
        { id: "c", label: "Driving brushed DC motors without MOSFETs" },
      ],
      expectedOptionId: "a",
      mistakeTag: "ebpf_kernel_misunderstood",
      explanation: "The eBPF verifier checks kernel safety so programs monitor/filter packets at native speed without kernel crashes.",
    },
  ],
  node_p7_boss_compute_pool: [
    {
      id: "q_ama_p7_boss_1",
      kind: "mcq",
      prompt: "What role does the Ray head node play vs Ray worker nodes in a distributed compute cluster?",
      options: [
        { id: "a", label: "The head coordinates scheduling and cluster metadata while workers execute distributed tasks/actors" },
        { id: "b", label: "Workers must run exclusively over unencrypted USB cables" },
        { id: "c", label: "Only the head node is allowed to do math; workers only store power logs" },
      ],
      expectedOptionId: "a",
      mistakeTag: "cluster_architecture_misunderstood",
      explanation: "Head nodes manage global scheduling/GCS while worker nodes pool CPU/memory to execute remote tasks.",
    },
    {
      id: "q_ama_p7_boss_2",
      kind: "mcq",
      prompt: "Why should compute cluster workers enforce memory/CPU limits and health heartbeats?",
      options: [
        { id: "a", label: "So runaway jobs get evicted cleanly instead of OOM-crashing an embedded SBC and stalling the cluster" },
        { id: "b", label: "Because heartbeats charge battery cells over Wi-Fi" },
        { id: "c", label: "To turn Python code into Verilog" },
      ],
      expectedOptionId: "a",
      mistakeTag: "cluster_resource_oom",
      explanation: "Explicit resource bounds and worker heartbeats keep lightweight Linux SBCs responsive under bursty jobs.",
    },
  ],
};
