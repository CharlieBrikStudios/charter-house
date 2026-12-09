// Market Place landmarks seen down Churchgate from Charter House, placed from Google Earth / aerial survey:
//  - St Mary's Church (Grade I): red sandstone, Perpendicular nave by Lewis Wyatt (1813–17), pinnacled west tower,
//    14th-century chancel, on its raised churchyard ~60–90 m north-west of the site, opposite the Churchgate car park.
//  - Stockport Market Hall (1861, Grade II): eight gabled glass bays on cast iron, the "glass umbrella".
// Built in each landmark's own frame (x = geographic east, z = geographic south) then rotated into site coordinates.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { boxUV } from './building.js?v=1796510000';

const box = (x0, y0, z0, x1, y1, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g; };

// pointed (drop) arch outline: width w, springing at hs, radius factor k (1 = equilateral)
function archShape(w, hs, k = 0.9, inset = 0) {
  const s = new THREE.Shape(); const R = k * w, hw = w / 2 - inset;
  s.moveTo(-hw, 0); s.lineTo(hw, 0); s.lineTo(hw, hs);
  const cxR = w / 2 - R, a1 = Math.acos(Math.max(-1, Math.min(1, (0 - cxR) / (R - inset))));
  for (let i = 1; i <= 10; i++) { const a = (a1 * i) / 10; s.lineTo(cxR + (R - inset) * Math.cos(a), hs + (R - inset) * Math.sin(a)); }
  const cxL = -w / 2 + R;
  for (let i = 0; i <= 10; i++) { const a = Math.PI - a1 + (a1 * i) / 10; s.lineTo(cxL + (R - inset) * Math.cos(a), hs + (R - inset) * Math.sin(a)); }
  s.lineTo(-hw, 0);
  return s;
}

class Kit {
  constructor() { this.b = {}; }
  add(k, g) { if (g.index) g = g.toNonIndexed(); (this.b[k] ||= []).push(g); return g; }
  // a window on a wall plane. axis: 'x' wall faces ±z (sign), 'z' wall faces ±x. c = centre along wall, y0 = sill
  win(axis, sign, wallPos, c, y0, w, hs, { lights = 3, transom = true, k = 0.85, deep = 0.18, glass = 'glass' } = {}) {
    const place = (g, off) => {
      if (axis === 'x') { if (sign < 0) g.rotateY(Math.PI); g.translate(c, y0, wallPos + sign * off); }
      else { g.rotateY(sign > 0 ? Math.PI / 2 : -Math.PI / 2); g.translate(wallPos + sign * off, y0, c); }
      return g;
    };
    // dark glass
    this.add(glass, place(new THREE.ShapeGeometry(archShape(w, hs, k)), 0.02));
    // moulded surround
    const ring = archShape(w + 0.5, hs, k); ring.holes.push(archShape(w, hs, k));
    const sg = new THREE.ExtrudeGeometry(ring, { depth: deep, bevelEnabled: false }); this.add('stone', place(sg, 0.0));
    // mullions + transom (Perpendicular tracery)
    const top = hs + w * 0.5;
    for (let i = 1; i < lights; i++) {
      const x = -w / 2 + (w * i) / lights;
      const m = box(x - 0.06, 0, 0, x + 0.06, top, 0.12); this.add('stone', place(m, 0.02));
    }
    if (transom) { const t = box(-w / 2, hs * 0.55 - 0.06, 0, w / 2, hs * 0.55 + 0.06, 0.12); this.add('stone', place(t, 0.02)); }
    const sill = box(-w / 2 - 0.3, -0.18, 0, w / 2 + 0.3, 0, 0.3); this.add('stone', place(sill, 0.0));
  }
}

// battlemented parapet along a wall top from (x0,z0) to (x1,z1) at height y
function battlements(K, x0, z0, x1, z1, y, t = 0.5) {
  const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(2, Math.round(L / 1.6));
  const dx = (x1 - x0) / L, dz = (z1 - z0) / L, ang = Math.atan2(-dz, dx);
  const base = new THREE.BoxGeometry(L, 0.7, t); base.rotateY(ang); base.translate((x0 + x1) / 2, y + 0.35, (z0 + z1) / 2); K.add('sand', base);
  const cap = new THREE.BoxGeometry(L + 0.1, 0.12, t + 0.14); cap.rotateY(ang); cap.translate((x0 + x1) / 2, y + 0.06, (z0 + z1) / 2); K.add('stone', cap);
  for (let i = 0; i < n; i++) {
    const s = (i + 0.5) / n; if (i % 2) continue;
    const g = new THREE.BoxGeometry(L / n, 0.7, t); g.rotateY(ang); g.translate(x0 + (x1 - x0) * s, y + 1.05, z0 + (z1 - z0) * s); K.add('sand', g);
    const c = new THREE.BoxGeometry(L / n + 0.08, 0.1, t + 0.1); c.rotateY(ang); c.translate(x0 + (x1 - x0) * s, y + 1.45, z0 + (z1 - z0) * s); K.add('stone', c);
  }
}

function pinnacle(K, x, y, z, s = 0.9, h = 4.2) {
  K.add('sand', box(x - s / 2, y, z - s / 2, x + s / 2, y + h * 0.35, z + s / 2));
  K.add('stone', box(x - s / 2 - 0.08, y + h * 0.35, z - s / 2 - 0.08, x + s / 2 + 0.08, y + h * 0.35 + 0.15, z + s / 2 + 0.08));
  const sp = new THREE.ConeGeometry(s * 0.62, h * 0.65, 4, 1); sp.rotateY(Math.PI / 4); sp.translate(x, y + h * 0.35 + 0.15 + h * 0.325, z); K.add('sand', sp);
  // crockets
  for (let i = 1; i <= 3; i++) for (const [ox, oz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const r = s * 0.62 * (1 - i / 4) * 0.72; const c = new THREE.SphereGeometry(0.11, 6, 4); c.translate(x + ox * r, y + h * 0.35 + 0.15 + h * 0.65 * (i / 4), z + oz * r); K.add('stone', c);
  }
  const fin = new THREE.SphereGeometry(0.16, 8, 6); fin.translate(x, y + h + 0.2, z); K.add('stone', fin);
}

export function landmarkMaterials(tex, base) {
  const T = (n, o) => tex(base + 'tex/' + n, o);
  const sandMap = T('sandstone_w.jpg'), sandN = T('sandstone_normal.jpg', { srgb: false });
  sandMap.anisotropy = sandN.anisotropy = 16;
  // 6 Nov: roof and side screens drawn from the drone footage (slate, glazed ridges, red valley boards)
  const mhRoof = T('mh_roof2.jpg'); const mhSide = T('mh_side2.jpg', { wrap: false }); const mhGable = T('mh_gable.png', { wrap: false });
  return {
    // St Mary's is deep red Cheshire sandstone, darkened with age; dressings a shade lighter
    sand: new THREE.MeshStandardMaterial({ map: sandMap, normalMap: sandN, normalScale: new THREE.Vector2(1.4, 1.4), roughness: 0.92, color: new THREE.Color(0.52, 0.56, 0.68) }),   // 6 Nov: weathered grey-brown (Charlie's photos, Street View), not the bright red it was
    stone: new THREE.MeshStandardMaterial({ map: sandMap, normalMap: sandN, normalScale: new THREE.Vector2(1.2, 1.2), roughness: 0.85, color: new THREE.Color(0.74, 0.8, 0.94) }),
    glass: new THREE.MeshStandardMaterial({ color: '#1b2026', roughness: 0.08, metalness: 0.55, envMapIntensity: 1.6 }),
    lead: new THREE.MeshStandardMaterial({ color: '#4b5051', roughness: 0.72, metalness: 0.1 }),
    slate: new THREE.MeshStandardMaterial({ color: '#4c5157', roughness: 0.62 }),
    clock: new THREE.MeshStandardMaterial({ color: '#f7f6f2', roughness: 0.4, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.05 }),
    clockBlack: new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.5, metalness: 0.3 }),
    gold: new THREE.MeshStandardMaterial({ color: '#c9a24f', metalness: 1, roughness: 0.3 }),
    iron: new THREE.MeshStandardMaterial({ color: '#ecebe5', roughness: 0.45, metalness: 0.15 }),
    mhRoof: new THREE.MeshStandardMaterial({ map: mhRoof, roughness: 0.3, metalness: 0.1, envMapIntensity: 0.9 }),
    mhSide: new THREE.MeshStandardMaterial({ map: mhSide, roughness: 0.25, metalness: 0.2, side: THREE.DoubleSide }),
    mhGable: new THREE.MeshStandardMaterial({ map: mhGable, alphaTest: 0.5, roughness: 0.3, side: THREE.DoubleSide }),
    plinth: new THREE.MeshStandardMaterial({ color: '#a19d95', roughness: 0.92 }),
    // the Market Hall's paintwork, sampled from the drone footage: ochre column shafts, deep green upper posts and bargeboards, red finials
    mhYellow: new THREE.MeshStandardMaterial({ color: '#d29a34', roughness: 0.5 }),
    mhGreen: new THREE.MeshStandardMaterial({ color: '#1d3a3c', roughness: 0.45 }),
    mhRed: new THREE.MeshStandardMaterial({ color: '#b2342f', roughness: 0.5, metalness: 0.2 }),
    // St Joseph's (1861-62, M. E. Hadfield): hammer-dressed Yorkshire gritstone with Hollington stone dressings
    grit: new THREE.MeshStandardMaterial({ map: sandMap, normalMap: sandN, normalScale: new THREE.Vector2(1.6, 1.6), roughness: 0.93, color: new THREE.Color(0.74, 0.68, 0.58) }),
    dress: new THREE.MeshStandardMaterial({ map: sandMap, normalMap: sandN, normalScale: new THREE.Vector2(1.0, 1.0), roughness: 0.8, color: new THREE.Color(1.0, 0.82, 0.7) }),
    grass: null,
  };
}

