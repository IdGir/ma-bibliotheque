import jsQR from 'jsqr';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  A4_H_MM,
  A4_W_MM,
  ANS_BOX_H_MM,
  ANS_BOX_W_MM,
  ANS_BOX_X_MM,
  FIDUCIALS_MM,
  ROW_START_Y_MM,
  ROW_STEP_Y_MM,
  SheetQrPayload,
} from './sheetGeometry';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface ScannedBoxResult {
  questionIndex: number;
  cropDataUrl: string;
  ocrText: string;
  confidence: number;
  isBlank: boolean;
}

export interface ScannedPageResult {
  pageIndex: number;
  qr: SheetQrPayload | null;
  fiducialsFound: number;
  rotated180: boolean;
  boxes: ScannedBoxResult[];
  previewDataUrl: string;
}

/** Convertit un fichier PDF multi-pages ou une image en liste de canvases A4 scannés */
export async function loadPagesToCanvases(file: File): Promise<HTMLCanvasElement[]> {
  if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
    const buf = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: new Uint8Array(buf) }).promise;
    const canvases: HTMLCanvasElement[] = [];
    for (let p = 1; p <= pdf.numPages; p++) {
      const page = await pdf.getPage(p);
      const vp0 = page.getViewport({ scale: 1 });
      const scale = Math.min(2.2, Math.max(1.5, 1300 / vp0.width));
      const viewport = page.getViewport({ scale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      await page.render({ canvasContext: ctx, viewport }).promise;
      canvases.push(canvas);
    }
    return canvases;
  }

  // Image (PNG/JPG/WebP)
  const imgUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Image illisible.'));
      el.src = imgUrl;
    });
    const canvas = document.createElement('canvas');
    const maxW = 1400;
    const ratio = img.width > maxW ? maxW / img.width : 1;
    canvas.width = Math.round(img.width * ratio);
    canvas.height = Math.round(img.height * ratio);
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return [canvas];
  } finally {
    URL.revokeObjectURL(imgUrl);
  }
}

function rotateCanvas180(src: HTMLCanvasElement): HTMLCanvasElement {
  const dst = document.createElement('canvas');
  dst.width = src.width;
  dst.height = src.height;
  const ctx = dst.getContext('2d', { willReadFrequently: true })!;
  ctx.translate(dst.width, dst.height);
  ctx.rotate(Math.PI);
  ctx.drawImage(src, 0, 0);
  return dst;
}

function tryReadQr(canvas: HTMLCanvasElement): { payload: SheetQrPayload | null; flipped: boolean } {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const w = canvas.width;
  const h = canvas.height;

  // 1. Zone haut-droite attendue
  const rx = Math.floor(w * 0.68);
  const ry = Math.floor(h * 0.02);
  const rw = Math.floor(w * 0.30);
  const rh = Math.floor(h * 0.22);
  const imgData = ctx.getImageData(rx, ry, rw, rh);
  const hit = jsQR(imgData.data, rw, rh);
  if (hit?.data) {
    try {
      return { payload: JSON.parse(hit.data) as SheetQrPayload, flipped: false };
    } catch {
      // continue
    }
  }

  // 2. Pleine page (orientation normale)
  const full = ctx.getImageData(0, 0, w, h);
  const hitFull = jsQR(full.data, w, h);
  if (hitFull?.data) {
    try {
      // Si le QR est trouvé en bas à gauche, la feuille a été scannée à l'envers (180°)
      const cy = hitFull.location.topLeftCorner.y;
      const flipped = cy > h * 0.55;
      return { payload: JSON.parse(hitFull.data) as SheetQrPayload, flipped };
    } catch {
      // ignore
    }
  }

  return { payload: null, flipped: false };
}

interface Pt {
  x: number;
  y: number;
}

/** Cherche le centre d'un carré noir de calage dans une région donnée */
function findCornerFiducial(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): Pt | null {
  const sx0 = Math.max(0, Math.floor(x0));
  const sy0 = Math.max(0, Math.floor(y0));
  const sx1 = Math.min(w - 1, Math.floor(x1));
  const sy1 = Math.min(h - 1, Math.floor(y1));

  // Fenêtre glissante de taille ~ (fiducialSize / A4_W) * w
  const win = Math.max(8, Math.round((6 / A4_W_MM) * w * 0.85));
  let bestScore = 0;
  let bestCx = 0;
  let bestCy = 0;

  for (let y = sy0; y <= sy1 - win; y += 2) {
    for (let x = sx0; x <= sx1 - win; x += 2) {
      let dark = 0;
      let total = 0;
      for (let dy = 0; dy < win; dy += 2) {
        const rowOff = (y + dy) * w;
        for (let dx = 0; dx < win; dx += 2) {
          const idx = (rowOff + x + dx) * 4;
          const lum = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
          if (lum < 110) dark++;
          total++;
        }
      }
      const ratio = dark / total;
      if (ratio > bestScore) {
        bestScore = ratio;
        bestCx = x + win / 2;
        bestCy = y + win / 2;
      }
    }
  }

  return bestScore >= 0.72 ? { x: bestCx, y: bestCy } : null;
}

