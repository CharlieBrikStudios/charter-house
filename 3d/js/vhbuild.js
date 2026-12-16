// Venture House, Cross Street, Macclesfield: the four-storey mill on the corner of Cross Street and Half Street as approved
// for conversion to 30 flats (SJS drawings P001–P301, elevations P700 Rev E; external works 26/0464/FUL). Restored red brick,
// black-framed windows under segmental brick heads, a hipped slate roof with new chimneys and PV on the courtyard slope, the
// approved through-colour white render (K-Rend, Limestone White) on the Cross Street end of the wing and round the courtyard,
// "VENTURE HOUSE" down the corner band, and a low wall with railings along Cross Street where the outrigger comes down.
// FIRST DRAFT (16 Dec 2026): footprint from the GA plans checked against OpenStreetMap; window bays read off P700.
// Built in the sheet frame: local x = s (along Cross Street, north to south), local z = t (back from the Cross Street face, west).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VH_SITE, VH_FH, VH_UNITS, VH_LEVELS, VH_L, VH_D, VH_WS, VH_WT, VH_XS, VH_XT } from './vh_data.js?v=1796680000';
import { roomBox } from './building.js?v=1796680000';
import { roomMaterial } from './materials.js?v=1796680000';
import { insetPoly } from './world.js?v=1796680000';

const FH = VH_FH, NF = 4, LV = VH_LEVELS;
const EAV = 11.1;   // top of the brickwork (eaves line 11.30 on P700)
// clockwise in (s, t) with t down: outward = (dz, -dx)
export const VH_OUTLINE = [[0, 0], [VH_L, 0], [VH_L, VH_XT], [VH_XS, VH_XT], [VH_XS, VH_WT], [VH_WS, VH_WT], [VH_WS, VH_D], [0, VH_D]];
const WHITE_S = 33.1;   // the white band on the Cross Street front runs from here to the Half Street corner
const WHITE_T = 4.5;    // and round the corner onto Half Street this far

