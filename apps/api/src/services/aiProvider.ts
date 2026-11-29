import {
  CopilotChatResponseSchema,
  FeynmanGradeResponseSchema,
  MutatedProblemResponseSchema,
  SocraticTriageResponseSchema,
  createSeededRng,
  generateMutatedConceptDrill,
  gradeFeynmanDeterministic,
  type CopilotChatMessage,
  type CopilotChatResponse,
  type CopilotContext,
  type CurriculumNode,
  type DrillQuestion,
  type FeynmanGradeResponse,
  type FeynmanRubric,
  type HardwareAccessMode,
  type MutatedProblemResponse,
  type SocraticTriageResponse,
} from "@mechatronics/domain";
import { z } from "zod";
import type { AppEnv } from "../config/env.js";

export interface TriageChecklistState {
  commonGround: boolean;
  railVoltage: boolean;
  continuity: boolean;
  serialMonitor: boolean;
}

export interface CopilotRuntimeSnapshot {
  cmiScore: number;
  currentClass: string;
  overdueReviewsCount: number;
  revisionGateLocked: boolean;
  hardwareAccessMode: HardwareAccessMode;
  laggingDomain: string | null;
  leadingDomain: string | null;
  activeSprintDomain: string | null;
  ownedSkuCount: number;
  recentMistakeTags: string[];
  activeNode?: {
    nodeId: string;
    phase: number;
    title: string;
    summary: string;
    status: string;
    masteryScore: number;
    virtualLabCompleted: boolean;
    hardwareLabVerified: boolean;
    feynmanPassed: boolean;
    missingSkus: string[];
    safetyRules: string[];
    keyConcepts: string[];
    jitCppTopics: string[];
    notesSnippet: string;
    simulator: string;
  };
}

export interface CopilotChatInput {
  message: string;
  context: CopilotContext;
  runtime: CopilotRuntimeSnapshot;
  history?: CopilotChatMessage[];
}

export interface AIProvider {
  readonly name: "local" | "cloud" | "deterministic";
  checkHealth(): Promise<{ reachable: boolean; model?: string }>;
  gradeFeynman(input: {
    nodeTitle: string;
    rubric: FeynmanRubric;
    explanation: string;
  }): Promise<FeynmanGradeResponse>;
  socraticTriage(input: {
    nodeTitle: string;
    nodeSummary: string;
    symptom: string;
    completedChecks: TriageChecklistState;
    history?: Array<{ role: "user" | "assistant"; content: string }>;
  }): Promise<SocraticTriageResponse>;
  mutateProblem(input: {
    nodeTitle: string;
    basePrompt: string;
    seed: string;
  }): Promise<MutatedProblemResponse>;
  generateMutatedDrills(input: {
    node: CurriculumNode;
    seed: string;
    mode: "standard" | "hardcore";
    tier?: "amateur" | "pro" | "expert";
    previousPrompts?: string[];
  }): Promise<{
    scenarioPrompt: string;
    questions: DrillQuestion[];
    provider: "local" | "cloud" | "deterministic";
  }>;
  copilotChat(input: CopilotChatInput): Promise<CopilotChatResponse>;
}

const AiMutatedDrillsSchema = z.object({
  scenarioPrompt: z.string().min(10),
  questions: z
    .array(
      z.object({
        id: z.string().min(1),
        prompt: z.string().min(10),
        options: z
          .array(
            z.object({
              id: z.enum(["a", "b", "c"]),
              label: z.string().min(3),
            })
          )
          .length(3),
        expectedOptionId: z.enum(["a", "b", "c"]),
        mistakeTag: z.string().min(2),
        explanation: z.string().min(10),
      })
    )
    .min(2)
    .max(4),
});

const SCENARIO_FRAMES = [
  "100W USB-C PD Power Station enclosure bench test",
  "ESP32-S3 Quadcopter 1-axis tethered PID rig",
  "Edge-to-Cloud AI Agent desk actuator node",
  "Distributed Compute-Pooler out-of-band power monitor",
];

export class DeterministicFallbackProvider implements AIProvider {
  readonly name = "deterministic" as const;

  async checkHealth(): Promise<{ reachable: boolean; model?: string }> {
    return { reachable: true, model: "deterministic-engine" };
  }

  async gradeFeynman(input: {
    nodeTitle: string;
    rubric: FeynmanRubric;
    explanation: string;
  }): Promise<FeynmanGradeResponse> {
    return gradeFeynmanDeterministic(input.rubric, input.explanation);
  }

