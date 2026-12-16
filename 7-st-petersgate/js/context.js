// The setting: Churchgate, Harvey Street, Apsley Street, St Mary's Gate, Robinsons Unicorn Brewery,
// 50–56 Churchgate, the Churchgate car park, the new play park under the big trees, and the town beyond.
// Positions are approximate, from Google Earth and the Ollier Smurthwaite site/context drawings.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { boxGeom, boxUV } from './building.js?v=1796680000';
import { groundAt, letteringTexture } from './world.js?v=1796680000';
import { makeFlora } from './flora.js?v=1796680000';
// split a flat shape into a fine even mesh (no edge longer than about L), so it can follow sloping ground: Churchgate climbs
// past the play park, and a four-corner quad would cut through the slope and the grass under it would vanish into the
// terrain. Every triangle is cut into the same n x n pattern, so shared edges split at the same points (no cracks).
function fineFlat(g, L = 1.5) {
  const src = (g.index ? g.toNonIndexed() : g).attributes.position.array;
  let maxE = 0;
  for (let t = 0; t < src.length; t += 9) for (let k = 0; k < 3; k++) {
    const a = t + k * 3, b = t + ((k + 1) % 3) * 3;
    maxE = Math.max(maxE, Math.hypot(src[a] - src[b], src[a + 1] - src[b + 1], src[a + 2] - src[b + 2]));
  }
  const n = Math.max(1, Math.min(64, Math.ceil(maxE / L))), out = [];
  for (let t = 0; t < src.length; t += 9) {
    const A = [src[t], src[t + 1], src[t + 2]], AB = [src[t + 3] - A[0], src[t + 4] - A[1], src[t + 5] - A[2]], AC = [src[t + 6] - A[0], src[t + 7] - A[1], src[t + 8] - A[2]];
    const P = (i, j) => [A[0] + (AB[0] * i + AC[0] * j) / n, A[1] + (AB[1] * i + AC[1] * j) / n, A[2] + (AB[2] * i + AC[2] * j) / n];
    for (let j = 0; j < n; j++) for (let i = 0; i < n - j; i++) {
      out.push(...P(i, j), ...P(i + 1, j), ...P(i, j + 1));
      if (i + j < n - 1) out.push(...P(i + 1, j), ...P(i + 1, j + 1), ...P(i, j + 1));
    }
  }
  const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(out, 3)); return r;
}

// street level comes from the terrain model (world.js): estimated levels relative to Charter House's ground floor
export function groundY(x, z) { return groundAt(x, z); }
const rng = (seed) => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

class Buckets {
  constructor() { this.m = new Map(); }
  add(k, g) { if (!this.m.has(k)) this.m.set(k, []); this.m.get(k).push(g.index ? g.toNonIndexed() : g); }
  build(M, parent, shadows = true) {
    for (const [k, list] of this.m) {
      // normalise attribute sets (some geometries lack uv)
      for (const g of list) if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      const g = mergeGeometries(list, false); if (!g) continue;
      const mat = typeof k === 'string' ? M[k] : k;
      const mesh = new THREE.Mesh(g, mat); mesh.castShadow = shadows; mesh.receiveShadow = true; mesh.name = 'ctx_' + (typeof k === 'string' ? k : (k.userData && k.userData.tag) || 'mat');
      parent.add(mesh);
    }
  }
}

// --------------------------------------------------------------------------------- ribbons (roads etc.)
function curveOf(pts) { return new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'); }
// across: strips across the width, so a wide ribbon (the tarmac) follows the ground's shape from kerb to kerb. With 2 points
// across, the tarmac was a flat plank between its edges and rose over the double yellows in places, which then showed gaps and
// tapered ends (Charlie, 23 Nov: "double yellows with no gaps")
function ribbon(curve, { off = 0, width = 6, y = 0.02, t0 = 0, t1 = 1, step = 1.0, uvScale = 4, dash = null, across = 1 } = {}) {
  const len = curve.getLength() * (t1 - t0);
  const n = Math.max(2, Math.ceil(len / step)), k = Math.max(1, across | 0), w = k + 1;
  const pos = [], uv = [], idx = [];
  let acc = 0, prev = null;
  for (let i = 0; i <= n; i++) {
    const t = t0 + (t1 - t0) * i / n;
    const p = curve.getPointAt(t), tg = curve.getTangentAt(t);
    const nx = -tg.z, nz = tg.x;
    if (prev) acc += p.distanceTo(prev); prev = p;
    for (let j = 0; j <= k; j++) {
      const s = -1 + 2 * j / k;
      const x = p.x + nx * (off + s * width / 2), z = p.z + nz * (off + s * width / 2);
      pos.push(x, groundY(x, z) + y, z);
      uv.push((s * width / 2 + width / 2) / uvScale, acc / uvScale);
    }
    if (i < n) for (let j = 0; j < k; j++) {
      const a = i * w + j;
      idx.push(a, a + 1, a + w, a + 1, a + w + 1, a + w);
    }
  }
  // a raised pavement gets a face down to the ground round all its edges, each wound to look outwards, so no black lip shows
  // where its edge stands proud of the road with no kerb in front (Charlie, 1 Dec: "pavement is sticking out with the black lip")
  if (y >= 0.08) {
    const vtx = (i, j) => [pos[3 * (i * w + j)], pos[3 * (i * w + j) + 1], pos[3 * (i * w + j) + 2]];
    const face = (P, Q, ox, oz) => {   // top edge P -> Q, outward (ox, oz)
      const b = pos.length / 3, gp = groundY(P[0], P[2]) - 0.06, gq = groundY(Q[0], Q[2]) - 0.06;
      pos.push(...P, Q[0], Q[1], Q[2], Q[0], gq, Q[2], P[0], gp, P[2]); uv.push(0, 0, 1, 0, 1, 0.1, 0, 0.1);
      const ex = Q[0] - P[0], ez = Q[2] - P[2], nx = -ez, nz = ex;   // the normal of (P, Q, Qdown) for that winding
      if (nx * ox + nz * oz >= 0) idx.push(b, b + 2, b + 1, b, b + 3, b + 2); else idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    };
    for (let i = 0; i < n; i++) for (const j of [0, k]) {
      const P = vtx(i, j), Q = vtx(i + 1, j), m = (j === 0 ? -1 : 1), c = vtx(i, j === 0 ? k : 0);
      face(P, Q, (P[0] - c[0]) * m * m, (P[2] - c[2]) * m * m);
    }
    for (const [i, i2] of [[0, 1], [n, n - 1]]) for (let j = 0; j < k; j++) { const P = vtx(i, j), Q = vtx(i, j + 1), c = vtx(i2, j); face(P, Q, P[0] - c[0], P[2] - c[2]); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function dashed(curve, o) {   // dash = [on, off]
  const L = curve.getLength(), geos = [];
  const [on, offL] = o.dash;
  for (let s = (o.t0 || 0) * L; s < (o.t1 ?? 1) * L - on; s += on + offL) {
    geos.push(ribbon(curve, { ...o, dash: null, t0: s / L, t1: (s + on) / L, step: 0.5 }));
  }
  return mergeGeometries(geos.map(g => g.index ? g.toNonIndexed() : g), false);
}
// vertical kerb face + a 15 cm kerb-stone top, 5 mm proud of the paving, so no dark slit shows where the kerb and the
// pavement's edge are sampled at different points along the ground (Charlie, 23 Nov: "corners of the pavement look weird").
// kerbStrip takes the road-edge points and the matching points 15 cm into the pavement; each face is drawn once, wound so the
// face looks at the road and the top looks up (drawing both sides as coincident copies made black and white blotches in the
// Blender renders, 24 Nov).
function kerbStrip(outer, inner) {
  const [x0, z0] = outer[0], [x1, z1] = outer[1], [xi, zi] = inner[0];
  const flip = (z1 - z0) * (xi - x0) - (x1 - x0) * (zi - z0) < 0;   // (along x inward).y < 0: wind the other way
  const pos = [], idx = [], tri = (a, b, c) => flip ? idx.push(a, c, b) : idx.push(a, b, c);
  outer.forEach(([x, z], i) => { const [xi, zi] = inner[i], gy = groundY(x, z), gi = groundY(xi, zi);
    pos.push(x, gy, z, x, gy + 0.145, z, xi, gi + 0.145, zi);
    if (i < outer.length - 1) { const a = i * 3; tri(a, a + 3, a + 1); tri(a + 1, a + 3, a + 4); tri(a + 1, a + 4, a + 2); tri(a + 2, a + 4, a + 5); } });
  // end caps (an open kerb end showed as a black notch at the end of a rounded corner, Charlie 1 Dec): the stone's profile closed at
  // both ends, wound to face out along the kerb
  const last = (outer.length - 1) * 3, nn = outer.length;
  { const [xa, za] = outer[0], [xb, zb] = outer[1]; const b = pos.length / 3, gi = groundY(...inner[0]); pos.push(inner[0][0], gi, inner[0][1]);
    const P = [0, 1, 2, b].map(q => [pos[3 * q], pos[3 * q + 1], pos[3 * q + 2]]), dx = xa - xb, dz = za - zb;
    const cap = (a, bb, c) => { const u = [P[bb][0] - P[a][0], P[bb][1] - P[a][1], P[bb][2] - P[a][2]], v = [P[c][0] - P[a][0], P[c][1] - P[a][1], P[c][2] - P[a][2]], nx = u[1] * v[2] - u[2] * v[1], nz = u[0] * v[1] - u[1] * v[0]; const ids = [[0, 1, 2, 3][a] === 3 ? b : [0, 1, 2][a], bb === 3 ? b : bb, c === 3 ? b : c]; if (nx * dx + nz * dz >= 0) idx.push(...ids); else idx.push(ids[0], ids[2], ids[1]); };
    cap(0, 1, 2); cap(0, 2, 3); }
  { const [xa, za] = outer[nn - 1], [xb, zb] = outer[nn - 2]; const b = pos.length / 3, gi = groundY(...inner[nn - 1]); pos.push(inner[nn - 1][0], gi, inner[nn - 1][1]);
    const ids = [last, last + 1, last + 2, b], P = ids.map(q => [pos[3 * q], pos[3 * q + 1], pos[3 * q + 2]]), dx = xa - xb, dz = za - zb;
    const cap = (a, bb, c) => { const u = [P[bb][0] - P[a][0], P[bb][1] - P[a][1], P[bb][2] - P[a][2]], v = [P[c][0] - P[a][0], P[c][1] - P[a][1], P[c][2] - P[a][2]], nx = u[1] * v[2] - u[2] * v[1], nz = u[0] * v[1] - u[1] * v[0]; if (nx * dx + nz * dz >= 0) idx.push(ids[a], ids[bb], ids[c]); else idx.push(ids[a], ids[c], ids[bb]); };
    cap(0, 1, 2); cap(0, 2, 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
function kerb(curve, off, t0, t1) {
  const L = curve.getLength() * (t1 - t0), n = Math.max(2, Math.ceil(L / 0.5)), sg = Math.sign(off) || 1, outer = [], inner = [];
  for (let i = 0; i <= n; i++) {
    const t = t0 + (t1 - t0) * i / n, p = curve.getPointAt(t), tg = curve.getTangentAt(t);
    outer.push([p.x - tg.z * off, p.z + tg.x * off]); inner.push([p.x - tg.z * (off + sg * 0.15), p.z + tg.x * (off + sg * 0.15)]);
  }
  return kerbStrip(outer, inner);
}

// --------------------------------------------------------------------------------- facade texture for distant buildings
function facadeTexture(seed, brick = '#6f3a2d') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const x = c.getContext('2d'); const R = rng(seed);
  x.fillStyle = brick; x.fillRect(0, 0, 512, 512);
  // brick courses and tonal noise
  for (let y = 0; y < 512; y += 4) { x.fillStyle = `rgba(30,18,12,${0.05 + R() * 0.05})`; x.fillRect(0, y, 512, 1); }
  for (let i = 0; i < 2600; i++) { const v = R(); x.fillStyle = v < 0.5 ? `rgba(20,10,6,${R() * 0.12})` : `rgba(190,120,90,${R() * 0.08})`; x.fillRect(R() * 512, R() * 512, 5 + R() * 6, 2); }
  const e = document.createElement('canvas'); e.width = 512; e.height = 512; const ex = e.getContext('2d');
  ex.fillStyle = '#000'; ex.fillRect(0, 0, 512, 512);
  // 4 floors x 4 bays per tile; Victorian proportions: tall sashes, stone sills and heads
  for (let fy = 0; fy < 4; fy++) for (let bx = 0; bx < 4; bx++) {
    const wx = bx * 128 + 40, wy = fy * 128 + 30, ww = 48, wh = 74;
    x.fillStyle = 'rgba(215,200,180,.85)'; x.fillRect(wx - 5, wy + wh, ww + 10, 6); x.fillRect(wx - 4, wy - 8, ww + 8, 7);
    const lit = R() < 0.3, blind = R();
    const g = x.createLinearGradient(wx, wy, wx, wy + wh);
    if (lit) { g.addColorStop(0, '#8a6a48'); g.addColorStop(1, '#4a3424'); } else { g.addColorStop(0, '#5d6670'); g.addColorStop(0.45, '#2b3138'); g.addColorStop(1, '#1b1f24'); }
    x.fillStyle = g; x.fillRect(wx, wy, ww, wh);
    if (blind < 0.35) { x.fillStyle = 'rgba(220,210,195,.75)'; x.fillRect(wx, wy, ww, wh * (0.2 + R() * 0.3)); }
    x.fillStyle = '#2a2622'; x.fillRect(wx + ww / 2 - 1.5, wy, 3, wh); x.fillRect(wx, wy + wh * 0.48, ww, 3);
    x.strokeStyle = '#2a2622'; x.lineWidth = 3; x.strokeRect(wx, wy, ww, wh);
    if (lit) { const lg = ex.createLinearGradient(wx, wy, wx, wy + wh); lg.addColorStop(0, '#ffcf8f'); lg.addColorStop(1, '#a8703c'); ex.fillStyle = lg; ex.fillRect(wx + 2, wy + 2, ww - 4, wh - 4); }
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  const te = new THREE.CanvasTexture(e); te.colorSpace = THREE.SRGBColorSpace; te.wrapS = te.wrapT = THREE.RepeatWrapping;
  return [t, te];
}
// warm lit-room look for context windows
function litTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 18, 2, 32, 30, 46); g.addColorStop(0, '#ffe4b8'); g.addColorStop(0.6, '#c98d55'); g.addColorStop(1, '#5a3a24');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  x.fillStyle = 'rgba(240,232,220,.55)'; x.fillRect(0, 0, 14, 64); x.fillRect(50, 0, 14, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function textTexture(lines, { w = 2048, h = 256, bg = '#1d1b19', fg = '#d8b66a', font = 'bold 150px Georgia, serif', stroke = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, w, h); }
  x.fillStyle = fg; x.font = font; x.textAlign = 'center'; x.textBaseline = 'middle';
  lines.forEach((l, i) => x.fillText(l, w / 2, h / (lines.length + 1) * (i + 1)));
  if (stroke) { x.strokeStyle = stroke; x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// --------------------------------------------------------------------------------- simple detailed block
// walls with real window openings + frames + glass; optional pitched roof
function block(B, M, o) {
  const { x0, z0, x1, z1, floors, fh = 3.0, mat = 'cBrickSmg', winW = 1.3, winH = 1.7, bay = 3.2, sill = 0.85,
    roof = 'flat', parapet = 0.8, frame = 'cFrame', base = null, ridgeAlongX = true, gf = 'windows', litChance = 0.25, seed = 1, skipFaces = [], bands = [] } = o;
  const R = rng(seed);
  const gy = base ?? Math.min(groundY(x0, z0), groundY(x1, z0), groundY(x0, z1), groundY(x1, z1));
  const H = floors * fh;
  const top = gy + H + (roof === 'flat' ? parapet : 0);
  const faces = [
    { k: 'N', p: [x0, z0], d: [1, 0], L: x1 - x0, n: [0, -1] },
    { k: 'E', p: [x1, z0], d: [0, 1], L: z1 - z0, n: [1, 0] },
    { k: 'S', p: [x1, z1], d: [-1, 0], L: x1 - x0, n: [0, 1] },
    { k: 'W', p: [x0, z1], d: [0, -1], L: z1 - z0, n: [-1, 0] },
  ];
  const glassG = [], frameG = [], litG = [];
  for (const f of faces) {
    const shape = new THREE.Shape([new THREE.Vector2(0, gy - 3), new THREE.Vector2(f.L, gy - 3), new THREE.Vector2(f.L, top), new THREE.Vector2(0, top)]);
    const nb = Math.floor((f.L - 0.8) / bay);
    const pad = (f.L - nb * bay) / 2;
    const ops = [], grpW = [];
    if (!skipFaces.includes(f.k)) for (let fl = 0; fl < floors; fl++) for (let b = 0; b < nb; b++) {
      if (fl === 0 && gf === 'none') continue;
      const c0 = pad + bay * (b + 0.5);
      const w0 = fl === 0 && gf === 'shop' ? bay * 0.85 : winW, hgt = fl === 0 && gf === 'shop' ? 2.4 : winH;
      const v0 = gy + fl * fh + (fl === 0 && gf === 'shop' ? 0.35 : sill);
      // paired windows either side of a slim brick pier (St Mary's Gate), or one window per bay
      const pairs = o.pair && !(fl === 0 && gf === 'shop') ? [[c0 - w0 / 4 - 0.11, w0 / 2 - 0.1], [c0 + w0 / 4 + 0.11, w0 / 2 - 0.1]] : [[c0, w0]];
      if (o.surround && pairs.length === 2) grpW.push({ c0, v0, v1: v0 + hgt, half: w0 / 2 + 0.06 });
      for (const [c, w] of pairs) {
        ops.push({ c, v0, v1: v0 + hgt, w });
        const h = new THREE.Path(); h.moveTo(c - w / 2, v0); h.lineTo(c + w / 2, v0); h.lineTo(c + w / 2, v0 + hgt); h.lineTo(c - w / 2, v0 + hgt); h.lineTo(c - w / 2, v0);
        shape.holes.push(h);
      }
    }
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false });
    // basis: x along d, y up, z inward
    const dir = new THREE.Vector3(f.d[0], 0, f.d[1]), inw = new THREE.Vector3(-f.n[0], 0, -f.n[1]);
    const m = new THREE.Matrix4().makeBasis(dir, new THREE.Vector3(0, 1, 0), inw).setPosition(f.p[0], 0, f.p[1]);
    g.applyMatrix4(m); boxUV(g); B.add(mat, g);
    for (const op of ops) {
      const gl = new THREE.PlaneGeometry(op.w - 0.08, op.v1 - op.v0 - 0.08); gl.rotateY(Math.PI); gl.translate(op.c, (op.v0 + op.v1) / 2, 0.16); gl.applyMatrix4(m);
      (R() < litChance ? litG : glassG).push(gl);
      const fw = 0.06;
      const bars = [[op.c - op.w / 2, op.v0, op.c + op.w / 2, op.v0 + fw], [op.c - op.w / 2, op.v1 - fw, op.c + op.w / 2, op.v1], [op.c - op.w / 2, op.v0, op.c - op.w / 2 + fw, op.v1], [op.c + op.w / 2 - fw, op.v0, op.c + op.w / 2, op.v1]];
      if (o.panes) {   // small-paned industrial glazing: a grid of slim bars
        const [nx, ny] = o.panes;
        for (let i = 1; i < nx; i++) { const x = op.c - op.w / 2 + (op.w * i) / nx; bars.push([x - 0.018, op.v0, x + 0.018, op.v1]); }
        for (let i = 1; i < ny; i++) { const y = op.v0 + ((op.v1 - op.v0) * i) / ny; bars.push([op.c - op.w / 2, y - 0.018, op.c + op.w / 2, y + 0.018]); }
      } else bars.push([op.c - 0.025, op.v0, op.c + 0.025, op.v1], [op.c - op.w / 2, (op.v0 + op.v1) / 2 + 0.2, op.c + op.w / 2, (op.v0 + op.v1) / 2 + 0.25]);
      for (const [a, b, c, d] of bars) {
        const fg = boxGeom(a, b, 0.12, c, d, 0.19); fg.applyMatrix4(m); frameG.push(fg);
      }
      const s = boxGeom(op.c - op.w / 2 - 0.06, op.v0 - 0.08, -0.05, op.c + op.w / 2 + 0.06, op.v0, 0.2); s.applyMatrix4(m); boxUV(s, 1.2); B.add('stone', s);
      if (o.heads) { const hd = boxGeom(op.c - op.w / 2 - 0.1, op.v1, -0.03, op.c + op.w / 2 + 0.1, op.v1 + 0.22, 0.05); hd.applyMatrix4(m); boxUV(hd); B.add(o.heads, hd); }
    }
    if (grpW.length) {   // St Mary's Gate: a cream reconstituted-stone surround round each pair, with a stone mullion between,
      // and the dark restraint-plate discs either side at mid height (as the drone footage)
      M.smgSurround = M.smgSurround || new THREE.MeshStandardMaterial({ color: '#d6c8ad', roughness: 0.78 });
      for (const q of grpW) {
        const bx = (a, b2, c, d, z0 = -0.07) => { const gg = boxGeom(a, b2, z0, c, d, 0.02); gg.applyMatrix4(m); B.add(M.smgSurround, gg); };
        bx(q.c0 - q.half - 0.15, q.v0 - 0.15, q.c0 - q.half, q.v1 + 0.15); bx(q.c0 + q.half, q.v0 - 0.15, q.c0 + q.half + 0.15, q.v1 + 0.15);
        bx(q.c0 - q.half - 0.15, q.v1, q.c0 + q.half + 0.15, q.v1 + 0.15); bx(q.c0 - q.half - 0.15, q.v0 - 0.15, q.c0 + q.half + 0.15, q.v0);
        bx(q.c0 - 0.16, q.v0, q.c0 + 0.16, q.v1, -0.03);
        for (const sx of [-1, 1]) for (const dx of [-0.13, 0.13]) {
          const dg = new THREE.CylinderGeometry(0.055, 0.055, 0.03, 12); dg.rotateX(Math.PI / 2); dg.translate(q.c0 + sx * (q.half + 0.5) + dx, q.v0 + (q.v1 - q.v0) * 0.45, -0.012); dg.applyMatrix4(m); B.add('timberBlack', dg);
        }
      }
    }
    if (o.piers && !skipFaces.includes(f.k)) for (let b = 0; b <= nb; b++) {   // brick pilasters between the bays
      const x = pad + bay * b, pg = boxGeom(x - 0.24, gy - 0.5, -0.16, x + 0.24, gy + H - 0.08, 0.02); pg.applyMatrix4(m); boxUV(pg); B.add(mat, pg);
    }
    if (roof === 'flat') { const cp = boxGeom(-0.08, top - 0.1, -0.08, f.L + 0.08, top + 0.05, 0.43); cp.applyMatrix4(m); boxUV(cp, 1.2); B.add('stone', cp); }
    if (!skipFaces.includes(f.k)) for (const bv of bands) { const bb = boxGeom(-0.04, gy + bv, -0.05, f.L + 0.04, gy + bv + 0.18, 0.05); bb.applyMatrix4(m); boxUV(bb); B.add(o.bandMat || 'brick2', bb); }
  }
  if (glassG.length) B.add('cGlass', mergeGeometries(glassG, false));
  if (litG.length) B.add('ctxLit', mergeGeometries(litG, false));
  if (frameG.length) B.add(frame, mergeGeometries(frameG.map(g => g.toNonIndexed()), false));
  // roof
  if (roof === 'flat') { const r = boxGeom(x0 + 0.3, gy + H, z0 + 0.3, x1 - 0.3, gy + H + 0.15, z1 - 0.3); B.add('deckCtx', r); }
  else {
    const o2 = 0.3, eh = gy + H, rise = (ridgeAlongX ? (z1 - z0) : (x1 - x0)) * (o.riseK ?? 0.42);
    const g = new THREE.BufferGeometry();
    let v;
    if (ridgeAlongX) {
      const zm = (z0 + z1) / 2;
      v = [x0 - o2, eh, z0 - o2, x0 - o2, eh + rise, zm, x1 + o2, eh + rise, zm, x0 - o2, eh, z0 - o2, x1 + o2, eh + rise, zm, x1 + o2, eh, z0 - o2,
        x1 + o2, eh, z1 + o2, x1 + o2, eh + rise, zm, x0 - o2, eh + rise, zm, x1 + o2, eh, z1 + o2, x0 - o2, eh + rise, zm, x0 - o2, eh, z1 + o2];
      // gable ends
      for (const xx of [x0, x1]) { const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute([xx, eh, z0, xx, eh + rise, zm, xx, eh, z1], 3)); t.computeVertexNormals(); boxUV(t); B.add(mat, t); }
    } else {
      const xm = (x0 + x1) / 2;
      v = [x0 - o2, eh, z1 + o2, xm, eh + rise, z1 + o2, xm, eh + rise, z0 - o2, x0 - o2, eh, z1 + o2, xm, eh + rise, z0 - o2, x0 - o2, eh, z0 - o2,
        x1 + o2, eh, z0 - o2, xm, eh + rise, z0 - o2, xm, eh + rise, z1 + o2, x1 + o2, eh, z0 - o2, xm, eh + rise, z1 + o2, x1 + o2, eh, z1 + o2];
      for (const zz of [z0, z1]) { const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute([x0, eh, zz, xm, eh + rise, zz, x1, eh, zz], 3)); t.computeVertexNormals(); boxUV(t); B.add(mat, t); }
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); boxUV(g, 2.6); B.add('cSlate', g);
  }
  return { top, gy };
}

// --------------------------------------------------------------------------------- lamp posts
function lampPost(B, x, z, lampHeads) {
  const gy = groundY(x, z);
  const prof = [[0.16, 0], [0.16, 0.25], [0.11, 0.4], [0.07, 0.6], [0.058, 3.3], [0.05, 3.6], [0.045, 4.4], [0.07, 4.5], [0, 4.55]];   // no collar ring part-way up (Charlie, 26 Nov: "what's this little lump about?")
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 12); g.translate(x, gy, z); B.add('timberBlack', g);
  // lantern
  const cage = boxGeom(x - 0.22, gy + 4.55, z - 0.22, x + 0.22, gy + 4.62, z + 0.22); B.add('timberBlack', cage);
  const cap = new THREE.ConeGeometry(0.34, 0.32, 4); cap.rotateY(Math.PI / 4); cap.translate(x, gy + 5.33, z); B.add('timberBlack', cap);
  const glass = new THREE.CylinderGeometry(0.24, 0.17, 0.58, 4, 1); glass.rotateY(Math.PI / 4); glass.translate(x, gy + 4.9, z); B.add('lampGlow', glass);
  lampHeads.push(new THREE.Vector3(x, gy + 4.9, z));
}

// --------------------------------------------------------------------------------- cars
export function carGeometry() {
  // a modern hatchback, length along x (front at +x), width 1.78, origin on the ground at the middle
  const L = 4.15, Wd = 1.78;
  const body = new RoundedBoxGeometry(L, 0.7, Wd, 4, 0.16); body.translate(0, 0.3 + 0.35, 0);
  { const q = body.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i); let f = 1;
      if (x > L / 2 - 0.55) { const t = (x - (L / 2 - 0.55)) / 0.55; q.setY(i, y - t * t * Math.max(0, y - 0.6) * 0.6); f = 1 - 0.07 * t * t; }   // the bonnet dips to the nose
      if (x < -L / 2 + 0.3) { const t = (-L / 2 + 0.3 - x) / 0.3; f = 1 - 0.05 * t * t; }
      q.setZ(i, q.getZ(i) * f); } body.computeVertexNormals(); }
  // the glasshouse: a narrower rounded box, raked windscreen and tailgate, a body-coloured roof on top
  const cab = new RoundedBoxGeometry(2.5, 0.52, Wd - 0.2, 3, 0.11);
  { const q = cab.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), t = (y + 0.26) / 0.52;
      q.setX(i, x > 0 ? x - t * 0.72 : x + t * 0.22); q.setZ(i, q.getZ(i) * (1 - 0.16 * t)); } }
  cab.translate(-0.25, 0.98 + 0.26, 0); cab.computeVertexNormals();
  const roof = new RoundedBoxGeometry(1.5, 0.05, Wd - 0.52, 2, 0.025); roof.translate(-0.52, 1.505, 0);
  const wheels = [], hubs = [], trim = [], lightsF = [], lightsR = [];
  for (const [wx, wz] of [[-1.33, -0.76], [-1.33, 0.76], [1.3, -0.76], [1.3, 0.76]]) {
    const w = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 20); w.rotateX(Math.PI / 2); w.translate(wx, 0.32, wz); wheels.push(w);
    const h = new THREE.CylinderGeometry(0.2, 0.2, 0.235, 14); h.rotateX(Math.PI / 2); h.translate(wx, 0.32, wz); hubs.push(h);
  }
  trim.push(boxGeom(-L / 2 + 0.05, 0.22, -Wd / 2 + 0.06, L / 2 - 0.05, 0.36, Wd / 2 - 0.06));            // the dark sills and bumpers' lower edge
  for (const sz of [-1, 1]) {
    lightsF.push(boxGeom(L / 2 - 0.14, 0.74, sz * 0.6 - 0.24, L / 2 - 0.02, 0.82, sz * 0.6 + 0.24));
    lightsR.push(boxGeom(-L / 2 + 0.01, 0.8, sz * 0.62 - 0.2, -L / 2 + 0.1, 0.92, sz * 0.62 + 0.2));
    trim.push(boxGeom(0.6, 0.94, sz * (Wd / 2 + 0.06) - 0.06, 0.8, 1.05, sz * (Wd / 2 + 0.06) + 0.06));   // mirrors
  }
  const plateF = boxGeom(L / 2 - 0.02, 0.48, -0.26, L / 2 + 0.01, 0.6, 0.26), plateR = boxGeom(-L / 2 - 0.01, 0.62, -0.26, -L / 2 + 0.02, 0.74, 0.26);
  const M2 = (a) => mergeGeometries(a.map(g => g.index ? g.toNonIndexed() : g), false);
  return { body: M2([body, roof]), glass: M2([cab]), wheels: M2(wheels), hubs: M2(hubs), trim: M2(trim), lightsF: M2(lightsF), lightsR: M2(lightsR), plates: M2([plateF]), platesR: M2([plateR]) };
}

