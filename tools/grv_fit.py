# The Grove fit-out plan: from rooms.json (traced rooms, walls, openings) work out wall runs, doorways, door leaves, floors and
# where each piece of furniture stands, and write 3d/js/grv_rooms.js for grvfit.js to build.
import json, math, re, sys
from shapely.geometry import Polygon, Point, box as sbox, LineString
from shapely.ops import unary_union
from shapely import affinity

D = json.load(open('/tmp/gf/rooms.json'))
OUT = sys.argv[1] if len(sys.argv) > 1 else '/home/user/charter-house/3d/js/grv_rooms.js'
src = open('/home/user/charter-house/3d/js/grv_roof.js').read()
LEV = json.loads(re.search(r'GRV_LEVELS = (\[.*?\]);\n', src).group(1))
R = {r['id']: r for r in D['rooms']}
PG = {i: Polygon(r['poly']) for i, r in R.items()}
r3 = lambda x: round(x, 3)

def sub(a, b, t): return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
def seglen(a, b): return math.hypot(b[0] - a[0], b[1] - a[1])

# ---------------------------------------------------------------- segments of each room's edges: wall / opening / outer
SEG = {i: [] for i in R}
for w in D['walls']: SEG[w['room']].append({'k': 'wall', 'a': w['a'], 'b': w['b'], 'n': w['n'], 't': w['t']})
for d in D['doors']: SEG[d['room']].append({'k': d['kind'], 'a': d['a'], 'b': d['b'], 'n': d['n'], 'other': d['other'], 'len': d['len']})
for i, r in R.items():   # what is left of each edge is the outer wall (the shell's)
    pts = r['poly']; n = len(pts)
    for k in range(n):
        a, b = pts[k], pts[(k + 1) % n]; L = seglen(a, b)
        if L < 0.05: continue
        du, dv = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        cov = []
        for s in SEG[i]:
            if s['k'] == 'outer': continue
            pa = ((s['a'][0] - a[0]) * du + (s['a'][1] - a[1]) * dv); pb = ((s['b'][0] - a[0]) * du + (s['b'][1] - a[1]) * dv)
            off = abs(-(s['a'][0] - a[0]) * dv + (s['a'][1] - a[1]) * du)
            if off < 0.03 and max(pa, pb) > 0 and min(pa, pb) < L: cov.append((max(0, min(pa, pb)), min(L, max(pa, pb))))
        cov.sort(); x = 0; free = []
        for c0, c1 in cov:
            if c0 > x + 0.05: free.append((x, c0))
            x = max(x, c1)
        if L > x + 0.05: free.append((x, L))
        nu, nv = dv, -du
        if PG[i].contains(Point((a[0] + b[0]) / 2 + nu * 0.03, (a[1] + b[1]) / 2 + nv * 0.03)): nu, nv = -nu, -nv
        for f0, f1 in free:
            SEG[i].append({'k': 'outer', 'a': sub(a, b, f0 / L), 'b': sub(a, b, f1 / L), 'n': [nu, nv]})

# ---------------------------------------------------------------- doors
LEVP = {f: Polygon(LEV[f + 1]) for f in (0, 1, 2)}
def corridor_side(r, s):
    m = [(s['a'][0] + s['b'][0]) / 2, (s['a'][1] + s['b'][1]) / 2]
    p = Point(m[0] + s['n'][0] * 0.8, m[1] + s['n'][1] * 0.8)
    if not LEVP[r['floor']].contains(p): return False
    return not any(PG[j].contains(p) for j, q in R.items() if q['floor'] == r['floor'])

DOORS, HEADS, ZONES = [], [], {i: [] for i in R}
done = set()
def wall_t(i, s):   # thickness of the wall either side of an opening (same room, collinear)
    best = 0.1
    for w in SEG[i]:
        if w['k'] != 'wall': continue
        for p in (w['a'], w['b']):
            for q in (s['a'], s['b']):
                if seglen(p, q) < 0.06: best = max(best, w['t'])
    return best
