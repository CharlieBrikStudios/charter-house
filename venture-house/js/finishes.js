// Procedural interior finishes for the fitted-out homes: oak planks, sisal and carpet, porcelain and ceramic tiles and
// travertine, drawn once on canvases (seamless tiles, sized in metres) and mapped onto the fit-out boxes by world-scale
// box projection. The same textures go out in the floor exports, so the photoreal 360s get the real grain and joints too.
import * as THREE from 'three';

const cache = new Map();
const rgb = (hex) => { const n = parseInt(hex.replace('#', ''), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const hsh = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
const n1 = (t, s) => Math.sin(t * 1.7 + s) * 0.5 + Math.sin(t * 3.1 + s * 2.3) * 0.3 + Math.sin(t * 7.3 + s * 5.1) * 0.2;
function canvasTex(w, h, draw, size, rot = false) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d'), img = ctx.createImageData(w, h);
  draw(img.data, w, h);
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.userData.size = size; t.userData.rot = rot;
  return t;
}
const memo = (key, make) => { if (!cache.has(key)) cache.set(key, make()); return cache.get(key); };

// engineered oak planks: 190 mm boards in random lengths, staggered, with grain, the odd knot and a micro-bevel at the joints.
// The tile is 12 boards (2.28 m) across and 4.4 m along; `along` = 'u' runs the boards along the plan's x axis.
export function plankTexture({ base = '#d3b590', boards = 12, w = 0.19, len = 4.4, along = 'v', seed = 1 } = {}) {
  return memo('plank' + base + boards + w + len + along + seed, () => {
    const B = rgb(base), W = 1024, H = 2048, pw = W / boards, tileW = boards * w;
    return canvasTex(W, H, (d) => {
      for (let c = 0; c < boards; c++) {
        // periodic cut points along the board column, 1.1-2.3 m apart
        const cuts = []; let y = hsh(c, seed) * len;
        while (cuts.length < 8) { cuts.push(y % len); y += 1.1 + 1.2 * hsh(c * 13 + cuts.length, seed + 3); if (y - cuts[0] > len - 0.9) break; }
        cuts.sort((a, b) => a - b);
        const x0 = Math.round(c * pw), x1 = Math.round((c + 1) * pw);
        for (let py = 0; py < H; py++) {
          const yy = py / H * len;
          let si = cuts.length - 1; for (let i = 0; i < cuts.length; i++) if (cuts[i] <= yy) si = i;
          const id = c * 31 + si * 7 + seed * 101, tone = 0.9 + 0.18 * hsh(id, 1.3), warm = hsh(id, 4.1) - 0.5;
          const dEnd = Math.min(...cuts.map(k => { const q = Math.abs(yy - k); return Math.min(q, len - q); }));
          const kx = hsh(id, 9.2), ky = cuts[si] + 0.3 + hsh(id, 2.2) * 0.8, knot = hsh(id, 6.6) > 0.72;
          for (let px = x0; px < x1; px++) {
            const ax = (px - x0) / (x1 - x0);   // 0..1 across the board
            const wav = n1(yy * 1.3 + id, id) * 0.06 + n1(yy * 6.1, id * 2) * 0.012;
            const ring = Math.abs(Math.sin((ax + wav) * (9 + 5 * hsh(id, 8.8)) * Math.PI + id));
            let v = tone * (0.93 + 0.07 * Math.pow(ring, 0.35)) * (1 - 0.08 * Math.pow(1 - ring, 14));
            v *= 1 + 0.025 * Math.sin(yy * 37 + ax * 3 + id) + 0.02 * (hsh(px, py) - 0.5);
            if (knot) { const dk = Math.hypot((ax - kx) * w, yy - ky); if (dk < 0.016) v *= 0.62 + dk * 12; else if (dk < 0.05) v *= 0.96 + 0.04 * Math.sin(dk * 300); }
            const eA = Math.min(ax, 1 - ax) * w;   // metres to the long edge
            if (eA < 0.0014 || dEnd < 0.0014) v *= 0.52; else if (eA < 0.003 || dEnd < 0.003) v *= 0.82;
            const o = (py * W + px) * 4;
            d[o] = Math.min(255, B[0] * v * (1 + warm * 0.06)); d[o + 1] = Math.min(255, B[1] * v); d[o + 2] = Math.min(255, B[2] * v * (1 - warm * 0.08)); d[o + 3] = 255;
          }
        }
      }
    }, [tileW, len], along === 'u');
  });
}

// sisal / wool flatweave: a fine basket weave of twisted strands; `carpet` gives a soft cut-pile speckle instead
export function weaveTexture({ base = '#c7b391', size = 0.24, carpet = false } = {}) {
  return memo('weave' + base + size + carpet, () => {
    const B = rgb(base), N = 512;
    return canvasTex(N, N, (d) => {
      for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
        let v;
        if (carpet) {
          v = 0.92 + 0.1 * (hsh(px, py) - 0.5) + 0.04 * n1(px * 0.09, py * 0.07) + 0.03 * Math.sin((px + py) * 0.21);
        } else {
          const cell = 16, cx = Math.floor(px / cell), cy = Math.floor(py / cell), hor = (cx + cy) % 2 === 0;
          const a = hor ? px : py, b = hor ? py : px, strand = (b % cell) / cell * 4;   // four strands per cell
          const ridge = Math.abs(Math.sin(strand * Math.PI)), twist = 0.5 + 0.5 * Math.sin(a * 0.9 + Math.floor(strand) * 2.1);
          v = (0.72 + 0.28 * Math.pow(ridge, 0.6)) * (0.94 + 0.08 * twist) * (0.95 + 0.1 * hsh(px * 3 + py, 7));
        }
        const o = (py * N + px) * 4; d[o] = Math.min(255, B[0] * v); d[o + 1] = Math.min(255, B[1] * v); d[o + 2] = Math.min(255, B[2] * v); d[o + 3] = 255;
      }
    }, [size, size]);
  });
}

