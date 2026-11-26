import type { Profile, SyncEvent } from "@mechatronics/domain";
import { getOfflineDb } from "./db";

const PROFILE_KEY = "solo_profile";
const CURRICULUM_KEY = "curriculum_snapshot";

export async function cacheProfile(profile: Profile): Promise<void> {
  try {
    const db = await getOfflineDb();
    await db.put("kv", profile, PROFILE_KEY);
  } catch {
    // Ignore IndexedDB unavailability in SSR/private modes
  }
}

export async function getCachedProfile(): Promise<Profile | null> {
  try {
    const db = await getOfflineDb();
    return ((await db.get("kv", PROFILE_KEY)) as Profile | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function cacheCurriculum<T>(data: T): Promise<void> {
  try {
    const db = await getOfflineDb();
    await db.put("kv", data, CURRICULUM_KEY);
  } catch {
    // Ignore
  }
}

export async function getCachedCurriculum<T>(): Promise<T | null> {
  try {
    const db = await getOfflineDb();
    return ((await db.get("kv", CURRICULUM_KEY)) as T | undefined) ?? null;
  } catch {
    return null;
  }
}

export async function enqueueSyncEvent(event: SyncEvent): Promise<void> {
  const db = await getOfflineDb();
  await db.put("sync_queue", event);
}

export async function listPendingSyncEvents(): Promise<SyncEvent[]> {
  try {
    const db = await getOfflineDb();
    const all = await db.getAll("sync_queue");
    return all.sort(
      (a, b) =>
        new Date(a.occurredAt).getTime() - new Date(b.occurredAt).getTime()
    );
  } catch {
    return [];
  }
}

export async function getPendingSyncCount(): Promise<number> {
  try {
    const db = await getOfflineDb();
    return await db.count("sync_queue");
  } catch {
    return 0;
  }
}

export async function flushSyncQueue(
  batchSender: (events: SyncEvent[]) => Promise<{
    processed: number;
    deduplicated: number;
    errors: Array<{ clientEventId: string; error: string }>;
  }>
): Promise<{ syncedCount: number; remainingCount: number }> {
  const pending = await listPendingSyncEvents();
  if (pending.length === 0) {
    return { syncedCount: 0, remainingCount: 0 };
  }

  const res = await batchSender(pending);
  const failedIds = new Set(res.errors.map((e) => e.clientEventId));
  const db = await getOfflineDb();
  const tx = db.transaction("sync_queue", "readwrite");
  let syncedCount = 0;

  for (const evt of pending) {
    if (!failedIds.has(evt.clientEventId)) {
      await tx.store.delete(evt.clientEventId);
      syncedCount++;
    }
  }
  await tx.done;

  const remainingCount = await getPendingSyncCount();
  return { syncedCount, remainingCount };
}
