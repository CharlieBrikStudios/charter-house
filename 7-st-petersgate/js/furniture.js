// Furnished cut-away apartments: every layout dressed from the Ollier Smurthwaite plans
// (furniture positions read off the 1:50 marketing plans) with a premium palette —
// velvet and bouclé upholstery, walnut, Calacatta-style marble, brushed brass, wool rugs,
// channel-tufted headboards, shaker kitchens with marble worktops, plants.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { CUT, tex } from './materials.js?v=1796690000';
import { FLOOR_H } from './data.js?v=1796690000';
import { Forest } from './trees.js?v=1796690000';

const FH = FLOOR_H;
const DIR = { '+x': [1, 0], '-x': [-1, 0], '+z': [0, 1], '-z': [0, -1] };

// ------------------------------------------------------------------ materials
function capped(mat, cap = '#4a423b') {
  mat.clippingPlanes = [CUT];
  mat.side = THREE.DoubleSide; mat.shadowSide = THREE.FrontSide;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev && prev(sh, r);
    sh.uniforms.uCapF = { value: new THREE.Color(cap) };
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uCapF;')
      .replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif (!gl_FrontFacing) gl_FragColor = vec4(uCapF, 1.0);');
  };
  return mat;
}

export function furnitureMaterials(base) {
  const T = (n, o) => tex(base + 'tex/' + n, o);
  const fabricN = T('fabric_n.jpg', { srgb: false });
  const timber = T('timber_albedo.jpg');
  const velvet = (c, sh) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.82, sheen: 1, sheenColor: new THREE.Color(sh), sheenRoughness: 0.42, normalMap: fabricN, normalScale: new THREE.Vector2(0.25, 0.25) });
  const F = {
    taupe: velvet('#8c7b6e', '#e2d2c4'), sage: velvet('#74866b', '#cfdcc2'), navy: velvet('#2c3852', '#8b9bc0'), rose: velvet('#a77e74', '#efd2c8'),
    boucle: new THREE.MeshStandardMaterial({ color: '#ebe4d9', roughness: 1, normalMap: fabricN, normalScale: new THREE.Vector2(0.7, 0.7) }),
    cognac: new THREE.MeshPhysicalMaterial({ color: '#8b4f2c', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 }),
    linen: new THREE.MeshStandardMaterial({ color: '#f1ece4', roughness: 0.95, normalMap: fabricN, normalScale: new THREE.Vector2(0.3, 0.3) }),
    sand: new THREE.MeshStandardMaterial({ color: '#bba78d', roughness: 0.96, normalMap: fabricN, normalScale: new THREE.Vector2(0.45, 0.45) }),   // the warm beige linen sofa of the Print House CGI
    linenGrey: new THREE.MeshStandardMaterial({ color: '#cbc4ba', roughness: 0.95, normalMap: fabricN, normalScale: new THREE.Vector2(0.3, 0.3) }),
    duvet: new THREE.MeshStandardMaterial({ color: '#f4f0e9', roughness: 0.93, normalMap: fabricN, normalScale: new THREE.Vector2(0.22, 0.22) }),   // cotton bedding (the soft bed)
    rust: new THREE.MeshStandardMaterial({ color: '#a45f37', roughness: 0.9, normalMap: fabricN, normalScale: new THREE.Vector2(0.5, 0.5) }),
    ink: new THREE.MeshStandardMaterial({ color: '#2a3449', roughness: 0.9, normalMap: fabricN, normalScale: new THREE.Vector2(0.5, 0.5) }),
    mustard: new THREE.MeshStandardMaterial({ color: '#c39a3e', roughness: 0.85, normalMap: fabricN, normalScale: new THREE.Vector2(0.5, 0.5) }),
    walnut: new THREE.MeshPhysicalMaterial({ map: timber, color: '#7d5538', roughness: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.25 }),
    oak: new THREE.MeshStandardMaterial({ map: timber, color: '#e2c09a', roughness: 0.5 }),
    travert: new THREE.MeshPhysicalMaterial({ map: T('marble.jpg'), color: '#e6d4bc', roughness: 0.55, clearcoat: 0.15, clearcoatRoughness: 0.5 }),   // honed travertine
    marble: new THREE.MeshPhysicalMaterial({ map: T('marble.jpg'), roughness: 0.12, clearcoat: 0.8, clearcoatRoughness: 0.07 }),
    brass: new THREE.MeshStandardMaterial({ color: '#c9a35d', metalness: 1, roughness: 0.24 }),
    black: new THREE.MeshStandardMaterial({ color: '#1c1b1a', metalness: 0.6, roughness: 0.42 }),
    green: new THREE.MeshStandardMaterial({ color: '#2e4a3e', roughness: 0.5 }),
    navyK: new THREE.MeshStandardMaterial({ color: '#253049', roughness: 0.5 }),
    // site palettes: The Print House (charcoal and pale oak, per its CGIs) and Oldham Street Lofts (sage shaker, warm oak)
    charcoalK: new THREE.MeshStandardMaterial({ color: '#3a3c3f', roughness: 0.42 }),
    sageK: new THREE.MeshStandardMaterial({ color: '#8d9e8a', roughness: 0.48 }),
    dove: velvet('#b8b4ae', '#e8e4de'), charcoalF: velvet('#3d3f43', '#8f939a'), oatmeal: velvet('#cdbfaa', '#f1e6d4'),
    oakPale: new THREE.MeshStandardMaterial({ map: timber, color: '#f2e2c8', roughness: 0.5 }),
    paint: new THREE.MeshStandardMaterial({ color: '#ebe5da', roughness: 0.62 }),
    tv: new THREE.MeshPhysicalMaterial({ color: '#07080a', roughness: 0.06, metalness: 0.3, clearcoat: 1 }),
    rug1: new THREE.MeshStandardMaterial({ map: T('rug1.jpg'), roughness: 1 }),
    rug2: new THREE.MeshStandardMaterial({ map: T('rug2.jpg'), roughness: 1 }),
    shade: new THREE.MeshStandardMaterial({ color: '#f4e8d2', roughness: 0.9, emissive: new THREE.Color('#ffc983'), emissiveIntensity: 0.55 }),
    glassM: new THREE.MeshPhysicalMaterial({ color: '#eef3f4', roughness: 0.04, metalness: 0, transmission: 1, thickness: 0.003, ior: 1.5 }),
    ceramic: new THREE.MeshPhysicalMaterial({ color: '#f1eee8', roughness: 0.25, clearcoat: 0.6 }),
    hood: new THREE.MeshStandardMaterial({ color: '#c3c6c9', metalness: 0.85, roughness: 0.32 }),
    stone: new THREE.MeshStandardMaterial({ color: '#d8d1c6', roughness: 0.85 }),
    terracotta: new THREE.MeshStandardMaterial({ color: '#b46d4c', roughness: 0.8 }),
    soil: new THREE.MeshStandardMaterial({ color: '#3a2e25', roughness: 1 }),
    stem: new THREE.MeshStandardMaterial({ color: '#56664a', roughness: 0.8 }),
    bookA: new THREE.MeshStandardMaterial({ color: '#7a2f29', roughness: 0.7 }),
    bookB: new THREE.MeshStandardMaterial({ color: '#d2c3a6', roughness: 0.7 }),
    bookC: new THREE.MeshStandardMaterial({ color: '#2b3d4f', roughness: 0.7 }),
    lemon: new THREE.MeshStandardMaterial({ color: '#e7c23a', roughness: 0.55 }),
    sinkM: new THREE.MeshStandardMaterial({ color: '#2a2a2a', metalness: 0.5, roughness: 0.35 }),
    plinth: new THREE.MeshStandardMaterial({ color: '#2a2622', roughness: 0.8 }),
    // Charter House kitchens as the developer's CGIs (Charlie, 11 Nov): warm greige shaker, dark marble-effect quartz
    // worktop with white and gold veining, dark bronze knobs and cup pulls, matt black swan-neck tap, LED under the wall units
    greigeK: new THREE.MeshStandardMaterial({ color: '#b5a79b', roughness: 0.5 }),
    charcoalK: new THREE.MeshStandardMaterial({ color: '#35383a', roughness: 0.48 }),   // the CGIs' matt charcoal units (10 Dec draft)
    marbleDark: new THREE.MeshPhysicalMaterial({ map: T('marble_dark.jpg'), roughness: 0.14, clearcoat: 0.85, clearcoatRoughness: 0.08 }),
    bronzeP: new THREE.MeshStandardMaterial({ color: '#3b2f27', metalness: 0.75, roughness: 0.38 }),
    matBlack: new THREE.MeshStandardMaterial({ color: '#1b1b1b', metalness: 0.35, roughness: 0.5 }),
    ledGlow: new THREE.MeshStandardMaterial({ color: '#fff1d8', emissive: new THREE.Color('#ffd9a3'), emissiveIntensity: 2.4, roughness: 0.5 }),
    // James's Pinterest board (8 Dec): pale blue cord, rust wool, olive velvet; burgundy and mustard cushions; powder-coated
    // tube frames in red, cobalt and orange; a dark stained timber frame
    cordBlue: new THREE.MeshPhysicalMaterial({ color: '#9fb7cc', roughness: 0.86, sheen: 0.8, sheenColor: new THREE.Color('#e4eef6'), sheenRoughness: 0.5, normalMap: fabricN, normalScale: new THREE.Vector2(0.55, 0.55) }),
    rustW: velvet('#a4532f', '#e7b294'), oliveV: velvet('#4b5331', '#a9b37f'), burgundy: velvet('#7a1f2c', '#d6a0a8'), blush: velvet('#d9a493', '#f6dcd2'),
    redTube: new THREE.MeshPhysicalMaterial({ color: '#b5201d', roughness: 0.3, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    blueTube: new THREE.MeshPhysicalMaterial({ color: '#1f4fd6', roughness: 0.28, metalness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.15 }),
    orangeTube: new THREE.MeshPhysicalMaterial({ color: '#e8561f', roughness: 0.3, metalness: 0.15, clearcoat: 0.6, clearcoatRoughness: 0.2 }),
    frameDark: new THREE.MeshPhysicalMaterial({ map: timber, color: '#4a2c24', roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.25 }),
    mirrorG: new THREE.MeshStandardMaterial({ color: '#dfe6ea', roughness: 0.03, metalness: 1 }),
  };
  for (const m of Object.values(F)) capped(m);
  return F;
}

// ------------------------------------------------------------------ kit: collects geometry per material
const rb = (w, h, d, r = 0.03, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3));
const cyl = (rt, rbm, h, s = 20, open = false) => new THREE.CylinderGeometry(rt, rbm, h, s, 1, open);
// a soft upholstered block: a finely rounded box whose faces swell like a filled cushion (top: the top crowns; front / back: the
// front or both big faces bow out; side: every face a little), with normals smoothed over the whole shape so it shades as one soft
// form, not as a box with bevelled edges (Charlie, 7 Dec video: "improve in general the quality of the sofas")
const puff = (w, h, d, r, { top = 0, front = 0, both = 0, side = 0, seg = 5 } = {}) => {
  const g = new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-3, h / 2 - 1e-3, d / 2 - 1e-3)), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ux = 2 * x / w, uy = 2 * y / h, uz = 2 * z / d;
    const fx = Math.max(0, 1 - ux * ux), fy = Math.max(0, 1 - uy * uy), fz = Math.max(0, 1 - uz * uz);
    let X = x, Y = y, Z = z;
    if (top && uy > 0) Y += top * fx * fz * uy;
    if (front && uz > 0) Z += front * fx * fy * uz;
    if (both) Z += both * fx * fy * uz;
    if (side) { X += side * fy * fz * Math.sign(ux) * Math.min(1, Math.abs(ux)); Z += side * fy * fx * Math.sign(uz) * Math.min(1, Math.abs(uz)); }
    p.setXYZ(i, X, Y, Z);
  }
  const ix = g.index ? g.index.array : null, n = ix ? ix.length : p.count, sum = new Map(), key = (i) => `${Math.round(p.getX(i) * 2e3)},${Math.round(p.getY(i) * 2e3)},${Math.round(p.getZ(i) * 2e3)}`;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let t = 0; t < n; t += 3) {
    const a = ix ? ix[t] : t, b = ix ? ix[t + 1] : t + 1, c = ix ? ix[t + 2] : t + 2;
    A.fromBufferAttribute(p, a); B.fromBufferAttribute(p, b); C.fromBufferAttribute(p, c);
    const fn = B.clone().sub(A).cross(C.clone().sub(A));
    for (const v of [a, b, c]) { const k = key(v), q = sum.get(k); if (q) q.add(fn); else sum.set(k, fn.clone()); }
  }
  const nn = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const q = sum.get(key(i)).clone().normalize(); nn.setXYZ(i, q.x, q.y, q.z); }
  nn.needsUpdate = true; return g;
};