// tiles: w x h metres with a grout joint, a little tone per tile and a soft mottle; `bond` offsets alternate rows (metro)
export function tileTexture({ base = '#cfcac2', grout = null, w = 0.6, h = 0.6, nx = 2, ny = 2, joint = 0.003, bond = false, gloss = false } = {}) {
  return memo('tile' + base + grout + w + h + nx + ny + joint + bond + gloss, () => {
    const B = rgb(base), Gc = grout ? rgb(grout) : B.map(x => x * 0.8), TW = w * nx, TH = h * ny;
    const N = 1024, M = Math.max(64, Math.round(N * TH / TW / 64) * 64);
    return canvasTex(N, M, (d) => {
      for (let py = 0; py < M; py++) for (let px = 0; px < N; px++) {
        const y = py / M * TH, row = Math.floor(y / h), x = (px / N * TW + (bond && row % 2 ? w / 2 : 0)) % TW, col = Math.floor(x / w);
        const ex = Math.min(x - col * w, (col + 1) * w - x), ey = Math.min(y - row * h, (row + 1) * h - y);
        const o = (py * N + px) * 4;
        if (ex < joint / 2 || ey < joint / 2) { d[o] = Gc[0]; d[o + 1] = Gc[1]; d[o + 2] = Gc[2]; d[o + 3] = 255; continue; }
        const id = row * 17 + col, edge = gloss ? 1 - 0.1 * Math.exp(-Math.min(ex, ey) / 0.004) : 1;
        const v = (0.95 + 0.08 * hsh(id, 2)) * (0.97 + 0.03 * n1(x * 9 + id, y * 7)) * (0.985 + 0.03 * (hsh(px, py) - 0.5)) * edge;
        d[o] = Math.min(255, B[0] * v); d[o + 1] = Math.min(255, B[1] * v); d[o + 2] = Math.min(255, B[2] * v); d[o + 3] = 255;
      }
    }, [TW, TH]);
  });
}

