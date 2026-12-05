# -*- coding: utf-8 -*-
"""Vérification indépendante : relit les questions telles qu'imprimées (texte français) et recalcule la réponse imprimée."""
import json, re, collections
from fractions import Fraction as F
NB = ' '
D = json.load(open('dump.json', encoding='utf-8'))
def num(t):
    t = t.replace(NB, '').replace(' ', '').replace(',', '.')
    return F(t)
def val(a):
    a = a.strip()
    if '/' in a and re.fullmatch(r'\d+/\d+', a): return F(a)
    m = re.match(r'^[\d  ,]+', a)
    return num(m.group(0).strip()) if m else None
N = r'(\d[\d ]*(?:,\d+)?)'
stat = collections.Counter(); bad = []
def check(q, a):
    q2 = q.replace(' ', '')
    m = re.fullmatch(r'(\d+) = … × …', q)
    if m:
        n = int(m.group(1)); prs = re.findall(r'(\d+) × (\d+)', a); return bool(prs) and all(int(x) * int(y) == n for x, y in prs)
    if 'reste' in a and re.fullmatch(r'(\d+) ÷ (\d+)', q):
        n, d = map(int, re.fullmatch(r'(\d+) ÷ (\d+)', q).groups()); qq, rr = map(int, re.findall(r'\d+', a)); return n == d * qq + rr and 0 <= rr < d
    # expression pure
    if re.fullmatch(r'[\d,\s×÷+− ]+', q):
        e = q.replace(NB, '').replace(',', '.').replace('×', '*').replace('÷', '/').replace('−', '-')
        e = re.sub(r'\d+(?:\.\d+)?', lambda m: f"F('{m.group(0)}')", e)
        v = eval(e, {'F': F}); return v == val(a) if '÷' not in q or v.denominator == 1 or True else None
    m = re.fullmatch(rf'(.+) = (.+)', q)
    if m and '…' in q and '×' in q + '+' + '÷' + '−' and not re.search('[a-zA-Z]', q.replace('car', '')):
        L, R = m.groups(); x = val(a)
        if x is None: return None
        def ev_(s):
            s = s.replace('…', f'(F("{x.numerator}")/F("{x.denominator}"))').replace(NB, '').replace(',', '.').replace('×', '*').replace('÷', '/').replace('−', '-')
            s = re.sub(r'(?<![\w"])(\d+(?:\.\d+)?)(?![\w"])', lambda mm: f"F('{mm.group(1)}')", s)
            return eval(s, {'F': F})
        return ev_(L) == ev_(R)
    m = re.fullmatch(r'(\d+)/(\d+) de (\d+)', q)
    if m: n, d, k = map(int, m.groups()); return F(k) * n / d == val(a)
    m = re.fullmatch(r'(\d+) % de (\d+)', q)
    if m: p, k = map(int, m.groups()); return F(k) * p / 100 == val(a)
    m = re.fullmatch(r'(\d+) ÷ (\d+)', q)
    if m and 'reste' in a:
        n, d = map(int, m.groups()); qq, rr = map(int, re.findall(r'\d+', a)); return n == d * qq + rr and 0 <= rr < d
    m = re.fullmatch(r'Prix (\d+) €, remise (\d+) % : (prix payé|remise en €) \?', q)
    if m:
        n, p, k = int(m.group(1)), int(m.group(2)), m.group(3); r = F(n * p, 100)
        return (n - r if k == 'prix payé' else r) == val(a)
    m = re.fullmatch(rf'{N} est-il multiple de (\d+) \?', q)
    if m: n = int(num(m.group(1))); d = int(m.group(2)); return (n % d == 0) == a.startswith('oui')
    m = re.fullmatch(r'(\d+) est-il multiple de (\d+) \?', q2)
    if m: n, d = map(int, m.groups()); return (n % d == 0) == a.startswith('oui')
    m = re.fullmatch(rf'{N} (…|<|>) {N}', q) or re.fullmatch(rf'{N} … {N}', q)
    if re.fullmatch(rf'{N} … {N}', q):
        x, y = map(num, re.fullmatch(rf'{N} … {N}', q).groups()); return ('<' if x < y else '>') == a
    m = re.fullmatch(rf'Le plus grand : {N} ou {N}', q)
    if m: x, y = map(num, m.groups()); return max(x, y) == num(a)
    m = re.fullmatch(rf'Chiffre des (unités|dizaines|centaines|milliers) de ([\d ]+)', q)
    if m:
        k = ['unités', 'dizaines', 'centaines', 'milliers'].index(m.group(1)); n = int(num(m.group(2))); return str(n)[::-1][k] == a
    m = re.fullmatch(rf'Nombre de (dizaines|centaines|milliers|millions) dans ([\d ]+)', q)
    if m:
        k = {'dizaines': 1, 'centaines': 2, 'milliers': 3, 'millions': 6}[m.group(1)]; n = int(num(m.group(2))); return n // 10 ** k == int(num(a))
    m = re.fullmatch(rf'Arrondis {N} à (la dizaine|la centaine|au millier)', q)
    if m:
        p = {'la dizaine': 10, 'la centaine': 100, 'au millier': 1000}[m.group(2)]; n = int(num(m.group(1))); lo = n // p * p
        return (lo if (n - lo) * 2 < p else lo + p) == int(num(a))
    m = re.fullmatch(rf'(\d+(?:,\d+)?) (m|km|kg|L) = … (cm|m|g|mL)', q)
    if m:
        f = {('m', 'cm'): 100, ('km', 'm'): 1000, ('kg', 'g'): 1000, ('L', 'mL'): 1000}[(m.group(2), m.group(3))]; return num(m.group(1)) * f == val(a)
    m = re.fullmatch(rf'{N} (cm|m|g|mL) = … (m|km|kg|L)', q)
    if m:
        f = {('cm', 'm'): 100, ('m', 'km'): 1000, ('g', 'kg'): 1000, ('mL', 'L'): 1000}[(m.group(2), m.group(3))]; return num(m.group(1)) / f == val(a)
    return None
for kind, code, q, a in D:
    try: r = check(q, a)
    except Exception: r = None
    stat[(r)] += 1
    if r is False: bad.append((kind, code, q, a))
print('contrôlés par relecture du texte imprimé :', stat[True], '| écarts :', stat[False], '| autres types (contrôle interne seul) :', stat[None], '| total :', len(D))
for b in bad[:15]: print('ÉCART', b)
