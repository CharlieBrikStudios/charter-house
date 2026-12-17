// 13–15 Great Underbank, Stockport: a Grade II listed pair of three-storey shops in red brick (late 18th or early 19th century),
// built from the Gannon Works planning drawings (L(-2)002 P03 plans, L(-4)002 Rev 01 elevations, L(-3)001 P03 section,
// L(-2)003 roof plan). The street front: two restored timber shopfronts with round-arched lights, recessed panelled stall risers
// and fascias between pilasters; three six-over-six sashes on the first floor under flat gauged-brick arches, two on the second;
// a modillion eaves cornice; a slate roof with its ridge along the street. Behind: a two-storey outrigger with its own slate roof
// behind no. 15, and the single-storey back of the shop (bitumen flat roof) behind no. 13, up to the rock face.
// Plan frame: x = u north along the front from the south corner of no. 15, z = v back into the building (east).
// Heights in metres above the ground floor (+45.83 m AOD).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GUB_SITE, GUB_UNITS, GUB_LEVELS } from './gub_data.js?v=1796680000';
import { roomBox } from './building.js?v=1796680000';
import { roomMaterial } from './materials.js?v=1796680000';

const NF = 3;
const W = 8.0;                 // street front, party wall to party wall
const D = 8.0;                 // main building, front to rear wall
const EAVES = 8.93, RIDGE = 11.43;
const OUT = { u0: 0, u1: 3.9, v0: D, v1: 12.4, eaves: 9.0, ridge: 10.4 };   // heights from the existing north elevation L(-4)001   // the outrigger behind no. 15
const BACK = { u0: 3.9, u1: W, v0: D, v1: 12.3, top: 3.42 };                // the back of the shop behind no. 13
export const GUB_OUTLINE = [[0, 0], [W, 0], [W, BACK.v1], [OUT.u1, BACK.v1], [OUT.u1, OUT.v1], [0, OUT.v1]];

function flipWinding(g) {
  const idx = g.index;
  if (idx) { for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, a); } }
  else for (const name of Object.keys(g.attributes)) { const at = g.attributes[name], k = at.itemSize, arr = at.array; for (let t = 0; t < at.count; t += 3) for (let c = 0; c < k; c++) { const i1 = (t + 1) * k + c, i2 = (t + 2) * k + c, tmp = arr[i1]; arr[i1] = arr[i2]; arr[i2] = tmp; } at.needsUpdate = true; }
  g.computeVertexNormals();
}
export function gubBasis() {
  const [ux, uz] = GUB_SITE.u;
  const theta = Math.atan2(-uz, ux);
  const c = Math.cos(theta), sn = Math.sin(theta);
  return { theta, tw: (u, v) => [GUB_SITE.origin[0] + u * c + v * sn, GUB_SITE.origin[1] - u * sn + v * c] };
}

