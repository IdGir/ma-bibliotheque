# -*- coding: utf-8 -*-
"""Générateurs CP et CE1 (ceintures blanche, bleue, rose) alignés avec gens.py."""
from gens import calc, blank, mk, sw, fi


# ---------------------------------------------------------------- BLANCHE (CP)
# B1 : Le complément à 10
def b1_c1(r):
    a = r.randint(1, 9)
    return blank(f'{a}+X', '10', 10 - a) if r.random() < .6 else blank(f'X+{a}', '10', 10 - a)


def b1_c2(r):
    a = r.randint(1, 9)
    return mk(f'Quel nombre avec {a} donne 10 ?', str(10 - a), a + (10 - a) == 10)


def b1_c3(r):
    a = r.randint(1, 9)
    return calc(f'10-{a}', 10 - a)


def b1_c4(r):
    a = r.randint(1, 9) * 10
    return blank(f'{a}+X', '100', 100 - a) if r.random() < .5 else calc(f'100-{a}', 100 - a)


B1 = [[b1_c1], [b1_c2], [b1_c3], [b1_c4]]


# B2 : Addition et soustraction jusqu'à 10
def b2_c1(r):
    a = r.randint(1, 8)
    b = r.randint(1, 10 - a)
    x, y = sw(r, a, b)
    return calc(f'{x}+{y}', a + b)


def b2_c2(r):
    a = r.randint(4, 7)
    b = r.randint(1, min(3, 10 - a))
    x, y = sw(r, a, b)
    return calc(f'{x}+{y}', a + b)


def b2_c3(r):
    tot = r.randint(4, 10)
    a = r.randint(1, tot - 1)
    return blank(f'{a}+X', str(tot), tot - a) if r.random() < .5 else blank(f'X+{a}', str(tot), tot - a)


def b2_c4(r):
    while True:
        a, b, c = r.randint(1, 5), r.randint(1, 5), r.randint(1, 4)
        if a + b + c <= 10:
            return calc(f'{a}+{b}+{c}', a + b + c)


B2 = [[b2_c1], [b2_c2], [b2_c3], [b2_c4]]


# B3 : Dizaines et unités
def b3_c1(r):
    d, u = r.randint(1, 9), r.randint(1, 9)
    n = d * 10 + u
    if r.random() < .5:
        return blank(f'{d * 10}+X', str(n), u)
    return blank(f'X+{u}', str(n), d * 10)


def b3_c2(r):
    d, u = r.randint(1, 9), r.randint(0, 9)
    n = d * 10 + u
    return mk(f'{d} dizaines et {u} unités = …', str(n), d * 10 + u == n)