// ---------------------------------------------------------------- St Mary's Church
export function buildStMarys(L, grassMat, { x = -75, z = -23, y = 4.2, rot = Math.PI / 4, clip = null, front = null, entry = null, west = null } = {}) {
  const K = new Kit();
  const H0 = 0;  // church floor level in its frame
  // raised churchyard: grass plinth with a low sandstone retaining wall and coping. On the Churchgate side the wall follows the back
  // of the pavement (clip: world x, z -> clear of the road), as Street View shows it; it used to run straight out into the road
  // (Charlie, 6 Nov)
  const cs = Math.cos(rot), sn = Math.sin(rot), W = (a, b) => [x + a * cs + b * sn, z - a * sn + b * cs];
  // With `front` (world polyline of the boundary wall's outer face: the back of the pavement, then the east end by the car park)
  // the yard runs right out to it and one straight wall follows it; without, the old rectangle with its own south wall.
  const bMax = (a) => { let b = front ? 60 : 12; if (clip) while (b > -10 && !clip(...W(a, b + 0.7))) b -= 0.25; return b; };
  const STEP = front ? 0.5 : 1.0, A0 = -36, A1 = 30;
  // entrance steps at the west corner, up from the pavement into the churchyard (Charlie, 19 Nov: "this bit of the wall
  // opens up as an entrance here to get in, with steps"): a 3 m gap in the wall, stone steps between sandstone cheeks,
  // capped piers either side and black handrails. entry.paveY: the pavement's world level at the corner
  const E = front && entry && !west ? (() => {   // (replaced by the west entrance below when that is given)
    const a0 = -36, a1 = -33, bF = Math.min(bMax(a0), bMax(a0 + 1.5), bMax(a1)) + 0.7, pv = entry.paveY - y, top = H0 - 0.05;
    if (top - pv < 0.15) return null;   // the yard is not raised here: no steps needed
    const n = Math.ceil((top - pv) / 0.165), r = (top - pv) / n;
    return { a0, a1, bF, pv, n, r, bTop: bF - n * 0.3 };
  })() : null;
  // and an open way in at the west end, in front of the tower door from the Market Place (Charlie, 1 Dec: "there should be an open
  // entrance here to the church. Not a wall. Just need to be a little steps into the front of the church"): a 3.2 m gap in the
  // west face on the tower's axis, stone steps up into the yard between the cut faces of the plinth. west.paveY: the square's level
  // The way in faces the Market Place in front of the tower, from the tower's axis out to the Churchgate wall at the corner, in
  // place of the old steps that came up from the Churchgate pavement beside it
  const WS = front && west ? (() => { const pv = west.paveY - y, top = H0 - 0.05; if (top - pv < 0.12) return { n: 0, pv, r: 0 }; const n = Math.ceil((top - pv) / 0.16); return { n, pv, r: (top - pv) / n }; })() : null;
  const WLO = -3.4, WHI = WS ? bMax(A0) + 0.7 : 0, westEnd = WS ? A0 + Math.max(1, WS.n) * 0.34 : -1e9;
  const yard = (a, a1, yTop, bTo) => {   // a slice of the raised yard from the north side to bTo, with the west gap cut out of it
    if (a < westEnd - 1e-6) { K.add('wall', box(a, -7, -22, a1, yTop, WLO)); if (bTo > WHI + 0.01) K.add('wall', box(a, -7, WHI, a1, yTop, bTo)); }
    else K.add('wall', box(a, -7, -22, a1, yTop, bTo));
  };
  if (WS) {
    for (let i = 0; i < WS.n; i++) {   // the treads: solid blocks, each a step higher going in, with a nosing
      const t = WS.pv + (i + 1) * WS.r, a0s = A0 + i * 0.34;
      K.add('sand', box(a0s, Math.min(WS.pv, t) - 1.2, WLO, westEnd, t - 0.05, WHI));
      K.add('stone', box(a0s - 0.02, t - 0.05, WLO, westEnd, t, WHI));
    }
    // a capped sandstone pier at the north side of the way in
    K.add('sand', box(A0 - 0.45, WS.pv - 0.3, WLO - 0.84, A0 + 0.4, H0 + 1.0, WLO)); K.add('stone', box(A0 - 0.52, H0 + 1.0, WLO - 0.92, A0 + 0.47, H0 + 1.16, WLO + 0.08));
  }
  for (let a = A0; a < A1 - 1e-6; a += STEP) {
    const a1 = Math.min(A1, a + STEP), bm = Math.min(bMax(a), bMax(a1));
    if (front && E && a >= E.a0 - 1e-6 && a1 <= E.a1 + 1e-6) { yard(a, a1, H0 - 0.05, E.bTop); continue; }   // the yard stops behind the top step
    if (front) { yard(a, a1, H0 - 0.05, bm + 0.7); continue; }
    K.add('wall', box(a, -7, -22, a1, H0 - 0.05, bm));
    K.add('sand', box(a, -7, bm, a1, H0 + 0.9, bm + 0.7)); K.add('stone', box(a - 0.02, H0 + 0.9, bm - 0.05, a1 + 0.02, H0 + 1.05, bm + 0.78));
  }
  if (front) {
    const toL = (wx, wz) => { const dx = wx - x, dz = wz - z; return [dx * cs - dz * sn, dx * sn + dz * cs]; };
    for (let i = 0; i + 1 < front.length; i++) {
      const [x0, z0] = front[i], [x1, z1] = front[i + 1], len = Math.hypot(x1 - x0, z1 - z0); if (len < 0.05) continue;
      const dxw = (x1 - x0) / len, dzw = (z1 - z0) / len, nx = dzw, nz = -dxw;     // inward: away from the street
      const [ac, bc] = toL((x0 + x1) / 2 + nx * 0.35, (z0 + z1) / 2 + nz * 0.35);
      const da = dxw * cs - dzw * sn, db = dxw * sn + dzw * cs, phi = Math.atan2(-db, da), east = Math.abs(dxw) < 0.3;
      const seg = (h0, h1, d, k, extra = 0) => { const g = new THREE.BoxGeometry(len + extra, h1 - h0, d); g.rotateY(phi); g.translate(ac, (h0 + h1) / 2, bc); K.add(k, g); };
      if (E) {   // the wall in short pieces, leaving the gap for the steps
        const np = Math.max(1, Math.ceil(len / 0.5));
        for (let k = 0; k < np; k++) {
          const f0 = k / np, f1 = (k + 1) / np, mx = x0 + (x1 - x0) * (f0 + f1) / 2 + nx * 0.35, mz = z0 + (z1 - z0) * (f0 + f1) / 2 + nz * 0.35, [pa, pb] = toL(mx, mz);
          if (pa > E.a0 - 0.05 && pa < E.a1 + 0.05) continue;
          const pl = len / np;
          for (const [h0, h1, d, k2, ex] of [[-7, H0 + 0.9, 0.7, 'sand', 0.06], [H0 + 0.9, H0 + 1.05, 0.8, 'stone', 0.08]]) { const g = new THREE.BoxGeometry(pl + ex, h1 - h0, d); g.rotateY(phi); g.translate(pa, (h0 + h1) / 2, pb); K.add(k2, g); }
        }
      } else { seg(-7, H0 + 0.9, 0.7, 'sand', 0.7); seg(H0 + 0.9, H0 + 1.05, 0.8, 'stone', 0.8); }
      if (east) {   // black railings on the wall along the car park end
        const n = Math.round(len / 0.13);
        for (let k = 0; k <= n; k++) { const f = k / n, [pa, pb] = toL(x0 + (x1 - x0) * f + nx * 0.35, z0 + (z1 - z0) * f + nz * 0.35); K.add('clockBlack', box(pa - 0.012, H0 + 1.05, pb - 0.012, pa + 0.012, H0 + 2.15, pb + 0.012)); }
        for (const hh of [H0 + 1.12, H0 + 2.08]) seg(hh, hh + 0.04, 0.05, 'clockBlack');
      }
    }
  }
  if (E) {
    const { a0, a1, bF, pv, n, r, bTop } = E;
    for (let i = 0; i < n; i++) {   // stone treads, each a solid block down into the ground, with a slight nosing
      const t = pv + (i + 1) * r, b1 = bF - i * 0.3 + (i ? 0 : 0.6);
      K.add('sand', box(a0 + 0.02, Math.min(pv, t) - 1.2, bF - (i + 1) * 0.3, a1 - 0.02, t - 0.05, b1));
      K.add('stone', box(a0 + 0.02, t - 0.05, bF - (i + 1) * 0.3 - 0.02, a1 - 0.02, t, b1 + 0.03));
    }
    // the east cheek: a wall as high as the boundary wall, with its coping, down the side of the flight
    const bC = bMax(a1) + 0.7;   // the cheek runs right out to the street wall at its own end
    K.add('sand', box(a1, -7, bTop - 0.3, a1 + 0.45, H0 + 0.9, bC)); K.add('stone', box(a1 - 0.04, H0 + 0.9, bTop - 0.34, a1 + 0.49, H0 + 1.05, bC + 0.04));
    // capped piers either side of the way in, at the street
    for (const [pa, pb] of [[a0 - 0.35, bMax(a0) + 0.7], [a1 + 0.22, bC]]) { const bF2 = pb - 0.7; K.add('sand', box(pa - 0.42, pv - 0.3, bF2 - 0.15, pa + 0.42, H0 + 1.65, bF2 + 0.65)); K.add('stone', box(pa - 0.5, H0 + 1.65, bF2 - 0.23, pa + 0.5, H0 + 1.82, bF2 + 0.73)); K.add('stone', box(pa - 0.25, H0 + 1.82, bF2 + 0.0, pa + 0.25, H0 + 2.05, bF2 + 0.5)); }
    // black handrails up both sides
    for (const ra of [a0 + 0.12, a1 - 0.12]) {
      const p0 = new THREE.Vector3(ra, pv + 0.95, bF + 0.2), p1 = new THREE.Vector3(ra, H0 + 0.9, bTop - 0.1), L2 = p0.distanceTo(p1);
      const rail = new THREE.CylinderGeometry(0.025, 0.025, L2, 8); rail.rotateX(Math.PI / 2);
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), p1.clone().sub(p0).normalize()); rail.applyQuaternion(q); rail.translate((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, (p0.z + p1.z) / 2); K.add('clockBlack', rail);
      for (let k = 0; k <= 4; k++) { const f = k / 4, px = p0.clone().lerp(p1, f); K.add('clockBlack', box(ra - 0.02, px.y - 0.9, px.z - 0.02, ra + 0.02, px.y, px.z + 0.02)); }
    }
  }
  const bEast = bMax(A1), bWest = bMax(A0);
  // the west face of the yard is open across the way in: its wall ran on in front of the steps, so from the Market Place it still
  // read as one solid wall (Charlie, 1 Dec: "an open entrance here to the church. Not a wall")
  const westWall = WS ? [[-36.7, -22.7, -36, WLO - 0.84], ...(bWest + 0.7 > WHI + 0.05 ? [[-36.7, WHI, -36, bWest + 0.7]] : [])] : [[-36.7, -22.7, -36, bWest + 0.7]];
  for (const [x0, z0, x1, z1] of [[-36, -22.7, 30, -22], ...westWall, [30, -22.7, 30.7, bEast + 0.7]]) K.add('sand', box(x0, -7, z0, x1, H0 + 0.9, z1));
  if (WS) K.add('stone', box(-36.78, H0 + 0.9, -22.8, -35.95, H0 + 1.05, WLO - 0.84));   // coping on the west wall up to the pier
  K.add('stone', box(-36.1, H0 + 0.9, -22.8, 30.1, H0 + 1.05, -22));
  // ---- west tower 7.6 m square, parapet at 26.5 m
  const tw = 3.8, tx0 = -30.2, tx1 = tx0 + 2 * tw, TH = 26.5;
  K.add('sand', box(tx0, H0, -tw, tx1, TH, tw));
  for (const yy of [1.2, 9.2, 16.2, 22.4]) K.add('stone', box(tx0 - 0.15, yy, -tw - 0.15, tx1 + 0.15, yy + 0.28, tw + 0.15));
  // diagonal stepped buttresses at the corners
  for (const [cx, cz] of [[tx0, -tw], [tx0, tw], [tx1, -tw], [tx1, tw]]) {
    for (let s = 0; s < 3; s++) {
      const h = 22 - s * 6, d = 1.3 - s * 0.3;
      const g = box(-d / 2, 0, -0.45, d / 2, h, 0.45); g.rotateY(Math.PI / 4 * (Math.sign(cx - (tx0 + tw)) * Math.sign(cz) > 0 ? 1 : -1));
      g.translate(cx + Math.sign(cx - (tx0 + tw)) * 0.45, H0, cz + Math.sign(cz) * 0.45); K.add('sand', g);
    }
  }
  // belfry openings, clock and west window/door
  for (const [ax, sg, wp] of [['x', 1, tw], ['x', -1, -tw], ['z', -1, tx0]]) {
    K.win(ax, sg, wp, ax === 'x' ? tx0 + tw : 0, 17.4, 1.9, 2.4, { lights: 2, transom: false, k: 0.8 });
  }
  K.win('z', 1, tx1, 0, 17.4, 1.9, 2.4, { lights: 2, transom: false, k: 0.8 });
  // louvre boards across the belfry openings, just proud of the dark glazing
  for (let y = 17.55; y < 19.6; y += 0.2) {
    for (const sg of [-1, 1]) K.add('lead', box(tx0 + tw - 0.88, y, sg * (tw + 0.07) - 0.025, tx0 + tw + 0.88, y + 0.07, sg * (tw + 0.07) + 0.025));
    for (const xw of [tx0 - 0.07, tx1 + 0.07]) K.add('lead', box(xw - 0.025, y, -0.88, xw + 0.025, y + 0.07, 0.88));
  }
  K.win('z', -1, tx0, 0, 5.2, 3.0, 4.6, { lights: 3, k: 0.8 });                // west window
  K.win('z', -1, tx0, 0, 0.0, 1.9, 2.4, { lights: 1, transom: false, k: 0.75 }); // west door
  for (const [ax, sg, wp, c] of [['x', 1, tw + 0.03, tx0 + tw], ['x', -1, -tw - 0.03, tx0 + tw], ['z', -1, tx0 - 0.03, 0]]) {
    const face = new THREE.CircleGeometry(1.05, 40); const ring = new THREE.RingGeometry(1.05, 1.2, 40);
    const hands = box(-0.04, -0.05, 0, 0.04, 0.75, 0.02), hands2 = box(-0.035, -0.05, 0, 0.035, 0.55, 0.02); hands2.rotateZ(-2.1);
    const marks = []; for (let h = 0; h < 12; h++) { const g = box(-0.035, 0.82, 0, 0.035, h % 3 ? 0.95 : 1.0, 0.012); g.rotateZ(h * Math.PI / 6); marks.push(g); }
    for (const [g, m, off] of [[face, 'clock', 0], [ring, 'clockBlack', 0.01], [hands, 'clockBlack', 0.03], [hands2, 'clockBlack', 0.03], ...marks.map(g => [g, 'clockBlack', 0.015])]) {
      if (ax === 'x') { if (sg < 0) g.rotateY(Math.PI); g.translate(c, 12.6, wp + sg * off); }
      else { g.rotateY(-Math.PI / 2); g.translate(wp - off, 12.6, c); }
      K.add(m, g);
    }
  }
  battlements(K, tx0, -tw, tx1, -tw, TH); battlements(K, tx0, tw, tx1, tw, TH); battlements(K, tx0, -tw, tx0, tw, TH); battlements(K, tx1, -tw, tx1, tw, TH);
  for (const [cx, cz] of [[tx0, -tw], [tx0, tw], [tx1, -tw], [tx1, tw]]) pinnacle(K, cx, TH, cz, 1.0, 5.2);
  for (const [cx, cz] of [[tx0 + tw, -tw], [tx0 + tw, tw], [tx0, 0], [tx1, 0]]) pinnacle(K, cx, TH + 1.5, cz, 0.55, 2.6);
  // ---- nave (Wyatt): 32 m x 19 m, walls 11.2 m, battlements, pinnacled buttresses, 5 bays of Perpendicular windows
  const nx0 = tx1, nx1 = nx0 + 32, nw = 9.5, NH = 11.2;
  K.add('sand', box(nx0, H0, -nw, nx1, NH, nw));
  K.add('stone', box(nx0 - 0.1, H0, -nw - 0.12, nx1 + 0.1, 0.9, nw + 0.12));
  K.add('stone', box(nx0, NH - 0.3, -nw - 0.12, nx1, NH, nw + 0.12));
  const bay = 32 / 5;
  for (let i = 0; i <= 5; i++) {
    const bx = nx0 + i * bay;
    for (const sg of [-1, 1]) {
      K.add('sand', box(bx - 0.45, H0, sg * nw - (sg > 0 ? 0 : 0.9), bx + 0.45, NH - 1.5, sg * nw + (sg > 0 ? 0.9 : 0)));
      pinnacle(K, bx, NH + 0.8, sg * (nw + 0.1), 0.62, 3.0);
    }
    if (i < 5) for (const sg of [-1, 1]) K.win('x', sg, sg * nw, bx + bay / 2, 3.0, 3.1, 5.0, { lights: 4, k: 0.75 });
  }
  battlements(K, nx0, -nw, nx1, -nw, NH); battlements(K, nx0, nw, nx1, nw, NH);
  // low-pitched nave roof behind the parapet
  { const g = new THREE.CylinderGeometry(nw, nw, 32, 4, 1); g.rotateZ(Math.PI / 2); g.scale(1, 0.34, 1); g.translate(nx0 + 16, NH + 0.4, 0); K.add('lead', g); }
  // south porch
  const pd = Math.max(2.5, Math.min(4.5, Math.min(bMax(nx0 + 6), bMax(nx0 + 11)) - nw - 0.6));
  K.add('sand', box(nx0 + 6, H0, nw, nx0 + 11, 6.4, nw + pd)); battlements(K, nx0 + 6, nw + pd, nx0 + 11, nw + pd, 6.4);
  K.win('x', 1, nw + pd, nx0 + 8.5, 0, 2.0, 2.2, { lights: 1, transom: false, k: 0.7 });
  // ---- chancel (14th c.): 14 m x 11.5 m, walls 9 m, steeper slate roof, great east window
  const cx0 = nx1, cx1 = cx0 + 14, cw = 5.75, CH = 9;
  K.add('sand', box(cx0, H0, -cw, cx1, CH, cw));
  K.add('stone', box(cx0, CH - 0.25, -cw - 0.1, cx1, CH, cw + 0.1));
  { const g = new THREE.CylinderGeometry(cw * 1.05, cw * 1.05, 14.2, 4, 1); g.rotateZ(Math.PI / 2); g.scale(1, 0.62, 1); g.translate(cx0 + 7, CH, 0); K.add('slate', g); }
  for (const sg of [-1, 1]) { K.win('x', sg, sg * cw, cx0 + 4, 2.6, 2.4, 3.6, { lights: 3, k: 0.8 }); K.win('x', sg, sg * cw, cx0 + 10, 2.6, 2.4, 3.6, { lights: 3, k: 0.8 }); }
  K.win('z', 1, cx1, 0, 2.2, 4.6, 4.2, { lights: 5, k: 0.85 });
  for (const sg of [-1, 1]) K.add('sand', box(cx1 - 0.2, H0, sg * cw - 0.6, cx1 + 0.7, CH - 1, sg * cw + 0.6));
  // gable cross
  K.add('stone', box(cx1 - 0.15, CH + 3.3, -0.12, cx1 + 0.15, CH + 4.4, 0.12)); K.add('stone', box(cx1 - 0.15, CH + 3.85, -0.45, cx1 + 0.15, CH + 4.05, 0.45));
  // churchyard gateway (Wyatt, three pointed arches) on the Churchgate side
  for (const gx of [-4, 0, 4]) {
    const g = new THREE.ExtrudeGeometry((() => { const s = new THREE.Shape(); s.moveTo(-1.9, 0); s.lineTo(1.9, 0); s.lineTo(1.9, 4.6); s.lineTo(-1.9, 4.6); s.lineTo(-1.9, 0); s.holes.push(archShape(gx === 0 ? 2.6 : 1.8, gx === 0 ? 2.4 : 1.8, 0.8)); return s; })(), { depth: 0.8, bevelEnabled: false });
    g.translate(nx0 + 14 + gx, H0 - 0.3, Math.min(12.0, bMax(nx0 + 14 + gx))); K.add('sand', g);
  }
  pinnacle(K, nx0 + 14, H0 + 4.3, Math.min(12.4, bMax(nx0 + 14) + 0.4), 0.5, 2.2);

  // merge & build
  const grp = new THREE.Group(); grp.name = 'stmarys';
  for (const [k, geos] of Object.entries(K.b)) {
    const g = mergeGeometries(geos, false);
    if (k === 'sand' || k === 'stone' || k === 'wall') boxUV(g, 4.0);
    const mat = k === 'wall' ? grassMat : L[k];
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; grp.add(m);
  }
  // the yard's top must read as grass, its sides as sandstone: re-skin the plinth sides
  grp.rotation.y = rot; grp.position.set(x, y, z);
  return grp;
}

