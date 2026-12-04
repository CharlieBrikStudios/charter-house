// The Print House flats fitted out on the cut-away floors: partitions, shower rooms, kitchens, beds and living rooms
// for the four types (1A, 1B, 1C, 2A), read off the Ollier Smurthwaite type plans (A817_C_201B–213B).
// Each type is laid out in its own frame: L runs from the big window into the flat, W from the kitchen wall across.
// Built in the Print House model's plan frame (x = u, z = -v), so the group sits inside the model's transform.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { CUT } from './materials.js?v=1796400000';
import { plankTexture, weaveTexture, tileTexture, finishUV } from './finishes.js?v=1796400000';
import { Kit, sofa, armchair, bed, bedside, wardrobe, kitchen, chair, diningTable, coffeeTable, rug, pot, media } from './furniture.js?v=1796400000';
import { phTopY, phSide, PH_SIDE, PH_PLAN, PH_ROOF } from './ph_data.js?v=1796400000';

// which side of each main-block slot its kitchen runs along (kitchens pair back to back across the party walls)
const KSIDE = { 2: 0, 3: 1, 4: 0, 5: 1, 6: 0, 7: 1 };

// wall rectangles [L0, W0, L1, W1]; rooms; furniture in the type's frame (face = [dL, dW] the way the piece looks)
const TYPES = {
  '1B': { len: 10.2, wid: 3.8, gal: [{ L: 4.95, s0: 1.2, s1: 3.72, f: -1 }, { W: 3.74, s0: 0.45, s1: 4.95, f: -1, frames: false }],
    // the hall runs on past the bedroom to the front door on the walkway, the bedroom beside it with its door off the hall (ID-1B-01)
    // and the hall door (ID-1B-04) across it by the cupboard (A817_C_201B/204B; Charlie, 4 Dec: the front door was in the bedroom)
    walls: [[4.95, 1.1, 5.05, 3.8], [5.0, 1.05, 5.5, 1.15], [6.3, 1.05, 7.2, 1.15], [6.45, 1.1, 6.55, 3.8], [7.15, 1.1, 7.25, 3.8],
      [7.2, 1.05, 7.45, 1.15], [8.25, 1.05, 10.2, 1.15]],
    tile: [[5.05, 1.15, 6.45, 3.8], [6.55, 1.15, 7.15, 3.8]], carpet: [[7.25, 1.15, 10.2, 3.8]],
    bath: { r: [5.05, 1.15, 6.45, 3.8], shower: 'W1' },
    kitchen: [0.5, 4.3], dining: [1.4, 1.95], sofa: { at: [3.4, 3.33], face: [0, -1], len: 2.0, back: 0.45 }, coffee: [3.4, 2.35], rug: [3.4, 2.45, 2.0, 1.7],
    beds: [{ at: [8.75, 2.77], face: [0, -1], w: 1.5 }], arm: { at: [0.75, 3.15], face: [0.6, -0.8] },
    doors: [{ at: [7.2, 0.12, 7.2, 1.1], hingeA: true, wd: 0.74 }, { at: [5.5, 1.1, 6.3, 1.1] }, { at: [7.45, 1.1, 8.25, 1.1], hingeA: true }] },
  // the end two bed, redrawn from the type plan (Charlie, 18 Nov: the corner by the gable is the plant room, not the flat): L is the
  // depth from the street face (v), W runs from the party wall towards the gable (u - 20.592), both at true scale. Living-kitchen
  // along the party wall; bedroom 2 behind the second street window; bedroom 1 in the wing with its narrow window; ensuite and
  // a lobby between; the bathroom and hall by the front door on the walkway; the plant room (tanks) in the south-east corner
  // (bedroom 2 runs to the wing's front wall and has its window, W-x-11: the partition crossed the wing 0.37 m behind it and left the
  // room with no window; a short return closes the corner to bedroom 1: Charlie, 4 Dec)
  // (bedroom 2's back wall: the wing's outer wall stands 0.22 m proud of the partition beside it, so it read as a floating fin; the
  // partition is lined out flush with it and the panelling carried on along the wing: Charlie, 4 Dec, Apt 3 bedroom 2)
  '2A': { len: 11.57, wid: 7.924, gal: [{ W: 3.85, s0: 3.15, s1: 5.25, f: -1 }, { L: 5.83, s0: 7.92, s1: 9.6, f: -1, frames: false }], art3: [1.3], artW: 3.85,
    floors: [[0.02, 0.02, 8.5, 3.9], [8.5, 0.02, 11.55, 3.9], [0.02, 3.9, 6.12, 7.9], [2.62, 7.9, 6.12, 9.92]],
    walls: [[0.35, 3.85, 2.25, 3.95], [3.1, 3.85, 5.3, 3.95], [6.05, 3.85, 11.4, 3.95], [3.1, 3.95, 3.2, 7.6], [2.9, 7.52, 3.2, 7.98],
      [3.2, 5.05, 4.25, 5.15], [5.05, 5.05, 5.3, 5.15], [5.2, 3.95, 5.3, 5.15], [6.05, 3.95, 6.15, 9.95],
      [8.45, 2.0, 8.55, 3.85], [8.55, 1.9, 9.3, 2.0], [10.1, 1.9, 11.4, 2.0], [5.83, 5.15, 6.05, 7.93]],
    tile: [[8.55, 2.0, 11.2, 3.85], [3.2, 3.95, 5.2, 5.05]], carpet: [[0.35, 3.95, 3.1, 7.63], [3.2, 5.15, 6.05, 9.64], [2.88, 7.98, 3.26, 9.64]],   // to the walls' real inside faces (60 mm under them): the beds stand against them
    bath: { r: [8.55, 2.0, 11.2, 3.85], shower: 'L1' }, bath2: { r: [3.2, 3.95, 5.2, 5.05], shower: 'W0' },
    kitchen: [3.6, 7.7], dining: [6.7, 2.45], sofa: { at: [1.3, 3.36], face: [0, -1], len: 1.8, back: 0.46 }, coffee: [1.3, 2.3], rug: [1.3, 2.4, 1.9, 1.7], tv: [0.45, 2.15], tvOn: true,
    beds: [{ at: [1.75, 7.05], face: [0, -1], w: 1.4 }, { at: [4.6, 8.95], face: [0, -1], w: 1.5 }], wardrobe: { at: [3.55, 6.3], face: [1, 0], len: 1.6 },
    plant: [[6.2, 4.0, 11.5, 7.88, 0.02], [6.5, 4.4, 8.3, 7.5, 1.6], [8.7, 4.4, 9.7, 5.4, 1.4], [9.9, 6.1, 11.2, 7.5, 1.2]],
    // door leaves in every opening (Charlie, 1 Dec: "random corridor holes")
    doors: [{ at: [2.25, 3.9, 3.1, 3.9] }, { at: [5.3, 3.9, 6.05, 3.9] }, { at: [4.25, 5.1, 5.05, 5.1] }, { at: [9.3, 1.95, 10.1, 1.95] }] },
  '1C': { len: 10.2, wid: 5.2, gal: [{ W: 4.855, s0: 1.45, s1: 3.3, f: -1, c: 2.4 }],   // the end wall's inside face (0.36 m thick)
    walls: [[3.35, 3.0, 3.45, 5.2], [4.4, 2.95, 6.2, 3.05], [6.15, 1.8, 6.25, 5.2], [5.35, 1.8, 5.45, 3.0], [5.4, 1.75, 6.2, 1.85], [7.2, 1.75, 9.3, 1.85], [9.25, 1.8, 9.35, 5.2]],
    tile: [[3.45, 3.05, 6.15, 5.2]], carpet: [[6.25, 1.85, 9.25, 5.2]],
    bath: { r: [3.45, 3.05, 6.15, 5.2], shower: 'L1' },
    kitchen: [0.6, 4.2], dining: [1.25, 2.2], sofa: { at: [2.28, 4.36], face: [0, -1], len: 1.8, back: 0.48 }, coffee: [2.28, 3.42], rug: [2.28, 3.45, 1.9, 1.7],   // the sofa's back against the end wall's face (4.84), not 0.3 m into it (round 18)
    // the bed's head on the inner wall, not on the end wall: its sage wall and print stood outside the narrow casement and blocked
    // the view out (Charlie, 1 Dec: "blocked windows... no view out the window")
    beds: [{ at: [8.18, 3.7], face: [-1, 0], w: 1.4 }], wardrobe: { at: [7.95, 2.15], face: [0, 1], len: 1.0 },
    fig: [0.67, 3.48], doors: [{ at: [3.45, 3.0, 4.4, 3.0] }, { at: [6.2, 1.8, 7.2, 1.8] }] },   // the armchair and the fig stand clear of the 45° chamfer at the street corner
  '1A': { len: 9.6, wid: 4.3, gal: [{ endW: true, s0: 0.5, s1: 4.8, f: -1, c: 3.2 }],   // W set per flat: the end wall (Plot 1 slot) or the party wall
    walls: [[4.85, 0, 4.95, 1.45], [4.85, 2.25, 4.95, 3.05], [4.9, 3.0, 5.3, 3.1], [6.0, 3.0, 6.5, 3.1], [6.45, 0, 6.55, 3.1], [4.9, 0.85, 6.5, 0.95], [6.5, 3.05, 8.6, 3.15]],
    tile: [[4.95, 0.95, 6.45, 3.0]], carpet: [[6.55, 0, 9.6, 3.05]],
    bath: { r: [4.95, 0.95, 6.45, 3.0], shower: 'W1' },
    kitchen: [1.8, 4.7], kEnd: 4.825, dining: [0.85, 1.7], sofa: { at: [3.2, 3.85], face: [0, -1], len: 2.0, back: 0.43 }, coffee: [3.2, 2.85], rug: [3.2, 2.9, 1.9, 1.6],
    // the bed's head on the party (or gable) wall: against the walkway wall its sage wall and print covered the bedroom window
    beds: [{ at: [8.1, 1.17], face: [0, 1], w: 1.4 }], wardrobe: { at: [7.2, 2.75], face: [0, -1], len: 1.0 },
    doors: [{ at: [4.9, 1.45, 4.9, 2.25], hingeA: true }, { at: [5.3, 3.05, 6.0, 3.05] }, { at: [8.6, 3.1, 9.5, 3.1] }] },
};

