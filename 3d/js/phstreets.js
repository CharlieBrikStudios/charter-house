// Streets round The Print House (Charlie's video, 18 Nov: "pavements, street lamps, fresh tarmac and road markings like
// Charter House"). Fletcher Street and Wellington Street from the OpenStreetMap centre lines (roads.json): a fresh tarmac
// surface, granite kerbs, double yellow lines both sides (as the architect's CGIs), a dashed white centre line on Wellington
// Street, give-way lines where Fletcher Street meets it, and Victorian lamp posts along the far pavements. Levels come from the
// ground (1 m LiDAR). Anything that would fall inside the Print House's walled plot, Seaton House or its forecourt is left out.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeFlora } from './flora.js?v=1796680000';

const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };

export function buildPHStreets(M, roads, groundAt, { centre, radius = 85, keepOut = [], blds = [], lampHeads = [], names = /Fletcher Street|Wellington Street/, pave = false, yellows = true, farPave = null, through = null, corners = 0, cornerPave = false, lampAvoid = [], lampAvoidAll = false, kerbBack = null } = {}) {
  const group = new THREE.Group(); group.name = 'phStreets';
  const kerbBacks = [];   // each straight kerb's back edge [x, z, top y, road dir x, z], for paving that has to meet it
  const G = {}; const add = (k, g) => (G[k] ||= []).push(g.index ? g.toNonIndexed() : g);
  const near = (x, z) => Math.hypot(x - centre[0], z - centre[1]) < radius;
  const blocked = (x, z) => keepOut.some(P => inPoly(P, x, z));
  const inBld = (x, z) => blds.some(b => b.bb && x > b.bb[0] && x < b.bb[2] && z > b.bb[1] && z < b.bb[3] && inPoly(b.p, x, z));
  for (const b of blds) if (!b.bb) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of b.p) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } b.bb = [x0, z0, x1, z1]; }
  const sel = roads.filter(r => names.test(r.n || '') && r.c.some(([x, z]) => near(x, z)));
  // a street that runs straight on through a junction (Wellington Street past the end of Fletcher Street) is drawn as one line,
  // so the side across from the junction keeps an unbroken kerb, pavement and double yellows (360 drafts, round 1)
  if (through) for (let again = true; again;) {
    again = false;
    for (let i = 0; i < sel.length && !again; i++) for (let j = i + 1; j < sel.length && !again; j++) {
      const a = sel[i], b = sel[j]; if (a.n !== b.n || !through.test(a.n || '')) continue;
      for (const ea of [0, 1]) for (const eb of [0, 1]) {
        if (again) break;
        const A = ea ? a.c[a.c.length - 1] : a.c[0], Bp = eb ? b.c[b.c.length - 1] : b.c[0]; if (Math.hypot(A[0] - Bp[0], A[1] - Bp[1]) > 0.5) continue;
        const A2 = ea ? a.c[a.c.length - 2] : a.c[1], B2 = eb ? b.c[b.c.length - 2] : b.c[1];
        const ua = [A2[0] - A[0], A2[1] - A[1]], ub = [B2[0] - A[0], B2[1] - A[1]];
        if ((ua[0] * ub[0] + ua[1] * ub[1]) / (Math.hypot(...ua) * Math.hypot(...ub)) > -0.8) continue;   // straight on only
        const ca = ea ? a.c : [...a.c].reverse(), cb = eb ? [...b.c].reverse() : b.c;
        sel.splice(j, 1); sel[i] = { ...a, c: [...ca, ...cb.slice(1)] }; again = true;
      }
    }
  }
  // junction nodes: ends shared by two or more of the streets (markings stop short of them)
  const ends = []; for (const r of roads) if (!['footway', 'path', 'steps', 'cycleway'].includes(r.k)) ends.push(r.c[0], r.c[r.c.length - 1]);
  const nodeCount = (p) => ends.filter(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 0.5).length;
  // a strip draped on the ground: samples [{x, z, tx, tz, s}], offset from the centre line, width, lift, uv scale
  const strip = (S, off, w, lift, k, uvs = 3, test = true) => {
    let run = [];
    const flush = () => {
      if (run.length < 2) { run = []; return; }
      // wide strips get a vertex every 0.5 m across as well as along, each on the ground: with only the two edges sampled, the
      // LiDAR ground's camber and humps poked up through the middle of the road as grey patches (Charlie, 19 Nov)
      const pos = [], uv = [], idx = [], nc = Math.max(1, Math.ceil(w / 0.5)), rw = nc + 1;
      run.forEach((p, i) => {
        for (let c = 0; c <= nc; c++) { const o = off - w / 2 + w * c / nc, x = p.x - p.tz * o, z = p.z + p.tx * o; pos.push(x, groundAt(x, z) + lift, z); uv.push((o - off + w / 2) / uvs, p.s / uvs); }
        if (i < run.length - 1) for (let c = 0; c < nc; c++) { const a = i * rw + c; idx.push(a, a + rw, a + 1, a + 1, a + rw, a + rw + 1); }
      });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      if (g.attributes.normal.getY(0) < 0) { const ix = g.index; for (let q = 0; q < ix.count; q += 3) { const t = ix.getX(q + 1); ix.setX(q + 1, ix.getX(q + 2)); ix.setX(q + 2, t); } g.computeVertexNormals(); }
      add(k, g);
      // a raised strip (the pavements) gets a face down to the ground round its edges, wound to look outwards, so its edge never shows
      // as a black lip over the road where no kerb runs in front of it (Charlie, 1 Dec: "the pavement is still messed up here")
      if (lift >= 0.06) {
        const V = (i, c) => [pos[3 * (i * rw + c)], pos[3 * (i * rw + c) + 1], pos[3 * (i * rw + c) + 2]], sp = [], si = [], suv = [];
        // the back edge and the ends ramp down over 0.45 m, in the flags' own texture: a sheer face there read as a black line along
        // the pavement wherever the ground beyond is paved too (Buxton, 16 Dec); the kerb side keeps its sheer face behind the kerb
        const outerC = Math.abs(off - w / 2) > Math.abs(off + w / 2) ? 0 : nc;
        const face = (P, Q, ox, oz, ramp = false) => { const b = sp.length / 3, ol = Math.hypot(ox, oz) || 1, rx = ramp ? ox / ol * 0.45 : 0, rz = ramp ? oz / ol * 0.45 : 0;
          const gp = groundAt(P[0] + rx, P[2] + rz) + (ramp ? 0.005 : -0.05), gq = groundAt(Q[0] + rx, Q[2] + rz) + (ramp ? 0.005 : -0.05); sp.push(...P, ...Q, Q[0] + rx, gq, Q[2] + rz, P[0] + rx, gp, P[2] + rz);
          const s0 = sp.length / 3 - 4; suv.push(P[0] / uvs, P[2] / uvs, Q[0] / uvs, Q[2] / uvs, (Q[0] + rx) / uvs, (Q[2] + rz) / uvs, (P[0] + rx) / uvs, (P[2] + rz) / uvs);
          const ex = Q[0] - P[0], ez = Q[2] - P[2]; if (ez * ox - ex * oz >= 0) si.push(b, b + 1, b + 2, b, b + 2, b + 3); else si.push(b, b + 2, b + 1, b, b + 3, b + 2); };
        const L = run.length - 1;
        for (let i = 0; i < L; i++) for (const c of [0, nc]) { const P = V(i, c), Q = V(i + 1, c), O = V(i, nc - c); face(P, Q, P[0] - O[0], P[2] - O[2], c === outerC); }
        for (const [i, i2] of [[0, 1], [L, L - 1]]) for (let c = 0; c < nc; c++) { const P = V(i, c), Q = V(i, c + 1), O = V(i2, c); face(P, Q, P[0] - O[0], P[2] - O[2], true); }
        const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(suv, 2)); sg.setIndex(si); sg.computeVertexNormals(); add(k, sg);
      }
      run = [];
    };
    for (const p of S) { const x = p.x - p.tz * off, z = p.z + p.tx * off; if (test && (blocked(x, z) || inBld(x, z))) flush(); else run.push(p); }
    flush();
  };
  const kerb = (S, off, side, me, pad = 0.1, force = false) => {   // a granite kerb: its face towards the road and a 0.15 m top
    const pos = [], idx = [], back = []; let n = 0;
    const flush = () => { if (n >= 2) {
      // end caps: the open end of a kerb run showed as a black notch (Charlie, 1 Dec); its profile closed, facing out along the run
      for (const [e, e2] of [[0, 1], [n - 1, n - 2]]) { const b = pos.length / 3, P = (q) => [pos[3 * q], pos[3 * q + 1], pos[3 * q + 2]], o0 = P(e * 3), o1 = P(e2 * 3), ib = P(e * 3 + 2);
        pos.push(ib[0], o0[1], ib[2]); const ids = [e * 3, e * 3 + 1, e * 3 + 2, b], Pt = ids.map(P), dx = o0[0] - o1[0], dz = o0[2] - o1[2];
        for (const [a, bb, c] of [[0, 1, 2], [0, 2, 3]]) { const u = [Pt[bb][0] - Pt[a][0], Pt[bb][1] - Pt[a][1], Pt[bb][2] - Pt[a][2]], v = [Pt[c][0] - Pt[a][0], Pt[c][1] - Pt[a][1], Pt[c][2] - Pt[a][2]], nx = u[1] * v[2] - u[2] * v[1], nz = u[0] * v[1] - u[1] * v[0];
          if (nx * dx + nz * dz >= 0) idx.push(ids[a], ids[bb], ids[c]); else idx.push(ids[a], ids[c], ids[bb]); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos.splice(0), 3)); g.setIndex(idx.splice(0)); g.computeVertexNormals(); add('kerb', g);
      if (!force) kerbBacks.push({ name: me && me.r ? me.r.n || '' : '', pts: back.slice() }); } pos.length = 0; idx.length = 0; back.length = 0; n = 0; };
    for (const p of S) {
      const x = p.x - p.tz * off, z = p.z + p.tx * off, x2 = p.x - p.tz * (off + side * 0.15), z2 = p.z + p.tx * (off + side * 0.15);
      if (!force && (blocked(x2, z2) || inBld(x2, z2) || blocked(x, z) || onOther(x, z, me, pad))) { flush(); continue; }
      const y = groundAt(x, z);
      pos.push(x, y - 0.02, z, x, y + 0.11, z, x2, y + 0.11, z2); back.push([x2, z2, y + 0.11, (x - x2) / 0.15, (z - z2) / 0.15]);   // the back edge, and the way to the road
      if (n > 0) { const a = (n - 1) * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
      n++;
    }
    flush();
  };
  const lamp = (x, z) => {
    const gy = groundAt(x, z);
    const prof = [[0.16, 0], [0.16, 0.25], [0.11, 0.4], [0.07, 0.6], [0.058, 3.3], [0.05, 3.6], [0.045, 4.4], [0.07, 4.5], [0, 4.55]];   // no collar ring part-way up (26 Nov)
    const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 12); g.translate(x, gy, z); add('post', g);
    const cage = new THREE.BoxGeometry(0.44, 0.07, 0.44); cage.translate(x, gy + 4.585, z); add('post', cage);
    const cap = new THREE.ConeGeometry(0.34, 0.32, 4); cap.rotateY(Math.PI / 4); cap.translate(x, gy + 5.33, z); add('post', cap);
    const glass = new THREE.CylinderGeometry(0.24, 0.17, 0.58, 4, 1); glass.rotateY(Math.PI / 4); glass.translate(x, gy + 4.9, z); add('glow', glass);
    lampHeads.push(new THREE.Vector3(x, gy + 4.9, z));
  };
  const lamps = [];
  // every street's centre line, smoothed and sampled every 0.5 m (kerbs, lines and lamps stay off the other streets' tarmac)
  const SM = sel.map(r => {
    const C = new THREE.CatmullRomCurve3(r.c.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    const Ltot = C.getLength(), N = Math.max(4, Math.ceil(Ltot / 0.5)), all = [];
    for (let i = 0; i <= N; i++) { const t = i / N, p = C.getPointAt(t), tg = C.getTangentAt(t); all.push({ x: p.x, z: p.z, tx: tg.x, tz: tg.z, s: t * Ltot }); }
    return { r, C, Ltot, N, all, hw: r.w / 2 + 0.5 };
  });
  // on another street's tarmac (or within pad of its edge): the nearest centre-line sample decides, and a point past the end of a
  // street that stops at a junction is not on it (the kerb across the junction from a side road no longer breaks)
  const onOther = (x, z, me, pad = 0.1) => SM.some(o => {
    if (o === me) return false; let bi = -1, bd = 1e9;
    for (let i = 0; i < o.all.length; i++) { const p = o.all[i]; if (Math.abs(p.x - x) > o.hw + pad + 0.6 || Math.abs(p.z - z) > o.hw + pad + 0.6) continue; const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; bi = i; } }
    if (bi < 0 || bd >= o.hw + pad) return false;
    const p = o.all[bi], along = (x - p.x) * p.tx + (z - p.z) * p.tz;
    return !((bi === 0 && along < -0.3) || (bi === o.all.length - 1 && along > 0.3));
  });
  // the junctions: a disc of tarmac over each mouth, where the streets' strips leave gaps
  { const seen = [];
    for (const m of SM) for (const e of [m.r.c[0], m.r.c[m.r.c.length - 1]]) {
      if (!near(e[0], e[1]) || seen.some(q => Math.hypot(q[0] - e[0], q[1] - e[1]) < 1)) continue;
      const meet = SM.filter(o => o.all.some(p => Math.hypot(p.x - e[0], p.z - e[1]) < 0.6)); if (meet.length < 2) continue;   // lines that end here or run through
      seen.push(e); const R = Math.max(...meet.map(o => o.hw)) + 1.2, g = new THREE.RingGeometry(0.02, R, 28, Math.ceil(R / 0.5)); g.rotateX(-Math.PI / 2);   // rings every 0.5 m, so it follows the ground
      const pp = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i) + e[0], z = pp.getZ(i) + e[1]; pp.setXYZ(i, x, groundAt(x, z) + 0.011, z); uv.setXY(i, x / 7, z / 7); }
      g.computeVertexNormals(); add('tarmac', g);
    } }
  // runs of consecutive samples that pass a test (a strip never bridges a gap, such as the mouth of a side road)
  const runsOf = (S, ok) => { const out = []; let run = []; for (const p of S) { if (ok(p)) run.push(p); else { if (run.length > 1) out.push(run); run = []; } } if (run.length > 1) out.push(run); return out; };
  const kp = (p, o) => [p.x - p.tz * o, p.z + p.tx * o];   // the point at offset o from a centre-line sample
  const paveHash = new Map();   // centre line samples of the flags laid so far, by street
  const onPave = (x, z, me) => { const i0 = Math.floor(x / 4), j0 = Math.floor(z / 4); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) for (const [a, b, m] of paveHash.get(`${i},${j}`) || []) if (m !== me && Math.hypot(a - x, b - z) < 1.05) return true; return false; };
  const cpad = corners || 0.1;   // with rounded corners the kerbs and lines stop where each corner's curve begins
  for (const me of SM) {
    const { r, C, Ltot, N, all, hw } = me;
    const S = all.filter(p => near(p.x, p.z)); if (S.length < 4) continue;
    const jA = nodeCount(r.c[0]) > 1, jB = nodeCount(r.c[r.c.length - 1]) > 1;
    const mk = S.filter(p => (!jA || p.s > 7) && (!jB || p.s < Ltot - 7));   // markings stop short of the junctions
    strip(S, 0, hw * 2, 0.012, 'tarmac', 7, false);
    for (const sd of [-1, 1]) {
      kerb(S, sd * hw, sd, me, cpad);
      // a 0.6 m strip of flags just under the kerb top along its back, where a building's own paving stops short of a curving
      // kerb (Charlie, 30 Nov round 13, junction: "the dark slot" between Seaton House's flags and the kerb on Fletcher Street,
      // and the bare ground where the flags end by the Print House's wall)
      if (kerbBack && kerbBack.names.test(r.n || '')) for (const run of runsOf(S, p => !onOther(...kp(p, sd * hw), me, cpad) && kerbBack.near(...kp(p, sd * (hw + 0.45)))))
        strip(run, sd * (hw + 0.45), 0.6, 0.10, 'pave', 2.4);
      // double yellows: with rounded corners they run right up to each corner and on round it (360 drafts, round 1: "no gaps")
      const ys = corners ? runsOf(S, p => !onOther(...kp(p, sd * hw), me, cpad)) : [mk];
      if (yellows) for (const run of ys) for (const o of [hw - 0.3, hw - 0.45]) strip(run, sd * o, 0.08, 0.026, 'yellow', 1, false);   // never cut by a building's keep-out (one of the pair went missing along Seaton House; Charlie, 26 Nov round 9: "make sure the lines are double all this way")
      // never across another street's tarmac: at a junction the flags stopped dead in the next road as a pale stub (Charlie, 16 Dec)
      // and never laid over another street's flags: two layers at slightly different heights showed a dark edge line across
      // the pavement where streets meet on a slope (Buxton, 16 Dec; 'one pavement surface only', 25 Nov)
      const clearRd = (p) => [0.2, 1.15, 2.1].every(o => { const [x, z] = kp(p, sd * (hw + o)); return !onOther(x, z, me, 0.2) && !onPave(x, z, me); });
      const lay = (run) => { strip(run, sd * (hw + 1.15), 2.0, 0.11, 'pave', 2.4); for (const q of run) { const [x, z] = kp(q, sd * (hw + 1.15)); const key = `${Math.floor(x / 4)},${Math.floor(z / 4)}`; (paveHash.get(key) || paveHash.set(key, []).get(key)).push([x, z, me]); } };
      if (pave) for (const run of runsOf(S, clearRd)) lay(run);   // freshly laid flags behind the kerb (Oldham Street Lofts, Charlie 19 Nov)
      // one side only: the pavement across the street from a building, unbroken along a stretch (Charlie's video, 19 Nov, 8:22:
      // "a continuous pavement down this side of the street here, opposite"); runs of samples on the far side within reach
      for (const fp of [].concat(farPave || [])) if (fp.names.test(r.n || '')) {
        const far = (p) => { const s0 = fp.test ? (fp.test(...kp(p, sd * (hw + 1.15))) ? -1 : 1) : (fp.from[0] - p.x) * -p.tz + (fp.from[1] - p.z) * p.tx; return (s0 > 0 ? -1 : 1) === sd && Math.hypot(p.x - fp.at[0], p.z - fp.at[1]) < fp.reach && !onOther(...kp(p, sd * hw), me, cpad); };
        // where a building stands at the back of the kerb, a narrow strip of flags runs on in front of it, so the pavement no
        // longer stops and starts (360 drafts, round 1)
        const tight = (p) => { const [x, z] = kp(p, sd * (hw + 1.15)); return inBld(x, z) || blocked(x, z); };
        const SI = S.map((p, i) => ({ p, i })), near2 = (i) => [i - 1, i, i + 1].some(k => S[k] && far(S[k]) && tight(S[k]));
        for (const run of runsOf(SI, ({ p, i }) => far(p) && near2(i))) strip(run.map(q => q.p), sd * (hw + 0.5), 0.7, 0.11, 'pave', 2.4, false);
        for (const run of runsOf(S, p => far(p) && clearRd(p))) {
          lay(run);
          // lamp posts on this pavement, every ~26 m (none stand in the road or on grass)
          for (let k = 8; k < run.length - 4; k += 52) { const [x, z] = kp(run[k], sd * (hw + 0.6)); if (!inBld(x, z) && !lampAvoid.some(([a, b]) => Math.hypot(a - x, b - z) < 4) && !lamps.some(([a, b]) => Math.hypot(a - x, b - z) < 14)) { lamps.push([x, z]); lamp(x, z); } }
        }
      }
    }
    // the centre line on Wellington Street: diagram 1008 (40 mph or less), 4 m marks with 8 m gaps, 100 mm wide, carried on
    // across the mouth of Fletcher Street (it was 3 m on, 3 m off and stopped 7 m short of the junction)
    if (/Wellington/.test(r.n)) for (const run of runsOf(through ? S : mk, p => (p.s % 12) < 4)) strip(run, 0, 0.1, 0.026, 'white', 1);
    // give-way lines (diagram 1003) across Fletcher Street at its mouth: two broken lines of 600 mm marks and 300 mm gaps, 200 mm
    // wide, laid parallel to Wellington Street's kerb line just back from it (they were square to Fletcher Street, 4.2 m back)
    if (/Fletcher/.test(r.n)) for (const [j, at] of [[jA, 0], [jB, Ltot]]) {
      if (!j) continue; const end = r.c[at ? r.c.length - 1 : 0]; if (!near(end[0], end[1]) || !ends.some(q => Math.hypot(q[0] - end[0], q[1] - end[1]) < 0.5 && roads.some(rr => /Wellington/.test(rr.n || '') && (rr.c[0] === q || rr.c[rr.c.length - 1] === q)))) continue;
      const T = SM.find(o => o !== me && /Wellington/.test(o.r.n || '') && o.all.some(p => Math.hypot(p.x - end[0], p.z - end[1]) < 0.6)); if (!T) continue;
      let tp = T.all[0], bd = 1e9; for (const p of T.all) { const d = Math.hypot(p.x - end[0], p.z - end[1]); if (d < bd) { bd = d; tp = p; } }
      const back = C.getPointAt(at ? Math.max(0, (Ltot - 6) / Ltot) : Math.min(1, 6 / Ltot)), fx = back.x - end[0], fz = back.z - end[1], fl = Math.hypot(fx, fz), fdx = fx / fl, fdz = fz / fl;
      const ux = tp.tx, uz = tp.tz; let nx = -uz, nz = ux; if (nx * fdx + nz * fdz < 0) { nx = -nx; nz = -nz; }
      const c = nx * fdx + nz * fdz; if (c < 0.35) continue; const half = (r.w / 2) / c;
      for (const bk of [0, 0.4]) {
        const d = T.hw + 0.35 + bk, k0 = (d / c) * (fdx * ux + fdz * uz);
        for (let k = k0 - half + 0.35; k < k0 + half - 0.3; k += 0.9) {
          const cx = end[0] + nx * d + ux * k, cz = end[1] + nz * d + uz * k;
          const g = new THREE.PlaneGeometry(0.6, 0.2); g.rotateX(-Math.PI / 2); g.rotateY(Math.atan2(-uz, ux)); g.translate(cx, groundAt(cx, cz) + 0.027, cz); add('white', g);
        }
      }
    }
    // lamp posts every ~26 m on whichever pavement is clear of buildings and the Print House plot (with a far pavement, only on it)
    if (!farPave) for (let s0 = 6; s0 < Ltot; s0 += 26) {
      const p = all[Math.min(all.length - 1, Math.round(s0 / Ltot * N))]; if (!near(p.x, p.z)) continue;
      for (const sd of [1, -1]) {
        const o = sd * (hw + 0.9), x = p.x - p.tz * o, z = p.z + p.tx * o, x2 = p.x - p.tz * sd * (hw + 2.2), z2 = p.z + p.tx * sd * (hw + 2.2);
        if (blocked(x, z) || inBld(x, z) || inBld(x2, z2) || onOther(x, z, me) || (lampAvoidAll && lampAvoid.some(([a, b]) => Math.hypot(a - x, b - z) < 4)) || lamps.some(([a, b]) => Math.hypot(a - x, b - z) < 14)) continue;
        lamps.push([x, z]); lamp(x, z); break;
      }
    }
  }
  // rounded corners where a street ends at another (360 drafts, round 1: the kerbs and yellows stopped dead at the junction):
  // for each side of the ending street, its kerb line and the through street's kerb line are joined by a curve of about
  // 'corners' metres radius, with a kerb and double yellows round it and tarmac filled in behind the old square corner
  const cornerCurves = [];
  if (corners) for (const F of SM) for (const atEnd of [false, true]) {
    const e = atEnd ? F.r.c[F.r.c.length - 1] : F.r.c[0]; if (!near(e[0], e[1])) continue;
    const T = SM.find(o => o !== F && o.all.some(p => Math.hypot(p.x - e[0], p.z - e[1]) < 0.6)); if (!T) continue;
    const ordered = atEnd ? [...F.all].reverse() : F.all;
    let ti = 0, bd = 1e9; T.all.forEach((p, i) => { const d = Math.hypot(p.x - e[0], p.z - e[1]); if (d < bd) { bd = d; ti = i; } });
    for (const sd of [-1, 1]) {
      let P1 = null; for (const p of ordered) { const [x, z] = kp(p, sd * F.hw); if (!onOther(x, z, F, corners)) { P1 = { x, z, tx: atEnd ? p.tx : -p.tx, tz: atEnd ? p.tz : -p.tz }; break; } }
      if (!P1) continue;
      let P2 = null;
      for (const dir of [1, -1]) {
        const tp = T.all[ti], tl = [-tp.tz, tp.tx], fx = P1.x - e[0], fz = P1.z - e[1], sT = (fx * tl[0] + fz * tl[1]) > 0 ? 1 : -1;
        for (let i = ti; i >= 0 && i < T.all.length; i += dir) {
          const p = T.all[i], [x, z] = kp(p, sT * T.hw); if (onOther(x, z, T, corners)) continue;
          if ((x - e[0]) * (P1.x - e[0]) + (z - e[1]) * (P1.z - e[1]) > 0) P2 = { x, z, tx: dir * p.tx, tz: dir * p.tz };
          break;
        }
        if (P2) break;
      }
      if (!P2) continue;
      const det = P1.tx * P2.tz - P1.tz * P2.tx; if (Math.abs(det) < 0.15) continue;
      const dx = P2.x - P1.x, dz = P2.z - P1.z, a = (dx * P2.tz - dz * P2.tx) / det, b = (P1.tx * dz - P1.tz * dx) / det; if (a <= 0 || b <= 0 || a > 12 || b > 12) continue;
      const Cx = P1.x + P1.tx * a, Cz = P1.z + P1.tz * a, NS = 14, cv = []; let sl = 0;
      for (let i = 0; i <= NS; i++) {
        const t = i / NS, x = (1 - t) * (1 - t) * P1.x + 2 * (1 - t) * t * Cx + t * t * P2.x, z = (1 - t) * (1 - t) * P1.z + 2 * (1 - t) * t * Cz + t * t * P2.z;
        let tx = 2 * (1 - t) * (Cx - P1.x) + 2 * t * (P2.x - Cx), tz = 2 * (1 - t) * (Cz - P1.z) + 2 * t * (P2.z - Cz); const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
        if (i) sl += Math.hypot(x - cv[i - 1].x, z - cv[i - 1].z); cv.push({ x, z, tx, tz, s: sl });
      }
      const mid = cv[NS >> 1], side = ((-mid.tz) * (mid.x - Cx) + mid.tx * (mid.z - Cz)) > 0 ? 1 : -1;   // the kerb top faces away from the road
      cornerCurves.push({ P1: [P1.x, P1.z], P2: [P2.x, P2.z], C: [Cx, Cz], cv: cv.map(p => [p.x, p.z]) });
      // the tarmac in the old square corner, laid on the ground in rings every 0.4 m from the corner point to the curve: one fan of
      // long flat triangles cut under and over the road's own tarmac and left a black slit by the end of the curve (Charlie, 27 Nov
      // round 10, at the junction: "this line on the floor, this black line")
      { const pos = [], idx = [];
        // and a second fan from the junction's centre out to the curve: the straight edges of the first one did not follow the curved
        // street, and a thin sliver of ground showed through as a black slit by the car park corner
        const fans = [[Cx, Cz], [e[0], e[1]]]; let base = 0;
        for (const [ox, oz] of fans) { const NRf = Math.max(2, Math.ceil(Math.max(...cv.map(p => Math.hypot(p.x - ox, p.z - oz))) / 0.4));
          for (let j = 0; j <= NRf; j++) for (const p of cv) { const f = j / NRf, x = ox + (p.x - ox) * f, z = oz + (p.z - oz) * f; pos.push(x, groundAt(x, z) + (ox === Cx ? 0.012 : 0.011), z); }
          const nc = cv.length; for (let j = 0; j < NRf; j++) for (let i = 0; i < nc - 1; i++) { const a = base + j * nc + i; idx.push(a, a + nc, a + 1, a + 1, a + nc, a + nc + 1); }
          base += (NRf + 1) * nc; }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.filter((_, k) => k % 3 !== 1).map(v => v / 7), 2)); g.setIndex(idx); g.computeVertexNormals();
        if (g.attributes.normal.getY(0) < 0) { const ix = g.index; for (let q = 0; q < ix.count; q += 3) { const t = ix.getX(q + 1); ix.setX(q + 1, ix.getX(q + 2)); ix.setX(q + 2, t); } g.computeVertexNormals(); }
        add('tarmac', g); }
      kerb(cv, 0, side, null, -1, true);   // the whole way round, even past a building's own paving (it stopped short by Seaton House)
      if (yellows) for (const o of [0.3, 0.45]) strip(cv, -side * o, 0.08, 0.026, 'yellow', 1);
      // the paved corner behind the curved kerb: everything between the curve and the two pavements' back lines, laid as one
      // piece at kerb-top level with a 2% rise to the back (360 drafts, round 1: a strip here left a hole by the Print House
      // door). Where the corner meets the Print House paving it reaches back to the building.
      if (cornerPave) {
        const out = (p) => [-p.tz * side, p.tx * side];   // away from the road
        const o1 = out(cv[0]), o2 = out(cv[NS]), [mx, mz] = [mid.x + out(mid)[0] * 2.5, mid.z + out(mid)[1] * 2.5];
        const W = blocked(mx, mz) || inBld(mx, mz) ? 3.4 : 2.15;
        const A = [P1.x + o1[0] * W, P1.z + o1[1] * W], Bv = [P2.x + o2[0] * W, P2.z + o2[1] * W];
        const d2 = P1.tx * P2.tz - P1.tz * P2.tx, ex = Bv[0] - A[0], ez = Bv[1] - A[1], aa = (ex * P2.tz - ez * P2.tx) / d2;
        const Cq = Math.abs(d2) > 0.15 && aa > -W && aa < 20 ? [A[0] + P1.tx * aa, A[1] + P1.tz * aa] : [(A[0] + Bv[0]) / 2, (A[1] + Bv[1]) / 2];
        const ring = [[...A, 1], ...cv.map(p => [p.x, p.z, 0]), [...Bv, 1]], pos = [], yy = (x, z, back) => groundAt(x, z) + 0.11;
        cornerCurves[cornerCurves.length - 1].pave = [Cq, A, ...cv.map(p => [p.x, p.z]), Bv];   // the area it paves, for trimToCorners   // level with the flags it meets (the 2% rise to the back left a lip; Charlie, 26 Nov round 9)
        const cy = yy(Cq[0], Cq[1], true);
        for (let i = 0; i + 1 < ring.length; i++) { const a = ring[i], b = ring[i + 1]; pos.push(Cq[0], cy, Cq[1], a[0], yy(a[0], a[1], a[2]), a[1], b[0], yy(b[0], b[1], b[2]), b[1]); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
        { const pp = g.attributes.position, nn = g.attributes.normal; for (let q = 0; q < pp.count; q += 3) if (nn.getY(q) < 0) { const tx = pp.getX(q + 1), ty = pp.getY(q + 1), tz = pp.getZ(q + 1); pp.setXYZ(q + 1, pp.getX(q + 2), pp.getY(q + 2), pp.getZ(q + 2)); pp.setXYZ(q + 2, tx, ty, tz); } g.computeVertexNormals(); }
        g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.filter((_, k) => k % 3 !== 1).map(v => v / 2.4), 2));
        add('pave', g);
      }
    }
  }
  const tarmac = M.asphalt.clone(); tarmac.color = new THREE.Color('#a4a6ab'); tarmac.roughness = 0.88; tarmac.polygonOffset = true; tarmac.polygonOffsetFactor = -1;
  const pv = (M.paving || M.stone).clone(); pv.color = new THREE.Color('#d9d6cf'); pv.polygonOffset = true; pv.polygonOffsetFactor = -1;
  // the lines sit 1.4 cm above the tarmac, and the tarmac is pulled forward to beat the ground: at low angles that hid them in
  // dashes (Charlie, 19 Nov: "an error with the double yellow lines"), so the lines are pulled forward further still
  const lineMat = (m) => { const c = m.clone(); c.polygonOffset = true; c.polygonOffsetFactor = -3; c.polygonOffsetUnits = -3; return c; };
  const mats = { pave: pv, tarmac, kerb: M.kerb || M.stone, yellow: lineMat(M.lineYellow), white: lineMat(M.lineWhite), post: M.timberBlack || new THREE.MeshStandardMaterial({ color: '#1d1f21', roughness: 0.5, metalness: 0.4 }), glow: M.lampGlow };
  for (const [k, list] of Object.entries(G)) {
    const g = mergeGeometries(list.map(x => { if (!x.attributes.uv) x.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2)); return x; }), false); if (!g) continue;
    const m = new THREE.Mesh(g, mats[k]); m.receiveShadow = true; m.castShadow = k === 'post' || k === 'kerb'; m.name = 'phst_' + k; group.add(m);
  }
  group.userData.corners = cornerCurves; group.userData.kerbBacks = kerbBacks;
  return group;
}

