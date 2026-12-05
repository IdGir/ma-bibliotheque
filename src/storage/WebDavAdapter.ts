import { BeltEvent } from '../types/domain';
import { ConnectionDiagnostic, StorageAdapter } from './StorageAdapter';

function basicAuthHeader(username: string, password: string): string {
  const raw = `${username}:${password}`;
  const bytes = new TextEncoder().encode(raw);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return 'Basic ' + btoa(bin);
}

/**
 * Adaptateur Nextcloud WebDAV (et dépôt public écriture seule pour Chromebooks).
 * Chaque événement est stocké dans un fichier immuable `<id>.json` : zéro conflit de synchro.
 */
export class WebDavAdapter implements StorageAdapter {
  readonly kind: 'webdav' | 'webdav-drop';
  readonly label: string;
  private readonly baseUrl: string;
  private readonly authHeader: string;
  private readonly readAllowed: boolean;

  constructor(opts: {
    mode: 'webdav' | 'webdav-drop';
    url: string;
    username: string;
    password: string;
  }) {
    this.kind = opts.mode;
    this.readAllowed = opts.mode === 'webdav';
    this.baseUrl = opts.url.replace(/\/+$/, '');
    this.authHeader = basicAuthHeader(opts.username, opts.password);
    this.label =
      opts.mode === 'webdav'
        ? 'Nuage Nextcloud (WebDAV lecture + écriture)'
        : 'Nuage Nextcloud (Dépôt public écriture seule Chromebook)';
  }

  /** Extrait l'URL WebDAV publique depuis un lien de partage Nextcloud `/s/<token>` */
  static normalizeDropShareUrl(shareUrl: string): { webdavUrl: string; token: string } | null {
    const trimmed = shareUrl.trim().replace(/\/+$/, '');
    const m = trimmed.match(/^(https?:\/\/[^/]+)(.*)\/s\/([A-Za-z0-9]+)$/);
    if (!m) return null;
    const origin = m[1];
    const subPath = m[2].replace(/\/index\.php$/, '');
    const token = m[3];
    return {
      webdavUrl: `${origin}${subPath}/public.php/webdav`,
      token,
    };
  }

  private fileUrl(eventId: string): string {
    const safe = eventId.replace(/[^a-zA-Z0-9._-]/g, '_');
    return `${this.baseUrl}/${safe}.json`;
  }

  async putEvent(event: BeltEvent): Promise<void> {
    const res = await fetch(this.fileUrl(event.id), {
      method: 'PUT',
      headers: {
        Authorization: this.authHeader,
        'Content-Type': 'application/json; charset=utf-8',
      },
      body: JSON.stringify(event),
    });
    if (!res.ok) {
      throw new Error(`Échec WebDAV PUT (${res.status} ${res.statusText})`);
    }
  }

  async listEvents(): Promise<BeltEvent[]> {
    if (!this.readAllowed) {
      return [];
    }
    const res = await fetch(this.baseUrl + '/', {
      method: 'PROPFIND',
      headers: {
        Authorization: this.authHeader,
        Depth: '1',
        'Content-Type': 'application/xml; charset=utf-8',
      },
      body: `<?xml version="1.0" encoding="utf-8" ?>
<d:propfind xmlns:d="DAV:"><d:prop><d:getlastmodified/><d:getcontentlength/></d:prop></d:propfind>`,
    });
    if (!res.ok) {
      throw new Error(`Échec WebDAV PROPFIND (${res.status} ${res.statusText})`);
    }
    const xmlText = await res.text();
    const doc = new DOMParser().parseFromString(xmlText, 'application/xml');
    const hrefNodes = Array.from(doc.getElementsByTagNameNS('*', 'href'));
    const jsonNames = new Set<string>();
    for (const node of hrefNodes) {
      const href = node.textContent ?? '';
      const last = decodeURIComponent(href.split('/').filter(Boolean).pop() ?? '');
      if (last.endsWith('.json') && !last.startsWith('_probe')) {
        jsonNames.add(last);
      }
    }

    const events: BeltEvent[] = [];
    // Chargement par petits lots pour ménager Nextcloud
    const list = [...jsonNames];
    for (let i = 0; i < list.length; i += 8) {
      const batch = list.slice(i, i + 8);
      const loaded = await Promise.all(
        batch.map(async (name) => {
          const r = await fetch(`${this.baseUrl}/${encodeURIComponent(name)}`, {
            method: 'GET',
            headers: { Authorization: this.authHeader },
          });
          if (!r.ok) return null;
          return (await r.json()) as BeltEvent;
        }),
      );
      for (const ev of loaded) {
        if (ev?.id) events.push(ev);
      }
    }
    return events;
  }

  async testConnection(): Promise<ConnectionDiagnostic> {
    const t0 = performance.now();
    if (!this.baseUrl) {
      return {
        ok: false,
        mode: this.label,
        canRead: false,
        canWrite: false,
        corsBlocked: false,
        message: 'URL WebDAV non renseignée.',
      };
    }
    try {
      const probeUrl = `${this.baseUrl}/_probe-${Date.now()}.txt`;
      const putRes = await fetch(probeUrl, {
        method: 'PUT',
        headers: { Authorization: this.authHeader, 'Content-Type': 'text/plain' },
        body: 'ok',
      });
      const canWrite = putRes.ok;
      let canRead = false;
      if (this.readAllowed) {
        const propRes = await fetch(this.baseUrl + '/', {
          method: 'PROPFIND',
          headers: { Authorization: this.authHeader, Depth: '1' },
        });
        canRead = propRes.ok;
        if (canWrite) {
          await fetch(probeUrl, { method: 'DELETE', headers: { Authorization: this.authHeader } }).catch(() => {});
        }
      }
      const latencyMs = Math.round(performance.now() - t0);
      if (canWrite || canRead) {
        return {
          ok: true,
          mode: this.label,
          canRead,
          canWrite,
          corsBlocked: false,
          latencyMs,
          message: `Connexion Nuage réussie (${latencyMs} ms). Lecture: ${canRead ? 'oui' : 'non'}, Écriture: ${canWrite ? 'oui' : 'non'}.`,
        };
      }
      return {
        ok: false,
        mode: this.label,
        canRead,
        canWrite,
        corsBlocked: false,
        latencyMs,
        message: `Le serveur Nuage a répondu HTTP ${putRes.status}. Vérifie l’URL, le mot de passe d’application ou les droits du dossier.`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const likelyCors = msg.includes('Failed to fetch') || msg.includes('NetworkError') || msg.includes('CORS');
      return {
        ok: false,
        mode: this.label,
        canRead: false,
        canWrite: false,
        corsBlocked: likelyCors,
        message: likelyCors
          ? 'Requête bloquée (CORS ou hors ligne). Si l’application est sur GitHub Pages, Nextcloud bloque probablement les requêtes navigateur inter-domaines — utilise le mode « Dossier local synchronisé » ou « Export/Import JSON ».'
          : `Erreur réseau : ${msg}`,
      };
    }
  }
}
