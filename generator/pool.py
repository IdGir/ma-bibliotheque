# -*- coding: utf-8 -*-
import random, json
from gens import GEN
def pool(code, ci, seed, want=64, tries=4000, maxlen=None):
    rng = random.Random(f'{code}-{ci}-{seed}'); seen = {}; bad = 0; errs = []
    gl = GEN[code][ci]
    for _ in range(tries):
        g = rng.choice(gl)
        try: d = g(rng)
        except Exception as e: errs.append(repr(e)); continue
        if not d['ok']: bad += 1; continue
        if maxlen and len(d['q']) > maxlen: continue
        if d['q'] not in seen: seen[d['q']] = d['a']
        if len(seen) >= want: break
    return list(seen.items()), bad, errs
if __name__ == '__main__':
    items = json.load(open('items.json', encoding='utf-8'))
    for it in items:
        for ci in range(4):
            p, bad, errs = pool(it['code'], ci, 0)
            flag = ' <<<' if len(p) < 48 or bad or errs else ''
            print(f"{it['code']}.{ci+1} n={len(p)} bad={bad} errs={len(errs)} {errs[:1]} ex: {p[0][0]} => {p[0][1]} | {p[1][0]} => {p[1][1]}{flag}")
