import { create } from 'zustand';
import { teacherBank } from '../data/banks';
import { buildDemoEvents } from '../data/demoSeed';
import { DEFAULT_RULES } from '../config/rules';
import { ReconstructedSchool, reconstructSchoolState } from '../engine/rules';
import { DirectoryAdapter } from '../storage/DirectoryAdapter';
import { IndexedDbAdapter } from '../storage/IndexedDbAdapter';
import { ConnectionDiagnostic, DEFAULT_SYNC_CONFIG, StorageAdapter, SyncConfig } from '../storage/StorageAdapter';
import { WebDavAdapter } from '../storage/WebDavAdapter';
import { BeltEvent, Role, SCHEMA_VERSION } from '../types/domain';

const SYNC_CFG_KEY = 'ceintures-sync-config-v1';
const DEVICE_ID_KEY = 'ceintures-device-id-v1';
const UI_PREFS_KEY = 'ceintures-ui-prefs-v1';

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const id = 'dev-' + Math.random().toString(36).slice(2, 10);
    localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    return 'dev-local';
  }
}

function loadSyncConfig(): SyncConfig {
  try {
    const raw = localStorage.getItem(SYNC_CFG_KEY);
    if (!raw) return DEFAULT_SYNC_CONFIG;
    return { ...DEFAULT_SYNC_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SYNC_CONFIG;
  }
}

interface UiPrefs {
  role: Role;
  teacherName: string;
  activeGroupId: string;
  profileChosen: boolean;
  darkMode: boolean;
}

function loadUiPrefs(): UiPrefs {
  try {
    const raw = localStorage.getItem(UI_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        role: parsed.role ?? 'enseignant',
        teacherName: parsed.teacherName ?? '',
        activeGroupId: parsed.activeGroupId ?? 'all',
        profileChosen: Boolean(parsed.profileChosen),
        darkMode: Boolean(parsed.darkMode),
      };
    }
  } catch {
    // ignore
  }
  return {
    role: 'enseignant',
    teacherName: '',
    activeGroupId: 'all',
    profileChosen: false,
    darkMode: false,
  };
}

const idb = new IndexedDbAdapter();
const directoryAdapter = new DirectoryAdapter();

function buildRemoteAdapter(cfg: SyncConfig): StorageAdapter | null {
  if (cfg.mode === 'webdav' && cfg.webdavUrl) {
    return new WebDavAdapter({
      mode: 'webdav',
      url: cfg.webdavUrl,
      username: cfg.username,
      password: cfg.appPassword,
    });
  }
  if (cfg.mode === 'webdav-drop' && cfg.dropShareUrl) {
    const norm = WebDavAdapter.normalizeDropShareUrl(cfg.dropShareUrl);
    if (norm) {
      return new WebDavAdapter({
        mode: 'webdav-drop',
        url: norm.webdavUrl,
        username: norm.token,
        password: cfg.dropPassword,
      });
    }
  }
  if (cfg.mode === 'directory' && directoryAdapter.hasHandle()) {
    return directoryAdapter;
  }
  return null;
}

export interface AppState {
  deviceId: string;
  ready: boolean;
  events: BeltEvent[];
  outboxCount: number;
  school: ReconstructedSchool;
  syncConfig: SyncConfig;
  lastSyncedAt?: string;
  syncStatus: 'idle' | 'syncing' | 'error';
  syncError?: string;
  role: Role;
  teacherName: string;
  activeGroupId: string;
  profileChosen: boolean;
  darkMode: boolean;

  init: () => Promise<void>;
  appendEvent: (
    partial:
      | { type: 'student.upsert'; payload: Extract<BeltEvent, { type: 'student.upsert' }>['payload'] }
      | { type: 'group.upsert'; payload: Extract<BeltEvent, { type: 'group.upsert' }>['payload'] }
      | { type: 'student.group_changed'; payload: Extract<BeltEvent, { type: 'student.group_changed' }>['payload'] }
      | { type: 'passation.recorded'; payload: Extract<BeltEvent, { type: 'passation.recorded' }>['payload'] }
      | { type: 'belt.manual_override'; payload: Extract<BeltEvent, { type: 'belt.manual_override' }>['payload'] },
    opts?: { jitterSend?: boolean },
  ) => Promise<BeltEvent>;
  appendManyEvents: (newEvents: BeltEvent[]) => Promise<void>;
  syncNow: (opts?: { jitterMs?: number }) => Promise<void>;
  updateSyncConfig: (patch: Partial<SyncConfig>) => void;
  pickLocalDirectory: () => Promise<string>;
  testRemoteConnection: () => Promise<ConnectionDiagnostic>;
  loadDemoDataset: () => Promise<void>;
  clearAllData: () => Promise<void>;
  exportBackupJson: () => string;
  importBackupJson: (raw: string) => Promise<number>;
  setRole: (role: Role) => void;
  setTeacherName: (name: string) => void;
  setActiveGroupId: (groupId: string) => void;
  selectColleagueProfile: (opts: { role: Role; teacherName: string; groupId: string }) => void;
  resetColleagueProfile: () => void;
  assignStudentsToGroup: (studentIds: string[], toGroupId: string, reason?: string) => Promise<void>;
  toggleDarkMode: () => void;
}

