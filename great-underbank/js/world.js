// Stockport town centre around Charter House, built from OpenStreetMap footprints (© OpenStreetMap contributors),
// the architect's site plan (St Mary's Gate, neighbours) and drone footage for heights and character.
// Terrain heights are estimates relative to Charter House's ground floor (61.77 m AOD).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CG_PAVE, HV_PAVE } from './data.js?v=1796680000';
import { buildShopfronts } from './shopfronts.js?v=1796680000';

// ------------------------------------------------------------------ terrain
let TER = null, TH = null, TH_RAW = null;
// Wellington Street through its junction with Fletcher Street (OpenStreetMap, roads.json), and the side of it away from the Print
// House (the grass bank): the new pavement there, the level ground under it and the trees kept off it (360 drafts, round 1)
export const WELL_FAR = { line: [[-47.4, 299.7], [-39.6, 274.8], [-35.0, 259.8], [-25.7, 229.4], [-20.4, 212.6], [-18.4, 207.4], [-16.4, 203.6], [-14.8, 201.1], [-11.6, 196.9], [-8.2, 192.5], [-1.0, 184.4], [16.1, 170.6], [18.8, 168.5], [23.2, 164.4], [29.0, 158.9]], node: [-14.8, 201.1], reach: 30 };
export function wellingtonFar(x, z) {   // d: distance from the centre line; bank: on the far side; reachD: distance from the junction
  const L = WELL_FAR.line; let bd = 1e9, cr = 0;
  for (let i = 0; i < L.length - 1; i++) {
    const a = L[i], b = L[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2)), qx = a[0] + dx * t, qz = a[1] + dz * t, d = Math.hypot(x - qx, z - qz);
    if (d < bd) { bd = d; cr = dx * (z - qz) - dz * (x - qx); }
  }
  return { d: bd, bank: cr > 0, reachD: Math.hypot(x - WELL_FAR.node[0], z - WELL_FAR.node[1]) };
}
// Every street round the two sites runs smooth: the 4 m LiDAR grid left little hills and dips in the roads (Charlie, 26 Nov
// round 8: "what's this little hill in the road here? Make it just smooth and flat", at St Mary's Gate, St Mary's church and
// St Joseph's). Each road's centre line is sampled every 2 m, its heights smoothed with a running mean (about 14 m wide, three
// passes), and the ground over the road and 2 m either side is set level across to that profile, easing back over 3 m. The
// street-by-street levels further down (Churchgate, Harvey Street, the lanes, the Print House plot) still apply over this.
const ROAD_KINDS = new Set(['residential', 'service', 'unclassified', 'tertiary', 'secondary', 'trunk', 'primary', 'primary_link', 'living_street']);
function smoothRoads(t, roads) {
  const sm = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
  const n = t.nx * t.nz, SW = new Float32Array(n), SH = new Float32Array(n), DM = new Float32Array(n).fill(1e9);
  for (const r of roads) {
    if (!ROAD_KINDS.has(r.k) || r.b || !r.c || r.c.length < 2) continue;
    const c = r.c; if (c.every(([x, z]) => x < -320 || x > 140 || z < -140 || z > 340)) continue;
    const pts = []; for (let k = 0; k < c.length - 1; k++) {
      const [x0, z0] = c[k], [x1, z1] = c[k + 1], m = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2));
      for (let q = (k ? 1 : 0); q <= m; q++) pts.push([x0 + (x1 - x0) * q / m, z0 + (z1 - z0) * q / m]);
    }
    let h = pts.map(([x, z]) => terrainH(x, z));
    for (let pass = 0; pass < 3; pass++) h = h.map((_, i) => { let s = 0, m = 0; for (let k = Math.max(0, i - 3); k <= Math.min(h.length - 1, i + 3); k++) { s += h[k]; m++; } return s / m; });
    const hw = (r.w || 6) / 2, R = hw + 5;
    for (let k = 0; k < pts.length; k++) {
      const [px, pz] = pts[k], i0 = Math.max(0, Math.floor((px - R - t.x0) / t.cell)), i1 = Math.min(t.nx - 1, Math.ceil((px + R - t.x0) / t.cell));
      const j0 = Math.max(0, Math.floor((pz - R - t.z0) / t.cell)), j1 = Math.min(t.nz - 1, Math.ceil((pz + R - t.z0) / t.cell));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
        const x = t.x0 + i * t.cell, z = t.z0 + j * t.cell, d = Math.hypot(x - px, z - pz); if (d > R) continue;
        const q = j * t.nx + i, w = 1 / (d * d + 1); SW[q] += w; SH[q] += w * h[k]; if (d - hw < DM[q]) DM[q] = d - hw;
      }
    }
  }
  for (let q = 0; q < n; q++) { if (!SW[q]) continue; const w = 1 - sm((DM[q] - 2) / 3); if (w > 0) TH[q] = TH[q] * (1 - w) + (SH[q] / SW[q]) * w; }
}
export function setTerrain(t, raw = false, roads = null) {
  TER = t; TH = new Float32Array(t.h.length); for (let i = 0; i < t.h.length; i++) TH[i] = t.h[i] / 10;
  TH_RAW = TH;
  if (raw) return;   // another town (Hyde): no Stockport street corrections
  if (roads && t.src === 'lidar') smoothRoads(t, roads);
  // the ground is now the Environment Agency's 1 m LiDAR (Charlie, 18 Nov: true levels for the Underbanks, Market Place, Hillgate
  // and the Print House streets), so the two guessed Churchgate slopes below are not needed; the architect's levels round
  // Charter House itself (Churchgate and Harvey Street pavements, the play park) still apply
  const lidar = t.src === 'lidar';
  // local knowledge: Churchgate runs gently DOWNHILL from Charter House to St Mary's and the Market Place (the estimated grid had it rising)
  const sm = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
  if (!lidar) for (let j = 0; j < t.nz; j++) for (let i = 0; i < t.nx; i++) {
    const x = t.x0 + i * t.cell, z = t.z0 + j * t.cell;
    const w = sm((10 - x) / 40) * (1 - sm((-260 - x) / 100)) * (1 - sm((Math.abs(z + 10) - 110) / 90));
    if (w > 0) TH[j * t.nx + i] -= w * 0.08 * Math.min(110, Math.max(0, 10 - x));
  }
  // St Mary's Gate stretch (Charlie, 6 Nov): Churchgate falls at an even, gentle 3% from Charter House towards St Mary's and
  // the Market Place instead of rolling up and down, and St Mary's Gate stands on that even slope
  if (!lidar) for (let j = 0; j < t.nz; j++) for (let i = 0; i < t.nx; i++) {
    const x = t.x0 + i * t.cell, z = t.z0 + j * t.cell;
    const w3 = sm((6 - x) / 8) * (1 - sm((-150 - x) / 40)) * (1 - sm((Math.abs(z - 3) - 18) / 12));
    if (w3 > 0) { const T = -0.03 - 0.03 * Math.max(0, 4 - x); TH[j * t.nx + i] = TH[j * t.nx + i] * (1 - w3) + T * w3; }
  }
  // Churchgate climbs past Charter House (architect's NE elevation, Charlie 12 Nov): the road follows the pavement line in
  // data.js (CG_PAVE, less the 0.14 kerb) from the Harvey Street corner to just past the far end of the building, then eases
  // back into the street levels beyond. Street side only (z < 0.5); the park and the far pavement follow.
  for (let j = 0; j < t.nz; j++) for (let i = 0; i < t.nx; i++) {
    const x = t.x0 + i * t.cell, z = t.z0 + j * t.cell;
    const w4 = sm((x + 4) / 4) * (1 - sm((x - 30) / 25)) * sm((z + 20) / 5) * (1 - sm((z - 0.5) / 2.5));
    if (w4 > 0) { const T = CG_PAVE(Math.min(x, 30)) - 0.14 - G0; TH[j * t.nx + i] = TH[j * t.nx + i] * (1 - w4) + T * w4; }
  }
  // Harvey Street falls past Charter House (architect's front elevation, Charlie 12 Nov): the road follows HV_PAVE (less the
  // kerb) from the Churchgate corner to the SW end of the building, the garden frontage beyond the SW end follows it, and
  // it eases back into the street levels beyond by the Apsley Street bend. The far side stops short of St Mary's Gate.
  for (let j = 0; j < t.nz; j++) for (let i = 0; i < t.nx; i++) {
    const x = t.x0 + i * t.cell, z = t.z0 + j * t.cell;
    const xe = 0.5 + 11.5 * sm((z - 20.6) / 1.4);
    const w5 = sm((x + 13.5) / 2) * (1 - sm((x - xe) / 2.5)) * sm((z + 3) / 2.5) * (1 - sm((z - 24) / 12));
    if (w5 > 0) { const T = HV_PAVE(Math.max(0, Math.min(z, 21.3))) - 0.14 - G0; TH[j * t.nx + i] = TH[j * t.nx + i] * (1 - w5) + T * w5; }
  }
  // the service lanes behind Charter House (Charlie, 19 Nov: "flatten out the road behind, it's all on an angle"): on the 4 m
  // grid they tipped sideways off the SW end of the building and kinked up at the bend. Each lane is now level across its
  // width and follows its own smoothed centre line, so it runs at an even grade (OSM service ways, roads.json 870, 872-874)
  const LANES = [[[-6.0, 18.5], [-30.8, 17.4]], [[-6.0, 24.0], [0.2, 23.8], [4.8, 23.9], [9.9, 24.4], [12.2, 25.1], [13.5, 27.5]],
    [[8.4, 30.0], [13.5, 27.5], [17.9, 25.4]], [[14.8, 47.8], [17.8, 42.7], [22.8, 33.9]]];
  const LHW = 2.1, prof = LANES.map((c) => {   // centre-line heights every metre, then two passes of a 12 m running mean
    const pts = []; for (let k = 0; k < c.length - 1; k++) {
      const [x0, z0] = c[k], [x1, z1] = c[k + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L));
      for (let q = (k ? 1 : 0); q <= n; q++) pts.push([x0 + (x1 - x0) * q / n, z0 + (z1 - z0) * q / n]);
    }
    const h0 = pts.map(([x, z]) => terrainH(x, z)); let h = h0.slice();
    for (let pass = 0; pass < 2; pass++) h = h.map((_, i) => { let s = 0, m = 0; for (let k = Math.max(0, i - 6); k <= Math.min(h.length - 1, i + 6); k++) { s += h[k]; m++; } return s / m; });
    // the lane behind Charter House stays at Harvey Street's level past the building's end, and only then climbs: the running mean
    // pulled the climb back to the corner, where the yard paving rose in a wedge against the wall (Charlie, 26 Nov round 8: "what's
    // this little lump of floor... this weird little lip... the pavement just needs to always be flush flat")
    if (c[0][0] === -6.0 && c[0][1] === 24.0) h = h.map((v, i) => { const x = pts[i][0], w = Math.max(0, Math.min(1, (x - 9) / 4)); return h0[i] * (1 - w) + v * w; });
    return { pts, h };
  });
  const laneH = [];
  for (let j = 0; j < t.nz; j++) for (let i = 0; i < t.nx; i++) {
    const x = t.x0 + i * t.cell, z = t.z0 + j * t.cell;
    if (x < -36 || x > 28 || z < 12 || z > 52) continue;
    let sw = 0, sh = 0, wm = 0;
    for (const P of prof) {
      let best = 1e9, bh = 0;
      for (let k = 0; k < P.pts.length; k++) { const d = Math.hypot(P.pts[k][0] - x, P.pts[k][1] - z); if (d < best) { best = d; bh = P.h[k]; } }
      const w = 1 - sm((best - LHW - 1.5) / 2);
      if (w > 0) { sw += w; sh += w * bh; wm = Math.max(wm, w); }
    }
    if (wm > 0) laneH.push([j * t.nx + i, wm, sh / sw]);
  }
  for (const [k, w, h] of laneH) TH[k] = TH[k] * (1 - w) + h * w;
  // the head of Harvey Street, round its bend by the brewery and west towards Wellington Road, and the start of Apsley Street
  // (360 drafts, round 1: "the little hills in the ground... pavements like a normal street"): the street and 7 m either side
  // follow the street's own smoothed centre line, level across, so the road and its new pavements run smooth
  if (lidar) {
    const ST2 = [[[-6.0, 24.0], [-6.3, 31.5], [-9.6, 36.1], [-20, 36.4], [-50, 35], [-62, 34.4]], [[-7.6, 35.0], [-1, 41], [14.8, 47.8], [29.4, 55.5]]];
    const pr2 = ST2.map((c) => {
      const pts = []; for (let k = 0; k < c.length - 1; k++) {
        const [x0, z0] = c[k], [x1, z1] = c[k + 1], L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L));
        for (let q = (k ? 1 : 0); q <= n; q++) pts.push([x0 + (x1 - x0) * q / n, z0 + (z1 - z0) * q / n]);
      }
      let h = pts.map(([x, z]) => terrainH(x, z));
      for (let pass = 0; pass < 3; pass++) h = h.map((_, i) => { let s = 0, m = 0; for (let k = Math.max(0, i - 7); k <= Math.min(h.length - 1, i + 7); k++) { s += h[k]; m++; } return s / m; });
      return { pts, h };
    });
    // where the two meet, Apsley Street starts at Harvey Street's level
    { const a = pr2[1], hh = pr2[0]; let bd = 1e9, bh = 0; for (let k = 0; k < hh.pts.length; k++) { const d = Math.hypot(hh.pts[k][0] - a.pts[0][0], hh.pts[k][1] - a.pts[0][1]); if (d < bd) { bd = d; bh = hh.h[k]; } }
      const dd = bh - a.h[0]; a.h = a.h.map((v, i) => v + dd * Math.max(0, 1 - i / 14)); }
    const set2 = [];
    for (let j = 0; j < t.nz; j++) for (let i = 0; i < t.nx; i++) {
      const x = t.x0 + i * t.cell, z = t.z0 + j * t.cell;
      if (x < -72 || x > 40 || z < 16 || z > 66) continue;
      let sw = 0, sh = 0, wm = 0;
      for (const P of pr2) {
        let best = 1e9, bh = 0;
        for (let k = 0; k < P.pts.length; k++) { const d = Math.hypot(P.pts[k][0] - x, P.pts[k][1] - z); if (d < best) { best = d; bh = P.h[k]; } }
        const w = 1 - sm((best - 7) / 3);
        if (w > 0) { sw += w; sh += w * bh; wm = Math.max(wm, w); }
      }
      if (wm > 0) set2.push([j * t.nx + i, wm, sh / sw]);
    }
    for (const [k, w, h] of set2) TH[k] = TH[k] * (1 - w) + h * w;
  }
  // under Charter House itself the ground stays just below its ground floor: on the LiDAR the ground rises with Churchgate past
  // the building and came up through the ground-floor flats as a grey slope in the cut-away (Charlie, 19 Nov). Both wings.
  for (let j = 0; j < t.nz; j++) for (let i = 0; i < t.nx; i++) {
    const x = t.x0 + i * t.cell, z = t.z0 + j * t.cell;
    const inCG = x > 1 && x < 22 && z > 1 && z < 10.5, inHV = x > 1 && x < 11 && z > 1 && z < 21;   // grid points inside the walls only
    if (inCG || inHV) TH[j * t.nx + i] = Math.min(TH[j * t.nx + i], -0.12 - G0);
    // the residents' courtyard (and the grid line just past its east wall): the LiDAR rises towards Churchgate's high end and the
    // ground came up through the paving by the picnic table, up to 0.8 m (the courtyard 360, 20 Nov); the walls hide the step
    else if (x > 11 && x < 25 && z > 11 && z < 21) TH[j * t.nx + i] = Math.min(TH[j * t.nx + i], -0.2 - G0);
  }
  // the play park sits level with Churchgate (no grass bank between the pavement and its railings)
  const jr = Math.round((-6.6 - t.z0) / t.cell);
  for (let j = 0; j < t.nz; j++) for (let i = 0; i < t.nx; i++) {
    const x = t.x0 + i * t.cell, z = t.z0 + j * t.cell;
    const w2 = sm((x + 8) / 8) * sm((48 - x) / 8) * sm((z + 60) / 8) * sm((-8 - z) / 3);
    if (w2 > 0) TH[j * t.nx + i] = TH[j * t.nx + i] * (1 - w2) + TH[jr * t.nx + i] * w2;
  }
  // Market Place: the Market Hall stands level on the square. The LiDAR falls 2 m across its footprint towards the Underbanks,
  // so the hall stood on a stone plinth that showed (Charlie, 23 Nov: "it's still on a slight plinth, get rid of it"). The
  // ground under it and round it is made level with its Churchgate end, easing back to the real levels over 8 m.
  if (lidar) {
    const ci = (x, z) => { const i = Math.round((x - t.x0) / t.cell), j = Math.round((z - t.z0) / t.cell); return j * t.nx + i; };
    let lv = 0, nl = 0; for (let z = -6; z <= 6; z += 4) { lv += TH[ci(-148, z)]; nl++; } lv /= nl;
    const bx0 = -220, bx1 = -148, bz0 = -19, bz1 = 15;
    for (let j = 0; j < t.nz; j++) for (let i = 0; i < t.nx; i++) {
      const x = t.x0 + i * t.cell, z = t.z0 + j * t.cell;
      const dx = Math.max(bx0 - x, 0, x - bx1), dz = Math.max(bz0 - z, 0, z - bz1), d = Math.hypot(dx, dz);
      if (d >= 8) continue; const w = 1 - sm(d / 8);
      TH[j * t.nx + i] = TH[j * t.nx + i] * (1 - w) + lv * w;
    }
  }
  // The Print House plot (both blocks, the walkways and the residents' garden): the LiDAR rises towards Seaton House and the
  // ground came up through the ground-floor flats by as much as 1.3 m (a pale floor in the Apt 1 360, 21 Nov) and through the
  // garden paving. Kept 0.1 m under the plot's level here; the buildings still take their heights from the ground as it was
  // (groundAtRaw), so nothing moves.
  // Wellington Street, the side across from the Print House (360 drafts, round 1: "no pavement on the other side of Wellington
  // Street"): the grass bank came right down to the kerb. Out to 11.5 m from the street's centre line the ground is made level
  // across with the street, so the new pavement lies flat and the bank rises behind it, within 30 m of the Fletcher Street end
  if (lidar) {
    const pts = []; for (let k = 0; k < WELL_FAR.line.length - 1; k++) {
      const [x0, z0] = WELL_FAR.line[k], [x1, z1] = WELL_FAR.line[k + 1], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0)));
      for (let q = (k ? 1 : 0); q <= n; q++) pts.push([x0 + (x1 - x0) * q / n, z0 + (z1 - z0) * q / n]);
    }
    let h = pts.map(([x, z]) => terrainH(x, z));
    for (let pass = 0; pass < 2; pass++) h = h.map((_, i) => { let s = 0, m = 0; for (let k = Math.max(0, i - 6); k <= Math.min(h.length - 1, i + 6); k++) { s += h[k]; m++; } return s / m; });
    const set = [];
    for (let j = 0; j < t.nz; j++) for (let i = 0; i < t.nx; i++) {
      const x = t.x0 + i * t.cell, z = t.z0 + j * t.cell; if (x < -50 || x > 30 || z < 160 || z > 250) continue;
      const f = wellingtonFar(x, z); if (!f.bank || f.reachD > WELL_FAR.reach + 6 || f.d > 15.5) continue;
      let bk = 0, bd = 1e9; for (let k = 0; k < pts.length; k++) { const d = Math.hypot(pts[k][0] - x, pts[k][1] - z); if (d < bd) { bd = d; bk = k; } }
      const w = (1 - sm((f.d - 11.5) / 4)) * (1 - sm((f.reachD - WELL_FAR.reach) / 6));
      if (w > 0) set.push([j * t.nx + i, w, h[bk]]);
    }
    for (const [k, w, hh] of set) TH[k] = TH[k] * (1 - w) + hh * w;
  }
  TH_RAW = TH.slice();
  const PO = [-61.99, 195.59], PU = [-0.0993, 0.9951], PV = [0.9951, 0.0993], sa = -11.7 * Math.PI / 180;
  const SX = [Math.cos(sa), Math.sin(sa)], SY = [-Math.sin(sa), Math.cos(sa)], SO = [-3.57, 16.71];
  const COURT = [[6.1, 11.57], [31.12, 11.57], [31.12, 16.17], [17.38, 23.1], [12.0, 34.52], [9.86, 24.23], [7.82, 14.35]];
  const SEATON = [[21.75, 14.82], [15.99, 16.16], [17.1, 21.09], [17.58, 23.35], [-1.03, 27.53], [1.78, 39.66], [26.0, 34.64]];   // under Seaton House too (hidden, and it keeps its own heights)
  // the path from Seaton House's gate down to the garden, from the top of its steps, a metre wider each side than its walls: the
  // natural ground stood up through its level part as a grey mound (Charlie, 27 Nov round 12: "this should just be a straight
  // staircase... what is this grey lump in the floor?")
  const SPATH = [[21.65, 18.62], [27.73, 17.37], [30.89, 32.57], [24.81, 33.81]];
  const inPoly = (P, u, v) => { let c = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) { const [ua, va] = P[a], [ub, vb] = P[b]; if ((va > v) !== (vb > v) && u < (ub - ua) * (v - va) / (vb - va) + ua) c = !c; } return c; };
  const phLevel = -1.8 - G0;
  for (let j = 0; j < t.nz; j++) for (let i = 0; i < t.nx; i++) {
    const x = t.x0 + i * t.cell, z = t.z0 + j * t.cell, dx = x - PO[0], dz = z - PO[1];
    if (Math.abs(dx) > 60 || Math.abs(dz) > 60) continue;
    const u = dx * PU[0] + dz * PU[1], v = dx * PV[0] + dz * PV[1];
    const s = (u - SO[0]) * SX[0] + (v - SO[1]) * SX[1], tt = (u - SO[0]) * SY[0] + (v - SO[1]) * SY[1];
    const inMain = u > -1 && u < 32 && v > 0.3 && v < 15.5, inSide = s > 0.3 && s < 12.5 && tt > -2 && tt < 12.5;
    // and the garden's south end, flat to the school's wall and the courtyard path's railing (Charlie, 26 Nov round 9: "this should
    // be flat here... not this big lump of mound"); printhouse.js walls it off from the higher ground by the street, and the
    // school next door (moved up flush with the courtyard entrance, main.js) has its walls run down to the new level
    const inSouth = (u > 27.6 && u < 34 && v > 11 && v < 31) || (u > 22.5 && u <= 27.6 && v > 15 && v < 21);   // (on to v 31: the strip beside the courtyard path is at the garden's level now, 27 Nov round 11)
    if (inMain || inSide || inSouth || inPoly(COURT, u, v) || inPoly(SEATON, u, v) || inPoly(SPATH, u, v)) TH[j * t.nx + i] = Math.min(TH[j * t.nx + i], phLevel);
  }
}
// the ground before the Print House plot was cut down to its level: the Print House and Seaton House set their heights from it
export function groundAtRaw(x, z) { const T = TH; TH = TH_RAW; const g = terrainH(x, z) + G0; TH = T; return g; }
// the 12 km mid-distance heightfield (far.json) continues the street-level grid out to the valleys and hills
let MID = null, MH = null;
export function setMid(m) {
  const bin = atob(m.h), n = bin.length / 2, a = new Int16Array(n);
  for (let i = 0; i < n; i++) { const lo = bin.charCodeAt(2 * i), hi = bin.charCodeAt(2 * i + 1); a[i] = (hi << 8 | lo) << 16 >> 16; }
  MID = m; MH = new Float32Array(n); for (let i = 0; i < n; i++) MH[i] = a[i] / 10;
}
export function midH(x, z) {
  if (!MID) return terrainH(x, z);
  const fx = (x - MID.x0) / MID.cell, fz = (z - MID.z0) / MID.cell;
  const i = Math.max(0, Math.min(MID.nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(MID.nz - 2, Math.floor(fz)));
  const u = Math.max(0, Math.min(1, fx - i)), v = Math.max(0, Math.min(1, fz - j));
  const a = MH[j * MID.nx + i], b = MH[j * MID.nx + i + 1], c = MH[(j + 1) * MID.nx + i], d = MH[(j + 1) * MID.nx + i + 1];
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
export function terrainH(x, z) {
  if (!TER) return 0;
  if (MID && (x < TER.x0 + 8 || z < TER.z0 + 8 || x > TER.x0 + (TER.nx - 1) * TER.cell - 8 || z > TER.z0 + (TER.nz - 1) * TER.cell - 8)) return midH(x, z);
  const fx = (x - TER.x0) / TER.cell, fz = (z - TER.z0) / TER.cell;
  const i = Math.max(0, Math.min(TER.nx - 2, Math.floor(fx))), j = Math.max(0, Math.min(TER.nz - 2, Math.floor(fz)));
  const u = Math.max(0, Math.min(1, fx - i)), v = Math.max(0, Math.min(1, fz - j));
  const a = TH[j * TER.nx + i], b = TH[j * TER.nx + i + 1], c = TH[(j + 1) * TER.nx + i], d = TH[(j + 1) * TER.nx + i + 1];
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}
const G0 = -0.55;   // street level at the Charter House corner, relative to its ground floor
export const groundAt = (x, z) => terrainH(x, z) + G0;

const rng = (seed) => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
const LIDAR = { 574293: [59.5, 61.5], 611779: [53.9, 54.1], 611782: [52.7, 52.9], 611783: [47.8, 48.6], 612394: [61.0, 63.5], 612397: [52.6, 56.5], 612399: [51.6, 55.0], 612402: [47.6, 52.4], 612403: [60.9, 61.4], 469717: [53.7, 56.3], 202782: [64.3, 65.8], 374213: [68.0, 68.7], 374222: [54.9, 55.4], 374223: [57.7, 58.7], 374224: [56.3, 58.3], 374225: [56.6, 57.9], 374226: [52.5, 53.7], 374227: [50.4, 57.0], 374235: [52.9, 57.2], 374236: [55.3, 57.5], 374237: [53.4, 55.4], 374238: [49.3, 55.4], 374239: [53.9, 55.4], 374240: [53.9, 55.3], 374241: [50.9, 53.7], 374242: [54.8, 57.1], 374243: [54.0, 54.8], 374244: [55.1, 56.3], 374247: [52.7, 53.6], 374250: [52.4, 53.0], 374251: [48.8, 49.2], 539183: [59.4, 62.3], 539184: [65.4, 66.3], 539189: [55.1, 58.8], 539200: [55.4, 56.7], 539201: [55.8, 56.9], 539202: [57.2, 58.2], 539203: [51.8, 52.3], 539204: [57.8, 58.3], 539205: [60.1, 60.8], 539206: [61.1, 62.1], 539207: [63.8, 64.1], 539208: [62.4, 63.0], 539209: [67.7, 69.1], 539210: [70.5, 72.6], 662462: [56.1, 56.4], 662464: [57.6, 57.6], 662465: [60.0, 60.0], 662466: [55.5, 57.4], 662467: [52.2, 55.3], 662468: [59.8, 59.9], 662469: [53.8, 55.1], 662470: [53.3, 55.1], 662471: [54.7, 55.1], 662472: [55.1, 56.9], 662473: [55.5, 58.8], 662474: [59.5, 60.1], 662475: [55.4, 57.0], 662476: [61.9, 62.5], 662477: [62.3, 62.8], 662478: [58.7, 58.9], 662479: [55.6, 56.5], 662482: [54.9, 56.2], 662483: [54.7, 55.9], 662484: [57.4, 58.1], 662486: [63.5, 65.7], 662487: [64.9, 67.9], 662488: [66.8, 68.3], 662489: [66.1, 67.2], 662490: [62.3, 62.9], 782564: [45.3, 46.6], 782565: [52.5, 53.2], 782566: [50.7, 50.7], 782569: [51.0, 52.2], 782570: [49.1, 50.6], 782571: [54.1, 55.1], 782572: [46.7, 46.9], 782573: [46.3, 46.4], 782574: [50.6, 52.1], 782575: [50.1, 52.1], 782577: [58.3, 60.0], 782578: [54.9, 56.5], 782579: [56.9, 58.3], 782580: [55.0, 57.4], 782582: [55.3, 55.7], 782583: [55.4, 56.1], 782584: [55.5, 56.1], 782585: [55.1, 55.8], 782586: [54.4, 55.2], 782587: [53.6, 54.4], 782588: [49.7, 52.9], 782589: [51.4, 52.9], 782590: [60.8, 63.3], 782591: [59.3, 59.9], 782592: [60.5, 60.9], 782593: [61.0, 61.6], 782594: [59.6, 60.4], 782595: [64.4, 64.8], 782596: [61.8, 62.2], 782597: [60.4, 61.0], 643562: [63.5, 64.4], 643563: [66.5, 67.7], 643564: [64.1, 65.3], 643565: [60.2, 61.2], 643566: [59.9, 60.6], 643567: [59.4, 60.6], 643570: [66.0, 66.9], 643571: [64.2, 65.0], 643572: [63.7, 64.4], 643573: [65.2, 66.6], 643574: [62.6, 64.2], 643577: [55.5, 56.6], 643602: [52.0, 56.1], 204368: [55.1, 56.6] };
const FLAT_TONES = [[0.55, 0.55, 0.56], [0.62, 0.61, 0.6], [0.78, 0.77, 0.75], [0.7, 0.7, 0.71], [1.0, 0.99, 0.97], [0.9, 0.85, 0.78]];
// roofing felt in 1 m rolls with lapped seams, weathering, ponding stains and the odd patch repair; 8 m tile
let FELT = null;
function feltTexture() {
  if (FELT) return FELT;
  const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), img = x.createImageData(N, N), d = img.data;
  const h2 = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
  const K = Math.PI * 2 / 8, sm = (u, v, k, sd) => Math.sin(u * K * k + sd) * Math.sin(v * K * k + sd * 2.1) * 0.5 + Math.sin((u + v) * K * k + sd * 3.3) * 0.5;   // periodic over the 8 m tile
  for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
    const u = px / N * 8, v = py / N * 8, roll = Math.floor(v), fr = v - roll;
    let t = 0.78 + 0.04 * sm(u, v, 1, 1) + 0.03 * sm(u, v, 5, 2) + 0.05 * (h2(px, py) - 0.5);
    t *= 0.96 + 0.06 * h2(roll, 3);                              // each roll a slightly different age
    if (fr < 0.03) t *= 0.78; else if (fr < 0.06) t *= 1.06;      // the lap: shadow line then the raised edge
    const st = sm(u, v, 2, 7) * 0.6 + sm(u, v, 3, 4) * 0.4; if (st > 0.5) t *= 1 - (st - 0.5) * 0.3;   // light ponding stains
    t = Math.max(0, Math.min(1.2, t));
    const o = (py * N + px) * 4; d[o] = 168 * t; d[o + 1] = 165 * t; d[o + 2] = 160 * t; d[o + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  x.globalAlpha = 0.18; x.fillStyle = '#2d2c2b';   // patch repairs
  for (let k = 0; k < 6; k++) { const w = 40 + h2(k, 9) * 90, hh = 30 + h2(k, 4) * 60; x.fillRect(h2(k, 1) * (N - w), h2(k, 2) * (N - hh), w, hh); }
  FELT = new THREE.CanvasTexture(c); FELT.wrapS = FELT.wrapT = THREE.RepeatWrapping; FELT.colorSpace = THREE.SRGBColorSpace; FELT.anisotropy = 8;
  return FELT;
}

// ------------------------------------------------------------------ geometry helpers
export function polyArea(p) { let a = 0; for (let i = 0; i < p.length; i++) { const q = p[i], r = p[(i + 1) % p.length]; a += q[0] * r[1] - r[0] * q[1]; } return a / 2; }
function centroidOf(p) { let x = 0, z = 0; for (const q of p) { x += q[0]; z += q[1]; } return [x / p.length, z / p.length]; }
function hull(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
  for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}
// inward offset of a CCW polygon (null if it collapses or folds)
export function insetPoly(p, d, minFrac = 0.12) {
  const n = p.length, A = polyArea(p); if (A <= 0 || n < 3) return null;
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = p[(i - 1 + n) % n], b = p[i], c = p[(i + 1) % n];
    let e1x = b[0] - a[0], e1z = b[1] - a[1], e2x = c[0] - b[0], e2z = c[1] - b[1];
    const l1 = Math.hypot(e1x, e1z), l2 = Math.hypot(e2x, e2z); if (l1 < 1e-6 || l2 < 1e-6) return null;
    e1x /= l1; e1z /= l1; e2x /= l2; e2z /= l2;
    const n1x = -e1z, n1z = e1x, n2x = -e2z, n2z = e2x;
    let mx = n1x + n2x, mz = n1z + n2z; const ml = Math.hypot(mx, mz); if (ml < 1e-6) return null; mx /= ml; mz /= ml;
    const cosh = mx * n1x + mz * n1z; if (cosh < 0.35) return null;
    out.push([b[0] + mx * d / cosh, b[1] + mz * d / cosh]);
  }
  const A2 = polyArea(out); if (A2 < A * minFrac) return null;
  for (let i = 0; i < n; i++) {
    const a = p[i], b = p[(i + 1) % n], qa = out[i], qb = out[(i + 1) % n];
    if ((b[0] - a[0]) * (qb[0] - qa[0]) + (b[1] - a[1]) * (qb[1] - qa[1]) <= 0) return null;
  }
  return out;
}
function cleanPoly(p) {
  let q = p.slice();
  for (let pass = 0; pass < 3; pass++) {
    const out = [];
    for (let i = 0; i < q.length; i++) {
      const a = out.length ? out[out.length - 1] : q[q.length - 1], b = q[i], c = q[(i + 1) % q.length];
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.35) continue;
      const e1x = b[0] - a[0], e1z = b[1] - a[1], e2x = c[0] - b[0], e2z = c[1] - b[1], l1 = Math.hypot(e1x, e1z), l2 = Math.hypot(e2x, e2z);
      if (l2 > 1e-6 && Math.abs(e1x * e2z - e1z * e2x) / (l1 * l2) < 0.12 && e1x * e2x + e1z * e2z > 0) continue;   // in line
      out.push(b);
    }
    if (out.length === q.length || out.length < 3) { q = out.length >= 3 ? out : q; break; }
    q = out;
  }
  return q;
}
function hipRoof(pos, d0, dMax = 0) {
  const pc = cleanPoly(pos);
  // the slopes run as far in as the plan allows, so the roof closes to a ridge or a small top instead of a wide flat grey deck
  // (Charlie, 16 Dec: "top of buildings should have roofs, not be flat grey")
  for (let d = dMax; d > d0 + 0.05; d -= 0.3) for (const P of [pos, pc]) { const q = insetPoly(P, d, 0.015); if (q) return { pr: P.slice().reverse(), q: q.slice().reverse(), d }; }
  for (const d of [d0, d0 * 0.6, 1.0, 0.6]) {
    for (const P of [pos, pc]) { const q = insetPoly(P, d); if (q) return { pr: P.slice().reverse(), q: q.slice().reverse(), d }; }
  }
  return null;
}
// minimum-area oriented bounding box: centre, unit axis (long), half lengths
export function obb(pts) {
  const h = hull(pts); let best = null;
  for (let i = 0; i < h.length; i++) {
    const a = h[i], b = h[(i + 1) % h.length]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-6) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    let mn0 = 1e9, mx0 = -1e9, mn1 = 1e9, mx1 = -1e9;
    for (const q of h) { const s = q[0] * ux + q[1] * uz, t = -q[0] * uz + q[1] * ux; mn0 = Math.min(mn0, s); mx0 = Math.max(mx0, s); mn1 = Math.min(mn1, t); mx1 = Math.max(mx1, t); }
    const ar = (mx0 - mn0) * (mx1 - mn1);
    if (!best || ar < best.ar) {
      const cs = (mn0 + mx0) / 2, ct = (mn1 + mx1) / 2;
      best = { ar, c: [cs * ux - ct * uz, cs * uz + ct * ux], u: [ux, uz], h0: (mx0 - mn0) / 2, h1: (mx1 - mn1) / 2 };
    }
  }
  if (best.h1 > best.h0) { best = { ...best, u: [-best.u[1], best.u[0]], h0: best.h1, h1: best.h0 }; }
  return best;
}

