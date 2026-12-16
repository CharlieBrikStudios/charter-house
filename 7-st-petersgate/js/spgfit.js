// 7 St Petersgate: the flats fitted out on the cut-away floors, from the Ollier Smurthwaite planning plans (A931_P_103, 104, 105,
// May 2026). The partitions and the bedroom floors are the plans' own vector lines (spg_plan.js); the kitchens, beds, sofas, tables
// and bathrooms stand where the plans draw them. No CGIs or spec yet, so the rooms are dressed as Charter House (Charlie, 16 Dec:
// "if you don't have a spec or CGI, you can use the internals from Charterhouse"): pale oak boards, walnut herringbone in the
// bedrooms, greige shaker kitchens with a dark marble top, cream boucle tub chairs round a walnut table, marble-tiled bathrooms.
// Built in the model's plan frame (x = u, z = z south, y above the St Petersgate pavement), inside the model's transform.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CUT } from './materials.js?v=1796690000';
import { plankTexture, tileTexture, finishUV, rugCreamTexture, rugLuxTexture } from './finishes.js?v=1796690000';
import { Kit, sofa, armchair, bed, bedside, kitchen, diningTable, coffeeTable, rug, tubChair } from './furniture.js?v=1796690000';
import { SPG_LEVELS } from './spg_data.js?v=1796690000';
import { SPG_PLAN } from './spg_plan.js?v=1796690000';

let MATS = null;
function herringbone(rgb) {   // dark walnut herringbone, as the Charter House bedrooms: 85 x 510 mm blocks
  const N = 1024, n = 6, W = 0.085, tile = Math.SQRT2 * n * W;
  const c = document.createElement('canvas'); c.width = c.height = N; const ctx = c.getContext('2d'), img = ctx.createImageData(N, N), d = img.data;
  const hsh = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
    const x = px / N * tile, y = py / N * tile, a = (x + y) / Math.SQRT2 / W, b = (y - x) / Math.SQRT2 / W, ai = Math.floor(a), bi = Math.floor(b);
    const j = Math.floor((ai - bi + n - 1) / (2 * n)), a2 = ai - j * n, b2 = bi + j * n;
    let id, along, across;
    if (a2 - b2 >= 1) { id = j * 1000 + b2 * 2; along = (a - j * n) - (b2 + 1); across = b - Math.floor(b); } else { id = j * 1000 + a2 * 2 + 1; along = (b + j * n) - a2; across = a - Math.floor(a); }
    const tone = 0.86 + 0.26 * hsh(id, 3.1), warm = hsh(id, 7.7);
    let v = tone * (0.9 + 0.07 * (Math.sin(along * 9 + hsh(id, 1.3) * 40 + Math.sin(across * 18 + along * 2.2) * 1.4) * 0.5 + 0.5) + 0.05 * (Math.sin(across * 61 + along * 1.7 + hsh(id, 5.5) * 20) * 0.5 + 0.5));
    if (Math.min(across, 1 - across) < 0.035 || Math.min(along, n - along) < 0.012) v *= 0.55;
    const o = (py * N + px) * 4; d[o] = (rgb[0] + 18 * warm) * v; d[o + 1] = (rgb[1] + 10 * warm) * v; d[o + 2] = (rgb[2] - 8 * warm) * v; d[o + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.size = [tile, tile];
  return t;
}
function mats() {
  if (MATS) return MATS;
  const m = (c, r = 0.6, mt = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt, clippingPlanes: [CUT], ...extra });
  MATS = {
    wall: m('#efebe4', 0.9), skirt: m('#f4f1ec', 0.55),
    plankCH: m('#ffffff', 0.5, 0, { map: plankTexture({ base: '#d6b894', w: 0.19, len: 4.4, seed: 5 }) }),
    herr: m('#ffffff', 0.42, 0, { map: herringbone([72, 50, 46]) }),
    marbleT: m('#ffffff', 0.2, 0, { map: tileTexture({ base: '#ebe8e3', grout: '#d9d4cc', w: 0.6, h: 1.2, nx: 2, ny: 1 }) }),
    floorT: m('#ffffff', 0.3, 0, { map: tileTexture({ base: '#d9d5ce', grout: '#c4beb4', w: 0.6, h: 0.6, nx: 2, ny: 2 }) }),
    ceramic: m('#fbfbf9', 0.08), oak: m('#a87b4f', 0.45), blackM: m('#1d1e20', 0.35, 0.6), mirror: m('#e6eaec', 0.05, 1),
    glass: new THREE.MeshStandardMaterial({ color: '#cfe6e2', roughness: 0.05, transparent: true, opacity: 0.35, clippingPlanes: [CUT] }),
    rugCream: m('#ffffff', 1, 0, { map: rugCreamTexture() }), rugLux: m('#ffffff', 1, 0, { map: rugLuxTexture() }),
  };
  return MATS;
}

