// 7 St Petersgate, Stockport: a three-storey Victorian brick office building beside Underbank Lofts, converted to apartments
// (Ollier Smurthwaite, A931 planning drawings, May 2026). DRAFT 1 (16 Dec 2026): the shell only. The St Petersgate front: three
// bays between brick pilasters, segmental-arched windows on the first and second floors, roundels over the capitals, an attic band
// of small square panels under a dentilled cornice and a small slated pediment over the middle bay; the entrance at the party-wall
// end and a shopfront across the other two bays (the new shopfront is a separate application: shown plain). The long south-west
// side stands on the neighbour's low roof, with two rows of segmental-arched windows; the north-east side over the yard behind
// Underbank Lofts; a gabled east end. Pitched slate roof, hipped behind the front parapet, a lower roof over the east part and
// a flat-topped stair tower on the north side.
// Plan frame: x = u east along the party wall from the St Petersgate front, z south across the building (Underbank Lofts at z < 0).
// Heights in metres above the St Petersgate pavement at the front door.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SPG_SITE, SPG_UNITS, SPG_LEVELS } from './spg_data.js?v=1796680000';
import { roomBox } from './building.js?v=1796680000';
import { roomMaterial } from './materials.js?v=1796680000';
import { insetPoly } from './world.js?v=1796680000';

const NF = 3;
const EAVES = 12.4, RIDGE = 14.4, RIDGE_R = 14.1, PARAPET = 13.5;
// outline of the building's outer face (u, z), from the roof plan A931_P_007 and the location plan
export const SPG_OUTLINE = [[0, 0], [8.8, 0.13], [27.7, 0.4], [27.7, 2.35], [38.9, 3.4], [38.4, 13.9], [33.9, 13.6], [24.7, 13.0], [23.6, 12.6], [18.0, 11.85], [0, 11.75]];
const OUTLINE = SPG_OUTLINE;
const FRONT_W = 11.75;
function flipWinding(g) {
  const idx = g.index;
  if (idx) { for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, a); } }
  else for (const name of Object.keys(g.attributes)) { const at = g.attributes[name], k = at.itemSize, arr = at.array; for (let t = 0; t < at.count; t += 3) for (let c = 0; c < k; c++) { const i1 = (t + 1) * k + c, i2 = (t + 2) * k + c, tmp = arr[i1]; arr[i1] = arr[i2]; arr[i2] = tmp; } at.needsUpdate = true; }
  g.computeVertexNormals();
}
export function spgBasis() {
  const [ux, uz] = SPG_SITE.u;
  const theta = Math.atan2(-uz, ux);
  const c = Math.cos(theta), sn = Math.sin(theta);
  return { theta, tw: (u, z) => [SPG_SITE.origin[0] + u * c + z * sn, SPG_SITE.origin[1] - u * sn + z * c] };
}
// the wall line's z at u along the south side, and along the north side
const lineAt = (pts, u) => { for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], b = pts[i + 1]; if (u >= Math.min(a[0], b[0]) - 1e-6 && u <= Math.max(a[0], b[0]) + 1e-6) return a[1] + (b[1] - a[1]) * (u - a[0]) / ((b[0] - a[0]) || 1); } return u < pts[0][0] ? pts[0][1] : pts[pts.length - 1][1]; };
const SOUTH = [[0, 11.75], [18.0, 11.85], [23.6, 12.6], [24.7, 13.0], [33.9, 13.6], [38.4, 13.9]];
const NORTH = [[0, 0], [8.8, 0.13], [27.7, 0.4]], NORTH_R = [[24.3, 2.05], [27.7, 2.35], [38.9, 3.4]];

