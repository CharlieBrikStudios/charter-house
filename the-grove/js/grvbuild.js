// The Grove, Buxton: the former Grove Hotel on Grove Parade (c.1770, refronted, Grade II) with the 1883 cast-iron and glass
// canopy that runs along Grove Parade, round the curved corner and down Spring Gardens. Four storeys of dressed gritstone
// with painted ashlar dressings (string courses at each floor, sills, quoins), timber sashes, a Welsh slate roof with
// stone stacks, dormers over the Spring Gardens wing, and shops under the canopy on the ground floor.
// From the Still House Design survey drawings (E005 roof plan, E006/E007 elevations, E008 massing) and the approved GA
// plans (P101G–P301G); the outline is the OpenStreetMap / Overture footprint in the plan frame of grv_data.js.
// Plan frame: x = u north along the Grove Parade front, z = v back into the building (east). Heights: y = 0 is the first
// floor; the ground floor (shops) is at y = -2.7, the eaves at +7.8 (10.5 above the pavement), the ridge at +9.5.
// Exterior first (Charlie, 16 Dec): the outside will not change; the interiors are kept light (unit volumes, simple slabs).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GRV_SITE, GRV_UNITS, GRV_FH, GRV_GF } from './grv_data.js?v=1796680000';
import { roomBox } from './building.js?v=1796680000';
import { roomMaterial } from './materials.js?v=1796680000';
import { insetPoly, polyArea } from './world.js?v=1796680000';
import { GRV_ROOF, GRV_ROOFS, GRV_LEVELS, GRV_FLATS } from './grv_roof.js?v=1796680000';

const NF = 3, FH = GRV_FH, GF = GRV_GF;
const EAVES = 7.8, RIDGE = 9.5;
// the Grove Parade front, north (party wall with Lavender & Green) to the curved corner, then down Spring Gardens
const FRONT = [[26.5, 0.0], [23.4, -0.7], [19.9, -1.5], [16.3, -2.0], [13.4, -2.4], [10.0, -2.6], [6.5, -2.4], [2.9, -2.1], [-0.4, -1.2], [-2.9, 0.0], [-4.4, 1.1], [-5.4, 3.2], [-5.3, 6.2]];
const SPRING = [[-5.3, 6.2], [-7.7, 10.8], [-9.0, 14.2], [-10.0, 16.8]];
const REAR = [[-10.0, 16.8], [8.3, 16.8], [8.3, 9.5], [15.0, 9.5], [15.0, 16.8], [24.0, 16.8]];
// the upper floors on Grove Parade stand straight, set back behind the shops: the shops come forward under a flat roof to the
// curved line above (FRONT), and the canopy runs on in front of them (First Floor GA "FLAT ROOF", E005, the window photos; 16 Dec)
const UPFRONT = [[26.5, 0.15], [-1.0, 0.4], [-2.9, 2.75]];
// the Spring Gardens wing over the shops: its street wall stands straight from the corner to its back corner (P101G-P301G),
// behind the shops' line; the shops run on along Spring Gardens under the canopy
const WINGST = [[-2.9, 2.75], [-6.99, 12.78]];
// the shell floor by floor off the GA plans (tools/grv_shell.py): [ground (shops), first, second, third]. The rear-left wing
// and the middle are two storeys over the shops; the third floor is the front range, Unit 17, the stair core and the wing
const ccw = (p) => polyArea(p) > 0 ? p : p.slice().reverse();
export const GRV_OUTLINE = ccw(GRV_LEVELS[1]);
export const GRV_OPENINGS = [];   // every sash window, in plan (for the flats' plaster linings in grvfit.js), filled when the model is built
// the ground floor's footprint, shops included (the town's map blocks are cut back to this)
export const GRV_FOOT = ccw(GRV_LEVELS[0]);
// the canopy runs on past the hotel both ways: north in front of Lavender & Green, east along Spring Gardens to Clarks
const CANOPY_N = [[33.4, 3.1], [32.2, 2.1], [30.8, 1.2], [29.0, 0.6]];
const CANOPY_E = [[-10.4, 17.7], [-12.1, 21.5], [-13.6, 26.3], [-15.3, 36.1], [-16.2, 42.1], [-17.0, 48.9]];