// each plot's kitchen run (a, b: the ends on the wall face; n: into the room; sink and hob as fractions along it), living room,
// dining table (along u or z), beds (h: the middle of the bed head on the wall face; f: the way the bed points) and bathrooms
// (r: the room; tub: the wall the bath runs along); read off the first-floor plan A931_P_104, which the second floor repeats and the
// ground floor's x.01 to x.03 follow
const SLOTS = {
  '08': { k: { a: [4.85, 0.45], b: [7.6, 0.45], n: [0, 1], sink: 0.15, hob: 0.53 }, sofa: { at: [1.8, 3.45], len: 1.6, face: [0, -1] }, ct: [2.0, 1.95], arm: [3.7, 1.65],
    din: [6.0, 2.35, 'u'], beds: [{ h: [2.3, 6.82], f: [0, -1], w: 1.5 }], baths: [{ r: [7.65, 0.45, 9.05, 2.95], tub: 'z0' }] },
  '07': { k: { a: [5.97, 8.3], b: [5.97, 11.0], n: [-1, 0], sink: 0.85, hob: 0.41 }, sofa: { at: [1.3, 10.25], len: 1.5, face: [0, -1] }, ct: [1.35, 8.85], arm: [2.85, 8.1],
    din: [4.05, 9.6, 'z'], beds: [{ h: [8.74, 9.8], f: [-1, 0], w: 1.5 }], baths: [{ r: [5.55, 4.25, 7.65, 5.9], tub: 'u0' }] },
  '06': { k: { a: [12.5, 4.4], b: [14.85, 4.4], n: [0, 1], sink: 0.77, hob: 0.26 }, sofa: { at: [12.7, 8.6], len: 1.5, face: [0, 1] }, ct: [12.65, 9.9], arm: [14.35, 9.95],
    din: [13.3, 6.5, 'u'], beds: [{ h: [8.95, 9.8], f: [1, 0], w: 1.5 }], baths: [{ r: [9.0, 4.9, 10.55, 7.4], tub: 'z1' }] },
  '05': { k: { a: [15.0, 4.4], b: [17.6, 4.4], n: [0, 1], sink: 0.27, hob: 0.71 }, sofa: { at: [17.2, 8.7], len: 1.5, face: [0, 1] }, ct: [17.65, 10.0], arm: [15.45, 9.95],
    din: [16.9, 6.5, 'u'], beds: [{ h: [20.68, 9.8], f: [-1, 0], w: 1.5 }], baths: [{ r: [19.2, 4.6, 20.7, 7.6], tub: 'z1' }] },
  '04': { k: { a: [21.0, 7.65], b: [24.05, 7.65], n: [0, 1], sink: 0.82, hob: 0.46 }, sofa: { at: [25.3, 9.97], len: 1.5, face: [0, 1] }, ct: [25.0, 11.3], arm: [23.5, 11.15],
    din: [21.95, 10.2, 'z'], beds: [{ h: [29.92, 11.4], f: [-1, 0], w: 1.5 }], baths: [{ r: [24.1, 7.85, 26.45, 9.45], tub: 'u0' }] },
  '03': { k: { a: [32.98, 10.2], b: [32.98, 12.9], n: [1, 0], sink: 0.7, hob: 0.24 }, sofa: { at: [37.65, 12.7], len: 1.5, face: [0, -1] }, ct: [37.8, 11.4], arm: [36.3, 10.7],
    din: [34.7, 11.2, 'z'], beds: [{ h: [30.12, 11.45], f: [1, 0], w: 1.5 }], baths: [{ r: [32.8, 7.15, 35.0, 8.85], tub: 'u1' }] },
  '02': { k: { a: [31.9, 6.98], b: [34.2, 6.98], n: [0, -1], sink: 0.48, hob: 0.82 }, sofa: { at: [37.8, 6.45], len: 1.5, face: [0, -1] }, ct: [37.85, 5.0], arm: [36.1, 4.25],
    din: [33.85, 4.9, 'u'], beds: [{ h: [37.65, 9.72], f: [0, -1], w: 1.5 }], baths: [{ r: [31.1, 3.1, 32.7, 5.1], tub: 'z0' }] },
  '01': { k: { a: [22.3, 6.34], b: [25.45, 6.34], n: [0, -1], sink: 0.82, hob: 0.35 }, sofa: { at: [21.55, 2.0], len: 1.5, face: [1, 0] }, sofa2: { at: [23.4, 3.25], len: 1.5, face: [0, -1] }, ct: [23.2, 1.85],
    din: [23.5, 4.8, 'u'], beds: [{ h: [29.35, 3.05], f: [0, 1], w: 1.5 }, { h: [18.1, 0.47], f: [0, 1], w: 1.35 }],
    baths: [{ r: [25.35, 0.5, 27.05, 3.0], tub: 'z0' }, { r: [15.2, 0.5, 16.85, 3.05], tub: 'z1' }] },
};
// the ground floor's x.02 has its bathroom a little further west (A931_P_103)
const GF = { '02': { baths: [{ r: [30.5, 3.1, 31.95, 4.85], tub: 'z0' }] } };
// the floor plate inside the outer walls, for the boards (u, z)
const PLATE = [[0.45, 0.45], [27.25, 0.85], [27.25, 2.8], [38.45, 3.85], [38.0, 13.4], [33.9, 13.15], [24.7, 12.55], [23.6, 12.15], [18.0, 11.4], [0.45, 11.3]];