// the top floor in the mansard, dressed as the Apt 37 CGIs (unit selection pack, 'Top Floor Living room 1A 4th flr'): a
// near-black green feature wall along the kitchen side, charcoal handleless kitchen with wall units, LED strip and black
// vertical tiles, a long pale-oak TV bench on the same wall, light grey sofa under three black-and-white prints, a shaggy cream
// rug and oak coffee table, an oak table with wishbone chairs by the roof window, a tripod lamp and a fiddle-leaf fig.
// Bedrooms: sisal carpet, black V-groove panelling behind the bed, black four-panel doors in dark architraves.
const TOPT = {
  '1B': { kitchen: [0.55, 3.0], sink: 1.3, hob: 2.35, tv: [3.2, 4.85], sofa: { at: [3.86, 3.1], face: [0, -1], len: 1.95, back: 0.46 }, coffee: [3.95, 1.75],
    rug: [3.95, 2.05, 1.9, 1.45], arm: null, diningR: [1.75, 2.55], lamp: [2.5, 3.33], fig: [0.85, 3.25], art3: [3.3, 3.95, 4.6],
    beds: [{ at: [8.75, 2.77], face: [0, -1], w: 1.5 }],
    doors: [{ at: [7.2, 0.12, 7.2, 1.1], hingeA: true, wd: 0.74 }, { at: [5.5, 1.1, 6.3, 1.1] }, { at: [7.45, 1.1, 8.25, 1.1], hingeA: true }],   // hall door, shower room, bedroom
    cams: { living: [3.0, 1.55], bedroom: [7.75, 1.55] } },
};

