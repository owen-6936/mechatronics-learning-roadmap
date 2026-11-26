import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import type {
  CopilotContext,
  CopilotSection,
  HardwareAccessMode,
} from "@mechatronics/domain";

export interface TriageTargetOverride {
  nodeId?: string;
  nodeTitle?: string;
}

interface BenchContextValue {
  context: CopilotContext;
  setContextPatch: (patch: Partial<CopilotContext>) => void;
  copilotOpen: boolean;
  openCopilot: (prefillPrompt?: string) => void;
  closeCopilot: () => void;
  toggleCopilot: () => void;
  pendingPrompt: string | null;
  consumePendingPrompt: () => string | null;
  openTriage: (nodeOverride?: TriageTargetOverride) => void;
}

function resolveRouteContext(pathname: string): {
  section: CopilotSection;
  pageTitle: string;
} {
  if (pathname.startsWith("/tree")) {
    return { section: "skill_tree", pageTitle: "Skill Tree" };
  }
  if (pathname.startsWith("/node/")) {
    return { section: "lesson", pageTitle: "Lesson Workspace" };
  }
  if (pathname.startsWith("/reviews")) {
    return { section: "revision", pageTitle: "Revision Hub" };
  }
  if (pathname.startsWith("/log")) {
    return { section: "log", pageTitle: "Build Log" };
  }
  if (pathname.startsWith("/inventory")) {
    return { section: "inventory", pageTitle: "Inventory" };
  }
  if (pathname.startsWith("/settings")) {
    return { section: "settings", pageTitle: "Bench Settings" };
  }
  return { section: "dashboard", pageTitle: "Dashboard" };
}

const DEFAULT_CONTEXT: CopilotContext = {
  route: "/",
  section: "dashboard",
  pageTitle: "Dashboard",
};

const NOOP_BENCH_CONTEXT: BenchContextValue = {
  context: DEFAULT_CONTEXT,
  setContextPatch: () => {},
  copilotOpen: false,
  openCopilot: () => {},
  closeCopilot: () => {},
  toggleCopilot: () => {},
  pendingPrompt: null,
  consumePendingPrompt: () => null,
  openTriage: () => {},
};

const BenchReactContext = createContext<BenchContextValue>(NOOP_BENCH_CONTEXT);

interface BenchProviderProps {
  children: ReactNode;
  hardwareMode?: HardwareAccessMode;
  onOpenTriage?: (target?: TriageTargetOverride) => void;
}

export function BenchProvider({
  children,
  hardwareMode,
  onOpenTriage,
}: BenchProviderProps) {
  const location = useLocation();
  const baseRoute = useMemo(
    () => resolveRouteContext(location.pathname),
    [location.pathname]
  );

  const [patch, setPatch] = useState<Partial<CopilotContext>>({});
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [pendingPrompt, setPendingPrompt] = useState<string | null>(null);

  // Reset route-scoped overrides whenever the pathname changes
  useEffect(() => {
    setPatch({});
  }, [location.pathname]);

  const setContextPatch = useCallback((next: Partial<CopilotContext>) => {
    setPatch((prev) => {
      let changed = false;
      const merged: Partial<CopilotContext> = { ...prev };
      for (const [key, val] of Object.entries(next) as Array<
        [keyof CopilotContext, CopilotContext[keyof CopilotContext]]
      >) {
        if (prev[key] !== val) {
          (merged as Record<string, unknown>)[key] = val;
          changed = true;
        }
      }
      return changed ? merged : prev;
    });
  }, []);

  const openCopilot = useCallback((prefillPrompt?: string) => {
    if (prefillPrompt) {
      setPendingPrompt(prefillPrompt);
    }
    setCopilotOpen(true);
  }, []);

  const closeCopilot = useCallback(() => {
    setCopilotOpen(false);
  }, []);

  const toggleCopilot = useCallback(() => {
    setCopilotOpen((prev) => !prev);
  }, []);

  const consumePendingPrompt = useCallback(() => {
    const current = pendingPrompt;
    if (current !== null) {
      setPendingPrompt(null);
    }
    return current;
  }, [pendingPrompt]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCopilotOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const context: CopilotContext = useMemo(
    () => ({
      route: location.pathname || "/",
      section: baseRoute.section,
      pageTitle: patch.pageTitle ?? baseRoute.pageTitle,
      hardwareMode: patch.hardwareMode ?? hardwareMode,
      ...(patch.nodeId ? { nodeId: patch.nodeId } : {}),
      ...(patch.nodeTitle ? { nodeTitle: patch.nodeTitle } : {}),
      ...(patch.activeTab ? { activeTab: patch.activeTab } : {}),
      ...(patch.questFilter ? { questFilter: patch.questFilter } : {}),
      ...(patch.extraNotes ? { extraNotes: patch.extraNotes } : {}),
    }),
    [location.pathname, baseRoute, patch, hardwareMode]
  );

  const openTriage = useCallback(
    (nodeOverride?: TriageTargetOverride) => {
      onOpenTriage?.({
        nodeId: nodeOverride?.nodeId ?? context.nodeId,
        nodeTitle: nodeOverride?.nodeTitle ?? context.nodeTitle,
      });
    },
    [onOpenTriage, context.nodeId, context.nodeTitle]
  );

  const value = useMemo<BenchContextValue>(
    () => ({
      context,
      setContextPatch,
      copilotOpen,
      openCopilot,
      closeCopilot,
      toggleCopilot,
      pendingPrompt,
      consumePendingPrompt,
      openTriage,
    }),
    [
      context,
      setContextPatch,
      copilotOpen,
      openCopilot,
      closeCopilot,
      toggleCopilot,
      pendingPrompt,
      consumePendingPrompt,
      openTriage,
    ]
  );

  return (
    <BenchReactContext.Provider value={value}>
      {children}
    </BenchReactContext.Provider>
  );
}

export function useBenchContext(): BenchContextValue {
  return useContext(BenchReactContext);
}
