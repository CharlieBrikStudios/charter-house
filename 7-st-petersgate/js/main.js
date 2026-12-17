// Charter House 3D unit selector — Brik Studios
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { Sky } from 'three/addons/objects/Sky.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { UNITS, FLOORS, STATUS, SITE, INTERIORS, SUN, fmtGBP, sqm, FLOOR_H, IS_PH, START_AREA, IS_OSL, IS_UBL, IS_SPG, PLANF } from './site.js?v=1796680000';
import { buildUBL } from './ublbuild.js?v=1796680000';
import { buildUBLFitout } from './ublfit.js?v=1796680000';
import { buildSPGFitout } from './spgfit.js?v=1796680000';
import { UBL_LEVELS } from './ubl_data.js?v=1796680000';
import { buildSPG } from './spgbuild.js?v=1796680000';
import { SPG_LEVELS } from './spg_data.js?v=1796680000';
import { buildPrintHouse, buildSeatonSign, buildSeatonHouse } from './printhouse.js?v=1796680000';
import { buildPHStreets, buildPHExtras, setBackFromStreet, trimToCorners, snapToKerbs } from './phstreets.js?v=1796680000';
import { buildOSL } from './oslbuild.js?v=1796680000';
import { buildOSLFitout } from './oslfit.js?v=1796680000';
import { makeMaterials, CUT, setAniso, tex } from './materials.js?v=1796680000';
import { buildCharterHouse, buildFloorPlates } from './building.js?v=1796680000';
import { buildContext, buildCourtyard, groundY, buildBreweryFront, buildCars, buildBrickWalls, buildParkingLots } from './context.js?v=1796680000';
import { setTerrain, setMid, buildWorld, obb, groundAt, groundAtRaw, townUniforms, setGroundHole, addGroundHole, insetPoly, wellingtonFar, WELL_FAR } from './world.js?v=1796680000';
import { buildFar, hazeUniforms } from './far.js?v=1796680000';
import { buildRailway } from './railway.js?v=1796680000';
import { buildExchange, EXCHANGE_IDS } from './exchange.js?v=1796680000';
const TOUR_WORLD = new URLSearchParams(location.search).get('world') === 'tour';   // the wide world for the Stockport tour renders
import { Forest, windUniforms } from './trees.js?v=1796680000';
import { Interior } from './interior.js?v=1796680000';
import { buildFurniture, LAYOUTS, furnitureMaterials } from './furniture.js?v=1796680000';
import { buildPHFitout } from './phfit.js?v=1796680000';
import { PH_PLAN, phSide } from './ph_data.js?v=1796680000';
import { walkMaterials, buildApartment, Walker } from './walk.js?v=1796680000';
import { landmarkMaterials, buildStMarys, buildMarketHallOSM, buildStJoseph } from './landmarks.js?v=1796680000';
import { createTour } from './tour.js?v=1796680000';
import { buildCrowd } from './crowd.js?v=1796680000';
import { pitch as chPitch, phPitch, PICKS as CH_PICKS, PH_PICKS, PROOF, RESERVE, CHARLIE, AREA_CARDS as ALL_CARDS, REGEN, AREA_HEADLINE, rentFor, oslPitch, OSL_PICKS, OSL_PROOF, ublPitch, UBL_PICKS, UBL_PROOF } from './sales.js?v=1796680000';
const pitch = IS_SPG ? (u) => ({ badge: null, head: '', points: [], supply: null }) : IS_UBL ? ublPitch : IS_OSL ? oslPitch : IS_PH ? phPitch : chPitch, PICKS = IS_SPG ? {} : IS_UBL ? UBL_PICKS : IS_OSL ? OSL_PICKS : IS_PH ? PH_PICKS : CH_PICKS;
const RK = IS_UBL || IS_SPG ? 'ubl' : IS_OSL ? 'osl' : IS_PH;   // which site's rents
const PROOFS = IS_SPG ? [] : IS_UBL ? UBL_PROOF : IS_OSL ? OSL_PROOF : PROOF;
const AREA_CARDS = IS_OSL ? [] : IS_UBL ? ALL_CARDS.filter(c => c.id !== 'lofts') : ALL_CARDS.filter(c => IS_PH ? c.id !== 'print' : START_AREA || (c.id !== 'charter' && c.id !== 'print'));   // the area edition pins every Brik site (Charter House demo: no Print House tag)
const SY = () => (CH && CH.y0) || 0;   // the selected building's ground-floor level in world space

const BASE = 'assets/';
const STILL = /still=1/.test(location.search);
const NOPRE = /nopre=1/.test(location.search);
const $ = (s) => document.querySelector(s);
const FH = FLOOR_H;
// floor levels above the building's base: uniform storeys, except Underbank Lofts (the 1872 building's storeys differ)
const LV = (f) => IS_SPG ? (SPG_LEVELS[f] ?? f * FH) : IS_UBL ? (UBL_LEVELS[f] ?? f * FH) : f * FH;
const HAS_LV = IS_UBL || IS_SPG;   // homes carry their own floor level (u.level)
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isTouch = matchMedia('(pointer: coarse)').matches;
const small = innerWidth < 760;

// ------------------------------------------------------------------ renderer + quality
const canvas = $('#stage');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, preserveDrawingBuffer: false });
const glInfo = (() => { try { const gl = renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; } catch (e) { return ''; } })();
const software = /swiftshader|llvmpipe|software/i.test(glInfo);
const strongGPU = /nvidia|geforce|rtx|radeon rx|apple m\d|apple gpu|metal renderer: apple/i.test(glInfo) && !/intel/i.test(glInfo);
let Q = software ? 'low' : (isTouch || small) ? (strongGPU ? 'high' : 'medium') : 'high';   // ultra-sharp by default; adapt() steps down on a slow machine
try { const q = new URLSearchParams(location.search).get('q'); if (q) Q = q; } catch (e) {}
const DPR = Q === 'high' ? Math.min(devicePixelRatio, 2) : Q === 'medium' ? Math.min(devicePixelRatio, 1.75) : 1;   // sharp on retina screens
renderer.setPixelRatio(DPR);
renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;   // keeps the brick and the sky their true, vivid colours (ACES greyed them; Charlie, 23 Nov: 'grey monochrome light')
renderer.toneMappingExposure = 0.62;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.localClippingEnabled = true;
setAniso(Math.min(16, renderer.capabilities.getMaxAnisotropy()));

const scene = new THREE.Scene();
// portrait screens get a taller field of view so the whole building still fits across
const baseFov = () => { const a = innerWidth / innerHeight; return a < 1 ? Math.min(58, 34 / Math.pow(a, 0.6)) : 34; };
const camera = new THREE.PerspectiveCamera(baseFov(), innerWidth / innerHeight, 0.25, 60000);
camera.position.set(70, 75, -110);
const controls = new OrbitControls(camera, canvas);
controls.target.set(10, 5, 9);
controls.enableDamping = true; controls.dampingFactor = 0.18;   // stops when you let go (no long spin)
controls.screenSpacePanning = false;   // right-drag slides across the ground
controls.minDistance = 9; controls.maxDistance = 190;
controls.maxPolarAngle = 1.47; controls.minPolarAngle = 0.12;
controls.rotateSpeed = 0.55; controls.zoomSpeed = 0.8; controls.panSpeed = 0.6;
controls.autoRotateSpeed = 0.32;
controls.enabled = false;

// ------------------------------------------------------------------ loading manager
const lbar = $('#lbar'), lmsg = $('#lmsg');
// one engine, two developments: re-label the page for The Print House
if (IS_PH) {
  document.querySelectorAll('.brand img, .lcard img').forEach(i => { i.src = BASE + 'brand_printhouse.png'; i.alt = 'The Print House'; });
  $('.brand .addr').textContent = '61 Wellington Street · Stockport · SK1';
  $('#btn-tour').hidden = true;
  const vb = { front: 'Garden and walkways', rear: 'St Joseph’s side', street: 'Wellington Street', above: 'From above', church: 'Church and viaduct' };
  $('#views [data-view="church"]').hidden = false;   // Charlie, 18 Nov: an angle over the building to St Joseph's and the viaduct
  document.querySelectorAll('#views [data-view]').forEach(b => { if (vb[b.dataset.view]) b.textContent = vb[b.dataset.view]; });
  $('#btn-clay').title = 'Turn every other building into a plain white architectural model so The Print House stands out';
  $('.credit').innerHTML = 'Live availability from Brik Studios, updated <span id="upd"></span>. Model built from Ollier Smurthwaite GA plans; surroundings approximate.';
}
if (IS_OSL) {
  document.querySelectorAll('.brand img, .lcard img').forEach(i => { i.src = BASE + 'brand_osl.png'; i.alt = 'Oldham Street Lofts'; });
  $('.brand .addr').textContent = 'Syddall Street · Hyde · SK14';
  $('#btn-tour').hidden = true; $('#btn-build').hidden = true; $('#btn-360').hidden = true; $('#btn-area').hidden = true;
  const vb = { front: 'The corner', rear: 'The courtyard', street: 'Syddall Street', above: 'From above' };
  document.querySelectorAll('#views [data-view]').forEach(b => { if (vb[b.dataset.view]) b.textContent = vb[b.dataset.view]; });
  $('#btn-clay').title = 'Turn every other building into a plain white architectural model so Oldham Street Lofts stands out';
}
if (IS_UBL) {
  document.querySelectorAll('.brand img, .lcard img').forEach(i => { i.src = BASE + 'brand_ubl.png'; i.alt = 'Underbank Lofts'; });
  $('.brand .addr').textContent = '3–5 St Petersgate · Stockport · SK1';
  $('#btn-tour').hidden = true; $('#btn-build').hidden = true; $('#btn-360').hidden = true;
  const vb = { front: 'The garden side', rear: 'St Petersgate', street: 'High Street', above: 'From above' };
  document.querySelectorAll('#views [data-view]').forEach(b => { if (vb[b.dataset.view]) b.textContent = vb[b.dataset.view]; });
  $('#btn-clay').title = 'Turn every other building into a plain white architectural model so Underbank Lofts stands out';
  $('.credit').innerHTML = 'Availability from Brik Studios, updated <span id="upd"></span>. Model built from the Ollier Smurthwaite tender drawings; surroundings approximate.';
}
if (IS_SPG) {   // 7 St Petersgate (DRAFT, 16 Dec): the shell and the street only, for Charlie's review
  document.querySelectorAll('.brand img, .lcard img').forEach(i => { i.src = BASE + 'brand_spg.png'; i.alt = '7 St Petersgate'; });
  $('.brand .addr').textContent = '7 St Petersgate · Stockport · SK1';
  $('#btn-tour').hidden = true; $('#btn-build').hidden = true; $('#btn-360').hidden = true;
  const vb = { front: 'St Petersgate', rear: 'The courtyard side', street: 'Street level', above: 'From above' };
  document.querySelectorAll('#views [data-view]').forEach(b => { if (vb[b.dataset.view]) b.textContent = vb[b.dataset.view]; });
  $('#btn-clay').title = 'Turn every other building into a plain white architectural model so 7 St Petersgate stands out';
  $('.credit').innerHTML = 'Draft, updated <span id="upd"></span>. Built from the Ollier Smurthwaite planning drawings (May 2026); prices from Brik, Oct 2026; surroundings approximate.';
}
if (START_AREA) {
  document.querySelectorAll('.brand img, .lcard img').forEach(i => { i.src = BASE + 'brand_brik.png'; i.alt = 'Brik Studios'; });
  $('.brand .addr').textContent = 'Stockport Underbanks · our sites and the regeneration';
}
document.querySelectorAll('#btn-list .lg').forEach(e => e.textContent = `All ${UNITS.length} ${IS_OSL ? 'homes' : 'apartments'}`);
document.querySelectorAll('#btn-list .sm').forEach(e => e.textContent = `All ${UNITS.length}`);
$('#list h2').textContent = `All ${UNITS.length} ${IS_OSL ? 'homes' : 'apartments'}`;
$('#gallery h2').textContent = SITE.name;
const msgs = ['Laying the brickwork…', `Glazing ${UNITS.length} apartments…`, IS_OSL ? 'Laying the setts on Syddall Street…' : IS_PH || IS_UBL ? 'Planting the residents’ garden…' : 'Planting the trees on Churchgate…', 'Checking live availability…', 'Lighting the rooms…'];
let mi = 0; const msgTimer = setInterval(() => { lmsg.textContent = msgs[++mi % msgs.length]; }, 1800);

// parked cars: the page draws its own simple cars; with ?nocars in the address it leaves them out and only lists the bays
// (x, z, heading), so the photoreal 360s can park real car models there instead (Charlie, 23 Nov: cars only in the car parks)
function addCars(list) { (window.__CARS ||= []).push(...list.map(c => [c[0], c[1], c[2], c[3]])); if (!/[?&]nocars\b/.test(location.search)) scene.add(buildCars(M, list)); }
// ------------------------------------------------------------------ lights + sky
const sun = new THREE.DirectionalLight('#ffd3a0', 4);
sun.castShadow = true;
const SM = Q === 'low' ? 1024 : Q === 'high' ? 4096 : 2048;
sun.shadow.mapSize.set(SM, SM);
const sc = sun.shadow.camera; sc.left = -46; sc.right = 46; sc.top = 46; sc.bottom = -46; sc.near = 1; sc.far = 260;
sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.035;
sun.target.position.set(...(IS_OSL ? [37, 0, -14] : IS_PH ? [-52, 0, 204] : IS_UBL ? [-156, -6, 104] : IS_SPG ? [-150, -6, 123] : [11, 0, 10]));   // the shadow map follows the building on sale
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight('#bcd2ec', '#5b4c40', 0.55); scene.add(hemi);
// even, all-round daylight: a flat ambient on top of the sky/ground light, so no face of any building sits in a dark shadow
const amb = new THREE.AmbientLight('#fffaf2', 0); scene.add(amb);
// inside an apartment the even outdoor fill is far too much: daylight comes in through the windows instead
let interiorLit = false;
function setInteriorLighting(on) {
  interiorLit = on; const P = PRESETS[tod];
  amb.intensity = on ? 0 : (P.amb ?? 0);
  if (on) { hemi.color.set('#c4d8f0'); hemi.groundColor.set('#8a7660'); hemi.intensity = tod === 'dusk' ? 0.35 : 0.72; sun.intensity = tod === 'day' ? 5.2 : P.I; }
  else { hemi.color.set(P.hemi[0]); hemi.groundColor.set(P.hemi[1]); hemi.intensity = P.hemi[2]; sun.intensity = P.I; }
  baseExposure = on && tod === 'day' ? 1.15 : P.exp; if (!on) renderer.toneMappingExposure = baseExposure;   // (neutral tone mapping: no 1/0.6 lift as ACES had)
  scene.environmentIntensity = on ? Math.min(P.env, 0.5) : P.env;
}
// soft overhead fill that fades in when a floor is opened, so the furnished plan reads brightly
const fill = new THREE.DirectionalLight('#fff7ee', 0); fill.position.set(4, 60, 2); fill.target.position.set(11, 0, 10); scene.add(fill, fill.target);

const sky = new Sky(); sky.scale.setScalar(20000); scene.add(sky);
const envScene = new THREE.Scene();
const envSky = new Sky(); envSky.scale.setScalar(1000); envScene.add(envSky);
{ // reflection environment: sky + ground + a ring of soft building silhouettes
  const g = new THREE.Mesh(new THREE.CircleGeometry(900, 32), new THREE.MeshBasicMaterial({ color: '#3a3330' })); g.rotation.x = -Math.PI / 2; g.position.y = -2; g.name = 'envGround'; envScene.add(g);
  const bm = new THREE.MeshBasicMaterial({ color: '#8c7464' });
  for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; const hh = 8 + (i * 7 % 13) * 1.6; const b = new THREE.Mesh(new THREE.BoxGeometry(60, hh, 30), bm); b.position.set(Math.cos(a) * 170, hh / 2 - 2, Math.sin(a) * 170); b.lookAt(0, hh / 2 - 2, 0); envScene.add(b); }
  const trees = new THREE.MeshBasicMaterial({ color: '#2c3a24' });
  for (let i = 0; i < 9; i++) { const a = -2.2 + i * 0.16; const t = new THREE.Mesh(new THREE.SphereGeometry(30, 12, 8), trees); t.position.set(Math.cos(a) * 140, 18, Math.sin(a) * 140); envScene.add(t); }
}
// drifting cloud layer over the physical sky
const clouds = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), new THREE.ShaderMaterial({
  uniforms: { uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color('#ffc58a') }, uCol: { value: new THREE.Color(1, 0.95, 0.88) }, uShade: { value: new THREE.Color(0.5, 0.48, 0.5) }, uCover: { value: 0.52 }, uTime: { value: 0 }, uAlpha: { value: 0.9 }, uHFade: { value: 0.06 } },
  vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
  fragmentShader: `uniform vec3 uSun, uSunCol, uCol, uShade; uniform float uCover, uTime, uAlpha, uHFade; varying vec3 vDir;
    float hash(vec3 p){ p = fract(p * 0.3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    float noise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f*f*(3.0-2.0*f);
      return mix(mix(mix(hash(i+vec3(0,0,0)),hash(i+vec3(1,0,0)),f.x), mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x), mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y), f.z); }
    float fbm(vec3 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 6; i++){ s += a * noise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }
    void main(){
      vec3 d = normalize(vDir);
      if (d.y < 0.0) discard;
      vec2 uv = d.xz / (d.y + 0.16);
      vec3 q = vec3(uv * 0.55 + vec2(uTime * 0.004, uTime * 0.0015), uTime * 0.002);
      float n = fbm(q);
      float n2 = fbm(q * 2.3 + 4.0);
      float v = (n * 0.7 + n2 * 0.3 - 0.49) * 2.8 + 0.5;
      float c = smoothstep(uCover - 0.06, uCover + 0.2, v);
      float sunAmt = pow(max(dot(d, uSun), 0.0), 5.0);
      float edge = smoothstep(0.0, 0.5, c) * (1.0 - smoothstep(0.5, 1.0, c));
      vec3 col = mix(uShade, uCol, clamp(n2 * 1.3 - 0.1, 0.0, 1.0));
      col += uSunCol * (sunAmt * 1.2 + edge * sunAmt * 2.5);
      float a = c * smoothstep(0.0, uHFade, d.y) * uAlpha;
      gl_FragColor = vec4(col, a);
    }`,
  transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
}));
clouds.renderOrder = -1; clouds.frustumCulled = false; scene.add(clouds);
// art-directed clear-sky dome for the sunny preset: deep blue zenith, luminous horizon, sun glow
function makeGradSky(r) {
  const m = new THREE.ShaderMaterial({
    uniforms: { uZen: { value: new THREE.Color(0.075, 0.24, 0.78) }, uHor: { value: new THREE.Color(0.62, 0.78, 0.98) }, uGnd: { value: new THREE.Color(0.32, 0.31, 0.3) }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 0.96, 0.88) }, uK: { value: 1.6 } },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uZen, uHor, uGnd, uSun, uSunCol; uniform float uK; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir);
        float h = max(d.y, 0.0);
        vec3 c = mix(uHor, uZen, pow(h, 0.38));
        c = mix(c, uHor * 1.25 + vec3(0.06), exp(-h * 30.0) * 0.55);                 // bright haze band on the horizon
        float s = max(dot(d, normalize(uSun)), 0.0);
        c += uSunCol * (pow(s, 6.0) * 0.28 + pow(s, 64.0) * 0.9) ;      // aureole
        c += uSunCol * smoothstep(0.99955, 0.9998, s) * 40.0;          // disc
        if (d.y < 0.0) c = mix(uHor, uGnd, smoothstep(0.0, 0.25, -d.y));
        gl_FragColor = vec4(c * uK, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24), m); mesh.renderOrder = -2; mesh.frustumCulled = false; mesh.visible = false;
  return mesh;
}
const gradSky = makeGradSky(9800); scene.add(gradSky);
const envGradSky = makeGradSky(900); envScene.add(envGradSky);
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null;
// reflection probe: the glazing mirrors the actual street, trees and neighbours, not a generic sky
const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false });
const cubeCam = new THREE.CubeCamera(0.5, 30000, cubeRT);
let reflRT = null;
function updateReflections() {
  if (!CH) return;
  const hide = [CH.group, ...(plates ? [...plates.plates, ...plates.walls] : [])];
  const was = hide.map(o => o.visible); hide.forEach(o => o.visible = false);
  const tagWas = unitTagGroup ? unitTagGroup.visible : null; if (unitTagGroup) unitTagGroup.visible = false;
  if (IS_OSL) cubeCam.position.copy(CH.local(50, 7.5, 6)); else if (IS_PH) cubeCam.position.copy(CH.local(14, 7.5, -9)); else if (IS_SPG) cubeCam.position.copy(CH.local(-8, 6, -6));   /* in St Petersgate, in front of the building (at the world origin the probe sat inside a roof and the glass showed gold swirls) */ else cubeCam.position.set(5.5, 7.5, 4.5);   // the reflections are of the building's own street
  cubeCam.update(renderer, scene);
  hide.forEach((o, i) => o.visible = was[i]); if (unitTagGroup) unitTagGroup.visible = tagWas;
  if (reflRT) reflRT.dispose();
  reflRT = pmrem.fromCubemap(cubeRT.texture);
  M.glass.envMap = reflRT.texture; M.glass.needsUpdate = true;
  M.cGlass.envMap = reflRT.texture; M.cGlass.needsUpdate = true;
}

scene.fog = new THREE.Fog('#c9b8a3', 450, 5200);

// ------------------------------------------------------------------ build the world
const M = makeMaterials(BASE);
const leafTex = tex(BASE + 'tex/leaves.jpg', { wrap: false });
const leafAlpha = tex(BASE + 'tex/leaves_a.png', { wrap: false, srgb: false });
const forest = new Forest(leafTex, M.bark, groundY, leafAlpha);
// no trees or shrubs on the new pavement across Wellington Street from the Print House, or on its kerb (360 drafts, round 1)
if (!IS_OSL) forest.noGo = (x, z) => { const f = wellingtonFar(x, z); return f.bank && f.d < 6.9 && f.reachD < WELL_FAR.reach + 3; };
if (IS_PH) forest.focus = [-50, 205];
if (IS_UBL) forest.focus = [-156, 104];
if (IS_SPG) forest.focus = [-150, 123];
if (IS_OSL) forest.focus = [37, -14];   // full-detail trees round The Print House instead of Charter House
const lampHeads = [], festoon = [];
// the festoon and wall-light bulbs are 9 cm across: from further off they are a pixel or less and twinkle as the view moves
// (Charlie, 19 Nov: "these flickering lights as I'm moving around"), so by day they are only drawn within BULB_FAR of the eye
const BULB_FAR = { value: 40 };
function nearOnly(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uBulbFar = BULB_FAR;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uBulbFar;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nif (-mvPosition.z > uBulbFar) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
  };
  return mat;
}