function detectFiducials(canvas: HTMLCanvasElement): {
  tl: Pt;
  tr: Pt;
  bl: Pt;
  br: Pt;
  foundCount: number;
} {
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  const w = canvas.width;
  const h = canvas.height;
  const img = ctx.getImageData(0, 0, w, h).data;

  const def = {
    tl: { x: (FIDUCIALS_MM.tl.x / A4_W_MM) * w, y: (FIDUCIALS_MM.tl.y / A4_H_MM) * h },
    tr: { x: (FIDUCIALS_MM.tr.x / A4_W_MM) * w, y: (FIDUCIALS_MM.tr.y / A4_H_MM) * h },
    bl: { x: (FIDUCIALS_MM.bl.x / A4_W_MM) * w, y: (FIDUCIALS_MM.bl.y / A4_H_MM) * h },
    br: { x: (FIDUCIALS_MM.br.x / A4_W_MM) * w, y: (FIDUCIALS_MM.br.y / A4_H_MM) * h },
  };

  const tl = findCornerFiducial(img, w, h, 0, 0, w * 0.16, h * 0.12);
  const tr = findCornerFiducial(img, w, h, w * 0.84, 0, w, h * 0.12);
  const bl = findCornerFiducial(img, w, h, 0, h * 0.88, w * 0.16, h);
  const br = findCornerFiducial(img, w, h, w * 0.84, h * 0.88, w, h);

  const foundCount = [tl, tr, bl, br].filter(Boolean).length;
  return {
    tl: tl ?? def.tl,
    tr: tr ?? def.tr,
    bl: bl ?? def.bl,
    br: br ?? def.br,
    foundCount,
  };
}

/** Interpolation bilinéaire dans le repère défini par les 4 repères de calage */
function mmToPixel(
  xMm: number,
  yMm: number,
  corners: { tl: Pt; tr: Pt; bl: Pt; br: Pt },
): Pt {
  const u = (xMm - FIDUCIALS_MM.tl.x) / (FIDUCIALS_MM.tr.x - FIDUCIALS_MM.tl.x);
  const v = (yMm - FIDUCIALS_MM.tl.y) / (FIDUCIALS_MM.bl.y - FIDUCIALS_MM.tl.y);
  const topX = corners.tl.x + u * (corners.tr.x - corners.tl.x);
  const topY = corners.tl.y + u * (corners.tr.y - corners.tl.y);
  const botX = corners.bl.x + u * (corners.br.x - corners.bl.x);
  const botY = corners.bl.y + u * (corners.br.y - corners.bl.y);
  return {
    x: topX + v * (botX - topX),
    y: topY + v * (botY - topY),
  };
}

// ---------------------------------------------------------------- OCR léger local (100 % navigateur, 0 CDN)
// Prototypes 7x9 simplifiés pour chiffres 0..9
const DIGIT_TEMPLATES: Record<string, string[]> = {
  '0': [
    ' 11111 ',
    '11   11',
    '11   11',
    '11   11',
    '11   11',
    '11   11',
    '11   11',
    '11   11',
    ' 11111 ',
  ],
  '1': [
    '   11  ',
    '  111  ',
    ' 1 11  ',
    '   11  ',
    '   11  ',
    '   11  ',
    '   11  ',
    '   11  ',
    ' 111111',
  ],
  '2': [
    ' 11111 ',
    '11   11',
    '     11',
    '    11 ',
    '   11  ',
    '  11   ',
    ' 11    ',
    '11     ',
    '1111111',
  ],
  '3': [
    ' 11111 ',
    '11   11',
    '     11',
    '  1111 ',
    '     11',
    '     11',
    '     11',
    '11   11',
    ' 11111 ',
  ],
  '4': [
    '    11 ',
    '   111 ',
    '  1 11 ',
    ' 1  11 ',
    '1   11 ',
    '1111111',
    '    11 ',
    '    11 ',
    '    11 ',
  ],
  '5': [
    '1111111',
    '11     ',
    '11     ',
    '111111 ',
    '     11',
    '     11',
    '     11',
    '11   11',
    ' 11111 ',
  ],
  '6': [
    '  1111 ',
    ' 11    ',
    '11     ',
    '111111 ',
    '11   11',
    '11   11',
    '11   11',
    '11   11',
    ' 11111 ',
  ],
  '7': [
    '1111111',
    '     11',
    '    11 ',
    '   11  ',
    '   11  ',
    '  11   ',
    '  11   ',
    '  11   ',
    '  11   ',
  ],
  '8': [
    ' 11111 ',
    '11   11',
    '11   11',
    ' 11111 ',
    '11   11',
    '11   11',
    '11   11',
    '11   11',
    ' 11111 ',
  ],
  '9': [
    ' 11111 ',
    '11   11',
    '11   11',
    '11   11',
    ' 111111',
    '     11',
    '     11',
    '    11 ',
    ' 1111  ',
  ],
};