let MATS = null;
function mats() {
  if (MATS) return MATS;
  const m = (c, r = 0.6, mt = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt, clippingPlanes: [CUT], ...extra });
  MATS = { panel: m('#cbc1b2', 0.62), tileWall: m('#ffffff', 0.25, 0, { map: tileTexture({ base: '#3d3f42', grout: '#2b2c2e', w: 0.6, h: 0.3, nx: 2, ny: 4, gloss: true }) }), blackM: m('#1d1e20', 0.35, 0.6), wall: m('#ebe6de', 0.9), cap: m('#2f2925', 0.9), tile: m('#ffffff', 0.35, 0, { map: tileTexture({ base: '#959a9d', grout: '#7c8184' }) }), carpet: m('#ffffff', 1, 0, { map: weaveTexture({ base: '#bdb1a3', size: 0.3, carpet: true }) }), lvt: m('#ffffff', 0.42, 0, { map: plankTexture({ base: '#dcc8aa', seed: 7 }) }), ceramic: m('#ffffff', 0.08), chrome: m('#d8dadd', 0.25, 1),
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
    bulb: new THREE.MeshStandardMaterial({ color: '#fff4e0', emissive: new THREE.Color('#ffc978'), emissiveIntensity: 2.2, clippingPlanes: [CUT] }),
    // ---- the Charter House Apt 24 finishes (Charlie, 3 Dec: "copy the interior exactly"): pale walls with picture-frame panelling
    // to the dado, white skirting, dado rail and cornice, pale oak boards in the living room, dark walnut herringbone in the
    // bedrooms, white panelled doors, an exposed brick wall behind the main bed and a sage panelled wall behind the second
    trim: m('#f1ede6', 0.55), panelLo: m('#e2dacf', 0.8),
    plankCH: m('#ffffff', 0.5, 0, { map: plankTexture({ base: '#d6b894', w: 0.19, len: 4.4, seed: 5 }) }),
    herr: m('#ffffff', 0.42, 0, { map: herringbone([72, 50, 46]) }),
    brickW: m('#ffffff', 0.88, 0, { map: tileTexture({ base: '#a35f48', grout: '#cdbfae', w: 0.215, h: 0.065, nx: 4, ny: 12, joint: 0.01, bond: true }) }),
    sageW: m('#8b967f', 0.85), doorW: m('#efebe4', 0.45), archW: m('#e5dfd4', 0.5),
    metro: m('#ffffff', 0.2, 0, { map: tileTexture({ base: '#f4f2ed', grout: '#d2cbc0', w: 0.075, h: 0.3, nx: 8, ny: 2, gloss: true }) }),
    marbleT: m('#ffffff', 0.2, 0, { map: tileTexture({ base: '#ebe8e3', grout: '#d9d4cc', w: 0.6, h: 1.2, nx: 2, ny: 1 }) }),
    brass: m('#d1ab66', 0.22, 1),
    opal: new THREE.MeshStandardMaterial({ color: '#fbf6ee', emissive: new THREE.Color('#ffd7a3'), emissiveIntensity: 1.6, roughness: 0.25, clippingPlanes: [CUT] }),
    spotTrim: m('#f4f2ee', 0.35), ceilP: m('#efebe5', 0.92), spotGlow: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: new THREE.Color('#fff0dc'), emissiveIntensity: 3.0, clippingPlanes: [CUT] }) };
  return MATS;
}