for i, r in R.items():
    for s in SEG[i]:
        if s['k'] not in ('open', 'gap'): continue
        L = seglen(s['a'], s['b'])
        if L < 0.55: continue
        o = s.get('other', -1)
        front = s['k'] == 'gap' and corridor_side(r, s) and 0.7 < L < 1.4
        if s['k'] == 'gap' and not front: continue          # a window bay in the thick outer wall, not a doorway
        t = wall_t(i, s)
        if o >= 0 and (min(i, o), max(i, o)) in done: continue
        if L <= 1.35: HEADS.append({'f': r['floor'], 'a': s['a'], 'b': s['b'], 'n': s['n'], 't': t if o < 0 else t})
        if o >= 0: done.add((min(i, o), max(i, o)))
        inn = [-s['n'][0], -s['n'][1]]
        if front:
            DOORS.append({'f': r['floor'], 'plot': r['plot'], 'a': s['a'], 'b': s['b'], 'n': s['n'], 't': t, 'open': 0, 'front': 1})
            zr = i
        elif L <= 1.35 and o >= 0:
            ti, to = r['type'], R[o]['type']
            # the leaf swings into the bedroom or bathroom; a store's door is kept shut
            if ti == 'store' or to == 'store': DOORS.append({'f': r['floor'], 'plot': r['plot'], 'a': s['a'], 'b': s['b'], 'n': s['n'] if ti != 'store' else [-s['n'][0], -s['n'][1]], 't': t, 'open': 0, 'front': 0}); continue
            into = i if ti in ('bed', 'bath') else o if to in ('bed', 'bath') else None
            if into is None: continue
            ss = s if into == i else {'a': s['b'], 'b': s['a'], 'n': [-s['n'][0], -s['n'][1]]}
            DOORS.append({'f': r['floor'], 'plot': r['plot'], 'a': ss['a'], 'b': ss['b'], 'n': ss['n'], 't': t, 'open': 1, 'front': 0})
            zr = into; s = ss; inn = [-ss['n'][0], -ss['n'][1]]
        else: zr = None
        # keep a swing / walk zone clear inside both rooms
        for rid, nn in ((i, [-s['n'][0], -s['n'][1]]), (o, s['n'])):
            if rid is None or rid < 0: continue
            dep = max(0.85, L) if rid == zr else 0.8
            a, b = s['a'], s['b']
            ZONES[rid].append(Polygon([a, b, [b[0] + nn[0] * dep, b[1] + nn[1] * dep], [a[0] + nn[0] * dep, a[1] + nn[1] * dep]]).buffer(0.05))

def exterior(r, sg):   # a run of the old stone outer wall (thick: the scan calls it a wall or a window gap)
    m = Point((sg['a'][0] + sg['b'][0]) / 2, (sg['a'][1] + sg['b'][1]) / 2); lv = LEVP[r['floor']]
    if lv.exterior.distance(m) > 1.0: return False
    return not lv.contains(Point(m.x + sg['n'][0] * 1.1, m.y + sg['n'][1] * 1.1))
