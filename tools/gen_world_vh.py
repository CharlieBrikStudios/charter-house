# Macclesfield world for the Venture House edition: EA LiDAR DTM 1 m + OpenStreetMap -> world_vh.json + world_vh_splat.png
# Local frame: x east, z south, metres from BNG E0/N0 (the Venture House corner). Same schema as world_osl.json.
import json, sys, math
import numpy as np, pyproj, tifffile
from PIL import Image, ImageDraw, ImageFilter
from scipy.ndimage import zoom, gaussian_filter, map_coordinates

OSM, DTM, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
E0, N0 = 391991.0, 372783.0
DTM_E0, DTM_N1 = 391450.0, 373350.0           # the GetCoverage subset: west edge and north edge, 1 m cells
X0, NX, CELL = -480.0, 241, 4.0
R_KEEP = 470.0
T = pyproj.Transformer.from_crs(4326, 27700, always_xy=True)
lat0, lon0 = pyproj.Transformer.from_crs(27700, 4326, always_xy=True).transform(E0, N0)[::-1]

dem = tifffile.imread(DTM).astype(np.float32)
dem = gaussian_filter(dem, 1.2)
def dtm(E, N):
    r = DTM_N1 - np.asarray(N) - 0.5; c = np.asarray(E) - DTM_E0 - 0.5
    return map_coordinates(dem, [np.atleast_1d(r), np.atleast_1d(c)], order=1, mode='nearest')
# reference: the pavement at the Cross Street / Half Street corner
REF = float(dtm(E0 + 7.5, N0 - 21.0)[0])
xs = X0 + np.arange(NX) * CELL
gx, gz = np.meshgrid(xs, xs)
# 4 m cells: average the 1 m ground over each cell's footprint so kerbs and walls do not alias
dem4 = gaussian_filter(dem, 1.6)
r = DTM_N1 - (N0 - gz) - 0.5; c = (E0 + gx) - DTM_E0 - 0.5
H = map_coordinates(dem4, [r.ravel(), c.ravel()], order=1, mode='nearest').reshape(gx.shape) - REF
terrain = {'x0': X0, 'z0': X0, 'cell': CELL, 'nx': NX, 'nz': NX, 'h': [int(round(v * 10)) for v in H.ravel()], 'src': 'lidar',
           'note': f'EA LiDAR composite DTM 1 m (2022), heights in dm relative to {REF:.2f} m AOD (pavement at the Cross Street / Half Street corner)'}
print('ref AOD', REF, 'range', H.min(), H.max())

d = json.load(open(OSM))['elements']
nodes = {e['id']: (e['lon'], e['lat']) for e in d if e['type'] == 'node'}
def loc(lon, lat):
    E, N = T.transform(lon, lat); return [round(E - E0, 2), round(-(N - N0), 2)]
ways = [e for e in d if e['type'] == 'way']
def pts(w): return [loc(*nodes[n]) for n in w.get('nodes', []) if n in nodes]
def near(P): return any(abs(x) < R_KEEP and abs(z) < R_KEEP for x, z in P)

# Venture House and its neighbours in one OSM outline (542708501): replaced by the hand-built model and a Silk Mill outline
SKIP = {542708501}
def en(E, N): return [round(E, 2), round(-N, 2)]
SILK = [en(4.15, 21.98), en(3.89, 27.79), en(1.95, 29.59), en(-30.07, 26.09), en(-30.33, 28.45), en(-48.5, 26.45), en(-48.23, 24.09),
        en(-57.48, 23.09), en(-56.21, 11.56), en(-19.1, 15.62), en(-19.54, 19.55), en(-7.04, 22.49)]

def num(v):
    try: return float(str(v).split(';')[0].replace('m', '').strip())
    except Exception: return None
STY = {'house': 'house', 'terrace': 'house', 'semidetached_house': 'house', 'detached': 'house', 'residential': 'house', 'bungalow': 'house',
       'apartments': 'flats', 'retail': 'shop', 'commercial': 'office', 'office': 'office', 'industrial': 'works', 'warehouse': 'works',
       'garage': 'shed', 'garages': 'shed', 'shed': 'shed', 'roof': 'canopy', 'carport': 'canopy', 'church': 'office', 'school': 'office',
       'public': 'office', 'civic': 'office', 'hotel': 'flats', 'mill': 'works', 'service': 'shed', 'hospital': 'office', 'university': 'office'}
