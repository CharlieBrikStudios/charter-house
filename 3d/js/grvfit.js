// The Grove flats fitted out on the cut-away floors. 17 Dec: the look follows the two interior CGIs in James's short let brochure
// (Drive, "The Grove Short Let Investment Brochure", page 10): warm mid-oak boards throughout, warm white walls, greige shaker
// kitchens with oak worktops, cream sofas with mustard, sage and rust cushions, jute rugs, walnut coffee tables, a round stone
// table on a brass pedestal with taupe velvet chairs. Still from Charter House: marble-tiled bathrooms, white panelled doors and skirtings,
// an exposed brick wall behind each main bed and sage behind the second.
// The rooms, partitions, doorways and furniture spots come from grv_rooms.js, worked out by tools/grv_fit.py from the rooms traced
// off the Still House Design GA plans (P101G, P201G, P301G). No CGIs or spec exist for The Grove yet (16 Dec), so this is the
// Charter House look, as Charlie asked.
// Built in the Grove model's plan frame (x = u, z = v, y above the first floor), inside the model's transform.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CUT } from './materials.js?v=1796680000';
import { finishUV, plankTexture } from './finishes.js?v=1796680000';
import { Kit, sofa, bed, bedside, wardrobe, kitchen, chair, diningTable, coffeeTable2, rug, pot, pedestalTable } from './furniture.js?v=1796680000';
import { phFitMats, PH_LOOKS } from './phfit.js?v=1796680000';
import { GRV_FIT } from './grv_rooms.js?v=1796680000';
import { GRV_OPENINGS } from './grvbuild.js?v=1796680000';

const H0 = 2.45;       // floor to ceiling (the slab above has its underside at 2.46)
const H2 = 2.22;       // the top floor: under the main roof's eaves (7.7, 2.3 above the floor), so no roof timbers show at the ceiling's edge
const DOOR_H = 2.04;
const rb = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
let EXTRA = null;
// the brochure CGIs' living rooms: cream sofas with mixed cushions, jute rugs, walnut coffee tables (17 Dec)
const GRV_LOOKS = [
  { style: 'real', legs: 'timber', fab: 'sand', cushions: ['mustard', 'oliveV'], rug: 'rugJute', table: 'oval' },
  { style: 'real', legs: 'timber', fab: 'boucle', cushions: ['rustW', 'oliveV'], rug: 'rugJute', table: 'oval' },
  { style: 'real', legs: 'timber', fab: 'sand', cushions: ['oliveV', 'blush'], rug: 'rugJute', table: 'oval' },
];
function extra() {
  if (EXTRA) return EXTRA;
  const m = (c, r = 0.6, mt = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt, clippingPlanes: [CUT] });
  EXTRA = { plankGrv: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, map: plankTexture({ base: '#8a6b52', w: 0.19, len: 4.4, seed: 11 }), clippingPlanes: [CUT] }), leaf: m('#4f6b3c', 0.8), white: m('#fbfbfa', 0.12), chromeG: m('#d3d6d8', 0.2, 1), ceilW: m('#f6f4f0', 0.95) };
  return EXTRA;
}

// cut walls read solid from above: their insides are painted a dark cap colour, as the furniture (furniture.js capped)
let CAPPED = null;
function cappedMats(base) {
  if (CAPPED) return CAPPED;
  CAPPED = {};
  for (const k of ['wall', 'trim', 'brickW', 'sageW', 'doorW', 'archW']) {
    const m = base[k].clone(); m.clippingPlanes = [CUT]; m.side = THREE.DoubleSide; m.shadowSide = THREE.FrontSide;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uCapF = { value: new THREE.Color('#3b3530') };
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uCapF;')
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif (!gl_FrontFacing) gl_FragColor = vec4(uCapF, 1.0);');
    };
    m.customProgramCacheKey = () => 'grvcap';
    CAPPED[k] = m;
  }
  return CAPPED;
}