function recognizeDigitPatch(bin: Uint8Array, w: number, h: number, x0: number, y0: number, x1: number, y1: number): { ch: string; conf: number } {
  const pw = Math.max(1, x1 - x0 + 1);
  const ph = Math.max(1, y1 - y0 + 1);

  // Cas virgule ou point
  if (pw <= 5 && ph <= 7 && y0 > h * 0.45) {
    return { ch: ',', conf: 0.7 };
  }
  // Cas barre verticale fine -> '1'
  if (ph / pw >= 2.7 && pw <= Math.max(6, Math.round(h * 0.25))) {
    return { ch: '1', conf: 0.78 };
  }

  let bestCh = '?';
  let bestScore = -1;
  let secondScore = -1;

  for (const [digit, tpl] of Object.entries(DIGIT_TEMPLATES)) {
    let score = 0;
    let total = 0;
    for (let gy = 0; gy < 9; gy++) {
      for (let gx = 0; gx < 7; gx++) {
        const sy = Math.min(h - 1, y0 + Math.floor(((gy + 0.5) / 9) * ph));
        const sx = Math.min(w - 1, x0 + Math.floor(((gx + 0.5) / 7) * pw));
        const pix = bin[sy * w + sx];
        const expected = tpl[gy][gx] === '1' ? 1 : 0;
        if (pix === expected) score += 1;
        total += 1;
      }
    }
    const normScore = score / total;
    if (normScore > bestScore) {
      secondScore = bestScore;
      bestScore = normScore;
      bestCh = digit;
    } else if (normScore > secondScore) {
      secondScore = normScore;
    }
  }

  const margin = Math.max(0, bestScore - secondScore);
  const conf = Math.min(0.95, Math.max(0.25, bestScore * 0.75 + margin * 1.4));
  return { ch: bestCh, conf: Number(conf.toFixed(2)) };
}