let crowd = null;
let CH, plates, furniture, contextGroup, worldGroup, farGroup, courtyard, treesGroup, lampGlow, festoonMesh, lampPools, lampLights = [];
const PLACES = {};
let wallsData = null;   // world positions of landmarks, filled in once the map data has loaded
// Churchgate centreline (OpenStreetMap), used to keep trees off the street
const CHURCHGATE = [[-145, -11.5], [-121, -8.9], [-104, -7.5], [-85, -6.8], [-62, -6.5], [-30, -6.6], [0, -6.6], [24, -6.6], [34.6, -4.9], [42.2, -1.6], [50.8, 5.7], [58.7, 13.3]];
const roadZ = (x) => { for (let i = 0; i < CHURCHGATE.length - 1; i++) { const a = CHURCHGATE[i], b = CHURCHGATE[i + 1]; if (x >= a[0] && x <= b[0]) return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return null; };
async function build() {
  if (IS_OSL) return buildOSLScene();
  const [wallsJson, W, F, RJT] = await Promise.all([fetch(BASE + 'plans/walls.json').then(r => r.json()), fetch(BASE + (TOUR_WORLD ? 'tour/world_tour.json' : 'world.json?v=1796680000')).then(r => r.json()), fetch(BASE + 'far.json').then(r => r.json()), fetch(BASE + 'roads.json').then(r => r.json()).catch(() => null)]);
  setTerrain(W.terrain, false, RJT && RJT.roads); setMid(F.mid); wallsData = wallsJson;
  W.bld.push(...(F.bld || []).filter(b => !TOUR_WORLD || ![561905, 561914, 561919].includes(b.id)));   // tour: the station is built by railway.js
  const exchangeBld = TOUR_WORLD ? W.bld.filter(b => EXCHANGE_IDS.includes(b.id)) : [];
  if (TOUR_WORLD) W.bld = W.bld.filter(b => !EXCHANGE_IDS.includes(b.id));   // tour: Stockport Exchange is modelled by exchange.js
  // Seaton House (the Print House frontage) is built in detail from the CGI, so it comes out of the generic town
  // Marsland House stands well back from Fletcher Street, with an 8 ft path down its side by the gardens (Charlie, 26 Nov: "there
  // isn't a building this close... this path runs all the way down about eight feet wide... this building is set back
  // significantly"): its OSM outline moved 4.5 m back from the street and 2.2 m west
  { const mh = W.bld.find(b => b.id === 571544); if (mh) mh.p = mh.p.map(([x, z]) => [x - 2.2, z - 4.5]); }
  // the school by the Print House's garden comes 2 m north, so its corner is flush with the end of the courtyard entrance's brick
  // screen on Wellington Street, with no gap between them (Charlie, 26 Nov round 9: "this building should be closer... the end of
  // this courtyard entrance wall needs to be flush with this building"); moved along the Print House's long axis
  { const sb = W.bld.find(b => b.id === 509405); if (sb) sb.p = sb.p.map(([x, z]) => [x + 2.0 * 0.0993, z - 2.0 * 0.9951]); }
  // and its long side facing the Print House garden is plain brick, no windows (Charlie, 27 Nov round 11: "there's no windows on this
  // side of the building... get rid of all the windows that are on this edge")
  { const sb = W.bld.find(b => b.id === 509405); if (sb) sb.blank = (a, q) => Math.hypot(q[0] - a[0], q[1] - a[1]) > 5 && (a[1] + q[1]) / 2 < 229.5; }
  // the works by St Joseph's car park: its main block only, a plain four-sided plan, so its two pitched roofs cover the whole building
  // and it ends in gables; the small wing on its far side stood up as square brick blocks with no roof over them (Charlie, 27 Nov
  // round 10: "end this triangle roof right here, carry it on and have that as the edge of the building instead of this like square
  // lumps here")
  { const wb = W.bld.find(b => b.id === 129765); if (wb && wb.p.length === 9) wb.p = [wb.p[0], wb.p[2], wb.p[7], wb.p[8]]; }
  const seatonI = W.bld.findIndex(b => b.n === 'Seaton House'), seaton = seatonI >= 0 ? W.bld.splice(seatonI, 1)[0] : null;
  CH = buildCharterHouse(M, BASE);
  scene.add(CH.group);
  let seatonG = null; if (seaton) { seatonG = buildSeatonHouse(M, seaton.p, groundAtRaw, { forest, street: IS_PH ? (() => {   // Wellington Street's centre line as the street builder draws it (a smooth curve)
    const WP = new THREE.CatmullRomCurve3(WELL_FAR.line.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal').getSpacedPoints(1600);
    return { d: (x, z) => { let b = 1e9; for (const p of WP) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < b) b = d; } return Math.sqrt(b); }, hw: 3.6 }; })() : null }); scene.add(seatonG); } else scene.add(buildSeatonSign(groundAt));   // Seaton House takes its heights from the ground before the Print House plot was levelled
  if (!IS_PH) { const ph = buildPrintHouse(M, { groundAt, forest, base: BASE, context: true, seatonPoly: seaton ? seaton.p : null }); ph.pick.visible = false; ph.group.remove(ph.pick); scene.add(ph.group); ctxRooms = ph.group.getObjectByName('rooms_ph'); festoon.push(...ph.bulbs); }
  if (!IS_UBL) {   // Underbank Lofts on its corner of St Petersgate, as another Brik site, in place of the OSM block
    try { const i = W.bld.findIndex(b => b.id === 832816); if (i >= 0) W.bld.splice(i, 1);
      const ub = buildUBL(M, { groundAt, forest, base: BASE }); ub.pick.visible = false; ub.group.remove(ub.pick); ub.unitRooms.forEach(r => r.visible = false);
      const cache = new Map(); ub.group.traverse(o => { if (o.isMesh && o.material && o.material.clippingPlanes && o.material.clippingPlanes.length) { if (!cache.has(o.material)) { const m = o.material.clone(); m.clippingPlanes = null; cache.set(o.material, m); } o.material = cache.get(o.material); } });   // never cut open with the selected building's floors
      scene.add(ub.group); setGroundHole(ub.siteWorld);
    } catch (e) { console.warn('underbank context', e); }
  }
  if (IS_SPG) {
    // 7 St Petersgate is the building on sale (DRAFT): its OSM block comes out of the town; Underbank Lofts next door stays (built above)
    // as another Brik site. The neighbour to the south-west is a low building behind a two-storey St Petersgate frontage: the A931
    // elevations show its roof about 4.8 m above the pavement along 7 St Petersgate's long side, with the first-floor windows above it
    const i = W.bld.findIndex(b => b.id === 568384); if (i >= 0) W.bld.splice(i, 1);
    { const nb = W.bld.find(b => b.id === 384625); if (nb) { nb.h = 4.8; nb.keepFlat = true; } }
    // EA LiDAR (1 m DSM first return minus DTM, fetched 17 Dec 2026 through Chrome; registered as the 13-15 Great Underbank thread found:
    // E = 389833 + 0.814x - 0.581z, N = 390415.5 - 0.581x - 0.814z, which puts 7 St Petersgate's own roof at 13.5 m, as drawn).
    // Walls to the 95th-percentile roof level less the roof's rise (median for flat roofs), not below 4.5 m. 384625 keeps the A931 height.
    for (const [id, h] of [[384656, 10.5], [568381, 7.5], [832809, 5.4], [832810, 4.5], [832815, 4.9], [832821, 6.5], [202772, 5.8], [202773, 5.9], [202774, 7.0], [202775, 8.5], [202776, 7.6], [202777, 8.1]]) { const nb = W.bld.find(b => b.id === id); if (nb) nb.h = h; }
    W.bld.push({ id: 9100701, p: [[-168.5, 141.5], [-167.5, 127.7], [-159.0, 128.75], [-160.0, 142.4]], h: 8.2, lv: 2, r: 'flat', s: 'shop', n: '', keepFlat: true });   // flat behind a parapet, as the context elevation A931_P_011
    const other = CH; other.group.getObjectByName('pick') && (other.group.getObjectByName('pick').visible = false);
    CH = buildSPG(M, { groundAt, forest, base: BASE }); CH.other = other; scene.add(CH.group);
    // the ground comes out from under the building: on the LiDAR it rises towards the east end and came up through the ground floor
    addGroundHole(CH.siteWorld);
    // St Petersgate in front: fresh tarmac, granite kerbs, flags, double yellows and lamp columns (the Print House street kit)
    try { const c0 = CH.local(-4, 0, -6); scene.add(buildPHStreets(M, RJT.roads, groundAt, { centre: [c0.x, c0.z], radius: 55, keepOut: [CH.siteWorld], blds: W.bld, lampHeads, names: /^St\. Petersgate$/, pave: true, yellows: true, through: /St\. Petersgate/ })); } catch (e) { console.warn('spg streets', e); }
    plates = { plates: [], walls: [] };
    furniture = { groups: [], materials: furnitureMaterials(BASE) };
  } else if (IS_UBL) {
    // Underbank Lofts is the building on sale; the OSM block it replaces comes out of the town, Charter House stays as another Brik site
    const i = W.bld.findIndex(b => b.id === 832816); if (i >= 0) W.bld.splice(i, 1);
    const other = CH; other.group.getObjectByName('pick') && (other.group.getObjectByName('pick').visible = false);
    CH = buildUBL(M, { groundAt, forest, base: BASE }); CH.other = other; scene.add(CH.group);
    setGroundHole(CH.siteWorld);
    plates = { plates: [], walls: [] };
    furniture = { groups: [], materials: furnitureMaterials(BASE) };
  } else if (IS_PH) {
    // The Print House is the building on sale; Charter House stays in the street as another Brik site
    const other = CH; other.group.getObjectByName('pick') && (other.group.getObjectByName('pick').visible = false);
    CH = buildPrintHouse(M, { groundAt, forest, base: BASE, seatonPoly: seaton ? seaton.p : null }); CH.other = other; scene.add(CH.group); festoon.push(...CH.bulbs);
    // the streets round it: fresh tarmac, kerbs, double yellows, lamp posts (Charlie's video, 18 Nov)
    try {
      const RJ0 = await fetch(BASE + 'roads.json').then(r => r.json()), c0 = CH.local(13, 0, 10);
      const keepOut = [...(seatonG ? seatonG.userData.keep : []), ...(CH.group.userData.platform ? [CH.group.userData.platform] : [])];
      // the pavement across Fletcher Street runs unbroken from the car park to the church (Charlie, 19 Nov): from beside the 1C's
      // end to the junction past the 2A, on the side away from the building
      const pf = CH.local(14, 0, 6), pa = CH.local(26, 0, -5.5);
      // and across Wellington Street from the Print House, where the grass bank came down to the kerb; Wellington Street is one
      // line through the junction, with rounded corners where Fletcher Street meets it (360 drafts, round 1). The streets sit on
      // the ground as it was before the Print House plot was cut down: the cut pulled the kerbs and yellows down by up to 0.4 m
      // in dips along Seaton House
      const gm = W.special.ph && W.special.ph.walls_mini ? (() => { const Lm = W.special.ph.walls_mini[0]; return [(Lm[0][0] + Lm[Lm.length - 1][0]) / 2, (Lm[0][1] + Lm[Lm.length - 1][1]) / 2]; })() : null;
      const phStreets = buildPHStreets(M, RJ0.roads, groundAtRaw, { centre: [c0.x, c0.z], radius: 85, keepOut, blds: W.bld, lampHeads, lampAvoid: gm ? [gm] : [], through: /Wellington Street|Fletcher Street/, corners: 3,
        // the pavement across Fletcher Street now runs its whole length, past the flats' garden and their car park to the
        // junction, and Wellington Street has one on its car park side south of the junction too (360 drafts, round 1)
        cornerPave: true,
        // flags just under the kerb top behind Fletcher Street's kerb along Seaton House, to its corner with the Print House's wall
        kerbBack: seaton ? { names: /Fletcher Street/, near: (x, z) => { const Pq = seaton.p; let b = 1e9; for (let i = 0; i < Pq.length; i++) { const a = Pq[i], c = Pq[(i + 1) % Pq.length], dx = c[0] - a[0], dz = c[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1))); b = Math.min(b, Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)); } return b < 4.5; } } : null,
        farPave: [{ names: /Fletcher Street/, from: [pf.x, pf.z], at: [c0.x, c0.z], reach: 85 }, { names: /Wellington Street/, test: (x, z) => wellingtonFar(x, z).bank, at: WELL_FAR.node, reach: WELL_FAR.reach },
          { names: /Wellington Street/, test: (x, z) => { const f = wellingtonFar(x, z); return !f.bank && z < WELL_FAR.node[1] - 2.5; }, at: WELL_FAR.node, reach: WELL_FAR.reach }] });
      scene.add(phStreets);
      // Seaton House's flags stop at the street's rounded corner instead of running on square over the road (round 10 video)
      if (seatonG) { const nT = trimToCorners(seatonG, phStreets.userData.corners, undefined, groundAtRaw); console.log('corner trim: moved', nT);
        const nS = snapToKerbs(seatonG, phStreets.userData.kerbBacks); console.log('flags to kerb: moved', nS); }
      // round it (Charlie's video, 18 Nov): the church and school car park and the other car parks with bays and cars, the
      // playground walled off from the car park, the flats' gated car park across Fletcher Street, their garden planted up
      // and the flats' garden and car park across Fletcher Street from the junction end, behind the pavement there; the car
      // park gets its gate (brick piers, black railings) in the middle of its Fletcher Street side, low walls either side of it
      let SP = W.special.ph && setBackFromStreet(setBackFromStreet(W.special.ph, RJ0.roads, { at: [pa.x, pa.z], reach: 32 }), RJ0.roads, { at: [-27, 191], reach: 22 });
      // St Joseph's playground canopy goes back on the same line as the playground's wall, so it no longer stands out over the
      // pavement (Charlie, 26 Nov: "why does it stick out into the pavement? Needs to go flush with this wall")
      { const cb = W.bld.find(b => b.id === 509416); if (cb) cb.p = setBackFromStreet(setBackFromStreet({ walls_play: [cb.p] }, RJ0.roads, { at: [pa.x, pa.z], reach: 32 }), RJ0.roads, { at: [-27, 191], reach: 22 }).walls_play[0]; }
      // the playground canopy and the small shed beside it come out: drawn as solid flat-topped brick boxes, they stood in front of
      // the works building's pitched roof as square lumps, so its gable end is now the end of the buildings there (Charlie, 27 Nov
      // round 10: "end this triangle roof right here... have that as the edge of the building instead of this like square lumps")
      for (const id of [509416, 509417]) { const k = W.bld.findIndex(b => b.id === id); if (k >= 0) W.bld.splice(k, 1); }
      if (SP && SP.walls_mini && !SP.gate_mini) {
        const Lm = SP.walls_mini[0], P = Lm[Lm.length - 1], Q = Lm[0], gl = Math.hypot(Q[0] - P[0], Q[1] - P[1]), ux = (Q[0] - P[0]) / gl, uz = (Q[1] - P[1]) / gl;
        const a = [P[0] + ux * (gl / 2 - 2.1), P[1] + uz * (gl / 2 - 2.1)], b = [P[0] + ux * (gl / 2 + 2.1), P[1] + uz * (gl / 2 + 2.1)];
        SP = { ...SP, gate_mini: { a, b }, walls_mini: [...SP.walls_mini, [P, [P[0] + ux * (gl / 2 - 2.45), P[1] + uz * (gl / 2 - 2.45)]], [[P[0] + ux * (gl / 2 + 2.45), P[1] + uz * (gl / 2 + 2.45)], Q]] };
      }
      // St Joseph's car park: its low wall carries on along the pavement to the playground's corner, so there is no open drop from the
      // pavement down to the car park (Charlie, 26 Nov round 8: "one flush pavement all the way, with the low wall following the curve
      // around... right now you've got this weird gap")
      if (SP && SP.divider && SP.walls_play && SP.walls_play[0]) {
        const Dv = SP.divider, e = Dv[Dv.length - 1]; let best = null, bd = 1e9;
        for (const q of SP.walls_play[0]) { const d = Math.hypot(q[0] - e[0], q[1] - e[1]); if (d < bd) { bd = d; best = q; } }
        // with an open vehicle entrance in the new stretch, piers either side and the tarmac flush with the pavement (Charlie, 26 Nov
        // round 9: "there's now no entrance. This here needs to be an open entrance, so you can go in to the car park")
        if (best && bd > 1 && bd < 12) { const gw = Math.min(5.0, bd - 1.2), s0 = (bd - gw) / 2; SP = { ...SP, divider: [...Dv, [best[0], best[1]]], dividerGaps: [{ i: Dv.length - 1, s0, s1: s0 + gw }] }; }
      }
      // the garden hedge carries on west from the end of the path along the back of the Fletcher Street pavement, following the
      // pavement's curve round the bend, until it meets the car park's low wall: it ran straight along Marsland House's face, so the
      // pavement and the hedge drew apart and left a gap of grass and an open end (Charlie, 27 Nov round 10: "if possible, this hedge
      // to connect to this wall across this gap. Then the hedge follows the curve of the path"). Flags run under its street side, so
      // no strip of grass shows between the pavement and the hedge ("this texture here goes green... just pavement underneath").
      if (SP && SP.garden && SP.garden.hedges) {
        const H = SP.garden.hedges.find(L => L.length > 2);
        const FR = RJ0.roads.filter(r => /Fletcher Street/.test(r.n || ''));
        const segA = FR.find(r => r.c.some(q => Math.abs(q[0] + 14.8) < 0.2)), segB = FR.find(r => r.c.some(q => Math.abs(q[0] + 43.5) < 0.2));
        if (H && segA && segB) {
          const line = [...segA.c, ...segB.c.slice(1)].filter(q => q[1] < 215);
          const CU = new THREE.CatmullRomCurve3(line.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), NSP = 1200, CP = CU.getSpacedPoints(NSP), CL = CU.getLength();
          let i0 = 0, bd = 1e9; CP.forEach((q, i) => { const d = Math.hypot(q.x - H[1][0], q.z - H[1][1]); if (d < bd) { bd = d; i0 = i; } });
          const tg = (i) => { const a = CP[Math.max(0, i - 1)], b = CP[Math.min(NSP, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return [(b.x - a.x) / l, (b.z - a.z) / l]; };
          const t0 = tg(i0), sg0 = (-t0[1]) * (H[1][0] - CP[i0].x) + t0[0] * (H[1][1] - CP[i0].z) > 0 ? 1 : -1, OFF = bd;
          const offAt = (i, o) => { const t = tg(i); return [CP[i].x - t[1] * sg0 * o, CP[i].z + t[0] * sg0 * o]; };
          const segD = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
          const wallD = (x, z) => { let m = 1e9; const Dv = SP.divider || []; for (let k = 0; k + 1 < Dv.length; k++) m = Math.min(m, segD(x, z, Dv[k], Dv[k + 1])); return m; };
          const inB = (x, z) => W.bld.some(b => { let c = false; const P = b.p; for (let k = 0, j = P.length - 1; k < P.length; j = k++) if ((P[k][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[k][0]) * (z - P[k][1]) / (P[j][1] - P[k][1]) + P[k][0]) c = !c; return c; });
          const dir = CP[Math.max(0, i0 - 5)].x < CP[Math.min(NSP, i0 + 5)].x ? -1 : 1;   // the index direction that heads west
          const west = [], step = Math.max(1, Math.round(1.0 / (CL / NSP)));
          for (let i = i0 + dir * step; i > 0 && i < NSP; i += dir * step) { const q = offAt(i, OFF); if (wallD(q[0], q[1]) < 0.9 || inB(q[0], q[1]) || west.length > 70) break; west.push(q); }
          if (west.length > 2) {
            SP = { ...SP, garden: { ...SP.garden, hedges: [...SP.garden.hedges, [H[1], ...west]] } };
            // flags under the hedge's street side, from the pavement's back edge to just behind the hedge, the whole way along
            const east = []; for (let i = i0; i > 0 && i < NSP; i -= dir * step) { const q = CP[i]; if (q.x - H[2][0] > 0.5) break; east.push(i); }
            const idxs = [...east.reverse(), ...Array.from({ length: west.length }, (_, k) => i0 + dir * step * (k + 1))];
            const pos = [], ix = []; idxs.forEach((i, k) => { for (const o of [5.15, OFF + 0.45]) { const [x, z] = offAt(i, o); pos.push(x, groundAtRaw(x, z) + 0.105, z); } if (k) { const a = (k - 1) * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
            const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
            if (g.attributes.normal.getY(0) < 0) { const a = g.index.array; for (let k = 0; k < a.length; k += 3) { const t = a[k + 1]; a[k + 1] = a[k + 2]; a[k + 2] = t; } g.computeVertexNormals(); }
            { const uv = new Float32Array(pos.length / 3 * 2); for (let k = 0; k < pos.length / 3; k++) { uv[2 * k] = pos[3 * k] / 2.4; uv[2 * k + 1] = pos[3 * k + 2] / 2.4; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
            const pm = (M.paving || M.stone).clone(); pm.color = new THREE.Color('#d9d6cf'); pm.polygonOffset = true; pm.polygonOffsetFactor = -1;
            const mesh = new THREE.Mesh(g, pm); mesh.receiveShadow = true; mesh.name = 'phst_paveHedge'; scene.add(mesh);
            // grass, not bare grey ground, in the front garden behind this hedge, between it and the building on that side
            // (Charlie, 27 Nov round 12, Fletcher Street: "this gray bit, turn that into grass")
            { const PG = [[-45.3, 183.7], [-45.2, 181.95], [-40.45, 168.0], [-33.9, 168.0], [-38.55, 182.4], [-38.9, 183.6]];
              const inP = (x, z) => { let c = false; for (let k = 0, j = PG.length - 1; k < PG.length; j = k++) if ((PG[k][1] > z) !== (PG[j][1] > z) && x < (PG[j][0] - PG[k][0]) * (z - PG[k][1]) / (PG[j][1] - PG[k][1]) + PG[k][0]) c = !c; return c; };
              const gp = [], S = 0.4;
              for (let x = -45.6; x < -33.6; x += S) for (let z = 167.8; z < 184; z += S) {
                if (!inP(x + S / 2, z + S / 2)) continue;
                const v = [[x, z], [x + S, z], [x + S, z + S], [x, z + S]].map(([a, b]) => [a, groundAtRaw(a, b) + 0.03, b]);
                gp.push(...v[0], ...v[2], ...v[1], ...v[0], ...v[3], ...v[2]); }
              const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.computeVertexNormals();
              const guv = new Float32Array(gp.length / 3 * 2); for (let k = 0; k < gp.length / 3; k++) { guv[2 * k] = gp[3 * k] / 4; guv[2 * k + 1] = gp[3 * k + 2] / 4; } gg.setAttribute('uv', new THREE.BufferAttribute(guv, 2));
              const gm = new THREE.Mesh(gg, M.grass); gm.receiveShadow = true; gm.name = 'phst_grassFront'; scene.add(gm); }
            console.log('fletcher hedge: offset', OFF.toFixed(2), 'west points', west.length, 'ends at', west[west.length - 1].map(v => v.toFixed(1)).join(','));
          }
        }
      }
      if (SP) {
        // St Joseph's car park: no bays in the open part inside the entrance; they start at the red car (Charlie, 27 Nov round 11:
        // "get rid of the spaces that are here. This should be no spaces, just open. The spaces start from where the red car is")
        if (SP.parking) { const lots = buildParkingLots(M, SP.parking, { fill: 0.16, clear: [[[-92, 203.2], [-66, 203.2], [-66, 216], [-92, 216]]] }); scene.add(lots);   // fewer cars: the car parks read less busy (Charlie, 19 Nov)
          if (lots.userData.cars.length) addCars(lots.userData.cars); }
        // St Joseph's playground wall at half its height, and both walls stepped down the slope at their piers (360 drafts, round 1)
        if (SP.walls_play) scene.add(buildBrickWalls(M, SP.walls_play, { h: 0.95, stepped: true }));
        if (SP.walls_mini) scene.add(buildBrickWalls(M, SP.walls_mini, { h: 0.8, stepped: true }));
        scene.add(buildPHExtras(M, groundAt, forest, SP, RJ0.roads));
      }
    } catch (e) { console.warn('ph streets', e); }
    plates = { plates: [], walls: [] };
    furniture = { groups: [], materials: {} };
  } else {
    plates = buildFloorPlates(M, BASE, wallsJson);
    plates.plates.forEach(p => scene.add(p)); plates.walls.forEach(w => scene.add(w));
    furniture = buildFurniture(BASE, leafTex, leafAlpha, M.bark, CH.windows || []); furniture.groups.forEach(g => scene.add(g));
  }
  buildFloorGlow();
  // St Mary's Church on its OpenStreetMap footprint (Perpendicular west tower nearest Churchgate)
  const LMM = landmarkMaterials(tex, BASE);
  {
    const co = obb(W.special.church); let [ux, uz] = co.u; if (ux * 0.818 - uz * 0.576 < 0) { ux = -ux; uz = -uz; }
    const rot = Math.atan2(-uz, ux), cs = Math.cos(rot), sn = Math.sin(rot);
    const L2W = (a, b) => [co.c[0] + 3.4 * cs + a * cs + b * sn, co.c[1] - 3.4 * sn - a * sn + b * cs];   // church frame (east, south) -> world
    let gy = -1e9; for (const [a, b] of [[-31, -10], [-31, 10], [24, -10], [24, 10], [0, 0]]) { const [x, z] = L2W(a, b); gy = Math.max(gy, groundAt(x, z)); }
    const [px, pz] = L2W(0, 0);
    // the churchyard runs out to the back of the Churchgate pavement and east to the car park, behind one straight stone wall
    // (railings on it along the car park end), as Street View shows (Charlie, 6 Nov: it used to stick out into the road)
    const XE = -48.2, back = (x) => { const rz = roadZ(x); return rz == null ? -1e9 : rz - 5.95; };
    let bw = -22; while (bw < 60) { const [x, z] = L2W(-36.7, bw); if (z >= back(x)) break; bw += 0.05; }
    let be = -22.7; while (be < 80) { const [x] = L2W(30.7, be); if (x >= XE) break; be += 0.05; }
    const [xw] = L2W(-36.7, bw), [, zne] = L2W(30.7, be);
    const front = [[xw, back(xw)]]; for (let x = Math.ceil(xw / 3) * 3; x < XE - 0.5; x += 3) front.push([x, back(x)]); front.push([XE, back(XE)], [XE, zne]);
    scene.add(buildStMarys(LMM, M.grass, { x: px, z: pz, y: gy + 0.35, rot, front, clip: (x, z) => z <= back(x) - 0.2 && x <= XE - 0.2, entry: { paveY: groundAt(xw + 1.6, back(xw + 1.6)) }, west: { paveY: groundAt(...L2W(-37.4, 0)) } }));
    const [tx, tz] = L2W(-26.4, 0); PLACES.tower = [tx, gy + 34, tz];
    // churchyard trees: only on the far (north) side now, and lower, so St Mary's reads clearly from Charter House and down
    // Churchgate (Charlie, 8 Nov: "remove some trees for a clearer view of St Mary's"); the nine between the church and
    // Churchgate and the one off the east end are gone
    [[-34, -18, 11], [-12, -18, 12], [6, -19, 12.5], [24, -17, 11]].forEach(([a, b, h], i) => {
      const [x, z] = L2W(a, b); const rz = roadZ(x); if (rz != null && z > rz - 8.5) return;
      forest.add(x, z, { h, r: h * 0.38, kind: i % 3 ? 'oak' : 'sycamore', seed: 700 + i, density: 0.9 });
    });
    PLACES.churchKeep = (x, z) => { const dx = x - co.c[0], dz = z - co.c[1]; const s2 = dx * ux + dz * uz, t2 = -dx * uz + dz * ux; return Math.abs(s2) < co.h0 + 4 && Math.abs(t2) < co.h1 + 5; };
  }
  // St Joseph's RC Church, Tatton Street (1861-62, Grade II) in detail on its OpenStreetMap footprint: The Print House looks at it
  {
    const i = W.bld.findIndex(b => /St Joseph's Catholic Church/.test(b.n || ''));
    if (i >= 0) { const b = W.bld.splice(i, 1)[0]; let gy = 1e9; for (const [px, pz] of b.p) gy = Math.min(gy, groundAt(px, pz)); scene.add(buildStJoseph(LMM, { x: -143, z: 212.5, y: gy + 0.15, rot: 0 })); }
  }
  // Stockport Market Hall (1861) on its footprint, at the head of Churchgate
  {
    const hall = buildMarketHallOSM(LMM, tex, BASE, W.special.markethall, groundAt); scene.add(hall);
    const st0 = hall.userData.strips[0]; PLACES.hall = [st0.xE - 12, hall.userData.top + 3, st0.z1];
  }
  // the low brewery stores across Apsley Street read as odd wedges with OSM's pitched roofs: flat felt roofs, as in the drone footage
  for (const b of W.bld) if (b.id === 179636 || b.id === 179637) b.r = 'flat';
  // the Churchgate neighbours' backs round the courtyard, from the site plan (A839_P_200I): the shop beyond the two hand-built
  // ones (OSM 179634) is clipped where they stand and brought down to their two storeys (as the context elevation), and the
  // long rear wing of the second shop and the first one's back extension are added; both face the residents' courtyard
  if (!IS_OSL) {
    const c = W.bld.find(b => b.id === 179634);
    // (6 Nov, Charlie: the backs weren't rendered in) the shop keeps its own plot east of 36.4; the rear wings are built by
    // context.js as proper brick outriggers with their own roofs, windows, doors and walled yards
    if (c) { c.p = [[44, 6.8], [43.3, 7.8], [41.3, 10.8], [36.9, 13.5], [36.4, 13.2], [36.4, 3.65], [37.1, 2.3]]; c.h = 6.4; c.lv = 2; }
  }
  contextGroup = buildContext(M, forest, { lampHeads, festoon });
  scene.add(contextGroup);
  if (contextGroup.userData.cars && contextGroup.userData.cars.length) addCars(contextGroup.userData.cars);   // parked in the Churchgate car park
  worldGroup = buildWorld(W, M, BASE, forest, {
    tex, ...(TOUR_WORLD ? { splat: 'tour/world_tour_splat.png' } : {}), white: [],   /* no painted fronts: the two by Market Place are brick (Charlie, 19 Nov video: "this building isn't white"), and the office by the Print House read as a white bit sticking out */ churchgate: CHURCHGATE, ...(IS_SPG ? { slateNear: [-160, 115, 190], fullHip: true, shopSkip: [6] } : {}),   // shopSkip: the painted OSM shop front on 7 St Petersgate's own front stood 1 m proud of its new one ...(IS_PH ? { slateNear: [-45, 215, 170] } : {}),
    exclude: [[-50, -44, 0.5, -11], [-1, -38, 32, -11], [-4, -2, 46, 36], [-66, -2, -8, 40], [-110, -3, -74, 13]],
    keepOut: [PLACES.churchKeep, (x, z) => Math.hypot(x + 156, z - 105) < 24,   // Underbank Lofts' garden is planted by the building itself
      (x, z) => {   // no stray trees inside The Print House plot or Seaton House
      const dx = x + 61.99, dz = z - 195.59, u = -0.0993 * dx + 0.9951 * dz, v = 0.9951 * dx + 0.0993 * dz;   // the Print House frame (ph_data.js PH_SITE)
      if (u > -5 && u < 31.5 && v > -2.5 && v < 27) return true;
      if (!seaton) return false; let inside = false; const P = seaton.p;
      for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) inside = !inside;
      return inside;
    }], far: true,
  });
  scene.add(worldGroup);
  if (W.special.brewery) scene.add(buildBreweryFront(M, W.special.brewery_front_offset || [0, 0], W.special.brewery_front || null));   // Robinsons' street front in detail
  // the old red-brick walls round the rest of the brewery site, gates on Apsley Street; the car parks round it, with cars (Charlie, 8 Nov)
  if (W.special.brewery_walls && W.special.brewery_walls.length) scene.add(buildBrickWalls(M, W.special.brewery_walls, { gate: { line: 1, seg: 0, at: 22 } }));
  if (W.special.parking && W.special.parking.length) { const lots = buildParkingLots(M, W.special.parking); scene.add(lots); if (lots.userData.cars.length) addCars(lots.userData.cars); }
  farGroup = buildFar(F, M, { forest, blds: W.bld, hole: TOUR_WORLD ? W.box : null }); scene.add(farGroup);
  if (TOUR_WORLD) { scene.add(buildRailway(W, M, groundAt)); scene.add(buildExchange(exchangeBld, M, groundAt)); }
  if (farGroup.userData.interchange) PLACES.interchange = farGroup.userData.interchange;
  courtyard = buildCourtyard(M, forest, festoon);
  scene.add(courtyard);
  treesGroup = forest.build(Q !== 'low');
  scene.add(treesGroup);
  // people, cyclists and dogs on the pavements, in the garden and on the walkways
  try {
    const RJ = await fetch(BASE + 'roads.json').then(r => r.json());
    const xp = [];
    if (IS_PH) {
      const L = (u, y, v) => { const p = CH.local(u, y, v); return [p.x, p.y, p.z]; };
      xp.push({ pts: [L(8.8, 0.06, 13.5), L(22.4, 0.06, 13.5)], kind: 'stroll' }, { pts: [L(12.0, 0.06, 13.6), L(12.0, 0.06, 21.5)], kind: 'stroll' });
      for (const f of [1, 2, 3]) xp.push({ pts: [L(7.4, f * CH.FH + 0.06, 12.3), L(22.6, f * CH.FH + 0.06, 12.3)], kind: 'walk' });
    } else {
      xp.push({ pts: [[12.4, -0.04, 15.2], [21.6, -0.04, 15.2]], kind: 'stroll' });
      for (const f of [1, 2]) xp.push({ pts: [[12.4, f * FLOOR_H + 0.02, 11.75], [20.3, f * FLOOR_H + 0.02, 11.75]], kind: 'walk' });
    }
    // Print House: drop the old service lane across the site (it is built over)
    crowd = buildCrowd(THREE, { roads: IS_PH ? RJ.roads.filter(r => !(r.k === 'service' && r.c.some(([x, z]) => { const dx = x + 61.99, dz = z - 195.59, u = -0.0993 * dx + 0.9951 * dz, v = 0.9951 * dx + 0.0993 * dz; return u > -5 && u < 31.5 && v > -2.5 && v < 27; }))) : RJ.roads, groundAt, focus: IS_PH ? [-40, 205] : [8, 4], radius: 230, extraPaths: xp, blds: W.bld, seed: IS_PH ? 7 : 3, quality: Q === 'high' ? 'high' : 'low', pavementLift: IS_PH ? 0.05 : 0.14 });
    scene.add(crowd.group);
    crowd.group.visible = false; crowd = null;   // no people for now (demo)
  } catch (e) { console.warn('crowd', e); }
  // lamp glows + festoon bulbs (bloom picks these up in the evening)
  const bulbGeo = new THREE.SphereGeometry(0.045, 8, 6);
  festoonMesh = new THREE.InstancedMesh(bulbGeo, nearOnly(new THREE.MeshBasicMaterial({ color: '#ffd59a' })), festoon.length);
  festoon.forEach((p, i) => festoonMesh.setMatrixAt(i, new THREE.Matrix4().setPosition(p)));
  scene.add(festoonMesh);
  // street lamps light the pavement with a pool of light painted on the ground (no per-lamp light: every extra
  // point light costs every pixel of the whole town, so the scene keeps just five)
  {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,214,150,1)'); g.addColorStop(0.35, 'rgba(255,190,120,.55)'); g.addColorStop(1, 'rgba(255,170,100,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const discs = lampHeads.map(p => { const d = new THREE.CircleGeometry(6.5, 20); d.rotateX(-Math.PI / 2); d.translate(p.x, groundAt(p.x, p.z) + 0.06, p.z); return d; });
    lampPools = new THREE.Mesh(mergeGeometries(discs, false), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }));
    lampPools.renderOrder = 2; lampPools.visible = false; scene.add(lampPools);
  }
  if (IS_PH) {
    // camera presets round the Print House: the St Joseph's side, the garden and walkways, Wellington Street, above
    // the opening shot comes in over the back corner of the site, from above the Fletcher Street bend: the long block's dormers,
    // its garden end and the old works behind on Wellington Street (Charlie, 15 Dec: the old top-down garden opening is now its own view)
    // on an upright phone or tablet the camera backs off along the same line until the whole block, garden end included, fits across (Charlie, 15 Dec)
    const heroP = CH.local(-26.5, 51, -34.8), heroT = CH.local(13.3, 2.5, 13.2);
    const fitHero = () => { const a = innerWidth / innerHeight, half = Math.tan(baseFov() * Math.PI / 360) * a;   // tan of half the screen's width angle
      const k = Math.max(1, 0.31 / (0.88 * half));   // the block spans ±0.31 (tan) from the target at the full-screen distance
      HERO.pos.copy(heroP).sub(heroT).multiplyScalar(k).add(heroT); HERO.tgt.copy(heroT); };
    fitHero(); addEventListener('resize', fitHero);
    VIEWS.front = { pos: CH.local(47, 39, 33), tgt: CH.local(13, 2.5, 13.5) };   // 'Garden and walkways': the CGI's side, both blocks' walkways round the garden
    $('#views [data-view="front"]').setAttribute('aria-pressed', 'false');   // the opening shot is no longer one of the listed views
    VIEWS.rear = { pos: CH.local(50, 21, -44), tgt: CH.local(12, 7, 5) };
    VIEWS.street = { pos: CH.local(-4, 22, 60), tgt: CH.local(16, 4, 24) };   // from over the Fletcher Street corner of Wellington Street, clear of the trees: Seaton House's front, over it to the garden and the blocks
    VIEWS.above = { pos: CH.local(36, 72, 34), tgt: CH.local(13, 0, 12) };   // near plan view from the south: the walkways and the garden
    // over the roofs from behind Seaton House: St Joseph's across Fletcher Street and the 1840 viaduct on the skyline beyond
    VIEWS.church = { pos: CH.local(22, 26, 50), tgt: CH.local(42.2, 12, -25.2) };   // a shallow look west: the horizon (and the viaduct) stays in frame
    const c = CH.local(13, 0, 11); CLAMP.x0 = c.x - 50; CLAMP.x1 = c.x + 50; CLAMP.z0 = c.z - 50; CLAMP.z1 = c.z + 50; CLAMP.y1 = SY() + 30;
    CLAMP.y0 = Math.min(c.y, groundAt(-28, 212), groundAt(-22, 196)) - 1.5;   // let the camera drop to street level in front of the offices (Charlie, 19 Nov)
  }
  if (IS_UBL) {
    // Underbank Lofts: the CGI's view from High Street over the residents' garden (extension left, the curved corner right),
    // the ornate St Petersgate front, High Street at eye level, and above
    HERO.pos.copy(CH.local(-1, 26, 34)); HERO.tgt.copy(CH.local(-10, 5, -3));
    VIEWS.rear = { pos: CH.local(-40, 11, 3), tgt: CH.local(-18, 8, -6) };
    VIEWS.street = { pos: CH.local(-14.5, 4.0, 9.3), tgt: CH.local(-7.5, 2.8, -1.5) };   // from the middle of High Street, over the railings into the garden and light well
    VIEWS.above = { pos: CH.local(-5, 72, 24), tgt: CH.local(-9, 0, -3) };
    const c = CH.local(-9, 0, -2); CLAMP.x0 = c.x - 55; CLAMP.x1 = c.x + 55; CLAMP.z0 = c.z - 55; CLAMP.z1 = c.z + 55; CLAMP.y1 = SY() + 34;
    CLAMP.y0 = c.y - 1;   // the lower ground sits ~8 m below the world datum here: let the camera aim down at it
  }
  if (IS_SPG) {
    // 7 St Petersgate (DRAFT): from over St Petersgate, the front and the long south-west side; the courtyard side; street level; above
    HERO.pos.copy(CH.local(-26, 22, -30)); HERO.tgt.copy(CH.local(12, 6, -7));
    VIEWS.rear = { pos: CH.local(50, 24, 16), tgt: CH.local(20, 7, -4) };
    VIEWS.street = { pos: CH.local(-14, 1.7, -2), tgt: CH.local(0, 7.5, -6) };
    VIEWS.above = { pos: CH.local(10, 75, -40), tgt: CH.local(19, 0, -7) };
    const c = CH.local(19, 0, -7); CLAMP.x0 = c.x - 60; CLAMP.x1 = c.x + 60; CLAMP.z0 = c.z - 60; CLAMP.z1 = c.z + 60; CLAMP.y1 = SY() + 40;
    CLAMP.y0 = c.y - 0.5;
  }
  const cpl = new THREE.PointLight('#ffc98a', 0, 14, 1.5); cpl.position.set(16, 2.4, 16); scene.add(cpl); lampLights.push(cpl);
  const lob = new THREE.PointLight('#ffd7a0', 0, 7, 1.8); lob.position.set(8.9, 2.6, -0.8); scene.add(lob); lampLights.push(lob);
}

// Oldham Street Lofts: Hyde town centre from OpenStreetMap (terraces filled in), the block and the townhouses
async function buildOSLScene() {
  const W = await fetch(BASE + 'world_osl.json').then(r => r.json());
  setTerrain(W.terrain, true);
  CH = buildOSL(M, { groundAt, forest, base: BASE }); scene.add(CH.group); festoon.push(...CH.bulbs);
  plates = { plates: [], walls: [] }; furniture = { groups: [], materials: {} };
  buildFloorGlow();
  const site = (x, z) => { const s = x * 0.8387 - z * 0.5446, t = x * 0.5446 + z * 0.8387; return s > -3 && s < 66 && t > -1 && t < 18; };
  worldGroup = buildWorld(W, M, BASE, forest, { tex, splat: 'world_osl_splat.png', keepOut: [site], far: false });
  scene.add(worldGroup);
  // fresh tarmac, granite kerbs and freshly laid pavements both sides on the streets round the site (Charlie, 19 Nov)
  { const c = CH.local(32, 0, -8), T = (s, t) => [s * 0.8387 + t * 0.5446, -s * 0.5446 + t * 0.8387];
    const sitePoly = [T(-3, -0.15), T(66, -0.15), T(66, 18), T(-3, 18)];
    try { scene.add(buildPHStreets(M, W.roads, groundAt, { centre: [c.x, c.z], radius: 95, keepOut: [sitePoly], blds: W.bld, lampHeads, names: /^(Syddall Street|Oldham Street|Henry Street|Church Street|Edna Street|Holme Street)$/, pave: true, yellows: false })); } catch (e) { console.warn('osl streets', e); } }
  // the residents' garden birches
  for (const [s, t, h] of [[49.8, 12.4, 6.5], [51.4, 14.9, 6.0]]) { const p = CH.local(s, 0, -t); forest.add(p.x, p.z, { h, r: 1.9, kind: 'birch', seed: 8800 + s, y: CH.y0 + 0.05 }); }
  treesGroup = forest.build(Q !== 'low');
  scene.add(treesGroup);
  const bulbGeo = new THREE.SphereGeometry(0.045, 8, 6);
  festoonMesh = new THREE.InstancedMesh(bulbGeo, nearOnly(new THREE.MeshBasicMaterial({ color: '#ffd59a' })), Math.max(1, festoon.length));
  festoon.forEach((p, i) => festoonMesh.setMatrixAt(i, new THREE.Matrix4().setPosition(p)));
  scene.add(festoonMesh);
  // camera presets: the corner (the hero CGI), the courtyard and walkway, along Syddall Street, from above
  HERO.pos.copy(CH.local(83, 24, 22)); HERO.tgt.copy(CH.local(50, 3.5, -7));
  VIEWS.front = { pos: HERO.pos.clone(), tgt: HERO.tgt.clone() };
  VIEWS.rear = { pos: CH.local(30, 20, -44), tgt: CH.local(47, 4, -9) };
  VIEWS.street = { pos: CH.local(-3, 10, 5.5), tgt: CH.local(38, 3.5, -3) };   // over Syddall Street from Henry Street, the terrace stepping down to the block
  VIEWS.above = { pos: CH.local(36, 82, 30), tgt: CH.local(34, 0, -8) };
  const c = CH.local(32, 0, -8); CLAMP.x0 = c.x - 70; CLAMP.x1 = c.x + 70; CLAMP.z0 = c.z - 70; CLAMP.z1 = c.z + 70; CLAMP.y1 = SY() + 30;
}

// ------------------------------------------------------------------ time of day
const SUN_DIR = new THREE.Vector3();
const PRESETS = {
  day: { sun: [-0.78, 0.5, -0.38], col: '#fff1dc', I: 3.0, shadowK: 0.12, amb: 0.55, envG: '#b2a594', hemi: ['#eef3fa', '#d3c6b4', 1.6], exp: 1.45, sky: [1.8, 1.25, 0.0025, 0.78], fog: ['#b9c9dc', 450, 5200], haze: 20000, rooms: 0.22, lamps: 0, env: 0.6, trans: 0.75, glint: 2.6, glassA: 0.3, grad: [[0.035, 0.15, 0.6], [0.34, 0.55, 0.92], 1.0], cl: [[1.6, 1.6, 1.62], [0.62, 0.68, 0.82], 0.72, 0.95], hfade: 0.22 },
  golden: { sun: [-0.86, 0.2, -0.47], col: '#ffb877', I: 3.4, shadowK: 0.55, amb: 0.35, envG: '#7a6858', hemi: ['#c9d3e6', '#9a8170', 1.25], exp: 0.7, sky: [5.5, 2.2, 0.006, 0.86], fog: ['#cdb399', 380, 4200], haze: 12000, rooms: 0.95, lamps: 0.12, env: 0.6, trans: 1.0, cl: [[1.25, 1.05, 0.92], [0.52, 0.5, 0.55], 0.5, 0.92] },
  dusk: { sun: [-0.9, 0.03, -0.42], col: '#ff9a62', I: 0.22, shadowK: 0.3, amb: 0.12, envG: '#3a3330', hemi: ['#5874a8', '#3a322c', 0.8], exp: 0.95, sky: [3.0, 3.6, 0.008, 0.9], fog: ['#3a4560', 260, 3200], haze: 7000, rooms: 1.85, lamps: 1.0, env: 0.42, trans: 0.4, cl: [[0.32, 0.3, 0.42], [0.1, 0.1, 0.16], 0.56, 0.85] },
};
// The Print House: a midday sun from the south lights the garden walkways (the CGI's side) rather than Churchgate
if (IS_PH) { PRESETS.day.sun = [0.42, 0.78, 0.6]; PRESETS.golden.sun = [-0.17, 0.2, 0.96]; }
if (IS_OSL) { PRESETS.day.sun = [-0.55, 0.7, -0.46]; }   // warm light across the Syddall Street frontage, as the hero CGI   // evening sun from the south-west, low across the garden
let tod = 'day';
function applyTOD(name) {
  name = 'day';   // sunny everywhere: no time-of-day switching
  tod = name; const P = PRESETS[name];
  SUN_DIR.set(...P.sun).normalize();
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 140);
  sun.color.set(P.col); sun.intensity = P.I;
  hemi.color.set(P.hemi[0]); hemi.groundColor.set(P.hemi[1]); hemi.intensity = P.hemi[2];
  amb.intensity = P.amb ?? 0; sun.shadow.intensity = P.shadowK ?? 1;
  if (interiorLit) setInteriorLighting(true);   // (fading the shadow keeps every shader as compiled)
  { const eg = envScene.getObjectByName('envGround'); if (eg) eg.material.color.set(P.envG || '#3a3330'); }
  renderer.toneMappingExposure = P.exp; baseExposure = P.exp;
  const grad = !!P.grad;
  sky.visible = envSky.visible = !grad; gradSky.visible = envGradSky.visible = grad;
  for (const g of [gradSky, envGradSky]) if (grad) { const u = g.material.uniforms; u.uZen.value.setRGB(...P.grad[0]); u.uHor.value.setRGB(...P.grad[1]); u.uK.value = P.grad[2]; u.uSun.value.copy(SUN_DIR); }
  for (const s of [sky, envSky]) {
    const u = s.material.uniforms;
    u.turbidity.value = P.sky[0]; u.rayleigh.value = P.sky[1]; u.mieCoefficient.value = P.sky[2]; u.mieDirectionalG.value = P.sky[3];
    u.sunPosition.value.copy(SUN_DIR).multiplyScalar(1000);
  }
  scene.fog.color.set(P.fog[0]); scene.fog.near = P.fog[1]; scene.fog.far = P.fog[2];
  hazeUniforms.uHaze.value.set(P.fog[0]); hazeUniforms.uHazeL.value = P.haze || 12000;
  if (typeof S !== 'undefined' && S.area) { scene.fog.near = 1400; scene.fog.far = 9000; }
  const cu = clouds.material.uniforms; cu.uSun.value.copy(SUN_DIR); cu.uSunCol.value.set(P.col); cu.uCol.value.setRGB(...P.cl[0]); cu.uShade.value.setRGB(...P.cl[1]); cu.uCover.value = P.cl[2]; cu.uAlpha.value = P.cl[3]; cu.uHFade.value = P.hfade ?? 0.06;
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(envScene, 0.035);
  scene.environment = envRT.texture;
  scene.environmentIntensity = P.env;
  windUniforms.uSunDir.value.copy(SUN_DIR); windUniforms.uTrans.value = P.trans;
  M.lampGlow.emissiveIntensity = P.lamps * 3.2;
  lampLights.forEach((l, i) => l.intensity = P.lamps * (i >= lampLights.length - 2 ? 4 : 7));
  if (lampPools) { lampPools.material.opacity = Math.min(1, P.lamps * 0.85); lampPools.visible = P.lamps > 0; }
  if (festoonMesh) { festoonMesh.material.color.set(P.lamps > 0.2 ? '#ffd59a' : '#5e5850'); festoonMesh.material.color.multiplyScalar(P.lamps > 0.2 ? 1 + P.lamps * 3 : 1); }
  BULB_FAR.value = P.lamps > 0.2 ? 600 : 40;   // lit bulbs read from afar (and bloom); unlit ones only up close
  if (M.bulb) M.bulb.color.set(P.lamps > 0.2 ? '#ffe2b0' : '#cfc8bb').multiplyScalar(P.lamps > 0.2 ? 2.5 : 1);
  townUniforms.uLit.value = P.lamps > 0.5 ? 1 : P.lamps > 0.05 ? 0.35 : 0;
  if (M.ctxLit) M.ctxLit.emissiveIntensity = 0.02 + P.lamps * 1.8;
  roomBase = P.rooms;
  if (S.mode === 'walk' || S.mode === 'entering') aptLights.forEach(l => l.intensity = (l.userData.I || 0) * lampScale());
  if (furniture && furniture.materials.shade) furniture.materials.shade.emissiveIntensity = P.lamps > 0.5 ? 2.4 : P.lamps > 0.05 ? 0.9 : 0.35;
  M.glass.userData.glint && (M.glass.userData.glint.value = P.glint ?? 1.4);
  M.glass.userData.baseA && (M.glass.userData.baseA.value = P.glassA ?? 0.2);
  updateReflections();
  document.querySelectorAll('[id^="tod-"]').forEach(b => b.setAttribute('aria-pressed', b.id === 'tod-' + name));
}
let baseExposure = 0.6, roomBase = 0.95;

// ------------------------------------------------------------------ post-processing
const size = new THREE.Vector2(innerWidth, innerHeight);
const rt = new THREE.WebGLRenderTarget(innerWidth * DPR, innerHeight * DPR, { type: THREE.HalfFloatType, samples: Q === 'low' ? 0 : DPR > 1.5 ? 2 : 4 });
const composer = new EffectComposer(renderer, rt);
composer.setPixelRatio(DPR); composer.setSize(innerWidth, innerHeight);
composer.addPass(new RenderPass(scene, camera));
// a pixel the GPU shades as NaN (a zero normal on a glass pane or a paving edge) was smeared by the bloom into big black blocks
// that flashed over the screen as the view moved (Charlie, 1 Dec, Underbank Lofts: "those black things that were like flashing
// over the screen"): clear any NaN or infinite pixel before the contact shadows and the bloom see it
composer.addPass(new ShaderPass({
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv);
      bool bad = any(isnan(c)) || any(isinf(c)) || !(c.r >= -1.0 && c.g >= -1.0 && c.b >= -1.0 && c.r < 6.0e4 && c.g < 6.0e4 && c.b < 6.0e4);
      gl_FragColor = bad ? vec4(0.0, 0.0, 0.0, 1.0) : max(min(c, vec4(64.0)), vec4(0.0)); }`,
}));
let gtao = null, AO_FIX = true;
if (Q === 'high' || /[?&]q=high\b/.test(location.search)) {
  gtao = new GTAOPass(scene, camera, innerWidth, innerHeight);
  gtao.output = GTAOPass.OUTPUT.Default;
  gtao.updateGtaoMaterial({ radius: 0.6, distanceExponent: 1.6, thickness: 1.2, scale: 1.0, samples: 12 });
  gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
  gtao.blendIntensity = 0.85;
  gtao.enabled = false;
  // the contact-shadow pass draws its own depth and normals of the scene: leave out everything see-through (the unit tints,
  // glows and veils over a cut-away floor, glass). With them in, it shaded the floor under the tints as if covered and left
  // only the triangle edges red (Charlie's call, 19 Nov: red crosses over the sold flats, a white glow and lag)
  gtao.overrideVisibility = function () {
    const cache = this._visibilityCache;
    this.scene.traverse((o) => {
      cache.set(o, o.visible);
      const m = o.material, see = m && (Array.isArray(m) ? m.some(x => x.transparent || x.depthWrite === false) : (m.transparent || m.depthWrite === false || m.blending !== THREE.NormalBlending));
      if (o.isPoints || o.isLine || o.isSprite || (AO_FIX && see)) o.visible = false;
    });
  };
  composer.addPass(gtao);
}
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.28, 0.55, 0.92);
if (Q !== 'low') composer.addPass(bloom);
composer.addPass(new OutputPass());
const finish = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uVig: { value: 0.22 }, uGrain: { value: 0.022 }, uSat: { value: 1.1 }, uCon: { value: 1.07 }, uWarm: { value: new THREE.Vector3(1.025, 1.0, 0.965) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uVig, uGrain, uSat, uCon; uniform vec3 uWarm; varying vec2 vUv;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233))) * 43758.5453); }
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 q = vUv - 0.5;
      // grade: richer colour, gentle S-curve, warm highlights
      float l = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
      c.rgb = mix(vec3(l), c.rgb, uSat);
      c.rgb = clamp((c.rgb - 0.46) * uCon + 0.46, 0.0, 1.0);
      c.rgb *= mix(vec3(1.0), uWarm, smoothstep(0.35, 0.95, l));
      float v = smoothstep(0.9, 0.2, length(q * vec2(1.0, 1.15)));
      c.rgb *= mix(1.0 - uVig, 1.0, v);
      c.rgb += (h(vUv * 1000.0 + uTime) - 0.5) * uGrain;
      gl_FragColor = c; }`,
});
composer.addPass(finish);

// ------------------------------------------------------------------ interior viewer
const interior = new Interior(BASE);
interior.setAspect(innerWidth, innerHeight);

// ------------------------------------------------------------------ state
const S = { mode: 'intro', floor: null, plot: null, hoverFloor: null, hoverPlot: null, roomIdx: 0, idle: 0, inside: false, view: false, area: false };
const unitByPlot = new Map(UNITS.map(u => [u.plot, u]));
const st = (u) => STATUS[u.status] || STATUS.Available;
// Charlie, 15 Nov: a sold flat shows red with no price, everywhere
const isSold = (u) => st(u).key === 'sold';
const priceTxt = (u) => isSold(u) ? 'Reserved' : fmtGBP(u.price);   // (Charlie, 8 Dec: sold units read Reserved)
const avail = (list) => list.filter(u => u.status === 'Available');

// ------------------------------------------------------------------ camera flights
let flight = null;
const ease = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function flyTo(pos, target, dur = 1.6, done, linear = false) {
  if (reduceMotion || STILL) dur = 0.01;
  const p0 = camera.position.clone(), t0 = controls.target.clone();
  const o0 = p0.clone().sub(t0), o1 = pos.clone().sub(target);
  const s0 = new THREE.Spherical().setFromVector3(o0), s1 = new THREE.Spherical().setFromVector3(o1);
  let dT = s1.theta - s0.theta; if (dT > Math.PI) dT -= 2 * Math.PI; if (dT < -Math.PI) dT += 2 * Math.PI;
  controls.enabled = false; controls.autoRotate = false;
  flight = { t: 0, dur, p0, t0, s0, s1, dT, target: target.clone(), pos: pos.clone(), done, linear };
}
function stepFlight(dt) {
  if (!flight) return;
  flight.t = Math.min(1, flight.t + dt / flight.dur);
  const k = ease(flight.t);
  const tg = flight.t0.clone().lerp(flight.target, k);
  if (flight.linear) {
    // cinematic dolly: smootherstep position, slight crane lift mid-move
    const kk = flight.t * flight.t * flight.t * (flight.t * (flight.t * 6 - 15) + 10);
    camera.position.copy(flight.p0).lerp(flight.pos, kk); camera.position.y += Math.sin(Math.PI * kk) * 1.5;
    controls.target.copy(flight.t0).lerp(flight.target, kk); camera.lookAt(controls.target);
    if (flight.t >= 1) { const f = flight; flight = null; f.done && f.done(); }
    return;
  }
  const s = new THREE.Spherical(
    THREE.MathUtils.lerp(flight.s0.radius, flight.s1.radius, k),
    THREE.MathUtils.lerp(flight.s0.phi, flight.s1.phi, k),
    flight.s0.theta + flight.dT * k);
  camera.position.copy(tg).add(new THREE.Vector3().setFromSpherical(s));
  controls.target.copy(tg);
  camera.lookAt(tg);
  if (flight.t >= 1) { const f = flight; flight = null; if (S.mode !== 'view' && S.mode !== 'inside') controls.enabled = true; f.done && f.done(); }
}

// section plane (floor cut-away)
let cutTarget = 999;
const cutY = (f) => SY() + LV(f) + (IS_UBL && f === 0 ? 1.62 : 1.32) + (IS_OSL && f === 0 ? Math.max(...CH.houseFloors) : 0);   // Underbank: keep the sunken garden (+1.4) in the lower ground view   // Oldham Street: clear the townhouses' raised ground floors too
function setCut(y) { cutTarget = y; if (CUT.constant > 500 && y < 500) CUT.constant = 16; try { forest.applyCut(y); } catch (e) {}
  // the walkways' string-light and lantern bulbs above the cut go too: they hung in the air in a dotted outline of the cut-away floors
  // (Charlie, 7 Dec video: "the ghost of the outline of the building")
  try { if (festoonMesh && festoon.length) { const z = new THREE.Matrix4().makeScale(0, 0, 0), m = new THREE.Matrix4(); festoon.forEach((p, i) => festoonMesh.setMatrixAt(i, y < 500 && p.y > y ? z : m.makeTranslation(p.x, p.y, p.z))); festoonMesh.instanceMatrix.needsUpdate = true; } } catch (e) {} }

// ------------------------------------------------------------------ views
const HERO = { pos: new THREE.Vector3(-14, 13.5, -29), tgt: new THREE.Vector3(9, 6, 6) };
const CLAMP = { x0: -40, x1: 60, z0: -45, z1: 55, y0: 0, y1: 28 };
// camera presets: the main diagonal, round the back to the rear entrances, the drone's view up Churchgate, and from above
const VIEWS = {
  front: HERO,
  rear: { pos: new THREE.Vector3(36, 9.5, 37), tgt: new THREE.Vector3(14, 5.5, 13) },
  street: { pos: new THREE.Vector3(-1, 10.6, -1.8), tgt: new THREE.Vector3(-38, 6.5, -4.9) },
  above: { pos: new THREE.Vector3(36, 105, -70), tgt: new THREE.Vector3(4, 0, 6) },
};
function goView(k) {
  if (filmOn) endFilm(true);
  if (S.mode !== 'explore') toExplore(false);
  const v = VIEWS[k]; flyTo(v.pos, v.tgt, k === 'rear' ? 2.6 : 2.0);
  document.querySelectorAll('#views [data-view]').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === k));
}
// ------------------------------------------------------------------ "Highlight Charter House": every other building becomes a plain architectural model
// double-sided: some town walls are wound inside-out and only showed because their own materials draw both sides
const CLAY = new THREE.MeshStandardMaterial({ color: '#ece8e2', roughness: 0.86, metalness: 0, name: 'clay', side: THREE.DoubleSide });
const CLAY_ROOF = new THREE.MeshStandardMaterial({ color: '#d8d3cb', roughness: 0.9, metalness: 0, name: 'clayRoof', side: THREE.DoubleSide });
const CLAY_SKIP = /terrain|hills|farground|asph|pav|kerb|grass|lawn|mark|line|road|water|hedge|gravel|cobble|soil|leaf|bark|tree|glow|bulb|bollard|lamp|yellow|flag|mh_end/i;
let clayOn = false, clayList = null, clayForView = false;
function setClay(on) {
  clayOn = on; $('#btn-clay').setAttribute('aria-pressed', on);
  if (!clayList) {
    clayList = [];
    const roots = [worldGroup, contextGroup, ...scene.children.filter(o => o.name === 'stmarys' || o.name === 'markethall')];
    for (const r of roots) r && r.traverse(o => {
      if (!o.isMesh || o.isInstancedMesh && o.count === 0) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const key = o.name + ' ' + mats.map(m => m.name || '').join(' ');
      if (CLAY_SKIP.test(key) || mats.some(m => m.isShaderMaterial && !m.lights || m.isMeshBasicMaterial)) return;
      clayList.push({ o, m0: o.material, roof: /roof|slate|lead/i.test(key) });
    });
  }
  for (const c of clayList) c.o.material = on ? (c.roof ? CLAY_ROOF : CLAY) : c.m0;
  stillFrames = Math.max(stillFrames, 2);
}
$('#btn-clay').onclick = () => setClay(!clayOn);