// ------------------------------------------------------------------ town facade material (procedural windows over real brick)
export const townUniforms = { uLit: { value: 0 }, uTime: { value: 0 } };
// a hole cut in the ground for a building whose garden and lower ground floor sit below the street (Underbank Lofts):
// the polygon (world x, z), up to 32 points; uHoleN = 0 leaves the terrain whole
export const holeUniforms = { uHoleN: { value: 0 }, uHoleP: { value: Array.from({ length: 32 }, () => new THREE.Vector2()) } };
export function setGroundHole(poly) { const n = Math.min(32, poly.length); holeUniforms.uHoleN.value = n; for (let i = 0; i < n; i++) holeUniforms.uHoleP.value[i].set(poly[i][0], poly[i][1]); }
function townMaterial(M) {
  const m = new THREE.MeshStandardMaterial({ map: M.cBrickOld.map, normalMap: M.cBrickOld.normalMap, roughness: 0.9, metalness: 0, envMapIntensity: 0.8 });
  m.normalScale.set(0.8, 0.8);
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, townUniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aWall; attribute vec3 aTint; varying vec4 vWall; varying vec2 vFac; varying vec3 vTint;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
vFac = uv; vWall = aWall; vTint = aTint;
#ifdef USE_MAP
vMapUv = uv / 3.15;
#endif
#ifdef USE_NORMALMAP
vNormalMapUv = uv / 3.15;
#endif`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uLit; varying vec4 vWall; varying vec2 vFac; varying vec3 vTint;
float hsh(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float gWin = 0.0, gLit = 0.0, gFrame = 0.0;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
{
  float L = vWall.x, H = vWall.y, sd = vWall.z, st = vWall.w;
  float u = vFac.x, v = vFac.y;
  // style table: 0 house, 1 flats, 2 shop, 3 office, 4 works, 5 shed, 6 canopy, 7 plain
  float fh = st < 0.5 ? 2.85 : st < 1.5 ? 3.0 : st < 2.5 ? 3.15 : st < 3.5 ? 3.4 : 4.2;
  float bay = (st < 0.5 ? 2.5 : st < 1.5 ? 2.9 : st < 2.5 ? 2.8 : st < 3.5 ? 3.1 : 4.4) * (0.92 + 0.16 * sd);
  float ww = st < 0.5 ? 0.95 : st < 1.5 ? 1.3 : st < 2.5 ? 1.0 : st < 3.5 ? 1.7 : 2.4;
  float wh = st < 0.5 ? 1.45 : st < 1.5 ? 1.55 : st < 2.5 ? 1.75 : st < 3.5 ? 1.85 : 2.3;
  float sill = st < 3.5 ? 0.85 : 1.2;
  vec3 tint = vTint;
  bool rendered = tint.r > 1.6;
  if (rendered) diffuseColor.rgb = vec3(0.86, 0.84, 0.79) * (0.92 + 0.08 * diffuseColor.r);
  else diffuseColor.rgb *= tint;
  float nb = floor((L - 0.7) / bay);
  float pad = (L - nb * bay) * 0.5;
  float bi = floor((u - pad) / bay);
  float lx = u - pad - bi * bay;
  float fl = floor(v / fh), ly = v - fl * fh;
  bool okBay = bi >= 0.0 && bi < nb && st < 4.5 && v > 0.0 && v < H - 0.7;
  bool shopGF = st > 1.5 && st < 2.5 && fl < 0.5;
  float x0 = (bay - ww) * 0.5;
  float inW = 0.0, frameW = 0.0;
  if (okBay) {
    if (shopGF) {
      // shopfront: big glazing with stall riser and a dark fascia band
      float sx = step(0.18, lx) * step(lx, bay - 0.18);
      inW = sx * step(0.55, ly) * step(ly, 2.55);
      float fascia = step(2.65, ly) * step(ly, 3.05);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.09, 0.10, 0.11) + 0.05 * hsh(vec2(sd * 91.0, 3.0)), fascia);
      frameW = sx * step(0.5, ly) * step(ly, 2.6) * (1.0 - step(0.06, min(min(lx - 0.18, bay - 0.18 - lx), min(ly - 0.55, 2.55 - ly))));
    } else {
      inW = step(x0, lx) * step(lx, x0 + ww) * step(sill, ly) * step(ly, sill + wh);
      float ex = min(lx - x0, x0 + ww - lx), ey = min(ly - sill, sill + wh - ly);
      float bar = step(abs(lx - (x0 + ww * 0.5)), 0.028) * (st < 3.5 ? 1.0 : 0.0) + step(abs(ly - (sill + wh * 0.56)), 0.028);
      frameW = inW * clamp(1.0 - step(0.065, min(ex, ey)) + bar, 0.0, 1.0);
      // stone sill and head
      float sillB = step(x0 - 0.08, lx) * step(lx, x0 + ww + 0.08) * step(sill - 0.13, ly) * step(ly, sill);
      float head = step(x0 - 0.1, lx) * step(lx, x0 + ww + 0.1) * step(sill + wh, ly) * step(ly, sill + wh + 0.2);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.74, 0.66), max(sillB, head * (st < 1.5 ? 0.0 : 0.85)));
      if (st < 1.5) diffuseColor.rgb *= 1.0 - head * 0.18;
      // house front doors
      if (st < 0.5 && fl < 0.5 && mod(bi + floor(sd * 7.0), 3.0) < 0.5) {
        float door = step(x0 + 0.05, lx) * step(lx, x0 + ww - 0.05) * step(0.05, ly) * step(ly, 2.15);
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.08, 0.12, 0.16), vec3(0.32, 0.06, 0.06), step(0.5, hsh(vec2(bi, sd)))), door);
        inW *= 1.0 - door;
      }
    }
  }
  // cornice/parapet band and soot at street level
  diffuseColor.rgb *= mix(1.0, 0.82, step(H - 0.45, v) * step(v, H - 0.25));
  diffuseColor.rgb *= mix(0.78, 1.0, smoothstep(-0.5, 2.0, v));
  float gl = inW * (1.0 - frameW);
  float r = hsh(vec2(bi + fl * 17.0, sd * 113.0));
  vec3 glass = mix(vec3(0.045, 0.055, 0.065), vec3(0.16, 0.15, 0.13), step(0.72, r) * step(0.5, fract((ly - sill) / wh * 1.7)));
  // depth: the reveal's shadow along the head and one jamb, and blinds or net curtains half down in some windows
  if (okBay && !shopGF) {
    float dTop = (sill + wh) - ly, dSide = lx - x0;
    glass *= mix(0.45, 1.0, smoothstep(0.03, 0.2, dTop)) * mix(0.6, 1.0, smoothstep(0.02, 0.12, dSide));
    float r2 = hsh(vec2(bi * 1.7 + fl * 5.3, sd * 41.0));
    float drop = 0.25 + 0.35 * r2;
    if (r2 > 0.55 && dTop < wh * drop) glass = mix(glass, vec3(0.62, 0.58, 0.52) * (0.55 + 0.25 * r), 0.75);
    else if (r2 < 0.12) glass = mix(glass, vec3(0.78, 0.76, 0.72), 0.35 * step(0.5, fract(lx * 9.0)));
  }
  diffuseColor.rgb = mix(diffuseColor.rgb, rendered ? vec3(0.22, 0.24, 0.25) : vec3(0.92, 0.91, 0.87), frameW);
  diffuseColor.rgb = mix(diffuseColor.rgb, glass, gl);
  gWin = gl; gFrame = frameW;
  gLit = gl * step(0.55, hsh(vec2(bi * 3.1 + fl, sd * 71.0))) * uLit;
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.06, gWin); roughnessFactor = mix(roughnessFactor, 0.45, gFrame);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.55, gWin);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vec3(1.0, 0.72, 0.42) * gLit * 1.6;');
  };
  m.customProgramCacheKey = () => 'town';
  return m;
}