class Kit {
  constructor() { this.b = {}; this.m = new THREE.Matrix4(); this.lx = new THREE.Vector2(1, 0); }
  at(x, y, z, face) {
    const [dx, dz] = Array.isArray(face) ? face : DIR[face || '+z'];
    const th = Math.atan2(dx, dz);
    this.m.makeRotationY(th).setPosition(x, y, z);
    this.lx.set(Math.cos(th), -Math.sin(th));        // world direction of local +x
    this.cx = x; this.cz = z;
    return this;
  }
  localX(wx, wz) { return (wx - this.cx) * this.lx.x + (wz - this.cz) * this.lx.y; }
  put(key, g, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
    if (g.index) g = g.toNonIndexed();
    if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry);
    g.translate(x, y, z); g.applyMatrix4(this.m);
    (this.b[key] ||= []).push(g);
  }
}

// ------------------------------------------------------------------ pieces (local: front = +z, floor at y = 0)
// James's sofas (Pinterest, 8 Dec): 'frame' a long low cord sofa in a dark timber tray frame; 'tube' a boxy wool sofa with soft
// arms on a slim red steel frame; 'modular' an olive velvet Camaleonda-style run of deep, tufted, pillowy modules
function sofaFrame(K, { len, dep, fab, cushions }) {
  const fr = 'frameDark', hB = 0.2, t = 0.05;
  K.put(fr, rb(len, hB, dep, 0.012), 0, hB / 2 + 0.03, 0);                                     // the timber tray, a shadow gap under it
  K.put(fr, rb(len - 0.1, 0.03, dep - 0.1, 0.006), 0, 0.015, 0);
  for (const sx of [-1, 1]) K.put(fr, rb(t, 0.58, dep, 0.012), sx * (len / 2 - t / 2), 0.29 + 0.03, 0);   // timber end panels
  K.put(fr, rb(len, 0.5, t, 0.012), 0, 0.25 + 0.23, -dep / 2 + t / 2);                          // and back
  const inner = len - 2 * t - 0.02, n = 3, cw = inner / n;
  for (let i = 0; i < n; i++) { const x = -inner / 2 + cw * (i + 0.5);
    K.put(fab, puff(cw - 0.012, 0.2, dep - t - 0.24, 0.07, { top: 0.03, front: 0.015, side: 0.012 }), x, hB + 0.03 + 0.1, 0.12);
    K.put(fab, puff(cw - 0.016, 0.44, 0.22, 0.09, { both: 0.045, top: 0.02, side: 0.012 }), x, hB + 0.03 + 0.2 + 0.2, -dep / 2 + t + 0.13, 0, -0.12); }
  const seatT = hB + 0.03 + 0.2, [c1, c2] = cushions;
  K.put(c1, puff(0.46, 0.46, 0.11, 0.05, { both: 0.035, side: 0.01 }), -len / 2 + 0.42, seatT + 0.25, -dep / 2 + 0.5, 0.06, -0.2);
  K.put(c2, puff(0.42, 0.42, 0.1, 0.05, { both: 0.032, side: 0.01 }), len / 2 - 0.42, seatT + 0.23, -dep / 2 + 0.49, -0.08, -0.2);
}
function sofaTube(K, { len, dep, fab, cushions }) {
  const tb = 'redTube', r = 0.016, legH = 0.2;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) K.put(tb, cyl(r, r, legH, 12), sx * (len / 2 - 0.05), legH / 2, sz * (dep / 2 - 0.06));
    K.put(tb, cyl(r, r, dep - 0.12, 12), sx * (len / 2 - 0.05), 0.04, 0, 0, Math.PI / 2);        // side rails low down
    K.put(fab, puff(0.2, 0.42, dep, 0.09, { top: 0.025, side: 0.012 }), sx * (len / 2 - 0.1), legH + 0.21, 0);   // soft square arms
  }
  K.put(tb, cyl(r, r, len - 0.1, 12), 0, legH - 0.01, dep / 2 - 0.06, 0, 0, Math.PI / 2);
  K.put(tb, cyl(r, r, len - 0.1, 12), 0, legH - 0.01, -dep / 2 + 0.06, 0, 0, Math.PI / 2);
  K.put(fab, puff(len - 0.4, 0.16, dep - 0.04, 0.05, { side: 0.006 }), 0, legH + 0.08, 0);          // the seat deck
  const inner = len - 0.4, n = inner > 1.6 ? 3 : 2, cw = inner / n;
  for (let i = 0; i < n; i++) { const x = -inner / 2 + cw * (i + 0.5);
    K.put(fab, puff(cw - 0.012, 0.16, dep - 0.28, 0.06, { top: 0.03, front: 0.014, side: 0.01 }), x, legH + 0.16 + 0.08, 0.12);
    K.put(fab, puff(cw - 0.014, 0.42, 0.22, 0.09, { both: 0.05, top: 0.025, side: 0.014 }), x, legH + 0.16 + 0.16 + 0.19, -dep / 2 + 0.15, 0, -0.14); }
  const seatT = legH + 0.32, [c1, c2] = cushions;
  K.put(c1, puff(0.44, 0.44, 0.1, 0.05, { both: 0.035, side: 0.01 }), -len / 2 + 0.47, seatT + 0.25, -dep / 2 + 0.5, 0.08, -0.2);
  K.put(c2, puff(0.4, 0.4, 0.09, 0.05, { both: 0.032, side: 0.01 }), len / 2 - 0.46, seatT + 0.23, -dep / 2 + 0.49, -0.07, -0.2);
}
function sofaModular(K, { len, dep, fab }) {
  // deep tufted modules: each a square seat of four pillowy pads on a pillowy base, a pillowy back roll, rolls at the ends
  const n = Math.max(2, Math.round(len / 0.95)), mw = len / n, base = 0.18;
  for (let i = 0; i < n; i++) { const x = -len / 2 + mw * (i + 0.5);
    K.put(fab, puff(mw - 0.01, base, dep, 0.07, { side: 0.02, top: 0.01 }), x, base / 2, 0);
    for (const ox of [-0.25, 0.25]) for (const oz of [-0.2, 0.2]) K.put(fab, puff(mw / 2 - 0.006, 0.17, (dep - 0.24) / 2 - 0.004, 0.07, { top: 0.045, side: 0.02 }), x + ox * mw, base + 0.07, 0.1 + oz * (dep - 0.24));
    for (const ox of [-0.25, 0.25]) K.put(fab, puff(mw / 2 - 0.008, 0.36, 0.26, 0.1, { both: 0.05, top: 0.04, side: 0.02 }), x + ox * mw, base + 0.26, -dep / 2 + 0.15, 0, -0.08); }
  for (const sx of [-1, 1]) K.put(fab, puff(0.24, 0.3, dep - 0.04, 0.1, { top: 0.05, side: 0.03 }), sx * (len / 2 - 0.1), base + 0.15, 0.02);
}
// a filled scatter cushion: two domed faces sewn at a seam, thick in the middle and thin at the edge, its corners drawn in to
// the familiar pinched points (local: the face is the x-y plane, thickness along z)
const pillow = (w, h, t, seg = 18) => {
  const half = (s) => { const g = new THREE.PlaneGeometry(w, h, seg, seg), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), u = 2 * x / w, v = 2 * y / h;
      const pinch = 1 - 0.07 * Math.abs(u * v) ** 1.5, bulge = Math.pow(Math.max(0, 1 - u * u), 0.45) * Math.pow(Math.max(0, 1 - v * v), 0.45);
      p.setXYZ(i, x * pinch, y * pinch, s * (t / 2) * bulge); }
    if (s < 0) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) { const q = ix[k]; ix[k] = ix[k + 1]; ix[k + 1] = q; } }
    return g; };
  const g = mergeVertices(mergeGeometries([half(1), half(-1)]).deleteAttribute('uv').deleteAttribute('normal'), 1e-4);
  g.computeVertexNormals(); const p = g.attributes.position, uv = new Float32Array(p.count * 2);   // texture coordinates, as every other piece in its bucket
  for (let i = 0; i < p.count; i++) { uv[2 * i] = p.getX(i) / w + 0.5; uv[2 * i + 1] = p.getY(i) / h + 0.5; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
};
// a welt (piping) round a rounded rectangle: hw, hd half sizes, r corner radius, in the x-z plane at y = 0
const pipeLoop = (hw, hd, r, tr = 0.0055) => {
  const pts = [], q = 6; r = Math.min(r, hw - 1e-3, hd - 1e-3);
  for (const [cx, cz, a0] of [[hw - r, hd - r, 0], [-(hw - r), hd - r, Math.PI / 2], [-(hw - r), -(hd - r), Math.PI], [hw - r, -(hd - r), 1.5 * Math.PI]])
    for (let k = 0; k <= q; k++) { const a = a0 + (Math.PI / 2) * k / q; pts.push(new THREE.Vector3(cx + r * Math.cos(a), 0, cz + r * Math.sin(a))); }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'centripetal'), 96, tr, 6, true);
};
// a well-made modern three-seater (Charlie, 9 Dec: "sofa is still shit"): narrow track arms, a fabric base on timber or slim black
// legs, loose crowned seat cushions and plump back cushions, each with a welt at its seams, filled scatter cushions with pinched
// corners; proportions of a real sofa (seat 0.45 m, arms 0.6 m, back 0.8 m)
function sofaReal(K, { len, dep, fab, cushions, legs = 'timber' }) {
  const legH = legs === 'metal' ? 0.15 : 0.11, aw = 0.15, baseT = 0.3, seatH = 0.15, backZ = -dep / 2;
  const lm = legs === 'metal' ? 'matBlack' : 'frameDark';
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    if (legs === 'metal') K.put(lm, cyl(0.009, 0.009, legH, 12), sx * (len / 2 - 0.07), legH / 2, sz * (dep / 2 - 0.08));
    else K.put(lm, cyl(0.022, 0.015, legH, 16), sx * (len / 2 - 0.06), legH / 2, sz * (dep / 2 - 0.07), 0, sz * 0.08, -sx * 0.08); }
  K.put(fab, puff(len - 0.012, baseT - legH, dep - 0.02, 0.022, { side: 0.004 }), 0, (legH + baseT) / 2, 0);              // the upholstered base
  for (const sx of [-1, 1]) {                                                                                                // track arms
    const ax = sx * (len / 2 - aw / 2), aT = 0.62;
    K.put(fab, puff(aw, aT - legH, dep, 0.035, { top: 0.012, side: 0.005 }), ax, (legH + aT) / 2, 0);
    for (const ex of [-1, 1]) { const g = cyl(0.0055, 0.0055, dep - 0.07, 6); K.put(fab, g, ax + ex * (aw / 2 - 0.01), aT - 0.01, 0, 0, Math.PI / 2); }
  }
  const inner = len - 2 * aw, n = inner > 1.45 ? 3 : 2, cw = inner / n;
  K.put(fab, puff(inner + 0.01, 0.5, 0.17, 0.04, { both: 0.012, top: 0.01 }), 0, baseT + 0.25, backZ + 0.085);             // back frame
  const sd = dep - 0.19, sz0 = backZ + 0.17 + sd / 2;
  for (let i = 0; i < n; i++) { const x = -inner / 2 + cw * (i + 0.5), j = (i % 2 ? 1 : -1) * 0.004;
    K.put(fab + '@seat', puff(cw - 0.012, seatH, sd, 0.04, { top: 0.024, front: 0.012, side: 0.008 }), x, baseT + seatH / 2 + j, sz0);   // seat cushion
    for (const yy of [seatH / 2 - 0.013, -seatH / 2 + 0.013]) K.put(fab, pipeLoop((cw - 0.012) / 2 - 0.006, sd / 2 - 0.006, 0.03), x, baseT + seatH / 2 + yy + j, sz0);
    // back cushion, leaning back, with a welt round its front face
    const bh = 0.46, bt = 0.18, by = baseT + seatH + bh / 2 - 0.02, bz = backZ + 0.17 + bt / 2 - 0.02, tilt = -0.17;
    K.put(fab + '@back', puff(cw - 0.014, bh, bt, 0.075, { both: 0.055, top: 0.03, side: 0.016 }), x, by, bz, 0, tilt);
    const wl = pipeLoop((cw - 0.014) / 2 - 0.012, bh / 2 - 0.012, 0.05); wl.rotateX(Math.PI / 2); wl.translate(0, 0, bt / 2 - 0.01);
    K.put(fab, wl, x, by, bz, 0, tilt);
  }
  const top = baseT + seatH, [c1, c2] = cushions || [];
  if (c1) K.put(c1 + '@pil', pillow(0.46, 0.46, 0.16), -inner / 2 + 0.3, top + 0.24, backZ + 0.43, 0.25, -0.3, 0.06);
  if (c2) K.put(c2 + '@pil', pillow(0.42, 0.42, 0.15), inner / 2 - 0.29, top + 0.22, backZ + 0.42, -0.3, -0.28, -0.05);
}
function sofa(K, opts) {
  const o = { len: 2.1, dep: 0.92, fab: 'taupe', chaise: null, cushions: ['rust', 'mustard'], style: null, ...opts };
  if (o.style === 'real') return sofaReal(K, o);
  if (o.style === 'frame') return sofaFrame(K, o);
  if (o.style === 'tube') return sofaTube(K, o);
  if (o.style === 'modular') return sofaModular(K, o);
  return sofaClassic(K, o);
}
function sofaClassic(K, { len = 2.1, dep = 0.92, fab = 'taupe', chaise = null, cushions = ['rust', 'mustard'] }) {
  // a deep contemporary sofa (Charlie, 7 Dec video: "improve in general the quality of the sofas"): a soft plinth on tapered walnut
  // legs, rounded track arms, crowned seat cushions with a soft front roll, plump back cushions that lean back, and filled scatter
  // cushions; same footprint and seat height (0.47 m) as before, so nothing round it moves
  const legH = 0.08;
  K.put(fab, puff(len, 0.24, dep, 0.06, { side: 0.006 }), 0, legH + 0.12, 0);
  for (const sx of [-1, 1]) {
    K.put(fab, puff(0.2, 0.6, dep, 0.085, { top: 0.018, side: 0.008 }), sx * (len / 2 - 0.1), legH + 0.3, 0);
    for (const sz of [-1, 1]) K.put('walnut', cyl(0.024, 0.014, legH, 14), sx * (len / 2 - 0.09), legH / 2, sz * (dep / 2 - 0.09), 0, sz * 0.06, -sx * 0.06);
  }
  K.put(fab, puff(len - 0.38, 0.46, 0.2, 0.08, { top: 0.015, side: 0.006 }), 0, legH + 0.24 + 0.23, -dep / 2 + 0.1);
  const inner = len - 0.4, n = inner > 1.7 ? 3 : 2, cw = inner / n;
  for (let i = 0; i < n; i++) {
    const x = -inner / 2 + cw * (i + 0.5);
    K.put(fab + '@seat', puff(cw - 0.014, 0.15, dep - 0.26, 0.06, { top: 0.028, front: 0.012, side: 0.01 }), x, legH + 0.24 + 0.075, 0.1);
    K.put(fab + '@back', puff(cw - 0.02, 0.42, 0.18, 0.08, { both: 0.04, top: 0.02, side: 0.012 }), x, legH + 0.24 + 0.15 + 0.21, -dep / 2 + 0.28, 0, -0.16);
  }
  // the tags after '@' tell the photoreal renderer which piece is a seat, a back or a scatter cushion, so it can crease them and
  // swap the scatter cushions for scanned ones that sit flush (Charlie, 14 Dec: the soft furnishings for Charter House too)
  // scatter cushions sit on the seat and lean on the back cushions, clear of both (Charlie, 3 Dec round 18: "these cushions are
  // glitching inside the sofa"): the seat top is at 0.47 m (0.5 at the crown), the back cushions' faces about 0.36 m in from the back
  const [c1, c2] = cushions, seatT = legH + 0.24 + 0.15;
  K.put(c1 + '@pil', puff(0.44, 0.44, 0.1, 0.05, { both: 0.035, side: 0.01 }), -len / 2 + 0.47, seatT + 0.25, -dep / 2 + 0.52, 0.08, -0.2);
  K.put(c2 + '@pil', puff(0.4, 0.4, 0.09, 0.05, { both: 0.032, side: 0.01 }), len / 2 - 0.46, seatT + 0.23, -dep / 2 + 0.51, -0.07, -0.2);
  if (chaise) {
    const sx = chaise.side, cl = chaise.len, x = sx * (len / 2 - 0.42);
    K.put(fab, puff(0.84, 0.24, cl + 0.05, 0.06, { side: 0.006 }), x, legH + 0.12, dep / 2 + cl / 2 - 0.03);
    K.put(fab + '@seat', puff(0.8, 0.15, cl, 0.06, { top: 0.028, front: 0.012, side: 0.01 }), x, legH + 0.24 + 0.075, dep / 2 + cl / 2 - 0.05);
    K.put('walnut', cyl(0.024, 0.014, legH, 14), x + sx * 0.34, legH / 2, dep / 2 + cl - 0.08);
  }
}

