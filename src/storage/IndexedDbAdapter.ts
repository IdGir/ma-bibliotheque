import { BeltEvent } from '../types/domain';
import { ConnectionDiagnostic, StorageAdapter } from './StorageAdapter';

const DB_NAME = 'ceintures-calcul-mental-db';
const DB_VERSION = 1;
const STORE_EVENTS = 'events';
const STORE_OUTBOX = 'outbox';
const STORE_META = 'meta';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_EVENTS)) {
        db.createObjectStore(STORE_EVENTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_OUTBOX)) {
        db.createObjectStore(STORE_OUTBOX, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export class IndexedDbAdapter implements StorageAdapter {
  readonly kind = 'indexeddb' as const;
  readonly label = 'Stockage local navigateur (IndexedDB)';

  async listEvents(): Promise<BeltEvent[]> {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_EVENTS, 'readonly');
      const req = tx.objectStore(STORE_EVENTS).getAll();
      req.onsuccess = () => resolve((req.result as BeltEvent[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  }

  async putEvent(event: BeltEvent): Promise<void> {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_EVENTS, 'readwrite');
      tx.objectStore(STORE_EVENTS).put(event);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async putManyEvents(events: BeltEvent[]): Promise<void> {
    if (events.length === 0) return;
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_EVENTS, 'readwrite');
      const store = tx.objectStore(STORE_EVENTS);
      for (const ev of events) store.put(ev);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async enqueueOutbox(event: BeltEvent): Promise<void> {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_OUTBOX, 'readwrite');
      tx.objectStore(STORE_OUTBOX).put(event);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async listOutbox(): Promise<BeltEvent[]> {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_OUTBOX, 'readonly');
      const req = tx.objectStore(STORE_OUTBOX).getAll();
      req.onsuccess = () => resolve((req.result as BeltEvent[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  }

  async removeFromOutbox(eventId: string): Promise<void> {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_OUTBOX, 'readwrite');
      tx.objectStore(STORE_OUTBOX).delete(eventId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async clearAll(): Promise<void> {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_EVENTS, STORE_OUTBOX, STORE_META], 'readwrite');
      tx.objectStore(STORE_EVENTS).clear();
      tx.objectStore(STORE_OUTBOX).clear();
      tx.objectStore(STORE_META).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async testConnection(): Promise<ConnectionDiagnostic> {
    const t0 = performance.now();
    await this.listEvents();
    return {
      ok: true,
      mode: 'IndexedDB hors ligne',
      canRead: true,
      canWrite: true,
      corsBlocked: false,
      latencyMs: Math.round(performance.now() - t0),
      message: 'Stockage local opérationnel (aucun réseau requis).',
    };
  }
}
