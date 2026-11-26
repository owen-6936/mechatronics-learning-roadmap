import {
  FeynmanGradeResponseSchema,
  MutatedProblemResponseSchema,
  SocraticTriageResponseSchema,
  createSeededRng,
  gradeFeynmanDeterministic,
  type FeynmanGradeResponse,
  type FeynmanRubric,
  type MutatedProblemResponse,
  type SocraticTriageResponse,
} from "@mechatronics/domain";
import type { z } from "zod";
import type { AppEnv } from "../config/env.js";

export interface TriageChecklistState {
  commonGround: boolean;
  railVoltage: boolean;
  continuity: boolean;
  serialMonitor: boolean;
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
}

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
    this.timeoutMs = config.timeoutMs ?? 8000;
    this.fetchImpl = config.fetchImpl ?? fetch;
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

    const parsedJson = JSON.parse(rawContent) as unknown;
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
}

export interface AIStatusReport {
  configuredProvider: "local" | "cloud" | "deterministic";
  activeProvider: "local" | "cloud" | "deterministic";
  localReachable: boolean;
  localModel: string | null;
  cloudConfigured: boolean;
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
          fetchImpl,
        })
      : null;

  return new ResilientAIProvider(env.AI_PROVIDER, localProvider, cloudProvider);
}
