# -*- coding: utf-8 -*-
"""Guide d'utilisation (2 pages A4) : contenu, impression, boîte de Leitner, correspondance avec le document de fluence."""

ATT = [
    ('CM1', 'Divisibilité par 2, 5, 10', 'O3.1'),
    ('CM1', 'Multiples de 25 et de 50', 'O3.1 (cartes « multiple de 25 / 50 »)'),
    ('CM1', '× ou ÷ un entier par 10, 100, 1 000 (« 45 × 100 »)', 'R2.1 à R2.4 ; J2'),
    ('CM1', 'Distributivité × 9, × 11, × 12, × 25 (« 18 × 11 ; 3 × 25 »)', 'VE1.1, VE1.3 ; M1.4'),
    ('CM1', 'Addition et soustraction de décimaux (« 2,4 + 1,5 ; 4,8 − 1,2 »)', 'VE3.1, VE3.2'),
    ('CM1', 'Fractions usuelles (« 1/4 = ? »)', 'R4 ; M4 ; VE6.4'),
    ('CM2', 'Compléments à l’unité, décimaux (« 3,4 + ? = 4 »)', 'O2.4 ; VE3.3'),
    ('CM2', 'Relations 1/2, 1/4, 3/4, 1/10 (« 3/4 = ? »)', 'VE6.4'),
    ('CM2', '× ou ÷ un décimal par 10, 100, 1 000 (« 4,25 × 10 »)', 'M2.1 à M2.4'),
    ('CM2', '× 5 ou × 0,5 (« 36 × 5 ; 18 × 0,5 »)', 'VE1.2, VE1.4, VE2.3'),
    ('CM2', 'Doubles et moitiés de décimaux', 'VE1.4 ; VE2.3'),
    ('CM2', 'Pourcentages 10, 25, 50, 75 % (« 25 % de 80 »)', 'VE6.1 à VE6.4'),
    ('CE2', 'Tables dans les 2 sens ; compléments à 100 et 1 000 ; × 10, × 100', 'R1, J1 ; O2.1-O2.2 ; J2'),
]

CSS = """@page{size:210mm 297mm;margin:0}
.pg{width:210mm;height:297mm;padding:14mm 16mm;page-break-after:always;font-size:9.6pt;line-height:1.38;position:relative}
h1{font-size:19pt;color:#263238;margin-bottom:1mm}.sb{color:#666;font-size:9pt;margin-bottom:5mm}
h2{font-size:11pt;margin:5mm 0 2mm;color:#263238;border-bottom:.4mm solid #cfd8dc;padding-bottom:1mm}
table{width:100%;border-collapse:collapse;font-size:8.8pt;margin:1mm 0}th{background:#eceff1;text-align:left}td,th{border:.2mm solid #cfd8dc;padding:1.4mm 2mm;vertical-align:top}
.dot{display:inline-block;width:3mm;height:3mm;border-radius:50%;margin-right:1.6mm;vertical-align:-.4mm}
ol{padding-left:5mm}li{margin-bottom:1.2mm}.box{background:#eceff1;border-left:1.6mm solid #607d8b;padding:2.5mm 3.5mm;margin:2.5mm 0;font-size:9pt}
.box5{display:flex;gap:2mm;margin:2mm 0}.box5 div{flex:1;border:.3mm solid #90a4ae;border-radius:1.5mm;padding:1.6mm 2mm;text-align:center;font-size:8pt}.box5 b{display:block;font-size:13pt}
"""


