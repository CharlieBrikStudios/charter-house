# The Grove's shell floor by floor, from the approved GA plans (P101G first, P201G second, P301G third floor; 16 Dec):
# the upper floors are not one block. The rear-left wing (Units 5/11) and the middle (Units 6/12 living rooms) are two
# storeys over the shops; the third floor has only Unit 16's front rooms, Unit 17 over the old light well, the stair core
# and the Spring Gardens wing. Writes 3d/js/grv_roof.js: GRV_LEVELS (outline per floor, plan u/v) and GRV_ROOFS (one
# distance-field slate roof per roof area: the main hipped roof over the third floor and lean-to roofs over the lower wings,
# sloping up to the wall they meet), plus GRV_FLATS (lead flat roofs over the shops' rear).
import json, sys, numpy as np
from shapely.geometry import Polygon, Point, LineString, MultiPolygon
from shapely.ops import unary_union
from scipy.spatial import Delaunay
FRONT = [[26.5, 0.0], [23.4, -0.7], [19.9, -1.5], [16.3, -2.0], [13.4, -2.4], [10.0, -2.6], [6.5, -2.4], [2.9, -2.1], [-0.4, -1.2], [-2.9, 0.0], [-4.4, 1.1], [-5.4, 3.2], [-5.3, 6.2]]
SPRING = [[-5.3, 6.2], [-7.7, 10.8], [-9.0, 14.2], [-10.0, 16.8]]
REAR = [[-10.0, 16.8], [8.3, 16.8], [8.3, 9.5], [15.0, 9.5], [15.0, 16.8], [24.0, 16.8]]
# plan px (First Floor GA, 32.7 px/m) -> u, v: u = 26.5 - (x - 375) / 32.7, v = (650 - y) / 32.7
FRONTUP = [[26.5, 0.15], [-1.0, 0.4], [-2.9, 2.75]]
WING = [[-6.99, 12.78], [3.56, 16.36], [5.31, 11.68], [9.8, 12.5]]
L0 = FRONTUP + WING + [[16.68, 12.54], [16.38, 14.62], [18.64, 14.62], [18.64, 17.0], [26.5, 17.0]]
L1 = FRONTUP + WING + [[16.68, 12.54], [16.38, 14.62], [21.79, 14.71], [21.79, 17.0], [26.5, 17.0]]
L2 = FRONTUP + WING + [[16.6, 12.54], [17.33, 7.19], [21.39, 7.19], [21.39, 9.97], [26.5, 9.97]]
def smooth(p, n=2):   # as grvbuild.js: the shops' front is drawn on the smoothed curve
    for _ in range(n):
        q = [p[0]]
        for a, b in zip(p, p[1:]): q += [[a[0]*.75+b[0]*.25, a[1]*.75+b[1]*.25], [a[0]*.25+b[0]*.75, a[1]*.25+b[1]*.75]]
        q.append(p[-1]); p = q
    return p
GF = unary_union([Polygon(smooth(FRONT) + SPRING[1:] + REAR[1:]), Polygon(L0)]).buffer(0)
GF = Polygon([(round(x, 3), round(y, 3)) for x, y in GF.exterior.coords]).simplify(0.01)
GFo = [list(map(lambda c: round(c, 3), p)) for p in list(GF.exterior.coords)[:-1]]
EAVES, T, OVER = 7.7, 0.47, 0.35
FH = 2.7
def ring(p):
    return p if Polygon(p).exterior.is_ccw else p[::-1]
def roof(poly, party_test, eaves, pitch, cap, over=OVER, step=0.35):
    O = [list(c) for c in list(poly.exterior.coords)[:-1]]
    edges = [(O[i], O[(i + 1) % len(O)]) for i in range(len(O))]
    party = [k for k, (a, b) in enumerate(edges) if party_test(a, b)]
    sl = [k for k in range(len(edges)) if k not in party]
    def near(u, v):
        best = (1e9, -1)
        for k in sl:
            (ax, az), (bx, bz) = edges[k]; dx, dz = bx-ax, bz-az; L2 = dx*dx+dz*dz
            t = max(0, min(1, ((u-ax)*dx+(v-az)*dz)/L2)); d = np.hypot(u-ax-t*dx, v-az-t*dz)
            if d < best[0]: best = (d, k)
        s = 1 if poly.buffer(0.03, join_style=2).contains(Point(u, v)) else -1   # on a wall it meets counts as inside (16 Dec fix: roofs dipped down along the walls they meet, into Unit 5)
        return best[0]*s, best[1]
    grow = poly.buffer(over, join_style=2)
    for k in party:   # no overhang over a wall it meets: cut back to that wall line
        (a, b) = edges[k]; dx, dz = b[0]-a[0], b[1]-a[1]; L = np.hypot(dx, dz); nx, nz = dz/L, -dx/L
        m = ((a[0]+b[0])/2, (a[1]+b[1])/2)
        if poly.contains(Point(m[0]+nx*0.05, m[1]+nz*0.05)) is False and poly.contains(Point(m[0]-nx*0.05, m[1]-nz*0.05)): nx, nz = -nx, -nz
        if not poly.contains(Point(m[0]+nx*0.05, m[1]+nz*0.05)): nx, nz = -nx, -nz
        half = Polygon([(a[0]-dx*3-nx*0.001, a[1]-dz*3-nz*0.001), (b[0]+dx*3-nx*0.001, b[1]+dz*3-nz*0.001), (b[0]+dx*3+nx*80, b[1]+dz*3+nz*80), (a[0]-dx*3+nx*80, a[1]-dz*3+nz*80)])
        grow = grow.difference(Polygon([(a[0]-dx*0.02-nx*3, a[1]-dz*0.02-nz*3), (b[0]+dx*0.02-nx*3, b[1]+dz*0.02-nz*3), (b[0]+dx*0.02-nx*0.001, b[1]+dz*0.02-nz*0.001), (a[0]-dx*0.02-nx*0.001, a[1]-dz*0.02-nz*0.001)]))
    if isinstance(grow, MultiPolygon): grow = max(grow.geoms, key=lambda g: g.area)
    pts = []
    rl = LineString(list(grow.exterior.coords)); n = max(8, int(rl.length / 0.25))
    for i in range(n): p = rl.interpolate(i * rl.length / n); pts.append((p.x, p.y))
    x0, z0, x1, z1 = grow.bounds
    for u in np.arange(x0, x1, step):
        for v in np.arange(z0, z1, step):
            p = Point(u, v)
            if grow.contains(p) and grow.exterior.distance(p) > 0.12: pts.append((u, v))
    pts = np.array(pts); D = Delaunay(pts); tris = []
    for t in D.simplices:
        cu, cv = pts[t].mean(0)
        if not grow.contains(Point(cu, cv)): continue
        d, k = near(cu, cv); tris.append([int(t[0]), int(t[1]), int(t[2]), k])
    H = [round(min(cap, eaves + pitch * near(u, v)[0]), 3) for u, v in pts]
    return {'p': [[round(u, 3), round(v, 3), h] for (u, v), h in zip(pts, H)], 't': tris, 'e': [[a[0], a[1], b[0], b[1]] for a, b in edges], 'pitch': pitch, 'eaves': eaves, 'cap': cap, 'party': party}