const initialPrefs = loadUiPrefs();

function persistPrefs(
  state: Pick<AppState, 'role' | 'teacherName' | 'activeGroupId' | 'profileChosen' | 'darkMode'>,
) {
  try {
    localStorage.setItem(
      UI_PREFS_KEY,
      JSON.stringify({
        role: state.role,
        teacherName: state.teacherName,
        activeGroupId: state.activeGroupId,
        profileChosen: state.profileChosen,
        darkMode: state.darkMode,
      }),
    );
  } catch {
    // ignore
  }
}

export const useAppStore = create<AppState>((set, get) => ({
  deviceId: getOrCreateDeviceId(),
  ready: false,
  events: [],
  outboxCount: 0,
  school: reconstructSchoolState([], teacherBank.items, DEFAULT_RULES),
  syncConfig: loadSyncConfig(),
  syncStatus: 'idle',
  role: initialPrefs.role,
  teacherName: initialPrefs.teacherName,
  activeGroupId: initialPrefs.activeGroupId,
  profileChosen: initialPrefs.profileChosen,
  darkMode: initialPrefs.darkMode,

  init: async () => {
    const [events, outbox] = await Promise.all([idb.listEvents(), idb.listOutbox()]);
    const school = reconstructSchoolState(events, teacherBank.items, DEFAULT_RULES);
    set({
      ready: true,
      events,
      outboxCount: outbox.length,
      school,
      lastSyncedAt: new Date().toISOString(),
    });
  },

  appendEvent: async (partial, opts) => {
    const { deviceId, teacherName, events, syncConfig } = get();
    const id = `ev-${Date.now()}-${deviceId}-${Math.random().toString(36).slice(2, 7)}`;
    const event = {
      ...partial,
      id,
      schemaVersion: SCHEMA_VERSION,
      timestamp: new Date().toISOString(),
      deviceId,
      author: teacherName || 'Enseignant',
    } as BeltEvent;

    await idb.putEvent(event);
    const nextEvents = [...events, event];
    const school = reconstructSchoolState(nextEvents, teacherBank.items, DEFAULT_RULES);

    const remote = buildRemoteAdapter(syncConfig);
    if (remote) {
      await idb.enqueueOutbox(event);
      set({ events: nextEvents, school, outboxCount: get().outboxCount + 1 });
      const jitterMs = opts?.jitterSend ? Math.floor(Math.random() * 3000) : 0;
      void get().syncNow({ jitterMs });
    } else {
      set({ events: nextEvents, school });
    }
    return event;
  },

  appendManyEvents: async (newEvents) => {
    await idb.putManyEvents(newEvents);
    const events = await idb.listEvents();
    const school = reconstructSchoolState(events, teacherBank.items, DEFAULT_RULES);
    const remote = buildRemoteAdapter(get().syncConfig);
    if (remote) {
      for (const ev of newEvents) await idb.enqueueOutbox(ev);
      const outbox = await idb.listOutbox();
      set({ events, school, outboxCount: outbox.length });
      void get().syncNow();
    } else {
      set({ events, school });
    }
  },

  syncNow: async (opts) => {
    const remote = buildRemoteAdapter(get().syncConfig);
    if (!remote) {
      set({ lastSyncedAt: new Date().toISOString(), syncStatus: 'idle', syncError: undefined });
      return;
    }
    set({ syncStatus: 'syncing', syncError: undefined });
    try {
      if (opts?.jitterMs && opts.jitterMs > 0) {
        await new Promise((r) => setTimeout(r, opts.jitterMs));
      }
      const outbox = await idb.listOutbox();
      for (const ev of outbox) {
        await remote.putEvent(ev);
        await idb.removeFromOutbox(ev.id);
      }
      if (remote.kind !== 'webdav-drop') {
        const remoteEvents = await remote.listEvents();
        if (remoteEvents.length > 0) {
          await idb.putManyEvents(remoteEvents);
        }
      }
      const all = await idb.listEvents();
      const remainingOutbox = await idb.listOutbox();
      set({
        events: all,
        outboxCount: remainingOutbox.length,
        school: reconstructSchoolState(all, teacherBank.items, DEFAULT_RULES),
        syncStatus: 'idle',
        lastSyncedAt: new Date().toISOString(),
      });
    } catch (err) {
      const remainingOutbox = await idb.listOutbox();
      set({
        outboxCount: remainingOutbox.length,
        syncStatus: 'error',
        syncError: err instanceof Error ? err.message : String(err),
      });
    }
  },

  updateSyncConfig: (patch) => {
    const next = { ...get().syncConfig, ...patch };
    try {
      localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    set({ syncConfig: next });
  },

  pickLocalDirectory: async () => {
    const name = await directoryAdapter.pickDirectory();
    get().updateSyncConfig({ mode: 'directory' });
    await get().syncNow();
    return name;
  },

  testRemoteConnection: async () => {
    const remote = buildRemoteAdapter(get().syncConfig);
    if (!remote) return idb.testConnection();
    return remote.testConnection();
  },

  loadDemoDataset: async () => {
    const demo = buildDemoEvents();
    await idb.putManyEvents(demo);
    const all = await idb.listEvents();
    set({
      events: all,
      school: reconstructSchoolState(all, teacherBank.items, DEFAULT_RULES),
      lastSyncedAt: new Date().toISOString(),
    });
  },

  clearAllData: async () => {
    await idb.clearAll();
    set({
      events: [],
      outboxCount: 0,
      school: reconstructSchoolState([], teacherBank.items, DEFAULT_RULES),
    });
  },

  exportBackupJson: () => {
    return JSON.stringify(
      {
        app: 'ceintures-calcul-mental',
        schemaVersion: SCHEMA_VERSION,
        exportedAt: new Date().toISOString(),
        events: get().events,
      },
      null,
      2,
    );
  },

  importBackupJson: async (raw) => {
    const parsed = JSON.parse(raw) as { events?: BeltEvent[] } | BeltEvent[];
    const arr = Array.isArray(parsed) ? parsed : parsed.events ?? [];
    const valid = arr.filter((e) => e && typeof e.id === 'string' && typeof e.type === 'string');
    await idb.putManyEvents(valid);
    const all = await idb.listEvents();
    set({
      events: all,
      school: reconstructSchoolState(all, teacherBank.items, DEFAULT_RULES),
      lastSyncedAt: new Date().toISOString(),
    });
    return valid.length;
  },

  setRole: (role) => {
    set({ role });
    persistPrefs({ ...get(), role });
  },

  setTeacherName: (teacherName) => {
    set({ teacherName });
    persistPrefs({ ...get(), teacherName });
  },

  setActiveGroupId: (activeGroupId) => {
    set({ activeGroupId });
    persistPrefs({ ...get(), activeGroupId });
  },

  selectColleagueProfile: ({ role, teacherName, groupId }) => {
    set({ role, teacherName, activeGroupId: groupId, profileChosen: true });
    persistPrefs({ ...get(), role, teacherName, activeGroupId: groupId, profileChosen: true });
  },

  resetColleagueProfile: () => {
    set({ profileChosen: false });
    persistPrefs({ ...get(), profileChosen: false });
  },

  assignStudentsToGroup: async (studentIds, toGroupId, reason) => {
    const { school, deviceId, teacherName, appendManyEvents } = get();
    const now = new Date().toISOString();
    const batch: BeltEvent[] = [];
    for (const stId of studentIds) {
      const sv = school.students[stId];
      if (!sv || sv.student.groupId === toGroupId) continue;
      batch.push({
        id: `ev-grpchg-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        schemaVersion: SCHEMA_VERSION,
        type: 'student.group_changed',
        timestamp: now,
        deviceId,
        author: teacherName || 'Enseignant',
        payload: {
          studentId: stId,
          fromGroupId: sv.student.groupId,
          toGroupId,
          reason: reason?.trim() || undefined,
        },
      });
    }
    if (batch.length > 0) {
      await appendManyEvents(batch);
    }
  },

  toggleDarkMode: () => {
    const darkMode = !get().darkMode;
    set({ darkMode });
    persistPrefs({ ...get(), darkMode });
  },
}));