export function buildSPG(M, opts = {}) {
  const { groundAt } = opts;
  const B = spgBasis(), tw = B.tw;
  const group = new THREE.Group(); group.name = 'StPetersgate7';
  group.rotation.y = B.theta;
  // datum: the St Petersgate pavement in front of the door
  const y0 = groundAt(...tw(-1.2, 2.4));
  group.position.set(SPG_SITE.origin[0], y0, SPG_SITE.origin[1]);
  group.userData.y0 = y0;
  const G = {}; const add = (k, g) => (G[k] ||= []).push(g.index ? g.toNonIndexed() : g);
  const box = (u0, v0, u1, v1, ya, yb) => { const g = new THREE.BoxGeometry(Math.max(0.01, Math.abs(u1 - u0)), Math.max(0.01, yb - ya), Math.max(0.01, Math.abs(v1 - v0))); g.translate((u0 + u1) / 2, (ya + yb) / 2, (v0 + v1) / 2); return g; };
  const windows = [], roomGeo = {}, bulbs = [];
  const facade = (p0, p1, n, openings, yTop, mat = 'brick', yBase = -0.6, D = 0.42, top = null) => {
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), dir = [(p1[0] - p0[0]) / len, (p1[1] - p0[1]) / len];
    const sh = new THREE.Shape([new THREE.Vector2(0, yBase), new THREE.Vector2(len, yBase), ...(top || [[len, yTop], [0, yTop]]).map(([s, y]) => new THREE.Vector2(s, y))]);   // top: a gable outline, [s, y] from the far end back
    for (const o of openings) {
      const h = new THREE.Path();
      if (o.arch) { const r = (o.b - o.a) / 2, sp = o.y1 - r * o.arch; h.moveTo(o.a, o.y0); h.lineTo(o.b, o.y0); if (o.arch >= 0.99) h.absarc((o.a + o.b) / 2, sp, r, 0, Math.PI, false); else { const R = (r * r + (r * o.arch) ** 2) / (2 * r * o.arch), cy = sp + r * o.arch - R, a0 = Math.asin(r / R); h.absarc((o.a + o.b) / 2, cy, R, Math.PI / 2 - a0, Math.PI / 2 + a0, false); } h.lineTo(o.a, o.y0); }
      else { h.moveTo(o.a, o.y0); h.lineTo(o.b, o.y0); h.lineTo(o.b, o.y1); h.lineTo(o.a, o.y1); h.lineTo(o.a, o.y0); }
      sh.holes.push(h);   // (no explicit line up to the springing: absarc adds it, and a second, near-identical point there made the
    }                     // triangulator fill a corner of the head with brick: "a bit of a wall through that window", Charlie, 1 Dec)
    const g = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false, curveSegments: 12 });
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
    // an arch-shaped flat piece (glass in the head, or a brick/stone arch ring) in the wall plane at depth d
    const archPiece = (o, rIn, rOut, d0, d1, key, spring) => {
      const c = (o.a + o.b) / 2, s = new THREE.Shape(); s.absarc(c, spring, rOut, 0, Math.PI, false);
      if (rIn > 0) { s.lineTo(c - rIn, spring); s.absarc(c, spring, rIn, Math.PI, 0, true); s.lineTo(c + rOut, spring); }
      else s.lineTo(c + rOut, spring);
      const eg = new THREE.ExtrudeGeometry(s, { depth: Math.abs(d1 - d0), bevelEnabled: false, curveSegments: 14 });
      const mm = basis.clone(); const o0 = at(0, 0, Math.min(d0, d1)); mm.setPosition(o0[0], 0, o0[2]); eg.applyMatrix4(mm); if (mm.determinant() < 0) flipWinding(eg); add(key, eg);
    };
    // any outline in the wall plane (s, y), extruded between depths d0 and d1 (a pediment, the copings of a gable)
    const shapePiece = (s, d0, d1, key) => {
      const eg = new THREE.ExtrudeGeometry(s, { depth: Math.abs(d1 - d0), bevelEnabled: false, curveSegments: 14 });
      const mm = basis.clone(); const o0 = at(0, 0, Math.min(d0, d1)); mm.setPosition(o0[0], 0, o0[2]); eg.applyMatrix4(mm); if (mm.determinant() < 0) flipWinding(eg); add(key, eg);
    };
    for (const o of openings) {
      const w = o.b - o.a, c = (o.a + o.b) / 2, fr = 0.07, dIn = -0.16;
      const r = w / 2, spring = o.arch ? o.y1 - r * Math.min(1, o.arch) : o.y1;
      if (o.kind === 'recess') { piece(o.a, o.b, o.y0, o.y1, dIn - 0.1, dIn - 0.06, o.mat || 'door'); continue; }   // a blind panel: the attic band's small square recesses
      if (o.kind === 'door') {
        piece(o.a, o.b, o.y0, spring, dIn - 0.06, dIn, o.mat || 'door');
        if (o.arch >= 0.99) archPiece(o, 0, r, dIn - 0.04, dIn - 0.03, 'glass', spring);
        piece(o.a - 0.22, o.b + 0.22, o.y0, o.y0 + 0.02, -0.02, 0.12, 'sill');
        if (o.surround) { piece(o.a - 0.32, o.a, o.y0, spring, -0.02, 0.1, 'stone'); piece(o.b, o.b + 0.32, o.y0, spring, -0.02, 0.1, 'stone'); if (o.arch) archPiece(o, r, r + 0.3, -0.02, 0.1, 'stone', spring); }
        continue;
      }
      if (o.kind === 'shop') {   // a stone shopfront bay: big glazing over a panelled stall riser, transom lights
        piece(o.a, o.b, o.y0, o.y0 + 0.62, dIn - 0.05, dIn + 0.02, 'stone');
        piece(o.a, o.b, o.y0 + 0.62, o.y0 + 0.7, dIn - 0.08, dIn + 0.02, 'frame');
        piece(o.a + 0.03, o.b - 0.03, o.y0 + 0.7, o.y1 - 0.03, dIn - 0.07, dIn - 0.06, 'glass');
        for (const yy of [o.y1 - 0.55, o.y1 - 0.06]) piece(o.a, o.b, yy - 0.04, yy + 0.04, dIn - 0.08, dIn + 0.02, 'frame');
        for (const ss of [o.a + 0.03, c, o.b - 0.03]) piece(ss - 0.04, ss + 0.04, o.y0 + 0.62, o.y1, dIn - 0.08, dIn + 0.02, 'frame');
        if (o.plot != null) { const wp = at(c, o.y0 + 1.4, 0); windows.push({ id: o.id, plot: o.plot, floor: o.floor, local: new THREE.Vector3(wp[0], wp[1], wp[2]), n: [n[0], -n[1]], w, h: o.y1 - o.y0 }); }
        continue;
      }
      // timber sash: painted frame, meeting rail, glazing bars (1-over-1 or 2-over-2), stone sill, arched head of rubbed brick
      const sashTop = spring;
      piece(o.a, o.a + fr, o.y0, sashTop, dIn - 0.07, dIn + 0.02, 'frame'); piece(o.b - fr, o.b, o.y0, sashTop, dIn - 0.07, dIn + 0.02, 'frame');
      piece(o.a, o.b, o.y0, o.y0 + fr, dIn - 0.07, dIn + 0.02, 'frame');
      if (!o.arch) piece(o.a, o.b, sashTop - fr, sashTop, dIn - 0.07, dIn + 0.02, 'frame');
      const mid = o.y0 + (sashTop - o.y0) * 0.5;
      piece(o.a, o.b, mid - 0.035, mid + 0.035, dIn - 0.09, dIn + 0.02, 'frame');           // meeting rail
      if (o.bars === 2) for (const yy of [o.y0, mid]) piece(c - 0.017, c + 0.017, yy, yy + (sashTop - o.y0) * 0.5, dIn - 0.06, dIn + 0.01, 'frame');
      piece(o.a + 0.02, o.b - 0.02, o.y0 + 0.02, sashTop, dIn - 0.045, dIn - 0.035, 'glass');
      const round = o.arch >= 0.99;
      if (round) { archPiece(o, 0, r, dIn - 0.045, dIn - 0.035, 'glass', spring); archPiece(o, r - fr, r, dIn - 0.07, dIn + 0.02, 'frame', spring); }
      else if (o.arch) {   // segmental head: glass segment and a frame rail at the springing
        const hgt = r * o.arch, R = (r * r + hgt * hgt) / (2 * hgt), cy = spring + hgt - R, a0 = Math.asin(Math.min(1, r / R));
        const sg = new THREE.Shape(); sg.moveTo(o.a, spring); sg.lineTo(o.b, spring); sg.absarc(c, cy, R, Math.PI / 2 - a0, Math.PI / 2 + a0, false);
        const eg = new THREE.ExtrudeGeometry(sg, { depth: 0.01, bevelEnabled: false, curveSegments: 10 }); const mm = basis.clone(); const o0 = at(0, 0, dIn - 0.045); mm.setPosition(o0[0], 0, o0[2]); eg.applyMatrix4(mm); if (mm.determinant() < 0) flipWinding(eg); add('glass', eg);
        piece(o.a, o.b, spring - fr / 2, spring + fr / 2, dIn - 0.07, dIn + 0.02, 'frame');
      }
      piece(o.a - 0.1, o.b + 0.1, o.y0 - 0.12, o.y0, -0.04, 0.09, 'sill');
      if (round) { archPiece(o, r, r + (o.ringW || 0.24), -0.02, 0.03, o.ring || 'band', spring); if (o.key) piece(c - 0.1, c + 0.1, o.y1 - 0.02, o.y1 + 0.26, -0.04, 0.06, 'stone'); }
      else if (o.arch) piece(o.a - 0.12, o.b + 0.12, o.y1 + 0.005, o.y1 + 0.26, -0.015, 0.02, o.ring || 'band');   // wholly above the head (it hung 2 cm into the arch and read as brick through the window from above)
      else if (o.head === 'stone') piece(o.a - 0.12, o.b + 0.12, o.y1, o.y1 + 0.2, -0.02, 0.05, 'sill');
      else piece(o.a - 0.08, o.b + 0.08, o.y1, o.y1 + 0.24, -0.015, 0.035, 'band');
      if (o.plot == null) continue;
      const hh = o.y1 - o.y0, wp = at(c, o.y0 + hh / 2, 0);
      windows.push({ id: o.id, plot: o.plot, floor: o.floor, local: new THREE.Vector3(wp[0], wp[1], wp[2]), n: [n[0], -n[1]], w, h: hh });
      // the room behind the glass stops 0.3 m short of the far wall: at the narrow west end its 3.6 m box ran out through the rear wall
      // and showed as gold strips on the outside (Charlie, 1 Dec: "what are these gold lines sticking out the side of this building")
      let deep = 3.6;
      const bx0 = Math.max(0.6, o.a - 0.5), bx1 = Math.min(len - 0.6, o.b + 0.5);   // clear of the walls at each end (a box ran into the east wall and hid its window frames)   // and no wider than its own wall
      for (const sx of [bx0 + 0.02, c, bx1 - 0.02]) { const P = [p0[0] + dir[0] * sx, p0[1] + dir[1] * sx], Dn = [-n[0], -n[1]];   // from both sides of the box as well as its middle
        for (const poly of [OUTLINE]) for (let i = 0; i < poly.length; i++) {
          const A = poly[i], B = poly[(i + 1) % poly.length], ex = B[0] - A[0], ez = B[1] - A[1], den = Dn[0] * ez - Dn[1] * ex;
          if (Math.abs(den) < 1e-6) continue;
          const t = ((A[0] - P[0]) * ez - (A[1] - P[1]) * ex) / den, sg = ((A[0] - P[0]) * Dn[1] - (A[1] - P[1]) * Dn[0]) / den;
          if (t > 0.6 && sg >= 0 && sg <= 1) deep = Math.min(deep, t - 0.3);
        } }
      const fy = o.fy ?? 0, rg = roomBox(bx0, fy + 0.02, 0.42, bx1, fy + (o.ch || 2.6), Math.max(0.9, deep), hh > 1.8 ? 0 : 1, (o.plot * 7.3) % 1);
      const rm = new THREE.Matrix4().makeBasis(new THREE.Vector3(dir[0], 0, dir[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-n[0], 0, -n[1]));
      rm.setPosition(p0[0], 0, p0[1]); rg.applyMatrix4(rm); (roomGeo[o.plot] ||= []).push(rg);
    }
    return { at, piece, dir, len, shapePiece };
  };
  // which home a window lights: the plot whose outline holds a point 1.2 m inside the wall on that floor
  const plotAt = (p0, dir, n, s, f) => {
    const pu = p0[0] + dir[0] * s - n[0] * 1.2, pz = p0[1] + dir[1] * s - n[1] * 1.2;
    const u = SPG_UNITS.find(q => q.floor === f && pu >= q.fp[0] - 0.6 && pu <= q.fp[2] + 0.6 && pz >= -q.fp[3] - 0.6 && pz <= -q.fp[1] + 0.6);
    return u ? u.plot : null;
  };
  const cen = [19, 7];
  const outN = (p0, p1) => { const dx = p1[0] - p0[0], dz = p1[1] - p0[1], L = Math.hypot(dx, dz); let n = [-dz / L, dx / L]; const mx = (p0[0] + p1[0]) / 2 - cen[0], mz = (p0[1] + p1[1]) / 2 - cen[1]; if (n[0] * mx + n[1] * mz < 0) n = [-n[0], -n[1]]; return n; };
  const wallDir = (p0, p1) => { const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); return [(p1[0] - p0[0]) / L, (p1[1] - p0[1]) / L]; };
  // a window opening on floor f at wall position s, linked to its home (rooms behind the glass light up with the floor)
  const win = (p0, p1, s, w, f, ya, yb, extra = {}) => {
    const n = outN(p0, p1), dir = wallDir(p0, p1), plot = f == null ? null : plotAt(p0, dir, n, s, f);
    return { a: s - w / 2, b: s + w / 2, y0: ya, y1: yb, arch: 0.3, bars: 2, plot, floor: f, id: `W${f}_${p0[0].toFixed(1)}_${s.toFixed(2)}`, fy: f == null ? 0 : SPG_LEVELS[f], ch: f === 0 ? 3.6 : 3.3, ...extra };
  };
  const roundel = (F, s, y, d) => {   // a moulded stone roundel facing out of the wall
    const t = new THREE.TorusGeometry(0.2, 0.055, 8, 24), disc = new THREE.CylinderGeometry(0.16, 0.16, 0.04, 20); disc.rotateX(Math.PI / 2);
    const p = F.at(s, y, d), rot = new THREE.Matrix4().makeBasis(new THREE.Vector3(F.dir[0], 0, F.dir[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(...(() => { const nx = -F.dir[1], nz = F.dir[0]; return [nx, 0, nz]; })()));
    for (const [g, key] of [[t, 'stone'], [disc, 'stone']]) { g.applyMatrix4(rot); g.translate(p[0], p[1], p[2]); add(key, g); }
  };

  // ======================================================== the St Petersgate front (u = 0, from the party wall south)
  {
    const p0 = [0, 0], p1 = [0, FRONT_W], n = outN(p0, p1);
    const PIERS = [[0, 1.12], [3.5, 4.6], [7.0, 8.2], [10.55, FRONT_W]], BAYS = [2.31, 5.8, 9.38];
    const ops = [];
    for (const c of BAYS) {
      ops.push(win(p0, p1, c, 2.0, 1, 5.0, 7.3, { key: false }));
      ops.push(win(p0, p1, c, 2.0, 2, 8.6, 10.95));
      for (let k = -2; k <= 2; k++) ops.push({ a: c + k * 0.46 - 0.16, b: c + k * 0.46 + 0.16, y0: 12.78, y1: 13.12, kind: 'recess' });   // the attic band's small square panels
    }
    // the entrance at the party-wall end: a panelled door under a glazed transom in a pilastered doorcase
    ops.push({ a: 1.78, b: 2.98, y0: 0.1, y1: 2.65, kind: 'door', mat: 'door' });
    ops.push({ a: 1.45, b: 3.3, y0: 2.82, y1: 3.75, bars: 2 });
    // the shopfront across the other two bays (a separate application: plain dark-framed glazing for now)
    ops.push({ a: 4.65, b: 10.45, y0: 0.1, y1: 2.95, kind: 'shop' });
    const F = facade(p0, p1, n, ops, PARAPET, 'brick', -1.2, 0.5);
    for (const [a, b] of PIERS) {
      F.piece(a, b, -0.3, 0.25, 0, 0.18, 'stone');                    // plinth
      F.piece(a, b, 4.3, 10.9, 0, 0.16, 'brick');                     // brick pilasters up the two upper storeys
      F.piece(a - 0.06, b + 0.06, 10.9, 11.85, 0, 0.24, 'stone');     // the capital blocks, each with a roundel
      roundel(F, (a + b) / 2, 11.38, 0.26);
    }
    for (const [a, b] of [[1.12, 1.4], [3.32, 3.5]]) F.piece(a, b, 0.1, 3.85, 0, 0.14, 'stone');   // doorcase pilasters
    F.piece(1.05, 3.6, 3.85, 4.2, 0, 0.3, 'stone');                    // its hood
    F.piece(3.5, FRONT_W, 3.0, 3.35, 0, 0.12, 'frame');               // shopfront head
    F.piece(3.45, FRONT_W + 0.02, 3.35, 4.25, 0, 0.3, 'fascia');      // the fascia
    F.piece(-0.02, FRONT_W + 0.02, 4.85, 5.0, 0, 0.08, 'stone');      // first-floor sill band
    F.piece(-0.02, FRONT_W + 0.02, 8.45, 8.6, 0, 0.08, 'stone');      // second-floor sill band
    for (const c of BAYS) for (const yk of [7.3, 10.95]) F.piece(c - 0.13, c + 0.13, yk - 0.08, yk + 0.32, 0, 0.09, 'stone');   // keystones
    F.piece(-0.04, FRONT_W + 0.04, 11.85, 12.62, 0, 0.12, 'stone');   // entablature over the capitals
    F.piece(-0.06, FRONT_W + 0.06, 13.08, 13.22, 0, 0.2, 'stone');    // bed mould
    for (let s = 0.12; s < FRONT_W - 0.1; s += 0.26) F.piece(s, s + 0.12, 13.08, 13.3, 0, 0.26, 'stone');   // dentils
    F.piece(-0.1, FRONT_W + 0.1, 13.3, PARAPET, 0, 0.38, 'stone');    // the cornice
    F.piece(-0.1, FRONT_W + 0.1, PARAPET, PARAPET + 0.06, -0.55, 0.38, 'stone');   // coping over the whole parapet (its brick top showed as red stripes)
    // a small slated pediment over the middle bay
    { const a = 3.45, b = 8.15, c = (a + b) / 2, sh = new THREE.Shape([new THREE.Vector2(a - 0.1, PARAPET), new THREE.Vector2(b + 0.1, PARAPET), new THREE.Vector2(c, 14.62)]);
      F.shapePiece(sh, -0.6, 0.12, 'stone');
      const inner = new THREE.Shape([new THREE.Vector2(a + 0.35, PARAPET + 0.1), new THREE.Vector2(b - 0.35, PARAPET + 0.1), new THREE.Vector2(c, 14.38)]); F.shapePiece(inner, 0.12, 0.14, 'slate'); }
  }
  // ======================================================== the long south-west side, standing on the neighbour's roof
  {
    const US = [5.3, 7.9, 10.7, 13.7, 16.7, 19.6, 22.6, 25.6, 28.8, 31.8, 34.6, 37.2];
    for (let i = 0; i < SOUTH.length - 1; i++) {
      let A = SOUTH[i], Bq = SOUTH[i + 1];
      const segs = i === 0 ? [[A, [4.2, lineAt(SOUTH, 4.2)]], [[4.2, lineAt(SOUTH, 4.2)], Bq]] : [[A, Bq]];
      for (const [p0, p1] of segs) {
        const n = outN(p0, p1), dir = wallDir(p0, p1), len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), ret = p1[0] <= 4.2 + 1e-6;
        const ops = [];
        if (!ret) for (const u of US) { if (u - 0.8 < p0[0] || u + 0.8 > p1[0]) continue; const s = (u - p0[0]) / dir[0];
          ops.push(win(p0, p1, s, 1.5, 1, 5.1, 7.4)); ops.push(win(p0, p1, s, 1.5, 2, 8.8, 11.0)); }
        if (ret) for (let k = 0; k < 4; k++) ops.push({ a: 1.35 + k * 0.42 - 0.15, b: 1.35 + k * 0.42 + 0.15, y0: 12.78, y1: 13.12, kind: 'recess' });
        const F = facade(p0, p1, n, ops, ret ? PARAPET : EAVES, 'brick', -1.2, 0.45);
        if (ret) {   // the front's ornament turns the corner: pilaster, capital and roundel, entablature, attic band and cornice
          F.piece(0, 1.1, 4.3, 10.9, 0, 0.16, 'brick'); F.piece(-0.06, 1.16, 10.9, 11.85, 0, 0.24, 'stone'); roundel(F, 0.55, 11.38, 0.26);
          F.piece(3.1, len, 10.9, 11.85, 0, 0.24, 'stone'); roundel(F, 3.6, 11.38, 0.26);
          F.piece(-0.04, len, 11.85, 12.62, 0, 0.12, 'stone'); F.piece(-0.06, len, 13.08, 13.22, 0, 0.2, 'stone');
          for (let s = 0.12; s < len - 0.1; s += 0.26) F.piece(s, s + 0.12, 13.08, 13.3, 0, 0.26, 'stone');
          F.piece(-0.1, len, 13.3, PARAPET, 0, 0.38, 'stone');
          F.piece(-0.1, len, PARAPET, PARAPET + 0.06, -0.5, 0.38, 'stone');
        } else {
          F.piece(0, len, EAVES - 0.55, EAVES - 0.38, 0, 0.1, 'band');                                           // corbelled eaves course
          for (let s = 0.1; s < len - 0.1; s += 0.34) F.piece(s, s + 0.17, EAVES - 0.38, EAVES - 0.2, 0, 0.12, 'band');
          F.piece(-0.02, len + 0.02, EAVES - 0.2, EAVES, 0, 0.2, 'stone');
        }
      }
    }
  }
  // ======================================================== the gabled east end
  {
    const p0 = [38.4, 13.9], p1 = [38.9, 3.4], n = outN(p0, p1), len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const sR = (13.9 - 7.9) / 10.5 * len, ops = [];
    for (const [s, sq] of [[2.0, false], [5.1, true], [7.85, false]]) {
      const ex = sq ? { arch: 0, head: 'stone' } : {};
      ops.push(win(p0, p1, s, 1.45, 0, 0.8, 3.2, ex)); ops.push(win(p0, p1, s, 1.45, 1, 5.0, 7.3, ex)); ops.push(win(p0, p1, s, 1.45, 2, 8.7, 11.0, ex));
    }
    const F = facade(p0, p1, n, ops, EAVES, 'brick', -1.2, 0.45, [[len, EAVES - 0.1], [sR, RIDGE_R + 0.15], [0, EAVES - 0.1]]);
    // stone copings up the two verges
    const k = 0.2, sh = new THREE.Shape([new THREE.Vector2(-0.15, EAVES - 0.2), new THREE.Vector2(sR, RIDGE_R + 0.05), new THREE.Vector2(len + 0.15, EAVES - 0.2), new THREE.Vector2(len + 0.15, EAVES - 0.2 + k), new THREE.Vector2(sR, RIDGE_R + 0.05 + k), new THREE.Vector2(-0.15, EAVES - 0.2 + k)]);
    F.shapePiece(sh, -0.5, 0.06, 'stone');
    F.piece(-0.05, len + 0.05, EAVES - 0.5, EAVES - 0.32, 0, 0.1, 'band');
  }
  // ======================================================== the north-east side: the yard behind Underbank Lofts
  {
    // the east part, beyond the stair tower
    const p0 = [38.9, 3.4], p1 = [27.7, 2.35], ops = [];
    for (const u of [36.3, 33.2, 30.1]) { const s = (38.9 - u) / (38.9 - 27.7) * Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      ops.push(win(p0, p1, s, 1.3, 0, 1.0, 3.3)); ops.push(win(p0, p1, s, 1.5, 1, 5.0, 7.4)); ops.push(win(p0, p1, s, 1.2, 2, 8.8, 10.8)); }
    const F = facade(p0, p1, outN(p0, p1), ops, EAVES, 'brick', -1.2, 0.45), len = F.len;
    F.piece(0, len, EAVES - 0.55, EAVES - 0.38, 0, 0.1, 'band'); F.piece(-0.02, len + 0.02, EAVES - 0.2, EAVES, 0, 0.2, 'stone');
  }
  {
    // the stair tower's east face, flat-topped above the roofs
    const p0 = [27.7, 2.35], p1 = [27.7, 0.4];
    const F = facade(p0, p1, outN(p0, p1), [], 14.0, 'brick', -1.2, 0.45); F.piece(-0.05, F.len + 0.05, 14.0, 14.12, 0, 0.08, 'stone');
  }
  {
    // the middle of the north side, over the yard: the tower at its east end, windows to the homes, the lift and stair behind the rest
    const p0 = [27.7, 0.4], p1 = [8.8, 0.13], len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), ops = [];
    for (const u of [22.6, 19.3, 16.0]) { const s = 27.7 - u;
      if (u > 18) ops.push(win(p0, p1, s, 1.3, 0, 1.0, 3.3));
      ops.push(win(p0, p1, s, 1.5, 1, 5.0, 7.4)); ops.push(win(p0, p1, s, 1.5, 2, 8.8, 11.0)); }
    const F = facade(p0, p1, outN(p0, p1), ops, EAVES, 'brick', -1.2, 0.45, [[len, EAVES], [3.4, EAVES], [3.4, 14.0], [0, 14.0]]);
    F.piece(-0.05, 3.45, 14.0, 14.12, 0, 0.08, 'stone');
    F.piece(3.4, len, EAVES - 0.55, EAVES - 0.38, 0, 0.1, 'band'); F.piece(3.4, len + 0.02, EAVES - 0.2, EAVES, 0, 0.2, 'stone');
    // the party wall with Underbank Lofts: blank, up to the front's parapet
    const q0 = [8.8, 0.13], q1 = [0, 0];
    facade(q0, q1, outN(q0, q1), [], PARAPET, 'brick', -1.2, 0.45);
  }
  // the stair tower above the roof slopes, with a stone coping
  add('brick', box(24.3, 0.32, 27.7, 2.35, EAVES - 0.6, 14.0)); add('stone', box(24.22, 0.25, 27.75, 2.42, 14.0, 14.12));

  // ======================================================== roofs: slate, hipped behind the front parapet; a lower gabled roof to the east
  const OV = 0.28;
  const roofStrip = (rows, key = 'slate') => {   // rows: lines of [u, y, z] points, eaves to ridge; quads between neighbouring lines
    for (let r = 0; r < rows.length - 1; r++) {
      const A = rows[r], Bq = rows[r + 1], pos = [], uv = [];
      for (let i = 0; i < A.length - 1; i++) {
        const q = [A[i], A[i + 1], Bq[i + 1], Bq[i]];
        for (const t of [[0, 1, 2], [0, 2, 3]]) for (const j of t) { pos.push(...q[j]); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      if (g.attributes.normal.getY(0) < 0) { const pa = g.attributes.position.array; for (let k = 0; k < pa.length; k += 9) for (let c = 0; c < 3; c++) { const tmp = pa[k + 3 + c]; pa[k + 3 + c] = pa[k + 6 + c]; pa[k + 6 + c] = tmp; } g.computeVertexNormals(); }
      const p = g.attributes.position; for (let k = 0; k < p.count; k++) uv.push(p.getX(k) / 2.4, Math.hypot(p.getZ(k) - A[0][2], p.getY(k) - A[0][1]) / 1.6);
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); add(key, g);
    }
  };
  const line = (u0, u1, zf, yv, n = 16) => Array.from({ length: n + 1 }, (_, i) => { const u = u0 + (u1 - u0) * i / n; return [u, yv, zf(u)]; });
  {
    // the front part: ridge at z 5.95, +14.4; hipped at the front (the hip meets the ridge 3.4 m back), closed by a gable at u 24.3
    const U0 = 0.5, UR = 3.4, U1 = 24.3, ZR = 5.95;
    const zN = (u) => lineAt(NORTH, u) - OV, zS = (u) => lineAt(SOUTH, u) + OV;
    const N = line(U0, U1, zN, EAVES - 0.1), R = line(UR, U1, () => ZR, RIDGE), S = line(U0, U1, zS, EAVES - 0.1);
    roofStrip([N, R]); roofStrip([S, R]);
    const hip = new THREE.BufferGeometry(); hip.setAttribute('position', new THREE.Float32BufferAttribute([...N[0], ...S[0], ...R[0]], 3)); hip.computeVertexNormals();
    if (hip.attributes.normal.getY(0) < 0) { const pa = hip.attributes.position.array; for (let c = 0; c < 3; c++) { const t = pa[3 + c]; pa[3 + c] = pa[6 + c]; pa[6 + c] = t; } hip.computeVertexNormals(); }
    hip.setAttribute('uv', new THREE.Float32BufferAttribute([N[0][2] / 2.4, 0, S[0][2] / 2.4, 0, ZR / 2.4, 1.6], 2)); add('slate', hip);
    add('ridge', box(UR - 0.05, ZR - 0.12, U1, ZR + 0.12, RIDGE - 0.05, RIDGE + 0.1));
    // its east gable, above the lower roof
    const sh = new THREE.Shape([new THREE.Vector2(zN(U1), EAVES - 0.3), new THREE.Vector2(zS(U1), EAVES - 0.3), new THREE.Vector2(ZR, RIDGE + 0.02)]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }); g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)).setPosition(U1 - 0.15, 0, 0)); flipWinding(g); add('brick', g);
  }
  {
    // the east part: ridge at z 7.9, +14.1, between the gable at u 24.3 and the east gable wall
    const U0 = 24.3, ZR = 7.9, uEnd = (z) => 38.4 + 0.5 * (13.9 - z) / 10.5 - 0.1;
    const zN = (u) => lineAt(NORTH_R, u) - OV, zS = (u) => lineAt(SOUTH, u) + OV;
    const N = Array.from({ length: 13 }, (_, i) => { const u1 = uEnd(zN(38.9)), u = U0 + (u1 - U0) * i / 12; return [u, EAVES - 0.1, zN(u)]; });
    const S = Array.from({ length: 13 }, (_, i) => { const u1 = uEnd(zS(38.4)), u = U0 + (u1 - U0) * i / 12; return [u, EAVES - 0.1, zS(u)]; });
    const R = Array.from({ length: 13 }, (_, i) => { const u1 = uEnd(ZR), u = U0 + (u1 - U0) * i / 12; return [u, RIDGE_R, ZR]; });
    roofStrip([N, R]); roofStrip([S, R]);
    add('ridge', box(U0, ZR - 0.12, uEnd(ZR), ZR + 0.12, RIDGE_R - 0.05, RIDGE_R + 0.1));
    const sh = new THREE.Shape([new THREE.Vector2(zN(U0), EAVES - 0.3), new THREE.Vector2(zS(U0), EAVES - 0.3), new THREE.Vector2(ZR, RIDGE_R + 0.02)]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }); g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)).setPosition(U0 - 0.15, 0, 0)); flipWinding(g); add('brick', g);
  }
  // a flat lead roof over the front behind the parapet, where the hip leaves a gap, and over the stair tower
  add('roofLead', box(0.45, 0.4, 0.75, FRONT_W - 0.4, EAVES - 0.15, EAVES - 0.05));
  add('roofLead', box(24.4, 0.42, 27.6, 2.3, 13.9, 13.95));

  // ======================================================== assemble
  const clip = M.brick?.clippingPlanes;
  const std = (o) => new THREE.MeshStandardMaterial({ ...o, clippingPlanes: clip });
  const mats = {
    brick: M.brick2 || M.cBrickOld, band: (() => { const m = (M.cBrickOld || M.brick2).clone(); m.clippingPlanes = clip; m.side = THREE.DoubleSide; return m; })(),
    stone: M.stone, sill: M.stone,
    frame: std({ color: '#ede9e1', roughness: 0.5 }), door: std({ color: '#1f2224', roughness: 0.4 }), fascia: std({ color: '#2b2e31', roughness: 0.5 }),
    glass: M.glass || new THREE.MeshPhysicalMaterial({ color: '#242c33', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.5, clearcoat: 1, clippingPlanes: clip }),
    slate: (() => { const m = (M.slate || M.cSlate).clone(); m.color.set('#8d939b'); m.envMapIntensity = 0.6; m.clippingPlanes = clip; return m; })(),   // darker than the shared slate: the shallow south slopes caught the full sun and read white ridge: std({ color: '#3d4044', roughness: 0.7 }), roofLead: std({ color: '#7a8085', roughness: 0.55, metalness: 0.12 }),
  };
  const meshes = {};
  for (const [k, list] of Object.entries(G)) {
    if (k.startsWith('_')) continue;
    for (const gg of list) if (!gg.userData.brickUV && (k === 'brick' || k === 'band' || k === 'stone')) {
      gg.computeVertexNormals(); const p = gg.attributes.position, nn = gg.attributes.normal, uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) { const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)); uv[2 * i] = (ay > 0.7 ? p.getX(i) : ax > 0.7 ? p.getZ(i) : p.getX(i)) / 2.2; uv[2 * i + 1] = (ay > 0.7 ? p.getZ(i) : p.getY(i)) / 2.2; }
      gg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    for (const gg of list) { if (!gg.attributes.uv) gg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(gg.attributes.position.count * 2), 2)); if (!gg.attributes.normal) gg.computeVertexNormals(); }
    const g = mergeGeometries(list, false); if (!g) { console.warn('spg merge', k); continue; }
    const m = new THREE.Mesh(g, mats[k] || M.stone); m.castShadow = k !== 'glass'; m.receiveShadow = true; m.name = 'spg_' + k;
    group.add(m); meshes[k] = m;
  }
  // rooms behind the glass (light up with the floor)
  const roomTex = new THREE.TextureLoader().load((opts.base || 'assets/') + 'tex/room_atlas.jpg'); roomTex.colorSpace = THREE.SRGBColorSpace;
  const unitRooms = new Map();
  for (const [plot, list] of Object.entries(roomGeo)) {
    const mat = roomMaterial(roomTex); mat.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(mergeGeometries(list, false), mat); mesh.name = 'rooms_' + plot; mesh.renderOrder = 1; mesh.userData.bright = 0.85; mat.uniforms.uBright.value = 0.2; group.add(mesh); unitRooms.set(+plot, mesh);
  }
  // floor slabs (seen when a floor is cut open)
  {
    const slab = [], ip = insetPoly(OUTLINE, 0.45) || OUTLINE, shp = new THREE.Shape(ip.map(([u, z]) => new THREE.Vector2(u, -z)));
    for (let f = 0; f < NF; f++) { const g = new THREE.ExtrudeGeometry(shp, { depth: 0.3, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, SPG_LEVELS[f] - 0.28, 0); slab.push(g.toNonIndexed()); }
    const sg = mergeGeometries(slab, false);
    { const p = sg.attributes.position, uv = sg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.6, p.getZ(i) / 1.6); }
    const sm = new THREE.Mesh(sg, M.timber || M.plaster); sm.receiveShadow = true; sm.name = 'spg_slabs'; group.add(sm);
  }
  // picking volumes: a box per home and per floor
  const pick = new THREE.Group(); pick.name = 'pick'; const invis = new THREE.MeshBasicMaterial({ visible: false });
  const unitHit = new Map(), floorHit = [[], [], []];
  const top = (f) => f < NF - 1 ? SPG_LEVELS[f + 1] : EAVES;
  for (const u of SPG_UNITS) {
    const [a, b, c, d] = u.fp;
    const m = new THREE.Mesh(box(a, -d, c, -b, u.level + 0.05, top(u.floor) - 0.05), invis); m.userData.plot = u.plot; m.userData.floor = u.floor; pick.add(m); unitHit.set(u.plot, m);
  }
  for (let f = 0; f < NF; f++) { const m = new THREE.Mesh(box(0, 0, 38.9, 13.9, SPG_LEVELS[f], top(f)), invis); m.userData.floor = f; pick.add(m); floorHit[f].push(m); }
  group.add(pick);
  group.updateMatrixWorld(true);
  const W2 = (lp) => lp.clone().applyMatrix4(group.matrixWorld);
  for (const w of windows) { w.pos = W2(w.local); w.normal = new THREE.Vector3(w.n[0], 0, -w.n[1]).applyQuaternion(group.quaternion); }
  return {
    group, meshes, windows, unitRooms, unitHit, floorHit, pick, y0, FH: 4.0, NF, outlinePlan: OUTLINE.map(([u, z]) => [u, -z]), levels: SPG_LEVELS,
    outlineWorld: OUTLINE.map(([u, z]) => tw(u, z)), bulbs: bulbs.map(W2),
    siteWorld: OUTLINE.map(([u, z]) => tw(u, z)),
    toWorld: (u, v) => tw(u, -v), local: (u, y, v) => W2(new THREE.Vector3(u, y, -v)), units: SPG_UNITS, eaves: EAVES,
  };
}
