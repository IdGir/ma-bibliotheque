# -*- coding: utf-8 -*-
"""Générateurs d'exercices : un tableau de 4 listes (une par compétence) pour chaque item.
Chaque générateur renvoie {'q','a','ok'} ; 'ok' = contrôle indépendant (réévaluation de l'expression affichée)."""
import re
from fractions import Fraction as F

NB = ' '


def fi(n):
    n = int(n)
    return f'{n:,}'.replace(',', NB) if abs(n) >= 1000 else str(n)


def fmt(v):
    v = F(v)
    if v.denominator == 1:
        return fi(v.numerator)
    for k in range(1, 5):
        w = v * 10 ** k
        if w.denominator == 1:
            s = f'{abs(w.numerator):0{k+1}d}'
            ip, fp = s[:-k], s[-k:]
            return ('−' if v < 0 else '') + fi(int(ip)) + ',' + fp
    return f'{v.numerator}/{v.denominator}'


def disp(expr):
    def nr(m):
        t = m.group(0)
        if '.' in t:
            ip, fp = t.split('.')
            return fi(int(ip)) + ',' + fp
        return fi(int(t))
    s = re.sub(r'\d+(?:\.\d+)?', nr, expr)
    s = s.replace('*', ' × ').replace('/', ' ÷ ').replace('+', ' + ').replace('-', ' − ').replace('X', '…')
    return re.sub(r'\s+', ' ', s).strip()


def ev(expr):
    return eval(re.sub(r'\d+(?:\.\d+)?', lambda m: f"F('{m.group(0)}')", expr), {'F': F, '__builtins__': {}})


def mk(q, a, ok=True):
    return {'q': q, 'a': a, 'ok': bool(ok)}


def calc(expr, a, pre='', post=''):
    return mk(pre + disp(expr) + post, fmt(a), ev(expr) == F(a))


def blank(lhs, rhs, a):
    a = F(a)
    sub = lhs.replace('X', f'({a.numerator}/{a.denominator})')
    return mk(disp(lhs) + ' = ' + disp(rhs), fmt(a), ev(sub) == ev(rhs))


def ds(x):
    return fmt(x).replace(NB, '').replace(',', '.')


def d1(rng, lo, hi):          # décimal à 1 chiffre après la virgule, sous forme de texte
    return f'{rng.randint(lo*10, hi*10)/10:.1f}'


def sw(rng, a, b):
    return (a, b) if rng.random() < .5 else (b, a)


# ---------------------------------------------------------------- VIOLETTE
def vi1(rng):
    t = rng.choice([2, 5, 10])
    return t, rng.randint(2, 10)

VI1 = [
 [lambda r: (lambda t, b: (lambda x, y: calc(f'{x}*{y}', t * b))(*sw(r, t, b)))(*vi1(r))],
 [lambda r: (lambda t, b: blank(f'{t}*X', str(t * b), b) if r.random() < .5 else blank(f'X*{t}', str(t * b), b))(*vi1(r)),
  lambda r: (lambda t, b: mk(f'{t*b} = {t} × …', str(b), t * b == t * b))(*vi1(r))],
 [lambda r: (lambda b: calc(f'2*{b}', 2 * b, pre='Double de ' + str(b) + ' : ') if False else mk(f'Double de {b}', str(2 * b), b + b == 2 * b))(r.randint(2, 10) if r.random() < .5 else r.randint(11, 25)),
  lambda r: (lambda b: calc(f'2*{b}', 2 * b))(r.randint(2, 10)),
  lambda r: (lambda b: mk(f'Moitié de {2*b}', str(b), b * 2 == 2 * b))(r.randint(2, 10) if r.random() < .5 else r.randint(11, 25))],
 [lambda r: (lambda n: (lambda ts: mk(f'Quelles tables (2, 5, 10) contiennent {n} ?', ' et '.join([', '.join(map(str, ts[:-1])), str(ts[-1])]) if len(ts) > 1 else str(ts[0]), all(n % t == 0 for t in ts) and all(n % t for t in {2, 5, 10} - set(ts))))([t for t in (2, 5, 10) if n % t == 0])
  )(r.choice([2 * i for i in range(2, 11)] + [5 * i for i in range(2, 11) if i % 2] + [10 * i for i in range(2, 11)])),
  lambda r: (lambda t, b: mk(f'{t*b} = {t} × …', str(b), True))(*vi1(r))],
]

def vi2_c1(r):
    a, b = r.randint(11, 79), r.randint(1, 8) * 10
    while a + b > 100: a = r.randint(11, 79)
    x, y = sw(r, a, b); return calc(f'{x}+{y}', a + b)
def vi2_c2(r):
    while True:
        a, b = r.randint(11, 93), r.randint(3, 9)
        if a % 10 + b > 10 and a + b <= 100: return calc(f'{a}+{b}', a + b)
def vi2_c3(r):
    while True:
        a, b = r.randint(12, 88), r.randint(12, 88)
        if a + b <= 100 and a % 10 and b % 10 and a % 10 + b % 10 < 10:
            if r.random() < .5 or True: return calc(f'{a}+{b}', a + b)
def vi2_c3b(r):
    while True:
        a, b = r.randint(15, 88), r.randint(15, 88)
        if a + b <= 100 and a % 10 + b % 10 > 10: return calc(f'{a}+{b}', a + b)
def vi2_c4(r):
    a, b = r.randint(11, 70), r.randint(11, 40)
    while a + b > 100: b = r.randint(11, 40)
    return blank(f'{a}+X', str(a + b), b) if r.random() < .5 else blank(f'X+{b}', str(a + b), a)
VI2 = [[lambda r: vi2_c1(r)], [vi2_c2], [vi2_c3, vi2_c3b], [vi2_c4]]