// travertine / honed stone in large-format 1200 x 600 tiles: soft horizontal banding, pores and a faint joint
export function stoneTexture({ base = '#d9cfbf', w = 1.2, h = 0.6, veins = false } = {}) {
  return memo('stone' + base + w + h + veins, () => {
    const B = rgb(base), N = 1024, TW = w, TH = h * 2, M = Math.round(N * TH / TW);
    return canvasTex(N, M, (d) => {
      for (let py = 0; py < M; py++) for (let px = 0; px < N; px++) {
        const x = px / N * TW, y = py / M * TH, row = Math.floor(y / h), id = row * 5 + 1;
        const band = n1(y * 18 + n1(x * 3 + id, id) * 0.6, id) * 0.5 + 0.5;
        let v = (0.9 + 0.12 * band) * (0.97 + 0.06 * hsh(id, 3));
        if (hsh(px * 7 + 3, py * 13 + 1) > 0.9965) v *= 0.7;   // pores
        if (veins) { const vv = Math.abs(Math.sin((x * 2.1 + y * 5.3 + n1(x * 4, y * 3) * 0.8) * 6)); v *= 0.9 + 0.1 * Math.pow(vv, 0.25); }
        const ey = Math.min(y - row * h, (row + 1) * h - y), ex = Math.min(x, TW - x);
        if (ey < 0.0015 || ex < 0.0015) v *= 0.82;
        const o = (py * N + px) * 4; d[o] = Math.min(255, B[0] * v); d[o + 1] = Math.min(255, B[1] * v * 0.995); d[o + 2] = Math.min(255, B[2] * v * 0.985); d[o + 3] = 255;
      }
    }, [TW, TH]);
  });
}

// world-scale box projection (geometry in metres): floors and tops take (x, z), walls take (x, y) or (z, y) by their normal
export function boxUV(g, sx, sy = sx, rot = false) {
  if (g.index) g = g.toNonIndexed();
  if (!g.attributes.normal) g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)), x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let a, b;
    if (ay >= ax && ay >= az) { a = rot ? z : x; b = rot ? x : z; } else if (ax > az) { a = z; b = y; } else { a = x; b = y; }
    uv[i * 2] = a / sx; uv[i * 2 + 1] = b / sy;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
// apply box UVs to a geometry list when its material carries one of these textures
export function finishUV(list, mat) {
  const s = mat && mat.map && mat.map.userData && mat.map.userData.size;
  return s ? list.map(g => boxUV(g, s[0], s[1], mat.map.userData.rot)) : list;
}
// a hand-knotted wool rug, mapped once over the rug (no world tiling): heathered field, a border band and a fine inner line
export function rugTexture({ base = '#6e655b', band = '#8a8073', line = '#d9cdb8', inset = 0.07, bandW = 0.05 } = {}) {
  return memo('rug' + base + band + line + inset + bandW, () => {
    const B = rgb(base), Bd = rgb(band), L = rgb(line), N = 1024;
    return canvasTex(N, N, (d) => {
      for (let py = 0; py < N; py++) for (let px = 0; px < N; px++) {
        const x = px / N, y = py / N, e = Math.min(x, y, 1 - x, 1 - y);
        let C = B;
        if (e > inset && e < inset + bandW) C = Bd;
        const li = Math.abs(e - (inset + bandW + 0.012));
        if (li < 0.0025) C = L;
        if (e < 0.008) C = Bd;
        const v = (0.9 + 0.12 * (Math.sin(px * 0.8 + Math.sin(py * 0.31) * 2) * 0.5 + 0.5) * 0.4 + 0.1 * hsh(px, py)) * (0.97 + 0.04 * n1(x * 23, y * 19));
        const o = (py * N + px) * 4; d[o] = Math.min(255, C[0] * v); d[o + 1] = Math.min(255, C[1] * v); d[o + 2] = Math.min(255, C[2] * v); d[o + 3] = 255;
      }
    }, null);
  });
}