bld = []
def area(P): return 0.5 * sum(P[i][0] * P[(i + 1) % len(P)][1] - P[(i + 1) % len(P)][0] * P[i][1] for i in range(len(P)))
for w in ways:
    t = w.get('tags', {})
    if 'building' not in t or w['id'] in SKIP: continue
    P = pts(w)
    if len(P) < 4 or not near(P): continue
    if P[0] == P[-1]: P = P[:-1]
    A = abs(area(P))
    s = STY.get(t['building'], 'house' if A < 160 else 'works' if A > 900 else 'office')
    if t.get('amenity') == 'place_of_worship' or t['building'] in ('church', 'chapel'): s = 'office'
    lv = num(t.get('building:levels'))
    h = num(t.get('height'))
    if lv is None: lv = 1 if s in ('shed', 'canopy') else 2 if s == 'house' else 3 if s in ('shop', 'office', 'flats') else 2
    lv = max(1, int(lv))
    if h is None: h = 2.6 if s == 'canopy' else 3.0 if s == 'shed' else lv * (3.0 if s == 'house' else 3.4) + (0.5 if s == 'house' else 0.8)
    r = 'flat' if s in ('shed', 'canopy') or t.get('roof:shape') == 'flat' or (s in ('works', 'office', 'shop') and A > 1500) else 'gable'
    b = {'p': P, 'h': round(h, 1), 'lv': lv, 'r': r, 's': s, 'id': w['id']}
    if t.get('name'): b['n'] = t['name']
    bld.append(b)
bld.append({'p': SILK, 'h': 13.0, 'lv': 4, 'r': 'gable', 's': 'flats', 'id': 9200001, 'n': 'Silk Mill'})
# ---- real heights from the EA LiDAR: last-return DSM minus DTM inside each footprint (eaves and ridge), and roof type
if len(sys.argv) > 4:
    from PIL import Image as _I, ImageDraw as _D
    dsm = tifffile.imread(sys.argv[4]).astype(np.float32); raw = tifffile.imread(DTM).astype(np.float32)
    ndsm = dsm - raw
    def stats(P):
        Es = [E0 + x for x, z in P]; Ns = [N0 - z for x, z in P]
        c0, c1, r0, r1 = int(min(Es) - DTM_E0) - 1, int(max(Es) - DTM_E0) + 2, int(DTM_N1 - max(Ns)) - 1, int(DTM_N1 - min(Ns)) + 2
        if c0 < 0 or r0 < 0 or c1 > ndsm.shape[1] or r1 > ndsm.shape[0]: return None
        m = _I.new('L', (c1 - c0, r1 - r0), 0); _D.Draw(m).polygon([(E - DTM_E0 - c0, DTM_N1 - N - r0) for E, N in zip(Es, Ns)], fill=1)
        m = np.array(m, bool)
        from scipy.ndimage import binary_erosion
        mi = binary_erosion(m, iterations=1)
        if mi.sum() >= 6: m = mi
        v = ndsm[r0:r1, c0:c1][m]
        return v if v.size >= 4 else None
    nchg = ndrop = 0; keep = []
    for b in bld:
        v = stats(b['p'])
        if v is None: keep.append(b); continue
        p20, p50, p95 = np.percentile(v, [20, 50, 95])
        if p50 < 1.3 and p95 < 2.2: ndrop += 1; continue          # gone (demolished) or never there
        A = abs(area(b['p'])); P = np.array(b['p']); C = P - P.mean(0); w, V = np.linalg.eigh(C.T @ C); q = C @ V; L = np.ptp(q[:, 1]); Wd = np.ptp(q[:, 0])
        hw = max(1.5, min(L, Wd) / 2)
        if p95 - p20 > 1.3 and b['s'] not in ('canopy',):
            rise = min(hw * 0.78, 3.6); b['r'] = 'gable' if b['r'] == 'gable' or A < 1500 else b['r']
            h = max(2.4, p95 - rise)
        else:
            b['r'] = 'flat'; h = max(2.4, float(np.percentile(v, 80)))
        b['h'] = round(float(h), 1); b['lv'] = max(1, int(round(h / 3.0))); b['lidar'] = 1; nchg += 1; keep.append(b)
    bld[:] = keep
    print('lidar heights', nchg, 'dropped', ndrop)