function armchair(K, { fab = 'cognac' }) {
  K.put(fab, rb(0.8, 0.26, 0.8, 0.06), 0, 0.22, 0);
  K.put(fab, rb(0.8, 0.5, 0.18, 0.07), 0, 0.55, -0.31, 0, -0.12);
  for (const sx of [-1, 1]) K.put(fab, rb(0.14, 0.42, 0.74, 0.06), sx * 0.33, 0.45, 0.02);
  K.put(fab, rb(0.54, 0.12, 0.58, 0.05), 0, 0.4, 0.06);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.put('brass', cyl(0.016, 0.012, 0.09, 8), sx * 0.34, 0.045, sz * 0.32);
  K.put('linenGrey@pil', rb(0.4, 0.38, 0.12, 0.05), 0.05, 0.62, -0.18, 0.2, -0.25);
}

function bed(K, { w = 1.5, len = 2.05, fab = 'navy', throwM = 'rust', pillow2 = 'linenGrey', soft = false }) {
  if (soft) return softBed(K, { w, len, fab, throwM, pillow2 });
  const z0 = -len / 2;
  K.put(fab, rb(w + 0.1, 0.3, len, 0.05), 0, 0.06 + 0.15, 0);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.put('walnut', cyl(0.025, 0.02, 0.06, 8), sx * (w / 2 - 0.02), 0.03, sz * (len / 2 - 0.06));
  K.put('linen', rb(w, 0.24, len - 0.06, 0.07), 0, 0.36 + 0.12, 0.01);
  K.put('linen', rb(w + 0.1, 0.11, len - 0.55, 0.05), 0, 0.6 + 0.04, 0.25);
  K.put('linen', rb(w + 0.1, 0.14, 0.24, 0.06), 0, 0.6 + 0.06, z0 + 0.62);
  K.put(throwM, rb(w + 0.16, 0.035, 0.58, 0.015), 0, 0.72, len / 2 - 0.42);
  const pw = w / 2 - 0.05;
  for (const sx of [-1, 1]) {
    K.put('linen', rb(pw, 0.17, 0.44, 0.07), sx * (pw / 2 + 0.02), 0.74, z0 + 0.3, 0, -0.5);
    K.put(pillow2, rb(pw - 0.06, 0.15, 0.4, 0.07), sx * (pw / 2 + 0.02), 0.74, z0 + 0.42, 0, -0.35);
  }
  K.put(throwM, rb(0.46, 0.34, 0.12, 0.05), 0, 0.78, z0 + 0.55, 0, -0.25);
  // channel-tufted headboard
  const n = Math.max(5, Math.round((w + 0.16) / 0.2)), pw2 = (w + 0.16) / n;
  for (let i = 0; i < n; i++) K.put(fab, rb(pw2 - 0.012, 1.08, 0.11, 0.05), -(w + 0.16) / 2 + pw2 * (i + 0.5), 0.1 + 0.54, z0 - 0.04);
  K.put(fab, rb(w + 0.2, 1.12, 0.05, 0.02), 0, 0.1 + 0.56, z0 - 0.11);
}

