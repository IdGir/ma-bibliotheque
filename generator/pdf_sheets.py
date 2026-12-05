# -*- coding: utf-8 -*-
"""Génère les feuilles A4 N&B « 15 calculs en 3 minutes » avec repères de calage aux 4 coins et QR code."""
import io
import json
import os
import pymupdf
import qrcode

HERE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.abspath(os.path.join(HERE, '..', 'src', 'data'))
OUT_DIR = os.path.join(HERE, 'out')
os.makedirs(OUT_DIR, exist_ok=True)

# Géométrie canonique A4 (en mm, 210 x 297) — partagée avec src/paper/sheetGeometry.ts
A4_W_MM = 210.0
A4_H_MM = 297.0
MM_TO_PT = 72.0 / 25.4

# Centres des 4 carrés de calage (mm)
FIDUCIALS_MM = {
    'tl': (12.0, 12.0),
    'tr': (198.0, 12.0),
    'bl': (12.0, 285.0),
    'br': (198.0, 285.0),
}
FIDUCIAL_SIZE_MM = 6.0

# Grille des 15 lignes (en mm)
ROW_START_Y_MM = 56.0
ROW_STEP_Y_MM = 15.0
ANS_BOX_X_MM = 132.0
ANS_BOX_W_MM = 44.0
ANS_BOX_H_MM = 11.0


def mm(v):
    return v * MM_TO_PT


def make_qr_png(payload: str) -> bytes:
    qr = qrcode.QRCode(version=None, error_correction=qrcode.constants.ERROR_CORRECT_M, box_size=8, border=1)
    qr.add_data(payload)
    qr.make(fit=True)
    img = qr.make_image(fill_color='black', back_color='white')
    buf = io.BytesIO()
    img.save(buf, format='PNG')
    return buf.getvalue()


def render_test15_pdf(belt_id: str, version: int = 1, student_name: str = '', student_id: str = '', out_path: str | None = None):
    bank = json.load(open(os.path.join(DATA_DIR, 'bank-teacher.json'), encoding='utf-8'))
    belt = next(b for b in bank['belts'] if b['id'] == belt_id)
    test = next(t for t in bank['tests15'][belt_id] if t['version'] == version)

    doc = pymupdf.open()
    page = doc.new_page(width=mm(A4_W_MM), height=mm(A4_H_MM))

    # 1. 4 repères de calage noirs aux coins
    half = FIDUCIAL_SIZE_MM / 2
    for cx, cy in FIDUCIALS_MM.values():
        rect = pymupdf.Rect(mm(cx - half), mm(cy - half), mm(cx + half), mm(cy + half))
        page.draw_rect(rect, color=(0, 0, 0), fill=(0, 0, 0))

    # 2. En-tête + QR code
    qr_payload = json.dumps({
        'k': 't15',
        'b': belt_id,
        'v': version,
        's': student_id or None,
    }, separators=(',', ':'))
    qr_rect = pymupdf.Rect(mm(164), mm(14), mm(190), mm(40))
    page.insert_image(qr_rect, stream=make_qr_png(qr_payload))

    page.insert_text(pymupdf.Point(mm(18), mm(21)), f"CEINTURE {belt['name'].upper()} — TEST DE PASSAGE (3 min)", fontsize=14, fontname='helv', color=(0, 0, 0))
    page.insert_text(pymupdf.Point(mm(18), mm(28)), f"15 calculs · Version {version} · Seuil de réussite : 13 / 15", fontsize=9.5, fontname='helv', color=(0.25, 0.25, 0.25))

    # Cadre élève
    page.draw_rect(pymupdf.Rect(mm(18), mm(33), mm(158), mm(46)), color=(0, 0, 0), width=0.8)
    label = f"Prénom & Nom : {student_name}" if student_name else "Prénom & Nom : ____________________________________   Classe : ________"
    page.insert_text(pymupdf.Point(mm(21), mm(41)), label, fontsize=10, fontname='helv', color=(0, 0, 0))
    page.insert_text(pymupdf.Point(mm(18), mm(51)), "Écris uniquement la réponse dans la case. Barre proprement si tu te trompes.", fontsize=8.5, fontname='helv', color=(0.3, 0.3, 0.3))

    # En-têtes colonnes
    page.insert_text(pymupdf.Point(mm(132), mm(53.5)), "Réponse", fontsize=8, fontname='helv', color=(0.35, 0.35, 0.35))
    page.insert_text(pymupdf.Point(mm(180), mm(53.5)), "Prof", fontsize=8, fontname='helv', color=(0.35, 0.35, 0.35))

    # 3. 15 lignes fixes
    for i, q in enumerate(test['questions']):
        y0 = ROW_START_Y_MM + i * ROW_STEP_Y_MM
        # Ligne séparatrice légère
        page.draw_line(pymupdf.Point(mm(18), mm(y0 + ROW_STEP_Y_MM - 1.5)), pymupdf.Point(mm(192), mm(y0 + ROW_STEP_Y_MM - 1.5)), color=(0.82, 0.82, 0.82), width=0.5)
        # Numéro
        page.insert_text(pymupdf.Point(mm(18), mm(y0 + 7.5)), f"{i+1:02d}", fontsize=10, fontname='helv', color=(0.3, 0.3, 0.3))
        # Question
        qtxt = q['q'].replace(' ', ' ').replace('−', '-')
        page.insert_text(pymupdf.Point(mm(28), mm(y0 + 7.8)), qtxt, fontsize=11.5, fontname='helv', color=(0, 0, 0))
        # Case réponse fixe
        ans_rect = pymupdf.Rect(mm(ANS_BOX_X_MM), mm(y0), mm(ANS_BOX_X_MM + ANS_BOX_W_MM), mm(y0 + ANS_BOX_H_MM))
        page.draw_rect(ans_rect, color=(0, 0, 0), width=1.1)
        # Case correction enseignant
        chk_rect = pymupdf.Rect(mm(182), mm(y0 + 2.5), mm(188), mm(y0 + 8.5))
        page.draw_rect(chk_rect, color=(0.4, 0.4, 0.4), width=0.8)

    page.insert_text(pymupdf.Point(mm(18), mm(286)), f"Ceintures de calcul mental · {belt['id']}-t15-v{version} · Score : ____ / 15", fontsize=8.5, fontname='helv', color=(0.25, 0.25, 0.25))

    target = out_path or os.path.join(OUT_DIR, f"test15-{belt_id}-v{version}.pdf")
    doc.save(target)
    return target


if __name__ == '__main__':
    p = render_test15_pdf('rouge', 1)
    print('PDF test généré :', p)