// ---------------------------------------------------------------- Market Hall (1861)
export function buildMarketHall(L, { x = -141, z = 17, y = 5.2, rot = Math.PI / 4 } = {}) {
  const K = new Kit();
  const bays = 8, bw = 7, len = bays * bw, dep = 22, eave = 6.2, ridge = 10.4;
  const x0 = -len / 2;
  // floor slab + low plinth
  K.add('stone', box(x0 - 0.4, -1.2, -dep / 2 - 0.4, -x0 + 0.4, 0.15, dep / 2 + 0.4));
  // side screens (textured), one quad per bay per side
  for (let i = 0; i < bays; i++) {
    const cx = x0 + bw * (i + 0.5);
    for (const sg of [-1, 1]) { const g = new THREE.PlaneGeometry(bw, eave); g.translate(cx, eave / 2 + 0.15, 0); if (sg < 0) g.rotateY(Math.PI); g.translate(0, 0, sg * dep / 2); K.add('mhSide', g); }
  }
  // end screens (east and west) — four bays wide each
  for (const sg of [-1, 1]) for (let j = 0; j < 3; j++) { const g = new THREE.PlaneGeometry(dep / 3, eave); g.translate(-dep / 2 + dep / 3 * (j + 0.5), eave / 2 + 0.15, 0); g.rotateY(sg > 0 ? Math.PI / 2 : -Math.PI / 2); g.translate(sg * len / 2, 0, 0); K.add('mhSide', g); }
  // gabled glass bays: each bay's ridge runs across the hall (north–south), gables face the long sides
  for (let i = 0; i < bays; i++) {
    const cx = x0 + bw * (i + 0.5);
    const slopeL = Math.hypot(bw / 2, ridge - eave);
    for (const sx of [-1, 1]) {
      const g = new THREE.PlaneGeometry(slopeL, dep + 0.6, 1, 1);
      const uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * slopeL / 2.4, uv.getY(k) * (dep + 0.6) / 2.4);
      g.rotateX(-Math.PI / 2);
      g.rotateZ(sx * Math.atan2(ridge - eave, bw / 2));
      g.translate(cx + sx * bw / 4, (eave + ridge) / 2 + 0.15, 0);
      K.add('mhRoof', g);
    }
    // gable fan-lights at both ends of each bay ridge
    for (const sg of [-1, 1]) {
      const sh = new THREE.Shape(); sh.moveTo(-bw / 2, 0); sh.lineTo(bw / 2, 0); sh.lineTo(0, ridge - eave); sh.lineTo(-bw / 2, 0);
      const g = new THREE.ShapeGeometry(sh);
      const uv = g.attributes.uv, p = g.attributes.position; for (let k = 0; k < uv.count; k++) uv.setXY(k, (p.getX(k) + bw / 2) / bw, p.getY(k) / (ridge - eave));
      if (sg < 0) g.rotateY(Math.PI); g.translate(cx, eave + 0.15, sg * (dep / 2 + 0.3)); K.add('mhGable', g);
      // iron barge boards
      for (const s2 of [-1, 1]) { const b = box(-0.06, -0.06, -0.08, slopeL / 2 * 2 + 0.06, 0.06, 0.08); b.rotateZ(s2 > 0 ? Math.PI - Math.atan2(ridge - eave, bw / 2) : Math.atan2(ridge - eave, bw / 2)); b.translate(cx + s2 * bw / 2, eave + 0.15, sg * (dep / 2 + 0.32)); K.add('iron', b); }
      // louvred head finial
      const f = new THREE.ConeGeometry(0.22, 1.1, 8); f.translate(cx, ridge + 0.7, sg * (dep / 2 + 0.3)); K.add('iron', f);
    }
    // valley gutters
    K.add('iron', box(x0 + bw * i - 0.12, eave, -dep / 2 - 0.3, x0 + bw * i + 0.12, eave + 0.3, dep / 2 + 0.3));
  }
  K.add('iron', box(-x0 - 0.12, eave, -dep / 2 - 0.3, -x0 + 0.12, eave + 0.3, dep / 2 + 0.3));
  // eaves cornice
  for (const sg of [-1, 1]) K.add('iron', box(x0 - 0.2, eave - 0.1, sg * dep / 2 - 0.25, -x0 + 0.2, eave + 0.32, sg * dep / 2 + 0.25));
  const grp = new THREE.Group(); grp.name = 'markethall';
  for (const [k, geos] of Object.entries(K.b)) {
    const g = mergeGeometries(geos, false); if (k === 'stone') boxUV(g, 4.0);
    const m = new THREE.Mesh(g, L[k]); m.castShadow = k !== 'mhGable'; m.receiveShadow = true; grp.add(m);
  }
  grp.rotation.y = rot; grp.position.set(x, y, z);
  return grp;
}