# ---------------------------------------------------------------- walls: each segment pushed out by half its thickness
def merged(i):   # join a room's collinear wall pieces with small gaps between them (the plan scan breaks walls at every mark)
    ws = [dict(s) for s in SEG[i] if s['k'] == 'wall']
    out = []
    while ws:
        a = ws.pop(0); changed = True
        while changed:
            changed = False
            L = seglen(a['a'], a['b']); du, dv = (a['b'][0] - a['a'][0]) / L, (a['b'][1] - a['a'][1]) / L
            for b in ws:
                if b['n'][0] * a['n'][0] + b['n'][1] * a['n'][1] < 0.995: continue
                if any(abs(-(p[0] - a['a'][0]) * dv + (p[1] - a['a'][1]) * du) > 0.03 for p in (b['a'], b['b'])): continue
                ta = [((p[0] - a['a'][0]) * du + (p[1] - a['a'][1]) * dv) for p in (b['a'], b['b'])]
                if min(ta) > L + 0.25 or max(ta) < -0.25: continue
                lo, hi = min(0, *ta), max(L, *ta)
                # no joining across a doorway of this room
                if any(o['k'] in ('open', 'gap') and seglen(o['a'], o['b']) > 0.5 and abs(-(((o['a'][0] + o['b'][0]) / 2) - a['a'][0]) * dv + (((o['a'][1] + o['b'][1]) / 2) - a['a'][1]) * du) < 0.03 and lo < (((o['a'][0] + o['b'][0]) / 2 - a['a'][0]) * du + ((o['a'][1] + o['b'][1]) / 2 - a['a'][1]) * dv) < hi and not (0 <= (((o['a'][0] + o['b'][0]) / 2 - a['a'][0]) * du + ((o['a'][1] + o['b'][1]) / 2 - a['a'][1]) * dv) <= L) and not (min(ta) <= (((o['a'][0] + o['b'][0]) / 2 - a['a'][0]) * du + ((o['a'][1] + o['b'][1]) / 2 - a['a'][1]) * dv) <= max(ta)) for o in SEG[i]): continue
                a = {'k': 'wall', 'a': [a['a'][0] + du * lo, a['a'][1] + dv * lo], 'b': [a['a'][0] + du * hi, a['a'][1] + dv * hi], 'n': a['n'], 't': max(a['t'], b['t']) if min(a['t'], b['t']) > 0.2 or abs(a['t'] - b['t']) < 0.15 else (a['t'] if seglen(a['a'], a['b']) >= seglen(b['a'], b['b']) else b['t'])}
                ws.remove(b); changed = True; break
        out.append(a)
    return [w for w in out if seglen(w['a'], w['b']) > 0.12]
WALLS = []
for i, r in R.items():
    verts = r['poly']
    for s in merged(i):
        if exterior(r, s): continue
        a, b = s['a'], s['b']; L = seglen(a, b)
        if L < 0.04: continue
        du, dv = (b[0] - a[0]) / L, (b[1] - a[1]) / L
        ext = lambda p: any(seglen(p, v) < 0.03 for v in verts)
        ea = s['t'] if ext(a) else 0; eb = s['t'] if ext(b) else 0
        a2 = [a[0] - du * ea, a[1] - dv * ea]; b2 = [b[0] + du * eb, b[1] + dv * eb]
        WALLS.append({'f': r['floor'], 'plot': r['plot'], 'room': i, 'a': [r3(a2[0]), r3(a2[1])], 'b': [r3(b2[0]), r3(b2[1])], 'n': [r3(s['n'][0]), r3(s['n'][1])], 't': r3(s['t'])})

# ---------------------------------------------------------------- furniture
INNER = {f: LEVP[f].buffer(-0.58, join_style=2) for f in (0, 1, 2)}
for i, r in R.items():
    g = PG[i].intersection(INNER[r['floor']])
    if g.geom_type == 'MultiPolygon': g = max(g.geoms, key=lambda q: q.area)
    if g.area > 0.5: PG[i] = g
# the edges a piece can stand against: the partitions, and the stone's inner face (the clipped room's edges along it)
SEGP = {}
for i, r in R.items():
    out = [x for x in SEG[i] if x['k'] in ('wall',) and not exterior(r, x)]
    pts = list(PG[i].exterior.coords)[:-1]; n = len(pts)
    for k in range(n):
        a, b = list(pts[k]), list(pts[(k + 1) % n]); L = seglen(a, b)
        if L < 0.3: continue
        m = Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        if INNER[r['floor']].exterior.distance(m) > 0.03 and not any(x['k'] == 'outer' and LineString([x['a'], x['b']]).distance(m) < 0.03 for x in SEG[i]): continue
        du, dv = (b[0] - a[0]) / L, (b[1] - a[1]) / L; nu, nv = dv, -du
        if PG[i].contains(Point(m.x + nu * 0.03, m.y + nv * 0.03)): nu, nv = -nu, -nv
        out.append({'k': 'outer', 'a': a, 'b': b, 'n': [nu, nv]})
    SEGP[i] = out
