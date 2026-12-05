# -*- coding: utf-8 -*-
"""Double vérification indépendante de toute la banque générée (bank-teacher.json + bank-student.json)."""
import json
import os
import re
from fractions import Fraction as F

from build_bank import hash_answer, normalize_answer

HERE = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.abspath(os.path.join(HERE, '..', 'src', 'data'))
NB = ' '


def num(t):
    return F(t.replace(NB, '').replace(' ', '').replace(',', '.'))


def val(a):
    a = a.strip()
    if re.fullmatch(r'\d+/\d+', a):
        return F(a)
    m = re.match(r'^[\d  ,]+', a)
    return num(m.group(0).strip()) if m else None


N = r'(\d[\d ]*(?:,\d+)?)'


def verify_question(q: str, a: str):
    q2 = q.replace(NB, '')
    # 1. Pure arithmetic expression
    if re.fullmatch(r'[\d,\s×÷+−\u202f\u00a0]+', q):
        e = re.sub(r'(?<=\d)[ \u202f\u00a0]+(?=\d)', '', q)
        e = e.replace(',', '.').replace('×', '*').replace('÷', '/').replace('−', '-')
        e = re.sub(r'\d+(?:\.\d+)?', lambda m: f"F('{m.group(0)}')", e)
        v = eval(e, {'F': F, '__builtins__': {}})
        if 'reste' in a:
            m = re.fullmatch(r'(\d+) ÷ (\d+)', q2)
            n, d = int(m.group(1)), int(m.group(2))
            qq, rr = map(int, re.findall(r'\d+', a))
            return n == d * qq + rr and 0 <= rr < d
        return v == val(a)

    # 1b. Produit décomposé "30 = … × …" (avant le test générique L = R)
    m = re.fullmatch(r'(\d+) = … × …', q)
    if m:
        n = int(m.group(1))
        prs = re.findall(r'(\d+) × (\d+)', a)
        return bool(prs) and all(int(x) * int(y) == n for x, y in prs)

    # 1c. Fraction décomposée "16/5 = … + …/5"
    m = re.fullmatch(r'(\d+)/(\d+) = … \+ …/(\d+)', q)
    if m:
        num_f, den_f, den2 = map(int, m.groups())
        ma = re.fullmatch(r'(\d+) \+ (\d+)/(\d+)', a)
        return bool(ma) and den_f == den2 == int(ma.group(3)) and F(num_f, den_f) == int(ma.group(1)) + F(int(ma.group(2)), den_f)

    # 2. Equation à trou : L = R avec …
    m = re.fullmatch(r'(.+) = (.+)', q)
    if m and '…' in q and any(op in q for op in ('×', '+', '÷', '−')) and not re.search(r'[a-zA-Zéèêà]', q):
        L, R = m.groups()
        x = val(a)
        if x is None:
            return None
        def ev_(s):
            s = re.sub(r'(?<=\d)[ \u202f\u00a0]+(?=\d)', '', s)
            s = s.replace('…', f'(F("{x.numerator}")/F("{x.denominator}"))').replace(NB, '').replace(',', '.').replace('×', '*').replace('÷', '/').replace('−', '-')
            s = re.sub(r'(?<![\w"])(\d+(?:\.\d+)?)(?![\w"])', lambda mm: f"F('{mm.group(1)}')", s)
            return eval(s, {'F': F, '__builtins__': {}})
        try:
            return ev_(L) == ev_(R)
        except Exception:
            return None

    # 3. CP/CE1 patterns
    m = re.fullmatch(r'Quel nombre avec (\d+) donne 10 \?', q)
    if m:
        return int(m.group(1)) + int(a) == 10

    m = re.fullmatch(r'(\d+) dizaines et (\d+) unités = …', q)
    if m:
        return int(m.group(1)) * 10 + int(m.group(2)) == int(a)

    m = re.fullmatch(r'Chiffre des (dizaines|unités) de (\d+)', q)
    if m:
        n = int(m.group(2))
        return ((n // 10) % 10 if m.group(1) == 'dizaines' else n % 10) == int(a)

    m = re.fullmatch(r'Nombre juste (après|avant) (\d+)', q)
    if m:
        n = int(m.group(2))
        return (n + 1 if m.group(1) == 'après' else n - 1) == int(a)

    m = re.fullmatch(r'Le plus (grand|petit) : (\d+) ou (\d+)', q)
    if m:
        x, y = int(m.group(2)), int(m.group(3))
        return (max(x, y) if m.group(1) == 'grand' else min(x, y)) == int(a)

    m = re.fullmatch(r'(\d+) est entre (\d+) et …', q)
    if m:
        n, lo, hi = int(m.group(1)), int(m.group(2)), int(a)
        return lo < n < hi and hi == lo + 10

    m = re.fullmatch(r'(\d+) · (\d+) · … · (\d+)', q)
    if m:
        a1, a2, a4 = map(int, m.groups())
        step = a2 - a1
        return a4 - a2 == 2 * step and int(a) == a2 + step

    m = re.fullmatch(r'(\d+) · (\d+) · (\d+) · …', q)
    if m:
        a1, a2, a3 = map(int, m.groups())
        return (a2 - a1) == (a3 - a2) and int(a) == a3 + (a2 - a1)

    m = re.fullmatch(r'(\d+) · (\d+) · … · (\d+)', q)
    if m:
        a1, a2, a4 = map(int, m.groups())
        return int(a) == a2 + (a2 - a1)

    m = re.fullmatch(r'De combien avance (\d+) · (\d+) · (\d+) \?', q)
    if m:
        a1, a2, a3 = map(int, m.groups())
        return (a2 - a1) == (a3 - a2) == int(a)

    m = re.fullmatch(r'(\d+) € − (\d+) €', q)
    if m:
        return int(m.group(1)) - int(m.group(2)) == int(a)

    m = re.fullmatch(r'(Double|Moitié|Quart) de (\d+)', q2)
    if m:
        k, n = m.group(1), int(m.group(2))
        if k == 'Double':
            return F(n) * 2 == val(a)
        if k == 'Moitié':
            return F(n, 2) == val(a)
        return F(n, 4) == val(a)

    m = re.fullmatch(r'(\d+) = … × …', q)
    if m:
        n = int(m.group(1))
        prs = re.findall(r'(\d+) × (\d+)', a)
        return bool(prs) and all(int(x) * int(y) == n for x, y in prs)

    m = re.fullmatch(r'(\d+)/(\d+) de (\d+)', q)
    if m:
        n, d, k = map(int, m.groups())
        return F(k) * n / d == val(a)

    m = re.fullmatch(r'(\d+) % de (\d+)', q)
    if m:
        p, k = map(int, m.groups())
        return F(k) * p / 100 == val(a)

    m = re.fullmatch(r'Prix (\d+) €, remise (\d+) % : (prix payé|remise en €) \?', q)
    if m:
        n, p, k = int(m.group(1)), int(m.group(2)), m.group(3)
        r = F(n * p, 100)
        return (n - r if k == 'prix payé' else r) == val(a)

    m = re.fullmatch(rf'{N} est-il multiple de (\d+) \?', q)
    if m:
        n = int(num(m.group(1)))
        d = int(m.group(2))
        return (n % d == 0) == a.startswith('oui')

    m = re.fullmatch(rf'{N} … {N}', q)
    if m:
        x, y = num(m.group(1)), num(m.group(2))
        return ('<' if x < y else '>') == a

    m = re.fullmatch(rf'Chiffre des (unités|dizaines|centaines|milliers) de ([\d ]+)', q)
    if m:
        k = ['unités', 'dizaines', 'centaines', 'milliers'].index(m.group(1))
        n = int(num(m.group(2)))
        return str(n)[::-1][k] == a

    m = re.fullmatch(rf'Nombre de (dizaines|centaines|milliers|millions) dans ([\d ]+)', q)
    if m:
        k = {'dizaines': 1, 'centaines': 2, 'milliers': 3, 'millions': 6}[m.group(1)]
        n = int(num(m.group(2)))
        return n // 10 ** k == int(num(a))

    m = re.fullmatch(rf'Arrondis {N} à (la dizaine|la centaine|au millier)', q)
    if m:
        p = {'la dizaine': 10, 'la centaine': 100, 'au millier': 1000}[m.group(2)]
        n = int(num(m.group(1)))
        lo = n // p * p
        return (lo if (n - lo) * 2 < p else lo + p) == int(num(a))

    m = re.fullmatch(rf'(\d+(?:,\d+)?) (m|km|kg|L) = … (cm|m|g|mL)', q)
    if m:
        f = {('m', 'cm'): 100, ('km', 'm'): 1000, ('kg', 'g'): 1000, ('L', 'mL'): 1000}[(m.group(2), m.group(3))]
        return num(m.group(1)) * f == val(a)

    m = re.fullmatch(rf'{N} (cm|m|g|mL) = … (m|km|kg|L)', q)
    if m:
        f = {('cm', 'm'): 100, ('m', 'km'): 1000, ('g', 'kg'): 1000, ('mL', 'L'): 1000}[(m.group(2), m.group(3))]
        return num(m.group(1)) / f == val(a)

    return None


def main():
    tb = json.load(open(os.path.join(DATA_DIR, 'bank-teacher.json'), encoding='utf-8'))
    sb = json.load(open(os.path.join(DATA_DIR, 'bank-student.json'), encoding='utf-8'))

    checked = 0
    unmatched = 0
    bad = []

    def check_list(qs_t, qs_s):
        nonlocal checked, unmatched
        assert len(qs_t) == len(qs_s)
        for qt, qs in zip(qs_t, qs_s):
            assert qt['id'] == qs['id']
            assert qt['q'] == qs['q']
            assert 'a' not in qs and 'accept' not in qs
            assert hash_answer(normalize_answer(qt['a'])) in qs['hashes']
            res = verify_question(qt['q'], qt['a'])
            if res is True:
                checked += 1
            elif res is False:
                bad.append((qt['id'], qt['q'], qt['a']))
            else:
                unmatched += 1

    for code, versions in tb['positioning'].items():
        for v_idx, v in enumerate(versions):
            check_list(v['questions'], sb['positioning'][code][v_idx]['questions'])

    for belt, versions in tb['tests15'].items():
        for v_idx, v in enumerate(versions):
            check_list(v['questions'], sb['tests15'][belt][v_idx]['questions'])

    print(f'Vérification banque : {checked} recontrôlées OK, {unmatched} autres types, {len(bad)} écarts')
    for b in bad[:10]:
        print('  ÉCART:', b)
    assert len(bad) == 0, 'Écarts détectés dans les corrigés !'


if __name__ == '__main__':
    main()
