# -*- coding: utf-8 -*-
"""Génère la banque unifiée (CP -> CM2) : versions de positionnement (8 q/item) et séries 15 calculs/3 min par ceinture."""
import hashlib
import json
import os
import random
import re
from fractions import Fraction as F

from gens import GEN, NB
from gens_cp_ce1 import GEN_CP_CE1
from parse_all import BELT_META, BELT_ORDER, build_items
from texts import T as TEXTS_C3, TITLES

HERE = os.path.dirname(os.path.abspath(__file__))
APP_DATA_DIR = os.path.abspath(os.path.join(HERE, '..', 'src', 'data'))
os.makedirs(APP_DATA_DIR, exist_ok=True)

ALL_GEN = {**GEN, **GEN_CP_CE1}

ATTENDUS_CP_CE1 = {
    'B1': 'CP : connaître les compléments à 10.',
    'B2': 'CP : ajouter et retrancher de petits nombres jusqu’à 10.',
    'B3': 'CP : comprendre dizaines et unités jusqu’à 100.',
    'B4': 'CP : comparer et ranger des nombres jusqu’à 100.',
    'BL1': 'CP : franchir la dizaine par décomposition ou doubles.',
    'BL2': 'CP : doubles jusqu’à 10 + 10 et moitiés associées.',
    'BL3': 'CP : soustraire un petit nombre jusqu’à 20.',
    'RO1': 'CE1 : compter de 2 en 2, de 5 en 5, de 10 en 10.',
    'RO2': 'CE1 : compléments à 100 et à la dizaine supérieure.',
    'RO3': 'CE1 : doubles et moitiés de nombres à deux chiffres.',
}


def normalize_answer(raw: str) -> str:
    s = str(raw).strip().lower()
    s = s.replace(NB, '').replace('\u00a0', '').replace('−', '-')
    s = re.sub(r'\s+', ' ', s)
    # Quotient et reste : "7, reste 3" / "7 reste 3" / "7 r 3" -> "7r3"
    m_rem = re.fullmatch(r'(\d+)\s*(?:,|;)?\s*(?:reste|r)\s*(\d+)', s)
    if m_rem:
        return f"{int(m_rem.group(1))}r{int(m_rem.group(2))}"
    # Produit "4 × 9" / "4 x 9" -> canonique ordonnée si simple "a×b"
    m_prod = re.fullmatch(r'(\d+)\s*[×x*]\s*(\d+)', s)
    if m_prod:
        a, b = sorted((int(m_prod.group(1)), int(m_prod.group(2))))
        return f"{a}x{b}"
    num_re = r'-?(?:[\d\s]+(?:[.,]\d+)?|[.,]\d+)'
    # Enlever unité € en fin si nombre devant
    s_no_eur = re.sub(r'\s*€$', '', s)
    if re.fullmatch(num_re, s_no_eur):
        s = s_no_eur
    # Espaces dans les nombres : "57 100" -> "57100"
    if re.fullmatch(num_re, s):
        s = s.replace(' ', '').replace('.', ',')
        if s.startswith(','):
            s = '0' + s
        if s.startswith('-,'):
            s = '-0' + s[1:]
        if ',' in s:
            ip, fp = s.split(',', 1)
            fp = fp.rstrip('0')
            s = f"{ip},{fp}" if fp else ip
        return s
    # Fraction "1/2"
    m_fr = re.fullmatch(r'(\d+)\s*/\s*(\d+)', s)
    if m_fr:
        return f"{int(m_fr.group(1))}/{int(m_fr.group(2))}"
    return s


def hash_answer(norm: str) -> str:
    return hashlib.sha256(norm.encode('utf-8')).hexdigest()[:16]