// --------------------------------------------------------------------------------- main
export function buildContext(M, forest, { lampHeads = [], festoon = [] } = {}) {
  const group = new THREE.Group(); group.name = 'context';
  const B = new Buckets();
  // a rectangle draped on the ground every half metre (a four-corner shape bends only at its corners, so a long strip floats
  // over or sinks into the ground between them)
  const gridFlat = (xa, xb, za, zb, key, y, uv = 8, step = 0.5) => {
    const nu = Math.max(1, Math.ceil(Math.abs(xb - xa) / step)), nv = Math.max(1, Math.ceil(Math.abs(zb - za) / step)), P = [], UV = [], ix = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const x = xa + (xb - xa) * i / nu, z = za + (zb - za) * j / nv; P.push(x, groundY(x, z) + y, z); UV.push(x / uv, z / uv); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; ix.push(a, a + nu + 1, a + 1, a + 1, a + nu + 1, a + nu + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(ix); g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { g.setIndex(ix.map((v, k) => ix[k - (k % 3) + [0, 2, 1][k % 3]])); g.computeVertexNormals(); }
    B.add(key, g);
  };
  M.deckCtx = M.deckCtx || new THREE.MeshStandardMaterial({ color: '#59575a', roughness: 0.9 });
  if (!M.ctxLit) { const lt = litTexture(); M.ctxLit = new THREE.MeshStandardMaterial({ map: lt, emissiveMap: lt, color: '#6b5240', emissive: '#ffffff', emissiveIntensity: 0.6, roughness: 0.15, envMapIntensity: 1.2 }); }
  // the ground itself (terrain + OpenStreetMap surfaces) comes from world.js; this module adds the
  // hand-detailed streetscape around the site: kerbs, pavements, markings, bollards, neighbours.

  // ---------------- roads (centrelines from OpenStreetMap, nudged to the architect's site plan by the building)
  const C = curveOf([[-140, -10.9], [-121, -8.9], [-104, -7.5], [-85, -6.8], [-62, -6.5], [-30, -6.6], [0, -6.6], [24, -6.6], [34.6, -4.9], [42.2, -1.6], [50.8, 5.7], [58.7, 13.3], [72.7, 24.1], [90.9, 33.7], [114.7, 46.6]]);
  const H = curveOf([[-5.6, -6.6], [-5.6, 6], [-5.8, 23], [-6.3, 31.5], [-9.6, 36.1], [-20, 36.4], [-50, 35], [-78.4, 33.5]]);
  const A = curveOf([[-7.6, 35.0], [-1, 41], [14.8, 47.8], [29.4, 55.5], [57.1, 70.1], [85.2, 86.8]]);
  const at = (curve, s) => s / curve.getLength();
  const CW = 3.3;   // Churchgate half-width
  B.add('asphalt', ribbon(C, { width: CW * 2, y: 0.03, uvScale: 8, step: 0.6, across: 8 }));
  B.add('asphalt', ribbon(H, { width: 6.4, y: 0.04, t0: at(H, 3.0), uvScale: 8, step: 0.6, across: 8 }));
  B.add('asphalt', ribbon(A, { width: 6.0, y: 0.035, t0: at(A, 1), uvScale: 8, step: 0.6, across: 8 }));
  // the mouth of Apsley Street: a disc of tarmac under the two strips, so no bare ground shows in the wedge between them by the
  // brewery (Charlie, 26 Nov round 8: "what's this smudge in the road? Get rid of that")
  { const c0 = A.getPointAt(0), g = new THREE.RingGeometry(0.01, 7.5, 48, 10); g.rotateX(-Math.PI / 2); g.translate(c0.x, 0, c0.z);
    const q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, groundY(q.getX(i), q.getZ(i)) + 0.022);
    g.computeVertexNormals(); { const uv = new Float32Array(q.count * 2); for (let i = 0; i < q.count; i++) { uv[2 * i] = q.getX(i) / 8; uv[2 * i + 1] = q.getZ(i) / 8; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
    B.add('asphalt', g); }
  // pavements (+0.14 kerb), clipped short of junctions
  const Cx = (x) => { // arc-length fraction on C nearest to x (C runs along x)
    let best = 0, bd = 1e9; for (let i = 0; i <= 600; i++) { const t = i / 600, p = C.getPointAt(t); const d = Math.abs(p.x - x); if (d < bd) { bd = d; best = t; } }
    for (let i = -50; i <= 50; i++) { const t = Math.min(1, Math.max(0, best + i / 30000)), p = C.getPointAt(t); const d = Math.abs(p.x - x); if (d < bd) { bd = d; best = t; } }   // to about 1 cm, so the kerbs meet the rounded corners exactly
    return best;
  };
  const tHw = Cx(-9.4), tHe = Cx(-1.6), tEnd = Cx(108);   // pavements and kerbs now run right round the bend to the top of the road (Charlie, 19 Nov: "get rid of this gap in the pavement")
  for (const [t0, t1] of [[0.012, tHw], [tHe, tEnd]]) {
    B.add('paving', ribbon(C, { off: CW + 1.3, width: 2.6, y: 0.14, t0, t1, uvScale: 2.4 }));
    B.add('kerb', kerb(C, CW, t0, t1));
  }
  B.add('paving', ribbon(C, { off: -(CW + 1.3), width: 2.6, y: 0.14, t0: 0.012, t1: tEnd, uvScale: 2.4 }));
  B.add('kerb', kerb(C, -CW, 0.012, tEnd));
  // the Market Place end of Churchgate: the tarmac finishes in a round turning head, like a cul-de-sac, kerbed all round and paved
  // round its sides, the paving easing down to the level of the square (Charlie, 1 Dec: "only paved around the end of the tarmac...
  // like a cul-de-sac circle at the end of tarmac and surrounded by all paved on these side bits"); the old square end of tarmac
  // stuck out into the square
  {
    const p0 = C.getPointAt(0), tg0 = C.getTangentAt(0), R0 = 6.0, cx = p0.x - tg0.x * 1.5, cz = p0.z - tg0.z * 1.5, base = Math.atan2(tg0.z, tg0.x);
    const aJ = Math.asin(Math.min(0.99, CW / R0)), A = (f) => base + aJ + (Math.PI * 2 - 2 * aJ) * f;   // from the north road edge round the far side to the south one
    const yardBox = (x, z) => x > p0.x + 0.5 && Math.abs(z - p0.z) > CW + 2.7;   // keep the outer paving off the churchyard and the pavements beside the road
    // the tarmac as a fine polar mesh (rings every half metre), so it follows the ground: a fan from the centre to the rim spanned
    // 6 m and the ground came up through it in pale wedges (Charlie, 8 Dec video, Market Place: "this bit over here")
    { const g = new THREE.RingGeometry(0.001, R0 + 0.02, 72, 13); g.rotateX(-Math.PI / 2); g.translate(cx, 0, cz); const q = g.attributes.position;
      for (let i = 0; i < q.count; i++) q.setY(i, groundY(q.getX(i), q.getZ(i)) + 0.04);
      const uv = new Float32Array(q.count * 2); for (let i = 0; i < q.count; i++) { uv[2 * i] = q.getX(i) / 8; uv[2 * i + 1] = q.getZ(i) / 8; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals(); B.add('asphalt', g); }
    const N = 80, outer = [], inner = [];
    for (let i = 0; i <= N; i++) { const a = A(i / N); outer.push([cx + Math.cos(a) * R0, cz + Math.sin(a) * R0]); inner.push([cx + Math.cos(a) * (R0 + 0.15), cz + Math.sin(a) * (R0 + 0.15)]); }
    B.add('kerb', kerbStrip(outer, inner));
    // the paving ring: level at kerb height for 4 m, then down to the square over the last metre
    // (rows every metre, so it lies on the ground between them, then down past the square's surface so its outer edge goes under
    // the ground: its edge stood above the square on a dark slot, a lip — Charlie, 8 Dec video)
    const rings = [[R0 + 0.14, 0.14], [R0 + 1, 0.14], [R0 + 2, 0.14], [R0 + 3, 0.14], [R0 + 4.0, 0.13], [R0 + 5.0, 0.06], [R0 + 5.4, -0.1]], NRg = rings.length, pos = [], uv = [], idx = [];
    for (let i = 0; i <= N; i++) { const a = A(i / N);
      // where the churchyard side pulls the ring in, it stays level at kerb height to its edge: squeezed, the last metre's drop
      // stood up as a step and wedge at the end of the tarmac (Charlie, 8 Dec video, Market Place: "that lip and this bit over here")
      // over the churchyard side it now dips under the ground instead of being pulled in short: pulled in, its full-width part ended
      // in a straight raised edge, a lip over a dark slot (Charlie, 8 Dec video: "that lip")
      // (now each angle's rows are squeezed into the room it has before the churchyard, so the ring always ends in its slope down
      // under the ground: no lip, no dark slot, and the lawn's edge stays clean)
      const rIn = rings[0][0], rOut = rings[NRg - 1][0]; let rMax = rOut; for (let r = R0 + 0.3; r <= rOut; r += 0.1) if (yardBox(cx + Math.cos(a) * r, cz + Math.sin(a) * r)) { rMax = Math.max(R0 + 1.8, r - 0.1); break; }   // at least 1.6 m to ease down: a steep edge read as a ledge
      for (const [r0, yy] of rings) { const r = rIn + (r0 - rIn) * (rMax - rIn) / (rOut - rIn), x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; pos.push(x, groundY(x, z) + yy, z); uv.push(x / 2.4, z / 2.4); }
      if (i < N) for (let j = 0; j < NRg - 1; j++) { const a0 = i * NRg + j; idx.push(a0, a0 + NRg, a0 + 1, a0 + 1, a0 + NRg, a0 + NRg + 1); } }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); pg.setIndex(idx); pg.computeVertexNormals();
    if (pg.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } pg.setIndex(idx); pg.computeVertexNormals(); }
    B.add('paving', pg);
  }
  const hE = at(H, 33), hSe = at(H, 4.1), hSw = at(H, 3.9);   // each side starts where its rounded corner ends (below)
  B.add('paving', ribbon(H, { off: -(3.2 + 1.25), width: 2.5, y: 0.14, t0: hSe, t1: hE, uvScale: 2.4 }));
  B.add('paving', ribbon(H, { off: (3.2 + 1.25), width: 2.5, y: 0.14, t0: hSw, t1: at(H, 5.9), uvScale: 2.4 }));   // to the back of the Churchgate pavement; the rest is one paved area (below)
  B.add('kerb', kerb(H, -3.2, hSe, hE)); B.add('kerb', kerb(H, 3.2, hSw, at(H, 30)));
  B.add('paving', ribbon(A, { off: 3.0 + 1.0, width: 2.0, y: 0.14, t0: at(A, 12), t1: 0.62, uvScale: 2.4 }));
  B.add('paving', ribbon(A, { off: -(3.0 + 1.2), width: 2.4, y: 0.14, t0: at(A, 12), t1: 0.62, uvScale: 2.4 }));
  B.add('kerb', kerb(A, 3.0, at(A, 12), 0.62)); B.add('kerb', kerb(A, -3.0, at(A, 12), 0.62));
  // the head of Harvey Street, round its bend and west past the brewery, and the mouth of Apsley Street (Charlie, 26 Nov:
  // "one smooth pavement, the same distance from the wall all the way down", "this corner looks like it's sticking out and
  // rounded and weird... a fold over itself", "this grey mud area should all be paved right up to the buildings and in
  // between", "the line stops here, the line should carry on"). The ribbons round the bend folded over themselves on the
  // inside of it and left wedges and gaps against the walls; each side is now one paved area between its kerb and the
  // buildings, laid level from the kerb with a 2% rise to the wall, and the corners at the mouth of Apsley Street are kerbed
  // round an even 2 m curve.
  const hL = H.getLength(), hW = (x) => { let bt = 0, bd = 1e9; for (let i = 0; i <= 400; i++) { const t = i / 400, p = H.getPointAt(t); if (p.z > 30 && Math.abs(p.x - x) < bd) { bd = Math.abs(p.x - x); bt = t; } } return bt; };
  const tW = hW(-60);
  const offPts = (curve, off, t0, t1, step = 0.35) => { const L = curve.getLength() * (t1 - t0), n = Math.max(2, Math.ceil(L / step)), out = []; for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n, p = curve.getPointAt(t), tg = curve.getTangentAt(t); out.push([p.x - tg.z * off, p.z + tg.x * off]); } return out; };
  const segX = (a, b, c, d) => { const r0 = b[0] - a[0], r1 = b[1] - a[1], s0 = d[0] - c[0], s1 = d[1] - c[1], den = r0 * s1 - r1 * s0; if (Math.abs(den) < 1e-9) return null;
    const u = ((c[0] - a[0]) * s1 - (c[1] - a[1]) * s0) / den, v = ((c[0] - a[0]) * r1 - (c[1] - a[1]) * r0) / den; return u >= 0 && u <= 1 && v >= 0 && v <= 1 ? [a[0] + r0 * u, a[1] + r1 * u] : null; };
  const plX = (P, Q) => { for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < Q.length - 1; j++) { const h = segX(P[i], P[i + 1], Q[j], Q[j + 1]); if (h) return { i, j, X: h }; } return null; };
  // two kerb lines that cross: each cut back r m from the crossing and joined by an even curve (a quadratic through the crossing)
  const fillet = (P, Q, r) => {
    const h = plX(P, Q); if (!h) return null;
    let d = 0, prev = h.X, a = null; for (let k = h.i; k >= 0; k--) { const q = P[k], sL = Math.hypot(q[0] - prev[0], q[1] - prev[1]); if (d + sL >= r) { const f = (r - d) / sL; a = { k, p: [prev[0] + (q[0] - prev[0]) * f, prev[1] + (q[1] - prev[1]) * f] }; break; } d += sL; prev = q; }
    d = 0; prev = h.X; let b = null; for (let k = h.j + 1; k < Q.length; k++) { const q = Q[k], sL = Math.hypot(q[0] - prev[0], q[1] - prev[1]); if (d + sL >= r) { const f = (r - d) / sL; b = { k, p: [prev[0] + (q[0] - prev[0]) * f, prev[1] + (q[1] - prev[1]) * f] }; break; } d += sL; prev = q; }
    if (!a || !b) return null;
    const arc = []; for (let i = 1; i < 14; i++) { const t = i / 14, u = 1 - t; arc.push([u * u * a.p[0] + 2 * u * t * h.X[0] + t * t * b.p[0], u * u * a.p[1] + 2 * u * t * h.X[1] + t * t * b.p[1]]); }
    return [...P.slice(0, a.k + 1), a.p, ...arc, b.p, ...Q.slice(b.k)];
  };
  // a kerb along a polyline, the pavement on its left (side 1) or right (side -1)
  const kerbPl = (pts, side) => B.add('kerb', kerbStrip(pts, pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; return [p[0] - dz / L * 0.15 * side, p[1] + dx / L * 0.15 * side]; })));
  // one paved area: the outline (kerb first, then round the back), filled and laid level from the nearest point of its kerb,
  // 14 cm up, rising 2% towards the back (at most 8 cm), so it never dips into a hollow or rides over a hump in the ground
  const paveArea = (outline, K, yFn = null) => {
    const R = []; for (let i = 0; i < outline.length; i++) { const a = outline[i], b = outline[(i + 1) % outline.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 0.5)); for (let k = 0; k < n; k++) { const q = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]; const l = R[R.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.02) R.push(q); } }
    // filled cell by cell on a 0.6 m grid (each cell clipped to the outline), so every point of the paving gets its own level: with
    // only the outline's points, long thin triangles sagged under the ground in places and the ground showed through as a lip
    // (Charlie, 26 Nov round 9, by St Mary's Gate: "this lip still here")
    const clipC = (P, x0, z0, x1, z1) => { let out = P; for (const [ax, sg, c] of [[0, 1, x0], [0, -1, x1], [1, 1, z0], [1, -1, z1]]) { const inp = out; out = []; if (!inp.length) break;
      for (let i = 0; i < inp.length; i++) { const A = inp[i], Bq = inp[(i + 1) % inp.length], da = sg * (A[ax] - c), db = sg * (Bq[ax] - c);
        if (da >= 0) out.push(A); if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push([A[0] + (Bq[0] - A[0]) * t, A[1] + (Bq[1] - A[1]) * t]); } } } return out; };
    const g = (() => { const xs = R.map(q => q[0]), zs = R.map(q => q[1]), G = 0.6, pos = [];
      for (let x = Math.floor(Math.min(...xs) / G) * G; x < Math.max(...xs); x += G) for (let z = Math.floor(Math.min(...zs) / G) * G; z < Math.max(...zs); z += G) {
        const Cc = clipC(R, x, z, x + G, z + G); if (Cc.length < 3) continue; let tris = []; try { tris = THREE.ShapeUtils.triangulateShape(Cc.map(([a, b]) => new THREE.Vector2(a, b)), []); } catch (e) { tris = []; }
        if (!tris.length) for (let k = 1; k + 1 < Cc.length; k++) tris.push([0, k, k + 1]);   // a cell the triangulator gave up on is fanned, never left as a hole
        for (const t of tris) for (const k of t) pos.push(Cc[k][0], 0, Cc[k][1]); }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); return gg; })();
    // the kerb's levels smoothed along it (a 6 m running mean, twice), and the paving laid dead level back from the kerb: no 2% rise,
    // no lumps (Charlie, 26 Nov round 8: "what's this little lump of floor... the pavement just needs to always be flush flat")
    let KH = K.map(([x, z]) => groundY(x, z)); for (let pass = 0; pass < 2; pass++) KH = KH.map((_, i) => { let s = 0, m = 0; for (let k = Math.max(0, i - 8); k <= Math.min(KH.length - 1, i + 8); k++) { s += KH[k]; m++; } return s / m; });
    const KY = K.map(([x, z], i) => [x, z, KH[i]]);
    // each point takes a smooth weighted mean of the kerb's levels (inverse distance, 4th power), not the single nearest kerb point:
    // on the inside of a bend the nearest point jumps from one run to the other, and that left ridges and a dip below the ground by
    // the one-storey building on Harvey Street (Charlie, 27 Nov round 10: "this little hole in the floor... needs to be flush";
    // "this pavement just needs to be smooth around the corner")
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); let sw = 0, sy = 0, bd = 1e9, bn = 0;
      for (const [kx, kz, ky] of KY) { const d = (kx - x) ** 2 + (kz - z) ** 2; if (d < bd) { bd = d; bn = ky; } const w = 1 / ((d + 0.25) * (d + 0.25)); sw += w; sy += w * ky; }
      const by = sw > 0 ? sy / sw : bn; p.setY(i, yFn ? yFn(x, z, by + 0.14) : by + 0.14); }
    g.computeVertexNormals(); { const pa = p.array, nn = g.attributes.normal; for (let k = 0; k < p.count; k += 3) if (nn.getY(k) < 0) for (let c = 0; c < 3; c++) { const t = pa[3 * (k + 1) + c]; pa[3 * (k + 1) + c] = pa[3 * (k + 2) + c]; pa[3 * (k + 2) + c] = t; } g.computeVertexNormals(); }   // every triangle faces up
    { const uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[2 * i] = p.getX(i) / 2.4; uv[2 * i + 1] = p.getZ(i) / 2.4; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }   // flags square to the world, no stretching
    B.add('paving', g);
  };
  const lineAlong = (pts, off) => B.add('lineYellow', ribbon(curveOf(pts), { off, width: 0.075, y: 0.058, step: 0.25, uvScale: 4 }));
  // (a) the inner side: from the back of the Churchgate pavement up Harvey Street, round the bend and west to Wellington Road,
  // paved right back to St Mary's Gate, the one-storey building and the terrace beyond, and into the gap between them (in under the
  // one-storey building's slanting east wall, so no slot of ground shows at its foot; Charlie, 27 Nov round 11: "fix this tiny
  // little bit here where there's a gap between the building")
  const KA = offPts(H, 3.2, at(H, 5.9), tW);
  const nW = (x) => 31.3 + 0.068 * (x + 16) - 0.3;   // the building line on the north side of Harvey Street west (measured on the page, 26 Nov)
  // by Churchgate it meets the Churchgate pavement (laid on the ground, which falls steeply west there) at that pavement's own level,
  // easing over 4 m into the level laid from the Harvey Street kerb, so there is no lip along the back of the Churchgate pavement
  // at St Mary's Gate's corner (Charlie, 26 Nov round 9: "this lip still here... this lip just needs to be flush and flat")
  const smA = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
  paveArea([...KA, [KA[KA.length - 1][0], nW(KA[KA.length - 1][0])], [-16, nW(-16)], [-14.95, 31.0], [-14.35, 22.1], [-20, 22.1], [-20, 18.5], [-14.2, 18.5], [-14.2, -0.7]], KA,
    (x, z, y) => { const w = smA((z - 1.0) / 4.0); return (groundY(x, -0.7) + 0.14) * (1 - w) + y * w; });
  B.add('kerb', kerb(H, 3.2, at(H, 30), tW));
  // (S) the brewery side: a straight kerb 2.6 m out from the brewery's street front (so the pavement is the same width all the
  // way along), round a 2 m curve into Apsley Street's south-west kerb
  const bA = [-41.73, 40.95], bE = [-1.42, 44.82], bL = Math.hypot(bE[0] - bA[0], bE[1] - bA[1]), bd = [(bE[0] - bA[0]) / bL, (bE[1] - bA[1]) / bL], bn = [-bd[1], bd[0]];
  const bLine = (sA, o) => [bA[0] + bd[0] * sA + bn[0] * o, bA[1] + bd[1] * sA + bn[1] * o];
  const KB = []; for (let sA = -19; sA <= 44; sA += 0.5) KB.push(bLine(sA, -2.6));
  const KSW = offPts(A, 3.0, 0, at(A, 12));
  const KS = fillet(KB, KSW, 2.0);
  if (KS) {
    const e = KSW[KSW.length - 1], pA = A.getPointAt(at(A, 12)), tA2 = A.getTangentAt(at(A, 12));
    const smS = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };   // eased to the Apsley Street flags' level at that end, as the other side
    paveArea([...KS, [pA.x - tA2.z * 5.0, pA.z + tA2.x * 5.0], [-0.6, 45.6], bLine(bL, 0.3), bLine(0, 0.3), bLine(-1.5, 0.9), bLine(-19, 0.9)], KS,
      (x, z, y) => { const w = smS(-((x - pA.x) * tA2.x + (z - pA.z) * tA2.z) / 3); return (groundY(x, z) + 0.14) * (1 - w) + y * w; });
    kerbPl(KS, 1); for (const o of [-0.32, -0.47]) lineAlong(KS, o);
  }
  // (E) the Charter House side: Harvey Street's east kerb round a 2 m curve into Apsley Street's north-east kerb; the paving
  // runs back to the yard's grass verge and its low wall, and down Apsley Street to the line of its pavement
  // the east kerb carries straight on up past the yard (no bend out into the road with Harvey Street's own bend) and then turns
  // round the 2 m curve into Apsley Street (Charlie, 26 Nov round 9: "this squiggly line here, make this straight... not sure why
  // there's a curved bit here and there's no curved bit on the rest of it"); the tarmac disc at the mouth covers the road there
  const KE1 = (() => { const p = H.getPointAt(hE), tg = H.getTangentAt(hE), s0 = [p.x - tg.z * -3.2, p.z + tg.x * -3.2], out = []; for (let d = 0; d <= 14.01; d += 0.35) out.push([s0[0] + tg.x * d, s0[1] + tg.z * d]); return out; })();
  const KNE = offPts(A, -3.0, 0, at(A, 12)), KE = fillet(KE1, KNE, 2.0);
  if (KE) {
    const BNE = offPts(A, -5.4, 0, at(A, 12)); let jb = BNE.findIndex(q => q[1] > 33.85); if (jb < 1) jb = 1;
    const q0 = BNE[jb - 1], q1 = BNE[jb], f = (33.85 - q0[1]) / (q1[1] - q0[1]), X = [q0[0] + (q1[0] - q0[0]) * f, 33.85];
    // where it meets the strip of flags down Harvey Street (laid on the ground) it eases over 3 m from that level, so there is no
    // step and dark slot across the pavement by the yard's corner (Charlie, 26 Nov round 9: "get rid of this hole in the pavement")
    const z0E = KE[0][1], smE = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
    // and the same at its Apsley Street end, where the flags down Apsley Street start (a step there left a dark slot across the
    // pavement)
    const pAe = A.getPointAt(at(A, 12)), tAe = A.getTangentAt(at(A, 12)), endW = (x, z) => smE(-((x - pAe.x) * tAe.x + (z - pAe.z) * tAe.z) / 3);
    paveArea([...KE, ...BNE.slice(jb).reverse(), X, [-2.55, 33.85], [-2.55, KE[0][1]]], KE, (x, z, y) => { const w = Math.min(smE((z - z0E) / 3), endW(x, z)); return (groundY(x, z) + 0.14) * (1 - w) + y * w; });
    kerbPl(KE, -1); for (const o of [0.32, 0.47]) lineAlong(KE, o);
  }
  // St Mary's Gate: the pavement runs on, at one level, right back to the building (Charlie, 26 Nov: "the pavement should just
  // go straight to the wall in one fixed level... shouldn't have this drop down lower level"); before, Churchgate's 2.6 m
  // pavement stopped 2 m short of the front and the ground between showed a step down
  { const KC = []; for (let x = -63.4; x <= -14.2; x += 0.5) KC.push([x, -0.7]);
    paveArea([[-14.2, -0.7], [-14.2, 1.42], [-63.4, 1.42], [-63.4, -0.7]], KC, (x) => groundY(x, -0.7) + 0.14); }   // level back to the wall at the Churchgate pavement's own level (no lip at its back edge)
  // the two corners at Churchgate x Harvey Street: rounded kerbs, paving and double yellows that follow the kerb round, so
  // the pavements meet with no square notch, gap or dark hole under the slab (Charlie, 23 Nov: "corners of the pavement look
  // weird"). East corner (Charter House side, with the site forecourt): radius 0.8 about (-1.6, -2.5); west corner: radius 0.6
  // about (-9.4, -2.7). The Churchgate and Harvey Street kerbs, paving and lines end exactly where the arcs start.
  const arcPts = (cx, cz, r, a0, a1, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + r * Math.cos(a), cz + r * Math.sin(a)]; });
  const slab = (pts) => {
    const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2);
    const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, groundY(p.getX(i), p.getZ(i)) + 0.14);
    g.computeVertexNormals(); boxUV(g, 2.4); B.add('paving', g);
  };
  const kerbArc = (pts, cx, cz) => B.add('kerb', kerbStrip(pts, pts.map(([x, z]) => { const d = Math.hypot(cx - x, cz - z) || 1; return [x + (cx - x) * 0.15 / d, z + (cz - z) * 0.15 / d]; })));
  const D = Math.PI / 180;
  { const e = arcPts(-1.6, -2.5, 0.8, -90 * D, -180 * D);
    slab([[0.3, -3.3], ...e, [-2.4, 0.2], [0.3, 0.2]]); kerbArc(e, -1.6, -2.5); }
  { const w = arcPts(-9.4, -2.7, 0.6, -90 * D, 0);
    slab([[-9.4, -2.7], ...w]); kerbArc(w, -9.4, -2.7); }
  // markings: centre line near the site, double yellows the whole way up to Market Place (as the drone footage)
  const line = (curve, o) => B.add(o.yellow ? 'lineYellow' : 'lineWhite', o.dash ? dashed(curve, { y: 0.058, ...o }) : ribbon(curve, { y: 0.058, step: 0.6, ...o }));   // 1.8 cm over the tarmac (Harvey Street's was 0.5 cm and dipped under it)
  line(C, { off: 0, width: 0.1, dash: [3, 6], t0: Cx(-40), t1: Cx(106) });
  line(H, { off: 0, width: 0.1, dash: [3, 6], t0: at(H, 9), t1: tW });   // on round the bend and west (Charlie, 26 Nov: "the lines stop here again")
  // double yellows wrap the whole development again: along the Charter House side of Churchgate from the Harvey Street corner
  // past the end of the building, and down Harvey Street (Charlie, 12 Nov; this undoes the 11 Nov gap)
  for (const o of [CW - 0.3, CW - 0.45]) for (const [t0, t1] of [[0.015, tHw], [tHe, Cx(106)]]) line(C, { off: o, width: 0.075, yellow: true, t0, t1 });
  for (const o of [-(CW - 0.3), -(CW - 0.45)]) line(C, { off: o, width: 0.075, yellow: true, t0: 0.015, t1: Cx(106) });
  for (const o of [3.2 - 0.32, 3.2 - 0.47, -(3.2 - 0.32), -(3.2 - 0.47)]) line(H, { off: o, width: 0.075, yellow: true, t0: o > 0 ? hSw : hSe, t1: o > 0 ? tW : hE });
  for (const r of [1.11, 1.26]) line(curveOf(arcPts(-1.6, -2.5, r, -90 * D, -180 * D, 16)), { off: 0, width: 0.075, yellow: true, step: 0.1 });   // round the corners
  for (const r of [0.91, 1.06]) line(curveOf(arcPts(-9.4, -2.7, r, -90 * D, 0, 16)), { off: 0, width: 0.075, yellow: true, step: 0.1 });
  // give-way lines at the mouth of Harvey St
  for (let i = 0; i < 5; i++) { const g = boxGeom(-8.0 + i * 1.05, 0, -3.05, -8.0 + i * 1.05 + 0.6, 0.012, -2.9); g.translate(0, groundY(-5.6, -3.0) + 0.058, 0); B.add('lineWhite', g); }   // clear of the yellow arcs
  for (let i = 0; i < 5; i++) { const g = boxGeom(-8.0 + i * 1.05, 0, -3.35, -8.0 + i * 1.05 + 0.6, 0.012, -3.2); g.translate(0, groundY(-5.6, -3.3) + 0.058, 0); B.add('lineWhite', g); }
  // black cast bollards lining the pavements up Churchgate (a signature of the street in the drone footage)
  {
    const L = C.getLength();
    for (const side of [-1, 1]) for (let s = L * Cx(-138); s < L * Cx(-14); s += 3.4) {
      const t = s / L, p = C.getPointAt(t), tg = C.getTangentAt(t);
      const off = side * (CW + 0.35), x = p.x - tg.z * off, z = p.z + tg.x * off, gy = groundY(x, z) + 0.14;
      const g = new THREE.CylinderGeometry(0.075, 0.09, 0.95, 10); g.translate(x, gy + 0.475, z); B.add('timberBlack', g);
      const c = new THREE.SphereGeometry(0.085, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); c.translate(x, gy + 0.95, z); B.add('timberBlack', c);
      const r = new THREE.TorusGeometry(0.085, 0.012, 6, 14); r.rotateX(Math.PI / 2); r.translate(x, gy + 0.78, z); B.add('brassCtx', r);
    }
    // bollards where the pedestrianised Market Place begins: one row across each street that runs either side of the Market
    // Hall, closer to the hall, not across Churchgate in front of St Mary's (Charlie, 23 Nov: "the bollards aren't here...
    // this is pedestrianised, these two streets here")
    // and a third row closing the old cut-through between the buildings and the churchyard grass, south of the Market Place (Charlie,
    // 1 Dec: "these bollards here need to block this off"; the two rows above stay)
    for (const [cx, cz, dx, dz, hw] of [[-151.5, 0.7, -3, 1, 2.6], [-159, -18.4, 1, 0.03, 2.6], [-144.8, -23.0, 0, 1, 5.2]]) {
      const L2 = Math.hypot(dx, dz), tx = dx / L2, tz = dz / L2;
      for (let off = -hw + 0.4; off <= hw - 0.39; off += 1.4) {
        const x = cx - tz * off, z = cz + tx * off, gy = groundY(x, z);
        const g = new THREE.CylinderGeometry(0.075, 0.09, 0.95, 10); g.translate(x, gy + 0.475, z); B.add('timberBlack', g);
        const c = new THREE.SphereGeometry(0.085, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2); c.translate(x, gy + 0.95, z); B.add('timberBlack', c);
        const r = new THREE.TorusGeometry(0.085, 0.012, 6, 14); r.rotateX(Math.PI / 2); r.translate(x, gy + 0.78, z); B.add('brassCtx', r);
      } }
  }

  // ---------------- St Mary's Gate (completed, Hall & Co / Ollier Smurthwaite): L-shaped, 4 storeys, from the site plan
  // as built (and in the Charter House CGI): warm red brick, paired windows in cream frames, stone heads and a stone band at every floor
  // windows as Charter House's own: white frames, a stone sill and head, no cream box round each pair and no dark discs at
  // their corners (Charlie, 26 Nov: "these white box things... black corner pieces... not right... normal windows like
  // Charter House")
  const smg = { floors: 4, fh: 3.05, mat: 'cBrickSmg', bay: 3.35, winW: 2.3, winH: 1.85, sill: 0.65, parapet: 1.0, frame: 'cFrame', pair: true, surround: false, heads: 'stone', litChance: 0.38 };
  // on the 3% fall of Churchgate it steps down in three: each part's ground floor sits just above the pavement at its upper end
  // (Charlie, 6 Nov: the ground-floor windows were half underground), with a blue-brick plinth showing where the street falls away
  const SMGP = [[-29.7, -12.9], [-46.55, -29.7], [-63.4, -46.55]];
  const smgBase = (xa) => groundY(xa, 1.0) + 0.05;
  // the corner block (paired windows in stone surrounds, flat parapet) and, down Churchgate, the range in multi brick with white
  // sashes under brick arches, stone sills, front doors to the street, the arched way into the courtyard and a slate roof with rooflights
  const smgRange = { floors: 4, fh: 3.05, mat: 'cBrickSmgB', bay: 2.3, winW: 1.0, winH: 1.75, sill: 0.75, roof: 'pitched', riseK: 0.27, frame: 'cFrame', heads: 'smgArch', litChance: 0.3 };
  SMGP.forEach(([xb, xa], k) => block(B, M, { ...(k === 0 ? smg : smgRange), x0: xb, z0: 1.45, x1: xa, z1: 14.4, base: smgBase(xa), seed: 11 + k, skipFaces: [k > 0 ? 'E' : null, k < 2 ? 'W' : null].filter(Boolean) }));
  SMGP.slice(1).forEach(([xb, xa], k) => {
    const gy = smgBase(xa), L = xa - xb, bay = smgRange.bay, nb = Math.floor((L - 0.8) / bay), pad = (L - nb * bay) / 2, cx = (b) => xb + pad + bay * (b + 0.5);
    const doors = k === 0 ? [1, 4, nb - 2] : [1, 3, 6, nb - 2];
    for (const b of doors) {   // white front doors in place of the ground-floor sash, with a stone step
      const c = cx(b); B.add(M.smgDoor, boxGeom(c - 0.52, gy - 0.02, 1.38, c + 0.52, gy + 2.62, 1.47));
      B.add('stone', boxGeom(c - 0.65, gy - 0.25, 1.1, c + 0.65, gy + 0.02, 1.45));
    }
    if (k === 0) {   // the way into the courtyard: a full-height passage under the first floor, black railings
      const c = cx(nb - 4) - bay / 2, w = 2.6;
      B.add('timberBlack', boxGeom(c - w / 2, gy - 0.05, 1.5, c + w / 2, gy + 3.0, 1.58));
      { const ag = boxGeom(c - w / 2 - 0.12, gy + 3.0, 1.38, c + w / 2 + 0.12, gy + 3.3, 1.47); boxUV(ag); B.add('smgArch', ag); }
      for (let i = 0; i <= 12; i++) { const x = c - w / 2 + 0.1 + i * (w - 0.2) / 12; B.add('timberBlack', boxGeom(x - 0.02, gy, 1.3, x + 0.02, gy + 2.4, 1.34)); }
      B.add('timberBlack', boxGeom(c - w / 2, gy + 2.36, 1.28, c + w / 2, gy + 2.44, 1.36));
    }
    // rooflights on the Churchgate slope (the roof rises 0.42 of the depth to a ridge along the middle)
    const eh = gy + 4 * 3.05, zm = (1.45 + 14.4) / 2, rise = (14.4 - 1.45) * smgRange.riseK, ang = Math.atan2(rise, zm - 1.15);
    for (const f of [0.22, 0.5, 0.78]) {
      const x = xb + L * f, t = 0.55, z = 1.15 + (zm - 1.15) * t, y = eh + rise * t + 0.05;
      const g = new THREE.BoxGeometry(0.85, 0.06, 1.15); g.rotateX(-ang); g.translate(x, y, z); B.add('cGlass', g);
      const fr = new THREE.BoxGeometry(0.97, 0.05, 1.27); fr.rotateX(-ang); fr.translate(x, y - 0.02, z); B.add('timberBlack', fr);
    }
  });
  block(B, M, { ...smg, x0: -22.6, z0: 14.4, x1: -12.9, z1: 18.6, base: smgBase(-12.9), seed: 14, skipFaces: ['N'] });
  for (const [xb, xa] of SMGP) {   // blue engineering-brick plinth from the pavement up to the ground floor, and the step in the parapet closed
    const gyk = smgBase(xa), g0 = Math.min(groundY(xb, 1.0), groundY(xb, 14.4));
    const pl = boxGeom(xb - 0.02, g0 - 0.6, 1.38, xa + 0.02, gyk + 0.32, 1.47); boxUV(pl); B.add(M.smgPlinth, pl);
    const pl2 = boxGeom(xb - 0.02, g0 - 0.6, 14.38, xa + 0.02, gyk + 0.32, 14.47); boxUV(pl2); B.add(M.smgPlinth, pl2);
    if (xb > -60) { const nb = smgBase(xb), tp = xb > -30 ? 13.2 : 12.2; const st = boxGeom(xb - 0.02, nb + 12.2 - 0.1, 1.45, xb + 0.33, gyk + tp + 0.05, 14.4); boxUV(st); B.add(xb > -30 ? 'cBrickSmg' : 'cBrickSmgB', st); }
  }
  B.add(M.smgPlinth, (() => { const g = boxGeom(-12.98, groundY(-12.9, 18.6) - 0.6, 1.4, -12.88, smgBase(-12.9) + 0.32, 18.6); boxUV(g); return g; })());
  {
    // stone band at every floor + stone coping, as the photographs (each part at its own level)
    // the corner block has one stone string course, at first floor (the photographs); the range has none
    for (const [xb, xa] of SMGP.slice(0, 1)) for (let fl = 1; fl < 2; fl++) {
      const gy = smgBase(xa), bb = boxGeom(xb, gy + fl * 3.05 - 0.05, 1.33, xa + (xa > -13 ? 0.12 : 0), gy + fl * 3.05 + 0.15, 1.45); boxUV(bb, 1.2); B.add('stone', bb);
    }
    const gy = smgBase(-12.9);
    for (const [a, b, c, d] of [[-12.9, 1.33, -12.78, 18.6]]) {
      const bb = boxGeom(a, gy + 3.0, b, c, gy + 3.22, d); boxUV(bb, 1.2); B.add('stone', bb);
    }
  }
  // an older three-storey brick terrace with slate roof fills the gap up to the Market Place shops
  block(B, M, { x0: -107.4, z0: -1.4, x1: -75.6, z1: 11.5, floors: 3, fh: 3.25, mat: 'cBrickOld', bay: 3.1, winW: 1.05, winH: 1.7, roof: 'pitched', frame: 'cFrame', heads: 'stone', seed: 21, litChance: 0.25, gf: 'shop' });
  // (no chimney stacks on its ridge: from Churchgate they read as plain boxes on the roof; Charlie, 26 Nov: "get rid of those boxes")

  // ---------------- 50–56 Churchgate (south-east neighbours): shopfronts with decorative gables
  const neighbours = [[22.61, 29.9, 'tudor'], [29.9, 36.4, 'tudor']];
  neighbours.forEach(([a, b, style], i) => {
    const gy = Math.max(groundY(a, 0), groundY(b, 0)) + 0.1;
    block(B, M, { x0: a, z0: -0.15, x1: b, z1: 10.5, floors: 2, fh: 3.1, mat: 'cBrickOld', bay: 2.4, winW: 1.0, winH: 1.5, roof: 'pitched', gf: 'shop', frame: 'cFrame', base: gy, seed: 31 + i, litChance: 0.4, skipFaces: ['W'] });
    // front gable
    const eh = gy + 6.2, ap = gy + 9.6, m = (a + b) / 2;
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([a + 0.4, eh, -0.16, m, ap, -0.16, b - 0.4, eh, -0.16], 3)); tri.computeVertexNormals();
    if (style === 'tudor') {
      B.add('whiteRender', tri);
      for (const t of [0.25, 0.5, 0.75]) { const x = a + 0.4 + (b - a - 0.8) * t; const hh = (ap - eh) * (1 - Math.abs(t - 0.5) * 2); const g = boxGeom(x - 0.07, eh, -0.24, x + 0.07, eh + hh, -0.16); B.add('timberBlack', g); }
      const bar = boxGeom(a + 0.6, eh + 0.9, -0.24, b - 0.6, eh + 1.04, -0.16); B.add('timberBlack', bar);
    } else { boxUV(tri); B.add('cBrickOld', tri); }
    const s1 = new THREE.BufferGeometry();
    // wound to face up and out (Charlie, 16 Nov: from above they faced down, so only the black gable boards showed, like A-frames)
    s1.setAttribute('position', new THREE.Float32BufferAttribute([a + 0.3, eh, -0.5, m, ap, 5, m, ap, -0.5, a + 0.3, eh, -0.5, a + 0.3, eh, 5, m, ap, 5,
      m, ap, -0.5, b - 0.3, eh, 5, b - 0.3, eh, -0.5, m, ap, -0.5, m, ap, 5, b - 0.3, eh, 5,
      // and the undersides, seen from the pavement
      a + 0.3, eh, -0.5, m, ap, -0.5, m, ap, 5, a + 0.3, eh, -0.5, m, ap, 5, a + 0.3, eh, 5,
      m, ap, -0.5, b - 0.3, eh, -0.5, b - 0.3, eh, 5, m, ap, -0.5, b - 0.3, eh, 5, m, ap, 5], 3)); s1.computeVertexNormals(); boxUV(s1, 2.6); B.add('cSlate', s1);
    for (const [x1, y1] of [[a + 0.3, eh], [b - 0.3, eh]]) {
      const len = Math.hypot(m - x1, ap - y1); const g = new THREE.BoxGeometry(len, 0.22, 0.06);
      g.rotateZ(Math.atan2(ap - y1, m - x1)); g.translate((x1 + m) / 2, (y1 + ap) / 2, -0.58); B.add(style === 'tudor' ? 'timberBlack' : 'cFrame', g);
    }
    const fs = boxGeom(a + 0.2, gy + 2.85, -0.42, b - 0.2, gy + 3.4, -0.15); B.add('timberBlack', fs);
    // the backs (Charlie, 6 Nov: the rear of these buildings wasn't there), from the site plan (A839_P_200I): the second shop's
    // long two-storey rear wing under a slate roof with a chimney stack and a back door, the first one's single-storey back
    // extension, and paved yards behind brick walls with timber gates
    const oldDoor = (x0d, z0d, x1d, z1d, y) => { const dr = boxGeom(x0d, y, z0d, x1d, y + 2.1, z1d); B.add(M.doorGreen || (M.doorGreen = new THREE.MeshStandardMaterial({ color: '#2f4a3c', roughness: 0.5 })), dr); };
    if (i === 1) {
      const wx0 = 27.45, wx1 = 31.25, wz1 = 15.5;
      block(B, M, { x0: wx0, z0: 10.5, x1: wx1, z1: wz1, floors: 2, fh: 2.85, mat: 'cBrickOld', bay: 1.9, winW: 0.85, winH: 1.25, sill: 0.95, roof: 'pitched', ridgeAlongX: false, frame: 'cFrame', heads: 'stone', base: gy, seed: 47, litChance: 0.3, skipFaces: ['N'] });
      const ch = boxGeom(wx1 - 0.95, gy + 5.4, wz1 - 0.8, wx1 - 0.25, gy + 8.4, wz1 - 0.25); boxUV(ch); B.add('cBrickOld', ch);
      for (const dx of [-0.17, 0.17]) { const pot = new THREE.CylinderGeometry(0.1, 0.12, 0.42, 10); pot.translate(wx1 - 0.6 + dx, gy + 8.6, wz1 - 0.52); B.add('cFrameDark', pot); }
      oldDoor(wx1 - 0.02, 12.2, wx1 + 0.06, 13.1, gy); const st = boxGeom(wx1, gy - 0.3, 12.1, wx1 + 0.4, gy + 0.08, 13.2); boxUV(st, 1.2); B.add('stone', st);
    } else {
      block(B, M, { x0: 22.95, z0: 10.5, x1: 25.3, z1: 11.75, floors: 1, fh: 2.9, mat: 'cBrickOld', bay: 2.2, winW: 0.9, winH: 1.1, sill: 0.95, roof: 'flat', parapet: 0.3, frame: 'cFrame', base: gy, seed: 46, litChance: 0.2, skipFaces: ['N', 'W', 'E'] });
      oldDoor(25.28, 10.75, 25.36, 11.55, gy);
      const e = boxGeom(25.15, gy - 0.5, 10.5, 25.3, gy + 3.2, 11.75); boxUV(e); B.add('cBrickOld', e);
    }
  });
  { // the yards behind 50-56 Churchgate: paving, a brick wall along the back with a gate to each, the wall between them behind the wing
    const yz1 = 16.6, yg = Math.min(groundY(24, 13), groundY(36, 13));
    const pv = new THREE.PlaneGeometry(36.4 - 22.95, yz1 - 10.5, 10, 5); pv.rotateX(-Math.PI / 2); pv.translate((22.95 + 36.4) / 2, 0, (10.5 + yz1) / 2);
    { const pp = pv.attributes.position; for (let k = 0; k < pp.count; k++) pp.setY(k, groundY(pp.getX(k), pp.getZ(k)) + 0.06); } boxUV(pv, 2.4); B.add('paving', pv);
    const wall = (x0w, z0w, x1w, z1w) => { const w = boxGeom(x0w, yg - 0.5, z0w, x1w, yg + 1.8, z1w); boxUV(w); B.add('cBrickOld', w); const c = boxGeom(x0w - 0.03, yg + 1.8, z0w - 0.03, x1w + 0.03, yg + 1.88, z1w + 0.03); B.add('stone', c); };
    const gate = (gx) => B.add('timber', (() => { const g = boxGeom(gx - 0.5, yg + 0.05, yz1 - 0.04, gx + 0.5, yg + 1.7, yz1 + 0.04); boxUV(g, 1); return g; })());
    wall(22.95, yz1 - 0.12, 24.1, yz1 + 0.12); gate(24.6); wall(25.1, yz1 - 0.12, 32.6, yz1 + 0.12); gate(33.1); wall(33.6, yz1 - 0.12, 36.52, yz1 + 0.12);
    wall(29.78, 15.5, 30.02, yz1); wall(36.4, 13.25, 36.52, yz1);
    // a few pots by the back doors
    for (const [x, z] of [[31.75, 13.5], [31.75, 11.9], [25.75, 12.1]]) { const gy2 = groundY(x, z); B.add(M.potClay2 || (M.potClay2 = new THREE.MeshStandardMaterial({ color: '#b46a45', roughness: 0.85 })), new THREE.CylinderGeometry(0.22, 0.16, 0.42, 14).translate(x, gy2 + 0.27, z)); forest.add(x, z, { kind: 'shrub', h: 0.7, r: 0.3, y: gy2 + 0.44, seed: Math.floor(x * 31 + z * 7) }); }
  }

  // ---------------- behind the site: open, low-rise. The yard behind the building (no marked bays: block paving on the near
  // half, a planted grass verge along the back wall on the far half) and a lawn, looking across to the brewery
  {
    const flat = (pts, key, y, uv = 8) => {
      const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
      const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, groundY(p.getX(i), p.getZ(i)) + y); g.computeVertexNormals(); boxUV(g, uv); B.add(key, g);
    };
    // gridded so they follow the terrain (whose baked OSM ground cover marks this as a car park) instead of dipping under it
    const grid = (x0, z0, x1, z1, key, y, uv) => {
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.ceil((x1 - x0) / 0.8), Math.ceil((z1 - z0) / 0.8)); g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
      const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, groundY(p.getX(i), p.getZ(i)) + y); g.computeVertexNormals(); boxUV(g, uv); B.add(key, g);
    };
    // grass from x 14 on, and over the bare ground behind the courtyard wall, with no planter out in it (Charlie, 26 Nov round 8,
    // from the walkway: "this random pane of paving, just do this as all grass behind... get rid of that bench down there")
    grid(-2.6, 21.2, 14, 27.6, 'paving', 0.05, 2.4);   // right up to the back wall of the building (it stopped 0.3 m short, bare ground in the slot) grid(14, 21.6, 31, 27.75, 'grassCtx', 0.07, 4); grid(22.95, 16.75, 31.3, 21.6, 'grassCtx', 0.07, 4);
    grid(-2.6, 27.75, 31, 33.6, 'grassCtx', 0.07, 4);
    // a stone kerb between the paving and the verge
    // one piece that follows the slope of the ground, not 1.4 m blocks each at its own level (they read as a jagged, stepped line;
    // Charlie, 27 Nov round 12: "this line here is all jiggy... make this like one smooth piece")
    { const X = []; for (let x = -2.6; x < 14 - 1e-6; x += 0.4) X.push(x); X.push(14);
      const yt = X.map(x => groundY(x, 27.67) + 0.17), yb = X.map(x => groundY(x, 27.67) - 0.15), pos = [];
      const q = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      for (let i = 0; i + 1 < X.length; i++) { const x0 = X[i], x1 = X[i + 1];
        q([x0, yt[i], 27.6], [x0, yt[i], 27.75], [x1, yt[i + 1], 27.75], [x1, yt[i + 1], 27.6]);           // top
        q([x0, yb[i], 27.6], [x0, yt[i], 27.6], [x1, yt[i + 1], 27.6], [x1, yb[i + 1], 27.6]);             // paving side
        q([x1, yb[i + 1], 27.75], [x1, yt[i + 1], 27.75], [x0, yt[i], 27.75], [x0, yb[i], 27.75]); }      // verge side
      const n = X.length - 1;
      q([X[0], yb[0], 27.75], [X[0], yt[0], 27.75], [X[0], yt[0], 27.6], [X[0], yb[0], 27.6]);
      q([X[n], yb[n], 27.6], [X[n], yt[n], 27.6], [X[n], yt[n], 27.75], [X[n], yb[n], 27.75]);
      const k = new THREE.BufferGeometry(); k.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); k.computeVertexNormals(); boxUV(k, 1.2); B.add('stone', k); }
    // the verge: a clipped hedge along the back wall, birches, and clumps of shrubs and grasses through the grass
    for (let x = -2.0; x < 30.6; x += 1.15) forest.add(x, 33.05 + Math.sin(x * 1.7) * 0.08, { kind: 'hedge', h: 1.25, r: 0.6, seed: 1700 + Math.round(x * 7) });
    for (const [x, z, h] of [[1.5, 30.6, 7.5], [9.5, 31.2, 8.5], [17.5, 30.4, 7], [25.5, 31.0, 8]]) forest.add(x, z, { kind: 'birch', h, r: 2.8, seed: 1800 + x });
    for (let i = 0; i < 34; i++) {
      const x = -1.8 + ((i * 0.618) % 1) * 32.2, z = 28.4 + ((i * 0.377) % 1) * 3.9;
      forest.add(x, z, { kind: i % 3 ? 'shrub' : 'grass', h: 0.7 + (i % 4) * 0.18, r: 0.7 + (i % 3) * 0.2, seed: 1900 + i });
    }
    // on the paved half, a few low brick planters (stone copings) full of shrubs and grasses
    for (const x0 of [2.0, 10.0]) {
      const gy = groundY(x0 + 1.3, 24.6), x1 = x0 + 2.6, z0 = 23.9, z1 = 25.3;
      const w = boxGeom(x0, gy - 0.2, z0, x1, gy + 0.5, z1); boxUV(w); B.add('cBrickOld', w);
      const c = boxGeom(x0 - 0.05, gy + 0.5, z0 - 0.05, x1 + 0.05, gy + 0.56, z1 + 0.05); B.add('stone', c);
      for (let x = x0 + 0.35; x < x1 - 0.2; x += 0.62) forest.add(x, (z0 + z1) / 2 + Math.sin(x * 3) * 0.2, { kind: Math.sin(x * 5) > 0 ? 'shrub' : 'grass', h: 0.75, r: 0.55, y: gy + 0.5, seed: 2000 + Math.round(x * 10) });
    }
    // low brick boundary walls with stone copings
    // stepped down the slope in 2.4 m lengths, each on the ground under it (Charlie, 26 Nov: "this wall is just floating": one
    // level for the whole 34 m left its west end standing clear of the falling ground at the mouth of Apsley Street)
    for (const [x0, z0, x1, z1] of [[-2.6, 33.6, 31, 33.9], [31, 21.6, 31.3, 33.9]]) {
      const alongX = x1 - x0 > z1 - z0, L = alongX ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(L / 2.4));
      for (let i = 0; i < n; i++) {
        const a = i / n, b = (i + 1) / n, xa = alongX ? x0 + (x1 - x0) * a : x0, xb = alongX ? x0 + (x1 - x0) * b : x1, za = alongX ? z0 : z0 + (z1 - z0) * a, zb = alongX ? z1 : z0 + (z1 - z0) * b;
        const gy = groundY((xa + xb) / 2, (za + zb) / 2), lo = Math.min(groundY(xa, za), groundY(xb, zb), groundY(alongX ? xa : x0, alongX ? z0 : za), groundY(alongX ? xb : x1, alongX ? z1 : zb)) - 0.3;
        const w = boxGeom(xa, lo, za, xb, gy + 1.1, zb); boxUV(w); B.add('cBrickOld', w);
        const c = boxGeom(xa - (alongX && i ? 0 : 0.05), gy + 1.1, za - 0.05, xb + 0.05, gy + 1.18, zb + 0.05); B.add('stone', c);
      }
    }
    grid(31.3, 16.75, 44, 33.9, 'grassCtx', 0.07, 4);   // gridded, so the ground no longer shows through it in patches
    forest.add(39, 26, { h: 12, r: 5.5, kind: 'oak', seed: 81, density: 0.9 });
    for (const [x, z] of [[33, 19], [36, 31], [42.5, 21]]) forest.add(x, z, { kind: 'shrub', h: 1.6, r: 1.2, seed: 90 + x });
  }

  // ---------------- across Churchgate: the Churchgate car park (OpenStreetMap layout), part full of parked cars (Charlie's photos, 6 Nov)
  {
    const cp = [[-47, -13.6], [-1.6, -13.6], [-1.6, -38.5], [-45, -40.5]];
    { const NU = 46, NV = 26, P = [], UV = [], idx = [];   // a grid over the quad, so the surface follows the ground between its corners
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const u = i / NU, v = j / NV, a0 = cp[0], a1 = cp[1], a2 = cp[2], a3 = cp[3];
        const x = (a0[0] * (1 - u) + a1[0] * u) * (1 - v) + (a3[0] * (1 - u) + a2[0] * u) * v, z = (a0[1] * (1 - u) + a1[1] * u) * (1 - v) + (a3[1] * (1 - u) + a2[1] * u) * v;
        P.push(x, groundY(x, z) + 0.05, z); UV.push(x / 8, z / 8); }
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b2 = a + 1, c = a + NU + 1, d = c + 1; idx.push(a, b2, c, b2, d, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(idx); g.computeVertexNormals();
      if (g.attributes.normal.getY(NU + 3) < 0) { g.setIndex(idx.map((v, k) => idx[k - (k % 3) + [0, 2, 1][k % 3]])); g.computeVertexNormals(); }
      B.add('asphalt', g); }
    // bay lines: one continuous painted strip each, draped on the tarmac every 30 cm, flat (no box sides to cast a shadow).
    // They used to be 0.8 m boxes each set at its own height, which read as jagged dots (Charlie, 25 Nov)
    for (const [za, zb] of [[-21.9, -26.7], [-26.9, -31.7], [-35.0, -39.8]]) for (let x = -43.5; x < -3; x += 2.5) {
      const n = Math.ceil((za - zb) / 0.3), pos = [], ix = [];
      for (let i = 0; i <= n; i++) { const z = zb + (za - zb) * i / n; for (const xx of [x, x + 0.1]) pos.push(xx, groundY(xx, z) + 0.056, z); if (i < n) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setIndex(ix); lg.computeVertexNormals();
      if (lg.attributes.normal.getY(0) < 0) { lg.setIndex(ix.map((v, k) => ix[k - (k % 3) + [0, 2, 1][k % 3]])); lg.computeVertexNormals(); }
      B.add('lineWhite', lg);
    }
    // parked cars, nose in or tail in, about two bays in five taken (Charlie, 15 Nov: fewer cars in the car parks)
    { const cars = [], R = rng(616);
      for (const [za, zb, nose] of [[-21.9, -26.7, 1], [-26.9, -31.7, -1], [-35.0, -39.8, 1]]) for (let x = -43.5; x < -5.5; x += 2.5) {
        if (R() > 0.4) continue;
        const flip = R() < 0.75 ? nose : -nose, cx = x + 1.25 + (R() - 0.5) * 0.25, cz = (za + zb) / 2 + (R() - 0.5) * 0.3;
        const col = R(); cars.push([cx, cz, (flip > 0 ? -Math.PI / 2 : Math.PI / 2) + (R() - 0.5) * 0.06, col < 0.22 ? 4 : col < 0.4 ? 3 : col < 0.56 ? 1 : col < 0.68 ? 0 : col < 0.76 ? 2 : col < 0.86 ? 7 : col < 0.93 ? 5 : 6]);
      }
      group.userData.cars = cars;
    }
    // the drive in: tarmac from the back of the pavement (z -12.5, pavement height) down to the car park (z -13.6), so the
    // pavement's back edge is not an open slab edge over a gap at the entrance (Charlie, 23 Nov: "corners of the pavement")
    { const NU = 14, NV = 5, P = [], UV = [], idx = [], xa = -7.2, xb = -1.6, za = -12.45, zb = -13.65;
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const x = xa + (xb - xa) * i / NU, v = j / NV, z = za + (zb - za) * v; P.push(x, groundY(x, z) + 0.139 * (1 - v) + 0.05 * v, z); UV.push(x / 8, z / 8); }
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i, b2 = a + 1, c = a + NU + 1, d = c + 1; idx.push(a, c, b2, b2, c, d); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(idx); g.computeVertexNormals();
      if (g.attributes.normal.getY(0) < 0) { g.setIndex(idx.map((v, k) => idx[k - (k % 3) + [0, 2, 1][k % 3]])); g.computeVertexNormals(); }
      B.add('asphalt', g); }
    // the entrance off Churchgate: a yellow-and-black height barrier
    { const x0 = -6.6, x1 = -2.2, z = -14.6, g0 = groundY(-4.4, z);
      const bars = document.createElement('canvas'); bars.width = 256; bars.height = 16; { const c = bars.getContext('2d'); for (let i = 0; i < 16; i++) { c.fillStyle = i % 2 ? '#141414' : '#e3b416'; c.beginPath(); c.moveTo(i * 16, 16); c.lineTo(i * 16 + 8, 0); c.lineTo(i * 16 + 24, 0); c.lineTo(i * 16 + 16, 16); c.fill(); } }
      const bt = new THREE.CanvasTexture(bars); bt.colorSpace = THREE.SRGBColorSpace; bt.wrapS = THREE.RepeatWrapping;
      const yel = new THREE.MeshStandardMaterial({ color: '#e3b416', roughness: 0.45, metalness: 0.2 });
      for (const x of [x0, x1]) { const pc = new THREE.CylinderGeometry(0.055, 0.06, 2.3, 14); pc.translate(x, g0 + 1.15, z); B.add(yel, pc); }   // slim round posts (Charlie, 25 Nov: "too thick")
      const beam = boxGeom(x0 - 0.06, g0 + 2.18, z - 0.04, x1 + 0.06, g0 + 2.3, z + 0.04); const uv = beam.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 4); B.add(new THREE.MeshStandardMaterial({ map: bt, roughness: 0.5 }), beam);
      // the blue P sign and the pay and display box are gone: they read as toy blocks up close (Charlie, 25 Nov)
    }
    // tall lighting columns down the middle aisle
    for (const [x, z] of [[-38, -33.3], [-24, -33.3], [-10, -33.3]]) { const g0 = groundY(x, z), col = new THREE.MeshStandardMaterial({ color: '#7d8287', roughness: 0.45, metalness: 0.6 });
      const pc = new THREE.CylinderGeometry(0.07, 0.11, 8, 10); pc.translate(x, g0 + 4, z); B.add(col, pc);
      for (const sx of [1, -1]) { B.add(col, boxGeom(Math.min(x, x + sx * 0.9), g0 + 7.85, z - 0.04, Math.max(x, x + sx * 0.9), g0 + 7.93, z + 0.04)); B.add(col, boxGeom(Math.min(x + sx * 0.6, x + sx * 1.25), g0 + 7.78, z - 0.15, Math.max(x + sx * 0.6, x + sx * 1.25), g0 + 7.9, z + 0.15)); } }   // twin arms: every column reads the same way round (Charlie, 25 Nov: "facing random ways")
    // the hedge stands in a soil verge level with the back of the pavement, edged by a kerb on the car park side, so there is
    // no open slab edge, lip or shadow between the pavement and the hedge (Charlie, 25 Nov)
    for (const [xa, xb] of [[-47, -7.2]]) {
      gridFlat(xa, xb, -12.5, -13.62, M.soilVerge || (M.soilVerge = new THREE.MeshStandardMaterial({ color: '#3b3127', roughness: 0.95 })), 0.13);
      const pos = [], ix = [], N = Math.ceil((xb - xa) / 0.5);
      for (let i = 0; i <= N; i++) { const x = xa + (xb - xa) * i / N, gy = groundY(x, -13.62); pos.push(x, gy, -13.62, x, gy + 0.14, -13.62); if (i < N) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3, a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const kg = new THREE.BufferGeometry(); kg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); kg.setIndex(ix); kg.computeVertexNormals(); B.add('kerb', kg);
    }
    // clipped hedge (open at the entrance) and a line of street trees between the pavement and the car park
    for (let x = -46; x < -7.4; x += 1.2) forest.add(x, -13.06, { kind: 'hedge', h: 1.0, r: 0.5, seed: 900 + x * 7 });   // straight, centred on its verge (was a wavy line over the car park kerb)
    for (const [x, h] of [[-43, 11], [-34, 12.5], [-25, 10.5]]) forest.add(x, -15.4, { h, r: 3.8, kind: 'sycamore', seed: 3000 + x, density: 0.85 });

    // the new play park, in the manner of Mayfield Park (Charlie's references, 6 Nov): tall tapering octagonal towers of pale
    // steel flat bars on dark lower cages, linked by grated bridges with mesh sides, open stainless trough slides and tube
    // slides (one spiralling round a tower), on terracotta bonded rubber crumb with planted islands, logs and boulders, a long
    // sinuous concrete seat, flush trampolines, an inclusive roundabout and a red-arched basket swing, inside black railings
    const PX0 = 1, PX1 = 34, PZ0 = -14.6, PZ1 = -44;
    const flat = (pts, k, lift, tile = 3) => { const sh = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); const g0 = new THREE.ShapeGeometry(sh, 24); g0.rotateX(-Math.PI / 2); const g = fineFlat(g0); const q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, groundY(q.getX(i), q.getZ(i)) + lift); g.computeVertexNormals(); boxUV(g, tile); B.add(k, g); };
    gridFlat(-1.6, 40, -12.5, -14.5, 'paving', 0.14, 2.4);   // flush with the Churchgate pavement and butting it, not a second layer over it (Charlie, 25 Nov: "two layers on top of each other ... a lip")
    { const pos = [], ix = [], N = 10;   // a kerb face down its west edge, beside the drive in and the car park
      for (let i = 0; i <= N; i++) { const z = -12.45 + (-14.5 + 12.45) * i / N, gy = groundY(-1.6, z); pos.push(-1.6, gy, z, -1.6, gy + 0.14, z);
        if (i < N) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3, a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); B.add('kerb', g); }   // the pavement widened right up to the railings (just above the street's own pavement, so the two never flicker)
    const disc = (cx, cz, r, k, lift = 0.06, seg = 48) => { const c = new THREE.CircleGeometry(r, seg); c.rotateX(-Math.PI / 2); c.translate(cx, groundY(cx, cz) + lift, cz); B.add(k, c); };
    const PR = rng(4242);
    const crumbTex = (() => {
      const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
      x.fillStyle = '#93583a'; x.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 52000; i++) { const v = PR(); x.fillStyle = v < 0.42 ? `rgba(70,36,22,${0.3 + PR() * 0.35})` : v < 0.86 ? `rgba(190,122,80,${0.25 + PR() * 0.35})` : `rgba(28,22,18,${0.35 + PR() * 0.3})`; x.fillRect(PR() * 512, PR() * 512, 1 + PR() * 2.4, 1 + PR() * 2.4); }
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
    })();
    const crumb = new THREE.MeshStandardMaterial({ map: crumbTex, roughness: 0.96 });
    const pale = new THREE.MeshStandardMaterial({ color: '#bfb8aa', roughness: 0.42, metalness: 0.6, envMapIntensity: 1.0 });   // champagne-anodised flat bar
    const dark = new THREE.MeshStandardMaterial({ color: '#26282a', roughness: 0.5, metalness: 0.35 });
    const steel = new THREE.MeshStandardMaterial({ color: '#e6e7e8', roughness: 0.32, metalness: 0.85, envMapIntensity: 0.95, side: THREE.DoubleSide });   // brushed stainless: silver, not sky-blue
    const grate = new THREE.MeshStandardMaterial({ color: '#5a5c5e', roughness: 0.7, metalness: 0.3 });
    const concrete = new THREE.MeshStandardMaterial({ color: '#cbc6be', roughness: 0.88 });
    const red = new THREE.MeshStandardMaterial({ color: '#a72a24', roughness: 0.38, metalness: 0.3 });
    const blackRub = new THREE.MeshStandardMaterial({ color: '#141516', roughness: 0.85 });
    const boulder = new THREE.MeshStandardMaterial({ color: '#8d867b', roughness: 0.9 });   // gritstone
    const UP = new THREE.Vector3(0, 1, 0), V = (x, y, z) => new THREE.Vector3(x, y, z);
    // a straight member from a to b; th turns its section so flat bars lie along a tower face
    const bar = (a, b, w, d, key, th = null) => {
      const dir = new THREE.Vector3().subVectors(b, a), L = dir.length(); if (L < 1e-3) return;
      const g = new THREE.BoxGeometry(w, L, d); if (th != null) g.rotateY(th);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); B.add(key, g);
    };
    const tube = (a, b, r, key, seg = 8) => {
      const dir = new THREE.Vector3().subVectors(b, a), L = dir.length(); const g = new THREE.CylinderGeometry(r, r, L, seg);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); B.add(key, g);
    };
    // sweep a closed cross-section (across, up) along a curve, keeping "up" upright (slides, the concrete seat)
    const sweep = (curve, prof, n, key) => {
      const P = [], idx = [], m = prof.length;
      for (let i = 0; i <= n; i++) {
        const t = i / n, p = curve.getPointAt(t), tg = curve.getTangentAt(t);
        const side = new THREE.Vector3().crossVectors(tg, UP).normalize(), nrm = new THREE.Vector3().crossVectors(side, tg).normalize();
        for (const [sx, sy] of prof) P.push(p.x + side.x * sx + nrm.x * sy, p.y + side.y * sx + nrm.y * sy, p.z + side.z * sx + nrm.z * sy);
      }
      for (let i = 0; i < n; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b2 = a + 1, c = a + m, d = c + 1; idx.push(a, c, b2, b2, c, d); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(idx); g.computeVertexNormals(); B.add(key, g);
    };
    // the surfacing: a soft-cornered sweep of rubber crumb over most of the enclosure, grass round the edges
    {
      const pts = []; const cx = (PX0 + PX1) / 2, cz = (PZ0 + PZ1) / 2, ax = (PX1 - PX0) / 2 - 0.9, az = (PZ0 - PZ1) / 2 - 0.9;
      for (let i = 0; i < 96; i++) { const a = i / 96 * Math.PI * 2, c = Math.cos(a), s2 = Math.sin(a); const e = 6, k = Math.pow(Math.pow(Math.abs(c), e) + Math.pow(Math.abs(s2), e), -1 / e); const w = 1 - 0.035 * (Math.sin(a * 3 + 1) + Math.sin(a * 5 + 2)); pts.push([cx + ax * c * k * w, cz + az * s2 * k * w]); }
      // a fan of rings from the middle out to the edge, so the surface follows the ground between its edges (a plain
      // shape triangulates into long slivers that the terrain pokes through)
      const NR = 18, P = [], UV = [], idx = [], np = pts.length;
      for (let j = 0; j <= NR; j++) for (let i = 0; i < np; i++) { const f = j / NR, x = cx + (pts[i][0] - cx) * f, z = cz + (pts[i][1] - cz) * f; P.push(x, groundY(x, z) + 0.055, z); UV.push(x / 1.6, z / 1.6); }
      for (let j = 0; j < NR; j++) for (let i = 0; i < np; i++) { const a = j * np + i, b2 = j * np + (i + 1) % np, c = a + np, d = b2 + np; idx.push(a, c, b2, b2, c, d); }
      const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); sg.setIndex(idx); sg.computeVertexNormals();
      if (sg.attributes.normal.getY(np * 2) < 0) sg.setIndex(idx.map((v, k) => idx[k - (k % 3) + [0, 2, 1][k % 3]]));
      sg.computeVertexNormals(); B.add(crumb, sg);
    }
    // planted islands (meadow grasses and shrubs) and the logs and boulders between them
    const island = (cx, cz, r, seed) => {
      const pts = []; for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, rr = r * (0.85 + 0.25 * Math.sin(a * 2 + seed) + 0.1 * Math.sin(a * 5 + seed * 2)); pts.push([cx + Math.cos(a) * rr * 1.25, cz + Math.sin(a) * rr]); }
      flat(pts, 'grassCtx', 0.09, 4);
      const R2 = rng(seed * 97); for (let i = 0; i < Math.round(r * r * 2.2); i++) { const a = R2() * Math.PI * 2, d = Math.sqrt(R2()) * r * 0.8; forest.add(cx + Math.cos(a) * d * 1.2, cz + Math.sin(a) * d, { kind: R2() < 0.55 ? 'grass' : 'shrub', h: 0.5 + R2() * 0.6, r: 0.5, seed: seed * 31 + i, y: groundY(cx, cz) + 0.05 }); }
    };
    island(20.5, -18.3, 2.3, 3); island(6.6, -33.6, 2.0, 5); island(21.6, -32.4, 1.7, 7); island(31.2, -31.5, 1.5, 9); island(16.5, -42.6, 1.2, 11);
    for (const [x, z, L, a] of [[11.2, -17.4, 2.4, 0.1], [8.6, -30.6, 2.0, 1.2], [28.4, -42.2, 2.2, -0.3]]) { const g = new THREE.CylinderGeometry(0.27, 0.3, L, 14); g.rotateZ(Math.PI / 2); g.rotateY(a); g.translate(x, groundY(x, z) + 0.31, z); B.add('timber', g); }
    for (const [x, z, r] of [[19.0, -19.6, 0.55], [22.4, -17.6, 0.4], [5.6, -35.0, 0.5], [7.8, -32.6, 0.32], [22.8, -33.6, 0.45], [32.2, -30.6, 0.38]]) {
      const ico = new THREE.IcosahedronGeometry(r, 2); ico.deleteAttribute('normal'); ico.deleteAttribute('uv'); const g = mergeVertices(ico); const q = g.attributes.position; const R3 = rng(Math.floor(x * 100 - z * 7));
      const ph = [R3() * 6, R3() * 6, R3() * 6];
      for (let i = 0; i < q.count; i++) { const vx = q.getX(i), vy = q.getY(i), vz = q.getZ(i), f = 0.86 + 0.12 * Math.sin(vx * 5 + ph[0]) * Math.sin(vz * 4 + ph[1]) + 0.06 * Math.sin(vy * 7 + ph[2]); q.setXYZ(i, vx * f * 1.3, vy * f * 0.72, vz * f); }
      g.computeVertexNormals(); g.translate(x, groundY(x, z) + r * 0.4, z); B.add(boulder, g);
    }
    // black railings round the enclosure, with a gap for the gate off Churchgate
    const railLine = (x0, z0, x1, z1) => {
      const len = Math.hypot(x1 - x0, z1 - z0), n = Math.floor(len / 0.12);
      for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; const g = boxGeom(x - 0.011, 0, z - 0.011, x + 0.011, 1.2, z + 0.011); g.translate(0, groundY(x, z), 0); B.add('timberBlack', g); }
      // rails panel by panel, each sheared to the ground under it, so they run with Churchgate's climb instead of floating
      const np = Math.max(1, Math.ceil(len / 2.4));
      for (let s = 0; s < np; s++) {
        const ax = x0 + (x1 - x0) * s / np, az = z0 + (z1 - z0) * s / np, bx = x0 + (x1 - x0) * (s + 1) / np, bz = z0 + (z1 - z0) * (s + 1) / np;
        for (const hh of [0.1, 1.08]) { const g = boxGeom(Math.min(ax, bx) - 0.02, hh, Math.min(az, bz) - 0.02, Math.max(ax, bx) + 0.02, hh + 0.05, Math.max(az, bz) + 0.02); const q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, q.getY(i) + groundY(q.getX(i), q.getZ(i))); B.add('timberBlack', g); }
      }
      for (let i = 0; i <= Math.floor(len / 2.4); i++) { const f = Math.min(1, i * 2.4 / len), x = x0 + (x1 - x0) * f, z = z0 + (z1 - z0) * f; const g = boxGeom(x - 0.035, 0, z - 0.035, x + 0.035, 1.28, z + 0.035); g.translate(0, groundY(x, z), 0); B.add('timberBlack', g); }
    };
    railLine(PX0, PZ0, 12, PZ0); railLine(14, PZ0, PX1, PZ0); railLine(PX1, PZ0, PX1, PZ1); railLine(PX0, PZ1, PX1, PZ1); railLine(PX0, PZ0, PX0, PZ1);
    // the towers: octagons of flat bars tapering upwards, a dark cage round the bottom, decks inside, open tops with spokes
    const towers = [];
    const tower = (cx, cz, H, r0, r1, skirt, decks) => {
      const g0 = groundY(cx, cz), N = 8, rad = (y) => r0 + (r1 - r0) * (y / H);
      const vtx = (k, y) => { const a = (k + 0.5) * Math.PI * 2 / N, r = rad(y); return V(cx + Math.cos(a) * r, g0 + y, cz + Math.sin(a) * r); };
      for (let k = 0; k < N; k++) {
        const A0 = vtx(k, 0), B0 = vtx(k + 1, 0), A1 = vtx(k, H), B1 = vtx(k + 1, H);
        const tg = new THREE.Vector3().subVectors(B0, A0).normalize(), th = Math.atan2(-tg.z, tg.x), nb = Math.max(6, Math.round(A0.distanceTo(B0) / 0.15));
        for (let i = 0; i < nb; i++) {
          const f = i / nb, p0 = A0.clone().lerp(B0, f), p1 = A1.clone().lerp(B1, f), ps = p0.clone().lerp(p1, skirt / H), corner = i === 0;
          bar(p0, ps, corner ? 0.1 : 0.05, corner ? 0.1 : 0.016, corner ? dark : dark, th);
          bar(ps, p1, corner ? 0.1 : 0.06, corner ? 0.1 : 0.016, pale, th);
        }
        for (let y = 0.2; y < H; y += 1.3) bar(vtx(k, y), vtx(k + 1, y), 0.045, 0.045, y < skirt ? dark : pale);
        bar(vtx(k, H), vtx(k + 1, H), 0.08, 0.08, pale);
        bar(V(cx, g0 + H, cz), vtx(k, H), 0.05, 0.05, pale);     // spokes over the open top
      }
      for (const y of decks) { const d = new THREE.CylinderGeometry(rad(y) * 0.94, rad(y) * 0.94, 0.07, 8); d.rotateY(Math.PI / 8); d.translate(cx, g0 + y, cz); B.add(grate, d); }
      const T = { cx, cz, g0, H, rad }; towers.push(T); return T;
    };
    const T0 = tower(16, -29, 9.6, 1.95, 1.25, 2.8, [4.0, 6.2]);
    const T1 = tower(25.6, -23.6, 8.2, 1.6, 1.05, 2.6, [4.0, 6.0]);
    const T2 = tower(10.8, -38.2, 8.6, 1.6, 1.05, 2.6, [4.0]);
    const T3 = tower(26.6, -36.6, 7.6, 1.5, 1.0, 2.5, [4.0, 6.0]);
    // grated bridges with mesh sides between the towers, on splayed legs where the span is long
    const bridge = (A, Bt, hb) => {
      const dx = Bt.cx - A.cx, dz = Bt.cz - A.cz, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, sx = -uz, sz = ux;
      const s0 = A.rad(hb) * 0.92, s1 = L - Bt.rad(hb) * 0.92, y = (A.g0 + Bt.g0) / 2 + hb, P = (s, o, yy = y) => V(A.cx + ux * s + sx * o, yy, A.cz + uz * s + sz * o);
      const deck = new THREE.BoxGeometry(s1 - s0, 0.08, 1.1); deck.rotateY(Math.atan2(-uz, ux)); const m = P((s0 + s1) / 2, 0); deck.translate(m.x, m.y, m.z); B.add(grate, deck);
      for (const o of [-0.57, 0.57]) {
        bar(P(s0, o, y + 1.1), P(s1, o, y + 1.1), 0.06, 0.06, pale); bar(P(s0, o, y + 0.08), P(s1, o, y + 0.08), 0.05, 0.05, pale);
        for (let s = s0; s <= s1 + 1e-3; s += (s1 - s0) / Math.round((s1 - s0) / 1.2)) bar(P(s, o, y), P(s, o, y + 1.1), 0.06, 0.06, pale);
        for (let s = s0 + 0.1; s < s1; s += 0.1) bar(P(s, o, y + 0.1), P(s, o, y + 1.08), 0.012, 0.012, dark);
      }
      if (s1 - s0 > 7) for (const f of [0.38, 0.62]) { const s = s0 + (s1 - s0) * f; for (const o of [-1, 1]) { const top = P(s, o * 0.5, y - 0.05), foot = P(s, o * 1.9, 0); foot.y = groundY(foot.x, foot.z); tube(top, foot, 0.065, pale, 10); } bar(P(s, -0.5, y - 0.05), P(s, 0.5, y - 0.05), 0.07, 0.07, pale); }
    };
    bridge(T0, T1, 4.0); bridge(T0, T2, 4.0); bridge(T1, T3, 4.0);
    // splayed legs under a slide wherever it runs high
    const legs = (curve, every = 3.2) => {
      const L = curve.getLength();
      for (let s = every * 0.7; s < L - 1; s += every) { const t = s / L, p = curve.getPointAt(t), tg = curve.getTangentAt(t), side = new THREE.Vector3().crossVectors(tg, UP).normalize(); const gy = groundY(p.x, p.z); if (p.y - gy < 1.1) continue;
        for (const o of [-1, 1]) { const top = V(p.x + side.x * o * 0.35, p.y - 0.12, p.z + side.z * o * 0.35), foot = V(p.x + side.x * o * 1.1, 0, p.z + side.z * o * 1.1); foot.y = groundY(foot.x, foot.z); tube(top, foot, 0.05, pale, 8); } }
    };
    // open stainless trough slides (a U with a rolled-over lip) and closed tube slides
    const TROUGH = [[-0.46, 0.42], [-0.45, 0.07], [-0.37, 0], [0.37, 0], [0.45, 0.07], [0.46, 0.42], [0.53, 0.44], [0.52, 0.04], [0.4, -0.06], [-0.4, -0.06], [-0.52, 0.04], [-0.53, 0.44], [-0.46, 0.42]];
    const trough = (pts) => { const c = new THREE.CatmullRomCurve3(pts); sweep(c, TROUGH, Math.max(30, Math.round(c.getLength() * 4)), steel); legs(c); };
    const tubeSlide = (pts, n = 120) => { const c = new THREE.CatmullRomCurve3(pts); const g = new THREE.TubeGeometry(c, n, 0.44, 22, false); B.add(steel, g); legs(c, 2.8); return c; };
    const gy = (x, z) => groundY(x, z);
    trough([V(14.3, gy(16, -29) + 6.2, -28.9), V(11.0, gy(11, -28.4) + 4.0, -28.4), V(7.8, gy(8, -27.9) + 1.5, -27.9), V(6.3, gy(6.3, -27.7) + 0.55, -27.7), V(5.0, gy(5, -27.6) + 0.42, -27.6)]);
    trough([V(16.1, gy(16, -29) + 4.0, -27.1), V(15.9, gy(16, -24) + 2.4, -24.0), V(15.7, gy(15.7, -21) + 0.75, -21.0), V(15.6, gy(15.6, -19.6) + 0.42, -19.6)]);
    trough([V(9.5, gy(10.8, -38.2) + 4.0, -39.0), V(7.6, gy(7.6, -40.2) + 2.0, -40.2), V(6.2, gy(6.2, -41.1) + 0.6, -41.1), V(5.1, gy(5.1, -41.8) + 0.42, -41.8)]);
    tubeSlide([V(27.0, gy(25.6, -23.6) + 6.0, -23.9), V(29.0, gy(29, -24.6) + 4.6, -24.6), V(30.6, gy(30.6, -23.2) + 3.0, -23.2), V(31.2, gy(31.2, -21.3) + 1.6, -21.3), V(32.0, gy(32, -19.6) + 0.75, -19.6), V(32.4, gy(32.4, -18.4) + 0.55, -18.4)]);
    {   // the spiral round the fourth tower, out to the south
      const pts = [], R = T3.rad(3) + 1.0, h0 = 6.0, h1 = 0.8, turns = 450;
      for (let d = 0; d <= turns; d += 15) { const a = (90 + d) * Math.PI / 180; pts.push(V(T3.cx + Math.cos(a) * R, T3.g0 + h0 - (h0 - h1) * d / turns, T3.cz + Math.sin(a) * R)); }
      const e = pts[pts.length - 1]; pts.push(V(e.x, T3.g0 + 0.6, e.z - 1.5), V(e.x, T3.g0 + 0.55, e.z - 2.8));
      tubeSlide(pts, 220);
    }
    // each slide starts from a short grated landing off its tower's deck, with mesh sides, so it is reached from the tower (Charlie,
    // 1 Dec: "that slide is just floating with no access, this needs to be connected to this piece of the playground"); the slide
    // tops stood a little way off the towers and the spiral a metre out in the air
    const landing = (T, deck, sx, sz) => {
      const dx = sx - T.cx, dz = sz - T.cz, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, px = -uz, pz = ux, y = T.g0 + deck;
      const s0 = T.rad(deck) * 0.9, s1 = L + 0.3, P = (s, o, yy = y) => V(T.cx + ux * s + px * o, yy, T.cz + uz * s + pz * o);
      const d = new THREE.BoxGeometry(s1 - s0, 0.08, 1.1); d.rotateY(Math.atan2(-uz, ux)); const m = P((s0 + s1) / 2, 0, y - 0.05); d.translate(m.x, m.y, m.z); B.add(grate, d);
      for (const o of [-0.57, 0.57]) {
        bar(P(s0, o, y + 1.0), P(s1 - 0.35, o, y + 1.0), 0.06, 0.06, pale); bar(P(s1 - 0.35, o, y + 1.0), P(s1 - 0.35, o, y), 0.06, 0.06, pale);
        for (let s = s0 + 0.1; s < s1 - 0.4; s += 0.1) bar(P(s, o, y + 0.02), P(s, o, y + 0.98), 0.012, 0.012, dark);
        const foot = P(s1 - 0.35, o * 1.6, 0); foot.y = groundY(foot.x, foot.z); tube(P(s1 - 0.35, o * 0.5, y - 0.08), foot, 0.06, pale, 10);   // a leg under it
      }
    };
    landing(T0, 6.2, 14.3, -28.9); landing(T0, 4.0, 16.1, -27.1); landing(T2, 4.0, 9.5, -39.0); landing(T1, 6.0, 27.0, -23.9);
    { const R = T3.rad(3) + 1.0; landing(T3, 6.0, T3.cx + Math.cos(Math.PI / 2) * R, T3.cz + Math.sin(Math.PI / 2) * R); }
    // the long sinuous concrete seat down the west side
    sweep(new THREE.CatmullRomCurve3([[2.7, -16.6], [3.5, -21.5], [2.9, -26.5], [3.6, -31.5], [2.8, -36.5], [3.4, -41.2]].map(([x, z]) => V(x, groundY(x, z) + 0.05, z))), [[-0.32, 0], [0.32, 0], [0.32, 0.46], [-0.32, 0.46], [-0.32, 0]], 140, concrete);
    // flush trampolines, the inclusive roundabout, the basket swing on its red arch
    for (const [x, z] of [[8.6, -19.6], [10.4, -21.2], [8.4, -22.9]]) { disc(x, z, 0.78, blackRub, 0.065, 40); const r = new THREE.TorusGeometry(0.84, 0.05, 6, 40); r.rotateX(Math.PI / 2); r.scale(1, 0.3, 1); r.translate(x, groundY(x, z) + 0.066, z); B.add(grate, r); }
    { const x = 30.4, z = -28.2, g0 = groundY(x, z); disc(x, z, 1.45, concrete, 0.07, 48); for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.4; disc(x + Math.cos(a) * 0.85, z + Math.sin(a) * 0.85, 0.22, blackRub, 0.075, 24); } tube(V(x, g0, z), V(x, g0 + 0.85, z), 0.05, dark, 10); const hr = new THREE.TorusGeometry(0.3, 0.025, 6, 24); hr.rotateX(Math.PI / 2); hr.translate(x, g0 + 0.85, z); B.add(dark, hr); }
    { const x = 13.0, z = -42.4, g0 = groundY(x, z), arch = new THREE.CatmullRomCurve3([V(x - 2.3, g0, z), V(x - 2.15, g0 + 1.6, z), V(x - 1.3, g0 + 2.6, z), V(x, g0 + 2.9, z), V(x + 1.3, g0 + 2.6, z), V(x + 2.15, g0 + 1.6, z), V(x + 2.3, g0, z)]);
      B.add(red, new THREE.TubeGeometry(arch, 60, 0.075, 12, false));
      const ring = new THREE.TorusGeometry(0.56, 0.05, 8, 32); ring.rotateX(Math.PI / 2); ring.translate(x, g0 + 0.55, z); B.add(blackRub, ring); disc(x, z, 0.52, dark, 0.53, 32);
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; tube(V(x + Math.cos(a) * 0.5, g0 + 0.58, z + Math.sin(a) * 0.5), V(x, g0 + 2.82, z), 0.012, dark, 4); } }
    // a few timber benches with black steel frames by the gate
    for (const [x, z] of [[4.4, -16.0], [24.0, -16.0]]) { const g0 = groundY(x, z); for (let i = 0; i < 4; i++) B.add('timber', boxGeom(x - 0.9, g0 + 0.42, z - 0.22 + i * 0.12, x + 0.9, g0 + 0.46, z - 0.13 + i * 0.12)); for (const d of [-0.75, 0.75]) B.add('timberBlack', boxGeom(x + d - 0.03, g0, z - 0.24, x + d + 0.03, g0 + 0.42, z + 0.24)); }
    for (const [x, z, h] of [[32, -16.5, 7], [9.0, -43.0, 7.5], [33.0, -42.6, 6.5]]) forest.add(x, z, { kind: 'birch', h, r: 2.6, y: groundY(x, z), seed: Math.floor(x * 13 + z) });
    // grass around the play park
    const gr = new THREE.Shape([[-1.2, -13.6], [36, -13.6], [36, -48], [-1.2, -48]].map(([x, z]) => new THREE.Vector2(x, -z)));
    const gg0 = new THREE.ShapeGeometry(gr); gg0.rotateX(-Math.PI / 2); const gg = fineFlat(gg0); const gp = gg.attributes.position;
    for (let i = 0; i < gp.count; i++) gp.setY(i, groundY(gp.getX(i), gp.getZ(i)) + 0.03); gg.computeVertexNormals(); boxUV(gg, 4); B.add('grassCtx', gg);
  }

  // ---------------- the woodland opposite (as the drone footage): kept well back from Churchgate so views stay open
  {
    const R = rng(1234);
    const pts = [];
    const tryAdd = (x, z, minD) => { for (const p of pts) if ((p[0] - x) ** 2 + (p[1] - z) ** 2 < minD * minD) return false; pts.push([x, z]); return true; };
    let guard = 0;
    while (pts.length < 64 && guard++ < 6000) {
      const x = 4 + R() * 100, z = -42 - R() * 70;
      if (x < 40 && z > -52) continue;              // the play park and the open ground round it
      // kept lower (Charlie, 5 Nov) so the hills show over them from the flats; same positions and species as before
      if (tryAdd(x, z, 8.5)) forest.add(x, z, { h: 7.5 + R() * 3.5, r: 3.8 + R() * 1.6, kind: R() < 0.6 ? 'oak' : 'sycamore', seed: Math.floor(R() * 1e6), density: 1.15 });
    }
    // trees at the bend of Churchgate and along its south side beyond the play park
    for (const [x, z, h] of [[36, -24, 10], [46, -30, 11], [56, -20, 10.5], [64, -6, 10], [70, -26, 11.5], [80, 8, 10]]) if (tryAdd(x, z, 7)) forest.add(x, z, { h, r: h * 0.36, kind: R() < 0.5 ? 'oak' : 'sycamore', seed: Math.floor(R() * 1e6), density: 0.85 });
    // a couple of street trees on Harvey Street / Apsley Street
    // (the oak at -11.2, 30.5 by the one-storey building is not there: planters instead, Charlie 18 Nov)
    // two low railway-sleeper planters by its corner, with shrubs, grasses and a few flowers; nothing tall, so the 360 views stay open
    {
      const FLC = ['#f2a7bd', '#ffffff', '#b9a3e3', '#f7d35c', '#e8606a'];
      const flm = FLC.map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
      let fsd = 4242; const fr = () => ((fsd = (fsd * 16807) % 2147483647) / 2147483647);
      // one planter, not two (360 drafts, round 1: "two planters that are like in each other")
      // (and now none: Charlie, 26 Nov round 8: "what's this hedge doing right on the corner? A square hedge on the corner of a
      // bend doesn't make any sense"; the paving runs on round the corner instead)
      for (const [x0, z0, x1, z1] of []) {
        const gy = groundY((x0 + x1) / 2, (z0 + z1) / 2), h = 0.48, t = 0.12;
        for (const [a1, b1, c1, d1] of [[x0, z0, x1, z0 + t], [x0, z1 - t, x1, z1], [x0, z0, x0 + t, z1], [x1 - t, z0, x1, z1]]) { const w = boxGeom(a1, gy - 0.1, b1, c1, gy + h, d1); boxUV(w, 1.2); B.add('timber', w); }
        for (let x = x0 + 0.3; x < x1 - 0.15; x += 0.5) forest.add(x, (z0 + z1) / 2 + Math.sin(x * 4) * 0.15, { kind: Math.sin(x * 7) > 0 ? 'shrub' : 'grass', h: 0.6, r: 0.42, y: gy + h - 0.05, seed: 7100 + Math.round(x * 10) });
        B.add('flSoil', boxGeom(x0 + t, gy, z0 + t, x1 - t, gy + h - 0.05, z1 - t)); makeFlora((k, g) => B.add(k, g), 4242 + Math.round(x0 * 10)).bed(x0 + t, z0 + t, x1 - t, z1 - t, gy + h - 0.05, 0.8);   // flowers, not balls (19 Nov)
      }
    }
    forest.add(6, 31.2, { h: 13, r: 5.2, kind: 'sycamore', seed: 72 });
  }

  // ---------------- lamp posts (Victorian, as the CGIs and up Churchgate)
  for (const x of [-48, -24, -0.8, 15, 34]) lampPost(B, x, -2.4, lampHeads);   // -0.8 (was -3.2, in the mouth of Harvey Street: Charlie, 25 Nov "street lamps in the street")
  for (const x of [-34, -15.5, 8, 28]) lampPost(B, x, -10.9, lampHeads);   // -15.5 (was -12, a pace from the Churchgate corner 360's camera)
  for (const z of [10, 26]) lampPost(B, -1.5, z, lampHeads);
  for (const z of [16]) lampPost(B, -9.9, z, lampHeads);
  {
    const L = C.getLength();
    for (let s = L * Cx(-128); s < L * Cx(-70); s += 30) { const t = s / L, p = C.getPointAt(t), tg = C.getTangentAt(t); lampPost(B, p.x - tg.z * (CW + 0.6), p.z + tg.x * (CW + 0.6), lampHeads); }
  }

  B.build(M, group);
  return group;
}