// dark walnut herringbone, as the Charter House bedrooms (walk.js): 85 x 510 mm blocks
function herringbone(rgb) {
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
    const TOP = F === 4, T1 = TOP && TOPT[u.type] ? { ...T0, ...TOPT[u.type] } : T0;
    // each bed's head 95 mm in from the edge of its bedroom floor, so it stands against the brick (or sage) on the wall face and
    // never in the wall (the room's floor runs under the wall by about 60 mm; the brick is 30 mm)
    // (the side block's gable flat has a 0.36 m end wall at W = 0, its face 0.35 in: Plots 2, 10, 34)
    // (both 1As have their outer wall at W = 0: Plot 1's plan is the mirror of Plot 2's about the party wall between them, so its hall
    // and front door are by that wall and its kitchen on the end wall, as A817_C_201B; it was a copy, hall on the end wall: Charlie, 4 Dec)
    const gableW0 = !!u.side, mir = !!u.side && u.slot === 0;
    // (the 95 mm and the bed's 1.07 m half length are metres: divided by the plan's stretch along the bed, or the 1C's bed, its plan
    // squeezed to 0.89, stood 60 mm into the brick behind it: Apts 8 and 40, 3 Dec round 18 drafts)
    const [fa0, fb0, fa1, fb1] = u.side ? u.fpS : u.fp, sLb = (u.side ? fa1 - fa0 : fb1 - fb0) / T1.len, sWb = (u.side ? fb1 - fb0 : fa1 - fa0) / T1.wid;
    const T = { ...T1, beds: T1.beds.map(b => { const r = T1.carpet.find(q => b.at[0] > q[0] && b.at[0] < q[2] && b.at[1] > q[1] && b.at[1] < q[3]); if (!r) return b;
      const r1 = gableW0 && r[1] < 0.05 ? 0.29 : r[1];
      const at2 = b.face[1] ? [b.at[0], (b.face[1] < 0 ? r[3] - 0.095 / sWb : r1 + 0.095 / sWb) + b.face[1] * 1.07 / sWb] : [(b.face[0] < 0 ? r[2] - 0.095 / sLb : r[0] + 0.095 / sLb) + b.face[0] * 1.07 / sLb, b.at[1]];
      return { ...b, at: at2 }; }) };
    const [u0, v0, u1, v1] = side ? u.fpS : u.fp, y0 = F * FH + 0.05, wallH = F === 4 ? PH_ROOF.CEIL + 0.03 - y0 : FH - 0.25;
    // the type's frame -> plan (u, v) -> model (x = u, z = -v); the type plans are stretched to the flat's footprint (A817_C_204B)
    const k0 = KSIDE[u.slot] === 0, sL = side ? (u1 - u0) / T.len : (v1 - v0) / T.len, sW = side ? (v1 - v0) / T.wid : (u1 - u0) / T.wid;
    const P = side ? (L, W) => [u0 + L * sL, mir ? v1 - W * sW : v0 + W * sW] : (L, W) => [k0 ? u0 + W * sW : u1 - W * sW, v0 + L * sL];
    const D = side ? (dL, dW) => [dL, mir ? dW : -dW] : (dL, dW) => [k0 ? dW : -dW, -dL];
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
    const ceilAt = (L, W) => { if (TOP) { const [pu, pv] = P(L, W); return topAt(pu, pv) - 0.02; } return y0 + FH - 0.3; };
    // a large framed canvas (Apt 24) on a wall face: along L at W = fixed (or along W at L = fixed), standing out towards f
    const canvasArt = (alongL, fixed, f, c, w, seed) => {
      const yc0 = Math.min(...[-w / 2, 0, w / 2].map(d => alongL ? ceilAt(c + d, fixed) : ceilAt(fixed, c + d))), room = yc0 - 0.15 - (y0 + 1.0);   // clear of a sofa back (0.86 m)
      if (room < 0.4) return;   // (Charlie, 3 Dec round 18: "a picture going straight through the sofa")
      let h = w * 0.72; if (h > room) { h = room; w = h / 0.72; }
      const yt = Math.min(y0 + 1.58 + h / 2, yc0 - 0.15), yb = Math.max(y0 + 1.0, yt - h);
      const fb = (a, b, d0, d1, ya, yb2, k) => alongL ? box(a, fixed + f * d0 / sW, b, fixed + f * d1 / sW, ya, yb2, k) : box(fixed + f * d0 / sL, a, fixed + f * d1 / sL, b, ya, yb2, k);
      fb(c - w / 2 - 0.03, c + w / 2 + 0.03, -0.015, 0.042, yb - 0.03, yt + 0.03, 'frameW');
      fb(c - w / 2, c + w / 2, 0.042, 0.048, yb, yt, 'bw' + (seed % 3));
    };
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
    for (const r of T.floors || [[0.02, 0.02, T.len - 0.02, T.wid - 0.02]]) floorBox(r[0], r[1], r[2], r[3], y0 - 0.012, y0 + 0.004, 'plankCH');   // pale oak boards through the flat (Charter House Apt 24); tiles and the bedrooms' herringbone sit on top
    if (!TOP) for (const r of T.floors || [[0.02, 0.02, T.len - 0.02, T.wid - 0.02]]) floorBox(r[0], r[1], r[2], r[3], y0 + FH - 0.308, y0 + FH - 0.298, 'ceilP');
    for (const r of T.tile) box(r[0], r[1], r[2], r[3], y0, y0 + 0.012, 'tile');
    for (const r of T.carpet) box(r[0], r[1], r[2], r[3], y0, y0 + 0.01, 'herr');   // dark walnut herringbone in the bedrooms (Apt 24)
    // kitchen along the W = 0 wall
    const w0 = (side ? 0.35 : 0.06) / sW;   // the kitchen wall's face: the party wall's face 60 mm in (the side block's gable wall is 0.35 m)
    { // the Charter House kitchen (Apt 24): greige shaker units, a drawer over a door, bronze pulls, dark marble top, a matt black
      // swan-neck tap, wall units over the run, white metro tiles from the worktop to the wall units. Under the mansard the wall
      // units stop where the slope leaves too little height for them.
      // (kEnd: the run stops against a wall at that L, so its length there is taken in metres along the stretched plan: the 1A's
      // units stopped 15 cm short of the hall wall and the cornice hung in the gap beside them: Charlie, 4 Dec, Apt 1)
      const ka = T.kitchen[0], kb = T.kEnd ?? T.kitchen[1], len = T.kEnd != null ? (kb - ka) * sL : kb - ka, wk = w0 + 0.305 / sW; at((ka + kb) / 2, wk, [0, 1]); const [sx, sz] = X(ka + len * 0.7, wk), [hx, hz] = X(ka + len * 0.25, wk);
      const gaps = []; let wallOK = true;
      if (TOP) { let g0 = null; const n = Math.ceil(len / 0.05);
        for (let k = 0; k <= n; k++) { const Lq = ka + len * k / n, [pu, pv] = P(Lq, w0 + 0.36 / sW), [pu2, pv2] = P(Lq, w0 + 0.01), low = Math.min(topAt(pu, pv), topAt(pu2, pv2)) - y0 < 2.6, [qx, qz] = X(Lq, wk), lx = K.localX(qx, qz);
          if (low && g0 == null) g0 = lx; if ((!low || k === n) && g0 != null) { gaps.push([Math.min(g0, lx) - 0.05, Math.max(g0, lx) + 0.05]); g0 = null; } }
        if (gaps.some(([p0, p1]) => p1 - p0 > len - 0.4)) wallOK = false; }
      kitchen(K, { len, col: 'greigeK', sink: K.localX(sx, sz), hob: K.localX(hx, hz), wall: wallOK, pull: 'bronzeP', tapM: 'matBlack', top: 'marbleDark', chimney: false, swan: true, tiles: false, gaps });
      // the tiles as long as the units (len is in metres; the type plan is stretched by sL along the flat, so ka..kb ran past the
      // end of the run as a bare tiled panel: Apt 4, 3 Dec round 18 drafts)
      { const kc = (ka + kb) / 2, hl = len / (2 * sL); box(kc - hl, w0 + 0.004, kc + hl, w0 + 0.014, y0 + 0.905, y0 + 1.495, 'metro'); }
    }
    // dining for two, living
    if (T.diningR) {   // a walnut table for four with cream boucle chairs (Apt 24)
      const [L, W] = T.diningR; at(L, W, [1, 0]); diningTable(K, { w: 0.78, d: 1.2, top: 'walnut' });
      for (const dl of [-0.28, 0.28]) { at(L + dl, W - 0.6, [0, 1]); chair(K, { fab: 'boucle' }); at(L + dl, W + 0.6, [0, -1]); chair(K, { fab: 'boucle' }); }
    } else { const [L, W] = T.dining; at(L, W, [1, 0]); diningTable(K, { w: 0.8, d: 0.8, round: true, top: 'walnut' }); at(L, W - 0.62, [0, 1]); chair(K, { fab: 'boucle' }); at(L, W + 0.62, [0, -1]); chair(K, { fab: 'boucle' }); }
    { const [L, W, w, d] = T.rug; at(L, W, [1, 0]); rug(K, { w: (d + 0.2) * sW, d: (w + 0.2) * sL, m: 'rug1' }); }   // the Apt 24 wool rug
    { const s = T.sofa; at(s.at[0], s.at[1], s.face); sofa(K, { len: s.len, fab: 'taupe' });   // the taupe velvet sofa with rust and mustard cushions (Apt 24)
      piece('sofa', s.at[0], s.at[1], s.face, { len: s.len });
      if (T.art3) {   // one large framed canvas over the sofa (Apt 24), on the wall behind it
        const wf = T.artW ?? (s.face[1] < 0 ? T.wid - 0.06 / sW : 0.06 / sW), Lc = T.art3.reduce((q, v) => q + v, 0) / T.art3.length;
        canvasArt(true, wf, s.face[1], Lc, 1.1, u.plot);
      } else if (!(T.gal || []).some(g => g.frames !== false)) piece('art', s.at[0] - s.face[0] * s.back, s.at[1] - s.face[1] * s.back, s.face, { w: 1.1, h: 0.8, yc: 1.55 });
      const pa = T.fig || { '1B': [4.62, 3.45], '1C': [1.0, 4.8], '1A': [4.55, 3.95] }[u.type]; if (pa) { piece('plant', pa[0], pa[1], [0, 1], { big: true }); at(pa[0], pa[1], [0, 1]); K.put('potstone', new THREE.CylinderGeometry(0.24, 0.19, 0.42, 24), 0, 0.21, 0); } }   // a stone pot the photoreal renders grow into a real potted plant (every floor, as the CGI's palm)
    // ---- character (Charlie, 19 Nov: "so plain and white... give it more character, make it feel more homely"), from the A817
    // Specification & Finishes mood boards: a near-black wall below a black dado rail with a gallery of black-framed prints above,
    // black enamel pendants with filament bulbs over the table and the bed, black skirting
    const wallBox = (g, s0, s1, d0, d1, ya, yb, k) => { const a = g.f * d0, b2 = g.f * d1;
      if (g.L != null) box(g.L + Math.min(a, b2), s0, g.L + Math.max(a, b2), s1, ya, yb, k); else box(s0, g.W + Math.min(a, b2), s1, g.W + Math.max(a, b2), ya, yb, k); };
    // ---- the Apt 24 walls: lower paint, skirting, picture-frame panels and a dado rail on every partition and party wall face
    // (not in the shower rooms or behind the kitchen run), a cornice at the ceiling (not under the mansard), the main bed against
    // exposed brick, the second against sage with sage panelling
    const covered = [];   // [alongL, fixed, s0, s1]
    const faceBox = (alongL, fixed, f, a, b, d0, d1, ya, yb, k) => alongL ? box(a, fixed + f * d0 / sW, b, fixed + f * d1 / sW, ya, yb, k) : box(fixed + f * d0 / sL, a, fixed + f * d1 / sL, b, ya, yb, k);
    const headSpans = T.beds.map((bd, i) => ({ alongL: !!bd.face[1], fixed: bd.face[1] ? bd.at[1] - bd.face[1] * 1.105 / sW : bd.at[0] - bd.face[0] * 1.105 / sL, c: bd.face[1] ? bd.at[0] : bd.at[1], f: bd.face[1] || bd.face[0], i }));
    const panelRun = (alongL, fixed, f, a, b, o = {}) => {
      if (b - a < 0.3) return;
      const lo = o.lo || 'panelLo', tr = o.trim || 'trim';
      faceBox(alongL, fixed, f, a, b, -0.025, 0.006, y0, y0 + 0.98, lo);
      if (o.up) faceBox(alongL, fixed, f, a, b, -0.025, 0.006, y0 + 0.98, alongL ? ceilAt((a + b) / 2, fixed) : ceilAt(fixed, (a + b) / 2), o.up);
      faceBox(alongL, fixed, f, a, b, -0.02, 0.026, y0, y0 + 0.19, tr); faceBox(alongL, fixed, f, a, b, -0.02, 0.034, y0 + 0.17, y0 + 0.2, tr);
      faceBox(alongL, fixed, f, a, b, -0.02, 0.04, y0 + 0.92, y0 + 0.98, tr);
      const len = b - a, nP = Math.max(1, Math.round(len / 0.72)), pw = len / nP, t = 0.035;
      for (let k2 = 0; k2 < nP; k2++) { const pa = a + k2 * pw + 0.1, pb = a + (k2 + 1) * pw - 0.1; if (pb - pa < 0.12) continue;
        faceBox(alongL, fixed, f, pa, pb, 0.006, 0.03, y0 + 0.3, y0 + 0.3 + t, tr); faceBox(alongL, fixed, f, pa, pb, 0.006, 0.03, y0 + 0.82 - t, y0 + 0.82, tr);
        faceBox(alongL, fixed, f, pa, pa + t, 0.006, 0.03, y0 + 0.3 + t, y0 + 0.82 - t, tr); faceBox(alongL, fixed, f, pb - t, pb, 0.006, 0.03, y0 + 0.3 + t, y0 + 0.82 - t, tr); }
      if (!TOP) { const yc = y0 + FH - 0.3; faceBox(alongL, fixed, f, a, b, -0.02, 0.05, yc - 0.1, yc, tr); faceBox(alongL, fixed, f, a, b, 0.05, 0.085, yc - 0.045, yc, tr); }
    };
    const face = (alongL, fixed, f, a, b) => {   // a wall face, less what is already panelled and the beds' headboard walls
      let iv = [[a, b]];
      const cut = (c0, c1) => { iv = iv.flatMap(([p, q]) => c1 <= p || c0 >= q ? [[p, q]] : [[p, c0], [c1, q]].filter(([x0, x1]) => x1 - x0 > 0.02)); };
      for (const [al, fx, c0, c1] of covered) if (al === alongL && Math.abs(fx - fixed) < 0.15) cut(c0, c1);
      for (const h of headSpans) if (h.alongL === alongL && Math.abs(h.fixed - fixed) < 0.2 && h.f === f) cut(h.c - 1.35, h.c + 1.35);
      for (const [p, q] of iv) { panelRun(alongL, fixed, f, p, q); covered.push([alongL, fixed, p, q]); }
    };
    const inRect = (L, W, r) => L > r[0] && L < r[2] && W > r[1] && W < r[3];
    const wet = [...T.tile, ...(T.plant || [])], fl = T.floors || [[0, 0, T.len, T.wid]];
    for (const [L0, W0, L1, W1] of T.walls) {
      const alongL = L1 - L0 >= W1 - W0;
      for (const f of [-1, 1]) {
        const fixed = alongL ? (f < 0 ? W0 : W1) : (f < 0 ? L0 : L1), m = alongL ? [(L0 + L1) / 2, fixed + f * 0.15] : [fixed + f * 0.15, (W0 + W1) / 2];
        if (wet.some(r => inRect(m[0], m[1], r)) || !fl.some(r => inRect(m[0], m[1], r))) continue;
        if (alongL) face(true, fixed, f, L0, L1); else face(false, fixed, f, W0, W1);
      }
    }
    for (const g0 of T.gal || []) {   // the long party-wall faces of the living rooms, and a canvas on those that carried prints
      const g = g0.endW ? { ...g0, W: T.wid - 0.06 / sW } : g0;
      if (g.L != null) face(false, g.L, g.f, g.s0, g.s1); else face(true, g.W, g.f, g.s0, g.s1);
      if (g.frames !== false) canvasArt(g.L == null, g.L ?? g.W, g.f, g.c ?? (g.s0 + g.s1) / 2, Math.min(1.1, (g.s1 - g.s0) * 0.4), u.plot + 1);
    }
    // the beds' walls: exposed brick behind the main bed, sage paint and sage panelling behind the second
    for (const h of headSpans) {
      if (h.i === 0) { const yc = h.alongL ? ceilAt(h.c, h.fixed) : ceilAt(h.fixed, h.c); faceBox(h.alongL, h.fixed, h.f, h.c - 1.35, h.c + 1.35, -0.01, 0.03, y0, yc, 'brickW'); }
      else panelRun(h.alongL, h.fixed, h.f, h.c - 1.35, h.c + 1.35, { lo: 'sageW', trim: 'sageW', up: 'sageW' });
    }
    // pendants (Apt 24): an opal-globe cluster on brass rods over the table, a brass ring with a warm glow in each bedroom
    // a pendant hangs only from a flat ceiling: under the slope its rod ran up to the rooflight glass (Charlie, 3 Dec round 18: "why is
    // there a chandelier hanging from glass in the middle of nowhere?")
    const flatAt = (L, W, r = 0.45) => !TOP || [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([a, b]) => ceilAt(L + a / sL, W + b / sW) >= PH_ROOF.CEIL - 0.04);
    if (flatAt(...(T.diningR || T.dining), 0.9)) { const [L, W] = T.diningR || T.dining, [px, pz] = X(L, W), yC = ceilAt(L, W);
      for (const [dx, dz, dy] of [[-0.18, 0, 0.55], [0.16, 0.1, 0.72], [0, -0.14, 0.88]]) {
        const x = px + dx, z = pz + dz, yb = Math.max(y0 + 1.75, Math.min(y0 + 2.08 - dy * 0.3, yC - 0.3));
        const sp = new THREE.SphereGeometry(0.11, 20, 14); sp.translate(x, yb, z); add('opal', sp);
        const rod = new THREE.CylinderGeometry(0.004, 0.004, yC - yb - 0.1, 6); rod.translate(x, (yC + yb + 0.1) / 2, z); add('brass', rod);
        const cup = new THREE.CylinderGeometry(0.045, 0.05, 0.05, 14); cup.translate(x, yb + 0.12, z); add('brass', cup); }
      const rose = new THREE.CylinderGeometry(0.09, 0.09, 0.03, 20); rose.translate(px, yC - 0.015, pz); add('brass', rose); }
    for (const bd of T.beds) { if (!flatAt(bd.at[0] + bd.face[0] * 0.3, bd.at[1] + bd.face[1] * 0.3, 0.4)) continue;
      const [px, pz] = X(bd.at[0] + bd.face[0] * 0.3, bd.at[1] + bd.face[1] * 0.3), yC = ceilAt(bd.at[0], bd.at[1]), yr = Math.max(y0 + 1.95, yC - 0.62);
      const ring = new THREE.TorusGeometry(0.32, 0.012, 8, 48); ring.rotateX(Math.PI / 2); ring.translate(px, yr, pz); add('brass', ring);
      const gl = new THREE.TorusGeometry(0.32, 0.008, 6, 48); gl.rotateX(Math.PI / 2); gl.translate(px, yr - 0.015, pz); add('glow', gl);
      for (let k2 = 0; k2 < 3; k2++) { const an = k2 * Math.PI * 2 / 3, w2 = new THREE.CylinderGeometry(0.002, 0.002, yC - yr, 4); w2.translate(px + Math.cos(an) * 0.32, (yC + yr) / 2, pz + Math.sin(an) * 0.32); add('brass', w2); }
      const rose = new THREE.CylinderGeometry(0.07, 0.07, 0.03, 20); rose.translate(px, yC - 0.015, pz); add('brass', rose); }
    { // recessed downlights spread through the whole flat on a grid about 1.25 m apart, on the flat ceilings, clear of the walls,
      // wardrobes and plant (Charlie, 3 Dec round 18: "there literally is spotlights in every unit... put spotlights in the roof spread
      // out throughout all the apartments... so it's bright throughout"); the photoreal renders put a spot lamp in each one
      const wr = T.wardrobe ? (T.wardrobe.face[1] ? [T.wardrobe.at[0] - T.wardrobe.len / 2, T.wardrobe.at[1] - 0.32, T.wardrobe.at[0] + T.wardrobe.len / 2, T.wardrobe.at[1] + 0.32] : [T.wardrobe.at[0] - 0.32, T.wardrobe.at[1] - T.wardrobe.len / 2, T.wardrobe.at[0] + 0.32, T.wardrobe.at[1] + T.wardrobe.len / 2]) : null;
      const blocked = [...T.walls, ...(T.plant || []).map(r => r.slice(0, 4)), ...(wr ? [wr] : [])];
      const near = (L, W, r) => blocked.some(q => L > q[0] - r && L < q[2] + r && W > q[1] - r && W < q[3] + r);
      for (const [L0, W0, L1, W1] of T.floors || [[0, 0, T.len, T.wid]]) {
        const nL = Math.max(1, Math.round((L1 - L0) / 1.25)), nW = Math.max(1, Math.round((W1 - W0) / 1.25));
        for (let i = 0; i < nL; i++) for (let j = 0; j < nW; j++) {
          const L = L0 + (L1 - L0) * (i + 0.5) / nL, W = W0 + (W1 - W0) * (j + 0.5) / nW;
          if (near(L, W, 0.3) || L < 0.45 || L > T.len - 0.45 || W < w0 + 0.45 || W > T.wid - 0.45) continue;
          if (chamf != null) { const q = P(L, W); if (q[0] + q[1] - chamf < 0.5) continue; }
          const yC = ceilAt(L, W); if (TOP && !flatAt(L, W, 0.25)) continue;
          const [x, z] = X(L, W);
          const ring = new THREE.CylinderGeometry(0.05, 0.05, 0.012, 24); ring.translate(x, yC - 0.006, z); add('spotTrim', ring);
          const disc = new THREE.CylinderGeometry(0.034, 0.034, 0.004, 20); disc.translate(x, yC - 0.0135, z); add('spotGlow', disc);
        }
      }
    }
    for (const w of T.walls) box(w[0] - 0.012, w[1] - 0.012, w[2] + 0.012, w[3] + 0.012, y0, y0 + 0.12, 'trim');   // white skirting round the partition ends
    if (T.tv) { const [ta, tb] = T.tv; at((ta + tb) / 2, w0 + 0.24, [0, 1]); media(K, { len: Math.min(1.6, (tb - ta) * sL), tv: !!T.tvOn }); }   // a low fluted walnut sideboard (Apt 24), with the TV where the sofa faces it
    { const [L, W] = T.coffee; at(L, W, [1, 0]); coffeeTable(K, {}); piece('coffee', L, W, [1, 0]); }
    if (T.cams) for (const [kind, [L, W]] of Object.entries(T.cams)) piece('cam', L, W, [0, 1], { kind });
    // white four-panel doors standing open in white architraves (Apt 24): an opening A -> B in a wall, hinged at B (or A), swung open into the
    // side of increasing L or W, the leaf against the jamb's wall
    for (const d of T.doors || []) {
      const [La, Wa, Lb, Wb] = d.at, alongL = Math.abs(Lb - La) > Math.abs(Wb - Wa), wd = d.wd || Math.min(0.84, Math.hypot(Lb - La, Wb - Wa) - 0.08);
      const panels = (fix, a0, a1, horiz) => { for (const [ta, tb] of [[0.12, 0.44], [0.56, 0.88]]) for (const [ha, hb] of [[0.18, 0.95], [1.1, 1.88]]) { const p0 = a0 + (a1 - a0) * ta, p1 = a0 + (a1 - a0) * tb; horiz ? box(Math.min(p0, p1), fix[0], Math.max(p0, p1), fix[1], y0 + ha, y0 + hb, 'archW') : box(fix[0], Math.min(p0, p1), fix[1], Math.max(p0, p1), y0 + ha, y0 + hb, 'archW'); } };
      const yTop = y0 + wallH;
      if (alongL) box(La - 0.01, Wa - 0.05, Lb + 0.01, Wa + 0.05, y0 + 2.04, yTop, 'wall'); else box(La - 0.05, Wa - 0.01, La + 0.05, Wb + 0.01, y0 + 2.04, yTop, 'wall');   // the lintel and the wall over it, to the ceiling (Charlie, 3 Dec round 17: "a gap above the door frame")
      if (globalThis.__closedDoors) {   // the photoreal 360s: every door shut in its frame (Charlie, 3 Dec round 18: "when you're in the
        // bedroom just close the door, obviously that makes the room feel bigger"), four panels and a brass lever on each face
        if (alongL) { for (const [a, b] of [[La - 0.07, La], [Lb, Lb + 0.07]]) box(a, Wa - 0.07, b, Wa + 0.07, y0, y0 + 2.1, 'archW'); box(La - 0.07, Wa - 0.07, Lb + 0.07, Wa + 0.07, y0 + 2.04, y0 + 2.11, 'archW'); box(La + 0.003, Wa - 0.02, Lb - 0.003, Wa + 0.02, y0 + 0.01, y0 + 2.035, 'doorW'); }
        else { for (const [a, b] of [[Wa - 0.07, Wa], [Wb, Wb + 0.07]]) box(La - 0.07, a, La + 0.07, b, y0, y0 + 2.1, 'archW'); box(La - 0.07, Wa - 0.07, La + 0.07, Wb + 0.07, y0 + 2.04, y0 + 2.11, 'archW'); box(La - 0.02, Wa + 0.003, La + 0.02, Wb - 0.003, y0 + 0.01, y0 + 2.035, 'doorW'); }
        const a0 = alongL ? La : Wa, a1 = alongL ? Lb : Wb, fx = alongL ? Wa : La;
        for (const sg of [-1, 1]) {
          for (const [ta, tb] of [[0.12, 0.44], [0.56, 0.88]]) for (const [ha, hb] of [[0.18, 0.95], [1.1, 1.88]]) { const p0 = a0 + (a1 - a0) * ta, p1 = a0 + (a1 - a0) * tb, d0 = fx + sg * 0.02, d1 = fx + sg * 0.026;
            alongL ? box(p0, Math.min(d0, d1), p1, Math.max(d0, d1), y0 + ha, y0 + hb, 'doorW') : box(Math.min(d0, d1), p0, Math.max(d0, d1), p1, y0 + ha, y0 + hb, 'doorW'); }
          const hp = a1 - (a1 - a0) * 0.1, e0 = fx + sg * 0.02, e1 = fx + sg * 0.075;
          alongL ? box(hp - 0.07, Math.min(e0, e1), hp + 0.03, Math.max(e0, e1), y0 + 1.03, y0 + 1.05, 'brass') : box(Math.min(e0, e1), hp - 0.07, Math.max(e0, e1), hp + 0.03, y0 + 1.03, y0 + 1.05, 'brass');
        }
        continue;
      }
      if (alongL) {   // wall at W = Wa: architrave both faces, leaf along W at the hinge jamb
        for (const [a, b] of [[La - 0.07, La], [Lb, Lb + 0.07]]) box(a, Wa - 0.07, b, Wa + 0.07, y0, y0 + 2.1, 'archW');
        box(La - 0.07, Wa - 0.07, Lb + 0.07, Wa + 0.07, y0 + 2.04, y0 + 2.11, 'archW');
        const hL = d.hingeA ? La + 0.025 : Lb - 0.025; box(hL - 0.02, Wa + 0.06, hL + 0.02, Wa + 0.06 + wd, y0 + 0.01, y0 + 2.03, 'doorW');
        panels([d.hingeA ? hL + 0.02 : hL - 0.025, d.hingeA ? hL + 0.025 : hL - 0.02], Wa + 0.06, Wa + 0.06 + wd, false);
      } else {        // wall at L = La: leaf along L at the hinge jamb
        for (const [a, b] of [[Wa - 0.02, Wa], [Wb, Wb + 0.07]]) box(La - 0.07, a, La + 0.07, b, y0, y0 + 2.1, 'archW');
        box(La - 0.07, Wa, La + 0.07, Wb + 0.07, y0 + 2.04, y0 + 2.11, 'archW');
        const hW = d.hingeA ? Wa + 0.035 : Wb - 0.025; box(La + 0.06, hW - 0.02, La + 0.06 + wd, hW + 0.02, y0 + 0.01, y0 + 2.03, 'doorW');
        panels([d.hingeA ? hW + 0.02 : hW - 0.025, d.hingeA ? hW + 0.025 : hW - 0.02], La + 0.06, La + 0.06 + wd, true);
      }
    }
    if (T.arm) { at(T.arm.at[0], T.arm.at[1], T.arm.face); armchair(K, { fab: 'cognac' }); piece('armchair', T.arm.at[0], T.arm.at[1], T.arm.face); }
    { const [L, W] = T.diningR || T.dining; piece('dining', L, W, [1, 0]); }
    // bedrooms
    T.beds.forEach((b, bi) => {
      piece('bed', b.at[0], b.at[1], b.face);
      at(b.at[0], b.at[1], b.face); bed(K, bi === 0 ? { w: b.w, fab: 'navy', throwM: 'mustard', soft: true } : { w: b.w, fab: 'sage', throwM: 'rust', soft: true });   // as Apt 24's two beds
      const half = b.w / 2 + 0.33, back = 0.85 / (b.face[1] ? sW : sL);   // metres along the bed (see the beds' 1.07 above)
      for (const s of [-1, 1]) { const L = b.at[0] + (b.face[1] ? s * half : -b.face[0] * back), W = b.at[1] + (b.face[1] ? -b.face[1] * back : s * half); at(L, W, b.face); bedside(K); }
    });
    if (T.wardrobe) { at(T.wardrobe.at[0], T.wardrobe.at[1], T.wardrobe.face); wardrobe(K, { len: T.wardrobe.len }); }
    // shower rooms: tray and glass screen at one end, WC and basin on an oak vanity, mirror
    for (const B of [T.bath, T.bath2].filter(Boolean)) {
      const [L0, W0, L1, W1] = B.r;
      for (const [a, b2, c, d] of [[L0, W0, L1, W0 + 0.02], [L0, W1 - 0.02, L1, W1], [L0, W0, L0 + 0.02, W1], [L1 - 0.02, W0, L1, W1]]) box(a, b2, c, d, y0, y0 + 2.1, 'marbleT');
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
