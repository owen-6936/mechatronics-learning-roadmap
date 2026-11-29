import type {
  ActiveFocusedSprint,
  BenchBackup,
  CopilotChatRequest,
  CopilotChatResponse,
  CurriculumNode,
  DifficultyTier,
  DomainKey,
  DrillQuestion,
  EngineeringLog,
  FeynmanGradeResponse,
  GrowthTimelineResponse,
  HardwareReadiness,
  InventoryItem,
  MasterySnapshot,
  MutatedProblemResponse,
  PhaseDefinition,
  Profile,
  ProfileSettings,
  RetakeLock,
  SocraticTriageResponse,
  SyncEvent,
  TestAttempt,
  UserProgress,
} from "@mechatronics/domain";
import type { CatalogPart } from "@mechatronics/domain";
import {
  cacheCurriculum,
  cacheProfile,
  getCachedCurriculum,
  getCachedProfile,
} from "../offline/syncManager";

function normalizeApiBase(raw: unknown): string {
  const cleaned = String(raw ?? "")
    .trim()
    .replace(/^['"]|['"]$/g, "")
    .replace(/\/+$/, "");
  if (!cleaned || /^\[.*\]$/.test(cleaned)) {
    return "";
  }
  if (
    cleaned.startsWith("http://") ||
    cleaned.startsWith("https://") ||
    cleaned.startsWith("/")
  ) {
    return cleaned;
  }
  return `https://${cleaned}`;
}

const API_BASE = normalizeApiBase(import.meta.env.VITE_API_BASE_URL);

export class ApiError extends Error {
  status: number;
  body: unknown;

  constructor(status: number, message: string, body?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  const isFormData =
    typeof FormData !== "undefined" && init.body instanceof FormData;
  if (init.body !== undefined && !isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    cache: "no-store",
    credentials: "include",
    headers,
  });

  const text = await res.text();
  const data = text ? (JSON.parse(text) as unknown) : null;

  if (!res.ok) {
    const errMsg =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof (data as { error: unknown }).error === "string"
        ? (data as { error: string }).error
        : `Request failed with status ${res.status}`;
    throw new ApiError(res.status, errMsg, data);
  }

  return data as T;
}

export interface EnrichedCurriculumNode extends CurriculumNode {
  progress: UserProgress | null;
  liveRetrievability: number;
  hardwareReadiness: HardwareReadiness;
  isForwardBlockedByDebtGate: boolean;
  inFocusedSprint: boolean;
}

export interface CurriculumResponse {
  phases: PhaseDefinition[];
  nodes: EnrichedCurriculumNode[];
  masterySnapshot: MasterySnapshot;
  sprintQueue: {
    sprintActive: boolean;
    sprintDomain: DomainKey | null;
    targetedNodeIds: string[];
    criticalReviewNodeIds: string[];
    shieldedReviewNodeIds: string[];
  };
}

export interface NodeDetailResponse {
  node: CurriculumNode;
  progress: UserProgress | null;
  liveRetrievability: number;
  hardwareReadiness: HardwareReadiness;
  prerequisiteStatuses: Array<{
    nodeId: string;
    title: string;
    phase: number;
    status: string;
  }>;
  revisionGateLocked: boolean;
}

export interface ReadinessSummaryItem extends HardwareReadiness {
  nodeId: string;
  title: string;
  phase: number;
}

export const authApi = {
  me: () =>
    request<{ authenticated: boolean; userId: string }>("/api/auth/me"),
  login: (password: string) =>
    request<{ authenticated: boolean; userId: string }>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    }),
  logout: () =>
    request<{ authenticated: boolean }>("/api/auth/logout", {
      method: "POST",
    }),
};