// Paving built by a building (Seaton House's flags along Wellington Street and its forecourt on Fletcher Street) ran on square
// past the start of the street's rounded corner, so it stuck out over the road with a dark slot under its end (Charlie, 27 Nov
// round 10: "still got these corners here... do a curved pavement around this edge"). In the corner, past the start of the curve,
// every piece of that paving lying wholly out over the road or on the street's own corner paving is taken out; that paving, at the
// same level (the building's flags ease down to it), and its curved kerb, laid the whole way round, fill the corner.
export function trimToCorners(obj, corners, names = /^seaton_(flags|kerbFace)$/, groundAt = null) {
  // Each piece is cut exactly on the corner paving's two end lines (from the start of the curve straight back across the
  // pavement): the part towards the old square corner goes, the rest stays, so the flags meet the corner paving edge to edge.
  // Taking whole pieces out left a black slot where a long piece stopped short (Charlie, 27 Nov round 11: "once you can fix
  // these... a bit of an edge gap"); a piece left whole stood up over the yellow lines as a flap.
  if (!corners || !corners.length) return 0;
  const C = corners.filter(c => c.pave).map(c => {
    const [P1x, P1z] = c.P1, [P2x, P2z] = c.P2, [Cx, Cz] = c.C, A = c.pave[1], Bv = c.pave[c.pave.length - 1];
    const line = (px, pz, qx, qz) => { const dx = qx - px, dz = qz - pz, s = Math.sign(dx * (Cz - pz) - dz * (Cx - px)) || 1; return (x, z) => -s * (dx * (z - pz) - dz * (x - px)); };   // > 0 away from the corner
    const R = Math.max(Math.hypot(Cx - P1x, Cz - P1z), Math.hypot(Cx - P2x, Cz - P2z), Math.hypot(A[0] - Cx, A[1] - Cz), Math.hypot(Bv[0] - Cx, Bv[1] - Cz)) + 2;
    const L1 = Math.hypot(A[0] - P1x, A[1] - P1z) || 1, L2 = Math.hypot(Bv[0] - P2x, Bv[1] - P2z) || 1;
    // the corner paving's height along each end edge, as its triangles have it (straight between the edge's two ends)
    const edgeY = (px, pz, qx, qz) => { if (!groundAt) return null; const yp = groundAt(px, pz) + 0.11, yq = groundAt(qx, qz) + 0.11, L = Math.hypot(qx - px, qz - pz) || 1;
      return (x, z) => { const t = Math.max(0, Math.min(1, ((x - px) * (qx - px) + (z - pz) * (qz - pz)) / (L * L))); return yp + (yq - yp) * t; }; };
    // each street's kerb line, from the curve's end straight on along the street, and which side of it the road is
    const kline = (px, pz, ax, az) => { const L = Math.hypot(Cx - px, Cz - pz) || 1, ux = (Cx - px) / L, uz = (Cz - pz) / L; let nx = -uz, nz = ux; if (nx * (ax - px) + nz * (az - pz) > 0) { nx = -nx; nz = -nz; } return { px, pz, nx, nz }; };
    return { Cx, Cz, R, L1, L2, f1: line(P1x, P1z, A[0], A[1]), f2: line(P2x, P2z, Bv[0], Bv[1]), y1: edgeY(P1x, P1z, A[0], A[1]), y2: edgeY(P2x, P2z, Bv[0], Bv[1]), k1: kline(P1x, P1z, A[0], A[1]), k2: kline(P2x, P2z, Bv[0], Bv[1]) };
  });
  if (!C.length) return 0;
  let cut = 0;
  obj.updateMatrixWorld(true);
  obj.traverse(m => {
    if (!m.isMesh || !names.test(m.name)) return;
    if (m.geometry.index) m.geometry = m.geometry.toNonIndexed();
    const g = m.geometry, mw = m.matrixWorld, v = new THREE.Vector3(), keys = Object.keys(g.attributes), P = g.attributes.position;
    const out = {}; for (const k of keys) out[k] = [];
    const vert = (i) => { v.fromBufferAttribute(P, i).applyMatrix4(mw); const o = { x: v.x, z: v.z, a: {} }; for (const k of keys) { const at = g.attributes[k]; o.a[k] = Array.from({ length: at.itemSize }, (_, j) => at.getComponent(i, j)); } return o; };
    const lerp = (p, q, t) => { const o = { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, a: {} }; for (const k of keys) o.a[k] = p.a[k].map((u, j) => u + (q.a[k][j] - u) * t); return o; };
    const clip = (poly, f) => { const r = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length], fp = f(p.x, p.z), fq = f(q.x, q.z);
      if (fp >= 0) r.push(p); if ((fp >= 0) !== (fq >= 0)) r.push(lerp(p, q, fp / (fp - fq))); } return r; };
    const emit = (poly) => { for (let i = 1; i + 1 < poly.length; i++) for (const w of [poly[0], poly[i], poly[i + 1]]) for (const k of keys) out[k].push(...w.a[k]); };
    let changed = false;
    for (let t = 0; t + 2 < P.count; t += 3) {
      let poly = [vert(t), vert(t + 1), vert(t + 2)];
      for (const c of C) {
        if (!poly.length || !poly.some(p => Math.hypot(p.x - c.Cx, p.z - c.Cz) < c.R)) continue;
        const a1 = poly.map(p => c.f1(p.x, p.z)), a2 = poly.map(p => c.f2(p.x, p.z));
        if (Math.min(...a1) >= 0 || Math.min(...a2) >= 0) continue;            // wholly past one end line: along its street, kept
        if (Math.max(...a1) < 0 && Math.max(...a2) < 0) { poly = []; changed = true; cut++; continue; }   // in the corner: out
        poly = clip(poly, Math.max(...a1) >= Math.max(...a2) ? c.f1 : c.f2); changed = true; cut++;
      }
      if (poly.length >= 3) emit(poly);
    }
    // the kept flags ease down over their last 1.5 m to the corner paving's level (kerb top), so the cut shows no step (it stood
    // about 2.5 cm proud as a pale line across the pavement)
    if (groundAt && changed && out.position) {
      const pos = out.position, inv = mw.clone().invert(), w = new THREE.Vector3();
      for (let i = 0; i < pos.length; i += 3) {
        w.set(pos[i], pos[i + 1], pos[i + 2]).applyMatrix4(mw);
        // nothing past the kerb line: within 3 m of the corner paving (easing out by 5 m), an edge standing out over the road is pulled back onto the
        // street's kerb line (it stood out as a flap and a dark notch at each end of the curve; Charlie, 27 Nov round 12: "this
        // bit sticking out")
        for (const c of C) {
          if (Math.hypot(w.x - c.Cx, w.z - c.Cz) > c.R + 5) continue;
          for (const [f, L, k] of [[c.f1, c.L1, c.k1], [c.f2, c.L2, c.k2]]) {
            const d = f(w.x, w.z) / L; if (d < -0.01 || d > 5) continue;
            const e0 = (w.x - k.px) * k.nx + (w.z - k.pz) * k.nz + 0.15; if (e0 <= 0 || e0 > 0.5) continue;   // (only a small overhang: past 0.35 m the
            // straight line has left the curving street's real kerb, and pulling the flags to it tore them). Pulled to the kerb's
            // back edge, 0.15 m behind its face: on the face line they covered the kerb top as a pale smear (Charlie, 30 Nov round 13)
            const e = e0 * Math.min(1, (5 - d) / 2);   // eased back out over 3-5 m
            w.x -= k.nx * e; w.z -= k.nz * e; const l = w.clone().applyMatrix4(inv); pos[i] = l.x; pos[i + 1] = l.y; pos[i + 2] = l.z;
          }
        }
        const gy = groundAt(w.x, w.z); if (w.y - gy < 0.06) continue;            // only the top surface, not the slab's underside
        for (const c of C) {
          if (Math.hypot(w.x - c.Cx, w.z - c.Cz) > c.R + 1.5) continue;
          const k1 = c.f1(w.x, w.z) / c.L1, k2 = c.f2(w.x, w.z) / c.L2, d1 = k1 >= -0.01 ? k1 : 1e9, d2 = k2 >= -0.01 ? k2 : 1e9, d = Math.min(d1, d2);
          if (d < 1.5) { const ty = (d1 <= d2 ? c.y1 : c.y2)(w.x, w.z); w.y += (ty - w.y) * (1 - Math.max(0, d) / 1.5); const l = w.clone().applyMatrix4(inv); pos[i] = l.x; pos[i + 1] = l.y; pos[i + 2] = l.z; break; }
        }
      }
    }
    if (changed) { const ng = new THREE.BufferGeometry(); for (const k of keys) ng.setAttribute(k, new THREE.Float32BufferAttribute(out[k], g.attributes[k].itemSize)); ng.computeVertexNormals(); m.geometry = ng; }
  });
  return cut;
}

