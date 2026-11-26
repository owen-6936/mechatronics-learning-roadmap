import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { SyncEvent } from "@mechatronics/domain";

interface MechatronicsOfflineDB extends DBSchema {
  kv: {
    key: string;
    value: unknown;
  };
  sync_queue: {
    key: string;
    value: SyncEvent;
  };
}

let dbPromise: Promise<IDBPDatabase<MechatronicsOfflineDB>> | null = null;

export function getOfflineDb(): Promise<IDBPDatabase<MechatronicsOfflineDB>> {
  if (!dbPromise) {
    dbPromise = openDB<MechatronicsOfflineDB>("mechatronics_offline_v1", 1, {
      upgrade(db) {
        if (!db.objectStoreNames.contains("kv")) {
          db.createObjectStore("kv");
        }
        if (!db.objectStoreNames.contains("sync_queue")) {
          db.createObjectStore("sync_queue", { keyPath: "clientEventId" });
        }
      },
    });
  }
  return dbPromise;
}

export function resetOfflineDbForTests(): void {
  dbPromise = null;
}