// ------------------------------------------------------------------ area mode: the whole town, Brik's other sites and the regeneration
const AREA_VIEW = { pos: new THREE.Vector3(330, 560, -300), tgt: new THREE.Vector3(-210, 0, 330) };
function toggleArea(on = !S.area) {
  if (filmOn) endFilm(true);
  if (on && S.mode !== 'explore') toExplore(false);
  S.area = on; $('#btn-area').setAttribute('aria-pressed', on); $('#area').hidden = !on; $('.credit').style.visibility = on ? 'hidden' : '';
  if (on) {
    renderArea(); $('#panel').classList.add('hide'); controls.maxDistance = 2600;
    scene.fog.near = 1400; scene.fog.far = 9000; flyTo(AREA_VIEW.pos, AREA_VIEW.tgt, 3.4);
  } else {
    hideCard(); controls.maxDistance = 190; applyTOD(tod);
    flyTo(HERO.pos, HERO.tgt, 2.6, () => { $('#panel').classList.remove('hide'); });
  }
  renderBack();
}
function renderArea() {
  const sec = (title, items) => `<span class="sec">${title}</span>` + items.map(c => `<button data-card="${c.id}"><span>${c.name}</span><small>${c.tag}</small></button>`).join('');
  $('#area').innerHTML = `<span class="label">Stockport town centre</span><h3>A town on the up</h3>
    <div class="heads">${AREA_HEADLINE.map(([b, t]) => `<div><b>${b}</b><span>${t}</span></div>`).join('')}</div>
    <div class="go">${sec('Brik sites', AREA_CARDS.filter(c => c.kind === 'brik'))}${sec('Regeneration', REGEN)}${sec('Heritage on the doorstep', AREA_CARDS.filter(c => c.kind === 'area'))}</div>
    <button class="btn ghost" data-close-area>${START_AREA ? 'Step into Charter House' : 'Back to ' + SITE.name}</button>`;
}
function flyToCard(c) {
  const l = CARD_BY_ID.get(c.id); if (!l) return;
  const tgt = l.p.clone(); tgt.y -= l.card.kind === 'regen' ? 10 : 6;
  const cam = c.cam ? new THREE.Vector3(...c.cam) : tgt.clone().add(new THREE.Vector3(95, 85, -115));
  if (c.cam) cam.y += groundAt(cam.x, cam.z);
  if (!S.area) { if (filmOn) endFilm(true); if (S.mode !== 'explore') toExplore(false); S.area = true; $('#btn-area').setAttribute('aria-pressed', true); $('#area').hidden = false; $('.credit').style.visibility = 'hidden'; renderArea(); controls.maxDistance = 2600; scene.fog.near = 1400; scene.fog.far = 9000; $('#panel').classList.add('hide'); renderBack(); }
  document.querySelectorAll('#area [data-card]').forEach(b => b.setAttribute('aria-pressed', b.dataset.card === c.id));
  flyTo(cam, tgt, 2.8, () => showCard(l, true));
}
$('#area').addEventListener('click', (e) => {
  if (e.target.closest('[data-close-area]')) return toggleArea(false);
  const b = e.target.closest('[data-card]'); if (b) { const l = CARD_BY_ID.get(b.dataset.card); hideCard(); flyToCard(l.card); }
});
$('#btn-area').onclick = () => toggleArea();

function floorView(f) {
  const y = LV(f);
  if (IS_UBL) return { pos: CH.local(-6, y + 27, 18), tgt: CH.local(-8.5, y + 0.5, -4.5) };
  if (IS_SPG) return { pos: CH.local(4, y + 30, 14), tgt: CH.local(19, y + 0.5, -7) };
  if (IS_OSL) return f === 0 ? { pos: CH.local(37, y + 47, 38), tgt: CH.local(34, y + 0.5, -7.5) } : { pos: CH.local(60, y + 25, 15), tgt: CH.local(50, y + 0.5, -7.5) };
  if (IS_PH) return { pos: CH.local(-12, y + 27, -17), tgt: CH.local(12, y + 0.5, 9) };
  return { pos: new THREE.Vector3(-17, y + 25, -21), tgt: new THREE.Vector3(10.5, y + 0.5, 9.5) };
}
let viewAlt = 0;   // 0: from the street side, 1: from the opposite side
function unitView(u, alt = viewAlt) {
  if (IS_OSL) {
    const [a, b, c, d] = u.fp, y = u.house ? CH.houseFloors[Math.floor((u.plot - 1) / 3)] : u.floor * FH, cu = (a + c) / 2, cv = (b + d) / 2;
    const tgt = CH.local(cu, y + 0.5, cv);
    const pos = u.house ? CH.local(cu + 5, y + 17, cv + 15) : (b < -10) ? CH.local(cu + 14, y + 16, cv + 4) : CH.local(cu + 4, y + 15, cv + 13);
    if (alt === 1) { const h = pos.clone().sub(tgt); pos.set(tgt.x - h.x, pos.y, tgt.z - h.z); }
    return { pos, tgt };
  }
  if (IS_SPG) {
    const [a, b, c, d] = u.fp, y = u.level, cu = (a + c) / 2, cv = (b + d) / 2;
    const tgt = CH.local(cu, y + 0.5, cv), pos = CH.local(cu - 6, y + 16, cv + 12);
    if (alt === 1) { const h = pos.clone().sub(tgt); pos.set(tgt.x - h.x, pos.y, tgt.z - h.z); }
    return { pos, tgt };
  }
  if (IS_UBL) {
    const [a, b, c, d] = u.fp, y = u.level, cu = (a + c) / 2, cv = (b + d) / 2;
    const tgt = CH.local(cu, y + 0.5, cv);
    const pos = u.ext ? CH.local(cu - 12, y + 15, cv + 6) : u.slot === 'w' ? CH.local(cu - 3.5, y + 11.5, cv + 8.5) : CH.local(cu + 1, y + 12, cv + 10);
    if (alt === 1) { const h = pos.clone().sub(tgt); pos.set(tgt.x - h.x, pos.y, tgt.z - h.z); }
    return { pos, tgt };
  }
  if (IS_PH) {
    const [a, b, c, d] = u.fp, y = u.floor * FH, cu = (a + c) / 2, cv = (b + d) / 2;
    const tgt = CH.local(cu, y + 0.5, cv);
    // zoom in on the flat from the side you are already looking from, looking down into it, close enough to fill the view with it
    // and its neighbours (Charlie, 7 Dec video: "when you click on it, it zooms in and highlights it from that angle")
    if (alt === 0) {
      const h = camera.position.clone().sub(controls.target); h.y = 0; if (h.lengthSq() < 1e-4) h.set(-1, 0, -1); h.normalize();
      const span = Math.max(Math.abs(c - a), Math.abs(d - b)), dist = Math.max(17, span * 2.1);
      const pos = tgt.clone().addScaledVector(h, dist * 0.6); pos.y = tgt.y + dist * 0.8;
      return { pos, tgt };
    }
    const pos = u.side ? CH.local(-15, y + 17, cv + 3) : u.type === '2A' ? CH.local(cu + 16, y + 17, -10) : CH.local(cu + 3, y + 17, -16);
    if (alt === 1) { const h = pos.clone().sub(tgt); pos.set(tgt.x - h.x, pos.y, tgt.z - h.z); }   // the same flat from the garden side
    return { pos, tgt };
  }
  const [x0, z0, x1, z1] = u.fp, y = u.floor * FH;
  const c = new THREE.Vector3((x0 + x1) / 2, y + 0.5, (z0 + z1) / 2);
  const out = new THREE.Vector3(c.x - 15, 0, c.z - 15);
  if (c.x > 12) out.set(c.x - 8, 0, c.z - 20);
  if (c.z > 12) out.set(c.x - 20, 0, c.z - 6);
  const span = Math.max(x1 - x0, z1 - z0), dir = new THREE.Vector3(out.x - c.x, 0, out.z - c.z).normalize();
  if (alt === 1) dir.negate();
  const pos = c.clone().addScaledVector(dir, span * 0.56); pos.y = c.y + span * 0.95;
  if (pos.distanceTo(c) < 20) pos.sub(c).setLength(20).add(c);   // the whole flat in view, with its neighbours: closer than this the cut walls
  // fill the screen and the view reads as a white glare (Charlie's call, 19 Nov: Plot 16)
  return { pos, tgt: c };
}
function primaryWindow(u) {
  const ws = CH.windows.filter(w => w.plot === u.plot);
  const pref = (u.windows && ws.find(w => w.id === u.windows[0])) || ws.slice().sort((a, b) => b.w - a.w)[0];
  return pref;
}

// ------------------------------------------------------------------ mode transitions
// leave any full-screen overlay (interior, window view) without its own camera move
function leaveArea() {
  if (!S.area) return;
  S.area = false; $('#btn-area').setAttribute('aria-pressed', false); $('#area').hidden = true; hideCard();
  $('#panel').classList.remove('hide'); $('.credit').style.visibility = '';
  controls.maxDistance = 190; scene.fog.near = PRESETS[tod].fog[1]; scene.fog.far = PRESETS[tod].fog[2];
}
function dropOverlays() {
  leaveArea();
  if (S.mode === 'walk' || S.mode === 'entering' || S.mode === 'leaving' || apt && apt.group.parent) { restoreFromInterior(); $('#fade').classList.remove('on'); }
  if (S.inside || $('#inside').classList.contains('on')) {
    $('#inside').classList.remove('on'); $('#inside').setAttribute('aria-hidden', 'true'); S.inside = false;
    $('#ui').style.visibility = ''; $('#labels').style.visibility = ''; $('#panel').classList.remove('hide');
  }
  if (S.view || $('#viewui').classList.contains('on')) {
    $('#viewui').classList.remove('on'); $('#viewui').setAttribute('aria-hidden', 'true'); S.view = false;
    CH.meshes.glass.visible = true; if (CH.meshes.slate) CH.meshes.slate.visible = true; camera.fov = baseFov(); camera.near = 0.25; camera.updateProjectionMatrix(); windUniforms.uNear.value = 9;
    renderer.toneMappingExposure = baseExposure; controls.enabled = true;
    $('#ui').style.visibility = ''; $('#labels').style.visibility = ''; $('#panel').classList.remove('hide');
  }
}
function toExplore(fly = true) {
  VIEW_RET.spot = -1;
  dropOverlays();
  S.mode = 'explore'; S.floor = null; S.plot = null;
  setCut(999); showPlates(null); clearUnitTags();
  if (fly) flyTo(HERO.pos, HERO.tgt, 1.8);
  renderPanel(); setHash('');
}
function toFloor(f, fly = true) {
  VIEW_RET.spot = -1;
  dropOverlays();
  S.mode = 'floor'; S.floor = f; S.plot = null; gtaoTried = false;
  setCut(cutY(f)); showPlates(f); buildUnitTags(f);
  if (fly) { const v = floorView(f); flyTo(v.pos, v.tgt, 1.7); }
  renderPanel(); setHash('floor-' + (f === 0 ? 'g' : f));
}
// Charter House plots with their own photoreal rooms (2 Nov, Charlie): the photoreal kitchen/living replaces the real-time walk-around
function ownPano(plot) {
  // any home with its own photoreal rooms opens on them: the 360 badge on a floor view now does what it shows (Charlie, 19 Nov:
  // on the Print House split view the 360 icon only flew to the flat)
  if (NO_INSIDE && !IS_PH) return -1;
  const i = SPOTS.findIndex(x => x.pano && x.plot === plot && /living|kitchen/i.test(x.room || x.name));
  return i >= 0 ? i : SPOTS.findIndex(x => x.pano && x.plot === plot);
}
const backLevel = (plot) => { const f = unitByPlot.get(plot)?.floor; return f === 0 ? 'Back to the ground floor' : f != null ? `Back to level ${f}` : 'Back'; };
function openOwnPano(plot) {
  const i = ownPano(plot); if (i < 0) return false;
  if (S.plot !== plot || S.mode !== 'unit') toUnit(plot, false);
  T.door = plot; goSpot(i); $('#t-backlbl').textContent = backLevel(plot); return true;
}
function toUnit(plot, fly = true) {
  VIEW_RET.spot = -1;
  const u = unitByPlot.get(plot); if (!u) return;
  dropOverlays();
  if (S.floor !== u.floor) { S.floor = u.floor; setCut(cutY(u.floor)); showPlates(u.floor); buildUnitTags(u.floor); }
  S.mode = 'unit'; S.plot = plot; buildWinPins(u);
  if (!PLANF) setTimeout(() => prebuildApartment(plot), 1800);
  if (fly) { const v = unitView(u); flyTo(v.pos, v.tgt, 1.5); }
  renderPanel(); setHash('plot-' + plot);
}
function showPlates(f) {
  plates.plates.forEach((p, i) => p.visible = i === f);
  plates.walls.forEach((w, i) => w.visible = i === f);
  furniture.groups.forEach((g, i) => g.visible = i === f);
  const cur = CH.group.getObjectByName('curtains'); if (cur) cur.visible = f === null;
  for (const u of UNITS) { const r = CH.unitRooms.get(u.plot); if (r) r.visible = f === null || u.floor !== f; }
  const lobby = CH.unitRooms.get('lobby'); if (lobby) lobby.visible = f === null || f > 1;
  const common = CH.unitRooms.get('common'); if (common) common.visible = f === null;
}

// ------------------------------------------------------------------ walk-through interiors: fly through the window, then walk
const walkMats = walkMaterials(tex, BASE);
const walker = new Walker(camera, canvas);
const aptLights = [];
for (let i = 0; i < 3; i++) { const l = new THREE.PointLight('#ffd6a2', 0, 6, 1.6); l.position.set(0, -50, 0); scene.add(l); aptLights.push(l); }
const aptCubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false });
const aptCube = new THREE.CubeCamera(0.05, 2000, aptCubeRT);
let apt = null, aptEnv = null, pathFlight = null, outsideEnv = null;
const aptCache = new Map();
function getApartment(u) { if (!aptCache.has(u.plot)) { const a = buildApartment(u, { wallsJson: wallsData, windows: CH.windows, layout: layoutFor(u), mats: walkMats }); a.plot = u.plot; aptCache.set(u.plot, a); } return aptCache.get(u.plot); }
function prebuildApartment(plot) { const u = unitByPlot.get(plot); if (!u || aptCache.has(plot)) return; const go = () => { if (S.plot === plot && !aptCache.has(plot)) getApartment(u); }; (window.requestIdleCallback || setTimeout)(go, { timeout: 2500 }); }
const layoutFor = (u) => { const L = LAYOUTS[u.floor === 0 ? 0 : 1]; return L[u.floor <= 1 ? u.plot : u.plot - 7 * (u.floor - 1)] || []; };
function interiorMats() { return [...Object.values(walkMats).filter(m => m && m.isMaterial), ...walkMats.art, ...Object.values(walkMats.paint), ...Object.values(furniture.materials), M.plaster]; }
// swap the environment the whole scene reflects (same PMREM size, so no shader recompiles)
function setInteriorEnv(t) { if (t) { if (!outsideEnv) outsideEnv = scene.environment; scene.environment = t; scene.environmentIntensity = 1.0; } else if (outsideEnv) { scene.environment = outsideEnv; outsideEnv = null; scene.environmentIntensity = PRESETS[tod].env; } }
// a camera move along a smooth spline, looking from one target to another
function flyPath(points, looks, dur, done) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal', 0.5);
  pathFlight = { curve, looks, dur, t: 0, done, cross: null };
  flight = null; controls.enabled = false;
  return pathFlight;
}
function stepPathFlight(dt) {
  const P = pathFlight; if (!P) return;
  P.t = Math.min(1, P.t + dt / P.dur);
  const k = P.t * P.t * P.t * (P.t * (P.t * 6 - 15) + 10);
  camera.position.copy(P.curve.getPointAt(k));
  // look target: blend between the keyed targets [u, vec3]
  let a = P.looks[0], b = P.looks[P.looks.length - 1];
  for (let i = 0; i < P.looks.length - 1; i++) if (k >= P.looks[i][0] && k <= P.looks[i + 1][0]) { a = P.looks[i]; b = P.looks[i + 1]; break; }
  const s = THREE.MathUtils.smoothstep(k, a[0], b[0]);
  camera.lookAt(a[1].clone().lerp(b[1], s));
  if (P.onT) P.onT(k);
  if (P.t >= 1) { pathFlight = null; P.done && P.done(); }
}
function hideForInterior(u, on) {
  for (const uu of UNITS) if (uu.floor === u.floor) { const r = CH.unitRooms.get(uu.plot); if (r) r.visible = !on; }
  const cur = CH.group.getObjectByName('curtains'); if (cur) cur.visible = !on;
  plates.walls.forEach((w, i) => w.visible = on && i === u.floor);
  plates.plates.forEach(p => p.visible = false);
  furniture.groups.forEach((g, i) => g.visible = on && i === u.floor);
}
function stepInside(plot) {
  if (filmOn) endFilm(true);
  const u = unitByPlot.get(plot); if (!u) return;
  dropOverlays();
  S.plot = plot; setCut(999); CUT.constant = 999; clearUnitTags();
  if (apt) scene.remove(apt.group);
  apt = getApartment(u); scene.add(apt.group);
  hideForInterior(u, true);
  apt.group.userData.lights.slice(0, aptLights.length).forEach((L, i) => { aptLights[i].position.copy(L.pos); aptLights[i].distance = L.d; aptLights[i].userData.I = L.I; });
  // reflections from inside the apartment itself, lit as the interior (not the even outdoor fill)
  setInteriorLighting(true);
  const gWas = CH.meshes.glass.visible; CH.meshes.glass.visible = false;
  aptLights.forEach(l => l.intensity = (l.userData.I || 0) * lampScale());
  aptCube.position.copy(apt.spawn); aptCube.update(renderer, scene);
  CH.meshes.glass.visible = gWas;
  if (aptEnv) aptEnv.dispose(); aptEnv = pmrem.fromCubemap(aptCubeRT.texture);
  // the route: from wherever we are, round to the window, through the glass and into the room
  const w = apt.entry, n = w.normal.clone().setY(0).normalize(), side = new THREE.Vector3(-n.z, 0, n.x);
  const lateral = w.w > 1.2 ? w.w * 0.24 : 0;              // miss the central mullion of a pair of casements
  const eyeY = apt.spawn.y;
  const outside = w.pos.clone().addScaledVector(n, 6.5).addScaledVector(side, lateral); outside.y = eyeY + 0.25;
  const above = outside.clone().addScaledVector(n, 2.5); above.y = Math.max(eyeY + 4, Math.min(camera.position.y, eyeY + 14));
  const atGlass = w.pos.clone().addScaledVector(n, 0.8).addScaledVector(side, lateral); atGlass.y = eyeY;
  const inner = w.pos.clone().addScaledVector(n, -(0.4 + 0.45)).addScaledVector(side, lateral * 0.6); inner.y = eyeY;
  const roomLook = apt.chips[0] ? apt.chips[0].look.clone() : apt.spawn.clone().addScaledVector(n, -4);
  const into = apt.spawn.clone().addScaledVector(n, -4); into.y = eyeY - 0.15;
  const winC = w.pos.clone(); winC.y = eyeY - 0.1;
  const pts = [camera.position.clone()];
  if (camera.position.distanceTo(above) > 3) pts.push(above);
  pts.push(outside, atGlass, inner, apt.spawn.clone());
  S.mode = 'entering'; S.inside = true;
  $('#panel').classList.add('hide'); $('#ui').style.visibility = 'hidden'; $('#labels').style.visibility = 'hidden';
  const P = flyPath(pts, [[0, controls.target.clone()], [0.42, winC], [0.78, winC.clone().addScaledVector(n, -2)], [1, into]], reduceMotion || window.__fastFlights ? 0.01 : 4.2, () => openWalk(u));
  P.onT = (k) => {
    if (k > 0.62 && CH.meshes.glass.visible) { setInteriorLighting(true); CH.meshes.glass.visible = false; if (CH.meshes.slate) CH.meshes.slate.visible = false;   /* the pitched roofs would cut through the top-floor ceilings */ windUniforms.uNear.value = 1.2; setInteriorEnv(aptEnv.texture); }
    renderer.toneMappingExposure = baseExposure * (1 + 0.45 * THREE.MathUtils.smoothstep(k, 0.6, 0.95));
    camera.near = k > 0.5 ? 0.05 : 0.25; camera.fov = THREE.MathUtils.lerp(baseFov(), 90, THREE.MathUtils.smoothstep(k, 0.55, 1)); camera.updateProjectionMatrix();
  };
  setHash('inside-' + plot);
}
const lampScale = () => tod === 'dusk' ? 1.6 : tod === 'golden' ? 1.2 : 0.9;
function openWalk(u) {
  S.mode = 'walk';
  walker.start(apt, apt.spawn, apt.chips[0] ? apt.chips[0].look : apt.spawn.clone().add(new THREE.Vector3(0, 0, 1)));
  walker.onRoom = (r) => { const c = apt.chips.find(c => c.room === r); if (c) { $('#in-title').textContent = c.name; document.querySelectorAll('#in-rooms [data-i]').forEach(b => b.setAttribute('aria-pressed', apt.chips[+b.dataset.i].room === r)); } };
  $('#in-kicker').textContent = `Plot ${u.plot} · ${FLOORS[u.floor].name} · ${u.beds} bed · ${u.sqft} sq ft`;
  $('#in-title').textContent = apt.chips[0] ? apt.chips[0].name : 'Inside';
  $('#in-text').textContent = 'Drag to look around. Click the floor to walk there, or tap a room below.';
  $('#in-enquire').href = waLink(u, u.status === 'Available');
  $('#in-enquire').lastChild.textContent = u.status === 'Available' ? 'Reserve on WhatsApp' : 'Register interest';
  $('#in-rooms').innerHTML = apt.chips.map((c, i) => `<button class="chip" data-i="${i}" aria-pressed="${i === 0}">${c.name}</button>`).join('') + `<button class="chip" data-cgi="1">CGI images</button>`;
  $('#inside').classList.add('on', 'walk'); $('#inside').setAttribute('aria-hidden', 'false');
}
$('#in-rooms').addEventListener('click', (e) => {
  const b = e.target.closest('[data-i],[data-cgi]'); if (!b) return;
  if (b.dataset.cgi) { const k = GALLERY.findIndex(g => g[0].startsWith('int_')); openGallery(Math.max(0, k)); return; }
  if (S.mode !== 'walk') return;
  const c = apt.chips[+b.dataset.i]; const fade = $('#fade'); fade.classList.add('on');
  setTimeout(() => { walker.path = null; walker.pos.x = c.pos.x; walker.pos.z = c.pos.z; walker.lookAt(c.look); walker.yaw = walker.tyaw; walker.pitch = walker.tpitch; walker.update(0.016); fade.classList.remove('on'); }, 280);
});
function restoreFromInterior() {
  const u = unitByPlot.get(S.plot);
  walker.stop(); pathFlight = null; setInteriorLighting(false);
  if (apt) { scene.remove(apt.group); }
  aptLights.forEach(l => { l.intensity = 0; l.position.set(0, -50, 0); });
  setInteriorEnv(null);
  CH.meshes.glass.visible = true; if (CH.meshes.slate) CH.meshes.slate.visible = true; windUniforms.uNear.value = 9;
  if (u) hideForInterior(u, false);
  camera.fov = baseFov(); camera.near = 0.25; camera.updateProjectionMatrix();
  renderer.toneMappingExposure = baseExposure;
  $('#inside').classList.remove('on', 'walk'); $('#inside').setAttribute('aria-hidden', 'true');
  $('#ui').style.visibility = ''; $('#labels').style.visibility = ''; $('#panel').classList.remove('hide');
  S.inside = false;
}
function closeInterior() {
  if (S.mode !== 'walk' && S.mode !== 'entering') { restoreFromInterior(); return; }
  const u = unitByPlot.get(S.plot), w = apt.entry, n = w.normal.clone().setY(0).normalize();
  walker.stop();
  // blink back to the window, then glide out through it
  const fade = $('#fade'); fade.classList.add('on');
  setTimeout(() => {
    const eyeY = apt.spawn.y;
    const inner = w.pos.clone().addScaledVector(n, -1.4); inner.y = eyeY;
    camera.position.copy(inner); camera.lookAt(w.pos.clone().setY(eyeY));
    fade.classList.remove('on');
    $('#inside').classList.remove('on', 'walk');
    const out = w.pos.clone().addScaledVector(n, 7); out.y = eyeY + 1.5;
    const v = unitView(u);
    S.mode = 'leaving';
    const P = flyPath([inner, w.pos.clone().addScaledVector(n, 0.6).setY(eyeY), out, v.pos.clone()], [[0, w.pos.clone().addScaledVector(n, 3).setY(eyeY)], [0.5, w.pos.clone().addScaledVector(n, 10).setY(eyeY - 1)], [1, v.tgt.clone()]], window.__fastFlights ? 0.01 : 2.6, () => {
      restoreFromInterior(); S.mode = 'unit'; S.floor = null; toUnit(u.plot, false);
      camera.position.copy(v.pos); controls.target.copy(v.tgt); controls.enabled = true; camera.lookAt(v.tgt);
    });
    P.onT = (k) => { if (k > 0.25 && !CH.meshes.glass.visible) { CH.meshes.glass.visible = true; if (CH.meshes.slate) CH.meshes.slate.visible = true; windUniforms.uNear.value = 9; setInteriorEnv(null); } renderer.toneMappingExposure = baseExposure * (1 + 0.45 * (1 - THREE.MathUtils.smoothstep(k, 0.05, 0.4))); camera.fov = THREE.MathUtils.lerp(78, baseFov(), THREE.MathUtils.smoothstep(k, 0.1, 0.8)); camera.updateProjectionMatrix(); };
  }, 260);
}

