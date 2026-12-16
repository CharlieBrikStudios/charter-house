// Venture House fitted out on the cut-away floors (placeholder layouts, 16 Dec 2026): each flat's slot gets an open-plan
// kitchen-living room on its main window wall, a hall with the shower room beside it, and the bedroom (or two) behind, in the
// Charter House finishes (Chaz, 16 Dec: "if you don't have a spec or CGI, you can use the internals from Charterhouse").
// The planning plans disagree with each other on the wing, so these follow the model's unit slots, not a drawn plan.
// Built in the sheet frame (local x = s along Cross Street, z = t back from it), inside the model's transform.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CUT } from './materials.js?v=1796680000';
import { plankTexture, weaveTexture, tileTexture, finishUV } from './finishes.js?v=1796680000';
import { Kit, sofa, bed, bedside, kitchen, chair, diningTable, coffeeTable, rug } from './furniture.js?v=1796680000';
import { VH_LEVELS } from './vh_data.js?v=1796680000';

let MATS = null;
function mats() {
  if (MATS) return MATS;
  const m = (c, r = 0.6, mt = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt, clippingPlanes: [CUT], ...extra });
  MATS = { tileWall: m('#ffffff', 0.3, 0, { map: tileTexture({ base: '#dcd8d0', grout: '#c4c0b8', w: 0.6, h: 0.3, nx: 2, ny: 4 }) }), wall: m('#f1ece4', 0.9), ceil: m('#f6f3ee', 0.95),
    tile: m('#ffffff', 0.35, 0, { map: tileTexture({ base: '#b9b6b0', grout: '#a19e98' }) }), carpet: m('#ffffff', 1, 0, { map: weaveTexture({ base: '#c9bfb2', size: 0.3, carpet: true }) }),
    lvt: m('#ffffff', 0.5, 0, { map: plankTexture({ base: '#b98d5f', seed: 7 }) }), ceramic: m('#ffffff', 0.08), oak: m('#a87b4f', 0.45), mirror: m('#e6eaec', 0.05, 1),
    glass: new THREE.MeshStandardMaterial({ color: '#cfe6e2', roughness: 0.05, transparent: true, opacity: 0.35, clippingPlanes: [CUT] }) };
  return MATS;
}
// which wall the living room is on: t+ (Cross Street, the main range), s- (Half Street, the wing's end), s+ (the courtyard face)
const axisOf = (s0, t0, s1, t1) => s0 >= 33 && t0 >= 4.5 ? 's-' : t1 <= 5.5 ? 's-' : t0 >= 11 ? (s1 <= 34 ? 's+' : 's-') : 't+';

