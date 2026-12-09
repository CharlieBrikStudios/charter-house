// The Print House new-build blocks behind Seaton House (61 Wellington Street): the main rear block (2A, four 1Bs,
// 1C per floor) facing St Joseph's, the side block on Fletcher Street (two 1As per floor), the lift and stair core,
// steel-and-glass access walkways round the residents' garden, and the garden itself. Façades as the Ollier Smurthwaite
// elevations A817_T_300A-307B: 2.85 m floor to floor, twin timber casements 2372 x 2035 (two leaves, two panes across,
// three rows) in 25 mm recessed brick bays, soldier-course lintels, pressed aluminium sills, a precast stone band and a
// recessed brick band under the eaves, aluminium gutters and downpipes, and the top storey in a 58° slate mansard lit by
// twin rooflights (no windows in the wall). Built in the plan's own frame: local x = u (south along the block),
// local z = -v (v runs east into the garden), so the plan coordinates read straight across.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PH_SITE, PH_FH, PH_UNITS, PH_ROOF, PH_PLAN, PH_SIDE, phSide, phTopY } from './ph_data.js?v=1796490000';
import { roomBox } from './building.js?v=1796490000';
import { roomMaterial, tex } from './materials.js?v=1796490000';
import { makeFlora, floraMaterials } from './flora.js?v=1796490000';
import { groundAtRaw, obb } from './world.js?v=1796490000';

const FH = PH_FH, NF = 5;
const WS = 0.515, WH = 2.035, WW = 2.372;  // window: bottom above the floor (450 brick + 65 sill), height, width (A817_T_302A)

export function phBasis() {
  const [ux, uz] = PH_SITE.u, [vx, vz] = PH_SITE.v;
  const theta = Math.atan2(-uz, ux);          // rotation about y taking local +x onto u (local +z then points along -v)
  return { theta, toWorld: (u, v) => [PH_SITE.origin[0] + ux * u + vx * v, PH_SITE.origin[1] + uz * u + vz * v] };
}