// ---- soft furnishings for the photoreal rooms (Charlie, 3 Dec round 17: "look how cartoonish the bed is, needs to be photo real...
// significant improvements to the bed, the cushions, pillows"): a duvet that rolls over the mattress edge and hangs down the sides and
// foot in soft folds, plump seamed pillows and cushions, a knitted throw. Geometry with smooth normals; local y = 0 on the top surface.
function drape(w, d, drop, { r = 0.05, head = false, foot = true, seg = 0.07, puff = 0.018, folds = 0.012, flare = 0.05, th = 0.03, seed = 1 } = {}) {
  // the top is the rectangle |x| <= w/2, z0 <= z <= z1 (z0 = -d/2, z1 = d/2); the cloth hangs over the sides (and the foot, z1; the
  // head, z0, when head) with roll radius r, 'drop' below the roll, the corners flaring out a little in folds
  const arc = Math.PI * r / 2, T = arc + drop, ex = T, ez0 = head ? T : 0, ez1 = foot ? T : 0;
  const nx = Math.max(8, Math.ceil((w + 2 * ex) / seg)), nz = Math.max(8, Math.ceil((d + ez0 + ez1) / seg));
  const pos = [], idx = [], clamp = [];
  const rnd = (a, b) => Math.sin(a * 12.9898 + b * 78.233 + seed * 3.1) * 0.5;
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const a = -w / 2 - ex + (w + 2 * ex) * i / nx, b = -d / 2 - ez0 + (d + ez0 + ez1) * j / nz;
    const qx = Math.max(-w / 2, Math.min(w / 2, a)), qz = Math.max(-d / 2, Math.min(d / 2, b));
    let dx = a - qx, dz = b - qz, t = Math.hypot(dx, dz);
    const cl = t > T; if (cl) { dx *= T / t; dz *= T / t; t = T; } clamp.push(cl);
    const ux = t > 1e-6 ? dx / t : 0, uz = t > 1e-6 ? dz / t : 0, corner = Math.min(1, 4 * Math.abs(ux * uz));
    let h, y;
    if (t <= arc) { const th0 = t / r; h = r * Math.sin(th0); y = -(r - r * Math.cos(th0)); }
    else { const hang = t - arc; h = r + flare * corner * hang / Math.max(drop, 1e-3) + folds * Math.sin((ux ? qz : qx) * 23 + seed) * hang / Math.max(drop, 1e-3); y = -(r + hang); }
    // a soft puff over the top, low wrinkles, the duvet slightly fuller in the middle
    const ix = Math.min(1, Math.abs(qx) / (w / 2)), iz = Math.min(1, Math.abs(qz) / (d / 2));
    if (t <= arc) y += puff * (1 - ix ** 4) * (1 - iz ** 6) + 0.004 * Math.sin(qx * 9 + seed) * Math.sin(qz * 6.5 + 2 * seed) + 0.003 * rnd(qx, qz);
    pos.push(qx + ux * h, y, qz + uz * h);
  }
  const W = nx + 1;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const v0 = j * W + i, v1 = v0 + 1, v2 = v0 + W, v3 = v2 + 1;
    if (clamp[v0] && clamp[v1] && clamp[v2] && clamp[v3]) continue;
    idx.push(v0, v2, v1, v1, v2, v3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // the underside: the same sheet 'th' in along its normal, turned over, so the hem shows a thickness and no back face
  const n = g.attributes.normal, p2 = pos.slice(); for (let k = 0; k < p2.length / 3; k++) { p2[3 * k] -= n.getX(k) * th; p2[3 * k + 1] -= n.getY(k) * th; p2[3 * k + 2] -= n.getZ(k) * th; }
  const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(p2, 3));
  const idx2 = []; for (let k = 0; k < idx.length; k += 3) idx2.push(idx[k], idx[k + 2], idx[k + 1]); g2.setIndex(idx2); g2.computeVertexNormals();
  const uvOf = (gg) => { const pp = gg.attributes.position, uv = new Float32Array(pp.count * 2); for (let k = 0; k < pp.count; k++) { uv[2 * k] = pp.getX(k) * 2.2; uv[2 * k + 1] = (pp.getZ(k) - pp.getY(k)) * 2.2; } gg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); };
  // the hem: a strip joining the two sheets round every open edge, so no edge shows the inside
  const cnt = new Map(), key = (i, j) => i < j ? i + ',' + j : j + ',' + i;
  for (let k = 0; k < idx.length; k += 3) for (const [i, j] of [[idx[k], idx[k + 1]], [idx[k + 1], idx[k + 2]], [idx[k + 2], idx[k]]]) cnt.set(key(i, j), (cnt.get(key(i, j)) || 0) + 1);
  const hp = [];
  for (let k = 0; k < idx.length; k += 3) for (const [i, j] of [[idx[k], idx[k + 1]], [idx[k + 1], idx[k + 2]], [idx[k + 2], idx[k]]]) {
    if (cnt.get(key(i, j)) !== 1) continue;
    const A = pos.slice(3 * i, 3 * i + 3), B = pos.slice(3 * j, 3 * j + 3), A2 = p2.slice(3 * i, 3 * i + 3), B2 = p2.slice(3 * j, 3 * j + 3);
    hp.push(...A, ...A2, ...B2, ...A, ...B2, ...B);
  }
  const g3 = new THREE.BufferGeometry(); g3.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3)); g3.computeVertexNormals();
  uvOf(g); uvOf(g2); uvOf(g3);
  return [g, g2, g3];
}
function pillowGeo(w, d, h, { nx = 12, nz = 9, pinch = 0.07, sag = 0.25 } = {}) {
  // a plump pillow: top and bottom domes meeting in a seam round the edge, the corners pulled in a little
  const pos = [], idx = [], W = nx + 1;
  for (const sgn of [1, -1]) {
    const base = pos.length / 3;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const u = -1 + 2 * i / nx, v = -1 + 2 * j / nz;
      const f = Math.pow(Math.max(0, 1 - Math.abs(u) ** 2.6), 0.42) * Math.pow(Math.max(0, 1 - Math.abs(v) ** 2.6), 0.42);
      const x = u * w / 2 * (1 - pinch * v * v), z = v * d / 2 * (1 - pinch * u * u);
      pos.push(x, sgn * h / 2 * f * (1 - (sgn < 0 ? sag * 0.3 : 0)) + 0.004 * Math.sin(u * 5 + v * 3), z);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const v0 = base + j * W + i, v1 = v0 + 1, v2 = v0 + W, v3 = v2 + 1; if (sgn > 0) idx.push(v0, v2, v1, v1, v2, v3); else idx.push(v0, v1, v2, v1, v3, v2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const pp = g.attributes.position, uv = new Float32Array(pp.count * 2); for (let k = 0; k < pp.count; k++) { uv[2 * k] = pp.getX(k) * 2; uv[2 * k + 1] = pp.getZ(k) * 2; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
// soft parts carry a tag after '@' (@pil pillows and cushions, @duv the duvet, @thr the throw, @seat and @back the sofa's cushions),
// so the 8K renderer can swap them for scanned pillows and add cloth folds (Charlie, 11 Dec: make the bedding and cushions real);
// the tag never changes the material
function softBed(K, { w = 1.5, len = 2.05, fab = 'navy', throwM = 'rust', pillow2 = 'linenGrey' }) {
  const z0 = -len / 2, legH = 0.07, baseT = legH + 0.25, mT = baseT + 0.24;
  // an upholstered base a little wider than the mattress, short walnut legs, the mattress in a white fitted sheet
  K.put(fab, rb(w + 0.14, 0.25, len + 0.04, 0.045), 0, legH + 0.125, 0.01);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.put('walnut', cyl(0.024, 0.018, legH, 10), sx * (w / 2 - 0.02), legH / 2, sz * (len / 2 - 0.08));
  K.put('linen', rb(w, 0.24, len - 0.02, 0.07, 3), 0, baseT + 0.12, 0.01);
  // the duvet over the lower three quarters, turned back at the top; the fold sits on it as a second, shorter layer
  const dz0 = z0 + 0.5, dd = len / 2 - dz0;
  // a calmer hem (10 Dec inspection); the roll only just bigger than the duvet's thickness, so it hangs against the mattress side, not off it
  const dv = drape(w, dd, 0.15, { seed: 2, puff: 0.022, flare: 0.03, folds: 0.006, r: 0.036 });
  for (const g of dv) { g.translate(0, mT + 0.012, dz0 + dd / 2); K.put('duvet@duv', g); }
  const fv = drape(w + 0.02, 0.3, 0.1, { foot: false, head: false, seed: 5, puff: 0.012, folds: 0.006, flare: 0.02, th: 0.025 });
  // the fold's top sheet is tagged @fold and its underside and hem @foldx: the 8K renderer drops the sheet onto the duvet as cloth and
  // gives it its own thickness (14 Dec: "the cushions and bedding look like they're floating")
  fv.forEach((g, i) => { g.translate(0, mT + 0.05, dz0 + 0.15); K.put(i ? 'duvet@foldx' : 'duvet@fold', g); });
  // a knitted throw folded across the foot, hanging lower than the duvet
  // centred and a little wider than before, so the duvet's folds never show through it at the side (10 Dec inspection: white holes)
  const tv = drape(w + 0.16, 0.5, 0.24, { foot: false, seed: 7, puff: 0.006, folds: 0.012, flare: 0.03, th: 0.018 });
  tv.forEach((g, i) => { g.rotateY(0.015); g.translate(0, mT + 0.07, len / 2 - 0.5); K.put(throwM + (i ? '@thrx' : '@thr'), g); });
  // two big square shams upright against the headboard, two sleeping pillows leaning in front, a long cushion and a small square one
  const ew = Math.min(0.62, (w - 0.06) / 2);
  for (const sx of [-1, 1]) {
    const e = pillowGeo(ew, ew * 0.95, 0.2, { pinch: 0.05 }); e.rotateX(1.32); e.rotateZ(sx * 0.03); e.translate(sx * (ew / 2 + 0.015), mT + ew * 0.47, z0 + 0.17); K.put(pillow2 + '@pil', e);
    const p = pillowGeo(Math.min(0.68, w / 2 - 0.02), 0.46, 0.17); p.rotateX(0.62); p.rotateY(sx * -0.04); p.translate(sx * (w / 4 + 0.005), mT + 0.2, z0 + 0.42); K.put('duvet@pil', p);
  }
  const lc = pillowGeo(Math.min(0.5, w * 0.34), 0.26, 0.13, { pinch: 0.04 }); lc.rotateX(1.0); lc.translate(-0.06, mT + 0.21, z0 + 0.66); K.put(throwM + '@pil', lc);
  const sq = pillowGeo(0.42, 0.42, 0.15, { pinch: 0.09 }); sq.rotateX(1.02); sq.rotateZ(0.12); sq.translate(w * 0.22, mT + 0.25, z0 + 0.62); K.put((pillow2 === 'linenGrey' ? 'sand' : 'linenGrey') + '@pil', sq);
  // a channel-tufted headboard on the wall
  // (it stands in front of the wall's brick or panelling: its back board sat 5 cm into the wall, so the brick showed between the
  // channels, "gaps in the headboard": Charlie, 4 Dec, Apt 34)
  const n = Math.max(5, Math.round((w + 0.2) / 0.2)), pw2 = (w + 0.2) / n;
  K.put(fab, rb(w + 0.24, 1.16, 0.035, 0.012), 0, 0.1 + 0.58, z0 - 0.03);
  for (let i = 0; i < n; i++) K.put(fab, rb(pw2 - 0.006, 1.12, 0.09, 0.04, 3), -(w + 0.2) / 2 + pw2 * (i + 0.5), 0.1 + 0.56, z0 + 0.025);
}

function bedside(K) {
  // walnut two-drawer bedside on tapered legs: rounded top, drawer fronts with shadow gaps, brass knobs; a turned ceramic lamp
  // with a linen drum shade, books and a glass of water
  const w = 0.46, d = 0.38, legH = 0.16, body = 0.36;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const g = cyl(0.016, 0.01, legH, 10); g.translate(0, -legH / 2, 0); K.put('walnut', g, sx * (w / 2 - 0.05), legH, sz * (d / 2 - 0.05), 0, sz * -0.06, sx * 0.06); }
  K.put('walnut', rb(w, body, d, 0.012), 0, legH + body / 2, 0);
  K.put('walnut', rb(w + 0.02, 0.025, d + 0.02, 0.01), 0, legH + body + 0.012, 0);
  for (const [yc, h] of [[legH + 0.265, 0.15], [legH + 0.095, 0.15]]) {
    K.put('walnut', rb(w - 0.03, h, 0.012, 0.004), 0, yc, d / 2 + 0.004);
    K.put('black', rb(w - 0.03, 0.004, 0.004, 0.001), 0, yc + h / 2 + 0.006, d / 2 + 0.002);
    K.put('brass', new THREE.SphereGeometry(0.015, 12, 8), 0, yc, d / 2 + 0.022);
    K.put('brass', cyl(0.005, 0.005, 0.014, 6), 0, yc, d / 2 + 0.011, 0, Math.PI / 2, 0);
  }
  const top = legH + body + 0.025;
  const base = new THREE.LatheGeometry([[0.001, 0], [0.055, 0], [0.075, 0.03], [0.085, 0.09], [0.07, 0.15], [0.03, 0.19], [0.016, 0.21], [0.016, 0.24]].map(([a, b]) => new THREE.Vector2(a, b)), 24);
  K.put('ceramic', base, 0.08, top, -0.05);
  K.put('brass', cyl(0.007, 0.007, 0.18, 8), 0.08, top + 0.33, -0.05);
  K.put('shade', cyl(0.12, 0.13, 0.2, 28, true), 0.08, top + 0.43, -0.05);
  K.put('bookB', rb(0.21, 0.035, 0.15, 0.004), -0.1, top + 0.018, 0.06, 0.3);
  K.put('bookA', rb(0.18, 0.028, 0.13, 0.004), -0.1, top + 0.05, 0.06, 0.18);
  const glass = new THREE.CylinderGeometry(0.033, 0.028, 0.1, 18, 1, true); K.put('glassM', glass, -0.13, top + 0.05, -0.1);
}

// a shaker door or drawer front, as the Charter House kitchens and joinery (the architect's CGIs): 70 mm stiles and rails standing
// proud of a recessed centre panel. x, yc: centre; w, h: size; zf: the carcass front it hangs on
function shaker(K, col, x, yc, w, h, zf, frame = 0.07) {
  const s = Math.min(frame, w * 0.16, h * 0.24);
  K.put(col, rb(w - 0.01, h - 0.01, 0.012, 0.002), x, yc, zf + 0.006);
  for (const sx of [-1, 1]) K.put(col, rb(s, h, 0.022, 0.003), x + sx * (w / 2 - s / 2), yc, zf + 0.011);
  for (const sy of [-1, 1]) K.put(col, rb(w - 2 * s + 0.002, s, 0.022, 0.003), x, yc + sy * (h / 2 - s / 2), zf + 0.011);
}
function wardrobe(K, { len = 1.4 }) {
  // built-in wardrobe: painted carcass to 2.2 m, tall shaker doors with a top rail at 1.9 m, brass bar pulls, recessed plinth
  K.put('paint', rb(len, 2.2, 0.58, 0.004), 0, 1.1, -0.01);
  K.put('plinth', rb(len - 0.02, 0.1, 0.02, 0.002), 0, 0.05, 0.27);
  const n = Math.max(2, Math.round(len / 0.5)), dw = len / n;
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + dw * (i + 0.5);
    shaker(K, 'paint', x, 0.1 + 1.78 / 2 + 0.005, dw - 0.006, 1.78, 0.28);
    shaker(K, 'paint', x, 1.89 + 0.3 / 2 + 0.005, dw - 0.006, 0.3, 0.28, 0.06);
    K.put('brass', cyl(0.008, 0.008, 0.3, 8), x + (i % 2 ? -1 : 1) * (dw / 2 - 0.06), 1.05, 0.325);
    for (const y of [0.9, 1.2]) K.put('brass', rb(0.016, 0.016, 0.03, 0.004), x + (i % 2 ? -1 : 1) * (dw / 2 - 0.06), y, 0.31);
  }
}

function kitchen(K, { len = 3, col = 'green', sink = null, hob = null, tap = true, bowl = true, wall = false, pull = 'brass', tapM = 'brass', top = 'marble', chimney = true, swan = false, tiles = true, gaps = [], wallCap = null }) {
  // 6 Nov: shaker kitchens as the architect's CGIs (Charlie: proper models, not blocks): a drawer over a door in every 600 mm unit,
  // the oven built in under the hob, brass cup handles and knobs, a 30 mm marble worktop and a vertical metro-tile splashback
  K.put('plinth', rb(len, 0.1, 0.5, 0.005), 0, 0.05, -0.05);
  K.put(col, rb(len, 0.76, 0.56, 0.006), 0, 0.1 + 0.38, -0.02);
  const n = Math.max(1, Math.round(len / 0.6)), dw = len / n, zf = 0.26;
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + dw * (i + 0.5), oven = hob != null && Math.abs(x - hob) < dw / 2 + 0.01;
    if (oven) {   // built-in single oven: black glass door with a steel bar, the control panel where the drawer would be
      K.put('tv', rb(dw - 0.03, 0.54, 0.02, 0.004), x, 0.43, zf + 0.012);
      K.put('black', rb(dw - 0.03, 0.13, 0.02, 0.004), x, 0.785, zf + 0.012);
      K.put('hood', cyl(0.009, 0.009, dw - 0.14, 10), x, 0.65, zf + 0.06, 0, 0, Math.PI / 2);
      for (const sx of [-1, 1]) K.put('hood', cyl(0.007, 0.007, 0.04, 8), x + sx * (dw / 2 - 0.08), 0.65, zf + 0.04, 0, Math.PI / 2, 0);
      for (const sx of [-0.18, 0.18]) K.put('hood', cyl(0.016, 0.016, 0.02, 14), x + sx, 0.785, zf + 0.03, 0, Math.PI / 2, 0);
    } else {
      shaker(K, col, x, 0.79, dw - 0.006, 0.13, zf, 0.045);
      K.put(pull, new THREE.CylinderGeometry(0.035, 0.035, 0.012, 16, 1, false, 0, Math.PI), x, 0.79, zf + 0.034, 0, Math.PI / 2, 0);   // cup pull
      shaker(K, col, x, 0.1 + 0.6 / 2 + 0.015, dw - 0.006, 0.6, zf);
      K.put(pull, new THREE.SphereGeometry(0.014, 12, 8), x + (i % 2 ? -1 : 1) * (dw / 2 - 0.07), 0.62, zf + 0.04);
      K.put(pull, cyl(0.005, 0.005, 0.016, 6), x + (i % 2 ? -1 : 1) * (dw / 2 - 0.07), 0.62, zf + 0.026, 0, Math.PI / 2, 0);
    }
  }
  K.put(top, rb(len + 0.02, 0.03, 0.62, 0.006), 0, 0.875, 0.01);
  // splashback: white vertical metro tiles (75 x 300 mm) two courses high, laid stack-bond as the CGIs; with wall units
  // the tiles run up to their underside and there is no capping upstand
  const WB = 1.495;   // underside of the wall units
  { const tw = 0.075, th = 0.3, nt = Math.floor(len / tw);
    if (tiles) for (let r = 0; r < 2; r++) for (let i = 0; i < nt; i++) K.put('ceramic', new THREE.BoxGeometry(tw - 0.003, th - 0.003, 0.008), -len / 2 + tw * (i + 0.5) + (len - nt * tw) / 2, 0.892 + th * (r + 0.5), -0.304);
    if (!wall) K.put(top, rb(len, 0.02, 0.03, 0.004), 0, 0.892 + 2 * th + 0.01, -0.3); }
  if (wall) {
    // wall units to the ceiling as the CGIs: 330 mm deep painted carcass, one tall shaker door per 600 mm with a knob at the
    // bottom corner, a warm LED strip under the front edge washing the tiles
    // no wall unit across a window (gaps: the windows behind the run, in the run's own x)
    // (wallCap(x0, x1): the height of the ceiling over that stretch of the run, under a slope: each unit is cut down to it, and only
    // a unit with less than 0.3 m left is left out)
    const wt0 = FH - 0.11 - 0.006, wd = 0.33, zb = -0.305, zw = zb + wd;
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + dw * (i + 0.5);
      if (gaps.some(([g0, g1]) => x + dw / 2 > g0 && x - dw / 2 < g1)) continue;
      const wt = wallCap ? Math.min(wt0, wallCap(x - dw / 2, x + dw / 2) - 0.03) : wt0, h = wt - WB;
      if (h < 0.3) continue;
      K.put(col, rb(dw, h, wd, 0.004), x, WB + h / 2, zb + wd / 2);
      K.put('ledGlow', new THREE.BoxGeometry(dw - 0.03, 0.006, 0.012), x, WB - 0.004, zw - 0.05);
      shaker(K, col, x, WB + h / 2, dw - 0.006, h - 0.01, zw, 0.065);
      K.put(pull, new THREE.SphereGeometry(0.014, 12, 8), x + (i % 2 ? -1 : 1) * (dw / 2 - 0.07), WB + 0.08, zw + 0.04);
      K.put(pull, cyl(0.005, 0.005, 0.016, 6), x + (i % 2 ? -1 : 1) * (dw / 2 - 0.07), WB + 0.08, zw + 0.026, 0, Math.PI / 2, 0);
    }
  }
  if (sink != null) {
    K.put('sinkM', rb(0.55, 0.006, 0.4, 0.003), sink, 0.892, 0.02);
    if (tap && swan) {   // matt black swan-neck mixer with a side lever, as the CGIs
      K.put(tapM, cyl(0.022, 0.026, 0.05, 14), sink, 0.915, -0.2);
      K.put(tapM, cyl(0.012, 0.012, 0.3, 12), sink, 1.09, -0.2);
      const arc = new THREE.TorusGeometry(0.08, 0.012, 10, 20, Math.PI); arc.rotateY(Math.PI / 2);
      K.put(tapM, arc, sink, 1.24, -0.12);
      K.put(tapM, cyl(0.011, 0.012, 0.07, 12), sink, 1.205, -0.04);
      K.put(tapM, cyl(0.006, 0.006, 0.09, 8), sink + 0.045, 0.98, -0.2, 0, 0, -0.5);   // lever
    } else if (tap) {
      K.put(tapM, cyl(0.02, 0.025, 0.04, 12), sink, 0.91, -0.2);
      K.put(tapM, cyl(0.011, 0.011, 0.3, 10), sink, 1.04, -0.2);
      const arc = new THREE.TorusGeometry(0.09, 0.011, 8, 16, Math.PI); arc.rotateY(Math.PI / 2);
      K.put(tapM, arc, sink, 1.19, -0.11);
    }
  }
  if (hob != null) {
    K.put('tv', rb(0.6, 0.006, 0.5, 0.003), hob, 0.892, 0.02);
    if (wall && !gaps.some(([g0, g1]) => hob + 0.3 > g0 && hob - 0.3 < g1) && (!wallCap || wallCap(hob - 0.3, hob + 0.3) - 0.03 - WB >= 0.3)) {   // the CGIs' kitchens have wall units right along: an integrated extractor in the unit over the hob, its slim steel visor showing
      K.put('hood', rb(0.58, 0.025, 0.3, 0.004), hob, WB - 0.014, -0.15);
      K.put('black', rb(0.5, 0.003, 0.22, 0.001), hob, WB - 0.028, -0.17);
    }
  }
  if (hob != null && chimney && !wall) {
    // a chimney extractor over every hob (Charlie, 6 Nov): brushed steel canopy, tapered hood and flue up to the ceiling
    K.put('hood', rb(0.6, 0.06, 0.48, 0.006), hob, 1.6, -0.07);
    const fr = new THREE.CylinderGeometry(0.17, 0.4, 0.24, 4, 1); fr.rotateY(Math.PI / 4); fr.scale(1, 1, 0.82); K.put('hood', fr, hob, 1.75, -0.12);
    K.put('hood', rb(0.27, FH - 0.15 - 1.86, 0.22, 0.004), hob, (1.86 + FH - 0.15) / 2, -0.2);
    K.put('black', rb(0.5, 0.004, 0.36, 0.002), hob, 1.568, -0.05);   // the filter grille underneath
  }
  if (bowl) {
    const bx = (sink != null ? sink : 0) + (hob != null && hob > (sink ?? 0) ? -0.75 : 0.75);
    if (Math.abs(bx) < len / 2 - 0.2) {
      const g = new THREE.SphereGeometry(0.14, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); K.put('ceramic', g, bx, 0.99, 0.05);
      for (let i = 0; i < 4; i++) K.put('lemon', new THREE.SphereGeometry(0.04, 10, 8), bx + Math.cos(i * 1.7) * 0.06, 0.95, 0.05 + Math.sin(i * 1.7) * 0.06);
      // the board leans on the tiles on the side of the bowl towards the middle of the run, so it never hangs past the worktop's end
      // (Charlie, 4 Dec: "a chopping board hanging half off the worktop", Apt 7)
      const cx = bx - Math.sign(bx || 1) * 0.25; if (Math.abs(cx) + 0.17 < len / 2) K.put('oak', rb(0.32, 0.4, 0.025, 0.01), cx, 1.09, -0.27, 0, -0.12);
    }
  }
}

