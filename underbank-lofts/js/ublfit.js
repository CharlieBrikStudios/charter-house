// Underbank Lofts: the homes still for sale (only Plot 13 since 3 Dec), fitted out from the Ollier Smurthwaite tender GA plans (T201A, T205B) and
// dressed as the Archsphere CGIs: charcoal handleless kitchens with LED strips under the wall units and a stone splashback,
// pale oak floors, black four-panel doors and dark skirtings, sisal in the bedrooms; Plot 1 (lower ground, 2.5 m ceilings)
// with a curved bouclé sofa, brass and leather coffee table and travertine sideboard; Plot 13 (in the roof) under its
// vaulted ceiling and rooflights, with a green velvet sofa, walnut, and mid-century armchairs. Sold homes stay empty: the loop skips them.
// Built in the Underbank model's plan frame (x = u, z = v, y above the lower ground floor), inside the model's transform.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CUT } from './materials.js?v=1796690000';
import { Kit, bed, bedside, chair, rug, coffeeTable } from './furniture.js?v=1796690000';
import { UBL_LEVELS } from './ubl_data.js?v=1796690000';
import { UBL_VELUX } from './ublbuild.js?v=1796690000';
import { plankTexture, weaveTexture, tileTexture, stoneTexture, rugTexture, finishUV } from './finishes.js?v=1796690000';

let MATS = null;
function mats() {
  if (MATS) return MATS;
  const m = (c, r = 0.6, mt = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt, clippingPlanes: [CUT], side: THREE.DoubleSide, ...extra });
  const tx = (map, r) => m('#ffffff', r, 0, { map });
  MATS = {
    wall: m('#f1eee9', 0.92), skirt: m('#24262a', 0.5), door: m('#22252a', 0.45), lvt: tx(plankTexture({ base: '#d8bc97', along: 'u', seed: 3 }), 0.48), sisal: tx(weaveTexture({ base: '#c9b694' }), 1), porc: tx(tileTexture({ base: '#cbc7c0', grout: '#aaa59d' }), 0.35),
    charcoal: m('#2b2d31', 0.48), quartz: m('#ece9e4', 0.18), splash: tx(stoneTexture({ base: '#86827c', w: 0.6, h: 0.3, veins: true }), 0.3), led: new THREE.MeshBasicMaterial({ color: '#ffe6c2', clippingPlanes: [CUT], toneMapped: false }),
    black: m('#141518', 0.38, 0.5), brass: m('#c39a55', 0.28, 1), travertine: tx(stoneTexture({ base: '#dccfbb' }), 0.6), leather: m('#5a3f2c', 0.55), glassT: new THREE.MeshPhysicalMaterial({ color: '#d4e4e2', roughness: 0.04, transparent: true, opacity: 0.3, clippingPlanes: [CUT] }),
    boucle: m('#ece6db', 1), velvetG: new THREE.MeshPhysicalMaterial({ color: '#4f5c3c', roughness: 0.8, sheen: 1, sheenColor: new THREE.Color('#b7c49a'), sheenRoughness: 0.45, clippingPlanes: [CUT], side: THREE.DoubleSide }),
    walnut: m('#5d3d26', 0.42), oakW: m('#b88a5c', 0.5), grey: m('#a7a39c', 0.9), linen: m('#ece7df', 0.95), ceramic: m('#ffffff', 0.08), chrome: m('#cfd2d5', 0.22, 1), mirror: m('#e6eaec', 0.04, 1),
    bw0: tx(new THREE.TextureLoader().load('assets/tex/bw_photo_0.jpg', (t) => { t.colorSpace = THREE.SRGBColorSpace; }), 0.6), bw1: tx(new THREE.TextureLoader().load('assets/tex/bw_photo_1.jpg', (t) => { t.colorSpace = THREE.SRGBColorSpace; }), 0.6), bw2: tx(new THREE.TextureLoader().load('assets/tex/bw_photo_2.jpg', (t) => { t.colorSpace = THREE.SRGBColorSpace; }), 0.6),
    trim: m('#2b2d31', 0.45), plaster: m('#f3f0eb', 0.95), sky: new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#dfeaf5', emissiveIntensity: 1, roughness: 1, metalness: 0, envMapIntensity: 0, clippingPlanes: [CUT], side: THREE.DoubleSide }),   // the sky in each Velux, lit by itself; a standard (not basic) material so the 360 export keeps it rugP: tx(rugTexture({ base: '#cdc3b4', band: '#cdc3b4', line: '#cdc3b4' }), 1), rugW: tx(rugTexture({ base: '#c4b8a6', band: '#a59886', line: '#6b5f52' }), 1), rugD: tx(rugTexture({ base: '#5f574e', band: '#7b7064', line: '#d8ccb6' }), 1),
  };
  return MATS;
}
const rb = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));

// ---------------------------------------------------------------- the roof over Plot 13 (same numbers as ublbuild.js)
const EAVES = 15.4, RISE = 3.0, RUN = 4.32;
const CIRC = (() => {   // the curved St Petersgate front
  const a = [-16.17, 0], b = [-19.6, 5.0], c = [-21.46, 12.62];
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])), s = (p) => p[0] * p[0] + p[1] * p[1];
  const ux = (s(a) * (b[1] - c[1]) + s(b) * (c[1] - a[1]) + s(c) * (a[1] - b[1])) / d, uy = (s(a) * (c[0] - b[0]) + s(b) * (a[0] - c[0]) + s(c) * (b[0] - a[0])) / d;
  return { c: [ux, uy], r: Math.hypot(a[0] - ux, a[1] - uy) };
})();
const slopeY = (d) => EAVES - 0.12 + (d + 0.32) * (RISE / RUN) - 0.28;   // underside of the slope, d metres in from the wall face
export function ublCeil13(u, v) {
  const dNE = v, dF = CIRC.r - Math.hypot(u - CIRC.c[0], v - CIRC.c[1]);
  // a rounded meeting of the two slopes and the flat crown (about 25 cm): a sharp crease across the 15 cm ceiling grid showed
  // as a white sawtooth along the top of the vault (Charlie, 30 Nov: "artefacted")
  const smin = (a, b, k = 0.32) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
  return smin(smin(slopeY(dNE), slopeY(dF)), UBL_LEVELS[4] + 2.62);
}
// rooflights over Plot 13: the big Velux windows of the roof as built (ublbuild.js UBL_VELUX) over the flat, else the old four
// (centre u, v; downhill direction in plan). Charlie, 30 Nov: "make the Veluxes lower down and bigger"; their openings were
// cut cell by cell out of the ceiling and read as jagged, "artefacted" holes, so each now has a clean lining and a bright pane
let RL13 = [];
const OLD_RL13 = (() => {
  const out = [[-15.0, 1.55, 0, -1], [-12.0, 1.55, 0, -1]];
  // the St Petersgate slope: over the first two bays of the curved front (as ublbuild.js), 1.55 m in from the wall
  const a0 = Math.atan2(0 - CIRC.c[1], -16.17 - CIRC.c[0]), a1 = Math.atan2(12.62 - CIRC.c[1], -21.46 - CIRC.c[0]);
  let da = a1 - a0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
  const P = (i) => { const a = a0 + da * i / 4; return [CIRC.c[0] + CIRC.r * Math.cos(a), CIRC.c[1] + CIRC.r * Math.sin(a)]; };
  for (const k of [0, 1]) { const p = P(k), q = P(k + 1), dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz), n = [-dz / L, dx / L]; out.push([(p[0] + q[0]) / 2 - n[0] * 1.55, (p[1] + q[1]) / 2 - n[1] * 1.55, n[0], n[1]]); }
  return out;
})();
// is (u, v) under one of the rooflights? (1.14 x 1.4 m; 1.15 m in plan down the slope)
const RLW = 0.67, RLL = 0.73;   // 1340 x 1780 mm on the 35 degree slope (ublbuild.js veluxes)
const underRL = (u, v, pad = 0) => RL13.some(([ru, rv, nu, nv]) => { const du = u - ru, dv = v - rv, along = Math.abs(du * nu + dv * nv), across = Math.abs(-du * nv + dv * nu); return along < RLL + pad && across < RLW + pad; });