function letterTexture(text) {
  const c = document.createElement('canvas'); c.width = 192; c.height = 2304; const x = c.getContext('2d');
  x.clearRect(0, 0, c.width, c.height); x.fillStyle = '#2b2b2d'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.font = '600 150px "Archivo", "Helvetica Neue", Arial, sans-serif';
  const L = [...text]; const step = c.height / L.length;
  L.forEach((ch, i) => { if (ch !== ' ') x.fillText(ch, c.width / 2, step * (i + 0.5)); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildVH(M, opts = {}) {
  const { groundAt } = opts;
  const theta = Math.atan2(-VH_SITE.u[1], VH_SITE.u[0]);
  const group = new THREE.Group(); group.name = 'VentureHouse';
  group.rotation.y = theta;
  const tw = (s, t) => { const c = Math.cos(theta), sn = Math.sin(theta); return [VH_SITE.origin[0] + s * c + t * sn, VH_SITE.origin[1] - s * sn + t * c]; };
  // FFL 0.000 sits just above the pavement at the Cross Street / Half Street corner (P700: the street falls north and east)
  const y0 = groundAt(...tw(VH_L - 0.5, -1.0)) + 0.15;
  group.position.set(VH_SITE.origin[0], y0, VH_SITE.origin[1]);
  group.userData.y0 = y0;
  const G = {}; const add = (k, g) => (G[k] ||= []).push(g.index ? g.toNonIndexed() : g);
  const gl = (s, t) => groundAt(...tw(s, t)) - y0;
  const box = (s0, t0, s1, t1, ya, yb) => { const g = new THREE.BoxGeometry(Math.max(0.01, Math.abs(s1 - s0)), Math.max(0.01, yb - ya), Math.max(0.01, Math.abs(t1 - t0))); g.translate((s0 + s1) / 2, (ya + yb) / 2, (t0 + t1) / 2); return g; };
  const windows = [], roomGeo = {};
  // ---- a wall with openings along p0 -> p1 (sheet s, t), outward normal n; openings {a, b, y0, y1, kind, grid, plot, floor}
  const facade = (p0, p1, n, openings, yTop, mat = 'brick', yBase = -0.4, gableTo = null) => {
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), dir = [(p1[0] - p0[0]) / len, (p1[1] - p0[1]) / len];
    const pts = [new THREE.Vector2(0, yBase), new THREE.Vector2(len, yBase), new THREE.Vector2(len, yTop)];
    if (gableTo) pts.push(new THREE.Vector2(len / 2, gableTo));
    pts.push(new THREE.Vector2(0, yTop));
    const sh = new THREE.Shape(pts);
    for (const o of openings) { const h = new THREE.Path(); if (o.arch) { h.moveTo(o.a, o.y0); h.lineTo(o.b, o.y0); h.lineTo(o.b, o.y1 - (o.b - o.a) / 2); h.absarc((o.a + o.b) / 2, o.y1 - (o.b - o.a) / 2, (o.b - o.a) / 2, 0, Math.PI, false); h.lineTo(o.a, o.y0); } else { h.moveTo(o.a, o.y0); h.lineTo(o.b, o.y0); h.lineTo(o.b, o.y1); h.lineTo(o.a, o.y1); h.lineTo(o.a, o.y0); } sh.holes.push(h); }
    const D = 0.34, g = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 10 });
    const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(dir[0], 0, dir[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0], 0, n[1]));
    const m = basis.clone(); m.setPosition(p0[0] - n[0] * D, 0, p0[1] - n[1] * D);
    g.applyMatrix4(m);
    const p = g.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[2 * i] = (p.getX(i) * Math.abs(dir[0]) + p.getZ(i) * Math.abs(dir[1])) / 2.2 + (Math.abs(n[0]) > 0.5 ? 0 : 0); uv[2 * i + 1] = p.getY(i) / 2.2; }
    // side faces of reveals get the same brick: map them by height and depth
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.userData.brickUV = true;
    // winding: the basis may be mirrored (dir x up = -n) -> flip so faces point outwards
    if (new THREE.Vector3(dir[0], 0, dir[1]).cross(new THREE.Vector3(0, 1, 0)).dot(new THREE.Vector3(n[0], 0, n[1])) < 0) {
      const idx = g.index; if (idx) { for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, a); } }
      else { const pa = g.attributes.position.array, ua = g.attributes.uv.array; for (let i = 0; i < pa.length; i += 9) for (let k = 0; k < 3; k++) { const t = pa[i + 3 + k]; pa[i + 3 + k] = pa[i + 6 + k]; pa[i + 6 + k] = t; } for (let i = 0; i < ua.length; i += 6) for (let k = 0; k < 2; k++) { const t = ua[i + 2 + k]; ua[i + 2 + k] = ua[i + 4 + k]; ua[i + 4 + k] = t; } }
      g.computeVertexNormals();
    }
    add(mat, g);
    const at = (s, y, d) => [p0[0] + dir[0] * s + n[0] * d, y, p0[1] + dir[1] * s + n[1] * d];
    const piece = (s0, s1, ya, yb, d0, d1, key) => {
      const a = at(s0, ya, d0), b = at(s1, yb, d1);
      const g2 = new THREE.BoxGeometry(Math.max(0.01, s1 - s0), Math.max(0.01, yb - ya), Math.max(0.01, Math.abs(d1 - d0)));
      const mm = basis.clone(); mm.setPosition((a[0] + b[0]) / 2, (ya + yb) / 2, (a[2] + b[2]) / 2); g2.applyMatrix4(mm); add(key, g2);
    };
    for (const o of openings) {
      const w = o.b - o.a, h = o.y1 - o.y0, c = (o.a + o.b) / 2, fr = 0.06, dIn = -0.13;
      if (o.kind === 'arch') {   // the vehicle archway: dark steel gate set back in the reveal, soffit above
        const nb = Math.round(w / 0.14);
        for (let i = 0; i <= nb; i++) { const s = o.a + 0.05 + (w - 0.1) * i / nb; piece(s - 0.018, s + 0.018, o.y0, o.y1 - 0.25, -0.3, -0.26, 'frame'); }
        piece(o.a, o.b, o.y0 + 0.08, o.y0 + 0.16, -0.31, -0.25, 'frame'); piece(o.a, o.b, o.y1 - 0.32, o.y1 - 0.24, -0.31, -0.25, 'frame'); piece(o.a, o.b, 1.2, 1.28, -0.31, -0.25, 'frame');
        piece(o.a - 0.22, o.b + 0.22, o.y1, o.y1 + 0.23, -0.02, 0.05, 'band');   // soldier course over the opening
        continue;
      }
      if (o.kind === 'door') {
        piece(o.a, o.b, o.y0, o.y1, dIn - 0.05, dIn, o.mat || 'door');
        piece(o.a + 0.1, o.b - 0.1, o.y1 - 0.42, o.y1 - 0.08, dIn + 0.005, dIn + 0.01, 'glass');   // fanlight
        piece(o.a - 0.08, o.b + 0.08, o.y1, o.y1 + 0.2, -0.02, 0.06, o.head || 'sill');
        if (o.plot != null && o.light !== false) (G._doorLights ||= []).push(at(o.b + 0.32, o.y0 + 2.05, 0.08));
        continue;
      }
      // window: dark aluminium frame with a glazing-bar grid, stone sill, soldier-course or stone head
      piece(o.a, o.a + fr, o.y0, o.y1, dIn - 0.06, dIn + 0.02, 'frame'); piece(o.b - fr, o.b, o.y0, o.y1, dIn - 0.06, dIn + 0.02, 'frame');
      piece(o.a, o.b, o.y0, o.y0 + fr, dIn - 0.06, dIn + 0.02, 'frame'); piece(o.a, o.b, o.y1 - fr, o.y1, dIn - 0.06, dIn + 0.02, 'frame');
      const [gc, gr] = o.grid || [4, 4];
      for (let i = 1; i < gc; i++) { const s = o.a + w * i / gc; piece(s - 0.016, s + 0.016, o.y0, o.y1, dIn - 0.045, dIn + 0.005, 'frame'); }
      for (let i = 1; i < gr; i++) { const y = o.y0 + h * i / gr; piece(o.a, o.b, y - 0.016, y + 0.016, dIn - 0.045, dIn + 0.005, 'frame'); }
      piece(o.a + 0.02, o.b - 0.02, o.y0 + 0.02, o.y1 - 0.02, dIn - 0.03, dIn - 0.02, 'glass');
      piece(o.a - 0.08, o.b + 0.08, o.y0 - 0.1, o.y0, -0.03, 0.08, 'sill');
      if (o.head === 'stone') piece(o.a - 0.1, o.b + 0.1, o.y1, o.y1 + 0.18, -0.02, 0.04, 'sill');
      else piece(o.a - 0.06, o.b + 0.06, o.y1, o.y1 + 0.24, -0.015, 0.035, 'band');
      if (o.plot == null) continue;
      const wp = at(c, o.y0 + h / 2, 0); windows.push({ id: o.id, plot: o.plot, floor: o.floor, local: new THREE.Vector3(wp[0], wp[1], wp[2]), n: [n[0], -n[1]], w, h });
      const fy = o.fy ?? o.floor * FH, rg = roomBox(o.a - 0.5, fy + 0.02, 0.38, o.b + 0.5, fy + (o.ch || FH) - 0.25, 3.4, h > 1.8 ? 0 : 1, (o.plot * 7.3) % 1);
      const rm = new THREE.Matrix4().makeBasis(new THREE.Vector3(dir[0], 0, dir[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-n[0], 0, -n[1]));
      rm.setPosition(p0[0], 0, p0[1]);
      // roomBox is built for a right-handed (x, y, z-in) frame; mirror-safe: keep it double sided
      rg.applyMatrix4(rm); (roomGeo[o.plot] ||= []).push(rg);
    }
  };


  // ======================================================== openings, face by face
  const unitAt = (f, s, t) => VH_UNITS.find(u => u.floor === f && s > u.fp[0] - 0.35 && s < u.fp[2] + 0.35 && t > -u.fp[3] - 0.35 && t < -u.fp[1] + 0.35);
  const WW = 1.3, WH = 1.72;
  const win = (f, s, t, a, o = {}) => { const u = unitAt(f, s, t), y = LV[f] + (o.dy ?? 0.3); return { a: a - (o.w ?? WW) / 2, b: a + (o.w ?? WW) / 2, y0: o.y0 ?? y, y1: (o.y0 ?? y) + (o.h ?? WH), plot: u ? u.plot : null, floor: f, fy: LV[f], ch: f < 3 ? LV[f + 1] - LV[f] : 2.6, id: o.id, grid: o.grid || [2, 3], head: o.head, arch: o.arch }; };
  // Cross Street: nineteen bays off P700 (the drawing runs 39.1 m to the boundary; scaled to the 42 m plan length)
  const EX = [242, 313, 385, 465, 545, 625, 700, 780, 855, 935, 1030, 1115, 1200, 1280, 1355, 1430, 1510, 1590, 1665].map(x => (1712 - x) * VH_L / 1540);
  const DOORS = [[24.7, 27.6], [13.4, 14.6]];
  const east = [];
  for (let f = 0; f < NF; f++) EX.forEach((s, k) => { if (f === 0 && DOORS.some(([a, b]) => s > a - 0.5 && s < b + 0.5)) return; east.push(win(f, s, 0.5, s, { id: 'E' + f + '_' + k })); });
  east.push({ a: 24.75, b: 27.55, y0: 0.02, y1: 2.55, kind: 'door', mat: 'door', head: 'band', plot: 'lobby' }, { a: 13.45, b: 14.55, y0: 0.02, y1: 2.4, kind: 'door', mat: 'door', head: 'band', plot: 'lobby2' });
  facade([0, 0], [WHITE_S, 0], [0, -1], east.filter(o => o.b <= WHITE_S), EAV, 'brick', -2.5);
  facade([WHITE_S, 0], [VH_L, 0], [0, -1], east.filter(o => o.a >= WHITE_S).map(o => ({ ...o, a: o.a - WHITE_S, b: o.b - WHITE_S })), EAV, 'render', -2.5);
  // Half Street: eleven bays, the oriel on the first floor, the end block's arched windows over its doors, the carriage arch
  const HX = (x) => (1160 - x) * VH_XT / 1047;
  const half = [];
  for (let f = 0; f < NF; f++) {
    for (const x of [290, 368, 462, 540, 620, 695, 773, 852, 930, 1020, 1093]) {
      const t = HX(x);
      if (f === 0 && (t > 19 || t < WHITE_T)) continue;
      if (f === 1 && (t > 19 || (t > 12.4 && t < 14.6))) continue;
      const lo = f === 0 ? Math.max(0.3, gl(VH_L + 0.5, t) + 0.35) : null;
      half.push(win(f, VH_L - 0.5, t, t, f === 0 ? { y0: lo, h: Math.min(WH, 2.05 - lo) } : {}));
    }
    if (f > 0) half.push(win(f, VH_L - 0.5, 24.3, 24.3, { w: 1.75, h: 2.0, dy: 0.2, grid: [3, 4], arch: true }));
  }
  const tg = gl(VH_L + 0.5, 21.2);
  half.push({ a: 19.9, b: 22.6, y0: tg - 0.05, y1: 4.0, kind: 'arch', arch: true });                                    // carriage arch into the yard
  half.push({ a: 23.3, b: 25.3, y0: gl(VH_L + 0.5, 24.3) - 0.02, y1: 2.75, kind: 'door', mat: 'door', head: 'band', light: false });
  facade([VH_L, 0], [VH_L, WHITE_T], [1, 0], half.filter(o => o.b <= WHITE_T), EAV, 'render', -2.5);
  facade([VH_L, WHITE_T], [VH_L, VH_XT], [1, 0], half.filter(o => o.a >= WHITE_T).map(o => ({ ...o, a: o.a - WHITE_T, b: o.b - WHITE_T })), EAV, 'brick', -2.5);
  // the first-floor oriel over Half Street (P700): dark frame, glazed on three sides
  { const t0 = 12.5, t1 = 14.5, ya = LV[1] + 0.05, yb = LV[1] + 2.0;
    add('frame', box(VH_L, t0, VH_L + 0.6, t1, ya - 0.18, ya)); add('frame', box(VH_L, t0, VH_L + 0.6, t1, yb, yb + 0.16));
    add('glass', box(VH_L + 0.5, t0 + 0.08, VH_L + 0.56, t1 - 0.08, ya, yb)); add('glass', box(VH_L, t0, VH_L + 0.56, t0 + 0.06, ya, yb)); add('glass', box(VH_L, t1 - 0.06, VH_L + 0.56, t1, ya, yb));
    for (const t of [t0 + 0.03, t1 - 0.03]) add('frame', box(VH_L + 0.52, t - 0.04, VH_L + 0.6, t + 0.04, ya, yb)); }
  // the end block: west face to the bin and cycle stores, north face to the yard (with the carriage arch out of the passage)
  const wb = [], wn = [];
  for (let f = 1; f < NF; f++) { for (const s of [35.0, 39.0]) wb.push(win(f, s, VH_XT - 0.5, VH_L - s)); wn.push(win(f, VH_XS + 0.5, 24.4, VH_XT - 24.4)); }
  wn.push({ a: VH_XT - 22.6, b: VH_XT - 19.9, y0: gl(VH_XS - 0.5, 21.2) - 0.05, y1: 4.0, kind: 'arch', arch: true });
  facade([VH_L, VH_XT], [VH_XS, VH_XT], [0, 1], wb, EAV, 'brick', -2.5);
  facade([VH_XS, VH_XT], [VH_XS, VH_WT], [-1, 0], wn, EAV, 'brick', -2.5);
  // the passage under the end block: brick sides and a soffit
  add('brick', box(VH_XS, 19.75, VH_L, 19.95, -0.5, 4.1)); add('brick', box(VH_XS, 22.55, VH_L, 22.75, -0.5, 4.1)); add('soffit', box(VH_XS, 19.9, VH_L, 22.6, 4.0, 4.15));
  { // the passage floor: setts laid from the Half Street pavement down to the yard, inside the arch only (it ran 3 m out over the
    // lower yard as a floating slab; 16 Dec QA)
    const ty = gl(VH_XS - 0.3, 21.2), s0 = VH_XS - 0.05, s1 = VH_L + 0.3, g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([s0, ty + 0.02, 19.9, s1, tg + 0.02, 19.9, s1, tg + 0.02, 22.6, s0, ty + 0.02, 19.9, s1, tg + 0.02, 22.6, s0, ty + 0.02, 22.6], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([s0, 19.9, s1, 19.9, s1, 22.6, s0, 19.9, s1, 22.6, s0, 22.6].map(v => v / 2), 2)); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) g.setAttribute('position', new THREE.Float32BufferAttribute([s0, ty + 0.02, 19.9, s1, tg + 0.02, 22.6, s1, tg + 0.02, 19.9, s0, ty + 0.02, 19.9, s0, ty + 0.02, 22.6, s1, tg + 0.02, 22.6], 3)), g.computeVertexNormals();
    add('asphalt', g); }
  // the wing's west face (brick) and its courtyard face (white render, French doors with glass Juliets above the ground floor)
  const ww = [], wc = [];
  for (let f = 0; f < NF; f++) for (const s of [26.3, 28.6, 30.9]) ww.push(win(f, s, VH_WT - 0.5, VH_XS - s));
  for (let f = 0; f < NF; f++) for (const t of [13.6, 17.0]) {
    if (f === 0) { wc.push(win(f, VH_WS + 0.5, t, VH_WT - t)); continue; }
    wc.push(win(f, VH_WS + 0.5, t, VH_WT - t, { w: 1.5, dy: 0.1, h: 2.1, grid: [2, 4] }));
    add('balGlass', box(VH_WS - 0.32, t - 0.8, VH_WS - 0.28, t + 0.8, LV[f] + 0.1, LV[f] + 1.15)); add('steel', box(VH_WS - 0.34, t - 0.82, VH_WS - 0.26, t + 0.82, LV[f] + 1.12, LV[f] + 1.18));
  }
  facade([VH_XS, VH_WT], [VH_WS, VH_WT], [0, 1], ww, EAV, 'brick', -2.5);
  facade([VH_WS, VH_WT], [VH_WS, VH_D], [-1, 0], wc, EAV, 'render', -2.5);
  // the main range's courtyard side: ten bays
  const mw = [];
  for (let f = 0; f < NF; f++) for (let k = 0; k < 10; k++) { const s = 1.6 + k * 2.4; mw.push(win(f, s, VH_D - 0.5, VH_WS - s)); }
  facade([VH_WS, VH_D], [0, VH_D], [0, 1], mw, EAV, 'brick', -2.5);
  // the party wall to the Silk Mill
  facade([0, VH_D], [0, 0], [-1, 0], [], EAV, 'brick', -2.5);
  // "VENTURE HOUSE" down the white band, as P700
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 9.6), new THREE.MeshStandardMaterial({ map: letterTexture('VENTURE HOUSE'), transparent: true, roughness: 0.6, metalness: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, clippingPlanes: M.brick?.clippingPlanes }));
    m.position.set(41.3, 5.55, -0.02); m.rotation.y = Math.PI; m.renderOrder = 3; m.name = 'vh_sign'; group.add(m); }

  // ======================================================== eaves, plinth, roof, chimneys, PV
  const ring = (pts, ya, yb, out, key) => {
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.1) continue;
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, nx = dz, nz = -dx;
      const g = new THREE.BoxGeometry(L + 2 * out, yb - ya, 0.16 + out);
      g.rotateY(Math.atan2(-dz, dx)); g.translate((a[0] + b[0]) / 2 + nx * (out / 2 - 0.02), (ya + yb) / 2, (a[1] + b[1]) / 2 + nz * (out / 2 - 0.02)); add(key, g);
    }
  };
  const OUT = VH_OUTLINE;
  ring(OUT, EAV - 0.3, EAV - 0.05, 0.08, 'band');
  ring(OUT, EAV - 0.05, EAV + 0.14, 0.3, 'gutter');
  ring(OUT, -2.5, 0.15, 0.03, 'plinth');
  const yE = EAV + 0.1, rise = 3.0; let RI = 5.55;   // the slopes run up to a ridge, not a wide flat grey top (Chaz, 16 Dec: roofs, not flat grey)
  {
    const grown = insetPoly(OUT.map(([s, t]) => [s, -t]).reverse(), -0.32);
    const base = grown.map(([s, mt]) => [s, -mt]).reverse();
    let ridge = null; for (RI = 5.55; !ridge && RI > 3; RI -= 0.1) ridge = insetPoly(base.map(([s, t]) => [s, -t]).reverse(), RI); RI += 0.1;
    const top = ridge.map(([s, mt]) => [s, -mt]).reverse();
    top[0][0] = base[0][0]; top[7][0] = base[7][0];   // a gable against the Silk Mill, not a hip
    const tri = [];
    for (let i = 0; i < base.length; i++) {
      const a = base[i], c = base[(i + 1) % base.length], qa = top[i], qc = top[(i + 1) % base.length];
      if (i === 7) continue;   // the party-wall end is closed in brick below
      tri.push([a[0], yE, a[1]], [qc[0], yE + rise, qc[1]], [c[0], yE, c[1]], [a[0], yE, a[1]], [qa[0], yE + rise, qa[1]], [qc[0], yE + rise, qc[1]]);
    }
    const shp = new THREE.Shape(top.map(([s, t]) => new THREE.Vector2(s, -t))); const fg = new THREE.ShapeGeometry(shp); fg.rotateX(-Math.PI / 2); fg.translate(0, yE + rise, 0); add('slate', fg);
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(tri.flat(), 3));
    { const p = rg.attributes.position.array; for (let i = 0; i < p.length; i += 9) { const ux = p[i + 3] - p[i], uz = p[i + 5] - p[i + 2], vx = p[i + 6] - p[i], vz = p[i + 8] - p[i + 2]; const uy = p[i + 4] - p[i + 1], vy = p[i + 7] - p[i + 1]; const ny = uz * vx - ux * vz; if (ny < 0) for (let k = 0; k < 3; k++) { const t = p[i + 3 + k]; p[i + 3 + k] = p[i + 6 + k]; p[i + 6 + k] = t; } } }
    rg.computeVertexNormals();
    const p = rg.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[2 * i] = (p.getX(i) + p.getZ(i)) / 2.4; uv[2 * i + 1] = p.getY(i) / 1.2 + (p.getX(i) - p.getZ(i)) / 2.4; }
    rg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); add('slate', rg);
    // the brick gable over the party wall
    const gs = new THREE.Shape([new THREE.Vector2(-0.32, 0), new THREE.Vector2(11.52, 0), new THREE.Vector2(top[7][1], rise), new THREE.Vector2(top[0][1], rise)]);
    const gg = new THREE.ShapeGeometry(gs); gg.rotateY(-Math.PI / 2); gg.translate(-0.02, yE, 0); add('brick', gg);
  }
  // chimneys (new, P700) and the vent housing on the ridge
  for (const [s, t] of [[12.8, 5.6], [38.6, 2.9]]) { add('brick', box(s - 0.6, t - 0.42, s + 0.6, t + 0.42, yE + 1.0, yE + rise + 1.4)); add('sill', box(s - 0.7, t - 0.5, s + 0.7, t + 0.5, yE + rise + 1.4, yE + rise + 1.55)); add('pot', box(s - 0.3, t - 0.15, s + 0.3, t + 0.15, yE + rise + 1.55, yE + rise + 1.9)); }
  add('roof', box(20.6, 5.0, 21.6, 6.2, yE + rise - 0.1, yE + rise + 0.45));
  // PV panels on the courtyard slope of the main range (P700 rear elevation)
  { const slope = Math.atan2(rise, RI), tm = (11.52 - RI + 0.4 + 11.52) / 2, ym = yE + rise * (11.52 - tm) / RI;
    for (let s = 5.0; s < 19.5; s += 1.06) { const g = new THREE.BoxGeometry(1.02, 0.05, 3.4); g.rotateX(-slope); g.translate(s, ym + 0.08, tm); add('pv', g); } }
  // rainwater pipes
  for (const [s, t] of [[0.25, -0.12], [WHITE_S, -0.12], [17.8, -0.12], [VH_L + 0.12, 11.5], [VH_L + 0.12, VH_XT - 0.25]]) add('gutter', box(s - 0.05, t - 0.05, s + 0.05, t + 0.05, -0.3, EAV));

  // ======================================================== Cross Street front: low wall, railings, planting; canopies over the doors
  const bulbs = [];
  for (const [s0, s1] of [[3.2, 13.0], [15.2, 24.3], [28.0, 41.8]]) {
    const yw = Math.max(0.1, gl((s0 + s1) / 2, -2.0) + 0.55);
    add('brickLow', box(s0, -2.25, s1, -1.95, -1.0, yw)); add('sill', box(s0 - 0.03, -2.28, s1 + 0.03, -1.92, yw, yw + 0.08));
    for (let s = s0 + 0.06; s < s1; s += 0.13) add('steel', box(s - 0.012, -2.11, s + 0.012, -2.09, yw + 0.08, yw + 1.05));
    add('steel', box(s0, -2.13, s1, -2.07, yw + 0.98, yw + 1.03)); add('steel', box(s0, -2.13, s1, -2.07, yw + 0.18, yw + 0.22));
    add('lawn', box(s0, -1.95, s1, -0.2, -0.5, Math.max(0.02, gl((s0 + s1) / 2, -1.0) + 0.1)));
  }
  add('pavers', box(13.0, -2.25, 15.2, 0, -0.3, 0.02)); add('pavers', box(24.3, -2.25, 28.0, 0, -0.3, 0.02));
  for (const [a, b] of DOORS) { add('steel', box(a - 0.35, -1.0, b + 0.35, 0, 2.62, 2.7)); add('steel', box(a - 0.35, -1.0, a - 0.3, 0, 2.7, 3.0)); add('steel', box(b + 0.3, -1.0, b + 0.35, 0, 2.7, 3.0)); bulbs.push(new THREE.Vector3((a + b) / 2, 2.55, -0.6)); }
  // the yard behind (parking and the bin and cycle stores per SH103-15 / P101)
  // (the yard itself is painted into the ground as parking: world_vh_splat.png)

  // ======================================================== assemble
  const clip = M.brick?.clippingPlanes;
  const std = (o) => new THREE.MeshStandardMaterial({ ...o, clippingPlanes: clip });
  const onTop = (m, f = -2) => { if (!m) return m; const c = m.clone(); c.polygonOffset = true; c.polygonOffsetFactor = f; c.polygonOffsetUnits = f; c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; return c; };
  // K-Rend through-colour silicone render, Limestone White: a bright, faintly warm white with a fine scraped texture
  const renderMat = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#f4f2ed'; x.fillRect(0, 0, 256, 256);
    let sd = 11; const r = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let i = 0; i < 5200; i++) { const v = 228 + Math.floor(r() * 24); x.fillStyle = `rgba(${v},${v - 2},${v - 6},${0.35 + r() * 0.4})`; x.fillRect(r() * 256, r() * 256, 1 + r() * 1.6, 1 + r() * 1.6); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return std({ map: t, color: '#ffffff', roughness: 0.9 }); })();
  const mats = {
    brick: M.brick || M.cBrick, band: M.brick2 || M.cBrickOld || M.brick, plinth: std({ color: '#3a2a26', roughness: 0.75 }), brickLow: M.cBrick || M.brick,
    render: renderMat, frame: std({ color: '#1f2022', roughness: 0.42, metalness: 0.35 }),
    glass: M.glass || new THREE.MeshPhysicalMaterial({ color: '#273038', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.5, clearcoat: 1, clippingPlanes: clip }),
    sill: M.stone, door: std({ color: '#1f2022', roughness: 0.45, metalness: 0.3 }),
    gutter: std({ color: '#1f2022', roughness: 0.5, metalness: 0.4 }), slate: M.slate || M.cSlate, roofLead: std({ color: '#4d5154', roughness: 0.85 }),
    soffit: std({ color: '#3b3d40', roughness: 0.8 }), steel: std({ color: '#1c1e20', roughness: 0.42, metalness: 0.6 }),
    balGlass: M.balGlass || M.glass, roof: std({ color: '#2f3134', roughness: 0.7 }), pot: std({ color: '#8a5a44', roughness: 0.8 }),
    pv: new THREE.MeshPhysicalMaterial({ color: '#141b26', roughness: 0.12, metalness: 0.4, clearcoat: 1, clippingPlanes: clip }),
    asphalt: onTop(M.asphalt || std({ color: '#3c3d3f' })), pavers: onTop(M.pavers || M.paving), lawn: onTop(M.grass, -3),
  };
  const meshes = {};
  for (const [k, list] of Object.entries(G)) {
    if (k.startsWith('_')) continue;
    for (const gg of list) if (!gg.userData.brickUV && (k === 'brick' || k === 'band' || k === 'brickLow' || k === 'plinth' || k === 'render')) {
      gg.computeVertexNormals(); const p = gg.attributes.position, nn = gg.attributes.normal, uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) { const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)); uv[2 * i] = (ay > 0.7 ? p.getX(i) : ax > 0.7 ? p.getZ(i) : p.getX(i)) / 2.2; uv[2 * i + 1] = (ay > 0.7 ? p.getZ(i) : p.getY(i)) / 2.2; }
      gg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    for (const gg of list) { if (!gg.attributes.uv) gg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(gg.attributes.position.count * 2), 2)); if (!gg.attributes.normal) gg.computeVertexNormals(); }
    const g = mergeGeometries(list, false); if (!g) { console.warn('vh merge', k); continue; }
    const m = new THREE.Mesh(g, mats[k] || M[k] || M.stone); m.castShadow = !['glass', 'balGlass', 'lawn', 'asphalt', 'pavers'].includes(k); m.receiveShadow = true; m.name = 'vh_' + k;
    group.add(m); meshes[k] = m;
  }
  // rooms behind the glass (light up with the floor)
  const roomTex = new THREE.TextureLoader().load((opts.base || 'assets/') + 'tex/room_atlas.jpg'); roomTex.colorSpace = THREE.SRGBColorSpace;
  const unitRooms = new Map();
  for (const [plot, list] of Object.entries(roomGeo)) {
    const mat = roomMaterial(roomTex); mat.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(mergeGeometries(list, false), mat); mesh.name = 'rooms_' + plot; mesh.renderOrder = 1; mesh.userData.bright = 0.85; mat.uniforms.uBright.value = 0.2; group.add(mesh); unitRooms.set(+plot, mesh);
  }
  // floor slabs and the walls between flats, seen when a floor is cut open
  {
    const slab = [], walls = [[], [], [], []];
    const ip = insetPoly(OUT.map(([s, t]) => [s, -t]).reverse(), 0.3);
    for (let f = 0; f < NF; f++) {
      const y = LV[f];
      const shp = new THREE.Shape((ip || OUT.map(([s, t]) => [s, -t])).map(([s, mt]) => new THREE.Vector2(s, mt)));
      const g = new THREE.ExtrudeGeometry(shp, { depth: 0.27, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y - 0.25, 0); slab.push(g.toNonIndexed());
      for (const u of VH_UNITS.filter(q => q.floor === f)) {
        const [a, b, c, d] = u.fp, t0 = -d, t1 = -b, h = (f < 3 ? LV[f + 1] : LV[f] + 2.6) - LV[f] - 0.3;
        // only the sides inside the building: a side on the outer wall would cover its windows from inside
        const inOut = (ps, pt) => { let r = false; for (let i = 0, j = OUT.length - 1; i < OUT.length; j = i++) { const [si, ti] = OUT[i], [sj, tj] = OUT[j]; if ((ti > pt) !== (tj > pt) && ps < (sj - si) * (pt - ti) / (tj - ti) + si) r = !r; } return r; };
        const sm = (a + c) / 2, tm = (t0 + t1) / 2, sides = [];
        if (inOut(sm, t0 - 0.6)) sides.push(box(a, t0, c, t0 + 0.12, y, y + h));
        if (inOut(sm, t1 + 0.6)) sides.push(box(a, t1 - 0.12, c, t1, y, y + h));
        if (inOut(a - 0.6, tm)) sides.push(box(a, t0, a + 0.12, t1, y, y + h));
        if (inOut(c + 0.6, tm)) sides.push(box(c - 0.12, t0, c, t1, y, y + h));
        for (const w of sides) walls[f].push(w.toNonIndexed());
      }
    }
    // one mesh per floor, so a cut-open floor can hide the slabs above it
    slab.forEach((sg, f) => { const p = sg.attributes.position; const uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[2 * i] = p.getX(i) / 1.6; uv[2 * i + 1] = p.getZ(i) / 1.6; } sg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const sm = new THREE.Mesh(sg, M.timber || M.plaster); sm.receiveShadow = true; sm.name = 'vh_slab_' + f; sm.userData.floor = f; group.add(sm); });
    const partyMat = (M.plaster || M.stone).clone(); partyMat.clippingPlanes = M.brick?.clippingPlanes || null;
    walls.forEach((wl, f) => { if (!wl.length) return; const wm = new THREE.Mesh(mergeGeometries(wl, false), partyMat); wm.receiveShadow = true; wm.name = 'vh_party_' + f; wm.userData.floor = f; group.add(wm); });
  }
  // picking volumes: a box per flat and per floor
  const pick = new THREE.Group(); pick.name = 'pick'; const invis = new THREE.MeshBasicMaterial({ visible: false });
  const unitHit = new Map(), floorHit = [[], [], [], []];
  for (const u of VH_UNITS) {
    const [a, b, c, d] = u.fp, t0 = -d, t1 = -b, yA = LV[u.floor], yB = u.floor < 3 ? LV[u.floor + 1] : LV[3] + 2.6;
    const m = new THREE.Mesh(box(a - 0.3, t0 - 0.3, c + 0.3, t1 + 0.3, yA + 0.05, yB - 0.05), invis); m.userData.plot = u.plot; m.userData.floor = u.floor; pick.add(m); unitHit.set(u.plot, m);
  }
  for (let f = 0; f < NF; f++) {
    const ya = LV[f], yb = f < 3 ? LV[f + 1] : LV[3] + 2.6;
    for (const [a, b, c, d] of [[0, 0, VH_L, VH_D], [VH_WS, VH_D, VH_L, VH_WT]]) { const m = new THREE.Mesh(box(a - 0.3, b - 0.3, c + 0.3, d + 0.3, ya, yb), invis); m.userData.floor = f; pick.add(m); floorHit[f].push(m); }
  }
  group.add(pick);
  group.updateMatrixWorld(true);
  const W2 = (lp) => lp.clone().applyMatrix4(group.matrixWorld);
  for (const w of windows) { w.pos = W2(w.local); w.normal = new THREE.Vector3(w.n[0], 0, -w.n[1]).applyQuaternion(group.quaternion); }
  for (const p of G._doorLights || []) bulbs.push(new THREE.Vector3(p[0], p[1], p[2]));
  const outlinePlan = OUT.map(([s, t]) => [s, -t]);
  return {
    group, meshes, windows, unitRooms, unitHit, floorHit, pick, y0, FH, NF, outlinePlan, houseFloors: [0],
    outlineWorld: OUT.map(([s, t]) => tw(s, t)), bulbs: bulbs.map(W2),
    toWorld: (u, v) => tw(u, -v), local: (u, y, v) => W2(new THREE.Vector3(u, y, -v)), units: VH_UNITS,
  };
}
