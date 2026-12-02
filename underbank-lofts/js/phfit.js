// The Print House flats fitted out on the cut-away floors: partitions, shower rooms, kitchens, beds and living rooms
// for the four types (1A, 1B, 1C, 2A), read off the Ollier Smurthwaite type plans (A817_C_201B–213B).
// Each type is laid out in its own frame: L runs from the big window into the flat, W from the kitchen wall across.
// Built in the Print House model's plan frame (x = u, z = -v), so the group sits inside the model's transform.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { CUT } from './materials.js?v=1796290000';
import { plankTexture, weaveTexture, tileTexture, finishUV } from './finishes.js?v=1796290000';
import { Kit, sofa, armchair, bed, bedside, wardrobe, kitchen, chair, diningTable, coffeeTable, rug, pot } from './furniture.js?v=1796290000';
import { phTopY, phSide, PH_SIDE, PH_PLAN } from './ph_data.js?v=1796290000';

// which side of each main-block slot its kitchen runs along (kitchens pair back to back across the party walls)
const KSIDE = { 2: 0, 3: 1, 4: 0, 5: 1, 6: 0, 7: 1 };

// wall rectangles [L0, W0, L1, W1]; rooms; furniture in the type's frame (face = [dL, dW] the way the piece looks)
const TYPES = {
  '1B': { len: 10.2, wid: 3.8, gal: [{ L: 4.95, s0: 1.2, s1: 3.72, f: -1 }, { W: 3.74, s0: 0.45, s1: 4.95, f: -1, frames: false }],
    walls: [[4.95, 1.1, 5.05, 3.8], [5.0, 1.05, 5.5, 1.15], [6.3, 1.05, 7.2, 1.15], [6.45, 1.1, 6.55, 3.8], [7.15, 1.1, 7.25, 3.8]],
    tile: [[5.05, 1.15, 6.45, 3.8], [6.55, 1.15, 7.15, 3.8]], carpet: [[7.25, 0, 10.2, 3.8]],
    bath: { r: [5.05, 1.15, 6.45, 3.8], shower: 'W1' },
    kitchen: [0.5, 4.3], dining: [1.15, 2.2], sofa: { at: [3.4, 3.33], face: [0, -1], len: 2.0, back: 0.45 }, coffee: [3.4, 2.35], rug: [3.4, 2.45, 2.0, 1.7],
    beds: [{ at: [8.7, 2.77], face: [0, -1], w: 1.5 }], wardrobe: { at: [8.7, 0.32], face: [0, 1], len: 1.4 }, arm: { at: [0.75, 3.15], face: [0.6, -0.8] },
    doors: [{ at: [7.2, 0.12, 7.2, 1.1], hingeA: true, wd: 0.74 }, { at: [5.5, 1.1, 6.3, 1.1] }] },
  // the end two bed, redrawn from the type plan (Charlie, 18 Nov: the corner by the gable is the plant room, not the flat): L is the
  // depth from the street face (v), W runs from the party wall towards the gable (u - 20.592), both at true scale. Living-kitchen
  // along the party wall; bedroom 2 behind the second street window; bedroom 1 in the wing with its narrow window; ensuite and
  // a lobby between; the bathroom and hall by the front door on the walkway; the plant room (tanks) in the south-east corner
  '2A': { len: 11.57, wid: 7.924, gal: [{ W: 3.85, s0: 3.15, s1: 5.4, f: -1 }],
    floors: [[0.02, 0.02, 8.5, 3.9], [8.5, 0.02, 11.55, 3.9], [0.02, 3.9, 6.12, 7.9], [2.62, 7.9, 6.12, 9.92]],
    walls: [[0.35, 3.85, 2.25, 3.95], [3.1, 3.85, 5.45, 3.95], [6.05, 3.85, 11.4, 3.95], [3.1, 3.95, 3.2, 7.92],
      [3.2, 5.05, 4.25, 5.15], [5.05, 5.05, 5.3, 5.15], [5.2, 3.95, 5.3, 5.15], [6.05, 3.95, 6.15, 9.95],
      [8.45, 2.0, 8.55, 3.85], [8.55, 1.9, 9.3, 2.0], [10.1, 1.9, 11.4, 2.0]],
    tile: [[8.55, 2.0, 11.2, 3.85], [3.2, 3.95, 5.2, 5.05]], carpet: [[0.35, 3.95, 3.1, 7.8], [3.2, 5.15, 6.05, 9.85], [2.7, 7.95, 3.2, 9.85]],
    bath: { r: [8.55, 2.0, 11.2, 3.85], shower: 'L1' }, bath2: { r: [3.2, 3.95, 5.2, 5.05], shower: 'W0' },
    kitchen: [3.6, 7.7], dining: [6.7, 2.45], sofa: { at: [3.7, 2.0], face: [-1, 0], len: 2.0, back: 0.5 }, coffee: [2.65, 2.0], rug: [2.7, 2.0, 1.9, 2.3],
    beds: [{ at: [1.75, 7.05], face: [0, -1], w: 1.4 }, { at: [4.6, 8.95], face: [0, -1], w: 1.5 }], wardrobe: { at: [3.55, 6.3], face: [1, 0], len: 1.6 },
    plant: [[6.2, 4.0, 11.5, 7.88, 0.02], [6.5, 4.4, 8.3, 7.5, 1.6], [8.7, 4.4, 9.7, 5.4, 1.4], [9.9, 6.1, 11.2, 7.5, 1.2]],
    // door leaves in every opening (Charlie, 1 Dec: "random corridor holes")
    doors: [{ at: [2.25, 3.9, 3.1, 3.9] }, { at: [5.45, 3.9, 6.05, 3.9] }, { at: [4.25, 5.1, 5.05, 5.1] }, { at: [9.3, 1.95, 10.1, 1.95] }] },
  '1C': { len: 10.2, wid: 5.2, gal: [{ W: 4.84, s0: 0.75, s1: 3.3, f: -1, c: 2.5 }],   // the end wall's inside face (0.36 m thick)
    walls: [[3.35, 3.0, 3.45, 5.2], [4.4, 2.95, 6.2, 3.05], [6.15, 1.8, 6.25, 5.2], [5.35, 1.8, 5.45, 3.0], [5.4, 1.75, 6.2, 1.85], [7.2, 1.75, 9.3, 1.85], [9.25, 1.8, 9.35, 5.2]],
    tile: [[3.45, 3.05, 6.15, 5.2]], carpet: [[6.25, 1.85, 9.25, 5.2]],
    bath: { r: [3.45, 3.05, 6.15, 5.2], shower: 'L1' },
    kitchen: [0.6, 4.2], dining: [1.25, 2.2], sofa: { at: [2.5, 4.7], face: [0, -1], len: 2.0, back: 0.48 }, coffee: [2.5, 3.7], rug: [2.5, 3.7, 1.9, 1.7],
    // the bed's head on the inner wall, not on the end wall: its sage wall and print stood outside the narrow casement and blocked
    // the view out (Charlie, 1 Dec: "blocked windows... no view out the window")
    beds: [{ at: [8.18, 3.7], face: [-1, 0], w: 1.4 }], wardrobe: { at: [8.6, 2.2], face: [0, 1], len: 1.2 },
    arm: { at: [1.24, 4.11], face: [0.7, -0.7] }, fig: [0.67, 3.48], doors: [{ at: [3.45, 3.0, 4.4, 3.0] }, { at: [6.2, 1.8, 7.2, 1.8] }] },   // the armchair and the fig stand clear of the 45° chamfer at the street corner
  '1A': { len: 9.6, wid: 4.3, gal: [{ endW: true, s0: 0.5, s1: 4.8, f: -1, c: 3.2 }],   // W set per flat: the end wall (Plot 1 slot) or the party wall
    walls: [[4.85, 0, 4.95, 0.9], [4.85, 1.6, 4.95, 3.05], [4.9, 3.0, 5.3, 3.1], [6.0, 3.0, 6.5, 3.1], [6.45, 0, 6.55, 3.1], [4.9, 0.85, 6.5, 0.95], [6.5, 3.05, 8.6, 3.15]],
    tile: [[4.95, 0.95, 6.45, 3.0]], carpet: [[6.55, 0, 9.6, 3.05]],
    bath: { r: [4.95, 0.95, 6.45, 3.0], shower: 'W1' },
    kitchen: [1.8, 4.7], dining: [0.85, 1.7], sofa: { at: [3.2, 3.85], face: [0, -1], len: 2.0, back: 0.43 }, coffee: [3.2, 2.85], rug: [3.2, 2.9, 1.9, 1.6],
    // the bed's head on the party (or gable) wall: against the walkway wall its sage wall and print covered the bedroom window
    beds: [{ at: [8.1, 1.17], face: [0, 1], w: 1.4 }], wardrobe: { at: [7.2, 2.75], face: [0, -1], len: 1.0 },
    doors: [{ at: [4.9, 0.9, 4.9, 1.6] }, { at: [5.3, 3.05, 6.0, 3.05] }, { at: [8.6, 3.1, 9.5, 3.1] }] },
};