export function buildUBLFitout(units, F, FH, FM) {
  const M = mats();
  RL13 = UBL_VELUX.filter(([ru, rv]) => ru < -10.4 && ru > -19.5 && rv > 0 && rv < 7.9 && ublCeil13(ru, rv) < UBL_LEVELS[4] + 2.6);
  if (!RL13.length) RL13 = OLD_RL13;
  const G = {}; const add = (k, g) => (G[k] ||= []).push(g.index ? g.toNonIndexed() : g);
  const K = new Kit();
  const pieces = [];
  const box = (u0, v0, u1, v1, ya, yb, k) => { const g = new THREE.BoxGeometry(Math.max(0.01, Math.abs(u1 - u0)), Math.max(0.01, yb - ya), Math.max(0.01, Math.abs(v1 - v0))); g.translate((u0 + u1) / 2, (ya + yb) / 2, (v0 + v1) / 2); add(k, g); return g; };
  const put = (k, g, u, y, v, ry = 0) => { if (ry) g.rotateY(ry); g.translate(u, y, v); add(k, g); };
  const piece = (t, u, y, v, fx, fz, o = {}) => pieces.push({ t, x: u, y, z: v, fx, fz, ...o });
  // a wall from (u0, v0) to (u1, v1), thickness t, height h (or a ceiling function), with an optional door gap [s0, s1] along it
  const wall = (u0, v0, u1, v1, y0, h, gaps = [], t = 0.1, ceil = null) => {
    const L = Math.hypot(u1 - u0, v1 - v0), du = (u1 - u0) / L, dv = (v1 - v0) / L, ang = Math.atan2(-dv, du);
    const cuts = [0, ...gaps.flat(), L], step = ceil ? 0.2 : 1e9;
    for (let i = 0; i < cuts.length - 1; i += 2) for (let s = cuts[i]; s < cuts[i + 1] - 1e-3; s += step) {
      const s1 = Math.min(cuts[i + 1], s + step), m = (s + s1) / 2;
      // under the vault each piece's top follows the ceiling from end to end (flat-topped 0.4 m pieces left a white sawtooth along
      // the top of the walls under the slopes: Charlie, 1 Dec)
      const ha = ceil ? ceil(u0 + du * s, v0 + dv * s) - y0 + 0.03 : h, hb = ceil ? ceil(u0 + du * s1, v0 + dv * s1) - y0 + 0.03 : h;
      const g = new THREE.BoxGeometry(s1 - s, 1, t), pa = g.attributes.position, hw = (s1 - s) / 2;
      for (let k = 0; k < pa.count; k++) { const x = pa.getX(k); pa.setY(k, pa.getY(k) > 0 ? ha + (hb - ha) * (x + hw) / (2 * hw) : 0); }
      g.computeVertexNormals(); g.rotateY(ang); g.translate(u0 + du * m, y0, v0 + dv * m); add('wall', g);
      const sk = new THREE.BoxGeometry(s1 - s, 0.12, t + 0.03); sk.rotateY(ang); sk.translate(u0 + du * m, y0 + 0.06, v0 + dv * m); add('trim', sk);
    }
    // doorways as Charter House: the wall carried on over the head right up to the ceiling (Charlie, 1 Dec: "you've got a gap above
    // the door here... on both doors"), slim linings and 70 mm architraves in the dark heritage colour of the spec, no heavy nested frames
    const seg = (k, sa, sb, ya, yb, depth, off = 0) => { const g = new THREE.BoxGeometry(Math.max(0.005, sb - sa), Math.max(0.005, yb - ya), depth); g.rotateY(ang); const mm = (sa + sb) / 2; g.translate(u0 + du * mm - dv * off, (ya + yb) / 2, v0 + dv * mm + du * off); add(k, g); };
    for (let i = 1; i < cuts.length - 1; i += 2) {
      const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2, top = ceil ? ceil(u0 + du * m, v0 + dv * m) - y0 : h, hd = Math.min(2.05, top - 0.12);
      seg('wall', a - 0.01, b + 0.01, y0 + hd, y0 + top + 0.02, t);                    // the wall over the head
      const wide = b - a > 1.3, lk = wide ? 'wall' : 'trim';   // a wide opening in the masonry is a plain plastered one
      seg(lk, a, a + 0.02, y0, y0 + hd, t + 0.004); seg(lk, b - 0.02, b, y0, y0 + hd, t + 0.004);   // jamb linings
      seg(lk, a, b, y0 + hd - 0.02, y0 + hd, t + 0.004);                            // head lining
      if (!wide) for (const f of [-1, 1]) {   // architraves, 70 x 18 mm, both faces
        const o = f * (t / 2 + 0.009);
        seg('trim', a - 0.07, a, y0, y0 + hd + 0.07, 0.018, o); seg('trim', b, b + 0.07, y0, y0 + hd + 0.07, 0.018, o);
        seg('trim', a - 0.07, b + 0.07, y0 + hd, y0 + hd + 0.07, 0.018, o);
      }
    }
  };
  // kitchen run: charcoal handleless base and wall units, quartz worktop, stone splashback, LED strip; faces (fx, fz)
  const kitchenRun = (u, y, v, len, fx, fz, wallTop = 2.25) => {
    const ang = Math.atan2(fx, fz), K2 = (k, g, x, yy, z) => { g.translate(x, yy, z); g.rotateY(ang); g.translate(u, y, v); add(k, g); };
    K2('skirt', rb(len, 0.1, 0.5, 0.005), 0, 0.05, -0.05);
    K2('charcoal', rb(len, 0.76, 0.58, 0.006), 0, 0.48, 0);
    const n = Math.max(1, Math.round(len / 0.6)), dw = len / n;
    for (let i = 1; i < n; i++) K2('black', new THREE.BoxGeometry(0.004, 0.7, 0.004), -len / 2 + dw * i, 0.48, 0.292);
    K2('quartz', rb(len + 0.02, 0.03, 0.62, 0.005), 0, 0.875, 0.01);
    K2('splash', new THREE.BoxGeometry(len, 0.56, 0.015), 0, 1.17, -0.3);
    K2('charcoal', rb(len, 0.72, 0.35, 0.005), 0, wallTop - 0.36, -0.13);
    for (let i = 1; i < n; i++) K2('black', new THREE.BoxGeometry(0.004, 0.68, 0.004), -len / 2 + dw * i, wallTop - 0.36, 0.047);
    K2('led', new THREE.BoxGeometry(len - 0.06, 0.012, 0.025), 0, wallTop - 0.73, 0.02);
    // sink with a black swan-neck mixer, hob, built-in oven under it
    K2('black', rb(0.5, 0.006, 0.38, 0.003), len * 0.2, 0.892, 0.02);
    K2('black', new THREE.CylinderGeometry(0.012, 0.012, 0.3, 10), len * 0.2, 1.04, -0.2);
    { const arc = new THREE.TorusGeometry(0.09, 0.011, 8, 16, Math.PI); arc.rotateY(Math.PI / 2); K2('black', arc, len * 0.2, 1.19, -0.11); }
    K2('black', rb(0.6, 0.006, 0.5, 0.003), -len * 0.22, 0.892, 0.02);
    K2('black', rb(0.58, 0.58, 0.02, 0.004), -len * 0.22, 0.46, 0.3);
    K2('glassT', new THREE.BoxGeometry(0.46, 0.3, 0.005), -len * 0.22, 0.5, 0.312);
    // a few things on the worktop: chopping board, coffee machine in copper, a bottle
    K2('oakW', rb(0.3, 0.38, 0.02, 0.008), len * 0.38, 1.08, -0.27);
    K2('brass', rb(0.18, 0.3, 0.26, 0.02), len * 0.45, 1.04, -0.12);
    K2('glassT', new THREE.CylinderGeometry(0.035, 0.035, 0.28, 12), -len * 0.42, 1.03, -0.15);
  };
  // shower room: porcelain floor, beige large-format tiles, tray and glass screen, wall-hung WC, timber vanity, round brass mirror
  const shower = (u0, v0, u1, v1, y0, trayAt, ceilH = 2.4) => {
    box(u0, v0, u1, v1, y0, y0 + 0.012, 'porc');
    for (const [a, b, c, d] of [[u0, v0, u1, v0 + 0.015], [u0, v1 - 0.015, u1, v1], [u0, v0, u0 + 0.015, v1], [u1 - 0.015, v0, u1, v1]]) box(a, b, c, d, y0, y0 + Math.min(ceilH, 2.3), 'travertine');
    const [tu0, tv0, tu1, tv1] = trayAt; box(tu0, tv0, tu1, tv1, y0, y0 + 0.04, 'ceramic');
    const sv = (tv0 > v0 + 0.05) ? tv0 : tv1, su = (tu0 > u0 + 0.05) ? tu0 : tu1;
    if (Math.abs(tu1 - tu0) > Math.abs(tv1 - tv0)) box(tu0 + 0.05, sv - 0.005, tu0 + (tu1 - tu0) * 0.6, sv + 0.005, y0 + 0.04, y0 + 2.0, 'glassT');
    else box(su - 0.005, tv0 + 0.05, su + 0.005, tv0 + (tv1 - tv0) * 0.6, y0 + 0.04, y0 + 2.0, 'glassT');
    box(tu0 + 0.1, tv0 + 0.1, tu0 + 0.16, tv0 + 0.16, y0 + 1.0, y0 + 2.1, 'brass');   // brass shower riser
    const cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
    box(cu - 0.3, v0 + 0.02, cu + 0.3, v0 + 0.48, y0 + 0.55, y0 + 0.62, 'oakW'); box(cu - 0.22, v0 + 0.08, cu + 0.22, v0 + 0.42, y0 + 0.62, y0 + 0.74, 'ceramic');
    const mir = new THREE.CylinderGeometry(0.32, 0.32, 0.02, 40); mir.rotateX(Math.PI / 2); put('brass', mir, cu, y0 + 1.45, v0 + 0.03);
    const mi2 = new THREE.CylinderGeometry(0.3, 0.3, 0.02, 40); mi2.rotateX(Math.PI / 2); put('mirror', mi2, cu, y0 + 1.45, v0 + 0.04);
  };
  // four-poster bed in black steel with linen, oak bedsides with lamps
  const posterBed = (u, y, v, fx, fz, w = 1.4, posts = true, sides = [-1, 1], halfW = null) => {
    K.at(u, y, v, [fx, fz]); bed(K, { w, fab: 'linenGrey', throwM: 'charcoalF', pillow2: 'linen' });
    const ang = Math.atan2(fx, fz), L = 2.05;
    if (posts) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const g = new THREE.BoxGeometry(0.04, 2.1, 0.04); g.translate(sx * (w / 2 + 0.07), 1.05, sz * (L / 2 + 0.02)); g.rotateY(ang); g.translate(u, y, v); add('black', g); }
    for (const sz of [-1, 1]) { const g = new THREE.BoxGeometry(w + 0.18, 0.04, 0.04); g.translate(0, 2.1, sz * (L / 2 + 0.02)); g.rotateY(ang); g.translate(u, y, v); add('black', g); }
    for (const sx of [-1, 1]) { const g = new THREE.BoxGeometry(0.04, 0.04, L + 0.08); g.translate(sx * (w / 2 + 0.07), 2.1, 0); g.rotateY(ang); g.translate(u, y, v); add('black', g); }
    }
    const half = halfW || (w / 2 + 0.36), back = 0.8, px = -fz, pz = fx;   // bedsides either side at the head
    for (const s of sides) { K.at(u + px * s * half - fx * back, y, v + pz * s * half - fz * back, [fx, fz]); bedside(K); }
  };
  const floorLamp = (u, y, v) => {   // brass arc floor lamp with a linen drum
    put('black', new THREE.CylinderGeometry(0.15, 0.17, 0.03, 24), u, y + 0.015, v);
    put('brass', new THREE.CylinderGeometry(0.012, 0.012, 1.55, 8), u, y + 0.8, v);
    put('linen', new THREE.CylinderGeometry(0.2, 0.22, 0.28, 28, 1, true), u, y + 1.62, v);
  };
  const artOn = (u, y, v, fx, fz, w, h, key = 'black') => {   // framed canvas (the renders swap in the art itself)
    const ang = Math.atan2(fx, fz); const g = new THREE.BoxGeometry(w + 0.08, h + 0.08, 0.035); g.rotateY(ang); g.translate(u + fx * 0.02, y, v + fz * 0.02); add(key, g);
    const c = new THREE.BoxGeometry(w, h, 0.01); c.rotateY(ang); c.translate(u + fx * 0.04, y, v + fz * 0.04); add('travertine', c);
  };

  // a softer, fuller bed (Charlie, 30 Nov: "improve the quality of the bed... that looks like a completely fake bed", "fix the
  // pillows"): an upholstered headboard in oatmeal linen on a slim black frame, a deep mattress, a duvet that falls over the
  // sides, four plump pillows and two cushions, a throw across the foot; oak bedsides with lamps
  const softBed = (u, y, v, fx, fz, w = 1.5, sides = [-1, 1], halfW = null, hb = 1.12) => {
    const ang = Math.atan2(fx, fz), L = 2.05, P = (k, g, x, yy, z, rx = 0, rz = 0) => { if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, yy, z); g.rotateY(ang); g.translate(u, y, v); add(k, g); };
    const pil = (pw, ph, pd) => { const g = new THREE.SphereGeometry(0.5, 24, 14); g.scale(pw, ph, pd); return g; };
    P('black', rb(w + 0.08, 0.2, L + 0.04, 0.02), 0, 0.18, 0);                                  // base frame
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P('black', new THREE.BoxGeometry(0.04, 0.1, 0.04), sx * (w / 2 - 0.02), 0.05, sz * (L / 2 - 0.04));
    P('linen', rb(w, 0.26, L - 0.04, 0.08), 0, 0.41, 0.01);                                     // mattress
    P('linen', rb(w + 0.12, 0.09, L - 0.5, 0.045), 0, 0.575, 0.24);                             // duvet, falling over the sides
    for (const sx of [-1, 1]) P('linen', rb(0.05, 0.3, L - 0.5, 0.025), sx * (w / 2 + 0.035), 0.44, 0.24);
    P('linen', rb(w + 0.12, 0.13, 0.3, 0.06), 0, 0.6, -L / 2 + 0.6);                           // turned-down top
    P('grey', rb(w + 0.16, 0.03, 0.5, 0.014), 0, 0.635, L / 2 - 0.4);                          // a soft grey throw over the foot
    for (const sx of [-1, 1]) P('grey', rb(0.03, 0.26, 0.5, 0.012), sx * (w / 2 + 0.08), 0.5, L / 2 - 0.4);
    const pw = w / 2 - 0.06;
    for (const sx of [-1, 1]) { P('linen', pil(pw, 0.2, 0.42), sx * (pw / 2 + 0.03), 0.7, -L / 2 + 0.28, -0.55); P('linen', pil(pw - 0.04, 0.18, 0.38), sx * (pw / 2 + 0.03), 0.72, -L / 2 + 0.42, -0.4); }
    P('oakW', pil(0.42, 0.16, 0.36), -0.2, 0.74, -L / 2 + 0.6, -0.3, 0.1); P('grey', pil(0.36, 0.15, 0.3), 0.22, 0.73, -L / 2 + 0.64, -0.3, -0.12);
    P('black', rb(w + 0.24, hb, 0.06, 0.02), 0, 0.04 + hb / 2, -L / 2 - 0.09);                  // headboard frame (hb: its height)
    P('linen', rb(w + 0.14, hb - 0.12, 0.07, 0.04), 0, 0.06 + hb / 2, -L / 2 - 0.05);           // upholstered panel
    const half = halfW || (w / 2 + 0.36), back = 0.78, px = -fz, pz = fx;
    for (const s2 of sides) { K.at(u + px * s2 * half - fx * back, y, v + pz * s2 * half - fz * back, [fx, fz]); bedside(K); }
  };
  // black-and-white prints in thin oak frames, as the Print House flats (they replace the black-edged canvases: "what's that with
  // black lines around... the picture?")
  const printOn = (u, y, v, fx, fz, w, h, k) => {
    const ang = Math.atan2(fx, fz); const g = new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.025); g.rotateY(ang); g.translate(u + fx * 0.015, y, v + fz * 0.015); add('oakW', g);
    const c = new THREE.BoxGeometry(w - 0.06, h - 0.06, 0.006); c.rotateY(ang); c.translate(u + fx * 0.03, y, v + fz * 0.03); add('bw' + k, c);
    piece('art', u, y - 1.6, v, fx, fz, { w, h, yc: 1.6, bw: k });
  };

  for (const u of units) {
    if (u.status === 'Sold') continue;   // sold homes stay empty inside (Charlie, 16 Dec: "empty plot 1")
    if (u.plot === 1) {
      // ---------------- Plot 1, lower ground floor (+52.00), 2.5 m ceilings
      const y0 = 0.05, H = 2.5;
      // floors: oak LVT in the living room and hall, sisal in the bedroom
      box(-18.3, 0.42, -13.1, 4.48, y0 - 0.04, y0, 'lvt'); box(-16.0, 4.48, -10.67, 7.86, y0 - 0.04, y0, 'lvt');
      box(-13.0, 0.42, -10.67, 4.48, y0 - 0.04, y0 + 0.008, 'sisal');
      // partitions: living | bedroom, the south wall of both with doors, the bathroom and utility off the hall
      wall(-13.05, 0.42, -13.05, 4.48, y0, H, [[2.95, 3.85]]);
      wall(-18.4, 4.53, -10.67, 4.53, y0, H, [[4.15, 5.0]], 0.12);
      wall(-13.2, 6.1, -10.67, 6.1, y0, H, [[0.25, 1.05]]);
      wall(-13.2, 6.1, -13.2, 7.86, y0, H);
      wall(-15.3, 6.6, -14.0, 6.6, y0, H); wall(-14.0, 6.6, -14.0, 7.86, y0, H);
      wall(-16.0, 4.53, -16.0, 7.86, y0, H);
      // the two big sashes have segmental arched heads that rise past the 2.5 m ceiling: inside, the curve over the square sash
      // read as a gap ("a square window and a curved hole... it should actually be filled in"), so the head is plastered in
      for (const cu of [-14.27, -12.0]) box(cu - 0.66, 0.4, cu + 0.66, 0.44, 2.39, y0 + H, 'plaster');
      // kitchen along the living room's south wall, facing the window
      kitchenRun(-15.95, y0, 4.12, 3.5, 0, -1);
      // a plastered ceiling over the whole flat (the boarded slab above read dark and heavy), following the curved front wall
      { const pts = [[-10.67, 0.42]], R = CIRC.r - 0.42;
        for (let v = 0.42; v <= 4.53 + 1e-6; v += 0.41) { const dv = v - CIRC.c[1]; pts.push([CIRC.c[0] - Math.sqrt(R * R - dv * dv), v]); }
        pts.push([-16.0, 4.53], [-16.0, 7.86], [-10.67, 7.86]);
        const g = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)))); g.rotateX(Math.PI / 2); g.translate(0, y0 + H - 0.012, 0); add('plaster', g); }
      // living (Charlie, 2 Nov: the cloud sofa in the middle made it look tiny): a straight bouclé sofa against the bedroom wall, the coffee
      // table and rug in front, a round table for two in the window corner by the curved wall, the floor kept open between them
      { const su = -13.57, sv = 1.9, L = 2.0;   // sofa: back to the partition, facing the curved wall
        const S = (k, g, du, yy, dv) => put(k, g, su + du, y0 + yy, sv + dv);
        S('boucle', rb(0.84, 0.4, L, 0.06), 0.02, 0.2, 0);                                   // base and seat
        S('boucle', rb(0.22, 0.5, L, 0.08), 0.33, 0.62, 0);                                  // back
        for (const s of [-1, 1]) S('boucle', rb(0.86, 0.6, 0.16, 0.07), 0, 0.3, s * (L / 2 - 0.08));   // arms
        for (const s of [-1, 1]) S('boucle', rb(0.62, 0.14, L / 2 - 0.2, 0.06), -0.05, 0.46, s * (L / 4 - 0.04));   // seat cushions
        for (const [dv, c] of [[-0.62, 'linen'], [0.6, 'leather']]) { const g = rb(0.14, 0.4, 0.4, 0.06); g.rotateZ(0.2); S(c, g, 0.12, 0.72, dv); }
        piece('sofa', su, y0, sv, -1, 0, { len: L });
        // coffee table: a round fluted oak drum in front of the sofa (the tan leather slab on brass legs read as a big brown box;
        // Charlie, 30 Nov: "improve the tables")
        const tu = -14.62, tv = sv;
        put('oakW', new THREE.CylinderGeometry(0.42, 0.42, 0.04, 48), tu, y0 + 0.4, tv);
        for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2; put('oakW', new THREE.CylinderGeometry(0.021, 0.021, 0.38, 6), tu + Math.cos(a) * 0.24, y0 + 0.19, tv + Math.sin(a) * 0.24); }
        put('glassT', new THREE.CylinderGeometry(0.05, 0.05, 0.18, 14), tu, y0 + 0.51, tv - 0.12); put('ceramic', new THREE.CylinderGeometry(0.04, 0.035, 0.07, 12), tu + 0.15, y0 + 0.455, tv + 0.1);
        put('walnut', rb(0.24, 0.04, 0.18, 0.004), tu - 0.12, y0 + 0.44, tv + 0.14);
        piece('coffee', tu, y0, tv, 0, 1);
        // one plain wool rug, no border or inner line (the banded rug read as carpet laid on carpet: Charlie, 30 Nov "odd carpet layering")
        box(-15.45, 1.0, -13.45, 2.8, y0, y0 + 0.012, 'rugP');
        // art over the sofa, a brass floor lamp in the corner by the window, a big plant in the curve by the kitchen
        printOn(-13.1, y0 + 1.6, sv - 0.55, -1, 0, 0.5, 0.7, 0); printOn(-13.1, y0 + 1.6, sv + 0.55, -1, 0, 0.5, 0.7, 2);
        floorLamp(-13.45, y0, 0.66);
        piece('lamp', -13.45, y0, 0.66, 0, 1);
        piece('plant', -17.75, y0, 3.0, 0, 1, { big: true });
        // round dining table for two in the window corner, chairs either side along the window wall
        // a proper-size oak table and two full-size chairs (Charlie, 30 Nov: "that chair's tiny"), the table a little bigger
        K.at(-16.05, y0, 1.3, [1, 0]); { const t = new THREE.CylinderGeometry(0.47, 0.47, 0.035, 40); t.translate(0, 0.75, 0); t.applyMatrix4(K.m); add('oakW', t); const st = new THREE.CylinderGeometry(0.05, 0.06, 0.72, 14); st.translate(0, 0.36, 0); st.applyMatrix4(K.m); add('black', st); const ft = new THREE.CylinderGeometry(0.25, 0.27, 0.03, 30); ft.translate(0, 0.015, 0); ft.applyMatrix4(K.m); add('black', ft); }
        const big = () => K.m.scale(new THREE.Vector3(1.12, 1.12, 1.12));
        K.at(-16.05, y0, 0.66, [0, 1]); big(); chair(K, { fab: 'linenGrey' }); K.at(-16.05, y0, 1.94, [0, -1]); big(); chair(K, { fab: 'linenGrey' });
        piece('dining', -16.05, y0, 1.3, 1, 0);
        // (no curtains: the two linen panels read as white posts either side of the window; Charlie, 30 Nov)
      }
      // bedroom (Charlie, 30 Nov: "door in front of bed what": the door opened right beside the head of the bed): the bed's head is
      // now under the window with a low headboard, so the door opens onto clear floor past the foot; a bedside on the party-wall side,
      // a print on the end wall facing the bed, a plant in the far corner
      softBed(-11.8, y0, 1.6, 0, 1, 1.35, [-1], 0.9, 0.82);    // one bedside, on the party-wall side (u = -10.9)
      printOn(-11.8, y0 + 1.5, 4.47, 0, -1, 0.7, 0.5, 1);
      piece('plant', -11.0, y0, 4.12, 0, 1, { big: false });
      // shower room and utility
      shower(-13.15, 6.15, -10.72, 7.81, y0, [-11.62, 6.15, -10.72, 7.81]);
      box(-15.2, 6.65, -14.6, 7.3, y0, y0 + 0.9, 'charcoal'); box(-15.2, 6.65, -14.6, 7.3, y0 + 0.9, y0 + 0.93, 'quartz');
      pieces.forEach(p => p.plot = 1);
    }
    if (u.plot === 13) {
      // ---------------- Plot 13, third floor in the roof (+65.74), vaulted ceilings
      const y0 = UBL_LEVELS[4] + 0.05, flat = UBL_LEVELS[4] + 2.62;
      const ceil = (uu, vv) => ublCeil13(uu, vv);
      // the updated one-bed plan (Unit 13 sales deck, "Floorplan"; Charlie, 1 Dec: "used to be a two bed... make sure you've got the
      // updated plan"): living, kitchen and dining open across both sides of the spine, the bedroom under the eaves behind the
      // kitchen, out to the curved front, the shower room beyond it
      const cU = (vv) => CIRC.c[0] - Math.sqrt(CIRC.r * CIRC.r - (vv - CIRC.c[1]) ** 2);   // the inside of the curved front at v
      for (let vv = 0.3; vv < 5.1 - 1e-3; vv += 0.1) box(cU(vv) - 0.25, vv, -13.6, Math.min(5.1, vv + 0.1), y0 - 0.04, y0, 'lvt');   // out under the curved front (it stopped 1 m short by the kitchen; ends inside the wall so no notches show)
      box(-13.47, 0.3, -10.24, 5.4, y0 - 0.04, y0, 'lvt');
      for (let vv = 5.1; vv < 7.86 - 1e-3; vv += 0.1) box(cU(vv) - 0.25, vv, -14.8, Math.min(7.86, vv + 0.1), y0 - 0.04, y0 + 0.004, 'sisal');
      box(-14.75, 5.1, -13.6, 7.86, y0 - 0.04, y0, 'lvt');
      // the vaulted plaster ceiling: a height field under both slopes and the flat crown, open at the rooflights
      { const u0 = -20.9, u1 = -10.2, v0 = 0.2, v1 = 9.5, du = 0.15, dv = 0.15, pos = [];   // (from -19.2 it stopped short of the curve behind the bed)
        // the grid runs on into the masonry of the curved front and the garden wall, so its stepped edge is buried in the wall
        // (inside the room it showed as a white zigzag along the top of the brick)
        const inside = (uu, vv) => (CIRC.r - Math.hypot(uu - CIRC.c[0], vv - CIRC.c[1])) > 0.04 && vv > 0.04;
        for (let a = u0; a < u1 - 1e-3; a += du) for (let b = v0; b < v1 - 1e-3; b += dv) {
          const cu = a + du / 2, cv = b + dv / 2; if (!inside(cu, cv) || underRL(cu, cv, 0.08)) continue;
          const p = [[a, b], [a + du, b], [a + du, b + dv], [a, b + dv]].map(([x, z]) => [x, ceil(x, z), z]);
          pos.push(...p[0], ...p[2], ...p[1], ...p[0], ...p[3], ...p[2]);
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); add('plaster', g);
        // each Velux: a crisp plaster lining round the opening (covering the stepped edge of the ceiling grid), splayed reveals up to
        // the window, a pale timber frame and the bright pane
        const quad = (k, P0, P1, P2, P3) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([...P0, ...P1, ...P2, ...P0, ...P2, ...P3], 3)); q.computeVertexNormals(); add(k, q); };
        for (const [ru, rv, nu, nv] of RL13) {
          const tu = -nv, tv = nu, su = -nu, sv = -nv;   // along the eaves; up the slope (plan)
          const C = (a, b, dy = 0) => { const uu = ru + tu * a + su * b, vv = rv + tv * a + sv * b; return [uu, ceil(uu, vv) - 0.012 + dy, vv]; };
          const A = RLW, B = RLL, E = 0.2, D = 0.17;   // the pane stays under the slates (0.28 above the ceiling): at 0.3 it was above them and read black
          // lining band round the opening, on the ceiling
          // (the bottom edge sits on the knee wall now, so the band below it only runs back into the wall top: no white strip on the brick)
          const Eb = 0.12;
          quad('plaster', C(-A - E, -B - Eb), C(A + E, -B - Eb), C(A, -B), C(-A, -B)); quad('plaster', C(-A, B), C(A, B), C(A + E, B + E), C(-A - E, B + E));
          quad('plaster', C(-A - E, -B - Eb), C(-A, -B), C(-A, B), C(-A - E, B + E)); quad('plaster', C(A, -B), C(A + E, -B - Eb), C(A + E, B + E), C(A, B));
          // reveals up to the frame (the lower one horizontal-ish, the upper one vertical, as a real Velux lining)
          const T = (a, b) => { const p = C(a, b); return [p[0] - su * 0.12 * Math.sign(b || 1) * 0, p[1] + D, p[2]]; };
          quad('plaster', C(-A, -B), C(A, -B), T(A - 0.04, -B + 0.12), T(-A + 0.04, -B + 0.12)); quad('plaster', C(-A, B), T(-A + 0.04, B), T(A - 0.04, B), C(A, B));
          quad('plaster', C(-A, -B), T(-A + 0.04, -B + 0.12), T(-A + 0.04, B), C(-A, B)); quad('plaster', C(A, -B), C(A, B), T(A - 0.04, B), T(A - 0.04, -B + 0.12));
          // a white frame round the bright pane, in the plane of the roof slope
          const o0 = [-A + 0.04, -B + 0.12], o1 = [A - 0.04, B], i0 = [-A + 0.12, -B + 0.2], i1 = [A - 0.12, B - 0.08];
          quad('plaster', T(o0[0], o0[1]), T(o1[0], o0[1]), T(i1[0], i0[1]), T(i0[0], i0[1])); quad('plaster', T(i0[0], i1[1]), T(i1[0], i1[1]), T(o1[0], o1[1]), T(o0[0], o1[1]));
          quad('plaster', T(o0[0], o0[1]), T(i0[0], i0[1]), T(i0[0], i1[1]), T(o0[0], o1[1])); quad('plaster', T(i1[0], i0[1]), T(o1[0], o0[1]), T(o1[0], o1[1]), T(i1[0], i1[1]));
          const lift = (p) => [p[0], p[1] + 0.01, p[2]];
          quad('sky', lift(T(i0[0], i0[1])), lift(T(i1[0], i0[1])), lift(T(i1[0], i1[1])), lift(T(i0[0], i1[1])));
        }
      }
      // partitions up to the vault
      wall(-10.57, 0.35, -10.57, 7.86, y0, 0, [], 0.24, ceil);   // on the building's party wall (x -10.57; at -10.3 its 1.4 m plaster stub stood inside the room)                    // the party wall to Plot 14 right up to the ceiling (it stopped at 1.4 m and the roof void showed black over it)
      wall(-13.6, 0.3, -13.6, 5.46, y0, 0, [[2.3, 4.3]], 0.26, ceil);   // a 2 m opening: living and dining read as one room, as the plan   // on to the hall wall: a slit at the corner showed the hall through it (Charlie, 1 Dec)           // the masonry spine between living room and bedroom
      { const s1 = cU(5.13) - 0.12, off = -17.7 - s1; wall(s1, 5.13, -13.6, 5.13, y0, 0, [[3.0 + off, 3.9 + off]], 0.12, ceil); }   // kitchen wall / bedroom, from the curved front
      wall(-13.6, 5.4, -10.24, 5.4, y0, 0, [[0.4, 1.2]], 0.1, ceil);          // bedroom | hall
      wall(-14.75, 5.19, -14.75, 7.86, y0, 0, [[0.84, 1.64]], 0.1, ceil);   // bedroom | hall, clear of the kitchen-wall doorway
      wall(-13.6, 6.55, -10.24, 6.55, y0, 0, [[0.3, 1.1]], 0.1, ceil);        // shower room
      { const s0 = cU(7.86) - 0.12, off = -18.7 - s0; wall(s0, 7.86, -14.7, 7.86, y0, 0, [[1.5 + off, 2.3 + off]], 0.1, ceil); }
      // the front door at the end of the hall: a black four-panel door, shut, in a dark frame (the stair void showed black through the open end)
      wall(-14.72, 7.86, -13.55, 7.86, y0, 0, [[0.14, 1.04]], 0.1, ceil);
      { const a = -14.58, b = -13.68, t0 = 7.86 - 0.025, hd = 2.03; box(a, t0, b, t0 + 0.05, y0 + 0.01, y0 + hd, 'door');
        for (const [p0, p1, q0, q1] of [[0.12, 0.78, 0.18, 0.95], [0.12, 0.78, 1.08, 1.88]]) for (const [m0, m1] of [[a + p0 * 0.9 / 0.9, a + 0.43], [a + 0.47, b - 0.12]]) {
          for (const f of [-1, 1]) box(m0, 7.86 + f * 0.026 - 0.004, m1, 7.86 + f * 0.026 + 0.004, y0 + q0, y0 + q1, 'black'); }
        put('brass', new THREE.CylinderGeometry(0.012, 0.012, 0.14, 10).rotateZ(Math.PI / 2), b - 0.08, y0 + 1.0, 7.86 - 0.06); }   // the bedroom's back wall from the curved front, shower-room door in it
      // kitchen and living in the corner
      kitchenRun(-15.9, y0, 4.78, 3.0, 0, -1, Math.min(2.3, ceil(-15.9, 4.6) - y0 - 0.15));
      { // green velvet sofa against the angled wall, facing into the room
        const su = -15.55, sv = 2.05, len = 2.15;
        const S = (k, g, x, y, z) => { g.translate(x, y, z); g.rotateY(Math.PI / 2); g.translate(su, y0, sv); add(k, g); };
        S('velvetG', rb(len, 0.26, 0.95, 0.06), 0, 0.23, 0); for (const sx of [-1, 1]) S('velvetG', rb(0.22, 0.6, 0.95, 0.09), sx * (len / 2 - 0.11), 0.35, 0);
        S('velvetG', rb(len - 0.4, 0.5, 0.24, 0.1), 0, 0.6, -0.36); for (const sx of [-0.45, 0.45]) S('velvetG', rb(0.85, 0.16, 0.66, 0.07), sx, 0.43, 0.1);
        for (const sx of [-1, 1]) S('walnut', new THREE.CylinderGeometry(0.02, 0.015, 0.1, 8), sx * (len / 2 - 0.08), 0.05, 0.35);
        piece('sofa', su, y0, sv, 1, 0, { len });
        // round fluted walnut coffee table, two mid-century armchairs opposite
        const tu = -14.45, tv = 2.05;
        put('walnut', new THREE.CylinderGeometry(0.45, 0.45, 0.04, 40), tu, y0 + 0.4, tv);
        for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; put('walnut', new THREE.CylinderGeometry(0.02, 0.02, 0.38, 6), tu + Math.cos(a) * 0.22, y0 + 0.19, tv + Math.sin(a) * 0.22); }
        put('glassT', new THREE.CylinderGeometry(0.05, 0.05, 0.18, 14), tu, y0 + 0.51, tv - 0.12); put('ceramic', new THREE.CylinderGeometry(0.04, 0.035, 0.07, 12), tu + 0.15, y0 + 0.455, tv + 0.1);
        piece('coffee', tu, y0, tv, 0, 1);
        for (const dv of [-0.62, 0.62]) {
          const au = -13.95, av = tv + dv, A = (k, g, x, y, z) => { g.translate(x, y, z); g.rotateY(-Math.PI / 2 + (dv > 0 ? 0.3 : -0.3)); g.translate(au, y0, av); add(k, g); };
          A('grey', rb(0.6, 0.12, 0.58, 0.05), 0, 0.42, 0.02); A('grey', rb(0.58, 0.48, 0.1, 0.05), 0, 0.72, -0.27);
          for (const sx of [-1, 1]) { A('walnut', rb(0.05, 0.05, 0.66, 0.015), sx * 0.33, 0.6, 0.0); A('walnut', new THREE.BoxGeometry(0.035, 0.6, 0.035), sx * 0.31, 0.3, 0.26); A('walnut', new THREE.BoxGeometry(0.035, 0.75, 0.035), sx * 0.31, 0.37, -0.28); }
          A('rugD', rb(0.38, 0.36, 0.1, 0.04), 0, 0.68, -0.18);
        }
        piece('armchair', -13.95, y0, tv + 0.62, -1, 0);
        box(-15.15, 1.25, -13.75, 2.85, y0, y0 + 0.012, 'rugW');
        // walnut sideboard, dark dining table for two near the angled wall, a big leafy plant
        // (no walnut sideboard: it stood in the middle of the room in front of the kitchen as a "big brown box"; Charlie, 30 Nov)
        // (no kitchen table for two in front of the kitchen now: the dining table is at the far end, through the spine)
        printOn(-13.73, y0 + 1.6, 1.2, -1, 0, 0.5, 0.7, 1); printOn(-13.73, y0 + 1.6, 1.9, -1, 0, 0.5, 0.7, 0);
        piece('plant', -13.95, y0, 0.75, 0, 1, { big: true });
      }
      // bedroom on the garden side under the rooflights: the bed's head clear of the party wall (its head and a bedside stood
      // through the wall: "whatever that is in the wall"), no four-poster frame under the slope (Charlie, 30 Nov)
      { // the dining end east of the spine: an oak table for six-ish (four chairs), rug, a charcoal sideboard on the party wall, two
        // black dome pendants over the table, a print and a plant
        const tu = -12.07, tv = 2.95;
        K.at(tu, y0, tv, [0, 1]); { const t = rb(0.95, 0.04, 1.8, 0.012); t.translate(0, 0.745, 0); t.applyMatrix4(K.m); add('oakW', t);
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const l = new THREE.BoxGeometry(0.05, 0.725, 0.05); l.translate(sx * 0.4, 0.3625, sz * 0.8); l.applyMatrix4(K.m); add('black', l); } }
        for (const dv of [-0.45, 0.45]) for (const sd of [-1, 1]) { K.at(tu + sd * 0.72, y0, tv + dv, [-sd, 0]); chair(K, { fab: 'linenGrey' }); }
        piece('dining', tu, y0, tv, 0, 1);
        box(-13.15, 1.75, -11.0, 4.15, y0, y0 + 0.012, 'rugW');
        // a low charcoal sideboard under the slope at the end of the table
        box(-12.85, 0.42, -11.3, 0.86, y0, y0 + 0.72, 'charcoal'); box(-12.87, 0.4, -11.28, 0.88, y0 + 0.72, y0 + 0.75, 'quartz');
        for (const uu of [-12.33, -11.82]) box(uu - 0.002, 0.86, uu + 0.002, 0.865, y0 + 0.06, y0 + 0.7, 'black');
        put('ceramic', new THREE.CylinderGeometry(0.09, 0.07, 0.26, 18), -12.55, y0 + 0.88, 0.62); put('glassT', new THREE.CylinderGeometry(0.05, 0.05, 0.2, 14), -11.6, y0 + 0.85, 0.65);
        printOn(-10.69, y0 + 1.6, 2.95, -1, 0, 0.9, 0.65, 0);
        for (const dv of [-0.45, 0.45]) {
          const top = ceil(tu, tv + dv) - 0.01;
          put('black', new THREE.CylinderGeometry(0.004, 0.004, top - (y0 + 1.95), 6), tu, (top + y0 + 1.95) / 2, tv + dv);
          put('black', new THREE.SphereGeometry(0.2, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), tu, y0 + 1.75, tv + dv);
        }
        piece('plant', -11.05, y0, 4.95, -1, 0, { big: true });
      }
      // a one-bedroom home now (Charlie, 30 Nov: "it's a one bed... get rid of that eaves room"): the space under the eaves behind
      // the kitchen is fitted storage, tall charcoal cupboards along the back wall and a low run under the slope
      // the bedroom (updated plan): the bed's head towards the curved front, its foot to the door from the hall (no door beside the
      // head: Charlie, 30 Nov), bedsides each side, a charcoal wardrobe on the kitchen wall, a print facing the bed, a plant
      softBed(-18.45, y0, 6.42, 1, 0, 1.5, [-1, 1], 1.0);
      box(-16.25, 7.22, -14.86, 7.81, y0, y0 + 2.2, 'charcoal');
      box(-15.555, 7.215, -15.551, 7.22, y0 + 0.05, y0 + 2.15, 'black');
      for (const uu of [-15.66, -15.45]) box(uu - 0.006, 7.19, uu + 0.006, 7.22, y0 + 0.9, y0 + 1.3, 'black');
      printOn(-16.7, y0 + 1.5, 5.19, 0, 1, 0.6, 0.8, 1);
      box(-19.1, 5.3, -16.75, 7.55, y0, y0 + 0.012, 'rugW');   // a pale rug out past the foot of the bed
      { const b0 = -17.22, b1 = -16.88; box(b0, 5.95, b1, 6.89, y0 + 0.4, y0 + 0.45, 'oakW');   // an oak bench at the foot of the bed
        for (const uu of [b0 + 0.03, b1 - 0.03]) for (const vv of [5.99, 6.85]) box(uu - 0.015, vv - 0.015, uu + 0.015, vv + 0.015, y0, y0 + 0.4, 'black'); }
      piece('plant', -15.15, y0, 5.6, 0, 1, { big: false });
      // two shower rooms
      shower(-13.55, 6.6, -10.69, 7.81, y0, [-11.65, 6.6, -10.69, 7.81], 2.3);
      shower(-18.55, 7.91, -16.15, 9.3, y0, [-17.3, 8.4, -16.15, 9.3], 2.2);
      pieces.forEach(p => { if (p.plot == null) p.plot = 13; });
    }
  }
  const grp = new THREE.Group(); grp.name = 'ublFit' + F; grp.userData.pieces = pieces;
  for (const [k, list] of Object.entries(G)) { const g = mergeGeometries(finishUV(list.map(x => x.index ? x.toNonIndexed() : x), M[k]).map(x => { if (!x.attributes.uv) x.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2)); if (!x.attributes.normal) x.computeVertexNormals(); return x; }), false); if (!g) continue; const me = new THREE.Mesh(g, M[k]); me.castShadow = me.receiveShadow = !['glassT', 'sky', 'led'].includes(k); me.name = 'ublfit_' + k; grp.add(me); }
  for (const [k, list] of Object.entries(K.b)) { const g = mergeGeometries(list.map(x => (x.index ? x.toNonIndexed() : x)), false); if (!g || !FM[k.split('@')[0]]) continue; const me = new THREE.Mesh(g, FM[k.split('@')[0]]); me.castShadow = me.receiveShadow = true; me.name = 'ublfurn_' + k; grp.add(me); }
  return grp;
}