def rect(c, f, w, d):   # footprint centred at c, front (fx, fz) = f, width w across, depth d along f
    fx, fz = f; px, pz = -fz, fx
    return Polygon([[c[0] + px * w / 2 + fx * d / 2, c[1] + pz * w / 2 + fz * d / 2], [c[0] - px * w / 2 + fx * d / 2, c[1] - pz * w / 2 + fz * d / 2],
                    [c[0] - px * w / 2 - fx * d / 2, c[1] - pz * w / 2 - fz * d / 2], [c[0] + px * w / 2 - fx * d / 2, c[1] + pz * w / 2 - fz * d / 2]])

def backed(i, w, d, clear=0.6, kinds=('wall', 'outer'), prefer='wall', at=None, obst=None, extra=0.0, side=0.0):
    """best spot with its back against an edge segment: (centre, front, score)"""
    pg = PG[i]; best = None
    for s in SEGP[i]:
        if s['k'] not in kinds: continue
        a, b = s['a'], s['b']; L = seglen(a, b)
        if L < w - 0.05: continue
        du, dv = (b[0] - a[0]) / L, (b[1] - a[1]) / L; f = [-s['n'][0], -s['n'][1]]
        n = max(1, int((L - w) / 0.1) + 1)
        for k in range(n + 1):
            x = w / 2 + (L - w) * k / n if L > w else L / 2
            c = [a[0] + du * x + f[0] * (d / 2 + 0.02), a[1] + dv * x + f[1] * (d / 2 + 0.02)]
            fp = rect(c, f, w + 2 * side, d)
            if fp.difference(pg).area > 0.01: continue
            if any(fp.intersects(z) for z in ZONES[i]) or any(fp.intersects(z) for z in (obst or [])): continue
            fr = rect([c[0] + f[0] * (d / 2 + clear / 2), c[1] + f[1] * (d / 2 + clear / 2)], f, w * 0.8, clear)
            if fr.difference(pg).area > 0.05 * clear * w or any(fr.intersects(z) for z in (obst or [])): continue
            sc = (2 if s['k'] == prefer else 0) - abs(x - L / 2) / max(L, 1) * (0.5 if at is None else 0) + (at(c, f) if at else 0)
            if best is None or sc > best[2]: best = (c, f, sc, s)
    return best

def free_spot(i, w, d, obst, f=None):   # free-standing (dining table): the most open spot
    pg = PG[i]; minx, miny, maxx, maxy = pg.bounds; best = None
    ob = unary_union(obst + ZONES[i]) if (obst or ZONES[i]) else None
    fs = [f] if f else [[1, 0], [0, 1]]
    for ff in fs:
        x = minx
        while x <= maxx:
            y = miny
            while y <= maxy:
                fp = rect([x, y], ff, w, d)
                if fp.difference(pg.buffer(-0.25)).area < 1e-4 and (ob is None or not fp.buffer(0.25).intersects(ob)):
                    sc = pg.exterior.distance(Point(x, y)) + (ob.distance(Point(x, y)) * 0.3 if ob is not None else 0)
                    if best is None or sc > best[2]: best = ([x, y], ff, sc)
                y += 0.1
            x += 0.1
    return best

ITEMS = []
def item(i, t, c, f, **o):
    ITEMS.append({'t': t, 'f': R[i]['floor'], 'plot': R[i]['plot'], 'room': i, 'u': r3(c[0]), 'v': r3(c[1]), 'fx': r3(f[0]), 'fz': r3(f[1]), **o})