def accepted_variants(q: str, a: str) -> list[str]:
    acc = [a]
    na = normalize_answer(a)
    if na not in acc:
        acc.append(na)
    # Cas particulier "36 = … × …" : toutes les paires valides a × b = n (hors 1 × n si n > 10, ou toutes >= 2)
    m_eq = re.fullmatch(r'(\d+) = … × …', q)
    if m_eq:
        n = int(m_eq.group(1))
        for x in range(2, n):
            if n % x == 0 and 2 <= n // x <= 12 and x <= 12:
                acc.append(f'{x} × {n // x}')
    # Cas "Quelles tables (2, 5, 10) contiennent N ?" -> accepter ordre quelconque ou chiffres séparés
    m_tab = re.fullmatch(r'Quelles tables \(2, 5, 10\) contiennent (\d+) \?', q)
    if m_tab:
        n = int(m_tab.group(1))
        ts = [str(t) for t in (2, 5, 10) if n % t == 0]
        acc.extend([' '.join(ts), ','.join(ts), ', '.join(ts), ' et '.join(ts)])
    # Cas "A : chiffre des X ? nombre de X ?"
    m_cn = re.search(r'chiffre des .+ \? nombre de .+ \?', q)
    if m_cn and ' et ' in a:
        parts = [p.strip() for p in a.split(' et ')]
        if len(parts) == 2:
            acc.extend([f'{parts[0]} {parts[1]}', f'{parts[0]}, {parts[1]}', f'{parts[0]};{parts[1]}'])
    # Cas "N ÷ B est entre … et …"
    m_ent = re.fullmatch(r'(\d+) ÷ (\d+) est entre … et …', q)
    if m_ent and ' et ' in a:
        parts = [p.strip() for p in a.split(' et ')]
        if len(parts) == 2:
            acc.extend([f'{parts[0]} {parts[1]}', f'{parts[0]}-{parts[1]}', f'{parts[0]},{parts[1]}'])
    # Cas "Reste" : accepter "7 r 3"
    m_r = re.fullmatch(r'(\d+), reste (\d+)', a)
    if m_r:
        acc.append(f'{m_r.group(1)} r {m_r.group(2)}')
    # Cas "€" : accepter avec ou sans €
    if a.endswith(' €'):
        acc.append(a[:-2].strip())
    # Cas fraction équivalente décimale si exacte (ex: 1/2 <-> 0,5)
    if re.fullmatch(r'\d+/\d+', a) and 'fraction' not in q.lower():
        fr = F(a)
        for k in range(1, 3):
            if (fr * 10 ** k).denominator == 1:
                dec = str(float(fr)).replace('.', ',')
                acc.append(dec)
    # Dédupliquer en conservant l'ordre
    norms = []
    seen = set()
    for v in acc:
        nv = normalize_answer(v)
        if nv not in seen:
            seen.add(nv)
            norms.append(nv)
    return norms


def generate_unique_for_comp(code: str, ci: int, count: int, seed_tag: str, exclude_q: set[str]):
    rng = random.Random(f'{code}-{ci}-{seed_tag}')
    gl = ALL_GEN[code][ci]
    out = []
    local_seen = set()
    for _ in range(4000):
        g = rng.choice(gl)
        try:
            d = g(rng)
        except Exception:
            continue
        if not d.get('ok'):
            continue
        q, a = d['q'], d['a']
        if q in local_seen or q in exclude_q:
            continue
        local_seen.add(q)
        out.append((q, a))
        if len(out) >= count:
            break
    # Repli si le pool total d'une compétence est très petit (< 12 variantes)
    if len(out) < count:
        for _ in range(1000):
            g = rng.choice(gl)
            try:
                d = g(rng)
            except Exception:
                continue
            if not d.get('ok'):
                continue
            q, a = d['q'], d['a']
            if q not in local_seen:
                local_seen.add(q)
                out.append((q, a))
                if len(out) >= count:
                    break
    assert len(out) == count, f'Pool insuffisant pour {code}.{ci+1}: {len(out)} < {count}'
    return out


def make_question(qid: str, code: str, ci: int, q: str, a: str, include_plaintext: bool):
    norms = accepted_variants(q, a)
    hashes = [hash_answer(n) for n in norms]
    obj = {
        'id': qid,
        'item': code,
        'comp': ci + 1,
        'q': q,
        'hashes': hashes,
    }
    if include_plaintext:
        obj['a'] = a
        obj['accept'] = norms
    return obj


