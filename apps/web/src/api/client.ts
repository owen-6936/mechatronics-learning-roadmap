import type {
  ActiveFocusedSprint,
  CurriculumNode,
  DomainKey,
  HardwareReadiness,
  InventoryItem,
  MasterySnapshot,
  PhaseDefinition,
  Profile,
  ProfileSettings,
  UserProgress,
} from "@mechatronics/domain";
import type { CatalogPart } from "@mechatronics/domain";

const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/$/, "");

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
  if (init.body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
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
  getProfile: () => request<Profile>("/api/profile"),
  updateProfile: (patch: {
    displayName?: string;
    targetDreamProjects?: Profile["targetDreamProjects"];
    settings?: Partial<ProfileSettings>;
  }) =>
    request<Profile>("/api/profile", {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  getPartsCatalog: () =>
    request<{ parts: CatalogPart[] }>("/api/inventory/catalog"),
  updateInventory: (inventory: InventoryItem[]) =>
    request<{
      inventory: InventoryItem[];
      readinessSummary: ReadinessSummaryItem[];
    }>("/api/profile/inventory", {
      method: "PUT",
      body: JSON.stringify({ inventory }),
    }),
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
};

export const curriculumApi = {
  getCurriculum: () => request<CurriculumResponse>("/api/curriculum"),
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