FEAT = {}
seen = {}
for i, r in sorted(R.items()):
    t, A, obst = r['type'], r['area'], []
    if t == 'bed':
        nb = seen.setdefault(('bed', r['plot']), [0]); nb[0] += 1
        placed = None
        for w, sidew in ((1.5, 0.52), (1.35, 0.5), (1.35, 0), (1.2, 0), (0.9, 0)):
            if w > 1.2 and A < 7.5: continue
            b = backed(i, w, 2.12, 0.55, side=sidew, prefer='wall')
            if b: placed = (b, w, sidew); break
        if placed:
            (c, f, sc, s), w, sidew = placed
            item(i, 'bed', c, f, w=w, sides=1 if sidew else 0, main=1 if nb[0] == 1 else 0)
            obst.append(rect(c, f, w + 2 * sidew + 0.1, 2.2))
            # the wall behind the bed in brick (main bedroom) or sage (second), as Charter House
            if s['k'] == 'wall': FEAT.setdefault(i, []).append({'a': s['a'], 'b': s['b'], 'n': s['n'], 'm': 'brickW' if nb[0] == 1 else 'sageW', 'f': r['floor']})
            wb = None
            for L in (1.8, 1.5, 1.2, 1.0):
                wb = backed(i, L, 0.6, 0.7, kinds=('wall',), obst=obst)
                if wb: item(i, 'wardrobe', wb[0], wb[1], len=L); obst.append(rect(wb[0], wb[1], L, 0.6)); break
    elif t == 'bath':
        b = None
        if A >= 3.6:
            b = backed(i, 1.7, 0.75, 0.5, kinds=('wall', 'outer'), at=lambda c, f: 0)
            if b: item(i, 'bath', b[0], b[1], len=1.7); obst.append(rect(b[0], b[1], 1.7, 0.75))
        if not b:
            for tw, td in ((1.2, 0.8), (0.9, 0.9), (0.8, 0.8)):
                b = backed(i, tw, td, 0.4, kinds=('wall', 'outer'))
                if b: item(i, 'shower', b[0], b[1], w=tw, d=td); obst.append(rect(b[0], b[1], tw, td)); break
        v = backed(i, 0.6, 0.45, 0.55, kinds=('wall', 'outer'), obst=obst)
        if v: item(i, 'basin', v[0], v[1]); obst.append(rect(v[0], v[1], 0.6, 0.45))
        wc = backed(i, 0.42, 0.6, 0.5, kinds=('wall', 'outer'), obst=obst)
        if wc: item(i, 'wc', wc[0], wc[1]); obst.append(rect(wc[0], wc[1], 0.42, 0.6))
    elif t in ('lkd', 'kd', 'lounge'):
        if t != 'lounge':
            k = None
            for L in (3.6, 3.0, 2.4, 1.8):
                k = backed(i, L, 0.62, 1.05, kinds=('wall',))
                if k: item(i, 'kitchen', k[0], k[1], len=L, wall=1); break
            if not k:
                for L in (3.0, 2.4, 1.8):
                    k = backed(i, L, 0.62, 1.05, kinds=('outer',))
                    if k: item(i, 'kitchen', k[0], k[1], len=L, wall=0); break
            if k: obst.append(rect(k[0], k[1], L, 0.62)); kc = k[0]
        if t != 'kd' or A > 14:
            far = (lambda c, f: math.hypot(c[0] - kc[0], c[1] - kc[1]) * 0.4) if t != 'lounge' and k else None
            for L in (2.2, 1.9, 1.6):
                sf = backed(i, L, 0.95, 1.2, obst=obst, at=far)
                if sf:
                    c, f = sf[0], sf[1]
                    item(i, 'sofa', c, f, len=L)
                    tc = [c[0] + f[0] * (0.48 + 0.45 + 0.38), c[1] + f[1] * (0.48 + 0.45 + 0.38)]
                    item(i, 'coffee', tc, f)
                    rc = [c[0] + f[0] * (0.48 + 0.75), c[1] + f[1] * (0.48 + 0.75)]
                    item(i, 'rug', rc, f, w=round(L + 0.5, 2), d=1.75)
                    obst.append(rect(c, f, L, 0.95)); obst.append(rect(tc, f, 0.85, 0.85))
                    # TV bench facing the sofa if there is a wall opposite
                    break
        tbl = free_spot(i, 1.3, 2.0, obst) if A > 17 or t == 'kd' else None
        if tbl:
            item(i, 'dining', tbl[0], tbl[1], seats=4); obst.append(rect(tbl[0], tbl[1], 1.3, 2.0))
        elif A > 12:
            tbl = free_spot(i, 1.0, 1.7, obst)
            if tbl: item(i, 'dining', tbl[0], tbl[1], seats=2); obst.append(rect(tbl[0], tbl[1], 1.0, 1.7))
        p = backed(i, 0.5, 0.5, 0.2, obst=obst, at=lambda c, f: -2)
        if p: item(i, 'plant', p[0], p[1], big=1)