def main():
    raw_items = build_items()
    items_out = []
    for it in raw_items:
        code = it['code']
        c3 = TEXTS_C3.get(code, {})
        items_out.append({
            'code': code,
            'belt': it['belt'],
            'title': TITLES.get(code, it['title']),
            'idee': c3.get('idee', it['intro']),
            'how': c3.get('how', it['how']),
            'comps': it['comps'],
            'attendu': c3.get('attendu', ATTENDUS_CP_CE1.get(code, '')),
        })

    # 1. Versions de positionnement / validation par item (6 versions × 8 questions)
    pos_teacher = {}
    pos_student = {}
    for it in items_out:
        code = it['code']
        used_q = set()
        pos_teacher[code] = []
        pos_student[code] = []
        for v in range(1, 7):
            qs_t, qs_s = [], []
            for ci in range(4):
                pair = generate_unique_for_comp(code, ci, 2, f'pos-v{v}', used_q)
                for idx, (q, a) in enumerate(pair):
                    used_q.add(q)
                    qid = f'{code}-v{v}-c{ci+1}-q{idx+1}'
                    qs_t.append(make_question(qid, code, ci, q, a, True))
                    qs_s.append(make_question(qid, code, ci, q, a, False))
            pos_teacher[code].append({'version': v, 'questions': qs_t})
            pos_student[code].append({'version': v, 'questions': qs_s})

    # 2. Tests de passage de ceinture : 15 calculs en 3 minutes (6 versions par ceinture)
    tests15_teacher = {}
    tests15_student = {}
    for belt in BELT_ORDER:
        belt_items = [it for it in items_out if it['belt'] == belt]
        slots = [(it['code'], ci) for it in belt_items for ci in range(4)]
        tests15_teacher[belt] = []
        tests15_student[belt] = []
        used_by_comp = {s: set() for s in slots}
        for v in range(1, 7):
            rng = random.Random(f't15-{belt}-v{v}')
            # Tirage équilibré de 15 compétences (tous les items représentés)
            chosen_slots = []
            pool_slots = slots[:]
            while len(chosen_slots) < 15:
                rng.shuffle(pool_slots)
                chosen_slots.extend(pool_slots)
            chosen_slots = chosen_slots[:15]
            qs_t, qs_s = [], []
            for idx, (code, ci) in enumerate(chosen_slots):
                (q, a), = generate_unique_for_comp(code, ci, 1, f't15-v{v}-n{idx}', used_by_comp[(code, ci)])
                used_by_comp[(code, ci)].add(q)
                qid = f'{belt}-t15-v{v}-q{idx+1}'
                qs_t.append(make_question(qid, code, ci, q, a, True))
                qs_s.append(make_question(qid, code, ci, q, a, False))
            tests15_teacher[belt].append({'version': v, 'questions': qs_t})
            tests15_student[belt].append({'version': v, 'questions': qs_s})

    belts_out = [{'id': b, **BELT_META[b]} for b in BELT_ORDER]

    teacher_bank = {
        'schemaVersion': 1,
        'belts': belts_out,
        'items': items_out,
        'positioning': pos_teacher,
        'tests15': tests15_teacher,
    }
    student_bank = {
        'schemaVersion': 1,
        'belts': belts_out,
        'items': items_out,
        'positioning': pos_student,
        'tests15': tests15_student,
    }

    with open(os.path.join(APP_DATA_DIR, 'bank-teacher.json'), 'w', encoding='utf-8') as f:
        json.dump(teacher_bank, f, ensure_ascii=False)
    with open(os.path.join(APP_DATA_DIR, 'bank-student.json'), 'w', encoding='utf-8') as f:
        json.dump(student_bank, f, ensure_ascii=False)

    total_pos = sum(len(v['questions']) for arr in pos_teacher.values() for v in arr)
    total_t15 = sum(len(v['questions']) for arr in tests15_teacher.values() for v in arr)
    print(f'Banque générée dans {APP_DATA_DIR} :')
    print(f'  {len(belts_out)} ceintures, {len(items_out)} items')
    print(f'  {total_pos} questions de positionnement (6 versions/item)')
    print(f'  {total_t15} questions test 15 calculs (6 versions/ceinture)')


if __name__ == '__main__':
    main()