async function showRoom(i, first = false) {
  const r = S.rooms[i]; S.roomIdx = i;
  const u = unitByPlot.get(S.plot);
  document.querySelectorAll('#in-rooms button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  if (!first) { interior.mat.uniforms.uFade.value = 0; await fadeTo(1, 0.25); }
  await interior.show(r.img, { big: innerWidth * DPR > 2200 });
  $('#in-title').textContent = i === 0 ? `Typical ${u.beds === 2 ? 'two' : 'one'}-bedroom ${r.title.toLowerCase()}` : r.title;
  $('#in-text').textContent = r.caption + (i === 0 ? `. ${u.sqft} sq ft (${sqm(u.sqft)} m²)${isSold(u) ? '' : ', ' + fmtGBP(u.price)}.` : '.');
  interior.mat.uniforms.uFade.value = 1; await fadeTo(0, 0.45);
}
function fadeTo(v, dur) { return new Promise(res => { const a = interior.mat.uniforms.uFade.value; const t0 = performance.now(); const tick = () => { const k = Math.min(1, (performance.now() - t0) / (dur * 1000)); interior.mat.uniforms.uFade.value = a + (v - a) * k; k < 1 ? requestAnimationFrame(tick) : res(); }; tick(); }); }
// see the view from the window, in the real 3D context
const look = { yaw: 0, pitch: 0, ty: 0, tp: 0, base: new THREE.Vector3(), dir: new THREE.Vector3() };
function viewDirs(u) {
  // one view per distinct window orientation of the apartment
  const ws = CH.windows.filter(w => w.plot === u.plot), seen = new Map();
  for (const w of ws) { const k = Math.round(Math.atan2(w.normal.x, w.normal.z) / (Math.PI / 4)); if (!seen.has(k)) seen.set(k, []); seen.get(k).push(w); }
  // The Print House: read the window's face off the plan (n is the plan normal: -v the St Joseph's side, -u Fletcher Street)
  const hint = IS_OSL ? (n, w) => { const [nu, nv] = w.n; return nv > 0.5 ? 'across Syddall Street to the terraces opposite' : nu > 0.5 ? 'over Oldham Street towards Market Street and the Town Hall' : nu < -0.5 ? 'down into the residents’ garden' : 'over the courtyard and the gardens'; }
    : IS_UBL ? (n, w) => { const [pu, pv] = w.n; return pv > 0.5 ? (u.floor === 0 ? 'into the bright planted garden courtyard, with the garden above' : 'over the residents\u2019 garden to High Street') : pu < -0.5 || (pv > 0.2 && pu < -0.2) ? 'across St Petersgate to the Egerton Arms and the Underbanks' : pu > 0.5 ? 'over the courtyard beside the extension' : 'over the rooftops of the town'; }
    : IS_PH ? (n, w) => { const [pu, pv] = w.n; return pv < -0.5 ? 'to St Joseph\u2019s Church and the primary school' : pu < -0.5 ? 'along Fletcher Street, over the hedge and cobbled wall' : pu > 0.5 && w.id && w.id[0] === 'S' ? 'out of the quiet end of the block, towards St Joseph\u2019s' : 'over the residents\u2019 garden'; }
    : (n) => n.x < -0.7 ? 'across Harvey Street to St Mary\u2019s Gate, with St Mary\u2019s tower above the rooftops' : n.z < -0.7 ? 'across Churchgate to the play park and the big trees' : 'over the residents\u2019 courtyard garden';
  const out = [...seen.values()].map(list => { const w = list[Math.floor(list.length / 2)]; return { w, label: compassWord(w.normal).replace(/^./, c => c.toUpperCase()), hint: hint(w.normal, w) }; });
  // the corner apartments' end window: the view straight down Churchgate to St Mary's and the Market Hall (Charlie's selling point)
  if (!PLANF && (u.type === '2A' || u.type === '1D') && PLACES.tower) {
    const end = ws.filter(w => w.normal.x < -0.7).sort((a, b) => a.pos.z - b.pos.z)[0];
    if (end) out.unshift({ w: end, label: 'Down Churchgate', hint: 'straight down Churchgate to St Mary\u2019s Church and the Market Hall', target: new THREE.Vector3(...PLACES.tower) });
  }
  // The Print House top floor: the view out over the town to the 1840 viaduct (Charlie's pick, plot 37)
  if (IS_PH && u.floor === FLOORS.length - 1) {
    const V = new THREE.Vector3(-715, 11, 435), best = ws.slice().sort((a, b) => b.normal.dot(V.clone().sub(b.pos).setY(0).normalize()) - a.normal.dot(V.clone().sub(a.pos).setY(0).normalize()))[0];
    if (best) out.unshift({ w: best, label: 'Towards the viaduct', hint: 'over the rooftops of the town centre to the 1840 viaduct', target: V });
  }
  return out;
}
function seeView(plot, idx = 0, wo = null) {
  if (filmOn) endFilm(true);
  if (S.inside) dropOverlays();
  const u = unitByPlot.get(plot); const dirs = viewDirs(u);
  if (wo) { const j = dirs.findIndex(d => d.w === wo); if (j >= 0) { idx = j; wo = null; } else { const a = Math.atan2(wo.normal.x, wo.normal.z); const k = dirs.findIndex(d => !d.target && Math.abs(Math.atan2(d.w.normal.x, d.w.normal.z) - a) < 0.4); idx = k >= 0 ? k : 0; } }
  const w = wo || (dirs[idx] || {}).w || primaryWindow(u); if (!w) return;
  $('#vw-dirs').innerHTML = dirs.length > 1 ? dirs.map((d, i) => `<button class="chip" data-i="${i}" aria-pressed="${i === idx}">${d.label}</button>`).join('') : '';
  $('#vw-dirs').onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) seeView(plot, +b.dataset.i); };
  // remember where the camera was, so 'Back to the apartment' returns there and not to a close-up of the cut floor
  // (Charlie, 19 Nov: back from Plot 16's window it landed right down in the flat, washed out and slow)
  if (S.mode !== 'view') viewPrev = flight && flight.pos ? { pos: flight.pos.clone(), tgt: flight.target.clone() } : { pos: camera.position.clone(), tgt: controls.target.clone() };
  S.plot = plot; setCut(999); CUT.constant = 999; showPlates(null); clearUnitTags();
  if (clayOn) { clayForView = true; setClay(false); }   // the view from a window always shows the real street
  S.mode = 'view'; controls.enabled = false;
  const eye = w.pos.clone().addScaledVector(w.normal, w.roof ? 0.85 : 0.3); eye.y = IS_OSL ? w.pos.y + 0.15 : IS_UBL ? SY() + u.level + 1.5 : SY() + u.floor * FH + (w.roof ? 2.4 : 1.5);   // at the glass, so nothing blocks the view
  // a roof window (the Print House's top floor): the eye sits just outside the slate slope at the rooflight, not inside the roof
  // (Charlie, 18 Nov: the view from Plot 37's window was black)
  look.base.copy(eye); look.dir.copy(w.normal); look.yaw = look.ty = 0; look.pitch = look.tp = -0.04;
  const D = wo ? null : dirs[idx];
  if (D && D.target) { look.dir.copy(D.target).sub(eye).setY(0).normalize(); look.pitch = look.tp = -0.12; }   // looking down the street from the top floor
  CH.meshes.glass.visible = false;
  const cur = CH.group.getObjectByName('curtains'); if (cur) cur.visible = false;
  windUniforms.uNear.value = 1.2;
  camera.fov = 58; camera.near = 0.05; camera.updateProjectionMatrix();
  renderer.toneMappingExposure = PRESETS[tod].exp * 1.05;   // eyes adjust looking out of a window
  const tgt = eye.clone().add(look.dir);
  flight = null; camera.position.copy(eye); camera.lookAt(tgt); controls.target.copy(tgt);
  const facing = compassWord(w.normal);
  $('#vw-kicker').textContent = `Plot ${u.plot} · ${FLOORS[u.floor].name} · facing ${facing}`;
  $('#vw-title').textContent = 'The view from your window';
  $('#vw-text').textContent = dirs[idx] ? (dirs[idx].target ? `From the end window, looking ${dirs[idx].hint}.` : `Looking ${compassWord(w.normal)}, ${dirs[idx].hint}.`) : u.view + '.';
  $('#vw-360').hidden = VIEW_RET.spot < 0; $('#vw-back').hidden = VIEW_RET.spot >= 0;
  $('#viewui').classList.add('on'); $('#viewui').setAttribute('aria-hidden', 'false');
  $('#panel').classList.add('hide'); $('#ui').style.visibility = 'hidden';
  S.view = true; setHash('view-' + plot);
}
let viewPrev = null;
function closeView(quiet = false) {
  if (quiet === 'leave') VIEW_RET.spot = -1;
  if (quiet !== true && VIEW_RET.spot >= 0) return backTo360();   // opened from a photoreal 360: every way out goes back to it
  $('#viewui').classList.remove('on'); $('#viewui').setAttribute('aria-hidden', 'true');
  $('#ui').style.visibility = ''; $('#labels').style.visibility = ''; $('#panel').classList.remove('hide');
  CH.meshes.glass.visible = true; if (CH.meshes.slate) CH.meshes.slate.visible = true;
  CH.unitRooms.forEach(r => r.visible = true);
  { const cur = CH.group.getObjectByName('curtains'); if (cur) cur.visible = true; }
  windUniforms.uNear.value = 9;
  camera.fov = baseFov(); camera.near = 0.25; camera.updateProjectionMatrix();
  renderer.toneMappingExposure = PRESETS[tod].exp;
  S.view = false; const u = unitByPlot.get(S.plot); S.floor = null;
  if (clayForView) { clayForView = false; setClay(true); }
  if (quiet === true) return;
  toUnit(u.plot, false);
  const v = unitView(u), back = viewPrev && viewPrev.pos.distanceTo(viewPrev.tgt) > 12 ? viewPrev : v; viewPrev = null;
  camera.position.copy(back.pos); controls.target.copy(back.tgt); controls.enabled = true;
}
function compassWord(n) {
  // model -> geographic bearing (true north from the OpenStreetMap fit: north = (-0.576, -0.818))
  const N = IS_OSL ? new THREE.Vector2(0, -1) : new THREE.Vector2(-0.576, -0.818), E = IS_OSL ? new THREE.Vector2(1, 0) : new THREE.Vector2(0.818, -0.576);   // Hyde's model is laid out east / south
  const v = new THREE.Vector2(n.x, n.z);
  const b = (Math.atan2(v.dot(E), v.dot(N)) * 180 / Math.PI + 360) % 360;
  return ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][Math.round(b / 45) % 8];
}

// ------------------------------------------------------------------ panel
const waLink = (u, reserve = false) => `https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(u ? (reserve ? `Hi Charlie, I'd like to reserve Plot ${u.plot} at ${SITE.name} (${u.beds} bed, ${FLOORS[u.floor].name.toLowerCase()}${isSold(u) ? '' : ', ' + fmtGBP(u.price)}). What are the next steps?` : `Hi Charlie, I'm interested in Plot ${u.plot} at ${SITE.name} (${u.beds} bed, ${FLOORS[u.floor].name.toLowerCase()}${isSold(u) ? '' : ', ' + fmtGBP(u.price)}). Can you tell me more?`) : `Hi Charlie, I'd like to know more about ${SITE.name}.`)}`;
const waIcon = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15l-1.3 4.8 4.9-1.3A10 10 0 1 0 12 2Zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .3-3.4-.7-2.9-1.2-4.7-4.1-4.8-4.3-.1-.2-1.2-1.6-1.2-3s.7-2.1 1-2.4c.3-.3.6-.3.8-.3h.6c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.3.5-.4.5c-.2.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.7-.1l2 .9c.3.1.5.2.5.3.1.2.1.7-.1 1.3Z"/></svg>';
const chev = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M15 6l-6 6 6 6"/></svg>';
const floorUnits = (f) => UNITS.filter(u => u.floor === f);
const hm = (t) => `${String(Math.floor(t)).padStart(2, '0')}:${String(Math.round((t % 1) * 60)).padStart(2, '0')}`;
const hrs = (h) => { const w = Math.floor(h), f = h - w; return (w ? w : '') + (f >= 0.7 ? '¾' : f >= 0.45 ? '½' : f >= 0.2 ? '¼' : '') || '0'; };
function sunLine(u) {
  const s = SUN[u.plot]; if (!s || s[0] < 1) return '';
  const when = s[4] > s[5] * 1.6 ? 'mostly mornings' : s[5] > s[4] * 1.6 ? 'mostly afternoons and evenings' : 'morning and evening';
  return `<div class="sun"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></svg><span><b>About ${hrs(s[0])} hours of direct sun</b> on midsummer’s day, ${when} (${hm(s[1])}–${hm(s[2] + 0.25)}). Spring and autumn: about ${hrs(s[3])} hours.<i>Estimated from the 3D model.</i></span></div>`;
}
const floorWord = (f) => IS_PH || HAS_LV ? FLOORS[f].short : f === 0 ? 'G' : String(f);

let sheetMin = true;
function renderBack() {
  const b = $('#backbtn'); if (!b) return;
  const on = S.mode === 'floor' || S.mode === 'unit' || S.area;
  b.hidden = !on || filmOn;
  if (on) {   // sit just under the logo and address, whatever the edition's logo height
    const br = $('.brand'), ui = $('#ui');
    if (br && ui) { const r = br.getBoundingClientRect(), u0 = ui.getBoundingClientRect(); if (r.height > 10) b.style.top = Math.round(r.bottom - u0.top + 14) + 'px'; }
  }
  $('#views').hidden = !(S.mode === 'explore' || S.mode === 'intro') || filmOn || S.area;
  if (S.area) $('#backlbl').textContent = START_AREA ? 'Explore Charter House' : 'Back to ' + SITE.name;
  if (S.mode === 'floor') $('#backlbl').textContent = 'Back to all floors';
  if (S.mode === 'unit') { const u = unitByPlot.get(S.plot); $('#backlbl').textContent = `Back to level ${floorWord(u.floor)}`; }
}
const NO_INSIDE = false;   // Step inside back on (31 Oct, Charlie); demo meeting had it off (interiors, panoramas and code all kept; set false to bring it back)
const FLOOR_PHOTO = {};
const FP_PRE = IS_SPG ? 'floors/spg_floor' : IS_UBL ? 'floors/ubl_floor' : IS_OSL ? 'floors/osl_floor' : IS_PH ? 'floors/ph_floor' : 'floors/floor';
for (let f = 0; f < FLOORS.length; f++) fetch(BASE + FP_PRE + f + '.jpg', { method: 'HEAD', cache: 'no-store' }).then(r => { if (r.ok) { FLOOR_PHOTO[f] = BASE + FP_PRE + f + '.jpg?v=' + (r.headers.get('last-modified') || '').replace(/\W/g, ''); if (S.mode === 'floor' && S.floor === f) renderPanel(); } }).catch(() => {});
function openPhoto(f) {
  let d = $('#photobox');
  if (!d) {
    d = document.createElement('div'); d.id = 'photobox'; d.setAttribute('role', 'dialog');
    d.innerHTML = '<div class="pb-top"><img src="' + BASE + (IS_OSL ? 'brand_osl.png" alt="Oldham Street Lofts">' : IS_PH ? 'brand_printhouse.png" alt="The Print House">' : 'brand_charterhouse.png" alt="Charter House">') + '<span class="pb-cap"></span><button class="pb-close" aria-label="Close">×</button></div><div class="pb-stage"><img class="pb-img" alt=""></div><div class="pb-hint">Scroll or pinch to zoom · drag to look round</div>';
    document.body.appendChild(d);
    const st = d.querySelector('.pb-stage'), im = d.querySelector('.pb-img'); let z = 1, tx = 0, ty = 0, drag = null;
    const apply = () => { im.style.transform = `translate(${tx}px, ${ty}px) scale(${z})`; };
    d.reset = () => { z = 1; tx = ty = 0; apply(); };
    st.addEventListener('wheel', (e) => { e.preventDefault(); const r = st.getBoundingClientRect(), cx = e.clientX - r.left - r.width / 2 - tx, cy = e.clientY - r.top - r.height / 2 - ty; const nz = Math.min(5, Math.max(1, z * (e.deltaY < 0 ? 1.18 : 1 / 1.18))); tx -= cx * (nz / z - 1); ty -= cy * (nz / z - 1); z = nz; if (z === 1) tx = ty = 0; apply(); }, { passive: false });
    st.addEventListener('pointerdown', (e) => { drag = { x: e.clientX - tx, y: e.clientY - ty }; st.setPointerCapture(e.pointerId); });
    st.addEventListener('pointermove', (e) => { if (drag && z > 1) { tx = e.clientX - drag.x; ty = e.clientY - drag.y; apply(); } });
    st.addEventListener('pointerup', () => { drag = null; });
    st.addEventListener('dblclick', (e) => { if (z > 1) d.reset(); else { z = 2.5; apply(); } });
    d.querySelector('.pb-close').onclick = () => d.classList.remove('on');
    addEventListener('keydown', (e) => { if (e.key === 'Escape') d.classList.remove('on'); });
  }
  d.querySelector('.pb-img').src = FLOOR_PHOTO[f]; d.querySelector('.pb-cap').textContent = `${FLOORS[f].name} · photoreal cut-away`; d.reset(); d.classList.add('on');
}
let UDET = '';
function openDetails() {
  let d = $('#udet'); if (!d) { d = document.createElement('div'); d.id = 'udet'; d.setAttribute('role', 'dialog'); document.body.appendChild(d); d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('.uclose')) d.classList.remove('on'); else { const b = e.target.closest('[data-plot]'); if (b) { d.classList.remove('on'); toUnit(+b.dataset.plot); } } }); }
  d.innerHTML = `<div class="ubox"><button class="uclose" aria-label="Close">×</button>${UDET}</div>`; d.classList.add('on');
}
function chrome2() {
  let t = $('#ptoggle');
  if (!t) {
    t = document.createElement('button'); t.id = 'ptoggle'; t.setAttribute('aria-label', 'Hide or show the panel');
    t.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m9 6 6 6-6 6"/></svg>';
    t.onclick = () => { $('#panel').classList.toggle('hide'); applyViewOffset(); };
    document.body.appendChild(t);
    const f = document.createElement('div'); f.id = 'floorsw';
    f.innerHTML = '<button data-d="1" aria-label="Floor up"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m6 15 6-6 6 6"/></svg></button><span></span><button data-d="-1" aria-label="Floor down"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m6 9 6 6 6-6"/></svg></button>';
    f.onclick = (e) => { const b = e.target.closest('[data-d]'); if (!b || S.floor == null) return; const n = Math.max(0, Math.min(FLOORS.length - 1, S.floor + +b.dataset.d)); if (n !== S.floor) toFloor(n); };
    document.body.appendChild(f);
  }
  const ok = (S.mode === 'explore' || S.mode === 'floor' || S.mode === 'unit') && !S.area && innerWidth > 760;
  t.hidden = !ok; t.classList.toggle('out', $('#panel').classList.contains('hide'));
  const fo = (S.mode === 'floor' || S.mode === 'unit') && S.floor != null, np = $('#navpad');
  np.classList.toggle('nofl', !fo); np.classList.toggle('noun', S.mode !== 'unit');
  if (fo) { const lv = np.querySelector('.nlv'); const txt = floorWord(S.floor); if (lv.textContent !== txt) lv.textContent = txt; }
}
function renderPanel() {
  renderBack();
  const P = $('#panel');
  P.classList.toggle('min', innerWidth <= 760 && sheetMin);
  const allAv = avail(UNITS);
  const from = Math.min(...allAv.map(u => u.price));
  let html = '';
  if (S.mode === 'explore' || S.mode === 'intro') {
    const f = S.hoverFloor ?? (FLOORS.length - 1);
    const fu = floorUnits(f), fa = avail(fu);
    html = `<div class="pscroll">
      <div class="ph"><span class="label">${IS_UBL ? (allAv.length === 1 ? 'The last home' : `The last ${allAv.length} homes`) : IS_OSL ? 'Private preview' : IS_PH ? 'Phase three now selling' : 'Private pre-launch'} · ${UNITS.length - allAv.length} of ${UNITS.length} ${IS_UBL ? 'sold' : 'already secured'}</span><h1>Choose your floor</h1>
      <p>${IS_OSL ? 'Hover over a floor and its homes light up. Click it to open the floor up, then pick an apartment or a townhouse.' : 'Hover over a floor and its rooms light up. Click it to open the floor plan, then pick an apartment and step inside.'}</p></div>
      <div class="levelbig"><span class="lv">Level</span><span class="n num" id="lvn">${floorWord(f)}</span>
        <div class="meta"><span><b>${fa.length}</b> of ${fu.length} available</span>${fa.length ? `<span>from <b>${fmtGBP(Math.min(...fa.map(u => u.price)))}</b></span>` : ''}<span>${FLOORS[f].note || FLOORS[f].name}</span></div></div>
      <div class="floors" role="list">${FLOORS.map(F => F.id).reverse().map(k => {
        const us = floorUnits(k), a = avail(us);
        return `<button class="fbtn ${S.hoverFloor === k ? 'hover' : ''}" data-floor="${k}" role="listitem"><span class="k">${floorWord(k)}</span><span class="t"><span>${FLOORS[k].name}</span><span>${a.length} of ${us.length} available${a.length ? ' · from ' + fmtGBP(Math.min(...a.map(u => u.price))) : ''}</span></span><span class="dots">${us.map(u => `<i class="dot ${st(u).key}" title="Plot ${u.plot}: ${st(u).label}"></i>`).join('')}</span><span class="cnt">${a.length} left</span></button>`;
      }).join('')}</div>
      <div class="legend"><span><i class="dot"></i>Available</span><span><i class="dot reserved"></i>Reserved</span>${UNITS.some(u => st(u).key === 'legals') ? '<span><i class="dot legals"></i>Sale agreed</span>' : ''}</div>
    </div>
    <div class="pfoot"><span class="note">${IS_UBL ? (allAv.length === 1 ? 'One one-bedroom home left' : `${allAv.length} one-bedroom homes left`) : IS_OSL ? 'One bedroom apartments and townhouses' : 'One and two bedroom apartments'} from <b class="num" style="color:var(--ink)">${fmtGBP(from)}</b></span><a class="btn wa" href="${waLink()}" target="_blank" rel="noopener">${waIcon}WhatsApp Charlie</a></div>`;
  } else if (S.mode === 'floor') {
    const f = S.floor, fu = floorUnits(f), fa = avail(fu);
    html = `<div class="pscroll">
      <button class="back" data-act="explore">${chev}All floors</button>
      <div class="levelbig" style="border-top:0;padding-top:0"><span class="lv">Level</span><span class="n num">${floorWord(f)}</span>
        <div class="meta"><span>${FLOORS[f].name}${FLOORS[f].note ? ' · ' + FLOORS[f].note.toLowerCase() : ''}</span><span><b>${fa.length}</b> of ${fu.length} available</span></div></div>
      <p style="margin:0;color:var(--ink-2);font-size:13.5px">The floor is opened up to the real Ollier Smurthwaite plan. Click an apartment on the model or below.</p>
      ${FLOOR_PHOTO[f] ? `<button class="btn brass wide photo" data-act="photo" data-floor-photo="${f}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-8 8"/></svg>Photoreal view of this floor</button>` : ''}
      <div class="units">${fu.slice().sort((a, b) => a.plot - b.plot).map(u => unitRow(u)).join('')}</div>
      <div class="floors" style="grid-template-columns:repeat(${FLOORS.length},1fr)">${FLOORS.map(F => F.id).map(k => `<button class="fbtn" style="grid-template-columns:1fr;text-align:center;padding:8px" data-floor="${k}" ${k === f ? 'aria-current="true"' : ''}><span class="k">${floorWord(k)}</span></button>`).join('')}</div>
    </div>
    <div class="pfoot"><span class="note">Prices and availability live from Brik Studios</span></div>`;
  } else if (S.mode === 'unit') {
    const u = unitByPlot.get(S.plot), s = st(u);
    const R = rentFor(u, RK), rent = R.pcm;
    const yld = (rent * 12 / u.price * 100).toFixed(1);
    const scr = u.house && SITE.estateCharge ? SITE.estateCharge : SITE.serviceCharge, scw = u.house && SITE.estateCharge ? 'Estate charge' : 'Service charge';
    const scy = Math.round(u.sqft * scr), scm = Math.round(scy / 12);
    const canBuy = u.status === 'Available';
    const hasPano = SPOTS.some(x => x.pano && (x.plot === u.plot || x.type === u.type));
    html = `<div class="pscroll">
      <button class="back" data-act="floor" data-floor="${u.floor}">${chev}Level ${floorWord(u.floor)}</button>
      <div class="uhead"><div><span class="label">${FLOORS[u.floor].name} · ${u.beds} bedroom${u.beds > 1 ? 's' : ''}</span><h2>Plot ${u.plot}</h2></div><span class="status ${s.key}">${s.label}</span></div>
      <div class="acts uacts">
        ${NO_INSIDE ? '' : (!IS_PH && !IS_UBL && !IS_OSL && hasPano)   /* Charter House (2 Nov, Charlie): Step inside opens the photoreal rooms; the real-time walk-through is its own button */
          ? '<button class="btn brass wide" data-act="p360">Step inside · photoreal 360°</button>'
          : `<button class="btn brass wide" data-act="inside">${IS_PH || IS_UBL ? 'See the interiors' : 'Step inside'}</button>`}
        <button class="btn ${NO_INSIDE ? 'brass' : 'ghost'}${IS_OSL ? ' wide' : ''}" data-act="view">View from window</button>
        ${IS_OSL || IS_UBL ? '' : '<button class="btn ghost" data-act="door">Walk to the door</button>'}
        ${(!IS_PH && !IS_UBL && !IS_OSL && hasPano) ? (NO_INSIDE || ownPano(u.plot) >= 0 ? '' : '<button class="btn ghost wide" data-act="inside">Walk around in 3D</button>') : hasPano ? '<button class="btn ghost wide" data-act="p360">Photoreal 360° rooms</button>' : ''}
      </div>
      <div class="facts"><div><span class="label">Price</span><b class="num${isSold(u) ? ' soldtxt' : ''}">${priceTxt(u)}</b></div>${IS_UBL ? '' : `<div><span class="label">Rent</span><b class="num">${fmtGBP(rent)}<small> pcm</small></b></div>`}<div><span class="label">Size</span><b class="num">${u.sqft}<small> sq ft</small></b></div></div>
      <div class="acts uacts"><button class="btn ghost angle" data-act="angle" data-a="0" aria-pressed="${viewAlt === 0}">${IS_UBL ? 'Garden angle' : IS_OSL ? 'Street angle' : IS_PH ? 'Front angle' : 'Street-side angle'}</button><button class="btn ghost angle" data-act="angle" data-a="1" aria-pressed="${viewAlt === 1}">${IS_UBL ? 'St Petersgate angle' : IS_OSL ? 'Courtyard angle' : IS_PH ? 'Garden-side angle' : 'Other-side angle'}</button></div>
      <div class="acts uacts"><button class="btn ghost" data-act="plan">Floor plan</button><button class="btn ghost more" data-act="details">All details<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="16" height="16"><path d="M7 17 17 7M9 7h8v8"/></svg></button></div>
      <button class="morehint" data-act="details">Lease, service charge${IS_UBL ? '' : ', yield'} and floor plan <span>Open ›</span></button>
    </div>`;
    UDET = `<div class="uhead"><div><span class="label">${u.house ? 'Townhouse' : 'Apartment ' + u.apt} · type ${u.type}</span><h2>Plot ${u.plot}</h2><div class="sub">${FLOORS[u.floor].name} · ${u.beds} bedroom${u.beds > 1 ? 's' : ''} · ${u.sqft} sq ft (${sqm(u.sqft)} m²)</div></div><span class="status ${s.key}">${s.label}</span></div>
      <div class="price"><b class="num${isSold(u) ? ' soldtxt' : ''}">${priceTxt(u)}</b><span>${canBuy ? `£${SITE.reservation.toLocaleString('en-GB')} reserves it` : 'No longer available'}</span></div>
      <div class="money">
        ${IS_UBL ? '' : `<div class="rentbox"><span class="label">Forecast rent</span><b class="num">${fmtGBP(rent)}<small> pcm</small></b><span>${isSold(u) ? '' : yld + '% gross yield'}${R.why.length ? (isSold(u) ? '' : ' · ') + R.why.join(', ') : ''}</span></div>`}
        <div class="lease"><div><span class="label">${u.house ? 'Tenure' : 'Lease'}</span><b>${u.house ? 'Freehold' : SITE.lease}</b></div><div><span class="label">Ground rent</span><b>${u.house ? 'None' : SITE.groundRent}</b></div><div><span class="label">${scw}</span><b class="num">£${scr.toFixed(2)}/sq ft</b><small>about ${fmtGBP(scy)} a year</small></div><div><span class="label">Completion</span><b>${SITE.completion}</b></div></div>
      </div>
      <p class="aspect">${u.view}.</p>
      ${pitchHTML(u, canBuy)}
      <img class="planimg" src="${BASE}plans/${IS_UBL ? (u.plot === 1 || u.plot === 13 ? 'ubl_plot_' + u.plot : 'ubl_floor_' + u.floor) : IS_OSL ? 'osl_type_' + u.type.replace('+', 'plus') : IS_PH ? 'ph_type_' + u.type : 'unit' + u.plot}.jpg" alt="Floor plan of plot ${u.plot}">
      <div class="proof">${PROOFS.map(r => `<div><span>${r.k}</span><span>${r.v}</span></div>`).join('')}${canBuy ? `<div><span>Reserve</span><span>${RESERVE(SITE.reservation)}</span></div>` : ''}</div>
      <div class="kv">
        ${IS_UBL ? '' : `<div><span>Forecast rent (Brik estimate)</span><span class="num">${fmtGBP(rent)} pcm</span></div>
        <div><span>Gross yield at that rent</span><span class="num">${yld}%</span></div>`}
        <div><span>${scw} (estimate)</span><span class="num">about ${fmtGBP(scm)} a month</span></div>
        ${IS_PH ? `<div><span>Ceiling height</span><span class="num">${u.floor === 4 ? '2.7 m (the top floor only)' : '2.4 m'}</span></div>` : ''}
        <div><span>Notes</span><span>${u.note}</span></div>
      </div>
      <div class="contact"><span>Charlie Baxter, Co-founder and Sales Director</span><b>${SITE.phone}</b><b>${SITE.email}</b></div>`;
  }
  if (IS_PH && S.mode === 'unit' && unitByPlot.get(S.plot)) {
    // one simple card (Charlie, 7 Dec video: "simplify it... key stats... status... a button to go inside the 360"): the status, the
    // four numbers big, one brass button into the 360 (not for sold flats), the view and the plan; everything else under "All details"
    const u = unitByPlot.get(S.plot), s = st(u), R = rentFor(u, RK), sold = isSold(u) || u.status !== 'Available';
    const p360 = !sold && SPOTS.some(x => x.pano && (x.plot === u.plot || x.type === u.type));
    html = `<div class="pscroll">
      <button class="back" data-act="floor" data-floor="${u.floor}">${chev}${FLOORS[u.floor].name}</button>
      <div class="uhead"><div><span class="label">${FLOORS[u.floor].name} · type ${u.type}</span><h2>Apartment ${u.plot}</h2></div><span class="status ${s.key}">${s.label}</span></div>
      <div class="kstats">
        <div class="k1"><b class="num${sold ? ' soldtxt' : ''}">${priceTxt(u)}</b><span>Price</span></div>
        <div><b class="num">${u.beds}</b><span>Bedroom${u.beds > 1 ? 's' : ''}</span></div>
        <div><b class="num">${u.sqft}</b><span>sq ft · ${sqm(u.sqft)} m²</span></div>
        <div><b class="num">${fmtGBP(R.pcm)}</b><span>rent pcm${sold ? '' : ' · ' + (R.pcm * 12 / u.price * 100).toFixed(1) + '% yield'}</span></div>
        <div><b class="num${u.floor === 4 ? ' hi' : ''}">${u.floor === 4 ? '2.7' : '2.4'} m</b><span>ceiling height</span></div>
      </div>
      ${u.floor === 4 ? '<div class="kfeat"><b class="num">2.7 m</b><span><strong>ceilings</strong> · the top floor only, 2.4 m on the floors below</span></div>' : ''}
      <div class="acts uacts">
        ${p360 ? '<button class="btn brass wide" data-act="p360">Go inside · photoreal 360°</button>' : ''}
        <button class="btn ${p360 ? 'ghost' : 'brass'}" data-act="view">View from the window</button><button class="btn ghost" data-act="plan">Floor plan</button>
      </div>
      <button class="morehint" data-act="details">Lease, service charge and full details <span>Open ›</span></button>
    </div>`;
  }
  P.classList.toggle('compact', S.mode === 'unit');
  P.innerHTML = html;
  if (innerWidth <= 760) { const g = document.createElement('button'); g.id = 'grab'; g.setAttribute('aria-label', 'Expand or collapse the panel'); g.onclick = () => { sheetMin = !sheetMin; P.classList.toggle('min', sheetMin); applyViewOffset(); }; P.prepend(g); }
}
function pitchHTML(u, canBuy) {
  const p = pitch(u);
  if (!canBuy) {
    const alts = avail(UNITS).filter(a => a.beds === u.beds && a.plot !== u.plot).sort((a, b) => (PICKS[b.plot] ? 1 : 0) - (PICKS[a.plot] ? 1 : 0) || Math.abs(a.price - u.price) - Math.abs(b.price - u.price)).slice(0, 3);
    return `<div class="gone">This one’s gone. ${alts.length ? `The closest still available: ${alts.map(a => `<button data-plot="${a.plot}">Plot ${a.plot}</button>`).join(', ')}.` : 'Ask me about the next release.'}</div>`;
  }
  const sup = p.supply ? `<div class="supply"><div class="row">${Array.from({ length: p.supply.of }, (_, i) => `<i class="${i < p.supply.n ? 'on' : ''}"></i>`).join('')}</div><span>Only <b>${p.supply.n} of ${p.supply.of}</b> ${p.supply.label}</span></div>` : '';
  return `<div class="pitch">${p.badge ? `<em class="badge">${p.badge}</em>` : ''}<div class="who"><span class="avatar" aria-hidden="true">${CHARLIE.initials}</span><span><b>Charlie’s take</b>${CHARLIE.role}</span></div>
    <q>${p.head}</q><ul>${p.points.map(t => `<li>${t}</li>`).join('')}</ul>${sup}</div>`;
}
function unitRow(u) {
  const s = st(u);
  return `<button class="urow ${s.key} ${S.hoverPlot === u.plot ? 'hover' : ''}" data-plot="${u.plot}" ${S.plot === u.plot ? 'aria-current="true"' : ''}>
    <span class="pl num">${u.plot}${PICKS[u.plot] ? '<span class="pick">Pick</span>' : ''}<small>${u.apt}</small></span>
    <span class="d"><span>${u.beds} bed · ${u.sqft} sq ft</span><span>${u.note}</span></span>
    <span class="pr">${isSold(u) ? '' : `<span class="num">${fmtGBP(u.price)}</span>${IS_UBL ? '' : `<small class="rentl">${fmtGBP(rentFor(u, RK).pcm)} pcm</small>`}`}<span class="status ${s.key}" style="margin-top:6px">${s.label}</span></span></button>`;
}
$('#panel').addEventListener('click', (e) => {
  const b = e.target.closest('[data-floor],[data-plot],[data-act]'); if (!b) return;
  if (b.dataset.act === 'details') return openDetails();
  if (b.dataset.act === 'photo') return openPhoto(+b.dataset.floorPhoto);
  if (b.dataset.act === 'angle') { viewAlt = +b.dataset.a; const v = unitView(unitByPlot.get(S.plot)); flyTo(v.pos, v.tgt, 1.1); document.querySelectorAll('#panel [data-act=angle]').forEach(x => x.setAttribute('aria-pressed', x.dataset.a === b.dataset.a)); return; }
  if (b.dataset.act === 'explore') return toExplore();
  if (b.dataset.act === 'floor') return toFloor(+b.dataset.floor);
  if (b.dataset.act === 'door') return walkToDoor(S.plot);
  if (b.dataset.act === 'walk3d') return stepInside(S.plot);
  if ((b.dataset.act === 'p360' || (b.dataset.act === 'inside' && !PLANF)) && openOwnPano(S.plot)) return;
  if (b.dataset.act === 'p360') { const u = unitByPlot.get(S.plot); let i = SPOTS.findIndex(x => x.pano && x.plot === u.plot); if (i < 0) i = SPOTS.findIndex(x => x.pano && x.type === u.type); if (i >= 0) { T.door = S.plot; goSpot(i); $('#t-backlbl').textContent = backLevel(S.plot); } return; }
  if (b.dataset.act === 'inside' && !PLANF) { const u = unitByPlot.get(S.plot); let i = SPOTS.findIndex(x => x.pano && x.plot === u.plot); if (i < 0) i = SPOTS.findIndex(x => x.pano && x.type === u.type); if (i >= 0) { T.door = S.plot; goSpot(i); $('#t-backlbl').textContent = backLevel(S.plot); return; } }
  if (b.dataset.act === 'inside') return PLANF ? openGallery(Math.max(0, GALLERY.findIndex(g => g[0] === (IS_UBL ? (S.plot === 13 ? 'ubl_loft' : 'ubl_living') : phCGI(S.plot))))) : stepInside(S.plot);
  if (b.dataset.act === 'view') return seeView(S.plot);
  if (b.dataset.act === 'plan') { showPlan('card'); $('#zoomplan').classList.add('on'); return; }
  if (b.dataset.plot) return toUnit(+b.dataset.plot);
  if (b.dataset.floor) return toFloor(+b.dataset.floor);
});
$('#panel').addEventListener('pointerover', (e) => {
  const b = e.target.closest('[data-floor],[data-plot]'); if (!b) return;
  if (b.dataset.plot && S.mode === 'floor') { S.hoverPlot = +b.dataset.plot; }
  else if (b.dataset.floor && S.mode === 'explore') { setHoverFloor(+b.dataset.floor); }
});
$('#panel').addEventListener('pointerleave', () => { if (S.mode === 'explore') setHoverFloor(null); S.hoverPlot = null; });
function showPlan(k) {
  const pu = unitByPlot.get(S.plot);
  $('#zp-img').src = IS_UBL ? (k === 'card' && (pu.plot === 1 || pu.plot === 13) ? `${BASE}plans/ubl_plot_${pu.plot}.jpg` : `${BASE}plans/ubl_floor_${pu.floor}.jpg`) : IS_OSL ? (k === 'card' ? `${BASE}plans/osl_type_${pu.type.replace('+', 'plus')}.jpg` : `${BASE}plans/osl_floor_${pu.floor}.jpg`) : IS_PH ? (k === 'card' ? `${BASE}plans/ph_type_${pu.type}.jpg` : `${BASE}plans/ph_floor_${pu.floor}.jpg`) : k === 'card' ? `${BASE}plans/unit${S.plot}.jpg` : `${BASE}plans/plot${S.plot}.png`;
  document.querySelectorAll('[data-zp]').forEach(b => b.dataset.zp !== 'close' && b.setAttribute('aria-pressed', b.dataset.zp === k));
}
$('#zoomplan').onclick = (e) => { const b = e.target.closest('[data-zp]'); if (b && b.dataset.zp !== 'close') { showPlan(b.dataset.zp); return; } $('#zoomplan').classList.remove('on'); };

// a floor lights up once the pointer has rested on it for a moment, and goes out a moment after the pointer leaves the building:
// switching on every 60 ms check made the floor glow and the flat numbers flash on and off as the pointer or the turning view
// crossed the floor lines (Charlie, 1 Dec, Print House: "these floors still splashing... as you move around the floors like jitter and flash")
let hovCand = null, hovSince = 0;
function stableHover(f) {
  const now = performance.now();
  if (f !== hovCand) { hovCand = f; hovSince = now; }
  const wait = f == null ? 350 : S.hoverFloor == null ? 90 : 170;
  if (f !== S.hoverFloor && now - hovSince >= wait) setHoverFloor(f);
}
function setHoverFloor(f) {
  if (S.hoverFloor === f) return;
  S.hoverFloor = f;
  if (S.mode !== 'explore') return;
  const n = $('#lvn');
  if (n) {
    // update just the big number and the hovered row (no full re-render while hovering)
    renderPanel();
  }
}