// a mix of body shapes from the one car, so a car park doesn't read as forty copies (Charlie, 15 Nov: more realistic cars):
// hatchback, saloon/estate (longer, lower), SUV (taller, wider), city car (shorter); the same for every part of a car
function carScale(c) {
  const h = Math.abs(Math.sin(c[0] * 12.9898 + c[1] * 78.233) * 43758.5453) % 1;
  return h < 0.4 ? new THREE.Vector3(1, 1, 1) : h < 0.65 ? new THREE.Vector3(1.13, 0.96, 1.03) : h < 0.9 ? new THREE.Vector3(1.07, 1.17, 1.06) : new THREE.Vector3(0.86, 0.98, 0.95);
}
export function buildCars(M, list) {
  const { body, glass, wheels, hubs, trim, lightsF, lightsR, plates, platesR } = carGeometry();
  const colors = ['#1f2a36', '#e9e9ec', '#7b1e1e', '#2f3134', '#8c9196', '#22432f', '#c8c2b4', '#4b4f55'];
  const group = new THREE.Group(); group.name = 'cars';
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1);
  colors.forEach((col, ci) => {
    const items = list.filter(c => c[3] === ci); if (!items.length) return;
    const mat = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.32, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.8 });
    const im = new THREE.InstancedMesh(body, mat, items.length); im.castShadow = true; im.receiveShadow = true;
    items.forEach((c, i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), c[2]); m4.compose(new THREE.Vector3(c[0], groundY(c[0], c[1]) + 0.05, c[1]), q, carScale(c)); im.setMatrixAt(i, m4); });
    group.add(im);
  });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: '#0d1116', roughness: 0.05, metalness: 0.1, clearcoat: 1, envMapIntensity: 1.8 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#141414', roughness: 0.8 });
  const hubMat = new THREE.MeshStandardMaterial({ color: '#c9ccd0', metalness: 1, roughness: 0.25 });
  const trimMat = new THREE.MeshStandardMaterial({ color: '#1b1c1e', roughness: 0.5 });
  const fMat = new THREE.MeshStandardMaterial({ color: '#dfe3e6', roughness: 0.1, metalness: 0.4 });
  const rMat = new THREE.MeshStandardMaterial({ color: '#8a1014', roughness: 0.2 });
  const plateW = new THREE.MeshStandardMaterial({ color: '#f2f2ee', roughness: 0.4 }), plateY = new THREE.MeshStandardMaterial({ color: '#f0c419', roughness: 0.4 });
  for (const [geo, mat] of [[glass, glassMat], [wheels, wheelMat], [hubs, hubMat], [trim, trimMat], [lightsF, fMat], [lightsR, rMat], [plates, plateW], [platesR, plateY]]) {
    const im = new THREE.InstancedMesh(geo, mat, list.length); im.castShadow = true;
    list.forEach((c, i) => { q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), c[2]); m4.compose(new THREE.Vector3(c[0], groundY(c[0], c[1]) + 0.05, c[1]), q, carScale(c)); im.setMatrixAt(i, m4); });
    group.add(im);
  }
  return group;
}