// a round dining table as the high-end show flats: a walnut top with a softened, undercut edge on a fluted stone drum and a round
// plinth, with a ceramic vase of eucalyptus (Charlie, 4 Dec: "improve the table and 2 chairs")
function pedestalTable(K, { r = 0.45, top = 'walnut', base = 'travert' } = {}) {
  const tp = [[0.001, 0.722], [r - 0.06, 0.722], [r - 0.016, 0.729], [r, 0.742], [r - 0.001, 0.752], [r - 0.01, 0.758], [0.001, 0.758]].map(([x, y]) => new THREE.Vector2(x, y));
  K.put(top, new THREE.LatheGeometry(tp, 72), 0, 0, 0);
  const NF = 24, R0 = 0.16, sh = new THREE.Shape();
  for (let i = 0; i <= NF * 10; i++) { const a = i / (NF * 10) * Math.PI * 2, fr = (i % 10) / 10, rr = R0 - 0.011 * Math.sin(fr * Math.PI); i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
  const dr = new THREE.ExtrudeGeometry(sh, { depth: 0.66, bevelEnabled: false, curveSegments: 1 }); dr.rotateX(-Math.PI / 2); K.put(base, dr, 0, 0.04, 0);
  K.put(base, cyl(0.2, 0.21, 0.04, 48), 0, 0.02, 0);
  K.put(base, cyl(0.175, 0.17, 0.022, 48), 0, 0.711, 0);
  const v = new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.06, 0.005), new THREE.Vector2(0.085, 0.09), new THREE.Vector2(0.045, 0.2), new THREE.Vector2(0.05, 0.24)], 24);
  K.put('ceramic', v, 0, 0.758, 0);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26, l = 0.32 + (i % 3) * 0.06;
    K.put('stem', cyl(0.004, 0.004, l, 4), Math.cos(a) * 0.03, 0.97 + l / 2 - 0.12, Math.sin(a) * 0.03, 0, Math.cos(a) * 0.35, Math.sin(a) * 0.35);
    for (let j = 0; j < 4; j++) K.put('stem', new THREE.SphereGeometry(0.022, 6, 4), Math.cos(a) * (0.05 + j * 0.03), 0.99 + j * 0.06, Math.sin(a) * (0.05 + j * 0.03));
  }
}