// ------------------------------------------------------------------ hover glow: the floor lights up like a lantern band
const floorGlow = []; const unitGlow = [];
function buildFloorGlow() {
  const out = PLANF ? CH.outlinePlan.map(([u, v]) => [u, -v]) : [[0, 0], [10.9, 0], [10.9, -0.34], [22.61, -0.34], [22.61, 11.03], [11.7, 11.03], [11.7, 21.27], [0.34, 21.27], [0.34, 9.2], [0, 9.2]];
  let area = 0; for (let i = 0; i < out.length; i++) { const a = out[i], b = out[(i + 1) % out.length]; area += a[0] * b[1] - b[0] * a[1]; }
  const o = 0.16;
  const offBy = (sg) => out.map((p, i) => {
    const a = out[(i - 1 + out.length) % out.length], b = out[(i + 1) % out.length];
    const n1 = [(p[1] - a[1]), -(p[0] - a[0])], n2 = [(b[1] - p[1]), -(b[0] - p[0])];
    const l1 = Math.hypot(...n1), l2 = Math.hypot(...n2);
    return [p[0] + sg * o * (n1[0] / l1 + n2[0] / l2), p[1] + sg * o * (n1[1] / l1 + n2[1] / l2)];
  });
  const polyArea = (P) => { let A = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; } return Math.abs(A); };
  const oa = offBy(1), ob = offBy(-1), off = polyArea(oa) > polyArea(ob) ? oa : ob;   // the larger one is outside
  const shape = new THREE.Shape(off.map(([x, z]) => new THREE.Vector2(x, -z)));
  for (let f = 0; f < FLOORS.length; f++) {
    const h = FH - 0.16;
    const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, LV(f) + 0.08, 0);
    const m = new THREE.MeshBasicMaterial({ color: '#ffcf88', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 4;
    const eg = new THREE.EdgesGeometry(g, 30);
    const lm = new THREE.LineBasicMaterial({ color: '#ffe2ae', transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
    const lines = new THREE.LineSegments(eg, lm); lines.renderOrder = 4;
    mesh.visible = lines.visible = false;
    if (PLANF) for (const o of [mesh, lines]) { o.position.copy(CH.group.position); o.quaternion.copy(CH.group.quaternion); }
    scene.add(mesh, lines); floorGlow.push({ mesh, lines, v: 0 });
  }
}

// ------------------------------------------------------------------ floor-mode unit overlays + tags
let unitTagGroup = null, unitTags = [];
// the stair and lift core on the cut-away floors (read off the architect's plans): stone lobby, lift with steel
// doors, the stair flights, each core flat's front door, and a brass route from the walkway to the chosen flat
const CORE_DOORS = { '2A': { at: [10.05, 6.2], axis: 'x', w: 0.95 }, '1C': { at: [6.72, 8.25], axis: 'z', w: 0.95 } };
function buildCore(f) {
  if (PLANF || f === 0) return;
  const y = f * FH, G = new THREE.Group(); G.name = 'core' + f;
  const mat = (c, r = 0.6, mt = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: mt, clippingPlanes: [CUT] });
  const stone = mat('#cfc8bb', 0.45), steel = mat('#8c9397', 0.3, 0.85), shaft = mat('#5b5f63', 0.7), tread = mat('#b8ad9c', 0.6), door = mat('#20372d', 0.45), brass = mat('#c49a55', 0.3, 1);
  const box = (x0, y0, z0, x1, y1, z1, m) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const me = new THREE.Mesh(g, m); me.receiveShadow = true; G.add(me); return me; };
  // stone floor: lobby and the corridor down to the walkway door
  box(6.95, y + 0.03, 6.3, 10.82, y + 0.05, 8.45, stone); box(9.35, y + 0.03, 8.45, 10.82, y + 0.05, 12.7, stone);
  // lift: shaft walls with brushed steel doors facing the lobby
  box(6.95, y + 0.05, 6.35, 7.05, y + 2.6, 8.35, shaft); box(6.95, y + 0.05, 6.35, 8.55, y + 2.6, 6.45, shaft); box(6.95, y + 0.05, 8.25, 8.55, y + 2.6, 8.35, shaft);
  box(8.5, y + 0.05, 6.35, 8.6, y + 2.6, 6.95, shaft); box(8.5, y + 0.05, 7.85, 8.6, y + 2.6, 8.35, shaft);
  box(8.53, y + 0.05, 6.95, 8.58, y + 2.15, 7.4, steel); box(8.53, y + 0.05, 7.4, 8.58, y + 2.15, 7.85, steel);
  box(7.05, y + 0.05, 6.45, 8.5, y + 0.07, 8.25, steel);
  // stair: a dog-leg, the up flight rising towards the courtyard, the down flight beside it
  for (let i = 0; i < 9; i++) { const z0 = 10.0 + i * 0.3; box(6.98, y + 0.05, z0, 8.0, y + 0.05 + (i + 1) * 0.165, z0 + 0.3, tread); }
  for (let i = 0; i < 9; i++) { const z0 = 12.85 - (i + 1) * 0.3; box(8.1, y + 0.03, z0, 9.12, y + 0.05 + 0.02 * ((i % 2) + 1), z0 + 0.3, tread); }
  box(6.98, y + 0.05, 12.7, 9.12, y + 0.07, 13.2, stone);
  // front doors of the core flats on this floor, with the route to the selected one
  for (const u of floorUnits(f)) {
    const D = CORE_DOORS[u.type]; if (!D) continue;
    const [dx, dz] = D.at, h = D.w / 2;
    if (D.axis === 'x') { box(dx - h, y + 0.05, dz - 0.03, dx + h, y + 2.05, dz + 0.03, door); box(dx + h - 0.15, y + 1.0, dz + 0.03, dx + h - 0.06, y + 1.03, dz + 0.09, brass); }
    else { box(dx - 0.03, y + 0.05, dz - h, dx + 0.03, y + 2.05, dz + h, door); box(dx + 0.03, y + 1.0, dz + h - 0.15, dx + 0.09, y + 1.03, dz + h - 0.06, brass); }
    const pts = [[11.6, 11.25], [10.1, 11.25], [10.1, 8.0], D.axis === 'x' ? [dx, 7.3] : [7.9, dz], D.axis === 'x' ? [dx, dz + 0.45] : [dx + 0.45, dz]];
    const route = new THREE.Group(); route.userData.plot = u.plot; route.visible = false;
    const dotM = new THREE.MeshBasicMaterial({ color: new THREE.Color('#e8c27a').multiplyScalar(1.4), toneMapped: false });
    for (let s = 0; s < pts.length - 1; s++) { const [ax, az] = pts[s], [bx, bz] = pts[s + 1], L = Math.hypot(bx - ax, bz - az); for (let t = 0; t < L; t += 0.35) { const d = new THREE.Mesh(new THREE.CircleGeometry(0.07, 14), dotM); d.rotation.x = -Math.PI / 2; d.position.set(ax + (bx - ax) * t / L, y + 0.07, az + (bz - az) * t / L); route.add(d); } }
    G.add(route); coreRoutes.push(route);
  }
  unitTagGroup.add(G);
}
const coreRoutes = [];
let phFurnMats = null;
let bathGroup = null;
function clearBaths() { if (bathGroup) { scene.remove(bathGroup); bathGroup = null; } }
// shower rooms on the cut-away floor: the walk-through apartment's sanitaryware, clipped at the cut like the walls
function buildBaths(f) {
  clearBaths(); if (PLANF) return;
  const g = new THREE.Group(); g.name = 'baths' + f; bathGroup = g; scene.add(g);
  const list = floorUnits(f).slice(), KEEP = new Set(['apt_ceramic', 'apt_chrome', 'apt_showerGlass', 'apt_marble', 'apt_oak', 'apt_brass', 'apt_mirror', 'apt_towel', 'apt_towelW', 'apt_bathmat', 'apt_sprig']);
  const step = () => {
    if (bathGroup !== g || !list.length) return;
    if (flight && !list.every(x => aptCache.has(x.plot))) { setTimeout(step, 250); return; }   // never stall a camera move
    const u = list.shift();
    try {
      const a = getApartment(u); a.group.updateMatrixWorld(true);
      a.group.children.forEach(mm => { if (!mm.isMesh || !KEEP.has(mm.name)) return; const mat = mm.material.clone(); mat.clippingPlanes = [CUT]; if (mm.name === 'apt_marble') { mat.color.set('#b3ada3'); mat.roughness = 0.3; }   /* veined marble a shade darker than the white fittings */ if (mm.name === 'apt_ceramic') mat.color.set('#ffffff'); const c = new THREE.Mesh(mm.geometry, mat); c.matrixAutoUpdate = false; c.matrix.copy(mm.matrixWorld); c.castShadow = false; c.receiveShadow = true; g.add(c); });
    } catch (e) { console.warn('baths', e); }
    stillFrames = Math.max(stillFrames, 4);
    setTimeout(step, 80);
  };
  setTimeout(step, 300);
}
let winPins = [];
function clearWinPins() { winPins.forEach(p => p.el.remove()); winPins = []; }
function buildWinPins(u) {
  clearWinPins();
  CH.windows.filter(w => w.plot === u.plot && !(u.house && !/[gr]$/.test(w.id))).forEach((w) => {
    const el = document.createElement('button'); el.className = 'winpin'; el.setAttribute('aria-label', 'View from this window');
    el.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="3" width="14" height="18" rx="1"/><path d="M12 3v18M5 12h14"/></svg><span>View</span>';
    tapOrTurn(el, () => seeView(u.plot, 0, w));
    $('#labels').appendChild(el);
    const p = w.pos.clone().addScaledVector(w.normal, -0.25); p.y = PLANF ? Math.min(w.pos.y, SY() + (HAS_LV ? u.level : u.floor * FH) + 1.0 + (u.house ? CH.houseFloors[Math.floor((u.plot - 1) / 3)] : 0)) : SY() + u.floor * FH + 1.0;
    winPins.push({ el, p });
  });
}
// a floating 360° badge over the homes that have photoreal rooms, so you can see from the floor cut-away which ones to step into
// (Charlie, 8 Nov); refreshed once the photoreal index has loaded, in case the floor was opened first
const has360 = (plot) => SPOTS.some((x) => x.pano && x.plot === plot);
const P360_BADGE = '<div class="p360" title="Photoreal 360° rooms" aria-label="Photoreal 360° rooms"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 12.5c0 2.4-3.8 4.3-8.5 4.3s-8.5-1.9-8.5-4.3c0-1.5 1.5-2.8 3.8-3.6"/><path d="m10.6 14.9 1.6 1.9-1.9 1.6"/><path d="M17.2 8.9c-1.2-.4-2.6-.7-4.1-.8"/></svg><span>360°</span></div>';
function mark360() { for (const t of unitTags) t.el.classList.toggle('has360', has360(t.plot)); }
function clearUnitTags() {
  clearWinPins(); clearBaths(); coreRoutes.length = 0;
  if (unitTagGroup) { scene.remove(unitTagGroup); unitTagGroup.traverse(o => o.geometry && o.geometry.dispose()); unitTagGroup = null; }
  unitTags.forEach(t => t.el.remove()); unitTags = [];
}
// a home whose plan is not a rectangle (Underbank Plot 1: the curved St Petersgate wall, and the bike store taken out of its corner) is
// outlined, tinted, ringed and veiled along its real walls (u.poly: [u, v] in the plan frame the tags use)
function polyTagGeoms(P, y, i, lvl) {
  const ins = insetPoly(P, i) || insetPoly(P.slice().reverse(), i) || P;
  const fill = new THREE.ShapeGeometry(new THREE.Shape(ins.map(([a, b]) => new THREE.Vector2(a, b)))); fill.rotateX(Math.PI / 2); fill.translate(0, y, 0);
  const edge = new THREE.BufferGeometry().setFromPoints([...ins, ins[0]].map(([a, b]) => new THREE.Vector3(a, y + 0.01, b)));
  const ry = lvl + 1.36, t = 0.09, rw = [];
  for (let k = 0; k < ins.length; k++) { const [a, b] = ins[k], [c, d] = ins[(k + 1) % ins.length], L = Math.hypot(c - a, d - b); if (L < 0.02) continue; const g = new THREE.BoxGeometry(L + t, 0.05, t); g.rotateY(-Math.atan2(d - b, c - a)); g.translate((a + c) / 2, ry, (b + d) / 2); rw.push(g); }
  const veil = new THREE.ExtrudeGeometry(new THREE.Shape(P.map(([a, b]) => new THREE.Vector2(a, -b))), { depth: 1.12, bevelEnabled: false }); veil.rotateX(-Math.PI / 2); veil.translate(0, lvl + 0.08, 0);
  const glow = (y0, y1) => { const g = new THREE.ExtrudeGeometry(new THREE.Shape(P.map(([a, b]) => new THREE.Vector2(a, -b))), { depth: y1 - y0, bevelEnabled: false }); g.rotateX(-Math.PI / 2); g.translate(0, y0, 0); return g; };
  return { fill, edge, ring: mergeGeometries(rw, false), veil, glow };
}
function buildUnitTags(f) {
  clearUnitTags();
  unitTagGroup = new THREE.Group();
  for (const u of floorUnits(f)) {
    const [x0, z0, x1, z1] = PLANF ? [u.fp[0], -u.fp[3], u.fp[2], -u.fp[1]] : u.fp, y = (HAS_LV ? u.level : u.house ? CH.houseFloors[Math.floor((u.plot - 1) / 3)] : f * FH) + 0.07, i = 0.16;
    const col = new THREE.Color(st(u).color);
    const PG = (u.poly && PLANF) ? polyTagGeoms(u.poly, y, i, HAS_LV ? u.level : f * FH) : null;
    const g = PG ? PG.fill : new THREE.PlaneGeometry(x1 - x0 - 2 * i, z1 - z0 - 2 * i); if (!PG) { g.rotateX(-Math.PI / 2); g.translate((x0 + x1) / 2, y, (z0 + z1) / 2); }
    // multiplicative tint: works on the HDR floor before tone mapping, so it reads in bright sun too
    const m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, toneMapped: false });
    const mesh = new THREE.Mesh(g, m); mesh.userData.plot = u.plot; mesh.renderOrder = 5;
    const edge = PG ? new THREE.Line(PG.edge, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.7 })) : new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(x1 - x0 - 2 * i, 0.02, z1 - z0 - 2 * i)), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.7 }));
    if (!PG) edge.position.set((x0 + x1) / 2, y + 0.01, (z0 + z1) / 2);
    // glowing brass ring laid on top of the cut walls, shown when the apartment is hovered or chosen
    const ry = (HAS_LV ? u.level : f * FH) + 1.36, t = 0.09, rw = [];
    for (const [ax0, az0, ax1, az1] of [[x0 + i, z0 + i, x1 - i, z0 + i + t], [x0 + i, z1 - i - t, x1 - i, z1 - i], [x0 + i, z0 + i, x0 + i + t, z1 - i], [x1 - i - t, z0 + i, x1 - i, z1 - i]]) {
      const bg = new THREE.BoxGeometry(ax1 - ax0, 0.05, az1 - az0); bg.translate((ax0 + ax1) / 2, ry, (az0 + az1) / 2); rw.push(bg);
    }
    const ring = new THREE.Mesh(PG ? PG.ring : mergeGeometries(rw, false), new THREE.MeshBasicMaterial({ color: new THREE.Color(st(u).color).multiplyScalar(2.2), transparent: true, opacity: 0, toneMapped: false }));
    ring.renderOrder = 6; edge.userData.ring = ring; unitTagGroup.add(ring);
    unitTagGroup.add(mesh, edge);
    // taken: the same lit outline, in red, with a red cross from corner to corner
    if (u.status !== 'Available') {
      const xm = new THREE.MeshBasicMaterial({ color: new THREE.Color('#e3242b').multiplyScalar(2.0), toneMapped: false });
      for (const [ax, az, bx, bz] of [[x0 + i, z0 + i, x1 - i, z1 - i], [x0 + i, z1 - i, x1 - i, z0 + i]]) {
        const L = Math.hypot(bx - ax, bz - az); const bar = new THREE.Mesh(new THREE.BoxGeometry(L, 0.06, 0.14), xm);
        bar.rotation.y = -Math.atan2(bz - az, bx - ax); bar.position.set((ax + bx) / 2, ry, (az + bz) / 2); bar.renderOrder = 7; unitTagGroup.add(bar);
      }
      ring.material.color.copy(xm.color); edge.material.color.set('#e3242b');
    }
    const el = document.createElement('div'); el.className = 'tag ' + st(u).key + (has360(u.plot) ? ' has360' : '');
    el.innerHTML = `${P360_BADGE}<div class="b"><strong class="num">${u.plot}</strong><em>${u.beds} bed · ${u.status === 'Available' ? fmtGBP(u.price) : st(u).label}</em></div><div class="stem"></div><div class="pin"></div>`;
    // the Print House as Charter House (Charlie, 7 Dec video): a tap on a flat zooms to it, lights it up and opens its card with the
    // key numbers and a button into the 360; only the little 360° badge on the tag goes straight in
    tapOrTurn(el, (ev) => { const onBadge = !!(ev && ev.target && ev.target.closest && ev.target.closest('.p360'));
      if (window.__CALL_ON || (IS_PH && !onBadge) || !openOwnPano(u.plot)) toUnit(u.plot); });   /* plots with photoreal rooms open straight into the kitchen/living; a drag that starts on the tag turns the building */
    el.onpointerenter = () => { S.hoverPlot = u.plot; }; el.onpointerleave = () => { S.hoverPlot = null; };
    $('#labels').appendChild(el);
    const tp = new THREE.Vector3((x0 + x1) / 2, y + 0.2, (z0 + z1) / 2); if (PLANF) tp.applyMatrix4(CH.group.matrixWorld);
    const vg = PG ? PG.veil : new THREE.BoxGeometry(x1 - x0 - 2 * i + 0.1, 1.12, z1 - z0 - 2 * i + 0.1); if (!PG) vg.translate((x0 + x1) / 2, (HAS_LV ? u.level : f * FH) + 0.64, (z0 + z1) / 2);
    const veil = new THREE.Mesh(vg, new THREE.MeshBasicMaterial({ color: '#2b2723', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); veil.renderOrder = 8; veil.visible = false; unitTagGroup.add(veil);
    unitTags.push({ el, plot: u.plot, p: tp, mesh, edge, veil });
  }
  if (PLANF) { unitTagGroup.position.copy(CH.group.position); unitTagGroup.quaternion.copy(CH.group.quaternion); try { unitTagGroup.add((IS_SPG ? buildSPGFitout : IS_UBL ? buildUBLFitout : IS_OSL ? (a, b, c, d) => buildOSLFitout(a, b, c, d, CH.houseFloors) : buildPHFitout)(floorUnits(f), f, FH, phFurnMats ||= furnitureMaterials(BASE))); } catch (e) { console.warn('ph fit-out', e); } }
  else {   // the stair and lift core every front door is reached from
    const el = document.createElement('div'); el.className = 'tag core'; el.innerHTML = `<div class="b"><strong>⇅</strong><em>${f === 0 ? 'Entrance · stairs and lift' : 'Stairs and lift · walkway'}</em></div><div class="stem"></div><div class="pin"></div>`;
    $('#labels').appendChild(el); unitTags.push({ el, plot: -1, p: new THREE.Vector3(8.8, f * FH + 0.3, 8.7), mesh: null, edge: null, veil: null });
    buildCore(f);
  }
  buildBaths(f);
  scene.add(unitTagGroup);
}

// landmark labels: plain street names, plus clickable pins with a sales card (Brik sites, heritage, regeneration)
const LANDMARKS = IS_OSL ? [
  ['Syddall Street', [-4, 0.8, -26]], ['Oldham Street', [62, 0.8, -11]], ['Henry Street', [-12, 0.8, 4]], ['Church Street', [26, 0.8, 22]],
  ['Market Street', [106, 0.8, -52]], ["Residents' garden", [48, 2.5, -14]], ['Hyde Town Hall', [129, 14, -76]], ['Hyde Central station · 9 min walk', [-8, 3, -330]],
] : IS_SPG ? [
  ['St Petersgate', [-178, 1, 124]],
] : IS_UBL ? [
  ['St Petersgate', [-183, 1, 114]], ['High Street', [-160, 1, 93.5]], ['Residents\u2019 garden', [-154.8, 2.2, 98.6]], ['Egerton Arms', [-187, 7, 99]],
  ['Garden courtyard', [-160, 0.3, 101.4]],
] : IS_PH ? [
  ['Wellington Street', [-18, 1, 214]], ['Fletcher Street', [-45.5, 1, 185.7]], ['The Print House · Brik Studios HQ', [-32, 12, 212]], ["Residents' garden", [-49, 3, 210]],
  ["St Joseph's Primary School", [-74, 6, 170]], ["St Joseph's Church", [-128, 16, 207]],
  ['Church and school car park', [-84, 2.5, 193]], ['School playground', [-80, 3, 212]],
  ['The Underbanks · about 4 min walk', [-138, 8, 55]],   // Charlie, 18 Nov: show buyers how close the Underbanks are (≈300 m by the streets)
] : [
  ['Churchgate', [-30, 0.6, -6.6]], ['Churchgate', [48, 1.2, 2]], ['Harvey Street', [-5.6, 0.4, 19]], ['Apsley Street', [24, 0.2, 52]],
  ['Play park', [17, 6.5, -29]], ['Churchgate car park', [-24, 2.5, -27]], ["Residents' courtyard", [17, 3.5, 17]],   // 50–56 Churchgate label removed (Charlie, 18 Nov)
];
const lmEls = LANDMARKS.map(([t, p]) => { const el = document.createElement('div'); el.className = 'ltag'; el.textContent = t; $('#labels').appendChild(el); return { el, name: t, p: new THREE.Vector3(...p) }; });
const CARD_BY_ID = new Map();
for (const c of [...AREA_CARDS.map(c => ({ ...c, group: c.kind })), ...(IS_OSL ? [] : REGEN).map(c => ({ ...c, kind: 'regen', group: 'regen' }))]) {
  const el = document.createElement('button'); el.className = 'ltag ' + c.kind; el.innerHTML = `${c.name}<small>${c.tag}</small>`;
  el.setAttribute('aria-label', `${c.name}: ${c.tag}`);
  const l = { el, name: c.name, p: new THREE.Vector3(...(c.pos || [0, 0, 0])), card: c, rel: c.pos ? c.pos[1] : 0 };
  el.onpointerenter = () => showCard(l, false); el.onpointerleave = () => hideCardSoon();
  tapOrTurn(el, () => { showCard(l, true); if (c.cam) flyToCard(c); });
  $('#labels').appendChild(el); lmEls.push(l); CARD_BY_ID.set(c.id, l);
}
function placeLandmarks() {
  for (const l of lmEls) {
    if (!l.card) { if (PLANF) l.p.y += groundAt(l.p.x, l.p.z); continue; }
    const c = l.card;
    if (c.id === 'stmarys' && PLACES.tower) { l.p.set(...PLACES.tower); continue; }
    if (c.id === 'market' && PLACES.hall) { l.p.set(...PLACES.hall); continue; }
    l.p.y = groundAt(l.p.x, l.p.z) + l.rel;
  }
}
// the floating card
const acard = $('#acard'); let cardL = null, cardPinned = false, cardHideT = 0;
function cardHTML(c) {
  const own = c.avatar ? `<div class="own"><span class="avatar">${CHARLIE.initials}</span><span><b>${CHARLIE.name}</b> bought here himself: apartment 2.01.</span></div>` : '';
  const vid = c.video ? `<video src="${BASE}${c.video}" poster="${BASE}${c.video.replace('.mp4', '.jpg')}" controls playsinline preload="none"></video>` : '';
  return `<button class="x" aria-label="Close">✕</button><span class="tg">${c.tag}</span><h4>${c.name}</h4>${own}<ul>${c.lines.map(t => `<li>${t}</li>`).join('')}</ul>${c.kicker ? `<span class="kick">${c.kicker}</span>` : ''}${vid}`;
}
function showCard(l, pin) {
  clearTimeout(cardHideT);
  if (cardL !== l) { acard.innerHTML = cardHTML(l.card); acard.classList.toggle('regen', l.card.kind === 'regen'); cardL = l; }
  if (pin) cardPinned = true;
  acard.classList.add('on'); positionCard();
}
function hideCardSoon() { if (cardPinned) return; clearTimeout(cardHideT); cardHideT = setTimeout(hideCard, 350); }
function hideCard() { acard.classList.remove('on'); const v = acard.querySelector('video'); if (v) v.pause(); cardL = null; cardPinned = false; }
acard.addEventListener('pointerenter', () => clearTimeout(cardHideT));
acard.addEventListener('pointerleave', () => hideCardSoon());
acard.addEventListener('click', (e) => { if (e.target.closest('.x')) hideCard(); });
function positionCard() {
  if (!cardL) return;
  tmpV.copy(cardL.p).project(camera);
  const w = innerWidth, h = innerHeight, cw = acard.offsetWidth || 300, ch = acard.offsetHeight || 220;
  let x = (tmpV.x + 1) / 2 * w + 18, y = (1 - tmpV.y) / 2 * h - ch * 0.35;
  if (w <= 760) { x = (w - cw) / 2; y = Math.max(160, h * 0.19); }
  else { if (x + cw > w - 16 - (panelVisible() ? 400 : 0)) x = (tmpV.x + 1) / 2 * w - cw - 18; x = Math.max(16, x); y = Math.min(Math.max(70, y), h - ch - 16); }
  acard.style.left = x + 'px'; acard.style.top = y + 'px';
}
function panelVisible() { return !$('#panel').classList.contains('hide') && innerWidth > 760; }
const ftag = document.createElement('div'); ftag.className = 'ftag'; ftag.style.opacity = 0; $('#labels').appendChild(ftag);

// ------------------------------------------------------------------ picking
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2(); let pointerIn = false, lastPointer = { x: 0, y: 0 };
let downAt = null;
canvas.addEventListener('pointermove', (e) => {
  ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1); pointerIn = true; lastPointer = { x: e.clientX, y: e.clientY };
  S.idle = 0;
  // a mouse button let go somewhere else (over a caption, a pin or outside the window) never reached the canvas, so the
  // view carried on following the mouse with no button held (Charlie, 11 Nov: drift in the street 360): no button, no drag
  if (downAt && e.pointerType === 'mouse' && !(e.buttons & 1)) downAt = null;
  if (S.mode === 'tour' && downAt) tour.drag(e.movementX || 0, e.movementY || 0);
  if (S.mode === 'view' && downAt) { look.ty -= (e.movementX || 0) * 0.0032; look.tp -= (e.movementY || 0) * 0.0032; look.ty = THREE.MathUtils.clamp(look.ty, -1.05, 1.05); look.tp = THREE.MathUtils.clamp(look.tp, -0.55, 0.45); }
});
canvas.addEventListener('pointerleave', () => { pointerIn = false; if (S.mode === 'explore') setHoverFloor(null); S.hoverPlot = null; });
canvas.addEventListener('pointerdown', (e) => { downAt = { x: e.clientX, y: e.clientY, t: performance.now() }; S.idle = 0; controls.autoRotate = false; });
for (const ev of ['pointerup', 'pointercancel']) addEventListener(ev, (e) => { if (e.target !== canvas) downAt = null; });
addEventListener('blur', () => { downAt = null; });
// the labels over the model (homes on a floor, window pins, area cards) sit on top of the canvas, so a drag that began on one never
// turned the building, and letting go on the same label counted as a click: on a floor that opened a home's photoreal 360 (Charlie,
// 11 Nov: dragging from the Churchgate corner). Now a press on a label starts the same drag as the canvas, and only a tap opens it.
function tapOrTurn(el, act) {
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const sx = e.clientX, sy = e.clientY, t0 = performance.now();
    e.preventDefault(); e.stopPropagation();
    try { canvas.dispatchEvent(new PointerEvent('pointerdown', e)); } catch (err) { /* old browsers: no drag-through, the tap still works */ }
    downAt = null;   // the canvas's own tap-to-pick stays out of it
    let far = 0;   // the furthest the pointer got from where it went down: a drag that comes back to the label is still a drag
    const mv = (m) => { if (m.pointerId === e.pointerId) far = Math.max(far, Math.hypot(m.clientX - sx, m.clientY - sy)); };
    const up = (u) => { if (u.pointerId !== e.pointerId) return; removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); removeEventListener('pointermove', mv, true);
      if (u.type === 'pointerup' && Math.max(far, Math.hypot(u.clientX - sx, u.clientY - sy)) <= 7 && performance.now() - t0 < 700) act(e); };
    addEventListener('pointermove', mv, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  });
  el.addEventListener('click', (e) => { e.stopPropagation(); });
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); act(e); } });
}
canvas.addEventListener('pointerup', (e) => {
  const d = downAt; downAt = null; if (!d) return;
  if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 7 || performance.now() - d.t > 600) return;
  ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  const hit = pick();
  if (S.mode === 'explore' && hit.floor != null) toFloor(hit.floor);
  else if (!IS_PH && (S.mode === 'floor' || S.mode === 'unit') && hit.plot != null && !window.__CALL_ON && ownPano(hit.plot) >= 0) openOwnPano(hit.plot);   /* straight into the photoreal kitchen/living */
  else if ((S.mode === 'floor' || S.mode === 'unit') && hit.plot != null && !(S.mode === 'unit' && hit.plot === S.plot)) toUnit(hit.plot);
});
function pick() {
  if (!CH) return {};
  ray.setFromCamera(ndc, camera);
  if (S.mode === 'explore') {
    const hits = ray.intersectObjects(CH.floorHit.flat(), false);
    return { floor: hits.length ? hits[0].object.userData.floor : null };
  }
  if (S.mode === 'floor' || S.mode === 'unit') {
    const objs = unitTagGroup ? unitTagGroup.children.filter(o => o.isMesh && o.userData.plot != null) : [];
    let hits = ray.intersectObjects(objs, false);
    if (!hits.length) hits = ray.intersectObjects([...CH.unitHit.values()].filter(m => m.userData.floor === S.floor), false);
    return { plot: hits.length ? hits[0].object.userData.plot : null };
  }
  return {};
}
controls.addEventListener('start', () => { S.idle = 0; controls.autoRotate = false; });

// keyboard movement: W A S D / arrows move across the ground, Q E turn, R F raise and lower
const navKeys = new Set();
addEventListener('keyup', (e) => navKeys.delete(e.key.toLowerCase()));
addEventListener('blur', () => navKeys.clear());
function keyMove(dt) {
  if (!navKeys.size || flight || !(S.mode === 'explore' || S.mode === 'floor' || S.mode === 'unit')) return;
  const k = (c) => navKeys.has(c);
  const fw = (k('w') || k('arrowup') ? 1 : 0) - (k('s') || k('arrowdown') ? 1 : 0), st = (k('d') || k('arrowright') ? 1 : 0) - (k('a') || k('arrowleft') ? 1 : 0);
  const turn = (k('q') ? 1 : 0) - (k('e') ? 1 : 0), up = (k('r') ? 1 : 0) - (k('f') ? 1 : 0);
  const off = camera.position.clone().sub(controls.target), dist = off.length(), sp = Math.max(4, dist * 0.9) * dt;
  const f = off.clone().setY(0).normalize().negate(), r = new THREE.Vector3(-f.z, 0, f.x);
  const mv = f.multiplyScalar(fw * sp).add(r.multiplyScalar(st * sp)); mv.y = up * sp * 0.6;
  controls.target.add(mv); camera.position.add(mv);
  if (controls.target.length() > 420) { const back = controls.target.clone().setLength(420).sub(controls.target); controls.target.add(back); camera.position.add(back); }
  if (turn) { off.applyAxisAngle(NAV_UP, turn * dt * 1.1); camera.position.copy(controls.target).add(off); }
  S.idle = 0; controls.autoRotate = false; stillFrames = Math.max(stillFrames, 2);
}
// keyboard
addEventListener('keydown', (e) => {
  if (!e.target.closest || !e.target.closest('input, textarea')) { const kk = e.key.toLowerCase(); if (['w', 'a', 's', 'd', 'q', 'e', 'r', 'f', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(kk) && (S.mode === 'explore' || S.mode === 'floor' || S.mode === 'unit')) { navKeys.add(kk); e.preventDefault(); } }
  if (e.key === 'Escape' && filmOn) return endFilm(false);
  if (e.key === 'Escape') {
    if ($('#zoomplan').classList.contains('on')) return $('#zoomplan').classList.remove('on');
    if (document.querySelector('.sheet.on')) return document.querySelectorAll('.sheet').forEach(s => s.classList.remove('on'));
    if (S.mode === 'inside' || S.mode === 'walk') return closeInterior();
    if (S.mode === 'view') return closeView();
    if (S.mode === 'unit') return toFloor(unitByPlot.get(S.plot).floor);
    if (S.mode === 'floor') return toExplore();
  }
  if (S.mode === 'explore' && ['ArrowUp', 'ArrowDown'].includes(e.key) && document.activeElement === canvas) {
    const f = S.hoverFloor ?? (FLOORS.length - 1); setHoverFloor(Math.max(0, Math.min(FLOORS.length - 1, f + (e.key === 'ArrowUp' ? 1 : -1)))); e.preventDefault();
  }
  if (S.mode === 'explore' && e.key === 'Enter' && S.hoverFloor != null && document.activeElement === canvas) toFloor(S.hoverFloor);
});

// interior pointer parallax
addEventListener('pointermove', (e) => { if (S.mode === 'inside') interior.pointer(e.clientX / innerWidth * 2 - 1, e.clientY / innerHeight * 2 - 1); });
addEventListener('deviceorientation', (e) => { if (S.mode === 'inside' && e.gamma != null) interior.pointer(THREE.MathUtils.clamp(e.gamma / 25, -1, 1), THREE.MathUtils.clamp((e.beta - 45) / 25, -1, 1)); });
$('#in-back').onclick = closeInterior;
$('#views').onclick = (e) => { const b = e.target.closest('[data-view]'); if (b) goView(b.dataset.view); };
$('#backbtn').onclick = () => { if (S.area) return toggleArea(false); if (S.mode === 'unit') toFloor(unitByPlot.get(S.plot).floor); else toExplore(); };
$('#vw-back').onclick = () => closeView();
// look left / right from a window (the same turn as dragging)
$('#vw-left').onclick = () => { look.ty = THREE.MathUtils.clamp(look.ty + 0.38, -1.05, 1.05); stillFrames = Math.max(stillFrames, 30); };
$('#vw-right').onclick = () => { look.ty = THREE.MathUtils.clamp(look.ty - 0.38, -1.05, 1.05); stillFrames = Math.max(stillFrames, 30); };

// ------------------------------------------------------------------ on-screen camera controls (turn, zoom, height, reset)
const NAV_UP = new THREE.Vector3(0, 1, 0);
function navStep(kind) {
  if (kind === 'fup' || kind === 'fdown') { if (S.floor == null) return; const n = Math.max(0, Math.min(FLOORS.length - 1, S.floor + (kind === 'fup' ? 1 : -1))); if (n !== S.floor) toFloor(n); return; }
  if (kind === 'uprev' || kind === 'unext') { if (S.plot == null) return; const us = floorUnits(unitByPlot.get(S.plot).floor).slice().sort((a, b) => a.plot - b.plot); const i = us.findIndex(u => u.plot === S.plot); const n = us[(i + (kind === 'unext' ? 1 : -1) + us.length) % us.length]; if (n) toUnit(n.plot); return; }
  if (kind === 'home') {
    try {
      if (S.mode === 'tour') exitTour();
      else if (S.mode === 'view') closeView('leave');
      else if (S.mode === 'walk' || S.mode === 'entering' || S.inside) restoreFromInterior();
      if (S.area) toggleArea(false);
    } catch (e) { console.error(e); }
    $('#panel').classList.remove('hide'); controls.enabled = true;
    toExplore(true); return;
  }
  if (S.mode === 'tour') { if (kind === 'left') tour.turn(0.4); else if (kind === 'right') tour.turn(-0.4); return; }   // (no zoom in the 360s, Charlie 8 Nov)
  if (S.mode === 'view') { if (kind === 'left') $('#vw-left').click(); if (kind === 'right') $('#vw-right').click(); return; }
  if (S.mode === 'intro' || S.mode === 'walk' || S.mode === 'entering' || filmOn) return;
  if (kind === 'home') {
    if (S.area) flyTo(AREA_VIEW.pos, AREA_VIEW.tgt, 1.6);
    else if (S.mode === 'unit' && S.plot != null) toUnit(S.plot);
    else if (S.mode === 'floor' && S.floor != null) toFloor(S.floor);
    else goView('front');
    return;
  }
  const t = (flight ? flight.target : controls.target).clone(), from = flight ? flight.pos : camera.position;
  const off = from.clone().sub(t);
  if (kind === 'left' || kind === 'right') off.applyAxisAngle(NAV_UP, (kind === 'left' ? -1 : 1) * Math.PI / 8);
  if (kind === 'in' || kind === 'out') off.setLength(THREE.MathUtils.clamp(off.length() * (kind === 'in' ? 0.72 : 1.38), controls.minDistance, controls.maxDistance));
  if (kind === 'up' || kind === 'down') {
    const sph = new THREE.Spherical().setFromVector3(off);
    sph.phi = THREE.MathUtils.clamp(sph.phi + (kind === 'up' ? -0.16 : 0.16), controls.minPolarAngle, controls.maxPolarAngle);
    off.setFromSpherical(sph);
  }
  flyTo(t.clone().add(off), t, 0.5);
  S.idle = 0; controls.autoRotate = false;
}
{
  let navT = 0;
  const stop = () => { clearInterval(navT); navT = 0; };
  $('#navpad').addEventListener('pointerdown', (e) => {
    const b = e.target.closest('[data-nav]'); if (!b) return;
    e.preventDefault(); stop(); navStep(b.dataset.nav);
    if (['left', 'right', 'in', 'out', 'up', 'down'].includes(b.dataset.nav)) navT = setInterval(() => navStep(b.dataset.nav), 420);   // hold to keep turning or zooming
  });
  for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) $('#navpad').addEventListener(ev, stop);
  $('#navpad').addEventListener('keydown', (e) => { const b = e.target.closest('[data-nav]'); if (b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); navStep(b.dataset.nav); } });
}

// time of day
for (const k of ['day', 'golden', 'dusk']) $('#tod-' + k).onclick = () => applyTOD(k);