function flipWinding(g) {
  const idx = g.index;
  if (idx) { for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, a); } }
  else for (const name of Object.keys(g.attributes)) { const at = g.attributes[name], k = at.itemSize, arr = at.array; for (let t = 0; t < at.count; t += 3) for (let c = 0; c < k; c++) { const i1 = (t + 1) * k + c, i2 = (t + 2) * k + c, tmp = arr[i1]; arr[i1] = arr[i2]; arr[i2] = tmp; } }
  g.computeVertexNormals();
}
// smooth a polyline (Chaikin) so the long front reads as one gentle curve, not facets
function smooth(pts, n = 2) {
  let p = pts;
  for (let k = 0; k < n; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1]; q.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]); } q.push(p[p.length - 1]); p = q; }
  return p;
}
const pipUV = (P, u, v) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ui, vi] = P[i], [uj, vj] = P[j]; if ((vi > v) !== (vj > v) && u < (uj - ui) * (v - vi) / (vj - vi) + ui) c = !c; } return c; };
const distEdge = (P, u, v) => { let d = 1e9; for (let i = 0; i < P.length; i++) { const [ax, az] = P[i], [bx, bz] = P[(i + 1) % P.length], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1; const t = Math.max(0, Math.min(1, ((u - ax) * dx + (v - az) * dz) / L2)); d = Math.min(d, Math.hypot(u - ax - t * dx, v - az - t * dz)); } return d; };
const lenOf = (p) => { let L = 0; for (let i = 0; i < p.length - 1; i++) L += Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); return L; };
// offset a polyline sideways by d (positive = to the left of the direction of travel, i.e. outward for the front walked north -> south)
function offsetLine(p, d) {
  return p.map((q, i) => {
    const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1;
    return [q[0] - dz / L * d, q[1] + dx / L * d];
  });
}
// the canopy's fascia: a cast-iron fringe of pointed drops between the columns, as on the 1883 drawings
function valanceTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d');
  x.clearRect(0, 0, 512, 128); x.fillStyle = '#e4ded0';
  x.fillRect(0, 0, 512, 34);
  x.fillStyle = '#2b3330'; x.fillRect(0, 34, 512, 6);
  for (let i = 0; i < 16; i++) { const cx = i * 32 + 16; x.beginPath(); x.moveTo(cx - 13, 40); x.lineTo(cx + 13, 40); x.lineTo(cx, 110); x.closePath(); x.fill(); x.beginPath(); x.arc(cx, 58, 6, 0, Math.PI * 2); x.fillStyle = '#e4ded0'; x.fill(); x.fillStyle = '#2b3330'; }
  x.fillStyle = '#c9a24f'; for (let i = 0; i < 16; i++) x.fillRect(i * 32 + 14, 14, 4, 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function signTexture(text) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const x = c.getContext('2d');
  x.fillStyle = '#1f2a26'; x.fillRect(0, 0, 1024, 256);
  x.fillStyle = '#d9b860'; x.font = 'bold 150px Georgia, "Times New Roman", serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  if ('letterSpacing' in x) x.letterSpacing = '18px';
  x.fillText(text, 512, 136);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function grvBasis() {
  const [ux, uz] = GRV_SITE.u;
  const theta = Math.atan2(-uz, ux), c = Math.cos(theta), sn = Math.sin(theta);
  return { theta, tw: (u, v) => [GRV_SITE.origin[0] + u * c + v * sn, GRV_SITE.origin[1] - u * sn + v * c] };
}

export function buildGRV(M, opts = {}) {
  const { groundAt } = opts;
  const B = grvBasis(), tw = B.tw;
  const group = new THREE.Group(); group.name = 'TheGrove';
  group.rotation.y = B.theta;
  // datum: the first floor, 2.7 m over the Grove Parade pavement in front of the middle of the front
  const pave = groundAt(...tw(12, -4.5));
  const y0 = pave - GF + 0.05;
  group.position.set(GRV_SITE.origin[0], y0, GRV_SITE.origin[1]);
  group.userData.y0 = y0;
  const gl = (u, v) => groundAt(...tw(u, v)) - y0;   // the ground, in the building's frame
  const G = {}; const add = (k, g) => (G[k] ||= []).push(g.index ? g.toNonIndexed() : g);
  const box = (u0, v0, u1, v1, ya, yb) => { const g = new THREE.BoxGeometry(Math.max(0.01, Math.abs(u1 - u0)), Math.max(0.01, yb - ya), Math.max(0.01, Math.abs(v1 - v0))); g.translate((u0 + u1) / 2, (ya + yb) / 2, (v0 + v1) / 2); return g; };
  const windows = [], roomGeo = {}, bulbs = [];
  const unitAt = (f, u, v) => GRV_UNITS.find(q => q.floor === f && u >= q.fp[0] - 0.4 && u <= q.fp[2] + 0.4 && v >= -q.fp[3] - 0.6 && v <= -q.fp[1] + 0.6);
  const LV = [0, FH, 2 * FH];

  // ---- a straight wall p0 -> p1 with openings; n = outward normal. Openings {a, b, y0, y1, kind: 'sash'|'shop'|'door', plot, floor}
  const facade = (p0, p1, n, openings, yTop, mat = 'stone', yBase = GF - 1.2, D = 0.55, cut = true) => {
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); if (len < 0.05) return null;
    const dir = [(p1[0] - p0[0]) / len, (p1[1] - p0[1]) / len];
    const sh = new THREE.Shape([new THREE.Vector2(0, yBase), new THREE.Vector2(len, yBase), new THREE.Vector2(len, yTop), new THREE.Vector2(0, yTop)]);
    if (cut) for (const o of openings) { const h = new THREE.Path(); h.moveTo(o.a, o.y0); h.lineTo(o.b, o.y0); h.lineTo(o.b, o.y1); h.lineTo(o.a, o.y1); h.lineTo(o.a, o.y0); sh.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: D, bevelEnabled: false });
    const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(dir[0], 0, dir[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0], 0, n[1]));
    const m = basis.clone(); m.setPosition(p0[0] - n[0] * D, 0, p0[1] - n[1] * D); g.applyMatrix4(m);
    const p = g.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[2 * i] = ((p.getX(i) - p0[0]) * dir[0] + (p.getZ(i) - p0[1]) * dir[1] + ((p.getX(i) - p0[0]) * n[0] + (p.getZ(i) - p0[1]) * n[1])) / 2.4; uv[2 * i + 1] = p.getY(i) / 2.4; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.userData.stoneUV = true;
    if (m.determinant() < 0) flipWinding(g);
    add(mat, g);
    const at = (s, y, d) => [p0[0] + dir[0] * s + n[0] * d, y, p0[1] + dir[1] * s + n[1] * d];
    const piece = (s0, s1, ya, yb, d0, d1, key) => {
      const a = at(s0, ya, d0), b = at(s1, yb, d1);
      const g2 = new THREE.BoxGeometry(Math.max(0.01, s1 - s0), Math.max(0.01, yb - ya), Math.max(0.01, Math.abs(d1 - d0)));
      const mm = basis.clone(); mm.setPosition((a[0] + b[0]) / 2, (ya + yb) / 2, (a[2] + b[2]) / 2); g2.applyMatrix4(mm); if (mm.determinant() < 0) flipWinding(g2); add(key, g2);
    };
    for (const o of openings) {
      const w = o.b - o.a, c = (o.a + o.b) / 2, fr = 0.07, dIn = cut ? -0.14 : 0.1;
      if (!cut) piece(o.a + 0.02, o.b - 0.02, o.y0 + 0.02, o.y1 - 0.02, 0.0, dIn - 0.09, 'darkBack');   // a dark room behind the glass, not the stone face
      if (o.kind === 'shop') {   // a timber shopfront: stall riser, big plate glass, transom, pilasters each side
        piece(o.a, o.b, o.y0, o.y0 + 0.55, dIn - 0.05, dIn + 0.03, 'shopTimber');
        piece(o.a + 0.03, o.b - 0.03, o.y0 + 0.55, o.y1 - 0.05, dIn - 0.07, dIn - 0.06, 'glass');
        for (const yy of [o.y0 + 0.55, o.y1 - 0.5, o.y1 - 0.04]) piece(o.a, o.b, yy - 0.04, yy + 0.04, dIn - 0.08, dIn + 0.03, 'shopTimber');
        for (const ss of [o.a + 0.04, o.b - 0.04]) piece(ss - 0.06, ss + 0.06, o.y0, o.y1, dIn - 0.08, dIn + 0.04, 'shopTimber');
        if (w > 2.6) piece(c - 0.035, c + 0.035, o.y0 + 0.55, o.y1, dIn - 0.08, dIn + 0.02, 'shopTimber');
        continue;
      }
      if (o.kind === 'door') { piece(o.a, o.b, o.y0, o.y1, dIn - 0.06, dIn, 'door'); piece(o.a + 0.08, o.b - 0.08, o.y1 - 0.5, o.y1 - 0.08, dIn - 0.07, dIn - 0.06, 'glass'); continue; }
      // painted timber sash: frame, meeting rail, glazing, painted ashlar sill and head
      piece(o.a, o.a + fr, o.y0, o.y1, dIn - 0.07, dIn + 0.02, 'frame'); piece(o.b - fr, o.b, o.y0, o.y1, dIn - 0.07, dIn + 0.02, 'frame');
      piece(o.a, o.b, o.y0, o.y0 + fr, dIn - 0.07, dIn + 0.02, 'frame'); piece(o.a, o.b, o.y1 - fr, o.y1, dIn - 0.07, dIn + 0.02, 'frame');
      const mid = o.y0 + (o.y1 - o.y0) * 0.5;
      piece(o.a, o.b, mid - 0.035, mid + 0.035, dIn - 0.09, dIn + 0.02, 'frame');
      piece(o.a + 0.02, o.b - 0.02, o.y0 + 0.02, o.y1 - 0.02, dIn - 0.045, dIn - 0.035, 'glass');
      piece(o.a - 0.1, o.b + 0.1, o.y0 - 0.14, o.y0, -0.03, 0.08, 'dress');
      piece(o.a - 0.12, o.b + 0.12, o.y1, o.y1 + 0.26, -0.02, 0.04, 'dress');
      for (const s of [o.a - 0.16, o.b]) piece(s, s + 0.16, o.y0, o.y1, -0.02, 0.025, 'dress');   // painted ashlar surrounds
      { const wq = at(c, o.y0, 0); GRV_OPENINGS.push({ u: wq[0], v: wq[2], y0: o.y0, y1: o.y1, w, n: [n[0], n[1]] }); }
      if (o.plot == null) continue;
      const hh = o.y1 - o.y0, wp = at(c, o.y0 + hh / 2, 0);
      windows.push({ id: o.id, plot: o.plot, floor: o.floor, local: new THREE.Vector3(wp[0], wp[1], wp[2]), n: [n[0], -n[1]], w, h: hh });
      const bx0 = Math.max(0.08, o.a - 0.5), bx1 = Math.min(len - 0.08, o.b + 0.5), fy = LV[o.floor];
      const rg = roomBox(bx0, fy + 0.02, 0.55, bx1, fy + 2.3, 3.2, 1, (o.plot * 7.3) % 1);
      const rm = new THREE.Matrix4().makeBasis(new THREE.Vector3(dir[0], 0, dir[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-n[0], 0, -n[1]));
      rm.setPosition(p0[0], 0, p0[1]); rg.applyMatrix4(rm); (roomGeo[o.plot] ||= []).push(rg);
    }
    return { at, piece, dir, len };
  };
  const outN = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); return [-dz / L, dx / L]; };
  const segDist = (u, v, p, q) => { const dx = q[0] - p[0], dz = q[1] - p[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((u - p[0]) * dx + (v - p[1]) * dz) / L2)); return Math.hypot(u - p[0] - t * dx, v - p[1] - t * dz); };
  // the edge of ring P nearest the middle of a-b
  const edgeOn = (P, a, b) => { const mu = (a[0] + b[0]) / 2, mv = (a[1] + b[1]) / 2; let best = 1e9, e = [P[0], P[1]]; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length], d = segDist(mu, mv, p, q); if (d < best) { best = d; e = [p, q]; } } return e; };
  // floors: window heads and sills over each floor (E006): first 0.6–2.0, second 3.2–4.7, third 5.9–7.2
  const WIN = [[0, 0.62, 2.05], [1, 3.25, 4.7], [2, 5.92, 7.15]];
  // a run of facets with bays at a steady spacing along the whole run, so the windows do not restart at each facet
  const run = (pts, { bay = 3.7, start = 1.9, shopBays = true, upper = true, doorAt = [], ww = 1.18, top = EAVES, skip = () => false } = {}) => {
    const total = lenOf(pts); let s0 = 0;
    const bays = []; for (let s = start; s < total - 0.9; s += bay) bays.push(s);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = outN(a, b), ops = [];
      for (const s of bays) {
        if (s < s0 || s >= s0 + L) continue;
        const lc = s - s0, mu = a[0] + (b[0] - a[0]) * lc / L, mv = a[1] + (b[1] - a[1]) * lc / L;
        if (shopBays && !skip(s, -1)) ops.push(doorAt.some(d => Math.abs(d - s) < bay / 2) ? { a: lc - 0.6, b: lc + 0.6, y0: GF, y1: GF + 2.35, kind: 'door' } : { a: lc - Math.min(1.5, bay / 2 - 0.3), b: lc + Math.min(1.5, bay / 2 - 0.3), y0: GF + 0.02, y1: GF + 2.4, kind: 'shop' });
        if (upper) for (const [f, ya, yb] of WIN) { if (skip(s, f)) continue; const uu = unitAt(f, mu - n[0] * 2, mv - n[1] * 2); ops.push({ a: lc - ww / 2, b: lc + ww / 2, y0: ya, y1: yb, plot: uu && uu.plot, floor: f, id: `W${f}_${s.toFixed(1)}` }); }
      }
      const fits = ops.every(o => o.a > 0.12 && o.b < L - 0.12), e = fits ? 0 : 0.12, dd = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      for (const o of ops) { o.a += e; o.b += e; }
      const F = facade([a[0] - dd[0] * e, a[1] - dd[1] * e], [b[0] + dd[0] * e, b[1] + dd[1] * e], n, ops, top, 'stone', undefined, undefined, fits);
      if (F) {
        // painted ashlar: plinth band over the shops, string course at each floor, the eaves cornice
        F.piece(-0.02, F.len + 0.02, GF + 2.45, GF + 2.95, -0.02, 0.1, 'dress');
        for (const yb of [-0.12, 2.58, 5.28]) if (yb + 0.18 < top - 0.45) F.piece(-0.02, F.len + 0.02, yb, yb + 0.18, -0.02, 0.07, 'dress');
        F.piece(-0.05, F.len + 0.05, top - 0.42, top - 0.12, -0.02, 0.2, 'dress');
        F.piece(-0.07, F.len + 0.07, top - 0.12, top + 0.02, -0.02, 0.3, 'dress');
      }
      s0 += L;
    }
  };

  // ======================================================== walls
  const front = smooth(FRONT, 2);
  // Grove Parade: the shops under the canopy, the hotel door at the arch, up to a stone parapet round their flat roof
  run(front, { bay: 3.72, start: 1.75, doorAt: [8.2], upper: false, top: 0.95 });
  // the three floors of flats above, on the straight wall set back behind the shops' roof
  run(UPFRONT.slice(0, 2), { bay: 3.85, start: 1.9, shopBays: false });
  run(UPFRONT.slice(1), { bay: 2.2, start: 1.1, shopBays: false });
  // the shops' flat roofs: milled lead with rolls every 0.6 m, between the parapets and the flats' walls (no bare grey slab), in front
  // of the flats and behind the wing where the shops reach further back than the floors above (E005 "flat roof below")
  for (const fl of GRV_FLATS) { const ring = polyArea(fl) > 0 ? fl : fl.slice().reverse();
    const shp = new THREE.Shape(ring.map(([u, v]) => new THREE.Vector2(u, -v))); const g = new THREE.ShapeGeometry(shp); g.rotateX(-Math.PI / 2); g.translate(0, 0.06, 0);
    { const p = g.attributes.position, uv = g.attributes.uv; for (let k = 0; k < p.count; k++) uv.setXY(k, p.getX(k) / 2, p.getZ(k) / 2); } add('lead', g);
    const us = ring.map(q => q[0]), vs = ring.map(q => q[1]);
    for (let u = Math.ceil(Math.min(...us) / 0.6) * 0.6; u < Math.max(...us); u += 0.6) { let v0 = null, v1 = null;
      for (let v = Math.min(...vs); v <= Math.max(...vs) + 0.05; v += 0.05) { if (pipUV(ring, u, v)) { if (v0 == null) v0 = v; v1 = v; } else if (v0 != null) { if (v1 - v0 > 0.2) { const r = new THREE.CylinderGeometry(0.03, 0.03, v1 - v0, 6); r.rotateX(Math.PI / 2); r.translate(u, 0.08, (v0 + v1) / 2); add('lead', r); } v0 = null; } }
      if (v0 != null && v1 - v0 > 0.2) { const r = new THREE.CylinderGeometry(0.03, 0.03, v1 - v0, 6); r.rotateX(Math.PI / 2); r.translate(u, 0.08, (v0 + v1) / 2); add('lead', r); } } }
  run(SPRING, { bay: 3.4, start: 1.6, upper: false, top: 0.95 });    // the shops along Spring Gardens, under the canopy
  run(WINGST, { bay: 3.4, start: 1.6, shopBays: false });             // the Spring Gardens wing over them
  // rear walls floor by floor (GA plans): plain coursed gritstone with sashes. Each floor's outline gets its own band of wall, so
  // the two-storey rear wings stop under their lean-to roofs and the third floor stands on; the street fronts are the runs above.
  // A wall that a lower roof leans against has no windows (they would sit under the slates); the north wall is the party wall.
  { const STREET = [UPFRONT, WINGST, smooth(FRONT, 2), SPRING];
    const onStreet = (a, b) => STREET.some(pl => pl.some((p, i) => i < pl.length - 1 && [0.25, 0.5, 0.75].every(t => { const u = a[0] + (b[0] - a[0]) * t, v = a[1] + (b[1] - a[1]) * t; return segDist(u, v, p, pl[i + 1]) < 0.12; })));
    const BANDS = [[GF - 1.2, 0], [0, FH], [FH, 2 * FH], [2 * FH, EAVES]];
    GRV_LEVELS.forEach((lv0, li) => {
      const lv = ccw(lv0), up = GRV_LEVELS[li + 1] ? ccw(GRV_LEVELS[li + 1]) : null;
      for (let i = 0; i < lv.length; i++) {
        const a = lv[i], b = lv[(i + 1) % lv.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.3 || onStreet(a, b)) continue;
        let n = outN(a, b); const mu = (a[0] + b[0]) / 2, mv = (a[1] + b[1]) / 2; if (pipUV(lv, mu + n[0] * 0.3, mv + n[1] * 0.3)) n = [-n[0], -n[1]];
        const north = Math.abs(a[0] - 26.5) < 0.06 && Math.abs(b[0] - 26.5) < 0.06;
        const under = up && [0.2, 0.5, 0.8].every(t => segDist(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, ...edgeOn(up, a, b)) < 0.15);   // the floor above carries on up this wall
        const below = li >= 2 && pipUV(ccw(GRV_LEVELS[li - 1]), mu + n[0] * 0.5, mv + n[1] * 0.5);   // a lower roof leans on it
        let [ya, yb] = BANDS[li];
        if (li === 0 && !under) yb = 0.55;   // the shops' parapet round their flat roof
        const f = li - 1, ops = [];
        if (f >= 0 && !north && !below) for (let s = 1.6; s < L - 1.0; s += 3.6) { const um = a[0] + (b[0] - a[0]) * s / L, vm = a[1] + (b[1] - a[1]) * s / L, uu = unitAt(f, um - n[0] * 2, vm - n[1] * 2);
          ops.push({ a: s - 0.55, b: s + 0.55, y0: WIN[f][1], y1: WIN[f][2], plot: uu && uu.plot, floor: f, id: `R${li}_${i}_${s}` }); }
        const F = facade(a, b, n, ops, yb, 'stoneRear', ya);
        if (F && !under && li > 0) F.piece(-0.07, L + 0.07, yb - 0.12, yb + 0.02, -0.02, 0.22, 'dress');
        if (F && li === 0 && !under) F.piece(-0.05, L + 0.05, yb, yb + 0.08, -0.6, 0.06, 'dress');   // coping over the whole wall top (its stone top face showed as stretched streaks)
      }
    });
  }

  // (the flats' walls are the fitted rooms off the GA plans, grvfit.js: the old outline boxes stood up through the lower roofs)

  // ======================================================== roofs
  const roofGeo = (poly, eaves, ridge, inset, key = 'slate') => {
    const P = polyArea(poly) > 0 ? poly : poly.slice().reverse();
    const grow = insetPoly(P, -0.35) || P; let crown = null;
    // the inset that fits: a deep plan keeps its full hip, a tight one a smaller hip at the same pitch, never a flat lead slab
    // over the flats (16 Dec: the corner roof fell back to a pale flat roof with the room boxes showing through)
    for (const k of [1, 0.85, 0.7, 0.55, 0.42, 0.3]) { const q = insetPoly(P, inset * k); if (q && q.length === grow.length) { crown = q; ridge = eaves + (ridge - eaves) * k; break; } }
    if (!crown) { const shp = new THREE.Shape(P.map(([u, v]) => new THREE.Vector2(u, -v))); const cg = new THREE.ShapeGeometry(shp); cg.rotateX(-Math.PI / 2); cg.translate(0, eaves + 0.02, 0); add('lead', cg); return; }
    for (let i = 0; i < grow.length; i++) {
      const a = grow[i], b = grow[(i + 1) % grow.length], c = crown[(i + 1) % crown.length], d = crown[i];
      const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute([a[0], eaves - 0.1, a[1], b[0], eaves - 0.1, b[1], c[0], ridge, c[1], a[0], eaves - 0.1, a[1], c[0], ridge, c[1], d[0], ridge, d[1]], 3));
      t.computeVertexNormals(); if (t.attributes.normal.getY(0) < 0) { const pa = t.attributes.position.array; for (let k = 0; k < pa.length; k += 9) for (let q = 0; q < 3; q++) { const tmp = pa[k + 3 + q]; pa[k + 3 + q] = pa[k + 6 + q]; pa[k + 6 + q] = tmp; } t.computeVertexNormals(); }
      const p = t.attributes.position, uv = new Float32Array(p.count * 2), ex = b[0] - a[0], ez = b[1] - a[1], el = Math.hypot(ex, ez) || 1;
      for (let k = 0; k < p.count; k++) { uv[2 * k] = ((p.getX(k) - a[0]) * ex + (p.getZ(k) - a[1]) * ez) / el / 2.4; uv[2 * k + 1] = (p.getY(k) - eaves) / 1.6; }
      t.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); add(key, t);
      // black ogee gutter along every eave (Alumasc, approved)
      const L = Math.hypot(ex, ez), mo = [(a[0] + b[0]) / 2 + (ez / el) * 0.8, (a[1] + b[1]) / 2 - (ex / el) * 0.8], mi = [(a[0] + b[0]) / 2 - (ez / el) * 0.8, (a[1] + b[1]) / 2 + (ex / el) * 0.8];
      if (L > 0.3 && distEdge(GRV_OUTLINE, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2) < 0.7 && !pipUV(GRV_OUTLINE, ...mo) && pipUV(GRV_OUTLINE, ...mi)) { const gg = new THREE.BoxGeometry(L, 0.13, 0.14); gg.rotateY(-Math.atan2(ez, ex)); const nx = -(ez / el), nz = ex / el; gg.translate((a[0] + b[0]) / 2 - nx * 0.02, eaves - 0.14, (a[1] + b[1]) / 2 - nz * 0.02); add('gutter', gg); }
    }
    const shp = new THREE.Shape(crown.map(([u, v]) => new THREE.Vector2(u, -v))); const cg = new THREE.ShapeGeometry(shp); cg.rotateX(-Math.PI / 2); cg.translate(0, ridge, 0); { const p = cg.attributes.position, uv = cg.attributes.uv; for (let k = 0; k < p.count; k++) uv.setXY(k, p.getX(k) / 2.4, p.getZ(k) / 1.6); } add(ridge > eaves + 0.3 ? 'slate' : 'lead', cg);   // a pitched roof's top is slate, never a flat grey patch (Charlie, 16 Dec)
  };
  // the front range: a double-pitched roof 7.6 m deep, following the curve of the front
  const slopeRange = (front, depth, ridgeH) => { const fE = offsetLine(front, 0.35), bE = offsetLine(front, -depth), rL = offsetLine(front, -depth / 2), tri = [], uvs = [], RIDGE = ridgeH;
    const quad = (A, B, C, D, ya, yb) => { tri.push(A[0], ya, A[1], B[0], ya, B[1], C[0], yb, C[1], A[0], ya, A[1], C[0], yb, C[1], D[0], yb, D[1]);
      const l = Math.hypot(B[0] - A[0], B[1] - A[1]); uvs.push(0, 0, l / 2.4, 0, l / 2.4, 2.4, 0, 0, l / 2.4, 2.4, 0, 2.4); };
    for (let i = 0; i < front.length - 1; i++) {
      quad(fE[i], fE[i + 1], rL[i + 1], rL[i], EAVES - 0.1, RIDGE);
      quad(bE[i + 1], bE[i], rL[i], rL[i + 1], EAVES - 0.1, RIDGE);
      const L = Math.hypot(fE[i + 1][0] - fE[i][0], fE[i + 1][1] - fE[i][1]);
      if (L > 0.05 && !pipUV(GRV_OUTLINE, (fE[i][0] + fE[i + 1][0]) / 2, (fE[i][1] + fE[i + 1][1]) / 2)) { const gg = new THREE.BoxGeometry(L + 0.02, 0.13, 0.14); gg.rotateY(-Math.atan2(fE[i + 1][1] - fE[i][1], fE[i + 1][0] - fE[i][0])); gg.translate((fE[i][0] + fE[i + 1][0]) / 2, EAVES - 0.14, (fE[i][1] + fE[i + 1][1]) / 2); add('gutter', gg); }
    }
    const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute(tri, 3)); t.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    { const pa = t.attributes.position.array, ua = t.attributes.uv.array; for (let k = 0; k < pa.length; k += 9) { const ax = pa[k + 3] - pa[k], ay = pa[k + 4] - pa[k + 1], az = pa[k + 5] - pa[k + 2], bx = pa[k + 6] - pa[k], by = pa[k + 7] - pa[k + 1], bz = pa[k + 8] - pa[k + 2]; if (az * bx - ax * bz < 0) { for (let q = 0; q < 3; q++) { const tmp = pa[k + 3 + q]; pa[k + 3 + q] = pa[k + 6 + q]; pa[k + 6 + q] = tmp; } const kk = k / 9 * 6; for (let q = 0; q < 2; q++) { const tmp = ua[kk + 2 + q]; ua[kk + 2 + q] = ua[kk + 4 + q]; ua[kk + 4 + q] = tmp; } } } t.computeVertexNormals(); }   // each slope triangle faces up, also where the slopes fold round the tight corner
    add('slate', t);
    // a stone gable at each end of the front range, under the party wall and against the corner roof
    for (const i of [0, front.length - 1]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([fE[i][0], EAVES - 0.1, fE[i][1], bE[i][0], EAVES - 0.1, bE[i][1], rL[i][0], RIDGE, rL[i][1]], 3)); g.setIndex([0, 1, 2, 0, 2, 1]); add('stoneRear', g.toNonIndexed()); }
  };
  // one roof over the whole block (16 Dec): a hipped slate roof that rises from every outer wall at the same pitch (grv_roof.py),
  // so the hips and valleys meet cleanly. The old separate slopes overlapped at the corner (white shards), left the deep middle
  // as a pale flat patch and let the room boxes show through.
  // (16 Dec, round 3: one roof per roof area off the GA plans: the main hipped roof over the third floor, lean-to slate roofs over the
  // two-storey rear wings, each rising to the wall it meets)
  for (const R of GRV_ROOFS) { const P = R.p, E = R.e, pos = [], nrm = [], uv = [], sec = Math.hypot(1, R.pitch), ring = E.map(e => [e[0], e[1]]);
    const S0 = []; E.reduce((s, [ax, az, bx, bz], e) => (S0[e] = s, s + Math.hypot(bx - ax, bz - az)), 0);   // slate courses run on round the curve with no step
    for (const [i, j, k, e] of R.t) {
      const [ax, az, bx, bz] = E[e], L = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L;
      let nx = -tz, nz = tx;   // the way into the block from this wall
      const cu = (P[i][0] + P[j][0] + P[k][0]) / 3, cv = (P[i][1] + P[j][1] + P[k][1]) / 3;
      if ((cu - ax) * nx + (cv - az) * nz < 0) { nx = -nx; nz = -nz; }
      const flat = [i, j, k].every(q => P[q][2] >= R.cap - 0.01);
      const n = flat ? [0, 1, 0] : (() => { const l = Math.hypot(R.pitch, 1); return [-nx * R.pitch / l, 1 / l, -nz * R.pitch / l]; })();
      let tri = [P[i], P[j], P[k]];
      const cr = (tri[1][0] - tri[0][0]) * (tri[2][1] - tri[0][1]) - (tri[1][1] - tri[0][1]) * (tri[2][0] - tri[0][0]);
      if (cr > 0) tri = [tri[0], tri[2], tri[1]];   // wound to face up
      for (const q of tri) { pos.push(q[0], q[2], q[1]); nrm.push(...n); uv.push((S0[e] + (q[0] - ax) * tx + (q[1] - az) * tz) / 2.4, flat ? q[1] / 1.6 : ((q[0] - ax) * nx + (q[1] - az) * nz) * sec / 1.6); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); add('slate', g);
    // black ogee gutters along every eave, just under the slates' edge (none along the party wall)
    const O = 0.35, gy = R.eaves - R.pitch * O - 0.1;
    E.forEach(([ax, az, bx, bz], e) => { if (R.party.includes(e)) return; const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) return; let nx = (bz - az) / L, nz = -(bx - ax) / L;
      const mu = (ax + bx) / 2, mv = (az + bz) / 2; if (pipUV(ring, mu + nx * 0.2, mv + nz * 0.2)) { nx = -nx; nz = -nz; }
      const gg = new THREE.BoxGeometry(L + 0.06, 0.13, 0.14); gg.rotateY(-Math.atan2(bz - az, bx - ax)); gg.translate(mu + nx * (O - 0.04), gy, mv + nz * (O - 0.04)); add('gutter', gg); });
    // the party wall with Lavender & Green carried up in stone to meet the slates (no gap under the roof at that end)
    if (R.name === 'main') for (const e of R.party) { const [ax, az, bx, bz] = E[e], N = 40, wp = [];
      const hAt = (u, v) => { let best = 1e9, h = EAVES; for (const q of P) { const d = (q[0] - u) ** 2 + (q[1] - v) ** 2; if (d < best) { best = d; h = q[2]; } } return h; };
      for (let s = 0; s < N; s++) { const t0 = s / N, t1 = (s + 1) / N, u0 = ax + (bx - ax) * t0, v0 = az + (bz - az) * t0, u1 = ax + (bx - ax) * t1, v1 = az + (bz - az) * t1, h0 = hAt(u0, v0) + 0.12, h1 = hAt(u1, v1) + 0.12;
        wp.push(u0, EAVES - 0.3, v0, u1, EAVES - 0.3, v1, u1, h1, v1, u0, EAVES - 0.3, v0, u1, h1, v1, u0, h0, v0); }
      const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.computeVertexNormals(); const w2 = wg.clone(); flipWinding(w2); add('stoneRear', wg); add('stoneRear', w2); }
  }
  // dormers on the Spring Gardens slope: stone cheeks, slate tops, a sash in each
  for (const t of [0.22, 0.5, 0.78]) {
    const a = WINGST[0], b = WINGST[WINGST.length - 1], P = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], n = outN(a, b), d = [(b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1])];
    const C = [P[0] - n[0] * 1.2, P[1] - n[1] * 1.2], ang = Math.atan2(-d[1], d[0]);
    const body = new THREE.BoxGeometry(1.7, 1.9, 2.2); body.rotateY(ang); body.translate(C[0], EAVES + 0.85, C[1]); add('lead', body);
    const roof = new THREE.CylinderGeometry(0.01, 1.3, 0.8, 4, 1); roof.rotateY(Math.PI / 4); roof.scale(1.0, 1, 1.25); roof.rotateY(ang); roof.translate(C[0], EAVES + 2.2, C[1]); add('slate', roof);
    const gl2 = new THREE.BoxGeometry(1.1, 1.25, 0.05); gl2.rotateY(ang); gl2.translate(C[0] + n[0] * 1.11, EAVES + 0.8, C[1] + n[1] * 1.11); add('glass', gl2);
    const fr2 = new THREE.BoxGeometry(1.24, 0.08, 0.08); fr2.rotateY(ang); fr2.translate(C[0] + n[0] * 1.13, EAVES + 0.8, C[1] + n[1] * 1.13); add('frame', fr2);
  }
  // stone chimney stacks with clay pots (E006: a tall stack at the north party wall, stacks on the ridge, a big one on the wing)
  for (const [u, v, w, d, h, pots] of [[25.6, 3.8, 1.0, 3.2, RIDGE + 2.4, 5], [13.0, 3.6, 0.9, 1.9, RIDGE + 1.3, 3], [3.0, 3.0, 0.9, 1.6, RIDGE + 1.2, 2], [-2.6, 11.5, 2.6, 1.0, RIDGE + 2.6, 5], [19.5, 12.0, 0.9, 1.8, RIDGE + 1.0, 2]]) {
    add('stoneRear', box(u - w / 2, v - d / 2, u + w / 2, v + d / 2, pipUV(GRV_LEVELS[3], u, v) ? 2 * FH + 2.27 : 2 * FH + 0.5, h));   // the base above the top-floor flats' ceilings (2.22), under the slates: at EAVES - 0.3 it hung in the bedrooms as a stone beam (16 Dec)   // from the slates up (the stack on the rear wing from its lean-to): a deeper base stood up through the cut-away top floor add('dress', box(u - w / 2 - 0.08, v - d / 2 - 0.08, u + w / 2 + 0.08, v + d / 2 + 0.08, h - 0.22, h - 0.05));
    for (let k = 0; k < pots; k++) { const g = new THREE.CylinderGeometry(0.13, 0.16, 0.55, 10); const along = d >= w; g.translate(along ? u : u - w / 2 + w * (k + 0.5) / pots, h + 0.22, along ? v - d / 2 + d * (k + 0.5) / pots : v); add('pots', g); }
  }

  // ======================================================== the canopy (1883): cast-iron columns, glazed roof, fringe
  {
    const line = smooth([...CANOPY_N, ...FRONT, ...SPRING.slice(1), ...CANOPY_E], 2);
    const outer = offsetLine(line, 3.1), CY0 = GF + 2.75, CY1 = GF + 3.55;   // fascia height at the street edge, up to the wall
    const total = lenOf(outer); let acc = 0, nextCol = 0.6;
    const vm = new THREE.MeshStandardMaterial({ map: valanceTexture(), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.3, clippingPlanes: M.brick?.clippingPlanes });
    const valParts = [];
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i], b = line[i + 1], A = outer[i], Bq = outer[i + 1], L = Math.hypot(Bq[0] - A[0], Bq[1] - A[1]); if (L < 0.02) continue;
      // glazed roof: a sloping pane from the fascia up to the wall, with glazing bars
      const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([A[0], CY0 + 0.3, A[1], Bq[0], CY0 + 0.3, Bq[1], b[0], CY1, b[1], A[0], CY0 + 0.3, A[1], b[0], CY1, b[1], a[0], CY1, a[1]], 3)); q.computeVertexNormals();
      if (q.attributes.normal.getY(0) < 0) flipWinding(q); add('canopyGlass', q);
      // iron gutter beam along the street edge and the fringe below it
      const ang = Math.atan2(-(Bq[1] - A[1]), Bq[0] - A[0]);
      const gb = new THREE.BoxGeometry(L + 0.02, 0.3, 0.16); gb.rotateY(ang); gb.translate((A[0] + Bq[0]) / 2, CY0 + 0.15, (A[1] + Bq[1]) / 2); add('iron', gb);
      const vp = new THREE.PlaneGeometry(L, 0.55); const uvv = vp.attributes.uv; for (let k = 0; k < uvv.count; k++) uvv.setX(k, (acc + uvv.getX(k) * L) / 2.2);
      vp.translate(0, CY0 - 0.27, 0); vp.rotateY(ang); vp.translate((A[0] + Bq[0]) / 2, 0, (A[1] + Bq[1]) / 2); valParts.push(vp);
      // rafters every 1.1 m
      for (let s = (1.1 - (acc % 1.1)); s < L; s += 1.1) { const t = s / L, P = [A[0] + (Bq[0] - A[0]) * t, A[1] + (Bq[1] - A[1]) * t], W = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
        const dx = W[0] - P[0], dz = W[1] - P[1], dl = Math.hypot(dx, dz); const r = new THREE.BoxGeometry(0.05, 0.09, dl); r.rotateX(-Math.atan2(CY1 - CY0 - 0.3, dl)); r.rotateY(Math.atan2(dx, dz)); r.translate((P[0] + W[0]) / 2, (CY0 + 0.3 + CY1) / 2 + 0.03, (P[1] + W[1]) / 2); add('iron', r); }
      // columns every ~3 m on the kerb line, on the pavement
      while (nextCol < acc + L) { const t = (nextCol - acc) / L, P = [A[0] + (Bq[0] - A[0]) * t - (Bq[1] - A[1]) / L * 0.0, A[1] + (Bq[1] - A[1]) * t];
        const yb = gl(P[0], P[1]); const c = new THREE.CylinderGeometry(0.065, 0.085, CY0 - yb, 10); c.translate(P[0], (CY0 + yb) / 2, P[1]); add('iron', c);
        const base = new THREE.CylinderGeometry(0.13, 0.15, 0.35, 10); base.translate(P[0], yb + 0.17, P[1]); add('iron', base);
        const cap = new THREE.CylinderGeometry(0.16, 0.08, 0.22, 10); cap.translate(P[0], CY0 - 0.1, P[1]); add('ironGold', cap);
        nextCol += 3.05; }
      acc += L;
    }
    const vmesh = new THREE.Mesh(mergeGeometries(valParts.map(g => g.toNonIndexed()), false), vm); vmesh.name = 'grv_valance'; group.add(vmesh);
    // the entrance arches: "GROVE HOTEL" on Grove Parade, "BAR" on Spring Gardens (E006, E007)
    const arch = (at, text) => {
      let a2 = 0, k = 0; for (; k < outer.length - 1; k++) { const l = Math.hypot(outer[k + 1][0] - outer[k][0], outer[k + 1][1] - outer[k][1]); if (a2 + l >= at) break; a2 += l; }
      const A = outer[k], Bq = outer[k + 1], L = Math.hypot(Bq[0] - A[0], Bq[1] - A[1]), t = (at - a2) / L, P = [A[0] + (Bq[0] - A[0]) * t, A[1] + (Bq[1] - A[1]) * t], ang = Math.atan2(-(Bq[1] - A[1]), Bq[0] - A[0]);
      const ring = new THREE.TorusGeometry(1.25, 0.07, 6, 24, Math.PI); ring.rotateY(ang); ring.translate(P[0], CY0 + 0.05, P[1]); add('iron', ring);
      const sg = new THREE.PlaneGeometry(2.3, 0.56); sg.translate(0, CY0 + 0.95, 0); sg.rotateY(ang); sg.translate(P[0], 0, P[1]);
      const sm = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: signTexture(text), roughness: 0.5, side: THREE.DoubleSide, clippingPlanes: M.brick?.clippingPlanes })); sm.name = 'grv_sign'; group.add(sm);
      const gab = new THREE.CylinderGeometry(0.02, 1.35, 1.1, 3, 1); gab.rotateZ(0); gab.scale(1, 1, 0.12); gab.rotateY(ang); gab.translate(P[0], CY0 + 0.95, P[1]); add('canopyGlass', gab);
      for (const s of [-1.3, 1.3]) { const P2 = [P[0] + Math.cos(-ang) * s, P[1] + Math.sin(-ang) * s]; const fin = new THREE.ConeGeometry(0.09, 0.5, 8); fin.translate(P2[0], CY0 + 1.6, P2[1]); add('ironGold', fin); }
      bulbs.push(new THREE.Vector3(P[0], CY0 - 0.25, P[1]));
    };
    const front0 = lenOf(smooth(CANOPY_N, 2));
    arch(front0 + 8.6, 'GROVE HOTEL');
    arch(total - 14.0, 'BAR');
  }

  // ======================================================== light interiors: slabs and the unit volumes for the picker
  {
    const slab = [];
    for (let f = -1; f < NF; f++) { const lv = ccw(GRV_LEVELS[f + 1]), ip = insetPoly(lv, 0.4) || lv, shp = new THREE.Shape(ip.map(([u, v]) => new THREE.Vector2(u, -v)));
      const y = f < 0 ? GF : LV[f]; const g = new THREE.ExtrudeGeometry(shp, { depth: 0.25, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y - 0.24, 0); slab.push(g.toNonIndexed()); }
    const sg = mergeGeometries(slab, false); { const p = sg.attributes.position, uv = sg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.6, p.getZ(i) / 1.6); }
    const slabMat = (M.timber || M.plaster).clone(); slabMat.clippingPlanes = M.brick?.clippingPlanes || null;   // cut open with the walls: the uncut slabs above covered the floor view and the cut walls showed as spikes (16 Dec)
    const sm = new THREE.Mesh(sg, slabMat); sm.receiveShadow = true; sm.name = 'grv_slabs'; group.add(sm);
  }

  // ======================================================== materials and meshes
  const clip = M.brick?.clippingPlanes;
  const std = (o) => new THREE.MeshStandardMaterial({ ...o, clippingPlanes: clip });
  const T = (n, o = {}) => { const t = new THREE.TextureLoader().load((opts.base || 'assets/') + 'tex/' + n); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (o.srgb !== false) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const sandMap = T('sandstone_w.jpg'), sandN = T('sandstone_normal.jpg', { srgb: false });
  const mats = {
    // dressed Derbyshire gritstone: buff-grey, coursed; the rear in a darker, rougher rubble
    stone: std({ map: sandMap, normalMap: sandN, normalScale: new THREE.Vector2(1.1, 1.1), color: new THREE.Color(0.74, 0.69, 0.6), roughness: 0.9, side: THREE.DoubleSide }),   // both faces: a cut-away floor showed the wall's inside as stone spikes along its top (16 Dec)
    stoneRear: std({ map: sandMap, normalMap: sandN, normalScale: new THREE.Vector2(1.4, 1.4), color: new THREE.Color(0.7, 0.65, 0.56), roughness: 0.94, side: THREE.DoubleSide }),
    dress: std({ color: '#c9bb9c', roughness: 0.85 }),
    partition: std({ color: '#efeae2', roughness: 0.9 }),
    darkBack: std({ color: '#2a2622', roughness: 0.95 }),   // tooled gritstone dressings, a shade lighter than the walling
    frame: std({ color: '#f1eee8', roughness: 0.45 }), door: std({ color: '#2b3a33', roughness: 0.4 }),
    shopTimber: std({ color: '#26332d', roughness: 0.45 }),
    glass: M.glass || std({ color: '#242c33', roughness: 0.05, metalness: 0.1 }),
    slate: M.slate || M.cSlate, lead: std({ color: '#4f565b', roughness: 0.55, metalness: 0.2 }),   // dark milled lead, not a pale grey slab
    gutter: std({ color: '#1d1e20', roughness: 0.45, metalness: 0.3 }), pots: std({ color: '#b0643f', roughness: 0.85 }),
    iron: std({ color: '#243029', roughness: 0.42, metalness: 0.45 }), ironGold: std({ color: '#c9a24f', roughness: 0.3, metalness: 1 }),
    canopyGlass: new THREE.MeshPhysicalMaterial({ color: '#dfeae8', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.38, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: clip }),
  };
  const meshes = {};
  for (const [k, list] of Object.entries(G)) {
    if (k.startsWith('_')) continue;
    for (const gg of list) if (!gg.userData.stoneUV && (k === 'stone' || k === 'stoneRear')) {
      gg.computeVertexNormals(); const p = gg.attributes.position, nn = gg.attributes.normal, uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) { const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)); uv[2 * i] = (ay > 0.7 ? p.getX(i) : ax > 0.7 ? p.getZ(i) : p.getX(i)) / 2.4; uv[2 * i + 1] = (ay > 0.7 ? p.getZ(i) : p.getY(i)) / 2.4; }
      gg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    for (const gg of list) { if (!gg.attributes.uv) gg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(gg.attributes.position.count * 2), 2)); if (!gg.attributes.normal) gg.computeVertexNormals(); }
    const g = mergeGeometries(list.map(x => { for (const a of Object.keys(x.attributes)) if (!['position', 'normal', 'uv'].includes(a)) x.deleteAttribute(a); return x; }), false);
    if (!g) { console.warn('grv merge', k); continue; }
    const m = new THREE.Mesh(g, mats[k] || mats.stone); m.castShadow = !['glass', 'canopyGlass'].includes(k); m.receiveShadow = true; m.name = 'grv_' + k;
    group.add(m); meshes[k] = m;
  }
  const roomTex = new THREE.TextureLoader().load((opts.base || 'assets/') + 'tex/room_atlas.jpg'); roomTex.colorSpace = THREE.SRGBColorSpace;
  const unitRooms = new Map();
  for (const [plot, list] of Object.entries(roomGeo)) {
    const mat = roomMaterial(roomTex); mat.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.name = 'rooms_' + plot; mesh.visible = false;   /* no room boxes at all: the floor views showed them as dark crates (16 Dec); the fitted flats replace them */   /* light internals: no room boxes behind the glass (they read as dark crates in the floor cut-away) */ mesh.renderOrder = 1; mesh.userData.bright = 0.85; mat.uniforms.uBright.value = 0.2; group.add(mesh); unitRooms.set(+plot, mesh);
  }
  const pick = new THREE.Group(); pick.name = 'pick'; const invis = new THREE.MeshBasicMaterial({ visible: false });
  const unitHit = new Map(), floorHit = [[], [], []];
  for (const u of GRV_UNITS) {
    const [a, b, c, d] = u.fp, v0 = -d, v1 = -b, yA = LV[u.floor];
    const m = new THREE.Mesh(box(a - 0.2, v0 - 0.2, c + 0.2, v1 + 0.2, yA + 0.05, yA + FH - 0.05), invis); m.userData.plot = u.plot; m.userData.floor = u.floor; pick.add(m); unitHit.set(u.plot, m);
  }
  for (let f = 0; f < NF; f++) { const m = new THREE.Mesh(box(-11, -3, 27, 17.2, LV[f], LV[f] + FH), invis); m.userData.floor = f; pick.add(m); floorHit[f].push(m); }
  group.add(pick);
  group.updateMatrixWorld(true);
  const W2 = (lp) => lp.clone().applyMatrix4(group.matrixWorld);
  for (const w of windows) { w.pos = W2(w.local); w.normal = new THREE.Vector3(w.n[0], 0, -w.n[1]).applyQuaternion(group.quaternion); }
  const outlinePlan = GRV_OUTLINE.map(([u, v]) => [u, -v]);
  return {
    group, meshes, windows, unitRooms, unitHit, floorHit, pick, y0, FH, NF, outlinePlan, eaves: EAVES,
    outlineWorld: GRV_FOOT.map(([u, v]) => tw(u, v)), bulbs: bulbs.map(W2),
    canopyWorld: offsetLine(smooth([...CANOPY_N, ...FRONT, ...SPRING.slice(1), ...CANOPY_E], 2), 3.3).map(([u, v]) => tw(u, v)),
    toWorld: (u, v) => tw(u, -v), local: (u, y, v) => W2(new THREE.Vector3(u, y, -v)), units: GRV_UNITS,
  };
}