// zones along L: living (with the kitchen), hall and shower room, bedroom(s). Short flats shrink living and hall first,
// so every bedroom keeps at least 2.9 m for the bed; narrow 2-beds (under 6.2 m) split the bedroom zone with a single bed in the second.
function zones(Lt, Wt, beds) {
  let Ll = Math.max(3.6, Math.min(5.2, Lt * 0.44)), Lh = Math.min(2.3, Math.max(1.8, Lt - Ll - 3.0));
  const need = 2.9; let over = Ll + Lh + 0.05 + need - Lt;
  if (over > 0) { const d = Math.min(over, Ll - 3.2); Ll -= d; over -= d; }
  if (over > 0) { Lh -= Math.min(over, Lh - 1.6); }
  const Lb = Ll + Lh + 0.05, two = beds > 1 && Wt >= 4.6 && Lt - Lb >= 2.4;
  return { Ll, Lh, Lb, two };
}
export function buildVHFitout(units, F, FH, FM) {
  const M = mats();
  const G = {}; const add = (k, g) => (G[k] ||= []).push(g.index ? g.toNonIndexed() : g);
  const K = new Kit(), pieces = [];
  for (const u of units) {
    const s0 = u.fp[0] + 0.12, s1 = u.fp[2] - 0.12, t0 = -u.fp[3] + 0.12, t1 = -u.fp[1] - 0.12;   // inside the party walls
    const lv = VH_LEVELS[u.floor] ?? F * FH, y0 = lv + 0.03, wallH = (u.floor < 3 ? VH_LEVELS[u.floor + 1] : lv + 2.6) - lv - 0.32;
    const ax = axisOf(s0, t0, s1, t1);
    let X, Dd, Lt, Wt;
    if (ax === 't+') { X = (L, W) => [s0 + W, t0 + L]; Dd = (dL, dW) => [dW, dL]; Lt = t1 - t0; Wt = s1 - s0; }
    else if (ax === 's-') { X = (L, W) => [s1 - L, t0 + W]; Dd = (dL, dW) => [-dL, dW]; Lt = s1 - s0; Wt = t1 - t0; }
    else { X = (L, W) => [s0 + L, t0 + W]; Dd = (dL, dW) => [dL, dW]; Lt = s1 - s0; Wt = t1 - t0; }
    const box = (L0, W0, L1, W1, ya, yb, k) => { const [a, b] = X(L0, W0), [c, d] = X(L1, W1);
      const g = new THREE.BoxGeometry(Math.max(0.01, Math.abs(c - a)), Math.max(0.01, yb - ya), Math.max(0.01, Math.abs(d - b))); g.translate((a + c) / 2, (ya + yb) / 2, (b + d) / 2); add(k, g); };
    const wallW = (L, Wa, Wb, gaps) => { let w = Wa; for (const [g0, g1] of [...gaps, [Wb, Wb]]) { if (g0 - w > 0.05) box(L - 0.05, w, L + 0.05, g0, y0, y0 + wallH, 'wall'); w = g1; } };   // a partition across, with door gaps
    const at = (L, W, face) => { const [x, z] = X(L, W); K.at(x, y0, z, Dd(face[0], face[1])); };
    const piece = (t, L, W, face, o = {}) => { const [x, z] = X(L, W), [fx, fz] = Dd(face[0], face[1]); pieces.push({ t, x, y: y0, z, fx, fz, plot: u.plot, ...o }); };
    // zones along L: living (with the kitchen), the hall and shower room, the bedroom(s)
    const { Ll, Lh, Lb, two } = zones(Lt, Wt, u.beds);
    const bathW = Math.min(2.2, Wt * 0.42);
    const half = Wt / 2;
    // partitions: living | hall (door from the living room), hall | bedrooms (a door into each), the shower-room wall (door off the hall)
    wallW(Ll, 0, Wt, [[bathW + 0.25, bathW + 1.1]]);
    wallW(Lb, 0, Wt, two ? [[bathW + 0.2, Math.min(half - 0.15, bathW + 1.0)], [half + 0.3, half + 1.1]] : [[bathW + 0.2, bathW + 1.0]]);
    if (two) box(Lb, half - 0.05, Lt, half + 0.05, y0, y0 + wallH, 'wall');
    { const [a, b] = [Ll + 0.05, Lb - 0.05]; box(a, bathW - 0.05, a + (b - a) * 0.15, bathW + 0.05, y0, y0 + wallH, 'wall'); box(b - (b - a) * 0.15, bathW - 0.05, b, bathW + 0.05, y0, y0 + wallH, 'wall'); box(a + (b - a) * 0.15, bathW - 0.05, b - (b - a) * 0.15, bathW + 0.05, y0 + 2.05, y0 + wallH, 'wall'); }
    // floors: oak-look planks in the living room and hall, carpet in the bedrooms, tiles in the shower room
    box(0, 0, Lt, Wt, y0 + wallH - 0.01, y0 + wallH, 'ceil');
    box(0, 0, Ll, Wt, y0, y0 + 0.008, 'lvt'); box(Ll, bathW, Lb, Wt, y0, y0 + 0.008, 'lvt'); box(Lb, 0, Lt, Wt, y0, y0 + 0.01, 'carpet'); box(Ll, 0, Lb, bathW, y0, y0 + 0.012, 'tile');
    // shower room: tiles to dado height, tray and glass screen at the W = 0 end... along the party wall, basin on an oak vanity, WC
    { const a0 = Ll + 0.05, a1 = Lb - 0.05, b0 = 0, b1 = bathW - 0.05;
      for (const [a, b2, c, d] of [[a0, b0, a1, b0 + 0.02], [a0, b1 - 0.02, a1, b1], [a0, b0, a0 + 0.02, b1], [a1 - 0.02, b0, a1, b1]]) box(a, b2, c, d, y0, y0 + 1.2, 'tileWall');
      box(a0, b0, a1, b0 + 0.85, y0, y0 + 0.04, 'ceramic'); box(a0 + 0.05, b0 + 0.85, a0 + (a1 - a0) * 0.55, b0 + 0.86, y0 + 0.04, y0 + 2.0, 'glass');
      const m = (b0 + 0.85 + b1) / 2;
      box(a1 - 0.45, m - 0.3, a1, m + 0.3, y0 + 0.45, y0 + 0.82, 'oak'); box(a1 - 0.4, m - 0.26, a1 - 0.04, m + 0.26, y0 + 0.82, y0 + 0.9, 'ceramic'); box(a1 - 0.02, m - 0.28, a1, m + 0.28, y0 + 1.1, y0 + 1.8, 'mirror');
      box(a0, m - 0.18, a0 + 0.55, m + 0.18, y0 + 0.3, y0 + 0.42, 'ceramic'); box(a0, m - 0.22, a0 + 0.15, m + 0.22, y0 + 0.42, y0 + 1.05, 'ceramic'); }
    // kitchen along the party wall (W = 0) at the back of the living room; table by the window; sofa on the far wall facing in
    { const kb = Ll - 0.15, ka = Math.max(0.9, kb - 3.0), len = kb - ka; at((ka + kb) / 2, 0.31, [0, 1]); const [sx, sz] = X(ka + len * 0.7, 0.31), [hx, hz] = X(ka + len * 0.25, 0.31);
      kitchen(K, { len, col: 'sageK', sink: K.localX(sx, sz), hob: K.localX(hx, hz) }); }
    { const L = 1.05, W = Math.min(Wt * 0.32, 1.9); at(L, W, [1, 0]); diningTable(K, { w: 0.8, d: 0.8, round: true, top: 'oak' }); at(L, W - 0.62, [0, 1]); chair(K, { fab: 'charcoalF' }); at(L, W + 0.62, [0, -1]); chair(K, { fab: 'charcoalF' }); piece('dining', L, W, [1, 0]); }
    { const L = Ll * 0.58, W = Wt - 0.5, len = Math.min(2.0, Ll - 1.4); at(L, W, [0, -1]); sofa(K, { len, fab: 'dove', cushions: ['charcoalF', 'sage'] }); piece('sofa', L, W, [0, -1], { len });
      piece('art', L, W + 0.46, [0, -1], { w: 1.0, h: 0.75, yc: 1.5 });
      at(L, W - 1.05, [1, 0]); coffeeTable(K, {}); piece('coffee', L, W - 1.05, [1, 0]); at(L, W - 1.1, [1, 0]); rug(K, { w: 1.5, d: 1.9, m: 'rug1' }); }
    // bedrooms: the bed head on the hall wall, facing the window
    const rooms = two ? [[0, half], [half, Wt]] : [[0, Wt]];
    rooms.forEach(([wa, wb], i) => { const narrow = wb - wa < 2.9, bw = i === 0 ? (narrow ? 1.35 : 1.5) : (narrow ? 0.9 : 1.2), W = (wa + wb) / 2, L = Lb + 0.1 + 1.05; if (Lt - Lb < 2.3) return;
      at(L, W, [1, 0]); bed(K, { w: bw, fab: 'linen', throwM: 'sage', pillow2: 'linenGrey' }); piece('bed', L, W, [1, 0], { w: bw });
      for (const sd of [-1, 1]) { const Wn = W + sd * (bw / 2 + 0.33); if (Wn > wa + 0.25 && Wn < wb - 0.25) { at(Lb + 0.3, Wn, [1, 0]); bedside(K); } } });
  }
  const grp = new THREE.Group(); grp.name = 'vhFit' + F; grp.userData.pieces = pieces;
  for (const [k, list] of Object.entries(G)) { const g = mergeGeometries(finishUV(list, M[k]), false); if (!g) continue; const me = new THREE.Mesh(g, M[k]); me.castShadow = me.receiveShadow = k !== 'glass'; me.name = 'vhfit_' + k; if (k === 'ceil') me.visible = false; grp.add(me); }   // ceilings show only in room 360s
  for (const [k, list] of Object.entries(K.b)) { const g = mergeGeometries(list.map(x => (x.index ? x.toNonIndexed() : x)), false); if (!g || !FM[k.split('@')[0]]) continue; const me = new THREE.Mesh(g, FM[k.split('@')[0]]); me.castShadow = me.receiveShadow = true; me.name = 'vhfurn_' + k; grp.add(me); }
  return grp;
}