  async socraticTriage(input: {
    nodeTitle: string;
    nodeSummary: string;
    symptom: string;
    completedChecks: TriageChecklistState;
  }): Promise<SocraticTriageResponse> {
    const { completedChecks, symptom, nodeTitle } = input;

    if (!completedChecks.commonGround) {
      return {
        suspectedLayer: "ground",
        nextQuestion:
          "Before probing signals, is your ESP32-S3 GND tied directly to your external power supply / load GND at a single reference point?",
        suggestedCheck:
          "Unpower the bench and verify < 0.5 Ω continuity between ESP32-S3 GND and load PSU negative terminal.",
        provider: "deterministic",
      };
    }

    if (!completedChecks.railVoltage) {
      return {
        suspectedLayer: "power",
        nextQuestion:
          "With your multimeter in DC Volts (parallel), does the 3.3V regulator stay above 3.15V when the load activates?",
        suggestedCheck:
          "Probe 3V3-to-GND during load switching to rule out a brownout dip or tripped fuse.",
        provider: "deterministic",
      };
    }

    if (!completedChecks.continuity) {
      return {
        suspectedLayer: "signal",
        nextQuestion:
          "Unpowered, did you check continuity along your GPIO, gate/pull-up, and bus lines (SDA/SCL/MOSFET gate) to confirm no solder bridges or open jumpers?",
        suggestedCheck:
          "Beep-test adjacent header pins and verify gate resistor / flyback diode orientation.",
        provider: "deterministic",
      };
    }

    if (!completedChecks.serialMonitor) {
      return {
        suspectedLayer: "firmware",
        nextQuestion:
          "What exact boot/error output or watchdog reset reason appears on the ESP32-S3 Serial Monitor at 115200 baud?",
        suggestedCheck:
          "Inspect Serial Monitor for Brownout detector triggered, I2C NACK/timeout, or Guru Meditation Error.",
        provider: "deterministic",
      };
    }

    const s = symptom.toLowerCase();
    if (s.includes("reset") || s.includes("brownout") || s.includes("reboot")) {
      return {
        suspectedLayer: "power",
        nextQuestion:
          "If power rails look idle-OK yet the S3 resets under load, do you have a bulk decoupling capacitor (470µF+) right across the load supply and 100nF near 3V3?",
        suggestedCheck:
          "Measure minimum Vcc dip under inrush or isolate 5V/12V load supply from the 3.3V logic rail.",
        provider: "deterministic",
      };
    }

    if (s.includes("hot") || s.includes("smoke") || s.includes("warm")) {
      return {
        suspectedLayer: "power",
        nextQuestion:
          "Power down immediately: is the MOSFET operating in its ohmic region (fully saturated at 3.3V Vgs) or partially stuck in linear mode?",
        suggestedCheck:
          "Check MOSFET Vgs(th) datasheet curve at 3.3V and confirm flyback diode cathode faces +V.",
        provider: "deterministic",
      };
    }

    return {
      suspectedLayer: "firmware",
      nextQuestion: `Inside "${nodeTitle}", if all 4 physical checks pass, which pin assignment, ISR volatile state, or peripheral clock could mismatch your physical wiring?`,
      suggestedCheck:
        "Toggle the suspect GPIO slowly at 1Hz with a simple blink test to isolate hardware from RTOS/protocol timing.",
      provider: "deterministic",
    };
  }

  async mutateProblem(input: {
    nodeTitle: string;
    basePrompt: string;
    seed: string;
  }): Promise<MutatedProblemResponse> {
    const rng = createSeededRng(`${input.nodeTitle}:${input.seed}`);
    const frame = SCENARIO_FRAMES[Math.floor(rng() * SCENARIO_FRAMES.length)];
    return {
      scenarioPrompt: `[${frame} — Seed ${input.seed}] ${input.basePrompt}`,
      hint: "Keep units consistent and verify absolute maximum ratings before computing.",
      provider: "deterministic",
    };
  }

  async generateMutatedDrills(input: {
    node: CurriculumNode;
    seed: string;
    mode: "standard" | "hardcore";
    tier?: "amateur" | "pro" | "expert";
    previousPrompts?: string[];
  }): Promise<{
    scenarioPrompt: string;
    questions: DrillQuestion[];
    provider: "local" | "cloud" | "deterministic";
  }> {
    const gen = generateMutatedConceptDrill(
      input.node,
      input.seed,
      input.mode,
      input.tier ?? "pro"
    );
    return { ...gen, provider: "deterministic" };
  }