// courtyard landscaping inside Charter House (planting, flowers, bench, picnic table, festoon lights, boundary)
export function buildCourtyard(M, forest, festoon) {
  const group = new THREE.Group(); group.name = 'courtyard';
  const B = new Buckets();
  const y0 = -0.05;
  // pavers
  const s = new THREE.Shape([[11.7, 11.03], [22.61, 11.03], [22.61, 17.9], [21.5, 17.9], [21.5, 21.75], [11.7, 21.75]].map(([x, z]) => new THREE.Vector2(x, -z)));
  const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); boxUV(g, 4); B.add('pavers', g);
  // raised brick planter + planting
  B.add('brick2', (() => { const b = boxGeom(13.2, y0, 12.6, 19.2, y0 + 0.5, 14.2); boxUV(b); return b; })());
  // stone coping round the rim and dark soil inside (it read as a white bench in the 8K courtyard 360)
  for (const [a1, b1, c1, d1] of [[13.15, 12.55, 19.25, 12.75], [13.15, 14.05, 19.25, 14.25], [13.15, 12.75, 13.35, 14.05], [19.05, 12.75, 19.25, 14.05]]) { const b = boxGeom(a1, y0 + 0.5, b1, c1, y0 + 0.56, d1); boxUV(b, 1.2); B.add('stone', b); }
  B.add('flSoil', boxGeom(13.35, y0 + 0.49, 12.75, 19.05, y0 + 0.535, 14.05));
  // planted solid, two rows to both ends, so the clipped hedge is even right to the corners (Charlie, 26 Nov round 8: "why is
  // this corner of the hedge cut off? Make it go all the way so it's even on this corner")
  for (let x = 13.55; x < 19.0; x += 0.45) for (const z of [13.05, 13.75]) forest.add(x, z, { kind: 'shrub', h: 0.7, r: 0.42, y: y0 + 0.5, seed: Math.floor(x * 100 + z * 7) });
  // garden bed with grasses and a multi-stem tree
  // (kept clear of the door of the flat on the west side, and low: it read as a tall hedge right over that front door; Charlie,
  // 26 Nov round 8: "there's also a hedge over the front door of this unit here, doesn't make any sense")
  const bed = new THREE.Shape([[11.9, 17.5], [16.0, 17.5], [16.0, 21.6], [11.9, 21.6]].map(([x, z]) => new THREE.Vector2(x, -z)));
  const bg = new THREE.ShapeGeometry(bed); bg.rotateX(-Math.PI / 2); bg.translate(0, y0 + 0.02, 0); B.add('grass', bg);
  for (let i = 0; i < 9; i++) { const x = 12.9 + (i % 3) * 1.05, z = 18.2 + Math.floor(i / 3) * 1.2; forest.add(x, z, { kind: 'shrub', h: 0.55, r: 0.38, y: y0, seed: 300 + i }); }
  forest.add(13.8, 19.2, { kind: 'birch', h: 7.5, r: 3.2, y: y0, seed: 311 });
  forest.add(22.0, 14.6, { kind: 'birch', h: 4.6, r: 1.6, y: y0, seed: 312 });   // smaller, and off the corner window so its light gets in (Charlie, 19 Nov)
  // bench
  // (no bench in the bed: the seating is all under the shelter)
  // garden corner (as the CGIs): raised timber planters full of flowers and a picnic table, no sheds or stores
  const planter = (x0, z0, x1, z1) => {
    const h = 0.55, t = 0.06;
    for (const [a1, b1, c1, d1] of [[x0, z0, x1, z0 + t], [x0, z1 - t, x1, z1], [x0, z0, x0 + t, z1], [x1 - t, z0, x1, z1]]) { const w = boxGeom(a1, y0, b1, c1, y0 + h, d1); boxUV(w, 1.2); B.add('timber', w); }
    const soil = boxGeom(x0 + t, y0, z0 + t, x1 - t, y0 + h - 0.06, z1 - t); B.add('flSoil', soil);
    for (let x = x0 + 0.35; x < x1 - 0.2; x += 0.6) for (let z = z0 + 0.35; z < z1 - 0.2; z += 0.6) forest.add(x, z, { kind: (Math.round(x * 3 + z * 5) % 3) ? 'shrub' : 'grass', h: 0.55, r: 0.4, y: y0 + h - 0.06, seed: Math.floor(x * 131 + z * 17) });
    return [x0 + t, z0 + t, x1 - t, z1 - t, y0 + h];
  };
  const planterLow = (x0, z0, x1, z1) => {   // a low timber trough against the wall, soil a little below the rim
    const h = 0.38, t = 0.04;
    for (const [a1, b1, c1, d1] of [[x0, z0, x1, z0 + t], [x0, z1 - t, x1, z1], [x0, z0, x0 + t, z1], [x1 - t, z0, x1, z1]]) { const w = boxGeom(a1, y0, b1, c1, y0 + h, d1); boxUV(w, 1.2); B.add('timber', w); }
    B.add('flSoil', boxGeom(x0 + t, y0, z0 + t, x1 - t, y0 + h - 0.05, z1 - t));
    return [x0 + t, z0 + t, x1 - t, z1 - t, y0 + h + 0.01];
  };
  const beds = [planter(19.3, 16.4, 21.45, 17.3), planter(19.5, 17.3, 20.45, 21.3)];
  // covered seating where the bike store stood (Charlie, 6 Nov): an oak-framed shelter with a boarded timber roof, a built-in
  // L-shaped bench with cushions, two lounge chairs round a low table on an outdoor rug, lanterns, and flowers and planters round it
  const SOFT = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95 });
  const cushOat = SOFT('#d9cdb8'), cushSage = SOFT('#9aa98c'), cushMustard = SOFT('#c7a052'), cushRust = SOFT('#b56a4c'), cushCream = SOFT('#efe8da');
  // tags for the photoreal renderer: seat and back cushions get creased, scatter cushions are swapped for scanned ones that sit
  // flush on the seat and back (Charlie, 15 Dec: "yes fix cushions charter", the courtyard pergola's cushions)
  cushOat.userData.tag = 'cushOat@seat'; cushCream.userData.tag = 'cushCream@back';
  cushMustard.userData.tag = 'cushMustard@pil'; cushSage.userData.tag = 'cushSage@pil'; cushRust.userData.tag = 'cushRust@pil';
  const rugM = SOFT('#cbbca2'), rugEdge = SOFT('#6f5c48');
  const potClay = new THREE.MeshStandardMaterial({ color: '#b46a45', roughness: 0.85 }), potStone = new THREE.MeshStandardMaterial({ color: '#cfc8bb', roughness: 0.9 });
  const glowM = new THREE.MeshStandardMaterial({ color: '#4a4237', emissive: '#ffcf86', emissiveIntensity: 0.9, roughness: 0.3 });
  // soft cushions: a rounded, plumped pillow shape (a squared-off ellipsoid, fuller in the middle, thinner at the edges), and long
  // seat or back runs split into separate cushions (Charlie, 27 Nov round 10: "these pillows and cushions just don't look like real
  // pillows and cushions... make them look more softer and gentle, like actual cushions instead of just like squares")
  const pillow = (cx, cy, cz, w, h, d, soft = false) => {
    const g = new THREE.SphereGeometry(1, soft ? 40 : 28, soft ? 28 : 18), half = [w / 2, h / 2, d / 2];
    const thin = h <= w && h <= d ? 1 : (w <= d ? 0 : 2), oth = [0, 1, 2].filter(a => a !== thin);
    const sq = soft ? 0.42 : thin === 1 ? 0.22 : 0.3, pos = g.attributes.position;   // seat cushions squarer, scatter and back cushions plumper
    for (let i = 0; i < pos.count; i++) {
      const n = [pos.getX(i), pos.getY(i), pos.getZ(i)], q = n.map(v => Math.sign(v) * Math.pow(Math.abs(v), sq));
      // a soft scatter cushion: full in the middle, tapering to a thin seam all round, with its corners pulled in a little (Charlie,
      // 27 Nov round 11: "just improve these cushions, these orange and yellow cushions")
      const u = q[oth[0]], v = q[oth[1]], plump = soft ? 0.18 + 0.82 * Math.pow(Math.max(0, (1 - u * u) * (1 - v * v)), 0.55) : (1 - 0.42 * u ** 4) * (1 - 0.42 * v ** 4);
      if (soft) { const pin = 1 - 0.1 * (u * u) * (v * v); q[oth[0]] *= pin; q[oth[1]] *= pin; }
      const t = thin === 1 && q[1] < 0 ? 0.92 + 0.08 * plump : plump;   // a seat cushion sits flat on its bench
      const o = q.map((c, a) => c * half[a] * (a === thin ? t : 1)); pos.setXYZ(i, o[0] + cx, o[1] + cy, o[2] + cz);
    }
    g.computeVertexNormals(); return g;
  };
  const rbox = (x0, y_0, z0, x1, y_1, z1) => {
    const w = x1 - x0, h = y_1 - y_0, d = z1 - z0, L = Math.max(w, d), n = L > 0.9 ? Math.ceil(L / 0.66) : 1, along = d >= w ? 2 : 0, parts = [];
    for (let k = 0; k < n; k++) {
      const a0 = (along === 2 ? z0 : x0) + L * k / n + (n > 1 ? 0.006 : 0), a1 = (along === 2 ? z0 : x0) + L * (k + 1) / n - (n > 1 ? 0.006 : 0);
      parts.push(along === 2 ? pillow((x0 + x1) / 2, (y_0 + y_1) / 2, (a0 + a1) / 2, w, h, a1 - a0) : pillow((a0 + a1) / 2, (y_0 + y_1) / 2, (z0 + z1) / 2, a1 - a0, h, d));
    }
    return n === 1 ? parts[0] : mergeGeometries(parts.map(g => g.toNonIndexed()), false);
  };
  const tb = (x0, y_0, z0, x1, y_1, z1, k = 'timber') => { const b = boxGeom(x0, y_0, z0, x1, y_1, z1); boxUV(b, 1); B.add(k, b); };
  { const bx0 = 16.45, bx1 = 18.95, bz0 = 16.25, bz1 = 21.2, ph = 2.45;
    // oak frame: six posts, two beams, rafters, a boarded roof with a slight fall to the garden and a fascia
    for (const [x, z] of [[bx0, bz0], [bx1, bz0], [bx0, bz1], [bx1, bz1], [bx0, (bz0 + bz1) / 2], [bx1, (bz0 + bz1) / 2]]) tb(x - 0.07, y0, z - 0.07, x + 0.07, y0 + ph, z + 0.07);
    for (const x of [bx0, bx1]) tb(x - 0.08, y0 + ph, bz0 - 0.25, x + 0.08, y0 + ph + 0.2, bz1 + 0.25);
    for (let z = bz0 - 0.2; z <= bz1 + 0.21; z += 0.45) tb(bx0 - 0.3, y0 + ph + 0.2, z - 0.035, bx1 + 0.3, y0 + ph + 0.34, z + 0.035);
    { const roof = new THREE.BoxGeometry(bx1 - bx0 + 0.75, 0.05, bz1 - bz0 + 0.65); roof.rotateZ(0.05); roof.translate((bx0 + bx1) / 2, y0 + ph + 0.4, (bz0 + bz1) / 2); boxUV(roof, 1); B.add('timber', roof); }
    for (let x = bx0 - 0.3; x < bx1 + 0.3; x += 0.16) tb(x, y0 + ph + 0.43 - (x - (bx0 + bx1) / 2) * 0.05, bz0 - 0.32, x + 0.12, y0 + ph + 0.45 - (x - (bx0 + bx1) / 2) * 0.05, bz1 + 0.32);   // roof boards
    for (const z of [bz0 - 0.33, bz1 + 0.33]) tb(bx0 - 0.38, y0 + ph + 0.3, z - 0.02, bx1 + 0.38, y0 + ph + 0.5, z + 0.02);
    for (const x of [bx0 - 0.38, bx1 + 0.38]) tb(x - 0.02, y0 + ph + 0.3, bz0 - 0.35, x + 0.02, y0 + ph + 0.5, bz1 + 0.35);
    // outdoor rug
    // (no outdoor rug: it ran under the bench's edge; just the table on the paving now. Charlie, 27 Nov round 11: "get rid of this
    // mat and just have the table instead")
    void rugEdge; void rugM;
    // built-in L bench along the back (east) and the far end, with seat and back cushions
    tb(18.3, y0, 16.55, 18.85, y0 + 0.4, 21.05); tb(16.75, y0, 20.55, 18.3, y0 + 0.4, 21.05);
    tb(18.82, y0 + 0.4, 16.55, 18.88, y0 + 0.95, 21.08); tb(16.75, y0 + 0.4, 21.02, 18.88, y0 + 0.95, 21.08);
    B.add(cushOat, rbox(18.32, y0 + 0.4, 16.6, 18.83, y0 + 0.5, 20.5)); B.add(cushOat, rbox(16.8, y0 + 0.4, 20.57, 18.83, y0 + 0.5, 21.03));
    for (let z = 16.7; z < 20.4; z += 0.68) { const g = rbox(18.66, y0 + 0.5, z, 18.8, y0 + 0.92, z + 0.62, 0.05); B.add(cushCream, g); }
    for (let x = 16.9; x < 18.3; x += 0.68) B.add(cushCream, rbox(x, y0 + 0.5, 20.86, x + 0.62, y0 + 0.92, 21.0, 0.05));
    [[18.58, 17.05, cushMustard], [18.6, 18.45, cushSage], [18.58, 19.9, cushRust], [17.25, 20.78, cushSage], [18.45, 20.75, cushMustard]].forEach(([x, z, m], k) => { const g = pillow(0, 0.21, 0, 0.44, 0.42, 0.16, true); g.rotateZ((k % 2 ? 1 : -1) * 0.12); g.rotateX(-0.28); g.rotateY(z > 20.6 ? Math.PI : -Math.PI / 2); g.translate(x, y0 + 0.5, z); B.add(m, g); });   // leaning on the back, facing into the seating
    // the bench runs on round the west side too, so the seating goes all the way round with the planting behind it (Charlie, 26
    // Nov round 8: "have this seating all the way around... a line of bench seating here, the hedge behind it, not poking through")
    tb(16.6, y0, 16.55, 17.15, y0 + 0.4, 20.55); tb(16.55, y0 + 0.4, 16.55, 16.61, y0 + 0.95, 21.08);
    B.add(cushOat, rbox(16.62, y0 + 0.4, 16.6, 17.13, y0 + 0.5, 20.53));
    for (let z = 16.7; z < 20.4; z += 0.68) B.add(cushCream, rbox(16.62, y0 + 0.5, z, 16.76, y0 + 0.92, z + 0.62, 0.05));
    [[16.85, 17.4, cushRust], [16.83, 19.2, cushMustard]].forEach(([x, z, m], k) => { const g = pillow(0, 0.21, 0, 0.44, 0.42, 0.16, true); g.rotateZ((k % 2 ? -1 : 1) * 0.12); g.rotateX(-0.28); g.rotateY(Math.PI / 2); g.translate(x, y0 + 0.5, z); B.add(m, g); });
    // (the two lounge chairs are gone)
    for (const z of []) {
      tb(16.7, y0, z - 0.36, 17.32, y0 + 0.36, z + 0.36); tb(16.62, y0 + 0.36, z - 0.38, 16.72, y0 + 0.82, z + 0.38);
      tb(16.7, y0 + 0.36, z - 0.38, 17.32, y0 + 0.56, z - 0.32); tb(16.7, y0 + 0.36, z + 0.32, 17.32, y0 + 0.56, z + 0.38);
      B.add(cushOat, rbox(16.74, y0 + 0.36, z - 0.31, 17.3, y0 + 0.47, z + 0.31)); B.add(cushCream, rbox(16.72, y0 + 0.47, z - 0.3, 16.86, y0 + 0.8, z + 0.3, 0.05));
    }
    // low oak table with a lantern and a bowl of flowers on it
    tb(17.55, y0 + 0.36, 17.95, 18.15, y0 + 0.4, 19.15); for (const [x, z] of [[17.6, 18.0], [18.1, 18.0], [17.6, 19.1], [18.1, 19.1]]) tb(x - 0.03, y0, z - 0.03, x + 0.03, y0 + 0.36, z + 0.03);
    B.add('timberBlack', boxGeom(17.72, y0 + 0.4, 18.22, 17.9, y0 + 0.66, 18.4)); B.add(glowM, boxGeom(17.74, y0 + 0.43, 18.24, 17.88, y0 + 0.62, 18.38));
    B.add(potStone, new THREE.CylinderGeometry(0.11, 0.08, 0.12, 14).translate(17.85, y0 + 0.46, 18.85));
    // pendant lanterns under the roof
    for (const z of [17.5, 19.6]) { B.add('timberBlack', boxGeom(17.68, y0 + 1.95, z - 0.1, 17.88, y0 + 2.25, z + 0.1)); B.add(glowM, boxGeom(17.7, y0 + 1.98, z - 0.08, 17.86, y0 + 2.22, z + 0.08)); B.add('timberBlack', boxGeom(17.77, y0 + 2.25, z - 0.01, 17.79, y0 + ph + 0.2, z + 0.01)); }
    // planters round it: a long oak trough along the open (north) side either side of the way in, big pots at the corners
    const trough = (x0, z0, x1, z1) => { tb(x0, y0, z0, x1, y0 + 0.5, z1); B.add('flSoil', boxGeom(x0 + 0.05, y0 + 0.5, z0 + 0.05, x1 - 0.05, y0 + 0.47, z1 - 0.05));
      for (let x = x0 + 0.25; x < x1 - 0.1; x += 0.45) for (let z = z0 + 0.2; z < z1 - 0.1; z += 0.4) forest.add(x, z, { kind: (Math.round(x * 7 + z * 3) % 3) ? 'shrub' : 'grass', h: 0.5, r: 0.36, y: y0 + 0.48, seed: Math.floor(x * 211 + z * 37) });
      return [x0 + 0.05, z0 + 0.05, x1 - 0.05, z1 - 0.05, y0 + 0.5]; };
    beds.push(trough(16.3, 15.7, 17.25, 16.05), trough(18.15, 15.7, 19.1, 16.05));
    for (const [x, z, big] of [[16.15, 16.05, 1]]) {   // (the pots in the bench corners went: they poked through the seats)
      const r = big ? 0.27 : 0.2, h = big ? 0.62 : 0.42; B.add(big ? potStone : potClay, new THREE.CylinderGeometry(r, r * 0.75, h, 18).translate(x, y0 + h / 2, z));
      forest.add(x, z, { kind: 'shrub', h: big ? 0.8 : 0.55, r: r + 0.12, y: y0 + h - 0.04, seed: Math.floor(x * 97 + z * 13) });
      beds.push([x - r * 0.8, z - r * 0.8, x + r * 0.8, z + r * 0.8, y0 + h]);
    }
    // climbers up the two front posts
    for (const [x, z] of [[bx0, bz0], [bx1, bz0]]) for (let yy = 0.2; yy < ph; yy += 0.45) forest.add(x + 0.05, z - 0.08, { kind: 'shrub', h: 0.45, r: 0.2, y: y0 + yy, seed: Math.floor(yy * 50 + x * 9) });
  }
  // picnic table (timber, A-frame legs) with two benches, on the open paving by the east planters
  // (now two big stone pots with clipped balls instead: Charlie, 26 Nov round 8: "get rid of this bench here outside this
  // apartment... just have a couple of plant pots and stuff here")
  { const potS = new THREE.MeshStandardMaterial({ color: '#cfc8bb', roughness: 0.9 });
    for (const [x, z] of [[20.35, 15.0], [21.75, 15.0]]) { B.add(potS, new THREE.CylinderGeometry(0.3, 0.23, 0.66, 20).translate(x, y0 + 0.33, z));
      forest.add(x, z, { kind: 'shrub', h: 0.75, r: 0.4, y: y0 + 0.62, seed: Math.floor(x * 31 + z) }); } }
  // low planters under the ground-floor windows onto the courtyard (Charlie, 19 Nov): timber troughs, 0.38 m high, below the sills
  for (const [a, b2] of [[11.75, 12.62], [14.95, 16.45], [16.95, 18.45], [20.8, 22.0]]) beds.push(planterLow(a, 11.05, b2, 11.42, 'x'));
  beds.push(planterLow(11.72, 14.3, 12.09, 15.7, 'z'));
  // flowers (Charlie, 19 Nov: "sort these coloured balls out, do flowers"): flowering plants in every planter and through the bed
  const FLR = makeFlora((k, g) => B.add(k, g), 911);
  for (const [x0, z0, x1, z1, yy] of beds) FLR.bed(x0, z0, x1, z1, yy - 0.06, 1.1);
  FLR.bed(13.35, 12.75, 19.05, 14.05, y0 + 0.535, 0.9);
  for (let i = 0; i < 22; i++) FLR.clump(12.2 + FLR.R() * 3.8, y0 + 0.02, 16.7 + FLR.R() * 4.7, 0.13 + FLR.R() * 0.06, 6 + Math.floor(FLR.R() * 5));
  // boundary walls (existing, retained) and railings
  // the north wall now runs on right up to Charter House's end wall, with no gap, and stands lower (Charlie, 26 Nov round 8: "what's
  // this gap in the wall at the back? It should just be flush, that wall, and lower down")
  // (the last one closes the slot between the wall's end and the building's back wall: Charlie, 26 Nov round 9, "fix this gap
  // here between the wall and the building")
  for (const [a, b, c, d, hh] of [[22.61, 11.03, 22.95, 17.9, 2.0], [21.5, 17.9, 22.95, 18.2, 2.0], [21.5, 18.2, 21.8, 21.75, 1.1], [10.9, 21.75, 21.8, 22.05, 1.1], [10.9, 21.22, 11.75, 21.8, 1.1]]) { const w = boxGeom(a, -2.6, b, c, y0 + hh, d); boxUV(w); B.add('brick2', w); B.add('stone', boxGeom(a - 0.03, y0 + hh, b - 0.03, c + 0.03, y0 + hh + 0.07, d + 0.03)); }   // footings down past the levelled lane behind
  // festoon lights across the courtyard (catenaries between the gallery and the boundary)
  // none now (Charlie, 26 Nov round 9: "what are these lines up here? Get rid of them lines")
  const spans = [];
  for (const [[ax, ay, az], [bx, by, bz]] of spans) {
    const pts = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28, sag = Math.sin(t * Math.PI) * 0.9;
      pts.push(new THREE.Vector3(ax + (bx - ax) * t, ay + (by - ay) * t - sag, az + (bz - az) * t));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    B.add('timberBlack', new THREE.TubeGeometry(curve, 40, 0.008, 4));
    for (let i = 1; i < 28; i++) { const p = pts[i]; festoon.push(p.clone().add(new THREE.Vector3(0, -0.08, 0))); }
  }
  // wall-mounted street name plates on the corner
  const plate = (txt, w) => {
    const t = textTexture([txt], { w: 1024, h: 180, bg: '#f4f1ea', fg: '#121212', font: 'bold 110px Helvetica, Arial, sans-serif', stroke: '#121212' });
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 });
  };
  const p1 = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.26), plate('CHURCHGATE')); p1.rotation.y = Math.PI; p1.position.set(2.0, 2.84, -0.075); group.add(p1);
  const p2 = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.26), plate('HARVEY STREET')); p2.rotation.y = -Math.PI / 2; p2.position.set(-0.075, 2.84, 1.6); group.add(p2);
  B.build(M, group);
  return group;
}