// a curved upholstered tub dining chair: a barrel back that wraps round into low arms, a plump seat, four tapered oak legs
// (local +z is the way the sitter faces)
function tubChair(K, { fab = 'boucle', leg = 'oak' } = {}) {
  const legH = 0.42;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const g = cyl(0.017, 0.011, legH, 12); g.translate(0, -legH / 2, 0); K.put(leg, g, sx * 0.17, legH, sz * 0.15, 0, sz * -0.08, sx * 0.08); }
  K.put(fab, rb(0.47, 0.1, 0.45, 0.045, 4), 0, legH + 0.05, 0.02);
  const shell = (Ro, Ri, span, h, y) => {   // an arc of the back round the seat's centre, extruded upward, its edges softly rounded
    const s = new THREE.Shape(), n = 28, a0 = Math.PI / 2 - span, a1 = Math.PI / 2 + span;
    for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; i ? s.lineTo(Math.cos(a) * Ro, Math.sin(a) * Ro) : s.moveTo(Math.cos(a) * Ro, Math.sin(a) * Ro); }
    for (let i = n; i >= 0; i--) { const a = a0 + (a1 - a0) * i / n; s.lineTo(Math.cos(a) * Ri, Math.sin(a) * Ri); }
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.016, bevelSegments: 4, curveSegments: 1 });
    g.rotateX(-Math.PI / 2); K.put(fab, g, 0, y, 0.0);
  };
  shell(0.255, 0.215, 1.3, 0.16, legH + 0.06);    // the low wrap, into the arms
  shell(0.255, 0.215, 0.82, 0.33, legH + 0.06);   // the taller back
}

function chair(K, { fab = 'boucle' }) {
  // 6 Nov (Charlie: proper models, not blocks): an upholstered dining chair on a solid oak frame: tapered, slightly splayed legs,
  // a seat rail, a padded seat with a soft crown, back posts rising from the rear legs and a curved oak back rail
  const legH = 0.44;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const g = cyl(0.017, 0.012, legH, 10); g.translate(0, -legH / 2, 0);
    K.put('oak', g, sx * 0.19, legH, sz * 0.18, 0, sz * -0.045, sx * 0.045);
  }
  for (const sz of [-1, 1]) K.put('oak', rb(0.42, 0.05, 0.022, 0.006), 0, legH - 0.03, sz * 0.19);
  for (const sx of [-1, 1]) K.put('oak', rb(0.022, 0.05, 0.38, 0.006), sx * 0.2, legH - 0.03, 0);
  K.put(fab, rb(0.46, 0.06, 0.45, 0.028, 3), 0, legH + 0.03, 0.005);
  K.put(fab, rb(0.42, 0.03, 0.41, 0.02, 3), 0, legH + 0.065, 0.01);
  for (const sx of [-1, 1]) { const g = cyl(0.014, 0.016, 0.42, 10); K.put('oak', g, sx * 0.19, legH + 0.2, -0.205, 0, -0.08, 0); }
  // the back: an arc of short pieces round a centre in front of the chair, so it curves towards the sitter
  const arc = (key, R, y, h, t, half, n) => { for (let i = 0; i < n; i++) { const a = -half + (2 * half) * (i + 0.5) / n, len = 2 * R * Math.sin(half / n) + 0.004; K.put(key, rb(len, h, t, Math.min(0.01, t / 2 - 0.001)), Math.sin(a) * R, y, 0.2 - Math.cos(a) * R, -a); } };
  arc('oak', 0.42, legH + 0.37, 0.075, 0.024, 0.52, 7);
  arc(fab, 0.395, legH + 0.25, 0.17, 0.03, 0.48, 7);
}

