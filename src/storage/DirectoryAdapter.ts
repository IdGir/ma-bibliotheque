import { BeltEvent } from '../types/domain';
import { ConnectionDiagnostic, StorageAdapter } from './StorageAdapter';

/**
 * Adaptateur Dossier local synchronisé (File System Access API).
 * Idéal sur PC enseignant si le Nextcloud de l'école bloque CORS : on choisit le dossier synchronisé Nextcloud.
 */
export class DirectoryAdapter implements StorageAdapter {
  readonly kind = 'directory' as const;
  readonly label = 'Dossier local synchronisé (File System Access API)';
  private dirHandle: FileSystemDirectoryHandle | null = null;

  static isSupported(): boolean {
    return typeof window !== 'undefined' && 'showDirectoryPicker' in window;
  }

  async pickDirectory(): Promise<string> {
    if (!DirectoryAdapter.isSupported()) {
      throw new Error('Votre navigateur ne supporte pas l’accès direct à un dossier local (utilisez Chrome/Edge sur PC).');
    }
    const picker = (window as unknown as { showDirectoryPicker: (o?: { mode?: string }) => Promise<FileSystemDirectoryHandle> })
      .showDirectoryPicker;
    this.dirHandle = await picker({ mode: 'readwrite' });
    return this.dirHandle.name;
  }

  hasHandle(): boolean {
    return this.dirHandle !== null;
  }

  getFolderName(): string {
    return this.dirHandle?.name ?? '';
  }

  async listEvents(): Promise<BeltEvent[]> {
    if (!this.dirHandle) return [];
    const events: BeltEvent[] = [];
    const entries = (this.dirHandle as unknown as { values(): AsyncIterable<FileSystemHandle> }).values();
    for await (const entry of entries) {
      if (entry.kind === 'file' && entry.name.endsWith('.json')) {
        const file = await (entry as FileSystemFileHandle).getFile();
        try {
          const parsed = JSON.parse(await file.text()) as BeltEvent;
          if (parsed?.id) events.push(parsed);
        } catch {
          // Ignore fichier corrompu
        }
      }
    }
    return events;
  }

  async putEvent(event: BeltEvent): Promise<void> {
    if (!this.dirHandle) throw new Error('Aucun dossier sélectionné.');
    const safeName = `${event.id.replace(/[^a-zA-Z0-9._-]/g, '_')}.json`;
    const fileHandle = await this.dirHandle.getFileHandle(safeName, { create: true });
    const writable = await fileHandle.createWritable();
    await writable.write(JSON.stringify(event, null, 2));
    await writable.close();
  }

  async testConnection(): Promise<ConnectionDiagnostic> {
    if (!DirectoryAdapter.isSupported()) {
      return {
        ok: false,
        mode: this.label,
        canRead: false,
        canWrite: false,
        corsBlocked: false,
        message: 'Navigateur non compatible (utilisez Chrome ou Edge).',
      };
    }
    if (!this.dirHandle) {
      return {
        ok: false,
        mode: this.label,
        canRead: false,
        canWrite: false,
        corsBlocked: false,
        message: 'Cliquez sur « Choisir le dossier Nuage » pour autoriser la synchronisation.',
      };
    }
    const events = await this.listEvents();
    return {
      ok: true,
      mode: this.label,
      canRead: true,
      canWrite: true,
      corsBlocked: false,
      message: `Dossier « ${this.dirHandle.name} » connecté (${events.length} événements détectés).`,
    };
  }
}
