import { BeltEvent } from '../types/domain';

export interface ConnectionDiagnostic {
  ok: boolean;
  mode: string;
  canRead: boolean;
  canWrite: boolean;
  corsBlocked: boolean;
  message: string;
  latencyMs?: number;
}

export interface StorageAdapter {
  readonly kind: 'indexeddb' | 'webdav' | 'webdav-drop' | 'directory';
  readonly label: string;
  listEvents(): Promise<BeltEvent[]>;
  putEvent(event: BeltEvent): Promise<void>;
  testConnection(): Promise<ConnectionDiagnostic>;
}

export interface SyncConfig {
  mode: 'local' | 'webdav' | 'webdav-drop' | 'directory';
  webdavUrl: string;
  username: string;
  appPassword: string;
  dropShareUrl: string;
  dropPassword: string;
}

export const DEFAULT_SYNC_CONFIG: SyncConfig = {
  mode: 'local',
  webdavUrl: '',
  username: '',
  appPassword: '',
  dropShareUrl: '',
  dropPassword: '',
};