// ------------------------------------------------------------------ buildings
const STYLE = { house: 0, flats: 1, shop: 2, office: 3, works: 4, shed: 5, canopy: 6, plain: 7 };
const BRICKS = [[1.0, 1.0, 1.0], [0.86, 0.8, 0.78], [1.08, 0.98, 0.94], [0.78, 0.72, 0.7], [1.2, 1.06, 0.9], [0.95, 0.9, 0.9]];

class Wall {
  constructor() { this.pos = []; this.uv = []; this.wall = []; this.tint = []; }
  quad(ax, az, bx, bz, y0, y1, vBase, L0, Ltot, H, sd, st, tint) {
    const L = Math.hypot(bx - ax, bz - az);
    const P = [[ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az]];
    const U = [[L0, y0 - vBase], [L0 + L, y0 - vBase], [L0 + L, y1 - vBase], [L0, y1 - vBase]];
    for (const k of [0, 1, 2, 0, 2, 3]) { this.pos.push(...P[k]); this.uv.push(...U[k]); this.wall.push(Ltot, H, sd, st); this.tint.push(...tint); }
  }
  tri(a, b, c, vBase, H, sd, tint) {
    for (const p of [a, b, c]) { this.pos.push(...p); this.uv.push(p[0] + p[2], p[1] - vBase); this.wall.push(1, H, sd, 7); this.tint.push(...tint); }
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute('aWall', new THREE.Float32BufferAttribute(this.wall, 4));
    g.setAttribute('aTint', new THREE.Float32BufferAttribute(this.tint, 3));
    g.computeVertexNormals();
    return g;
  }
}

