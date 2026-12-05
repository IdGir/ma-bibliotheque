# -*- coding: utf-8 -*-
"""Parse classeur.ods sans dépendance externe (stdlib zipfile + xml) et produit items_all.json (CP -> CM2)."""
import json
import os
import re
import xml.etree.ElementTree as ET
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
ODS_PATH = os.path.join(HERE, 'classeur.ods')
OUT_PATH = os.path.join(HERE, 'items_all.json')

NS = {
    'table': 'urn:oasis:names:tc:opendocument:xmlns:table:1.0',
    'text': 'urn:oasis:names:tc:opendocument:xmlns:text:1.0',
}

BELT_ORDER = [
    'blanche',
    'bleue',
    'rose',
    'violette',
    'jaune',
    'rouge',
    'orange',
    'marron',
    'verte',
]

BELT_META = {
    'blanche':  {'name': 'Blanche',  'level': 'CP',     'col': '#ECEFF1', 'soft': '#F7F9FA', 'ink': '#1b1b1b'},
    'bleue':    {'name': 'Bleue',    'level': 'CP',     'col': '#1565C0', 'soft': '#E3F2FD', 'ink': '#ffffff'},
    'rose':     {'name': 'Rose',     'level': 'CE1',    'col': '#D81B60', 'soft': '#FCE4EC', 'ink': '#ffffff'},
    'violette': {'name': 'Violette', 'level': 'CE1',    'col': '#6A1B9A', 'soft': '#F1E4F7', 'ink': '#ffffff'},
    'jaune':    {'name': 'Jaune',    'level': 'CE2',    'col': '#F2B705', 'soft': '#FFF6D6', 'ink': '#3a2c00'},
    'rouge':    {'name': 'Rouge',    'level': 'CE2',    'col': '#C62828', 'soft': '#FBE3E3', 'ink': '#ffffff'},
    'orange':   {'name': 'Orange',   'level': 'CM1',    'col': '#EF6C00', 'soft': '#FFEBD6', 'ink': '#ffffff'},
    'marron':   {'name': 'Marron',   'level': 'CM1',    'col': '#795548', 'soft': '#EFE4DF', 'ink': '#ffffff'},
    'verte':    {'name': 'Verte',    'level': 'CM2',    'col': '#2E7D32', 'soft': '#E0F1E1', 'ink': '#ffffff'},
}


def load_sheets(ods_path):
    with zipfile.ZipFile(ods_path) as z:
        root = ET.fromstring(z.read('content.xml'))
    sheets = {}
    for table in root.findall('.//table:table', NS):
        name = table.attrib.get(f"{{{NS['table']}}}name")
        rows = []
        for row in table.findall('table:table-row', NS):
            cells = []
            for cell in row.findall('table:table-cell', NS):
                rep = int(cell.attrib.get(f"{{{NS['table']}}}number-columns-repeated", '1'))
                txt = '\n'.join(''.join(p.itertext()) for p in cell.findall('.//text:p', NS)).strip()
                for _ in range(min(rep, 8)):
                    cells.append(txt)
            rows.append(cells)
        sheets[name] = rows
    return sheets


def parse_parts(s):
    ps = [p.strip() for p in re.split(r'\n+|\s{3,}', s) if p.strip()]
    return ps[1:] if len(ps) > 1 else ps


def block(sheets, sheet_name, row_idx):
    row = sheets[sheet_name][row_idx]
    title, intro, how_raw, comp_raw = [row[c] if c < len(row) else '' for c in range(4)]
    h = parse_parts(how_raw)
    hh = [(h[i], h[i + 1]) for i in range(0, len(h) - 1, 2)]
    comps = parse_parts(comp_raw)
    return {'title': title, 'intro': intro, 'how': hh, 'comps': comps}


S_BB = 'Ceinture blanche et bleue'
S_RV = 'Ceinture rose et violette'
S_JR = 'CEinture jaune et rouge'
S_OM = 'Ceinture orange et marron'
S_VE = 'Ceinture verte'

PLAN = [
    # CP : Blanche & Bleue
    ('blanche', 'B', 1, S_BB, 0),   # Le complément à 10
    ('blanche', 'B', 2, S_BB, 1),   # Addition et soustraction jusqu'à 10
    ('blanche', 'B', 3, S_BB, 5),   # Dizaine et unités
    ('blanche', 'B', 4, S_BB, 6),   # Comparer et ranger jusqu'à 100
    ('bleue', 'BL', 1, S_BB, 2),    # Franchir la dizaine
    ('bleue', 'BL', 2, S_BB, 3),    # Le double et la moitié
    ('bleue', 'BL', 3, S_BB, 4),    # Soustraire jusqu'à 20
    # CE1 : Rose & Violette
    ('rose', 'RO', 1, S_BB, 7),     # Avancer de 2, 5 et 10
    ('rose', 'RO', 2, S_RV, 3),     # Le complément à 100
    ('rose', 'RO', 3, S_RV, 4),     # Double, moitié et quart
    ('violette', 'VI', 1, S_RV, 0),
    ('violette', 'VI', 2, S_RV, 1),
    ('violette', 'VI', 3, S_RV, 2),
    ('violette', 'VI', 4, S_RV, 5),
    # CE2 : Jaune & Rouge
    ('jaune', 'J', 1, S_JR, 0),
    ('jaune', 'J', 2, S_JR, 7),
    ('jaune', 'J', 3, S_JR, 2),
    ('jaune', 'J', 4, S_JR, 4),
    ('jaune', 'J', 5, S_JR, 6),
    ('rouge', 'R', 1, S_JR, 0),
    ('rouge', 'R', 2, S_JR, 1),
    ('rouge', 'R', 3, S_JR, 3),
    ('rouge', 'R', 4, S_JR, 5),
    # CM1 : Orange & Marron
    ('orange', 'O', 1, S_OM, 0),
    ('orange', 'O', 2, S_OM, 3),
    ('orange', 'O', 3, S_OM, 5),
    ('orange', 'O', 4, S_OM, 7),
    ('marron', 'M', 1, S_OM, 4),
    ('marron', 'M', 2, S_OM, 1),
    ('marron', 'M', 3, S_OM, 2),
    ('marron', 'M', 4, S_OM, 6),
] + [('verte', 'VE', i + 1, S_VE, i) for i in range(7)]

# Correction d'un copier-coller présent dans le classeur.ods (BL3 « Soustraire jusqu'à 20 » avait les 4 compétences de BL2)
COMP_OVERRIDES = {
    'BL3': [
        'Reculer pas à pas pour soustraire 1, 2 ou 3',
        'Retirer 10 à un nombre entre 10 et 20',
        'Avancer pour trouver un écart entre deux nombres proches',
        'Franchir la dizaine à reculons en s’appuyant sur 10',
    ],
}


def build_items():
    sheets = load_sheets(ODS_PATH)
    items = []
    for belt, pre, n, sh, r in PLAN:
        code = f'{pre}{n}'
        b = block(sheets, sh, r)
        if code in COMP_OVERRIDES:
            b['comps'] = COMP_OVERRIDES[code]
        b['belt'] = belt
        b['code'] = code
        assert len(b['comps']) == 4, (code, b['comps'])
        assert len(b['how']) == 4, (code, b['how'])
        items.append(b)
    return items


if __name__ == '__main__':
    items = build_items()
    with open(OUT_PATH, 'w', encoding='utf-8') as f:
        json.dump(items, f, ensure_ascii=False, indent=1)
    print(f'items_all.json généré : {len(items)} items ({len(items)*4} compétences)')
    for it in items:
        print(f"  {it['code']:4s} [{it['belt']:8s}] {it['title']}")