export function buildGUB(M, opts = {}) {
  const { groundAt } = opts;
  const B = gubBasis(), tw = B.tw;
  const group = new THREE.Group(); group.name = 'GreatUnderbank';
  group.rotation.y = B.theta;
  // datum: the Great Underbank pavement in front is about +45.70 (site plan levels 45.63 to 45.80), the shop floors +45.83
  const y0 = groundAt(...tw(W / 2, -1.2)) + 0.05;   // shop floors near flush with the pavement: a low granite threshold, no pale lip (Charlie's rule: pavements flush, no lips)
  group.position.set(GUB_SITE.origin[0], y0, GUB_SITE.origin[1]);
  group.userData.y0 = y0;
  const G = {}; const add = (k, g) => (G[k] ||= []).push(g.index ? g.toNonIndexed() : g);
  const box = (u0, v0, u1, v1, ya, yb) => { const g = new THREE.BoxGeometry(Math.max(0.01, Math.abs(u1 - u0)), Math.max(0.01, yb - ya), Math.max(0.01, Math.abs(v1 - v0))); g.translate((u0 + u1) / 2, (ya + yb) / 2, (v0 + v1) / 2); return g; };
  const windows = [], roomGeo = {};

  // ---- a wall along p0 -> p1 (plan), outward normal n, with rectangular or round-headed holes; a profile 'top' (s -> y) for gables
  const wall = (p0, p1, n, holes, top, mat = 'brick', yBase = -0.4, T = 0.4) => {
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), dir = [(p1[0] - p0[0]) / len, (p1[1] - p0[1]) / len];
    const pts = [new THREE.Vector2(0, yBase), new THREE.Vector2(len, yBase)];
    if (typeof top === 'number') pts.push(new THREE.Vector2(len, top), new THREE.Vector2(0, top));
    else for (const [s, y] of top.slice().reverse()) pts.push(new THREE.Vector2(s, y));
    const sh = new THREE.Shape(pts);
    for (const o of holes) {
      const h = new THREE.Path();
      if (o.arch) { const r = (o.b - o.a) / 2, sp = o.y1 - r; h.moveTo(o.a, o.y0); h.lineTo(o.b, o.y0); h.absarc((o.a + o.b) / 2, sp, r, 0, Math.PI, false); h.lineTo(o.a, o.y0); }
      else { h.moveTo(o.a, o.y0); h.lineTo(o.b, o.y0); h.lineTo(o.b, o.y1); h.lineTo(o.a, o.y1); h.lineTo(o.a, o.y0); }
      sh.holes.push(h);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false, curveSegments: 12 });
    const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(dir[0], 0, dir[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0], 0, n[1]));
    const m = basis.clone(); m.setPosition(p0[0] - n[0] * T, 0, p0[1] - n[1] * T); g.applyMatrix4(m);
    const p = g.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[2 * i] = ((p.getX(i) - p0[0]) * dir[0] + (p.getZ(i) - p0[1]) * dir[1] + ((p.getX(i) - p0[0]) * n[0] + (p.getZ(i) - p0[1]) * n[1])) / 2.2; uv[2 * i + 1] = p.getY(i) / 2.2; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.userData.brickUV = true;
    if (m.determinant() < 0) flipWinding(g);
    add(mat, g);
    const at = (s, y, d) => [p0[0] + dir[0] * s + n[0] * d, y, p0[1] + dir[1] * s + n[1] * d];
    // a box on the wall: s0..s1 along it, ya..yb up, d0..d1 out from its face (negative = into the reveal)
    const piece = (s0, s1, ya, yb, d0, d1, key) => {
      const a = at(s0, ya, d0), b = at(s1, yb, d1);
      const g2 = new THREE.BoxGeometry(Math.max(0.01, s1 - s0), Math.max(0.01, yb - ya), Math.max(0.01, Math.abs(d1 - d0)));
      const mm = basis.clone(); mm.setPosition((a[0] + b[0]) / 2, (ya + yb) / 2, (a[2] + b[2]) / 2); g2.applyMatrix4(mm); if (mm.determinant() < 0) flipWinding(g2); add(key, g2);
    };
    // a half-disc or ring in the wall plane (glass in an arched head, a frame round it)
    const arc = (c, spring, rIn, rOut, d0, d1, key) => {
      const s = new THREE.Shape(); s.absarc(c, spring, rOut, 0, Math.PI, false);
      if (rIn > 0) { s.lineTo(c - rIn, spring); s.absarc(c, spring, rIn, Math.PI, 0, true); s.lineTo(c + rOut, spring); } else s.lineTo(c + rOut, spring);
      const eg = new THREE.ExtrudeGeometry(s, { depth: Math.abs(d1 - d0), bevelEnabled: false, curveSegments: 14 });
      const mm = basis.clone(); const o0 = at(0, 0, Math.min(d0, d1)); mm.setPosition(o0[0], 0, o0[2]); eg.applyMatrix4(mm); if (mm.determinant() < 0) flipWinding(eg); add(key, eg);
    };
    return { at, piece, arc, dir, len, basis };
  };
  // a white-painted timber six-over-six sliding sash in a plastered reveal, stone sill; head: 'gauged' (flat brick arch) or 'none'
  const sash = (F, a, b, y0, y1, opt = {}) => {
    const fr = 0.06, dIn = -0.15, c = (a + b) / 2, w = b - a;
    F.piece(a - 0.002, a + 0.002, y0, y1, -0.4, 0, 'reveal'); F.piece(b - 0.002, b + 0.002, y0, y1, -0.4, 0, 'reveal');
    F.piece(a, b, y1 - 0.002, y1 + 0.002, -0.4, 0, 'reveal');
    F.piece(a, a + fr, y0, y1, dIn - 0.07, dIn + 0.02, 'frame'); F.piece(b - fr, b, y0, y1, dIn - 0.07, dIn + 0.02, 'frame');
    F.piece(a, b, y0, y0 + fr + 0.03, dIn - 0.07, dIn + 0.02, 'frame'); F.piece(a, b, y1 - fr, y1, dIn - 0.07, dIn + 0.02, 'frame');
    const mid = opt.casement ? y1 - (y1 - y0) * 0.3 : (y0 + y1) / 2;   // casement: a transom over two side-hung leaves
    F.piece(a, b, mid - 0.03, mid + 0.03, dIn - 0.09, dIn + 0.02, 'frame');
    if (opt.casement) F.piece((a + b) / 2 - 0.035, (a + b) / 2 + 0.035, y0, mid, dIn - 0.09, dIn + 0.02, 'frame');
    const cols = opt.cols || 3, rows = opt.rows || 2;
    for (let k = 1; k < cols; k++) { const s = a + w * k / cols; F.piece(s - 0.014, s + 0.014, y0, y1, dIn - 0.055, dIn + 0.0, 'frame'); }
    for (const [ya, yb] of (opt.casement ? [[y0, mid]] : [[y0, mid], [mid, y1]])) for (let k = 1; k < rows; k++) { const y = ya + (yb - ya) * k / rows; F.piece(a, b, y - 0.014, y + 0.014, dIn - 0.055, dIn + 0.0, 'frame'); }
    F.piece(a + 0.02, b - 0.02, y0 + 0.02, y1 - 0.02, dIn - 0.045, dIn - 0.035, 'glass');
    F.piece(a - 0.06, b + 0.06, y0 - 0.11, y0, -0.03, 0.07, 'sill');
    if (opt.head === 'gauged') F.piece(a - 0.1, b + 0.1, y1, y1 + 0.3, -0.01, 0.015, 'gauged');
    if (opt.plot != null) {
      const wp = F.at(c, (y0 + y1) / 2, 0);
      windows.push({ id: opt.id, plot: opt.plot, floor: opt.floor, local: new THREE.Vector3(wp[0], wp[1], wp[2]), n: [opt.n[0], -opt.n[1]], w, h: y1 - y0 });
      const rg = roomBox(a - 0.4, opt.fy + 0.02, 0.42, b + 0.4, opt.fy + 2.6, 3.2, 0, (opt.plot * 7.3 + a) % 1);
      const rm = new THREE.Matrix4().makeBasis(new THREE.Vector3(F.dir[0], 0, F.dir[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-opt.n[0], 0, -opt.n[1]));
      const o = F.at(0, 0, 0); rm.setPosition(o[0], 0, o[2]); rg.applyMatrix4(rm); (roomGeo[opt.plot] ||= []).push(rg);
    }
  };
  const unitAt = (f) => GUB_UNITS.find(u => u.floor === f);

  // ======================================================== the street front (s from the north end, as the elevation reads)
  {
    const n = [0, -1];
    // shop openings: one per shop between the pilasters, filled with the joinery below
    const SHOP = [{ a: 0.3, b: 3.78, win: [0.42, 2.72], door: [2.84, 3.66], name: 13 }, { a: 4.2, b: 7.7, win: [4.3, 6.55], door: [6.66, 7.58], name: 15 }];
    const holes = SHOP.map(s => ({ a: s.a, b: s.b, y0: -0.4, y1: 2.42 }));
    const W1 = [[0.69, 1.89], [3.41, 4.61], [6.11, 7.31]], W2 = [[0.69, 1.89], [4.91, 6.11]];
    for (const [a, b] of W1) holes.push({ a, b, y0: 3.82, y1: 5.65 });
    for (const [a, b] of W2) holes.push({ a, b, y0: 6.47, y1: 8.03 });
    const F = wall([W, 0], [0, 0], n, holes, EAVES);
    // shopfronts: painted timber, a panelled stall riser, two round-arched lights, a half-glazed door with an arched fanlight
    for (const s of SHOP) {
      const dIn = -0.22;
      F.piece(s.a, s.b, -0.4, 0.0, -0.4, 0.0, 'step');                                            // stone threshold / plinth line
      const [wa, wb] = s.win, wm = (wa + wb) / 2;
      F.piece(wa, wb, 0, 0.62, dIn - 0.04, dIn + 0.06, 'shop');                                   // stall riser
      for (const [pa, pb] of [[wa + 0.08, wm - 0.06], [wm + 0.06, wb - 0.08]]) F.piece(pa, pb, 0.1, 0.52, dIn + 0.06, dIn + 0.08, 'shopPanel');
      F.piece(wa - 0.04, wb + 0.04, 0.62, 0.7, dIn - 0.06, dIn + 0.12, 'shop');                  // cill
      // the glazed screen: two round-arched lights under a timber head, spandrels painted
      const spring = 1.86, r1 = (wm - wa - 0.12) / 2, r2 = (wb - wm - 0.12) / 2;
      F.piece(wa, wb, 2.12, 2.42, dIn - 0.05, dIn + 0.05, 'shop');
      F.piece(wa, wa + 0.06, 0.7, 2.42, dIn - 0.05, dIn + 0.05, 'shop'); F.piece(wb - 0.06, wb, 0.7, 2.42, dIn - 0.05, dIn + 0.05, 'shop');
      F.piece(wm - 0.06, wm + 0.06, 0.7, 2.42, dIn - 0.05, dIn + 0.05, 'shop');
      for (const [c, r] of [[(wa + 0.06 + wm - 0.06) / 2, r1], [(wm + 0.06 + wb - 0.06) / 2, r2]]) {
        F.piece(c - r, c + r, 0.7, spring, dIn - 0.03, dIn - 0.02, 'glass');
        F.arc(c, spring, 0, r, dIn - 0.03, dIn - 0.02, 'glass');
        F.arc(c, spring, r, r + 0.05, dIn - 0.05, dIn + 0.05, 'shop');
        // the spandrels between the arch and the head: a flat painted panel with the arch cut out
        const sp = new THREE.Shape([new THREE.Vector2(c - r - 0.001, spring), new THREE.Vector2(c - r - 0.001, 2.12), new THREE.Vector2(c + r + 0.001, 2.12), new THREE.Vector2(c + r + 0.001, spring)]);
        const hole = new THREE.Path(); hole.absarc(c, spring, r + 0.02, 0, Math.PI, false); sp.holes.push(hole);
        const eg = new THREE.ExtrudeGeometry(sp, { depth: 0.04, bevelEnabled: false, curveSegments: 14 }); const mm = F.basis.clone(); const o0 = F.at(0, 0, dIn - 0.02); mm.setPosition(o0[0], 0, o0[2]); eg.applyMatrix4(mm); if (mm.determinant() < 0) flipWinding(eg); add('shop', eg);
        F.piece(c - r, c + r, spring - 0.025, spring + 0.025, dIn - 0.04, dIn + 0.0, 'shop');     // transom at the springing
      }
      // the door: panelled below, glazed above, an arched fanlight in the head
      const [da, db] = s.door, dc = (da + db) / 2, dr = (db - da) / 2 - 0.05;
      F.piece(da, da + 0.05, 0, 2.42, dIn - 0.12, dIn - 0.02, 'shop'); F.piece(db - 0.05, db, 0, 2.42, dIn - 0.12, dIn - 0.02, 'shop');
      F.piece(da, db, 2.12, 2.42, dIn - 0.12, dIn - 0.02, 'shop');
      F.piece(da + 0.05, db - 0.05, 0, 1.0, dIn - 0.22, dIn - 0.16, 'shop'); F.piece(da + 0.05, db - 0.05, 1.0, 1.9, dIn - 0.2, dIn - 0.19, 'glass');
      F.piece(da + 0.05, db - 0.05, 1.86, 1.92, dIn - 0.22, dIn - 0.16, 'shop'); F.piece(da + 0.05, da + 0.12, 1.0, 1.9, dIn - 0.22, dIn - 0.16, 'shop'); F.piece(db - 0.12, db - 0.05, 1.0, 1.9, dIn - 0.22, dIn - 0.16, 'shop');
      F.arc(dc, 1.92, 0, Math.min(dr, 0.2), dIn - 0.14, dIn - 0.13, 'glass');
      F.piece(dc + 0.14, dc + 0.24, 1.0, 1.03, dIn - 0.12, dIn - 0.06, 'brass');                 // lever handle
      F.piece(da - 0.02, db + 0.02, -0.02, 0.0, -0.4, 0, 'step');
      F.piece(da, db, -0.4, -0.002, -0.4, 0, 'reveal');
    }
    // pilasters with console brackets, the fascia and the shopfront cornice over both shops
    for (const [a, b] of [[0, 0.3], [3.78, 4.2], [7.7, W]]) { F.piece(a - 0.02, b + 0.02, 0, 2.42, -0.01, 0.12, 'shop'); F.piece(a - 0.04, b + 0.04, 0, 0.3, -0.01, 0.15, 'shop'); F.piece(a - 0.04, b + 0.04, 2.42, 3.0, -0.01, 0.24, 'shop'); }
    F.piece(-0.02, W + 0.02, 2.42, 2.95, -0.01, 0.14, 'shop');                                    // fascia (hand-painted signs to come)
    F.piece(-0.04, W + 0.04, 2.95, 3.06, -0.01, 0.24, 'shop'); F.piece(-0.05, W + 0.05, 3.06, 3.18, -0.01, 0.32, 'lead');   // cornice and its lead flashing
    G._fascia = [{ s0: 0.3, s1: 3.78, at: F.at, n, name: 'GREENHOUSE BOOKS' }, { s0: 4.2, s1: 7.7, at: F.at, n, name: 'VALLI' }];
    // first and second floor sashes (the flats); 15A is the first floor, 15B the second
    W1.forEach(([a, b], k) => { const u = unitAt(1); sash(F, a, b, 3.82, 5.65, { head: 'gauged', plot: u.plot, floor: 1, id: 'F1' + k, n, fy: GUB_LEVELS[1] }); });
    W2.forEach(([a, b], k) => { const u = unitAt(2); sash(F, a, b, 6.47, 8.03, { head: 'gauged', plot: u.plot, floor: 2, id: 'F2' + k, n, fy: GUB_LEVELS[2] }); });
    // the modillion eaves cornice: a painted bed mould, white modillion blocks, a black-painted gutter on top
    F.piece(-0.03, W + 0.03, EAVES - 0.42, EAVES - 0.3, -0.01, 0.1, 'cornice');
    for (let s = 0.12; s < W - 0.1; s += 0.28) F.piece(s, s + 0.11, EAVES - 0.3, EAVES - 0.17, -0.01, 0.2, 'modillion');
    F.piece(-0.05, W + 0.05, EAVES - 0.17, EAVES - 0.02, -0.01, 0.3, 'cornice');
    F.piece(-0.05, W + 0.05, EAVES - 0.02, EAVES + 0.1, 0.18, 0.34, 'gutter');
    // the rainwater pipe at the south end (black cast iron)
    { const g = new THREE.CylinderGeometry(0.045, 0.045, EAVES, 10); const p = F.at(W - 0.18, EAVES / 2, 0.08); g.translate(p[0], p[1], p[2]); add('gutter', g); }
  }
  // ======================================================== the rear and the outrigger
  {
    // main rear wall above the back of the shop and beside the outrigger (v = D, seen from the east)
    const n = [0, 1];
    const R1 = [[5.0, 5.9], [6.6, 7.5]], R2 = [[6.1, 7.0]];
    const holes = [...R1.map(([a, b]) => ({ a, b, y0: 4.0, y1: 5.6 })), ...R2.map(([a, b]) => ({ a, b, y0: 6.6, y1: 8.0 })), ...[1, 2].map(f => ({ a: 2.45, b: 3.3, y0: GUB_LEVELS[f] + 0.02, y1: GUB_LEVELS[f] + 2.07 }))];   // doors from the lobbies into the second bedrooms in the outrigger (plans L(-2)002)
    const F = wall([0, D], [W, D], n, holes, EAVES);
    R1.forEach(([a, b], k) => sash(F, a, b, 4.0, 5.6, { plot: unitAt(1).plot, floor: 1, id: 'R1' + k, n, fy: GUB_LEVELS[1], cols: 2, rows: 2, casement: true }));
    R2.forEach(([a, b], k) => sash(F, a, b, 6.6, 8.0, { plot: unitAt(2).plot, floor: 2, id: 'R2' + k, n, fy: GUB_LEVELS[2], cols: 2, rows: 2, casement: true }));
    F.piece(-0.05, W + 0.05, EAVES - 0.02, EAVES + 0.1, 0.0, 0.18, 'gutter');
    // outrigger: north side over the flat roof (windows to 15A's and 15B's second bedrooms), rear to the rock face, its gable
    const og = [[0, OUT.eaves], [(OUT.v1 - OUT.v0) / 2, OUT.ridge], [OUT.v1 - OUT.v0, OUT.eaves]];
    const Fs = wall([OUT.u1, OUT.v0], [OUT.u1, OUT.v1], [1, 0], [{ a: 2.0, b: 2.9, y0: 4.0, y1: 5.5 }, { a: 2.0, b: 2.9, y0: 6.5, y1: 7.7 }], og);
    sash(Fs, 2.0, 2.9, 4.0, 5.5, { plot: unitAt(1).plot, floor: 1, id: 'O1', n: [1, 0], fy: GUB_LEVELS[1], cols: 2, rows: 2, casement: true });
    sash(Fs, 2.0, 2.9, 6.5, 7.7, { plot: unitAt(2).plot, floor: 2, id: 'O2', n: [1, 0], fy: GUB_LEVELS[2], cols: 2, rows: 2, casement: true });
    wall([OUT.u1, OUT.v1], [OUT.u0, OUT.v1], [0, 1], [], OUT.eaves);
    // the party walls: full height, up the gable to the ridge (no gaps at the top of the walls)
    const gab = [[0, EAVES], [D / 2, RIDGE], [D, EAVES]];
    wall([0, D], [0, 0], [-1, 0], [], gab, 'brick', -0.4, 0.3);
    wall([W, 0], [W, D], [1, 0], [], gab, 'brick', -0.4, 0.3);
    wall([0, OUT.v1], [0, OUT.v0], [-1, 0], [], og.map(([s, y]) => [OUT.v1 - OUT.v0 - s, y]), 'brick', -0.4, 0.3);
    // back of the shop: single storey to the north of the outrigger, a parapet round its bitumen flat roof, a door to the yard path
    wall([W, BACK.v0], [W, BACK.v1], [1, 0], [], BACK.top + 0.35);
    const Fb = wall([W, BACK.v1], [BACK.u0, BACK.v1], [0, 1], [{ a: 1.2, b: 2.1, y0: 0, y1: 2.1 }], BACK.top + 0.35);
    Fb.piece(1.2, 2.1, 0, 2.1, -0.12, -0.06, 'door');
    add('felt', box(BACK.u0, BACK.v0, BACK.u1, BACK.v1, BACK.top - 0.05, BACK.top + 0.02));
    add('stone', box(W - 0.4, BACK.v0, W, BACK.v1, BACK.top + 0.35, BACK.top + 0.42));
    add('stone', box(BACK.u0, BACK.v1 - 0.4, W, BACK.v1, BACK.top + 0.35, BACK.top + 0.42));
  }
  // ======================================================== roofs: slate, ridge tiles, eaves overhang; the conservation rooflight
  const slope = (pts, key = 'slate') => {   // a quad [a, b, c, d] of [u, y, v], uvs in metres along the eaves and up the slope
    const [a, b, c, d] = pts, t = new THREE.BufferGeometry();
    t.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); t.computeVertexNormals();
    if (t.attributes.normal.getY(0) < 0) { const pa = t.attributes.position.array; for (let k = 0; k < pa.length; k += 9) for (let q = 0; q < 3; q++) { const tmp = pa[k + 3 + q]; pa[k + 3 + q] = pa[k + 6 + q]; pa[k + 6 + q] = tmp; } t.computeVertexNormals(); }
    const p = t.attributes.position, uv = new Float32Array(p.count * 2), ex = b[0] - a[0], ez = b[2] - a[2], el = Math.hypot(ex, ez) || 1;
    for (let k = 0; k < p.count; k++) { const along = ((p.getX(k) - a[0]) * ex + (p.getZ(k) - a[2]) * ez) / el, dy = p.getY(k) - a[1]; const dh = Math.hypot(p.getX(k) - a[0] - along * ex / el, p.getZ(k) - a[2] - along * ez / el); uv[2 * k] = along / 2.4; uv[2 * k + 1] = Math.hypot(dy, dh) / 1.6; }
    t.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); add(key, t);
    // a slate's thickness underneath, so the edge never shows as a paper-thin line
    const u2 = t.clone(); u2.translate(0, -0.06, 0); flipWinding(u2); add(key, u2);
  };
  {
    const o = 0.32, e = EAVES - 0.02, run = D / 2 + o, drop = (RIDGE - EAVES) * o / (D / 2);
    slope([[-0.02, e - drop, -o], [W + 0.02, e - drop, -o], [W + 0.02, RIDGE, D / 2], [-0.02, RIDGE, D / 2]]);
    slope([[W + 0.02, e - drop, D + o], [-0.02, e - drop, D + o], [-0.02, RIDGE, D / 2], [W + 0.02, RIDGE, D / 2]]);
    add('ridge', (() => { const g = new THREE.CylinderGeometry(0.13, 0.13, W + 0.06, 10, 1, false, 0, Math.PI); g.rotateZ(Math.PI / 2); g.translate(W / 2, RIDGE - 0.02, D / 2); return g; })());
    const ho = (OUT.v1 - OUT.v0) / 2, oo = 0.25, od = (OUT.ridge - OUT.eaves) * oo / ho;
    slope([[OUT.u0 - 0.02, OUT.eaves - od, OUT.v0 - 0.0], [OUT.u1 + 0.25, OUT.eaves - od, OUT.v0 - 0.0], [OUT.u1 + 0.25, OUT.ridge, OUT.v0 + ho], [OUT.u0 - 0.02, OUT.ridge, OUT.v0 + ho]]);
    slope([[OUT.u1 + 0.25, OUT.eaves - od, OUT.v1 + oo], [OUT.u0 - 0.02, OUT.eaves - od, OUT.v1 + oo], [OUT.u0 - 0.02, OUT.ridge, OUT.v0 + ho], [OUT.u1 + 0.25, OUT.ridge, OUT.v0 + ho]]);
    add('ridge', (() => { const g = new THREE.CylinderGeometry(0.12, 0.12, OUT.u1 + 0.3, 10, 1, false, 0, Math.PI); g.rotateZ(Math.PI / 2); g.translate((OUT.u1 + 0.23) / 2, OUT.ridge - 0.02, OUT.v0 + ho); return g; })());
    // the outrigger's slope that meets the main roof: a lead valley where it runs into the rear slope
    add('lead', box(OUT.u0, OUT.v0 - 0.3, OUT.u1 + 0.25, OUT.v0 + 0.2, OUT.eaves - 0.02, OUT.eaves + 0.02));
    // conservation rooflight over the stair (rear slope), flush, slim black frame with a glazing bar
    const ru = 2.55, rv = 6.1, rw = 0.55, rl = 0.95, ry = RIDGE - (rv - D / 2) * (RIDGE - EAVES) / (D / 2), ang = Math.atan2(RIDGE - EAVES, D / 2);
    const rl0 = new THREE.Group();
    const fg = new THREE.BoxGeometry(rw + 0.1, 0.06, rl + 0.1), gg = new THREE.BoxGeometry(rw - 0.02, 0.065, rl - 0.02), bar = new THREE.BoxGeometry(0.03, 0.07, rl);
    for (const [g, k] of [[fg, 'rlFrame'], [gg, 'rooflight'], [bar, 'rlFrame']]) { g.rotateX(ang); g.translate(ru, ry + 0.03, rv); add(k, g); }
  }
  // ======================================================== the passage gate (the street's own paving runs up to the shopfronts)
  {
    // the shared passage to the rear north of no. 13: a lockable timber gate (as the proposed site plan)
    add('gate', box(W + 0.05, -0.05, W + 0.95, 0.0, 0, 2.0));
    for (let s = W + 0.12; s < W + 0.92; s += 0.12) add('gate', box(s, -0.08, s + 0.07, -0.05, 0.1, 1.9));
  }

  // ======================================================== assemble
  const clip = M.brick?.clippingPlanes;
  const std = (o) => new THREE.MeshStandardMaterial({ ...o, clippingPlanes: clip });
  const mats = {
    brick: (() => { const m = (M.brick || M.cBrick).clone(); m.color = m.color.clone().multiply(new THREE.Color(0.72, 0.53, 0.5)); m.clippingPlanes = clip; return m; })(),   // a deeper red-brown than Charter House's, as the photos (lean red, never orange)
    gauged: (() => { const m = (M.brick2 || M.brick).clone(); m.color = new THREE.Color(1.22, 0.9, 0.78); m.clippingPlanes = clip; return m; })(),
    stone: M.stone, sill: std({ color: '#efece6', roughness: 0.6 }), step: std({ color: '#86847f', roughness: 0.85 }), reveal: std({ color: '#ece8e1', roughness: 0.9 }),
    frame: std({ color: '#6b7148', roughness: 0.5 }), modillion: std({ color: '#f1eee8', roughness: 0.5 }), door: std({ color: '#2d3b33', roughness: 0.45 }), gate: std({ color: '#26302b', roughness: 0.6 }),
    shop: std({ color: '#2f4a3d', roughness: 0.42 }), shopPanel: std({ color: '#294236', roughness: 0.45 }), brass: std({ color: '#b08d57', roughness: 0.3, metalness: 0.9 }),
    cornice: std({ color: '#2a2b2d', roughness: 0.55 }), gutter: std({ color: '#1c1d1f', roughness: 0.4, metalness: 0.3 }),
    glass: M.glass || new THREE.MeshPhysicalMaterial({ color: '#242c33', roughness: 0.05, metalness: 0.1, envMapIntensity: 1.3, transparent: true, opacity: 0.5, clearcoat: 1, clippingPlanes: clip }),
    slate: M.slate || M.cSlate, ridge: std({ color: '#3e4246', roughness: 0.7 }), lead: std({ color: '#6c7276', roughness: 0.6, metalness: 0.15 }), felt: std({ color: '#3a3b3d', roughness: 0.95 }),
    rooflight: new THREE.MeshStandardMaterial({ color: '#2a3036', roughness: 0.2, metalness: 0, clippingPlanes: clip }), rlFrame: std({ color: '#1f2224', roughness: 0.45, metalness: 0.4 }),
    flags: M.paving || M.stone,
  };
  const meshes = {};
  for (const [k, list] of Object.entries(G)) {
    if (k.startsWith('_')) continue;
    for (const gg of list) if (!gg.userData.brickUV && (k === 'brick' || k === 'gauged' || k === 'stone' || k === 'flags' || k === 'step')) {
      gg.computeVertexNormals(); const p = gg.attributes.position, nn = gg.attributes.normal, uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) { const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)); uv[2 * i] = (ay > 0.7 ? p.getX(i) : ax > 0.7 ? p.getZ(i) : p.getX(i)) / 2.2; uv[2 * i + 1] = (ay > 0.7 ? p.getZ(i) : p.getY(i)) / 2.2; }
      gg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    for (const gg of list) { if (!gg.attributes.uv) gg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(gg.attributes.position.count * 2), 2)); if (!gg.attributes.normal) gg.computeVertexNormals(); }
    const g = mergeGeometries(list, false); if (!g) { console.warn('gub merge', k); continue; }
    const m = new THREE.Mesh(g, mats[k] || M.stone); m.castShadow = !['glass', 'flags'].includes(k); m.receiveShadow = true; m.name = 'gub_' + k;
    if (k === 'rooflight') m.onBeforeRender = (r, sc) => { const mt = m.material; if (!mt.envMap && sc.environment) { mt.envMap = sc.environment; mt.envMapIntensity = 0.13; mt.needsUpdate = true; } };
    group.add(m); meshes[k] = m;
  }
  // hand-painted fascia signs, cream letters on the shopfront green (the shops stay open: Greenhouse Books and Valli)
  for (const f of G._fascia || []) {
    const L = f.s1 - f.s0, cv = document.createElement('canvas'); cv.width = 1024; cv.height = 150; const x = cv.getContext('2d');
    x.fillStyle = '#2f4a3d'; x.fillRect(0, 0, 1024, 150); x.fillStyle = '#efe6cf'; x.font = '600 74px Georgia, "Times New Roman", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    if ('letterSpacing' in x) x.letterSpacing = '8px'; x.fillText(f.name, 512, 80);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const g = new THREE.PlaneGeometry(L - 0.1, 0.42); const c = f.at((f.s0 + f.s1) / 2, 2.69, 0.145);
    const dir = [-1, 0], basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(dir[0], 0, dir[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(f.n[0], 0, f.n[1]));
    basis.setPosition(c[0], c[1], c[2]); g.applyMatrix4(basis); if (basis.determinant() < 0) flipWinding(g);
    const sm = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, clippingPlanes: clip })); sm.name = 'gub_sign'; group.add(sm);
  }
  // rooms behind the glass (light up with the floor)
  const roomTex = new THREE.TextureLoader().load((opts.base || 'assets/') + 'tex/room_atlas.jpg'); roomTex.colorSpace = THREE.SRGBColorSpace;
  const unitRooms = new Map();
  for (const [plot, list] of Object.entries(roomGeo)) {
    const mat = roomMaterial(roomTex); mat.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(mergeGeometries(list, false), mat); mesh.name = 'rooms_' + plot; mesh.renderOrder = 1; mesh.userData.bright = 0.85; mat.uniforms.uBright.value = 0.2; group.add(mesh); unitRooms.set(+plot, mesh);
  }
  // the two shops seen through their windows: plastered walls and ceiling, not the bare brick of the shell
  {
    const sh = [box(0.32, 0.45, 3.97, 6.4, -0.1, 3.12), box(4.03, 0.45, 7.68, 6.4, -0.1, 3.12)];
    const m = new THREE.Mesh(mergeGeometries(sh.map(g => g.toNonIndexed ? (g.index ? g.toNonIndexed() : g) : g), false), new THREE.MeshStandardMaterial({ color: '#cfc4b2', emissive: '#120d08', roughness: 0.9, side: THREE.BackSide, clippingPlanes: clip }));
    m.name = 'gub_shops'; m.receiveShadow = true; group.add(m);
  }
  // floor slabs (seen when a floor is cut open)
  {
    const slab = [];
    for (let f = 0; f < NF; f++) { const y = GUB_LEVELS[f]; slab.push(box(0.3, 0.3, W - 0.3, D - 0.3, y - 0.26, y + 0.02).toNonIndexed()); if (f > 0) slab.push(box(0.3, D - 0.3, OUT.u1 - 0.3, OUT.v1 - 0.3, y - 0.26, y + 0.02).toNonIndexed()); }
    slab.push(box(OUT.u1 + 0.1, D - 0.3, W - 0.3, BACK.v1 - 0.3, -0.26, 0.02).toNonIndexed(), box(0.3, D - 0.3, OUT.u1 + 0.1, OUT.v1 - 0.3, -0.26, 0.02).toNonIndexed());
    const sg = mergeGeometries(slab, false);
    { const p = sg.attributes.position, uv = sg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.6, p.getZ(i) / 1.6); }
    const sm = new THREE.Mesh(sg, M.timber || M.plaster); sm.receiveShadow = true; sm.name = 'gub_slabs'; group.add(sm);
    // the main spine wall (kept, as the heritage statement asks) between the front rooms and the stair, bedroom and bathroom
    const walls = []; for (let f = 1; f < NF; f++) { const y = GUB_LEVELS[f], top = f === 1 ? GUB_LEVELS[2] - 0.26 : EAVES; walls.push(box(0.3, 4.15, 2.55, 4.35, y, top).toNonIndexed(), box(3.45, 4.15, W - 0.3, 4.35, y, top).toNonIndexed(), box(2.55, 4.15, 3.45, 4.35, y + 2.07, top).toNonIndexed()); }   // the spine wall up to the ceiling, with the door from the lobby into the living room
    const wm = new THREE.Mesh(mergeGeometries(walls, false), M.plaster || M.stone); wm.receiveShadow = true; wm.name = 'gub_party'; group.add(wm);
  }
  // picking volumes: a box per home and per floor
  const pick = new THREE.Group(); pick.name = 'pick'; const invis = new THREE.MeshBasicMaterial({ visible: false });
  const unitHit = new Map(), floorHit = [[], [], []];
  for (const u of GUB_UNITS) {
    const yA = u.level, yB = u.floor < NF - 1 ? GUB_LEVELS[u.floor + 1] : EAVES;
    const m = new THREE.Mesh(box(-0.3, -0.3, W + 0.3, OUT.v1 + 0.3, yA + 0.05, yB - 0.05), invis); m.userData.plot = u.plot; m.userData.floor = u.floor; pick.add(m); unitHit.set(u.plot, m);
  }
  for (let f = 0; f < NF; f++) {
    const y = GUB_LEVELS[f], h = (f < NF - 1 ? GUB_LEVELS[f + 1] : EAVES) - y;
    const a = new THREE.Mesh(box(-0.3, -0.3, W + 0.3, OUT.v1 + 0.3, y, y + h), invis); a.userData.floor = f; pick.add(a); floorHit[f].push(a);
  }
  group.add(pick);
  group.updateMatrixWorld(true);
  const W2 = (lp) => lp.clone().applyMatrix4(group.matrixWorld);
  for (const w of windows) { w.pos = W2(w.local); w.normal = new THREE.Vector3(w.n[0], 0, -w.n[1]).applyQuaternion(group.quaternion); }
  return {
    group, meshes, windows, unitRooms, unitHit, floorHit, pick, y0, FH: 3.0, NF, outlinePlan: GUB_OUTLINE.map(([u, v]) => [u, -v]), levels: GUB_LEVELS,
    outlineWorld: GUB_OUTLINE.map(([u, v]) => tw(u, v)), bulbs: [],
    siteWorld: [[-0.05, -0.02], [W + 0.05, -0.02], [W + 0.05, BACK.v1], [-0.05, BACK.v1]].map(([u, v]) => tw(u, v)),
    toWorld: (u, v) => tw(u, -v), local: (u, y, v) => W2(new THREE.Vector3(u, y, -v)), units: GUB_UNITS, eaves: EAVES,
  };
}