export function analyzeAnswerBoxImage(imgData: ImageData): { text: string; confidence: number; isBlank: boolean } {
  const { width: w, height: h, data } = imgData;
  // Ignore les bords de la case (4px) pour éviter de lire le cadre imprimé
  const padX = Math.max(4, Math.round(w * 0.04));
  const padY = Math.max(3, Math.round(h * 0.12));

  const bin = new Uint8Array(w * h);
  let inkCount = 0;
  for (let y = padY; y < h - padY; y++) {
    for (let x = padX; x < w - padX; x++) {
      const idx = (y * w + x) * 4;
      const lum = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
      if (lum < 155) {
        bin[y * w + x] = 1;
        inkCount++;
      }
    }
  }

  if (inkCount < 10) {
    return { text: '', confidence: 0.99, isBlank: true };
  }

  // Projection verticale pour segmenter les caractères de gauche à droite
  const colHasInk = new Uint8Array(w);
  for (let x = padX; x < w - padX; x++) {
    for (let y = padY; y < h - padY; y++) {
      if (bin[y * w + x]) {
        colHasInk[x] = 1;
        break;
      }
    }
  }

  const segments: Array<{ x0: number; x1: number }> = [];
  let inSeg = false;
  let segStart = 0;
  for (let x = padX; x < w - padX; x++) {
    if (colHasInk[x] && !inSeg) {
      inSeg = true;
      segStart = x;
    } else if (!colHasInk[x] && inSeg) {
      inSeg = false;
      if (x - segStart >= 2) segments.push({ x0: segStart, x1: x - 1 });
    }
  }
  if (inSeg && w - padX - segStart >= 2) segments.push({ x0: segStart, x1: w - padX - 1 });

  if (segments.length === 0) return { text: '', confidence: 0.9, isBlank: true };

  let out = '';
  let confSum = 0;
  for (const seg of segments) {
    let y0 = h;
    let y1 = 0;
    for (let y = padY; y < h - padY; y++) {
      for (let x = seg.x0; x <= seg.x1; x++) {
        if (bin[y * w + x]) {
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (y1 <= y0) continue;
    const res = recognizeDigitPatch(bin, w, h, seg.x0, y0, seg.x1, y1);
    out += res.ch;
    confSum += res.conf;
  }

  const avgConf = out.length > 0 ? confSum / out.length : 0.2;
  return {
    text: out,
    confidence: Number(avgConf.toFixed(2)),
    isBlank: out.length === 0,
  };
}

export function processScannedCanvas(rawCanvas: HTMLCanvasElement, pageIndex: number): ScannedPageResult {
  const qrCheck = tryReadQr(rawCanvas);
  const canvas = qrCheck.flipped ? rotateCanvas180(rawCanvas) : rawCanvas;
  const qr = qrCheck.flipped ? tryReadQr(canvas).payload : qrCheck.payload;
  const corners = detectFiducials(canvas);

  const srcCtx = canvas.getContext('2d', { willReadFrequently: true })!;
  const boxes: ScannedBoxResult[] = [];

  for (let i = 0; i < 15; i++) {
    const yMm = ROW_START_Y_MM + i * ROW_STEP_Y_MM;
    const tlPx = mmToPixel(ANS_BOX_X_MM, yMm, corners);
    const brPx = mmToPixel(ANS_BOX_X_MM + ANS_BOX_W_MM, yMm + ANS_BOX_H_MM, corners);

    const sx = Math.max(0, Math.floor(tlPx.x));
    const sy = Math.max(0, Math.floor(tlPx.y));
    const sw = Math.max(16, Math.min(canvas.width - sx, Math.ceil(brPx.x - tlPx.x)));
    const sh = Math.max(12, Math.min(canvas.height - sy, Math.ceil(brPx.y - tlPx.y)));

    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = sw;
    cropCanvas.height = sh;
    const cctx = cropCanvas.getContext('2d', { willReadFrequently: true })!;
    cctx.drawImage(canvas, sx, sy, sw, sh, 0, 0, sw, sh);

    const ocr = analyzeAnswerBoxImage(cctx.getImageData(0, 0, sw, sh));
    boxes.push({
      questionIndex: i,
      cropDataUrl: cropCanvas.toDataURL('image/png'),
      ocrText: ocr.text,
      confidence: ocr.confidence,
      isBlank: ocr.isBlank,
    });
  }

  // Vignette de prévisualisation de la page entière
  const prevCanvas = document.createElement('canvas');
  prevCanvas.width = 420;
  prevCanvas.height = Math.round((420 * canvas.height) / canvas.width);
  prevCanvas.getContext('2d')!.drawImage(canvas, 0, 0, prevCanvas.width, prevCanvas.height);

  void srcCtx;
  return {
    pageIndex,
    qr,
    fiducialsFound: corners.foundCount,
    rotated180: qrCheck.flipped,
    boxes,
    previewDataUrl: prevCanvas.toDataURL('image/jpeg', 0.75),
  };
}

/** Génère une fausse feuille scannée en mémoire pour tester la chaîne complète sans scanner physique */
export async function buildSyntheticScannedCanvas(
  beltId: string,
  version: number,
  studentId: string,
  simulatedAnswers: string[],
): Promise<HTMLCanvasElement> {
  const { makeQrDataUrl } = await import('./sheetGeometry');
  const qrUrl = await makeQrDataUrl({ k: 't15', b: beltId, v: version, s: studentId });

  const w = 1240;
  const h = 1754;
  const pxPerMmX = w / A4_W_MM;
  const pxPerMmY = h / A4_H_MM;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h);

  // 4 fiducials
  ctx.fillStyle = '#000000';
  for (const pt of Object.values(FIDUCIALS_MM)) {
    ctx.fillRect((pt.x - 3) * pxPerMmX, (pt.y - 3) * pxPerMmY, 6 * pxPerMmX, 6 * pxPerMmY);
  }

  // QR
  const qrImg = await new Promise<HTMLImageElement>((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.src = qrUrl;
  });
  ctx.drawImage(qrImg, 164 * pxPerMmX, 14 * pxPerMmY, 26 * pxPerMmX, 26 * pxPerMmY);

  // 15 cases + réponses simulées
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 2;
  ctx.font = 'bold 34px monospace';
  ctx.fillStyle = '#111111';
  for (let i = 0; i < 15; i++) {
    const yMm = ROW_START_Y_MM + i * ROW_STEP_Y_MM;
    ctx.strokeRect(ANS_BOX_X_MM * pxPerMmX, yMm * pxPerMmY, ANS_BOX_W_MM * pxPerMmX, ANS_BOX_H_MM * pxPerMmY);
    const ans = simulatedAnswers[i] ?? '';
    if (ans) {
      ctx.fillText(ans, (ANS_BOX_X_MM + 4) * pxPerMmX, (yMm + 8.5) * pxPerMmY);
    }
  }
  return canvas;
}