export function phBaseY(groundAt) {
  groundAt = groundAtRaw;   // the ground before the plot was cut to its level (world.js), so the blocks stay where they were
  const B = phBasis();
  let yr = 0, nr = 0; for (const u of [6, 12, 18, 24]) { yr += groundAt(...B.toWorld(u, -3.2)); nr++; }
  let y0 = yr / nr + 1.85; for (const [u, v] of [[0, 3.6], [5.02, 0], [28.5, 0], phSide(0, 0), phSide(0, 9.69)]) y0 = Math.max(y0, groundAt(...B.toWorld(u, v)) + 0.15);
  return y0;
}
export function buildPrintHouse(M, opts = {}) {
  const { groundAt, forest } = opts;
  const B = phBasis();
  const group = new THREE.Group(); group.name = 'PrintHouse';
  // base level: the lowest corner of the blocks (the lower ground floor opens at the rear)
  // base level: the lower ground floor (+59.50) stands about 1.85 m above Fletcher Street along the long face (road +57.78 to
  // +57.25 on A817_T_302A / T_310A), behind the retained stone boundary wall: so the floor is set from the road, not the plot
  const y0 = phBaseY(groundAt);
  group.position.set(PH_SITE.origin[0], y0, PH_SITE.origin[1]); group.rotation.y = B.theta;
  group.userData.y0 = y0;
  const G = {}; const add = (k, g) => (G[k] ||= []).push(g.index ? g.toNonIndexed() : g);
  // split a geometry's triangles by face normal (test(n) true -> second part): the inside faces of the brick facades and the
  // undersides of slabs and roofs are plaster, so the cut-aways and the photoreal rooms read as finished interiors
  const splitBy = (g, test) => {
    if (g.index) g = g.toNonIndexed();
    const pos = g.attributes.position, nt = pos.count / 3, pick = new Array(nt), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    const cen = new THREE.Vector3();
    for (let t = 0; t < nt; t++) { a.fromBufferAttribute(pos, 3 * t); b.fromBufferAttribute(pos, 3 * t + 1).sub(a); c.fromBufferAttribute(pos, 3 * t + 2).sub(a); cen.copy(b).add(c).multiplyScalar(1 / 3).add(a); pick[t] = test(b.cross(c).normalize(), cen); }
    const part = (want) => { const out = new THREE.BufferGeometry(); for (const [nm, at] of Object.entries(g.attributes)) { const sz = at.itemSize, arr = []; for (let t = 0; t < nt; t++) if (pick[t] === want) for (let k = 0; k < 3 * sz; k++) arr.push(at.array[3 * t * sz + k]); out.setAttribute(nm, new THREE.Float32BufferAttribute(arr, sz)); } return out; };
    return [part(false), part(true)];
  };
  // box in plan coords: u0..u1 along x, v0..v1 -> z = -v
  const box = (u0, v0, u1, v1, ya, yb) => { const g = new THREE.BoxGeometry(Math.max(0.01, u1 - u0), Math.max(0.01, yb - ya), Math.max(0.01, v1 - v0)); g.translate((u0 + u1) / 2, (ya + yb) / 2, -(v0 + v1) / 2); return g; };
  const V2 = (a, b) => new THREE.Vector2(a, b);
  const EAV = PH_ROOF.TOP + 0.12;         // the garden faces rise to the flat roof (rev B: parapet removed), an aluminium fascia on top
  const windows = [], roomGeo = {}, pots = [];
  // the slate mansard over the top floor: brick to the knee wall, a 58° slope up to the flat roof (PH_ROOF in ph_data.js)
  const R = PH_ROOF, SA = Math.sin(R.PITCH), CA = Math.cos(R.PITCH), RISE = R.TOP - R.KNEE, SL = RISE / SA, RUN = RISE / Math.tan(R.PITCH);
  // ---- walls with openings, per facade: a facade is a line in plan (p0 -> p1) with an outward normal
  // prof (optional): the wall's top as [[s, y], ...] from s = 0 to the far end, for a wall that follows a roof slope at its ends
  // how far the building goes in from a point on a facade, along the inward normal: to the first other outline edge it crosses
  let roomJit = 0;
  const depthIn = (px, py, n) => { let best = 99; const dx = -n[0], dy = -n[1];
    for (const E of [MAINE, COREE, SIDEE]) for (const e of E) { const ex = e.p1[0] - e.p0[0], ey = e.p1[1] - e.p0[1], den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
      const qx = e.p0[0] - px, qy = e.p0[1] - py, t = (qx * ey - qy * ex) / den, u = (qx * dy - qy * dx) / den; if (t > 0.4 && u >= -0.01 && u <= 1.01) best = Math.min(best, t); }
    return best; };
  const facade = (p0, p1, n, openingsAll, yTop, mat, yBase = 0, prof = null) => {
    const topAt = (a, b) => { if (!prof) return yTop; let m = yTop; for (const [sx, y] of prof) if (sx >= a - 0.1 && sx <= b + 0.1) m = Math.min(m, y); return m; };
    const openings = openingsAll.filter(o => o.y0 >= yBase - 0.01 && o.y1 <= topAt(o.a, o.b) + 0.01 - (prof ? 0.06 : 0));
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), dir = [(p1[0] - p0[0]) / len, (p1[1] - p0[1]) / len];
    const sh = new THREE.Shape(prof ? [new THREE.Vector2(0, yBase), new THREE.Vector2(len, yBase), ...prof.slice().reverse().map(([sx, y]) => new THREE.Vector2(sx, y))] : [new THREE.Vector2(0, yBase), new THREE.Vector2(len, yBase), new THREE.Vector2(len, yTop), new THREE.Vector2(0, yTop)]);
    for (const o of openings) { const h = new THREE.Path(); h.moveTo(o.a, o.y0); h.lineTo(o.b, o.y0); h.lineTo(o.b, o.y1); if (o.arch) h.absarc((o.a + o.b) / 2, o.y1, (o.b - o.a) / 2, 0, Math.PI, false); else h.lineTo(o.a, o.y1); h.lineTo(o.a, o.y0); sh.holes.push(h); }
    // in two layers: the outer 0.12 m brick (the reveal out to the window frame), the inner 0.23 m plastered, so inside each window
    // sits in a white plastered reveal rather than a raw brick hole (Charlie, 19 Nov: "got a hole in the wall")
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false, curveSegments: 10 }); g.translate(0, 0, 0.23);
    const gIn = new THREE.ExtrudeGeometry(sh, { depth: 0.23, bevelEnabled: false, curveSegments: 10 });
    // map: local x along dir, y up, extrude z outward along the normal
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(dir[0], 0, -dir[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0], 0, -n[1]));
    m.setPosition(p0[0] - n[0] * 0.35, 0, -(p0[1] - n[1] * 0.35));
    g.applyMatrix4(m); gIn.applyMatrix4(m);
    // brick-sized UVs
    const p = g.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[2 * i] = (p.getX(i) + p.getZ(i)) / 3.15; uv[2 * i + 1] = p.getY(i) / 3.15; }   // 3.15 m a tile, as Charter House (26 Nov round 8: "make it like Charter House's brickwork")
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const [outer] = splitBy(g, (nv) => nv.x * n[0] - nv.z * n[1] < -0.7); outer.userData.brickUV = true;
    add(mat, outer);
    // the plastered inner layer keeps only its room face and the reveals round each opening: its ends, top and bottom showed as white
    // strips where a wall met another (Charlie, 27 Nov round 10, the garden: "get rid of this white line which is going up the building")
    const mi = m.clone().invert(), lc = new THREE.Vector3();
    const inHole = (x, y) => openings.some(o => x > o.a - 0.03 && x < o.b + 0.03 && y > o.y0 - 0.03 && y < (o.arch ? o.y1 + (o.b - o.a) / 2 : o.y1) + 0.03);
    const [, inner] = splitBy(gIn, (nv, cen) => { if (nv.x * n[0] - nv.z * n[1] < -0.7) return true; if (nv.x * n[0] - nv.z * n[1] > 0.7) return false; lc.copy(cen).applyMatrix4(mi); return inHole(lc.x, lc.y); });
    if (inner.attributes.position.count) add('plasterIn', inner);
    // frames, glass, sills for each opening
    for (const o of openings) {
      const w = o.b - o.a, h = o.y1 - o.y0, c = (o.a + o.b) / 2;
      const at = (s, y, d) => [p0[0] + dir[0] * s + n[0] * d, y, p0[1] + dir[1] * s + n[1] * d];
      const fr = 0.07, dIn = -0.12;
      const piece = (s0, s1, ya, yb, d0, d1, key) => {
        const a = at(s0, ya, d0), b = at(s1, yb, d1);
        const g2 = new THREE.BoxGeometry(Math.max(0.01, s1 - s0), yb - ya, Math.max(0.01, Math.abs(d1 - d0)));
        const mm = new THREE.Matrix4().makeBasis(new THREE.Vector3(dir[0], 0, -dir[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0], 0, -n[1]));
        mm.setPosition((a[0] + b[0]) / 2, (ya + yb) / 2, -((a[2] + b[2]) / 2));
        g2.applyMatrix4(mm); add(key, g2);
      };
      if (o.kind !== 'door') {
        piece(o.a, o.a + fr, o.y0, o.y1, dIn - 0.06, dIn + 0.02, 'frame'); piece(o.b - fr, o.b, o.y0, o.y1, dIn - 0.06, dIn + 0.02, 'frame');
        piece(o.a, o.b, o.y0, o.y0 + fr, dIn - 0.06, dIn + 0.02, 'frame'); piece(o.a, o.b, o.y1 - fr, o.y1, dIn - 0.06, dIn + 0.02, 'frame');
        // timber casements as the elevations: twin leaves meeting on a double mullion, each leaf two panes across and three rows,
        // the bottom row fixed and a little taller (transom), the upper two opening
        const leaves = w > 1.6 ? [[o.a + fr, c - 0.045], [c + 0.045, o.b - fr]] : [[o.a + fr, o.b - fr]];
        if (w > 1.6) piece(c - 0.045, c + 0.045, o.y0, o.y1, dIn - 0.06, dIn + 0.02, 'frame');
        const hi = h - 2 * fr, yT = o.y0 + fr + 0.37 * hi, yM = yT + 0.315 * hi;
        for (const [la, lb] of leaves) {
          const lc = (la + lb) / 2;
          if (lb - la > 0.45) piece(lc - 0.018, lc + 0.018, o.y0 + fr, o.y1 - fr, dIn - 0.045, dIn + 0.005, 'frame');
          if (h > 1.2) { piece(la, lb, yT - 0.03, yT + 0.03, dIn - 0.055, dIn + 0.01, 'frame'); piece(la, lb, yM - 0.018, yM + 0.018, dIn - 0.045, dIn + 0.005, 'frame'); }
        }
        piece(o.a + 0.02, o.b - 0.02, o.y0 + 0.02, o.y1 - 0.02, dIn - 0.03, dIn - 0.02, 'glass');
        piece(o.a - 0.04, o.b + 0.04, o.y0 - 0.05, o.y0, -0.03, 0.055, 'alu');                 // pressed aluminium sill
        if (!o.arch && o.y1 + 0.3 <= yTop + 0.01) piece(o.a - 0.05, o.b + 0.05, o.y1, o.y1 + 0.3, -0.005, 0.012, 'soldier');   // soldier-course lintel
        if (o.stair) continue;
        const wp = at(c, o.y0 + h / 2, 0); windows.push({ id: o.id, plot: o.plot, floor: o.floor, local: new THREE.Vector3(wp[0], wp[1], -wp[2]), n: [n[0], n[1]], w, h });
        // the lit room behind the glass (same shader as Charter House: lights up when the floor is hovered)
        // kept inside the building: 3.6 m deep stood out through the far wall of the narrow blocks and its CGI showed on blank brick
        // (Charlie, 7 Dec video: "what the hell is that image... through the back of the wall"); and side by side the windows' rooms
        // shared their floor, ceiling and back wall planes, which fought each other and flashed as the view moved ("the windows
        // flash... this doesn't happen in Charter House"): each room is set a few mm off its neighbours'
        const cxp = p0[0] + dir[0] * c, cyp = p0[1] + dir[1] * c, jj = (roomJit++ % 4) * 0.012;
        const zb = Math.max(1.0, Math.min(3.6, depthIn(cxp, cyp, n) - 0.5)) + 3 * jj;
        const fy = o.floor * FH, rg = roomBox(Math.max(o.a - 0.5, Math.min(o.a, 0.45)), fy + 0.035 + jj, 0.38, Math.min(o.b + 0.5, Math.max(o.b, len - 0.45)), fy + FH - 0.28 - jj, zb, (o.y1 - o.y0) > 2 ? 0 : 1, (o.plot * 7.3) % 1);
        const rm = new THREE.Matrix4().makeBasis(new THREE.Vector3(dir[0], 0, -dir[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-n[0], 0, n[1]));
        rm.setPosition(p0[0], 0, -p0[1]); rg.applyMatrix4(rm);
        if (o.floor === NF - 1) { const p = rg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.min(p.getY(i), Math.max(o.floor * FH + 0.1, phTopY(p.getX(i), -p.getZ(i)) - 0.03))); }   // kept under the mansard
        (roomGeo[o.plot] ||= []).push(rg);
      } else {
        // front doors in heritage colours with raised panels, a glazed slot and a brass handle; a coir mat and a planted pot
        // outside each one (Charlie, 18 Nov: the doors looked dark and black, they should feel homely)
        // a homely half-glazed front door (Charlie, 26 Nov: "the front doors look like prison doors"): four raised panels below,
        // two glazed panels above the lock rail, a white frame round it, brass letter plate, knob and number
        // set nearly flush with the brick face, with a low aluminium threshold over the reveal's foot, so there is no strip of wall
        // under the door (Charlie, 26 Nov round 9: "not sure what this bit under the door is, make the doors a bit more flush")
        const dD = -0.035; piece(o.a - 0.02, o.b + 0.02, o.y0 - 0.03, o.y0 + 0.012, dD - 0.07, 0.03, 'alu');
        const dk = 'door' + ((o.plot * 7 + o.floor * 3 + Math.round(o.a * 10)) % 4), cm = (o.a + o.b) / 2;
        piece(o.a, o.b, o.y0, o.y1, dD - 0.05, dD, dk);
        for (const [a1, b1] of [[o.a + 0.1, cm - 0.04], [cm + 0.04, o.b - 0.1]]) {
          piece(a1, b1, o.y0 + 0.14, o.y0 + 0.5, dD, dD + 0.016, dk); piece(a1, b1, o.y0 + 0.58, o.y0 + 0.98, dD, dD + 0.016, dk);
          piece(a1, b1, o.y0 + 1.12, o.y1 - 0.12, dD + 0.002, dD + 0.008, 'glass');
          piece(a1 - 0.02, b1 + 0.02, o.y0 + 1.1, o.y0 + 1.12, dD, dD + 0.02, dk); piece(a1 - 0.02, b1 + 0.02, o.y1 - 0.12, o.y1 - 0.1, dD, dD + 0.02, dk);
        }
        piece(cm - 0.035, cm + 0.035, o.y0 + 1.1, o.y1 - 0.1, dD - 0.01, dD + 0.02, dk);                            // the glazing bar
        for (const [a1, b1, ya, yb] of [[o.a - 0.07, o.a, o.y0, o.y1 + 0.07], [o.b, o.b + 0.07, o.y0, o.y1 + 0.07], [o.a - 0.07, o.b + 0.07, o.y1, o.y1 + 0.07]]) piece(a1, b1, ya, yb, dD - 0.06, dD + 0.035, 'doorFrame');
        const hx = cm > 0 ? o.b - 0.11 : o.a + 0.11;
        // real door furniture, not brass squares (Charlie, 27 Nov round 10: "actual door handles instead of these weird squares, and
        // that applies to all the previous few"): a lever handle on a round rose, a keyhole escutcheon under it, and a letter plate
        // with its flap and a dark slot
        const cyl = (s, y, d, r, len, along, key) => { const g2 = new THREE.CylinderGeometry(r, r, len, 18); if (along === 'n') g2.rotateX(Math.PI / 2); else g2.rotateZ(Math.PI / 2);
          const q = at(s, y, d), mm = new THREE.Matrix4().makeBasis(new THREE.Vector3(dir[0], 0, -dir[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0], 0, -n[1])); mm.setPosition(q[0], y, -q[2]); g2.applyMatrix4(mm); add(key, g2); };
        const ly = o.y0 + 1.0, ls = cm > hx ? 1 : -1;
        cyl(hx, ly, dD + 0.007, 0.027, 0.014, 'n', 'brass');                                   // rose
        cyl(hx, ly, dD + 0.032, 0.008, 0.05, 'n', 'brass');                                    // spindle neck
        cyl(hx + ls * 0.055, ly, dD + 0.057, 0.0095, 0.13, 'x', 'brass');                      // lever, pointing in from the edge
        { const g2 = new THREE.SphereGeometry(0.011, 12, 8), q = at(hx + ls * 0.12, ly, dD + 0.057); g2.translate(q[0], ly, -q[2]); add('brass', g2); }   // rounded lever end
        cyl(hx, ly - 0.085, dD + 0.006, 0.016, 0.012, 'n', 'brass');                           // keyhole escutcheon
        piece(hx - 0.003, hx + 0.003, ly - 0.097, ly - 0.08, dD + 0.012, dD + 0.0135, 'steel');  // the keyhole
        piece(cm - 0.135, cm + 0.135, o.y0 + 1.0, o.y0 + 1.07, dD, dD + 0.006, 'brass');       // letter plate on the lock rail
        piece(cm - 0.115, cm + 0.115, o.y0 + 1.017, o.y0 + 1.053, dD + 0.006, dD + 0.011, 'brass');   // its flap
        piece(cm - 0.105, cm + 0.105, o.y0 + 1.014, o.y0 + 1.018, dD + 0.006, dD + 0.009, 'steel');   // the dark slot under the flap
        piece(cm - 0.07, cm + 0.07, o.y0 + 0.86, o.y0 + 0.94, dD, dD + 0.012, 'brass');                                 // number
        {   // inside the flat the door is white with raised panels and a lever, like the room doors (Charlie, 3 Dec round 18
          // drafts: the front doors read as dark grey and green slabs from the bedrooms)
          const dI = dD - 0.05;
          piece(o.a, o.b, o.y0, o.y1, dI - 0.004, dI + 0.002, 'doorIn');
          for (const [a1, b1] of [[o.a + 0.1, cm - 0.04], [cm + 0.04, o.b - 0.1]]) for (const [ya, yb] of [[o.y0 + 0.14, o.y0 + 0.5], [o.y0 + 0.58, o.y0 + 0.98], [o.y0 + 1.12, o.y1 - 0.12]]) piece(a1, b1, ya, yb, dI - 0.016, dI - 0.004, 'doorIn');
          cyl(hx, ly, dI - 0.011, 0.027, 0.014, 'n', 'brass'); cyl(hx, ly, dI - 0.036, 0.008, 0.05, 'n', 'brass');
          cyl(hx + ls * 0.055, ly, dI - 0.061, 0.0095, 0.13, 'x', 'brass');
          { const g2 = new THREE.SphereGeometry(0.011, 12, 8), q = at(hx + ls * 0.12, ly, dI - 0.061); g2.translate(q[0], ly, -q[2]); add('brass', g2); }
        }
        if (o.plot) {
          piece(o.a + 0.02, o.b - 0.02, o.y0 + 0.03, o.y0 + 0.042, 0.05, 0.55, 'matEdge');                              // a rubber-edged coir mat
          piece(o.a + 0.06, o.b - 0.06, o.y0 + 0.042, o.y0 + 0.048, 0.09, 0.51, 'mat');
          const ps = o.a - 0.42; piece(ps - 0.2, ps + 0.2, o.y0 + 0.03, o.y0 + 0.47, 0.08, 0.48, 'pot');
          pots.push(at(ps, o.y0 + 0.47, 0.28));
        }
      }
    }
  };
  // ---- the plan (PH_PLAN / PH_ROOF in ph_data.js): three outlines, each edge a façade line with the building on its left
  const P = PH_PLAN, D = P.D, TF = R.TF, S = P.SIDE, GAL = P.GAL;
  const edgeOf = ([p0, p1, sl]) => { const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), d = [(p1[0] - p0[0]) / len, (p1[1] - p0[1]) / len]; return { p0, p1, sl: !!sl, len, d, n: [d[1], -d[0]] }; };
  const MAINE = R.main.map(edgeOf), COREE = R.core.map(edgeOf), SIDEE = R.side.map(edgeOf);
  // a box in the side block's turned frame (s along ex, t along ey), as box() does in the main frame
  const SIDEM = new THREE.Matrix4().makeBasis(new THREE.Vector3(PH_SIDE.ex[0], 0, -PH_SIDE.ex[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-PH_SIDE.ey[0], 0, PH_SIDE.ey[1])).setPosition(PH_SIDE.o[0], 0, -PH_SIDE.o[1]);
  const sbox = (a0, b0, a1, b1, ya, yb) => { const g = new THREE.BoxGeometry(Math.max(0.01, a1 - a0), Math.max(0.01, yb - ya), Math.max(0.01, b1 - b0)); g.translate((a0 + a1) / 2, (ya + yb) / 2, -(b0 + b1) / 2); return g.applyMatrix4(SIDEM); };
  // a box along a façade line: s along the edge from p0, l outward from the face, y up
  const ebox = (e, s0, s1, l0, l1, ya, yb, key) => {
    const g = new THREE.BoxGeometry(Math.max(0.005, s1 - s0), Math.max(0.005, yb - ya), Math.max(0.005, l1 - l0)); g.translate((s0 + s1) / 2, (ya + yb) / 2, (l0 + l1) / 2);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(e.d[0], 0, -e.d[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(e.n[0], 0, -e.n[1])).setPosition(e.p0[0], 0, -e.p0[1]));
    add(key, g);
  };
  // ---- openings, per edge (a, b along the edge from p0)
  const ops = new Map(); const op = (e, o) => { if (!ops.has(e)) ops.set(e, []); ops.get(e).push(o); };
  const [mEast, , m1C, , mMain, , mWing, , , mGable, mGarden] = MAINE, cStreet = COREE[0], cWalk = P.CORE.u0 > 0 ? COREE[2] : COREE[4], [sFletch, , sWalk] = SIDEE;
  const slot = (k) => PH_UNITS.find(q => q.slot === k).fp;
  for (let f = 0; f < NF; f++) {
    const y = f * FH, top = f === NF - 1, plotOf = (k) => f * 8 + k + 1;
    const win = (e, c, k, id, o = {}) => op(e, { a: c - WW / 2, b: c + WW / 2, y0: y + WS, y1: y + WS + WH, plot: plotOf(k), floor: f, id, ...o });
    const narrow = (e, a, k, id, o = {}) => op(e, { a, b: a + 0.91, y0: y + WS, y1: o.arch ? y + 2.095 : y + WS + WH, plot: plotOf(k), floor: f, id, ...o });   // arched: the arch and its soldier ring take the lintel's place
    // the main street face: one window bay per 1B, two for the 2A (W-x-06..W-x-11), at a 3.824 m pitch
    [[6, 'W6'], [5, 'W5'], [4, 'W4'], [3, 'W3'], [2, 'W2'], [2, 'W2b']].forEach(([k, id], i) => win(mMain, 2.188 + i * 3.824, k, id));
    win(m1C, 0.779 + WW / 2, 7, 'W7');                                     // the 1C's window on its set-back face (W-x-05)
    narrow(mEast, D - 9.6, 7, 'N7', { arch: f === 3 });                    // the 1C's narrow casement on its end wall (W-x-04)
    narrow(mWing, 0.564, 2, 'S2');                                        // the 2A's bedroom wing (W-x-12)
    // the side block's Fletcher Street face: one bay per 1A
    win(sFletch, S.T - 2.326, 1, 'F1'); win(sFletch, S.T - 6.488, 0, 'F0');
    // the stair core: the lower ground entrance door, then a narrow casement on each floor (W-x-03), arched on the second
    if (f === 0) op(cStreet, { a: 2.74, b: 3.74, y0: 0.02, y1: 2.3, kind: 'door', floor: f, plot: 0 });
    else if (!top) narrow(cStreet, 3.0, 0, 'C' + f, { stair: true, arch: f === 3, plot: 0 });   // W-G-03 sits just past the 562 step (A817_C_204B)
    // garden faces: each flat's front door off the walkway (the lower ground opens to the garden) and a bedroom window
    for (let k = 2; k <= 6; k++) {
      const [ua, , ub] = slot(k), A = (u) => P.UW - u;                    // the garden face runs from the gable (u = UW) back to u = 0
      if (k === 2) { op(mGarden, { a: A(21.85), b: A(20.9), y0: y + 0.02, y1: y + 2.15, kind: 'door', plot: plotOf(k), floor: f }); for (const u0 of [23.3, 25.6]) op(mGarden, { a: A(u0 + 1.2), b: A(u0), y0: y + 0.85, y1: y + 2.3, plot: plotOf(k), floor: f, id: 'E' + k + u0 }); }
      else {   // as the plans (A817_C_201B/204B): each 1B's door is by the party wall on its kitchen side, opening into the hall that runs
        // beside the bedroom (the doors pair across a 328 pier, the bedroom windows across a 1452 one), then the bedroom's 1.9 m window.
        // Every 1B had the door on its gable side, so in Apts 5 and 7 it opened into the bedroom (Charlie, 4 Dec: "bedrooms 4 5 6 have a
        // door to outside in them")
        const hi = k === 3 || k === 5, at = (d0, d1) => hi ? [A(ub - d0), A(ub - d1)] : [A(ua + d1), A(ua + d0)];
        const [wa, wb] = at(1.17, 3.07), [da, db] = at(0.17, 1.04);
        op(mGarden, { a: wa, b: wb, y0: y + 0.85, y1: y + 2.3, plot: plotOf(k), floor: f, id: 'E' + k });
        op(mGarden, { a: da, b: db, y0: y + 0.02, y1: y + 2.15, kind: 'door', plot: plotOf(k), floor: f }); }
    }
    // the two 1As mirror about their party wall (A817_C_201B): front doors either side of a 440 pier on it, into the halls that run
    // along it (Plot 1's door was at the far end, by its bedroom: Charlie, 4 Dec). Each bedroom's window (W-x-11) runs from the hall
    // wall towards the outer end and stops about 1.1 m short of the corner, as every floor's plan (A817_C_204B, 207B, 213B); it stood
    // at the corner, so on the top floor the mansard's slope crossed it (Charlie, 4 Dec: "is that the correct window location for
    // apartment 1?", "apartment 33, the diagonal wall glitches through the window... check the plans")
    op(sWalk, { a: 1.31, b: 3.0, y0: y + 0.85, y1: y + 2.3, plot: plotOf(1), floor: f, id: 'G1' });
    op(sWalk, { a: S.PW - 1.12, b: S.PW - 0.2, y0: y + 0.02, y1: y + 2.15, kind: 'door', plot: plotOf(1), floor: f });
    op(sWalk, { a: S.PW + 0.2, b: S.PW + 1.12, y0: y + 0.02, y1: y + 2.15, kind: 'door', plot: plotOf(0), floor: f });
    op(sWalk, { a: S.T - 3.56, b: S.T - 1.46, y0: y + 0.85, y1: y + 2.3, plot: plotOf(0), floor: f, id: 'G0' });
    if (f > 0) op(cWalk, { a: 0.9, b: 1.85, y0: y + 0.02, y1: y + 2.15, kind: 'door', floor: f, plot: 0 });   // the 1C's front door, off the landing by the lift
  }
  // the back of a full-height wall above the roof: where the wall rises past the mansard slope or the flat roof beside it, its
  // inner face is out in the open, so it is faced in brick there (Charlie, 18 Nov: white triangles at the mansard ends and a
  // white line round the roofs)
  const inset = R.TH / Math.sin(R.PITCH), TN = Math.tan(R.PITCH);
  const cover = (u, v) => { const t = phTopY(u, v); return t >= R.CEIL - 1e-3 ? R.TOP : Math.min(R.TOP, t + inset * TN); };
  // the top of a wall that rises to the roof: at EAV, except where the mansard beside it slopes down to the knee; there the wall
  // follows the slope just above the slates, so no piece of wall stands up past the roof at the corners (Charlie, 26 Nov round 9:
  // "these pieces of wall sticking out here, get rid of them... it's just a straight slanted roof up there")
  const underCanopy = (u, v) => {   // inside the plan of a walkway deck (the top one carries the canopy)
    if (u >= P.CORE.u1 - 0.05 && u <= 23.05 && v >= D - 0.05 && v <= D + GAL + 0.05) return true;
    const o = phSide(0, 0), du = u - o[0], dv = v - o[1], s = du * PH_SIDE.ex[0] + dv * PH_SIDE.ex[1], t = du * PH_SIDE.ey[0] + dv * PH_SIDE.ey[1];
    return s >= S.S - 0.05 && s <= S.S + GAL + 0.05 && t >= -0.05 && t <= S.T + 0.05;
  };
  const wallProf = (e) => {
    const n = Math.max(2, Math.ceil(e.len / 0.2)), pts = [];
    for (let i = 0; i <= n; i++) { const sx = e.len * i / n, u = e.p0[0] + e.d[0] * sx - e.n[0] * 0.6, v = e.p0[1] + e.d[1] * sx - e.n[1] * 0.6;
      let y = Math.min(EAV, Math.max(R.KNEE, cover(u, v) + 0.12));
      // a wall behind the top walkway stays up to the canopy over it, so the end of the gallery has no open triangle of sky
      // between the canopy and the sloping wall top (Charlie, 30 Nov round 13, walk1: the gap at the end of the top gallery)
      const ou = e.p0[0] + e.d[0] * Math.min(Math.max(sx, 0.05), e.len - 0.05) + e.n[0] * 0.5, ov = e.p0[1] + e.d[1] * Math.min(Math.max(sx, 0.05), e.len - 0.05) + e.n[1] * 0.5;
      if (underCanopy(ou, ov)) y = Math.max(y, NF * FH + 0.12);
      pts.push([sx, y]); }
    return pts.every(([, y]) => y >= EAV - 0.005) ? null : pts;
  };
  const cheek = (e, prof = null) => {
    const n = Math.max(2, Math.ceil(e.len / 0.2)), pts = [];
    for (let i = 0; i <= n; i++) { const sx = e.len * i / n, u = e.p0[0] + e.d[0] * sx - e.n[0] * 0.6, v = e.p0[1] + e.d[1] * sx - e.n[1] * 0.6; pts.push([sx, Math.min(EAV, cover(u, v) - 0.02)]); }
    if (pts.every(([, y]) => y >= EAV - 0.005)) return;
    const sh = new THREE.Shape(prof ? [...prof.slice().reverse().map(([x, y]) => V2(x, y)), ...pts.map(([x, y], i) => V2(x, Math.min(y, prof[i][1] - 0.001)))] : [V2(e.len, EAV), V2(0, EAV), ...pts.map(([x, y]) => V2(x, y))]);
    const g = new THREE.ShapeGeometry(sh, 1);   // in the edge frame: x along the edge, y up; turned to face into the building
    g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(e.d[0], 0, -e.d[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(e.n[0], 0, -e.n[1])).setPosition(e.p0[0] - e.n[0] * 0.352, 0, -(e.p0[1] - e.n[1] * 0.352)));
    const idx = g.index; if (idx) { for (let i = 0; i < idx.count; i += 3) { const t = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, t); } }   // flip to face inwards
    const pp = g.attributes.position, uv = new Float32Array(pp.count * 2);
    for (let i = 0; i < pp.count; i++) { uv[2 * i] = (pp.getX(i) + pp.getZ(i)) / 3.15; uv[2 * i + 1] = pp.getY(i) / 3.15; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeVertexNormals(); g.userData.brickUV = true; add('brick', g);
  };
  // ---- walls: street faces stop at the mansard's knee (their top-floor windows become rooflights), the rest rise to the roof
  const REC = P.CORE.u0 > 0;   // the core set back behind the main face (4-edge outline)
  const shared = new Set(REC ? [COREE[1], COREE[3]] : [COREE[3], COREE[5]]);   // the core's walls against the 1C and the side block
  const roofOps = new Map();
  for (const e of [...MAINE, ...COREE, ...SIDEE]) {
    if (shared.has(e)) continue;
    const list = (ops.get(e) || []).map(o => ({ ...o }));
    if (e.sl) { roofOps.set(e, list.filter(o => o.floor === NF - 1 && o.kind !== 'door' && !o.stair)); facade(e.p0, e.p1, e.n, list, R.KNEE, 'brick'); }
    else {
      const prof = wallProf(e); facade(e.p0, e.p1, e.n, list, EAV, 'brick', 0, prof); cheek(e, prof);
      if (!prof) ebox(e, -0.02, e.len + 0.02, -0.02, 0.12, EAV, EAV + 0.1, 'alu');   // aluminium fascia
      else {   // the fascia along the level part, an aluminium verge capping the sloping ends
        for (let i = 0; i + 1 < prof.length; i++) { const [sa, ya] = prof[i], [sb, yb] = prof[i + 1];
          if (ya >= EAV - 0.005 && yb >= EAV - 0.005) ebox(e, sa - 0.01, sb + 0.01, -0.02, 0.12, EAV, EAV + 0.1, 'alu');
          else if (Math.abs(yb - ya) <= 1.5 * (sb - sa)) {
            // the verge set square to the wall: lookAt() turned it edge-on where the slope was steep, and near-vertical steps in the
            // profile stood out as metal blades and white strips (Charlie, 27 Nov round 10: "this sharp piece of metal"; "what's that
            // over there sticking out?"; "this white line going up the building"). Steps steeper than that get no verge.
            const L = Math.hypot(sb - sa, yb - ya), A3 = new THREE.Vector3(e.p0[0] + e.d[0] * sa + e.n[0] * 0.05, ya + 0.03, -(e.p0[1] + e.d[1] * sa + e.n[1] * 0.05)), B3 = new THREE.Vector3(e.p0[0] + e.d[0] * sb + e.n[0] * 0.05, yb + 0.03, -(e.p0[1] + e.d[1] * sb + e.n[1] * 0.05));
            const zA = B3.clone().sub(A3).normalize(), xA = new THREE.Vector3(e.n[0], 0, -e.n[1]).normalize(), yA = new THREE.Vector3().crossVectors(zA, xA).normalize(); xA.crossVectors(yA, zA).normalize();
            const gg = new THREE.BoxGeometry(0.42, 0.06, L + 0.02); gg.applyMatrix4(new THREE.Matrix4().makeBasis(xA, yA, zA)); gg.translate(...A3.clone().add(B3).multiplyScalar(0.5).toArray()); gg.translate(-e.n[0] * 0.17, 0, e.n[1] * 0.17); add('alu', gg); } }
      }
    }
  }
  // arched heads (A817_T_301A): a semicircular fanlight and an arched soldier course over the second-floor narrow casements
  for (const [e, list] of ops) for (const o of list) if (o.arch) {
    const c = (o.a + o.b) / 2, r = (o.b - o.a) / 2, Mx = new THREE.Matrix4().makeBasis(new THREE.Vector3(e.d[0], 0, -e.d[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(e.n[0], 0, -e.n[1])).setPosition(e.p0[0], 0, -e.p0[1]);
    const ring = new THREE.Shape(); ring.absarc(c, o.y1, r + 0.3, 0, Math.PI, false); ring.lineTo(c - r, o.y1); ring.absarc(c, o.y1, r, Math.PI, 0, true); ring.lineTo(c + r + 0.3, o.y1);
    const rg = new THREE.ExtrudeGeometry(ring, { depth: 0.03, bevelEnabled: false, curveSegments: 10 }); rg.translate(0, 0, -0.02); rg.applyMatrix4(Mx); add('soldier', rg);
    const fan = new THREE.Shape(); fan.absarc(c, o.y1, r - 0.04, 0, Math.PI, false); fan.lineTo(c + r - 0.04, o.y1);
    const fg = new THREE.ShapeGeometry(fan, 10); fg.translate(0, 0, -0.14); fg.applyMatrix4(Mx); add('glass', fg);
    const fr = new THREE.Shape(); fr.absarc(c, o.y1, r, 0, Math.PI, false); fr.lineTo(c - r + 0.06, o.y1); fr.absarc(c, o.y1, r - 0.06, Math.PI, 0, true); fr.lineTo(c + r, o.y1);
    const frg = new THREE.ExtrudeGeometry(fr, { depth: 0.08, bevelEnabled: false, curveSegments: 10 }); frg.translate(0, 0, -0.18); frg.applyMatrix4(Mx); add('frame', frg);
    ebox(e, c - r, c + r, -0.21, -0.1, o.y1 - 0.03, o.y1 + 0.03, 'frame');
  }
  // ---- brickwork detail of the street faces (A817_T_301A / 302A): each window bay in a 25 mm recessed panel from the ground to the
  // third floor with the piers proud, a precast stone band at +450 over the third floor, a recessed band per bay, a projecting
  // course under the aluminium gutter; downpipes on alternate piers of the long faces
  const skin = (e, holes, yA, yB, d = 0.025) => {
    const sh = new THREE.Shape([new THREE.Vector2(0, yA), new THREE.Vector2(e.len, yA), new THREE.Vector2(e.len, yB), new THREE.Vector2(0, yB)]);
    for (const [a, b, ya0, yb0] of holes) { const h = new THREE.Path(), A = Math.max(0.01, a), Bq = Math.min(e.len - 0.01, b), ya = Math.max(yA + 0.01, ya0), yb = Math.min(yB - 0.01, yb0); if (Bq - A < 0.05 || yb - ya < 0.05) continue; h.moveTo(A, ya); h.lineTo(Bq, ya); h.lineTo(Bq, yb); h.lineTo(A, yb); h.lineTo(A, ya); sh.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 1 });
    g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(e.d[0], 0, -e.d[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(e.n[0], 0, -e.n[1])).setPosition(e.p0[0], 0, -e.p0[1]));
    const pp = g.attributes.position, uv = new Float32Array(pp.count * 2);
    for (let i = 0; i < pp.count; i++) { uv[2 * i] = (pp.getX(i) + pp.getZ(i)) / 3.15; uv[2 * i + 1] = pp.getY(i) / 3.15; }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.userData.brickUV = true; add('brick', g);
  };
  for (const e of [...MAINE, ...COREE, ...SIDEE]) {
    if (!e.sl) continue;
    const bays = [...new Set((ops.get(e) || []).filter(o => o.floor === 0 && o.kind !== 'door' && o.b - o.a > 2).map(o => +((o.a + o.b) / 2).toFixed(3)))].sort((x, y) => x - y).map(c => [c - WW / 2 - 0.45, c + WW / 2 + 0.45]);
    if (e === mGable) bays.push([0.9, e.len - 0.9]);
    const holes = []; for (const [a, b] of bays) { holes.push([a, b, 0.02, TF - 0.01]); holes.push([a + 0.12, b - 0.12, TF + 0.675, TF + 1.06]); }
    for (const o of ops.get(e) || []) if (o.b - o.a <= 2 && o.y1 < R.KNEE) holes.push([o.a - 0.06, o.b + 0.06, o.y0 - 0.06, o.arch ? o.y1 + (o.b - o.a) / 2 + 0.31 : o.y1 + (o.kind === 'door' ? 0.04 : 0.31)]);   // narrow casements and doors sit in plain brick
    if (e.len > 1.2) skin(e, holes, 0, R.KNEE - 0.16);
    { // precast stone band, broken at any window it would cross: it ran across the glass of the taller windows (Charlie, 27 Nov
      // round 10: "there's this white band line going through all the windows... white bar, get rid of that")
      // 150 mm deep, 60 mm proud: at 75 mm it was thinner than a pixel from the street and broke into white dashes that jittered and
      // flashed as the view moved (Charlie, 1 Dec: "these floors still splashing... as you move around... jitter and flash")
      const cut = (ops.get(e) || []).filter(o => o.y0 < TF + 0.6 && o.y1 > TF + 0.45).map(o => [o.a - 0.06, o.b + 0.06]).sort((x, y) => x[0] - y[0]);
      let s0b = -0.03; for (const [ca, cb] of cut) { if (ca > s0b + 0.05) ebox(e, s0b, ca, -0.02, 0.06, TF + 0.45, TF + 0.6, 'sill'); s0b = Math.max(s0b, cb); }
      if (e.len + 0.03 > s0b + 0.05) ebox(e, s0b, e.len + 0.03, -0.02, 0.06, TF + 0.45, TF + 0.6, 'sill'); }
    ebox(e, -0.03, e.len + 0.03, -0.02, 0.07, R.KNEE - 0.16, R.KNEE - 0.07, 'brick');   // projecting brick course
    if (bays.length > 1) {
      const piers = [bays[0][0] - 0.276, ...bays.slice(1).map((q, i) => (bays[i][1] + q[0]) / 2), bays[bays.length - 1][1] + 0.276].filter(x => x > 0.15 && x < e.len - 0.15);
      piers.forEach((x, i) => { if (!(i % 2)) ebox(e, x - 0.05, x + 0.05, 0.03, 0.13, 0, R.KNEE - 0.05, 'alu'); });
    }
  }
  // the lower part of the west gable: blank brick with a big recessed panel (A817_T_300A)
  skin(mGable, [[0.9, mGable.len - 0.9, 0.02, TF - 0.01]], 0, EAV - 0.4);
  // ---- the slate mansard: per outline, the street edges slope in by RUN to the flat roof, the hips and valleys fall where the
  // offset edges meet; twin rooflights over every window bay on the top floor; the flat roof over the rest
  const isect = (a, da, b, db) => { const cr = da[0] * db[1] - da[1] * db[0]; if (Math.abs(cr) < 1e-6) return b.slice(); const t = ((b[0] - a[0]) * db[1] - (b[1] - a[1]) * db[0]) / cr; return [a[0] + da[0] * t, a[1] + da[1] * t]; };
  for (const E of [MAINE, COREE, SIDEE]) {
    const off = E.map(e => { const o = e.sl ? RUN : 0; return [e.p0[0] - e.n[0] * o, e.p0[1] - e.n[1] * o]; });
    const Q = E.map((e, i) => { const j = (i + E.length - 1) % E.length; return isect(off[j], E[j].d, off[i], e.d); });
    // the flat roof: underside at the top floor's ceiling, top at the roof level
    const sh = new THREE.Shape(Q.map(([u, v]) => V2(u, v))); const rg = new THREE.ExtrudeGeometry(sh, { depth: R.TOP - R.CEIL, bevelEnabled: false, curveSegments: 1 });
    rg.rotateX(-Math.PI / 2); rg.translate(0, R.CEIL, 0); add('roof', rg);
    // a low-pitched slate roof (10 degrees) over the flat top of the main and side blocks (Charlie, 23 Nov: 'this big flat roof
    // looks rubbish... if in doubt, make it a pitched roof with a low angle'), now hipped on every side so it has no gable ends
    // standing up over the mansard and it stays out of sight from the street (Charlie, 26 Nov round 9: "you can still see this
    // pitched roof up here... it's just a straight slanted roof up there"). Built as a height field over a 0.5 m grid clipped to
    // the outline: the height rises 10 degrees with the distance to the nearest edge, so ridges and hips fall where they should.
    if (E !== COREE) try {
      const TP = Math.tan(10 * Math.PI / 180), Y0 = R.TOP + 0.03;
      const segD = (q, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dz) / L2)); return Math.hypot(q[0] - a[0] - dx * t, q[1] - a[1] - dz * t); };
      const hAt = (q) => { let d = 1e9; for (let i = 0; i < Q.length; i++) d = Math.min(d, segD(q, Q[i], Q[(i + 1) % Q.length])); return Y0 + TP * d; };
      const clipBox = (P, x0, z0, x1, z1) => { let out = P; for (const [ax, sg, c] of [[0, 1, x0], [0, -1, x1], [1, 1, z0], [1, -1, z1]]) { const inp = out; out = []; if (!inp.length) break;
        for (let i = 0; i < inp.length; i++) { const A = inp[i], Bq = inp[(i + 1) % inp.length], da = sg * (A[ax] - c), db = sg * (Bq[ax] - c);
          if (da >= 0) out.push(A); if ((da >= 0) !== (db >= 0)) { const t = da / (da - db); out.push([A[0] + (Bq[0] - A[0]) * t, A[1] + (Bq[1] - A[1]) * t]); } } } return out; };
      const xs = Q.map(q => q[0]), zs = Q.map(q => q[1]), G = 0.5, pos = [], uvs = [];
      const gx0 = Math.floor(Math.min(...xs) / G) * G, gz0 = Math.floor(Math.min(...zs) / G) * G, gx1 = Math.max(...xs), gz1 = Math.max(...zs);
      for (let x = gx0; x < gx1; x += G) for (let z = gz0; z < gz1; z += G) {
        const C = clipBox(Q, x, z, x + G, z + G); if (C.length < 3) continue;
        let tris; try { tris = THREE.ShapeUtils.triangulateShape(C.map(([u, v]) => V2(u, v)), []); } catch (e2) { continue; }
        // slate courses run parallel to the nearest eave (plan UVs laid them across the hips and down some slopes, so the roof read as
        // lines, not slates: Charlie, 1 Dec, "looks like it's all lined instead of tiles")
        for (const t of tris) {
          const cq = [(C[t[0]][0] + C[t[1]][0] + C[t[2]][0]) / 3, (C[t[0]][1] + C[t[1]][1] + C[t[2]][1]) / 3];
          let ei = 0, bd = 1e9; for (let i = 0; i < Q.length; i++) { const dd = segD(cq, Q[i], Q[(i + 1) % Q.length]); if (dd < bd) { bd = dd; ei = i; } }
          const ea = Q[ei], eb = Q[(ei + 1) % Q.length], el = Math.hypot(eb[0] - ea[0], eb[1] - ea[1]) || 1, ex = (eb[0] - ea[0]) / el, ez = (eb[1] - ea[1]) / el;
          for (const k of t) { const q = C[k], y = hAt(q); pos.push(q[0], y, -q[1]); uvs.push(((q[0] - ea[0]) * ex + (q[1] - ea[1]) * ez) / 2.6, Math.abs(-(q[0] - ea[0]) * ez + (q[1] - ea[1]) * ex) / Math.cos(10 * Math.PI / 180) / 2.6); }
        }
      }
      const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); pg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); pg.computeVertexNormals();
      { const nn = pg.attributes.normal; let up = 0; for (let k = 0; k < nn.count; k++) up += nn.getY(k); if (up < 0) { const ar = pg.attributes.position.array; for (let k = 0; k < ar.length; k += 9) for (let c = 0; c < 3; c++) { const t = ar[k + 3 + c]; ar[k + 3 + c] = ar[k + 6 + c]; ar[k + 6 + c] = t; } const ua = pg.attributes.uv.array; for (let k = 0; k < ua.length; k += 6) for (let c = 0; c < 2; c++) { const t = ua[k + 2 + c]; ua[k + 2 + c] = ua[k + 4 + c]; ua[k + 4 + c] = t; } pg.computeVertexNormals(); } }
      add('slate', pg);
      for (let i = 0; i < Q.length; i++) { const a = Q[i], b = Q[(i + 1) % Q.length];   // a gutter round every eave
        const A3 = new THREE.Vector3(a[0], Y0 - 0.02, -a[1]), B3 = new THREE.Vector3(b[0], Y0 - 0.02, -b[1]), L = A3.distanceTo(B3);
        if (L > 0.1) { const gg = new THREE.BoxGeometry(0.16, 0.12, L + 0.1); gg.lookAt(B3.clone().sub(A3)); gg.translate(...A3.clone().add(B3).multiplyScalar(0.5).toArray()); add('alu', gg); } }
    } catch (err) { console.warn('pitched roof', err); }
    // the slope's own frame (s along the edge, t up the slope, -z into the roof) and where its top edge starts and ends
    const slopeAt = (k) => { const e = E[k], q0 = Q[k], q1 = Q[(k + 1) % E.length];
      const N3 = new THREE.Vector3(e.n[0], 0, -e.n[1]), UP = new THREE.Vector3(0, 1, 0);
      const Mx = new THREE.Matrix4().makeBasis(new THREE.Vector3(e.d[0], 0, -e.d[1]), UP.clone().multiplyScalar(SA).addScaledVector(N3, -CA), N3.clone().multiplyScalar(SA).addScaledVector(UP, CA)).setPosition(e.p0[0], R.KNEE, -e.p0[1]);
      return { Mx, len: e.len, sq0: (q0[0] - e.p0[0]) * e.d[0] + (q0[1] - e.p0[1]) * e.d[1], sq1: (q1[0] - e.p0[0]) * e.d[0] + (q1[1] - e.p0[1]) * e.d[1] }; };
    E.forEach((e, i) => {
      const Q0 = Q[i], Q1 = Q[(i + 1) % E.length];
      if (E[(i + E.length - 1) % E.length].sl && e.sl) {
        // plaster over the hip seen from inside: each slope's slab ends square to itself, so under a hip the two plastered ceilings
        // stopped short of each other and the slab ends and the lead showed through as a dark strip (Charlie, 3 Dec round 18 drafts:
        // Apt 39 living, Apt 35 bedrooms). A strip from the one ceiling's edge to the other's closes it (hidden inside a valley).
        const a = slopeAt((i + E.length - 1) % E.length), b = slopeAt(i), v = (f, s, t) => new THREE.Vector3(s, t, -R.TH + 0.002).applyMatrix4(f.Mx);
        const ea = E[(i + E.length - 1) % E.length], cr = ea.d[0] * e.d[1] - ea.d[1] * e.d[0], arr = [];
        if (cr < -1e-6) {
          // a valley (an inside corner): each ceiling stops TH*sin(pitch) short of the line where the two ceilings meet, and the old
          // strip from one slab end to the other cut across the corner behind them, so it showed as a recess or a dark wedge where the
          // wing meets the main block (Charlie, 7 Dec video: "hole in the roof up here", the slot by the bed wall in Apt 35, the dark
          // slot at the end of Apt 40's kitchen). Now each ceiling runs on in its own plane to the real valley line, so they meet in a crease.
          const d0 = R.TH * SA, d1 = RUN + R.TH * SA, h0 = R.KNEE - R.TH * CA, h1 = R.TOP - R.TH * CA;
          const at = (dl, h) => { const q = isect([ea.p0[0] - ea.n[0] * dl, ea.p0[1] - ea.n[1] * dl], ea.d, [e.p0[0] - e.n[0] * dl, e.p0[1] - e.n[1] * dl], e.d); return new THREE.Vector3(q[0], h, -q[1]); };
          const w = (f, s, t) => new THREE.Vector3(s, t, -R.TH).applyMatrix4(f.Mx);
          const Bk = at(d0, h0), Tk = at(d1, h1), A0 = w(a, a.len - 0.03, 0), A1 = w(a, a.sq1 - 0.03, SL), B0 = w(b, 0.03, 0), B1 = w(b, b.sq0 + 0.03, SL);
          const inA = new THREE.Vector3(-ea.n[0] * SA, -CA, ea.n[1] * SA), inB = new THREE.Vector3(-e.n[0] * SA, -CA, e.n[1] * SA);   // into the room
          for (const [p, q, r, nIn] of [[A0, A1, Tk, inA], [A0, Tk, Bk, inA], [Bk, Tk, B1, inB], [Bk, B1, B0, inB]]) {
            const nn = q.clone().sub(p).cross(r.clone().sub(p));
            if (nn.dot(nIn) >= 0) arr.push(...p.toArray(), ...q.toArray(), ...r.toArray()); else arr.push(...p.toArray(), ...r.toArray(), ...q.toArray());
          }
          // the old strip stays too, behind the new crease: it also closes the top of the party wall under the valley (without it
          // Apts 39 and 40 saw through the party wall into each other: 7 Dec scan)
          const S0 = v(a, a.len, 0), S1 = v(a, a.sq1, SL), S2 = v(b, 0, 0), S3 = v(b, b.sq0, SL);
          for (const [p, q, r] of [[S0, S1, S3], [S0, S3, S2], [S0, S3, S1], [S0, S2, S3]]) arr.push(...p.toArray(), ...q.toArray(), ...r.toArray());
        } else {
          const A0 = v(a, a.len, 0), A1 = v(a, a.sq1, SL), B0 = v(b, 0, 0), B1 = v(b, b.sq0, SL);
          for (const [p, q, r] of [[A0, A1, B1], [A0, B1, B0], [A0, B1, A1], [A0, B0, B1]]) arr.push(...p.toArray(), ...q.toArray(), ...r.toArray());   // both sides
        }
        const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3)); hg.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(arr.length / 3 * 2).fill(0), 2)); hg.computeVertexNormals(); add('plasterIn', hg);
      }
      if (E[(i + E.length - 1) % E.length].sl && e.sl) {   // lead on the hip (or valley) from the knee to the top
        const a = new THREE.Vector3(e.p0[0], R.KNEE, -e.p0[1]), b = new THREE.Vector3(Q0[0], R.TOP, -Q0[1]), L = a.distanceTo(b);
        const hg = new THREE.BoxGeometry(0.16, 0.05, L); hg.lookAt(b.clone().sub(a)); hg.translate(...a.clone().add(b).multiplyScalar(0.5).toArray()); add('lead', hg);
      }
      if (!e.sl) return;
      const X = new THREE.Vector3(e.d[0], 0, -e.d[1]), N3 = new THREE.Vector3(e.n[0], 0, -e.n[1]), UP = new THREE.Vector3(0, 1, 0);
      const Y = UP.clone().multiplyScalar(SA).addScaledVector(N3, -CA), Z = N3.clone().multiplyScalar(SA).addScaledVector(UP, CA);
      const Mx = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(e.p0[0], R.KNEE, -e.p0[1]);   // local: s along, t up the slope, -d into it
      const sq0 = (Q0[0] - e.p0[0]) * e.d[0] + (Q0[1] - e.p0[1]) * e.d[1], sq1 = (Q1[0] - e.p0[0]) * e.d[0] + (Q1[1] - e.p0[1]) * e.d[1];
      // RL-01..12: twin rooflights, 1.33 x 0.98 m. Where a narrow casement sits too near a hip for the pair (the 2A's wing on the
      // top floor), it gets one single rooflight slid clear of the hip, so its bedroom still has daylight
      // Charlie, 19 Nov: bigger rooflights (the top-floor CGI): 1.6 m wide pairs, 1.48 m up the slope
      // Charlie, 1 Dec: bigger again from the street, and at chest height inside ("in the units they're about chest height when you're
      // inside the unit to be able to look out of them"): 1.9 m pairs starting right at the knee, 1.78 m up the slope
      const RT0 = 0.08, RT1 = 1.86, RW = 1.9, RS = 0.95;
      // clear of the hips with the frame and the linings inside the roof (Charlie, 19 Nov: a rooflight glitched through the
      // side of the roof at the end of the side block): a pair that would touch a hip slides along, or becomes a single
      // where the slope stops at a wall that rises to the roof (a gable), the rooflight also clears that wall's 0.36 m and its lining:
      // in Apt 35's bedroom it stood through the brick wall behind the bed (Charlie, 3 Dec round 18 drafts)
      const endA = E[(i + E.length - 1) % E.length].sl ? 0.38 : 0.62, endB = E[(i + 1) % E.length].sl ? 0.38 : 0.62;
      // and at a valley (an inside corner) it stays on its own side of the corner: the slope's top runs past the corner over the next
      // wing's room, and a rooflight there stood through Apt 35's bedroom wall (Charlie, 3 Dec round 18 drafts)
      const rlo = Math.max(0, sq0 * (RT1 + 0.07) / SL) + endA, rhi = e.len + Math.min(0, (sq1 - e.len) * (RT1 + 0.07) / SL) - endB;
      const rw = (roofOps.get(e) || []).map(o => {
        const c = (o.a + o.b) / 2, half = RW / 2 + 0.07;
        if (c - half > rlo && c + half < rhi) return { o, c, w: RW, t0: RT0, t1: RT1 };
        const cs = Math.min(Math.max(c, rlo + half), rhi - half);
        if (rhi - rlo > 2 * half && Math.abs(cs - c) < 0.9) return { o, c: cs, w: RW, t0: RT0, t1: RT1 };
        if (rhi - rlo > RS + 0.3) return { o, c: Math.min(Math.max(c, rlo + RS / 2 + 0.1), rhi - RS / 2 - 0.1), w: RS, t0: RT0, t1: RT1, single: true };
        return null;
      }).filter(Boolean);
      const sl = new THREE.Shape([V2(0, 0), V2(e.len, 0), V2(sq1, SL), V2(sq0, SL)]);
      for (const r of rw) { const h = new THREE.Path(); h.moveTo(r.c - r.w / 2, r.t0); h.lineTo(r.c + r.w / 2, r.t0); h.lineTo(r.c + r.w / 2, r.t1); h.lineTo(r.c - r.w / 2, r.t1); h.lineTo(r.c - r.w / 2, r.t0); sl.holes.push(h); }
      const g = new THREE.ExtrudeGeometry(sl, { depth: R.TH, bevelEnabled: false, curveSegments: 1 }); g.translate(0, 0, -R.TH);
      { const p = g.attributes.position, uv = g.attributes.uv; for (let k = 0; k < p.count; k++) uv.setXY(k, (p.getX(k) + p.getZ(k)) / 2.6, (p.getY(k) - p.getZ(k)) / 2.6); }
      g.applyMatrix4(Mx);
      const MxI = Mx.clone().invert(), lq = new THREE.Vector3();
      const [outer, inner] = splitBy(g, (nv, cen) => { const dz = nv.x * Z.x + nv.y * Z.y + nv.z * Z.z; if (dz < -0.7 || nv.x * Y.x + nv.y * Y.y + nv.z * Y.z < -0.7) return true; if (dz > 0.7) return false; lq.copy(cen).applyMatrix4(MxI); return rw.some(r => lq.x > r.c - r.w / 2 - 0.02 && lq.x < r.c + r.w / 2 + 0.02 && lq.y > r.t0 - 0.02 && lq.y < r.t1 + 0.02); });   // the rooflights' reveals plastered too   // seen from inside it is the plastered sloping ceiling; its foot at the wall plate too (it showed as a dark slate strip under the rooflights: Charlie, 3 Dec round 17, "a gap at the bottom of the window")
      add('slate', outer); add('plasterIn', inner);
      ebox(e, -0.02, e.len + 0.02, -0.17, 0.02, R.KNEE - 0.08, R.KNEE + 0.05, 'alu');   // aluminium gutter at the wall plate
      { // lead roll along the top of the slope
        const a = new THREE.Vector3(Q0[0], R.TOP + 0.02, -Q0[1]), b = new THREE.Vector3(Q1[0], R.TOP + 0.02, -Q1[1]), L = a.distanceTo(b);
        if (L > 0.1) { const lg = new THREE.BoxGeometry(0.2, 0.08, L); lg.lookAt(b.clone().sub(a)); lg.translate(...a.clone().add(b).multiplyScalar(0.5).toArray()); add('lead', lg); }
      }
      const lbox = (sA, sB, tA, tB, dA, dB, key) => { const b = new THREE.BoxGeometry(Math.max(0.005, sB - sA), Math.max(0.005, tB - tA), Math.max(0.005, dB - dA)); b.translate((sA + sB) / 2, (tA + tB) / 2, -(dA + dB) / 2); b.applyMatrix4(Mx); add(key, b); };
      const Pq = (s, l) => [e.p0[0] + e.d[0] * s - e.n[0] * l, e.p0[1] + e.d[1] * s - e.n[1] * l];
      for (const r of rw) {   // the rooflights: a dark aluminium frame and flashing outside, white linings and sashes inside, a mullion between the pair
        const a = r.c - r.w / 2, b = r.c + r.w / 2;
        lbox(a - 0.07, b + 0.07, r.t0 - 0.07, r.t0 + 0.05, -0.05, 0.06, 'frame'); lbox(a - 0.07, b + 0.07, r.t1 - 0.05, r.t1 + 0.07, -0.05, 0.06, 'frame');
        lbox(a - 0.07, a + 0.05, r.t0, r.t1, -0.05, 0.06, 'frame'); lbox(b - 0.05, b + 0.07, r.t0, r.t1, -0.05, 0.06, 'frame');
        if (!r.single) lbox(r.c - 0.05, r.c + 0.05, r.t0, r.t1, -0.04, 0.06, 'frame');
        lbox(a, b, r.t0, r.t1, 0.03, 0.04, 'glass');
        lbox(a, b, r.t0, r.t0 + 0.02, 0.06, R.TH + 0.01, 'sash'); lbox(a, b, r.t1 - 0.02, r.t1, 0.06, R.TH + 0.01, 'sash');
        lbox(a, a + 0.02, r.t0, r.t1, 0.06, R.TH + 0.01, 'sash'); lbox(b - 0.02, b, r.t0, r.t1, 0.06, R.TH + 0.01, 'sash');
        for (const [sa, sb] of (r.single ? [[a, b]] : [[a, r.c - 0.04], [r.c + 0.04, b]])) {
          lbox(sa, sb, r.t0, r.t0 + 0.07, 0.05, 0.11, 'sash'); lbox(sa, sb, r.t1 - 0.07, r.t1, 0.05, 0.11, 'sash');
          lbox(sa, sa + 0.06, r.t0, r.t1, 0.05, 0.11, 'sash'); lbox(sb - 0.06, sb, r.t0, r.t1, 0.05, 0.11, 'sash');
          lbox(sa, sb, r.t1 - 0.32, r.t1 - 0.27, 0.05, 0.1, 'sash');
        }
        if (!r.single) lbox(r.c - 0.06, r.c + 0.06, r.t0, r.t1, 0.05, 0.115, 'sash');
        const lp = Pq(r.c, 0.6); windows.push({ id: r.o.id, plot: r.o.plot, floor: r.o.floor, local: new THREE.Vector3(lp[0], TF + 1.5, -lp[1]), n: [e.n[0], e.n[1]], w: r.w, h: r.t1 - r.t0, roof: true });
      }
    });
  }
  // (no lift overrun or smoke vent box on the roof: from Fletcher Street they stuck up over the roof line as a dark box; Charlie,
  // 27 Nov round 10: "what's that over there sticking out?")
  // ---- walkways (A817_T_304B / 306A): 1.45 m steel decks on the garden faces of the main and side blocks, joined at a landing
  // by the core; steel posts and rails with X panels (CGI); columns down to the garden
  const GU1 = 23.0, sW0 = phSide(S.S, 0), sW1 = phSide(S.S + GAL, 0);
  const decks = [
    { k: 'main', b: (y) => box(P.CORE.u1, D, GU1, D + GAL, y - 0.12, y + 0.02), rail: [[P.CORE.u1 + 1.5, D + GAL], [GU1, D + GAL]], end: [[GU1, D + GAL], [GU1, D]] },
    { k: 'land', b: (y) => box(P.CORE.u1, D + GAL - 0.01, Math.max(sW1[0], P.CORE.u1 + GAL), sW0[1] + 0.05, y - 0.12, y + 0.02), rail: [] },
    { k: 'side', b: (y) => sbox(S.S, 0, S.S + GAL, S.T, y - 0.12, y + 0.02), rail: [phSide(S.S + GAL, S.T), phSide(S.S + GAL, 0.4)], end: [phSide(S.S, S.T), phSide(S.S + GAL, S.T)] },
  ];
  // Charlie, 15 Nov: the walkways as the 21 Living CGI, not the drawings: black steel X panels in the balustrade and a canopy
  // over the top walkway (the drawings show glass infill and no canopy)
  const exbar = (e, s0, s1, l, ya, yb) => {   // the two diagonals of one balustrade bay, in the edge's own frame
    const span = s1 - s0, h = yb - ya, len = Math.hypot(span, h), ang = Math.atan2(h, span);
    for (const sg of [1, -1]) {
      const g = new THREE.BoxGeometry(len, 0.025, 0.025); g.rotateZ(sg * ang); g.translate((s0 + s1) / 2, (ya + yb) / 2, l);
      g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(e.d[0], 0, -e.d[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(e.n[0], 0, -e.n[1])).setPosition(e.p0[0], 0, -e.p0[1]));
      add('steel', g);
    }
  };
  const railRun = (a, b, y) => {   // posts, top and bottom rails, X panels between, along a plan line
    const e = edgeOf([a, b, 0]), n = Math.max(2, Math.round(e.len / 1.5));
    for (let i = 0; i <= n; i++) ebox(e, i * e.len / n - 0.03, i * e.len / n + 0.03, 0.0, 0.06, y, y + 1.1, 'steel');
    ebox(e, 0, e.len, 0, 0.07, y + 1.06, y + 1.12, 'steel'); ebox(e, 0, e.len, 0, 0.05, y + 0.1, y + 0.15, 'steel');
    for (let i = 0; i < n; i++) exbar(e, i * e.len / n + 0.03, (i + 1) * e.len / n - 0.03, 0.035, y + 0.15, y + 1.06);
  };
  for (let f = 1; f < NF; f++) {
    const y = f * FH;
    for (const dk of decks) {
      const g = dk.b(y); add('steel', g);
      const tg = g.clone(); tg.computeBoundingBox(); const pp = tg.attributes.position; for (let i = 0; i < pp.count; i++) if (pp.getY(i) > y) pp.setY(i, y + 0.05); else pp.setY(i, y + 0.02); add('deck', tg);
      if (dk.rail.length) railRun(dk.rail[0], dk.rail[1], y);
      // the top walkway's end on the side block is closed in brick from the deck to the canopy: open, it showed a patch of sky
      // between the canopy, the corner column and the end of the wall (Charlie, 30 Nov round 13, walk1)
      if (dk.k === 'side' && f === NF - 1) add('brick', sbox(S.S - 0.02, S.T - 0.22, S.S + GAL + 0.02, S.T, y + 0.02, NF * FH + 0.02));
      else if (dk.end) railRun(dk.end[0], dk.end[1], y);
    }
    // the corner by the core, where the two walkways meet: the railing carries on across it on every floor (Charlie, 26 Nov
    // round 8: "you're still missing this piece of railing... people could fall off; carry this railing across this gap on all
    // the floors")
    railRun(phSide(S.S + GAL, 0.4), [P.CORE.u1 + 1.5, D + GAL], y);
  }
  for (const dk of decks) add('steel', dk.b(NF * FH + 0.1));   // the canopy over the top walkway (CGI)
  for (const [a, b] of [[[P.CORE.u1 + 1.5, D + GAL], [GU1, D + GAL]], [phSide(S.S + GAL, S.T), phSide(S.S + GAL, 0.4)]]) {
    const e = edgeOf([a, b, 0]), n = Math.max(1, Math.round(e.len / 4.5));
    for (let i = 0; i <= n; i++) ebox(e, i * e.len / n - 0.09, i * e.len / n + 0.09, 0.02, 0.2, 0, NF * FH, 'steel');   // columns up to the canopy
  }
  // ---- the plot: it stands on the lower ground floor's level above Fletcher Street. Charlie, 18 Nov: one even, curving brick
  // boundary wall round the street sides (no stepped plinths and broken railings), grass and a clipped hedge behind it, a black
  // railing along the top; the garden opened up and paved now Seaton House's rear annex is gone; a low ramped walkway with rails
  // up the gap between the side block and Seaton House from Fletcher Street into the garden
  {
    const WB = 1.6, Rf = 8.5;                                   // the wall's face, out from the main street face; the corner radius
    const toPlan = (x, z) => { const dx = x - PH_SITE.origin[0], dz = z - PH_SITE.origin[1]; return [dx * PH_SITE.u[0] + dz * PH_SITE.u[1], dx * PH_SITE.v[0] + dz * PH_SITE.v[1]]; };
    // the boundary line: along the main street face (v = -WB, running north), round a fillet, then along the side block's Fletcher face
    const ex = PH_SIDE.ex, ey = PH_SIDE.ey, P1 = phSide(-WB, 0);
    const cu = P1[0] - ey[0] * ((P1[1] + WB) / ey[1]), corner = [cu, -WB];                       // the two lines meet here
    const dA = [-1, 0], dB = ey, cosT = -(dA[0] * dB[0] + dA[1] * dB[1]), half = Math.acos(Math.max(-1, Math.min(1, cosT))) / 2;
    const tl = Rf / Math.tan(half), T0 = [corner[0] + tl, -WB], T1 = [corner[0] + dB[0] * tl, corner[1] + dB[1] * tl];
    const cen = [T0[0], -WB + Rf];
    const a0 = Math.atan2(T0[1] - cen[1], T0[0] - cen[0]), a1 = Math.atan2(T1[1] - cen[1], T1[0] - cen[0]);
    let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    const tEnd = (S.T + 0.4) - ((T1[0] - P1[0]) * ey[0] + (T1[1] - P1[1]) * ey[1]);              // on along the Fletcher face
    const line = [[P.WING[2] + 1.0, -WB], T0];
    for (let k = 1; k < 24; k++) { const a = a0 + da * k / 24; line.push([cen[0] + Rf * Math.cos(a), cen[1] + Rf * Math.sin(a)]); }
    // the residents' entrance (ground floor plan: "Residential Entrance" off Fletcher Street, at the core): a 1.8 m opening in the
    // wall and hedge on the Fletcher run, a flagged path to a door in the core's end wall (Charlie, 19 Nov: "open, with an entrance")
    const ENT_V = 12.85, along = (vv) => (vv - T1[1]) / dB[1];   // on the line of the core's lower ground entrance door
    const gA = Math.max(0.3, along(ENT_V - 0.9)), gB = Math.min(tEnd - 0.3, along(ENT_V + 0.9));
    line.push(T1);
    const gapK = gB > gA + 0.5 ? line.length : -1;
    if (gapK > 0) line.push([T1[0] + dB[0] * gA, T1[1] + dB[1] * gA], [T1[0] + dB[0] * gB, T1[1] + dB[1] * gB]);
    line.push([T1[0] + dB[0] * tEnd, T1[1] + dB[1] * tEnd]);
    // the wall carries on past the side block, round the curve of the pavement, to Seaton House's back wall, closing the gap where
    // the ramp was (Charlie, 26 Nov round 8: "carry this low wall on... following the curved path of the pavement that goes round")
    if (opts.seatonPoly && opts.wallOn !== false) {
      const sp0 = opts.seatonPoly, wa = toPlan(...sp0[3]), wb = toPlan(...sp0[0]), E = line[line.length - 1];
      const rx = wb[0] - wa[0], ry = wb[1] - wa[1], den = dB[0] * ry - dB[1] * rx;
      if (Math.abs(den) > 1e-6) {
        const tt = ((wa[0] - E[0]) * ry - (wa[1] - E[1]) * rx) / den;   // along dB from the wall's end to Seaton's back wall line
        if (tt > 0.3 && tt < 12) {
          const curl = 0.9, n2 = [dB[1], -dB[0]];   // a gentle curve: bowed out towards the street by up to 0.9 m
          for (let k = 1; k <= 8; k++) { const f = k / 8, b = Math.sin(Math.PI * f) * curl * (f < 1 ? 1 : 0); line.push([E[0] + dB[0] * (tt - 0.15) * f + n2[0] * b, E[1] + dB[1] * (tt - 0.15) * f + n2[1] * b]); }
        }
      }
    }
    const gapAt = (k) => k === gapK - 1 + 1;   // the segment from the first gap point to the second
    // the platform the plot stands on: inside the wall, round to the garden side of the blocks
    const ret = [phSide(S.S + GAL + 0.3, S.T + 0.4), [P.CORE.u1, D + GAL + 0.3], [P.UW + 2.6, D + GAL + 0.3], [P.UW + 2.6, -WB]];
    const plat = [...line, ...ret];
    group.userData.platform = plat.map(([u, v]) => B.toWorld(u, v));   // the walled plot, kept clear of street furniture
    const slab = (Q, top = 0) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(Q.map(([u, v]) => V2(u, v))), { depth: 6 + top, bevelEnabled: false, curveSegments: 1 }); g.rotateX(-Math.PI / 2); g.translate(0, -6, 0); return g; };
    // the street wall at half the height it was (Charlie, 26 Nov: "this wall should be half the size... drop this wall by 50%"):
    // a light stone wall half the drop from the plot to the pavement (at least 0.45 m), a clipped hedge straight on top of it,
    // and a planted bank behind rising to the plot's level at the building. At the residents' entrance the wall keeps its
    // full height either side of the opening, so the path runs through level and steps down to the pavement.
    const WL = [];
    for (let k = 0; k < line.length - 1; k++) {
      const a = line[k], b = line[k + 1], Lk = Math.hypot(b[0] - a[0], b[1] - a[1]); if (Lk < 0.02) continue;
      const d = [(b[0] - a[0]) / Lk, (b[1] - a[1]) / Lk], m = Math.max(1, Math.ceil(Lk / 0.5));
      for (let i = 0; i < m; i++) WL.push({ p: [a[0] + (b[0] - a[0]) * i / m, a[1] + (b[1] - a[1]) * i / m], n: [d[1], -d[0]], gap: gapAt(k) });
      if (k === line.length - 2) WL.push({ p: b, n: [d[1], -d[0]], gap: false });
    }
    for (const w of WL) { const drop = y0 - groundAt(...B.toWorld(...w.p)); w.t = w.gap ? 0 : Math.min(0, -(drop - Math.max(0.45, drop / 2))); w.db = w.t < -0.05 ? Math.max(0.6, Math.min(1.5, -w.t * 1.35)) : 0.42; }
    // a gap point and its neighbours: the opening keeps the full height on both its sides
    for (let i = 0; i < WL.length; i++) if (WL[i].gap) for (const j of [i - 1, i + 1, i + 2]) if (WL[j] && !WL[j].gap) { WL[j].t = 0; WL[j].db = 0.42; WL[j].hold = true; }
    // the wall's top smoothed along it (a 3 m running mean, three times), so it falls steadily with the street instead of stepping
    // and bulging with the bumps in the ground survey (Charlie, 27 Nov round 11: "make this wall smoother instead of stepping down
    // loads of times... make it a steady decrease and the same with the wall")
    for (let pass = 0; pass < 3; pass++) { const T0 = WL.map(w => w.t); WL.forEach((w, i) => { if (w.gap || w.hold) return; let s = 0, m = 0; for (let k = Math.max(0, i - 3); k <= Math.min(WL.length - 1, i + 3); k++) { if (WL[k].gap) continue; s += T0[k]; m++; } w.t = Math.min(0, s / m); w.db = w.t < -0.05 ? Math.max(0.6, Math.min(1.5, -w.t * 1.35)) : 0.42; }); }
    // the entrance steps are cut into the plot behind the wall line, the bottom step at the wall's face (Charlie, 26 Nov: "these
    // steps should be inset into the wall so the bottom step starts at the edge of the wall... not sticking out into the road")
    let STEP_D = 0;
    if (gapK > 0) { const G0 = line[gapK], G1 = line[gapK + 1], hg0 = y0 - groundAt(...B.toWorld((G0[0] + G1[0]) / 2, (G0[1] + G1[1]) / 2)); if (hg0 > 0.12) STEP_D = Math.min(8, Math.ceil(hg0 / 0.17)) * 0.3; }
    if (STEP_D) for (const w of WL) if (w.gap) w.db = STEP_D + 0.02;
    const platIn = [...WL.map(w => [w.p[0] + w.n[0] * w.db, w.p[1] + w.n[1] * w.db]), ...ret];
    { const [side, top] = splitBy(slab(platIn), (nv) => nv.y > 0.7); add('lawn', top); const pp = side.attributes.position, uv = new Float32Array(pp.count * 2); for (let k = 0; k < pp.count; k++) { uv[2 * k] = (pp.getX(k) - pp.getZ(k)) / 2.2; uv[2 * k + 1] = pp.getY(k) / 2.2; } side.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); add('streetStone', side); }
    // the wall's street face, the planted bank and the cheeks where the bank meets a full-height stretch
    { const wP = [], wUV = [], bP = [], bUV = [], tri = (A, P, Q, R, T) => { A.push(...P, ...Q, ...R, ...P, ...R, ...T); };
      let acc = 0;
      for (let i = 0; i < WL.length - 1; i++) {
        const a = WL[i], b = WL[i + 1], L2 = Math.hypot(b.p[0] - a.p[0], b.p[1] - a.p[1]);
        const P = (w, y) => [w.p[0], y, -w.p[1]], I = (w, o, y) => [w.p[0] + w.n[0] * o, y, -(w.p[1] + w.n[1] * o)];
        // across the residents' entrance the wall is open, the face stopping at the pavement, so the bottom step starts at the
        // pavement and the steps are seen going up into the plot (Charlie, 26 Nov round 8: "open this up so there's a gap in the wall")
        const tOpen = (w) => a.gap ? Math.min(w.t, -(y0 - groundAt(...B.toWorld(...w.p))) - 0.04) : w.t;
        const ta = tOpen(a), tb2 = tOpen(b);
        tri(wP, P(a, -6), P(b, -6), P(b, tb2), P(a, ta)); wUV.push(acc / 2.2, -6 / 2.2, (acc + L2) / 2.2, -6 / 2.2, (acc + L2) / 2.2, tb2 / 2.2, acc / 2.2, -6 / 2.2, (acc + L2) / 2.2, tb2 / 2.2, acc / 2.2, ta / 2.2);
        if (a.t < -0.05 || b.t < -0.05) {
          const qa = I(a, 0.42, a.t + 0.07), qb = I(b, 0.42, b.t + 0.07), ra = I(a, a.db, 0), rb = I(b, b.db, 0);
          tri(bP, qa, qb, rb, ra); for (const q of [qa, qb, rb, qa, rb, ra]) bUV.push(q[0] / 2, q[2] / 2);
        }
        acc += L2;
      }
      const mk = (pos, uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
      // wind each face to look outwards / up: test the first triangle against the outward normal (-n) and up
      const fix = (g, want) => { const p = g.attributes.position; if (p.count < 3) return g; const A = new THREE.Vector3().fromBufferAttribute(p, 0), Bv = new THREE.Vector3().fromBufferAttribute(p, 1), Cv = new THREE.Vector3().fromBufferAttribute(p, 2); const nn = Bv.sub(A).cross(Cv.sub(A)); if (nn.dot(want) < 0) { const arr = p.array; for (let k = 0; k < p.count; k += 3) for (let c = 0; c < 3; c++) { const t = arr[3 * (k + 1) + c]; arr[3 * (k + 1) + c] = arr[3 * (k + 2) + c]; arr[3 * (k + 2) + c] = t; } const u = g.attributes.uv.array; for (let k = 0; k < p.count; k += 3) for (let c = 0; c < 2; c++) { const t = u[2 * (k + 1) + c]; u[2 * (k + 1) + c] = u[2 * (k + 2) + c]; u[2 * (k + 2) + c] = t; } g.computeVertexNormals(); } return g; };
      add('streetStone', fix(mk(wP, wUV), new THREE.Vector3(-WL[0].n[0], 0, WL[0].n[1])));
      if (bP.length) add('lawn', fix(mk(bP, bUV), new THREE.Vector3(0, 1, 0)));
    }
    // the coping and the clipped hedge on it, one length per half metre, each sloped from one end's height to the other's, so they
    // run down with the wall in one smooth line, not in steps (27 Nov round 11)
    const slopeBox = (a, b, l0, l1, ya0, ya1, yb0, yb1, key) => {
      const Q = (w, l, y) => new THREE.Vector3(w.p[0] + w.n[0] * l, y, -(w.p[1] + w.n[1] * l));
      const v = [Q(a, l0, ya0), Q(a, l1, ya0), Q(a, l1, ya1), Q(a, l0, ya1), Q(b, l0, yb0), Q(b, l1, yb0), Q(b, l1, yb1), Q(b, l0, yb1)];
      const F = [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]], c = v.reduce((m, q) => m.add(q), new THREE.Vector3()).multiplyScalar(1 / 8), pos = [];
      for (const f of F) for (const [i0, i1, i2] of [[f[0], f[1], f[2]], [f[0], f[2], f[3]]]) { const A = v[i0], Bv = v[i1], C = v[i2], n = new THREE.Vector3().subVectors(Bv, A).cross(new THREE.Vector3().subVectors(C, A)), mid = A.clone().add(Bv).add(C).multiplyScalar(1 / 3);
        (n.dot(mid.sub(c)) >= 0 ? [A, Bv, C] : [A, C, Bv]).forEach(q => pos.push(q.x, q.y, q.z)); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const uv = []; for (let k = 0; k < pos.length; k += 3) uv.push((pos[k] - pos[k + 2]) / 0.9, pos[k + 1] / 0.9); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); add(key, g); };
    for (let i = 0; i < WL.length - 1; i++) {
      const a = WL[i], b = WL[i + 1], e = edgeOf([a.p, b.p, 0]); if (e.len < 0.02) continue;
      const tA = Math.max(a.t, b.t);
      if (!a.gap) slopeBox(a, b, -0.05, 0.42, a.t - 0.02, a.t + 0.07, b.t - 0.02, b.t + 0.07, 'coping');
      // the hedge back to its old size where the wall is full height, and where the wall is lower it rises to the level of the
      // planted bank behind, so the street sees wall and hedge, not a strip of grass above the hedge (Charlie, 26 Nov round 9:
      // "make the hedge back to where it was before, same height as this verge"); none on the full-height stretch either side of
      // the residents' entrance, where it stood up as two big blocks ("get rid of these two big hedges")
      // the hedge twice as tall as it was, about 0.9 m over the coping (Charlie, 27 Nov round 11: "a slightly higher hedge on this
      // section... probably double the height of what it currently is"), still lower than the tall hedge by the steps
      const HH = 0.95, byGap = WL.slice(Math.max(0, i - 2), i + 4).some(w => w.gap), hTop = Math.max(tA + HH, 0.1), hD = tA < -0.05 ? 0.75 : 0.42;
      // (and none on the wall's first and last metre and a half: there it stood out past the wall's end as a block by the junction;
      // Charlie, 27 Nov round 12: "this bit is sticking out")
      if (!a.gap && !byGap && i >= 3 && i < WL.length - 4) slopeBox(a, b, 0.07, hD, a.t + 0.07, Math.max(a.t + HH, 0.1), b.t + 0.07, Math.max(b.t + HH, 0.1), 'hedge');
      // (no leafy hedge plants on the last metre or so at either end of the wall: there the clipped hedge ran on past the wall's end
      // and stood up off the pavement as a big block; Charlie, 27 Nov round 10: "what is that weird hedge sticking out into the road?")
      if (forest && !opts.context && !a.gap && !byGap && i % 2 === 0 && i >= 3 && i <= WL.length - 5) { const q = [a.p[0] + a.n[0] * 0.3, a.p[1] + a.n[1] * 0.3], [wx, wz] = B.toWorld(...q); forest.add(wx, wz, { h: Math.max(0.36, hTop - tA - 0.13), r: 0.26, kind: 'hedge', seed: 7000 + i * 31, y: y0 + tA + 0.2 }); }
    }
    // the residents' entrance itself: a flagged path from the opening to a glazed door with a canopy in the core's end wall, and
    // steps down to the pavement where the plot stands above it
    if (gapK > 0) {
      const G0 = line[gapK], G1 = line[gapK + 1], gm = [(G0[0] + G1[0]) / 2, (G0[1] + G1[1]) / 2], vm = gm[1], uDoor = P.CORE.u0;
      const pe = edgeOf([[gm[0] + Math.sign(uDoor - gm[0]) * (STEP_D + 0.1), vm], [uDoor - 0.05, vm], 0]);
      ebox(pe, 0, pe.len, -0.85, 0.85, -0.02, 0.035, 'coping');                                       // the path, in pale flags
      const de = edgeOf([[uDoor, 13.35], [uDoor, 12.35], 0]);                                         // the core's entrance door (a 2.74-3.74 on its street face)
      for (const [a1, b1, ya, yb] of [[-0.2, 0.0, 0, 2.55], [1.0, 1.2, 0, 2.55], [-0.2, 1.2, 2.33, 2.55]]) ebox(de, a1, b1, 0.0, 0.06, ya, yb, 'coping');   // stone surround
      // a slim, deep glass-and-bronze canopy with warm downlights, and low lights along the path (Charlie, 26 Nov round 8: "that
      // little cover looks rubbish... make it a bit more premium, maybe with lighting across the walkway")
      ebox(de, -0.6, 1.6, 0.0, 1.9, 2.66, 2.72, 'bronze'); ebox(de, -0.6, 1.6, 1.84, 1.9, 2.56, 2.76, 'bronze');
      ebox(de, -0.55, 1.55, 0.05, 1.82, 2.72, 2.74, 'balGlass');
      for (const [a1, b1] of [[-0.6, -0.54], [1.54, 1.6]]) ebox(de, a1, b1, 0.0, 1.9, 2.56, 2.66, 'bronze');
      for (const s1 of [0.0, 0.5, 1.0]) ebox(de, s1 - 0.07, s1 + 0.07, 0.85, 0.99, 2.645, 2.66, 'lampGlow');
      for (let s1 = 0.8; s1 < pe.len - 0.4; s1 += 1.8) for (const tq of [-1.0, 1.0]) { ebox(pe, s1 - 0.06, s1 + 0.06, tq - 0.06, tq + 0.06, 0.0, 0.62, 'bronze'); ebox(pe, s1 - 0.065, s1 + 0.065, tq - 0.065, tq + 0.065, 0.5, 0.58, 'lampGlow'); }
      const hg = y0 - groundAt(...B.toWorld(...gm));
      if (hg > 0.12) {                                                                                // steps down to the pavement
        const ns = Math.min(8, Math.ceil(hg / 0.17)), rz = hg / ns, ge = edgeOf([G0, G1, 0]);
        for (let q = 0; q < ns; q++) ebox(ge, 0.05, ge.len - 0.05, 0.3 * q, 0.3 * (q + 1) + 0.02, -hg - 0.05, -hg + rz * (q + 1), 'coping');   // up into the plot from the wall's face
        for (const sS of [0.0, ge.len - 0.05]) ebox(ge, sS, sS + 0.05, 0, ns * 0.3 + 0.02, -hg - 0.05, 0.02, 'streetStone');   // the cut's stone sides
      }
    }
    // the ramped walkway up the gap between the side block and Seaton House (from the pavement to the garden level)
    // (no ramp now: it came up through the garden as "a big lump of grey stuff" and its handrail read as "a grey beam that goes
    // through the windows at the back"; Charlie, 26 Nov round 8)
    const sp = opts.seatonPoly;
    if (sp && groundAt && opts.ramp) {
      const sb0 = phSide(0, S.T), sb1 = phSide(S.S, S.T);                                         // the side block's east face
      const w0 = toPlan(...sp[3]), w1 = toPlan(...sp[0]);                                      // Seaton's back wall (south, north end)
      const near = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy); return [a[0] + dx * t, a[1] + dy * t]; };
      const m0 = sb0.map((c, k) => (c + near(sb0, w0, w1)[k]) / 2), m1 = sb1.map((c, k) => (c + near(sb1, w0, w1)[k]) / 2);
      const dir = [m1[0] - m0[0], m1[1] - m0[1]], dl = Math.hypot(...dir), du = [dir[0] / dl, dir[1] / dl];
      const A0 = [m0[0] - du[0] * 2.2, m0[1] - du[1] * 2.2], A1 = [m1[0] + du[0] * 1.2, m1[1] + du[1] * 1.2];
      const gy = groundAt(...B.toWorld(...A0)) - y0 + 0.05, n = 14, nrm = [-du[1], du[0]];
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n, ya = gy + (0.04 - gy) * t0, yb = gy + (0.04 - gy) * t1;
        const pa = [A0[0] + (A1[0] - A0[0]) * t0, A0[1] + (A1[1] - A0[1]) * t0], pb = [A0[0] + (A1[0] - A0[0]) * t1, A0[1] + (A1[1] - A0[1]) * t1];
        const e = edgeOf([pa, pb, 0]);
        ebox(e, -0.01, e.len + 0.01, -0.78, 0.78, Math.min(ya, yb) - 1.5, (ya + yb) / 2, 'path');   // the ramp, a person and a bit wide (the plans' gap)
        for (const sd of [-0.7, 0.7]) {
          ebox(e, 0, 0.05, sd - 0.025, sd + 0.025, (ya + yb) / 2, (ya + yb) / 2 + 1.0, 'steel');
          ebox(e, -0.01, e.len + 0.01, sd - 0.03, sd + 0.03, (ya + yb) / 2 + 0.95, (ya + yb) / 2 + 1.0, 'steel');
          ebox(e, -0.01, e.len + 0.01, sd - 0.02, sd + 0.02, (ya + yb) / 2 + 0.45, (ya + yb) / 2 + 0.48, 'steel');
        }
      }
    }
    // the residents' garden: paved in sandstone flags right across to Seaton House's back wall, a lawn in the middle
    const sw = sp ? sp.map(q => toPlan(...q)) : null;
    // the garden now runs flat right to the school's wall at its south end and up to the courtyard path's railing (Charlie, 26 Nov
    // round 9: "this should be flat here, a path going up that rail, not this big lump of mound"); world.js cuts the ground there
    const GS = { UA: 27.6, UB: 29.95, VC: 22.0, VF: 30.5 };   // UB: the school's wall (moved up, main.js)
    const court = [[P.CORE.u1, D], [GS.UB, D], [GS.UB, GS.VC], [GS.UA, GS.VC], ...(sw ? [[sw[3][0] - 0.2, sw[3][1] - 0.25], isect([sw[3][0], sw[3][1] - 0.25], [sw[0][0] - sw[3][0], sw[0][1] - sw[3][1]], phSide(S.S + GAL + 0.3, 0), ey)] : [[17.6, 23.4], [8.1, 25.3]]), phSide(S.S + GAL + 0.3, S.T + 0.4), phSide(S.S + GAL + 0.3, 0)];
    // grass right across as the base now, with flagged paths through it (360 drafts, round 1: "grass everywhere as the base")
    { const [side, top] = splitBy(slab(court), (nv) => nv.y > 0.7); add('lawn', top); add('wallStone', side); }
    group.userData.courtPlan = court;
    // the strip between the courtyard path's railing wall and the school is level with the garden now, right to the street end, with
    // a plain brick wall there up to the pavement; the raised grass bank and its stepped wall and rail across are gone (Charlie, 27
    // Nov round 11: "get rid of this raised thing here and have a wall all the way down to the edge"); world.js cuts the ground
    if (groundAt) {
      const rawAt = (u, v) => groundAtRaw(...B.toWorld(u, v)) - y0;
      { const Q = [[GS.UA - 0.2, GS.VC - 0.05], [GS.UB + 0.4, GS.VC - 0.05], [GS.UB + 0.4, GS.VF], [GS.UA - 0.2, GS.VF]];
        const [side, top] = splitBy(slab(Q), (nv) => nv.y > 0.7); add('lawn', top); void side; }
      { let top = 0.3; for (let u = GS.UA - 0.2; u <= GS.UB + 0.4; u += 0.25) top = Math.max(top, rawAt(u, GS.VF + 0.6) + 0.12);   // one level top, no steps
        add('brick', box(GS.UA - 0.2, GS.VF, GS.UB + 0.4, GS.VF + 0.3, -0.3, top)); add('coping', box(GS.UA - 0.2, GS.VF - 0.04, GS.UB + 0.4, GS.VF + 0.34, top, top + 0.07)); }
    }
  }
  // ---- residents' garden (Charlie, 19 Nov video: "paved with planters and stuff, like the Charter House one, not just open grey
  // paving with trees"). The garden proper runs between the side block's walkway and Seaton House's back wall (u 9.6-16.4,
  // v 14.6-24): Charter House courtyard pavers, a smaller lawn edged with flowers, a raised brick planter with a stone coping and
  // a multi-stem birch along Seaton House's wall, oak planters full of flowers under the walkways, a picnic table, benches
  // 360 drafts, round 1 (Charlie): "grass everywhere as the base, real paved paths through it, seats, walkable places". The whole
  // garden is lawn; pale flagged paths run under the main block's walkway past every front door, down the middle of the garden
  // from the ramp end to the courtyard path from Wellington Street, and across between them; benches line the middle path, and
  // the picnic table and the raised planter have their own places off it
  {
    const CP = group.userData.courtPlan || null;
    const inC = (u, v) => { if (!CP) return true; let c = false; for (let i = 0, j = CP.length - 1; i < CP.length; j = i++) if ((CP[i][1] > v) !== (CP[j][1] > v) && u < (CP[j][0] - CP[i][0]) * (v - CP[i][1]) / (CP[j][1] - CP[i][1]) + CP[i][0]) c = !c; return c; };
    const pathU = (u0, u1, v0, v1, uAll = -1) => { for (let u = u0; u < u1 - 1e-6; u += 0.5) { const ub = Math.min(u1, u + 0.5); if (ub <= uAll + 1e-6 || inC((u + ub) / 2, (v0 + v1) / 2)) add('path', box(u, v0, ub, v1, -0.03, 0.035)); } };
    const pathV = (u0, u1, v0, v1) => { for (let v = v0; v < v1 - 1e-6; v += 0.5) { const vb = Math.min(v1, v + 0.5); if (inC((u0 + u1) / 2, (v + vb) / 2)) add('path', box(u0, v, u1, vb, -0.03, 0.035)); } };
    // past the front doors: paved right out to the oak planters, which make the low wall between the entrances and the garden
    // (Charlie, 26 Nov round 8: "a path to separate these front doors... a little wall separating off the garden from the
    // entrances"; "this path needs to be flush in line with the wall... this is all a paved walkway, not grass")
    pathU(P.CORE.u1 + 0.1, P.UW + 2.5, D + 0.1, D + GAL + 0.42, P.CORE.u1 + 0.6);   // (its first flag by the core sits just outside the lawn's outline: kept)
    // and the same past the side block's front doors, under its walkway and out past the columns: flags, not grass (Charlie, 26 Nov
    // round 9: "why is it grass outside the front doors? Should be paved outside these front doors")
    { const Q = [phSide(S.S - 0.05, -0.3), phSide(S.S + GAL + 0.42, -0.3), phSide(S.S + GAL + 0.42, S.T + 0.35), phSide(S.S - 0.05, S.T + 0.35)];
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(Q.map(([u, v]) => V2(u, v))), { depth: 0.065, bevelEnabled: false, curveSegments: 1 }); g.rotateX(-Math.PI / 2); g.translate(0, -0.03, 0); add('path', g); }
    // and between the two, by the core's corner: flags, not a pit down to the bare ground (Charlie, 27 Nov round 11 video, the garden
    // by the column at the side block's front doors)
    { const e1 = phSide(S.S + GAL + 0.42, -0.28), e0 = phSide(S.S - 0.05, -0.28);
      const Q = [[P.CORE.u1, D + GAL + 0.40], [e1[0], D + GAL + 0.40], e1, e0];
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(Q.map(([u, v]) => V2(u, v))), { depth: 0.065, bevelEnabled: false, curveSegments: 1 }); g.rotateX(-Math.PI / 2); g.translate(0, -0.03, 0); add('path', g); }
    pathU(2.0, P.UW + 2.5, 17.4, 19.0);                                 // down the middle
    // across, through the gaps in the planters, right up to each planter's end, so no strip of grass shows beside them (Charlie, 27
    // Nov round 11: "a gap in the pavement here... flush around this edge, in this colour")
    pathV(22.6, 24.0, D + GAL - 0.05, 17.4); pathV(6.3, 8.6, D + GAL - 0.05, 17.4);
    // (no picnic table and no path to it: open lawn there; Charlie, 27 Nov round 11: "get rid of just this whole little bit with the
    // picnic table... sub it as open grass instead")
    // a proper park bench (Charlie, 26 Nov: "these benches look crap"): five spaced timber seat slats, three back slats leaning
    // back, on two black steel end frames with arms, 1.8 m long, its back to the path's far side
    const seat = (u0, v0, along = true) => {
      const u1 = u0 + 1.8, D2 = 0.5, bk = along ? 1 : -1, vb = along ? v0 + D2 : v0, vf = along ? v0 : v0 + D2;   // vb: the back edge, vf: the front
      const V = (t) => vf + (vb - vf) * t;   // t 0 front .. 1 back
      for (let k = 0; k < 5; k++) { const t0 = 0.04 + k * 0.17, t1 = t0 + 0.14; add('oak', box(u0, Math.min(V(t0), V(t1)), u1, Math.max(V(t0), V(t1)), 0.42, 0.455)); }
      for (let k = 0; k < 3; k++) { const t = 0.9 + k * 0.05, y0 = 0.53 + k * 0.12; add('oak', box(u0, Math.min(V(t), V(t + 0.07)), u1, Math.max(V(t), V(t + 0.07)), y0, y0 + 0.085)); }
      for (const ul of [u0 + 0.1, u1 - 0.14]) {
        add('steel', box(ul, Math.min(V(0.05), V(0.13)), ul + 0.04, Math.max(V(0.05), V(0.13)), 0, 0.42));        // front leg
        add('steel', box(ul, Math.min(V(0.85), V(0.95)), ul + 0.04, Math.max(V(0.85), V(0.95)), 0, 0.92));       // back leg and back support
        add('steel', box(ul, Math.min(V(0.02), V(0.97)), ul + 0.04, Math.max(V(0.02), V(0.97)), 0.38, 0.42));    // seat rail
        add('steel', box(ul - 0.01, Math.min(V(0.0), V(0.9)), ul + 0.05, Math.max(V(0.0), V(0.9)), 0.64, 0.67)); // arm
        add('steel', box(ul, Math.min(V(0.04), V(0.1)), ul + 0.04, Math.max(V(0.04), V(0.1)), 0.42, 0.66));      // arm post
      }
    };
    // benches in facing pairs across the middle path, starting further along it, not right by the near end (Charlie, 27 Nov round 11:
    // "get rid of this bench right here and move it... and have a bench here opposite... the benches start from here, not this close")
    for (const u0 of [20.2, 24.0]) { seat(u0, 19.15, true); seat(u0, 16.8, false); }
    // oak planters under the walkways (as before) and a raised brick planter with a stone coping along Seaton House's wall
    const OAK = [[8.6, D + GAL + 0.4, 22.6, D + GAL + 1.3], [24.0, D + GAL + 0.4, 29.6, D + GAL + 1.3]];
    for (const [a, b, c, d] of OAK) { add('oak', box(a, b, c, d, 0, 0.45)); add('soil', box(a + 0.08, b + 0.08, c - 0.08, d - 0.08, 0.45, 0.47)); }
    const RB = [13.8, 20.5, 19.8, 21.5], RH = 0.5;   // off the middle path now, behind the benches
    add('band', box(RB[0], RB[1], RB[2], RB[3], 0, RH));
    for (const [a, b, c, d] of [[RB[0] - 0.05, RB[1] - 0.05, RB[2] + 0.05, RB[1] + 0.12], [RB[0] - 0.05, RB[3] - 0.12, RB[2] + 0.05, RB[3] + 0.05], [RB[0] - 0.05, RB[1] + 0.12, RB[0] + 0.12, RB[3] - 0.12], [RB[2] - 0.12, RB[1] + 0.12, RB[2] + 0.05, RB[3] - 0.12]]) add('sill', box(a, b, c, d, RH, RH + 0.06));
    add('soil', box(RB[0] + 0.12, RB[1] + 0.12, RB[2] - 0.12, RB[3] - 0.12, RH - 0.04, RH - 0.01));
    // dark steel pots with clipped bay balls either side of the picnic table and at the lawn corners
    const potsG = [[10.3, 16.6], [14.9, 15.9]];
    for (const [u, v] of potsG) add('pot', box(u - 0.22, v - 0.22, u + 0.22, v + 0.22, 0, 0.5));
    if (!opts.context) {   // flowers: in every planter, round the lawn and in the pots (the Charter House flora)
      floraMaterials(M, M.brick?.clippingPlanes);
      const FLR = makeFlora((k, g) => add(k, g), 4711);
      const bedUV = (u0, v0, u1, v1, y, dens) => FLR.bed(u0, -v1, u1, -v0, y, dens);
      for (const [a, b, c, d] of OAK) bedUV(a + 0.1, b + 0.1, c - 0.1, d - 0.1, 0.47, 0.8);
      bedUV(RB[0] + 0.14, RB[1] + 0.14, RB[2] - 0.14, RB[3] - 0.14, RH - 0.01, 1.0);
      const RR = FLR.R;
      for (const [u, v] of potsG) FLR.clump(u, 0.5, -v, 0.17, 9);
    }
    if (forest) {
      // multi-stem birches (the CGIs), not big round trees: one in the raised planter, one by the side walkway, one in the strip
      // by the main block's east end
      // (the birch in the middle of the lawn is gone: "get rid of that big tree that's blocking out a lot of the apartments")
      const trees = [[16.8, 21.0, 6.8, 'birch', RH], [26.6, D + 3.2, 5.8, 'birch', 0.05]];
      trees.forEach(([u, v, h, kind, ty], k) => { const [x, z] = B.toWorld(u, v); forest.add(x, z, { h, r: 1.7, kind, seed: 5100 + k, y: y0 + ty }); });
      let sd = 77; const rr = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
      if (!opts.context) {
        // kept inside the oak boxes and low, so the clipped hedge sits in line with the box, not behind it over the walkway (Charlie,
        // 26 Nov round 8: "these hedges going through the building over the walkway... a little bit lower, in line with this box")
        // the clipped hedge right along both oak planters, end to end, with no gaps (Charlie, 27 Nov round 11: "this hedge just go all
        // the way across to the end"); the flowers stay along its front
        { let k = 0; for (const bed of OAK) for (let u = bed[0] + 0.3; u <= bed[2] - 0.29; u += 0.42) { const v = (bed[1] + bed[3]) / 2; const [x, z] = B.toWorld(u, v); forest.add(x, z, { h: 0.5, r: 0.28, kind: 'shrub', seed: 5300 + k++, y: y0 + 0.47 }); } }
        for (let k = 0; k < 10; k++) { const u = RB[0] + 0.4 + rr() * (RB[2] - RB[0] - 0.8), v = RB[1] + 0.3 + rr() * 0.4; const [x, z] = B.toWorld(u, v); forest.add(x, z, { h: 0.7, r: 0.35, kind: rr() < 0.5 ? 'grass' : 'shrub', seed: 5500 + k, y: y0 + RH }); }
        for (const [u, py, v] of pots) { const [x, z] = B.toWorld(u, v); forest.add(x, z, { h: 0.75, r: 0.32, kind: 'shrub', seed: 5700 + Math.round(u * 13 + py * 7), y: y0 + py, cut: py > 1 }); }
      }
    }
  }
  // ---- assemble
  const mats = {
    brick: M.brick || M.cBrick, band: M.brick2 || M.cBrickOld, zinc: M.timberBlack || new THREE.MeshStandardMaterial({ color: '#2d3033', roughness: 0.5, metalness: 0.4 }),
    zincWall: new THREE.MeshStandardMaterial({ color: '#34383c', roughness: 0.42, metalness: 0.55, clippingPlanes: M.brick?.clippingPlanes }),
    zincRoof: new THREE.MeshStandardMaterial({ color: '#3a3e42', roughness: 0.38, metalness: 0.6, side: THREE.DoubleSide }),
    frame: new THREE.MeshStandardMaterial({ color: '#25282b', roughness: 0.45, metalness: 0.3, clippingPlanes: M.brick?.clippingPlanes }),
    glass: M.glass, sill: M.stone, door: new THREE.MeshStandardMaterial({ color: '#1e2124', roughness: 0.5, clippingPlanes: M.brick?.clippingPlanes }),   // the Charter House glass: reflections of the street, see-through head-on (Charlie, 19 Nov: shiny like Charter House)
    room: new THREE.MeshStandardMaterial({ color: '#2a2622', emissive: new THREE.Color('#ffcf98'), emissiveIntensity: 0.0, roughness: 1, clippingPlanes: M.brick?.clippingPlanes }),
    steel: new THREE.MeshStandardMaterial({ color: '#1f2225', roughness: 0.42, metalness: 0.6, clippingPlanes: M.brick?.clippingPlanes }),
    deck: new THREE.MeshStandardMaterial({ color: '#55595d', roughness: 0.8, metalness: 0.2, clippingPlanes: M.brick?.clippingPlanes }),
    balGlass: M.balGlass, bronze: new THREE.MeshStandardMaterial({ color: '#5e4a33', roughness: 0.35, metalness: 0.8 }), lampGlow: new THREE.MeshStandardMaterial({ color: '#fff3d6', emissive: '#ffd49a', emissiveIntensity: 2.2, roughness: 0.4 }), roof: new THREE.MeshStandardMaterial({ color: '#4a4c4f', roughness: 0.9, clippingPlanes: M.brick?.clippingPlanes }), lawn: M.grass, path: (() => { const m = M.paving.clone(); m.color = new THREE.Color('#cfc6b6'); m.roughness = 1; return m; })(), planter: new THREE.MeshStandardMaterial({ color: '#2b2e31', roughness: 0.55, metalness: 0.4 }),
    plasterIn: new THREE.MeshStandardMaterial({ color: '#ebe7e1', roughness: 0.92, clippingPlanes: M.brick?.clippingPlanes }),
    slate: M.slate || M.cSlate, lead: new THREE.MeshStandardMaterial({ color: '#3c4043', roughness: 0.55, metalness: 0.35, clippingPlanes: M.brick?.clippingPlanes }),
    sash: new THREE.MeshStandardMaterial({ color: '#f2f1ec', roughness: 0.45, clippingPlanes: M.brick?.clippingPlanes }),
    alu: new THREE.MeshStandardMaterial({ color: '#2a2d30', roughness: 0.4, metalness: 0.5, clippingPlanes: M.brick?.clippingPlanes }), soldier: M.brick || M.cBrick,
    wallStone: (() => { const T = (n, o) => tex((opts.base || 'assets/') + 'tex/' + n, o); return new THREE.MeshStandardMaterial({ map: T('sandstone_w.jpg'), normalMap: T('sandstone_normal.jpg', { srgb: false }), normalScale: new THREE.Vector2(1.3, 1.3), roughness: 0.92, color: new THREE.Color(0.62, 0.64, 0.7), clippingPlanes: M.brick?.clippingPlanes }); })(),   // the retained stone boundary wall: weathered coursed sandstone
    soil: new THREE.MeshStandardMaterial({ color: '#3b2c22', roughness: 1 }), oak: new THREE.MeshStandardMaterial({ color: '#a5774a', roughness: 0.6 }),
    door0: new THREE.MeshStandardMaterial({ color: '#26364a', roughness: 0.42, clippingPlanes: M.brick?.clippingPlanes }), door1: new THREE.MeshStandardMaterial({ color: '#4c5b4d', roughness: 0.45, clippingPlanes: M.brick?.clippingPlanes }),
    door2: new THREE.MeshStandardMaterial({ color: '#5a272c', roughness: 0.42, clippingPlanes: M.brick?.clippingPlanes }), door3: new THREE.MeshStandardMaterial({ color: '#1f3a2e', roughness: 0.42, clippingPlanes: M.brick?.clippingPlanes }),
    brass: new THREE.MeshStandardMaterial({ color: '#c9a24f', roughness: 0.3, metalness: 1, clippingPlanes: M.brick?.clippingPlanes }),
    mat: new THREE.MeshStandardMaterial({ color: '#9a7d55', roughness: 1, clippingPlanes: M.brick?.clippingPlanes }), matEdge: new THREE.MeshStandardMaterial({ color: '#222324', roughness: 0.9, clippingPlanes: M.brick?.clippingPlanes }),
    doorFrame: new THREE.MeshStandardMaterial({ color: '#eeebe4', roughness: 0.5, clippingPlanes: M.brick?.clippingPlanes }),
    doorIn: new THREE.MeshStandardMaterial({ color: '#f2efe9', roughness: 0.55, clippingPlanes: M.brick?.clippingPlanes }),   // the front doors' inside face
    pot: new THREE.MeshStandardMaterial({ color: '#3a3d40', roughness: 0.6, metalness: 0.2, clippingPlanes: M.brick?.clippingPlanes }),
    streetStone: (() => { const T = (n, o) => tex((opts.base || 'assets/') + 'tex/' + n, o); return new THREE.MeshStandardMaterial({ map: T('sandstone_w.jpg'), color: '#fff8ec', roughness: 0.92, clippingPlanes: M.brick?.clippingPlanes }); })(),
    hedge: new THREE.MeshStandardMaterial({ color: '#3e5a2c', roughness: 0.95 }),
    garden: M.pavers || M.paving,
    coping: new THREE.MeshStandardMaterial({ color: '#9a9a96', roughness: 0.85 }),
  };
  for (const k of Object.keys(G)) if (k.startsWith('fl') && M[k]) mats[k] = M[k];   // the flower materials (floraMaterials)
  const meshes = {};
  for (const [k, list] of Object.entries(G)) {
    // every box gets the same UVs; the facade walls already carry brick-scaled ones, so map the plain boxes per face
    if (k === 'soldier') for (const gg of list) {   // bricks on end: the course pattern turned through 90°
      const p = gg.attributes.position, uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) { uv[2 * i] = p.getY(i) / 3.15; uv[2 * i + 1] = (p.getX(i) + p.getZ(i)) / 3.15; }
      gg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    for (const gg of list) if (!gg.userData.brickUV && (k === 'brick' || k === 'band')) {
      gg.computeVertexNormals(); const p = gg.attributes.position, nn = gg.attributes.normal, uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) { const ax = Math.abs(nn.getX(i)), ay = Math.abs(nn.getY(i)); uv[2 * i] = (ay > 0.7 ? p.getX(i) : ax > 0.7 ? p.getZ(i) : p.getX(i)) / 3.15; uv[2 * i + 1] = (ay > 0.7 ? p.getZ(i) : p.getY(i)) / 3.15; }
      gg.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    let g = mergeGeometries(list, false); if (!g) continue;
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (k === 'garden') { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 4, p.getZ(i) / 4); }
    if (k === 'roof') { const [top, under] = splitBy(g, (nv) => nv.y < -0.7); g = top; (G.soffit ||= []).push(under); }
    const m = new THREE.Mesh(g, mats[k] || M.stone); m.castShadow = !['glass', 'balGlass', 'room', 'lawn', 'path', 'garden'].includes(k); m.receiveShadow = true; m.name = 'ph_' + k;
    group.add(m); meshes[k] = m;
  }
  // per-apartment rooms behind the glass
  // behind the glass: slices of the 21 Living Print House CGIs
  const roomTex = new THREE.TextureLoader().load((opts.base || 'assets/') + 'tex/room_atlas_ph.jpg'); roomTex.colorSpace = THREE.SRGBColorSpace;
  const unitRooms = new Map();
  if (opts.context) {   // a backdrop copy (Charter House edition): one draw call for every room
    const mat = roomMaterial(roomTex); mat.side = THREE.DoubleSide; mat.uniforms.uBright.value = 0.1;
    const mesh = new THREE.Mesh(mergeGeometries(Object.values(roomGeo).flat(), false), mat); mesh.name = 'rooms_ph'; mesh.renderOrder = 1; mesh.userData.bright = 0.85; group.add(mesh);
  } else for (const [plot, list] of Object.entries(roomGeo)) {
    const mat = roomMaterial(roomTex); mat.side = THREE.DoubleSide;
    const mesh = new THREE.Mesh(mergeGeometries(list, false), mat); mesh.name = 'rooms_' + plot; mesh.renderOrder = 1; mesh.userData.bright = 0.85; mat.uniforms.uBright.value = 0.2; group.add(mesh); unitRooms.set(+plot, mesh);
  }
  // floor slabs + party walls between apartments (seen when a floor is cut open)
  {
    const slab = [], walls = [];
    const inset = (E, d) => { const off = E.map(e => [e.p0[0] - e.n[0] * d, e.p0[1] - e.n[1] * d]); return E.map((e, i) => { const j = (i + E.length - 1) % E.length; return isect(off[j], E[j].d, off[i], e.d); }); };
    const polySlab = (Q, ya, yb) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(Q.map(([u, v]) => V2(u, v))), { depth: yb - ya, bevelEnabled: false, curveSegments: 1 }); g.rotateX(-Math.PI / 2); g.translate(0, ya, 0); return g; };
    const QM = inset(MAINE, 0.36), QS = inset(SIDEE, 0.36);
    const cutTop = (g, y) => {   // under the mansard: follow the sloping ceiling, stop at the flat one
      g.computeBoundingBox(); const { min: q0, max: q1 } = g.boundingBox;
      const h = new THREE.BoxGeometry(q1.x - q0.x, q1.y - q0.y, q1.z - q0.z, Math.max(1, Math.ceil((q1.x - q0.x) / 0.12)), 1, Math.max(1, Math.ceil((q1.z - q0.z) / 0.12)));
      h.translate((q0.x + q1.x) / 2, (q0.y + q1.y) / 2, (q0.z + q1.z) / 2);
      const p = h.attributes.position; for (let k = 0; k < p.count; k++) { const lim = phTopY(p.getX(k), -p.getZ(k)) + 0.03; if (p.getY(k) > lim) p.setY(k, Math.max(lim, y + 0.1)); }
      h.computeVertexNormals(); return h;
    };
    const cutTopS = (a0, b0, a1, b1, ya, yb) => {   // a side-block wall under the mansard, subdivided along its own axes
      const h = new THREE.BoxGeometry(Math.max(0.01, a1 - a0), yb - ya, Math.max(0.01, b1 - b0), Math.max(1, Math.ceil((a1 - a0) / 0.12)), 1, Math.max(1, Math.ceil((b1 - b0) / 0.12)));
      h.translate((a0 + a1) / 2, (ya + yb) / 2, -(b0 + b1) / 2); h.applyMatrix4(SIDEM);
      const p = h.attributes.position; for (let k = 0; k < p.count; k++) { const lim = phTopY(p.getX(k), -p.getZ(k)) + 0.03; if (p.getY(k) > lim) p.setY(k, Math.max(lim, ya + 0.1)); }
      h.computeVertexNormals(); return h;
    };
    for (let f = 0; f < NF; f++) {
      const y = f * FH;
      slab.push(polySlab(QM, y - 0.25, y + 0.02), polySlab(QS, y - 0.25, y + 0.02));
      const list = [];
      // up into the slab over them (its underside is 0.25 m below the next floor), and on the top floor up to the flat ceiling and the
      // slope: they stopped 50 mm short of the slab and 135 mm short of the top-floor ceiling, a dark gap along the top of every party
      // wall (Charlie, 3 Dec round 17: "check for these gaps at top of walls")
      const yw = f === NF - 1 ? PH_ROOF.CEIL + 0.03 : y + FH - 0.23;
      for (const u of P.PW) list.push(box(u - 0.06, u < P.US ? P.C1 + 0.36 : 0.36, u + 0.06, D - 0.36, y, yw));      // main block party walls
      const pw = sbox(0.36, S.PW - 0.06, S.S - 0.36, S.PW + 0.06, y, yw);                                            // between the two 1As
      for (const g of list) walls.push(f === NF - 1 ? cutTop(g, y) : g);
      // the side block is turned: cutting its wall by its world-axis bounding box made a slab about 2.6 m thick on the top
      // floor, standing across the Plot 33 and 34 bedrooms (2 Dec). Cut it in its own frame instead.
      walls.push(f === NF - 1 ? cutTopS(0.36, S.PW - 0.06, S.S - 0.36, S.PW + 0.06, y, yw) : pw);   // cut under the mansard too: on the top floor it stood up through the slates by Fletcher Street as a pale stub (Charlie, 26 Nov round 9: "these bits are sticking out")
    }
    const sg = mergeGeometries(slab.map(g => g.index ? g.toNonIndexed() : g), false);
    { const p = sg.attributes.position, uv = sg.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 1.6, p.getZ(i) / 1.6); }   // oak boards at a real scale
    const [sTop, sUnder] = splitBy(sg, (nv) => nv.y < -0.7);
    const sm = new THREE.Mesh(sTop, M.timber || M.plaster || M.stone); sm.receiveShadow = true; sm.name = 'ph_slabs'; group.add(sm);
    { // plaster ceilings: the undersides of the slabs and of the roof deck
      const sf = mergeGeometries([...(G.soffit || []), sUnder].map(x => { if (!x.attributes.uv) x.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2)); if (!x.attributes.normal) x.computeVertexNormals(); return x; }), false);
      if (sf) { const so = new THREE.Mesh(sf, mats.plasterIn); so.receiveShadow = true; so.name = 'ph_soffit'; group.add(so); }
    }
    const wm = new THREE.Mesh(mergeGeometries(walls.map(g => g.index ? g.toNonIndexed() : g), false), M.plaster || M.stone); wm.castShadow = false; wm.receiveShadow = true; wm.name = 'ph_party'; group.add(wm);
  }
  // picking volumes (the side block's in its own turned frame)
  const pick = new THREE.Group(); pick.name = 'pick'; const invis = new THREE.MeshBasicMaterial({ visible: false });
  const unitHit = new Map(), floorHit = [];
  for (const u of PH_UNITS) {
    const y = u.floor * FH, g = u.fpS ? sbox(u.fpS[0] - 0.4, u.fpS[1], u.fpS[2] + 0.4, u.fpS[3], y + 0.05, y + FH - 0.05) : box(u.fp[0] - 0.4, u.fp[1] - 0.4, u.fp[2] + 0.4, u.fp[3] + 0.4, y + 0.05, y + FH - 0.05);
    const m = new THREE.Mesh(g, invis); m.userData.plot = u.plot; m.userData.floor = u.floor; pick.add(m); unitHit.set(u.plot, m);
  }
  for (let f = 0; f < NF; f++) { const y = f * FH; const a = new THREE.Mesh(box(-0.4, -0.4, P.UW + 2.4, D + GAL + 0.3, y, y + FH), invis); const b = new THREE.Mesh(sbox(-0.4, -0.2, S.S + GAL + 0.3, S.T + 0.4, y, y + FH), invis); a.userData.floor = b.userData.floor = f; pick.add(a, b); floorHit.push([a, b]); }
  group.add(pick);
  group.updateMatrixWorld(true);
  const W2 = (lp) => lp.clone().applyMatrix4(group.matrixWorld);
  for (const w of windows) { w.pos = W2(w.local); const nl = new THREE.Vector3(w.n[0], 0, -w.n[1]).applyQuaternion(group.quaternion); w.normal = nl; }
  // warm bulbs (they glow in the evening): a wall light beside every front door on the walkways, and festoon strings
  // criss-crossing the garden from the ground-floor walkway to the back of Seaton House
  const bulbs = [];
  for (const [e, list] of ops) for (const o of list) if (o.kind === 'door' && o.floor > 0) { const s = (o.a + o.b) / 2 + 0.78, q = [e.p0[0] + e.d[0] * s + e.n[0] * 0.14, e.p0[1] + e.d[1] * s + e.n[1] * 0.14]; bulbs.push(W2(new THREE.Vector3(q[0], o.floor * FH + 2.3, -q[1]))); }
  const string = (a, b, sag) => { const n = Math.max(2, Math.round(a.distanceTo(b) / 0.75)); for (let i = 0; i <= n; i++) { const t = i / n, q = a.clone().lerp(b, t); q.y -= sag * 4 * t * (1 - t); bulbs.push(W2(q)); } };
  const hy = FH + 2.7;
  // the garden strings are gone (Charlie, 26 Nov round 9: "is it like a cable or something? Get rid of them")
  void string; void hy;
  // building outline (world) for the floor glow: the main block, the core and the side block as one polygon in plan
  const outlinePlan = [...MAINE.slice(0, 10).map(e => e.p0), MAINE[10].p0, [P.CORE.u1, D], phSide(S.S, 0), phSide(S.S, S.T), phSide(0, S.T), phSide(0, 0), ...(REC ? [COREE[0].p0, COREE[1].p0] : [COREE[0].p0, COREE[1].p0, COREE[2].p0])].map(([u, v]) => [u, v]);
  const outlineWorld = outlinePlan.map(([u, v]) => B.toWorld(u, v));
  return { group, meshes, windows, unitRooms, unitHit, floorHit, pick, y0, FH, NF, outlinePlan, outlineWorld, bulbs, toWorld: B.toWorld, local: (u, y, v) => W2(new THREE.Vector3(u, y, -v)), units: PH_UNITS };
}