// ---- the high-end rugs (Charlie, 4 Dec: "put nice rugs in, nice high quality, high end rugs underneath the coffee tables")
const vnR = (x, y) => {   // smooth value noise
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hsh(xi, yi), b = hsh(xi + 1, yi), c = hsh(xi, yi + 1), d = hsh(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
};

// a vintage-washed Oushak: an ivory and camel field with a stepped central medallion and corner spandrels, a rust main border with
// a rosette-and-diamond chain between indigo guard stripes; abrash banding, sun-faded wash and fibre noise; knotted on a grid
function rugLuxPix(d, N, M) {
  const C = { ivory: rgb('#e6dccb'), camel: rgb('#ccb28f'), rust: rgb('#b77860'), terra: rgb('#cf9a7f'), blue: rgb('#8e9ca8'), indigo: rgb('#5c6472'), mustard: rgb('#c9a771'), sand: rgb('#dccbb0') }, BASE = rgb('#e3d7c3');
  const K = 260;   // knots across
  for (let py = 0; py < M; py++) for (let px = 0; px < N; px++) {
    const kx = Math.floor(px / N * K) + 0.5, ky = Math.floor(py / M * K * M / N) + 0.5, KY = K * M / N;
    const x = kx / K, y = ky / KY;   // 0..1 across the rug, on the knot grid
    const ex = Math.min(x, 1 - x), ey = Math.min(y, 1 - y), e = Math.min(ex * N / M > 0 ? ex : ex, ey);   // distance to the nearest edge
    const em = Math.min(ex, ey);
    let c = C.ivory;
    const g1 = 0.018, g2 = 0.03, bw = 0.105, g3 = bw + 0.012, g4 = g3 + 0.014;
    if (em < 0.006) c = C.indigo;
    else if (em < g1) c = C.terra;
    else if (em < g2) c = C.indigo;
    else if (em < bw) {   // main border: rust ground, rosettes in ivory and blue linked by small diamonds
      c = C.rust;
      const along = ex < ey ? y : x, across = (em - g2) / (bw - g2) - 0.5, per = 0.085, t = (along / per) % 1 - 0.5;
      const r = Math.hypot(t * per / (bw - g2), across), th = Math.atan2(across, t);
      const petal = 0.33 + 0.08 * Math.cos(8 * th);
      if (r < petal) c = r < 0.13 ? C.mustard : r < 0.2 ? C.indigo : C.ivory;
      else if (Math.abs(Math.abs(t) - 0.5) * per / (bw - g2) + Math.abs(across) < 0.16) c = C.blue;
      else if (Math.abs(across) > 0.44) c = C.terra;
    }
    else if (em < g3) c = C.indigo;
    else if (em < g4) { c = C.ivory; const along = ex < ey ? y : x; if ((along * 90) % 1 < 0.35) c = C.rust; }
    else {   // the field
      c = C.ivory;
      const fx = (x - 0.5) / (0.5 - g4), fy = (y - 0.5) / (0.5 - g4);   // -1..1 over the field
      // a faint all-over lattice of small rosettes
      const lx = fx * 6.5, ly = fy * 5.5, cx = lx - Math.round(lx), cy = ly - Math.round(ly);
      { const ro = Math.hypot(cx, cy * 1.2), th = Math.atan2(cy, cx), pet = 0.13 + 0.06 * Math.cos(5 * th + (Math.round(lx) + Math.round(ly)) * 1.3); if (ro < 0.05) c = C.rust; else if (ro < pet) c = C.camel; else if (Math.abs(cy) < 0.018 && Math.abs(cx) > 0.2 && Math.abs(cx) < 0.42) c = C.sand; }
      // the central medallion: a stepped lozenge in rings
      const st = (v) => Math.round(v * 40) / 40, L = Math.pow(Math.pow(Math.abs(st(fx)) / 0.6, 1.35) + Math.pow(Math.abs(st(fy)) / 0.5, 1.35), 1 / 1.35);
      if (L < 1.0) {
        if (L > 0.93) c = C.indigo;
        else if (L > 0.72) { c = C.rust; const a = Math.atan2(fy, fx), w = Math.cos(a * 16); if (w > 0.55 && L < 0.86) c = C.terra; }
        else if (L > 0.66) c = C.ivory;
        else if (L > 0.4) { c = C.blue; const a = Math.atan2(fy * 1.2, fx), w = Math.cos(a * 8); if (w > 0.6 && L > 0.47 && L < 0.6) c = C.ivory; }
        else if (L > 0.34) c = C.indigo;
        else { c = C.mustard; const r = Math.hypot(fx / 0.62, fy / 0.5), th = Math.atan2(fy, fx); if (r < 0.12 + 0.05 * Math.cos(6 * th)) c = C.rust; }
      }
      // corner spandrels: quarter medallions
      const qx = 1 - Math.abs(fx), qy = 1 - Math.abs(fy), Q = Math.pow(Math.pow(st(qx) / 0.36, 1.35) + Math.pow(st(qy) / 0.32, 1.35), 1 / 1.35);
      if (Q < 1) c = Q > 0.88 ? C.indigo : Q > 0.55 ? C.rust : (Q > 0.45 ? C.ivory : C.blue);
    }
    // wash: abrash bands across the warp, a sun-faded bloom, wear, fibre noise
    const ab = 0.95 + 0.06 * vnR(y * 9, 3.1) + 0.03 * vnR(y * 31, 7.7);
    const fade = 0.9 + 0.1 * vnR(x * 2.2 + 4, y * 1.8);
    const wear = vnR(x * 7 + 11, y * 6 + 2) > 0.78 ? 0.08 : 0;
    const fib = 0.9 + 0.2 * hsh(px, py) * hsh(py * 0.37, px * 0.11) + 0.05 * Math.sin(px * 2.4) * Math.sin(py * 2.4);
    const mot = Math.min(1, Math.max(0, 0.25 + 0.55 * vnR(x * 5 + 1, y * 4 + 2) + 0.35 * vnR(x * 23, y * 19) - 0.15 * vnR(px * 0.35, py * 0.07)));
    const str = 0.34 + 0.56 * mot;   // how much of the pattern shows through the wash
    const o = (py * N + px) * 4;
    for (let k = 0; k < 3; k++) { let v = BASE[k] + (c[k] - BASE[k]) * str; v *= ab * fib; v = v * fade + (1 - fade) * 228; v = v * (1 - wear) + wear * 232; d[o + k] = Math.max(0, Math.min(255, v)); }
    d[o + 3] = 255;
  }
}

// a cream high-low wool rug: a raised diamond trellis carved into the pile, a plain border, soft fibre noise
function rugCreamPix(d, N, M) {
  const B = rgb('#ebe3d4');
  for (let py = 0; py < M; py++) for (let px = 0; px < N; px++) {
    const x = px / N, y = py / M, em = Math.min(x, y, 1 - x, 1 - y);
    let s = 1;
    if (em < 0.05) s = em < 0.012 ? 0.95 : 1.0;
    else {
      const u = (x - 0.5) * 9, v = (y - 0.5) * 9 * M / N, a = u + v, b = u - v, ca = Math.abs(a - Math.round(a)), cb = Math.abs(b - Math.round(b));
      const line = Math.min(ca, cb);
      if (line < 0.045) s = 0.91 + line * 1.0;   // the carved trellis
      else if (em < 0.065) s = 0.92;
    }
    const fib = 0.92 + 0.14 * hsh(px, py) + 0.04 * vnR(x * 60, y * 60);
    const o = (py * N + px) * 4;
    for (let k = 0; k < 3; k++) d[o + k] = Math.max(0, Math.min(255, B[k] * s * fib));
    d[o + 3] = 255;
  }
}

export function rugLuxTexture() { return memo('rugLux', () => canvasTex(1024, 880, (d) => rugLuxPix(d, 1024, 880), null)); }
export function rugCreamTexture() { return memo('rugCream', () => canvasTex(1024, 760, (d) => rugCreamPix(d, 1024, 760), null)); }

// ---- James's rug picks (Pinterest board "furniture for model", 8 Dec): four bold, hand-made-looking wool rugs, each with fibre
// noise and a slightly wobbly hand-drawn line so they read as tufted wool, not print
const jh = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const jvn = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g);
  return (jh(i, j) * (1 - u) + jh(i + 1, j) * u) * (1 - v) + (jh(i, j + 1) * (1 - u) + jh(i + 1, j + 1) * u) * v; };
