// Tiviot Dale: a new six-storey red-brick block on the corner of Tiviot Dale and Percy Street, Stockport, the "mini Flatiron"
// (Ollier Smurthwaite, A810: planning elevations P_035 to P_038 and the block plan P_005; the developer's CGI). Two red bricks:
// type 1 in stretcher bond above, type 2 for the soldier courses at every floor, the window heads, the arches and the ground floor.
// The ground floor: five tall round brick arches on each street front, green-framed shop glazing with a sign band at the
// springing, dark grey steel columns; the residents' entrance at the north end of Tiviot Dale. Above: green composite windows
// in deep brick reveals, paired over each arch and single at the ends, eleven small windows on the fifth floor, a window on the
// rounded corner at every floor; a brick attic with a projecting cornice and a dark grey pressed aluminium coping; a sedum roof
// with the plant screen and lift overrun set back. No winter gardens (Charlie, 16 Dec).
// Plan frame: local x along Tiviot Dale (south), local z = -v (the building at negative z). Heights above +44.30 m AOD.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TVD_SITE, TVD_UNITS, TVD_LEVELS, TVD_A, TVD_X, TVD_C, TVD_B, TVD_T1, TVD_T2, TVD_CC, TVD_R, TVD_OUTLINE, tvdCorner } from './tvd_data.js?v=1796680000';
import { roomBox } from './building.js?v=1796680000';
import { roomMaterial } from './materials.js?v=1796680000';
import { insetPoly } from './world.js?v=1796680000';

const NF = 6;
const TOP = 19.89;          // top of the coping (+64.19)
const ROOF = 18.55;         // the sedum roof inside the parapet
const GF_TOP = 3.42;        // the type 2 brick base runs up to the first-floor soldier course
const TH_OFF = 61.22;       // model ground = AOD - 61.22 (the Stockport LiDAR fit)

function flipWinding(g) {
  const idx = g.index;
  if (idx) { for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, a); } }
  else for (const name of Object.keys(g.attributes)) { const at = g.attributes[name], k = at.itemSize, arr = at.array; for (let t = 0; t < at.count; t += 3) for (let c = 0; c < k; c++) { const i1 = (t + 1) * k + c, i2 = (t + 2) * k + c, tmp = arr[i1]; arr[i1] = arr[i2]; arr[i2] = tmp; } at.needsUpdate = true; }
  g.computeVertexNormals();
}
function polyArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const [x0, z0] = p[i], [x1, z1] = p[(i + 1) % p.length]; a += x0 * z1 - x1 * z0; } return a / 2; }
const inPoly = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, zi] = poly[i], [xj, zj] = poly[j]; if ((zi > pt[1]) !== (zj > pt[1]) && pt[0] < (xj - xi) * (pt[1] - zi) / (zj - zi) + xi) c = !c; } return c; };