  async copilotChat(input: CopilotChatInput): Promise<CopilotChatResponse> {
    const { message, context, runtime } = input;
    const q = message.toLowerCase();
    const n = runtime.activeNode;

    const contextSummary = n
      ? `Phase ${n.phase} · ${n.title}${context.activeTab ? ` · ${context.activeTab} tab` : ""}`
      : context.section === "skill_tree"
        ? `Skill Tree · Quest: ${context.questFilter ?? "all"} · CMI ${runtime.cmiScore.toFixed(1)}%`
        : context.section === "revision"
          ? `Revision Hub · ${context.activeTab ?? "fsrs"} · ${runtime.overdueReviewsCount} overdue`
          : `${context.pageTitle} · CMI ${runtime.cmiScore.toFixed(1)}% · ${runtime.currentClass}`;

    if (context.section === "lesson" && n) {
      const missingText =
        n.missingSkus.length > 0
          ? `Missing BOM SKUs: ${n.missingSkus.join(", ")}. Complete in ${n.simulator.toUpperCase()} Virtual Sandbox (70 pts) until those parts arrive.`
          : `All required BOM SKUs are owned (Bench Ready). Run your 3-point Pre-Flight checks before powering hardware (up to 100 pts HIL).`;

      if (q.includes("bom") || q.includes("part") || q.includes("hardware") || q.includes("missing")) {
        return {
          contextSummary,
          reply: `${missingText}\n\nMode: ${runtime.hardwareAccessMode === "virtual_only" ? "Virtual Sandbox Only" : "Hybrid Bench"}.`,
          suggestedPrompts: [
            "What safety rules apply before power-on?",
            `Give me a Socratic hint for the ${context.activeTab ?? "concept"} tab`,
            "What key concepts must my Feynman explanation cover?",
          ],
          provider: "deterministic",
        };
      }

      if (q.includes("safe") || q.includes("smoke") || q.includes("power") || q.includes("preflight")) {
        const rules =
          n.safetyRules.length > 0
            ? n.safetyRules.map((r, i) => `${i + 1}. ${r}`).join("\n")
            : "1. Confirm power-off continuity before energizing rails.\n2. Tie ESP32-S3 GND and external PSU GND cleanly.";
        return {
          contextSummary,
          reply: `Pre-Power Safety Checklist for ${n.title}:\n${rules}\n\n${missingText}`,
          suggestedPrompts: [
            "Audit my circuit reasoning without spoiling answers",
            "How do I verify common ground & rail voltage?",
            "Check my missing BOM parts for this lab",
          ],
          provider: "deterministic",
        };
      }

      if (context.activeTab === "feynman" || q.includes("feynman")) {
        const anchors =
          n.keyConcepts.length > 0 ? n.keyConcepts.join(", ") : n.summary;
        return {
          contextSummary,
          reply: `Feynman Coach for ${n.title}: aim for 2–3 crisp first-principles sentences tying cause → mechanism → failure mode.\n\nRubric concept anchors to explain in your own words:\n• ${anchors}\n\nAvoid listing formulas without stating *why* physically they hold.`,
          suggestedPrompts: [
            "Give me one follow-up question to test my understanding",
            "What safety rule relates to these concepts?",
            "Summarize the C++ topics linked to this lab",
          ],
          provider: "deterministic",
        };
      }

      if (
        context.activeTab === "cpp" ||
        q.includes("c++") ||
        q.includes("cpp") ||
        q.includes("firmware") ||
        q.includes("isr")
      ) {
        const topics =
          n.jitCppTopics.length > 0
            ? n.jitCppTopics.join(", ")
            : "uint32_t timing, non-blocking state machines, IRAM_ATTR safety";
        const tagsNote =
          runtime.recentMistakeTags.length > 0
            ? `\nWatch for recent mistake tags: ${runtime.recentMistakeTags.join(", ")}.`
            : "";
        return {
          contextSummary,
          reply: `Firmware & C++ Focus for ${n.title} (${context.activeTab ?? "cpp"} tab):\n• Key topics: ${topics}\n• Check integer overflow, ISR \`volatile\` qualifiers, and avoid blocking \`delay()\` inside critical loops.${tagsNote}`,
          suggestedPrompts: [
            "Explain the JIT C++ rules for this module",
            "How does this firmware interact with the physical circuit?",
            "Help me prep my Feynman check next",
          ],
          provider: "deterministic",
        };
      }

      if (
        context.activeTab === "schematic" ||
        q.includes("schematic") ||
        q.includes("hint") ||
        q.includes("stuck") ||
        q.includes("audit")
      ) {
        const rules =
          n.safetyRules.length > 0
            ? n.safetyRules[0]
            : "Verify every loop returns to common ground without un-limited current paths.";
        const concepts =
          n.keyConcepts.slice(0, 3).join(", ") || "Ohm's Law & Safe Probing";
        return {
          contextSummary,
          reply: `Socratic Hint (${n.title} · ${context.activeTab ?? "lesson"}):\nTrace energy flow from source → control element → load → ground return.\n• Core concepts in play: ${concepts}\n• Primary hazard check: ${rules}\n\nWhich node in the circuit lacks current limiting, clamping, or a low-impedance return path?`,
          suggestedPrompts: [
            "What safety rules apply before power-on?",
            "Check my missing BOM parts for this lab",
            "Help me structure my Feynman explanation",
          ],
          provider: "deterministic",
        };
      }

      const nextSteps: string[] = [];
      if (!n.virtualLabCompleted) nextSteps.push(`Complete ${n.simulator.toUpperCase()} virtual lab`);
      if (n.missingSkus.length === 0 && !n.hardwareLabVerified) nextSteps.push("Submit HIL bench proof");
      if (!n.feynmanPassed) nextSteps.push("Pass Feynman Mastery Check");
      return {
        contextSummary,
        reply: `${n.title} (Status: ${n.status}, Mastery: ${n.masteryScore.toFixed(0)}%)\n${n.summary}\n\nNext remaining milestones: ${nextSteps.length > 0 ? nextSteps.join(" → ") : "All milestones mastered!"}.\n${missingText}`,
        suggestedPrompts: [
          `Give me a Socratic hint for ${context.activeTab ?? "concept"}`,
          "What safety rules apply before power-on?",
          "Check my missing BOM parts for this lab",
        ],
        provider: "deterministic",
      };
    }

    if (context.section === "revision") {
      const gateMsg = runtime.revisionGateLocked
        ? `Revision Debt Gate is LOCKED (${runtime.overdueReviewsCount} overdue items). Clear overdue FSRS cards down to restore forward unlocks.`
        : `${runtime.overdueReviewsCount} FSRS review(s) currently due (60/40 Debt Gate clear).`;
      const tagsMsg =
        runtime.recentMistakeTags.length > 0
          ? `Recent weak mistake tags: ${runtime.recentMistakeTags.join(", ")}.`
          : "No recent failed mistake tags recorded.";
      return {
        contextSummary,
        reply: `${gateMsg}\n\nActive Tab: ${context.activeTab ?? "fsrs"}. ${tagsMsg}\n\nTip: Rate \`Again (1)\` honestly on forgotten hardware safety limits, \`Good (3)\` when you derive the answer without peeking.`,
        suggestedPrompts: [
          "Explain how FSRS stability & Debt Gate work",
          "What should I review after clearing this queue?",
          "Show me my bench priorities on Dashboard",
        ],
        suggestedRoute: runtime.overdueReviewsCount === 0 ? "/" : undefined,
        provider: "deterministic",
      };
    }

    if (context.section === "skill_tree") {
      const quest = context.questFilter && context.questFilter !== "all" ? context.questFilter : "All Quests";
      const sprintMsg = runtime.activeSprintDomain
        ? `Focused Sprint active on ${runtime.activeSprintDomain} (Decay Shield protecting other pillars).`
        : runtime.laggingDomain
          ? `${runtime.laggingDomain} trails ${runtime.leadingDomain} — prioritize green Bench Ready or sprint-tagged nodes.`
          : "All competency pillars are balanced.";
      return {
        contextSummary,
        reply: `Skill Tree Context (${quest} · ${runtime.hardwareAccessMode === "virtual_only" ? "Virtual Sandbox" : "Hybrid Bench"}):\n${sprintMsg}\n\nClick any cyan \`available\` node to enter its lab workspace; switch to Phase List view on mobile for quick phase jumping.`,
        suggestedPrompts: [
          "What can I finish in Virtual Sandbox today?",
          "How does Virtual (70%) vs HIL (100%) work?",
          "Build my 30-minute study plan",
        ],
        suggestedRoute: "/",
        provider: "deterministic",
      };
    }

    if (context.section === "inventory") {
      return {
        contextSummary,
        reply: `Bench Inventory Context (${runtime.ownedSkuCount} SKU(s) owned · Mode: ${runtime.hardwareAccessMode}):\nMarking physical parts owned unlocks **Bench Ready** status and full **100%** HIL mastery credit.\n\nIf a part hasn't arrived yet, keep **No Hardware Today** enabled so labs route cleanly through Wokwi/Falstad/KiCad for **70%** virtual credit.`,
        suggestedPrompts: [
          "Which Phase 0–1 parts unlock the most nodes?",
          "How does Virtual (70%) vs HIL (100%) work?",
          "Take me to the Skill Tree",
        ],
        suggestedRoute: "/tree",
        provider: "deterministic",
      };
    }

    if (context.section === "log") {
      const tagsMsg =
        runtime.recentMistakeTags.length > 0
          ? `Consider tagging postmortems for: ${runtime.recentMistakeTags.join(", ")}.`
          : "Log multimeter voltages, MOSFET temperatures, and pinout gotchas for future troubleshooting.";
      return {
        contextSummary,
        reply: `Engineering Build Log Context:\nStrong bench entries pair **Measured Rail Voltage (V)**, **Load Current (A)**, **Peak Temp (°C)**, and a clear root-cause tag (\`bench_proof\` or \`postmortem\`).\n\n${tagsMsg}`,
        suggestedPrompts: [
          "What measurements make a strong HIL bench proof?",
          "Open Revision Hub to drill recent mistakes",
          "Check active modules on Dashboard",
        ],
        suggestedRoute: "/reviews",
        provider: "deterministic",
      };
    }

    if (context.section === "settings") {
      return {
        contextSummary,
        reply: `Bench Settings Context (Mode: ${runtime.hardwareAccessMode} · Class: ${runtime.currentClass}):\n• **ESP-IDF vs PlatformIO-Arduino**: Use **ESP-IDF** for FreeRTOS queues, DMA, PSRAM camera/audio timing, and production control loops (Projects B & C); **PlatformIO-Arduino** is handy for fast Phase 0–1 sensor sanity checks.\n• **JSON Backups**: Export snapshots your profile, all 30 node progress/notes, and Build Logs so you can restore across devices cleanly.`,
        suggestedPrompts: [
          "ESP-IDF vs PlatformIO-Arduino?",
          "How does Hint Aggressiveness work?",
          "Build my 30-minute study plan",
        ],
        suggestedRoute: "/",
        provider: "deterministic",
      };
    }

    // Dashboard / general bench coaching
    const planParts: string[] = [];
    if (runtime.overdueReviewsCount > 0) {
      planParts.push(
        `1. Clear ${runtime.overdueReviewsCount} overdue FSRS card(s) in Revision Hub (5 min${runtime.revisionGateLocked ? " — required to unlock 60/40 Debt Gate" : ""}).`
      );
    } else {
      planParts.push("1. FSRS queue clear — start directly with a 5-min Weakness Warmup or new module.");
    }
    if (runtime.laggingDomain) {
      planParts.push(
        `2. Target lagging pillar **${runtime.laggingDomain}** (trailing ${runtime.leadingDomain ?? "leader"}) via a 7-day Focused Sprint or Phase lab (20 min).`
      );
    } else {
      planParts.push("2. Advance your next unlocked Skill Tree node in Virtual Sandbox or Physical Bench (20 min).");
    }
    if (runtime.recentMistakeTags.length > 0) {
      planParts.push(
        `3. Finish with a 5-min postmortem note addressing recent mistake tags: ${runtime.recentMistakeTags.join(", ")}.`
      );
    } else {
      planParts.push("3. Log key measurements or a 2-sentence Feynman takeaway before locking the bench (5 min).");
    }

    return {
      contextSummary,
      reply: `30-Minute Bench Plan (${runtime.currentClass} · CMI ${runtime.cmiScore.toFixed(1)}%):\n${planParts.join("\n")}`,
      suggestedPrompts: [
        runtime.overdueReviewsCount > 0
          ? "Go to Revision Hub"
          : "Which node should I start next?",
        "How do I close my lagging pillar?",
        "Explain Virtual Sandbox vs HIL scoring",
      ],
      suggestedRoute: runtime.overdueReviewsCount > 0 ? "/reviews" : "/tree",
      provider: "deterministic",
    };
  }
}