def onLine(a, b, P, tol=0.12):   # edge a-b lies along the boundary of polygon(s) P
    L = LineString([a, b]); return P.boundary.buffer(tol).contains(L.interpolate(0.5, normalized=True)) and P.boundary.buffer(tol).contains(L.interpolate(0.2, normalized=True)) and P.boundary.buffer(tol).contains(L.interpolate(0.8, normalized=True))
north = lambda a, b: abs(a[0] - 26.5) < 0.05 and abs(b[0] - 26.5) < 0.05
P0, P1, P2 = Polygon(L0), Polygon(L1), Polygon(L2)
roofs = [roof(P2, north, EAVES, T, 10.4)]
roofs[0]['name'] = 'main'
# lean-to roofs over the second floor where the third floor stops, and over the first floor where the second stops
for name, low, high, eav, top in (('rear2', P1, P2, 2 * FH + 0.05, EAVES - 0.25), ('rear1', P0, P1, FH + 0.05, 2 * FH - 0.3)):
    d = low.difference(high).buffer(-0.02, join_style=2).buffer(0.02, join_style=2)
    for g in (d.geoms if isinstance(d, MultiPolygon) else [d]):
        if g.area < 1.0: continue
        g = Polygon([(round(x, 3), round(y, 3)) for x, y in g.exterior.coords]).simplify(0.03)
        test = lambda a, b, H=high: north(a, b) or onLine(a, b, H)
        # pitch so the top stays under the wall it meets
        O = list(g.exterior.coords)[:-1]; es = [(O[i], O[(i + 1) % len(O)]) for i in range(len(O))]
        free = [e for e in es if not test(*e)]
        far = max(min(LineString(e).distance(Point(p)) for e in free) for p in [g.representative_point().coords[0]] + [(x, y) for x in np.arange(g.bounds[0], g.bounds[2], 0.3) for y in np.arange(g.bounds[1], g.bounds[3], 0.3) if g.contains(Point(x, y))])
        pitch = min(0.62, max(0.2, 0.97 * (top - eav) / max(far, 0.5)))   # no flat plateau at the top
        r = roof(g, test, eav, pitch, top); r['name'] = name; roofs.append(r)
        print(name, 'area', round(g.area, 1), 'pitch', round(pitch, 2), 'far', round(far, 2), 'party', r['party'], len(r['e']))
# lead flat roofs over the shops where nothing stands above (the strip in front of the flats included)
flats = []
d = GF.difference(P0).buffer(-0.02, join_style=2).buffer(0.02, join_style=2)
for g in (d.geoms if isinstance(d, MultiPolygon) else [d]):
    if g.area < 0.5: continue
    flats.append([[round(x, 3), round(y, 3)] for x, y in list(g.exterior.coords)[:-1]])
out = {'levels': [GFo, L0, L1, L2], 'roofs': roofs, 'flats': flats}
open(sys.argv[1], 'w').write('// generated by tools/grv_shell.py (16 Dec): the shell floor by floor off the GA plans, and its roofs\n'
    'export const GRV_LEVELS = ' + json.dumps(out['levels'], separators=(',', ':')) + ';\n'
    'export const GRV_ROOFS = ' + json.dumps(roofs, separators=(',', ':')) + ';\n'
    'export const GRV_FLATS = ' + json.dumps(flats, separators=(',', ':')) + ';\n'
    'export const GRV_ROOF = GRV_ROOFS[0];\n')
print('roofs', len(roofs), 'flats', len(flats), [round(Polygon(f).area, 1) for f in flats])