export function buildSPGFitout(units, F, FH, FM) {
  const M = mats(), G = {}, K = new Kit(), pieces = [];
  const add = (k, g) => (G[k] ||= []).push(g.index ? g.toNonIndexed() : g);
  const y0 = SPG_LEVELS[F], yC = F < 2 ? SPG_LEVELS[F + 1] - 0.32 : 11.55;
  const box = (u0, z0, u1, z1, ya, yb, k) => { const g = new THREE.BoxGeometry(Math.max(0.01, Math.abs(u1 - u0)), Math.max(0.01, yb - ya), Math.max(0.01, Math.abs(z1 - z0))); g.translate((u0 + u1) / 2, (ya + yb) / 2, (z0 + z1) / 2); add(k, g); };
  const flat = (poly, y, k) => { const sh = new THREE.Shape(poly.map(([u, z]) => new THREE.Vector2(u, -z))); const g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2); g.translate(0, y, 0); add(k, g); };
  const prism = (poly, ya, yb, k) => { const sh = new THREE.Shape(poly.map(([u, z]) => new THREE.Vector2(u, -z))); const g = new THREE.ExtrudeGeometry(sh, { depth: yb - ya, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, ya, 0); add(k, g); };
  const plan = SPG_PLAN[F];
  // the partitions, floor to ceiling, as the plans draw them; boards over the plate, herringbone in the bedrooms
  for (const w of plan.walls) prism(w, y0, yC, 'wall');
  flat(PLATE, y0 + 0.012, 'plankCH');
  for (const c of plan.carpet) flat(c, y0 + 0.02, 'herr');
  const at = (u, z, f) => K.at(u, y0 + 0.02, z, f);
  // the ground-floor office at the front (A931_P_103): two long bench desks with chairs, a meeting table, a kitchenette
  if (F === 0) {
    for (const [u, z0, z1] of [[4.9, 6.5, 10.9], [7.7, 6.5, 10.9], [10.7, 6.5, 10.9]]) { box(u - 0.8, z0, u + 0.8, z1, y0 + 0.71, y0 + 0.74, 'oak'); for (const du of [-0.7, 0.7]) for (const zz of [z0 + 0.1, z1 - 0.1]) box(u + du - 0.03, zz - 0.03, u + du + 0.03, zz + 0.03, y0, y0 + 0.71, 'blackM');
      box(u - 0.01, z0, u + 0.01, z1, y0 + 0.74, y0 + 1.1, 'glass');
      for (let z = z0 + 0.6; z < z1 - 0.3; z += 1.2) for (const sd of [-1, 1]) { at(u + sd * 1.15, z, [-sd, 0]); tubChair(K, { fab: 'boucle' }); } }
    { const u = 16.85, z = 9.6; at(u, z, [1, 0]); diningTable(K, { w: 1.0, d: 2.4, top: 'walnut' }); for (const du of [-0.8, 0, 0.8]) for (const sd of [-1, 1]) { at(u + du, z + sd * 0.8, [0, -sd]); tubChair(K, { fab: 'boucle' }); } }
    { at(5.0, 4.66, [0, 1]); kitchen(K, { len: 2.4, col: 'greigeK', sink: 0.5, hob: null, wall: true, pull: 'bronzeP', tapM: 'matBlack', top: 'marbleDark', chimney: false, swan: true, tiles: true }); }
  }
  for (const un of units) {
    const S0 = SLOTS[un.slot]; if (!S0) continue;
    const S = F === 0 && GF[un.slot] ? { ...S0, ...GF[un.slot] } : S0;
    // kitchen (the Charter House Apt 24 kitchen: greige shaker units, bronze pulls, dark marble top, swan-neck tap)
    { const { a, b, n, sink, hob } = S.k, len = Math.hypot(b[0] - a[0], b[1] - a[1]), c = [(a[0] + b[0]) / 2 + n[0] * 0.305, (a[1] + b[1]) / 2 + n[1] * 0.305];
      at(c[0], c[1], n); const P = (t) => [a[0] + (b[0] - a[0]) * t + n[0] * 0.305, a[1] + (b[1] - a[1]) * t + n[1] * 0.305];
      kitchen(K, { len, col: 'greigeK', sink: K.localX(...P(sink)), hob: K.localX(...P(hob)), wall: true, pull: 'bronzeP', tapM: 'matBlack', top: 'marbleDark', chimney: false, swan: true, tiles: true });
      pieces.push({ t: 'kitchen', x: c[0], y: y0, z: c[1], fx: n[0], fz: n[1], plot: un.plot }); }
    // living: sofa, round coffee table on a rug, armchair turned to it
    for (const s of [S.sofa, S.sofa2].filter(Boolean)) { at(s.at[0], s.at[1], s.face); sofa(K, { len: s.len, fab: 'taupe', cushions: ['rust', 'mustard'] }); pieces.push({ t: 'sofa', x: s.at[0], y: y0, z: s.at[1], fx: s.face[0], fz: s.face[1], plot: un.plot, len: s.len }); }
    if (S.ct) { at(S.ct[0], S.ct[1], [0, 1]); coffeeTable(K, { r: 0.38 }); at(S.ct[0], S.ct[1], S.sofa.face[0] ? [1, 0] : [0, 1]); rug(K, { w: 2.0, d: 1.6, m: un.plot % 2 ? 'rugLux' : 'rugCream', h: 0.016 }); }
    if (S.arm) { const dx = S.ct[0] - S.arm[0], dz = S.ct[1] - S.arm[1], L = Math.hypot(dx, dz) || 1; at(S.arm[0], S.arm[1], [dx / L, dz / L]); armchair(K, { fab: 'cognac' }); }
    // dining: a walnut table with cream boucle tub chairs
    { const [u, z, al] = S.din, f = al === 'u' ? [1, 0] : [0, 1], p = [-f[1], f[0]]; at(u, z, f); diningTable(K, { w: 0.78, d: 1.2, top: 'walnut' });
      for (const dl of [-0.3, 0.3]) for (const sd of [-1, 1]) { at(u + f[0] * dl + p[0] * sd * 0.62, z + f[1] * dl + p[1] * sd * 0.62, [-p[0] * sd, -p[1] * sd]); tubChair(K, { fab: 'boucle' }); }
      pieces.push({ t: 'dining', x: u, y: y0, z, fx: f[0], fz: f[1], plot: un.plot }); }
    // bedrooms: the bed's head 95 mm off the wall, a bedside each side
    S.beds.forEach((bd, bi) => { const { h, f, w } = bd, c = [h[0] + f[0] * 1.165, h[1] + f[1] * 1.165], p = [-f[1], f[0]];
      at(c[0], c[1], f); bed(K, bi === 0 ? { w, fab: 'navy', throwM: 'mustard', soft: true } : { w, fab: 'sage', throwM: 'rust', soft: true });
      for (const s of [-1, 1]) { at(c[0] - f[0] * 0.85 + p[0] * s * (w / 2 + 0.33), c[1] - f[1] * 0.85 + p[1] * s * (w / 2 + 0.33), f); bedside(K); }
      pieces.push({ t: 'bed', x: c[0], y: y0, z: c[1], fx: f[0], fz: f[1], plot: un.plot }); });
    // bathrooms: porcelain floor, marble-tiled walls, a bath with a glass screen along one wall, vanity, mirror and WC on another
    for (const B of S.baths) {
      const [u0, z0, u1, z1] = B.r, yb = y0 + 0.025;
      flat([[u0, z0], [u1, z0], [u1, z1], [u0, z1]], y0 + 0.028, 'floorT');
      for (const [a, b2, c, d] of [[u0, z0, u1, z0 + 0.015], [u0, z1 - 0.015, u1, z1], [u0, z0, u0 + 0.015, z1], [u1 - 0.015, z0, u1, z1]]) box(a, b2, c, d, yb, y0 + 2.1, 'marbleT');
      let tb, rest;
      if (B.tub === 'z0') { tb = [u0, z0, u1, z0 + 0.72]; rest = [u0, z0 + 0.72, u1, z1]; } else if (B.tub === 'z1') { tb = [u0, z1 - 0.72, u1, z1]; rest = [u0, z0, u1, z1 - 0.72]; }
      else if (B.tub === 'u0') { tb = [u0, z0, u0 + 0.72, z1]; rest = [u0 + 0.72, z0, u1, z1]; } else { tb = [u1 - 0.72, z0, u1, z1]; rest = [u0, z0, u1 - 0.72, z1]; }
      box(tb[0] + 0.02, tb[1] + 0.02, tb[2] - 0.02, tb[3] - 0.02, yb, yb + 0.55, 'ceramic');
      { const alongU = B.tub[0] === 'z', s = B.tub === 'z0' ? tb[3] : B.tub === 'z1' ? tb[1] : B.tub === 'u0' ? tb[2] : tb[0];
        if (alongU) box(tb[0] + 0.05, s - 0.005, tb[0] + (tb[2] - tb[0]) * 0.45, s + 0.005, yb + 0.55, yb + 2.0, 'glass'); else box(s - 0.005, tb[1] + 0.05, s + 0.005, tb[1] + (tb[3] - tb[1]) * 0.45, yb + 0.55, yb + 2.0, 'glass'); }
      // the fittings against the long side of what is left
      const [r0, s0, r1, s1] = rest, longU = (r1 - r0) >= (s1 - s0);
      if (longU) { const zw = s1, m = (r0 + r1) / 2;   // against the far wall along u
        box(m - 0.62, zw - 0.45, m - 0.06, zw, yb + 0.45, yb + 0.82, 'oak'); box(m - 0.58, zw - 0.4, m - 0.1, zw - 0.04, yb + 0.82, yb + 0.9, 'ceramic'); box(m - 0.6, zw - 0.035, m - 0.08, zw - 0.015, yb + 1.1, yb + 1.8, 'mirror');
        box(m + 0.12, zw - 0.55, m + 0.48, zw, yb + 0.3, yb + 0.42, 'ceramic'); box(m + 0.08, zw - 0.15, m + 0.52, zw, yb + 0.42, yb + 1.05, 'ceramic');
      } else { const uw = r1, m = (s0 + s1) / 2;
        box(uw - 0.45, m - 0.62, uw, m - 0.06, yb + 0.45, yb + 0.82, 'oak'); box(uw - 0.4, m - 0.58, uw - 0.04, m - 0.1, yb + 0.82, yb + 0.9, 'ceramic'); box(uw - 0.035, m - 0.6, uw - 0.015, m - 0.08, yb + 1.1, yb + 1.8, 'mirror');
        box(uw - 0.55, m + 0.12, uw, m + 0.48, yb + 0.3, yb + 0.42, 'ceramic'); box(uw - 0.15, m + 0.08, uw, m + 0.52, yb + 0.42, yb + 1.05, 'ceramic'); }
    }
  }
  const grp = new THREE.Group(); grp.name = 'spgFit' + F; grp.userData.pieces = pieces;
  for (const [k, list] of Object.entries(G)) { const g = mergeGeometries(finishUV(list, M[k]), false); if (!g) continue; const me = new THREE.Mesh(g, M[k]); me.castShadow = me.receiveShadow = k !== 'glass'; me.name = 'spgfit_' + k; grp.add(me); }
  for (const [k, list] of Object.entries(K.b)) { const g = mergeGeometries(list.map(x => (x.index ? x.toNonIndexed() : x)), false), k0 = k.split('@')[0], fm = FM[k0] || M[k0]; if (!g || !fm) continue; const me = new THREE.Mesh(g, fm); me.castShadow = me.receiveShadow = true; me.name = 'spgfit_' + k0; grp.add(me); }
  return grp;
}