export const profileApi = {
  getProfile: async () => {
    try {
      const profile = await request<Profile>("/api/profile");
      await cacheProfile(profile);
      return profile;
    } catch (err) {
      if (!(err instanceof ApiError)) {
        const cached = await getCachedProfile();
        if (cached) return cached;
      }
      throw err;
    }
  },
  updateProfile: async (patch: {
    displayName?: string;
    targetDreamProjects?: Profile["targetDreamProjects"];
    settings?: Partial<ProfileSettings>;
  }) => {
    const updated = await request<Profile>("/api/profile", {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    await cacheProfile(updated);
    return updated;
  },
  getPartsCatalog: () =>
    request<{ parts: CatalogPart[] }>("/api/inventory/catalog"),
  updateInventory: async (inventory: InventoryItem[]) => {
    const res = await request<{
      inventory: InventoryItem[];
      readinessSummary: ReadinessSummaryItem[];
      profile: Profile;
    }>("/api/profile/inventory", {
      method: "PUT",
      body: JSON.stringify({ inventory }),
    });
    if (res.profile) {
      await cacheProfile(res.profile);
    }
    return res;
  },
  startSprint: (domain: DomainKey, durationDays = 7) =>
    request<{ activeFocusedSprint: ActiveFocusedSprint }>(
      "/api/sprints/start",
      {
        method: "POST",
        body: JSON.stringify({ domain, durationDays }),
      }
    ),
  cancelSprint: () =>
    request<{ activeFocusedSprint: null }>("/api/sprints/cancel", {
      method: "POST",
    }),
  exportBackup: () => request<BenchBackup>("/api/profile/export"),
  importBackup: async (backup: BenchBackup) => {
    const res = await request<{
      imported: { progressCount: number; logsCount: number };
      profile: Profile;
    }>("/api/profile/import", {
      method: "POST",
      body: JSON.stringify(backup),
    });
    if (res.profile) {
      await cacheProfile(res.profile);
    }
    return res;
  },
  resetProgress: async (
    options: {
      clearNotes?: boolean;
      clearBuildLogs?: boolean;
      resetInventory?: boolean;
    } = {}
  ) => {
    const res = await request<{
      ok: boolean;
      resetAt: string;
      nodesReset: number;
      profile: Profile;
    }>("/api/profile/reset-progress", {
      method: "POST",
      body: JSON.stringify(options),
    });
    if (res.profile) {
      await cacheProfile(res.profile);
    }
    return res;
  },
  getTimeline: () => request<GrowthTimelineResponse>("/api/profile/timeline"),
};

export interface ManageCurriculumResponse {
  phases: PhaseDefinition[];
  nodes: CurriculumNode[];
  parts: CatalogPart[];
}

export const manageApi = {
  getAll: () => request<ManageCurriculumResponse>("/api/manage/curriculum"),
  updateNode: (nodeId: string, node: CurriculumNode) =>
    request<{ node: CurriculumNode; masterySnapshot: MasterySnapshot }>(
      `/api/manage/nodes/${encodeURIComponent(nodeId)}`,
      {
        method: "PUT",
        body: JSON.stringify(node),
      }
    ),
  createNode: (node: CurriculumNode) =>
    request<{
      node: CurriculumNode;
      progress: UserProgress;
      masterySnapshot: MasterySnapshot;
    }>("/api/manage/nodes", {
      method: "POST",
      body: JSON.stringify(node),
    }),
  deleteNode: (nodeId: string) =>
    request<{
      deleted: boolean;
      nodeId: string;
      masterySnapshot: MasterySnapshot;
    }>(`/api/manage/nodes/${encodeURIComponent(nodeId)}`, {
      method: "DELETE",
    }),
  updatePhase: (phase: number, data: PhaseDefinition) =>
    request<{ phase: PhaseDefinition }>(`/api/manage/phases/${phase}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  upsertPart: (sku: string, part: CatalogPart) =>
    request<{ part: CatalogPart }>(
      `/api/manage/parts/${encodeURIComponent(sku)}`,
      {
        method: "PUT",
        body: JSON.stringify(part),
      }
    ),
  deletePart: (sku: string) =>
    request<{ deleted: boolean; sku: string }>(
      `/api/manage/parts/${encodeURIComponent(sku)}`,
      {
        method: "DELETE",
      }
    ),
  resetDefaults: () =>
    request<{
      phases: PhaseDefinition[];
      nodes: CurriculumNode[];
      parts: CatalogPart[];
      masterySnapshot: MasterySnapshot;
    }>("/api/manage/reset-defaults", {
      method: "POST",
    }),
};

export const curriculumApi = {
  getCurriculum: async () => {
    try {
      const data = await request<CurriculumResponse>("/api/curriculum");
      await cacheCurriculum(data);
      return data;
    } catch (err) {
      if (!(err instanceof ApiError)) {
        const cached = await getCachedCurriculum<CurriculumResponse>();
        if (cached) return cached;
      }
      throw err;
    }
  },
  getNodeDetail: (nodeId: string) =>
    request<NodeDetailResponse>(`/api/curriculum/${nodeId}`),
  updateNotes: (nodeId: string, notes: string) =>
    request<{ progress: UserProgress }>(`/api/progress/${nodeId}/notes`, {
      method: "PATCH",
      body: JSON.stringify({ notes }),
    }),
  completePreFlight: (nodeId: string, checkedIds: string[]) =>
    request<{ progress: UserProgress }>(`/api/progress/${nodeId}/preflight`, {
      method: "POST",
      body: JSON.stringify({ checkedIds }),
    }),
};

export interface TestSessionResponse {
  nodeId: string;
  mode: "standard" | "hardcore";
  tier?: DifficultyTier;
  highestTierCleared?: DifficultyTier | null;
  seed: string;
  sessionId: string | null;
  expiresAt: string | null;
  locked: boolean;
  retakeLock: RetakeLock | null;
  remedialDrill?: {
    tag: string;
    prompt: string;
    options: Array<{ id: string; label: string }>;
  } | null;
  drillQuestions: Array<
    Omit<DrillQuestion, "expectedOptionId" | "expectedNumber">
  >;
  schematicAudit: {
    nodeId: string;
    title: string;
    instructions: string;
    hotspots: Array<{
      id: string;
      label: string;
      x: number;
      y: number;
      description: string;
    }>;
  };
  cppChallenge: {
    challengeId: string;
    title: string;
    prompt: string;
    starterCode: string;
  } | null;
  virtualLab: CurriculumNode["resources"]["virtualLab"];
  feynmanRubric: {
    prompt: string;
    passingScore: number;
  };
}

export interface TestOutcomeResponse {
  score: number;
  passed: boolean;
  magicSmokeTriggered?: boolean;
  mistakeTags: string[];
  progress: UserProgress;
  unlockedNodeIds: string[];
  snapshot: MasterySnapshot;
  xpDelta: number;
  feynman?: FeynmanGradeResponse;
  feedback?: string;
  questionResults?: Array<{
    questionId: string;
    correct: boolean;
    mistakeTag?: string;
    explanation: string;
  }>;
  sandboxResult?: {
    available: boolean;
    compiled: boolean;
    passed: boolean;
    score: number;
    passedTests: number;
    totalTests: number;
    mistakeTags: string[];
    stdout: string;
    stderr: string;
  };
}

export const testsApi = {
  getSession: (
    nodeId: string,
    mode: "standard" | "hardcore" = "standard",
    seed?: string,
    tier?: DifficultyTier
  ) =>
    request<TestSessionResponse>(
      `/api/tests/${nodeId}/session?mode=${mode}${seed ? `&seed=${encodeURIComponent(seed)}` : ""}${tier ? `&tier=${tier}` : ""}`
    ),
  submitConcept: (
    nodeId: string,
    payload: {
      mode: "standard" | "hardcore";
      tier?: DifficultyTier;
      seed: string;
      sessionId?: string | null;
      answers: Array<{
        questionId: string;
        selectedOptionId?: string;
        numericValue?: number;
      }>;
    }
  ) =>
    request<TestOutcomeResponse>(`/api/tests/${nodeId}/concept`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  mutateDrill: (
    nodeId: string,
    mode: "standard" | "hardcore",
    previousPrompts: string[] = [],
    tier?: DifficultyTier
  ) =>
    request<{
      nodeId: string;
      mode: "standard" | "hardcore";
      tier?: DifficultyTier;
      seed: string;
      sessionId: string | null;
      expiresAt: string | null;
      scenarioPrompt: string;
      provider: "local" | "cloud" | "deterministic";
      drillQuestions: TestSessionResponse["drillQuestions"];
    }>(`/api/tests/${nodeId}/mutate`, {
      method: "POST",
      body: JSON.stringify({
        mode,
        previousPrompts,
        ...(tier ? { tier } : {}),
      }),
    }),
  submitSchematic: (nodeId: string, selectedHotspotIds: string[]) =>
    request<TestOutcomeResponse>(`/api/tests/${nodeId}/schematic`, {
      method: "POST",
      body: JSON.stringify({ selectedHotspotIds }),
    }),
  submitCpp: (nodeId: string, code: string) =>
    request<TestOutcomeResponse>(`/api/tests/${nodeId}/cpp`, {
      method: "POST",
      body: JSON.stringify({ code }),
    }),
  submitVirtualLab: (
    nodeId: string,
    payload: {
      serialOutput?: string;
      diagramJson?: string;
      checklistConfirmed?: boolean;
      summary?: string;
    }
  ) =>
    request<TestOutcomeResponse>(`/api/tests/${nodeId}/virtual-lab`, {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  submitFeynman: (nodeId: string, explanation: string) =>
    request<TestOutcomeResponse>(`/api/tests/${nodeId}/feynman`, {
      method: "POST",
      body: JSON.stringify({ explanation }),
    }),
  submitRemedial: (nodeId: string, tag: string, answerOptionId: string) =>
    request<{
      passed: boolean;
      explanation?: string;
      retakeLock: RetakeLock | null;
      unlocked: boolean;
      progress: UserProgress;
    }>(`/api/tests/${nodeId}/remedial`, {
      method: "POST",
      body: JSON.stringify({ tag, answerOptionId }),
    }),
  submitHilProof: (nodeId: string, formData: FormData) =>
    request<TestOutcomeResponse>(`/api/tests/${nodeId}/hil-proof`, {
      method: "POST",
      body: formData,
    }),
  getAttempts: (nodeId: string) =>
    request<{ attempts: TestAttempt[] }>(`/api/tests/${nodeId}/attempts`),
};

export interface ReviewQueueResponse {
  dueCards: Array<{
    nodeId: string;
    phase: number;
    title: string;
    retrievability: number;
    stability: number;
    reps: number;
    nextReviewAt: string;
    prompt: string;
    referenceSummary: string;
    safetyCriticalRules: string[];
  }>;
  shieldedCount: number;
  sprintActive: boolean;
  sprintDomain: DomainKey | null;
  debtGate: {
    overdueReviewsCount: number;
    revisionGateLocked: boolean;
    lowestCompletedPhaseRetrievability: number | null;
  };
}

export interface WarmupItem {
  nodeId: string;
  phase: number;
  title: string;
  mistakeTags?: string[];
  seed?: string;
  savedAnswer?: {
    selectedOptionId?: string;
    numericValue?: number;
    passed: boolean;
    answeredAt: string;
  } | null;
  question: DrillQuestion | null;
}

export const reviewsApi = {
  getQueue: () => request<ReviewQueueResponse>("/api/reviews/queue"),
  submitReview: (nodeId: string, rating: 1 | 2 | 3 | 4) =>
    request<{
      snapshot: MasterySnapshot;
      fsrsCard: UserProgress["fsrsCard"];
    }>(`/api/reviews/${nodeId}`, {
      method: "POST",
      body: JSON.stringify({ rating }),
    }),
  getWarmup: () => request<{ items: WarmupItem[] }>("/api/reviews/warmup"),
  getMixedSignal: () =>
    request<{ durationMinutes: number; items: WarmupItem[] }>(
      "/api/reviews/mixed-signal"
    ),
  submitDrillAttempt: (payload: {
    nodeId: string;
    source: "warmup" | "mixed_signal";
    seed: string;
    questionId: string;
    correct: boolean;
    selectedOptionId?: string;
    numericValue?: number;
    mistakeTag?: string;
  }) =>
    request<{
      saved: boolean;
      deduplicated: boolean;
      xpAwarded: number;
      fsrsCard: UserProgress["fsrsCard"];
      snapshot: MasterySnapshot;
      gamification: Profile["gamification"];
    }>("/api/reviews/drill-attempt", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const logsApi = {
  list: (params?: { nodeId?: string; entryType?: string; tag?: string }) => {
    const q = new URLSearchParams();
    if (params?.nodeId) q.set("nodeId", params.nodeId);
    if (params?.entryType) q.set("entryType", params.entryType);
    if (params?.tag) q.set("tag", params.tag);
    const suffix = q.toString() ? `?${q.toString()}` : "";
    return request<{ entries: EngineeringLog[] }>(`/api/logs${suffix}`);
  },
  create: (body: FormData | Omit<EngineeringLog, "_id" | "createdAt" | "updatedAt">) =>
    request<{ entry: EngineeringLog }>("/api/logs", {
      method: "POST",
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),
  remove: (logId: string) =>
    request<{ deleted: boolean }>(`/api/logs/${logId}`, {
      method: "DELETE",
    }),
};

export interface AIStatusReport {
  configuredProvider: "local" | "cloud" | "deterministic";
  activeProvider: "local" | "cloud" | "deterministic";
  localReachable: boolean;
  localModel: string | null;
  cloudConfigured: boolean;
  cloudModel?: string | null;
}

export const aiApi = {
  getStatus: () => request<AIStatusReport>("/api/ai/status"),
  feynman: (nodeId: string, explanation: string) =>
    request<TestOutcomeResponse>(`/api/ai/feynman/${nodeId}`, {
      method: "POST",
      body: JSON.stringify({ explanation }),
    }),
  triage: (payload: {
    nodeId?: string;
    symptom: string;
    completedChecks: {
      commonGround: boolean;
      railVoltage: boolean;
      continuity: boolean;
      serialMonitor: boolean;
    };
    history?: Array<{ role: "user" | "assistant"; content: string }>;
  }) =>
    request<SocraticTriageResponse>("/api/ai/triage", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  mutateProblem: (nodeId: string, seed: string) =>
    request<MutatedProblemResponse>("/api/ai/mutate-problem", {
      method: "POST",
      body: JSON.stringify({ nodeId, seed }),
    }),
  chat: (payload: CopilotChatRequest) =>
    request<CopilotChatResponse>("/api/ai/chat", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
};

export const syncApi = {
  batch: (events: SyncEvent[]) =>
    request<{
      processed: number;
      deduplicated: number;
      errors: Array<{ clientEventId: string; error: string }>;
      profile: Profile;
      snapshot: MasterySnapshot;
    }>("/api/sync/batch", {
      method: "POST",
      body: JSON.stringify({ events }),
    }),
};