// --------------------------------------------------------------------------------- Robinsons Unicorn Brewery: the street front
// From the 2025 drone footage: the four-storey Frederic Robinson Ltd offices and the three-storey Unicorn Brewery range,
// red brick with pilasters and big small-paned windows, white painted lettering in the parapets; a white rendered stair
// tower in front; the red-and-cream striped turret with its flagpole; the brewhouse tower rising behind.
// Built in street coordinates: s along the frontage from its west corner A, t back into the site.
// Victorian red-brick boundary walls round the brewery site wherever no building fronts the street (Charlie, 8 Nov): 3.2 m of
// old brick with stone coping, brick piers every 4-5 m, and a pair of gates with taller piers on the Apsley Street side
export function buildBrickWalls(M, lines, { h = 3.2, gate = null, stepped = false } = {}) {
  const group = new THREE.Group(); group.name = 'brewery_walls'; const B = new Buckets();
  for (const ln of lines) for (let i = 0; i + 1 < ln.length; i++) {
    const [x0, z0] = ln[i], [x1, z1] = ln[i + 1], L = Math.hypot(x1 - x0, z1 - z0); if (L < 0.3) continue;
    const ang = Math.atan2(-(z1 - z0), x1 - x0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const piece = (a0, a1, y0, y1, th, key) => {   // a box along the segment from a0 to a1 (metres along it)
      const g = new THREE.BoxGeometry(a1 - a0, y1 - y0, th); boxUV(g); g.rotateY(ang);
      const m = (a0 + a1) / 2 - L / 2; g.translate(cx + (x1 - x0) / L * m, (y0 + y1) / 2, cz + (z1 - z0) / L * m); B.add(key, g);
    };
    const gA = gate && gate.seg === i && gate.line === lines.indexOf(ln) ? gate : null;
    const spans = gA ? [[0, gA.at - 2.6], [gA.at + 2.6, L]] : [[0, L]];
    // stepped: each length between piers takes its own level from the ground under it (lowest for the footing, highest for the
    // coping), so on a slope the wall steps at the piers instead of sinking into the rising ground (360 drafts, round 1: "the low
    // wall sits in the ground")
    // stepped: the wall follows the ground in short lengths (0.5 m), its coping on a smooth line a set height over the ground
    // (averaged over 3 m so it doesn't wave), with piers every 3 m; on a slope it no longer sinks into the rising ground at one
    // end (360 drafts, round 1: "the low wall sits in the ground")
    // straight: the coping runs on one straight line from end to end of each length (the ground's best straight line, lifted
    // so the wall never drops below 0.15 m short of its height), not waving with every bump (Charlie, 26 Nov: "why is this
    // wall all jiggly? Needs to be just straight")
    if (stepped) for (const [a0, a1] of spans) {
      if (a1 - a0 < 0.2) continue;
      const gAt = (a) => groundY(x0 + (x1 - x0) * a / L, z0 + (z1 - z0) * a / L);
      const S = []; for (let a = a0; a <= a1 + 1e-6; a += 0.5) S.push([a, gAt(a)]);
      const ma = S.reduce((q, [a]) => q + a, 0) / S.length, mg = S.reduce((q, [, g]) => q + g, 0) / S.length;
      let sxy = 0, sxx = 0; for (const [a, g] of S) { sxy += (a - ma) * (g - mg); sxx += (a - ma) ** 2; } const k1 = sxx ? sxy / sxx : 0;
      let lift = 0; for (const [a, g] of S) lift = Math.max(lift, g + 0.15 - (mg + k1 * (a - ma)));
      const top = (a) => mg + k1 * (a - ma) + lift + h - 0.15;
      const n = Math.max(1, Math.round((a1 - a0) / 0.5));
      for (let k = 0; k < n; k++) { const pa = a0 + (a1 - a0) * k / n, pb = a0 + (a1 - a0) * (k + 1) / n; piece(pa, pb + 0.005, Math.min(gAt(pa), gAt(pb)) - 0.4, Math.max(top(pa), top(pb)) + 0.05, 0.45, 'cBrickOld'); }
      { // one sloped stone coping along the whole length
        const ya = top(a0), yb = top(a1), sl = Math.atan2(yb - ya, a1 - a0), len = Math.hypot(a1 - a0, yb - ya) + 0.02;
        const g = new THREE.BoxGeometry(len, 0.14, 0.6); boxUV(g); g.rotateZ(sl); g.rotateY(ang);
        const m = (a0 + a1) / 2 - L / 2; g.translate(cx + (x1 - x0) / L * m, (ya + yb) / 2 + 0.07, cz + (z1 - z0) / L * m); B.add('stone', g);
      }
      // piers every 6 m, not 3 (Charlie, 26 Nov round 8: "way too many pillars on this wall... make this longer, less pillars"), and
      // one pier where two lengths meet, as high as the higher of the two, not two piers stacked ("this double pillar stacked on
      // top of each other")
      const np = Math.max(1, Math.round((a1 - a0) / 6.0)), last = i + 2 >= ln.length || gA;
      for (let k = 0; k <= np; k++) {
        if (k === np && !last) { ln._pt = top(a1); continue; }   // the next length puts the shared pier
        const a = a0 + (a1 - a0) * k / np; let t = top(a); if (k === 0 && i > 0 && ln._pt != null) t = Math.max(t, ln._pt);
        piece(a - 0.33, a + 0.33, gAt(a) - 0.4, t + 0.32, 0.72, 'cBrickOld'); piece(a - 0.38, a + 0.38, t + 0.32, t + 0.46, 0.8, 'stone');
      }
    }
    if (!stepped) for (const [a0, a1] of spans) {
      if (a1 - a0 < 0.2) continue;
      const g0 = Math.min(groundY(x0 + (x1 - x0) * a0 / L, z0 + (z1 - z0) * a0 / L), groundY(x0 + (x1 - x0) * a1 / L, z0 + (z1 - z0) * a1 / L)) - 0.4;
      piece(a0, a1, g0, g0 + 0.4 + h, 0.45, 'cBrickOld');
      piece(a0 - 0.02, a1 + 0.02, g0 + 0.4 + h, g0 + 0.4 + h + 0.14, 0.6, 'stone');
      const np = Math.max(1, Math.round((a1 - a0) / 4.6));
      for (let k = 0; k <= np; k++) { const a = a0 + (a1 - a0) * k / np; piece(a - 0.33, a + 0.33, g0, g0 + 0.4 + h + 0.32, 0.72, 'cBrickOld'); piece(a - 0.38, a + 0.38, g0 + 0.4 + h + 0.32, g0 + 0.4 + h + 0.46, 0.8, 'stone'); }
    }
    if (gA) {   // the gates: tall brick piers with stone caps and black iron gates between them
      const gy = groundY(x0 + (x1 - x0) * gA.at / L, z0 + (z1 - z0) * gA.at / L);
      for (const a of [gA.at - 2.9, gA.at + 2.9]) { piece(a - 0.4, a + 0.4, gy - 0.4, gy + h + 1.2, 0.85, 'cBrickOld'); piece(a - 0.48, a + 0.48, gy + h + 1.2, gy + h + 1.4, 0.95, 'stone'); }
      for (let a = gA.at - 2.45; a <= gA.at + 2.46; a += 0.14) piece(a - 0.016, a + 0.016, gy + 0.08, gy + h - 0.1, 0.04, 'timberBlack');
      for (const y of [gy + 0.25, gy + 1.4, gy + h - 0.25]) piece(gA.at - 2.5, gA.at + 2.5, y, y + 0.06, 0.06, 'timberBlack');
    }
  }
  B.build(M, group); group.traverse(o => { if (o.isMesh) o.name = 'brew_wall_' + o.name; });
  return group;
}

// the car parks round the brewery and Apsley Street (OpenStreetMap parking areas): a dark tarmac skin following the ground, white
// bay lines in rows across the lot's long side, and about two thirds of the bays taken (Charlie, 8 Nov: the far left was empty paving)
export function buildParkingLots(M, polys, { fill = 0.4, clear = [] } = {}) {
  const group = new THREE.Group(); group.name = 'parking_lots'; const cars = [];
  const tar = new THREE.MeshStandardMaterial({ color: '#2c2d30', roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1 });
  const paint = new THREE.MeshStandardMaterial({ color: '#e6e3da', roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 });
  const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, zi] = p[i], [xj, zj] = p[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
  const tg = [], lg = []; let seed = 911;
  for (const p of polys) {
    // the tarmac: a grid over the lot's box, cells kept where their centre is inside, draped on the ground
    // the lot's own outline, cut into a fine even mesh and laid on the ground (1 m squares inside it left a stepped, jagged edge:
    // 360 drafts, round 1)
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    {
      const g = fineFlat((() => { const sg = new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z)))); sg.rotateX(-Math.PI / 2); return sg; })(), 1.0), a = g.attributes.position;
      for (let i = 0; i < a.count; i++) { const vx = a.getX(i), vz = a.getZ(i); a.setY(i, groundY(vx, vz) + 0.03); }
      const nn = []; g.computeVertexNormals(); const nrm = g.attributes.normal;
      if (nrm.getY(0) < 0) { for (let i = 0; i < a.count; i += 3) { const tx = a.getX(i + 1), ty = a.getY(i + 1), tz = a.getZ(i + 1); a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2)); a.setXYZ(i + 2, tx, ty, tz); } g.computeVertexNormals(); }
      const uv = new Float32Array(a.count * 2); for (let i = 0; i < a.count; i++) { uv[2 * i] = a.getX(i) / 4; uv[2 * i + 1] = a.getZ(i) / 4; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      tg.push(g);
    }
    // bays: the lot's longest edge sets the direction; rows of 2.5 x 5 m bays either side of 6 m aisles
    let bi = 0, bl = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length], l = Math.hypot(q[0] - p[i][0], q[1] - p[i][1]); if (l > bl) { bl = l; bi = i; } }
    const q0 = p[bi], q1 = p[(bi + 1) % p.length], ux = (q1[0] - q0[0]) / bl, uz = (q1[1] - q0[1]) / bl, vx = -uz, vz = ux;
    const R = (() => { let s2 = seed++ * 7919; return () => (s2 = (s2 * 16807) % 2147483647) / 2147483647; })();
    const fits = (cx, cz) => [[-1.25, -2.5], [1.25, -2.5], [1.25, 2.5], [-1.25, 2.5]].every(([a, b]) => inside(p, cx + ux * a + vx * b, cz + uz * a + vz * b));
    for (const sgn of [1, -1]) for (let row = 0; row < 12; row++) {
      const off = row * 16 + 3.2, rows = [off, off + 5.6 + 5.0];   // bay centre lines (5 m bays, 6 m aisle between facing rows)
      for (const rc of rows) for (let a = -bl; a < 2 * bl; a += 2.5) {
        const cx = q0[0] + ux * a + vx * rc * sgn, cz = q0[1] + uz * a + vz * rc * sgn;
        if (!fits(cx, cz)) continue;
        const open = clear.some(cp => inside(cp, cx, cz)), nCars = cars.length, nLines = lg.length;   // an open area: no bay, no car (the random draws still run, so the other cars stay put)
        for (const e of [-1.25, 1.25]) {   // the white side lines of the bay
          const l = new THREE.BoxGeometry(0.1, 0.02, 4.8); l.rotateY(Math.atan2(vx, vz)); const lx = cx + ux * e, lz = cz + uz * e; l.translate(lx, groundY(lx, lz) + 0.05, lz); lg.push(l);
        }
        if (R() < fill) { const col = R(); cars.push([cx, cz, Math.atan2(-vz, vx) + (R() < 0.5 ? 0 : Math.PI) + (R() - 0.5) * 0.06, col < 0.22 ? 4 : col < 0.4 ? 3 : col < 0.56 ? 1 : col < 0.68 ? 0 : col < 0.76 ? 2 : col < 0.86 ? 7 : col < 0.93 ? 5 : 6]); }
        if (open) { cars.length = nCars; lg.length = nLines; }
      }
    }
  }
  if (tg.length) { const m = new THREE.Mesh(mergeGeometries(tg.map(g => g.toNonIndexed()), false), tar); m.receiveShadow = true; m.name = 'parking_tarmac'; group.add(m); }
  if (lg.length) { const m = new THREE.Mesh(mergeGeometries(lg.map(g => g.toNonIndexed()), false), paint); m.name = 'parking_lines'; group.add(m); }
  group.userData.cars = cars;
  return group;
}