# floors: each room's polygon run out under its walls
FLOORS = []
for i, r in R.items():
    g = PG[i].buffer(0.12, join_style=2).intersection(LEVP[r['floor']].buffer(-0.05, join_style=2))
    if g.geom_type == 'MultiPolygon': g = max(g.geoms, key=lambda q: q.area)
    FLOORS.append({'f': r['floor'], 'plot': r['plot'], 'room': i, 'type': r['type'], 'poly': [[r3(x), r3(y)] for x, y in list(g.exterior.coords)[:-1]],
                   'ceil': [[r3(x), r3(y)] for x, y in list(Polygon(r['poly']).buffer(0.32, join_style=2).exterior.coords)[:-1]]})

UNITS = {}
for plot in range(1, 18):
    g = unary_union([Polygon(r['poly']).buffer(0.3, join_style=2) for r in R.values() if r['plot'] == plot]).buffer(-0.2, join_style=2)
    if g.geom_type == 'MultiPolygon': g = max(g.geoms, key=lambda q: q.area)
    g = g.simplify(0.05)
    u0, v0, u1, v1 = g.bounds
    UNITS[plot] = {'poly': [[r3(x), r3(y)] for x, y in list(g.exterior.coords)[:-1]], 'fp': [r3(u0), r3(-v1), r3(u1), r3(-v0)]}
# ---------------------------------------------------------------- walls as clean outlines: every partition of a floor unioned, small
# breaks closed, doorways cut back out, stubs dropped, and nothing standing inside a room
from shapely.geometry import MultiPolygon
def wrect(a, b, n, o0, o1, ext=0.0):
    L = seglen(a, b); du, dv = (b[0] - a[0]) / L, (b[1] - a[1]) / L
    a2 = [a[0] - du * ext, a[1] - dv * ext]; b2 = [b[0] + du * ext, b[1] + dv * ext]
    return Polygon([[a2[0] + n[0] * o0, a2[1] + n[1] * o0], [b2[0] + n[0] * o0, b2[1] + n[1] * o0], [b2[0] + n[0] * o1, b2[1] + n[1] * o1], [a2[0] + n[0] * o1, a2[1] + n[1] * o1]])
CUTS = {f: [] for f in (0, 1, 2)}
for i, r in R.items():
    for sg in SEG[i]:
        if sg['k'] in ('open', 'gap') and seglen(sg['a'], sg['b']) >= 0.55 and not exterior(r, sg):
            if sg['k'] == 'gap' and not corridor_side(r, sg): continue
            CUTS[r['floor']].append(wrect(sg['a'], sg['b'], sg['n'], -0.03, 0.5))
WPOLY = []
for f in (0, 1, 2):
    rooms_in = unary_union([Polygon(q['poly']).buffer(-0.12) for q in R.values() if q['floor'] == f])
    g = unary_union([wrect(w['a'], w['b'], w['n'], 0, w['t']) for w in WALLS if w['f'] == f])
    g = g.buffer(0.1, join_style=2).buffer(-0.1, join_style=2)
    g = g.difference(unary_union(CUTS[f])).difference(rooms_in).intersection(INNER[f].buffer(0.02))
    parts = list(g.geoms) if hasattr(g, 'geoms') else [g]
    for q in parts:
        if q.geom_type != 'Polygon' or q.area < 0.06: continue
        mrr = q.minimum_rotated_rectangle; xs = list(mrr.exterior.coords)
        if max(seglen(xs[0], xs[1]), seglen(xs[1], xs[2])) < 0.3: continue
        q = q.simplify(0.01); sk = q.buffer(0.012, join_style=2)
        if sk.geom_type != 'Polygon': sk = max(sk.geoms, key=lambda z: z.area)
        WPOLY.append({'f': f, 'p': [[r3(x), r3(y)] for x, y in list(q.exterior.coords)[:-1]], 'h': [[[r3(x), r3(y)] for x, y in list(h.coords)[:-1]] for h in q.interiors],
                      'sk': [[r3(x), r3(y)] for x, y in list(sk.exterior.coords)[:-1]], 'skh': [[[r3(x), r3(y)] for x, y in list(h.coords)[:-1]] for h in sk.interiors]})