// sedum: a mottled green, ochre and rust mat
function sedumTexture() {
  const cv = document.createElement('canvas'); cv.width = cv.height = 512; const x = cv.getContext('2d');
  x.fillStyle = '#6d7d3f'; x.fillRect(0, 0, 512, 512);
  let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const cols = ['#7f8f45', '#5d6e35', '#8d8a3e', '#9a6a3a', '#6f8a4a', '#a3a04f', '#556431'];
  for (let i = 0; i < 9000; i++) { x.fillStyle = cols[(rnd() * cols.length) | 0]; x.globalAlpha = 0.35 + rnd() * 0.5; const r = 1 + rnd() * 4; x.beginPath(); x.arc(rnd() * 512, rnd() * 512, r, 0, 6.283); x.fill(); }
  x.globalAlpha = 1;
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
// the sign band in each arch: shop names are placeholders on the drawings, so the band stays plain, with the building's name
// over the residents' arch
function signTexture(text) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 128; const x = cv.getContext('2d');
  x.fillStyle = '#7f8f79'; x.fillRect(0, 0, 1024, 128);
  if (text) { x.fillStyle = '#e9e2cf'; x.font = '600 66px "Archivo", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; if ('letterSpacing' in x) x.letterSpacing = '12px'; x.fillText(text, 512, 68); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function tvdBasis() {
  const [ux, uz] = TVD_SITE.u;
  const theta = Math.atan2(-uz, ux), c = Math.cos(theta), sn = Math.sin(theta);
  // local (x, z) -> world: x along u, z along (sin, cos)
  return { theta, tw: (x, z) => [TVD_SITE.origin[0] + x * c + z * sn, TVD_SITE.origin[1] - x * sn + z * c] };
}

export function buildTVD(M, opts = {}) {
  const { groundAt } = opts;
  const B = tvdBasis(), tw = B.tw;
  const group = new THREE.Group(); group.name = 'TiviotDale';
  group.rotation.y = B.theta;
  const y0 = TVD_SITE.aod0 - TH_OFF;   // the residential ground floor, +44.30
  group.position.set(TVD_SITE.origin[0], y0, TVD_SITE.origin[1]);
  group.userData.y0 = y0;
  // the street's level along each front (for the base of the walls and the pavement in front)
  const gAt = (x, z) => { const [wx, wz] = tw(x, z); return (groundAt ? groundAt(wx, wz) : y0) - y0; };
  const G = {}; const add = (k, g) => (G[k] ||= []).push(g.index ? g.toNonIndexed() : g);
  const windows = [], roomGeo = {};
  // the flat behind a window: the one whose outline holds the point, else the nearest on that floor (the draft outlines leave gaps
  // by the east and north walls, and a window there showed the empty shell through it)
  const cen = (P) => [P.reduce((a, q) => a + q[0], 0) / P.length, P.reduce((a, q) => a + q[1], 0) / P.length];
  const unitAt = (f, pt) => TVD_UNITS.find(u => u.floor === f && inPoly(pt, u.poly)) ||
    TVD_UNITS.filter(u => u.floor === f).sort((a, b) => { const ca = cen(a.poly), cb = cen(b.poly); return Math.hypot(ca[0] - pt[0], ca[1] - pt[1]) - Math.hypot(cb[0] - pt[0], cb[1] - pt[1]); })[0];

  // ---- a wall with openings along p0 -> p1, outward normal n; the outer face on the line, D deep inside it.
  // openings: { a, b, y0, y1, kind: 'win' | 'pair' | 'arch' | 'door', floor }
  const facade = (p0, p1, n, openings, yA, yB, mat, D = 0.45) => {
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), dir = [(p1[0] - p0[0]) / len, (p1[1] - p0[1]) / len];
    const sh = new THREE.Shape([new THREE.Vector2(0, yA), new THREE.Vector2(len, yA), new THREE.Vector2(len, yB), new THREE.Vector2(0, yB)]);
    for (const o of openings) {
      const h = new THREE.Path();
      if (o.kind === 'arch') { const r = (o.b - o.a) / 2, sp = o.y1 - r; h.moveTo(o.a, o.y0); h.lineTo(o.b, o.y0); h.absarc((o.a + o.b) / 2, sp, r, 0, Math.PI, false); h.lineTo(o.a, o.y0); }
      else { h.moveTo(o.a, o.y0); h.lineTo(o.b, o.y0); h.lineTo(o.b, o.y1); h.lineTo(o.a, o.y1); h.lineTo(o.a, o.y0); }
      sh.holes.push(h);
    }
    const g = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 16 });
    const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(dir[0], 0, dir[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0], 0, n[1]));
    const m = basis.clone(); m.setPosition(p0[0] - n[0] * D, 0, p0[1] - n[1] * D);
    g.applyMatrix4(m);
    const p = g.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[2 * i] = ((p.getX(i) - p0[0]) * dir[0] + (p.getZ(i) - p0[1]) * dir[1] + ((p.getX(i) - p0[0]) * n[0] + (p.getZ(i) - p0[1]) * n[1])) / 2.2; uv[2 * i + 1] = p.getY(i) / 2.2; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.userData.brickUV = true;
    if (m.determinant() < 0) flipWinding(g);
    add(mat, g);
    const at = (s, y, d) => [p0[0] + dir[0] * s + n[0] * d, y, p0[1] + dir[1] * s + n[1] * d];
    const piece = (s0, s1, ya, yb, d0, d1, key) => {
      const a = at(s0, ya, d0), b = at(s1, yb, d1);
      const g2 = new THREE.BoxGeometry(Math.max(0.01, s1 - s0), Math.max(0.01, yb - ya), Math.max(0.01, Math.abs(d1 - d0)));
      const mm = basis.clone(); mm.setPosition((a[0] + b[0]) / 2, (ya + yb) / 2, (a[2] + b[2]) / 2); g2.applyMatrix4(mm); if (mm.determinant() < 0) flipWinding(g2); add(key, g2);
    };
    const archPiece = (c, spring, rIn, rOut, d0, d1, key) => {
      const s = new THREE.Shape(); s.absarc(c, spring, rOut, 0, Math.PI, false);
      if (rIn > 0) { s.lineTo(c - rIn, spring); s.absarc(c, spring, rIn, Math.PI, 0, true); s.lineTo(c + rOut, spring); } else s.lineTo(c + rOut, spring);
      const eg = new THREE.ExtrudeGeometry(s, { depth: Math.abs(d1 - d0), bevelEnabled: false, curveSegments: 18 });
      const mm = basis.clone(); const o0 = at(0, 0, Math.min(d0, d1)); mm.setPosition(o0[0], 0, o0[2]); eg.applyMatrix4(mm); if (mm.determinant() < 0) flipWinding(eg); add(key, eg);
    };
    for (const o of openings) {
      if (o.kind === 'curveHole') continue;   // the rounded corner glazes its own openings
      const w = o.b - o.a, c = (o.a + o.b) / 2, fr = 0.065, dG = -0.24;   // the glass sits 0.24 m back in a deep brick reveal
      // the reveal: brick returns into the opening (the wall is only 0.45 m), and a plaster lining past the frame
      if (o.kind === 'arch') {
        const r = w / 2, sp = o.y1 - r;
        // the shopfront: a green frame and glazing, a transom and a sign band at the springing, glass in the head
        piece(o.a, o.a + 0.09, o.y0, sp, dG - 0.06, dG + 0.03, 'frame'); piece(o.b - 0.09, o.b, o.y0, sp, dG - 0.06, dG + 0.03, 'frame');
        piece(o.a, o.b, o.y0, o.y0 + 0.12, dG - 0.06, dG + 0.03, 'frame');
        piece(o.a + 0.05, o.b - 0.05, o.y0 + 0.1, sp - 0.42, dG - 0.035, dG - 0.025, 'glass');
        piece(c - 0.04, c + 0.04, o.y0 + 0.1, sp - 0.42, dG - 0.06, dG + 0.03, 'frame');   // the door / glazing mullion
        piece(o.a, o.b, sp - 0.46, sp - 0.38, dG - 0.06, dG + 0.03, 'frame');
        // the sign band between the transom and the springing
        piece(o.a + 0.06, o.b - 0.06, sp - 0.38, sp + 0.02, dG - 0.02, dG + 0.0, o.sign || 'signPlain');
        // the arch head: a solid pale sage-green panel (the CGI), framed
        archPiece(c, sp + 0.02, 0, r - 0.02, dG - 0.04, dG - 0.02, 'panel');
        archPiece(c, sp + 0.02, r - 0.08, r, dG - 0.06, dG + 0.03, 'frame');
        // the type 2 brick arch ring, flush with the face, and the reveal soffit
        archPiece(c, sp, r, r + 0.22, -0.01, 0.025, 'band');
        if (o.plot == null) continue;
      } else if (o.kind === 'door') {
        piece(o.a, o.b, o.y0, o.y1, dG - 0.06, dG + 0.02, 'frame');
        piece(o.a + 0.12, o.b - 0.12, o.y0 + 0.12, o.y1 - 0.12, dG - 0.08, dG + 0.03, 'glass');
        piece(o.a - 0.05, o.b + 0.05, o.y1, o.y1 + 0.24, -0.015, 0.03, 'band');
        continue;
      } else {
        // green composite window: frame, a mullion on a pair, an opening light at the top, a dark grey pressed aluminium sill
        piece(o.a, o.a + fr, o.y0, o.y1, dG - 0.07, dG + 0.02, 'frame'); piece(o.b - fr, o.b, o.y0, o.y1, dG - 0.07, dG + 0.02, 'frame');
        piece(o.a, o.b, o.y0, o.y0 + fr, dG - 0.07, dG + 0.02, 'frame'); piece(o.a, o.b, o.y1 - fr, o.y1, dG - 0.07, dG + 0.02, 'frame');
        if (o.kind === 'pair') piece(c - 0.045, c + 0.045, o.y0, o.y1, dG - 0.08, dG + 0.02, 'frame');
        const tr = o.y1 - 0.62;   // transom
        piece(o.a, o.b, tr - 0.03, tr + 0.03, dG - 0.08, dG + 0.02, 'frame');
        piece(o.a + 0.02, o.b - 0.02, o.y0 + 0.02, o.y1 - 0.02, dG - 0.045, dG - 0.035, 'glass');
        piece(o.a - 0.04, o.b + 0.04, o.y0 - 0.06, o.y0, -0.03, dG + 0.02, 'coping');   // sill
        piece(o.a - 0.06, o.b + 0.06, o.y1, o.y1 + 0.225, -0.012, 0.02, 'band');          // soldier-course head
      }
      // the room behind the glass (lit with the floor) and the window record for the window views
      const pt = at(c, 0, -1.2), f = o.floor, u = f > 0 ? unitAt(f, [pt[0], pt[2]]) : null;
      if (!u) continue;
      const hh = o.y1 - o.y0, wp = at(c, o.y0 + hh / 2, 0);
      windows.push({ id: `${u.plot}-${windows.length}`, plot: u.plot, floor: f, local: new THREE.Vector3(wp[0], wp[1], wp[2]), n: [n[0], -n[1]], w, h: hh });
      const fy = TVD_LEVELS[f], rg = roomBox(Math.max(0.1, o.a - 0.45), fy + 0.02, D, Math.min(len - 0.1, o.b + 0.45), fy + 2.55, 3.2, hh > 1.8 ? 0 : 1, (u.plot * 7.3) % 1);
      const rm = new THREE.Matrix4().makeBasis(new THREE.Vector3(dir[0], 0, dir[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-n[0], 0, -n[1]));
      rm.setPosition(p0[0], 0, p0[1]); rg.applyMatrix4(rm); (roomGeo[u.plot] ||= []).push(rg);
    }
    // soldier courses at every floor and the cornice, across the whole face (broken at nothing: no band crosses glass here)
    for (let f = 1; f < NF; f++) { const y = TVD_LEVELS[f] - 0.3; piece(0, len, y, y + 0.225, -0.01, 0.022, 'band'); }
    piece(-0.02, len + 0.02, 18.62, 18.86, 0, 0.06, 'band');                  // a stepped brick cornice under the attic band
    piece(-0.06, len + 0.06, 18.86, 19.08, 0, 0.14, 'band');
    piece(-0.1, len + 0.1, 19.08, 19.3, 0, 0.22, 'band');
    piece(-0.12, len + 0.12, 19.74, TOP, -D - 0.04, 0.06, 'coping');          // the pressed aluminium coping
    return { at, piece, dir, len };
  };

  // ---- the openings on each front, from the elevations (positions in metres along the face)
  const L = TVD_LEVELS, ARCH = { y0: -0.95, y1: 3.12 };
  const upper = (cols, singlesTop) => {
    const out = [];
    for (let f = 1; f <= 4; f++) for (const [c, k] of cols) { const w = k === 'pair' ? 2.0 : 0.95; out.push({ a: c - w / 2, b: c + w / 2, y0: L[f] + 0.3, y1: L[f] + 2.28, kind: k, floor: f }); }
    for (const c of singlesTop) out.push({ a: c - 0.475, b: c + 0.475, y0: L[5] + 0.3, y1: L[5] + 2.35, kind: 'win', floor: 5 });
    return out;
  };
  const pairsTop = (cs) => cs.flatMap(c => [c - 0.73, c + 0.73]);
  const arches = (cs, w = 2.5) => cs.map(c => ({ a: c - w / 2, b: c + w / 2, ...ARCH, kind: 'arch' }));
  // Tiviot Dale (A -> T1): a single at the north end, five pairs over the five arches; the residents' door at the north end
  const WP = [3.95, 6.86, 9.79, 12.72, 15.65];
  const west = { p0: TVD_A, p1: TVD_T1, n: [0, 1],
    up: upper([[1.5, 'win'], ...WP.map(c => [c, 'pair'])], [1.5, ...pairsTop(WP)]),
    gf: [{ a: 0.95, b: 2.05, y0: 0, y1: 2.55, kind: 'door' }, ...arches(WP)] };
  // Percy Street (T2 -> C): five pairs over five arches from the corner, a single and a service door at the east end
  const PP = [1.45, 4.38, 7.31, 10.24, 13.17];
  const percy = { p0: TVD_T2, p1: TVD_C, n: [0.954, -0.2998],
    up: upper([...PP.map(c => [c, 'pair']), [15.6, 'win']], [...pairsTop(PP), 15.6]),
    gf: [...arches(PP), { a: 15.05, b: 16.15, y0: -0.78, y1: 1.9, kind: 'door' }] };
  // the east wall (C -> B): single, two pairs, single; two arches between two windows below
  const EP = [3.6, 6.6];
  const east = { p0: TVD_C, p1: TVD_B, n: [-(TVD_B[1] - TVD_C[1]) / 11.173, (TVD_B[0] - TVD_C[0]) / 11.173],
    up: upper([[1.1, 'win'], ...EP.map(c => [c, 'pair']), [9.6, 'win']], [1.1, ...pairsTop(EP), 9.6]),
    gf: [{ a: 0.62, b: 1.58, y0: 0.6, y1: 2.6, kind: 'win', floor: 0 }, ...arches(EP, 2.3), { a: 9.12, b: 10.08, y0: 0.6, y1: 2.6, kind: 'win', floor: 0 }] };
  // the north wall (B -> A): single, five pairs, single; twelve small windows on the fifth floor; plain stack-bond brick below
  const NP = [4.5, 7.5, 10.5, 13.5, 16.5];
  const north = { p0: TVD_B, p1: TVD_A, n: [-(TVD_A[1] - TVD_B[1]) / 21.715, (TVD_A[0] - TVD_B[0]) / 21.715],
    up: upper([[1.5, 'win'], ...NP.map(c => [c, 'pair']), [20.2, 'win']], [1.5, ...pairsTop(NP), 20.2]), gf: [] };
  // the arches run down to the pavement, which falls about a metre from the north end of Tiviot Dale to the far end of Percy Street
  for (const F of [west, percy, east]) {
    const len = Math.hypot(F.p1[0] - F.p0[0], F.p1[1] - F.p0[1]), d = [(F.p1[0] - F.p0[0]) / len, (F.p1[1] - F.p0[1]) / len];
    for (const o of F.gf) if (o.kind === 'arch') { const c = (o.a + o.b) / 2; o.y0 = gAt(F.p0[0] + d[0] * c + F.n[0] * 1.2, F.p0[1] + d[1] * c + F.n[1] * 1.2) + 0.14; }
  }
  for (const F of [west, percy, east, north]) {
    facade(F.p0, F.p1, F.n, F.gf, -3.2, GF_TOP, 'brick2');
    facade(F.p0, F.p1, F.n, F.up, GF_TOP, TOP - 0.15, 'brick');
  }
  // ---- the rounded corner: nine facets, a window across the middle three at every floor, solid brick below
  {
    const arc = tvdCorner(9);
    for (let i = 0; i < arc.length - 1; i++) {
      const p0 = arc[i], p1 = arc[i + 1], mx = (p0[0] + p1[0]) / 2 - TVD_CC[0], mz = (p0[1] + p1[1]) / 2 - TVD_CC[1], ml = Math.hypot(mx, mz), n = [mx / ml, mz / ml];
      const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      const mid = i >= 3 && i <= 5;
      const ops = [];
      if (mid) for (let f = 1; f <= 5; f++) ops.push({ a: -0.001, b: len + 0.001, y0: L[f] + 0.3, y1: L[f] + (f === 5 ? 2.35 : 2.28), kind: 'curve', floor: f });
      // the facets meet at a slight angle: extend each a few mm so no slot shows between them
      const e = 0.012, q0 = [p0[0] - (p1[0] - p0[0]) / len * e, p0[1] - (p1[1] - p0[1]) / len * e], q1 = [p1[0] + (p1[0] - p0[0]) / len * e, p1[1] + (p1[1] - p0[1]) / len * e];
      const F = facade(q0, q1, n, ops.map(o => ({ ...o, a: o.a + e, b: o.b + e, kind: 'curveHole' })), GF_TOP, TOP - 0.15, 'brick');
      facade(q0, q1, n, [], -3.2, GF_TOP, 'brick2');
      if (mid) for (let f = 1; f <= 5; f++) {
        const y0w = L[f] + 0.3, y1w = L[f] + (f === 5 ? 2.35 : 2.28), s0 = e, s1 = e + len;
        F.piece(s0, s1, y0w + 0.02, y1w - 0.02, -0.285, -0.275, 'glass');
        F.piece(s0, s1, y0w, y0w + 0.065, -0.31, -0.22, 'frame'); F.piece(s0, s1, y1w - 0.065, y1w, -0.31, -0.22, 'frame');
        F.piece(s0, s1, y1w - 0.65, y1w - 0.59, -0.32, -0.22, 'frame');
        if (i === 3) F.piece(s0, s0 + 0.065, y0w, y1w, -0.31, -0.22, 'frame');
        if (i === 5) F.piece(s1 - 0.065, s1, y0w, y1w, -0.31, -0.22, 'frame');
        F.piece(s0 - 0.01, s1 + 0.01, y0w - 0.06, y0w, -0.03, -0.24, 'coping');
        F.piece(s0, s1, y1w, y1w + 0.225, -0.012, 0.02, 'band');
        if (i === 4) {   // the window record and the room behind for the corner flat
          const pt = F.at(len / 2, 0, -1.2), u = unitAt(f, [pt[0], pt[2]]);
          if (u) { const wp = F.at(len / 2, (y0w + y1w) / 2, 0); windows.push({ id: `${u.plot}-c`, plot: u.plot, floor: f, local: new THREE.Vector3(wp[0], wp[1], wp[2]), n: [n[0], -n[1]], w: 1.0, h: y1w - y0w }); }
        }
      }
    }
  }

  // ---- the ground floor slab, the floors and the roof
  const ccw = polyArea(TVD_OUTLINE) > 0 ? TVD_OUTLINE : TVD_OUTLINE.slice().reverse();
  const inner = insetPoly(ccw, 0.45) || ccw;
  const shapeOf = (poly) => new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
  const slab = (poly, y, t, key) => { const g = new THREE.ExtrudeGeometry(shapeOf(poly), { depth: t, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y - t, 0); add(key, g); };
  slab(inner, -0.78, 0.3, 'floorGF');                       // the commercial floor (+43.52)
  for (let f = 1; f < NF; f++) slab(inner, L[f], 0.3, 'slab');
  slab(inner, ROOF, 0.4, 'sedum');
  { // the attic's inner face above the roof, so the parapet reads as a wall from the roof side
    const P = inner; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.01) continue; const g = new THREE.BoxGeometry(l, TOP - 0.15 - ROOF, 0.04); g.rotateY(-Math.atan2(b[1] - a[1], b[0] - a[0])); g.translate((a[0] + b[0]) / 2, (ROOF + TOP - 0.15) / 2, (a[1] + b[1]) / 2); add('render', g); } }
  // plant screen (green louvres) and the lift overrun, set back from the fronts (roof plan T_026)
  {
    const box = (cx, cz, w, d, h, rot, key) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(rot); g.translate(cx, ROOF + h / 2, cz); add(key, g); };
    box(8.2, -12.6, 4.6, 3.2, 1.8, 0, 'louvre');
    box(5.0, -15.8, 2.4, 2.6, 1.6, 0, 'render');
    box(10.8, -9.4, 1.0, 1.0, 0.9, 0, 'coping');   // smoke vent
  }
  // the pavement in front of both street fronts: freshly laid flags, flush with the shop floors, over the sloping street
  {
    const strip = (p0, p1, n, w) => {
      const pts = [p0, p1, [p1[0] + n[0] * w, p1[1] + n[1] * w], [p0[0] + n[0] * w, p0[1] + n[1] * w]];
      const ys = pts.map(([x, z]) => gAt(x, z)), ya = Math.max(...ys);
      const g = new THREE.BufferGeometry(); const v = [];
      const P3 = pts.map(([x, z], k) => [x, Math.max(ys[k], ya - 0.5) + 0.03, z]);
      v.push(...P3[0], ...P3[2], ...P3[1], ...P3[0], ...P3[3], ...P3[2]);
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); add('paving', g);
    };
    void strip;
  }

  // ---- materials
  const clip = M.brick?.clippingPlanes;
  const std = (o) => new THREE.MeshStandardMaterial({ ...o, clippingPlanes: clip });
  const brickT2 = (() => { const m = (M.brick2 || M.brick).clone(); m.color = new THREE.Color().setRGB(0.96, 0.8, 0.76); m.clippingPlanes = clip; m.side = THREE.DoubleSide; return m; })();   // type 2: a deeper red
  const signMat = (txt) => std({ map: signTexture(txt), roughness: 0.6, metalness: 0.2 });
  const sedum = sedumTexture(); sedum.repeat.set(1 / 2.5, 1 / 2.5);
  const mats = {
    brick: M.brick, brick2: brickT2, band: brickT2,
    frame: std({ color: '#8d9c86', roughness: 0.5, metalness: 0.15 }),   // pale sage-green composite frames (the CGI)
    panel: std({ color: '#a3b09b', roughness: 0.7, metalness: 0.05 }),
    glass: M.glass, steel: std({ color: '#3a3d40', roughness: 0.5, metalness: 0.5 }), coping: std({ color: '#3d4044', roughness: 0.45, metalness: 0.5 }),
    signPlain: signMat(''), signName: signMat('TIVIOT DALE'),
    floorGF: std({ color: '#cfc8bd', roughness: 0.8 }), slab: M.plaster, render: std({ color: '#8d8478', roughness: 0.9 }),
    sedum: std({ map: sedum, roughness: 1 }), louvre: std({ color: '#4c6a57', roughness: 0.55, metalness: 0.3 }), paving: M.paving || M.pavers,
  };
  const meshes = {};
  for (const [k, list] of Object.entries(G)) {
    for (const gg of list) if (!gg.userData.brickUV && (k === 'brick' || k === 'brick2' || k === 'band')) {
      gg.computeVertexNormals(); const p = gg.attributes.position, nn = gg.attributes.normal, uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) { const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)); uv[2 * i] = (ay > 0.7 ? p.getX(i) : ax > 0.7 ? p.getZ(i) : p.getX(i)) / 2.2; uv[2 * i + 1] = (ay > 0.7 ? p.getZ(i) : p.getY(i)) / 2.2; }
      gg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    if (k === 'sedum' || k === 'floorGF' || k === 'slab') for (const gg of list) { const p = gg.attributes.position, uv = gg.attributes.uv; if (uv) for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), p.getZ(i)); }
    for (const gg of list) { if (!gg.attributes.uv) gg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(gg.attributes.position.count * 2), 2)); if (!gg.attributes.normal) gg.computeVertexNormals(); }
    const g = mergeGeometries(list, false); if (!g) { console.warn('tvd merge', k); continue; }
    const m = new THREE.Mesh(g, mats[k] || M.stone); m.castShadow = !['glass', 'paving', 'sedum'].includes(k); m.receiveShadow = true; m.name = 'tvd_' + k;
    if (k === 'signName') m.name = 'tvd_sign';
    group.add(m); meshes[k] = m;
  }
  // the residents' arch carries the building's name in its sign band (the first arch on Tiviot Dale, as the elevation)
  {
    const c = WP[0], r = 1.25, sp = ARCH.y1 - r, dG = -0.24;
    const g = new THREE.PlaneGeometry(2.5 - 0.12, 0.4); const sm = new THREE.Mesh(g, mats.signName);
    sm.position.set(c, sp - 0.18, dG + 0.012); sm.name = 'tvd_name'; group.add(sm);
  }
  // rooms behind the glass (light up with the floor)
  const roomTex = new THREE.TextureLoader().load((opts.base || 'assets/') + 'tex/room_atlas.jpg'); roomTex.colorSpace = THREE.SRGBColorSpace;
  const unitRooms = new Map();
  for (const [plot, list] of Object.entries(roomGeo)) {
    const mat = roomMaterial(roomTex); mat.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(mergeGeometries(list, false), mat); mesh.name = 'rooms_' + plot; mesh.renderOrder = 1; mesh.userData.bright = 0.85; mat.uniforms.uBright.value = 0.2; group.add(mesh); unitRooms.set(+plot, mesh);
  }
  // picking volumes: each flat's own outline, and each floor's
  const pick = new THREE.Group(); pick.name = 'pick'; const invis = new THREE.MeshBasicMaterial({ visible: false });
  const unitHit = new Map(), floorHit = [[], [], [], [], [], []];
  const extrude = (poly, ya, yb) => { const pp = polyArea(poly) > 0 ? poly : poly.slice().reverse(); const g = new THREE.ExtrudeGeometry(shapeOf(pp), { depth: yb - ya, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, ya, 0); return g; };
  for (const u of TVD_UNITS) { const m = new THREE.Mesh(extrude(u.poly, u.level + 0.05, u.level + 2.85), invis); m.userData.plot = u.plot; m.userData.floor = u.floor; pick.add(m); unitHit.set(u.plot, m); }
  for (let f = 0; f < NF; f++) { const m = new THREE.Mesh(extrude(ccw, f === 0 ? -0.78 : L[f], f < NF - 1 ? L[f + 1] : ROOF), invis); m.userData.floor = f; pick.add(m); floorHit[f].push(m); }
  group.add(pick);
  group.updateMatrixWorld(true);
  const W2 = (lp) => lp.clone().applyMatrix4(group.matrixWorld);
  for (const w of windows) { w.pos = W2(w.local); w.normal = new THREE.Vector3(w.n[0], 0, -w.n[1]).applyQuaternion(group.quaternion); }
  return {
    group, meshes, windows, unitRooms, unitHit, floorHit, pick, y0, FH: 2.925, NF, levels: TVD_LEVELS,
    outlinePlan: TVD_OUTLINE.map(([x, z]) => [x, z]), outlineWorld: TVD_OUTLINE.map(([x, z]) => tw(x, z)), bulbs: [],
    siteWorld: (insetPoly(ccw, -0.3) || ccw).map(([x, z]) => tw(x, z)),
    toWorld: (x, z) => tw(x, z), local: (x, y, v) => W2(new THREE.Vector3(x, y, -v)), units: TVD_UNITS, eaves: TOP,
  };
}