// ---------------------------------------------------------------- Market Hall on its OpenStreetMap footprint
// Parallel pointed-arch glass vaults run the length of the hall; their gable ends (white cast-iron tracery)
// face down Churchgate, the narrow east end showing two of them exactly as the drone footage does.
export function buildMarketHallOSM(L, tex, base, poly, groundAt) {
  const K = new Kit();
  const zsAll = poly.map(p => p[1]);
  const scan = (z) => {
    const xs = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length];
      if ((a[1] > z) !== (b[1] > z)) xs.push(a[0] + (z - a[1]) / (b[1] - a[1]) * (b[0] - a[0]));
    }
    if (xs.length < 2) return null;
    return [Math.min(...xs), Math.max(...xs)];
  };
  // 6 Nov, from the drone footage rectified: 3.65 m timber ground storey, glazing to 8.2 m, gables rising ~3.1 m (straight pitched, not vaulted)
  // each glass range is two bays wide under one gable (Charlie, 1 Dec: "double the width... not double gable, one point at the
  // top"): 12.4 m between the eaves, the same apex height, so a lower pitch; the end texture is two photographed bays under one top
  const bw = 12.4, EAVE = 8.2, APEX = 11.3, GROUND = 3.65;
  // the ranges start from the south-east corner of the hall, so the first one fills the whole east end facing the Market Place as
  // one gable (from the far south-west corner, the sloping south side cut the first range short 40 m back: the black gap and the
  // view inside the hall Charlie saw on 1 Dec)
  const xMax = Math.max(...poly.map(p => p[0])), se = poly.filter(p => p[0] > xMax - 6).reduce((a, p) => (p[1] < a[1] ? p : a));
  const zN = se[1] + 0.3, strips = [];
  for (let k = 0; k < 8; k++) {
    const z0 = zN + k * bw, z1 = z0 + bw; if (z1 > Math.max(...zsAll) - 0.2) break;
    const r0 = scan(z0 + 0.3), r1 = scan(z1 - 0.3); if (!r0 || !r1) break;
    const xW = Math.max(r0[0], r1[0]) + 0.4, xE = Math.min(r0[1], r1[1]) - 0.4;
    if (xE - xW < 12) break;
    strips.push({ z0, z1, xW, xE });
  }
  // the floor sits at the street level of the Churchgate entrance (the east end), not on the highest ground sample under the
  // footprint, which stood it on a raised stone plinth (Charlie, 15 Nov: 'sat on a raised plinth, which makes no sense')
  let xE = -1e9, zA = 1e9, zB = -1e9; for (const s of strips) { xE = Math.max(xE, s.xE); zA = Math.min(zA, s.z0, s.z1); zB = Math.max(zB, s.z0, s.z1); }
  let y0 = 0; { const zs = [0.3, 0.5, 0.7].map(f => zA + (zB - zA) * f); y0 = zs.reduce((a, z) => a + groundAt(xE + 2.5, z), 0) / zs.length; }
  y0 += 0.08;
  // straight pitched profile across one strip (u 0..bw, v EAVE..APEX): slate low down, glazing either side of the ridge (in the texture)
  const S = bw / 2;
  const prof = [[0, EAVE], [S, APEX], [bw, EAVE]];
  const roofPos = [], roofUv = [];
  const quad = (P, U) => { for (const i of [0, 1, 2, 0, 2, 3]) { roofPos.push(...P[i]); roofUv.push(...U[i]); } };
  // gable ends: the real bays, rectified from the drone footage (a: the entrance with its red doors and lettering, b: a plain bay)
  const endMat = (n) => new THREE.MeshStandardMaterial({ map: tex(base + `tex/mh_end_w${n}.webp`, { wrap: false }), alphaTest: 0.5, roughness: 0.3, metalness: 0.1, side: THREE.DoubleSide, envMapIntensity: 0.8 });
  const ends = { a: [], b: [] };
  const xEmax = Math.max(...strips.map(s => s.xE)), entrance = new Set(strips.map((s, k) => [k, s.xE]).sort((p, q) => q[1] - p[1]).slice(0, 2).map(p => p[0]));
  strips.forEach((s, k) => {
    // the two slopes: texture v runs valley (0) to ridge (1), u along the ridge every 4 m
    for (let i = 0; i < prof.length - 1; i++) {
      const [u0, v0] = prof[i], [u1, v1] = prof[i + 1];
      const za = s.z0 + u0, zb = s.z0 + u1, ta = (v0 - EAVE) / (APEX - EAVE), tb = (v1 - EAVE) / (APEX - EAVE);
      quad([[s.xW, y0 + v0, za], [s.xE, y0 + v0, za], [s.xE, y0 + v1, zb], [s.xW, y0 + v1, zb]],
        [[s.xW / 4, ta], [s.xE / 4, ta], [s.xE / 4, tb], [s.xW / 4, tb]]);
    }
    K.add('lead', box(s.xW, y0 + APEX - 0.02, (s.z0 + s.z1) / 2 - 0.12, s.xE, y0 + APEX + 0.12, (s.z0 + s.z1) / 2 + 0.12));   // ridge cap
    // gable ends (east faces Churchgate): the photographed bay, dark green bargeboards up the rakes, a red cast-iron finial
    const rake = Math.hypot(S, APEX - EAVE), pitch = Math.atan2(APEX - EAVE, S);
    for (const [x, sg] of [[s.xE, 1], [s.xW, -1]]) {
      const zc = (s.z0 + s.z1) / 2;
      const g = new THREE.PlaneGeometry(bw, APEX); g.rotateY(sg * Math.PI / 2); g.translate(x + sg * 0.02, y0 + APEX / 2, zc); ends[sg > 0 && entrance.has(k) ? 'a' : 'b'].push(g);
      for (const side of [-1, 1]) {
        const b = new THREE.BoxGeometry(0.1, 0.3, rake + 0.3); b.rotateX(side * pitch); b.translate(x + sg * 0.07, y0 + (EAVE + APEX) / 2 + 0.12, zc + side * S / 2); K.add('mhGreen', b);
      }
      const f = new THREE.ConeGeometry(0.13, 1.0, 8); f.translate(x, y0 + APEX + 0.6, zc); K.add('mhRed', f);
      const bl = new THREE.SphereGeometry(0.17, 10, 8); bl.translate(x, y0 + APEX + 0.12, zc); K.add('mhRed', bl);
    }
    // side screens where a strip's side is exposed
    const side = (z, xa, xb, sg) => {
      if (xb - xa < 0.5) return;
      const n = Math.max(1, Math.round((xb - xa) / 7)), bwx = (xb - xa) / n;
      for (let i = 0; i < n; i++) { const g = new THREE.PlaneGeometry(bwx, EAVE); if (sg > 0) g.rotateY(Math.PI); g.translate(xa + bwx * (i + 0.5), y0 + EAVE / 2, z); K.add('mhSide', g); }
      K.add('iron', box(xa, y0 + EAVE - 0.1, z - 0.2, xb, y0 + EAVE + 0.3, z + 0.2));
    };
    if (k === 0) side(s.z0, s.xW, s.xE, -1);
    const nx = strips[k + 1];
    if (!nx) side(s.z1, s.xW, s.xE, 1);
    else { side(s.z1, nx.xE, s.xE, 1); side(s.z1, s.xW, nx.xW, 1); K.add('iron', box(Math.max(s.xW, nx.xW), y0 + EAVE - 0.05, s.z1 - 0.18, Math.min(s.xE, nx.xE), y0 + EAVE + 0.25, s.z1 + 0.18)); }
    // the posts between the bays: ochre shafts on a red ball through the timber storey, deep green above with a capital
    for (const [x, z] of [[s.xW, s.z0], [s.xE, s.z0], [s.xW, s.z1], [s.xE, s.z1]]) {
      K.add('mhYellow', box(x - 0.17, y0, z - 0.17, x + 0.17, y0 + GROUND, z + 0.17));
      K.add('mhGreen', box(x - 0.2, y0 + GROUND, z - 0.2, x + 0.2, y0 + EAVE, z + 0.2));
      K.add('mhGreen', box(x - 0.3, y0 + EAVE - 0.05, z - 0.3, x + 0.3, y0 + EAVE + 0.22, z + 0.3));
      const ball = new THREE.SphereGeometry(0.24, 12, 8); ball.translate(x, y0 + 0.2, z); K.add('mhRed', ball);
    }
  });
  // stone plinth on the footprint
  {
    const shp = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ExtrudeGeometry(shp, { depth: 2.4, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y0 - 2.47, 0); K.add('plinth', g);   // top just under the floor: the square is level now, no plinth shows (23 Nov)
  }
  L.mhRoof.side = THREE.DoubleSide; if (L.mhRoof.map) { L.mhRoof.map.wrapT = THREE.ClampToEdgeWrapping; L.mhRoof.map.needsUpdate = true; }   // v runs valley to ridge once
  const grp = new THREE.Group(); grp.name = 'markethall';
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(roofPos, 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute(roofUv, 2)); rg.computeVertexNormals();
  const roof = new THREE.Mesh(rg, L.mhRoof); roof.castShadow = true; roof.receiveShadow = true; grp.add(roof);
  for (const n of ['a', 'b']) if (ends[n].length) { const em = new THREE.Mesh(mergeGeometries(ends[n], false), endMat(n)); em.castShadow = true; grp.add(em); }
  for (const [k, geos] of Object.entries(K.b)) {
    const g = mergeGeometries(geos, false); if (k === 'stone' || k === 'plinth') boxUV(g, 4.0);
    const m = new THREE.Mesh(g, L[k]); m.castShadow = true; m.receiveShadow = true; grp.add(m);
  }
  grp.userData.top = y0 + APEX; grp.userData.strips = strips;
  return grp;
}

