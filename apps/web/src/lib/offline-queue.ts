import { openDB } from "idb";
import { patchPoskoKondisi } from "./api";
import type { PoskoKondisiPayload } from "./types";

export interface QueuedKondisiItem {
  id: string;
  poskoId: number;
  poskoNama: string;
  payload: PoskoKondisiPayload;
  createdAt: string;
}

const DB_NAME = "krakatau_sentinel_offline";
const STORE_NAME = "antrean_kondisi";

async function getDb() {
  return openDB(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    },
  });
}

export async function enqueueKondisiUpdate(
  poskoId: number,
  poskoNama: string,
  payload: PoskoKondisiPayload,
): Promise<QueuedKondisiItem> {
  const db = await getDb();
  const item: QueuedKondisiItem = {
    id: `${poskoId}-${Date.now()}`,
    poskoId,
    poskoNama,
    payload,
    createdAt: new Date().toISOString(),
  };
  await db.put(STORE_NAME, item);
  return item;
}

export async function listQueuedUpdates(): Promise<QueuedKondisiItem[]> {
  if (typeof window === "undefined") return [];
  const db = await getDb();
  const all = (await db.getAll(STORE_NAME)) as QueuedKondisiItem[];
  return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function removeQueuedUpdate(id: string): Promise<void> {
  const db = await getDb();
  await db.delete(STORE_NAME, id);
}

export async function flushQueuedUpdates(token: string): Promise<{
  terkirim: number;
  gagal: number;
}> {
  const items = await listQueuedUpdates();
  let terkirim = 0;
  let gagal = 0;

  for (const item of items) {
    try {
      await patchPoskoKondisi(item.poskoId, item.payload, token);
      await removeQueuedUpdate(item.id);
      terkirim += 1;
    } catch {
      gagal += 1;
    }
  }
  return { terkirim, gagal };
}