# the shell's inside face, all round each floor: lined in plaster (rooms traced short of it left bare stone showing)
SHELL = []
for f in (0, 1, 2):
    ip = LEVP[f].buffer(-0.56, join_style=2)
    for poly in (ip.geoms if hasattr(ip, 'geoms') else [ip]):
        for ring in [poly.exterior] + list(poly.interiors):
            pts = list(ring.coords)[:-1]
            for k in range(len(pts)):
                a, b = pts[k], pts[(k + 1) % len(pts)]; L = seglen(a, b)
                if L < 0.05: continue
                du, dv = (b[0] - a[0]) / L, (b[1] - a[1]) / L; nu, nv = dv, -du
                if poly.contains(Point((a[0] + b[0]) / 2 + nu * 0.05, (a[1] + b[1]) / 2 + nv * 0.05)): nu, nv = -nu, -nv
                SHELL.append({'f': f, 'plot': 0, 'a': [r3(a[0]), r3(a[1])], 'b': [r3(b[0]), r3(b[1])], 'n': [r3(nu), r3(nv)]})
def rnd(o):
    if isinstance(o, float): return r3(o)
    if isinstance(o, list): return [rnd(x) for x in o]
    if isinstance(o, dict): return {k: rnd(v) for k, v in o.items()}
    return o
feat = [dict(x) for v in FEAT.values() for x in v]
def snap(r, sg):   # the lining on the stone's inner face (0.55 in from the outer face), not inside the stone
    m = Point((sg['a'][0] + sg['b'][0]) / 2, (sg['a'][1] + sg['b'][1]) / 2); dd = LEVP[r['floor']].exterior.distance(m)
    k = max(0.0, 0.58 - dd); nn = sg['n']
    return [[r3(sg['a'][0] - nn[0] * k), r3(sg['a'][1] - nn[1] * k)], [r3(sg['b'][0] - nn[0] * k), r3(sg['b'][1] - nn[1] * k)]]
OUTER = []
for i in R:
    for sg in SEG[i]:
        if (sg['k'] == 'outer' or exterior(R[i], sg)) and seglen(sg['a'], sg['b']) > 0.1:
            a, b = snap(R[i], sg); OUTER.append({'f': R[i]['floor'], 'plot': R[i]['plot'], 'a': a, 'b': b, 'n': [r3(x) for x in sg['n']]})
js = ('// The Grove flats, generated by tools/grv_fit.py from the rooms traced off the GA plans (P101G, P201G, P301G).\n'
      '// Plan frame (u, v); f = floor index (0 = first floor). Do not edit by hand.\n'
      f'export const GRV_FIT = {json.dumps(rnd({"walls": WALLS, "heads": HEADS, "doors": DOORS, "floors": FLOORS, "items": ITEMS, "feature": feat, "outer": OUTER, "units": UNITS, "wpoly": WPOLY, "shell": SHELL}), separators=(",", ":"))};\n')
open(OUT, 'w').write(js)
from collections import Counter
print(len(WALLS), 'walls', len(HEADS), 'heads', len(DOORS), 'doors', Counter(d['front'] for d in DOORS), len(ITEMS), 'items', Counter(x['t'] for x in ITEMS), len(js) // 1024, 'KB')
for i, r in R.items():
    ts = [x['t'] for x in ITEMS if x['room'] == i]
    if r['type'] in ('bed', 'bath', 'lkd', 'kd', 'lounge') and len(ts) < 2: print('thin', r['plot'], r['type'], r['area'], ts)