export function buildBreweryFront(M, off = [0, 0], line = null) {
  // 8 Nov (Charlie): the front stands flush with the pavement along the street at the head of Harvey Street, on the line of the
  // site's own street edge (line = [A, corner with Apsley Street]); before, it ran at an angle back into the site, leaving a
  // wedge of open paving between the street and the offices
  const A = line ? line[0] : [-1.42 + off[0], 44.82 + off[1]], E = line ? line[1] : [47.5 + off[0], 71.36 + off[1]];   // off: shifted along Harvey Street towards Underbank (Charlie, 31 Oct)
  const L = Math.hypot(E[0] - A[0], E[1] - A[1]), d = [(E[0] - A[0]) / L, (E[1] - A[1]) / L], n = [-d[1], d[0]];
  const gAt = (s, t) => groundY(A[0] + d[0] * s + n[0] * t, A[1] + d[1] * s + n[1] * t);
  const group = new THREE.Group(); group.name = 'brewery_front';
  group.position.set(A[0], 0, A[1]); group.rotation.y = Math.atan2(-d[1], d[0]);
  const B = new Buckets();
  M.deckCtx = M.deckCtx || new THREE.MeshStandardMaterial({ color: '#59575a', roughness: 0.9 });
  if (!M.ctxLit) { const lt = litTexture(); M.ctxLit = new THREE.MeshStandardMaterial({ map: lt, emissiveMap: lt, color: '#6b5240', emissive: '#ffffff', emissiveIntensity: 0.6, roughness: 0.15, envMapIntensity: 1.2 }); }
  const felt = new THREE.MeshStandardMaterial({ color: '#a9a7a3', roughness: 0.93 });
  const lead = new THREE.MeshStandardMaterial({ color: '#5d6264', roughness: 0.6, metalness: 0.2 });
  const g0 = Math.min(gAt(0, 0), gAt(24, 0)), g1 = Math.min(gAt(24, 0), gAt(42.6, 0)), g2 = Math.min(gAt(42.6, 0), gAt(55.6, 0));
  // Frederic Robinson Ltd: 5 storeys (one more, Charlie 8 Nov), 7 bays to the street
  const FL = 5, TOP = FL * 3.6, FLEN = line ? Math.hypot(E[0] - A[0], E[1] - A[1]) : 55.6;
  const fr = block(B, M, { x0: 0, z0: 0, x1: 24, z1: 15, floors: FL, fh: 3.6, mat: 'cBrickOld', bay: 3.4, winW: 2.15, winH: 2.3, sill: 0.8, parapet: 1.8, frame: 'cFrame', base: g0, seed: 501, litChance: 0.18, panes: [3, 4], piers: true, bands: [TOP - 0.08], bandMat: 'stone' });
  // East of it (Street View, Harvey Street, 6 Nov): no second brick range but a tall brick yard wall with a door and railings,
  // the silver profiled-metal tower just past the offices' end wall, and a long shed of grey cladding on a brick base
  const gW = Math.min(gAt(24, 0), gAt(31, 0)), gS = Math.min(gAt(31, 0), gAt(42.6, 0));
  // two-storey range to the east end under a slate roof (no room for it on the street-edge line: the corner with Apsley Street)
  if (FLEN > 50) block(B, M, { x0: 42.6, z0: 0, x1: 55.6, z1: 6.2, floors: 2, fh: 3.3, mat: 'cBrickOld', bay: 3.0, winW: 1.25, winH: 1.65, roof: 'pitched', frame: 'cFrame', heads: 'stone', base: g2, seed: 503, litChance: 0.1, skipFaces: ['W'] });
  const ribTex = (() => {   // profiled (trapezoidal) sheet: light bands and shadowed troughs every 0.25 m
    const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d');
    for (let i = 0; i < 8; i++) { const x0 = i * 32; const g = x.createLinearGradient(x0, 0, x0 + 32, 0); g.addColorStop(0, '#8d9295'); g.addColorStop(0.18, '#c9cdcf'); g.addColorStop(0.55, '#d5d8d9'); g.addColorStop(0.72, '#9ea2a4'); g.addColorStop(1, '#7b8083'); x.fillStyle = g; x.fillRect(x0, 0, 32, 64); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  const clad = new THREE.MeshStandardMaterial({ map: ribTex, color: '#ffffff', roughness: 0.42, metalness: 0.55, envMapIntensity: 1.1 });
  const cladUV = (g, tile = 2) => { boxUV(g, tile); return g; };
  // the yard wall, s 24..31: brick, a dark coping, a black door, black railings on top set back behind it
  {
    const y0 = gW - 0.6, top = gW + 4.7;
    const w = boxGeom(24.02, y0, -0.02, 31.0, top, 0.36); boxUV(w); B.add('cBrickOld', w);
    B.add('timberBlack', boxGeom(24, top, -0.06, 31.04, top + 0.16, 0.4));
    B.add('timberBlack', boxGeom(27.3, gAt(27.8, 0), -0.03, 28.25, gAt(27.8, 0) + 2.1, 0.0));
    B.add('stone', boxGeom(27.2, gAt(27.8, 0) + 2.1, -0.05, 28.35, gAt(27.8, 0) + 2.22, 0.02));
    for (const [x, y] of [[25.2, 1.9], [29.4, 1.7]]) B.add('whiteRender', boxGeom(x, gW + y, -0.04, x + 0.6, gW + y + 0.4, -0.02));   // the little white notices
    for (let x = 25.4; x <= 31.0; x += 0.13) B.add('timberBlack', boxGeom(x - 0.012, top + 0.16, 1.4, x + 0.012, top + 1.5, 1.43));
    for (const yy of [top + 0.3, top + 1.45]) B.add('timberBlack', boxGeom(25.4, yy, 1.38, 31.0, yy + 0.05, 1.45));
  }
  // the silver tower: profiled metal on a square plan behind the wall, a small window near the top and a rail round the roof
  {
    const x0 = 24.5, x1 = 27.6, z0 = 1.6, z1 = 4.9, y0 = gW - 0.6, H = gW + 11.6;
    B.add(clad, cladUV(boxGeom(x0, y0, z0, x1, H, z1), 1.0));
    B.add('timberBlack', boxGeom(x0 - 0.05, H, z0 - 0.05, x1 + 0.05, H + 0.14, z1 + 0.05));
    B.add('cGlass', boxGeom(25.6, H - 1.7, z0 - 0.02, 26.5, H - 0.9, z0)); B.add('cFrame', boxGeom(25.55, H - 1.75, z0 - 0.03, 26.55, H - 1.68, z0));
    for (const [xa, za, xb, zb] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) {
      const L = Math.hypot(xb - xa, zb - za), n = Math.round(L / 1.1);
      for (let i = 0; i <= n; i++) { const f = i / n, x = xa + (xb - xa) * f, z = za + (zb - za) * f; B.add('timberBlack', boxGeom(x - 0.025, H + 0.14, z - 0.025, x + 0.025, H + 1.2, z + 0.025)); }
      for (const yy of [H + 0.65, H + 1.15]) B.add('timberBlack', boxGeom(Math.min(xa, xb) - 0.02, yy, Math.min(za, zb) - 0.02, Math.max(xa, xb) + 0.02, yy + 0.05, Math.max(za, zb) + 0.02));
    }
    B.add(lead, boxGeom(25.4, H + 0.14, 3.0, 26.4, H + 0.9, 4.0));
  }
  // the long shed: brick to 4.6 m, a louvre band, grey profiled cladding to 9.3 m, a shallow roof; a roller shutter to the street
  {
    const x0 = 31.0, x1 = Math.min(42.6, FLEN), z0 = 0, z1 = 14, yb = gS - 0.6, yc = gS + 4.6, yt = gS + 9.3;
    const br = boxGeom(x0, yb, z0, x1, yc, z1); boxUV(br); B.add('cBrickOld', br);
    B.add('timberBlack', boxGeom(x0 - 0.04, yc, z0 - 0.06, x1 + 0.04, yc + 0.12, z1 + 0.06));
    B.add(clad, cladUV(boxGeom(x0 + 0.05, yc + 0.12, z0 + 0.04, x1 - 0.05, yt, z1 - 0.04), 1.0));
    for (let y = yc + 0.25; y < yc + 0.95; y += 0.13) B.add(lead, boxGeom(x0 + 0.4, y, z0 - 0.05, x1 - 0.4, y + 0.06, z0 + 0.04));   // louvres
    B.add(lead, boxGeom(x0 - 0.1, yt, z0 - 0.12, x1 + 0.1, yt + 0.35, z1 + 0.12));   // fascia, the shallow roof behind it
    B.add(felt, boxGeom(x0, yt + 0.2, z0, x1, yt + 0.45, z1));
    const sx0 = 33.6, sx1 = 37.0, sy = gAt(35.3, 0);
    // the shutter and its guides run down past the ground, so the door meets the level pavement with no gap under it (Charlie,
    // 26 Nov round 8: "make sure that garage door is flush with the pavement, flat")
    const sh = boxGeom(sx0, sy - 0.45, -0.03, sx1, sy + 3.7, 0.0); boxUV(sh, 0.25); B.add(clad, sh);
    B.add(lead, boxGeom(sx0 - 0.12, sy + 3.7, -0.12, sx1 + 0.12, sy + 4.05, 0.02));
    for (const x of [sx0 - 0.1, sx1 + 0.02]) B.add(lead, boxGeom(x, sy - 0.45, -0.06, x + 0.08, sy + 3.7, 0.0));
    B.add('whiteRender', boxGeom(38.6, sy + 1.8, -0.04, 39.2, sy + 2.2, -0.02));
  }
  // the tall flue: a dark rusty pipe up the offices' end wall at the front corner, standing well clear of the parapet
  {
    const px = 24.25, pz = 0.55, y0 = g0, y1 = fr.gy + TOP + 1.8 + 3.2;
    const pg = new THREE.CylinderGeometry(0.16, 0.16, y1 - y0, 14); pg.translate(px, (y0 + y1) / 2, pz);
    B.add(new THREE.MeshStandardMaterial({ color: '#6a3b2e', roughness: 0.7, metalness: 0.35 }), pg);
    for (let y = y0 + 2.5; y < y1 - 1; y += 2.6) B.add('timberBlack', boxGeom(24.0, y, pz - 0.2, px + 0.2, y + 0.08, pz + 0.2));
  }
  // light felt roof with plant on the offices
  B.add(felt, boxGeom(0.35, fr.gy + TOP + 0.16, 0.35, 23.65, fr.gy + TOP + 0.2, 14.65));
  for (const [x, z, w, dd, h] of [[5, 10.5, 3.2, 2.4, 1.6], [11, 11.5, 1.6, 1.6, 1.1], [16, 9.8, 4.4, 2.2, 2.4], [3, 6.5, 1.0, 1.0, 0.9]]) B.add(lead, boxGeom(x, fr.gy + TOP + 0.2, z, x + w, fr.gy + TOP + 0.2 + h, z + dd));
  // the painted sign band round the top: cream letters on brick red under the coping (F.ROBINSON Ltd UNICORN BREWERY)
  const signTex = (parts, w, h) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
    x.fillStyle = '#5f2c27'; x.fillRect(0, 0, w, h);   // a deep weathered oxblood: the bright brick red was too red (Charlie, 8 Nov)
    const R = rng(w + h); for (let i = 0; i < 2200; i++) { x.fillStyle = `rgba(${R() < 0.5 ? '40,10,6' : '190,110,90'},${R() * 0.08})`; x.fillRect(R() * w, R() * h, 6 + R() * 18, 3); }
    x.fillStyle = '#efe4cc'; x.textBaseline = 'alphabetic';
    const big = `700 ${Math.round(h * 0.7)}px "Roboto Condensed", "Arial Narrow", Arial, sans-serif`, small = `700 ${Math.round(h * 0.34)}px "Roboto Condensed", "Arial Narrow", Arial, sans-serif`;
    let tw = 0; for (const [t, sz] of parts) { x.font = sz ? small : big; tw += x.measureText(t).width; }
    const sx = Math.min(1, (w * 0.94) / tw); x.save(); x.translate((w - tw * sx) / 2, h * 0.8); x.scale(sx, 1);
    let cx = 0; for (const [t, sz] of parts) { x.font = sz ? small : big; x.fillText(t, cx, sz ? -h * 0.32 : 0); if (sz) x.fillRect(cx, -h * 0.26, x.measureText(t).width, h * 0.04); cx += x.measureText(t).width; }
    x.restore();
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8; return tx;
  };
  const band = (parts, w, a0, a1, face) => {   // face 'S' = street front (z = 0), 'E' = end wall (x = 24)
    const y0 = fr.gy + TOP + 0.05, y1 = fr.gy + TOP + 1.55, tex = signTex(parts, w, 128);
    const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, polygonOffset: true, polygonOffsetFactor: -2 });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(a1 - a0, y1 - y0), mat); pl.renderOrder = 3;
    if (face === 'S') { pl.rotation.y = Math.PI; pl.position.set((a0 + a1) / 2, (y0 + y1) / 2, -0.025); }
    else { pl.rotation.y = Math.PI / 2; pl.position.set(24.025, (y0 + y1) / 2, (a0 + a1) / 2); }
    group.add(pl);
  };
  band([['F.ROBINSON L', 0], ['TD', 1], ['   UNICORN BREWERY', 0]], 2560, 0.3, 23.7, 'S');
  band([['F.ROBINSON L', 0], ['TD', 1]], 1408, 0.3, 14.7, 'E');
  // the roof railing along the parapet, street front and both ends
  {
    const yr = fr.gy + TOP + 1.8 + 0.06;
    const run = (xa, za, xb, zb) => {
      const L = Math.hypot(xb - xa, zb - za), n = Math.round(L / 1.5);
      for (let i = 0; i <= n; i++) { const f = i / n, x = xa + (xb - xa) * f, z = za + (zb - za) * f; B.add('timberBlack', boxGeom(x - 0.03, yr, z - 0.03, x + 0.03, yr + 1.1, z + 0.03)); }
      for (const yy of [yr + 0.55, yr + 1.08]) B.add('timberBlack', boxGeom(Math.min(xa, xb) - 0.02, yy, Math.min(za, zb) - 0.02, Math.max(xa, xb) + 0.02, yy + 0.045, Math.max(za, zb) + 0.02));
    };
    run(0.25, 0.25, 23.75, 0.25); run(23.75, 0.25, 23.75, 14.75); run(0.25, 0.25, 0.25, 14.75);
  }
  // (the striped turret with the flag, from the drone footage, is not over the offices in Charlie's Street View of Harvey Street, 6 Nov: left out)
  // the brewhouse: a tall tower brewery behind the front, hipped slate roof and a louvred ventilator lantern
  {
    // moved east and back (6 Nov): not behind the yard or the shed from Harvey Street; on the street-edge line (8 Nov) it stands
    // in the yard behind the silver tower and the shed, inside the site
    const [x0, z0, x1, z1] = line ? [27, 19, 38, 30] : [47, 22.2, 58, 33.2], gy = gAt((x0 + x1) / 2, (z0 + z1) / 2);
    const t = block(B, M, { x0, z0, x1, z1, floors: 6, fh: 3.9, mat: 'cBrickOld', bay: 2.7, winW: 1.25, winH: 2.5, sill: 0.9, parapet: 0, frame: 'cFrame', heads: 'stone', base: gy, seed: 504, litChance: 0.08, panes: [2, 4], piers: true, bands: [3.9, 23.2], bandMat: 'stone', roof: 'flat' });
    const eh = gy + 23.4, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    B.add('stone', boxGeom(x0 - 0.35, eh - 0.1, z0 - 0.35, x1 + 0.35, eh + 0.25, z1 + 0.35));
    const roof = new THREE.ConeGeometry((x1 - x0) * 0.74, 4.6, 4, 1, true); roof.rotateY(Math.PI / 4); roof.translate(cx, eh + 0.25 + 2.3, cz); boxUV(roof, 2.6); B.add('cSlate', roof);
    const ly = eh + 2.9, lw = 3.6, lh = 2.8;
    B.add('timberBlack', boxGeom(cx - lw / 2 + 0.25, ly, cz - lw / 2 + 0.25, cx + lw / 2 - 0.25, ly + lh, cz + lw / 2 - 0.25));
    for (let k = 0; k < 9; k++) {   // louvre slats on all four faces
      const y = ly + 0.2 + k * 0.29;
      B.add('cFrame', boxGeom(cx - lw / 2, y, cz - lw / 2, cx + lw / 2, y + 0.07, cz - lw / 2 + 0.2));
      B.add('cFrame', boxGeom(cx - lw / 2, y, cz + lw / 2 - 0.2, cx + lw / 2, y + 0.07, cz + lw / 2));
      B.add('cFrame', boxGeom(cx - lw / 2, y, cz - lw / 2, cx - lw / 2 + 0.2, y + 0.07, cz + lw / 2));
      B.add('cFrame', boxGeom(cx + lw / 2 - 0.2, y, cz - lw / 2, cx + lw / 2, y + 0.07, cz + lw / 2));
    }
    for (const [ax, az] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.add('cFrame', boxGeom(cx + ax * lw / 2 - 0.12, ly, cz + az * lw / 2 - 0.12, cx + ax * lw / 2 + 0.12, ly + lh, cz + az * lw / 2 + 0.12));
    const lc = new THREE.ConeGeometry(lw * 0.82, 1.9, 4, 1); lc.rotateY(Math.PI / 4); lc.translate(cx, ly + lh + 0.95, cz); boxUV(lc, 2.6); B.add(lead, lc);
    const vane = new THREE.CylinderGeometry(0.04, 0.04, 2.2, 6); vane.translate(cx, ly + lh + 2.6, cz); B.add(lead, vane);
    B.add(lead, boxGeom(cx - 0.02, ly + lh + 3.0, cz - 0.6, cx + 0.02, ly + lh + 3.35, cz + 0.6));
  }
  B.build(M, group);
  group.traverse(o => { if (o.isMesh) o.name = 'brew_' + o.name; });
  return group;
}