function diningTable(K, { w = 0.9, d = 1.4, top = 'walnut', round = false }) {
  if (round) {
    K.put(top, cyl(Math.min(w, d) / 2, Math.min(w, d) / 2, 0.035, 40), 0, 0.745, 0);
    K.put('black', cyl(0.05, 0.06, 0.7, 14), 0, 0.37, 0);
    K.put('black', cyl(0.24, 0.26, 0.025, 30), 0, 0.012, 0);
  } else {
    K.put(top, rb(w, 0.04, d, 0.012), 0, 0.745, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.put(top === 'marble' ? 'black' : 'walnut', rb(0.05, 0.72, 0.05, 0.01), sx * (w / 2 - 0.08), 0.36, sz * (d / 2 - 0.08));
  }
  // centrepiece: ceramic vase with eucalyptus
  const v = new THREE.LatheGeometry([new THREE.Vector2(0.001, 0), new THREE.Vector2(0.06, 0.005), new THREE.Vector2(0.085, 0.09), new THREE.Vector2(0.045, 0.2), new THREE.Vector2(0.05, 0.24)], 20);
  K.put('ceramic', v, 0, 0.765, 0);
  for (let i = 0; i < 5; i++) {
    const a = i * 1.26, l = 0.32 + (i % 3) * 0.06;
    K.put('stem', cyl(0.004, 0.004, l, 4), Math.cos(a) * 0.03, 0.98 + l / 2 - 0.12, Math.sin(a) * 0.03, 0, Math.cos(a) * 0.35, Math.sin(a) * 0.35);
    for (let j = 0; j < 4; j++) K.put('stem', new THREE.SphereGeometry(0.022, 6, 4), Math.cos(a) * (0.05 + j * 0.03), 1.0 + j * 0.06, Math.sin(a) * (0.05 + j * 0.03));
  }
}

function coffeeTable(K, { r = 0.38 }) {
  // a round travertine-topped coffee table: a bullnosed top on a fluted walnut drum, with a tray, books and a bowl
  const top = new THREE.LatheGeometry([[0.001, 0], [r - 0.015, 0], [r, 0.012], [r, 0.026], [r - 0.012, 0.038], [0.001, 0.038]].map(([a, b]) => new THREE.Vector2(a, b)), 48);
  K.put('marble', top, 0, 0.385, 0);
  K.put('walnut', cyl(r * 0.62, r * 0.66, 0.375, 32), 0, 0.1875, 0);
  const nf = 28; for (let i = 0; i < nf; i++) { const a = i / nf * Math.PI * 2; K.put('walnut', cyl(0.018, 0.018, 0.36, 6), Math.cos(a) * r * 0.64, 0.19, Math.sin(a) * r * 0.64); }
  K.put('brass', rb(0.34, 0.012, 0.22, 0.006), 0.04, 0.43, -0.04, 0.35);
  K.put('bookC', rb(0.28, 0.035, 0.21, 0.004), -0.12, 0.441, 0.1, 0.2);
  K.put('bookB', rb(0.25, 0.03, 0.19, 0.004), -0.12, 0.474, 0.1, 0.05);
  K.put('ceramic', new THREE.SphereGeometry(0.08, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0.1, 0.517, -0.08);
}

// James's coffee table (Pinterest, 8 Dec): a round glass top on a bent cobalt tube frame, a loop on the floor and a loop under the top
// joined by four bends, with a book and a bowl on it
function tubeTable(K, { r = 0.38 } = {}) {
  const tr = 0.017, ring = (rad, y) => { const g = new THREE.TorusGeometry(rad, tr, 10, 48); g.rotateX(Math.PI / 2); g.translate(0, y, 0); return g; };
  K.put('blueTube', ring(r * 0.72, tr), 0, 0, 0); K.put('blueTube', ring(r * 0.62, 0.4 - tr), 0, 0, 0);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4, p0 = new THREE.Vector3(Math.cos(a) * r * 0.72, tr, Math.sin(a) * r * 0.72), p1 = new THREE.Vector3(Math.cos(a) * r * 0.62, 0.4 - tr, Math.sin(a) * r * 0.62);
    const mid = p0.clone().lerp(p1, 0.5).add(new THREE.Vector3(Math.cos(a) * 0.07, 0, Math.sin(a) * 0.07));
    K.put('blueTube', new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, mid, p1), 16, tr, 8, false), 0, 0, 0); }
  K.put('glassM', cyl(r, r, 0.012, 48), 0, 0.406, 0);
  K.put('bookA', rb(0.27, 0.035, 0.2, 0.004), -0.1, 0.43, 0.06, 0.3); K.put('bookB', rb(0.24, 0.03, 0.18, 0.004), -0.1, 0.462, 0.06, 0.12);
  K.put('ceramic', new THREE.SphereGeometry(0.075, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0.12, 0.487, -0.08);
  K.put('lemon', new THREE.SphereGeometry(0.03, 12, 8), 0.12, 0.43, -0.08);
}
// the coffee tables (Charlie, 10 Dec: "change the blue coffee table to whatever you think", with variation from flat to flat); local
// +z faces the way the sofa faces, so the long tables lie along the sofa
const dressTop = (K, y, s = 1) => {
  K.put('bookC', rb(0.28, 0.035, 0.21, 0.004), -0.14 * s, y + 0.018, 0.04, 0.25); K.put('bookB', rb(0.25, 0.03, 0.19, 0.004), -0.14 * s, y + 0.05, 0.04, 0.1);
  K.put('ceramic', new THREE.SphereGeometry(0.08, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), 0.13 * s, y + 0.08, -0.05);
};
function coffeeTable2(K, { style = 'drum' } = {}) {
  if (style === 'marble') return coffeeTable(K, { r: 0.4 });
  if (style === 'drum') {                                                       // a round travertine drum, soft-edged, honed
    const r = 0.42, h = 0.37, g = new THREE.LatheGeometry([[0.001, 0], [r - 0.006, 0], [r, 0.008], [r, h - 0.02], [r - 0.02, h], [0.001, h]].map(([a, b]) => new THREE.Vector2(a, b)), 64);
    K.put('travert', g, 0, 0, 0); return dressTop(K, h);
  }
  if (style === 'oval') {                                                       // a walnut oval on four splayed tapered legs
    const top = new THREE.LatheGeometry([[0.001, 0], [0.285, 0], [0.3, 0.012], [0.3, 0.024], [0.288, 0.034], [0.001, 0.034]].map(([a, b]) => new THREE.Vector2(a, b)), 64);
    top.scale(1.85, 1, 1); K.put('walnut', top, 0, 0.37, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) K.put('walnut', cyl(0.018, 0.012, 0.38, 12), sx * 0.36, 0.185, sz * 0.16, 0, -sz * 0.1, sx * 0.12);
    return dressTop(K, 0.404);
  }
  // a light oak slab: a thick top on two solid end panels, a shelf between them
  K.put('oak', rb(1.05, 0.045, 0.55, 0.008), 0, 0.335, 0);
  for (const sx of [-1, 1]) K.put('oak', rb(0.045, 0.315, 0.5, 0.006), sx * 0.46, 0.157, 0);
  K.put('oak', rb(0.88, 0.025, 0.46, 0.005), 0, 0.09, 0);
  K.put('bookA', rb(0.3, 0.04, 0.22, 0.004), 0.25, 0.122, 0.02, 0.05);
  return dressTop(K, 0.358);
}
// a tall orange tube-framed mirror leaning on the wall (local back = -z against the wall)
function tubeMirror(K, { w = 0.62, h = 1.75 } = {}) {
  const tr = 0.022, sh = new THREE.Shape(), rr = w / 2 - tr;
  sh.absarc(0, h - rr, rr, 0, Math.PI, false); sh.lineTo(-rr, rr); sh.absarc(0, rr, rr, Math.PI, 0, false); sh.lineTo(rr, h - rr);
  const pts = sh.getSpacedPoints(80).map(p => new THREE.Vector3(p.x, p.y, 0));
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 160, tr, 8, true); g.rotateX(-0.08); K.put('orangeTube', g, 0, 0.02, -0.08);
  const gl = new THREE.ShapeGeometry(sh, 24); gl.rotateX(-0.08); K.put('mirrorG', gl, 0, 0.02, -0.088);
}
function media(K, { len = 1.5, tv = true }) {
  K.put('walnut', rb(len, 0.46, 0.42, 0.012), 0, 0.1 + 0.23, 0);
  // fluted front
  const n = Math.floor(len / 0.035);
  for (let i = 0; i < n; i++) { const g = cyl(0.014, 0.014, 0.4, 6, true); K.put('walnut', g, -len / 2 + 0.02 + i * (len - 0.04) / (n - 1), 0.33, 0.205); }
  for (const sx of [-1, 1]) K.put('brass', cyl(0.02, 0.015, 0.1, 10), sx * (len / 2 - 0.1), 0.05, 0);
  if (tv) {
    const tw = Math.min(1.25, len - 0.15);
    K.put('tv', rb(tw, tw * 0.57, 0.03, 0.008), 0, 0.56 + tw * 0.285 + 0.04, -0.12);
    K.put('black', rb(0.3, 0.012, 0.18, 0.005), 0, 0.57, -0.1);
  }
  K.put('ceramic', cyl(0.06, 0.08, 0.24, 18), len / 2 - 0.18, 0.68, 0.02);
  K.put('bookA', rb(0.22, 0.05, 0.16, 0.005), -len / 2 + 0.2, 0.585, 0.04, 0.15);
}

function rug(K, { w = 2, d = 1.8, m = 'rug1', h = 0.012 }) { K.put(m, rb(w, h, d, Math.min(0.006, h / 2 - 0.001)), 0, h / 2, 0); }

// a brass lever handle on a round rose, as on the doors (Charlie, 4 Dec: "improve the door handles in every unit... it needs to be an
// actual handle"): local +z out of the door's face, the lever running along +x (dir = -1 the other way)
function leverHandle(K, { y = 1.04, dir = 1, m = 'brass' } = {}) {
  K.put(m, cyl(0.027, 0.029, 0.009, 28), 0, y, 0.0045, 0, Math.PI / 2, 0);
  K.put(m, cyl(0.0085, 0.0105, 0.05, 16), 0, y, 0.034, 0, Math.PI / 2, 0);
  K.put(m, rb(0.118, 0.017, 0.021, 0.008, 3), dir * 0.052, y, 0.06);
  K.put(m, rb(0.03, 0.022, 0.024, 0.01, 3), dir * 0.106, y - 0.002, 0.06);
}

function pot(K, { big = false }) {
  const h = big ? 0.42 : 0.32, r = big ? 0.22 : 0.17;
  K.put(big ? 'stone' : 'terracotta', cyl(r, r * 0.78, h, 24), 0, h / 2, 0);
  K.put('soil', cyl(r * 0.92, r * 0.92, 0.01, 20), 0, h - 0.03, 0);
  return h;
}