// the roofs' eaves: a fascia board and a gutter along every eave, bargeboards up the gable verges (Charlie, 26 Nov: the town
// buildings "just look like brick coloured squares with a triangle roof on top... the roof coming over, the lip on it, and a
// gutter coming over")
let ROOF_TRIM = [], ROOF_GUT = [], ROOF_COPE = [], ROOF_ROLL = [];
function trimAlong(a, b, down, th, out = null, gut = false) {   // a board from a to b ([x, y, z]), 'down' deep below the line, 'th' thick, pushed out along 'out'
  const X = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = X.length(); if (L < 0.05) return; X.normalize();
  let Z = out ? new THREE.Vector3(out[0], 0, out[1]).normalize() : new THREE.Vector3(-X.z, 0, X.x).normalize();
  const Y = new THREE.Vector3().crossVectors(Z, X).normalize(); Z = new THREE.Vector3().crossVectors(X, Y).normalize();
  const g = new THREE.BoxGeometry(L, down, th); g.translate(0, -down / 2, 0);
  g.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, Z).setPosition((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)); (gut === 'cope' ? ROOF_COPE : gut === 'roll' ? ROOF_ROLL : gut ? ROOF_GUT : ROOF_TRIM).push(g);
}
function addBuilding(Wl, roofsFlat, roofsSlate, chim, b, i, roofsLead = roofsFlat) {
  let hip = null;
  // walls face out: a positive-area plan (x, z) winds the wall quads inwards, so the walls run round the plan the other way;
  // insetPoly (the hipped roofs) still wants the positive-area order, and its result is turned to match (Charlie, 16 Nov)
  const pos = polyArea(b.p) > 0 ? b.p : b.p.slice().reverse();
  let p = pos.slice().reverse();
  // our winding: model (x, z) with z pointing "down" on the plan; outward normal of edge a->b = (dz, -dx) for CCW in (x, -z)
  const c = centroidOf(p);
  let gC = groundAt(c[0], c[1]);
  let gMin = Infinity; for (const q of p) gMin = Math.min(gMin, groundAt(q[0], q[1]));
  const st = STYLE[b.s] ?? 3;
  const sd = hash(b.id + 0.37);
  const oldTown = (c[0] < -60 && c[0] > -280 && c[1] > -80 && c[1] < 160) || Math.hypot(c[0] + 52, c[1] - 204) < 170;   // and round the Print House (Victorian brick, 18 Nov)   // brick, not random white render, round Market Place and the Underbanks (Charlie, 18 Nov)
  const tint = b.white || (!oldTown && (st === 2 || st === 3) && hash(b.id * 3.3) < 0.18) ? [2, 2, 2] : st === 5 ? [0.55, 0.6, 0.6] : BRICKS[Math.floor(hash(b.id * 1.7) * BRICKS.length)];
  // per-building corrections from Charlie and the drone footage (OSM heights are rough)
  //  12: the building between St Mary's Gate and the brewery is one storey with its roof as the second (Charlie, 18 Nov)
  //      its windows are set from the highest ground round it, so the yard by its gable end no longer runs over their bottoms
  //      (360 drafts, round 1: "the floor's glitching through the building")
  //  832821: the office block east of Underbank Lofts on High Street is a storey lower than OSM has it, with a low hipped roof
  //      (Charlie, 30 Nov: "this building here is actually one storey lower... put a low rise roof on it")
  //  662479, 662482: the two neighbours of 13-15 Great Underbank (no. 17 and no. 11). The rock rises behind the street, so the
  //      ground under their middles stands about 1.9 m above the pavement and lifted them (see FRONT below); they are set to the heights on Gannon Works' existing elevation L(-4)001: no. 17 eaves ~8.7 m, no. 11 ~7.8 m
  //      (Charlie, 16 Dec: "are you sure roof heights are correct vs the buildings next to it?")
  // round the Underbanks and Market Place the town is pitched slate: OpenStreetMap's flat roofs there read as flat grey decks from
  // above (Charlie, 16 Dec: "top of buildings should have roofs, not be flat grey"), so small and mid-sized ones get hipped slate
  if (b.r === 'flat' && b.s !== 'canopy' && b.s !== 'shed' && Math.hypot(c[0] + 230, c[1] - 60) < 240 && Math.abs(polyArea(p)) < 3000) b.r = 'gable';
  const FIX = { 12: { h: 3.5, high: true }, 832821: { h: 6.3, r: 'gable' }, 662479: { h: 8.7 }, 662482: { h: 7.8 } };
  if (FIX[b.id]?.r) b.r = FIX[b.id].r;
  // round the Underbanks the flat roofs and the flat tops of the hipped roofs get a darker felt and a coping round their edge
  // (Charlie, 30 Nov: "they are flat top buildings, but make the roof look better quality")
  const inUB = (c[0] > -260 && c[0] < -100 && c[1] > 40 && c[1] < 180) || Math.hypot(c[0] + 230, c[1] - 60) < 320;   // and all round 13-15 Great Underbank (16 Dec: no pale grey decks)
  let H = Math.max(3, FIX[b.id]?.h ?? b.h);
  if (FIX[b.id]?.high) { let gx = -Infinity; for (const q of p) gx = Math.max(gx, groundAt(q[0], q[1])); for (let k = 0; k < p.length; k++) { const a = p[k], q = p[(k + 1) % p.length]; for (let f = 0.25; f < 1; f += 0.25) gx = Math.max(gx, groundAt(a[0] + (q[0] - a[0]) * f, a[1] + (q[1] - a[1]) * f)); } gC = gx + 0.12; }
  // round the Underbanks the rock rises behind the streets, so the ground under a building's middle can stand 1 to 6 m above
  // the pavement it faces, and the building stood that much too tall from the street. These buildings stand on the point of
  // their outline nearest the street they face (Great Underbank, Little Underbank, Bridge Street Brow; Charlie, 16 Dec, on
  // 13-15 Great Underbank: "are you sure roof heights are correct vs the buildings next to it?")
  const FRONT = { 539203: [-188.6, 56.0], 539210: [-199.3, 48.1], 662463: [-205.3, 59.6], 662464: [-206.4, 59.9], 662466: [-216.1, 63.5], 662467: [-219.2, 64.5], 662469: [-226.9, 67.7], 662470: [-230.5, 69.3], 662471: [-234.8, 71.2], 662472: [-238.1, 72.2], 662473: [-241.7, 72.9], 662475: [-259.2, 57.6], 662479: [-265.4, 37.5], 662482: [-275.2, 8.8], 662483: [-277.2, 2.8], 662484: [-276.5, -7.1], 662488: [-253.1, -3.0], 782570: [-267.8, 108.0], 782590: [-289.6, -17.3], 782591: [-267.1, -11.2], 782592: [-267.1, -11.2], 782593: [-259.2, -9.8] };
  if (FRONT[b.id]) gC = groundAt(FRONT[b.id][0], FRONT[b.id][1]) + 0.12;
  // round 13-15 Great Underbank the heights come from the EA LiDAR (1 m composite DSM, 2022; median and 95th-percentile roof level
  // in m AOD inside each outline, registered to this world at E = 389833 + 0.814x - 0.581z, N = 390415.5 - 0.581x - 0.814z).
  // The walls rise to the 95th-percentile roof level less the roof's own rise; flat roofs go to the median (Charlie, 17 Dec:
  // "try the LiDAR again"). The two Gannon Works neighbours in FIX keep their surveyed heights.
  if (LIDAR[b.id] && !FIX[b.id]) { const o2 = obb(p), [l50, l95] = LIDAR[b.id], rise = b.r === 'flat' ? 0 : Math.min(0.7 * Math.min(6.5, Math.min(o2.h0, o2.h1) * 0.97), 3.6);
    H = Math.min(30, Math.max(2.6, (b.r === 'flat' ? l50 : l95) - 61.22 - gC - rise)); }
  const yTop = gC + H, y0 = gMin - 1.2;
  // perimeter walls
  let per = 0; for (let k = 0; k < p.length; k++) { const a = p[k], q = p[(k + 1) % p.length]; per += Math.hypot(q[0] - a[0], q[1] - a[1]); }
  for (let k = 0; k < p.length; k++) {
    const a = p[k], q = p[(k + 1) % p.length];
    const L = Math.hypot(q[0] - a[0], q[1] - a[1]); if (L < 0.05) continue;
    Wl.quad(a[0], a[1], q[0], q[1], y0, yTop, gC, 0, L, H, hash(b.id + k * 0.13), b.blank && b.blank(a, q) ? 7 : st, tint);   // b.blank(a, q): a plain brick face, no windows
  }
  // roof
  const ob = obb(p);
  const rect = Math.abs(polyArea(p)) / (4 * ob.h0 * ob.h1);
  // two pitched roofs side by side, ridges along the long side (a single-storey works or warehouse, Charlie 18 Nov)
  if (b.r === 'twin' && rect > 0.6) {
    // the works by St Joseph's has its two roofs the other way, ridges across the building (Charlie, 19 Nov: "twist them ninety
    // degrees")
    const across = b.id === 129765, oh0 = across ? ob.h1 : ob.h0, oh1 = across ? ob.h0 : ob.h1;
    const [ux, uz] = across ? [-ob.u[1], ob.u[0]] : ob.u, vx = -uz, vz = ux, o = 0.25, hw = oh1 / 2, rise = Math.min(3.4, hw * 0.62);
    const P = (s, t, y) => [ob.c[0] + ux * s + vx * t, y, ob.c[1] + uz * s + vz * t];
    const up = (t0, t1, t2) => { const ax = t1[0] - t0[0], az = t1[2] - t0[2], bx = t2[0] - t0[0], bz = t2[2] - t0[2]; if (az * bx - ax * bz < 0) roofsSlate.push(t0, t2, t1); else roofsSlate.push(t0, t1, t2); };
    const out = (t0, t1, t2) => { const ax = t1[0] - t0[0], ay = t1[1] - t0[1], az = t1[2] - t0[2], bx = t2[0] - t0[0], by = t2[1] - t0[1], bz = t2[2] - t0[2];
      const nx = ay * bz - az * by, nz = ax * by - ay * bx; if (nx * (t0[0] - ob.c[0]) + nz * (t0[2] - ob.c[1]) < 0) Wl.tri(t0, t2, t1, gC, H, sd, tint); else Wl.tri(t0, t1, t2, gC, H, sd, tint); };
    for (const sg of [-1, 1]) {
      const tc = sg * hw, A = oh0 + o;
      const e1 = P(-A, tc - hw - (sg < 0 ? o : 0), yTop), e2 = P(A, tc - hw - (sg < 0 ? o : 0), yTop), r1 = P(-A, tc, yTop + rise), r2 = P(A, tc, yTop + rise), e3 = P(A, tc + hw + (sg > 0 ? o : 0), yTop), e4 = P(-A, tc + hw + (sg > 0 ? o : 0), yTop);
      up(e1, r1, r2); up(e1, r2, e2); up(e3, r2, r1); up(e3, r1, e4);
      for (const s0 of [-oh0, oh0]) out(P(s0, tc - hw, yTop), P(s0, tc, yTop + rise), P(s0, tc + hw, yTop));   // the gable ends
    }
  } else if (b.r === 'gable' && rect > 0.85 && ob.h1 < 9 && !(p.length >= 6 && rect < 0.975 && c[0] > -260 && c[0] < -100 && c[1] > 40 && c[1] < 180)) {
    // (round the Underbanks a footprint with a curved or angled side is hipped round its own outline below: the plain gable over
    // its bounding box hung out over the street past the curve, e.g. Borough Chambers on the St Petersgate corner; Charlie, 30 Nov)
    const [ux, uz] = ob.u, vx = -uz, vz = ux, o = 0.28;
    // deep blocks (OSM often draws a back-to-back row as one footprint) kept to a normal roof height: at 0.78 of a 9 m half-depth
    // the roof rose 7 m and read as a huge slab with the walls missing (Charlie, 19 Nov, Oldham Street)
    const rise = Math.min(ob.h1 * 0.78, 3.6);
    const P = (s, t, y) => [ob.c[0] + ux * s + vx * t, y, ob.c[1] + uz * s + vz * t];
    const A = ob.h0 + o, Bh = ob.h1 + o;
    const e1 = P(-A, -Bh, yTop - o * 0.78), e2 = P(A, -Bh, yTop - o * 0.78), r1 = P(-A, 0, yTop + rise), r2 = P(A, 0, yTop + rise), e3 = P(A, Bh, yTop - o * 0.78), e4 = P(-A, Bh, yTop - o * 0.78);
    // every roof slope faces up and every gable end faces out, whichever way the plan's axes run (the roofs could be wound inwards and
    // then only showed from inside: you saw through them from the street, Charlie 18 Nov)
    const up = (t0, t1, t2) => { const ux = t1[0] - t0[0], uz = t1[2] - t0[2], vx = t2[0] - t0[0], vz = t2[2] - t0[2]; if (uz * vx - ux * vz < 0) roofsSlate.push(t0, t2, t1); else roofsSlate.push(t0, t1, t2); };
    up(e1, r1, r2); up(e1, r2, e2); up(e3, r2, r1); up(e3, r1, e4);
    // gable ends (brick, no windows)
    const g1 = P(-ob.h0, -ob.h1, yTop), g2 = P(-ob.h0, ob.h1, yTop), g3 = P(-ob.h0, 0, yTop + rise);
    const g4 = P(ob.h0, ob.h1, yTop), g5 = P(ob.h0, -ob.h1, yTop), g6 = P(ob.h0, 0, yTop + rise);
    const out = (t0, t1, t2) => { const ax = t1[0] - t0[0], ay = t1[1] - t0[1], az = t1[2] - t0[2], bx = t2[0] - t0[0], by = t2[1] - t0[1], bz = t2[2] - t0[2];
      const nx = ay * bz - az * by, nz = ax * by - ay * bx; if (nx * (t0[0] - ob.c[0]) + nz * (t0[2] - ob.c[1]) < 0) Wl.tri(t0, t2, t1, gC, H, sd, tint); else Wl.tri(t0, t1, t2, gC, H, sd, tint); };
    out(g1, g3, g2); out(g4, g6, g5);
    { const ey = yTop - o * 0.78;   // fascia and gutter along both eaves, bargeboards up the four verges
      for (const sg of [-1, 1]) { const t = sg * Bh, nrm = [vx * sg, vz * sg];
        trimAlong(P(-A, t, ey + 0.02), P(A, t, ey + 0.02), 0.22, 0.04, nrm);
        const gt = P(-A, t + sg * 0.07, ey - 0.1), gu = P(A, t + sg * 0.07, ey - 0.1); trimAlong(gt, gu, 0.11, 0.12, nrm, true); }
      for (const sS of [-A, A]) for (const sg of [-1, 1]) trimAlong(P(sS, sg * Bh, ey + 0.03), P(sS, 0, yTop + rise + 0.03), 0.2, 0.04, [ux * Math.sign(sS), uz * Math.sign(sS)]); }
    // chimney stacks at the ridge ends
    // (no chimney stacks: from the street they read as random square blocks along the roofs; Charlie, 23 Nov: 'get rid of them')
  } else if (b.r === 'gable' && (hip = hipRoof(pos, Math.min(3.2, Math.max(1.2, ob.h1 * 0.45)), Math.min(6.5, ob.h1 * 0.97)))) {
    // irregular footprint with a pitched roof: hipped slopes up to an inset ridge platform (reads as slate roofs). The plan is
    // tidied first (doubled and in-line points out) and the slope narrowed if it has to be, so awkward footprints still get one
    const d = hip.d, rise = Math.min(d * 0.7, 3.6), p = hip.pr; hip = hip.q;
    for (let k = 0; k < p.length; k++) {
      const a = p[k], c = p[(k + 1) % p.length], qa = hip[k], qc = hip[(k + 1) % p.length];
      let t1 = [[a[0], yTop, a[1]], [c[0], yTop, c[1]], [qc[0], yTop + rise, qc[1]]], t2 = [[a[0], yTop, a[1]], [qc[0], yTop + rise, qc[1]], [qa[0], yTop + rise, qa[1]]];
      for (const t of [t1, t2]) {
        const ux = t[1][0] - t[0][0], uy = t[1][1] - t[0][1], uz = t[1][2] - t[0][2], vx = t[2][0] - t[0][0], vy = t[2][1] - t[0][1], vz = t[2][2] - t[0][2];
        const ny = uz * vx - ux * vz;
        if (ny < 0) roofsSlate.push(t[0], t[2], t[1]); else roofsSlate.push(t[0], t[1], t[2]);
      }
    }
    const shape = new THREE.Shape(hip.map(q => new THREE.Vector2(q[0], -q[1])));
    const g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2); g.translate(0, yTop + rise, 0); { const P = g.attributes.position, I = g.index ? g.index.array : [...Array(P.count).keys()]; for (let k = 0; k < I.length; k += 3) { const t = [0, 1, 2].map(j => [P.getX(I[k + j]), P.getY(I[k + j]), P.getZ(I[k + j])]); const ny = (t[1][2] - t[0][2]) * (t[2][0] - t[0][0]) - (t[1][0] - t[0][0]) * (t[2][2] - t[0][2]); if (ny < 0) roofsSlate.push(t[0], t[2], t[1]); else roofsSlate.push(t[0], t[1], t[2]); } }   // the small top left over: slate like the slopes
    if (false) for (let k = 0; k < hip.length; k++) { const a = hip[k], q = hip[(k + 1) % hip.length]; trimAlong([a[0], yTop + rise + 0.05, a[1]], [q[0], yTop + rise + 0.05, q[1]], 0.09, 0.12, null, 'roll'); }   // a lead roll round the flat top
    { let cx2 = 0, cz2 = 0; for (const q of p) { cx2 += q[0]; cz2 += q[1]; } cx2 /= p.length; cz2 /= p.length;   // fascia and gutter round the eaves
      for (let k = 0; k < p.length; k++) { const a = p[k], c = p[(k + 1) % p.length], dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz) || 1; let nx = dz / L, nz = -dx / L;
        if ((a[0] + c[0]) / 2 * nx + (a[1] + c[1]) / 2 * nz - (cx2 * nx + cz2 * nz) < 0) { nx = -nx; nz = -nz; }
        trimAlong([a[0] + nx * 0.06, yTop + 0.05, a[1] + nz * 0.06], [c[0] + nx * 0.06, yTop + 0.05, c[1] + nz * 0.06], 0.24, 0.04, [nx, nz]);
        trimAlong([a[0] + nx * 0.14, yTop - 0.08, a[1] + nz * 0.14], [c[0] + nx * 0.14, yTop - 0.08, c[1] + nz * 0.14], 0.11, 0.12, [nx, nz], true); } }
    // (no stacks on these hipped roofs: they stood at random corners of the ridge platform and read as stray square blocks; Charlie, 23 Nov)
  } else {
    // flat roof slightly below the parapet line
    const shape = new THREE.Shape(p.map(q => new THREE.Vector2(q[0], -q[1])));
    const g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2); g.translate(0, yTop - 0.4, 0);
    { // each roof its own covering: weathered black felt, mid-grey felt, pale single-ply membrane, or gravel ballast
      const TN = inUB ? [[0.4, 0.41, 0.42], [0.46, 0.46, 0.47], [0.52, 0.51, 0.49]] : FLAT_TONES;
      const tn = TN[Math.floor(hash(b.id * 3.7 + 1) * TN.length)], jit = 0.92 + 0.16 * hash(b.id * 9.1);
      const n = g.attributes.position.count, col = new Float32Array(n * 3);
      for (let k = 0; k < n; k++) { col[k * 3] = tn[0] * jit; col[k * 3 + 1] = tn[1] * jit; col[k * 3 + 2] = tn[2] * jit; }
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    roofsFlat.push(g);
    if (inUB) for (let k = 0; k < p.length; k++) { const a = p[k], q = p[(k + 1) % p.length]; trimAlong([a[0], yTop + 0.07, a[1]], [q[0], yTop + 0.07, q[1]], 0.12, 0.38, null, 'cope'); }   // stone coping on the parapet
    // a little rooftop plant on bigger flat roofs
    // (no rooftop plant boxes either: more stray blocks on the skyline)
  }
}