// Room 360 camera points per flat (eye height 1.55 m): the living room, and each bedroom. Same zone maths as the fit-out.
// Each point is in the sheet frame (s, y, t) with a look point towards the main window.
export function vhRoomCams(u) {
  const s0 = u.fp[0] + 0.12, s1 = u.fp[2] - 0.12, t0 = -u.fp[3] + 0.12, t1 = -u.fp[1] - 0.12, y = (VH_LEVELS[u.floor] ?? 0) + 0.03 + 1.55;
  const ax = axisOf(s0, t0, s1, t1);
  let X, Lt, Wt;
  if (ax === 't+') { X = (L, W) => [s0 + W, t0 + L]; Lt = t1 - t0; Wt = s1 - s0; }
  else if (ax === 's-') { X = (L, W) => [s1 - L, t0 + W]; Lt = s1 - s0; Wt = t1 - t0; }
  else { X = (L, W) => [s0 + L, t0 + W]; Lt = s1 - s0; Wt = t1 - t0; }
  const { Ll, Lb, two } = zones(Lt, Wt, u.beds), Lm = Lb + (Lt - Lb) * 0.5;
  const pt = (room, L, W, lookL, lookW) => { const [s, t] = X(L, W), [ls, lt] = X(lookL, lookW); return { plot: u.plot, room, s: +s.toFixed(2), y: +y.toFixed(2), t: +t.toFixed(2), look: [+ls.toFixed(2), +y.toFixed(2), +lt.toFixed(2)] }; };
  const out = [pt('living', Ll * 0.62, Wt * 0.45, 0, Wt * 0.45)];
  const half = Wt / 2, Lf = Math.min(Lt - 0.45, Lb + 2.75);   // just past the foot of the bed (head on the hall wall)
  const rooms = two ? [[0, half], [half, Wt]] : [[0, Wt]];
  rooms.forEach(([wa, wb], i) => { const W = (wa + wb) / 2, Ws = W + (wb - wa) * 0.18; out.push(pt('bed' + (i + 1), Lf, Ws, Lb, W)); });
  return out;
}
