# -*- coding: utf-8 -*-
"""Mémos A5 + cartes A6 (recto/verso) + cartes Leitner 5×4 cm, par ceinture. HTML -> PDF (Chromium)."""
import html, json, os, random, re, sys
from playwright.sync_api import sync_playwright
from pool import pool
from texts import BELTS, ORDER, T, TITLES

HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'out'); os.makedirs(OUT, exist_ok=True)
ITEMS = json.load(open(os.path.join(HERE, 'items.json'), encoding='utf-8'))
NCARDS, LEIT = 8, 20
DUMP = []
CARDS = {}
FONT = ''.join(f"@font-face{{font-family:Lexend;font-weight:{w};src:url('file://{HERE}/fonts/lexend-latin-{w}-normal.woff2') format('woff2')}}" for w in (400, 600, 700))

def h(s):
    s = html.escape(s)
    return re.sub(r'(?<![\d/])(\d+)/(\d+)(?![\d/])', r'<span class="fr"><i>\1</i><i>\2</i></span>', s)

BASE = FONT + """
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Lexend,'DejaVu Sans',sans-serif;color:#1b1b1b;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.fr{display:inline-flex;flex-direction:column;align-items:center;vertical-align:middle;line-height:1;margin:0 .12em;font-size:.82em}
.fr i{font-style:normal;padding:0 .12em}.fr i:first-child{border-bottom:.08em solid currentColor;padding-bottom:.08em}.fr i:last-child{padding-top:.08em}
"""

def titre(it): return TITLES.get(it['code'], it['title'])

# ------------------------------------------------------------------ mémos A5
def memos(belt):
    b = BELTS[belt]; its = [i for i in ITEMS if i['belt'] == belt]
    css = BASE + f"""@page{{size:148mm 210mm;margin:0}}
.p{{width:148mm;height:210mm;padding:0;page-break-after:always;position:relative;overflow:hidden}}
.band{{background:{b['col']};color:{b['ink']};height:15mm;display:flex;align-items:center;justify-content:space-between;padding:0 10mm;font-weight:700;font-size:11pt;letter-spacing:.04em}}
.band .code{{font-size:16pt}}
.in{{padding:7mm 10mm 0}}
h1{{font-size:17pt;line-height:1.2;margin-bottom:4mm;color:{b['col'] if belt!='jaune' else '#8a6a00'}}}
.idee{{background:{b['soft']};border-left:2.2mm solid {b['col']};padding:3mm 4mm;font-size:10.5pt;line-height:1.35;margin-bottom:5mm}}
.idee b{{display:block;font-size:8.5pt;text-transform:uppercase;letter-spacing:.06em;margin-bottom:1mm}}
h2{{font-size:9pt;text-transform:uppercase;letter-spacing:.07em;margin:0 0 2.5mm;color:#555}}
.how{{display:flex;gap:3mm;margin-bottom:3mm;font-size:10.3pt;line-height:1.32}}
.how .n{{flex:0 0 6.5mm;height:6.5mm;border-radius:50%;background:{b['col']};color:{b['ink']};font-weight:700;font-size:9pt;display:flex;align-items:center;justify-content:center;margin-top:.4mm}}
.how b{{display:block;font-weight:600}}
.cartes{{margin-top:5mm;border-top:.3mm dashed #999;padding-top:3.5mm;font-size:8.8pt;line-height:1.3}}
.cartes div{{display:flex;gap:2.5mm;margin-bottom:1.3mm}}.cartes span{{font-weight:700;flex:0 0 11mm;color:{b['col'] if belt!='jaune' else '#8a6a00'}}}
.att{{position:absolute;left:10mm;right:10mm;bottom:11mm;font-size:8pt;line-height:1.3;color:#444;border:.3mm solid #bbb;border-radius:1.5mm;padding:1.8mm 3mm}}
.ft{{position:absolute;left:10mm;right:10mm;bottom:5mm;font-size:7pt;color:#888;display:flex;justify-content:space-between}}
"""
    pg = ''
    for it in its:
        t = T[it['code']]
        how = ''.join(f'<div class="how"><div class="n">{i+1}</div><div><b>{h(a)}</b>{h(c)}</div></div>' for i, (a, c) in enumerate(t['how']))
        car = ''.join(f'<div><span>{it["code"]}.{i+1}</span><div>{h(c)}</div></div>' for i, c in enumerate(it['comps']))
        pg += (f'<section class="p"><div class="band"><span class="code">{it["code"]}</span><span>CEINTURE {b["Name"].upper()}</span></div><div class="in">'
               f'<h1>{h(titre(it))}</h1><div class="idee"><b>Je retiens</b>{h(t["idee"])}</div><h2>Comment s’y prendre</h2>{how}'
               f'<div class="cartes"><h2 style="margin-bottom:1.5mm">Je m’entraîne avec les cartes</h2>{car}</div></div>'
               f'<div class="att"><b>Attendu (document de fluence) :</b> {h(t["attendu"])}</div><div class="ft"><span>Calcul mental · cycle 3</span><span>Mémo {it["code"]}</span></div></section>')
    return f'<html><head><meta charset="utf-8"><style>{css}</style></head><body>{pg}</body></html>'