export interface OpenAICompatConfig {
  name: "local" | "cloud";
  baseUrl: string;
  model: string;
  apiKey?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

export class OpenAICompatibleAIProvider implements AIProvider {
  readonly name: "local" | "cloud";
  private readonly baseUrl: string;
  private readonly model: string;
  private readonly apiKey?: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(config: OpenAICompatConfig) {
    this.name = config.name;
    this.baseUrl = config.baseUrl.replace(/\/$/, "");
    this.model = config.model;
    this.apiKey = config.apiKey;
    this.timeoutMs = config.timeoutMs ?? (config.name === "cloud" ? 20_000 : 10_000);
    this.fetchImpl = config.fetchImpl ?? fetch;
  }

  getModelName(): string {
    return this.model;
  }

  async checkHealth(): Promise<{ reachable: boolean; model?: string }> {
    try {
      const headers: Record<string, string> = {};
      if (this.apiKey) headers.Authorization = `Bearer ${this.apiKey}`;
      const res = await this.fetchImpl(`${this.baseUrl}/models`, {
        method: "GET",
        headers,
        signal: AbortSignal.timeout(1500),
      });
      if (!res.ok) return { reachable: false };
      const body = (await res.json()) as { data?: Array<{ id?: string }> };
      return {
        reachable: true,
        model: body.data?.[0]?.id ?? this.model,
      };
    } catch {
      return { reachable: false };
    }
  }