def b3_c3(r):
    d, u = r.randint(1, 9), r.randint(0, 9)
    n = d * 10 + u
    if r.random() < .5:
        return mk(f'Chiffre des dizaines de {n}', str(d), n // 10 == d)
    return mk(f'Chiffre des unités de {n}', str(u), n % 10 == u)


def b3_c4(r):
    n = r.randint(19, 98)
    if r.random() < .5:
        return mk(f'Nombre juste après {n}', str(n + 1), True)
    return mk(f'Nombre juste avant {n}', str(n - 1), True)


B3 = [[b3_c1], [b3_c2], [b3_c3], [b3_c4]]


# B4 : Comparer et ranger des nombres jusqu'à 100
def b4_c1(r):
    a = r.randint(12, 98)
    b = r.randint(12, 98)
    while a == b:
        b = r.randint(12, 98)
    return mk(f'{a} … {b}', '<' if a < b else '>', True)


def b4_c2(r):
    a = r.randint(11, 98)
    b = r.randint(11, 98)
    while a == b:
        b = r.randint(11, 98)
    if r.random() < .5:
        return mk(f'Le plus grand : {a} ou {b}', str(max(a, b)), True)
    return mk(f'Le plus petit : {a} ou {b}', str(min(a, b)), True)


def b4_c3(r):
    d = r.randint(1, 8) * 10
    n = d + r.randint(1, 9)
    return mk(f'{n} est entre {d} et …', str(d + 10), d < n < d + 10)


def b4_c4(r):
    n = r.randint(15, 95)
    return mk(f'{n} · {n+1} · … · {n+3}', str(n + 2), True)


B4 = [[b4_c1], [b4_c2], [b4_c3], [b4_c4]]


# ---------------------------------------------------------------- BLEUE (CP)
# BL1 : Franchir la dizaine
def bl1_c1(r):
    u = r.randint(1, 9)
    x, y = sw(r, 10, u)
    return calc(f'{x}+{y}', 10 + u)


def bl1_c2(r):
    a = r.randint(6, 9)
    b = r.randint(11 - a, 9)
    need = 10 - a
    rest = b - need
    return mk(f'{a} + {b} = {a} + {need} + …', str(rest), a + need + rest == a + b)


def bl1_c3(r):
    a = r.randint(4, 10)
    if r.random() < .5:
        return calc(f'{a}+{a}', 2 * a)
    b = a + 1 if a < 10 else a - 1
    x, y = sw(r, a, b)
    return calc(f'{x}+{y}', a + b)


def bl1_c4(r):
    while True:
        a, b = r.randint(4, 9), r.randint(3, 9)
        if 11 <= a + b <= 18:
            return calc(f'{a}+{b}', a + b)


BL1 = [[bl1_c1], [bl1_c2], [bl1_c3], [bl1_c4]]


# BL2 : Le double et la moitié
def bl2_c1(r):
    a = r.randint(2, 10)
    return mk(f'Double de {a}', str(2 * a), a + a == 2 * a)


def bl2_c2(r):
    a = r.randint(2, 10)
    return mk(f'Moitié de {2 * a}', str(a), a * 2 == 2 * a)


def bl2_c3(r):
    a = r.randint(2, 10)
    return blank('X+X', str(2 * a), a) if r.random() < .4 else mk(f'Double de {a}', str(2 * a), True)


def bl2_c4(r):
    a = r.randint(2, 10)
    return calc(f'{2 * a}/2', a)


BL2 = [[bl2_c1], [bl2_c2], [bl2_c3], [bl2_c4]]


# BL3 : Soustraire jusqu'à 20
def bl3_c1(r):
    a = r.randint(13, 19)
    b = r.randint(1, min(3, a - 10))
    return calc(f'{a}-{b}', a - b)


def bl3_c2(r):
    a = r.randint(11, 19)
    return calc(f'{a}-10', a - 10)


def bl3_c3(r):
    b = r.randint(7, 15)
    d = r.randint(1, 4)
    return calc(f'{b + d}-{b}', d)


def bl3_c4(r):
    while True:
        a = r.randint(11, 18)
        b = r.randint(3, 9)
        if a - b < 10 and a - b >= 2:
            return calc(f'{a}-{b}', a - b)


BL3 = [[bl3_c1], [bl3_c2], [bl3_c3], [bl3_c4]]


# ---------------------------------------------------------------- ROSE (CE1)
# RO1 : Avancer de 2, 5 et 10
def ro1_c1(r):
    step = r.choice([2, 5, 10])
    start = r.randint(2, 30) * (1 if step == 2 else 5 if step == 5 else 10) // (1 if step == 2 else 1)
    if step == 2:
        start = r.randint(4, 60)
    elif step == 5:
        start = r.randint(1, 14) * 5
    else:
        start = r.randint(1, 6) * 10
    return mk(f'{start} · {start + step} · {start + 2 * step} · …', str(start + 3 * step), True)


def ro1_c2(r):
    step = r.choice([2, 5, 10])
    if step == 2:
        start = r.randint(12, 70)
    elif step == 5:
        start = r.randint(5, 18) * 5
    else:
        start = r.randint(4, 9) * 10
    return mk(f'{start} · {start - step} · {start - 2 * step} · …', str(start - 3 * step), True)


def ro1_c3(r):
    step = r.choice([2, 5, 10])
    if step == 2:
        start = r.randint(4, 60)
    elif step == 5:
        start = r.randint(1, 14) * 5
    else:
        start = r.randint(1, 6) * 10
    return mk(f'{start} · {start + step} · … · {start + 3 * step}', str(start + 2 * step), True)


def ro1_c4(r):
    step = r.choice([2, 5, 10])
    start = r.randint(4, 50)
    return mk(f'De combien avance {start} · {start + step} · {start + 2 * step} ?', str(step), True)


RO1 = [[ro1_c1], [ro1_c2], [ro1_c3], [ro1_c4]]


# RO2 : Le complément à 100
def ro2_c1(r):
    a = r.randint(1, 9) * 10
    return blank(f'{a}+X', '100', 100 - a)


def ro2_c2(r):
    a = r.randint(11, 89)
    while a % 10 == 0:
        a = r.randint(11, 89)
    return blank(f'{a}+X', '100', 100 - a) if r.random() < .6 else calc(f'100-{a}', 100 - a)


def ro2_c3(r):
    d = r.randint(1, 8) * 10
    u = r.randint(1, 9)
    n = d + u
    return blank(f'{n}+X', str(d + 10), 10 - u)


def ro2_c4(r):
    p = r.randint(15, 89)
    return mk(f'100 € − {p} €', str(100 - p), 100 - p >= 0)


RO2 = [[ro2_c1], [ro2_c2], [ro2_c3], [ro2_c4]]


# RO3 : Double, moitié et quart
def ro3_c1(r):
    a = r.randint(11, 49)
    return mk(f'Double de {a}', str(2 * a), a + a == 2 * a)


def ro3_c2(r):
    a = r.randint(11, 49)
    return mk(f'Moitié de {2 * a}', str(a), a * 2 == 2 * a)


def ro3_c3(r):
    a = r.randint(2, 9) * 10
    if r.random() < .5:
        return mk(f'Double de {a}', str(2 * a), True)
    return mk(f'Moitié de {2 * a}', str(a), True)


def ro3_c4(r):
    q = r.randint(2, 20)
    return mk(f'Quart de {4 * q}', str(q), 4 * q // 4 == q)


RO3 = [[ro3_c1], [ro3_c2], [ro3_c3], [ro3_c4]]


GEN_CP_CE1 = {
    'B1': B1, 'B2': B2, 'B3': B3, 'B4': B4,
    'BL1': BL1, 'BL2': BL2, 'BL3': BL3,
    'RO1': RO1, 'RO2': RO2, 'RO3': RO3,
}