# ------------------------------------------------------------------ données
def per_card(qs):
    avg = sum(len(q) for q, _ in qs) / len(qs)
    p = 8 if avg <= 16 else 6 if avg <= 30 else 5 if avg <= 46 else 4
    n = min(NCARDS, len(qs) // p)
    if n < 6:
        p = max(3, len(qs) // 6); n = min(NCARDS, len(qs) // p)
    return p

def build_cards(it):
    out = []
    for ci in range(4):
        qs, bad, errs = pool(it['code'], ci, 'cards', want=64)
        assert not bad and not errs and len(qs) >= 24, (it['code'], ci, len(qs), bad, errs)
        p = per_card(qs); n = min(NCARDS, len(qs) // p)
        cards = [qs[k * p:(k + 1) * p] for k in range(n)]
        DUMP.extend(('A6', f"{it['code']}.{ci+1}", q, a) for c in cards for q, a in c)
        out.append(cards)
    return out

def build_leit(it):
    out = []
    for ci in range(4):
        qs, bad, errs = pool(it['code'], ci, 'leit', want=LEIT)
        assert not bad and not errs and len(qs) >= LEIT, (it['code'], ci, len(qs))
        DUMP.extend(('LEITNER', f"{it['code']}.{ci+1}", q, a) for q, a in qs[:LEIT])
        out.append(qs[:LEIT])
    return out

# ------------------------------------------------------------------ cartes A6
def cards_html(belt):
    b = BELTS[belt]; its = [i for i in ITEMS if i['belt'] == belt]
    css = BASE + f"""@page{{size:210mm 297mm;margin:0}}
.sh{{width:210mm;height:297mm;position:relative;page-break-after:always;overflow:hidden}}
.c{{position:absolute;width:100mm;height:143.5mm;border:.25mm dashed #888;display:flex;flex-direction:column;overflow:hidden}}
.hd{{background:{b['col']};color:{b['ink']};padding:2.4mm 4mm;display:flex;justify-content:space-between;align-items:flex-start;gap:3mm;min-height:15mm}}
.hd .k{{font-weight:700;font-size:12pt;white-space:nowrap}}.hd .t{{font-size:8pt;line-height:1.25;font-weight:600;text-align:right}}
.sub{{background:{b['soft']};padding:1.3mm 4mm;font-size:7.5pt;font-weight:600;letter-spacing:.05em;text-transform:uppercase;display:flex;justify-content:space-between}}
.ls{{flex:1;display:flex;flex-direction:column;padding:2mm 4mm}}
.r{{flex:1;display:flex;align-items:center;gap:3mm;border-bottom:.2mm solid #ddd;font-size:13pt}}.r:last-child{{border-bottom:0}}
.r .n{{flex:0 0 6mm;height:6mm;border-radius:50%;border:.35mm solid {b['col'] if belt!='jaune' else '#8a6a00'};font-size:7.5pt;font-weight:700;display:flex;align-items:center;justify-content:center}}
.r .x{{flex:1;line-height:1.25}}
.v .x{{font-weight:700}}
.ft{{padding:1mm 4mm 2mm;font-size:6.5pt;color:#888;display:flex;justify-content:space-between}}
"""
    def card(code, ci, title, k, n, rows, verso):
        lab = 'CORRIGÉ' if verso else 'CARTE'
        li = ''.join(f'<div class="r"><div class="n">{i+1}</div><div class="x">{h(a if verso else q)}</div></div>' for i, (q, a) in enumerate(rows))
        return (f'<div class="hd"><span class="k">{code}.{ci+1}</span><span class="t">{h(title)}</span></div>'
                f'<div class="sub"><span>{lab}</span><span>{k}/{n}</span></div><div class="ls{" v" if verso else ""}">{li}</div>'
                f'<div class="ft"><span>Calcul mental · ceinture {b["Name"].lower()}</span><span>{"à découper" if not verso else "verso"}</span></div>')
    seq = []
    for it in its:
        for ci, cards in enumerate(build_cards(it)):
            for k, rows in enumerate(cards): seq.append((it['code'], ci, it['comps'][ci], k + 1, len(cards), rows))
    # une feuille = 4 cartes ; on complète par des cartes vides si besoin
    sheets = [seq[i:i + 4] for i in range(0, len(seq), 4)]
    pg = ''
    for s in sheets:
        for verso in (False, True):
            body = ''
            for i, cd in enumerate(s):
                col, row = i % 2, i // 2
                if verso: col = 1 - col
                body += f'<div class="c{" v" if verso else ""}" style="left:{5+col*100}mm;top:{5.25+row*143.5}mm">{card(*cd, verso)}</div>'
            pg += f'<section class="sh">{body}</section>'
    return f'<html><head><meta charset="utf-8"><style>{css}</style></head><body>{pg}</body></html>', len(seq), len(sheets)

# ------------------------------------------------------------------ cartes Leitner
def leitner_html(belt):
    b = BELTS[belt]; its = [i for i in ITEMS if i['belt'] == belt]
    css = BASE + f"""@page{{size:210mm 297mm;margin:0}}
.sh{{width:210mm;height:297mm;position:relative;page-break-after:always;overflow:hidden}}
.l{{position:absolute;width:50mm;height:40mm;border:.2mm dashed #999;overflow:hidden;display:flex;flex-direction:column}}
.l .tp{{height:4.2mm;background:{b['col']};color:{b['ink']};font-size:5.5pt;font-weight:700;display:flex;justify-content:space-between;align-items:center;padding:0 2mm;letter-spacing:.04em}}
.l .bd{{flex:1;display:flex;align-items:center;justify-content:center;text-align:center;padding:1.5mm 2.5mm;line-height:1.2;overflow:hidden}}
.l .bd>span.fit{{display:block;max-width:100%}}
.l.v .bd{{font-weight:700;background:{b['soft']}}}
.l.q .bd{{font-weight:400}}
"""
    seq = []
    for it in its:
        for ci, qs in enumerate(build_leit(it)):
            for q, a in qs: seq.append((f'{it["code"]}.{ci+1}', q, a))
    sheets = [seq[i:i + 28] for i in range(0, len(seq), 28)]
    pg = ''
    for s in sheets:
        for verso in (False, True):
            body = ''
            for i, (code, q, a) in enumerate(s):
                col, row = i % 4, i // 4
                if verso: col = 3 - col
                txt = a if verso else q
                body += (f'<div class="l {"v" if verso else "q"}" style="left:{5+col*50}mm;top:{8.5+row*40}mm"><div class="tp"><span>{code}</span><span>{"RÉPONSE" if verso else b["Name"].upper()}</span></div>'
                         f'<div class="bd"><span class="fit">{h(txt)}</span></div></div>')
            pg += f'<section class="sh">{body}</section>'
    js = """<script>document.fonts.ready.then(()=>{document.querySelectorAll('.l .bd').forEach(bd=>{const s=bd.querySelector('.fit');let f=15;s.style.fontSize=f+'pt';while(f>6&&(s.scrollHeight>bd.clientHeight-8||s.scrollWidth>bd.clientWidth-4)){f-=.5;s.style.fontSize=f+'pt'}});document.body.dataset.ready=1})</script>"""
    return f'<html><head><meta charset="utf-8"><style>{css}</style></head><body>{pg}{js}</body></html>', len(seq), len(sheets)

def render(html_str, path, p, wait=False):
    f = path.replace('.pdf', '.html'); open(f, 'w', encoding='utf-8').write(html_str)
    pg = p.new_page(); pg.goto('file://' + os.path.abspath(f)); pg.evaluate('document.fonts.ready')
    if wait: pg.wait_for_selector('body[data-ready]')
    pg.pdf(path=path, prefer_css_page_size=True, print_background=True); pg.close(); os.remove(f)

if __name__ == '__main__':
    belts = sys.argv[1:] or ORDER
    with sync_playwright() as pw:
        br = pw.chromium.launch()
        for belt in belts:
            n = BELTS[belt]['Name']
            render(memos(belt), f'{OUT}/Memos-A5_{n}.pdf', br)
            hc, nc, ns = cards_html(belt); CARDS[belt] = nc; render(hc, f'{OUT}/Cartes-A6_{n}.pdf', br)
            hl, nl, nsl = leitner_html(belt); render(hl, f'{OUT}/Cartes-Leitner_{n}.pdf', br, wait=True)
            print(belt, 'cartes A6:', nc, 'sur', ns, 'feuilles ; Leitner:', nl, 'sur', nsl, 'feuilles', flush=True)
        if not sys.argv[1:]:
            from guide import guide_html
            render(guide_html(ITEMS, DUMP, ORDER, BELTS, BASE, h, CARDS), f'{OUT}/Guide-utilisation.pdf', br)
        br.close()
    json.dump(DUMP, open(os.path.join(HERE, 'dump.json'), 'w', encoding='utf-8'), ensure_ascii=False)