// ---------------------------------------------------------------- St Joseph's RC Church, Tatton Street (Grade II, 1861-62)
// Basilican: nave with clerestory, lean-to aisles, a three-sided apse, no tower. West front: two lancets either side of
// an ogee-headed door under a crocketed gable, two three-light geometric windows above, a cinquefoil roundel in the gable.
// Built in its own frame (x from the west front to the apse, z across) and placed on its OpenStreetMap footprint.
// stained glass for St Joseph's apse (Charlie, 19 Nov: "beautiful windows at the back of the church... stained glass"): three
// pointed lights of coloured quarries in dark leading, a roundel in the head; the arch shape's UVs are its own metres
let STAINED = null;
function stainedGlass() {
  if (STAINED) return STAINED;
  const W = 256, H = 864, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  const pal = ['#1f3f8f', '#9e1b2b', '#d7a531', '#2e6b3a', '#5b2d6e', '#2a5aa8', '#b8452a', '#c9d6e8'];
  let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  x.fillStyle = '#17120f'; x.fillRect(0, 0, W, H);
  const lw = W / 3;
  for (let l = 0; l < 3; l++) {
    const x0 = l * lw + 6, x1 = (l + 1) * lw - 6;
    for (let yy = 60; yy < H - 20; yy += 26) for (let xx = x0; xx < x1; xx += 22) {
      const off = ((yy / 26) % 2) * 11; x.fillStyle = pal[Math.floor(R() * (yy < 300 ? 6 : pal.length))];
      x.beginPath(); x.moveTo(xx + off, yy); x.lineTo(xx + off + 11, yy + 13); x.lineTo(xx + off, yy + 26); x.lineTo(xx + off - 11, yy + 13); x.closePath(); x.fill();
    }
    x.strokeStyle = '#211d1a'; x.lineWidth = 2; for (let yy = 60; yy < H; yy += 13) { x.beginPath(); x.moveTo(x0, yy); x.lineTo(x1, yy); x.stroke(); }
  }
  // stone mullions between the lights, and a roundel high in the head
  x.fillStyle = '#6d6455'; x.fillRect(lw - 6, 0, 12, H); x.fillRect(2 * lw - 6, 0, 12, H);
  x.beginPath(); x.arc(W / 2, 150, 58, 0, Math.PI * 2); x.fillStyle = '#6d6455'; x.fill();
  for (let k = 0; k < 8; k++) { x.beginPath(); x.moveTo(W / 2, 150); x.arc(W / 2, 150, 50, k * Math.PI / 4, (k + 1) * Math.PI / 4); x.closePath(); x.fillStyle = pal[k % 6]; x.fill(); }
  x.beginPath(); x.arc(W / 2, 150, 14, 0, Math.PI * 2); x.fillStyle = '#d7a531'; x.fill();
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.repeat.set(1 / 1.6, 1 / 5.4); t.offset.set(0.5, 0);
  STAINED = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.32, roughness: 0.25, metalness: 0.1, side: THREE.DoubleSide }); STAINED.name = 'stj_stainedWindows';
  return STAINED;
}
// stained glass mapped 0..1 over each piece's own outline, so the whole design shows in the model and in the 360 renders: a
// lancet (a coloured border, pale quarries, a medallion) and a six-foiled roundel for the tracery heads (Charlie, 8 Dec video)
let STAINED_L = null, STAINED_R = null;
function stainedMat(cv, name) {
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: new THREE.Color('#ffffff'), emissiveIntensity: 0.3, roughness: 0.25, metalness: 0.1, side: THREE.DoubleSide }); m.name = name; return m;
}
function stainedLancet() {
  if (STAINED_L) return STAINED_L;
  const W = 192, H = 896, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
  let sd = 11; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  const pale = ['#e4d9b8', '#d9cf9f', '#cfd8c2', '#e8dcc0', '#c9d3d9'], deep = ['#1f3f8f', '#9e1b2b', '#2e6b3a', '#5b2d6e', '#b8452a', '#d7a531'];
  x.fillStyle = '#18130f'; x.fillRect(0, 0, W, H);
  for (let yy = 0; yy < H; yy += 24) for (let xx = -12; xx < W + 12; xx += 24) { const o = ((yy / 24) % 2) * 12; x.fillStyle = pale[Math.floor(R() * pale.length)];
    x.beginPath(); x.moveTo(xx + o, yy - 1); x.lineTo(xx + o + 11, yy + 12); x.lineTo(xx + o, yy + 25); x.lineTo(xx + o - 11, yy + 12); x.closePath(); x.fill(); }
  const B = 22; for (let yy = 0; yy < H; yy += 30) for (const xx of [0, W - B]) { x.fillStyle = deep[Math.floor(R() * 3)]; x.fillRect(xx + 2, yy + 2, B - 4, 26); }
  for (const [cy, r] of [[H * 0.30, 58], [H * 0.62, 58]]) { x.fillStyle = '#18130f'; x.beginPath(); x.arc(W / 2, cy, r + 5, 0, Math.PI * 2); x.fill();
    for (let k = 0; k < 8; k++) { x.beginPath(); x.moveTo(W / 2, cy); x.arc(W / 2, cy, r, k * Math.PI / 4, (k + 1) * Math.PI / 4 - 0.04); x.closePath(); x.fillStyle = deep[(k + (cy > H / 2 ? 2 : 0)) % deep.length]; x.fill(); }
    x.beginPath(); x.arc(W / 2, cy, 18, 0, Math.PI * 2); x.fillStyle = '#d7a531'; x.fill(); }
  x.strokeStyle = '#18130f'; x.lineWidth = 3; for (let yy = 150; yy < H; yy += 150) { x.beginPath(); x.moveTo(0, yy); x.lineTo(W, yy); x.stroke(); }   // saddle bars
  STAINED_L = stainedMat(cv, 'stj_stainedLancet'); return STAINED_L;
}
function stainedRose() {
  if (STAINED_R) return STAINED_R;
  const S = 384, cv = document.createElement('canvas'); cv.width = S; cv.height = S; const x = cv.getContext('2d'), c = S / 2;
  x.fillStyle = '#18130f'; x.fillRect(0, 0, S, S);
  const deep = ['#1f3f8f', '#9e1b2b', '#d7a531', '#2e6b3a', '#5b2d6e', '#2a5aa8'];
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, px = c + Math.cos(a) * 92, py = c + Math.sin(a) * 92; x.beginPath(); x.arc(px, py, 74, 0, Math.PI * 2); x.fillStyle = deep[k]; x.fill(); x.strokeStyle = '#18130f'; x.lineWidth = 6; x.stroke(); }
  x.beginPath(); x.arc(c, c, 66, 0, Math.PI * 2); x.fillStyle = '#e4d9b8'; x.fill(); x.lineWidth = 8; x.stroke();
  x.beginPath(); x.arc(c, c, 26, 0, Math.PI * 2); x.fillStyle = '#9e1b2b'; x.fill();
  STAINED_R = stainedMat(cv, 'stj_stainedRose'); return STAINED_R;
}
const normUV = (g) => { g.computeBoundingBox(); const b = g.boundingBox, p = g.attributes.position, uv = new Float32Array(p.count * 2), sx = b.max.x - b.min.x || 1, sy = b.max.y - b.min.y || 1;
  for (let i = 0; i < p.count; i++) { uv[2 * i] = (p.getX(i) - b.min.x) / sx; uv[2 * i + 1] = (p.getY(i) - b.min.y) / sy; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; };
// a three-light window with geometric tracery, built in its own frame (x across from its centre line, y up from the sill, z out of
// the wall face) and handed to place(): a stone plate with three pointed lancets and a roundel cut through it, the coloured glass
// just behind, a chamfered reveal and a hood mould on the face, a sloped sill
function traceryWindow(K, place, w, hs, { k = 1.0, reveal = 0.6 } = {}) {
  const mw = 0.12, side = 0.08, lw = (w - 2 * side - 2 * mw) / 3, hl = hs - 0.05, zP = -reveal * 0.45, zG = zP - 0.13;
  const rl = lw * k * Math.sin(Math.acos(Math.max(-1, Math.min(1, (lw / 2 - k * lw) / (-k * lw))))) || lw * 0.87;
  const ctr = (i) => -w / 2 + side + lw / 2 + i * (lw + mw);
  // the roundel: as big as fits between the lancets' heads and the main arch
  const R = k * w, cxR = w / 2 - R, halfAt = (dy) => cxR + Math.sqrt(Math.max(0, R * R - dy * dy));
  let r = 0.3 * w, cy = hl + rl + 0.08 + r;
  for (let it = 0; it < 40; it++) { cy = hl + rl + 0.08 + r; let ok = true; for (let t = 0; t <= 12; t++) { const a = Math.PI * t / 12, px = Math.cos(a) * (r + 0.08), py = cy + Math.sin(a) * (r + 0.08) - hs; if (py > 0 && Math.abs(px) > halfAt(py)) ok = false; } if (ok) break; r *= 0.95; }
  const plate = archShape(w, hs, k);
  for (let i = 0; i < 3; i++) { const l = archShape(lw, hl, k); plate.holes.push(new THREE.Path(l.extractPoints(12).shape.map(v => new THREE.Vector2(v.x + ctr(i), v.y)))); }
  { const c = new THREE.Path(); c.absarc(0, cy, r, 0, Math.PI * 2, false); plate.holes.push(c); }
  const pg = new THREE.ExtrudeGeometry(plate, { depth: 0.12, bevelEnabled: false, curveSegments: 24 }); pg.translate(0, 0, zP - 0.12); K.add('dress', place(pg));
  for (let i = 0; i < 3; i++) { const g = normUV(new THREE.ShapeGeometry(archShape(lw + 0.02, hl, k), 12)); g.translate(ctr(i), 0, zG); K.add('stainedL', place(g)); }
  { const g = normUV(new THREE.CircleGeometry(r + 0.01, 40)); g.translate(0, cy, zG); K.add('stainedR', place(g)); }
  // the reveal: a chamfered stone lining round the opening from the face back to the plate, then the hood mould and the sill
  const ring = archShape(w + 0.36, hs, (k * w + 0.18) / (w + 0.36)); ring.holes.push(archShape(w - 0.16, hs, (k * w - 0.08) / (w - 0.16)));
  { const g = new THREE.ExtrudeGeometry(ring, { depth: -zP + 0.03, bevelEnabled: false, curveSegments: 24 }); g.translate(0, 0, zP); K.add('dress', place(g)); }
  const hood = archShape(w + 0.62, hs, (k * w + 0.31) / (w + 0.62)); hood.holes.push(archShape(w + 0.4, hs, (k * w + 0.2) / (w + 0.4)));
  { const g = new THREE.ExtrudeGeometry(hood, { depth: 0.12, bevelEnabled: false, curveSegments: 24 }); g.translate(0, 0, 0.0); K.add('dress', place(g)); }
  { const g = box(-w / 2 - 0.25, -0.22, zP - 0.02, w / 2 + 0.25, 0.0, 0.16); K.add('dress', place(g)); }
}
export function buildStJoseph(L, { x = -143, z = 212.5, y = 0, rot = 0 } = {}) {
  const K = new Kit();
  const NX = 26, NW = 5.5, NH = 13, AW = 4.5, AH = 6.6, RIDGE = 19.6;
  const tri = (x0, x1, w, y0, y1, key) => {   // a gable prism along x: half-width w, eaves y0, ridge y1
    const sh = new THREE.Shape([new THREE.Vector2(-w, 0), new THREE.Vector2(w, 0), new THREE.Vector2(0, y1 - y0)]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: x1 - x0, bevelEnabled: false }); g.rotateY(Math.PI / 2); g.translate(x0, y0, 0); K.add(key, g); return g;
  };
  // plinth and the nave walls up to the clerestory
  K.add('dress', box(-0.15, -1.5, -NW - AW - 0.15, NX + 0.15, 0.6, NW + AW + 0.15));
  K.add('grit', box(0, 0, -NW, NX, NH, NW));
  tri(-0.25, NX + 0.2, NW + 0.45, NH, RIDGE, 'slate');
  K.add('dress', box(-0.12, NH - 0.35, -NW - 0.12, NX, NH, NW + 0.12));
  // aisles with lean-to roofs against the clerestory
  for (const sg of [-1, 1]) {
    K.add('grit', box(0.6, 0, sg > 0 ? NW : -NW - AW, NX - 0.6, AH, sg > 0 ? NW + AW : -NW));
    const r = new THREE.BufferGeometry(); const zo = sg * (NW + AW + 0.35), zi = sg * NW;
    const v = [[0.4, AH, zo], [NX - 0.4, AH, zo], [NX - 0.4, AH + 2.3, zi], [0.4, AH + 2.3, zi]];
    const idx = sg > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2];
    r.setAttribute('position', new THREE.Float32BufferAttribute(idx.flatMap(i => v[i]), 3)); r.computeVertexNormals();
    r.setAttribute('uv', new THREE.Float32BufferAttribute(idx.flatMap(i => [v[i][0] / 2, (v[i][1] + Math.abs(v[i][2])) / 1.4]), 2)); K.add('slate', r);
    // five bays: buttresses, paired aisle lancets, three-light clerestory windows
    for (let i = 0; i <= 5; i++) {
      const bx = 0.6 + i * (NX - 1.2) / 5;
      K.add('dress', box(bx - 0.35, 0, sg > 0 ? NW + AW : -NW - AW - 0.6, bx + 0.35, AH - 0.8, sg > 0 ? NW + AW + 0.6 : -NW - AW));
      if (i < 5) {
        const c = bx + (NX - 1.2) / 10;
        K.win('x', sg, sg * (NW + AW), c - 0.75, 1.9, 0.9, 2.6, { lights: 1, transom: false, k: 0.85, deep: 0.14, glass: 'stained' });
        K.win('x', sg, sg * (NW + AW), c + 0.75, 1.9, 0.9, 2.6, { lights: 1, transom: false, k: 0.85, deep: 0.14, glass: 'stained' });
        K.win('x', sg, sg * NW, c, 9.4, 2.4, 1.7, { lights: 3, transom: false, k: 0.8, deep: 0.14, glass: 'stained' });
      }
    }
  }
  // three-sided apse at the liturgical east end (half an octagon), slate half-pyramid roof. Each of its three faces has a big
  // three-light window with geometric tracery, as the listing ("3-light tracery clerestory and apse windows"): three pointed
  // lancets under a roundel, set in a deep reveal in the wall (Charlie, 8 Dec video: "you need like the big arched windows with
  // the correct shapes on each of these panels... these windows are about half rendered")
  {
    const ax = NX, aw = NW, sF = 2 * aw / (1 + Math.SQRT2), depth = sF * Math.SQRT1_2, TW = 0.7, WH = NH - 0.6;
    const pts = [[ax, -aw], [ax + depth, -aw + depth], [ax + depth, aw - depth], [ax, aw]];
    // the solid core sits TW behind the faces, so each face is a wall TW thick with a real window opening through it
    const core = (() => { const n = pts.length, cxp = pts.reduce((a, q) => a + q[0], 0) / n, czp = pts.reduce((a, q) => a + q[1], 0) / n, L = [];
      for (let i = 0; i < n; i++) { const a = pts[i], b = pts[(i + 1) % n], ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz); let nx = -uz / l, nz = ux / l;
        if ((cxp - a[0]) * nx + (czp - a[1]) * nz < 0) { nx = -nx; nz = -nz; } L.push([a[0] + nx * TW, a[1] + nz * TW, ux / l, uz / l]); }
      return L.map((l0, i) => { const l1 = L[(i + n - 1) % n], det = l0[2] * -l1[3] + l0[3] * l1[2], t = ((l1[0] - l0[0]) * -l1[3] + (l1[1] - l0[1]) * l1[2]) / det; return [l0[0] + l0[2] * t, l0[1] + l0[3] * t]; }); })();
    { const g = new THREE.ExtrudeGeometry(new THREE.Shape(core.map(([px, pz]) => new THREE.Vector2(px, -pz))), { depth: WH, bevelEnabled: false }); g.rotateX(-Math.PI / 2); K.add('grit', g); }
    const W3 = Math.min(2.9, sF - 1.3), SILL = 2.6, HS = 6.1, KA = 1.0;
    for (let i = 0; i < 3; i++) {
      const [a, b] = [pts[i], pts[i + 1]], len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len;
      let nx = uz, nz = -ux; if (nx * (a[0] + b[0] - 2 * ax - depth) + nz * (a[1] + b[1]) < 0) { nx = -nx; nz = -nz; }   // out of the apse
      const flip = (-uz) * nx + ux * nz < 0;   // keep (along, up, out) right-handed
      const o = flip ? b : a, eu = flip ? [-ux, -uz] : [ux, uz];
      const Mx = new THREE.Matrix4().makeBasis(new THREE.Vector3(eu[0], 0, eu[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz)).setPosition(o[0], 0, o[1]);
      const place = (g) => { g.applyMatrix4(Mx); return g; };
      const wall = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(len, 0), new THREE.Vector2(len, WH), new THREE.Vector2(0, WH)]);
      const hole = archShape(W3, HS, KA), hp = new THREE.Path(hole.extractPoints(12).shape.map(v => new THREE.Vector2(v.x + len / 2, v.y + SILL))); wall.holes.push(hp);
      const wg = new THREE.ExtrudeGeometry(wall, { depth: TW, bevelEnabled: false, curveSegments: 12 }); wg.translate(0, 0, -TW); K.add('grit', place(wg));
      traceryWindow(K, (g) => { g.translate(len / 2, SILL, 0); return place(g); }, W3, HS, { k: KA, reveal: TW });
    }
    const apex = [ax, RIDGE - 0.4, 0], ring = pts.map(([px, pz]) => [ax + (px - ax) * 1.06, NH - 0.6, pz * 1.06]);
    const pos = []; for (let i = 0; i < ring.length - 1; i++) pos.push(...ring[i], ...apex, ...ring[i + 1]);
    const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.computeVertexNormals();
    const p = rg.attributes.position, uv = []; for (let i = 0; i < p.count; i++) uv.push((p.getX(i) + p.getZ(i)) / 2, p.getY(i) / 1.4); rg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    // keep the faces pointing out and up
    { const a = rg.attributes.position.array; for (let i = 0; i < a.length; i += 9) { const ux = a[i + 3] - a[i], uz = a[i + 5] - a[i + 2], vx = a[i + 6] - a[i], vz = a[i + 8] - a[i + 2]; if (uz * vx - ux * vz < 0) for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; } } rg.computeVertexNormals(); }
    K.add('slate', rg);
    K.add('dress', box(ax - 0.12, NH - 0.75, -aw - 0.12, ax + depth + 0.12, NH - 0.55, aw + 0.12));   // a stone string course at the eaves
  }
  // the west front: crocketed gable, two lancets beside an ogee door, two three-light windows, cinquefoil roundel
  {
    const fx = 0;
    K.add('grit', box(fx - 0.35, 0, -NW - 0.3, fx + 0.05, NH, NW + 0.3));
    const gable = new THREE.Shape([new THREE.Vector2(-NW - 0.3, 0), new THREE.Vector2(NW + 0.3, 0), new THREE.Vector2(0, RIDGE + 0.8 - NH)]);
    const gg = new THREE.ExtrudeGeometry(gable, { depth: 0.6, bevelEnabled: false }); gg.rotateY(Math.PI / 2); gg.translate(fx - 0.45, NH, 0); K.add('grit', gg);
    // coping and crockets up both rakes, a cross at the apex
    for (const sg of [-1, 1]) {
      const len = Math.hypot(NW + 0.3, RIDGE + 0.8 - NH), ang = Math.atan2(RIDGE + 0.8 - NH, NW + 0.3);
      const cp = box(-len / 2, -0.12, -0.38, len / 2, 0.12, 0.38); cp.rotateZ(ang); cp.rotateY(sg > 0 ? -Math.PI / 2 : Math.PI / 2);
      cp.translate(fx - 0.15, NH + (RIDGE + 0.8 - NH) / 2 + 0.12, sg * (NW + 0.3) / 2); K.add('dress', cp);
      for (let i = 1; i < 7; i++) { const t = i / 7, c = new THREE.SphereGeometry(0.17, 6, 4); c.translate(fx - 0.15, NH + t * (RIDGE + 0.8 - NH) + 0.32, sg * (NW + 0.3) * (1 - t)); K.add('dress', c); }
      pinnacle(K, fx - 0.2, NH - 0.2, sg * (NW + 0.6), 0.7, 3.2);
    }
    K.add('dress', box(fx - 0.3, RIDGE + 0.8, -0.13, fx, RIDGE + 2.3, 0.13)); K.add('dress', box(fx - 0.3, RIDGE + 1.5, -0.55, fx, RIDGE + 1.75, 0.55));
    // door (pointed, standing in for the ogee head) with a gabled hood, lancets either side
    K.win('z', -1, fx - 0.35, 0, 0.0, 2.0, 2.6, { lights: 1, transom: false, k: 0.7, deep: 0.3, glass: 'stained' });
    K.add('door', box(fx - 0.3, 0, -0.95, fx - 0.24, 2.6, 0.95));
    for (const sg of [-1, 1]) K.win('z', -1, fx - 0.35, sg * 2.6, 0.9, 0.85, 3.0, { lights: 1, transom: false, k: 0.9, deep: 0.16, glass: 'stained' });
    for (const sg of [-1, 1]) K.win('z', -1, fx - 0.35, sg * 2.4, 6.2, 2.5, 3.0, { lights: 3, transom: false, k: 0.8, deep: 0.18, glass: 'stained' });
    const ro = new THREE.CircleGeometry(1.05, 5); ro.rotateY(-Math.PI / 2); ro.translate(fx - 0.48, 15.6, 0); K.add('stained', ro);
    const rr = new THREE.RingGeometry(1.05, 1.45, 30); rr.rotateY(-Math.PI / 2); rr.translate(fx - 0.5, 15.6, 0); K.add('dress', rr);
    // aisle ends: lower lean-to walls with a single lancet each
    for (const sg of [-1, 1]) { K.add('grit', box(fx + 0.6 - 0.35, 0, sg > 0 ? NW : -NW - AW, fx + 0.6, AH, sg > 0 ? NW + AW : -NW)); K.win('z', -1, fx + 0.25, sg * (NW + AW / 2), 2.2, 0.8, 2.3, { lights: 1, transom: false, k: 0.85, deep: 0.12, glass: 'stained' }); }
  }
  // two-storey sacristy on the south side
  {
    const sx0 = 15.5, sx1 = 26.8, sz0 = -NW - AW, sz1 = sz0 - 7.5;
    K.add('grit', box(sx0, 0, sz1, sx1, 7.2, sz0));
    const g = new THREE.Shape([new THREE.Vector2(-3.95, 0), new THREE.Vector2(3.95, 0), new THREE.Vector2(0, 3.4)]);
    const rg = new THREE.ExtrudeGeometry(g, { depth: sx1 - sx0 + 0.4, bevelEnabled: false }); rg.rotateY(Math.PI / 2); rg.translate(sx0 - 0.2, 7.2, (sz0 + sz1) / 2); K.add('slate', rg);
    // (Charlie, 18 Nov: "add all the windows on this side of the church", the side The Print House looks at) the sacristy's
    // east wall and the aisles' east ends either side of the apse
    for (const c of [sz0 - 2.0, sz1 + 2.0]) { K.win('z', 1, sx1, c, 1.2, 0.9, 1.6, { lights: 1, transom: false, k: 0.9, deep: 0.12, glass: 'stained' }); K.win('z', 1, sx1, c, 4.4, 0.9, 1.6, { lights: 1, transom: false, k: 0.9, deep: 0.12, glass: 'stained' }); }
    for (const sg of [-1, 1]) K.win('z', 1, NX - 0.6, sg * (NW + AW / 2), 2.2, 0.8, 2.3, { lights: 1, transom: false, k: 0.85, deep: 0.14, glass: 'stained' });
    for (let i = 0; i < 3; i++) { const c = sx0 + 1.8 + i * 3.6; K.win('x', -1, sz1, c, 1.2, 0.9, 1.6, { lights: 1, transom: false, k: 0.9, deep: 0.12, glass: 'stained' }); K.win('x', -1, sz1, c, 4.4, 0.9, 1.6, { lights: 1, transom: false, k: 0.9, deep: 0.12, glass: 'stained' }); }
  }
  const grp = new THREE.Group(); grp.name = 'stjoseph';
  for (const [k, geos] of Object.entries(K.b)) {
    const g = mergeGeometries(geos.map(x => { if (!x.attributes.uv) x.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2)); if (!x.attributes.normal) x.computeVertexNormals(); return x; }), false);
    if (!g) continue;
    if (k === 'grit' || k === 'dress' || k === 'sand' || k === 'stone') boxUV(g, k === 'sand' || k === 'grit' ? 2.4 : 3.0);   // coursed gritstone at its real scale
    const mat = k === 'door' ? new THREE.MeshStandardMaterial({ color: '#3b2a20', roughness: 0.6 }) : k === 'stained' ? stainedGlass() : k === 'stainedL' ? stainedLancet() : k === 'stainedR' ? stainedRose() : k === 'sand' ? L.grit : k === 'stone' ? L.dress : L[k];
    const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.name = 'stj_' + k; grp.add(m);   // named, so the 360 renders keep the stained glass as it is
  }
  grp.rotation.y = rot; grp.position.set(x, y, z);
  return grp;
}