  private async structuredChat<T>(
    schemaName: string,
    jsonSchema: Record<string, unknown>,
    zodSchema: z.ZodType<T>,
    systemPrompt: string,
    userPrompt: string
  ): Promise<T> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };
    if (this.apiKey) {
      headers.Authorization = `Bearer ${this.apiKey}`;
    }
    if (this.name === "cloud") {
      headers["X-Title"] = "ESP32-S3 Mechatronics Mastery";
    }

    const res = await this.fetchImpl(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers,
      signal: AbortSignal.timeout(this.timeoutMs),
      body: JSON.stringify({
        model: this.model,
        temperature: 0.2,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: schemaName,
            strict: true,
            schema: jsonSchema,
          },
        },
      }),
    });

    if (!res.ok) {
      throw new Error(`AI provider ${this.name} returned HTTP ${res.status}`);
    }

    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = data.choices?.[0]?.message?.content;
    if (!rawContent) {
      throw new Error(`AI provider ${this.name} returned empty content`);
    }

    const cleanedJson = rawContent
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const parsedJson = JSON.parse(cleanedJson) as unknown;
    return zodSchema.parse(parsedJson);
  }

  async gradeFeynman(input: {
    nodeTitle: string;
    rubric: FeynmanRubric;
    explanation: string;
  }): Promise<FeynmanGradeResponse> {
    const res = await this.structuredChat(
      "feynman_grade",
      {
        type: "object",
        additionalProperties: false,
        required: ["passed", "score", "missingConcepts", "followUpQuestion"],
        properties: {
          passed: { type: "boolean" },
          score: { type: "number" },
          missingConcepts: { type: "array", items: { type: "string" } },
          followUpQuestion: { type: "string" },
        },
      },
      FeynmanGradeResponseSchema,
      "You are a concise ESP32-S3 mechatronics tutor. Grade strictly against the supplied rubric without inventing hardware facts. Ask one sharp follow-up question if gaps remain.",
      `Module: ${input.nodeTitle}\nReference Rubric: ${input.rubric.referenceSummary}\nKey Concepts: ${input.rubric.keyConcepts.join(", ")}\nPassing Score: ${input.rubric.passingScore}\nLearner Explanation: ${input.explanation}`
    );
    return { ...res, provider: this.name };
  }

  async socraticTriage(input: {
    nodeTitle: string;
    nodeSummary: string;
    symptom: string;
    completedChecks: TriageChecklistState;
    history?: Array<{ role: "user" | "assistant"; content: string }>;
  }): Promise<SocraticTriageResponse> {
    const res = await this.structuredChat(
      "socratic_triage",
      {
        type: "object",
        additionalProperties: false,
        required: ["nextQuestion", "suspectedLayer", "suggestedCheck"],
        properties: {
          nextQuestion: { type: "string" },
          suspectedLayer: {
            type: "string",
            enum: ["power", "ground", "signal", "firmware"],
          },
          suggestedCheck: { type: "string" },
        },
      },
      SocraticTriageResponseSchema,
      "You are a Socratic hardware debugger following Power -> Ground -> Signal -> Firmware triage. Ask ONE sharp diagnostic question at a time; never dump a wall of text.",
      `Module: ${input.nodeTitle} (${input.nodeSummary})\nCompleted checks: ${JSON.stringify(input.completedChecks)}\nSymptom: ${input.symptom}\nHistory: ${JSON.stringify(input.history ?? [])}`
    );
    return { ...res, provider: this.name };
  }

  async mutateProblem(input: {
    nodeTitle: string;
    basePrompt: string;
    seed: string;
  }): Promise<MutatedProblemResponse> {
    const res = await this.structuredChat(
      "mutated_problem",
      {
        type: "object",
        additionalProperties: false,
        required: ["scenarioPrompt", "hint"],
        properties: {
          scenarioPrompt: { type: "string" },
          hint: { type: "string" },
        },
      },
      MutatedProblemResponseSchema,
      "Re-skin the verified engineering scenario slightly without changing any numerical values or physical constraints.",
      `Module: ${input.nodeTitle}\nSeed: ${input.seed}\nBase Problem: ${input.basePrompt}`
    );
    return { ...res, provider: this.name };
  }

  async generateMutatedDrills(input: {
    node: CurriculumNode;
    seed: string;
    mode: "standard" | "hardcore";
    tier?: "amateur" | "pro" | "expert";
    previousPrompts?: string[];
  }): Promise<{
    scenarioPrompt: string;
    questions: DrillQuestion[];
    provider: "local" | "cloud" | "deterministic";
  }> {
    const tier = input.tier ?? "pro";
    const targetCount = input.mode === "hardcore" || tier === "expert" ? 3 : 2;
    const tierGuidance =
      tier === "amateur"
        ? "AMATEUR TIER: Write clear, plain-English foundational questions answerable from beginner essentials (avoid obscure edge jargon or punitive tricks)."
        : tier === "expert"
          ? "EXPERT TIER: Include boundary failure modes, datasheet corner cases, and thermal/timing stress traps."
          : "PRO TIER: Focus on applied bench debugging, hardware datasheets, and practical troubleshooting.";
    const res = await this.structuredChat(
      "mutated_drills",
      {
        type: "object",
        additionalProperties: false,
        required: ["scenarioPrompt", "questions"],
        properties: {
          scenarioPrompt: { type: "string" },
          questions: {
            type: "array",
            minItems: targetCount,
            maxItems: targetCount,
            items: {
              type: "object",
              additionalProperties: false,
              required: [
                "id",
                "prompt",
                "options",
                "expectedOptionId",
                "mistakeTag",
                "explanation",
              ],
              properties: {
                id: { type: "string" },
                prompt: { type: "string" },
                options: {
                  type: "array",
                  minItems: 3,
                  maxItems: 3,
                  items: {
                    type: "object",
                    additionalProperties: false,
                    required: ["id", "label"],
                    properties: {
                      id: { type: "string", enum: ["a", "b", "c"] },
                      label: { type: "string" },
                    },
                  },
                },
                expectedOptionId: { type: "string", enum: ["a", "b", "c"] },
                mistakeTag: { type: "string" },
                explanation: { type: "string" },
              },
            },
          },
        },
      },
      AiMutatedDrillsSchema,
      `You are a senior ESP32-S3 mechatronics bench examiner. ${tierGuidance} Create brand-new practical fault-diagnosis MCQs with 3 realistic distinct choices (id 'a','b','c') and 1 unambiguous correct choice matching physics/electronics/firmware reality. Never repeat previousPrompts.`,
      `Module: ${input.node.title}\nSummary: ${input.node.summary}\nKey Concepts: ${input.node.feynmanRubric.keyConcepts.join(", ")}\nDifficulty Tier: ${tier}\nMode: ${input.mode} (generate ${targetCount} new questions)\nSeed: ${input.seed}\nDo NOT repeat these prompts: ${JSON.stringify(input.previousPrompts ?? [])}`
    );

    const normalized: DrillQuestion[] = res.questions.map((q, idx) => {
      const rng = createSeededRng(`${input.node._id}:ai:${input.seed}:${idx}`);
      const opts = [...q.options];
      for (let i = opts.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [opts[i], opts[j]] = [opts[j], opts[i]];
      }
      return {
        id: `q_${input.node._id}_ai_${input.seed}_${idx + 1}`,
        kind: "mcq",
        prompt: q.prompt,
        options: opts,
        expectedOptionId: q.expectedOptionId,
        mistakeTag: q.mistakeTag,
        explanation: q.explanation,
      };
    });

    return {
      scenarioPrompt: res.scenarioPrompt,
      questions: normalized,
      provider: this.name,
    };
  }

  async copilotChat(input: CopilotChatInput): Promise<CopilotChatResponse> {
    const res = await this.structuredChat(
      "copilot_chat",
      {
        type: "object",
        additionalProperties: false,
        required: ["reply", "contextSummary", "suggestedPrompts"],
        properties: {
          reply: { type: "string" },
          contextSummary: { type: "string" },
          suggestedPrompts: {
            type: "array",
            items: { type: "string" },
          },
        },
      },
      CopilotChatResponseSchema,
      "You are the context-aware ESP32-S3 Mechatronics Bench Copilot. Tailor every answer strictly to the supplied app location (context), active curriculum node/tab, and live mastery telemetry (runtime). Be concise, Socratic (never hand out raw exam answers or spoil schematics), and safety-first (Power -> Ground -> Signal -> Firmware). Keep `contextSummary` concise (under 75 chars, e.g. 'Phase 1 · MOSFET Switching · schematic tab'). Put 2-3 sharp, context-specific follow-up prompts only in `suggestedPrompts` and do NOT repeat them inside `reply`.",
      `Location Context: ${JSON.stringify(input.context)}\nLive Runtime State: ${JSON.stringify(input.runtime)}\nRecent Conversation: ${JSON.stringify((input.history ?? []).slice(-6))}\nUser Message: ${input.message}`
    );
    return { ...res, provider: this.name };
  }
}

