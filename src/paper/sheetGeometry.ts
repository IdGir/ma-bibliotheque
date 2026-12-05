import QRCode from 'qrcode';
import { BeltMeta, StudentView, TeacherQuestion } from '../types/domain';

export const A4_W_MM = 210;
export const A4_H_MM = 297;

export const FIDUCIALS_MM = {
  tl: { x: 12, y: 12 },
  tr: { x: 198, y: 12 },
  bl: { x: 12, y: 285 },
  br: { x: 198, y: 285 },
};
export const FIDUCIAL_SIZE_MM = 6;

export const ROW_START_Y_MM = 56;
export const ROW_STEP_Y_MM = 15;
export const ANS_BOX_X_MM = 132;
export const ANS_BOX_W_MM = 44;
export const ANS_BOX_H_MM = 11;

export interface SheetQrPayload {
  k: 't15';
  b: string;
  v: number;
  s?: string | null;
}

export interface PrintableSheetEntry {
  student?: StudentView;
  belt: BeltMeta;
  version: number;
  questions: TeacherQuestion[];
}

function escapeHtml(s: string): string {
  return s
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

export async function makeQrDataUrl(payload: SheetQrPayload): Promise<string> {
  return QRCode.toDataURL(JSON.stringify(payload), {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 180,
    color: { dark: '#000000', light: '#ffffff' },
  });
}

export async function openPrintableSheetsWindow(entries: PrintableSheetEntry[]): Promise<void> {
  const rendered = await Promise.all(
    entries.map(async (entry) => {
      const qrUrl = await makeQrDataUrl({
        k: 't15',
        b: entry.belt.id,
        v: entry.version,
        s: entry.student?.student.id ?? null,
      });
      const studentLabel = entry.student
        ? `${entry.student.student.firstName} ${entry.student.student.lastName} — ${entry.student.student.className}`
        : '____________________________________   Classe : ________';

      const rowsHtml = entry.questions
        .map(
          (q, idx) => `
          <div class="row" style="top:${ROW_START_Y_MM + idx * ROW_STEP_Y_MM}mm;">
            <div class="num">${String(idx + 1).padStart(2, '0')}</div>
            <div class="q">${escapeHtml(q.q)}</div>
            <div class="ans-box"></div>
            <div class="prof-box"></div>
          </div>`,
        )
        .join('');

      return `
      <section class="page">
        <div class="fid tl"></div><div class="fid tr"></div><div class="fid bl"></div><div class="fid br"></div>
        <img class="qr" src="${qrUrl}" alt="QR" />
        <div class="hdr">
          <h1>CEINTURE ${escapeHtml(entry.belt.name.toUpperCase())} — TEST DE PASSAGE (3 min)</h1>
          <div class="sub">15 calculs · Version ${entry.version} · Seuil de réussite : 13 / 15</div>
          <div class="student-box">Prénom &amp; Nom : <strong>${escapeHtml(studentLabel)}</strong></div>
          <div class="tip">Écris uniquement la réponse dans la case. Barre proprement si tu te trompes.</div>
        </div>
        <div class="col-h col-r">Réponse</div>
        <div class="col-h col-p">Prof</div>
        ${rowsHtml}
        <div class="foot">Ceintures de calcul mental · ${escapeHtml(entry.belt.id)}-t15-v${entry.version} · Score : ____ / 15</div>
      </section>`;
    }),
  );

  const html = `<!doctype html>
  <html lang="fr">
  <head>
    <meta charset="utf-8" />
    <title>Feuilles de test — Ceintures de calcul mental</title>
    <style>
      @page { size: 210mm 297mm; margin: 0; }
      * { box-sizing: border-box; margin: 0; padding: 0; }
      body { font-family: 'Lexend', system-ui, sans-serif; color: #000; background: #fff; }
      .page { position: relative; width: 210mm; height: 297mm; page-break-after: always; overflow: hidden; }
      .fid { position: absolute; width: ${FIDUCIAL_SIZE_MM}mm; height: ${FIDUCIAL_SIZE_MM}mm; background: #000; }
      .tl { left: ${FIDUCIALS_MM.tl.x - FIDUCIAL_SIZE_MM / 2}mm; top: ${FIDUCIALS_MM.tl.y - FIDUCIAL_SIZE_MM / 2}mm; }
      .tr { left: ${FIDUCIALS_MM.tr.x - FIDUCIAL_SIZE_MM / 2}mm; top: ${FIDUCIALS_MM.tr.y - FIDUCIAL_SIZE_MM / 2}mm; }
      .bl { left: ${FIDUCIALS_MM.bl.x - FIDUCIAL_SIZE_MM / 2}mm; top: ${FIDUCIALS_MM.bl.y - FIDUCIAL_SIZE_MM / 2}mm; }
      .br { left: ${FIDUCIALS_MM.br.x - FIDUCIAL_SIZE_MM / 2}mm; top: ${FIDUCIALS_MM.br.y - FIDUCIAL_SIZE_MM / 2}mm; }
      .qr { position: absolute; left: 164mm; top: 14mm; width: 26mm; height: 26mm; }
      .hdr { position: absolute; left: 18mm; top: 15mm; width: 140mm; }
      .hdr h1 { font-size: 13.5pt; font-weight: 700; margin-bottom: 1.5mm; }
      .hdr .sub { font-size: 9pt; color: #333; margin-bottom: 3mm; }
      .student-box { border: 0.35mm solid #000; padding: 2.5mm 3mm; font-size: 10pt; margin-bottom: 2mm; }
      .tip { font-size: 8pt; color: #333; }
      .col-h { position: absolute; top: 51.5mm; font-size: 8pt; color: #444; }
      .col-r { left: ${ANS_BOX_X_MM}mm; }
      .col-p { left: 180mm; }
      .row { position: absolute; left: 18mm; width: 174mm; height: ${ROW_STEP_Y_MM - 1.5}mm; border-bottom: 0.2mm solid #ccc; }
      .num { position: absolute; left: 0; top: 3mm; font-size: 10pt; color: #444; font-weight: 600; }
      .q { position: absolute; left: 10mm; top: 2.5mm; width: 102mm; font-size: 11.5pt; font-weight: 500; }
      .ans-box { position: absolute; left: ${ANS_BOX_X_MM - 18}mm; top: 0; width: ${ANS_BOX_W_MM}mm; height: ${ANS_BOX_H_MM}mm; border: 0.4mm solid #000; }
      .prof-box { position: absolute; left: 164mm; top: 2.5mm; width: 6mm; height: 6mm; border: 0.3mm solid #666; }
      .foot { position: absolute; left: 18mm; bottom: 8mm; font-size: 8.5pt; color: #333; }
    </style>
  </head>
  <body>${rendered.join('')}</body>
  </html>`;

  const w = window.open('', '_blank');
  if (!w) throw new Error('Fenêtre d’impression bloquée par le navigateur.');
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  window.setTimeout(() => w.print(), 350);
}

export function openPrintableDiploma(student: StudentView, belt: BeltMeta, dateStr: string): void {
  const html = `<!doctype html>
  <html lang="fr">
  <head>
    <meta charset="utf-8" />
    <title>Diplôme Ceinture ${escapeHtml(belt.name)}</title>
    <style>
      @page { size: A4 landscape; margin: 12mm; }
      body { font-family: system-ui, sans-serif; display: flex; align-items: center; justify-content: center; min-height: 92vh; }
      .card { border: 6px double ${belt.col}; border-radius: 18px; padding: 28px 44px; text-align: center; width: 100%; max-width: 240mm; }
      .tag { display: inline-block; padding: 8px 22px; border-radius: 999px; background: ${belt.col}; color: ${belt.ink}; font-weight: 700; font-size: 20pt; margin: 14px 0; border: 1px solid #0002; }
      h1 { font-size: 26pt; margin: 8px 0; }
      .name { font-size: 30pt; font-weight: 800; margin: 16px 0; color: #111827; }
      .meta { font-size: 13pt; color: #4b5563; margin-top: 24px; display: flex; justify-content: space-between; }
    </style>
  </head>
  <body>
    <div class="card">
      <div>CEINTURES DE CALCUL MENTAL</div>
      <h1>Diplôme de réussite</h1>
      <div class="name">${escapeHtml(student.student.firstName)} ${escapeHtml(student.student.lastName)}</div>
      <div>Classe de ${escapeHtml(student.student.className)} a validé avec succès la</div>
      <div class="tag">Ceinture ${escapeHtml(belt.name)} (${escapeHtml(belt.level)})</div>
      <div class="meta">
        <span>Obtenue le ${escapeHtml(dateStr)}</span>
        <span>Signature de l’enseignant : ______________________</span>
      </div>
    </div>
  </body>
  </html>`;
  const w = window.open('', '_blank');
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  window.setTimeout(() => w.print(), 300);
}