// ------------------------------------------------------------------ the film: a guided cinematic tour
const FILM = [
  { k: 'Stockport · SK1', t: 'Charter House', pos: [122, 52, 34], tgt: [10, 4, 2], dur: 0.01, hold: 1.4 },
  { k: 'Churchgate', t: 'Heritage brick, made new', pos: [34, 3.6, -11.5], tgt: [8, 6.5, 2], dur: 6.0, hold: 0.4 },
  { k: 'From the corner apartments', t: 'St Mary’s and the Market Hall', pos: [-1, 10.6, -1.8], tgt: [-150, 6, -10], dur: 5.5, hold: 1.4 },
  { k: 'Two minutes’ walk', t: 'Stockport’s historic Market Place', pos: [-62, 13.5, -5.8], tgt: [-150, 8, -10], dur: 6.0, hold: 0.3 },
  { k: 'Robinsons Unicorn Brewery', t: 'Old Stockport, all around you', pos: [-22, 48, 30], tgt: [6, 10, 48], dur: 5.0, hold: 0.1 },
  { k: 'Round the back', t: 'Glass and steel galleries over a private courtyard', pos: [36, 9.5, 37], tgt: [14, 5.5, 13], dur: 5.0, hold: 1.4 },
  { k: '27 apartments · 4 floors', t: 'Choose your floor', pos: [-17, 33.5, -21], tgt: [10.5, 9, 9.5], dur: 5.0, hold: 0.2, act: () => toFloor(3, false) },
  { k: 'Plot 24 · ' + fmtGBP((UNITS.find(u => u.plot === 24) || UNITS[0]).price), t: 'The top-floor corner', pos: [-9, 22, -11], tgt: [5.5, 9, 3.1], dur: 4, hold: 1.2, act: () => toUnit(24, false) },
];
let filmOn = false, filmTimer = null;
function filmCap(k, t) {
  const c = $('#film .cap'); c.classList.add('out');
  setTimeout(() => { $('#fm-k').textContent = k; $('#fm-t').textContent = t; c.classList.remove('out'); }, 450);
}
function playFilm() {
  if (filmOn) return; filmOn = true;
  if (S.mode === 'inside') closeInterior(); if (S.mode === 'view') closeView('leave');
  toExplore(false); controls.autoRotate = false;
  $('#film').classList.add('on'); $('#film').setAttribute('aria-hidden', 'false');
  $('#panel').classList.add('hide'); $('#ui').style.visibility = 'hidden'; $('#labels').style.visibility = 'hidden'; $('#hint').style.opacity = 0;
  let i = 0;
  const step = () => {
    if (!filmOn) return;
    if (i >= FILM.length) { endFilm(true); return; }
    const f = FILM[i++];
    if (f.dur < 0.05) filmCap(f.k, f.t); else setTimeout(() => filmOn && filmCap(f.k, f.t), f.dur * 450);
    if (f.act) f.act();
    if (f.dur < 0.05) { camera.position.set(...f.pos); controls.target.set(...f.tgt); camera.lookAt(controls.target); filmTimer = setTimeout(step, f.hold * 1000); }
    else flyTo(new THREE.Vector3(...f.pos), new THREE.Vector3(...f.tgt), f.dur, () => { filmTimer = setTimeout(step, f.hold * 1000); }, true);
  };
  step();
}
function endFilm(finished = false) {
  if (!filmOn) return; filmOn = false; clearTimeout(filmTimer);
  $('#film').classList.remove('on'); $('#film').setAttribute('aria-hidden', 'true');
  $('#ui').style.visibility = ''; $('#labels').style.visibility = ''; $('#panel').classList.remove('hide');
  if (!finished) { flight = null; toExplore(true); }
  else renderPanel();
  controls.enabled = true;
}
function openFilmBox() {
  let d = $('#filmbox');
  if (!d) {
    d = document.createElement('div'); d.id = 'filmbox'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', 'Charter House launch film');
    d.innerHTML = `<div class="fb-frame"><div class="fb-top"><img src="${BASE}brand_charterhouse.png" alt="Charter House"><button class="fb-close" aria-label="Close the film">×</button></div><video playsinline controls preload="auto" poster="${BASE}charterhouse_film.jpg" src="${BASE}charterhouse_film.mp4"></video><div class="fb-foot">Charter House · 50–72 Churchgate · Stockport</div></div>`;
    document.body.appendChild(d);
    const close = () => { d.classList.remove('on'); d.querySelector('video').pause(); };
    d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('.fb-close')) close(); });
    addEventListener('keydown', (e) => { if (e.key === 'Escape' && d.classList.contains('on')) close(); });
  }
  d.classList.add('on'); const v = d.querySelector('video'); try { v.currentTime = 0; } catch (e) {} v.play().catch(() => {});
}
$('#btn-tour').onclick = openFilmBox;
// replay the opening: black screen with the logos, then the long glide in to the corner
function playIntro() {
  try { navStep('home'); } catch (e) {}
  const L = $('#loader'), card = L.querySelector('.lcard');
  if (!card.querySelector('.lbrik')) { const b = document.createElement('img'); b.className = 'lbrik'; b.src = BASE + 'brand_brik.png'; b.alt = 'Brik Studios'; card.appendChild(b); }
  L.classList.add('intro'); L.classList.remove('done'); $('#panel').classList.add('hide');
  setTimeout(() => {
    flight = null; S.mode = 'explore'; controls.enabled = true;
    if (PLANF) { camera.position.copy(HERO.pos).sub(HERO.tgt).multiplyScalar(2.6).add(HERO.tgt).add(new THREE.Vector3(0, 40, 0)); controls.target.copy(HERO.tgt); }
    else { camera.position.set(-150, 120, -170); controls.target.set(10, 4, 8); }
    camera.lookAt(controls.target);
    L.classList.add('done');
    flyTo(HERO.pos, HERO.tgt, reduceMotion ? 0.01 : 7.5, () => { $('#panel').classList.remove('hide'); renderPanel(); });
    setTimeout(() => L.classList.remove('intro'), 1500);
  }, 2600);
}
$('#btn-intro').onclick = playIntro;
$('#btn-all').onclick = () => { S.showAll = !S.showAll; $('#btn-all').setAttribute('aria-pressed', S.showAll); if (S.showAll && S.mode !== 'explore') navStep('home'); stillFrames = Math.max(stillFrames, 40); };
$('#fm-skip').onclick = () => endFilm(false);

// ------------------------------------------------------------------ gallery + list
const GALLERY = IS_SPG ? [] : IS_OSL ? [
  ['osl_hero', 'The corner of Syddall Street and Oldham Street'], ['osl_oldham', 'Oldham Street, with the entrance'], ['osl_court', 'The residents’ garden and the covered walkway'],
  ['osl_living', 'Kitchen and living room'], ['osl_shower', 'Shower room'],
] : IS_UBL ? [
  ['ubl_corner', 'The corner of St Petersgate and High Street'], ['ubl_garden', 'The residents’ garden and the extension entrance'], ['ubl_lightwell', 'The garden courtyard outside Plot 1'],
  ['ubl_loft', 'Plot 13: kitchen and living under the rooflights'], ['ubl_living', 'Kitchen and living in the converted building'], ['ubl_bed', 'Bedroom'], ['ubl_bath', 'Shower room'],
] : IS_PH ? [
  ['ph_front', 'The Print House on Wellington Street: Brik Studios’ new home'], ['ph_court', 'The residents’ garden and the walkways'], ['ph_kitchen', 'Kitchen and living, ground floor'],
  ['ph_top', 'Kitchen and living on the top floor, under the twin roof window'],
  ['ph_bed', 'Bedroom, black accents and oak'], ['ph_bath', 'Shower room in monochrome tile'],
] : [
  ['ext_corner', 'The corner of Churchgate and Harvey Street'], ['ext_churchgate', 'Churchgate, with St Mary’s Gate beyond'], ['ext_front', 'The Churchgate frontage and arched entrance'],
  ['ext_harvey', 'Harvey Street'], ['ext_courtyard', 'The residents’ courtyard'], ['int_living1', 'One bedroom: kitchen and living'], ['int_living2a', 'Two bedroom: living room'],
  ['int_living2b', 'Two bedroom: kitchen and dining'], ['int_bedroom', 'Bedroom'], ['int_bathroom', 'Shower room'],
];
let gi = 0;
// the Print House top floor (in the mansard) opens on its own CGI, the floors below on the ground-floor one
function phCGI(plot) { return unitByPlot.get(plot)?.floor === 4 ? 'ph_top' : 'ph_kitchen'; }
function openGallery(i = 0) { gi = i; $('#gallery').classList.add('on'); showG(); }
function showG() {
  const [k, cap] = GALLERY[gi];
  $('#g-img').src = `${BASE}cgi/${k}_${!PLANF && innerWidth * DPR > 2200 ? '4k' : '2k'}.jpg`;
  $('#g-img').onerror = () => { $('#g-img').onerror = null; $('#g-img').src = `${BASE}cgi/${k}_2k.jpg`; };
  $('#g-img').alt = cap; $('#g-cap').textContent = cap;
  document.querySelectorAll('#g-thumbs button').forEach((b, i) => b.setAttribute('aria-current', i === gi));
}
$('#g-thumbs').innerHTML = GALLERY.map(([k, c], i) => `<button aria-label="${c}"><img src="${BASE}cgi/${k}_2k.jpg" alt="" loading="lazy"></button>`).join('');
$('#g-thumbs').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; gi = [...b.parentNode.children].indexOf(b); showG(); };
$('#g-prev').onclick = () => { gi = (gi + GALLERY.length - 1) % GALLERY.length; showG(); };
$('#g-next').onclick = () => { gi = (gi + 1) % GALLERY.length; showG(); };
$('#btn-gallery').onclick = () => openGallery(0);
document.querySelectorAll('[data-close]').forEach(b => b.onclick = () => b.closest('.sheet').classList.remove('on'));
let lf = 'all';
function renderList() {
  const F = IS_UBL ? [['all', 'All'], ['available', 'Available'], ['old', 'Converted 1872 building'], ['ext', 'New-build extension'], ['corner', 'Corner']]
    : IS_OSL ? [['all', 'All'], ['available', 'Available'], ['1', 'Apartments'], ['3', 'Townhouses'], ['u160', 'Under £160k'], ['corner', 'Corner'], ['picks', 'Charlie’s picks']]
    : [['all', 'All'], ['available', 'Available'], ['1', 'One bedroom'], ['2', 'Two bedroom'], ['u190', 'Under £190k'], IS_PH ? ['park', 'Side block'] : ['park', 'Park facing'], ['corner', 'Corner'], ...(Object.keys(PICKS).length ? [['picks', 'Charlie’s picks']] : [])];
  $('#l-filters').innerHTML = F.map(([k, t]) => `<button class="chip" data-f="${k}" aria-pressed="${lf === k}">${t}</button>`).join('');
  const test = { all: () => true, available: u => u.status === 'Available', 1: u => u.beds === 1, 2: u => u.beds === 2, 3: u => u.beds === 3, u160: u => u.price < 160000 && u.status === 'Available', u190: u => u.price < 190000 && u.status === 'Available',
    old: u => !u.ext, ext: u => !!u.ext,
    park: u => IS_PH ? !!u.side : /Park/.test(u.note), corner: u => IS_UBL ? u.slot === 'w' : IS_PH ? (u.type === '2A' || u.type === '1C') : /[Cc]orner/.test(u.note) || (IS_OSL && u.plot === 1), picks: u => !!PICKS[u.plot] };
  const rows = UNITS.filter(test[lf] || test.all).sort((a, b) => lf === 'u190' || lf === 'u160' ? a.price - b.price : a.plot - b.plot);
  $('#l-body').innerHTML = rows.map(u => `<tr class="r" data-plot="${u.plot}"><td><b style="font-family:var(--f-display);font-size:17px">${u.plot}</b> <span style="color:var(--ink-3)">${u.apt}</span>${PICKS[u.plot] ? ' <span class="pick">Pick</span>' : ''}</td><td>${FLOORS[u.floor].name}</td><td>${u.beds} bed · ${u.type}</td><td>${u.sqft} sq ft</td><td style="color:var(--ink-2)">${u.note}</td><td>${isSold(u) ? '' : fmtGBP(u.price)}</td><td>${isSold(u) || IS_UBL ? '' : fmtGBP(rentFor(u, RK).pcm) + ' pcm'}</td><td><span class="status ${st(u).key}">${st(u).label}</span></td></tr>`).join('');
}
$('#l-filters').onclick = (e) => { const b = e.target.closest('[data-f]'); if (b) { lf = b.dataset.f; renderList(); } };
$('#l-body').onclick = (e) => { const r = e.target.closest('[data-plot]'); if (!r) return; $('#list').classList.remove('on'); if (S.mode === 'inside') closeInterior(); if (S.mode === 'view') closeView('leave'); toUnit(+r.dataset.plot); };
$('#btn-list').onclick = () => { renderList(); $('#list').classList.add('on'); };

// ------------------------------------------------------------------ hash routes (#floor-3, #plot-24, #inside-24, #view-24)
let routing = false;
function setHash(h) { if (routing) return; try { history.replaceState(null, '', h ? '#' + h : location.pathname + location.search); } catch (e) {} }
function route() {
  const h = (location.hash || '').slice(1); routing = true;
  let m;
  if ((m = h.match(/^floor-(g|[0-9])$/)) && (m[1] === 'g' || +m[1] < FLOORS.length)) toFloor(m[1] === 'g' ? 0 : +m[1]);
  else if ((m = h.match(/^plot-(\d+)$/)) && unitByPlot.has(+m[1])) toUnit(+m[1]);
  else if ((m = h.match(/^inside-(\d+)$/)) && unitByPlot.has(+m[1]) && ownPano(+m[1]) >= 0) openOwnPano(+m[1]);
  else if ((m = h.match(/^inside-(\d+)$/)) && unitByPlot.has(+m[1])) { toUnit(+m[1], false); if (PLANF) openGallery(Math.max(0, GALLERY.findIndex(g => g[0] === phCGI(+m[1])))); else stepInside(+m[1]); }
  else if ((m = h.match(/^view-(\d+)$/)) && unitByPlot.has(+m[1])) { toUnit(+m[1], false); seeView(+m[1]); }
  else if (h === 'gallery') openGallery(0);
  else if (h === 'stockport' && SK_ON) openSkTour();
  else if (h === 'film' && !PLANF) playFilm();
  routing = false;
  return !!h;
}
addEventListener('hashchange', () => { if (S.mode !== 'intro') route(); });

// zero-length normals (two faces of a thin pane folded onto the same vertices, or a sliver of paving) shade as NaN on some GPUs:
// give each such vertex the normal of a real face that uses it, or straight up if it has none
function fixNormals(root) {
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
  let fixed = 0;
  root.traverse((o) => {
    const g = o.geometry; if (!(o.isMesh || o.isInstancedMesh) || !g || !g.attributes.normal || !g.attributes.position || g.userData.normalsChecked) return;
    g.userData.normalsChecked = true;
    const N = g.attributes.normal, P = g.attributes.position, bad = new Set();
    for (let i = 0; i < N.count; i++) { const x = N.getX(i), y = N.getY(i), z = N.getZ(i); if (!(x * x + y * y + z * z > 1e-8)) bad.add(i); }
    if (!bad.size) return;
    const idx = g.index, tri = idx ? idx.count / 3 : P.count / 3, vi = (k) => idx ? idx.getX(k) : k;
    for (let t = 0; t < tri && bad.size; t++) {
      const i0 = vi(3 * t), i1 = vi(3 * t + 1), i2 = vi(3 * t + 2);
      if (!bad.has(i0) && !bad.has(i1) && !bad.has(i2)) continue;
      a.fromBufferAttribute(P, i0); b.fromBufferAttribute(P, i1); c.fromBufferAttribute(P, i2);
      n.subVectors(c, b).cross(a.clone().sub(b)); if (n.lengthSq() < 1e-14) continue; n.normalize();
      for (const i of [i0, i1, i2]) if (bad.has(i)) { N.setXYZ(i, n.x, n.y, n.z); bad.delete(i); fixed++; }
    }
    for (const i of bad) { N.setXYZ(i, 0, 1, 0); fixed++; }
    N.needsUpdate = true;
  });
  return fixed;
}

// ------------------------------------------------------------------ resize
function applyViewOffset() {
  const w = innerWidth, h = innerHeight;
  const vis = !$('#panel').classList.contains('hide') && !['view', 'inside', 'walk', 'entering', 'leaving'].includes(S.mode) && !filmOn;
  if (vis && w > 760) camera.setViewOffset(w, h, 190, 0, w, h);
  else if (vis) { const ph = $('#panel').getBoundingClientRect().height || 250; camera.setViewOffset(w, h, 0, Math.min(h * 0.3, ph * 0.5), w, h); }
  else camera.clearViewOffset();
}
function onResize() {
  const w = innerWidth, h = innerHeight;
  // a 360 and the walk-through keep their own wide view: resetting it here zoomed a 360 right in with no way back (Charlie, 18 Nov),
  // and the quality step below resizes too, so it happened on its own
  camera.aspect = w / h; if (S.mode === 'tour') camera.fov = tour.st.fov; else if (!['view', 'walk', 'entering', 'leaving', 'inside'].includes(S.mode)) camera.fov = baseFov(); applyViewOffset(); camera.updateProjectionMatrix();
  renderer.setSize(w, h, false); composer.setSize(w, h);
  if (gtao) gtao.setSize(w, h);
  bloom.setSize(w, h);
  interior.setAspect(w, h);
}
addEventListener('resize', onResize);

// ------------------------------------------------------------------ per-frame updates
const tmpV = new THREE.Vector3();
let lastHoverCheck = 0;
let ctxRooms = null;   // the backdrop Print House's windows, lit with the time of day
function updateHighlights(dt) {
  const k = 1 - Math.pow(0.002, dt);
  if (ctxRooms) { const U = ctxRooms.material.uniforms; U.uBright.value = roomBase * 0.85; if (U.uVar) U.uVar.value = tod === 'dusk' ? 1 : tod === 'golden' ? 0.5 : 0; }
  for (const [plot, mesh] of CH.unitRooms) {
    const u = unitByPlot.get(plot);
    let hi = 0, dim = 0;
    if (u) {
      if (S.mode === 'explore' && S.hoverFloor != null) { if (u.floor === S.hoverFloor) hi = 1.0; else dim = 0.45; }
      else if (S.mode === 'explore' && S.showAll) hi = 0.85;
      if ((S.mode === 'floor' || S.mode === 'unit') && (S.hoverPlot === plot || S.plot === plot)) hi = 0.9;
    }
    const U = mesh.material.uniforms;
    U.uHi.value += (hi - U.uHi.value) * k; U.uDim.value += (dim - U.uDim.value) * k;
    U.uBright.value = roomBase * (mesh.userData.bright ?? 1) * (u && u.status !== 'Available' && S.mode !== 'explore' ? 0.7 : 1);
    if (U.uVar) U.uVar.value = tod === 'dusk' ? 1 : tod === 'golden' ? 0.5 : 0;
    if (u) U.uHiColor.value.set(st(u).color);
  }
  for (const r of coreRoutes) r.visible = S.plot === r.userData.plot;
  if (unitTagGroup) for (const t of unitTags) {
    if (t.plot < 0) continue;
    const on = S.hoverPlot === t.plot || S.plot === t.plot;
    const shade = S.plot != null && !on;   // a unit is selected: shade the others so it pops
    const want = tintFor(t.plot, on, shade);
    t.mesh.material.color.lerp(want, STILL ? 1 : k);
    t.edge.material.opacity = on ? 1 : 0.6;
    if (t.veil) { const wv = S.plot != null && S.plot !== t.plot ? 0.68 : 0; t.veil.material.opacity += (wv - t.veil.material.opacity) * (STILL ? 1 : k); t.veil.visible = t.veil.material.opacity > 0.01; }
    const ring = t.edge.userData.ring; if (ring) { const want = S.plot === t.plot ? 1 : S.hoverPlot === t.plot ? 0.6 : unitByPlot.get(t.plot).status !== 'Available' ? 0.95 : 0; ring.material.opacity += (want - ring.material.opacity) * (STILL ? 1 : k); ring.visible = ring.material.opacity > 0.01; }
    t.el.classList.toggle('on', on);
    t.el.classList.toggle('dim', S.plot != null && !on);
  }
  {
    const hf = S.mode === 'explore' && !flight ? S.hoverFloor : null, all = S.showAll && S.mode === 'explore' && !flight;
    for (let fl = 0; fl < FLOORS.length; fl++) if ((all || hf === fl) && !unitGlow[fl]) buildUnitGlow(fl);
    unitGlow.forEach((g, f) => { if (!g) return; const want = all || hf === f ? 1 : 0; g.userData.v += (want - g.userData.v) * (STILL ? 1 : 1 - Math.pow(0.0005, dt)); g.visible = g.userData.v > 0.01; for (const it of g.userData.items) { it.fill.material.opacity = 0.16 * g.userData.v; it.lines.material.opacity = 0.95 * g.userData.v; } });
  }
  function buildUnitGlow(hf) {
    {
      const g = new THREE.Group(); g.userData.items = [];
      for (const u of floorUnits(hf)) {
        const [x0, z0, x1, z1] = PLANF ? [u.fp[0], -u.fp[3], u.fp[2], -u.fp[1]] : u.fp, e = 0.32, b0 = PLANF ? 0 : SY(), hy = u.house ? CH.houseFloors[Math.floor((u.plot - 1) / 3)] : hf * FH, y1 = u.house ? b0 + hy + 0.12 + 9.2 : b0 + (hf + 1) * FH - 0.12;
        // a flat whose windows run down past its floor (the Churchgate wing's first floor) glows down to the foot of the glass
        let y0 = b0 + hy + 0.12; if (!PLANF && CH.windows) for (const w of CH.windows) if (w.plot === u.plot && w.yb != null && w.yb - 0.1 < y0) y0 = w.yb - 0.1;
        const col = new THREE.Color(u.status === 'Available' ? '#f4d79a' : '#e3242b');
        let bg; if (u.poly && PLANF) bg = polyTagGeoms(u.poly, 0, 0.16, 0).glow(y0, y1); else { bg = new THREE.BoxGeometry(x1 - x0 + 2 * e - 0.12, y1 - y0, z1 - z0 + 2 * e - 0.12); bg.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }
        const fill = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
        const lines = new THREE.LineSegments(new THREE.EdgesGeometry(bg), new THREE.LineBasicMaterial({ color: col.clone().multiplyScalar(1.3), transparent: true, opacity: 0, toneMapped: false }));
        fill.renderOrder = 4; lines.renderOrder = 5; g.add(fill, lines); g.userData.items.push({ fill, lines });
      }
      if (PLANF) { g.position.copy(CH.group.position); g.quaternion.copy(CH.group.quaternion); }
      g.userData.v = 0; scene.add(g); unitGlow[hf] = g;
    }
  }
  floorGlow.forEach((g, f) => {
    const want = 0;   // each flat lights up yellow or red instead (unitGlow)
    g.v += (want - g.v) * (STILL ? 1 : 1 - Math.pow(0.0005, dt));
    g.mesh.visible = g.lines.visible = g.v > 0.01;
    g.mesh.material.opacity = 0.07 * g.v; g.lines.material.opacity = 0.95 * g.v;
  });
  const fillT = (S.mode === 'floor' || S.mode === 'unit') ? 0.7 : 0;   // gentle: at 2.2 the opened floor flared white (Charlie, 23 Nov: 'this really light white glare thing when you click')
  fill.intensity += (fillT - fill.intensity) * (STILL ? 1 : k);
  // section plane animation
  const ct = cutTarget > 500 ? 18 : cutTarget;
  CUT.constant += (ct - CUT.constant) * (STILL ? 1 : (1 - Math.pow(0.02, dt)));
  if (cutTarget > 500 && CUT.constant > 17.5) CUT.constant = 999;
}
const _tint = new THREE.Color(), _white = new THREE.Color(1, 1, 1);
function tintFor(plot, on, shade) {
  const u = unitByPlot.get(plot); const c = new THREE.Color(st(u).color);
  if (shade) return _tint.setRGB(0.3, 0.29, 0.28).clone();
  if (u.status === 'Reserved' || u.status === 'Sold') return _white.clone().lerp(c, on ? 0.9 : 0.8);   // sold: lit red   // reserved: unmistakably red
  if (shade) return _tint.setRGB(0.3, 0.29, 0.28).clone();
  return _white.clone().lerp(c, on ? 0.75 : u.status === 'Available' ? 0.32 : 0.55);
}
let occT = 0; const occRay = new THREE.Raycaster(); let occluders = null;
// ---- the number and price pinned on every flat in Show all, and on the floor you hover (Charlie, 30 Nov video: "the unit number
// above and then the price... 193K with a pound sign"; sold flats "don't have the price, just have unit number and then sold").
// Each pin sits on the side of the building the flat looks out of, in the middle of its windows, and follows the model as it turns;
// a pin shows only when that side faces you and nothing stands in front of it.
let allPins = null, pinT = 0;
const fmtK = (p) => '£' + Math.round(p / 1000) + 'K';
function buildAllPins() {
  allPins = [];
  { const css = document.createElement('style'); css.textContent = `.upin{position:absolute;left:0;top:0;pointer-events:none;display:none;text-align:center;line-height:1;white-space:nowrap;z-index:3;will-change:transform;text-shadow:0 1px 2px rgba(0,0,0,.9),0 0 10px rgba(0,0,0,.55)}
.upin b{display:block;font:700 17px/1 var(--f-display,Georgia,serif);color:#fff;letter-spacing:.01em}
.upin span{display:block;margin-top:3px;font:700 12.5px/1 var(--f-text,system-ui,sans-serif);letter-spacing:.03em;color:#ffd98a}
.upin i{display:block;width:7px;height:7px;margin:5px auto 0;border-radius:50%;background:#ffd98a;box-shadow:0 0 0 2px rgba(0,0,0,.45)}
.upin.sold b{font-size:14px;color:rgba(255,255,255,.82)}
.upin.sold span{font-size:10.5px;color:#ffe0e0;letter-spacing:.06em;text-transform:uppercase}
.upin.sold i{width:5px;height:5px;background:#ff6b6b}`; document.head.appendChild(css); }
  const ws = CH.windows || [];
  for (const u of UNITS) {
    // roof windows count too, by the way their slope faces: the top-floor flats facing St Joseph's have only Veluxes on that side,
    // and Show all left them with no pin from there (Charlie, 8 Dec video: "it doesn't show the Veluxes with the price")
    const mine = ws.filter(w => w.plot === u.plot && w.pos && w.normal && Math.hypot(w.normal.x, w.normal.z) > 0.2);
    if (!mine.length) continue;
    const groups = [];
    for (const w of mine) { const n = tmpV.set(w.normal.x, 0, w.normal.z).normalize().clone(); let g = groups.find(q => q.n.dot(n) > 0.8); if (!g) { g = { n, p: new THREE.Vector3(), k: 0 }; groups.push(g); } g.p.add(w.pos); g.k++; }
    for (const g of groups) {
      g.p.divideScalar(g.k).addScaledVector(g.n, 0.6);
      if (!PLANF) g.p.y = SY() + u.floor * FH + 1.5;   // Charter House: half way up the flat's storey
    }
    const sold = u.status !== 'Available';
    const el = document.createElement('div'); el.className = 'upin ' + (sold ? 'sold' : 'avail');
    el.innerHTML = `<b>${u.plot}</b><span>${sold ? st(u).label : fmtK(u.price)}</span><i></i>`;
    $('#labels').appendChild(el); allPins.push({ u, el, groups, best: null, hid: false });
  }
}
function updateAllPins() {
  const live = S.mode === 'explore' && !flight, all = S.showAll && live, hf = live ? S.hoverFloor : null;
  if (!all && hf == null) { if (allPins) for (const p of allPins) if (p.el.style.display !== 'none') p.el.style.display = 'none'; return; }
  if (!allPins) buildAllPins();
  camera.updateMatrixWorld();
  const w = innerWidth, h = innerHeight, occ = performance.now() - pinT > 300 && occluders;
  if (occ) pinT = performance.now();
  const cand = [];
  for (const p of allPins) {
    if (!all && p.u.floor !== hf) { p.el.style.display = 'none'; p.on = false; continue; }
    let best = null, bd = 0.15;
    for (const g of p.groups) { const d = tmpV.copy(camera.position).sub(g.p).normalize().dot(g.n) + (g === p.best ? 0.12 : 0); if (d > bd) { bd = d; best = g; } }
    if (!best) { p.el.style.display = 'none'; p.on = false; continue; }
    if (occ || best !== p.best) {
      const dir = best.p.clone().sub(camera.position), dist = dir.length(); dir.normalize();
      occRay.set(camera.position, dir); occRay.far = Math.max(0.1, dist - 0.4);
      p.hid = !!(occluders && occRay.intersectObjects(occluders, false).length); p.best = best;
    }
    tmpV.copy(best.p).project(camera);
    const sx = (tmpV.x + 1) / 2 * w, sy = (1 - tmpV.y) / 2 * h - 14;   // the dot, not the middle of the text, sits on the flat
    const vis = !p.hid && tmpV.z < 1 && sx > 8 && sx < w - 8 && sy > 64 && sy < h - 8 && !(sx < 340 && sy < 178);
    if (vis) cand.push({ p, sx, sy, z: tmpV.z }); else { p.el.style.display = 'none'; p.on = false; }
  }
  // no pin on top of another: the available flats first, then the nearest; a pin that would overlap one already placed waits
  // until you come closer (from far off only the free flats show)
  cand.sort((a, b) => (a.p.u.status !== 'Available') - (b.p.u.status !== 'Available') || (b.p.on ? 1 : 0) - (a.p.on ? 1 : 0) || a.z - b.z);
  const placed = [];
  for (const c of cand) {
    const el = c.p.el; if (el.style.display !== 'block') { el.style.display = 'block'; }
    const pw = c.p.pw || (c.p.pw = el.offsetWidth || 60), ph = c.p.ph || (c.p.ph = el.offsetHeight || 38);
    if (placed.some(q => Math.abs(q.x - c.sx) < (q.w + pw) / 2 + 3 && Math.abs(q.y - c.sy) < (q.h + ph) / 2 + 2)) { el.style.display = 'none'; c.p.on = false; continue; }
    placed.push({ x: c.sx, y: c.sy, w: pw, h: ph }); c.p.on = true; el.style.transform = `translate3d(${c.sx.toFixed(1)}px,${c.sy.toFixed(1)}px,0) translate(-50%,-50%)`;
  }
}
function updateLabels() {
  const w = innerWidth, h = innerHeight;
  const showLM = (S.mode === 'explore' && !flight) || S.mode === 'view' || (S.mode === 'tour' && !panoOn);
  // sales cards only from the overview distance: up close (street, garden) they would float through the buildings
  const cardsOK = S.area || S.mode === 'view' || (camera.position.distanceTo(controls.target) > 30 && camera.position.y - SY() > 12);
  if (!occluders) { occluders = []; CH.group.traverse(o => { if (o.isMesh && /brick|slate/.test(o.name) && !/brickLow/.test(o.name)) occluders.push(o); }); if (contextGroup) contextGroup.traverse(o => { if (o.isMesh && /ctx_(cBrick|cSlate|shed)/.test(o.name)) occluders.push(o); }); }
  if (performance.now() - occT > 350) {
    occT = performance.now();
    for (const l of lmEls) {
      const dir = l.p.clone().sub(camera.position); const dist = dir.length(); dir.normalize();
      occRay.set(camera.position, dir); occRay.far = dist - 1.5;
      l.hidden = occRay.intersectObjects(occluders, false).length > 0;
    }
  }
  const areaL = S.area && !flight;
  for (const l of lmEls) {
    tmpV.copy(l.p).project(camera);
    const lx = (tmpV.x + 1) / 2 * w, ly = (1 - tmpV.y) / 2 * h;
    const clear = S.mode === 'view' || S.mode === 'tour' || (ly > 70 && !(lx < 340 && ly < 130) && !(w > 760 && lx > w - 420) && !(S.area && w > 760 && lx < 360));
    const kindOK = !l.card ? !S.area : l.card.kind === 'regen' ? areaL : (l.card.id === 'charter' && !IS_PH && !S.area) ? false : cardsOK;
    const vis = (showLM || areaL) && kindOK && clear && (!l.hidden || l.card) && tmpV.z < 1 && Math.abs(tmpV.x) < 1.05 && Math.abs(tmpV.y) < 1.05;
    const range = l.card ? (S.area ? 2200 : 520) : 220;
    const op = vis ? Math.max(0, Math.min(1, 1.6 - camera.position.distanceTo(l.p) / range)) * (l.hidden ? (l.card && !S.area ? 0 : 0.55) : 1) : 0;
    l.el.style.opacity = op; l.el.style.pointerEvents = op > 0.2 ? '' : 'none';
    if (vis) l.el.style.transform = `translate(${lx}px, ${ly}px) translate(-50%, -50%)`;
    l.sx = lx; l.sy = ly; l.op = op;
    if (l === cardL) { if (op > 0.05) positionCard(); else if (!cardPinned) hideCard(); }
  }
  // de-clutter the place names: where two would overlap on screen, the nearer one stays and the other fades out
  // (Charlie, 16 Dec, on Venture House: labels stacked on top of each other; at 7 St Petersgate three sat in one pile)
  { const shown = [];
    for (const l of lmEls.filter(l => l.op > 0.05).sort((a, b) => camera.position.distanceToSquared(a.p) - camera.position.distanceToSquared(b.p))) {
      const bw = l.el.offsetWidth || 120, bh = l.el.offsetHeight || 30;
      if (shown.some(q => Math.abs(q.sx - l.sx) < (q.bw + bw) / 2 + 6 && Math.abs(q.sy - l.sy) < (q.bh + bh) / 2 + 4) && l !== cardL) { l.el.style.opacity = 0; l.el.style.pointerEvents = 'none'; continue; }
      l.bw = bw; l.bh = bh; shown.push(l);
    }
  }
  const panelOpen = !$('#panel').classList.contains('hide') && w > 760;
  for (const p of winPins) {
    tmpV.copy(p.p).project(camera);
    const sx = (tmpV.x + 1) / 2 * w, sy = (1 - tmpV.y) / 2 * h, vis = S.mode === 'unit' && tmpV.z < 1 && !(panelOpen && sx > w - 410) && sy > 64 && sx > 80;
    p.el.style.display = vis ? '' : 'none'; if (vis) { p.el.style.left = sx + 'px'; p.el.style.top = sy + 'px'; }
  }
  chrome2();
  const placed = [];
  for (const t of unitTags) {
    tmpV.copy(t.p).project(camera);
    const sx = (tmpV.x + 1) / 2 * w, sy = (1 - tmpV.y) / 2 * h;
    // keep tags clear of the brand block and the panel
    const vis = tmpV.z < 1 && !(sx < 340 && sy < 178) && !(panelOpen && sx > w - 410) && sy > 64;
    t.el.style.display = vis ? '' : 'none';
    t.sx = sx; t.sy = sy; t.vis = vis;
  }
  // de-overlap: lengthen the stem of a tag that would sit on top of another one
  for (const t of [...unitTags].filter(t => t.vis).sort((a, b) => (S.plot === a.plot) - (S.plot === b.plot) || b.sy - a.sy)) {
    const bw = t.bw || (t.bw = t.el.firstChild.offsetWidth || 130);
    let lift = 0;
    for (let guard = 0; guard < 6; guard++) {
      const top = t.sy - 30 - lift;
      const hit = placed.find(p => Math.abs(p.x - t.sx) < (p.w + bw) / 2 + 4 && Math.abs(p.y - top) < 30);
      if (!hit) break; lift = t.sy - 30 - (hit.y - 32);
    }
    placed.push({ x: t.sx, y: t.sy - 30 - lift, w: bw });
    if (t.sy - 44 - lift < (w <= 760 ? 210 : 70) || lift > 96) { t.el.style.display = 'none'; continue; }   // a tag lifted more than three rows up only stacked into a tower over the roofs (seen from far off)
    t.el.style.left = t.sx + 'px';
    t.el.firstChild.style.transform = `translateX(${Math.max(0, bw / 2 + 8 - t.sx) - Math.max(0, t.sx + bw / 2 + 8 - (panelOpen ? w - 410 : w))}px)`; t.el.style.top = t.sy + 'px';
    t.el.querySelector('.stem').style.height = (18 + lift) + 'px';
  }
  // floating floor tag at the pointer
  if (S.mode === 'explore' && S.hoverFloor != null && pointerIn) {
    const us = floorUnits(S.hoverFloor), a = avail(us);
    ftag.innerHTML = `<b>${FLOORS[S.hoverFloor].name}</b>${a.length} of ${us.length} available · click to open`;
    ftag.style.left = lastPointer.x + 'px'; ftag.style.top = lastPointer.y + 'px'; ftag.style.opacity = 1;
  } else ftag.style.opacity = 0;
}

// ------------------------------------------------------------------ adaptive quality
// Watches the real frame time and steps quality down (then gently back up) to stay smooth on any device.
let curDPR = DPR, adaptCool = 0, gtaoTried = false, adaptFrom = 0, slowRun = 0, goodRun = 0, upNeed = 3;
const adaptBuf = [];
const minDPR = Math.min(DPR, 1.15);   // never drop to a blurry picture
function setDPR(d) { curDPR = d; renderer.setPixelRatio(d); composer.setPixelRatio(d); onResize(); }
// Charlie, 18 Nov: the model sometimes opened blurry and stayed blurry until a reload. The first seconds are slow while shaders and
// textures load, which dropped the sharpness; it only came back above 77 frames a second, which a normal 60 Hz screen never shows.
// Now: wait 8 s after the model appears, judge on the middle frame of each batch (one hitch from a picture loading does not count),
// drop only after two slow batches in a row, and step back up whenever the view runs smooth at the screen's own rate.
function adapt(rawDt) {
  if (!CH || S.mode === 'inside' || document.hidden || rawDt > 0.5) return;
  const now = performance.now();
  if (!adaptFrom) adaptFrom = now + 8000;
  if (now < adaptFrom) return;
  adaptBuf.push(rawDt); if (adaptBuf.length < 30) return;
  const ms = adaptBuf.sort((a, b) => a - b)[15] * 1000; adaptBuf.length = 0;
  if (adaptCool-- > 0) return;
  const slow = ms > 28; slowRun = slow ? slowRun + 1 : 0;
  if (ms < 20) goodRun++; else goodRun = 0;
  if (slow && slowRun < 2) return;
  if (ms > 45 && curDPR > 1) { if (gtao) gtao.enabled = false; bloom.enabled = false; setDPR(1); adaptCool = 1; slowRun = 0; upNeed = Math.min(upNeed * 2, 40); return; }
  if (slow) {
    if (gtao && gtao.enabled) { gtao.enabled = false; }
    else if (curDPR > minDPR + 0.01) { setDPR(Math.max(minDPR, curDPR * 0.8)); upNeed = Math.min(upNeed * 2, 40); }
    else if (sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; }
    else if (bloom.enabled && Q !== 'low') bloom.enabled = false;
    adaptCool = 1; slowRun = 0;
  } else if (goodRun >= upNeed && curDPR < DPR - 0.01) { setDPR(Math.min(DPR, Math.max(minDPR, curDPR * 1.25))); goodRun = 0; adaptCool = 2; }
  else if (ms < ((S.mode === 'floor' || S.mode === 'unit') ? 20 : 11) && gtao && !gtao.enabled && !gtaoTried) { gtao.enabled = true; gtaoTried = true; adaptCool = 2; }   // contact shadows in the cut-away whenever there is headroom
}