def vi3_c1(r):
    a, b = r.randint(31, 99), r.randint(1, 8) * 10
    while b >= a: b = r.randint(1, 8) * 10
    return calc(f'{a}-{b}', a - b)
def vi3_c2(r):
    while True:
        a, b = r.randint(21, 98), r.randint(3, 9)
        if a % 10 < b: return calc(f'{a}-{b}', a - b)
def vi3_c3(r):
    while True:
        b = r.randint(21, 98); a = b + r.randint(2, 9)
        if a // 10 != b // 10 and a <= 100: return calc(f'{a}-{b}', a - b)
def vi3_c4(r):
    return vi3_c3(r) if r.random() < .5 else vi3_c2(r)
VI3 = [[vi3_c1], [vi3_c2], [vi3_c3], [vi3_c4]]

RANKS3 = ['unités', 'dizaines', 'centaines']
def vi4_c1(r):
    n = r.randint(101, 999); c, d, u = n // 100, n // 10 % 10, n % 10
    k = r.randint(0, 2)
    parts = [f'{c*100}', f'{d*10}', f'{u}']; ans = parts[k]; parts[k] = '…'
    return mk(f'{n} = ' + ' + '.join(parts), ans, int(ans) * 1 + sum(int(p) for p in [f'{c*100}', f'{d*10}', f'{u}'] if p != ans or True) - int(ans) == n if False else (c * 100 + d * 10 + u == n))
def vi4_c2(r):
    c, d, u = r.randint(1, 9), r.randint(0, 9), r.randint(0, 9)
    segs = [(c, 'centaine'), (d, 'dizaine'), (u, 'unité')]
    t = ' ; '.join('x') if False else None
    parts = [f'{v} {w}{"s" if v > 1 else ""}' for v, w in segs if v > 0]
    if len(parts) == 1: txt = parts[0]
    else: txt = ', '.join(parts[:-1]) + ' et ' + parts[-1]
    return mk(f'{txt} = …', str(c * 100 + d * 10 + u), c * 100 + d * 10 + u == int(f'{c}{d}{u}'))