def guide_html(ITEMS, DUMP, ORDER, BELTS, BASE, h, CARDS):
    rows = ''
    for belt in ORDER:
        b = BELTS[belt]
        codes = [i['code'] for i in ITEMS if i['belt'] == belt]
        a6 = CARDS[belt]
        le = sum(1 for k, c, q, a in DUMP if k == 'LEITNER' and c.rsplit('.', 1)[0] in codes)
        rows += (f'<tr><td><span class="dot" style="background:{b["col"]}"></span><b>{b["Name"]}</b></td><td>{len(codes)}</td><td>{4*len(codes)}</td>'
                 f'<td>{len(codes)} mémos</td><td>{a6} cartes ({-(-a6//4)} feuilles)</td><td>{le} cartes ({-(-le//28)} feuilles)</td></tr>')
    trs = ''.join(f'<tr><td><b>{n}</b></td><td>{h(a)}</td><td>{h(c)}</td></tr>' for n, a, c in ATT)
    p1 = f"""<section class="pg"><h1>Calcul mental · ceintures</h1><div class="sb">Mémos A5, cartes A6 et cartes Leitner · ceintures violette à verte · mode d’emploi</div>
<h2>Contenu du dossier</h2><table><tr><th>Ceinture</th><th>Items</th><th>Compétences</th><th>Mémos A5</th><th>Cartes A6 (recto / verso)</th><th>Cartes Leitner (5 × 4 cm)</th></tr>{rows}</table>
<p>Les items et les compétences sont ceux du classeur « Les ceintures de calcul mental 2026 ». Un mémo A5 par item ; 8 cartes A6 par compétence (4 à 8 exercices par carte, corrigé au verso) ; 20 cartes Leitner par compétence (une opération au recto, le résultat au verso).</p>
<h2>Imprimer et plastifier (pas à pas)</h2><ol>
<li>Ouvrir le PDF de la ceinture (<b>Memos-A5_</b>, <b>Cartes-A6_</b> ou <b>Cartes-Leitner_</b> + couleur).</li>
<li>Choisir Imprimer. Papier <b>A4</b>, échelle <b>100 %</b> (« taille réelle », jamais « ajuster à la page »). Mémos : papier A5, ou A4 avec « 2 pages par feuille », recto seul.</li>
<li><b>Cartes A6 et Leitner : recto-verso, retournement sur le bord long.</b> Le PDF alterne déjà une page recto et une page verso.</li>
<li>Plastifier la feuille entière (pochette 125 microns ou plus), puis découper sur les pointillés. Cartes Leitner : 28 par feuille ; arrondir les coins pour la durée de vie.</li>
<li>Vérifier avec la première feuille : le verso doit tomber exactement derrière son recto.</li></ol>
<h2>La boîte de Leitner (pas à pas)</h2>
<div class="box5"><div><b>1</b>chaque jour</div><div><b>2</b>tous les 2 jours</div><div><b>3</b>tous les 4 jours</div><div><b>4</b>chaque semaine</div><div><b>5</b>tous les 15 jours</div></div>
<ol><li><b>Matériel :</b> une boîte ou 5 enveloppes numérotées de 1 à 5 par élève (ou par groupe).</li>
<li><b>Départ :</b> choisir une compétence de la ceinture de l’élève. Mettre ses 20 cartes dans la case 1.</li>
<li><b>Séance (5 min) :</b> l’élève prend les cartes de la case 1, plus celles des cases dont c’est le tour (calendrier ci-dessus, à adapter à la classe).</li>
<li><b>Il lit le recto, répond de tête, puis retourne la carte.</b> Réponse juste : la carte avance d’une case. Réponse fausse : elle retourne en case 1.</li>
<li><b>Case 5 réussie :</b> la carte est maîtrisée, on la retire. Quand les 20 cartes sont sorties, on passe à la compétence suivante.</li>
<li><b>Conseil :</b> 10 à 15 cartes par séance au maximum ; une carte compte comme réussie seulement si la réponse est donnée avant de la retourner.</li></ol>
</section>"""
    p2 = f"""<section class="pg"><h1>Correspondance avec le document de fluence</h1><div class="sb">« Objectifs de fluence en calcul mental, C2 et C3 » : attendus du CM1 et du CM2 (et rappel CE2)</div>
<table><tr><th style="width:11%">Niveau</th><th>Attendu</th><th style="width:34%">Où le travailler</th></tr>{trs}</table>
<h2>Ce qui est ajouté au classeur</h2>
<p>Les items viennent du classeur. Pour que les cartes couvrent les attendus du document, j’ai complété quelques cartes dans l’item le plus proche : × 12 (VE1.1), multiples de 25 et de 50 (O3.1), relations entre fractions, décimaux et pourcentages (VE6.4). Les mémos le signalent dans leur bandeau « Attendu ».</p>
<h2>Ce qui n’est pas couvert</h2>
<p>Les attendus du CE1 et du CE2 hors des items du classeur ne sont pas traités : doubles et moitiés de 15, 20, 25, 30, 50, 100 ; produit 2 chiffres × 1 chiffre par décomposition (« 24 × 3 ») ; moitié d’un nombre pair à 3 chiffres (« moitié de 148 »).</p>
<h2>Fluence : utiliser les cartes en temps limité</h2>
<ol><li>Choisir une compétence. Prendre 2 cartes A6 de cette compétence (8 à 16 exercices selon les cartes).</li>
<li>L’élève répond de tête, en écrivant seulement les résultats. Écrits intermédiaires autorisés en CM1, encouragés en CM2.</li>
<li>Durée : 3 minutes. Objectif du document : environ 15 résultats justes en 3 minutes.</li>
<li>Corriger avec le verso. Recommencer avec 2 autres cartes de la même compétence.</li></ol>
<div class="box">Les durées et le nombre de cartes sont des propositions : à adapter à la classe et au niveau de l’élève.</div>
<p style="position:absolute;left:16mm;bottom:10mm;font-size:7.5pt;color:#888">Source des items : classeur « Les ceintures de calcul mental 2026 » (Paulette Lévy et collègues).</p></section>"""
    return f'<html><head><meta charset="utf-8"><style>{BASE}{CSS}</style></head><body>{p1}{p2}</body></html>'