// ------------------------------------------------------------------ Robinsons Unicorn Brewery (OSM footprint + drone footage)
export function letteringTexture(text, { w = 4096, h = 256, font = '700 170px "Archivo", Arial, sans-serif', fill = '#f3efe6', spacing = 18 } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.clearRect(0, 0, w, h); x.font = font; x.fillStyle = fill; x.textBaseline = 'middle'; x.textAlign = 'center';
  if ('letterSpacing' in x) x.letterSpacing = spacing + 'px';
  x.shadowColor = 'rgba(0,0,0,0.25)'; x.shadowBlur = 4; x.fillText(text, w / 2, h / 2 + 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function buildBrewery(M, poly, Wl, roofsFlat, chim, group, bulkPolys = null) {
  // the brewery ranges behind and beside the detailed street front, from a footprint worked out offline (the OSM outline
  // less the front's blocks and its yard), flat felt roofs
  if (bulkPolys && bulkPolys.length) {
    bulkPolys.forEach((p, i) => addBuilding(Wl, roofsFlat, [], chim, { p, h: 10.6, r: 'flat', s: 'works', id: 4242 + i * 7 }, 0));
    // slate ridge roofs in rows over the ranges (8 Nov: the flat grey roofs read as more open paving from above)
    const d = [0.879, 0.477], n = [-0.477, 0.879], ang = Math.atan2(-d[1], d[0]), ridgeG = [];
    const inP = (pp, x, z) => { let c = false; for (let i = 0, j = pp.length - 1; i < pp.length; j = i++) { const [xi, zi] = pp[i], [xj, zj] = pp[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
    for (const pp of bulkPolys) {
      let slo = 1e9, shi = -1e9, tlo = 1e9, thi = -1e9;
      for (const [x, z] of pp) { const s2 = x * d[0] + z * d[1], t2 = x * n[0] + z * n[1]; slo = Math.min(slo, s2); shi = Math.max(shi, s2); tlo = Math.min(tlo, t2); thi = Math.max(thi, t2); }
      for (let t = tlo + 4.8; t < thi - 3; t += 9.6) for (let s2 = slo + 3; s2 < shi - 2.5; s2 += 5.9) {
        const x = d[0] * s2 + n[0] * t, z = d[1] * s2 + n[1] * t, ok = (a, b) => inP(pp, d[0] * a + n[0] * b, d[1] * a + n[1] * b);
        if (!ok(s2, t) || !ok(s2 + 3, t) || !ok(s2 - 3, t) || !ok(s2, t + 4.6) || !ok(s2, t - 4.6)) continue;
        const g = new THREE.BoxGeometry(6.05, 6.6, 6.6); g.rotateX(Math.PI / 4); g.rotateY(ang); g.translate(x, groundAt(x, z) + 10.6, z); ridgeG.push(g);
      }
    }
    if (ridgeG.length) { const rm = new THREE.Mesh(mergeGeometries(ridgeG, false), M.cSlate); rm.castShadow = rm.receiveShadow = true; rm.name = 'brewery_roofs'; group.add(rm); }
    return;
  }
  // The Apsley Street front (Frederic Robinson Ltd offices, the Unicorn Brewery range, the striped turret and the
  // brewhouse tower) is modelled in detail by context.js buildBreweryFront(); here: the brewery yards and ranges
  // behind it on the OSM footprint, cut back so they don't fight the detailed front.
  const A = [-1.42, 44.82], E = [47.5, 71.36];
  const L = Math.hypot(E[0] - A[0], E[1] - A[1]), d = [(E[0] - A[0]) / L, (E[1] - A[1]) / L], n = [-d[1], d[0]];
  const W2 = (s, t) => [A[0] + d[0] * s + n[0] * t, A[1] + d[1] * s + n[1] * t];
  const ST = (x, z) => [(x - A[0]) * d[0] + (z - A[1]) * d[1], (x - A[0]) * n[0] + (z - A[1]) * n[1]];
  // footprint in street coordinates; replace the frontage (s 0..55.7, t 0..6.2) with the notch the front blocks fill
  const P = poly.map(([x, z]) => ST(x, z));
  const k0 = P.findIndex(([s, t]) => Math.abs(s) < 0.6 && Math.abs(t) < 0.6), k1 = P.findIndex(([s, t]) => s > 42.5 && s < 44 && t > 15);
  let bulk = poly;
  if (k0 >= 0 && k1 > k0) bulk = [...P.slice(0, k0), [-0.4, 0.4], [-0.4, 15.4], [24.3, 15.4], [24.3, 12.4], [42.6, 12.4], ...P.slice(k1)].map(([s, t]) => W2(s, t));
  addBuilding(Wl, roofsFlat, [], chim, { p: bulk, h: 10.6, r: 'flat', s: 'works', id: 4242 }, 0);
  const TW = [29, 16.2, 40, 27.2];   // brewhouse tower (built in context.js)
  {
    const inPoly = (x, z) => { let c = false; for (let i = 0, j = bulk.length - 1; i < bulk.length; j = i++) { const [xi, zi] = bulk[i], [xj, zj] = bulk[j]; if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) c = !c; } return c; };
    const ang = Math.atan2(-d[1], d[0]); const ridgeG = [];
    let lo = 1e9, hi = -1e9, slo = 1e9, shi = -1e9; for (const [s2, t2] of P) { lo = Math.min(lo, t2); hi = Math.max(hi, t2); slo = Math.min(slo, s2); shi = Math.max(shi, s2); }
    for (let t = lo + 6; t < hi - 4; t += 9.6) for (let s = slo + 3; s < shi - 3; s += 6) {
      const [x, z] = W2(s, t);
      if (!inPoly(x, z) || !inPoly(...W2(s + 3, t)) || !inPoly(...W2(s - 3, t)) || !inPoly(...W2(s, t + 4.6)) || !inPoly(...W2(s, t - 4.6))) continue;
      if (s > TW[0] - 3.5 && s < TW[2] + 3.5 && t > TW[1] - 5 && t < TW[3] + 5) continue;   // clear of the brewhouse tower
      const g = new THREE.BoxGeometry(6.05, 6.6, 6.6); g.rotateX(Math.PI / 4); g.rotateY(ang); g.translate(x, groundAt(x, z) + 10.6, z); ridgeG.push(g);
    }
    if (ridgeG.length) { const rm = new THREE.Mesh(mergeGeometries(ridgeG, false), M.cSlate); rm.castShadow = rm.receiveShadow = true; rm.name = 'brewery_roofs'; group.add(rm); }
  }
}

// ------------------------------------------------------------------ main
export function buildWorld(W, M, base, forest, opts = {}) {
  const { tex } = opts;
  // the little shop at the St Peter's Square end of St Petersgate Bridge is not there: the bridge runs out onto an open walkway into
  // the square (Charlie, 1 Dec: "at the end of the bridge there isn't a building... it's an open walkway into the square")
  W.bld = W.bld.filter(b => b.id !== 662462);
  // Albion House: 12 flats on the corner plot by Winters, finished in 2026, where the map still has grass (Charlie, 2 Dec: "Yes, add
  // it"). A plain four-storey brick block with a hipped slate roof until we have its drawings
  // (only on the Stockport map: 374218 is a shop on the next corner; never on the Hyde map)
  if (!W.bld.some(b => b.id === 9100001) && W.bld.some(b => b.id === 374218)) W.bld.push({ id: 9100001, p: [[-144.59, 45.41], [-161.37, 48.75], [-164.92, 40.79], [-160.04, 36.1]], h: 12.6, lv: 4, r: 'gable', s: 'flats', n: 'Albion House' });
  const group = new THREE.Group(); group.name = 'world';
  // ---- terrain with OSM ground cover (splat): paving / asphalt / grass / water + baked contact occlusion
  {
    const T = W.terrain, nx = T.nx, nz = T.nz;
    const g = new THREE.PlaneGeometry((nx - 1) * T.cell, (nz - 1) * T.cell, nx - 1, nz - 1);
    g.rotateX(-Math.PI / 2); g.translate(T.x0 + (nx - 1) * T.cell / 2, 0, T.z0 + (nz - 1) * T.cell / 2);
    const p = g.attributes.position, uv = g.attributes.uv;
    const span = (nx - 1) * T.cell;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, groundAt(x, z) - 0.035); uv.setXY(i, (x - T.x0) / span, (z - T.z0) / span); }
    // each 4 m cell split along its lower diagonal, so the ground never rises above the smooth (bilinear) level the streets are laid
    // on: split the other way it came up through the tarmac in pale wedges where the ground bends (Charlie, 8 Dec video, Market Place)
    { const ix = g.index, gx = nx; let k = 0; const Y = (q) => p.getY(q);
      for (let iz = 0; iz < nz - 1; iz++) for (let ixx = 0; ixx < nx - 1; ixx++) { const a = ixx + gx * iz, b = ixx + gx * (iz + 1), c = ixx + 1 + gx * (iz + 1), d = ixx + 1 + gx * iz;
        const tri = Y(b) + Y(d) <= Y(a) + Y(c) ? [a, b, d, b, c, d] : [a, b, c, a, c, d]; for (const q of tri) ix.setX(k++, q); }
      ix.needsUpdate = true; }
    g.computeVertexNormals();
    const splat = tex(base + (opts.splat || 'world_splat.png?v=1796680000'), { srgb: false, wrap: false });
    splat.flipY = true;
    const mat = new THREE.MeshStandardMaterial({ map: M.paving.map, normalMap: M.paving.normalMap, roughness: 0.92, color: '#e6e0d8' });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.tSplat = { value: splat }; sh.uniforms.tAsph = { value: M.asphalt.map }; sh.uniforms.tGrass = { value: M.grass.map };
      sh.uniforms.uHoleN = holeUniforms.uHoleN; sh.uniforms.uHoleP = holeUniforms.uHoleP;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSp; varying vec3 vWp;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvSp = uv; vWp = (modelMatrix * vec4(position, 1.0)).xyz;\n#ifdef USE_MAP\nvMapUv = vWp.xz / 2.4;\n#endif\n#ifdef USE_NORMALMAP\nvNormalMapUv = vWp.xz / 2.4;\n#endif');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tSplat, tAsph, tGrass; varying vec2 vSp; varying vec3 vWp; float gWet = 0.0;\nuniform int uHoleN; uniform vec2 uHoleP[32];')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (uHoleN > 2) { bool inside = false; int j = uHoleN - 1;
  for (int i = 0; i < 32; i++) { if (i >= uHoleN) break; vec2 a = uHoleP[i], b = uHoleP[j];
    if (((a.y > vWp.z) != (b.y > vWp.z)) && (vWp.x < (b.x - a.x) * (vWp.z - a.y) / (b.y - a.y) + a.x)) inside = !inside; j = i; }
  if (inside) discard; }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
vec4 S = texture2D(tSplat, vec2(vSp.x, 1.0 - vSp.y));
vec3 asph = texture2D(tAsph, vWp.xz / 7.0).rgb * vec3(0.92, 0.92, 0.95);
vec3 grs = texture2D(tGrass, vWp.xz / 5.0).rgb * vec3(0.95, 1.08, 0.82);
grs *= 0.88 + 0.24 * texture2D(tGrass, vWp.xz / 41.0).g;
float nEdge = texture2D(tGrass, vWp.xz / 3.1).g - 0.5;   // crisp, slightly ragged edges instead of the splat's soft blur
float wA = smoothstep(0.32, 0.68, S.g + nEdge * 0.08), wG = smoothstep(0.3, 0.7, S.r + nEdge * 0.3);
diffuseColor.rgb = mix(diffuseColor.rgb, asph, wA);
diffuseColor.rgb = mix(diffuseColor.rgb, grs, wG);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.17, 0.18), S.b);
diffuseColor.rgb *= mix(0.62, 1.0, S.a);
gWet = S.b;`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.07, gWet);');
    };
    const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; mesh.name = 'terrain'; group.add(mesh);
  }
  // ---- buildings
  const Wl = new Wall(), roofsFlat = [], roofsSlate = [], roofsLead = [], chim = []; ROOF_TRIM = []; ROOF_GUT = []; ROOF_COPE = []; ROOF_ROLL = [];
  for (const id of (opts.white || [])) { const b = W.bld.find(q => q.id === id); if (b) b.white = true; }
  // round the Print House the grey flat roofs become slate (Charlie, 18 Nov: "nothing's built like that with a really grey flat
  // roof"); sheds, canopies and the big works roofs stay flat
  if (opts.slateNear) { const [cx, cz, rr] = opts.slateNear; for (const b of W.bld) { if (b.r !== 'flat' || ['shed', 'canopy'].includes(b.s)) continue; let x = 0, z = 0; for (const q of b.p) { x += q[0]; z += q[1]; } x /= b.p.length; z /= b.p.length; if (Math.hypot(x - cx, z - cz) < rr) b.r = 'gable'; } }   // every size now, works included (the big flat ones read as empty, Charlie's video 6:20)
  W.bld.forEach((b, i) => addBuilding(Wl, roofsFlat, roofsSlate, chim, b, i, roofsLead));
  if (W.special.brewery) buildBrewery(M, W.special.brewery, Wl, roofsFlat, chim, group, W.special.brewery_bulk);
  const tm = townMaterial(M);
  const wm = new THREE.Mesh(Wl.geometry(), tm); wm.castShadow = true; wm.receiveShadow = true; wm.name = 'town_walls'; group.add(wm);
  try { group.add(buildShopfronts(groundAt)); } catch (e) { console.warn('shop fronts', e); }   // painted shop fronts on the old town's streets (18 Nov)
  const worldUV = (g, sc) => { const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) / sc; uv[i * 2 + 1] = p.getZ(i) / sc; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; };
  if (roofsFlat.length) {
    const g = worldUV(mergeGeometries(roofsFlat.map(x => { x = x.index ? x.toNonIndexed() : x; if (!x.attributes.color) x.setAttribute('color', new THREE.BufferAttribute(new Float32Array(x.attributes.position.count * 3).fill(0.75), 3)); return x; }), false), 8);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: feltTexture(), vertexColors: true, roughness: 0.93 })); m.receiveShadow = true; m.castShadow = true; m.name = 'town_roofs'; group.add(m);
  }
  if (roofsLead.length) {
    // the flat tops of the hipped roofs in a grey roofing felt with its grain, not plain slate-grey (Charlie, 27 Nov round 10: "add a
    // bit more texture to the roof of the building next to it"); round the Underbanks a darker, newer felt (30 Nov)
    for (const [list, col, nm] of [[roofsLead.filter(x => !x.userData.ub), '#8a8c8f', 'town_roofLead'], [roofsLead.filter(x => x.userData.ub), '#5f6266', 'town_roofLeadUB']]) {
      if (!list.length) continue;
      const g = worldUV(mergeGeometries(list.map(x => x.index ? x.toNonIndexed() : x), false), 8);
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: feltTexture(), color: col, roughness: 0.93 })); m.receiveShadow = true; m.name = nm; group.add(m);
    }
  }
  if (roofsSlate.length) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(roofsSlate.flat(), 3)); g.computeVertexNormals();
    const p = g.attributes.position; const uvs = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uvs[i * 2] = (p.getX(i) + p.getZ(i)) / 2.6; uvs[i * 2 + 1] = p.getY(i) / 1.6; }
    g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    const m = new THREE.Mesh(g, M.cSlate); m.castShadow = true; m.receiveShadow = true; m.name = 'town_roofSlate'; group.add(m);
  }
  // white painted fascias and bargeboards, black gutters (a thick black edge read as a cartoon outline: "a Roblox house")
  for (const [L, col, nm] of [[ROOF_TRIM, '#e9e6df', 'town_fascia'], [ROOF_GUT, '#26282a', 'town_gutter'], [ROOF_COPE, '#a9a397', 'town_coping'], [ROOF_ROLL, '#55595d', 'town_leadroll']]) if (L.length) { const g = mergeGeometries(L.map(x => x.index ? x.toNonIndexed() : x), false); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: col, roughness: 0.5 })); m.castShadow = true; m.receiveShadow = true; m.name = nm; group.add(m); }
  ROOF_TRIM = []; ROOF_GUT = []; ROOF_COPE = []; ROOF_ROLL = [];
  if (chim.length) {
    const g = mergeGeometries(chim.map(x => x.index ? x.toNonIndexed() : x), false);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: M.cBrickOld.map, color: '#a8857a', roughness: 0.9 })); m.castShadow = true; group.add(m);   // same brick as the walls, not a pale pink
  }
  // ---- St Petersgate Bridge (1868, cast iron, over Little Underbank) and the other OSM bridges
  const ironMat = new THREE.MeshStandardMaterial({ color: '#2f4a52', roughness: 0.42, metalness: 0.55 });
  const goldMat = new THREE.MeshStandardMaterial({ color: '#c9a24f', roughness: 0.3, metalness: 1 });
  for (const r of W.roads) {
    if (!r.b || r.c.length < 2) continue;
    const famous = /Petersgate/i.test(r.n || '');
    let pts = r.c, A = pts[0], Bz = pts[pts.length - 1];
    // St Petersgate Bridge: one clean deck between the buildings (Charlie, 1 Dec: "it still goes through that building... this needs
    // to just be one clean bridge"): the OSM line sits 1.2 m east of the gap at the St Petersgate end, so the deck moves over to the
    // right of travel there (half that at the next bend) and is 9 m wide instead of 10
    if (famous && pts.length === 4) {
      const sh = [1.2, 1.2, 0.6, 0], dirAt = (k) => { const a = pts[Math.min(k, pts.length - 2)], b = pts[Math.min(k, pts.length - 2) + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
      pts = pts.map((p, k) => { const d = dirAt(k); return [p[0] + d[1] * sh[k], p[1] - d[0] * sh[k]]; }); A = pts[0]; Bz = pts[pts.length - 1];
    }
    let total = 0; for (let k = 0; k < pts.length - 1; k++) total += Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
    if (total < 4) continue;
    let yA = groundAt(A[0], A[1]), yB = groundAt(Bz[0], Bz[1]);
    // St Petersgate crosses the Underbank at street level: the deck runs level with the street at each end, out over the slopes
    // of the 4 m ground grid, instead of starting part-way down them (Charlie, 30 Nov: "it drops down a hill to get onto the bridge
    // ... this bridge is inside buildings... raise the height of the bridge significantly so it's in line with the floor")
    let lowAt = null;
    if (famous) {
      const out = (P, Q) => { const L = Math.hypot(P[0] - Q[0], P[1] - Q[1]) || 1; return [(P[0] - Q[0]) / L, (P[1] - Q[1]) / L]; };
      const dA = out(A, pts[1]), dB = out(Bz, pts[pts.length - 2]);
      const plateau = (P, d) => { let y = -1e9; for (let t = 0; t <= 14; t += 0.5) y = Math.max(y, groundAt(P[0] + d[0] * t, P[1] + d[1] * t)); return y; };
      yA = plateau(A, dA); yB = plateau(Bz, dB);
      const edge = (P, d, y) => { for (let t = 0; t <= 14; t += 0.25) if (groundAt(P[0] + d[0] * t, P[1] + d[1] * t) >= y - 0.12) return t; return 14; };
      // the St Petersgate end starts at the edge of the road, not out in it (Charlie, 1 Dec: "this bridge should start about six foot
      // further up... at the edge of the road it should start"), and both ends meet the ground flush: no lip from the tarmac
      const eA = Math.max(0, edge(A, dA, yA) - 1.8), eB = edge(Bz, dB, yB);
      pts = [[A[0] + dA[0] * eA, A[1] + dA[1] * eA], ...pts, [Bz[0] + dB[0] * eB, Bz[1] + dB[1] * eB]]; A = pts[0]; Bz = pts[pts.length - 1];
      yA = groundAt(A[0], A[1]) - 0.03; yB = groundAt(Bz[0], Bz[1]) - 0.03;
      total = 0; for (let k = 0; k < pts.length - 1; k++) total += Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]);
      // the street it spans: where the deck crosses Little Underbank's centre line (OpenStreetMap, at about [-199.0, 62.4]). The
      // lowest ground under the deck lay 17 m along from the street, so the open arch sat over the bank and a solid wall closed the
      // street under the bridge (Charlie, 16 Dec: "there's no gap under the bridge. It's an arch bridge underneath")
      { const X = [-199.0, 62.4]; let acc0 = 0, best = 1e9; for (let k = 0; k < pts.length - 1; k++) { const a = pts[k], b = pts[k + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 0; t <= 1; t += 0.01) { const d = Math.hypot(a[0] + (b[0] - a[0]) * t - X[0], a[1] + (b[1] - a[1]) * t - X[1]); if (d < best) { best = d; lowAt = acc0 + L * t; } } acc0 += L; } }
    }
    const segs = [], iron = [], gold = [], stone = [], foot = [];
    let acc = 0;
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k], b = pts[k + 1]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.2) { acc += L; continue; }
      const ya = yA + (yB - yA) * acc / total, yb = yA + (yB - yA) * (acc + L) / total; acc += L;
      const ang = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
      const W2 = r.w / 2 + (famous ? 1.4 : 0.7);
      const deck = new THREE.BoxGeometry(L + 0.05, famous ? 0.9 : 0.6, W2 * 2);
      deck.rotateZ(Math.atan2(yb - ya, L)); deck.rotateY(ang); deck.translate((a[0] + b[0]) / 2, (ya + yb) / 2 - 0.42, (a[1] + b[1]) / 2); segs.push(deck);
      if (famous) for (const sd of [-1, 1]) {   // a flagged footway along each side, a kerb's height above the road
        const fw = new THREE.BoxGeometry(L + 0.05, 0.14, 1.75); fw.rotateZ(Math.atan2(yb - ya, L)); fw.rotateY(ang);
        fw.translate((a[0] + b[0]) / 2 + nx * sd * (W2 - 1.0), (ya + yb) / 2 + 0.1, (a[1] + b[1]) / 2 + nz * sd * (W2 - 1.0)); foot.push(fw);
      }
      if (famous && lowAt != null) {   // stone walls under the approaches down to the ground, the open span over the street itself
        const n = Math.max(1, Math.ceil(L / 2));
        for (let q = 0; q < n; q++) {
          const s0 = acc - L + L * q / n, s1 = acc - L + L * (q + 1) / n; if (Math.min(Math.abs(s0 - lowAt), Math.abs(s1 - lowAt)) < 7.5 || (s0 < lowAt && s1 > lowAt)) continue;
          const t0 = q / n, t1 = (q + 1) / n, xa = a[0] + (b[0] - a[0]) * t0, za = a[1] + (b[1] - a[1]) * t0, xb = a[0] + (b[0] - a[0]) * t1, zb = a[1] + (b[1] - a[1]) * t1;
          const top = Math.min(ya + (yb - ya) * t0, ya + (yb - ya) * t1) - 0.85, bot = Math.min(groundAt(xa, za), groundAt(xb, zb), groundAt((xa + xb) / 2, (za + zb) / 2)) - 0.6;
          if (top - bot < 0.3) continue;
          const wb = new THREE.BoxGeometry(L / n + 0.04, top - bot, W2 * 2 - 0.4); wb.rotateY(ang); wb.translate((xa + xb) / 2, (top + bot) / 2, (za + zb) / 2); stone.push(wb);
        }
      }
      for (const sd of [-1, 1]) {
        const ox = nx * sd * (W2 - 0.12), oz = nz * sd * (W2 - 0.12);
        if (!famous) { const par = new THREE.BoxGeometry(L + 0.05, 1.05, 0.3); par.rotateY(ang); par.translate((a[0] + b[0]) / 2 + ox, (ya + yb) / 2 + 0.5, (a[1] + b[1]) / 2 + oz); stone.push(par); continue; }
        // ornamental cast-iron balustrade: rails, balusters, posts with gilded finials, arched fascia girder below
        for (const hh of [0.12, 1.12]) { const rl = new THREE.BoxGeometry(L + 0.05, 0.09, 0.1); rl.rotateZ(Math.atan2(yb - ya, L)); rl.rotateY(ang); rl.translate((a[0] + b[0]) / 2 + ox, (ya + yb) / 2 + hh, (a[1] + b[1]) / 2 + oz); iron.push(rl); }
        const nb = Math.floor(L / 0.32);
        for (let i = 0; i < nb; i++) {
          const t = (i + 0.5) / nb, x = a[0] + (b[0] - a[0]) * t + ox, z = a[1] + (b[1] - a[1]) * t + oz, y = ya + (yb - ya) * t;
          const bal = new THREE.CylinderGeometry(0.025, 0.025, 1.0, 5); bal.translate(x, y + 0.62, z); iron.push(bal);
          if (i % 8 === 0) { const post = new THREE.BoxGeometry(0.22, 1.35, 0.22); post.translate(x, y + 0.68, z); iron.push(post); const fin = new THREE.SphereGeometry(0.13, 10, 8); fin.translate(x, y + 1.48, z); gold.push(fin); }
        }
      }
    }
    if (famous) {
      // the footways ramp down to the street at both ends (the kerb-high flags stopped dead), and at the St Petersgate end a railing runs
      // out along the top of the drop each side (Charlie, 1 Dec: "seamless with a pavement going off here and a rail here so you can't fall off")
      const W2f = r.w / 2 + 1.4;
      [[pts[0], pts[1], yA, true], [pts[pts.length - 1], pts[pts.length - 2], yB, false]].forEach(([P, Q, yE, rails]) => {
        const L = Math.hypot(P[0] - Q[0], P[1] - Q[1]) || 1, ox = (P[0] - Q[0]) / L, oz = (P[1] - Q[1]) / L, nx = -oz, nz = ox, ang = Math.atan2(-oz, ox);
        for (const sd of [-1, 1]) {
          const ramp = new THREE.BoxGeometry(1.2, 0.14, 1.75); ramp.rotateZ(-Math.atan2(0.14, 1.2)); ramp.rotateY(ang);
          ramp.translate(P[0] + nx * sd * (W2f - 1.0) + ox * 0.6, yE + 0.02, P[1] + nz * sd * (W2f - 1.0) + oz * 0.6); foot.push(ramp);
          if (!rails) continue;
          const sx = P[0] - ox * 2.5 + nx * sd * (W2f - 0.12), sz = P[1] - oz * 2.5 + nz * sd * (W2f - 0.12), len = 5.0, n = Math.round(len / 0.16);
          // only on the open side, not along the front of a building (the curved corner block stands right at the other side)
          const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
          const nearB = (x, z, rr) => W.bld.some(b => { const p = b.p; for (let i = 0; i < p.length; i++) if (segD(x, z, p[i], p[(i + 1) % p.length]) < rr) return true; return false; });
          if (nearB(sx + nx * sd * 2.5, sz + nz * sd * 2.5, 2.2)) continue;
          for (let i = 0; i <= n; i++) {
            const t = i / n, x = sx + nx * sd * len * t, z = sz + nz * sd * len * t, y = groundAt(x, z);
            const bal = new THREE.CylinderGeometry(0.022, 0.022, 1.0, 5); bal.translate(x, y + 0.55, z); iron.push(bal);
            if (i % 8 === 0) { const post = new THREE.BoxGeometry(0.16, 1.2, 0.16); post.translate(x, y + 0.6, z); iron.push(post); const fin = new THREE.SphereGeometry(0.1, 10, 8); fin.translate(x, y + 1.27, z); gold.push(fin); }
            if (i < n) { const x2 = sx + nx * sd * len * (i + 1) / n, z2 = sz + nz * sd * len * (i + 1) / n, y2 = groundAt(x2, z2), seg = Math.hypot(x2 - x, z2 - z);
              for (const hh of [0.1, 1.05]) { const rl = new THREE.BoxGeometry(seg + 0.01, 0.07, 0.07); rl.rotateZ(Math.atan2(y2 - y, seg)); rl.rotateY(Math.atan2(-(z2 - z), x2 - x)); rl.translate((x + x2) / 2, (y + y2) / 2 + hh, (z + z2) / 2); iron.push(rl); } }
          }
        }
      });
      // segmental arch fascias under the deck on both sides, springing from stone abutments
      const dx = (Bz[0] - A[0]) / total, dz = (Bz[1] - A[1]) / total, ang = Math.atan2(-dz, dx), nx = -dz, nz = dx;
      const span = lowAt != null ? 15 : total * 0.62, rise = 2.6, R = (span * span / 4 + rise * rise) / (2 * rise);
      const sh = new THREE.Shape(); const N = 32, half = span / 2;
      const arcY = (u) => Math.sqrt(R * R - u * u) - (R - rise);
      sh.moveTo(-half - 1.2, -0.6); sh.lineTo(-half - 1.2, -rise - 3.2);
      sh.lineTo(-half, -rise - 3.2);
      for (let i = 0; i <= N; i++) { const u = -half + span * i / N; sh.lineTo(u, arcY(u) - rise - 0.9); }
      sh.lineTo(half + 1.2, -rise - 3.2); sh.lineTo(half + 1.2, -0.6); sh.lineTo(-half - 1.2, -0.6);
      const fm = lowAt != null ? lowAt / total : 0.5, mid = [A[0] + (Bz[0] - A[0]) * fm, A[1] + (Bz[1] - A[1]) * fm], ym = yA + (yB - yA) * fm;
      for (const sd of [-1, 1]) {
        const g = new THREE.ExtrudeGeometry(sh, { depth: 0.35, bevelEnabled: false });
        g.translate(0, 0, -0.175); g.rotateY(ang); g.translate(mid[0] + nx * sd * (r.w / 2 + 1.7), ym, mid[1] + nz * sd * (r.w / 2 + 1.7)); iron.push(g);
      }
      // stone abutments down into the gorge
      for (const sg of [-1, 1]) {
        const c = [mid[0] + dx * sg * (half + 3.2), mid[1] + dz * sg * (half + 3.2)];
        const gy = Math.min(groundAt(c[0], c[1]), ym - 8);
        const ab = new THREE.BoxGeometry(5.0, ym - gy, r.w + 4.6); ab.rotateY(ang); ab.translate(c[0], (ym + gy) / 2 - 0.6, c[1]); stone.push(ab);
      }
      // nameplate medallion at mid-span
      for (const sd of [-1, 1]) { const m = new THREE.CylinderGeometry(0.55, 0.55, 0.12, 24); m.rotateX(Math.PI / 2); m.rotateY(ang); m.translate(mid[0] + nx * sd * (r.w / 2 + 1.95), ym - 0.6, mid[1] + nz * sd * (r.w / 2 + 1.95)); gold.push(m); }
    }
    const add = (list, mat, uvs = 0) => { if (!list.length) return; let g = mergeGeometries(list.map(x => x.index ? x.toNonIndexed() : x), false); if (uvs > 0) g = worldUV(g, uvs); else if (uvs < 0) { g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array(P.count * 2), sc = -uvs;   // walls: along x+z, up y
        for (let i = 0; i < P.count; i++) { const top = Math.abs(N.getY(i)) > 0.7; uv[2 * i] = (top ? P.getX(i) : P.getX(i) + P.getZ(i)) / sc; uv[2 * i + 1] = (top ? P.getZ(i) : P.getY(i)) / sc; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); } const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; group.add(m); };
    add(segs, famous ? (M.asphalt || ironMat) : M.kerb, famous ? 6 : 0); add(iron, ironMat); add(gold, goldMat); add(stone, M.cBrickOld, -2.6); add(foot, M.paving || M.kerb, 2.4);
    if (famous) group.userData.bridge = [(A[0] + Bz[0]) / 2, (yA + yB) / 2, (A[1] + Bz[1]) / 2];
  }
  // ---- trees: OSM trees, woodland and back gardens, kept off buildings, roads and the open views from the site
  const R = rng(9001);
  const cellSz = 24, grid = new Map(), key = (i, j) => i * 10007 + j;
  const addG = (poly) => {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let i = Math.floor(x0 / cellSz); i <= Math.floor(x1 / cellSz); i++) for (let j = Math.floor(z0 / cellSz); j <= Math.floor(z1 / cellSz); j++) { const k = key(i, j); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(poly); }
  };
  W.bld.forEach(b => addG(b.p)); for (const k of ['church', 'markethall', 'brewery', 'smg']) if (W.special[k]) addG(W.special[k]);
  const nearBld = (x, z, pad) => {
    for (const [dx, dz] of [[0, 0], [pad, 0], [-pad, 0], [0, pad], [0, -pad]]) {
      const list = grid.get(key(Math.floor((x + dx) / cellSz), Math.floor((z + dz) / cellSz))); if (!list) continue;
      for (const p of list) if (pipXZ(x + dx, z + dz, p)) return true;
    }
    return false;
  };
  const CG = opts.churchgate || [];
  const roadZ = (x) => { for (let i = 0; i < CG.length - 1; i++) { const a = CG[i], b = CG[i + 1]; if (x >= a[0] && x <= b[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return null; };
  const blocked = (x, z, pad = 3) => {
    for (const [x0, z0, x1, z1] of (opts.exclude || [])) if (x > x0 && x < x1 && z > z0 && z < z1) return true;
    const rz = roadZ(x); if (rz != null && Math.abs(z - rz) < 7.5) return true;
    for (const f of (opts.keepOut || [])) if (f(x, z)) return true;
    return nearBld(x, z, pad);
  };
  for (const [x, z] of W.trees) { if (!blocked(x, z, 2)) forest.add(x, z, { h: 9 + R() * 6, r: 3.2 + R() * 2, kind: R() < 0.5 ? 'oak' : 'sycamore', seed: Math.floor(R() * 1e6), density: 0.75 }); }
  let n = 0;
  for (const a of W.areas) {
    const p = a.p; const ar = Math.abs(polyArea(p));
    if (a.k === 'wood' || (a.k === 'grass' && ar > 900)) {
      const ob = obb(p); const step = a.k === 'wood' ? 8 : 13;
      for (let s2 = -ob.h0; s2 < ob.h0; s2 += step) for (let t = -ob.h1; t < ob.h1; t += step) {
        const ss = s2 + R() * step * 0.6, tt = t + R() * step * 0.6;
        const x = ob.c[0] + ob.u[0] * ss - ob.u[1] * tt, z = ob.c[1] + ob.u[1] * ss + ob.u[0] * tt;
        if (!pipXZ(x, z, p) || blocked(x, z, 4)) continue;
        if (a.k === 'grass' && R() < 0.5) continue;
        const d = Math.hypot(x - 11, z - 10);
        // the wood across Churchgate from Charter House is kept lower (Charlie, 5 Nov) so the hills show over it from the flats
        const low = a.k === 'wood' && z < -8 && d < 190;
        forest.add(x, z, { h: low ? 8 + R() * 4 : 13 + R() * 8, r: low ? 3.8 + R() * 1.7 : 4.5 + R() * 2.2, kind: R() < 0.6 ? 'oak' : 'sycamore', seed: Math.floor(R() * 1e6), density: d > 220 ? 0.4 : 0.75 }); n++;
      }
    } else if (a.k === 'garden' && ar > 60 && R() < 0.22) {
      const c = centroidOf(p); if (blocked(c[0], c[1], 2.5)) continue;
      forest.add(c[0], c[1], { h: 6 + R() * 4, r: 2.4 + R() * 1.5, kind: R() < 0.3 ? 'birch' : 'oak', seed: Math.floor(R() * 1e6), density: 0.5 }); n++;
    }
  }
  group.userData.treeCount = n;
  // far ground and hazy hills (the Pennine edge east of Stockport) so the horizon never shows the edge of the map
  if (!opts.far) {
    const ring = new THREE.RingGeometry(600, 9000, 96, 1); ring.rotateX(-Math.PI / 2); ring.translate(0, -2.6, 0);
    const fm = new THREE.Mesh(ring, new THREE.MeshStandardMaterial({ color: '#6f7a62', roughness: 1 })); fm.receiveShadow = false; fm.name = 'farground'; group.add(fm);
    const N = 360, pos = [], idx = [];
    for (let i = 0; i <= N; i++) {
      const a = i / N * Math.PI * 2, r = 2600 + 400 * Math.sin(a * 2.0 + 0.7);
      const east = Math.max(0, Math.cos(a - 2.53));   // higher ground to the east (model bearing of the Pennines)
      const h = 18 + 70 * east * east + 14 * Math.sin(a * 9.1) * Math.sin(a * 3.3 + 1) + 8 * Math.sin(a * 23.7);
      pos.push(Math.cos(a) * r, -10, Math.sin(a) * r, Math.cos(a) * r, h, Math.sin(a) * r);
      if (i < N) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    }
    const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setIndex(idx);
    const hm = new THREE.Mesh(hg, new THREE.MeshBasicMaterial({ color: '#7d8a96', side: THREE.DoubleSide })); hm.frustumCulled = false; hm.name = 'hills'; group.add(hm);
  }
  return group;
}
function pipXZ(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if (((zi > z) !== (zj > z)) && (x < (xj - xi) * (z - zi) / (zj - zi + 1e-12) + xi)) inside = !inside;
  }
  return inside;
}