// Seaton House's forecourt flags on Fletcher Street are a straight band, but the street's kerb curves away from it, so a dark
// slot opened between them, up to 0.3 m wide (Charlie, 30 Nov round 13, junction). Each flag vertex near a kerb's back edge is
// moved square to the kerb so the band's outer edge lands exactly on the back edge; the move eases out over 0.5 m in from the
// edge, so the flags stretch a little and nothing tears. Where the flags lay over the kerb top they are pulled back the same way.
export function snapToKerbs(obj, kerbBacks, { names = /^seaton_flags$/, streets = /Fletcher Street/, band = 0.5 } = {}) {
  const segs = [];
  for (const kb of kerbBacks || []) if (streets.test(kb.name)) for (let i = 0; i + 1 < kb.pts.length; i++) segs.push([kb.pts[i], kb.pts[i + 1], segs.length]);
  if (!segs.length) return 0;
  let moved = 0;
  obj.updateMatrixWorld(true);
  obj.traverse(m => {
    if (!m.isMesh || !names.test(m.name)) return;
    const g = m.geometry, P = g.attributes.position, mw = m.matrixWorld, inv = mw.clone().invert(), v = new THREE.Vector3();
    const hit = [];   // per vertex: [segment id, g (m behind the back edge), road dir x, z]
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(mw); let best = null;
      for (const [a, b, id] of segs) {
        const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = ((v.x - a[0]) * dx + (v.z - a[1]) * dz) / L2; if (t < -0.02 || t > 1.02) continue;
        const nx = a[3] + (b[3] - a[3]) * t, nz = a[4] + (b[4] - a[4]) * t, nl = Math.hypot(nx, nz) || 1, qx = a[0] + dx * t, qz = a[1] + dz * t;
        const gg = -((v.x - qx) * nx + (v.z - qz) * nz) / nl;   // > 0 behind the back edge
        if (gg < -0.16 || gg > band + 0.4) continue;
        if (!best || Math.abs(gg) < Math.abs(best[1])) best = [id, gg, nx / nl, nz / nl];
      }
      hit.push(best);
    }
    // the band's outer edge near each kerb segment: the smallest g among the vertices there (neighbours included)
    const edge = new Map();
    hit.forEach(h => { if (h) edge.set(h[0], Math.min(edge.has(h[0]) ? edge.get(h[0]) : 1e9, h[1])); });
    const E = (id) => Math.min(...[id - 1, id, id + 1].map(k => edge.has(k) ? edge.get(k) : 1e9));
    let ch = false;
    hit.forEach((h, i) => {
      if (!h) return; const G = E(h[0]); if (G > band || Math.abs(G) < 0.01) return;
      const w = 1 - (h[1] - G) / band; if (w <= 0) return;
      const s = G * Math.min(1, w);   // > 0 out towards the road, < 0 back off the kerb top
      v.fromBufferAttribute(P, i).applyMatrix4(mw); v.x += h[2] * s; v.z += h[3] * s; v.applyMatrix4(inv); P.setXYZ(i, v.x, v.y, v.z); ch = true; moved++;
    });
    if (ch) { P.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); }
  });
  return moved;
}