function woolPut(d, i, c, px, py, shag) {   // fibre noise: fine tufts, a soft abrash wash, a little shading in a shag pile
  const n = jh(px * 0.71, py * 0.53) * 0.12 - 0.06, w = jvn(px / 90, py / 140) * 0.08 - 0.04, s = shag ? (jvn(px / 6, py / 6) - 0.5) * 0.18 : 0, k = 1 + n + w + s;
  d[i] = Math.max(0, Math.min(255, c[0] * k)); d[i + 1] = Math.max(0, Math.min(255, c[1] * k)); d[i + 2] = Math.max(0, Math.min(255, c[2] * k)); d[i + 3] = 255;
}
// a pale blue shag field in a burgundy and blue checkerboard border (the Berber "checked" rug)
function rugCheckPix(d, N, M) {
  const blue = rgb('#9fb5c2'), bur = rgb('#6a1726'), pale = rgb('#a3b8c4');
  const sq = N / 26;
  for (let py = 0; py < M; py++) for (let px = 0; px < N; px++) {
    const ex = Math.min(px, N - 1 - px), ey = Math.min(py, M - 1 - py), e = Math.min(ex, ey), wob = (jvn(px / 40, py / 40) - 0.5) * 6;
    let c = blue, shag = true;
    if (e < 2 * sq + wob) { const a = Math.floor((px + wob) / sq), b = Math.floor((py + wob) / sq); c = (a + b) % 2 ? bur : pale; shag = false; }
    woolPut(d, (py * N + px) * 4, c, px, py, shag);
  }
}
// cream with burgundy bars: pairs of wide burgundy stripes crossed by burgundy bands, a check, with mustard flecks where they cross
function rugPlaidPix(d, N, M) {
  const cream = rgb('#efe5d4'), bur = rgb('#7d2133'), mus = rgb('#c99a3a');
  for (let py = 0; py < M; py++) for (let px = 0; px < N; px++) {
    const x = px / N, y = py / M, wx = (jvn(px / 30, py / 50) - 0.5) * 0.006, wy = (jvn(px / 50, py / 30) - 0.5) * 0.006;
    const cx = ((x + wx) * 5) % 1, cy = ((y + wy) * 7) % 1, vx = cx > 0.12 && cx < 0.42, hy = cy > 0.1 && cy < 0.38;
    let c = cream; if (vx || hy) c = bur; if (vx && hy && cx > 0.24 && cx < 0.3) c = mus;
    if (Math.min(x, 1 - x, y, 1 - y) < 0.02) c = bur;
    woolPut(d, (py * N + px) * 4, c, px, py, false);
  }
}
// pale blue with an irregular hand-drawn grid of thick rust lines
function rugGridRustPix(d, N, M) {
  const blue = rgb('#a6bdca'), rust = rgb('#8a3820');
  const cols = [0.08, 0.27, 0.43, 0.6, 0.79, 0.93], rows = [0.06, 0.2, 0.33, 0.47, 0.59, 0.74, 0.86, 0.95];
  for (let py = 0; py < M; py++) for (let px = 0; px < N; px++) {
    const x = px / N, y = py / M; let c = blue;
    for (const cx of cols) if (Math.abs(x - cx - (jvn(py / 70, cx * 9) - 0.5) * 0.03) < 0.018 + (jvn(py / 25, cx * 5) - 0.5) * 0.008) c = rust;
    for (const ry of rows) if (Math.abs(y - ry - (jvn(px / 70, ry * 9) - 0.5) * 0.025) < 0.014 + (jvn(px / 25, ry * 5) - 0.5) * 0.006) c = rust;
    woolPut(d, (py * N + px) * 4, c, px, py, false);
  }
}
// oatmeal wool crossed by thin cobalt lines at an angle, a big lattice
function rugGridNavyPix(d, N, M) {
  const oat = rgb('#d8c1a3'), navy = rgb('#1f36a8');
  const a = 0.38, ca = Math.cos(a), sa = Math.sin(a), sp = 0.2;
  for (let py = 0; py < M; py++) for (let px = 0; px < N; px++) {
    const x = px / N, y = py / N, u = x * ca + y * sa, v = -x * sa + y * ca, du = Math.abs(((u / sp) % 1 + 1) % 1 - 0.5), dv = Math.abs(((v / (sp * 1.6)) % 1 + 1) % 1 - 0.5);
    const c = (0.5 - du) * sp < 0.006 || (0.5 - dv) * sp * 1.6 < 0.006 ? navy : oat;
    woolPut(d, (py * N + px) * 4, c, px, py, false);
  }
}
// the two line-grid rugs went (Charlie, 9 Dec: "the blue line rug looks shit"): a cream Berber with a sparse, soft charcoal diamond
// drawn by hand into a deep pile, and a natural jute weave in a cream cotton border
function rugBerberPix(d, N, M) {
  const cream = rgb('#ece3d3'), char = rgb('#45403b');
  const nx = 3.2, ny = nx * M / N * 1.15;
  for (let py = 0; py < M; py++) for (let px = 0; px < N; px++) {
    const x = px / N, y = py / M, wx = (jvn(px / 55, py / 80) - 0.5) * 0.035, wy = (jvn(px / 80, py / 55) - 0.5) * 0.035;
    const u = (x + wx) * nx, v = (y + wy) * ny, a = Math.abs(((u + v) % 1 + 1) % 1 - 0.5), b = Math.abs(((u - v) % 1 + 1) % 1 - 0.5);
    const lw = 0.022 + (jvn(px / 18, py / 18) - 0.5) * 0.012, gap = jvn(px / 9, py / 9) > 0.82;   // an uneven hand-knotted line, a few breaks
    let c = cream; if ((0.5 - a < lw || 0.5 - b < lw) && !gap) c = char;
    if (Math.min(x, 1 - x) < 0.012 || Math.min(y, 1 - y) < 0.01) c = cream;
    woolPut(d, (py * N + px) * 4, c, px, py, true);
  }
}
function rugJutePix(d, N, M) {
  const jute = rgb('#b99a6e'), jute2 = rgb('#a2845a'), cot = rgb('#eae2d2');
  for (let py = 0; py < M; py++) for (let px = 0; px < N; px++) {
    const x = px / N, y = py / M, e = Math.min(x, 1 - x, (y) * M / N, (1 - y) * M / N);
    let c;
    if (e < 0.045) c = cot;
    else { const row = Math.floor(py / 5), col = Math.floor(px / 5), wv = ((row + col) % 2) ? 1 : 0, s = jvn(px / 3, py / 7) * 0.5 + jh(col, row) * 0.5;
      c = s > 0.55 ? jute2 : jute; const k = 0.9 + 0.2 * wv * ((px % 5) / 5); c = [c[0] * k, c[1] * k, c[2] * k]; }
    woolPut(d, (py * N + px) * 4, c, px, py, false);
  }
}
function rugOatPix(d, N, M) {
  const oat = rgb('#d9cbb4'), oat2 = rgb('#c7b79d');
  for (let py = 0; py < M; py++) for (let px = 0; px < N; px++) {
    const x = px / N, y = py / M, e = Math.min(x, 1 - x, y * M / N, (1 - y) * M / N), b = e > 0.05 && e < 0.075;
    woolPut(d, (py * N + px) * 4, b ? oat2 : oat, px, py, true);
  }
}
export function rugOatTexture() { return memo('rugOat', () => canvasTex(1024, 820, (d) => rugOatPix(d, 1024, 820), null)); }
export function rugBerberTexture() { return memo('rugBerber', () => canvasTex(1024, 820, (d) => rugBerberPix(d, 1024, 820), null)); }
export function rugJuteTexture() { return memo('rugJute', () => canvasTex(1024, 820, (d) => rugJutePix(d, 1024, 820), null)); }
export function rugCheckTexture() { return memo('rugCheck', () => canvasTex(1024, 820, (d) => rugCheckPix(d, 1024, 820), null)); }
export function rugPlaidTexture() { return memo('rugPlaid', () => canvasTex(1024, 820, (d) => rugPlaidPix(d, 1024, 820), null)); }
export function rugGridRustTexture() { return memo('rugGridRust', () => canvasTex(1024, 820, (d) => rugGridRustPix(d, 1024, 820), null)); }
export function rugGridNavyTexture() { return memo('rugGridNavy', () => canvasTex(1024, 820, (d) => rugGridNavyPix(d, 1024, 820), null)); }
