# -*- coding: utf-8 -*-
"""Lit le classeur .ods et produit items.json (ceinture, code, titre, idée clé, 4 conseils, 4 compétences)."""
import json, re, sys
import pandas as pd
SRC = sys.argv[1]
x = pd.read_excel(SRC, engine='odf', sheet_name=None, header=None)
def block(sheet, r):
    d = x[sheet]
    title, intro, how, comp = [str(d.iat[r, c]).strip() if pd.notna(d.iat[r, c]) else '' for c in range(4)]
    def parts(s):
        ps = [p.strip() for p in re.split(r'\s{3,}', s) if p.strip()]
        return ps[1:]
    h = parts(how); hh = [(h[i], h[i+1]) for i in range(0, len(h)-1, 2)]
    return dict(title=title, intro=intro, how=hh, comps=parts(comp))
S_RV, S_JR, S_OM, S_VE = 'Ceinture rose et violette', 'CEinture jaune et rouge', 'Ceinture orange et marron', 'Ceinture verte'
plan = [
 ('violette','VI',1,S_RV,0),('violette','VI',2,S_RV,1),('violette','VI',3,S_RV,2),('violette','VI',4,S_RV,5),
 ('jaune','J',1,S_JR,0),('jaune','J',2,S_JR,7),('jaune','J',3,S_JR,2),('jaune','J',4,S_JR,4),('jaune','J',5,S_JR,6),
 ('rouge','R',1,S_JR,0),('rouge','R',2,S_JR,1),('rouge','R',3,S_JR,3),('rouge','R',4,S_JR,5),
 ('orange','O',1,S_OM,0),('orange','O',2,S_OM,3),('orange','O',3,S_OM,5),('orange','O',4,S_OM,7),
 ('marron','M',1,S_OM,4),('marron','M',2,S_OM,1),('marron','M',3,S_OM,2),('marron','M',4,S_OM,6),
] + [('verte','VE',i+1,S_VE,i) for i in range(7)]
items = []
for belt, pre, n, sh, r in plan:
    b = block(sh, r); b.update(belt=belt, code=f'{pre}{n}')
    assert len(b['comps']) == 4 and len(b['how']) == 4, (b['code'], b['comps'], b['how'])
    items.append(b)
json.dump(items, open('items.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for it in items: print(it['code'], '|', it['title'], '|', ' / '.join(it['comps']))