// the top floor in the mansard, dressed as the Apt 37 CGIs (unit selection pack, 'Top Floor Living room 1A 4th flr'): a
// near-black green feature wall along the kitchen side, charcoal handleless kitchen with wall units, LED strip and black
// vertical tiles, a long pale-oak TV bench on the same wall, light grey sofa under three black-and-white prints, a shaggy cream
// rug and oak coffee table, an oak table with wishbone chairs by the roof window, a tripod lamp and a fiddle-leaf fig.
// Bedrooms: sisal carpet, black V-groove panelling behind the bed, black four-panel doors in dark architraves.
const TOPT = {
  '1B': { kitchen: [0.55, 3.0], sink: 1.3, hob: 2.35, tv: [3.2, 4.85], sofa: { at: [3.95, 3.1], face: [0, -1], len: 2.0, back: 0.46 }, coffee: [3.95, 1.75],
    rug: [3.95, 2.05, 1.9, 1.45], arm: null, diningR: [1.75, 2.55], lamp: [2.5, 3.33], fig: [0.85, 3.25], art3: [3.3, 3.95, 4.6],
    beds: [{ at: [8.55, 2.6], face: [0, -1], w: 1.5 }],
    doors: [{ at: [7.2, 0.12, 7.2, 1.1], hingeA: true, wd: 0.74 }, { at: [5.5, 1.1, 6.3, 1.1] }],   // bedroom (opening along W, swung back to the wall), shower room
    cams: { living: [3.0, 1.55], bedroom: [7.75, 0.95] } },
};