// The walls, the playground and the car park edge across Fletcher Street came right up to the kerb, so the pavement on that side
// stopped and started (Charlie's video, 19 Nov, 8:22). Every corner of them within reach of a point is moved back from the
// street's centre line to d, behind a 2 m flagged pavement; the walls then follow the line of the road. Returns a copy.
export function setBackFromStreet(SP, roads, { names = /Fletcher Street/, d = 6.3, at, reach = 40 } = {}) {
  const R = roads.filter(r => names.test(r.n || ''));
  const push = (p) => {
    if (at && Math.hypot(p[0] - at[0], p[1] - at[1]) > reach) return p;
    let best = null;
    for (const r of R) for (let i = 0; i + 1 < r.c.length; i++) {
      const a = r.c[i], b = r.c[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l2)), qx = a[0] + dx * t, qz = a[1] + dz * t, dd = Math.hypot(p[0] - qx, p[1] - qz);
      if (!best || dd < best.d) best = { d: dd, qx, qz };
    }
    if (!best || best.d >= d || best.d < 1e-3) return p;
    const k = d / best.d; return [+(best.qx + (p[0] - best.qx) * k).toFixed(2), +(best.qz + (p[1] - best.qz) * k).toFixed(2)];
  };
  const out = { ...SP };
  if (SP.play) out.play = SP.play.map(push);
  if (SP.walls_play) out.walls_play = SP.walls_play.map(L => L.map(push));
  if (SP.parking) out.parking = SP.parking.map(L => L.map(push));
  if (SP.divider) out.divider = SP.divider.map(push);
  if (SP.walls_mini) out.walls_mini = SP.walls_mini.map(L => L.map(push));
  if (SP.garden) out.garden = { ...SP.garden, grass: SP.garden.grass.map(P => P.map(push)), hedges: SP.garden.hedges.map(L => L.map(push)), paths: SP.garden.paths.map(L => L.map(push)) };
  return out;
}