// ------------------------------------------------------------------ build timeline: scroll from groundworks to handover
// Stages are indicative until the contractor's programme is loaded (dates replace the stage names when it is).
const BUILD_STAGES = IS_PH ? [
  [0, 'Site set-up and the dig'], [0.07, 'Rebar and concrete: the foundations and the core'], [0.15, 'The steel frame rises, floor by floor'], [0.3, 'The outside: brickwork and the big 8 ft windows'],
  [0.72, 'Steel walkways go on round the garden'], [0.86, 'The residents’ garden is planted'], [0.97, `Handover · ${SITE.completion}`],
] : [   // Charter House (Charlie): the dig, rebar and concrete, the steel frame, the outside, then handover in February 2028
  [0, 'Site set-up and the dig'], [0.07, 'Rebar and concrete: the foundations and the core'], [0.15, 'The steel frame rises, floor by floor'], [0.55, 'The outside: brickwork, stone and the gables'],
  [0.72, 'Glazing and the courtyard walkways'], [0.86, 'The courtyard garden is planted'], [0.97, 'Handover · February 2028'],
];
let crane = null, buildP = 1, buildPlay = 0;
function makeCrane() {
  const g = new THREE.Group(); g.name = 'crane';
  const yellow = new THREE.MeshStandardMaterial({ color: '#e8b62c', roughness: 0.55, metalness: 0.3 }), dark = new THREE.MeshStandardMaterial({ color: '#2a2a2a', roughness: 0.6 });
  const parts = [], bars = [];
  const H = 34, w = 1.6;
  for (const [x, z] of [[-w / 2, -w / 2], [w / 2, -w / 2], [w / 2, w / 2], [-w / 2, w / 2]]) { const b = new THREE.BoxGeometry(0.14, H, 0.14); b.translate(x, H / 2, z); parts.push(b); }
  for (let y = 0; y < H; y += 1.8) for (let k = 0; k < 4; k++) {   // lattice bracing
    const b = new THREE.BoxGeometry(0.06, 2.4, 0.06); b.rotateZ(0.72); const a = k * Math.PI / 2; b.translate(0, y + 0.9, -w / 2); b.rotateY(a); bars.push(b);
  }
  const jib = new THREE.BoxGeometry(42, 1.2, 1.1); jib.translate(12, H + 0.6, 0); parts.push(jib);
  const top = new THREE.BoxGeometry(0.3, 5, 0.3); top.translate(0, H + 2.5, 0); parts.push(top);
  const cab = new THREE.BoxGeometry(2.2, 2, 2); cab.translate(1.6, H - 1, 1.4);
  const cw = new THREE.BoxGeometry(4, 1.6, 1.6); cw.translate(-7.5, H - 0.3, 0);
  const line = new THREE.BoxGeometry(0.04, 14, 0.04); line.translate(20, H - 7, 0);
  const hook = new THREE.BoxGeometry(0.5, 0.6, 0.5); hook.translate(20, H - 14.3, 0);
  g.add(new THREE.Mesh(mergeGeometries([...parts, ...bars].map(x => x.index ? x.toNonIndexed() : x), false), yellow));
  g.add(new THREE.Mesh(mergeGeometries([cab, cw, line, hook].map(x => x.index ? x.toNonIndexed() : x), false), dark));
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
// the construction stages under the brick (Charlie: the dig, rebar and concrete, the steel frame, then the outside): an
// excavated pad, a concrete raft with its rebar mat, then a steel frame with concrete floor slabs rising level by level ahead of
// the brickwork, which follows it up; the rig is hidden once the outside is complete
let buildRig = null;
function makeBuildRig() {
  const grp = new THREE.Group(); grp.name = 'buildRig';
  const base = SY(), nf = IS_PH ? CH.NF : 4, fh = IS_PH ? CH.FH : FLOOR_H;
  let polys, W3;
  if (IS_PH) {
    const P = PH_PLAN, S = P.SIDE;
    polys = [[[0, 0], [P.UW, 0], [P.UW, P.WING[1]], [P.WING[2], P.WING[1]], [P.WING[2], P.WING[3]], [P.UW, P.WING[3]], [P.UW, P.D], [0, P.D]],
      [phSide(0, 0), phSide(S.S, 0), phSide(S.S, S.T), phSide(0, S.T)]];
    W3 = (u, y, v) => CH.local(u, y, v);
  } else {
    polys = [[[0, 0], [10.9, 0], [10.9, -0.34], [22.61, -0.34], [22.61, 11.03], [11.7, 11.03], [11.7, 21.27], [0.34, 21.27], [0.34, 9.2], [0, 9.2]]];
    W3 = (x, y, z) => new THREE.Vector3(x, base + y, z);
  }
  const inside = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > z) !== (P[j][1] > z) && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
  const mat = {
    earth: new THREE.MeshStandardMaterial({ color: '#5b4632', roughness: 1 }), rebar: new THREE.MeshStandardMaterial({ color: '#8a4b2a', roughness: 0.7, metalness: 0.4 }),
    conc: new THREE.MeshStandardMaterial({ color: '#b9b6b0', roughness: 0.95 }), steel: new THREE.MeshStandardMaterial({ color: '#5d6266', roughness: 0.5, metalness: 0.6 }),
  };
  const bar = (A, B, w, h, list) => {   // a box from A to B (world points), w wide, h tall
    const d = new THREE.Vector3().subVectors(B, A), L = d.length(); if (L < 0.05) return;
    const g = new THREE.BoxGeometry(L, h, w); g.rotateY(Math.atan2(-d.z, d.x)); g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2); list.push(g);
  };
  const slabFor = (P, y, t) => {   // a slab over the plan polygon at height y (in the frame's own units), t thick
    const g = new THREE.BufferGeometry(), pos = [];
    const sh = new THREE.Shape(P.map(([a, b]) => new THREE.Vector2(a, b))), tris = THREE.ShapeUtils.triangulateShape(sh.getPoints(), []);
    for (const [i, j, k] of tris) for (const yy of [y, y - t]) for (const q of (yy === y ? [i, j, k] : [i, k, j])) { const w = W3(P[q][0], yy, P[q][1]); pos.push(w.x, w.y, w.z); }
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], a0 = W3(a[0], y - t, a[1]), a1 = W3(a[0], y, a[1]), b0 = W3(b[0], y - t, b[1]), b1 = W3(b[0], y, b[1]); pos.push(...a0.toArray(), ...b0.toArray(), ...b1.toArray(), ...a0.toArray(), ...b1.toArray(), ...a1.toArray()); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
  };
  // the dig and the raft
  const dig = [], raft = [], mesh = [];
  for (const P of polys) {
    dig.push(slabFor(P, -0.05, 0.6));
    raft.push(slabFor(P, 0.25, 0.3));
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [a, b] of P) { x0 = Math.min(x0, a); z0 = Math.min(z0, b); x1 = Math.max(x1, a); z1 = Math.max(z1, b); }
    for (let a = x0 + 0.3; a < x1; a += 0.6) { let r = null; for (let b = z0 + 0.1; b <= z1; b += 0.25) { const ok = inside(P, a, b); if (ok && !r) r = b; if ((!ok || b + 0.25 > z1) && r !== null) { bar(W3(a, 0.3, r), W3(a, 0.3, b), 0.03, 0.03, mesh); r = null; } } }
    for (let b = z0 + 0.3; b < z1; b += 0.6) { let r = null; for (let a = x0 + 0.1; a <= x1; a += 0.25) { const ok = inside(P, a, b); if (ok && r === null) r = a; if ((!ok || a + 0.25 > x1) && r !== null) { bar(W3(r, 0.3, b), W3(a, 0.3, b), 0.03, 0.03, mesh); r = null; } } }
  }
  const M1 = (list, m, name) => { if (!list.length) return null; const o = new THREE.Mesh(mergeGeometries(list.map(g => g.index ? g.toNonIndexed() : g), false), m); o.name = name; o.castShadow = o.receiveShadow = true; grp.add(o); return o; };
  const lv = { dig: M1(dig, mat.earth, 'dig'), raft: M1(raft, mat.conc, 'raft'), rebar: M1(mesh, mat.rebar, 'rebar'), levels: [] };
  // the frame: a column grid inside the plan and at its corners, edge beams and a concrete slab at every floor
  for (let k = 0; k < nf; k++) {
    const st = [], sl = [], y0 = k * fh + 0.3, y1 = (k + 1) * fh + 0.3;
    for (const P of polys) {
      let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9; for (const [a, b] of P) { x0 = Math.min(x0, a); z0 = Math.min(z0, b); x1 = Math.max(x1, a); z1 = Math.max(z1, b); }
      const cols = P.map(q => q.slice());
      for (let a = x0 + 3; a < x1 - 1; a += 5.8) for (let b = z0 + 3; b < z1 - 1; b += 5.8) if (inside(P, a, b)) cols.push([a, b]);
      for (const [a, b] of cols) { const A = W3(a, y0, b); const g = new THREE.BoxGeometry(0.26, y1 - y0, 0.26); g.translate(A.x, (W3(a, y0, b).y + W3(a, y1, b).y) / 2, A.z); st.push(g); }
      for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; bar(W3(a[0], y1 - 0.2, a[1]), W3(b[0], y1 - 0.2, b[1]), 0.22, 0.4, st); }
      for (let b = z0 + 3; b < z1 - 1; b += 5.8) { let r = null; for (let a = x0; a <= x1 + 0.01; a += 0.5) { const ok = inside(P, a, b); if (ok && r === null) r = a; if ((!ok || a + 0.5 > x1) && r !== null) { bar(W3(r, y1 - 0.2, b), W3(a, y1 - 0.2, b), 0.2, 0.36, st); r = null; } } }
      if (k < nf - 1) sl.push(slabFor(P, y1, 0.25));
    }
    lv.levels.push({ steel: M1(st, mat.steel, 'steel' + k), slab: M1(sl, mat.conc, 'slab' + k) });
  }
  grp.userData = lv; scene.add(grp); return grp;
}
function setBuild(p) {
  buildP = p = THREE.MathUtils.clamp(p, 0, 1);
  const base = SY(), top = IS_PH ? base + CH.FH * CH.NF + 2 : base + 4 * FLOOR_H + 5;
  // the outside follows the frame up: brick from 30% to 62%, the frame ahead of it from 15% to 47%
  const rise = THREE.MathUtils.smoothstep(p, 0.3, 0.62);
  if (p >= 0.995) setCut(999); else { cutTarget = p < 0.3 ? base - 0.5 : base + 0.3 + (top - base) * rise; CUT.constant = cutTarget; }
  if (!buildRig) { try { buildRig = makeBuildRig(); } catch (e) { console.warn('build rig', e); buildRig = new THREE.Group(); buildRig.userData = { levels: [] }; } }
  {
    const R = buildRig.userData, on = p < 0.66, fr = THREE.MathUtils.smoothstep(p, 0.15, 0.47), nLv = R.levels.length, shown = Math.ceil(fr * nLv - 1e-6);
    buildRig.visible = on;
    if (R.dig) R.dig.visible = p < 0.3; if (R.rebar) R.rebar.visible = p >= 0.07 && p < 0.11; if (R.raft) R.raft.visible = p >= 0.11;
    R.levels.forEach((L, k) => { const v = p >= 0.15 && k < shown; if (L.steel) L.steel.visible = v; if (L.slab) L.slab.visible = v && k < shown - 1 + (fr >= 1 ? 1 : 0); });
  }
  const glazed = p > 0.6, walk = p > 0.72, garden = p > 0.86;
  if (CH.meshes.glass) CH.meshes.glass.visible = glazed;
  CH.unitRooms.forEach(r => r.visible = glazed);
  for (const k of ['steel', 'deck', 'balGlass', 'red']) if (CH.meshes[k] && (IS_PH || k !== 'steel')) CH.meshes[k].visible = walk;
  if (IS_PH) { for (const k of ['lawn', 'path', 'planter', 'soil', 'oak']) if (CH.meshes[k]) CH.meshes[k].visible = garden; }
  else if (courtyard) courtyard.visible = garden;
  if (!crane) { crane = makeCrane(); scene.add(crane); const c = IS_PH ? CH.local(17, 0, 23.5) : new THREE.Vector3(26, 0, 24); crane.position.set(c.x, groundAt(c.x, c.z), c.z); crane.rotation.y = IS_PH ? 2.6 : -2.3; }
  crane.visible = p < 0.9;
  crane.rotation.y += 0;   // slewing is driven from the loop while playing
  let label = BUILD_STAGES[0][1]; for (const [k, t] of BUILD_STAGES) if (p >= k) label = t;
  $('#bb-stage').textContent = label; $('#bb-pct').textContent = Math.round(p * 100) + '%'; $('#bb-range').value = Math.round(p * 1000);
  stillFrames = Math.max(stillFrames, 3);
}
function openBuild() {
  if (S.mode !== 'explore') toExplore(false);
  $('#buildbar').hidden = false; $('#btn-build').setAttribute('aria-pressed', 'true'); $('#panel').classList.add('hide');
  $('#bb-ticks').innerHTML = (IS_PH ? ['Dig', 'Concrete', 'Steel', 'Outside', 'Walkways', 'Handover'] : ['Dig', 'Concrete', 'Steel', 'Outside', 'Garden', 'Handover']).map(t => `<span>${t}</span>`).join('');
  $('#hint').style.opacity = 0; setBuild(0.08); buildPlay = 1;
}
function closeBuild() {
  buildPlay = 0; $('#buildbar').hidden = true; $('#btn-build').setAttribute('aria-pressed', 'false');
  setBuild(1); if (crane) crane.visible = false; $('#panel').classList.remove('hide'); $('#hint').style.opacity = '';
}
$('#btn-build').onclick = () => $('#buildbar').hidden ? openBuild() : closeBuild();
$('#bb-close').onclick = closeBuild;
$('#bb-range').addEventListener('input', (e) => { buildPlay = 0; setBuild(+e.target.value / 1000); });
$('#bb-play').onclick = () => { if (buildP >= 0.995) setBuild(0); buildPlay = buildPlay ? 0 : 1; };


// ------------------------------------------------------------------ photoreal 360° panoramas (path-traced offline) shown on a sphere round the eye
const panoScene = new THREE.Scene();
const panoSphere = (() => {
  const g = new THREE.SphereGeometry(40, 96, 48); g.scale(-1, 1, 1);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff, depthWrite: false, toneMapped: false, fog: false }));
  m.rotation.y = -Math.PI / 2; panoScene.add(m); return m;
})();
const panoCache = new Map(); let panoOn = false, panoReq = 0;
function loadPano(url) {
  if (!panoCache.has(url)) panoCache.set(url, new Promise((res, rej) => new THREE.TextureLoader().load(BASE + url, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; res(t); }, undefined, rej)));
  return panoCache.get(url);
}
// the showcase rooms also come at double resolution (8K): shown first at 4K, then swapped for the sharp one on screens and GPUs that can take it;
// only the room on screen keeps its 8K texture (each is ~180 MB of video memory)
let panoHD = null;
const HD_OK = (() => { try { return renderer.capabilities.maxTextureSize >= 8192 && Math.min(screen.width, screen.height) >= 700 && !(navigator.connection && navigator.connection.saveData); } catch (e) { return false; } })();
async function showPano(url, hd = null) {
  const req = ++panoReq;
  const dropHD = () => { if (panoHD && panoHD.url !== hd) { panoHD.tex.dispose(); panoHD = null; } };
  if (!url) { panoOn = false; dropHD(); return; }
  try { const t = await loadPano(url); if (req !== panoReq) return; panoSphere.material.map = (panoHD && panoHD.url === hd) ? panoHD.tex : t; panoSphere.material.needsUpdate = true; dropHD(); panoOn = true; stillFrames = Math.max(stillFrames, 3); }
  catch (e) { console.warn('pano', url, e); }
  if (hd && HD_OK && !(panoHD && panoHD.url === hd)) new THREE.TextureLoader().load(BASE + hd, (t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true;
    if (req !== panoReq) { t.dispose(); return; }
    if (panoHD) panoHD.tex.dispose(); panoHD = { url: hd, tex: t };
    panoSphere.material.map = t; panoSphere.material.needsUpdate = true; stillFrames = Math.max(stillFrames, 3);
  }, undefined, (e) => console.warn('pano hd', hd, e));
}

// ------------------------------------------------------------------ 360° walk-around (Nifty-style fixed spots) and the walk to the front door
const tour = createTour({ camera, fader: $('#tfade') });
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const eyeAt = (x, z, h = 1.65) => V3(x, groundAt(x, z) + h, z);
let SPOTS = [], spotPins = [], clayForTour = false;
let PANO_INDEX = [];   // photoreal panoramas present in assets/pano (index.json, written when they are rendered)
const T = { spot: -1, prev: null, door: null };
const INNER360 = ['courtyard', 'walkway', 'garden', 'garden2', 'walk1', 'walktop'];   // 360s inside the site keep the natural lens; street 360s open at 110 deg (Charlie, 16 Dec)
function buildSpots() {
  if (IS_SPG) {
    // DRAFT street 360 points (16 Dec, planned for the photoreal renders): eye height on St Petersgate and the bridge, then raised
    // points well back from the walls on every side, as the Print House and Charter House (Charlie, 16 Dec)
    const L = (u, y, v) => CH.local(u, y, v), eye = (p) => { p.y = groundAt(p.x, p.z) + 1.65; return p; };
    SPOTS = [
      { id: 'front', name: 'St Petersgate', at: eye(L(-9.5, 0, -5.9)), look: L(3, 7, -5.9), note: 'Across St Petersgate from the front door: the Victorian front, with Underbank Lofts next door.' },
      { id: 'bridge', name: 'St Petersgate Bridge', at: V3(-188.5, -4.95, 88), look: L(0, 7, -6), note: 'On the 1868 cast-iron bridge over Little Underbank, a minute from the front door.', glide: false },
      { id: 'frontup', name: 'Above St Petersgate', at: L(-9, 12, 3), look: L(8, 6, -6), note: 'About 12 m up over St Petersgate: the front, Underbank Lofts and the street.', glide: false },
      { id: 'yardup', name: 'The courtyard side, from above', at: L(30, 23, 19), look: L(18, 7, -3), note: 'About 23 m up over the yard behind Underbank Lofts: the courtyard side and the stair tower.', glide: false },
      { id: 'swup', name: 'The long side, from above', at: L(19, 14, -26), look: L(19, 8, -11), note: 'About 14 m up over the low roofs to the south-west: the two rows of arched windows.', glide: false },
      { id: 'eastup', name: 'The east end, from the air', at: L(54, 16, -8), look: L(36, 8, -7), note: 'About 16 m up beyond the gabled east end.', glide: false },
      { id: 'spghigh', name: 'High above 7 St Petersgate', at: L(-32, 30, -38), look: L(18, 4, -6), note: 'About 30 m up: 7 St Petersgate, Underbank Lofts, the Underbanks and St Petersgate Bridge.', glide: false },
    ];
  } else if (IS_OSL || IS_UBL) { SPOTS = []; }
  else if (IS_PH) {
    const L = (u, y, v) => CH.local(u, y, v), F = FLOOR_H;
    SPOTS = [
      { id: 'junction', name: 'By the offices', at: eyeAt(-18.0, 197.97), look: V3(-28.55, groundAt(-28.55, 202.95) + 3.5, 202.95), note: 'The corner of Fletcher Street and Wellington Street, outside The Print House offices, Brik Studios’ new home. The Print House is behind it.' },
      { id: 'wellington', name: 'Wellington Street', at: eyeAt(-9.5, 205), look: V3(-26.5, groundAt(-26.5, 213) + 5, 213), note: 'The Print House offices on Wellington Street, Brik Studios’ new home, with the apartments behind.' },
      { id: 'garden', name: 'Residents’ garden', at: L(13.6, 1.65, 21.4), look: L(14, 4.5, 11.6), note: 'The private garden, with the walkways and front doors wrapped round it.' },
      { id: 'garden2', name: 'By the side block', at: L(10.4, 1.65, 15.2), look: L(21, 5, 12), note: 'Gravel paths, birch trees and loose planting, as in the 21 Living CGIs.' },
      { id: 'walk1', name: 'First-floor walkway', at: L(22.2, F * 2 + 1.65, 12.3), look: L(6.5, F * 2 + 1.4, 12.3), note: 'Your own front door off an open steel walkway, looking down into the garden.', glide: false },
      { id: 'walktop', name: 'Top-floor walkway', at: L(7.4, F * 4 + 1.65, 12.3), look: L(22, F * 4 + 1.0, 13.4), note: 'The top floor: 2.7 m ceilings (2.4 m below) and twin roof windows in every apartment.', glide: false },
      { id: 'stjoseph', name: 'St Joseph’s side', at: L(13.5, 1.65, -11), look: L(16, 1.5, 0), note: 'Every apartment’s big 8 ft window faces this way: St Joseph’s Church and the primary school.' },
      { id: 'fletcher', name: 'Fletcher Street', at: L(-9.5, 1.65, 19), look: L(-1, 6, 21), note: 'The side block sits back behind a hedge and a cobbled wall.' },
      { id: 'roof', name: 'Above the roof', at: L(14, F * 5 + 12, 8), look: L(-60, 10, -40), note: 'Drag round: the viaduct, the town centre and the hills beyond.', glide: false },
      // raised street 360s, further back from the walls and wider (Charlie, 16 Dec: yes to all six cards); the eye-height ones above are kept
      { id: 'carpark', name: 'St Joseph’s, from above', at: V3(-86.57, 6.79, 200.17), look: V3(-60.3, 3, 208.82), note: 'About 7 m up over the St Joseph’s car park, well back from the building: the whole apartment block and the church.', glide: false },
      { id: 'drone', name: 'The back corner, from the air', at: V3(-77.12, 9.77, 186.04), look: V3(-56.81, 3, 204.15), note: 'About 10 m up over the back corner of the site: the block, the Fletcher Street bend and the garden trees.', glide: false },
      { id: 'wellup', name: 'Above Wellington Road', at: V3(-25.56, 9.73, 233.39), look: V3(-33.33, 3, 210.51), note: 'About 10 m up over Wellington Road: The Courtyard and The Print House offices.', glide: false },
      { id: 'fletchup', name: 'Above Fletcher Street', at: V3(-50.65, 5.12, 182.65), look: V3(-51.04, 4, 206.73), note: 'About 5 m up on the Fletcher Street bend: the side of the block and its front door.', glide: false },
      { id: 'phhigh', name: 'High above The Print House', at: V3(-77.41, 22.91, 199.08), look: V3(-50.35, 2, 209.82), note: 'About 28 m up: The Print House, St Joseph’s and the town round them.', glide: false },
    ];
    for (const sp of SPOTS) if (!['walk1', 'walktop', 'roof'].includes(sp.id) && ['stjoseph', 'fletcher'].includes(sp.id)) sp.at.y = groundAt(sp.at.x, sp.at.z) + 1.65;
  } else {
    const F = FLOOR_H;
    SPOTS = [
      { id: 'corner', name: 'Churchgate corner', at: eyeAt(-9.89, -11.31), look: V3(6, 7, 6), note: 'Across the junction from the corner apartments, which look straight down Churchgate.' },
      { id: 'park', name: 'By the play park', at: eyeAt(16, -15.5), look: V3(14, 6.5, 2), note: 'The park-facing apartments look out over these trees and the new play area.' },
      { id: 'arch', name: 'The entrance', at: eyeAt(8.9, -3.4), look: V3(8.9, 2.6, 0.6), fovAdd: 6, note: 'The arched entrance on Churchgate, through to the residents’ courtyard.' },
      { id: 'harvey', name: 'Harvey Street', at: eyeAt(-10, 26), look: V3(2, 6.5, 10), note: 'St Mary’s Gate on one side, Charter House on the other.' },
      { id: 'brewery', name: 'Robinsons Brewery', at: eyeAt(-8.2, 33.6), look: V3(-30, 8, 50), note: 'Round the corner from Charter House: Robinsons’ Unicorn Brewery, brewing in Stockport since 1849.', glide: false },
      { id: 'smg', name: 'Outside St Mary’s Gate', at: eyeAt(-21, -2), look: V3(4, 6.5, 8),   // on the Churchgate pavement in front of it (the old point, z 3, was inside the building since it moved back on 6 Nov)
      note: 'Brik sold every apartment in St Mary’s Gate. It is fully let, above its rent forecast.' },
      { id: 'courtyard', name: 'Residents’ courtyard', at: V3(18.6, 1.6, 15.4), look: V3(12, 2.3, 11.4), fovAdd: 10, note: 'The private courtyard, with the walkways to every front door.', glide: false },
      { id: 'walkway', name: 'Top-floor walkway', at: V3(20.2, 3 * F + 1.65, 11.8), look: V3(12.5, 3 * F + 1.3, 11.9), note: 'Townhouse-style front doors off an open walkway, not a hotel corridor.', glide: false },
      { id: 'church', name: 'Down Churchgate from St Mary’s', at: eyeAt(-104, -7.8),   // 9 m further down Churchgate (Charlie, 19 Nov)
         look: V3(8, 7, 2), note: 'Stockport’s oldest church behind you, Charter House at the end of the street.', glide: false },
      { id: 'market', name: 'Market Place', at: eyeAt(-136, -14), look: V3(-160, 5.5, -4), note: 'The 1861 Market Hall, two minutes’ walk from your front door.', glide: false },
      // raised street 360s, further back from the walls (Charlie, 16 Dec: the same as the Print House), the eye-height ones kept
      { id: 'cornerup', name: 'Above the Churchgate car park', at: V3(-10, 9.36, -24), look: V3(4, 3, 2), note: 'About 10 m up over the car park across Churchgate: the corner of Charter House, St Mary’s Gate and St Mary’s.', glide: false },
      { id: 'parkup', name: 'Above the play park', at: V3(20, 10.6, -18), look: V3(14, 4, 10), note: 'About 10 m up over the new play park: the whole Churchgate front of Charter House.', glide: false },
      { id: 'reardrone', name: 'The back corner, from the air', at: V3(30, 13.7, 48), look: V3(14, 3, 10), note: 'About 15 m up over the car park behind: the back of Charter House and its courtyard.', glide: false },
      { id: 'harveyup', name: 'Above Harvey Street', at: V3(-6, 7.48, 40), look: V3(6, 3, 14), note: 'About 9 m up over Harvey Street, by the brewery: the Harvey Street side of Charter House.', glide: false },
      { id: 'chhigh', name: 'High above Charter House', at: V3(0, 27.24, -20), look: V3(14, 2, 10), note: 'About 28 m up: Charter House, the play park, St Mary’s and the town round them.', glide: false },
    ];   // 'Above the roof' removed (Charlie, 18 Nov)
  }
  // photoreal path-traced 360s of the rooms (rendered offline from this model; listed in assets/pano/index.json)
  for (const p of PANO_INDEX) {
    if (p.plot != null && st(unitByPlot.get(p.plot) || {}).key === 'sold') continue;   // no room 360s for a sold flat (Charlie's rule)
    if (p.spot) { const sp = SPOTS.find((q) => q.id === p.spot); if (sp) { sp.pano = `pano/${p.file}.jpg?v=${p.v || 1794803000}`; sp.hd = !!p.hd; sp.glide = false; sp.note = sp.note + ' Photoreal 360°: drag to look round.'; } continue; }   // a street spot with its own photoreal 360
    SPOTS.push({ id: 'pano-' + p.file, name: p.name, at: V3(...p.pos), look: V3(...p.look), pano: `pano/${p.file}.jpg?v=${p.v || 1794803000}`, hd: !!p.hd, glide: false, type: p.type, plot: p.plot, room: p.room || p.name, note: p.note || 'Photoreal 360°. Drag to look round.' });
  }
  const LINKS = IS_SPG ? {"front": ["frontup", "bridge", "spghigh"], "bridge": ["front", "frontup"], "frontup": ["front", "spghigh", "swup", "yardup"], "yardup": ["frontup", "eastup", "spghigh"], "swup": ["frontup", "eastup", "spghigh"], "eastup": ["yardup", "swup", "spghigh"], "spghigh": ["frontup", "yardup", "swup", "eastup"]} : {"carpark": ["stjoseph", "drone", "phhigh", "fletchup"], "drone": ["carpark", "fletchup", "phhigh"], "phhigh": ["carpark", "drone", "fletchup", "wellup"], "fletchup": ["fletcher", "drone", "junction", "phhigh"], "wellup": ["wellington", "junction", "phhigh"], "cornerup": ["corner", "parkup", "chhigh", "harveyup"], "parkup": ["park", "cornerup", "chhigh", "reardrone"], "reardrone": ["parkup", "chhigh", "harveyup"], "harveyup": ["harvey", "cornerup", "reardrone", "chhigh"], "chhigh": ["cornerup", "parkup", "reardrone", "harveyup"], "junction": ["wellington", "fletcher", "wellup", "fletchup"], "wellington": ["junction", "wellup"], "garden": ["garden2", "walk1", "walktop"], "garden2": ["garden", "walk1"], "walk1": ["garden", "walktop"], "walktop": ["garden", "walk1"], "stjoseph": ["fletcher", "carpark"], "fletcher": ["stjoseph", "junction", "fletchup"], "roof": [], "corner": ["park", "arch", "harvey", "smg", "cornerup"], "park": ["corner", "arch", "parkup"], "arch": ["corner", "park", "parkup"], "harvey": ["smg", "corner", "brewery", "harveyup"], "brewery": ["harvey"], "smg": ["harvey", "corner"], "courtyard": ["walkway"], "walkway": ["courtyard"], "church": [], "market": []};   // the spots you can actually see from each spot (pins never show through walls)
  for (const sp of SPOTS) sp.links = LINKS[sp.id] || [];
  mark360();
  spotPins = SPOTS.map((sp, i) => { const el = document.createElement('button'); el.className = 'spin'; el.style.opacity = 0; el.style.pointerEvents = 'none'; el.innerHTML = `<span>${sp.name}</span><i></i>`; el.onclick = () => goSpot(i, null, true); $('#labels').appendChild(el); return el; });
  // the street spots with a photoreal 360 get a picture (assets/spots/<id>.jpg, from spot_thumbs.py) in the strip on the landing view
  // and on their chip in the walk-around
  const THUMBS = ['corner', 'park', 'arch', 'courtyard', 'walkway', 'harvey', 'brewery', 'church', 'market', 'junction', 'stjoseph', 'carpark', 'drone', 'wellup', 'fletchup', 'phhigh', 'cornerup', 'parkup', 'reardrone', 'harveyup', 'chhigh'];   // (smg: its 360 needs re-rendering first)
  const thumb = (sp) => sp.pano && THUMBS.includes(sp.id) ? `assets/spots/${sp.id}.jpg?v=1796680000` : null;
  // the strip lists the street and courtyard 360s only: a home's rooms are reached from its own room buttons, never another
  // home's (Charlie, 19 Nov: "you'd never jump into another apartment's living room on a call")
  $('#t-spots').innerHTML = SPOTS.map((sp, i) => sp.plot != null ? '' : `<button data-spot="${i}" aria-pressed="false">${thumb(sp) ? `<img src="${thumb(sp)}" alt="" loading="lazy">` : '<i></i>'}${sp.name}</button>`).join('');
  const looks = SPOTS.map((sp, i) => [sp, i]).filter(([sp]) => thumb(sp));
  $('#lk-row').innerHTML = looks.map(([sp, i]) => `<button data-spot="${i}" title="${sp.note.replace(/"/g, '&quot;')}"><img src="${thumb(sp)}" alt="" loading="lazy"><span>${sp.name}</span></button>`).join('');
  LOOKS_ON = looks.length >= 3;
}
let LOOKS_ON = false, looksShown = null, looksTick = 0;
// the strip can be tucked away so it doesn't cover the building (Charlie, 11 Nov); the choice is remembered on this device
let looksMin = false; try { looksMin = localStorage.getItem('ch3d.looksMin') === '1'; } catch (e) {}
function setLooksMin(m) { looksMin = m; $('#looks').classList.toggle('min', m); const b = $('#lk-min'); b.setAttribute('aria-expanded', String(!m)); b.setAttribute('aria-label', m ? 'Show the 360° views' : 'Hide the 360° views'); try { localStorage.setItem('ch3d.looksMin', m ? '1' : '0'); } catch (e) {} }
setLooksMin(looksMin);
// the views stack tucks away the same way (Charlie, 19 Nov: handy on a call when it should not be on the screen)
{
  const V = $('#views'), vl = V && V.querySelector('.vl');
  if (V && vl) {
    const st = document.createElement('style');
    st.textContent = `.views .vw-head{display:flex;align-items:center;gap:8px}
.views .vw-min{display:inline-grid;place-items:center;width:24px;height:24px;padding:0 !important;margin-left:auto;border-radius:50%;background:transparent;border:1px solid var(--line);color:var(--ink);cursor:pointer;flex:none;height:24px !important}
.views .vw-min:hover,.views .vw-min:focus-visible{border-color:var(--brass)}
.views .vw-min svg{width:14px;height:14px;transition:transform .25s}
.views.vmin > :not(.vw-head){display:none !important}
.views.vmin .vw-min svg{transform:rotate(180deg)}
@media (max-width: 760px){.views .vw-head .vl{display:none}}`;
    document.head.appendChild(st);
    const head = document.createElement('div'); head.className = 'vw-head'; vl.replaceWith(head); head.appendChild(vl);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'vw-min'; b.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="m6 9 6 6 6-6"/></svg>';
    head.appendChild(b);
    let vmin = false; try { vmin = localStorage.getItem('ch3d.viewsMin') === '1'; } catch (e) {}
    const setV = (m) => { vmin = m; V.classList.toggle('vmin', m); b.setAttribute('aria-expanded', String(!m)); b.setAttribute('aria-label', m ? 'Show the views' : 'Hide the views'); b.title = m ? 'Show the views' : 'Hide the views'; try { localStorage.setItem('ch3d.viewsMin', m ? '1' : '0'); } catch (e) {} };
    b.onclick = (e) => { e.stopPropagation(); setV(!vmin); };
    vl.style.cursor = 'pointer'; vl.onclick = () => setV(!vmin);
    setV(vmin);
  }
}
$('#looks .lk-head').addEventListener('click', () => setLooksMin(!looksMin));
$('#lk-row').addEventListener('click', (e) => { const b = e.target.closest('[data-spot]'); if (b) goSpot(+b.dataset.spot); });
function updateLooks() {   // the strip shows on the landing view (orbiting the building), not over floors, apartments, tours or films
  const want = LOOKS_ON && S.mode === 'explore' && S.floor == null && S.plot == null && !filmOn && $('#ui').style.visibility !== 'hidden' && !document.body.classList.contains('intro');
  if (want !== looksShown) { looksShown = want; $('#looks').classList.toggle('off', !want); }
}
$('#t-spots').addEventListener('click', (e) => { const b = e.target.closest('[data-spot]'); if (b) goSpot(+b.dataset.spot); });
function tourCaption(kicker, title, text, acts = '') { $('#t-kicker').textContent = kicker; $('#t-title').textContent = title; $('#t-text').textContent = text; $('#t-acts').innerHTML = acts; }
function enterTour() {
  if (S.mode === 'tour') return true;
  if (!$('#buildbar').hidden) closeBuild();
  if (S.mode === 'intro' || !SPOTS.length) return false;
  if (filmOn) endFilm(true);
  dropOverlays();
  T.prev = { pos: (flight ? flight.pos : camera.position).clone(), tgt: (flight ? flight.target : controls.target).clone() };
  T.prevFloor = (S.mode === 'floor' || S.mode === 'unit') && S.floor != null ? S.floor : null;   // to put the cut-away back on the way out
  flight = null; pathFlight = null; controls.enabled = false; controls.autoRotate = false;
  setHoverFloor(null); S.hoverPlot = null; setCut(999); CUT.constant = 999; showPlates(null); clearUnitTags();
  CH.unitRooms.forEach(r => r.visible = true);
  S.mode = 'tour';
  if (clayOn) { clayForTour = true; setClay(false); }
  $('#ui').style.visibility = 'hidden'; $('#panel').classList.add('hide'); hideCard();
  $('#tourui').classList.add('on'); $('#tourui').setAttribute('aria-hidden', 'false');
  camera.near = 0.08; tour.setFov(innerWidth < innerHeight ? 74 : 62);
  windUniforms.uNear.value = 1.2;   // leaves stay solid up close (they dissolve near the orbiting camera)
  tour.place(camera.position.clone(), controls.target.clone());
  return true;
}
function exitTour(toPlot, toFloorView = false, quiet = false) {
  if (S.mode !== 'tour') return;
  showPano(null);
  tour.stop(); T.door = null; T.spot = -1;
  $('#tourui').classList.remove('on'); $('#tourui').setAttribute('aria-hidden', 'true');
  [...spotPins, ...panoPins].forEach(p => { p.style.opacity = 0; p.style.pointerEvents = 'none'; });
  $('#ui').style.visibility = '';
  camera.near = 0.25; camera.fov = baseFov(); camera.updateProjectionMatrix(); windUniforms.uNear.value = 9;
  if (clayForTour) { clayForTour = false; setClay(true); }
  S.mode = 'explore'; controls.enabled = true;
  const P = T.prev || HERO;
  camera.position.copy(tour.st.pos); controls.target.copy(tour.st.pos.clone().add(new THREE.Vector3(Math.sin(tour.st.yaw), 0, Math.cos(tour.st.yaw)).multiplyScalar(4)));
  // the tour lifted the floor cut-away; S.floor still names the floor, so clear it or toUnit/toFloor would skip putting the cut back
  // and leave the camera staring at the roof (Charlie, 6 Nov: back from a top-floor 360 landed on a close-up of the slates)
  if (quiet) return;   // straight on to a window view (viewFromPano)
  const u0 = toPlot != null ? unitByPlot.get(toPlot) : null, f0 = u0 ? u0.floor : T.prevFloor; S.floor = null;
  if (u0 && toFloorView) { toFloor(u0.floor); $('#panel').classList.remove('hide'); }
  else if (u0) { toUnit(toPlot); $('#panel').classList.remove('hide'); }
  else if (f0 != null) { toFloor(f0); $('#panel').classList.remove('hide'); }
  else { flyTo(P.pos, P.tgt, 1.6, () => { $('#panel').classList.remove('hide'); }); renderPanel(); }
  renderBack();
}
function goSpot(i, faceAt = null, fwd = false) {
  if (!enterTour()) return;
  const sp = SPOTS[i]; if (!sp) return;
  const from = SPOTS[T.spot];
  // stepping between nearby street and courtyard 360s keeps you facing the way you were going, not back where you came from
  // (Charlie, 19 Nov: from Churchgate corner down towards the Market Hall it turned you round)
  if (fwd && !faceAt && from && from !== sp && from.plot == null && sp.plot == null && sp.pano && from.pano) {
    const d = sp.at.clone().sub(from.at); d.y = 0;
    if (d.length() > 3 && d.length() < 140) { d.normalize(); faceAt = sp.at.clone().addScaledVector(d, 25); faceAt.y = sp.at.y; }
  }
  const near = from && sp.glide !== false && from.glide !== false && tour.st.pos.distanceTo(sp.at) < 48 && Math.abs(tour.st.pos.y - sp.at.y) < 2;
  T.spot = i; if (!sp.pano) T.door = null;
  document.querySelectorAll('#t-spots [data-spot]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.spot === i));
  const chip = document.querySelector(`#t-spots [data-spot="${i}"]`); if (chip && chip.parentElement) { const pe = chip.parentElement; pe.scrollTo({ left: chip.offsetLeft - pe.offsetLeft - (pe.clientWidth - chip.offsetWidth) / 2, behavior: 'smooth' }); }
  $('#t-backlbl').textContent = 'Back to the 3D model';
  const sib = sp.pano ? SPOTS.map((x, j) => [x, j]).filter(([x]) => x.pano && x.plot === sp.plot) : [];
  const roomActs = sib.length > 1 ? sib.map(([x, j]) => `<button class="btn ${j === i ? 'brass' : 'ghost'}" data-tact="room" data-spot="${j}">${(x.room || x.name).replace(/^./, ch => ch.toUpperCase())}</button>`).join('') : '';
  tourCaption(sp.pano ? (sp.plot != null ? `Apartment ${sp.plot} · photoreal 360°` : `Around ${EDITION_NAME} · photoreal 360°`) : `360° walk-around · ${i + 1} of ${SPOTS.length}`, sp.name, sp.note, roomActs);
  if (sp.pano) { tour.walk([{ to: sp.at, cut: true, look: faceAt || sp.look }], {}); setTimeout(() => { showPano(sp.pano, sp.hd ? sp.pano.replace('.jpg', '_8k.jpg') : null); tour.setFov(sp.plot != null ? (innerWidth < innerHeight ? 110 : 100) + (sp.fovAdd || 0) : INNER360.includes(sp.id) ? (innerWidth < innerHeight ? 100 : 92) + (sp.fovAdd || 0) : (innerWidth < innerHeight ? 118 : 110)); }, 400); }   // a home opens at a natural lens: at the street's wide angle the rooms looked huge and stretched (Charlie, 1 Dec: "they're looking absolutely massive these 360s")   // the courtyard opens a little wider and lower (it is tight)
  else { showPano(null); tour.walk([near ? { to: sp.at, speed: 6, look: sp.look } : { to: sp.at, cut: true, look: sp.look }]); }
  stillFrames = Math.max(stillFrames, 4);
}
// where each apartment's front door is, and the route to it: street, entrance, lift, walkway, door
function doorRoute(u) {
  const F = FLOOR_H, legs = [];
  const say = (t) => t;
  if (IS_PH) {
    const L = (uu, y, v) => CH.local(uu, y, v), y = u.floor * F + 1.65;
    legs.push({ to: eyeAt(-12.5, 211), cut: true, look: V3(-27, groundAt(-27, 214) + 5.5, 214), say: say('Wellington Street, outside The Print House'), pause: 0.6 });
    legs.push({ to: eyeAt(-21, 223), look: V3(-34, groundAt(-34, 227) + 2, 227), say: say('In beside the offices, through the courtyard entrance') });
    legs.push({ to: L(13.6, 1.65, 21.0), cut: true, look: L(14, 4.5, 11.6), say: say('The residents’ garden'), pause: 0.5 });
    const coreLanding = L(7.0, 1.65, 13.0);
    const isCore = (u.floor === 0 && u.slot === 7);
    if (u.floor === 0 && !isCore) {
      legs.push({ to: L(u.type === '2A' ? 19 : u.fp[2] - 3.4, 1.65, 12.6), say: say('Along the garden to your front door') });
    } else {
      legs.push({ to: L(10.2, 1.65, 13.4), say: say('Across the garden to the lift and stairs') });
      legs.push({ to: coreLanding, look: L(4, 1.6, 12.8) });
      if (u.floor > 0) legs.push({ to: L(6.7, y, 12.4), cut: true, look: L(14, y - 0.1, 12.3), say: say(`Lift to the ${FLOORS[u.floor].name.toLowerCase()}`), pause: 0.3 });
    }
    if (u.side) {
      const S = PH_PLAN.SIDE, td = u.fpS[3] - 0.925, at = (s, t, h) => L(...(([a, b]) => [a, h, b])(phSide(s, t)));   // the side block's walkway, in its own turned frame
      legs.push({ to: at(S.S + 0.7, 0.6, y), say: say('Round onto the side-block landing: just two front doors here') });
      legs.push({ to: at(S.S + 0.7, Math.max(0.4, td - 2.3), y), look: at(S.S, td, y - 0.5), say: say(`Plot ${u.plot} · your front door`), pause: 0.2 });
    } else if (isCore) {
      legs.push({ to: L(7.4, y, 12.4), look: L(6.1, y - 0.5, 12.95), say: say(`Plot ${u.plot} · your front door, right by the lift`) });
    } else {
      const ud = u.type === '2A' ? u.fp[0] + 0.78 : u.fp[2] - 0.975;
      legs.push({ to: L(ud - 2.4, y, 12.3), look: L(ud, y - 0.5, 11.57), say: say(`Plot ${u.plot} · your front door`), pause: 0.2 });
    }
  } else {
    const y = u.floor * F + 1.65;
    legs.push({ to: eyeAt(8.9, -10.5), cut: true, look: V3(8.9, 3, 0), say: say('Churchgate, opposite Charter House'), pause: 0.5 });
    legs.push({ to: eyeAt(8.9, -2.6), look: V3(8.9, 2.6, 1), say: say('In through the arched entrance') });
    legs.push({ to: V3(18.6, 1.6, 15.4), cut: true, look: V3(12, 4.8, 11.4), say: say('The residents’ courtyard'), pause: 0.5 });
    const wing = u.type === '1A' || u.type === '1E' ? 'cg' : u.type === '1B' ? 'hw' : 'core';
    const doorX = { 7: 19.32, 14: 19.32, 21: 19.32, 8: 17.83, 15: 17.83, 22: 17.83, 9: 13.98, 16: 13.98, 23: 13.98, 1: 19.8, 2: 13.6 }[u.plot];
    const doorZ = u.fp[1] < 17 ? 16.5 : 17.9;
    if (u.floor === 0 && wing !== 'core') {
      if (wing === 'cg') legs.push({ to: V3(doorX - 2.3, 1.6, 12.4), look: V3(doorX, 1.1, 11.03), say: say(`Plot ${u.plot} · your front door, off the courtyard`) });
      else legs.push({ to: V3(12.9, 1.6, doorZ - 2.3), look: V3(11.7, 1.1, doorZ), say: say(`Plot ${u.plot} · your front door, off the courtyard`) });
    } else {
      legs.push({ to: V3(12.7, 1.6, 12.4), look: V3(11.6, 1.5, 11.6), say: say('The lift and stairs, in the corner of the courtyard') });
      if (u.floor > 0) legs.push({ to: V3(12.6, y, 11.85), cut: true, look: wing === 'hw' ? V3(12.5, y - 0.1, 18) : V3(19, y - 0.1, 11.85), say: say(`Lift to the ${FLOORS[u.floor].name.toLowerCase()}`), pause: 0.3 });
      if (wing === 'cg') legs.push({ to: V3(doorX - 2.3, y, 12.0), look: V3(doorX, y - 0.5, 11.03), say: say(`Plot ${u.plot} · your front door`), pause: 0.2 });
      else if (wing === 'hw') legs.push({ to: V3(12.6, y, doorZ - 2.3), look: V3(11.7, y - 0.5, doorZ), say: say(`Plot ${u.plot} · your front door`), pause: 0.2 });
      else {
        legs.push({ to: V3(13.6, y, 11.75), look: V3(11.7, y - 0.2, 11.65), say: say('The lobby door, beside the lift and stairs') });
        legs.push({ to: V3(12.3, y, 11.7), look: V3(9.5, y - 0.3, 9.5), say: say(u.type === '2A' ? `Plot ${u.plot} · along the lobby past the lift: your front door is at the end, on the right` : `Plot ${u.plot} · through the lobby, past the lift: your front door is on the left`), pause: 0.2 });
      }
    }
  }
  return legs;
}
function walkToDoor(plot) {
  const u = unitByPlot.get(plot); if (!u) return;
  if (!enterTour()) return;
  showPano(null);
  T.spot = -1; T.door = plot;
  document.querySelectorAll('#t-spots [data-spot]').forEach(b => b.setAttribute('aria-pressed', 'false'));
  $('#t-backlbl').textContent = `Back to Plot ${plot}`;
  const legs = doorRoute(u);
  tourCaption(`Walk to the front door · Plot ${plot}`, legs[0].say || '', `${FLOORS[u.floor].name} · ${u.beds} bedroom${u.beds > 1 ? 's' : ''}${isSold(u) ? '' : ' · ' + fmtGBP(u.price)}`, '<button class="btn ghost" data-tact="skip">Skip to the door</button>');
  tour.walk(legs, {
    onStep: (L) => { if (L.say) $('#t-title').textContent = L.say; },
    onDone: () => {
      const acts = IS_PH
        ? `<button class="btn brass" data-tact="interiors">See the interiors</button><button class="btn ghost" data-tact="unit">Back to Plot ${plot}</button>`
        : NO_INSIDE ? `<button class="btn brass" data-tact="unit">Back to Plot ${plot}</button>` : `<button class="btn brass" data-tact="inside">Step inside</button><button class="btn ghost" data-tact="unit">Back to Plot ${plot}</button>`;
      tourCaption(`Walk to the front door · Plot ${plot}`, `Plot ${plot} · your front door`, u.view + '.', acts);
    },
  });
  stillFrames = Math.max(stillFrames, 4);
}
$('#t-acts').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tact]'); if (!b) return; const plot = T.door;
  if (b.dataset.tact === 'skip') return tour.skip();
  if (b.dataset.tact === 'room') return goSpot(+b.dataset.spot);
  if (b.dataset.tact === 'unit') exitTour(plot);
  else if (b.dataset.tact === 'interiors') { exitTour(plot); openGallery(Math.max(0, GALLERY.findIndex(g => g[0] === phCGI(plot)))); }
  else if (b.dataset.tact === 'inside' && ownPano(plot) >= 0) { const i = ownPano(plot); T.door = plot; goSpot(i); $('#t-backlbl').textContent = backLevel(plot); }
  else if (b.dataset.tact === 'inside' && SPOTS.some(x => x.pano && x.type === unitByPlot.get(plot).type)) { const i = SPOTS.findIndex(x => x.pano && x.type === unitByPlot.get(plot).type); T.door = plot; goSpot(i); $('#t-backlbl').textContent = backLevel(plot); }
  else if (b.dataset.tact === 'inside') {
    const f = $('#tfade'); f.style.transitionDuration = '.35s'; f.style.opacity = 1;
    setTimeout(() => { exitTour(plot); const was = window.__fastFlights; window.__fastFlights = true; stepInside(plot); window.__fastFlights = was; setTimeout(() => { f.style.opacity = 0; }, 450); }, 380);
  }
});
const backFromPano = () => !!(SPOTS[T.spot] && SPOTS[T.spot].pano);   // back from a flat's 360: the floor it is on, cut away
$('#t-back').onclick = () => exitTour(T.door, backFromPano());
$('#t-left').onclick = () => tour.turn(0.55);
$('#t-right').onclick = () => tour.turn(-0.55);
$('#btn-360').onclick = () => goSpot(0);
canvas.addEventListener('wheel', (e) => { if (S.mode === 'tour') { e.preventDefault(); tour.poke(); } }, { passive: false });   // no zoom in the 360s (Charlie, 8 Nov)
addEventListener('keydown', (e) => {
  if (S.mode !== 'tour') return;
  if (e.key === 'ArrowLeft') tour.turn(0.3); else if (e.key === 'ArrowRight') tour.turn(-0.3);
  else if (e.key === 'Escape') exitTour(T.door, backFromPano());
});
// Screenshot mode (Charlie, 20 Nov): with the mouse in the top third of the screen the 360 pins fade out, so a clean shot can be
// taken for a client; they come back as soon as the mouse moves below that. Mouse and pen only, so phones and tablets are unchanged.
{
  const st = document.createElement('style');
  st.textContent = 'body.pins-off #labels .spin, body.pins-off #labels .wpin { opacity: 0 !important; pointer-events: none !important; }';
  document.head.appendChild(st);
  addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') document.body.classList.toggle('pins-off', e.clientY < innerHeight / 3); }, { passive: true });
}
function updateTourPins() {
  const w = innerWidth, h = innerHeight, busy = tour.busy();
  for (let i = 0; i < SPOTS.length; i++) {
    const el = spotPins[i], sp = SPOTS[i];
    const d = sp.at.distanceTo(tour.st.pos);
    tmpV.copy(sp.at); tmpV.y -= 1.55; tmpV.project(camera);
    const cur = SPOTS[T.spot];
    const vis = (!panoOn || (cur && cur.plot == null)) && !busy && cur && cur.links.includes(sp.id) && T.door == null && d < 95 && d > 3 && tmpV.z < 1 && Math.abs(tmpV.x) < 1 && tmpV.y > -0.62 && tmpV.y < 0.9;
    el.style.opacity = vis ? 1 : 0; el.style.pointerEvents = vis ? 'auto' : 'none';
    if (vis) { el.style.transform = `translate(${(tmpV.x + 1) / 2 * w}px, ${(1 - tmpV.y) / 2 * h}px) translate(-50%, -100%) scale(${THREE.MathUtils.clamp(14 / d, 0.82, 1.2)})`; }
  }
  // the windows of a photoreal 360: a pin on each, which opens the real view out of that window
  const sp = SPOTS[T.spot], wins = panoOn && !busy && sp && sp.pano && sp.plot != null ? panoWindows(sp) : [];
  while (panoPins.length < wins.length) { const el = document.createElement('button'); el.className = 'wpin'; el.style.opacity = 0; el.style.pointerEvents = 'none'; el.innerHTML = `<b><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="3.5" width="14" height="17" rx="1"/><path d="M12 3.5v17M5 12h14"/></svg></b><span>See the view</span>`; el.setAttribute('aria-label', 'See the view from this window'); el.onclick = () => viewFromPano(+el.dataset.k); $('#labels').appendChild(el); panoPins.push(el); }
  for (let k = 0; k < panoPins.length; k++) {
    const el = panoPins[k], q = wins[k];
    let vis = !!q;
    if (vis) { tmpV.copy(q.at).project(camera); vis = tmpV.z < 1 && Math.abs(tmpV.x) < 0.94 && tmpV.y > -0.8 && tmpV.y < 0.9; }
    el.style.opacity = vis ? 1 : 0; el.style.pointerEvents = vis ? 'auto' : 'none';
    if (vis) { el.dataset.k = k; el.style.transform = `translate(${(tmpV.x + 1) / 2 * w}px, ${(1 - tmpV.y) / 2 * h}px) translate(-50%, -50%)`; }
  }
}
// which windows a 360 can see: the flat's windows with a clear line across the plan from the camera (a doorway counts), each with
// the point to pin it on. The render stretches the room 1.2x (bedrooms 1.25x) on plan about the flat's centre but not in height,
// so a window's bearing is the same as in the model and its height angle is flatter by that factor.
let panoPins = [];
const VIEW_RET = { spot: -1 };
function panoWindows(sp) {
  if (sp._wins) return sp._wins;
  const u = unitByPlot.get(sp.plot); sp._wins = [];
  if (u && CH.windows && IS_PH) {
    // the Print House 360s are rendered as the model stands (no stretch): a pin on each window and roof window of the flat that is
    // in the room with the camera (near it, and facing it), which opens the view out of it (Charlie, 19 Nov: "we need a view from
    // the windows, click it and then the view looks towards St Joseph's Church and the viaducts")
    const c = sp.at;
    for (const w of CH.windows) {
      if (w.plot !== sp.plot || !w.pos || !w.normal) continue;
      const dx = w.pos.x - c.x, dz = w.pos.z - c.z, L = Math.hypot(dx, dz);
      if (L < 0.4 || L > 5.5 || dx * w.normal.x + dz * w.normal.z <= 0.2 * L) continue;
      sp._wins.push({ w, at: w.pos.clone().setY(w.pos.y + (w.roof ? 0.75 : 0)) });   // a roof window's pin sits on the glass up the slope
    }
    return sp._wins;
  }
  if (!u || !CH.windows || IS_PH || IS_UBL || IS_OSL) return sp._wins;   // the other sites' 360s are rendered without the stretch (render_room.py)
  let a = null; try { a = getApartment(u); } catch (e) { return sp._wins; }
  const g = a.grid, RS = /bed/i.test(sp.room || '') ? 1.25 : 1.2, c = sp.at;
  const freeAt = (x, z) => { const [i, j] = g.toCell(x, z); return i >= 0 && j >= 0 && i < g.nx && j < g.nz && !!g.free[g.idx(i, j)]; };
  for (const w of CH.windows) {
    if (w.plot !== sp.plot) continue;
    const n = w.normal, p = w.pos.clone().addScaledVector(new THREE.Vector3(n.x, 0, n.z).normalize(), -0.7);   // just inside the glass (walk.js puts a window's room the same way)
    const L = Math.hypot(p.x - c.x, p.z - c.z); if (L < 0.8 || L > 14) continue;
    let blocked = 0; for (let s = 0.25; s < L - 0.05; s += 0.05) { const t = s / L; if (!freeAt(c.x + (p.x - c.x) * t, c.z + (p.z - c.z) * t)) blocked++; }
    if (blocked > 1) continue;
    const y = w.pos.y - (w.h || 1.6) * 0.12;
    sp._wins.push({ w, at: new THREE.Vector3(w.pos.x, c.y + (y - c.y) / RS, w.pos.z) });
  }
  return sp._wins;
}
function viewFromPano(k) {
  const sp = SPOTS[T.spot], q = sp && sp._wins && sp._wins[k]; if (!q) return;
  // a window with a rendered view (index.json type 'view', just outside the glass): open that 360, so the view is photoreal
  // like the room (Charlie, 19 Nov, Apt 1: "can we not have this as an 8K render of that view of the courtyard?")
  const n = q.w.normal, j = n ? SPOTS.findIndex(x => x.type === 'view' && x.plot === sp.plot && (x.at.x - q.w.pos.x) * n.x + (x.at.z - q.w.pos.z) * n.z > 0) : -1;
  if (j >= 0) return goSpot(j);
  Object.assign(VIEW_RET, { spot: T.spot, door: T.door, prev: T.prev, prevFloor: T.prevFloor, lbl: $('#t-backlbl').textContent, at: q.at.clone() });
  exitTour(null, false, true);
  seeView(sp.plot, 0, q.w);
}
// from the window back into the 360, facing the window you looked out of
function backTo360() {
  const R = { ...VIEW_RET }; VIEW_RET.spot = -1;
  closeView(true);
  S.mode = 'explore';
  if (!enterTour()) return toUnit(SPOTS[R.spot].plot, false);
  T.prev = R.prev; T.prevFloor = R.prevFloor;
  goSpot(R.spot, R.at); T.door = R.door; $('#t-backlbl').textContent = R.lbl;
  setHash('plot-' + SPOTS[R.spot].plot);
}
$('#vw-360').onclick = () => { if (S.mode === 'view') closeView(); };