export interface AIStatusReport {
  configuredProvider: "local" | "cloud" | "deterministic";
  activeProvider: "local" | "cloud" | "deterministic";
  localReachable: boolean;
  localModel: string | null;
  cloudConfigured: boolean;
  cloudModel?: string | null;
}

export class ResilientAIProvider {
  private readonly deterministic = new DeterministicFallbackProvider();

  constructor(
    private readonly configuredMode: "local" | "cloud" | "deterministic",
    private readonly localProvider: OpenAICompatibleAIProvider | null,
    private readonly cloudProvider: OpenAICompatibleAIProvider | null
  ) {}

  private getChain(): AIProvider[] {
    const chain: AIProvider[] = [];
    if (this.configuredMode === "local" && this.localProvider) {
      chain.push(this.localProvider);
      if (this.cloudProvider) chain.push(this.cloudProvider);
    } else if (this.configuredMode === "cloud" && this.cloudProvider) {
      chain.push(this.cloudProvider);
    }
    chain.push(this.deterministic);
    return chain;
  }

  async getStatus(): Promise<AIStatusReport> {
    const localHealth = this.localProvider
      ? await this.localProvider.checkHealth()
      : { reachable: false };
    const cloudConfigured = Boolean(this.cloudProvider);

    let activeProvider: "local" | "cloud" | "deterministic" = "deterministic";
    if (this.configuredMode === "local" && localHealth.reachable) {
      activeProvider = "local";
    } else if (cloudConfigured && (this.configuredMode === "cloud" || this.configuredMode === "local")) {
      activeProvider = "cloud";
    }

    return {
      configuredProvider: this.configuredMode,
      activeProvider,
      localReachable: localHealth.reachable,
      localModel: localHealth.model ?? null,
      cloudConfigured,
      cloudModel: this.cloudProvider?.getModelName() ?? null,
    };
  }