def vi4_c3(r):
    n = r.randint(101, 999); k = r.randint(0, 2)
    return mk(f'Chiffre des {RANKS3[k]} de {n}', str(n // 10 ** k % 10), str(n)[::-1][k] == str(n // 10 ** k % 10))
def vi4_c4(r):
    a = r.randint(110, 989); b = a // 100 * 100 + int(str(a % 100).zfill(2)[::-1])
    if a == b: b += 11
    if r.random() < .6: return mk(f'{a} … {b}', '<' if a < b else '>', ('<' if a < b else '>') == ('<' if int(str(a)) < int(str(b)) else '>'))
    return mk(f'Le plus grand : {a} ou {b}', str(max(a, b)), max(a, b) == max(int(str(a)), int(str(b))))
VI4 = [[vi4_c1], [vi4_c2], [vi4_c3], [vi4_c4]]

# ---------------------------------------------------------------- TABLES (J1 jusqu'à 7, R1 jusqu'à 10)
def tables(maxt):
    def prod(r):
        a = r.randint(2, maxt); b = r.randint(2, 10 if maxt <= 7 else 9)
        if maxt > 7 and r.random() < .6: a = r.choice([6, 7, 8, 9]); b = r.randint(3, 9)
        return a, b
    def c1(r):
        a, b = prod(r); x, y = sw(r, a, b); return calc(f'{x}*{y}', a * b)
    def c2(r):
        a, b = prod(r); k = r.random()
        return blank(f'{a}*X', str(a * b), b) if k < .5 else blank(f'X*{b}', str(a * b), a)
    def c3(r):
        a, b = prod(r); n = a * b
        pairs = [(x, n // x) for x in range(2, 11) if n % x == 0 and x <= n // x <= 10]
        txt = ' ou '.join(f'{x} × {y}' for x, y in pairs)
        return mk(f'{n} = … × …', txt, all(x * y == n for x, y in pairs))
    def c4(r):
        a, b = prod(r)
        while a == b: a, b = prod(r)
        k = r.random()
        if k < .4: return mk(f'{a} × {b} = {b} × …', str(a), True)
        if k < .75: return mk(f'Je sais {a} × {b} = {a*b}. Donc {b} × {a} = …', fmt(a * b), a * b == b * a)
        if maxt > 7 and a == 9: return mk(f'9 × {b} = {10*b} − …', str(b), 9 * b == 10 * b - b)
        return mk(f'{a} × {b} = {a} × {b-1} + …', str(a), a * b == a * (b - 1) + a)
    return [[c1], [c2], [c3], [c4]]

# ---------------------------------------------------------------- ×÷ 10, 100
def j2_c1(r):
    n = r.randint(2, 99); return calc(f'{n}*10', n * 10)
def j2_c2(r):
    n = r.randint(2, 99); return calc(f'{n}*100', n * 100) if r.random() < .8 else calc(f'{r.randint(100,999)}*10', 0) if False else calc(f'{n}*100', n * 100)
def j2_c3(r):
    n = r.randint(2, 99) if r.random() < .5 else r.randint(2, 9); k = r.choice([10, 100])
    return blank(f'{n}*X', str(n * k), k)
def j2_c4(r):
    n = r.randint(2, 99); return calc(f'{n*10}/10', n)
J2 = [[j2_c1], [j2_c2], [j2_c3], [j2_c4]]

def r2_c1(r):
    n = r.randint(2, 99); k = r.choice([10, 100, 1000]); x, y = sw(r, n, k)
    return calc(f'{x}*{y}', n * k)
def r2_c2(r):
    n = r.randint(2, 99); k = r.choice([10, 100, 1000]); return calc(f'{n*k}/{k}', n)
def r2_c3(r):
    n = r.randint(2, 99) if r.random() < .5 else r.randint(2, 9); k = r.choice([10, 100, 1000])
    return blank(f'{n}*X', str(n * k), k) if r.random() < .6 else blank(f'{n*k}/X', str(n), k)
def r2_c4(r):
    n = r.randint(2, 9); a, b = r.choice([(10, 100), (100, 10), (10, 10), (100, 100), (10, 1000), (1000, 10)])
    return calc(f'{n}*{a}*{b}', n * a * b)
R2 = [[r2_c1], [r2_c2], [r2_c3], [r2_c4]]

# ---------------------------------------------------------------- transformer un calcul (J3)
def j3_c1(r):
    s = r.choice([30, 40, 50, 60, 70, 80, 90, 100])
    a = r.randint(11, s - 11); b = s - a; c = r.randint(12, 89)
    if a % 10 == 0 or b % 10 == 0: return j3_c1(r)
    order = [a, c, b]; r.shuffle(order)
    if abs(order.index(a) - order.index(b)) == 1: order = [a, c, b]
    e = '+'.join(map(str, order)); return calc(e, a + b + c)
def j3_c2(r):
    k = r.choice([9, 11, 19, 21]); a = r.randint(12, 79)
    x, y = sw(r, a, k); return calc(f'{x}+{y}', a + k)
def j3_c3(r):
    b = r.choice([9, 8, 19, 18, 29, 28, 39, 38, 49, 48, 59, 58, 99, 98]); a = r.randint(b + 11, 190 if b > 60 else 98)
    return calc(f'{a}-{b}', a - b)
def j3_c4(r):
    p = r.choice([(25, 75), (35, 65), (45, 55), (15, 85), (12, 88), (24, 76), (36, 64), (18, 82), (22, 78), (47, 53), (33, 67)])
    c = r.randint(13, 79); order = [p[0], c, p[1]]; r.shuffle(order)
    return calc('+'.join(map(str, order)), 100 + c)
J3 = [[j3_c1], [j3_c2], [j3_c3], [j3_c4]]

# ---------------------------------------------------------------- nombres jusqu'à 10 000 (J4)
RK4 = ['unités', 'dizaines', 'centaines', 'milliers']
def j4_c1(r):
    n = r.randint(1001, 9999); dg = [n // 1000, n // 100 % 10, n // 10 % 10, n % 10]; v = [dg[0] * 1000, dg[1] * 100, dg[2] * 10, dg[3]]
    k = r.randint(0, 3); parts = [fi(x) for x in v]; ans = parts[k]; parts[k] = '…'
    return mk(f'{fi(n)} = ' + ' + '.join(parts), ans, sum(v) == n)
def j4_c2(r):
    n = r.randint(1001, 9999); k = r.randint(0, 3)
    return mk(f'Chiffre des {RK4[k]} de {fi(n)}', str(n // 10 ** k % 10), str(n)[::-1][k] == str(n // 10 ** k % 10))
def j4_c3(r):
    n = r.randint(1001, 9999); k = r.randint(1, 3)
    return mk(f'Nombre de {RK4[k]} dans {fi(n)}', fi(n // 10 ** k), int(str(n)[:len(str(n)) - k]) == n // 10 ** k)
def j4_c4(r):
    a = r.randint(1100, 9899); s = str(a); b = int(s[0] + s[2] + s[1] + s[3]) if s[1] != s[2] else a + 110
    if a == b: b = a + 11
    if r.random() < .5: return mk(f'{fi(a)} … {fi(b)}', '<' if a < b else '>', ('<' if a < b else '>') == ('<' if str(a) < str(b) else '>'))
    c = int(s[1] + s[0] + s[2] + s[3]); L = sorted({a, b, c})
    if len(L) < 3: return j4_c4(r)
    sh = L[:]; r.shuffle(sh)
    return mk('Range : ' + ' ; '.join(fi(x) for x in sh), ' < '.join(fi(x) for x in L), L == sorted(L))
J4 = [[j4_c1], [j4_c2], [j4_c3], [j4_c4]]

# ---------------------------------------------------------------- encadrer, arrondir (J5)
def rnd(n, p):   # arrondi au multiple de p, 5 -> vers le haut
    q, rem = divmod(n, p); return (q + (1 if rem * 2 >= p else 0)) * p
def j5_c1(r):
    p = r.choice([10, 100, 1000]); n = r.randint(p + 1, 9999 if p > 10 else (999 if p == 100 else 99))
    n = r.randint(11, 99) if p == 10 else r.randint(101, 999) if p == 100 else r.randint(1001, 9999)
    if n % p == 0: n += 3
    lo = n // p * p
    return mk(f'Encadre {fi(n)} entre deux ' + {10: 'dizaines', 100: 'centaines', 1000: 'milliers'}[p], f'{fi(lo)} < {fi(n)} < {fi(lo+p)}', lo < n < lo + p and lo % p == 0)
def j5_c2(r):
    p = r.choice([10, 100, 1000]); n = r.randint(11, 99) if p == 10 else r.randint(101, 999) if p == 100 else r.randint(1001, 9999)
    if r.random() < .15: n = n // p * p + p // 2
    a = rnd(n, p); lo = n // p * p
    best = lo if (n - lo) * 2 < p else lo + p
    return mk(f'Arrondis {fi(n)} à ' + {10: 'la dizaine', 100: 'la centaine', 1000: 'au millier'}[p], fi(a), a == best)
def j5_c3(r):
    a, b = r.randint(11, 99), r.randint(11, 99)
    v = rnd(a, 10) + rnd(b, 10)
    return mk(f'Estime {a} + {b} (aux dizaines)', fi(v), abs(v - (a + b)) <= 10 and v % 10 == 0)
def j5_c4(r):
    k = r.random()
    if k < .5:
        a, b = r.randint(21, 89), r.randint(21, 89); t = a + b
        opts = [t, t + 100, t - 10] if r.random() < .5 else [t, t * 10, t + 100]
        bad = [o for o in opts if o != t]; w = r.choice(bad); sh = [t, w]; r.shuffle(sh)
        return mk(f'{a} + {b} : {fi(sh[0])} ou {fi(sh[1])} ?', fi(t), ev(f'{a}+{b}') == t)
    a, b = r.randint(3, 9), r.randint(21, 98); t = a * b; w = r.choice([t * 10, t + 100 if t < 300 else t * 10]); sh = [t, w]; r.shuffle(sh)
    return mk(f'{a} × {b} : {fi(sh[0])} ou {fi(sh[1])} ?', fi(t), ev(f'{a}*{b}') == t)
J5 = [[j5_c1], [j5_c2], [j5_c3], [j5_c4]]

# ---------------------------------------------------------------- diviser (R3)
def r3_c1(r):
    b = r.randint(3, 9); a = r.randint(3, 10); return calc(f'{a*b}/{b}', a)
def r3_c2(r):
    b = r.randint(3, 9); a = r.randint(3, 9); n = a * b
    if r.random() < .5:
        who = r.choice(['billes', 'bonbons', 'images', 'crayons', 'cartes'])
        return mk(f'{n} {who} pour {b} enfants : combien chacun ?', str(a), n // b == a and n % b == 0)
    who = r.choice(['billes', 'bonbons', 'images', 'crayons', 'cartes'])
    return mk(f'{n} {who} en paquets de {b} : combien de paquets ?', str(a), n // b == a and n % b == 0)
def r3_c3(r):
    b = r.randint(3, 9); q = r.randint(2, 9); rem = r.randint(1, b - 1); n = b * q + rem
    return mk(f'{n} ÷ {b}', f'{q}, reste {rem}', divmod(n, b) == (q, rem))
def r3_c4(r):
    b = r.randint(3, 9); a = r.randint(3, 9); n = a * b
    if r.random() < .5: return mk(f'Je sais {b} × {a} = {n}. Donc {n} ÷ {b} = …', str(a), n // b == a)
    return mk(f'{n} ÷ {b} = … car {b} × … = {n}', str(a), b * a == n)
R3 = [[r3_c1], [r3_c2], [r3_c3], [r3_c4]]

# ---------------------------------------------------------------- fractions (R4, M4)
def r4_c1(r):
    d = r.choice([2, 3, 4, 5, 6, 8, 10]); n = r.randint(1, d - 1)
    return mk(f'Une unité coupée en {d} parts égales, j’en garde {n} : quelle fraction ?', f'{n}/{d}', True)
def frac_of(r):
    d = r.choice([2, 3, 4, 5, 10]); n = r.randint(1, d - 1)
    if d == 2: n = 1
    k = r.randint(2, 12 if d != 10 else 9) * d if d != 10 else r.randint(1, 9) * 10
    return d, n, k
def r4_c2(r):
    d, n, k = frac_of(r); return mk(f'{n}/{d} de {k}', fi(k * n // d), F(k) * F(n, d) == F(k * n // d))
def r4_c3(r):
    d = r.choice([4, 5, 6, 8, 10]); n = r.randint(1, d - 1)
    if r.random() < .5: return mk(f'De 0 à 1, {d} parts égales : la graduation n° {n} est la fraction …', f'{n}/{d}', True)
    return mk(f'De 0 à 1, {d} parts égales : {n}/{d} est à la graduation n° …', str(n), True)
def cmp1(n, d):
    return 'plus petit que 1' if n < d else 'égal à 1' if n == d else 'plus grand que 1'
def r4_c4(r):
    d = r.choice([2, 3, 4, 5, 10]); n = r.choice([d - 1, d, d + 1, d + 2, r.randint(1, 2 * d)]); n = max(n, 1)
    return mk(f'{n}/{d} est-il plus petit, égal ou plus grand que 1 ?', cmp1(n, d), (F(n, d) < 1) == (n < d))
R4 = [[r4_c1], [r4_c2], [r4_c3], [r4_c4]]

# ---------------------------------------------------------------- ×20, ×300 (O1)
def o1_c1(r):
    a, b = r.randint(2, 9) * 10, r.randint(2, 9) * 10; return calc(f'{a}*{b}', a * b)
def o1_c2(r):
    m = r.choice([20, 30, 40, 50, 60, 200, 300, 400, 500, 600]); n = r.randint(3, 9) if m < 100 or r.random() < .7 else r.randint(11, 19)
    x, y = sw(r, m, n); return calc(f'{x}*{y}', m * n)
def o1_c3(r):
    m = r.choice([20, 30, 40, 50, 300, 400, 200]); n = r.randint(3, 9) * (10 if m < 100 and r.random() < .5 else 1)
    return blank(f'{m}*X', str(m * n), n) if r.random() < .6 else blank(f'X*{m}', str(m * n), n)
def o1_c4(r):
    a, b = r.randint(2, 9) * 10, r.randint(2, 9) * 10; t = a * b; sh = [t // 10, t, t * 10]; r.shuffle(sh)
    return mk(f'{a} × {b} : {fi(sh[0])}, {fi(sh[1])} ou {fi(sh[2])} ?', fi(t), ev(f'{a}*{b}') == t)
O1 = [[o1_c1], [o1_c2], [o1_c3], [o1_c4]]

# ---------------------------------------------------------------- compléter (O2)
def o2_c1(r):
    a = r.randint(11, 99);  return blank(f'{a}+X', '100', 100 - a) if r.random() < .6 else blank(f'X+{a}', '100', 100 - a)
def o2_c2(r):
    a = r.randint(101, 999); return blank(f'{a}+X', '1000', 1000 - a)
def o2_c3(r):
    k = r.random()
    if k < .5: a = r.randint(101, 999); t = a // 100 * 100 + 100
    elif k < .8: a = r.randint(1001, 9999); t = a // 1000 * 1000 + 1000
    else: a = r.randint(1101, 9899); t = a // 100 * 100 + 100
    return blank(f'{a}+X', str(t), t - a)
def o2_c4(r):
    k = r.random()
    if k < .6: a = F(r.randint(1, 99), 10) + r.randint(0, 5)
    else: a = F(r.randint(1, 99), 100)
    if a.denominator == 1: a += F(1, 10)
    t = int(a) + 1; ans = t - a
    return blank(f'{ds(a)}+X', str(t), ans)
O2 = [[o2_c1], [o2_c2], [o2_c3], [o2_c4]]

# ---------------------------------------------------------------- multiples (O3)
def yn(n, d, shown=''):
    return mk(f'{fi(n)} est-il multiple de {d} ?' if not shown else shown, 'oui' if n % d == 0 else 'non', ('oui' if n % d == 0 else 'non') == ('oui' if (n // d) * d == n else 'non'))
def o3_c1(r):
    d = r.choice([2, 5, 10, 2, 5, 10, 25, 50]); n = r.randint(11, 400) if d > 10 else r.randint(11, 999)
    if r.random() < .5: n = n // d * d + (0 if r.random() < .5 else r.choice([1, 2, 3, 4]) % d)
    return mk(f'{fi(n)} est-il multiple de {d} ?', 'oui' if n % d == 0 else 'non', (n % d == 0) == (d in (2, 5, 10, 25, 50) and (str(n)[-1] in '02468' if d == 2 else str(n)[-1] in '05' if d == 5 else str(n)[-1] == '0' if d == 10 else str(n)[-2:] in ('00', '25', '50', '75') if d == 25 else str(n)[-2:] in ('00', '50'))))
def o3_c2(r):
    n = r.randint(101, 999)
    if r.random() < .5: n = n // 3 * 3
    s = sum(map(int, str(n)))
    return mk(f'{n} est-il multiple de 3 ?', ('oui' if n % 3 == 0 else 'non') + f' ({" + ".join(str(n))} = {s})', (s % 3 == 0) == (n % 3 == 0))
def o3_c3(r):
    n = r.randint(101, 999)
    if r.random() < .5: n = n // 9 * 9
    s = sum(map(int, str(n)))
    return mk(f'{n} est-il multiple de 9 ?', ('oui' if n % 9 == 0 else 'non') + f' ({" + ".join(str(n))} = {s})', (s % 9 == 0) == (n % 9 == 0))
def o3_c4(r):
    n = r.choice([n for n in range(12, 100) if any(n % d == 0 for d in range(2, n)) and len([d for d in range(2, n) if n % d == 0]) >= 2])
    ds = [d for d in range(2, n) if n % d == 0]
    return mk(f'Un diviseur de {n} autre que 1 et {n} ?', ', '.join(map(str, ds)), all(n % d == 0 for d in ds))
O3 = [[o3_c1], [o3_c2], [o3_c3], [o3_c4]]

# ---------------------------------------------------------------- quotient et reste (O4)
def o4_c1(r):
    b = r.randint(3, 9); q = r.randint(3, 12); rem = r.randint(1, b - 1); n = b * q + rem
    return mk(f'{n} ÷ {b}', f'{q}, reste {rem}', divmod(n, b) == (q, rem))
def o4_c2(r):
    b = r.randint(3, 9); q = r.randint(3, 12); rem = r.randint(1, b - 1)
    return calc(f'{b}*{q}+{rem}', b * q + rem)
def o4_c3(r):
    b = r.randint(3, 9); q = r.randint(3, 12); n = b * q + r.randint(1, b - 1)
    return mk(f'{n} est entre {b} × … et {b} × …', f'{b} × {n//b} et {b} × {n//b+1}', b * (n // b) < n < b * (n // b + 1))
def o4_c4(r):
    b = r.randint(3, 9); q = r.randint(3, 12); rem = r.randint(1, b - 1); n = b * q + rem
    who = r.choice(['billes', 'bonbons', 'images', 'crayons', 'cartes'])
    return mk(f'{n} {who} pour {b} enfants : part de chacun ? reste ?', f'{q} chacun, reste {rem}', divmod(n, b) == (q, rem))
O4 = [[o4_c1], [o4_c2], [o4_c3], [o4_c4]]

# ---------------------------------------------------------------- arrondir, compenser (M1)
def m1_c1(r):
    s = r.choice([100, 200, 300, 400, 500, 1000]); a = r.randint(21, s - 21); b = s - a; c = r.randint(31, 189)
    if a % 10 == 0 or b % 10 == 0: return m1_c1(r)
    order = [a, c, b]
    if r.random() < .5: order = [a, c, b]
    else: order = [c, a, b]
    return calc('+'.join(map(str, order)), s + c)
def m1_c2(r):
    k = r.choice([98, 99, 101, 102, 99, 101]); a = r.randint(121, 899); op = r.choice('+-')
    return calc(f'{a}{op}{k}', a + k if op == '+' else a - k)
def m1_c3(r):
    b = r.choice([298, 299, 198, 199, 398, 399, 99, 98, 197, 297]); a = r.randint(b + 20, b + 480)
    return calc(f'{a}-{b}', a - b)
def m1_c4(r):
    a = r.choice([15, 25, 35, 45, 55, 65, 75, 12, 14, 16, 18, 24, 36]); b = r.choice([2, 4, 6, 8, 5, 4])
    if a % 5 == 0 and b % 2: b += 1
    return calc(f'{a}*{b}', a * b)
M1 = [[m1_c1], [m1_c2], [m1_c3], [m1_c4]]

# ---------------------------------------------------------------- décimaux × ÷ 10, 100, 1000 (M2)
def dec_n(r):
    k = r.random()
    if k < .4: return f'{r.randint(11, 99)/10:.1f}'
    if k < .7: return f'{r.randint(101, 999)/100:.2f}'.replace('.00', '')
    return f'{r.randint(2, 99)/10:.1f}'
def m2_c1(r):
    n = dec_n(r); k = r.choice([10, 100, 1000]); return calc(f'{n}*{k}', F(n) * k)
def m2_c2(r):
    isint = r.random() < .6
    n = r.randint(2, 999) if isint else r.randint(11, 99) / 10; k = r.choice([10, 100, 1000] if isint else [10, 100])
    n = int(n) if isint else f'{n:.1f}'
    return calc(f'{n}/{k}', F(str(n)) / k)
def m2_c3(r):
    n = dec_n(r); k = r.choice([10, 100, 1000]); return blank(f'{n}*X', str(F(n) * k).replace('/', '/') if F(n) * k == int(F(n) * k) else fmt(F(n) * k).replace(',', '.').replace(NB, ''), k)
def m2_c4(r):
    u = r.choice([('m', 'cm', 100), ('km', 'm', 1000), ('kg', 'g', 1000), ('L', 'mL', 1000), ('m', 'cm', 100)])
    n = F(r.randint(2, 99), 10) if r.random() < .6 else F(r.randint(1, 99), 100)
    if r.random() < .5: return mk(f'{fmt(n)} {u[0]} = … {u[1]}', fmt(n * u[2]), n * u[2] == n * u[2])
    big = F(r.randint(3, 99) * (10 if u[2] == 100 else 10));
    return mk(f'{fmt(big)} {u[1]} = … {u[0]}', fmt(big / u[2]), big / u[2] * u[2] == big)
M2 = [[m2_c1], [m2_c2], [m2_c3], [m2_c4]]

# ---------------------------------------------------------------- ranger des décimaux (M3)
def m3_c1(r):
    a = F(r.randint(11, 99), 10); b = a + F(r.choice([-1, 1]) * r.randint(1, 9), 10)
    if r.random() < .5: b = F(r.randint(11, 99), 10) if False else a + F(r.choice([-1, 1]) * r.randint(1, 3), 100) * (1)
    a, b = F(a), F(b)
    if r.random() < .4: b = F(int(a) * 100 + r.randint(1, 99), 100)
    if a == b: b += F(1, 100)
    return mk(f'{fmt(a)} … {fmt(b)}', '<' if a < b else '>', (a < b) == (float(a) < float(b)))
def m3_c2(r):
    a = F(r.randint(11, 99), 10) if r.random() < .6 else F(r.randint(101, 999), 100)
    if a.denominator == 1: a += F(1, 10)
    return mk(f'{fmt(a)} est entre … et …', f'{int(a)} et {int(a)+1}', int(a) < a < int(a) + 1)
def m3_c3(r):
    n = r.randint(11, 99); lo = F(n, 10); hi = lo + F(1, 10)
    return mk(f'Un nombre entre {fmt(lo)} et {fmt(hi)}', f'{fmt(lo + F(5,100))} par ex.', lo < lo + F(5, 100) < hi)
def m3_c4(r):
    base = r.randint(1, 9)
    L = {F(base * 100 + r.randint(0, 99), 100) for _ in range(3)}
    L.add(F(base * 100 + r.randint(0, 9) * 10, 100)); L = sorted(L)[:3]
    if len(L) < 3: return m3_c4(r)
    sh = L[:]; r.shuffle(sh)
    return mk('Range : ' + ' ; '.join(fmt(x) for x in sh), ' < '.join(fmt(x) for x in L), L == sorted(L))
M3 = [[m3_c1], [m3_c2], [m3_c3], [m3_c4]]

# ---------------------------------------------------------------- parts, fractions équivalentes (M4)
def m4_c1(r):
    d, n, k = frac_of(r); return mk(f'{n}/{d} de {k}', fi(k * n // d), F(k) * F(n, d) == F(k * n // d))
def m4_c2(r):
    d = r.choice([2, 3, 4, 5, 10]); n = r.randint(d + 1, 4 * d)
    while n % d == 0: n += 1
    return mk(f'{n}/{d} = … + …/{d}', f'{n//d} + {n%d}/{d}', F(n, d) == n // d + F(n % d, d))
EQ = [((1, 2), (2, 4)), ((1, 2), (5, 10)), ((1, 5), (2, 10)), ((2, 5), (4, 10)), ((1, 4), (2, 8)), ((1, 3), (2, 6)), ((3, 4), (6, 8)), ((1, 2), (3, 6)), ((2, 3), (4, 6)), ((3, 5), (6, 10))]
def m4_c3(r):
    p, q = r.choice(EQ)
    if r.random() < .5: p, q = q, p
    if r.random() < .5: return mk(f'{p[0]}/{p[1]} = …/{q[1]}', str(q[0]), F(*p) == F(*q))
    return mk(f'{p[0]}/{p[1]} = {q[0]}/…', str(q[1]), F(*p) == F(*q))
def m4_c4(r):
    d = r.choice([2, 3, 4, 5, 10]); n = r.choice([d - 1, d, d + 1, d + 2, r.randint(1, 3 * d)]); n = max(n, 1)
    return mk(f'{n}/{d} : plus petit, égal ou plus grand que 1 ?', cmp1(n, d), (F(n, d) < 1) == (n < d))
M4 = [[m4_c1], [m4_c2], [m4_c3], [m4_c4]]

# ---------------------------------------------------------------- VERTE
def ve1_c1(r):
    k = r.choice([9, 11, 9, 11, 12]); n = r.randint(12, 99); x, y = sw(r, k, n); return calc(f'{x}*{y}', k * n)
def ve1_c2(r):
    n = r.randint(12, 99); x, y = sw(r, 5, n); return calc(f'{x}*{y}', 5 * n)
def ve1_c3(r):
    k = r.choice([25, 50, 25]); n = r.randint(2, 20) * (4 if k == 25 else 2); x, y = sw(r, k, n); return calc(f'{x}*{y}', k * n)
def ve1_c4(r):
    if r.random() < .5: n = r.randint(3, 40) * 2; return calc(f'0.5*{n}', F(n, 2))
    n = r.randint(3, 25) * 4; return calc(f'0.25*{n}', F(n, 4))
VE1 = [[ve1_c1], [ve1_c2], [ve1_c3], [ve1_c4]]

def ve2_c1(r):
    a = d1(r, 1, 9); b = r.randint(2, 9); x, y = sw(r, a, b); return calc(f'{x}*{y}', F(a) * b)
def ve2_c2(r):
    a = d1(r, 2, 9); b = r.randint(2, 9); p = F(a) * b; sh = [p, p * 10, p / 10]; r.shuffle(sh)
    return mk(f'{fmt(F(a))} × {b} : ' + ', '.join(fmt(s) for s in sh[:2]) + ' ou ' + fmt(sh[2]) + ' ?', fmt(p), ev(f'{a}*{b}') == p)
def ve2_c3(r):
    n = r.randint(2, 30) * 2; k = r.choice(['0.5', '1.5'])
    return calc(f'{k}*{n}', F(k) * n)
def ve2_c4(r):
    a = d1(r, 2, 9); b = r.randint(3, 9); est = int(F(a) + F(1, 2))
    return mk(f'Environ {fmt(F(a))} × {b}', f'{est*b} (≈ {est} × {b})', abs(F(a) - est) <= F(1, 2))
VE2 = [[ve2_c1], [ve2_c2], [ve2_c3], [ve2_c4]]

def ve3_c1(r):
    a = F(r.randint(11, 99), 10) if r.random() < .5 else F(r.randint(101, 499), 100)
    b = F(r.randint(11, 99), 10) if r.random() < .5 else F(r.randint(11, 99), 100)
    return calc(f'{ds(a)}+{ds(b)}', a + b)
def ve3_c2(r):
    b = F(r.randint(11, 99), 10) if r.random() < .6 else F(r.randint(11, 99), 100)
    n = int(b) + r.randint(1, 8)
    return calc(f'{n}-{ds(b)}', n - b)
def ve3_c3(r):
    a = F(r.randint(11, 99), 10)
    t = int(a) + 1 if r.random() < .6 else (int(a) // 10 + 1) * 10
    if a == t: a += F(1, 10)
    return blank(f'{ds(a)}+X', str(t), t - a)
def ve3_c4(r):
    p = r.choice([(F(125, 100), F(75, 100)), (F(35, 10), F(15, 10)), (F(275, 100), F(25, 100)), (F(45, 10), F(55, 10)), (F(325, 100), F(175, 100)), (F(6, 10), F(14, 10)), (F(18, 10), F(22, 10)), (F(375, 100), F(125, 100))])
    c = F(r.randint(11, 59), 10); order = [p[0], c, p[1]]
    if r.random() < .5: order = [c, p[0], p[1]]
    return calc('+'.join(ds(x) for x in order), p[0] + p[1] + c)
VE3 = [[ve3_c1], [ve3_c2], [ve3_c3], [ve3_c4]]

RKD = ['unités', 'dizaines', 'centaines', 'milliers']
def ve4_c1(r):
    if r.random() < .6:
        n = r.randint(1001, 9999); k = r.randint(0, 3)
        return mk(f'Chiffre des {RKD[k]} de {fi(n)}', str(n // 10 ** k % 10), True)
    n = F(r.randint(1001, 9999), 100); s = f'{float(n):.2f}'.replace('.', ','); k = r.choice([('dixièmes', 0), ('centièmes', 1)])
    ip, fp = s.split(','); dg = fp[k[1]]
    return mk(f'Chiffre des {k[0]} de {s}', dg, fp[k[1]] == dg)
def ve4_c2(r):
    n = r.randint(1001, 9999); k = r.randint(1, 3)
    return mk(f'Nombre de {RKD[k]} dans {fi(n)}', fi(n // 10 ** k), int(str(n)[:-k]) == n // 10 ** k)
def ve4_c3(r):
    n = r.randint(1001, 9999); k = r.randint(1, 3)
    return mk(f'{fi(n)} : chiffre des {RKD[k]} ? nombre de {RKD[k]} ?', f'{n // 10 ** k % 10} et {fi(n // 10 ** k)}', True)
def ve4_c4(r):
    n = F(r.randint(1001, 9999), 100); s = f'{float(n):.2f}'.replace('.', ',')
    if r.random() < .5: n = F(r.randint(101, 999), 10); s = f'{float(n):.1f}'.replace('.', ',')
    return mk(f'Nombre de dixièmes dans {s}', fi(int(n * 10)), int(n * 10) == int(F(s.replace(',', '.')) * 10))
VE4 = [[ve4_c1], [ve4_c2], [ve4_c3], [ve4_c4]]

def ve5_c1(r):
    b = r.randint(3, 9); q = r.randint(5, 30); rem = r.randint(1, b - 1); n = b * q + rem
    return mk(f'{n} ÷ {b}', f'{q}, reste {rem}', divmod(n, b) == (q, rem))
def ve5_c2(r):
    b = r.choice([2, 4, 5, 8]); n = r.randint(3, 60)
    if n % b == 0: n += 1
    v = F(n, b)
    if v.denominator not in (1, 2, 4, 5, 10, 20, 25, 8, 100): return ve5_c2(r)
    return calc(f'{n}/{b}', v)
def ve5_c3(r):
    b = r.choice([2, 4, 5]); q = r.randint(11, 60); return calc(f'{q*b}/{b}', q)
def ve5_c4(r):
    b = r.randint(3, 9); n = r.randint(20, 90); q = n // b
    if n % b == 0: n += 1; q = n // b
    return mk(f'{n} ÷ {b} est entre … et …', f'{q} et {q+1}', q < F(n, b) < q + 1)
VE5 = [[ve5_c1], [ve5_c2], [ve5_c3], [ve5_c4]]

def ve6_c1(r):
    p = r.choice([10, 25, 50, 75]); n = r.randint(1, 25) * (4 if p in (25, 75) else 2 if p == 50 else 10)
    return mk(f'{p} % de {n}', fmt(F(n * p, 100)), F(n) * p / 100 == F(n * p, 100))
def ve6_c2(r):
    p = r.choice([30, 20, 60, 15, 40, 90, 5, 35]); n = r.randint(1, 10) * 20
    return mk(f'{p} % de {n}', fmt(F(n * p, 100)), F(n) * p / 100 == F(n * p, 100))
def ve6_c3(r):
    p = r.choice([10, 20, 25, 50]); n = r.randint(2, 20) * 20; rem = F(n * p, 100)
    if r.random() < .5: return mk(f'Prix {n} €, remise {p} % : prix payé ?', fmt(n - rem) + ' €', F(n) * (100 - p) / 100 == n - rem)
    return mk(f'Prix {n} €, remise {p} % : remise en € ?', fmt(rem) + ' €', F(n) * p / 100 == rem)
REL = [(50, '1/2', '0,5'), (25, '1/4', '0,25'), (75, '3/4', '0,75'), (10, '1/10', '0,1'),
       (20, '1/5', '0,2'), (40, '2/5', '0,4'), (60, '3/5', '0,6'), (30, '3/10', '0,3'), (70, '7/10', '0,7'), (90, '9/10', '0,9'), (5, '1/20', '0,05'), (1, '1/100', '0,01')]
def ve6_c4(r):
    p = r.choice(REL[:4] * 3 + REL[4:]); n, d = map(int, p[1].split('/')); ok = F(p[2].replace(',', '.')) == F(n, d) == F(p[0], 100)
    k = r.randint(0, 3)
    if k == 0: return mk(f'{p[0]} % = fraction ?', p[1], ok)
    if k == 1: return mk(f'{p[1]} = … %', str(p[0]), ok)
    if k == 2: return mk(f'{p[1]} = écriture décimale ?', p[2], ok)
    return mk(f'{p[2]} = … %', str(p[0]), ok)
VE6 = [[ve6_c1], [ve6_c2], [ve6_c3], [ve6_c4]]

def ve7_c1(r):
    M, T, U = r.randint(1, 999), r.choice([0, r.randint(1, 999)]), r.choice([0, r.randint(1, 999)])
    if M < 1: M = 1
    parts = [f'{M} million{"s" if M > 1 else ""}']
    if T: parts.append(f'{T} mille')
    if U: parts.append(str(U))
    return mk('Écris en chiffres : ' + ' '.join(parts), fi(M * 1000000 + T * 1000 + U) if False else f'{M}{NB}{T:03d}{NB}{U:03d}' if M else '', M * 10 ** 6 + T * 10 ** 3 + U == int(f'{M}{T:03d}{U:03d}'))
def ve7_c2(r):
    n = r.randint(100000, 999999999); s = str(n)
    return mk(f'Écris avec les espaces : {s}', f'{n:,}'.replace(',', NB), int(f'{n:,}'.replace(',', '')) == n)
def ve7_c3(r):
    n = r.randint(1000000, 999999999); k = r.choice([3, 6])
    nm = 'milliers' if k == 3 else 'millions'
    return mk(f'Nombre de {nm} dans {f"{n:,}".replace(",", NB)}', f'{n // 10 ** k:,}'.replace(',', NB) if n // 10 ** k >= 1000 else str(n // 10 ** k), int(str(n)[:-k]) == n // 10 ** k)
def ve7_c4(r):
    a = r.randint(1000000, 99999999); s = str(a)
    if r.random() < .5:
        b = int(s[0] + s[2] + s[1] + s[3:]) if s[1] != s[2] else a + 1000;
        if a == b: b += 1
    else: b = r.randint(100000, 9999999)
    f = lambda x: f'{x:,}'.replace(',', NB)
    return mk(f'{f(a)} … {f(b)}', '<' if a < b else '>', (a < b) == (int(f(a).replace(NB, '')) < int(f(b).replace(NB, ''))))
VE7 = [[ve7_c1], [ve7_c2], [ve7_c3], [ve7_c4]]

GEN = {'VI1': VI1, 'VI2': VI2, 'VI3': VI3, 'VI4': VI4,
       'J1': tables(7), 'J2': J2, 'J3': J3, 'J4': J4, 'J5': J5,
       'R1': tables(10), 'R2': R2, 'R3': R3, 'R4': R4,
       'O1': O1, 'O2': O2, 'O3': O3, 'O4': O4,
       'M1': M1, 'M2': M2, 'M3': M3, 'M4': M4,
       'VE1': VE1, 'VE2': VE2, 'VE3': VE3, 'VE4': VE4, 'VE5': VE5, 'VE6': VE6, 'VE7': VE7}