WIDTH = {'motorway': 11, 'trunk': 9.5, 'trunk_link': 7, 'primary': 9, 'primary_link': 7, 'secondary': 8, 'secondary_link': 6.5, 'tertiary': 7.5,
         'tertiary_link': 6, 'residential': 6.5, 'unclassified': 6, 'living_street': 5, 'service': 4, 'pedestrian': 4, 'footway': 2,
         'path': 1.5, 'cycleway': 2.5, 'steps': 2, 'track': 3, 'bridleway': 2}
roads = []
for w in ways:
    t = w.get('tags', {}); k = t.get('highway')
    if k not in WIDTH: continue
    if t.get('area') == 'yes': continue
    P = pts(w)
    if len(P) < 2 or not near(P): continue
    wd = WIDTH[k]
    if t.get('width') and num(t['width']): wd = num(t['width'])
    if t.get('lanes') and num(t['lanes']) and k in ('trunk', 'primary', 'secondary'): wd = max(wd, 3.2 * num(t['lanes']))
    rd = {'c': P, 'w': wd, 'k': k, 'b': 1 if t.get('bridge') not in (None, 'no') else 0, 't': 1 if t.get('tunnel') not in (None, 'no') else 0, 'id': w['id']}
    if t.get('name'): rd['n'] = t['name']
    roads.append(rd)

AREA = lambda t: ('grass' if t.get('landuse') in ('grass', 'recreation_ground', 'village_green', 'meadow', 'cemetery') or t.get('leisure') in ('park', 'pitch', 'common') else
                  'garden' if t.get('leisure') == 'garden' or t.get('landuse') == 'allotments' else
                  'parking' if t.get('amenity') == 'parking' or t.get('landuse') in ('garages',) else
                  'wood' if t.get('natural') in ('wood', 'scrub') or t.get('landuse') == 'forest' else
                  'play' if t.get('leisure') == 'playground' else
                  'rough' if t.get('landuse') in ('brownfield', 'construction', 'greenfield') or t.get('natural') == 'grassland' else None)
areas = []; paved = []; water = []
for w in ways:
    t = w.get('tags', {})
    P = pts(w)
    if len(P) < 3 or not near(P): continue
    k = AREA(t)
    if k: areas.append({'p': P[:-1] if P[0] == P[-1] else P, 'k': k})
    if t.get('landuse') in ('retail', 'commercial', 'industrial', 'railway') or t.get('highway') == 'pedestrian' or t.get('area:highway') or t.get('place') == 'square':
        paved.append(P)
    if t.get('natural') == 'water' or t.get('waterway') == 'riverbank': water.append(('poly', P, 0))
    if t.get('waterway') in ('river', 'stream', 'canal') and t.get('tunnel') in (None, 'no') and t.get('layer', '0') >= '0':
        water.append(('line', P, 7 if t['waterway'] == 'river' else 14 if t['waterway'] == 'canal' else 2.5))
import math as _m
_th = _m.radians(-87.4); _O = (4.15, -21.98)
def _tw(s_, t_): return [round(_O[0] + s_ * _m.cos(_th) + t_ * _m.sin(_th), 2), round(_O[1] - s_ * _m.sin(_th) + t_ * _m.cos(_th), 2)]
areas.append({'p': [_tw(0, 11.2), _tw(24.8, 11.2), _tw(24.8, 19.7), _tw(32.4, 19.7), _tw(32.4, 33.0), _tw(0, 33.0)], 'k': 'parking'})   # Venture House yard (SH103-15)
trees = [loc(*nodes[e['id']]) for e in d if e['type'] == 'node' and e.get('tags', {}).get('natural') == 'tree']
trees = [p for p in trees if abs(p[0]) < R_KEEP and abs(p[1]) < R_KEEP]