  async gradeFeynman(input: {
    nodeTitle: string;
    rubric: FeynmanRubric;
    explanation: string;
  }): Promise<FeynmanGradeResponse> {
    for (const provider of this.getChain()) {
      try {
        return await provider.gradeFeynman(input);
      } catch {
        continue;
      }
    }
    return this.deterministic.gradeFeynman(input);
  }

  async socraticTriage(input: {
    nodeTitle: string;
    nodeSummary: string;
    symptom: string;
    completedChecks: TriageChecklistState;
    history?: Array<{ role: "user" | "assistant"; content: string }>;
  }): Promise<SocraticTriageResponse> {
    for (const provider of this.getChain()) {
      try {
        return await provider.socraticTriage(input);
      } catch {
        continue;
      }
    }
    return this.deterministic.socraticTriage(input);
  }

  async mutateProblem(input: {
    nodeTitle: string;
    basePrompt: string;
    seed: string;
  }): Promise<MutatedProblemResponse> {
    for (const provider of this.getChain()) {
      try {
        return await provider.mutateProblem(input);
      } catch {
        continue;
      }
    }
    return this.deterministic.mutateProblem(input);
  }

  async generateMutatedDrills(input: {
    node: CurriculumNode;
    seed: string;
    mode: "standard" | "hardcore";
    tier?: "amateur" | "pro" | "expert";
    previousPrompts?: string[];
  }): Promise<{
    scenarioPrompt: string;
    questions: DrillQuestion[];
    provider: "local" | "cloud" | "deterministic";
  }> {
    for (const provider of this.getChain()) {
      try {
        return await provider.generateMutatedDrills(input);
      } catch {
        continue;
      }
    }
    return this.deterministic.generateMutatedDrills(input);
  }

  async copilotChat(input: CopilotChatInput): Promise<CopilotChatResponse> {
    for (const provider of this.getChain()) {
      try {
        return await provider.copilotChat(input);
      } catch {
        continue;
      }
    }
    return this.deterministic.copilotChat(input);
  }
}

export function createResilientAIProvider(
  env: AppEnv,
  fetchImpl?: typeof fetch
): ResilientAIProvider {
  const localProvider = env.LM_STUDIO_URL
    ? new OpenAICompatibleAIProvider({
        name: "local",
        baseUrl: env.LM_STUDIO_URL,
        model: env.LM_STUDIO_MODEL,
        timeoutMs: 10_000,
        fetchImpl,
      })
    : null;

  const cloudProvider =
    env.CLOUD_AI_API_KEY && env.CLOUD_AI_MODEL
      ? new OpenAICompatibleAIProvider({
          name: "cloud",
          baseUrl: env.CLOUD_AI_BASE_URL,
          model: env.CLOUD_AI_MODEL,
          apiKey: env.CLOUD_AI_API_KEY,
          timeoutMs: 20_000,
          fetchImpl,
        })
      : null;

  return new ResilientAIProvider(env.AI_PROVIDER, localProvider, cloudProvider);
}