// ------------------------------------------------------------------ full screen (for presenting on a call: no address bar, no tabs)
{
  const de = document.documentElement, req = de.requestFullscreen || de.webkitRequestFullscreen, exit = document.exitFullscreen || document.webkitExitFullscreen;
  const isFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  if (req && exit) {
    $('#btn-fs').hidden = false; document.body.classList.add('has-fs');
    { const pad = $('#navpad'), fs = $('#btn-fs'); if (pad && fs) { pad.prepend(fs); const tip = document.createElement('span'); tip.id = 'fs-tip'; tip.textContent = 'Full screen'; tip.onclick = () => fs.click(); pad.appendChild(tip); setTimeout(() => tip.classList.add('gone'), 12000); } }
    $('#btn-fs').onclick = () => { try { const r = isFs() ? exit.call(document) : req.call(de, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => {}); } catch (e) {} };
    const sync = () => { document.body.classList.toggle('is-fs', isFs()); $('#btn-fs').setAttribute('aria-label', isFs() ? 'Exit full screen' : 'Full screen'); $('#btn-fs').title = isFs() ? 'Exit full screen' : 'Full screen (hides the browser bar)'; setTimeout(() => dispatchEvent(new Event('resize')), 120); };
    document.addEventListener('fullscreenchange', sync); document.addEventListener('webkitfullscreenchange', sync);
  }
}

// ------------------------------------------------------------------ main loop
const clock = new THREE.Clock();
let frames = 0, slowFrames = 0;
let stillFrames = 0;
// ------------------------------------------------------------------ the Stockport 360° regeneration tour (Charter House edition only)
// The tour lives beside the app at 3d/stockport/ and opens full screen over the 3D, which pauses underneath;
// its own back button (or "Explore in 3D") hands control back here.
let SK_OPEN = false;
function openSkTour() {
  let ov = document.getElementById('sk360');
  if (!ov) {
    ov = document.createElement('div'); ov.id = 'sk360'; ov.hidden = true;
    ov.innerHTML = '<iframe src="stockport/" title="Stockport 360° regeneration tour" allow="fullscreen"></iframe>';
    document.body.appendChild(ov);
  }
  if (filmOn) endFilm(true);
  SK_OPEN = true; ov.hidden = false; requestAnimationFrame(() => ov.classList.add('on'));
  setTimeout(() => { try { ov.querySelector('iframe').focus(); } catch (e) {} }, 300);
  setHash('stockport');
}
function closeSkTour() {
  const ov = document.getElementById('sk360'); if (!ov || !SK_OPEN) return;
  SK_OPEN = false; ov.classList.remove('on'); setTimeout(() => { if (!SK_OPEN) ov.hidden = true; }, 500);
  if (location.hash === '#stockport') setHash('');
  stillFrames = Math.max(stillFrames, 30);
}
addEventListener('message', (e) => { if (e.origin === location.origin && e.data && e.data.type === 'brik-tour-close') closeSkTour(); });
// ------------------------------------------------------------------ 3D street scans: photo-real Gaussian-splat scans of the Underbank
// trained from Charlie's phone footage (assets/scans/index.json lists them, each with the editions it belongs to). Charter House
// is the hub with every place; The Print House and Underbank Lofts editions show their own. Each opens scan.html full screen over
// the 3D, which pauses underneath, like the Stockport tour.
const EDITION = IS_PH ? 'ph' : IS_SPG ? 'spg' : IS_UBL ? 'ubl' : IS_OSL ? 'osl' : 'ch';
const EDITION_NAME = { ch: 'Charter House', ph: 'The Print House', ubl: 'Underbank Lofts', osl: 'Oldham Street Lofts' }[EDITION];
let SCANS = [], SCAN_OPEN = false;
const SCAN_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M12 3 4 7.5v9L12 21l8-4.5v-9z"/><path d="M4 7.5 12 12l8-4.5M12 12v9"/></svg>';
function scanMenu(show) {
  let m = document.getElementById('scanmenu'); const b = $('#btn-scans');
  if (!show) { if (m) m.hidden = true; b.setAttribute('aria-expanded', 'false'); return; }
  if (!m) {
    m = document.createElement('div'); m.id = 'scanmenu'; m.className = 'scanmenu'; m.setAttribute('role', 'menu'); m.hidden = true;
    m.innerHTML = '<div class="label">3D scans · filmed on the street</div>' + SCANS.map((sc) => `<button role="menuitem" data-scan="${sc.id}">${SCAN_ICON}<b>${sc.name}</b><span>${sc.sub || ''}</span></button>`).join('');
    m.addEventListener('click', (e) => { const x = e.target.closest('[data-scan]'); if (x) { scanMenu(false); openScan(x.dataset.scan); } });
    document.body.appendChild(m);
  }
  const r = b.getBoundingClientRect(); m.hidden = false;
  m.style.top = Math.round(r.bottom + 8) + 'px';
  m.style.left = Math.round(Math.max(16, Math.min(innerWidth - m.offsetWidth - 16, r.right - m.offsetWidth))) + 'px';
  b.setAttribute('aria-expanded', 'true');
  setTimeout(() => { try { m.querySelector('button').focus(); } catch (e) {} }, 30);
}
function openScan(id) {
  const sc = SCANS.find((x) => x.id === id); if (!sc) return;
  let ov = document.getElementById('scanov');
  if (!ov) { ov = document.createElement('div'); ov.id = 'scanov'; ov.hidden = true; ov.innerHTML = '<iframe title="3D street scan" allow="fullscreen"></iframe>'; document.body.appendChild(ov); }
  if (filmOn) endFilm(true);
  ov.querySelector('iframe').src = `scan.html?s=${encodeURIComponent(id)}&from=${encodeURIComponent(EDITION_NAME)}`;
  SCAN_OPEN = true; ov.hidden = false; requestAnimationFrame(() => ov.classList.add('on'));
  setTimeout(() => { try { ov.querySelector('iframe').focus(); } catch (e) {} }, 300);
  setHash('scan-' + id);
}
function closeScan() {
  const ov = document.getElementById('scanov'); if (!ov || !SCAN_OPEN) return;
  SCAN_OPEN = false; ov.classList.remove('on');
  setTimeout(() => { if (!SCAN_OPEN) { ov.hidden = true; ov.querySelector('iframe').src = 'about:blank'; } }, 500);   // (frees the splat's GPU memory)
  if (location.hash.startsWith('#scan-')) setHash('');
  stillFrames = Math.max(stillFrames, 30);
}
addEventListener('message', (e) => { if (e.origin === location.origin && e.data && e.data.type === 'brik-scan-close') closeScan(); });
addEventListener('pointerdown', (e) => { const m = document.getElementById('scanmenu'); if (m && !m.hidden && !m.contains(e.target) && !e.target.closest('#btn-scans')) scanMenu(false); });
addEventListener('keydown', (e) => { const m = document.getElementById('scanmenu'); if (e.key === 'Escape' && m && !m.hidden) { scanMenu(false); $('#btn-scans').focus(); } });
if (!START_AREA) fetch('assets/scans/index.json').then((r) => (r.ok ? r.json() : [])).then((list) => {
  // a scan marked "preview" shows only with ?scans=1 on the address (for Charlie to look over before it goes public)
  const PREVIEW_SCANS = /[?&]scans=1\b/.test(location.search);
  SCANS = (list || []).filter((sc) => (!sc.editions || sc.editions.includes(EDITION)) && (!sc.preview || PREVIEW_SCANS));
  SCANS.sort((a, b) => (b.home === EDITION) - (a.home === EDITION));   // this edition's own place first
  if (!SCANS.length) return;
  const b = $('#btn-scans'); b.hidden = false;
  b.onclick = () => { const m = document.getElementById('scanmenu'); if (SCANS.length === 1) openScan(SCANS[0].id); else scanMenu(!m || m.hidden); };
  if (SCANS.length === 1) { b.querySelector('.lg').textContent = '3D street scan'; b.querySelector('.sm').textContent = '3D scan'; }
  const h = location.hash.match(/^#scan-([a-z0-9_-]+)$/); if (h) openScan(h[1]);
}).catch(() => {});
const SK_ON = !IS_PH && !IS_OSL && !IS_UBL && !START_AREA;
if (SK_ON) { $('#btn-sk360').onclick = openSkTour; if (location.hash === '#stockport') openSkTour(); } else $('#btn-sk360').hidden = true;
function loop() {
  requestAnimationFrame(loop);
  if (SK_OPEN || SCAN_OPEN) return;   // the 360° tour or a 3D scan is over the 3D: save the GPU
  if (++looksTick % 10 === 0) updateLooks();   // (its own count: frames stops while the view is still)
  if (STILL) { if (stillFrames <= 0) return; stillFrames--; }
  const rawDt = clock.getDelta();
  const dt = Math.min(0.05, rawDt);
  const t = clock.elapsedTime;
  if (!STILL) adapt(rawDt);
  windUniforms.uTime.value = 0;   /* trees and plants hold still */ clouds.material.uniforms.uTime.value = t;
  finish.uniforms.uTime.value = (t * 60) % 1000;
  if (S.mode === 'inside') { interior.update(dt); interior.render(renderer); return; }
  stepFlight(STILL ? dt : Math.min(0.2, rawDt));
  keyMove(dt);
  stepPathFlight(STILL ? dt : Math.min(0.2, rawDt));
  if (S.mode === 'walk') walker.update(dt);
  if (frames % 15 === 0) applyViewOffset();
  if (buildPlay && !$('#buildbar').hidden) { setBuild(buildP + dt / 22); if (crane) crane.rotation.y += dt * 0.25; if (buildP >= 1) buildPlay = 0; }
  if (crowd && (S.mode === 'explore' || S.mode === 'tour' || S.mode === 'view' || S.mode === 'floor' || S.mode === 'unit')) crowd.update(dt, t);
  if (S.mode === 'tour') { tour.update(dt); updateTourPins(); }
  else if (S.mode === 'view') {
    look.yaw += (look.ty - look.yaw) * (1 - Math.pow(0.001, dt)); look.pitch += (look.tp - look.pitch) * (1 - Math.pow(0.001, dt));
    const d = look.dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), look.yaw); d.y = Math.sin(look.pitch);
    camera.position.copy(look.base); camera.lookAt(look.base.clone().add(d));
  } else if (!flight && !pathFlight && S.mode !== 'walk' && S.mode !== 'entering' && S.mode !== 'leaving') {
    controls.update();
    const tg = controls.target; if (!window.__noClamp) { const A = S.area; const cx = THREE.MathUtils.clamp(tg.x, A ? -800 : CLAMP.x0, A ? 300 : CLAMP.x1), cz = THREE.MathUtils.clamp(tg.z, A ? -300 : CLAMP.z0, A ? 900 : CLAMP.z1), cy = THREE.MathUtils.clamp(tg.y, A ? Math.min(0, CLAMP.y0) : CLAMP.y0, A ? 120 : CLAMP.y1);
    if (cx !== tg.x || cz !== tg.z || cy !== tg.y) { const dx = cx - tg.x, dy = cy - tg.y, dz = cz - tg.z; tg.set(cx, cy, cz); camera.position.x += dx; camera.position.y += dy; camera.position.z += dz; } }
    S.idle += dt;
    if (S.mode === 'explore' && S.idle > 8 && !reduceMotion) controls.autoRotate = true;
  }
  if (CH) {
    if (performance.now() - lastHoverCheck > 60 && pointerIn && !flight && !downAt) {
      lastHoverCheck = performance.now();
      const hit = pick();
      if (S.mode === 'explore') stableHover(hit.floor ?? null);
      else if (S.mode === 'floor' || S.mode === 'unit') { S.hoverPlot = hit.plot ?? null; }
      canvas.classList.toggle('pointer', hit.floor != null || hit.plot != null);
    }
    updateHighlights(dt); updateLabels(); updateAllPins();
  }
  if (panoOn && S.mode === 'tour') { panoSphere.position.copy(camera.position); renderer.setRenderTarget(null); renderer.render(panoScene, camera); }
  else composer.render(dt);
  frames++;
}

// ------------------------------------------------------------------ boot
(async function boot() {
  $('#upd').textContent = SITE.updated;
  try {
    await build();
    placeLandmarks();
    fixNormals(scene);
    try { const j = await fetch(BASE + 'pano/index.json?v=1796680000').then(r => r.ok ? r.json() : []); PANO_INDEX = (j || []).filter(p => !!p.type === true && (IS_SPG ? p.site === 'spg' : IS_UBL ? p.site === 'ubl' : IS_OSL ? p.site === 'osl' : IS_PH ? p.site === 'ph' : p.site !== 'ph' && p.site !== 'osl' && p.site !== 'ubl')); } catch (e) { PANO_INDEX = []; }
    buildSpots();
  } catch (e) { console.error(e); lmsg.textContent = 'Something went wrong loading the model. Please refresh.'; return; }
  applyTOD('day');
  renderPanel();
  $('#panel').classList.add('hide');
  await waitForTextures();
  updateReflections();   // re-capture the street now that every texture has arrived
  // dry-run every mode a visitor can reach (a floor cut-away, a fitted-out apartment) behind the loader, so every
  // shader variant is compiled and every texture uploaded now rather than as a stall later
  {
    routing = true; const fast = window.__fastFlights; window.__fastFlights = true;
    try {
      for (const t of [walkMats.floor.map, ...walkMats.art.map(m => m.map)]) if (t) renderer.initTexture(t);
      // compileAsync keeps the loader up until the GPU has actually finished linking every program, so the first
      // seconds of the visit (and the first step inside an apartment) never stall
      const jobs = [];
      const pre = () => { renderer.setRenderTarget(composer.renderTarget1); jobs.push(renderer.compileAsync(scene, camera)); renderer.setRenderTarget(null); renderer.compile(scene, camera); };
      if (!NOPRE) {
        pre();
        setClay(true); pre(); setClay(false);
        toFloor(1, false); pre();
        if (!PLANF) { stepInside(17); stepPathFlight(0.05); walker.update(0.016); pre();
        restoreFromInterior(); pathFlight = null; pre(); }
        clearInterval(msgTimer); lmsg.textContent = 'Preparing the apartments…';
        await Promise.race([Promise.all(jobs), new Promise(r => setTimeout(r, 25000))]);
      }
    } catch (e) { console.warn('precompile', e); }
    clearUnitTags(); showPlates(null); setCut(999); CUT.constant = 999;
    S.mode = 'intro'; S.plot = null; S.floor = null; window.__fastFlights = fast; routing = false;
    $('#panel').classList.add('hide'); camera.fov = baseFov(); camera.updateProjectionMatrix();
  }
  lbar.style.width = '100%';
  clearInterval(msgTimer);
  loop();
  setTimeout(() => {
    $('#loader').classList.add('done');
    S.mode = 'explore';
    const routed = location.hash && location.hash.length > 1;
    if (routed) { camera.position.copy(HERO.pos); controls.target.copy(HERO.tgt); controls.enabled = true; $('#panel').classList.remove('hide'); renderPanel(); route(); }
    else {
      if (START_AREA) {
        // the area edition: open on the whole town with Brik's sites and the regeneration
        camera.position.set(520, 900, -620); controls.target.copy(AREA_VIEW.tgt);
        renderPanel(); toggleArea(true);
      } else {
      // cinematic arrival: over the trees on Churchgate, down to the corner
      if (PLANF) { camera.position.copy(HERO.pos).sub(HERO.tgt).multiplyScalar(2.6).add(HERO.tgt).add(new THREE.Vector3(0, 40, 0)); controls.target.copy(HERO.tgt); }
      else { camera.position.set(-70, 62, -78); controls.target.set(10, 4, 8); }
      flyTo(HERO.pos, HERO.tgt, reduceMotion ? 0.01 : 6.2, () => { $('#panel').classList.remove('hide'); });
      renderPanel();
      }
      setTimeout(() => { if (!S.area) $('#panel').classList.remove('hide'); }, reduceMotion ? 0 : 4200);
    }
    setTimeout(() => { $('#hint').style.opacity = 0; }, 14000);
    // fit out every flat's interior in idle moments (never during a camera move or a drag), so opening any floor is instant
    if (!PLANF) { const todo = UNITS.slice(); const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
      const next = () => { if (!todo.length) return; if (flight || downAt || pathFlight) return setTimeout(() => idle(next, { timeout: 4000 }), 600); const u = todo.shift(); try { getApartment(u); } catch (e) { console.warn('prebuild', e); } setTimeout(() => idle(next, { timeout: 4000 }), 120); };
      setTimeout(() => idle(next, { timeout: 4000 }), 9000); }
  }, 350);
})();

let texLoaded = 0, texTotal = 0;
THREE.DefaultLoadingManager.onProgress = (url, loaded, total) => { texLoaded = loaded; texTotal = total; lbar.style.width = Math.round(loaded / total * 92) + '%'; };
function waitForTextures() {
  return new Promise((res) => {
    const t0 = performance.now();
    const chk = () => (texTotal > 0 && texLoaded >= texTotal) || performance.now() - t0 > 20000 ? res() : setTimeout(chk, 120);
    chk();
  });
}

// expose for testing
window.__CH = { gtaoRef: () => gtao, aoFix: (v) => { AO_FIX = v; }, getApartment, UNITS, floorView, SY: () => SY(), FH, crowdRef: () => crowd, showPano, setBuild, openBuild, closeBuild, goSpot, walkToDoor, exitTour, tour, SPOTS: () => SPOTS, toggleArea, flyToCard, setClay, CARD_BY_ID, showCard, farRef: () => farGroup, composer, walker, aptRef: () => apt, goView, forest, CHref: () => CH, ctxRef: () => contextGroup, worldRef: () => worldGroup, PLACES, groundAt, playFilm, endFilm, THREE, M, updateReflections, getRefl: () => reflRT, furniture: () => furniture, unitTagsRef: () => unitTags, jump: (p, t) => { flight = null; camera.position.set(...p); controls.target.set(...t); controls.enabled = true; camera.lookAt(controls.target); controls.update(); }, frames: (n) => { stillFrames = n; }, perf: () => renderer.info.render, S, T, panoOn: () => panoOn, toFloor, toUnit, toExplore, stepInside, seeView, applyTOD, camera, controls, scene, renderer, closeInterior, closeView, CUT, flyTo };
// Charter House and The Print House (18 Nov, Charlie): the right-hand panel no longer sits open on the building and floor views; it opens
// only for a flat (its plan, price and the View from the window / Step inside buttons). The panel toggle tab goes with it.
if (EDITION === 'ch' || EDITION === 'ph' || IS_OSL || IS_UBL) {   // Oldham Street Lofts too (Charlie, 19 Nov: the same as the Print House and Charter House), and Underbank Lofts (30 Nov: "any of the improvements... make them for this")
  const P = $('#panel');
  let was = '';
  const keep = () => {
    const unit = S.mode === 'unit' || ['view', 'inside', 'walk'].includes(S.mode);
    document.body.classList.toggle('nopanel', !unit);
    if (!unit && !P.classList.contains('hide')) { P.classList.add('hide'); try { applyViewOffset(); } catch (e) {} }
    if (S.mode === 'unit' && was !== 'unit' && P.classList.contains('hide')) { P.classList.remove('hide'); try { applyViewOffset(); } catch (e) {} }   // a flat just opened: show its panel once
    was = S.mode;
  };
  // with the floor panel gone, the photoreal cut-away of a floor opens from a brass button at the foot of the screen
  const fp = document.createElement('button'); fp.id = 'fp-btn'; fp.type = 'button'; fp.hidden = true;
  fp.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" width="18" height="18"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.6"/><path d="m21 16-5-5-8 8"/></svg><span></span>';
  fp.onclick = () => { if (S.mode === 'floor' && FLOOR_PHOTO[S.floor]) openPhoto(S.floor); };
  document.body.appendChild(fp);
  const fpSync = () => { const on = S.mode === 'floor' && S.floor != null && !!FLOOR_PHOTO[S.floor] && !S.area; fp.hidden = !on; if (on) fp.querySelector('span').textContent = 'See the photoreal cut-away'; };
  new MutationObserver(keep).observe(P, { attributes: true, attributeFilter: ['class'], childList: true });
  setInterval(() => { keep(); fpSync(); }, 400);
}
// call mode: live on the Charter House link from 18 Nov 2026 (Charlie), started from the phone button by Home; ?call and /call still load it
// on the other editions. A failure there never touches the rest of the page.
if (EDITION === 'ch' || /[?&]call\b/.test(location.search) || /\/call\/?$/.test(location.pathname)) import('./callmode.js?v=1796680000').then((m) => m.init(window.__CH)).catch((e) => console.warn('call mode', e));