// ------------------------------------------------------------------ layouts (floor 1 plan coordinates, metres)
// t: piece type; x, z: centre; f: facing (front direction); chaise.end: world axis of the chaise end
const L_2A = [
  { t: 'rug', x: 5.75, z: 1.85, w: 2.2, d: 1.9, m: 'rug1' },
  { t: 'sofa', x: 4.6, z: 1.8, f: '+x', len: 2.1, fab: 'taupe' },
  { t: 'coffee', x: 5.9, z: 1.8 },
  { t: 'media', x: 5.45, z: 0.55, f: '+z', len: 1.3, tv: false },   // low sideboard centred under the Churchgate window (a TV here stood in front of the glass)
  { t: 'armchair', x: 6.7, z: 1.0, f: [-0.6, 0.8], fab: 'cognac' },
  { t: 'dining', x: 2.15, z: 1.15, w: 0.9, d: 1.5, top: 'walnut', chairs: [[1.56, 0.78, '+x'], [1.56, 1.52, '+x'], [2.74, 0.78, '-x'], [2.74, 1.52, '-x']] },
  { t: 'kitchen', x: 2.05, z: 3.3, f: '-z', len: 3.3, col: 'green', sink: [2.75, 3.3], hob: [1.0, 3.3] },
  { t: 'plant', x: 3.62, z: 0.55, big: true }, { t: 'plant', x: 6.85, z: 3.2 },   // 14 Nov: 15 cm off the bedroom wall (its leaves came through it)
  { t: 'bed', x: 9.66, z: 1.93, f: '-x', w: 1.6, fab: 'navy', throwM: 'mustard' },
  { t: 'bedside', x: 10.42, z: 0.86, f: '-x' }, { t: 'bedside', x: 10.42, z: 3.0, f: '-x' },
  { t: 'wardrobe', x: 7.72, z: 1.45, f: '+x', len: 1.4 },
  { t: 'bed', x: 1.88, z: 5.2, f: '-z', w: 1.4, fab: 'sage', throwM: 'rust' },
  { t: 'bedside', x: 0.93, z: 5.98, f: '-z' }, { t: 'bedside', x: 2.84, z: 5.98, f: '-z' },
  { t: 'wardrobe', x: 3.8, z: 5.4, f: '-x', len: 1.5 },
];
const L_1D = [
  { t: 'rug', x: 5.75, z: 1.5, w: 1.8, d: 2.1, m: 'rug1' },
  { t: 'sofa', x: 4.5, z: 1.5, f: '+x', len: 2.0, chaise: { end: '-z', len: 0.85 }, fab: 'sage' },
  { t: 'coffee', x: 5.8, z: 1.75 },
  { t: 'media', x: 6.95, z: 1.33, f: '-x', len: 1.4 },
  { t: 'dining', x: 1.9, z: 0.97, w: 0.9, d: 0.9, top: 'marble', round: true, chairs: [[1.28, 0.97, '+x'], [2.52, 0.97, '-x']] },
  { t: 'kitchen', x: 2.05, z: 3.3, f: '-z', len: 3.3, col: 'navyK', sink: [2.75, 3.3], hob: [1.0, 3.3] },
  { t: 'bed', x: 1.79, z: 5.22, f: '-z', w: 1.4, fab: 'taupe', throwM: 'ink' },
  { t: 'bedside', x: 0.86, z: 5.98, f: '-z' }, { t: 'bedside', x: 2.72, z: 5.98, f: '-z' },
  { t: 'wardrobe', x: 3.48, z: 5.4, f: '-x', len: 1.5 },
  { t: 'plant', x: 3.62, z: 0.55, big: true }, { t: 'plant', x: 7.0, z: 2.55 },
];
const L_1C = [
  { t: 'bed', x: 2.15, z: 7.55, f: '+z', w: 1.4, fab: 'rose', throwM: 'ink' },
  { t: 'bedside', x: 1.2, z: 6.78, f: '+z' }, { t: 'bedside', x: 3.1, z: 6.78, f: '+z' },
  { t: 'wardrobe', x: 3.85, z: 7.1, f: '-x', len: 1.2 },
  { t: 'media', x: 2.0, z: 9.5, f: '+z', len: 1.4 },
  { t: 'rug', x: 2.05, z: 11.4, w: 2.2, d: 2.3, m: 'rug2' },
  { t: 'sofa', x: 1.95, z: 12.8, f: '-z', len: 2.05, chaise: { end: '-x', len: 0.75 }, fab: 'taupe' },
  { t: 'coffee', x: 2.5, z: 11.55 },
  { t: 'dining', x: 4.1, z: 11.33, w: 0.75, d: 0.95, top: 'marble', chairs: [[4.1, 10.66, '+z'], [4.1, 12.0, '-z']] },
  { t: 'kitchen', x: 5.4, z: 12.95, f: '-z', len: 2.4, col: 'green', sink: [5.0, 12.95], hob: null },
  { t: 'kitchen', x: 6.3, z: 12.2, f: '-x', len: 0.9, col: 'green', sink: null, hob: [6.3, 12.2], bowl: false },
  { t: 'plant', x: 0.78, z: 9.75, big: true },
];
const L_1BH = [
  { t: 'media', x: 1.88, z: 13.84, f: '+z', len: 1.3 },
  { t: 'rug', x: 2.45, z: 15.55, w: 2.1, d: 2.0, m: 'rug1' },
  { t: 'sofa', x: 2.1, z: 16.58, f: '-z', len: 1.95, chaise: { end: '-x', len: 0.72 }, fab: 'navy', cushions: ['mustard', 'linenGrey'] },
  { t: 'coffee', x: 2.6, z: 15.4 },
  { t: 'dining', x: 4.1, z: 15.45, w: 0.65, d: 0.85, top: 'marble', round: false, chairs: [[4.1, 14.84, '+z'], [4.1, 16.06, '-z']] },
  { t: 'kitchen', x: 5.17, z: 13.92, f: '+z', len: 1.75, col: 'green', sink: [4.75, 13.92], hob: null },
  { t: 'kitchen', x: 5.75, z: 15.1, f: '-x', len: 1.72, col: 'green', sink: null, hob: [5.75, 15.3], bowl: false },
  { t: 'bed', x: 10.05, z: 14.64, f: '+z', w: 1.4, fab: 'sage', throwM: 'rust' },
  { t: 'bedside', x: 9.0, z: 13.86, f: '+z' }, { t: 'bedside', x: 11.08, z: 13.86, f: '+z' },
  { t: 'wardrobe', x: 8.07, z: 14.07, f: '+x', len: 0.95 },
  // (no big plant by the Harvey Street window: it blocked the view out, Charlie, 1 Dec, Apt 19)
];
const L_1BC = [
  { t: 'media', x: 11.32, z: 1.47, f: '+x', len: 1.6 },
  { t: 'rug', x: 13.0, z: 1.75, w: 2.05, d: 2.1, m: 'rug1' },
  { t: 'sofa', x: 14.08, z: 1.4, f: '-x', len: 2.0, fab: 'taupe', cushions: ['ink', 'mustard'] },
  { t: 'armchair', x: 12.3, z: 0.82, f: [0.6, 1], fab: 'boucle' },
  { t: 'coffee', x: 13.0, z: 1.85 },
  { t: 'dining', x: 12.9, z: 3.41, w: 0.9, d: 0.65, top: 'walnut', chairs: [[12.3, 3.41, '+x'], [13.5, 3.41, '-x']] },
  { t: 'kitchen', x: 11.34, z: 4.65, f: '+x', len: 1.5, col: 'navyK', sink: null, hob: [11.34, 4.3], bowl: false },
  { t: 'kitchen', x: 12.55, z: 5.12, f: '-z', len: 1.82, col: 'navyK', sink: [12.95, 5.12], hob: null },
  { t: 'bed', x: 12.04, z: 9.37, f: '+x', w: 1.4, fab: 'taupe', throwM: 'ink' },
  { t: 'bedside', x: 11.3, z: 8.37, f: '+x' }, { t: 'bedside', x: 11.3, z: 10.38, f: '+x' },
  { t: 'wardrobe', x: 11.55, z: 7.38, f: '+z', len: 1.0 },
  { t: 'plant', x: 14.3, z: 3.05, big: true },
];
const L_1E = [
  { t: 'kitchen', x: 11.34, z: 5.0, f: '+x', len: 2.4, col: 'green', sink: [11.34, 5.35], hob: [11.34, 4.25] },
  { t: 'rug', x: 12.5, z: 8.05, w: 1.95, d: 2.35, m: 'rug2' },
  { t: 'sofa', x: 11.56, z: 8.06, f: '+x', len: 2.05, chaise: { end: '-z', len: 0.7 }, fab: 'rose', cushions: ['ink', 'linenGrey'] },
  { t: 'coffee', x: 12.6, z: 8.25 },
  { t: 'media', x: 13.6, z: 8.3, f: '-x', len: 1.2 },
  { t: 'dining', x: 12.27, z: 9.85, w: 0.85, d: 0.65, top: 'walnut', chairs: [[11.7, 9.85, '+x'], [12.85, 9.85, '-x']] },
  { t: 'bed', x: 15.48, z: 9.03, f: '-x', w: 1.4, fab: 'navy', throwM: 'mustard' },
  { t: 'bedside', x: 16.24, z: 8.03, f: '-x' }, { t: 'bedside', x: 16.24, z: 10.02, f: '-x' },
  { t: 'wardrobe', x: 15.74, z: 6.46, f: '+z', len: 1.5 },
  { t: 'plant', x: 13.55, z: 6.4, big: true },
];

const flipF = (f, ax) => {
  if (Array.isArray(f)) return ax === 'x' ? [-f[0], f[1]] : [f[0], -f[1]];
  return f && f[1] === ax ? (f[0] === '+' ? '-' : '+') + ax : f;
};
function xform(list, { dx = 0, mx = null, mz = null }) {
  return list.map(o => {
    const n = JSON.parse(JSON.stringify(o));
    const tx = (x) => mx != null ? mx - x : x + dx, tz = (z) => mz != null ? mz - z : z;
    n.x = tx(o.x); n.z = tz(o.z);
    if (o.f) n.f = mx != null ? flipF(o.f, 'x') : mz != null ? flipF(o.f, 'z') : o.f;
    if (o.chaise) n.chaise.end = mx != null ? flipF(o.chaise.end, 'x') : mz != null ? flipF(o.chaise.end, 'z') : o.chaise.end;
    if (o.chairs) n.chairs = o.chairs.map(([x, z, f]) => [tx(x), tz(z), mx != null ? flipF(f, 'x') : mz != null ? flipF(f, 'z') : f]);
    for (const k of ['sink', 'hob']) if (o[k]) n[k] = [tx(o[k][0]), tz(o[k][1])];
    if (mx != null && (o.t === 'rug' || o.t === 'dining')) { /* symmetric */ }
    return n;
  });
}
const L_1BH_M = xform(L_1BH, { mz: 34.42 });
const L_1BC_8 = xform(L_1BC, { dx: 3.83 });
const L_1BC_7 = xform(L_1BC, { mx: 33.31 });
const L_1E_1 = xform(L_1E, { mx: 33.26 });

export const LAYOUTS = {
  0: { 1: L_1E_1, 2: L_1E, 3: L_1D, 4: L_1C, 5: L_1BH, 6: L_1BH_M },
  1: { 7: L_1BC_7, 8: L_1BC_8, 9: L_1BC, 10: L_2A, 11: L_1C, 12: L_1BH, 13: L_1BH_M },
};

// ------------------------------------------------------------------ build
export function buildFurniture(base, leafTex, leafAlpha, barkMat, windows = []) {
  const F = furnitureMaterials(base);
  const groups = [];
  for (let f = 0; f < 4; f++) {
    const K = new Kit();
    const y0 = f * FH + 0.036;
    const plants = new Forest(leafTex, barkMat, () => y0, leafAlpha);
    const lay = LAYOUTS[f === 0 ? 0 : 1];
    for (const items of Object.values(lay)) {
      for (const o of items) {
        const face = o.f || '+z';
        K.at(o.x, y0, o.z, face);
        if (o.t === 'rug') { K.at(o.x, y0, o.z, '+z'); rug(K, o); }
        else if (o.t === 'sofa') {
          let chaise = null;
          if (o.chaise) { const [ex, ez] = DIR[o.chaise.end]; chaise = { len: o.chaise.len, side: Math.sign(ex * K.lx.x + ez * K.lx.y) || 1 }; }
          sofa(K, { len: o.len, fab: o.fab, chaise, cushions: o.cushions || ['rust', 'mustard'] });
        }
        else if (o.t === 'armchair') armchair(K, o);
        else if (o.t === 'coffee') { K.at(o.x, y0, o.z, '+z'); coffeeTable(K, o); }
        else if (o.t === 'media') media(K, o);
        else if (o.t === 'bed') bed(K, { ...o, soft: true });   // the soft photoreal bed (Charlie, 3 Dec round 17, for Charter House too)
        else if (o.t === 'bedside') bedside(K);
        else if (o.t === 'wardrobe') wardrobe(K, o);
        else if (o.t === 'kitchen') {
          const sink = o.sink ? K.localX(o.sink[0], o.sink[1]) : null, hob = o.hob ? K.localX(o.hob[0], o.hob[1]) : null;
          // the windows in the wall behind the run: no wall units across them
          const fv = Array.isArray(face) ? face : DIR[face], fl = Math.hypot(fv[0], fv[1]), fx = fv[0] / fl, fz = fv[1] / fl, gaps = [];
          for (const w of windows) {
            if (w.floor !== f || !w.pos || !w.normal) continue;
            if (w.normal.x * fx + w.normal.z * fz > -0.9) continue;                      // facing back out through the wall behind the units
            const lz = (w.pos.x - o.x) * fx + (w.pos.z - o.z) * fz; if (lz > 0 || lz < -1.3) continue;
            const lx = K.localX(w.pos.x, w.pos.z); if (Math.abs(lx) > o.len / 2 + w.w / 2 + 0.1) continue;
            gaps.push([lx - w.w / 2 - 0.06, lx + w.w / 2 + 0.06]);
          }
          kitchen(K, { len: o.len, col: 'greigeK', sink, hob, bowl: o.bowl !== false, wall: o.wall !== false, pull: 'bronzeP', tapM: 'matBlack', top: 'marbleDark', chimney: false, swan: true, tiles: false, gaps });
        }
        else if (o.t === 'dining') {
          K.at(o.x, y0, o.z, '+z'); diningTable(K, o);
          for (const [cx, cz, cf] of o.chairs || []) { K.at(cx, y0, cz, cf); chair(K, { fab: o.chairFab || 'boucle' }); }
        }
        else if (o.t === 'plant') {
          K.at(o.x, y0, o.z, '+z'); const h = pot(K, o);
          plants.add(o.x, o.z, { kind: 'pot', h: o.big ? 0.85 : 0.6, r: o.big ? 0.42 : 0.3, y: y0 + h - 0.02, seed: Math.round(o.x * 97 + o.z * 13 + f * 7) });
        }
      }
    }
    const grp = new THREE.Group(); grp.name = 'furniture' + f; grp.visible = false;
    for (const [key, geos] of Object.entries(K.b)) {
      const g = mergeGeometries(geos, false); g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, F[key.split('@')[0]]); mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'furn_' + key;
      grp.add(mesh);
    }
    const pg = plants.build(true); pg.traverse(o => { if (o.material) { o.material.clippingPlanes = [CUT]; } }); grp.add(pg);
    groups.push(grp);
  }
  return { groups, materials: F };
}

// shared with the Print House fit-out
export { Kit, sofa, armchair, bed, bedside, wardrobe, kitchen, chair, diningTable, coffeeTable, media, rug, pot, leverHandle, pedestalTable, tubChair, tubeTable, tubeMirror, coffeeTable2 };
