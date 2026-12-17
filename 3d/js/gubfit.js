// 13–15 Great Underbank: the two flats (15A on the first floor, 15B on the second) fitted out from Gannon Works' proposed plans
// L(-2)002 P03 and section L(-3)001 P02, with the Charter House / Underbank Lofts finishes (no developer spec or CGI yet):
// oak floors, charcoal handleless kitchens, bouclé sofas, soft beds, sisal in the bedrooms. 15B is open to the roof with the old
// trusses shown, as the section proposes. Built in the model's plan frame (x = u along the front, z = v back from it, y above GF).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { CUT } from './materials.js?v=1796680000';
import { Kit, bed, bedside, chair } from './furniture.js?v=1796680000';
import { GUB_LEVELS } from './gub_data.js?v=1796680000';
import { plankTexture, weaveTexture, tileTexture, stoneTexture, rugTexture, finishUV } from './finishes.js?v=1796680000';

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
    walnut: m('#5d3d26', 0.42), sage: m('#9a9f68', 0.55), joist: m('#8a6848', 0.7), boards: m('#9a7b5e', 0.8), oakW: m('#b88a5c', 0.5), grey: m('#a7a39c', 0.9), linen: m('#ece7df', 0.95), ceramic: m('#ffffff', 0.08), chrome: m('#cfd2d5', 0.22, 1), mirror: m('#e6eaec', 0.04, 1),
    bw0: tx(new THREE.TextureLoader().load('assets/tex/bw_photo_0.jpg', (t) => { t.colorSpace = THREE.SRGBColorSpace; }), 0.6), bw1: tx(new THREE.TextureLoader().load('assets/tex/bw_photo_1.jpg', (t) => { t.colorSpace = THREE.SRGBColorSpace; }), 0.6), bw2: tx(new THREE.TextureLoader().load('assets/tex/bw_photo_2.jpg', (t) => { t.colorSpace = THREE.SRGBColorSpace; }), 0.6),
    trim: m('#2b2d31', 0.45), plaster: m('#f3f0eb', 0.95), sky: new THREE.MeshStandardMaterial({ color: '#000000', emissive: '#dfeaf5', emissiveIntensity: 1, roughness: 1, metalness: 0, envMapIntensity: 0, clippingPlanes: [CUT], side: THREE.DoubleSide }),   // the sky in each Velux, lit by itself; a standard (not basic) material so the 360 export keeps it rugP: tx(rugTexture({ base: '#cdc3b4', band: '#cdc3b4', line: '#cdc3b4' }), 1), rugW: tx(rugTexture({ base: '#c4b8a6', band: '#a59886', line: '#6b5f52' }), 1), rugD: tx(rugTexture({ base: '#5f574e', band: '#7b7064', line: '#d8ccb6' }), 1),
  };
  return MATS;
}
const rb = (w, h, d, r = 0.02) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
export function buildGUBFitout(units, F, FH, FM) {
  const M = mats();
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
  const kitchenRun = (u, y, v, len, fx, fz, wallTop = 2.25, cab = 'charcoal') => {
    const ang = Math.atan2(fx, fz), K2 = (k, g, x, yy, z) => { g.translate(x, yy, z); g.rotateY(ang); g.translate(u, y, v); add(k, g); };
    K2('skirt', rb(len, 0.1, 0.5, 0.005), 0, 0.05, -0.05);
    K2(cab, rb(len, 0.76, 0.58, 0.006), 0, 0.48, 0);
    const n = Math.max(1, Math.round(len / 0.6)), dw = len / n;
    for (let i = 1; i < n; i++) K2('black', new THREE.BoxGeometry(0.004, 0.7, 0.004), -len / 2 + dw * i, 0.48, 0.292);
    K2('quartz', rb(len + 0.02, 0.03, 0.62, 0.005), 0, 0.875, 0.01);
    K2('splash', new THREE.BoxGeometry(len, 0.56, 0.015), 0, 1.17, -0.3);
    K2(cab, rb(len, 0.72, 0.35, 0.005), 0, wallTop - 0.36, -0.13);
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
  // the roof underside over 15B (absolute y in the plan frame): the slates run from the eaves (+8.93) at the front and rear
  // wall faces to the ridge (+11.43) over the spine; insulation and plaster under the rafters, about 0.3 m deep
  const yR = (v) => 8.63 + Math.min(Math.max(v, 0), Math.max(8 - v, 0)) * 0.625;
  // a door leaf in every opening (no "random holes": Charlie, 1 Dec), standing open against the wall on one side
  const leaf = (hu, hv, du, dv, w, y0, side = 1) => {   // hinge point, unit vector along the wall from the hinge, width, which face
    const nu = -dv * side, nv = du * side, g = new THREE.BoxGeometry(0.04, 2.03, w - 0.04);
    g.rotateY(Math.atan2(nu, nv)); g.translate(hu + nu * (w / 2) + du * 0.04, y0 + 1.015, hv + nv * (w / 2) + dv * 0.04); add('door', g);
    const h = new THREE.BoxGeometry(0.12, 0.018, 0.018); h.rotateY(Math.atan2(nu, nv)); h.translate(hu + nu * (w - 0.1) + du * 0.1, y0 + 1.0, hv + nv * (w - 0.1) + dv * 0.1); add('black', h);
  };
  for (const u of units) {
    const f = u.floor, L = GUB_LEVELS[f], y0 = L + 0.03, top = f === 2;
    const H = top ? 2.5 : 2.58;                               // 15A: 2.6 m to the plaster under the old floor; 15B: walls to the roof
    const cl = top ? (uu, vv) => yR(vv) : null;
    const LW = top ? 4.78 : 5.0;                              // living | dining wall (15B's sits clear of the second-floor sash)
    // ---- floors: oak in the living room, kitchen, lobby; sisal in the bedrooms; porcelain in the bathroom
    box(0.35, 0.35, 7.65, 4.15, y0 - 0.012, y0, 'lvt'); box(2.3, 4.35, 4.9, 7.65, y0 - 0.012, y0, 'lvt');
    box(4.9, 4.35, 7.65, 7.65, y0 - 0.012, y0 + 0.004, 'sisal'); box(0.35, 8.4, 3.5, 12.0, y0 - 0.012, y0 + 0.004, 'sisal');
    box(0.35, 4.35, 2.3, 7.65, y0 - 0.012, y0, 'lvt'); box(2.45, 7.65, 3.3, 8.4, y0 - 0.012, y0, 'lvt');
    // ---- partitions (Gannon Works L(-2)002): the old wall between living and dining kept with a wide opening; the stair
    // enclosure with the flat's front door; bathroom; bedroom 1; the cupboard behind the stair
    wall(LW, 0.35, LW, 4.15, y0, H, [[1.1, 2.7]], 0.12, cl);
    wall(2.3, 4.35, 2.3, 7.65, y0, H, [[0.55, 1.4]], 0.1, cl); leaf(2.3, 4.9, 0, 1, 0.85, y0, -1);
    wall(0.35, 7.0, 2.3, 7.0, y0, H, [], 0.1, cl);
    box(0.4, 7.05, 2.25, 7.6, y0, y0 + 2.2, 'charcoal');                                   // utility cupboard (14)
    wall(4.9, 4.35, 4.9, 7.65, y0, H, [[2.3, 3.1]], 0.1, cl); leaf(4.9, 6.65, 0, 1, 0.8, y0, 1);
    const BH = top ? 2.4 : H;                                                              // 15B's bathroom: walls and a ceiling below the roof
    wall(3.6, 4.35, 3.6, 6.45, y0, BH, [], 0.1); wall(3.6, 6.45, 4.9, 6.45, y0, BH, [[0.5, 1.25]], 0.1); leaf(4.1, 6.45, 1, 0, 0.75, y0, 1);
    if (top) box(3.55, 4.35, 4.95, 6.5, y0 + BH, y0 + BH + 0.03, 'plaster');
    leaf(2.55, 4.25, 1, 0, 0.9, y0, -1);                                                    // lobby -> living, in the spine wall
    leaf(2.45, 8.0, 1, 0, 0.85, y0, 1);                                                     // lobby -> bedroom 2, in the old rear wall
    // the chimney breast on the south party wall (kept)
    box(0.35, 1.35, 0.8, 3.0, y0, top ? yR(1.35) : y0 + H, 'wall');
    // ---- plaster lining on the inside of the old brick shell (front, rear, party and outrigger walls), cut round the sashes and
    // the doors into the outrigger, so the rooms read plastered, not bare street brick (17 Dec draft 360s)
    { const Y0 = y0 - 0.01, tA = (v) => (top ? yR(v) : y0 + H) + 0.01;
      const lin = (fix, alongU, a0, a1, holes, yTop, side) => {   // a lining on the plane u = fix (alongU false) or v = fix (alongU true)
        const cuts = [a0]; for (const h of holes) cuts.push(Math.max(a0, h[0]), Math.min(a1, h[1])); cuts.push(a1); cuts.sort((p, q) => p - q);
        const put1 = (a, b, ya, yb) => { if (b - a < 0.02 || yb - ya < 0.02) return; if (alongU) box(a, fix, b, fix + side * 0.015, ya, yb, 'plaster'); else box(fix, a, fix + side * 0.015, b, ya, yb, 'plaster'); };
        for (let i = 0; i < cuts.length - 1; i++) { const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2, h = holes.find(q => m > q[0] && m < q[1]);
          const steps = alongU ? 1 : Math.max(1, Math.ceil((b - a) / 0.5));
          for (let k = 0; k < steps; k++) { const sa = a + (b - a) * k / steps, sb = a + (b - a) * (k + 1) / steps, yt = yTop((sa + sb) / 2);
            if (h) { put1(sa, sb, Y0, h[2]); put1(sa, sb, h[3], yt); } else put1(sa, sb, Y0, yt); } } };
      const fr = top ? [[6.11, 7.31, 6.47, 8.03], [1.89, 3.09, 6.47, 8.03]] : [[0.69, 1.89, 3.82, 5.65], [3.41, 4.61, 3.82, 5.65], [6.11, 7.31, 3.82, 5.65]];
      const re = top ? [[6.1, 7.0, 6.6, 8.0]] : [[5.0, 5.9, 4.0, 5.6], [6.6, 7.5, 4.0, 5.6]];
      const door = [2.4, 3.35, Y0, y0 + 2.1];
      lin(0.41, true, 0.31, 7.69, fr, () => tA(0.41), 1);                                  // front
      lin(7.59, true, 0.31, 7.69, [...re, door], () => tA(7.59), -1);                     // rear, main side
      lin(0.31, false, 0.41, 7.59, [], tA, 1); lin(7.69, false, 0.41, 7.59, [], tA, -1);    // party walls
      const oTop = () => top ? 8.76 : y0 + H + 0.01;                                         // bedroom 2, in the outrigger
      lin(8.01, true, 0.31, 3.49, [door], oTop, 1); lin(11.99, true, 0.31, 3.49, [], oTop, -1);
      lin(0.41, false, 8.01, 11.99, [], oTop, 1); lin(3.49, false, 8.01, 11.99, [top ? [10.0, 10.9, 6.5, 7.7] : [10.0, 10.9, 4.0, 5.5]], oTop, -1);
    }
    // ---- ceilings: 15A plastered flat; 15B open to the roof with the old trusses shown (section A-A), bedroom 2 flat
    if (!top) {                                               // 15A: the original timber ceiling on show, joists over boards (brochure, 16 Dec)
      box(0.35, 0.35, 7.65, 7.65, y0 + H, y0 + H + 0.02, 'boards'); box(0.35, 8.0, 3.5, 12.0, y0 + H, y0 + H + 0.02, 'plaster');
      for (let ju = 0.75; ju < 7.4; ju += 0.45) box(ju - 0.04, 0.4, ju + 0.04, 7.6, y0 + H - 0.16, y0 + H, 'joist');
    }
    else {
      for (const [va, vb] of [[0.3, 4.15], [4.35, 7.7]]) {   // sloped plaster lining, each side of the spine
        const ya = yR(va), yb = yR(vb), g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute([0.3, ya, va, 7.7, ya, va, 7.7, yb, vb, 0.3, ya, va, 7.7, yb, vb, 0.3, yb, vb], 3)); g.computeVertexNormals(); add('plaster', g);
      }
      for (const tu of [2.0, 6.1]) {                         // the trusses: tie at the wall plate, principal rafters, struts
        box(tu - 0.06, 0.35, tu + 0.06, 7.65, 8.7, 8.9, 'walnut');
        for (const [va, vb] of [[0.35, 4.0], [4.5, 7.65]]) {
          const pa = [va, yR(va) - 0.08], pb = [vb, yR(vb) - 0.08], len = Math.hypot(pb[0] - pa[0], pb[1] - pa[1]);
          const g = new THREE.BoxGeometry(0.12, 0.16, len); g.rotateX(-Math.atan2(pb[1] - pa[1], pb[0] - pa[0])); g.translate(tu, (pa[1] + pb[1]) / 2, (pa[0] + pb[0]) / 2); add('walnut', g);
          const sv = (va + vb) / 2, s2 = new THREE.BoxGeometry(0.1, 0.1, 1.0); s2.rotateX(va < 4 ? 0.9 : -0.9); s2.translate(tu, (8.9 + yR(sv)) / 2 - 0.05, sv + (va < 4 ? 0.3 : -0.3)); add('walnut', s2);
        }
      }
      box(0.35, 8.0, 3.5, 12.0, 8.75, 8.77, 'plaster');      // bedroom 2, under the outrigger roof
    }
    // ---- living room: sofa facing the chimney breast, an oak drum table, a plain wool rug, a lamp, prints and plants
    { const su = 3.65, sv = 2.25, Ls = 2.1; const S = (k, g, du, yy, dv) => put(k, g, su + du, y0 + yy, sv + dv);
      S('boucle', rb(0.84, 0.4, Ls, 0.06), 0.02, 0.2, 0); S('boucle', rb(0.22, 0.5, Ls, 0.08), 0.33, 0.62, 0);
      for (const s of [-1, 1]) S('boucle', rb(0.86, 0.6, 0.16, 0.07), 0, 0.3, s * (Ls / 2 - 0.08));
      for (const s of [-1, 1]) S('boucle', rb(0.62, 0.14, Ls / 2 - 0.2, 0.06), -0.05, 0.46, s * (Ls / 4 - 0.04));
      for (const [dv, c] of [[-0.62, 'linen'], [0.6, 'leather']]) { const g = rb(0.14, 0.4, 0.4, 0.06); g.rotateZ(0.2); S(c, g, 0.12, 0.72, dv); }
      piece('sofa', su, y0, sv, -1, 0, { len: Ls });
      const tu = 2.35; put('oakW', new THREE.CylinderGeometry(0.42, 0.42, 0.04, 48), tu, y0 + 0.4, sv);
      for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2; put('oakW', new THREE.CylinderGeometry(0.021, 0.021, 0.38, 6), tu + Math.cos(a) * 0.24, y0 + 0.19, sv + Math.sin(a) * 0.24); }
      put('glassT', new THREE.CylinderGeometry(0.05, 0.05, 0.18, 14), tu, y0 + 0.51, sv - 0.12); piece('coffee', tu, y0, sv, 0, 1);
      box(1.35, 1.2, 3.25, 3.3, y0, y0 + 0.012, 'rugP');
      printOn(0.82, y0 + 1.55, 2.175, 1, 0, 0.6, 0.8, 0);                                   // over the chimney breast
      floorLamp(4.4, y0, 0.75); piece('lamp', 4.4, y0, 0.75, 0, 1);
      piece('plant', 1.05, y0, 3.65, 0, 1, { big: true });
    }
    // ---- kitchen and dining: a charcoal run along the north party wall, a round oak table for four in the window
    kitchenRun(7.35, y0, 2.25, 3.3, -1, 0, 2.25, top ? 'oakW' : 'sage');   // 15A sage green, 15B oak (brochure CGIs)
    { const du = top ? 5.95 : 6.05, dv = 1.35;
      K.at(du, y0, dv, [1, 0]); { const t = new THREE.CylinderGeometry(0.55, 0.55, 0.035, 40); t.translate(0, 0.75, 0); t.applyMatrix4(K.m); add('oakW', t); const st = new THREE.CylinderGeometry(0.06, 0.07, 0.72, 14); st.translate(0, 0.37, 0); st.applyMatrix4(K.m); add('oakW', st); }
      for (const [cu, cv, fx, fz] of [[du - 0.72, dv, 1, 0], [du + 0.72, dv, -1, 0], [du, dv + 0.72, 0, -1]]) { K.at(cu, y0, cv, [fx, fz]); K.m.scale(new THREE.Vector3(1.1, 1.1, 1.1)); chair(K, { fab: 'linenGrey' }); }
      piece('dining', du, y0, dv, 1, 0);
    }
    // ---- bedroom 1: bed head to the north party wall, fitted wardrobe on the spine wall
    softBed(6.55, y0, 6.2, -1, 0, 1.4, [-1, 1], 0.95);
    box(5.0, 4.36, 7.55, 4.92, y0, y0 + 2.2, 'charcoal'); for (const uu of [5.85, 6.7]) box(uu - 0.002, 4.92, uu + 0.002, 4.925, y0 + 0.05, y0 + 2.15, 'black');
    printOn(7.62, y0 + 1.55, 6.2, -1, 0, 0.7, 0.5, 1); piece('plant', 5.2, y0, 7.35, 0, 1, { big: false });
    // ---- bathroom
    shower(3.65, 4.4, 4.85, 6.4, y0, [3.65, 5.4, 4.3, 6.4], top ? 2.35 : 2.4);
    // ---- bedroom 2, in the outrigger
    softBed(1.42, y0, 10.9, 1, 0, 1.35, [-1, 1], 0.85, 0.9);
    printOn(0.37, y0 + 1.55, 10.9, 1, 0, 0.6, 0.45, 2); piece('plant', 3.2, y0, 8.7, 0, 1, { big: false });
    pieces.forEach(p => { if (p.plot == null) p.plot = u.plot; });
  }
  const grp = new THREE.Group(); grp.name = 'gubFit' + F; grp.userData.pieces = pieces;
  for (const [k, list] of Object.entries(G)) { const g = mergeGeometries(finishUV(list.map(x => x.index ? x.toNonIndexed() : x), M[k]).map(x => { if (!x.attributes.uv) x.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2)); if (!x.attributes.normal) x.computeVertexNormals(); return x; }), false); if (!g) continue; const me = new THREE.Mesh(g, M[k]); me.castShadow = me.receiveShadow = !['glassT', 'sky', 'led'].includes(k); me.name = 'gubfit_' + k; grp.add(me); }
  for (const [k, list] of Object.entries(K.b)) { const g = mergeGeometries(list.map(x => (x.index ? x.toNonIndexed() : x)), false); if (!g || !FM[k.split('@')[0]]) continue; const me = new THREE.Mesh(g, FM[k.split('@')[0]]); me.castShadow = me.receiveShadow = true; me.name = 'gubfurn_' + k; grp.add(me); }
  return grp;}