let MATS = null;
function mats() {
  if (MATS) return MATS;
  const m = (c, r = 0.6, mt = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt, clippingPlanes: [CUT], ...extra });
  MATS = { panel: m('#cbc1b2', 0.62), tileWall: m('#ffffff', 0.25, 0, { map: tileTexture({ base: '#3d3f42', grout: '#2b2c2e', w: 0.6, h: 0.3, nx: 2, ny: 4, gloss: true }) }), blackM: m('#1d1e20', 0.35, 0.6), wall: m('#e4e0d9', 0.9), cap: m('#2f2925', 0.9), tile: m('#ffffff', 0.35, 0, { map: tileTexture({ base: '#959a9d', grout: '#7c8184' }) }), carpet: m('#ffffff', 1, 0, { map: weaveTexture({ base: '#bdb1a3', size: 0.3, carpet: true }) }), lvt: m('#ffffff', 0.42, 0, { map: plankTexture({ base: '#dcc8aa', seed: 7 }) }), ceramic: m('#ffffff', 0.08), chrome: m('#d8dadd', 0.25, 1),
    glass: new THREE.MeshStandardMaterial({ color: '#cfe6e2', roughness: 0.05, transparent: true, opacity: 0.35, clippingPlanes: [CUT] }), oak: m('#a87b4f', 0.45), tank: m('#d9dcde', 0.5), mirror: m('#e6eaec', 0.05, 1),
    // the top floor (Apt 37 CGIs)
    feature: m('#cdc7bd', 0.9), kitchenK: m('#7f8386', 0.55), kitchenW: m('#b9bcbc', 0.5), walnut: m('#5d4434', 0.5), rail: m('#bdb4a6', 0.6), frameW: m('#6e5442', 0.5), lvtT: m('#ffffff', 0.45, 0, { map: plankTexture({ base: '#d8c4a6', seed: 7 }) }), sisal: m('#ffffff', 1, 0, { map: weaveTexture({ base: '#a99479', size: 0.3, carpet: true }) }), quartz: m('#2a2b2d', 0.22), shadow: m('#0c0c0d', 0.8), oakP: m('#d8bf9c', 0.5), tvB: m('#060708', 0.08, 0.3),
    splash: m('#ffffff', 0.18, 0, { map: tileTexture({ base: '#9b9d9d', grout: '#c4c4c1', w: 0.075, h: 0.3, nx: 8, ny: 2, gloss: true }) }),
    shag: m('#ffffff', 1, 0, { map: weaveTexture({ base: '#ece3d3', size: 0.06, carpet: true }) }), doorB: m('#17181a', 0.42), arch: m('#252a28', 0.55),
    led: new THREE.MeshStandardMaterial({ color: '#fff3dc', emissive: new THREE.Color('#ffd9a3'), emissiveIntensity: 1.8, clippingPlanes: [CUT] }),
    glow: new THREE.MeshStandardMaterial({ color: '#fff7ea', emissive: new THREE.Color('#ffe3bb'), emissiveIntensity: 1.1, clippingPlanes: [CUT] }),
    bw0: bwMat(0), bw1: bwMat(1), bw2: bwMat(2),
    // the Specification & Finishes mood boards (A817): near-black painted wall below a black dado rail, white mounts in black frames,
    // a jute rug, black enamel pendants with filament bulbs
    bedWall: m('#a7af9d', 0.9),   // the deep sage above the bed panelling (Charlie, 19 Nov: the bedrooms want character, not white boxes)
    darkWall: m('#d5d0c8', 0.9), mount: m('#f2efe8', 0.85), jute: m('#ffffff', 1, 0, { map: weaveTexture({ base: '#b59c76', size: 0.05, carpet: true }) }), enamel: m('#1b1c1e', 0.32, 0.25),
    bulb: new THREE.MeshStandardMaterial({ color: '#fff4e0', emissive: new THREE.Color('#ffc978'), emissiveIntensity: 2.2, clippingPlanes: [CUT] }) };
  return MATS;
}

function bwMat(k) {   // the black-and-white prints (assets/tex/bw_photo_k.jpg, made by gen/gen_bw_photos.py)
  const t = new THREE.TextureLoader().load('assets/tex/warm_art_' + k + '.jpg'); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, clippingPlanes: [CUT] });
}
// a wishbone chair (local: front +z): oak frame, paper-cord seat, the bent back rail and the Y splat
function wishbone(K) {
  const C = (r, h) => new THREE.CylinderGeometry(r, r * 0.85, h, 8);
  K.put('oatmeal', new THREE.BoxGeometry(0.42, 0.035, 0.38), 0, 0.44, 0.01);
  for (const sx of [-1, 1]) { K.put('oakPale', C(0.017, 0.44), sx * 0.2, 0.22, 0.18); K.put('oakPale', C(0.017, 0.74), sx * 0.19, 0.37, -0.17, 0, -0.06); }
  const rail = new THREE.TorusGeometry(0.21, 0.016, 6, 18, Math.PI); rail.rotateX(Math.PI / 2); rail.rotateY(Math.PI); K.put('oakPale', rail, 0, 0.72, -0.08);
  K.put('oakPale', new THREE.BoxGeometry(0.05, 0.24, 0.014), 0, 0.6, -0.19, 0, -0.08);
}
// a tripod floor lamp with a linen drum shade
function tripod(K) {
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4, g = new THREE.CylinderGeometry(0.012, 0.012, 1.42, 6); g.rotateX(-0.16); g.rotateY(a); g.translate(Math.sin(a) * 0.11, 0.7, Math.cos(a) * 0.11); K.put('oakPale', g); }
  K.put('shade', new THREE.CylinderGeometry(0.2, 0.22, 0.32, 24, 1, true), 0, 1.52, 0);
}