export function buildGRVFitout(units, F, FH, FM) {
  const B0 = phFitMats(), M = { ...B0, ...extra(), ...cappedMats(B0) };
  const plots = new Set(units.map(u => u.plot));
  const G = {}; const add = (k, g) => (G[k] ||= []).push(g.index ? g.toNonIndexed() : g);
  const K = new Kit(), pieces = [];
  const y0 = F * FH, H = F === 2 ? H2 : H0;
  const mine = (o) => o.f === F && plots.has(o.plot);
  // a box along a(u, v) -> b, pushed off the line by `off` along n, thickness t, from ya to yb
  const bar = (k, a, b, n, off, t, ya, yb) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.01) return;
    const du = (b[0] - a[0]) / L, dv = (b[1] - a[1]) / L;
    const g = new THREE.BoxGeometry(L, yb - ya, t); g.rotateY(Math.atan2(-dv, du));
    g.translate((a[0] + b[0]) / 2 + n[0] * off, y0 + (ya + yb) / 2, (a[1] + b[1]) / 2 + n[1] * off); add(k, g);
  };
  const flat = (k, poly, y, down = false) => {
    // facing up: shape (u, -v) turned down onto the floor; facing down (a ceiling): shape (u, v) turned up
    const g = new THREE.ShapeGeometry(new THREE.Shape(poly.map(([u, v]) => new THREE.Vector2(u, down ? v : -v)))); g.rotateX(down ? Math.PI / 2 : -Math.PI / 2);
    g.translate(0, y0 + y, 0); add(k, g);
  };

  // ---- floors and ceilings
  const FLOOR = { lkd: 'plankGrv', kd: 'plankGrv', lounge: 'plankGrv', lobby: 'plankGrv', store: 'plankGrv', bed: 'plankGrv', bath: 'marbleT' };   // one warm oak board throughout, as the brochure CGIs
  for (const r of GRV_FIT.floors) if (mine(r)) { flat(FLOOR[r.type] || 'plankGrv', r.poly, 0.016 + (r.type === 'bath' ? 0.004 : r.type === 'bed' ? 0.002 : 0)); flat('ceilW', r.ceil, H, true); }

  // ---- partitions: plastered, a white skirting both sides
  // (one clean outline per run of wall, made in grv_fit.py: the scanned pieces showed as broken stubs in the floor view, 16 Dec)
  const prism = (k, P, holes, ya, yb) => {
    const sh = new THREE.Shape(P.map(([u, v]) => new THREE.Vector2(u, -v)));
    for (const h of holes || []) sh.holes.push(new THREE.Path(h.map(([u, v]) => new THREE.Vector2(u, -v))));
    const g = new THREE.ExtrudeGeometry(sh, { depth: yb - ya, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y0 + ya, 0); add(k, g);
  };
  for (const w of GRV_FIT.wpoly) if (w.f === F) { prism('wall', w.p, w.h, 0, H); prism('trim', w.sk, w.skh, 0, 0.12); }
  // a plaster lining on the inside of the old stone outer walls (the bare stone showed inside the rooms), open at each window
  for (const w of GRV_FIT.shell) if (w.f === F) {
    const L = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), du = (w.b[0] - w.a[0]) / L, dv = (w.b[1] - w.a[1]) / L;
    const holes = [];
    for (const o of GRV_OPENINGS) {
      if (o.y1 < y0 + 0.2 || o.y0 > y0 + H - 0.2) continue;
      const ru = o.u - w.a[0], rv = o.v - w.a[1], s = ru * du + rv * dv, off = ru * w.n[0] + rv * w.n[1];
      if (off < -0.3 || off > 1.2 || s < -o.w / 2 || s > L + o.w / 2) continue;
      holes.push([Math.max(0, s - o.w / 2 - 0.04), Math.min(L, s + o.w / 2 + 0.04), Math.max(0, o.y0 - y0), Math.min(H, o.y1 - y0)]);
    }
    holes.sort((p, q) => p[0] - q[0]);
    const P = (s) => [w.a[0] + du * s, w.a[1] + dv * s];
    let x = 0;
    for (const [h0, h1, ya, yb] of holes) {
      if (h0 > x + 0.01) bar('wall', P(x), P(h0), w.n, -0.04, 0.05, 0, H);
      bar('wall', P(h0), P(h1), w.n, -0.04, 0.05, 0, ya); bar('wall', P(h0), P(h1), w.n, -0.04, 0.05, yb, H);
      bar('oak', P(h0 - 0.03), P(h1 + 0.03), w.n, 0.1, 0.32, ya - 0.03, ya);   // a timber window board
      for (const e of [h0, h1]) bar('wall', P(e - 0.02), P(e + 0.02), w.n, 0.2, 0.45, ya, yb);   // plastered reveals
      bar('wall', P(h0), P(h1), w.n, 0.2, 0.45, yb, yb + 0.03);
      x = Math.max(x, h1);
    }
    if (L > x + 0.01) bar('wall', P(x), P(L), w.n, -0.04, 0.05, 0, H);
    bar('trim', w.a, w.b, w.n, -0.04, 0.074, 0, 0.12);
  }
  // the wall over each doorway, up to the ceiling
  for (const h of GRV_FIT.heads) if (h.f === F) bar('wall', h.a, h.b, h.n, h.t / 2, h.t, DOOR_H + 0.03, H);
  // feature walls behind the beds (brick behind the main bed, sage behind the second), skirting kept in front
  for (const w of GRV_FIT.feature) if (w.f === F && (!w.plot || plots.has(w.plot))) bar(w.m, w.a, w.b, w.n, -0.008, 0.014, 0.12, H);

  // ---- doors: white panelled leaves, the front doors shut, bedroom and bathroom doors open into the room
  for (const d of GRV_FIT.doors) if (mine(d)) {
    const L = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]), du = (d.b[0] - d.a[0]) / L, dv = (d.b[1] - d.a[1]) / L;
    // a lining round the opening and an architrave on each face
    bar('trim', [d.a[0] - du * 0.07, d.a[1] - dv * 0.07], [d.b[0] + du * 0.07, d.b[1] + dv * 0.07], d.n, d.t / 2, d.t + 0.03, DOOR_H, DOOR_H + 0.07);
    for (const [p, s] of [[d.a, 1], [d.b, -1]]) bar('trim', [p[0] - du * 0.07 * s, p[1] - dv * 0.07 * s], [p[0] + du * 0.02 * s, p[1] + dv * 0.02 * s], d.n, d.t / 2, d.t + 0.03, 0, DOOR_H);
    const W = L - 0.06;
    if (!d.open) {
      const c = [(d.a[0] + d.b[0]) / 2 + d.n[0] * d.t / 2, (d.a[1] + d.b[1]) / 2 + d.n[1] * d.t / 2];
      const leaf = (k, w2, h2, y, th, off = 0) => { const g = rb(w2, h2, th, 0.004); g.rotateY(Math.atan2(-dv, du)); g.translate(c[0] + d.n[0] * off, y0 + y, c[1] + d.n[1] * off); add(k, g); };
      leaf('doorW', W, DOOR_H - 0.01, DOOR_H / 2, 0.045);
      for (const f of [-1, 1]) for (const [yc, hh] of [[0.62, 0.9], [1.55, 0.7]]) leaf('archW', W - 0.24, hh, yc, 0.008, f * 0.026);   // the raised panels
      for (const f of [-1, 1]) { const g = new THREE.SphereGeometry(0.03, 12, 8); g.translate(c[0] + du * (W / 2 - 0.08) + d.n[0] * f * 0.05, y0 + 1.02, c[1] + dv * (W / 2 - 0.08) + d.n[1] * f * 0.05); add('brass', g); }
    } else {
      // hinged at a, swung 90 degrees into the room (against -n)
      const inn = [-d.n[0], -d.n[1]], h0 = [d.a[0] + du * 0.04 + inn[0] * 0.02, d.a[1] + dv * 0.04 + inn[1] * 0.02], h1 = [h0[0] + inn[0] * W, h0[1] + inn[1] * W];
      bar('doorW', h0, h1, [du, dv], 0.025, 0.045, 0.005, DOOR_H - 0.005);
      for (const f of [-1, 1]) for (const [yc, hh] of [[0.62, 0.9], [1.55, 0.7]]) {
        const a2 = [h0[0] + inn[0] * 0.12, h0[1] + inn[1] * 0.12], b2 = [h1[0] - inn[0] * 0.12, h1[1] - inn[1] * 0.12];
        bar('archW', a2, b2, [du, dv], 0.025 + f * 0.026, 0.008, yc - hh / 2, yc + hh / 2);
      }
      for (const f of [-1, 1]) { const g = new THREE.SphereGeometry(0.03, 12, 8); g.translate(h1[0] - inn[0] * 0.08 + du * (0.025 + f * 0.05), y0 + 1.02, h1[1] - inn[1] * 0.08 + dv * (0.025 + f * 0.05)); add('brass', g); }
    }
  }

  // ---- furniture
  const at = (u, v, f) => K.at(u, y0 + 0.02, v, f);
  const lx = (f) => [f[1], -f[0]];   // the piece's local +x in plan
  for (const it of GRV_FIT.items) if (mine(it)) {
    const f = [it.fx, it.fz], X = lx(f), look = GRV_LOOKS[it.plot % GRV_LOOKS.length];
    const P = (dx, dz) => [it.u + X[0] * dx + f[0] * dz, it.v + X[1] * dx + f[1] * dz];
    if (it.t === 'bed') {
      at(it.u, it.v, f); bed(K, it.main ? { w: it.w, fab: 'navy', throwM: 'mustard', soft: true } : { w: it.w, fab: 'sage', throwM: 'rust', soft: true });
      if (it.sides) for (const s of [-1, 1]) { const p = P(s * (it.w / 2 + 0.3), -0.83); at(p[0], p[1], f); bedside(K); }
    } else if (it.t === 'wardrobe') { at(it.u, it.v, f); wardrobe(K, { len: it.len }); }
    else if (it.t === 'kitchen') {
      at(it.u, it.v, f);
      const L = it.len, sink = L >= 2.4 ? L / 2 - 0.7 : 0.45, hob = L >= 2.4 ? -L / 2 + 0.75 : -0.45;
      kitchen(K, { len: L, col: 'greigeK', sink, hob, wall: !!it.wall, pull: 'bronzeP', tapM: 'matBlack', top: 'oak', chimney: false, swan: true, tiles: false, gaps: [] });
    } else if (it.t === 'sofa') { at(it.u, it.v, f); sofa(K, { len: it.len, fab: look.fab, style: look.style, cushions: look.cushions, legs: look.legs }); }
    else if (it.t === 'coffee') { at(it.u, it.v, f); coffeeTable2(K, { style: look.table }); }
    else if (it.t === 'rug') { at(it.u, it.v, f); K.m.elements[13] -= 0.006; rug(K, { w: it.w, d: it.d, m: look.rug, h: 0.016 }); }
    else if (it.t === 'dining') {
      at(it.u, it.v, f);
      if (it.seats === 4) { diningTable(K, { w: 0.9, d: 1.4, top: 'oak' }); for (const sx of [-1, 1]) for (const z of [-0.35, 0.35]) { const p = P(sx * 0.66, z); at(p[0], p[1], [X[0] * sx, X[1] * sx]); chair(K, { fab: 'taupe' }); } }
      else { pedestalTable(K, { r: 0.43, top: 'travert', base: 'brass' }); for (const sx of [-1, 1]) { const p = P(sx * 0.62, 0); at(p[0], p[1], [X[0] * sx, X[1] * sx]); chair(K, { fab: 'taupe' }); } }
    } else if (it.t === 'plant') {
      at(it.u, it.v, f); const h = pot(K, { big: true });
      for (let k = 0; k < 7; k++) { const a = k * 2.4, g = new THREE.IcosahedronGeometry(0.17 + (k % 3) * 0.03, 1); g.translate(Math.cos(a) * 0.12, h + 0.25 + (k % 4) * 0.16, Math.sin(a) * 0.12); g.applyMatrix4(K.m); add('leaf', g); }
    } else if (it.t === 'bath' || it.t === 'shower' || it.t === 'basin' || it.t === 'wc') {
      const B = (k, w, h, d, dx, y, dz, r = 0.02) => { const g = rb(w, h, d, r); g.rotateY(Math.atan2(f[0], f[1])); const p = P(dx, dz); g.translate(p[0], y0 + y, p[1]); add(k, g); };
      if (it.t === 'bath') { B('white', 1.7, 0.55, 0.75, 0, 0.28, 0, 0.05); B('ceramic', 1.56, 0.02, 0.6, 0, 0.55, 0.0, 0.01); B('glass', 0.8, 1.4, 0.01, -0.45, 1.27, 0.37, 0.002); B('chromeG', 0.05, 0.25, 0.05, 0.6, 0.75, -0.3); }
      if (it.t === 'shower') { B('white', it.w, 0.04, it.d, 0, 0.02, 0, 0.01); B('glass', it.w, 1.95, 0.01, 0, 1.0, it.d / 2, 0.002); B('chromeG', 0.03, 1.1, 0.03, it.w / 2 - 0.15, 1.5, -it.d / 2 + 0.05); B('chromeG', 0.22, 0.02, 0.22, it.w / 2 - 0.15, 2.05, -it.d / 2 + 0.16); }
      if (it.t === 'basin') { B('oak', 0.6, 0.42, 0.44, 0, 0.62, 0); B('white', 0.5, 0.12, 0.38, 0, 0.89, 0.01); B('mirror', 0.55, 0.7, 0.02, 0, 1.5, -0.21, 0.005); B('chromeG', 0.03, 0.18, 0.03, 0, 1.0, -0.15); }
      if (it.t === 'wc') { B('white', 0.36, 0.38, 0.55, 0, 0.4, 0.02, 0.1); B('white', 0.4, 0.9, 0.15, 0, 0.45, -0.22, 0.01); B('chromeG', 0.12, 0.08, 0.01, 0, 1.0, -0.145, 0.004); }
    }
    pieces.push({ t: it.t, x: it.u, y: y0, z: it.v, fx: f[0], fz: f[1], plot: it.plot, room: it.room });
  }

  const grp = new THREE.Group(); grp.name = 'grvFit' + F; grp.userData.pieces = pieces;
  for (const [k, list] of Object.entries(G)) { const mat = M[k]; if (!mat) { console.warn('grvfit: no material', k); continue; } const g = mergeGeometries(finishUV(list, mat), false); if (!g) continue; const me = new THREE.Mesh(g, mat); me.castShadow = me.receiveShadow = k !== 'glass'; me.name = 'grvfit_' + k; grp.add(me); }
  for (const [k, list] of Object.entries(K.b)) { const g = mergeGeometries(list.map(x => (x.index ? x.toNonIndexed() : x)), false), k0 = k.split('@')[0], fm = FM[k0] || (k0 === 'potstone' ? FM.stone : null) || M[k0]; if (!g || !fm) continue; const me = new THREE.Mesh(g, fm); me.castShadow = me.receiveShadow = true; me.name = 'grvkit_' + k0; grp.add(me); }
  return grp;
}