// Seaton House, 61 Wellington Street: the retained Victorian frontage (Brik Studios' new HQ, the Print House offices), on its
// OpenStreetMap footprint less the rear annex, with the CGI's street elevation: five big multi-pane windows on each floor, stone
// sills and heads, a raised parapet with THE PRINT HOUSE centred on it, the gabled entrance bay with three arched windows.
// Charlie, 18 Nov: two pitched roofs behind a square parapet (it reads flat from the road), larger windows, the logo in the
// middle, and the offices' proper entrance on the Fletcher Street end with a paved forecourt.
export function buildSeatonHouse(M, poly, groundAt, opts = {}) {
  const group = new THREE.Group(); group.name = 'seaton';
  const n = poly.length; let cx = 0, cz = 0; for (const [x, z] of poly) { cx += x; cz += z; } cx /= n; cz /= n;
  // the street frontage: the longest edge facing east-ish (Wellington Street)
  let best = null;
  for (let i = 0; i < n; i++) {
    const A = poly[i], Bp = poly[(i + 1) % n], dx = Bp[0] - A[0], dz = Bp[1] - A[1], L = Math.hypot(dx, dz);
    let nx = dz / L, nz = -dx / L; const mx = (A[0] + Bp[0]) / 2, mz = (A[1] + Bp[1]) / 2;
    if ((mx - cx) * nx + (mz - cz) * nz < 0) { nx = -nx; nz = -nz; }
    const score = L * Math.max(0, nx * 0.96 + nz * 0.28);
    if (!best || score > best.score) best = { A, B: Bp, L, nx, nz, score };
  }
  // run the facade from its north end (lower z) to its south end, where the gabled entrance bay is
  let { A: F0, B: F1 } = best; if (F0[1] > F1[1]) [F0, F1] = [F1, F0];
  const L = best.L, dx = (F1[0] - F0[0]) / L, dz = (F1[1] - F0[1]) / L, nx = best.nx, nz = best.nz;
  let depth = 0; for (const [x, z] of poly) depth = Math.max(depth, -((x - F0[0]) * nx + (z - F0[1]) * nz));
  let gMin = 1e9; for (const [x, z] of poly) gMin = Math.min(gMin, groundAt(x, z));
  let gF = Math.min(groundAt(...F0), groundAt(...F1));
  // the ground floor sits level along the whole front, high enough that every ground-floor sill is 0.35 m clear of the
  // pavement where Wellington Street is highest, so the ground-floor windows are full height, the same as the first floor's,
  // and the plinth shows more where the street falls away (Charlie, 26 Nov: "you've squished all the ground floor windows...
  // all these windows need shifting up")
  { const ST0 = opts.street || null; if (ST0) { const MAIN0 = Math.min(18.2, best.L - 6.2); let mx = -1e9;
      for (let sv = 0; sv <= MAIN0 + 1e-6; sv += 0.25) { const qx = F0[0] + dx * sv + nx * 0.4, qz = F0[1] + dz * sv + nz * 0.4, o = Math.max(1.0, Math.min(4.5, 0.4 + ST0.d(qx, qz) - ST0.hw - 0.05));
        mx = Math.max(mx, groundAt(F0[0] + dx * sv + nx * (o + 0.05), F0[1] + dz * sv + nz * (o + 0.05)) + 0.105 + 0.02 * (o - 0.38)); }
      gF = Math.max(gF, mx + 0.35 - 0.8); } }
  const H = 9.6, top = gF + H, base = gMin - 1.2, EV = H - 1.0;   // EV: the eaves inside the parapet
  const G = {}; const add = (k, g) => (G[k] ||= []).push(g.index ? g.toNonIndexed() : g);
  const keep = [poly.map(([x, z]) => [x, z])];   // areas the street furniture keeps out of
  // a box in the frontage frame: s along the frontage from the north end, y above gF, d out from the front wall (negative = into the building)
  const M4 = new THREE.Matrix4().makeBasis(new THREE.Vector3(dx, 0, dz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-dz, 0, dx));
  const sg = (-dz * nx + dx * nz) > 0 ? 1 : -1;
  const fbox = (k, s0, s1, y0, y1, d0, d1) => { const g = new THREE.BoxGeometry(Math.max(0.005, s1 - s0), Math.max(0.005, y1 - y0), Math.max(0.005, Math.abs(d1 - d0))); g.translate((s0 + s1) / 2, gF + (y0 + y1) / 2, sg * (d0 + d1) / 2); g.applyMatrix4(M4); g.translate(F0[0], 0, F0[1]); add(k, g); };
  // body: the walls up to the eaves (a solid block), then a parapet ring round the roofs
  // offices behind the big front windows (Charlie, 7 Dec video: "brick wall behind the glass... it should show offices inside"):
  // the front OD m of the block is hollow, two open-plan office floors with bench desks, screens, chairs, linear pendants and
  // plants, a white back wall; the rest of the block stays solid
  const OD = Math.min(4.4, depth * 0.45), dAt = ([x, z]) => -((x - F0[0]) * nx + (z - F0[1]) * nz);
  const clipD = (Pg, back) => { const out = []; for (let i = 0; i < Pg.length; i++) { const a = Pg[i], b = Pg[(i + 1) % Pg.length], da = dAt(a) - OD, db = dAt(b) - OD, ia = back ? da >= 0 : da <= 0, ib = back ? db >= 0 : db <= 0;
    if (ia) out.push(a); if (ia !== ib) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } return out; };
  const backP = clipD(poly, true), frontP = clipD(poly, false);
  const fpt = (sv, y, d) => new THREE.Vector3(sv, gF + y, sg * d).applyMatrix4(M4).add(new THREE.Vector3(F0[0], 0, F0[1]));
  {
    const sh = new THREE.Shape(backP.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ExtrudeGeometry(sh, { depth: gF + EV - base, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, base, 0); add('wall', g);
    // the floor slabs stop 0.31 m inside the end walls: flush with the walls' outside faces they fought them, a white band
    // flickering across both ends at first-floor and roof level (Charlie, 8 Dec video: "this gray layer here which flickers and
    // flashes... another white flickering bit on the right hand side... remove them from both ends of that building")
    const slabP = (() => { const n = frontP.length; let qx = 0, qz = 0; for (const [x, z] of frontP) { qx += x; qz += z; } qx /= n; qz /= n; const Ls = [];
      for (let i = 0; i < n; i++) { const a = frontP[i], b = frontP[(i + 1) % n], ux = b[0] - a[0], uz = b[1] - a[1], l = Math.hypot(ux, uz) || 1; let ix = -uz / l, iz = ux / l; if ((qx - a[0]) * ix + (qz - a[1]) * iz < 0) { ix = -ix; iz = -iz; }
        const side = !((Math.abs(dAt(a)) < 0.05 && Math.abs(dAt(b)) < 0.05) || (Math.abs(dAt(a) - OD) < 0.05 && Math.abs(dAt(b) - OD) < 0.05)) && l > 0.05, o = side ? 0.31 : 0;
        Ls.push([a[0] + ix * o, a[1] + iz * o, ux / l, uz / l]); }
      return Ls.map((l0, i) => { const l1 = Ls[(i + n - 1) % n], det = l0[2] * -l1[3] + l0[3] * l1[2]; if (Math.abs(det) < 1e-6) return [l0[0], l0[1]]; const t = ((l1[0] - l0[0]) * -l1[3] + (l1[1] - l0[1]) * l1[2]) / det; return [l0[0] + l0[2] * t, l0[1] + l0[3] * t]; }); })();
    const slabZ = (y0, y1, k) => { const gz = new THREE.ExtrudeGeometry(new THREE.Shape(slabP.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: y1 - y0, bevelEnabled: false }); gz.rotateX(-Math.PI / 2); gz.translate(0, y0, 0); add(k, gz); };
    slabZ(base, gF + 0.13, 'wall'); slabZ(gF + 0.13, gF + 0.15, 'timber');          // the ground floor, oak boards
    slabZ(gF + 3.6, gF + 3.85, 'white'); slabZ(gF + 3.85, gF + 3.87, 'timber');      // the first floor, hidden behind the stone band
    slabZ(gF + 7.25, gF + EV, 'white');                                               // the top floor's ceiling, under the roof
    // the front range's own side walls (its outline less the front and the cut), 0.3 m in from the outside face
    let fcx = 0, fcz = 0; for (const [x, z] of frontP) { fcx += x; fcz += z; } fcx /= frontP.length; fcz /= frontP.length;
    for (let i = 0; i < frontP.length; i++) { const a = frontP[i], b = frontP[(i + 1) % frontP.length], la = Math.hypot(b[0] - a[0], b[1] - a[1]); if (la < 0.05) continue;
      if ((Math.abs(dAt(a)) < 0.05 && Math.abs(dAt(b)) < 0.05) || (Math.abs(dAt(a) - OD) < 0.05 && Math.abs(dAt(b) - OD) < 0.05)) continue;
      const ux = (b[0] - a[0]) / la, uz = (b[1] - a[1]) / la; let ix = -uz, iz = ux; if ((fcx - a[0]) * ix + (fcz - a[1]) * iz < 0) { ix = -ix; iz = -iz; }
      const wg = new THREE.BoxGeometry(la + 0.3, gF + EV - base, 0.296); wg.rotateY(-Math.atan2(uz, ux)); wg.translate((a[0] + b[0]) / 2 + ix * 0.152, (base + gF + EV) / 2, (a[1] + b[1]) / 2 + iz * 0.152); add('wall', wg); }   // its outside face 4 mm in, so where it runs into the solid block it doesn't fight that face
    { let s0 = 1e9, s1 = -1e9; for (const q of frontP) if (Math.abs(dAt(q) - OD) < 0.05) { const sv = (q[0] - F0[0]) * dx + (q[1] - F0[1]) * dz; s0 = Math.min(s0, sv); s1 = Math.max(s1, sv); }
      if (s1 > s0 + 0.7) fbox('white', s0 + 0.32, s1 - 0.32, 0.15, 7.25, -OD, -OD + 0.04); }   // inside the end walls: its ends showed as a white line down each end
    const dz0 = -OD * 0.52, bayO = Math.min(18.2, L - 6.2) / 5;
    for (const [yF, yC] of [[0.15, 3.6], [3.87, 7.25]]) {
      for (let i = 0; i < 5; i++) {
        const c = bayO * (i + 0.5);
        fbox('white', c - 0.85, c + 0.85, yF + 0.71, yF + 0.74, dz0 - 0.72, dz0 + 0.72);                                   // bench desk for four
        for (const sx of [-0.8, 0.8]) fbox('steel', c + sx - 0.03, c + sx + 0.03, yF, yF + 0.71, dz0 - 0.66, dz0 + 0.66);
        for (const sx of [-0.42, 0.42]) for (const sd of [-1, 1]) {
          fbox('glassDark', c + sx - 0.27, c + sx + 0.27, yF + 0.86, yF + 1.2, dz0 + sd * 0.08 - 0.012, dz0 + sd * 0.08 + 0.012);   // screens back to back
          fbox('steel', c + sx - 0.02, c + sx + 0.02, yF + 0.74, yF + 0.86, dz0 + sd * 0.08 - 0.01, dz0 + sd * 0.08 + 0.01);
          const cd = dz0 + sd * 1.02;                                                                                         // task chairs
          fbox('steel', c + sx - 0.24, c + sx + 0.24, yF + 0.44, yF + 0.52, cd - 0.23, cd + 0.23);
          fbox('steel', c + sx - 0.23, c + sx + 0.23, yF + 0.55, yF + 1.0, cd + sd * 0.2, cd + sd * 0.26);
          fbox('steel', c + sx - 0.03, c + sx + 0.03, yF, yF + 0.44, cd - 0.03, cd + 0.03);
        }
        fbox('lamp', c - 0.85, c + 0.85, yC - 0.66, yC - 0.62, dz0 - 0.05, dz0 + 0.05);                                    // a linear pendant over each desk
        for (const sx of [-0.65, 0.65]) fbox('steel', c + sx - 0.006, c + sx + 0.006, yC - 0.62, yC, dz0 - 0.006, dz0 + 0.006);
        fbox('timber', c - 0.9, c + 0.9, yF + 0.9, yF + 0.93, -OD + 0.04, -OD + 0.36); fbox('timber', c - 0.9, c + 0.9, yF + 1.5, yF + 1.53, -OD + 0.04, -OD + 0.36);   // shelves on the back wall
      }
      for (let i = 1; i < 5; i++) { const c = bayO * i;                                                                        // a big plant at each pier
        fbox('pot', c - 0.22, c + 0.22, yF, yF + 0.5, -0.95, -0.51);
        for (const [h, r] of [[0.95, 0.36], [1.35, 0.3], [1.65, 0.2]]) { const fg = new THREE.IcosahedronGeometry(r, 1); fg.translate(...fpt(c, yF + h, -0.73).toArray()); add('sedum', fg); } }
    }
    const ring = new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z)));
    const inset = poly.map(([x, z]) => { const ddx = cx - x, ddz = cz - z, l = Math.hypot(ddx, ddz); return [x + ddx / l * 0.42, z + ddz / l * 0.42]; });
    ring.holes.push(new THREE.Path(inset.map(([x, z]) => new THREE.Vector2(x, -z)).reverse()));
    const pg = new THREE.ExtrudeGeometry(ring, { depth: H - EV, bevelEnabled: false }); pg.rotateX(-Math.PI / 2); pg.translate(0, gF + EV, 0); add('wall', pg);
    const cop = new THREE.ExtrudeGeometry(ring, { depth: 0.1, bevelEnabled: false }); cop.rotateX(-Math.PI / 2); cop.translate(0, top, 0); add('stone', cop);
  }
  // the pavement along the Wellington Street front, as a level (s, height) profile: smooth flags from the wall out to the
  // street's kerb, 2% fall to the kerb. Wellington Street climbs 1.6 m along the front, and the flags used to climb in 1 m steps
  // over the ground-floor sills (360 drafts, round 1: "the stepped path glitches through the windows")
  const ST = opts.street || null, pAt = (sv, d) => [F0[0] + dx * sv + nx * d, F0[1] + dz * sv + nz * d];
  const S_END = L + (ST ? 4.7 : 0.6);   // on past the courtyard screen to its far pier
  // the outer edge runs 5 cm in under the street's kerb top (the kerb face is hw from the street's centre line), a hair below it
  const outD = (sv) => { if (!ST) return 2.0; const [x, z] = pAt(sv, 0.4); return Math.max(1.0, Math.min(4.6, 0.4 + ST.d(x, z) - ST.hw + 0.15)); };   // out over the road's edge by 0.15 m, a kerb face down to the road (it stopped 0.1 m short: a dark slot down to the ground ran along the front)
  const kerbY = (sv) => { const o = outD(sv), [x, z] = pAt(sv, o + (ST ? 0.05 : 0.4)); return groundAt(x, z) + (ST ? 0.105 : 0.13); };
  const paveY = (sv) => kerbY(sv) + 0.02 * (outD(sv) - 0.38) - gF;   // at the wall, above gF
  const paveMax = (a, b) => { let m = -1e9; for (let sv = a; sv <= b + 1e-6; sv += 0.25) m = Math.max(m, paveY(sv)); return m; };
  // the front wall, 0.4 m proud of the body, with its window holes (so the glass sits in a deep reveal); ground-floor sills
  // stand at least 0.35 m clear of the pavement, so up the slope they step up with it
  const wins = [];
  const MAIN = Math.min(18.2, L - 6.2), bay = MAIN / 5;
  for (let i = 0; i < 5; i++) { const c = bay * (i + 0.5); wins.push({ a: c - 1.42, b: c + 1.42, y0: Math.max(0.8, paveMax(c - 1.6, c + 1.6) + 0.35), y1: 3.35, grid: [3, 3] }, { a: c - 1.36, b: c + 1.36, y0: 4.3, y1: 6.85, grid: [3, 3] }); }
  const gb0 = MAIN, gb1 = L, gc = (gb0 + gb1) / 2;
  wins.push({ a: gb0 + 0.6, b: gb0 + 1.5, y0: Math.max(0.8, paveMax(gb0 + 0.4, gb0 + 1.7) + 0.35), y1: 2.9, grid: [1, 2] });
  { const dy = paveMax(gc - 0.9, gc + 0.9) + 0.02; wins.push({ a: gc - 0.75, b: gc + 0.75, y0: dy, y1: Math.max(2.9, Math.min(3.6, dy + 2.4)), door: true }); }   // its stone head stays under the arched window above   // the door opens onto the pavement
  // bigger arched windows with slimmer white surrounds (Charlie, 26 Nov round 8: "make those arch windows bigger... the outline of
  // those curved windows is way too thick")
  for (const k of [-1.45, 0, 1.45]) wins.push({ a: gc + k - 0.56, b: gc + k + 0.56, y0: 3.95, y1: 6.95, grid: [1, 3], arch: true });
  {
    const sh = new THREE.Shape([new THREE.Vector2(0, base - gF), new THREE.Vector2(L, base - gF), new THREE.Vector2(L, H), new THREE.Vector2(0, H)]);
    for (const w of wins) { const h = new THREE.Path(); h.moveTo(w.a, w.y0); h.lineTo(w.b, w.y0); h.lineTo(w.b, w.y1); h.lineTo(w.a, w.y1); h.lineTo(w.a, w.y0); sh.holes.push(h); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: false }); g.translate(0, gF, sg > 0 ? 0 : -0.4); g.applyMatrix4(M4); g.translate(F0[0], 0, F0[1]);
    add('wall', g);
  }
  const winFrames = (w, box) => {
    const fr = 0.07, d0 = 0.02, d1 = 0.1;
    box('glass', w.a, w.b, w.y0, w.y1, 0.0, 0.02);
    box('frame', w.a, w.a + fr, w.y0, w.y1, d0, d1); box('frame', w.b - fr, w.b, w.y0, w.y1, d0, d1);
    box('frame', w.a, w.b, w.y0, w.y0 + fr, d0, d1); box('frame', w.a, w.b, w.y1 - fr, w.y1, d0, d1);
    const [cols, rows] = w.grid;
    for (let i = 1; i < cols; i++) { const t = w.a + (w.b - w.a) * i / cols; box('frame', t - 0.03, t + 0.03, w.y0, w.y1, d0, d1 - 0.02); }
    for (let j = 1; j < rows; j++) { const t = w.y0 + (w.y1 - w.y0) * j / rows; box('frame', w.a, w.b, t - 0.025, t + 0.025, d0, d1 - 0.02); }
  };
  // a flat shape in the frontage frame (s, y above gF), d0..d1 out from the front wall
  const fshape = (k, shape, d0, d1) => { const g = new THREE.ExtrudeGeometry(shape, { depth: d1 - d0, bevelEnabled: false, curveSegments: 16 }); g.translate(0, gF, sg > 0 ? d0 : -d1); g.applyMatrix4(M4); g.translate(F0[0], 0, F0[1]); add(k, g); };
  const archAt = (w) => {
    const hw = (w.b - w.a) / 2, cxm = (w.a + w.b) / 2, cy = w.y1 - hw, R = hw + 0.07;
    const fill = new THREE.Shape(); fill.moveTo(w.a, w.y1 + 0.01); fill.lineTo(w.a, cy); fill.absarc(cxm, cy, hw, Math.PI, 0, true); fill.lineTo(w.b, w.y1 + 0.01); fill.lineTo(w.a, w.y1 + 0.01);
    fshape('wall', fill, 0.03, 0.4);   // brick in the corners above the curve, so the window reads round-headed
    const ring = new THREE.Shape(); ring.moveTo(cxm - R, cy); ring.absarc(cxm, cy, R, Math.PI, 0, true); ring.lineTo(cxm + hw, cy); ring.absarc(cxm, cy, hw, 0, Math.PI, false); ring.lineTo(cxm - R, cy);
    fshape('white', ring, 0.4, 0.5);
    fbox('white', w.a - 0.07, w.a, w.y0, cy, 0.4, 0.5); fbox('white', w.b, w.b + 0.07, w.y0, cy, 0.4, 0.5);
    fbox('white', cxm - 0.06, cxm + 0.06, w.y1 - 0.02, w.y1 + 0.1, 0.4, 0.52);   // keystone
  };
  for (const w of wins) {
    if (w.door) { fbox('door', w.a, w.b, w.y0, w.y1, 0.02, 0.1); fbox('stone', w.a - 0.3, w.b + 0.3, w.y1, w.y1 + 0.35, 0.3, 0.5); fbox('stone', w.a - 0.3, w.a - 0.05, w.y0, w.y1, 0.3, 0.48); fbox('stone', w.b + 0.05, w.b + 0.3, w.y0, w.y1, 0.3, 0.48); continue; }
    winFrames(w, fbox);
    // white sills and lintels, and white surrounds round the arched windows (Charlie, 19 Nov: "around the curved windows is
    // like white lintels, looks really nice")
    fbox('white', w.a - 0.12, w.b + 0.12, w.y0 - 0.14, w.y0, 0.3, 0.52);
    if (w.arch) archAt(w);
    else if (w.y0 > 4) fbox('white', w.a - 0.22, w.b + 0.22, w.y1 + 0.05, w.y1 + 0.36, 0.38, 0.52);
  }
  // stone bands: plinth, the band over the ground-floor windows, cornice; the raised parapet with its coping
  fbox('plinth', 0, L, base - gF, 0.45, 0.38, 0.5);
  fbox('white', 0, L, 3.5, 3.8, 0.38, 0.52);
  fbox('white', 0, MAIN, 7.3, 7.5, 0.38, 0.54);
  // the projecting cornice lip at the top of the wall, returned round both corners (Charlie, 19 Nov: "this lip almost at the
  // top corner")
  fbox('white', -0.22, L + 0.22, H - 0.34, H - 0.12, 0.38, 0.72); fbox('white', -0.14, L + 0.14, H - 0.48, H - 0.34, 0.38, 0.6);
  fbox('white', -0.22, 0.0, H - 0.34, H - 0.12, -1.6, 0.72); fbox('white', L, L + 0.22, H - 0.34, H - 0.12, -1.6, 0.72);
  fbox('brickF', 0, MAIN, 7.5, 7.8, 0.4, 0.5);
  const p0 = bay * 0.55, p1 = MAIN - bay * 0.55;
  fbox('brickF', p0, p1, H, H + 1.15, 0.0, 0.4); fbox('stone', p0 - 0.05, p1 + 0.05, H + 1.15, H + 1.25, -0.05, 0.45);
  fbox('stone', 0, p0, H - 0.1, H + 0.02, -0.05, 0.45); fbox('stone', p1, MAIN, H - 0.1, H + 0.02, -0.05, 0.45);
  // as the architect's CGIs (A817 D&A pp. 57-58): brick piers between the five bays, a frieze of cast-iron vents under the
  // cornice, and the raised parapet stepped down at its ends
  for (let i = 0; i <= 5; i++) { const c = bay * i; fbox('brickF', Math.max(0, c - 0.3), Math.min(MAIN, c + 0.3), base - gF, 7.3, 0.4, 0.49); }
  for (let i = 0; i < 5; i++) for (const k of [0.28, 0.72]) { const c = bay * (i + k); fbox('lead', c - 0.3, c + 0.3, 7.53, 7.73, 0.5, 0.52); }
  for (const [a, b] of [[p0 - 0.75, p0], [p1, p1 + 0.75]]) { fbox('brickF', a, b, H, H + 0.55, 0.0, 0.4); fbox('stone', a - 0.05, b + 0.05, H + 0.55, H + 0.65, -0.05, 0.45); }
  // one hipped slate roof behind the parapet over the main range, ridge along the street (the D&A's 3D views; Charlie, 19 Nov:
  // the second, rear roof read as a roof inside the building next door)
  {
    const s0 = 0.42, s1 = MAIN - 0.1, d0 = -0.42, d1 = -(depth - 0.42), half = (d0 - d1) / 2, dm = (d0 + d1) / 2, rise = 2.7;
    const hs = Math.min(half, (s1 - s0) / 2 - 0.1);
    const P = (sv, y, d) => new THREE.Vector3(sv, gF + y, sg * d).applyMatrix4(M4).add(new THREE.Vector3(F0[0], 0, F0[1]));
    const pos = [];
    const tri = (p, q, r) => { const nrm = new THREE.Vector3().subVectors(q, p).cross(new THREE.Vector3().subVectors(r, p)); if (nrm.y < 0) [q, r] = [r, q]; pos.push(...p.toArray(), ...q.toArray(), ...r.toArray()); };
    const a = P(s0, EV, d0), b = P(s1, EV, d0), c = P(s1, EV, d1), e = P(s0, EV, d1), r0 = P(s0 + hs, EV + rise, dm), r1 = P(s1 - hs, EV + rise, dm);
    tri(a, b, r1); tri(a, r1, r0); tri(e, c, r1); tri(e, r1, r0); tri(a, e, r0); tri(b, c, r1);   // two slopes and two hips
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
    const pp = g.attributes.position, uv = new Float32Array(pp.count * 2); for (let k = 0; k < pp.count; k++) { uv[2 * k] = (pp.getX(k) * dx + pp.getZ(k) * dz) / 2.6; uv[2 * k + 1] = pp.getY(k) / 1.4; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    add('slate', g);
    fbox('lead', s0 + hs, s1 - hs, EV + rise - 0.02, EV + rise + 0.08, dm - 0.12, dm + 0.12);   // lead ridge
  }
  // a pavement along the Wellington Street front (Charlie, 19 Nov: "why does the front have no path?"): flags 2 m wide with a
  // kerb, stepping with the street, and double yellow lines in the road beside it
  {
    // a ribbon of flags (vertices every 0.5 m along, three across), its ends closed down to the ground; with no street built
    // (the other sites' context), its own granite kerb and double yellows, draped the same way
    const ribbon = (k, rows, uvs = 1.6) => {   // rows: [[x, y, z] per point across] per step along
      const pos = [], uv = [], idx = [], nc = rows[0].length;
      rows.forEach((r, i) => { r.forEach(([x, y, z], c) => { pos.push(x, y, z); uv.push(c / (nc - 1) * 2 / uvs, i * 0.5 / uvs); }); if (i) for (let c = 0; c < nc - 1; c++) { const a = (i - 1) * nc + c; idx.push(a, a + nc, a + 1, a + 1, a + nc, a + nc + 1); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      if (g.attributes.normal.getY(0) < 0) { const ix = g.index; for (let q = 0; q < ix.count; q += 3) { const t = ix.getX(q + 1); ix.setX(q + 1, ix.getX(q + 2)); ix.setX(q + 2, t); } g.computeVertexNormals(); }
      add(k, g);
    };
    const S0 = ST ? 0 : -0.6;   // with the street built, the forecourt round the corner carries on to the kerb instead
    const steps = []; for (let sv = S0; sv < S_END - 0.01; sv += 0.5) steps.push(sv); steps.push(S_END);
    // over its first 3 m from the Fletcher Street corner the flags ease to the level the street's rounded corner and the forecourt
    // are laid at (the ground plus a kerb), so the pieces meet with no lip, step or dark edge at the corner (Charlie, 26 Nov round
    // 9: "this pavement corner still needs sorting... this little black bit sticking out... this corner sticking out")
    // (eased over 9 m, not 3: the street's rounded corner reaches that far, and the flags stood a step above its paving; 27 Nov round 10)
    const fLv = (x, z) => groundAt(x, z) + 0.11, eas = (sv) => { const t = Math.max(0, Math.min(1, sv / 9)); return ST ? t * t * (3 - 2 * t) : 1; };
    ribbon('flags', steps.map(sv => { const o = outD(sv), yo = kerbY(sv), yi = gF + paveY(sv), w = eas(sv); return [[...pAt(sv, 0.3)], [...pAt(sv, (0.3 + o) / 2)], [...pAt(sv, o)]].map(([x, z], c) => [x, (c === 0 ? yi : c === 1 ? (yi + yo) / 2 : yo) * w + fLv(x, z) * (1 - w), z]); }));
    if (ST) ribbon('kerbFace', steps.map(sv => { const o = outD(sv), w = eas(sv), [x0, z0] = pAt(sv, o), [x1, z1] = pAt(sv, o + 0.25), yt = kerbY(sv) * w + fLv(x0, z0) * (1 - w); return [[x0, yt, z0], [x0 + 0.0001, Math.min(yt - 0.08, groundAt(x1, z1) - 0.04), z0]]; }));
    for (const sv of ST ? [S0, S_END] : [-0.6, S_END]) { const o = outD(sv), top = sv === S0 && ST ? Math.min(paveY(sv), fLv(...pAt(sv, 0.3)) - gF, fLv(...pAt(sv, o)) - gF) - 0.03 : paveY(sv) - 0.01; fbox('flags', sv - (sv < 0 ? 0 : 0.02), sv + (sv < 0 ? 0.02 : 0), top - 0.8, top, 0.3, o); }
    if (!ST) {
      const gr = (sv, d) => { const [x, z] = pAt(sv, d); return groundAt(x, z); };
      ribbon('stone', steps.map(sv => [[...pAt(sv, 2.0), kerbY(sv) + 0.01], [...pAt(sv, 2.16), kerbY(sv) + 0.01]].map(([x, z, y]) => [x, y, z])));
      ribbon('stone', steps.map(sv => [[...pAt(sv, 2.16), kerbY(sv) + 0.01], [...pAt(sv, 2.161), gr(sv, 2.3) - 0.05]].map(([x, z, y]) => [x, y, z])));
      for (const [d0, d1] of [[2.3, 2.38], [2.46, 2.54]]) ribbon('yellow', steps.map(sv => [d0, d1].map(d => { const [x, z] = pAt(sv, d); return [x, groundAt(x, z) + 0.022, z]; })));
    }
    keep.push([pAt(S0, 0), pAt(S_END, 0), pAt(S_END, outD(S_END) - 0.3), pAt(S0, outD(S0) - 0.3)]);
  }
  // the gabled entrance bay: a pitched roof running back from a brick gable with stone kneelers
  {
    // the pitched roof runs right back to the far end of the building, with a gable there too: it stopped 9 m back and a flat brick
    // box filled the rest (Charlie, 27 Nov round 10, from the walkway: "carry on this pitched roof up to the edge... I'd almost like
    // the pitched roof to end at the end of the building")
    const w = gb1 - gb0, rise = 2.6, dep = depth + 0.36;   // from 0.4 proud of the front to the back face
    const sh = new THREE.Shape([new THREE.Vector2(gb0, H - 0.05), new THREE.Vector2(gb1, H - 0.05), new THREE.Vector2(gc, H + rise)]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: false }); g.translate(0, gF, sg > 0 ? -dep + 0.4 : -0.4); g.applyMatrix4(M4); g.translate(F0[0], 0, F0[1]); add('brickF', g);
    const ang = Math.atan2(rise, w / 2), len = Math.hypot(rise, w / 2) + 0.2;
    for (const k of [-1, 1]) {
      const r = new THREE.BoxGeometry(len, 0.12, dep + 0.3); r.rotateZ(-k * ang); r.translate(gc + k * w / 4, gF + H + rise / 2 + 0.08, sg * (-dep / 2 + 0.4)); r.applyMatrix4(M4); r.translate(F0[0], 0, F0[1]); add('slate', r);
      const c = new THREE.BoxGeometry(len, 0.14, 0.5); c.rotateZ(-k * ang); c.translate(gc + k * w / 4, gF + H + rise / 2 + 0.12, sg * 0.3); c.applyMatrix4(M4); c.translate(F0[0], 0, F0[1]); add('stone', c);
    }
    fbox('stone', gc - 0.35, gc + 0.35, 7.3, 8.0, 0.4, 0.5);
    // (no flat brick box behind it now: the roof covers the whole bay)
    // the white stone band at the eaves runs right across the back gable's foot too, not just at its two corners (Charlie, 27 Nov
    // round 12, from the top walkway: "that white line there, which looks broken, extend that white line across so it hasn't got a gap")
    fbox('stone', gb0 - 0.05, gb1 + 0.05, H - 0.1, H + 0.02, 0.4 - dep - 0.1, 0.4 - dep + 0.12);
    // the stone roundel in the gable and a corbelled brick band under it (the D&A's 3D views)
    { const a = Math.atan2(nx, nz), at = (s, d) => [F0[0] + dx * s + nx * d, F0[1] + dz * s + nz * d];
      const r = new THREE.TorusGeometry(0.46, 0.08, 8, 28); r.rotateY(a); const [rx, rz] = at(gc, 0.45); r.translate(rx, gF + H + 0.95, rz); add('stone', r);
      const dsk = new THREE.CircleGeometry(0.4, 24); dsk.rotateY(a); const [qx, qz] = at(gc, 0.415); dsk.translate(qx, gF + H + 0.95, qz); add('brickF', dsk);
      for (let k = 0; k < 7; k++) { const s = gb0 + 0.55 + k * (w - 1.1) / 6; fbox('brickF', s - 0.16, s + 0.16, H - 0.32, H - 0.1, 0.4, 0.52); } }
  }
  // the other walls: windows on the garden side and on the Fletcher Street end, and the offices' entrance on that end
  const edgeFrame = (A, Bq) => {   // s along A -> B, d out of the building
    const ex = Bq[0] - A[0], ez = Bq[1] - A[1], l = Math.hypot(ex, ez), ux = ex / l, uz = ez / l; let ox = uz, oz = -ux;
    if (((A[0] + Bq[0]) / 2 - cx) * ox + ((A[1] + Bq[1]) / 2 - cz) * oz < 0) { ox = -ox; oz = -oz; }
    const g0 = Math.min(groundAt(...A), groundAt(...Bq));
    const rh = (-uz * ox + ux * oz) > 0, sx = rh ? 1 : -1;   // keep the frame right-handed (a mirrored one turns the boxes inside out)
    const box = (k, s0, s1, y0, y1, d0, d1) => { const g = new THREE.BoxGeometry(Math.max(0.005, s1 - s0), Math.max(0.005, y1 - y0), Math.max(0.005, Math.abs(d1 - d0))); g.translate(sx * (s0 + s1) / 2, (y0 + y1) / 2, (d0 + d1) / 2); g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(sx * ux, 0, sx * uz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(ox, 0, oz)).setPosition(A[0], 0, A[1])); add(k, g); };
    return { len: l, g0, box, at: (s, d) => [A[0] + ux * s + ox * d, A[1] + uz * s + oz * d], u: [ux, uz], o: [ox, oz] };
  };
  const others = []; for (let i = 0; i < n; i++) { const A = poly[i], Bq = poly[(i + 1) % n]; if ((A === best.A && Bq === best.B) || (A === best.B && Bq === best.A)) continue; others.push([A, Bq]); }
  // the Fletcher Street end: the edge nearest the side block (lowest z midpoint)
  others.sort((a, b) => (a[0][1] + a[1][1]) - (b[0][1] + b[1][1]));
  const [endE, ...rest] = others;
  {
    const E = edgeFrame(...endE), y = (v) => gF + v, c = E.len / 2;   // on the front's floor levels, so the windows line up round the corner (26 Nov)
    const wb = (k, s0, s1, y0, y1, d0, d1) => E.box(k, s0, s1, y(y0), y(y1), d0, d1);
    // as the architect's D&A (pp. 30, 38-39, 57): a tall arched stair window by the Wellington Street corner, the offices' door
    // in a stone surround under THE PRINT HOUSE set vertically, and arched windows on both floors towards the garden
    const atF0 = Math.hypot(E.at(0, 0)[0] - F0[0], E.at(0, 0)[1] - F0[1]) < 0.6, X = (x) => atF0 ? x : E.len - x;   // x: from the corner
    const span = (x0, x1) => [Math.min(X(x0), X(x1)), Math.max(X(x0), X(x1))];
    const arched = (x, wdt, y0, y1, rows) => {
      const [a, b] = span(x - wdt / 2, x + wdt / 2), w = { a, b, y0, y1, grid: [2, rows] };
      winFrames(w, (k, aa, bb, ya, yb, d0, d1) => wb(k, aa, bb, ya, yb, d0, d1));
      wb('stone', a - 0.1, b + 0.1, y0 - 0.14, y0, 0, 0.12);                                  // sill
      for (let k = 0; k < 7; k++) { const t0 = Math.PI * k / 7, t1 = Math.PI * (k + 1) / 7, r = (b - a) / 2 + 0.12, cx = (a + b) / 2;   // the arch head in stone voussoirs
        const xa = cx - r * Math.cos(t0), xb = cx - r * Math.cos(t1), ya = y1 + r * 0.55 * Math.sin(t0), yb = y1 + r * 0.55 * Math.sin(t1);
        wb(k === 3 ? 'stone' : 'stone', Math.min(xa, xb) - 0.02, Math.max(xa, xb) + 0.02, Math.min(ya, yb) - 0.05, Math.max(ya, yb) + 0.1, 0, 0.1); }
      wb('glass', a + 0.06, b - 0.06, y1, y1 + (b - a) / 2 * 0.5, 0.0, 0.02);                // the glazed lunette under the arch
    };
    const xd = 3.1, [d0, d1] = span(xd - 0.62, xd + 0.62), dc = (d0 + d1) / 2;
    arched(1.3, 0.9, 0.8, 7.0, 7);                                                             // the stair window, both floors, up to the top band (Charlie, 26 Nov: "this should be going to the top")
    for (const x of [5.2, 7.1, 9.0]) if (x + 0.6 < E.len) { arched(x, 1.1, 0.8, 3.0, 3); arched(x, 1.1, 4.3, 6.5, 3); }   // level with the front's windows
    // the door: panelled, deep blue-black, in a stone surround with a keystone and a fanlight over. It is set down near the
    // pavement's level, a short smooth stone ramp up to it (Charlie, 26 Nov round 9: "a big step up... just needs to be a step down
    // to the street level... a slanting ramp up to it, not a step up"): the offices' floor stands about a metre over Fletcher Street
    const pv = groundAt(...E.at(dc, 1.4)) + 0.11 - gF, dy = Math.max(0, Math.min(1.3, 0.12 - (pv + 0.15))), yd = (v) => y(v - dy);
    const wd = (k, s0, s1, y0, y1, d0, d1) => E.box(k, s0, s1, yd(y0), yd(y1), d0, d1);
    wd('door', d0, d1, 0.12, 2.6, 0.06, 0.12);
    for (const [ya, yb] of [[0.35, 1.25], [1.45, 2.4]]) for (const [xa, xb] of [[d0 + 0.12, dc - 0.06], [dc + 0.06, d1 - 0.12]]) wd('frame', xa, xb, ya, yb, 0.12, 0.14);
    wd('glass', d0, d1, 2.7, 3.15, 0.04, 0.06); wd('frame', d0, d1, 2.6, 2.7, 0.04, 0.12);
    wd('stone', d0 - 0.32, d0 - 0.04, -0.3, 3.25, 0, 0.2); wd('stone', d1 + 0.04, d1 + 0.32, -0.3, 3.25, 0, 0.2);
    wd('stone', d0 - 0.42, d1 + 0.42, 3.25, 3.6, 0, 0.24); wd('stone', dc - 0.17, dc + 0.17, 3.15, 3.7, 0.05, 0.3);
    wd('brass', dc + 0.25, dc + 0.31, 1.15, 1.45, 0.12, 0.16);
    if (dy > 0.02) wd('wall', d0 - 0.05, d1 + 0.05, 3.6, 3.6 + dy, 0.0, 0.05);   // brick over the lowered surround, up to where it was
    { // the ramp: one smooth sloping stone slab from the threshold out to the pavement, with plain sides run down into the ground
      const yT = 0.12 - dy, yE = Math.min(yT - 0.02, pv), L = Math.max(1.0, Math.min(2.6, (yT - yE) * 8)), sA = d0 - 0.6, sB = d1 + 0.6, dA = 0.12, dB = 0.12 + L, yBot = Math.min(yE, yT) - 1.2;
      const P3 = (sv, dv, yv) => { const [px, pz] = E.at(sv, dv); return [px, gF + yv, pz]; };
      const top = (dv) => yT + (yE - yT) * (dv - dA) / L;
      const pos = [], face = (q, want) => { const [a1, b1, c1] = q, ux = b1[0] - a1[0], uy = b1[1] - a1[1], uz = b1[2] - a1[2], vx = c1[0] - a1[0], vy = c1[1] - a1[1], vz = c1[2] - a1[2];
        const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; pos.push(...(nx * want[0] + ny * want[1] + nz * want[2] >= 0 ? [...a1, ...b1, ...c1] : [...a1, ...c1, ...b1])); };
      const quad = (a1, b1, c1, d1q, want) => { face([a1, b1, c1], want); face([a1, c1, d1q], want); };
      const o3 = [E.o[0], 0, E.o[1]], u3 = [E.u[0], 0, E.u[1]], up = [0, 1, 0], dn = [0, -1, 0];
      quad(P3(sA, dA, top(dA)), P3(sB, dA, top(dA)), P3(sB, dB, top(dB)), P3(sA, dB, top(dB)), up);
      quad(P3(sA, dB, top(dB)), P3(sB, dB, top(dB)), P3(sB, dB, yBot), P3(sA, dB, yBot), o3);
      for (const [sv, w] of [[sA, u3.map(v => -v)], [sB, u3]]) quad(P3(sv, dA, top(dA)), P3(sv, dB, top(dB)), P3(sv, dB, yBot), P3(sv, dA, yBot), w);
      const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.computeVertexNormals();
      { const uv = new Float32Array(pos.length / 3 * 2); for (let k = 0; k < pos.length / 3; k++) { uv[2 * k] = (pos[3 * k] + pos[3 * k + 2]) / 1.2; uv[2 * k + 1] = pos[3 * k + 1] / 1.2; } rg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
      add('stone', rg);
    }
    for (const sx of [d0 - 0.75, d1 + 0.75]) { wd('steel', sx - 0.1, sx + 0.1, 2.2, 2.65, 0.0, 0.22); wd('lamp', sx - 0.07, sx + 0.07, 2.27, 2.58, 0.06, 0.2); }
    // a brass name plate by the door
    {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const x = cv.getContext('2d');
      x.fillStyle = '#b8924a'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#2b2116'; x.textAlign = 'center';
      x.font = '700 64px "Archivo", "Helvetica Neue", Arial, sans-serif'; x.fillText('THE PRINT HOUSE', 256, 112); x.font = '500 40px "Archivo", Arial, sans-serif'; x.fillText('OFFICES · BRIK STUDIOS', 256, 182);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.31), new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, metalness: 0.6 }));
      const [px, pz] = E.at(atF0 ? d1 + 0.75 : d0 - 0.75, 0.05); m.position.set(px, yd(1.5), pz); m.rotation.y = Math.atan2(E.o[0], E.o[1]); group.add(m);
    }
    // THE PRINT HOUSE in white letters set vertically over the door, as the CGI from Wellington Street
    {
      const cv = document.createElement('canvas'); cv.width = 512; cv.height = 768; const x = cv.getContext('2d');
      x.fillStyle = '#f2ede4'; x.textAlign = 'center'; x.textBaseline = 'middle';
      const lines = ['THE', 'PRINT', 'HOUSE']; let fs = 220; x.font = `700 ${fs}px "Archivo", "Helvetica Neue", Arial, sans-serif`;
      const tw = Math.max(...lines.map(l => x.measureText(l).width)); if (tw > 490) { fs = Math.floor(fs * 490 / tw); x.font = `700 ${fs}px "Archivo", "Helvetica Neue", Arial, sans-serif`; }
      lines.forEach((l, k) => x.fillText(l, 256, 128 + k * 256));
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 2.55), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.2, roughness: 0.7 }));
      const [px, pz] = E.at(dc, 0.04); m.position.set(px, y(5.15), pz); m.rotation.y = Math.atan2(E.o[0], E.o[1]); m.name = 'seatonSignV'; group.add(m);
    }
    // the forecourt: sandstone flags out to the pavement, two planters
    // flags out to the kerb of Fletcher Street, 1.7 m (Charlie, 19 Nov: the forecourt wall stood in the road)
    const FD = 1.7;
    // with the street built, the forecourt runs on round the corner to Wellington Street's kerb, so the corner is paved right out
    const fEnd = ST && !atF0 ? E.len + 0.9 : E.len + 0.4, fBeg = ST && atF0 ? -0.9 : -0.6;   // the corner beyond is the street's rounded corner, flagged behind its kerb
    const fc = [E.at(fBeg, 0.02), E.at(fEnd, 0.02), E.at(fEnd, FD), E.at(fBeg, FD)];
    keep.push([E.at(fBeg, 0), E.at(fEnd, 0), E.at(fEnd, ST ? FD - 0.3 : FD + 0.2), E.at(fBeg, ST ? FD - 0.3 : FD + 0.2)]);
    const fg = new THREE.PlaneGeometry(1, 1, 48, 12), fp = fg.attributes.position;   // fine, so it follows the ground as closely as the kerb and the street's flags it meets (a coarse grid cut a saw-tooth edge through them)
    // near the street's rounded corner the flags come down to the street's own corner paving (the ground plus a kerb), so there is no
    // step where they meet (Charlie, 27 Nov round 10: "still got these corners here")
    const fLen = fEnd - fBeg;
    for (let k = 0; k < fp.count; k++) { const a = fp.getX(k) + 0.5, b = 0.5 - fp.getY(k); const px = fc[0][0] + (fc[1][0] - fc[0][0]) * a + (fc[3][0] - fc[0][0]) * b, pz = fc[0][1] + (fc[1][1] - fc[0][1]) * a + (fc[3][1] - fc[0][1]) * b;
      const yN = Math.max(groundAt(px, pz), E.g0 - 0.3) + (ST ? 0.116 : 0.06), dc = ST ? (atF0 ? a : 1 - a) * fLen : 99, w = Math.max(0, Math.min(1, dc / 5)), ws = w * w * (3 - 2 * w);
      fp.setXYZ(k, px, ST ? (groundAt(px, pz) + 0.11) * (1 - ws) + yN * ws : yN, pz); }
    { const uv = fg.attributes.uv; for (let k = 0; k < fp.count; k++) uv.setXY(k, fp.getX(k) / 1.6, fp.getZ(k) / 1.6); }
    fg.computeVertexNormals(); { const nn = fg.attributes.normal; if (nn.getY(0) < 0) { const idx = fg.index; for (let k = 0; k < idx.count; k += 3) { const t = idx.getX(k + 1); idx.setX(k + 1, idx.getX(k + 2)); idx.setX(k + 2, t); } fg.computeVertexNormals(); } }
    add('flags', fg);
    // the two pots stand on the flags, 0.7 m tall, each with its shrub on top (360 drafts, round 1: the pot was sunk in the paving
    // and the plant came up through the floor)
    // (no pots either side of the door: the entrance stays clear and open; Charlie, 26 Nov: "don't have these big planters in
    // the way... that's the entrance to the building")
    // (no low wall along the pavement edge: there is no room before the road, and it stood in Fletcher Street)
  }
  // the garden side and the far end, as the courtyard CGI: tall windows on the ground floor, long low strips of glazing under
  // the eaves on the first floor, a stone band below the parapet
  for (const [A, Bq] of rest) {
    // the short end by the courtyard gate is plain brick, no windows (Charlie, 8 Dec video: "there's no windows here on this side of
    // this building... these windows here don't exist on the side of this red brick so get rid"); only the long garden side has them
    const E = edgeFrame(A, Bq), plainEnd = E.len < 15; if (E.len < 2.4) continue;
    const bx = (kk, a, b2, ya, yb, d0, d1) => E.box(kk, a, b2, E.g0 + ya, E.g0 + yb, d0, d1);
    // the garden side as the street front (Charlie, 26 Nov: "the windows aren't like that on the back of the offices... the big
    // square windows on both floors... they reflect the front of the building"): a big nine-pane window in each 3.6 m bay on
    // both floors, white sills, white heads over the first floor's and a white band over the ground floor's, all on the front's
    // floor levels
    const yo = gF - E.g0, BW = 3.64, nw = Math.max(1, Math.floor((E.len - 0.6) / BW)), pad = (E.len - nw * BW) / 2;
    for (let k = 0; k < (plainEnd ? 0 : nw); k++) {   // (the bands below still run round it)
      const c = pad + (k + 0.5) * BW;
      for (const [wy0, wy1, hw0] of [[0.8, 3.35, 1.42], [4.3, 6.85, 1.36]]) { const hw = Math.min(hw0, (E.len - 1.0) / 2);
        bx('glassDark', c - hw - 0.08, c + hw + 0.08, yo + wy0 - 0.08, yo + wy1 + 0.08, -0.02, 0.005);   // a dark reveal round the frame, so the window sits in the wall
        winFrames({ a: c - hw, b: c + hw, y0: yo + wy0, y1: yo + wy1, grid: [3, 3] }, bx);
        bx('white', c - hw - 0.12, c + hw + 0.12, yo + wy0 - 0.14, yo + wy0, 0, 0.16);
        if (wy0 > 4) bx('white', c - hw - 0.2, c + hw + 0.2, yo + wy1 + 0.05, yo + wy1 + 0.34, 0, 0.12);
      }
    }
    bx('white', 0, E.len, yo + 3.5, yo + 3.8, 0, 0.1);
    // the stone band below the parapet on the front's floor levels (yo), above the first-floor window heads: set from the ground
    // here, it ran across the upper windows' glass (Charlie, 27 Nov round 10: "this white band line going through all the windows")
    bx('stone', 0, E.len, yo + 7.45, yo + 7.67, 0, 0.1);
  }
  // ---- THE COURTYARD (A817 D&A pp. 21, 25, 43, 58): the residents' way in from Wellington Street, a single-storey brick screen
  // with a tall black steel gate across the gap at the west end; a flagged path steps down past the bike store to the garden
  {
    const at = (s, d) => [F0[0] + dx * s + nx * d, F0[1] + dz * s + nz * d];
    const s0 = L, s1 = L + 4.1, gl = groundAt(...at(L + 2, 0.8)) - gF, yG = phBaseY(groundAt) - gF, ga = s0 + 0.8, gb = s1 - 0.8, gh = 3.2;
    fbox('wall', s0, ga, gl - 0.4, gl + 4.3, 0, 0.4); fbox('wall', gb, s1, gl - 0.4, gl + 4.3, 0, 0.4); fbox('wall', ga, gb, gl + gh, gl + 4.3, 0, 0.4);
    fbox('wall', s1 - 0.4, s1, gl - 2.4, gl + 4.3, -3.0, 0);
    fbox('stone', s0, s1, gl + gh, gl + gh + 0.22, 0.4, 0.48); fbox('stone', s0 - 0.03, s1 + 0.03, gl + 4.3, gl + 4.42, -0.05, 0.46); for (const [a, b] of [[s0, ga], [gb, s1]]) fbox('stone', a, b, gl - 0.4, gl + 0.3, 0.4, 0.46);
    for (let x = ga + 0.06; x < gb - 0.03; x += 0.12) fbox('steel', x - 0.012, x + 0.012, gl + 0.05, gl + gh - 0.05, 0.18, 0.21);
    for (const yy of [0.12, 1.65, gh - 0.12]) fbox('steel', ga, gb, gl + yy - 0.04, gl + yy + 0.04, 0.16, 0.23);
    fbox('steel', (ga + gb) / 2 - 0.03, (ga + gb) / 2 + 0.03, gl + 0.05, gl + gh - 0.05, 0.15, 0.24);
    {
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 160; const x = cv.getContext('2d');
      x.fillStyle = '#f2ede4'; x.textAlign = 'center'; x.textBaseline = 'middle'; let fs = 128; x.font = `700 ${fs}px "Archivo", "Helvetica Neue", Arial, sans-serif`;
      const tw = x.measureText('THE COURTYARD').width; if (tw > 990) { fs = Math.floor(fs * 990 / tw); x.font = `700 ${fs}px "Archivo", "Helvetica Neue", Arial, sans-serif`; }
      x.fillText('THE COURTYARD', 512, 84);
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 3.7 * 160 / 1024), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.2, roughness: 0.7 }));
      const [px, pz] = at((s0 + s1) / 2, 0.42); m.position.set(px, gF + gl + 3.86, pz); m.rotation.y = Math.atan2(nx, nz); m.name = 'courtyardSign'; group.add(m);
    }
    // the path from the gate to the garden behind Seaton House: a level landing inside the gate, one proper flight of steps (0.3 m
    // treads, risers about 0.16 m) the whole way down to the garden's level, then level paving into the garden. Its shallow flights
    // read as a grey ramp, a "mound" (Charlie, 27 Nov round 11: "this just needs to be a staircase the whole way down without this
    // grey mound sticking out")
    keep.push([at(s0, 0.6), at(s1 + 0.1, 0.6), at(s1 + 0.1, -depth - 4.2), at(s0, -depth - 4.2)]);
    const pa = s0 + 0.12, pb = s0 + 2.25, dA = 0.35, dB = -depth - 2.4, drop = Math.max(0, gl - yG);
    const NR = Math.max(1, Math.round(drop / 0.16)), RH2 = drop / NR, TD = 0.3, d1F = dA - 1.4, d2F = d1F - NR * TD;   // the flight runs from d1F down to d2F
    const yAt = (d) => d >= d1F ? gl : d <= d2F ? yG : gl - Math.ceil((d1F - d) / TD - 1e-6) * RH2;   // the tread level at d
    fbox('wall', pa, pb, gl - 1.6, gl, d1F, dA); fbox('flags', pa, pb, gl, gl + 0.06, d1F, dA);                       // the landing
    for (let k = 0; k < NR; k++) { const da = d1F - k * TD, db = da - TD, yk = gl - (k + 1) * RH2;
      fbox('wall', pa, pb, yk - 1.6, yk, db, da); fbox('flags', pa, pb, yk, yk + 0.06, db, da + 0.02); }            // each step: brick under, a stone tread with a little nosing
    fbox('wall', pa, pb, yG - 1.6, yG, dB, d2F); fbox('flags', pa, pb, yG, yG + 0.06, dB, d2F);                       // level to the garden
    // the low wall on the garden side and the tall railing wall on the school side follow the steps' line in one smooth slope (they
    // stepped down in half-metre blocks: "this is all jaggedy, this rail, this wall"), each a sloped block with a sloped rail on it
    const slab4 = (k, sa, sb, dS, dE, ybS, ytS, ybE, ytE) => {   // a block from sa to sb across, from d = dS (heights ybS..ytS) to d = dE (ybE..ytE)
      const P = (sx, y, d) => new THREE.Vector3(sx, gF + y, sg * d).applyMatrix4(M4).add(new THREE.Vector3(F0[0], 0, F0[1]));
      const v = [P(sa, ybS, dS), P(sb, ybS, dS), P(sb, ytS, dS), P(sa, ytS, dS), P(sa, ybE, dE), P(sb, ybE, dE), P(sb, ytE, dE), P(sa, ytE, dE)];
      const c = v.reduce((m, q) => m.add(q), new THREE.Vector3()).multiplyScalar(1 / 8), pos = [];
      for (const f of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]]) for (const [i0, i1, i2] of [[f[0], f[1], f[2]], [f[0], f[2], f[3]]]) {
        const A = v[i0], Bv = v[i1], C = v[i2], n = new THREE.Vector3().subVectors(Bv, A).cross(new THREE.Vector3().subVectors(C, A)), mid = A.clone().add(Bv).add(C).multiplyScalar(1 / 3);
        (n.dot(mid.sub(c)) >= 0 ? [A, Bv, C] : [A, C, Bv]).forEach(q => pos.push(q.x, q.y, q.z)); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const uv = []; for (let q = 0; q < pos.length; q += 3) uv.push((pos[q] + pos[q + 2]) / 3.15, pos[q + 1] / 3.15); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); add(k, g); };
    const lineY = (d) => d >= d1F ? gl : d <= d2F ? yG : gl + (d - d1F) / (d1F - d2F) * drop;   // the steps' nosing line, smooth
    for (const [dS, dE] of [[dA, d1F], [d1F, d2F], [d2F, dB]]) {
      const yS = lineY(dS), yE = lineY(dE);
      slab4('wall', pa - 0.22, pa, dS, dE, yG - 1.6, yS + 0.5, yG - 1.6, yE + 0.5); slab4('stone', pa - 0.25, pa + 0.03, dS, dE, yS + 0.5, yS + 0.56, yE + 0.5, yE + 0.56);
      slab4('steel', pa - 0.145, pa - 0.075, dS, dE, yS + 1.06, yS + 1.11, yE + 1.06, yE + 1.11);
      slab4('wall', s1 - 0.18, s1 + 0.02, dS, dE, yG - 1.2, yS + 0.3, yG - 1.2, yE + 0.3);
      slab4('steel', s1 - 0.11, s1 - 0.06, dS, dE, yS + 1.72, yS + 1.78, yE + 1.72, yE + 1.78);
    }
    for (let d = dA - 0.25; d > dB + 0.05; d -= 1.0) { const y = lineY(d); fbox('steel', pa - 0.14, pa - 0.08, y + 0.56, y + 1.1, d - 0.03, d + 0.03); }   // posts
    for (let d = -0.3; d > -depth - 4; d -= 0.125) { const y = lineY(d); fbox('steel', s1 - 0.1, s1 - 0.07, y + 0.3, y + 1.74, d - 0.012, d + 0.012); }   // the tall railing's bars
    void yAt;
    // the bike store against the boundary: steel frame, timber slat back, a sedum roof, Sheffield stands
    const ba = pb + 0.25, bb = s1 - 0.42, bd0 = d2F - 0.35, bd1 = Math.max(dB + 0.6, bd0 - 7.0), by = yG;   // beside the level part of the path, at the garden's level
    fbox('wall', ba, bb + 0.3, by - 1.6, by - 0.02, bd1 - 0.3, bd0 + 0.3); fbox('flags', ba, bb + 0.3, by - 0.02, by + 0.04, bd1 - 0.3, bd0 + 0.3);
    for (let d = bd0; d >= bd1 - 0.01; d -= (bd0 - bd1) / 4) { for (const x of [ba + 0.05, bb - 0.05]) fbox('steel', x - 0.05, x + 0.05, by, by + 2.3, d - 0.05, d + 0.05); }
    fbox('steel', ba - 0.05, bb + 0.1, by + 2.3, by + 2.42, bd1 - 0.15, bd0 + 0.15); fbox('sedum', ba, bb + 0.05, by + 2.42, by + 2.5, bd1 - 0.1, bd0 + 0.1);
    for (let d = bd0 - 0.1; d > bd1 + 0.05; d -= 0.16) fbox('timber', bb - 0.06, bb, by + 0.1, by + 2.25, d - 0.05, d + 0.05);
    for (let d = bd0 - 0.6; d > bd1 + 0.3; d -= 0.9) { for (const e of [-0.28, 0.28]) fbox('steel', ba + 0.35, ba + 0.39, by, by + 0.8, d + e - 0.02, d + e + 0.02); fbox('steel', ba + 0.35, ba + 0.39, by + 0.76, by + 0.82, d - 0.3, d + 0.3); }
    // (the railing along the neighbour's side is the smooth sloped wall and bars above)
  }
  // materials (none of these are cut by the floor section, which belongs to the apartment building)
  const plain = (m, o = {}) => { const c = m.clone(); c.clippingPlanes = null; c.side = THREE.FrontSide; Object.assign(c, o); return c; };
  const brick = plain(M.cBrick || M.brick, { side: THREE.DoubleSide });
  const mats = {
    wall: brick, brickF: brick, plinth: plain(M.brick2 || M.cBrickOld || brick), stone: plain(M.stone), white: new THREE.MeshStandardMaterial({ color: '#efebe2', roughness: 0.62 }), slate: plain(M.slate || M.cSlate, { side: THREE.DoubleSide }),
    yellow: M.lineYellow || new THREE.MeshStandardMaterial({ color: '#e8c33a', roughness: 0.6 }),
    lead: new THREE.MeshStandardMaterial({ color: '#3c4043', roughness: 0.55, metalness: 0.35 }),
    kerbFace: plain(M.kerb || M.stone, { side: THREE.DoubleSide }),
    glass: M.glass, glassDark: new THREE.MeshStandardMaterial({ color: '#1b1c1e', roughness: 0.8 }),
    frame: new THREE.MeshStandardMaterial({ color: '#2a2827', roughness: 0.5, metalness: 0.3 }),
    door: new THREE.MeshStandardMaterial({ color: '#1f3a2e', roughness: 0.45, metalness: 0.1 }),
    steel: new THREE.MeshStandardMaterial({ color: '#1f2225', roughness: 0.42, metalness: 0.6 }),
    brass: new THREE.MeshStandardMaterial({ color: '#c9a24f', roughness: 0.3, metalness: 1 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#ffe2b0', emissive: new THREE.Color('#ffcf88'), emissiveIntensity: 0.6, roughness: 0.4 }),
    pot: new THREE.MeshStandardMaterial({ color: '#33363a', roughness: 0.6, metalness: 0.2 }),
    flSoil: new THREE.MeshStandardMaterial({ color: '#3b2f25', roughness: 0.95 }),
    flags: (() => { const m = plain(M.paving); m.color = new THREE.Color('#d8cdb8'); return m; })(),
    sedum: new THREE.MeshStandardMaterial({ color: '#6e7f3e', roughness: 0.95 }),
    timber: new THREE.MeshStandardMaterial({ color: '#8a6a48', roughness: 0.8 }),
  };
  for (const [k, list] of Object.entries(G)) {
    const g = mergeGeometries(list.map(x => { if (!x.attributes.uv) x.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2)); if (!x.attributes.normal) x.computeVertexNormals(); return x; }), false);
    if (!g) continue;
    if (k === 'wall' || k === 'brickF' || k === 'plinth') {   // brick-sized UVs along each face
      g.computeVertexNormals(); const p = g.attributes.position, nn = g.attributes.normal, uv = new Float32Array(p.count * 2);
      for (let i = 0; i < p.count; i++) { const ax = Math.abs(nn.getX(i)), az = Math.abs(nn.getZ(i)), ay = Math.abs(nn.getY(i)); const hz = ay > 0.7; uv[2 * i] = (hz ? p.getX(i) : ax > az ? p.getZ(i) : p.getX(i)) / 2.2; uv[2 * i + 1] = (hz ? p.getZ(i) : p.getY(i)) / 2.2; }
      g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    }
    const m = new THREE.Mesh(g, mats[k] || mats.stone); m.castShadow = !['glass', 'flags'].includes(k); m.receiveShadow = true; m.name = 'seaton_' + k; group.add(m);
  }
  // THE PRINT HOUSE in white letters, centred on the raised parapet and filling it
  {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 192; const x = c.getContext('2d');
    x.fillStyle = '#f2ede4'; x.textAlign = 'center'; x.textBaseline = 'middle';
    let fs = 150; x.font = `700 ${fs}px "Archivo", "Helvetica Neue", Arial, sans-serif`; const tw = x.measureText('THE PRINT HOUSE').width; if (tw > 1960) { fs = Math.floor(fs * 1960 / tw); x.font = `700 ${fs}px "Archivo", "Helvetica Neue", Arial, sans-serif`; }
    x.fillText('THE PRINT HOUSE', 1024, 100);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const sw = Math.min((p1 - p0) * 0.9, 0.95 * 2048 / 192), m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw * 192 / 2048), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.2, roughness: 0.7 }));
    const sc = (p0 + p1) / 2;
    m.position.set(F0[0] + dx * sc + nx * 0.42, gF + H + 0.58, F0[1] + dz * sc + nz * 0.42); m.rotation.y = Math.atan2(nx, nz); m.name = 'seatonSign';
    group.add(m);
  }
  group.userData = { front: { F0, F1, nx, nz, gF, top }, keep };
  return group;
}

// "THE PRINT HOUSE" in white letters on Seaton House's parapet, as in the CGI of the Wellington Street frontage
export function buildSeatonSign(groundAt) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 112; const x = c.getContext('2d');
  x.fillStyle = '#f4efe6'; x.font = '600 84px "Archivo", "Helvetica Neue", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.shadowColor = 'rgba(0,0,0,.25)'; x.shadowBlur = 4; x.fillText('THE PRINT HOUSE', 512, 60);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 0.94), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.2, roughness: 0.6 }));
  const mx = -26.5, mz = 213, nx = 0.96, nz = 0.28;
  m.position.set(mx + nx * 0.42, groundAt(mx + nx * 3, mz + nz * 3) + 7.6, mz + nz * 0.42); m.rotation.y = Math.atan2(nx, nz); m.name = 'seatonSign';
  return m;
}