// Round the Print House (Charlie's video, 18 Nov): the mini car park across Fletcher Street gets brick piers and black gates
// so it reads as that building's own; the school playground opposite gets a play surface (its walls come from context.js);
// the garden of the flats next door (Marsland House) is planted up: hedges, trees, shrubs, flowers and flagged paths.
const segDist = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1; let t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
const lineDist = (x, z, L) => { let d = 1e9; for (let i = 0; i + 1 < L.length; i++) d = Math.min(d, segDist(x, z, L[i], L[i + 1])); return d; };
export function buildPHExtras(M, groundAt, forest, SP, roads = []) {
  const group = new THREE.Group(); group.name = 'phExtras';
  const G = {}; const add = (k, g) => (G[k] ||= []).push(g.index ? g.toNonIndexed() : g);
  const streets = roads.filter(r => /Fletcher Street|Wellington Street/.test(r.n || ''));
  const onStreet = (x, z, pad = 1.0) => streets.some(r => lineDist(x, z, r.c) < r.w / 2 + 0.5 + pad);
  // a box along a chord from A to B: s along it, y up from ground at A, t across
  const along = (A, Bq) => { const L = Math.hypot(Bq[0] - A[0], Bq[1] - A[1]), ux = (Bq[0] - A[0]) / L, uz = (Bq[1] - A[1]) / L, ang = Math.atan2(-uz, ux);
    return { L, box: (k, s0, s1, y0, y1, t0, t1) => { const g = new THREE.BoxGeometry(Math.max(0.01, s1 - s0), Math.max(0.01, y1 - y0), Math.max(0.01, t1 - t0)); g.rotateY(ang); const sc = (s0 + s1) / 2, tc = (t0 + t1) / 2; g.translate(A[0] + ux * sc - uz * tc, (y0 + y1) / 2, A[1] + uz * sc + ux * tc); add(k, g); } }; };
  // ---- the gates
  if (SP.gate_mini) {
    const A = SP.gate_mini.a, Bq = SP.gate_mini.b, C = along(A, Bq), gy = Math.min(groundAt(...A), groundAt(...Bq));
    for (const s of [0, C.L]) { C.box('brick', s - 0.3, s + 0.3, gy - 0.3, gy + 1.75, -0.3, 0.3); C.box('stone', s - 0.36, s + 0.36, gy + 1.75, gy + 1.9, -0.36, 0.36); }
    for (let s = 0.4; s < C.L - 0.35; s += 0.12) C.box('iron', s - 0.013, s + 0.013, gy + 0.08, gy + 1.55 + 0.12 * Math.sin(Math.PI * s / C.L), -0.015, 0.015);
    for (const y of [0.15, 0.85, 1.48]) C.box('iron', 0.32, C.L - 0.32, gy + y, gy + y + 0.05, -0.025, 0.025);
    C.box('iron', C.L / 2 - 0.03, C.L / 2 + 0.03, gy + 0.08, gy + 1.62, -0.03, 0.03);
    // a small plate on the pier: the flats' own parking
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const x = cv.getContext('2d');
    x.fillStyle = '#1f2a24'; x.fillRect(0, 0, 512, 256); x.fillStyle = '#efe9dc'; x.textAlign = 'center'; x.font = '700 58px Arial, sans-serif'; x.fillText('PRIVATE PARKING', 256, 112); x.font = '500 40px Arial, sans-serif'; x.fillText('Residents only', 256, 182);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.25), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
    const ux = (Bq[0] - A[0]) / C.L, uz = (Bq[1] - A[1]) / C.L; pl.position.set(A[0] - uz * -0.31, gy + 1.3, A[1] + ux * -0.31); pl.rotation.y = Math.atan2(uz, -ux); group.add(pl);
  }
  // ---- St Joseph's car park closed off from Fletcher Street (Charlie, 19 Nov: "a low wall and a tree line here and a path that
  // follows it round"): a low brick wall on the line, a flagged path inside it and a row of small trees between path and bays
  if (SP.divider && SP.divider.length > 1) {
    const L = SP.divider, c = SP.dividerIn;   // c: a point inside the car park, so 'in' is known
    for (let i = 0; i + 1 < L.length; i++) {
      const A = L[i], Bq = L[i + 1], C = along(A, Bq), ux = (Bq[0] - A[0]) / C.L, uz = (Bq[1] - A[1]) / C.L;
      let nx = -uz, nz = ux; if ((c[0] - A[0]) * nx + (c[1] - A[1]) * nz < 0) { nx = -nx; nz = -nz; }
      const sgn = (nx * -uz + nz * ux) > 0 ? 1 : -1;   // which way the box frame's t runs relative to 'in'
      const gp = (SP.dividerGaps || []).find(g => g.i === i);   // an open entrance on this stretch: no wall, a pier each side
      const runs = gp ? [[0, gp.s0], [gp.s1, C.L]] : [[0, C.L]];
      for (const [r0, r1] of runs) for (let s = r0; s < r1 - 0.01; s += 2.0) {
        const s1 = Math.min(r1, s + 2.0), mx = A[0] + ux * (s + s1) / 2, mz = A[1] + uz * (s + s1) / 2, gy = groundAt(mx, mz);
        C.box('brick', s, s1 + 0.01, gy - 0.3, gy + 0.72, -0.13, 0.13); C.box('stone', s, s1 + 0.01, gy + 0.72, gy + 0.8, -0.17, 0.17);
      }
      if (gp) for (const sp of [gp.s0, gp.s1]) { const s0p = sp === gp.s0 ? sp - 0.45 : sp, mx = A[0] + ux * (s0p + 0.225), mz = A[1] + uz * (s0p + 0.225), gy = groundAt(mx, mz);
        C.box('brick', s0p, s0p + 0.45, gy - 0.3, gy + 1.0, -0.22, 0.22); C.box('stone', s0p - 0.04, s0p + 0.49, gy + 1.0, gy + 1.1, -0.26, 0.26); }
      const inGap = (s) => gp && s > gp.s0 - 0.05 && s < gp.s1 + 0.05;
      // the car park's tarmac right up to the wall, with a line of trees in it, each in a square tree pit with a steel grille
      // (Charlie, 26 Nov: "the pavement behind the wall should just be tarmac up to the wall and a line of trees... the tarmac
      // should just neatly finish against the edge of the pavement, not all these weird gaps")
      { const SS = []; { const n0 = Math.max(1, Math.ceil(C.L / 0.5)); for (let k = 0; k <= n0; k++) SS.push(C.L * k / n0); SS.push(-0.4, C.L + 0.4); if (gp) SS.push(gp.s0 - 0.002, gp.s0 + 0.002, gp.s1 - 0.002, gp.s1 + 0.002); SS.sort((a, b) => a - b); }   // (0.4 m past each end, so the strips of two stretches overlap at a bend in the wall: a wedge of the car park's tarmac showed between them)
        const n = SS.length - 1, pos = [], idx = [];
        // (sampled right at the piers, so the entrance's tarmac meets the pavement in a clean line at each pier, not a stepped
        // notch; and its inner edge tucks just under the car park's own tarmac, so no dark seam runs along it; Charlie, 27 Nov
        // round 11: "fix this little bit of pavement here... this little bit that's got the gap here")
        const inG = (s) => gp && s > gp.s0 && s < gp.s1;
        // across the entrance the tarmac starts under the wall line at the pavement's level and eases down into the car park
        // across the entrance the tarmac now rises out from under the flags to just over them on the wall's street face, so the pavement ends in
        // one straight line in line with the wall, and it stays clear above the car park's own tarmac until it tucks under it at its
        // inner edge (Charlie, 27 Nov round 12: "this gray doesn't need to carry on... one straight line without this glitching over it");
        // just behind the wall line it drops to the car park's level, the same profile as behind the wall, so no step runs from a pier
        // (before: the tarmac's edge was tucked 1.3 m back under the pavement, just under the flags' level, so the two meet
        // in one smooth line with no gap (Charlie, 27 Nov round 10: "still got this gap here which needs to be closed... tuck the
        // tarmac under the pavement so it's a smooth line")
        for (let k = 0; k <= n; k++) { const s = SS[k], g = inG(s); for (const t of [0.12, 0.13, 0.25, 1.75, 3.4, 5.0]) { const tt = g && t === 0.12 ? -0.6 : g && t === 0.13 ? -0.13 : t, x = A[0] + ux * s + nx * tt, z = A[1] + uz * s + nz * tt; let y = groundAt(x, z) + (t === 5.0 ? 0.012 : 0.035); if (g && t < 0.2) y = groundAt(x, z) + (t === 0.12 ? 0.095 : 0.118); if (t === 0.25) y = Math.max(y, groundAt(x, z) + 0.06); if (t > 1 && t < 4) y = Math.max(y, groundAt(x, z) + 0.09); if (t === 5.0) y = groundAt(x, z) + 0.07; pos.push(x, y, z); } }
        // (the entrance tarmac stays clear above the car park's own tarmac all the way: that poked up through it in ragged patches, a dark line from the pier)
        for (let k = 0; k < n; k++) for (let j = 0; j < 5; j++) { const a = k * 6 + j; idx.push(a, a + 6, a + 1, a + 1, a + 6, a + 7); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        if (g.attributes.normal.getY(0) < 0) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const t = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = t; } g.computeVertexNormals(); }
        { const uv = new Float32Array(pos.length / 3 * 2); for (let k = 0; k < pos.length / 3; k++) { uv[2 * k] = pos[3 * k] / 6; uv[2 * k + 1] = pos[3 * k + 2] / 6; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
        add('tarmac', g); }
      for (let s = 2.2; s < C.L - 1; s += 5.5) { if (inGap(s)) continue; const x = A[0] + ux * s + nx * 1.4, z = A[1] + uz * s + nz * 1.4, gy = groundAt(x, z);
        const pit = new THREE.BoxGeometry(1.2, 0.03, 1.2); pit.rotateY(Math.atan2(-uz, ux)); pit.translate(x, gy + 0.05, z); add('iron', pit);
        forest.add(x, z, { h: 5.5 + (s % 3) * 0.4, r: 1.7, kind: 'birch', seed: Math.floor(x * 31 + z * 7), density: 0.9 }); }
    }
  }
  // ---- the playground: a green play surface with painted markings, benches along the wall
  if (SP.play && SP.play.length > 2) {
    const P = SP.play, sh = new THREE.Shape(P.map(([x, z]) => new THREE.Vector2(x, -z))), g = new THREE.ShapeGeometry(sh); g.rotateX(-Math.PI / 2);
    const pp = g.attributes.position; for (let i = 0; i < pp.count; i++) pp.setY(i, groundAt(pp.getX(i), pp.getZ(i)) + 0.04); g.computeVertexNormals(); add('play', g);
    let bi = 0, bl = 0; for (let i = 0; i < P.length; i++) { const q = P[(i + 1) % P.length], l = Math.hypot(q[0] - P[i][0], q[1] - P[i][1]); if (l > bl) { bl = l; bi = i; } }
    const q0 = P[bi], q1 = P[(bi + 1) % P.length], ux = (q1[0] - q0[0]) / bl, uz = (q1[1] - q0[1]) / bl;
    let cx = 0, cz = 0; for (const [x, z] of P) { cx += x; cz += z; } cx /= P.length; cz /= P.length;
    const mark = (k, geo, x, z) => { geo.rotateX(-Math.PI / 2); geo.translate(x, groundAt(x, z) + 0.055, z); add(k, geo); };
    mark('lineWhite', new THREE.RingGeometry(1.5, 1.6, 40), cx + ux * 3.5, cz + uz * 3.5);
    mark('lineYellow', new THREE.RingGeometry(0.5, 0.58, 24), cx + ux * 3.5, cz + uz * 3.5);
    for (let k = 0; k < 8; k++) { const s = -2.5 - k * 0.65, q = new THREE.PlaneGeometry(0.55, 0.55); q.rotateZ(-Math.atan2(uz, ux)); mark(k % 3 === 2 ? 'lineYellow' : 'lineWhite', q, cx + ux * s, cz + uz * s); }
  }
  // ---- the garden next door
  const GD = SP.garden;
  if (GD) {
    const inGrass = (x, z) => GD.grass.some(P => inPoly(P, x, z));
    const nearPath = (x, z, d) => GD.paths.some(L => lineDist(x, z, L) < d);
    const nearHedge = (x, z, d) => GD.hedges.some(L => lineDist(x, z, L) < d);
    // flagged paths, 1.5 m wide
    for (const L of GD.paths) for (let i = 0; i + 1 < L.length; i++) {
      const a = L[i], b = L[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.2) continue; const ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
      for (let s = 0; s < l; s += 0.9) { const s1 = Math.min(l, s + 0.9), x0 = a[0] + ux * s, z0 = a[1] + uz * s, x1 = a[0] + ux * s1, z1 = a[1] + uz * s1;
        const q = []; for (const [x, z] of [[x0 - uz * 0.75, z0 + ux * 0.75], [x0 + uz * 0.75, z0 - ux * 0.75], [x1 + uz * 0.75, z1 - ux * 0.75], [x1 - uz * 0.75, z1 + ux * 0.75]]) q.push(x, groundAt(x, z) + 0.05, z);
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...q.slice(0, 3), ...q.slice(6, 9), ...q.slice(3, 6), ...q.slice(0, 3), ...q.slice(9, 12), ...q.slice(6, 9)], 3)); g.computeVertexNormals();
        if (g.attributes.normal.getY(0) < 0) { const p = g.attributes.position; for (let k = 0; k < p.count; k += 3) { const tx = p.getX(k + 1), ty = p.getY(k + 1), tz = p.getZ(k + 1); p.setXYZ(k + 1, p.getX(k + 2), p.getY(k + 2), p.getZ(k + 2)); p.setXYZ(k + 2, tx, ty, tz); } g.computeVertexNormals(); }
        g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0).map((_, k) => k % 2 ? 0 : 0), 2)); add('flags', g); }
    }
    if (forest) {
      // clipped hedges on the OpenStreetMap hedge lines
      let sd = 4311; const rr = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
      for (const L of GD.hedges) for (let i = 0; i + 1 < L.length; i++) { const a = L[i], b = L[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        // kept 1.2 m clear of the car park's walls, so the hedge no longer runs into them (Charlie, 26 Nov round 8: "that hedge is
        // floating there... looks like it's just going through the wall")
        const nearWall = (x, z) => (SP.walls_mini || []).some(Lw => lineDist(x, z, Lw) < 1.2) || (SP.gate_mini && segDist(x, z, SP.gate_mini.a, SP.gate_mini.b) < 1.2);
        for (let s = 0.4; s < l; s += 0.75) { const x = a[0] + (b[0] - a[0]) * s / l, z = a[1] + (b[1] - a[1]) * s / l; if (!onStreet(x, z, 0.3) && !nearWall(x, z)) forest.add(x, z, { h: 1.2, r: 0.62, kind: 'hedge', seed: 8000 + Math.round(x * 7 + z * 13) }); } }
      // trees on a loose grid, clear of the paths, hedges and the street
      let k = 0; const kinds = ['birch', 'sycamore', 'birch', 'oak'];
      for (const P of GD.grass) { let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
        for (let x = x0 + 2.5; x < x1; x += 5.2) for (let z = z0 + 2.5; z < z1; z += 5.2) { const px = x + (rr() - 0.5) * 1.6, pz = z + (rr() - 0.5) * 1.6;
          if (!inPoly(P, px, pz) || nearPath(px, pz, 2.0) || nearHedge(px, pz, 1.6) || onStreet(px, pz, 2.5)) continue;
          const kind = kinds[k++ % kinds.length]; forest.add(px, pz, { h: kind === 'oak' ? 8.5 : kind === 'birch' ? 7.5 : 7, r: kind === 'birch' ? 2.0 : 3.0, kind, seed: 8200 + k }); } }
      // shrubs and grasses along the path edges, low enough to see over
      for (let i = 0; i < 260; i++) { const P = GD.grass[i % GD.grass.length]; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
        const px = x0 + rr() * (x1 - x0), pz = z0 + rr() * (z1 - z0); if (!inPoly(P, px, pz) || onStreet(px, pz, 0.6) || nearPath(px, pz, 0.85)) continue;
        if (!nearPath(px, pz, 2.6) && !nearHedge(px, pz, 1.4) && rr() < 0.7) continue;
        forest.add(px, pz, { h: 0.5 + rr() * 0.7, r: 0.35 + rr() * 0.3, kind: rr() < 0.55 ? 'shrub' : 'grass', seed: 8400 + i }); }
    }
    // flowers in the beds by the paths: flowering plants, not coloured balls (Charlie, 19 Nov)
    let fs = 9157; const fr = () => ((fs = (fs * 16807) % 2147483647) / 2147483647);
    const FLR = makeFlora(add, 9157);
    for (let i = 0; i < 520; i++) { const P = GD.grass[i % GD.grass.length]; let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [x, z] of P) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
      const px = x0 + fr() * (x1 - x0), pz = z0 + fr() * (z1 - z0); if (!inPoly(P, px, pz) || onStreet(px, pz, 0.6)) continue; const dp = Math.min(...GD.paths.map(L => lineDist(px, pz, L))); if (dp < 0.85 || dp > 1.9) continue;
      FLR.clump(px, groundAt(px, pz), pz, 0.14 + fr() * 0.08, 5 + Math.floor(fr() * 5)); }
  }
  const flags = M.paving.clone(); flags.color = new THREE.Color('#cfc6b6'); flags.side = THREE.DoubleSide;
  const mats = { tarmac: new THREE.MeshStandardMaterial({ color: '#2c2d30', roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1 }), brick: M.cBrickOld || M.brick, stone: M.stone, iron: M.timberBlack, play: new THREE.MeshStandardMaterial({ color: '#3f6b4c', roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -2 }), lineWhite: M.lineWhite, lineYellow: M.lineYellow, flags };
  for (const [k, list] of Object.entries(G)) {
    const g = mergeGeometries(list.map(x => { if (!x.attributes.uv) x.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(x.attributes.position.count * 2), 2)); if (!x.attributes.normal) x.computeVertexNormals(); return x; }), false); if (!g) continue;
    const mat = mats[k] || M[k];
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = ['brick', 'stone', 'iron'].includes(k); m.name = 'phx_' + k; group.add(m);
  }
  return group;
}