export function buildPHFitout(units, F, FH, FM) {
  const M = mats();
  const G = {}, G2 = {}; const addM = (k, g) => (G[k] ||= []).push(g.index ? g.toNonIndexed() : g), addS = (k, g) => (G2[k] ||= []).push(g.index ? g.toNonIndexed() : g);
  const KM = new Kit(), KS = new Kit();
  const pieces = [], piecesS = [];   // where the photoreal renders swap in designer pieces (model frame)
  // the side block is turned 11.7° to the main block: its flats are fitted out square in its own frame (x = s, z = -t), then turned
  const SIDEM = new THREE.Matrix4().makeBasis(new THREE.Vector3(PH_SIDE.ex[0], 0, -PH_SIDE.ex[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-PH_SIDE.ey[0], 0, PH_SIDE.ey[1])).setPosition(PH_SIDE.o[0], 0, -PH_SIDE.o[1]);
  for (const u of units) {
    const side = !!u.side, add = side ? addS : addM, K = side ? KS : KM, pcs = side ? piecesS : pieces;
    const topAt = side ? (a, b) => phTopY(...phSide(a, b)) : phTopY;
    const T0 = TYPES[u.type]; if (!T0) continue;
    const TOP = F === 4, T = TOP && TOPT[u.type] ? { ...T0, ...TOPT[u.type] } : T0;
    const [u0, v0, u1, v1] = side ? u.fpS : u.fp, y0 = F * FH + 0.05, wallH = FH - 0.25;
    // the type's frame -> plan (u, v) -> model (x = u, z = -v); the type plans are stretched to the flat's footprint (A817_C_204B)
    const k0 = KSIDE[u.slot] === 0, sL = side ? (u1 - u0) / T.len : (v1 - v0) / T.len, sW = side ? (v1 - v0) / T.wid : (u1 - u0) / T.wid;
    const P = side ? (L, W) => [u0 + L * sL, v0 + W * sW] : (L, W) => [k0 ? u0 + W * sW : u1 - W * sW, v0 + L * sL];
    const D = side ? (dL, dW) => [dL, -dW] : (dL, dW) => [k0 ? dW : -dW, -dL];
    const X = (L, W) => { const [uu, vv] = P(L, W); return [uu, -vv]; };
    const box = (L0, W0, L1, W1, ya, yb, k) => {
      const [ax, az] = X(L0, W0), [bx, bz] = X(L1, W1);
      const sx = Math.max(0.01, Math.abs(bx - ax)), sz = Math.max(0.01, Math.abs(bz - az));
      // under the mansard everything tall is cut to the sloping ceiling (segmented so the top can follow the slope)
      const cl = TOP && yb > y0 + 0.75, g = cl ? new THREE.BoxGeometry(sx, Math.max(0.01, yb - ya), sz, Math.max(1, Math.ceil(sx / 0.12)), 1, Math.max(1, Math.ceil(sz / 0.12))) : new THREE.BoxGeometry(sx, Math.max(0.01, yb - ya), sz);
      g.translate((ax + bx) / 2, (ya + yb) / 2, (az + bz) / 2);
      if (cl) { const p = g.attributes.position; let any = false; for (let i = 0; i < p.count; i++) { const lim = topAt(p.getX(i), -p.getZ(i)) + 0.01; if (p.getY(i) > lim) { p.setY(i, Math.max(lim, ya)); any = true; } } if (any) g.computeVertexNormals(); }
      add(k, g);
    };
    const at = (L, W, face) => { const [x, z] = X(L, W); K.at(x, y0, z, D(face[0], face[1])); };
    const piece = (t, L, W, face, o = {}) => { const [x, z] = X(L, W), [fx, fz] = D(face[0], face[1]); pcs.push({ t, x, y: y0, z, fx, fz, plot: u.plot, ...o }); };
    for (const [cl, cw] of [[0, 0], [T.len, 0], [0, T.wid], [T.len, T.wid]]) piece('corner', cl, cw, [0, 1], { L: cl, W: cw });   // the flat's frame in the model (for placing the photoreal cameras)
    // partitions, floors
    for (const [L0, W0, L1, W1] of T.walls) box(L0, W0, L1, W1, y0, y0 + wallH, 'wall');
    // the 1C's living room has a 45° chamfer at its street corner: its boards stop at that wall (a plain box poked out past it)
    const chamf = !side && u.type === '1C' ? PH_PLAN.C1 + PH_PLAN.CH : null;
    const floorBox = (L0, W0, L1, W1, ya, yb, k) => {
      if (chamf == null) return box(L0, W0, L1, W1, ya, yb, k);
      const inside = (q) => q[0] + q[1] - chamf;   // >= 0 inside the flat
      const ring = [P(L0, W0), P(L1, W0), P(L1, W1), P(L0, W1)], out = [];
      ring.forEach((a, i) => { const b = ring[(i + 1) % 4], fa = inside(a), fb = inside(b); if (fa >= 0) out.push(a); if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } });
      if (out.length < 3) return;
      const area = out.reduce((s2, q, i) => { const r2 = out[(i + 1) % out.length]; return s2 + q[0] * r2[1] - r2[0] * q[1]; }, 0);
      const pts = (area < 0 ? out.slice().reverse() : out).map(([uu, vv]) => new THREE.Vector2(uu, vv));
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts), { depth: yb - ya, bevelEnabled: false, curveSegments: 1 });
      g.rotateX(-Math.PI / 2); g.translate(0, ya, 0); g.clearGroups();   // (u, v, h) -> (x = u, y = h, z = -v)
      add(k, mergeVertices(g));
    };
    for (const r of T.floors || [[0.02, 0.02, T.len - 0.02, T.wid - 0.02]]) floorBox(r[0], r[1], r[2], r[3], y0 - 0.012, y0 + 0.004, TOP ? 'lvtT' : 'lvt');   // pale oak boards through the flat (as the CGIs); tiles and carpet sit on top
    for (const r of T.tile) box(r[0], r[1], r[2], r[3], y0, y0 + 0.012, 'tile');
    for (const r of T.carpet) box(r[0], r[1], r[2], r[3], y0, y0 + 0.01, TOP ? 'sisal' : 'carpet');
    // kitchen along the W = 0 wall
    const w0 = side && v0 < 0.01 ? 0.35 : 0.12;   // the kitchen wall's face (the flank wall by the core is thicker)
    if (TOP) {
      // feature wall, then a handleless charcoal run: plinth, doors with a shadow gap, dark quartz top, black vertical-tile splashback,
      // wall units with an LED strip under them wherever the slope leaves the height, oven under the hob, a matt black tap
      const [ka, kb] = T.kitchen, kw = w0 + 0.6, sink = T.sink ?? ka + (kb - ka) * 0.7, hob = T.hob ?? ka + (kb - ka) * 0.3;
      const Lend = { '1B': 4.94, '2A': 7.9, '1C': 4.6, '1A': 4.84 }[u.type] || kb + 0.4;
      box(0.36, w0, Lend, w0 + 0.006, y0, y0 + 2.9, 'feature');
      box(ka, w0 + 0.05, kb, kw - 0.06, y0, y0 + 0.1, 'shadow');
      const nd = Math.max(1, Math.round((kb - ka) / 0.6)), dw = (kb - ka) / nd;
      for (let i = 0; i < nd; i++) box(ka + i * dw + 0.002, w0 + 0.02, ka + (i + 1) * dw - 0.002, kw - 0.02, y0 + 0.1, y0 + 0.82, 'kitchenK');
      box(ka, kw - 0.03, kb, kw - 0.019, y0 + 0.82, y0 + 0.86, 'shadow');
      box(ka - 0.01, w0, kb + 0.01, kw + 0.02, y0 + 0.86, y0 + 0.9, 'quartz');
      { const a = Math.max(ka, 0.72); box(a, w0 + 0.006, kb, w0 + 0.014, y0 + 0.9, y0 + 1.45, 'splash'); }
      box(hob - 0.3, kw - 0.03, hob + 0.3, kw - 0.012, y0 + 0.16, y0 + 0.74, 'tvB'); box(hob - 0.28, kw - 0.035, hob + 0.28, kw - 0.01, y0 + 0.66, y0 + 0.7, 'chrome');
      box(hob - 0.29, w0 + 0.05, hob + 0.29, w0 + 0.55, y0 + 0.9, y0 + 0.906, 'tvB');
      box(sink - 0.25, w0 + 0.1, sink + 0.25, w0 + 0.5, y0 + 0.899, y0 + 0.905, 'blackM');
      box(sink - 0.02, w0 + 0.06, sink + 0.02, w0 + 0.1, y0 + 0.9, y0 + 1.24, 'blackM'); box(sink - 0.02, w0 + 0.06, sink + 0.02, w0 + 0.3, y0 + 1.2, y0 + 1.24, 'blackM');
      // wall units only where there is the height for them (the slope runs down to the knee wall by the window)
      let wa = kb; for (let L = ka; L < kb; L += 0.05) { const [pu, pv] = P(L, w0 + 0.35); if (topAt(pu, pv) - y0 > 2.3) { wa = Math.min(kb, Math.ceil((L - ka) / 0.3) * 0.3 + ka); break; } }
      if (kb - wa > 0.25) {
        const nw = Math.max(1, Math.round((kb - wa) / 0.6)), ww = (kb - wa) / nw;
        for (let i = 0; i < nw; i++) box(wa + i * ww + 0.002, w0, wa + (i + 1) * ww - 0.002, w0 + 0.35, y0 + 1.45, y0 + 2.25, 'kitchenW');
        box(wa + 0.02, w0 + 0.3, kb - 0.02, w0 + 0.33, y0 + 1.44, y0 + 1.452, 'led');
      }
    } else { const [ka, kb] = T.kitchen, len = kb - ka; at((ka + kb) / 2, 0.31, [0, 1]); const [sx, sz] = X(ka + len * 0.7, 0.31), [hx, hz] = X(ka + len * 0.25, 0.31);
      kitchen(K, { len, col: 'charcoalK', sink: K.localX(sx, sz), hob: K.localX(hx, hz) }); }
    // dining for two, living
    if (T.diningR) {   // an oak table for four by the roof window, wishbone chairs
      const [L, W] = T.diningR; box(L - 0.55, W - 0.38, L + 0.55, W + 0.38, y0 + 0.71, y0 + 0.745, 'oakP');
      for (const [a, b] of [[-0.5, -0.33], [0.46, -0.33], [-0.5, 0.29], [0.46, 0.29]]) box(L + a, W + b, L + a + 0.04, W + b + 0.04, y0, y0 + 0.71, 'oakP');
      for (const dl of [-0.28, 0.28]) { at(L + dl, W - 0.58, [0, 1]); wishbone(K); at(L + dl, W + 0.58, [0, -1]); wishbone(K); }
    } else { const [L, W] = T.dining; at(L, W, [1, 0]); diningTable(K, { w: 0.8, d: 0.8, round: true, top: 'oakPale' }); at(L, W - 0.62, [0, 1]); chair(K, { fab: 'charcoalF' }); at(L, W + 0.62, [0, -1]); chair(K, { fab: 'charcoalF' }); }
    if (TOP) { const [L, W, w, d] = T.rug; box(L - w / 2, W - d / 2, L + w / 2, W + d / 2, y0, y0 + 0.028, 'shag'); }
    else { const [L, W, w, d] = T.rug; box(L - w / 2 - 0.1, W - d / 2 - 0.1, L + w / 2 + 0.1, W + d / 2 + 0.1, y0, y0 + 0.02, 'jute'); }   // a jute rug (A817 mood board)
    { const s = T.sofa; at(s.at[0], s.at[1], s.face); sofa(K, { len: s.len, fab: 'sand', cushions: ['taupe', 'linenGrey'] });   // the warm beige linen sofa of the Print House CGI (Charlie, 1 Dec)
      piece('sofa', s.at[0], s.at[1], s.face, { len: s.len, ...(TOP ? { fab: 'grey' } : {}) });
      if (T.art3) {   // three black-and-white prints in black frames over the sofa
        // on the party wall's face behind the sofa; frame then print stand out from the wall towards the room (they were the
        // wrong way round, so the frames hid the prints: black squares in the 360s)
        const wf = s.face[1] < 0 ? T.wid - 0.06 / sW : 0.06 / sW;
        T.art3.forEach((L, i) => {
          box(L - 0.28, wf, L + 0.28, wf + 0.03 * s.face[1], y0 + 1.32, y0 + 2.08, 'frameW');
          box(L - 0.25, wf + 0.03 * s.face[1], L + 0.25, wf + 0.034 * s.face[1], y0 + 1.35, y0 + 2.05, 'bw' + ((u.plot + i) % 3));
          piece('art', L, wf, s.face, { w: 0.5, h: 0.7, yc: 1.7, bw: (u.plot + i) % 3 });
        });
      } else if (!(T.gal || []).some(g => g.frames !== false)) piece('art', s.at[0] - s.face[0] * s.back, s.at[1] - s.face[1] * s.back, s.face, { w: 1.1, h: 0.8, yc: 1.55 });
      const pa = T.fig || { '1B': [4.62, 3.45], '1C': [1.0, 4.8], '1A': [4.55, 3.95] }[u.type]; if (pa) { piece('plant', pa[0], pa[1], [0, 1], { big: true }); at(pa[0], pa[1], [0, 1]); K.put('potstone', new THREE.CylinderGeometry(0.24, 0.19, 0.42, 24), 0, 0.21, 0); } }   // a stone pot the photoreal renders grow into a real potted plant (every floor, as the CGI's palm)
    // ---- character (Charlie, 19 Nov: "so plain and white... give it more character, make it feel more homely"), from the A817
    // Specification & Finishes mood boards: a near-black wall below a black dado rail with a gallery of black-framed prints above,
    // black enamel pendants with filament bulbs over the table and the bed, black skirting
    const ceilAt = (L, W) => { if (TOP) { const [pu, pv] = P(L, W); return topAt(pu, pv) - 0.02; } return y0 + FH - 0.3; };
    const wallBox = (g, s0, s1, d0, d1, ya, yb, k) => { const a = g.f * d0, b2 = g.f * d1;
      if (g.L != null) box(g.L + Math.min(a, b2), s0, g.L + Math.max(a, b2), s1, ya, yb, k); else box(s0, g.W + Math.min(a, b2), s1, g.W + Math.max(a, b2), ya, yb, k); };
    for (const g0 of T.gal || []) {
      const g = g0.endW ? { ...g0, W: T.wid - (u.slot === 0 ? 0.36 : 0.06) / sW } : g0;   // the side block: its end wall is 0.36 m thick, the party wall 0.12
      wallBox(g, g.s0, g.s1, 0, 0.012, y0, y0 + 0.92, 'darkWall'); wallBox(g, g.s0, g.s1, 0, 0.035, y0 + 0.9, y0 + 0.96, 'rail');
      if (g.frames === false) continue;
      const c = g.c ?? (g.s0 + g.s1) / 2, span = g.s1 - g.s0, k = Math.min(1, (span - 0.2) / 2.2);
      const FR = span > 1.6 ? [[-0.85, 1.66, 0.45, 0.6], [-0.27, 1.76, 0.55, 0.76], [0.33, 1.92, 0.5, 0.4], [0.33, 1.45, 0.5, 0.42], [0.88, 1.7, 0.4, 0.55]] : [[-0.32, 1.7, 0.42, 0.56], [0.24, 1.84, 0.46, 0.36], [0.24, 1.42, 0.46, 0.36]];
      FR.forEach(([dx, yc, w, h], i) => {
        const sc = c + dx * k, top = Math.min(yc + h / 2, ceilAt(g.L ?? sc, g.W ?? sc) - y0 - 0.12), yc2 = top - h / 2;
        wallBox(g, sc - w / 2, sc + w / 2, 0, 0.03, y0 + yc2 - h / 2, y0 + yc2 + h / 2, 'frameW');
        wallBox(g, sc - w / 2 + 0.025, sc + w / 2 - 0.025, 0.03, 0.033, y0 + yc2 - h / 2 + 0.025, y0 + yc2 + h / 2 - 0.025, 'mount');
        wallBox(g, sc - w / 2 + 0.08, sc + w / 2 - 0.08, 0.033, 0.036, y0 + yc2 - h / 2 + 0.08, y0 + yc2 + h / 2 - 0.08, 'bw' + ((u.plot + i) % 3));
      });
    }
    const pendant = (L, W, drop) => {   // a black enamel shade on a black cord, a warm filament bulb under it
      const [px, pz] = X(L, W), yc = ceilAt(L, W), yb = Math.max(y0 + 1.75, yc - drop);
      const cord = new THREE.CylinderGeometry(0.005, 0.005, yc - yb, 6); cord.translate(px, (yc + yb) / 2, pz); add('blackM', cord);
      const sh = new THREE.CylinderGeometry(0.03, 0.19, 0.12, 24, 1, true); sh.translate(px, yb - 0.06, pz); add('enamel', sh);
      const cap = new THREE.CylinderGeometry(0.03, 0.03, 0.05, 12); cap.translate(px, yb, pz); add('enamel', cap);
      const bl = new THREE.SphereGeometry(0.045, 14, 10); bl.scale(1, 1.3, 1); bl.translate(px, yb - 0.13, pz); add('bulb', bl);
    };
    { const [L, W] = T.diningR || T.dining; pendant(L, W, 0.85); }
    for (const b of T.beds) pendant(b.at[0], b.at[1], 0.7);
    for (const w of T.walls) box(w[0] - 0.012, w[1] - 0.012, w[2] + 0.012, w[3] + 0.012, y0, y0 + 0.12, 'doorB');   // black skirting on the partitions
    if (T.tv) {   // the long pale-oak TV bench on the feature wall, the TV, a glowing egg lamp
      const [ta, tb] = T.tv; box(ta, w0 + 0.01, tb, w0 + 0.43, y0 + 0.1, y0 + 0.44, 'walnut'); box(ta + 0.08, w0 + 0.05, tb - 0.08, w0 + 0.39, y0, y0 + 0.1, 'walnut');
      const tm = (ta + tb) / 2; box(tm - 0.62, w0 + 0.14, tm + 0.62, w0 + 0.17, y0 + 0.52, y0 + 1.22, 'tvB'); box(tm - 0.15, w0 + 0.1, tm + 0.15, w0 + 0.26, y0 + 0.44, y0 + 0.455, 'blackM'); box(tm - 0.02, w0 + 0.15, tm + 0.02, w0 + 0.17, y0 + 0.44, y0 + 0.53, 'blackM');
      { const [ex, ez] = X(ta + 0.2, w0 + 0.24), eg = new THREE.SphereGeometry(0.12, 20, 14); eg.scale(1, 0.78, 1); eg.translate(ex, y0 + 0.535, ez); add('glow', eg); }   // the egg lamp
    }
    if (TOP && T.coffee && T.tv) { const [L, W] = T.coffee; box(L - 0.5, W - 0.3, L + 0.5, W + 0.3, y0 + 0.36, y0 + 0.42, 'oakP'); for (const dl of [-0.36, 0.32]) box(L + dl, W - 0.26, L + dl + 0.05, W + 0.26, y0 + 0.02, y0 + 0.36, 'oakP'); piece('coffee', L, W, [1, 0]); }
    else { const [L, W] = T.coffee; at(L, W, [1, 0]); coffeeTable(K, {}); piece('coffee', L, W, [1, 0]); }
    if (T.lamp) { at(T.lamp[0], T.lamp[1], [0, 1]); tripod(K); piece('lamp', T.lamp[0], T.lamp[1], [0, 1]); }
    if (T.cams) for (const [kind, [L, W]] of Object.entries(T.cams)) piece('cam', L, W, [0, 1], { kind });
    // black four-panel doors standing open in dark architraves: an opening A -> B in a wall, hinged at B (or A), swung open into the
    // side of increasing L or W, the leaf against the jamb's wall
    for (const d of T.doors || []) {
      const [La, Wa, Lb, Wb] = d.at, alongL = Math.abs(Lb - La) > Math.abs(Wb - Wa), wd = d.wd || Math.min(0.84, Math.hypot(Lb - La, Wb - Wa) - 0.08);
      const panels = (fix, a0, a1, horiz) => { for (const [ta, tb] of [[0.12, 0.44], [0.56, 0.88]]) for (const [ha, hb] of [[0.18, 0.95], [1.1, 1.88]]) { const p0 = a0 + (a1 - a0) * ta, p1 = a0 + (a1 - a0) * tb; horiz ? box(Math.min(p0, p1), fix[0], Math.max(p0, p1), fix[1], y0 + ha, y0 + hb, 'arch') : box(fix[0], Math.min(p0, p1), fix[1], Math.max(p0, p1), y0 + ha, y0 + hb, 'arch'); } };
      if (alongL) {   // wall at W = Wa: architrave both faces, leaf along W at the hinge jamb
        for (const [a, b] of [[La - 0.07, La], [Lb, Lb + 0.07]]) box(a, Wa - 0.07, b, Wa + 0.07, y0, y0 + 2.1, 'arch');
        box(La - 0.07, Wa - 0.07, Lb + 0.07, Wa + 0.07, y0 + 2.04, y0 + 2.11, 'arch');
        const hL = d.hingeA ? La + 0.025 : Lb - 0.025; box(hL - 0.02, Wa + 0.06, hL + 0.02, Wa + 0.06 + wd, y0 + 0.01, y0 + 2.03, 'doorB');
        panels([d.hingeA ? hL + 0.02 : hL - 0.025, d.hingeA ? hL + 0.025 : hL - 0.02], Wa + 0.06, Wa + 0.06 + wd, false);
      } else {        // wall at L = La: leaf along L at the hinge jamb
        for (const [a, b] of [[Wa - 0.02, Wa], [Wb, Wb + 0.07]]) box(La - 0.07, a, La + 0.07, b, y0, y0 + 2.1, 'arch');
        box(La - 0.07, Wa, La + 0.07, Wb + 0.07, y0 + 2.04, y0 + 2.11, 'arch');
        const hW = d.hingeA ? Wa + 0.035 : Wb - 0.025; box(La + 0.06, hW - 0.02, La + 0.06 + wd, hW + 0.02, y0 + 0.01, y0 + 2.03, 'doorB');
        panels([d.hingeA ? hW + 0.02 : hW - 0.025, d.hingeA ? hW + 0.025 : hW - 0.02], La + 0.06, La + 0.06 + wd, true);
      }
    }
    if (T.arm) { at(T.arm.at[0], T.arm.at[1], T.arm.face); armchair(K, { fab: 'cognac' }); piece('armchair', T.arm.at[0], T.arm.at[1], T.arm.face); }
    { const [L, W] = T.diningR || T.dining; piece('dining', L, W, [1, 0]); }
    // bedrooms
    for (const b of T.beds) {
      piece('bed', b.at[0], b.at[1], b.face);
      { // a soft rug half under the foot of the bed (the bedrooms read as bare boxes, Charlie, 1 Dec: "just looks crap")
        const fL = b.face[0], fW = b.face[1], cL = b.at[0] + fL * 0.75, cW = b.at[1] + fW * 0.75, hw = (b.w + 0.7) / 2, hd = 0.85;
        if (fW) box(cL - hw, cW - hd, cL + hw, cW + hd, y0 + 0.01, y0 + 0.03, TOP ? 'shag' : 'jute'); else box(cL - hd, cW - hw, cL + hd, cW + hw, y0 + 0.01, y0 + 0.03, TOP ? 'shag' : 'jute'); }
      at(b.at[0], b.at[1], b.face); bed(K, { w: b.w, fab: 'linenGrey', throwM: 'charcoalF', pillow2: 'linen' });
      // the charcoal panelled wall behind the bed (Print House CGI)
      { const hL = b.at[0] - b.face[0] * 1.07, hW = b.at[1] - b.face[1] * 1.07;
        if (b.face[1]) box(b.at[0] - 1.35, hW - (b.face[1] > 0 ? 0.035 : 0), b.at[0] + 1.35, hW + (b.face[1] > 0 ? 0 : 0.035), y0, y0 + 1.18, 'panel');
        else box(hL - (b.face[0] > 0 ? 0.035 : 0), b.at[1] - 1.35, hL + (b.face[0] > 0 ? 0 : 0.035), b.at[1] + 1.35, y0, y0 + 1.18, 'panel');
        if (b.face[1]) { const f = b.face[1] > 0 ? 1 : -1; for (let x = -1.3; x <= 1.31; x += 0.1) box(b.at[0] + x - 0.006, hW + f * 0.0, b.at[0] + x + 0.006, hW + f * 0.004, y0 + 0.1, y0 + 1.12, 'shadow');
          box(b.at[0] - 1.35, hW, b.at[0] + 1.35, hW + f * 0.045, y0 + 1.16, y0 + 1.2, 'panel'); }
        // above the panelling: the wall behind the bed in deep sage to the ceiling, and a framed print centred over the headboard
        // (all floors: the lower-floor bedrooms read as plain white boxes in the 21 Nov 360s)
        if (b.face[1]) {
          const f = b.face[1] > 0 ? 1 : -1, w0 = Math.min(hW, hW - f * 0.012), w1 = Math.max(hW, hW - f * 0.012), yc = ceilAt(b.at[0], hW);
          box(b.at[0] - 1.35, w0, b.at[0] + 1.35, w1, y0 + 1.2, yc, 'bedWall');
          const fw = (a, c) => [Math.min(hW + f * a, hW + f * c), Math.max(hW + f * a, hW + f * c)];
          const yt = Math.min(y0 + 2.05, yc - 0.12), yb = yt - 0.62;
          { const [a, c] = fw(0.0, 0.03); box(b.at[0] - 0.45, a, b.at[0] + 0.45, c, yb, yt, 'frameW'); }
          { const [a, c] = fw(0.03, 0.033); box(b.at[0] - 0.42, a, b.at[0] + 0.42, c, yb + 0.03, yt - 0.03, 'mount'); }
          { const [a, c] = fw(0.033, 0.036); box(b.at[0] - 0.3, a, b.at[0] + 0.3, c, yb + 0.12, yt - 0.12, 'bw' + (u.plot % 3)); }
        } else {
          const f = b.face[0] > 0 ? 1 : -1, l0 = Math.min(hL, hL - f * 0.012), l1 = Math.max(hL, hL - f * 0.012), yc = ceilAt(hL, b.at[1]);
          box(l0, b.at[1] - 1.35, l1, b.at[1] + 1.35, y0 + 1.18, yc, 'bedWall');
          const fl = (a, c) => [Math.min(hL + f * a, hL + f * c), Math.max(hL + f * a, hL + f * c)];
          const yt = Math.min(y0 + 2.05, yc - 0.12), yb = yt - 0.62;
          { const [a, c] = fl(0.0, 0.03); box(a, b.at[1] - 0.45, c, b.at[1] + 0.45, yb, yt, 'frameW'); }
          { const [a, c] = fl(0.03, 0.033); box(a, b.at[1] - 0.42, c, b.at[1] + 0.42, yb + 0.03, yt - 0.03, 'mount'); }
          { const [a, c] = fl(0.033, 0.036); box(a, b.at[1] - 0.3, c, b.at[1] + 0.3, yb + 0.12, yt - 0.12, 'bw' + (u.plot % 3)); }
        } }
      const half = b.w / 2 + 0.33, back = 0.85;
      for (const s of [-1, 1]) { const L = b.at[0] + (b.face[1] ? s * half : -b.face[0] * back), W = b.at[1] + (b.face[1] ? -b.face[1] * back : s * half); at(L, W, b.face); bedside(K); }
    }
    if (T.wardrobe) { at(T.wardrobe.at[0], T.wardrobe.at[1], T.wardrobe.face); wardrobe(K, { len: T.wardrobe.len }); }
    // shower rooms: tray and glass screen at one end, WC and basin on an oak vanity, mirror
    for (const B of [T.bath, T.bath2].filter(Boolean)) {
      const [L0, W0, L1, W1] = B.r;
      for (const [a, b2, c, d] of [[L0, W0, L1, W0 + 0.02], [L0, W1 - 0.02, L1, W1], [L0, W0, L0 + 0.02, W1], [L1 - 0.02, W0, L1, W1]]) box(a, b2, c, d, y0, y0 + 2.1, 'tileWall');
      box(L0 + 0.15, W1 - 0.08, L0 + 0.65, W1 - 0.03, y0 + 0.9, y0 + 1.7, 'blackM');
      const alongL = B.shower === 'L0' || B.shower === 'L1';
      let sh;
      if (B.shower === 'W1') sh = [L0, W1 - 0.95, L1, W1]; else if (B.shower === 'W0') sh = [L0, W0, L1, W0 + 0.95];
      else if (B.shower === 'L1') sh = [L1 - 0.95, W0, L1, W1]; else sh = [L0, W0, L0 + 0.95, W1];
      box(sh[0], sh[1], sh[2], sh[3], y0, y0 + 0.04, 'ceramic');
      if (alongL) { const ls = B.shower === 'L1' ? sh[0] : sh[2]; box(ls - 0.005, W0 + 0.05, ls + 0.005, W0 + (W1 - W0) * 0.6, y0 + 0.04, y0 + 2.0, 'glass'); }
      else { const ws = B.shower === 'W1' ? sh[1] : sh[3]; box(L0 + 0.05, ws - 0.005, L0 + (L1 - L0) * 0.6, ws + 0.005, y0 + 0.04, y0 + 2.0, 'glass'); }
      // vanity and WC against the remaining long wall
      const rest = alongL ? (B.shower === 'L1' ? [L0, sh[0]] : [sh[2], L1]) : (B.shower === 'W1' ? [W0, sh[1]] : [sh[3], W1]);
      const mid = (rest[0] + rest[1]) / 2;
      if (alongL) {   // fittings against the W0 wall
        box(mid - 0.62, W0, mid - 0.06, W0 + 0.45, y0 + 0.45, y0 + 0.82, 'oak'); box(mid - 0.58, W0 + 0.04, mid - 0.1, W0 + 0.4, y0 + 0.82, y0 + 0.9, 'ceramic'); box(mid - 0.6, W0, mid - 0.08, W0 + 0.02, y0 + 1.1, y0 + 1.8, 'mirror');
        box(mid + 0.12, W0, mid + 0.48, W0 + 0.55, y0 + 0.3, y0 + 0.42, 'ceramic'); box(mid + 0.08, W0, mid + 0.52, W0 + 0.15, y0 + 0.42, y0 + 1.05, 'ceramic');
      } else {        // fittings against the L0 wall
        box(L0, mid - 0.62, L0 + 0.45, mid - 0.06, y0 + 0.45, y0 + 0.82, 'oak'); box(L0 + 0.04, mid - 0.58, L0 + 0.4, mid - 0.1, y0 + 0.82, y0 + 0.9, 'ceramic'); box(L0, mid - 0.6, L0 + 0.02, mid - 0.08, y0 + 1.1, y0 + 1.8, 'mirror');
        box(L0, mid + 0.12, L0 + 0.55, mid + 0.48, y0 + 0.3, y0 + 0.42, 'ceramic'); box(L0, mid + 0.08, L0 + 0.15, mid + 0.52, y0 + 0.42, y0 + 1.05, 'ceramic');
      }
    }
    // plant room beside the two bed (water tanks and the sprinkler booster)
    for (const [L0, W0, L1, W1, h] of T.plant || []) box(L0, W0, L1, W1, y0, y0 + h, 'tank');
  }
  // turn the side block's fit-out into place and join it to the rest
  for (const [k, list] of Object.entries(G2)) for (const g of list) (G[k] ||= []).push(g.applyMatrix4(SIDEM));
  for (const [k, list] of Object.entries(KS.b)) for (const g of list) (KM.b[k] ||= []).push((g.index ? g.toNonIndexed() : g).applyMatrix4(SIDEM));
  for (const q of piecesS) { const v = new THREE.Vector3(q.x, q.y, q.z).applyMatrix4(SIDEM), d = new THREE.Vector3(q.fx, 0, q.fz).transformDirection(SIDEM); pieces.push({ ...q, x: v.x, y: v.y, z: v.z, fx: d.x, fz: d.z }); }
  const K = KM;
  const grp = new THREE.Group(); grp.name = 'phFit' + F; grp.userData.pieces = pieces;
  for (const [k, list] of Object.entries(G)) { const g = mergeGeometries(finishUV(list, M[k]), false); if (!g) continue; const me = new THREE.Mesh(g, M[k]); me.castShadow = me.receiveShadow = k !== 'glass'; me.name = 'phfit_' + k; grp.add(me); }
  for (const [k, list] of Object.entries(K.b)) { const g = mergeGeometries(list.map(x => (x.index ? x.toNonIndexed() : x)), false), fm = FM[k] || (k === 'potstone' ? FM.stone : null); if (!g || !fm) continue; const me = new THREE.Mesh(g, fm); me.castShadow = me.receiveShadow = true; me.name = 'phfurn_' + k; grp.add(me); }
  return grp;
}