W = {'bld': bld, 'roads': roads, 'areas': areas, 'trees': trees, 'special': {}, 'terrain': terrain,
     'sheet': {'corner_en': [E0, N0], 'lat0': round(lat0, 6), 'lon0': round(lon0, 6), 'bearing': -2.6}}
json.dump(W, open(OUT + '.json', 'w'), separators=(',', ':'))
print(len(bld), 'buildings', len(roads), 'roads', len(areas), 'areas', len(trees), 'trees', len(water), 'water')

# the flats' yard behind Venture House, out to the rear buildings: paved all over (it rendered as soft blobs of grass on the
# paving where OSM has no ground cover; 17 Dec preview renders). Corners in the VH sheet frame (s, t), turned to world x, z.
_th = math.atan2(-0.9990, 0.0454); _c, _sn = math.cos(_th), math.sin(_th)
_tw = lambda s, t: (4.15 + s * _c + t * _sn, -21.98 - s * _sn + t * _c)
paved.append([_tw(s, t) for s, t in [(-8.0, 11.0), (42.5, 11.0), (42.5, 44.0), (-8.0, 44.0)]])
# ---- splat: R grass, G asphalt, B water, A contact occlusion (255 = none)
S = 2048; span = (NX - 1) * CELL; k = S / span
def px(P): return [((x - X0) * k, (z - X0) * k) for x, z in P]
grass = Image.new('L', (S, S), 255); asph = Image.new('L', (S, S), 0); wat = Image.new('L', (S, S), 0); occ = Image.new('L', (S, S), 0)
dg, da, dw, do = ImageDraw.Draw(grass), ImageDraw.Draw(asph), ImageDraw.Draw(wat), ImageDraw.Draw(occ)
for P in paved: dg.polygon(px(P), fill=0)
for a in areas:
    if a['k'] == 'parking': dg.polygon(px(a['p']), fill=0); da.polygon(px(a['p']), fill=170)
for a in areas:
    if a['k'] in ('grass', 'garden', 'wood', 'play', 'rough'): dg.polygon(px(a['p']), fill=255)
CAR = {'motorway', 'trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'living_street', 'service', 'track'}
for rd in roads:
    if rd['t']: continue
    P = px(rd['c'])
    pave = rd['w'] + (5.0 if rd['k'] in CAR and rd['k'] not in ('service', 'track') else 1.0)
    dg.line(P, fill=0, width=max(1, int(pave * k)), joint='curve')
    for q in P: dg.ellipse([q[0] - pave * k / 2, q[1] - pave * k / 2, q[0] + pave * k / 2, q[1] + pave * k / 2], fill=0)
for rd in roads:
    if rd['t'] or rd['k'] not in CAR: continue
    P = px(rd['c']); wpx = rd['w'] * k
    da.line(P, fill=255, width=max(1, int(wpx)), joint='curve')
    for q in P: da.ellipse([q[0] - wpx / 2, q[1] - wpx / 2, q[0] + wpx / 2, q[1] + wpx / 2], fill=255)
for kind, P, wd in water:
    if kind == 'poly': dw.polygon(px(P), fill=255)
    else: dw.line(px(P), fill=255, width=max(1, int(wd * k)), joint='curve')
for b in bld: dg.polygon(px(b['p']), fill=0); do.polygon(px(b['p']), fill=255)
blur = np.asarray(occ.filter(ImageFilter.GaussianBlur(3.0)), dtype=np.float32)
inside = np.asarray(occ) > 0
A = np.where(inside, 255, 255 - 0.42 * blur).clip(0, 255).astype(np.uint8)
G = np.asarray(asph); R = np.asarray(grass); B = np.asarray(wat)
R = np.where(B > 0, 0, R); G = np.where(B > 0, 0, G)
Image.fromarray(np.dstack([R, G, B, A]).astype(np.uint8), 'RGBA').save(OUT + '_splat.png')
print('splat done')
