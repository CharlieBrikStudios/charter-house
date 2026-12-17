// Venture House, Cross Street, Macclesfield SK11 7PG (SJS Developments; drawings SJS-VH-001): a four-storey 19th-century
// mill on the corner of Cross Street and Half Street, converted to 30 flats (Cheshire East 25/3681/PRIOR-3MA, 26/2517/VOC;
// 26/4264/VOC pending: 19 one-beds + 11 two-beds). Prices, sizes and beds from James's "BRIK Fee Structure SJS Sep 2026"
// apartment schedule (Drive, 16 Dec 2026; gross asking prices, total 5,812,500). Flat outlines are placed on the GA plans
// P001-P301 Rev C/D (rooms not traced). Units 15 and 23 sit in the end block over the bin and cycle stores (P201, P301).
// Plan frame: s runs along the Cross Street face from the Silk Mill party wall (north) to Half Street (south), t runs back
// from the Cross Street face into the site (west). Footprints are [u0, v0, u1, v1] with u = s and v = -t.
export const VH_FH = 2.92;   // P700 Rev E: FFL 0.000 / 2.980 / 5.880 / 8.780, eaves 11.300
export const VH_LEVELS = [0, 2.98, 5.88, 8.78];
export const VH_SITE = {
  name: 'Venture House',
  address: 'Cross Street · Macclesfield · SK11',
  developer: 'SJS Developments',
  architect: 'SJS',
  completion: 'TBC',
  lease: 'TBC',
  groundRent: 'TBC',
  serviceCharge: 0,
  reservation: 0,
  whatsapp: '447353164480',
  phone: '07353 164480',
  email: 'charlie@brik-studios.com',
  updated: '17 Dec 2026',
  // model frame (x east, z south, metres from BNG 391991 E, 372783 N): origin at the Cross Street face's north end (the
  // Silk Mill party wall); the face runs on a grid bearing of 177.4° (s, southwards) and t points west into the site
  origin: [4.15, -21.98], u: [0.0454, 0.9990], v: [0.9990, -0.0454],
  rent1: 650,
};
export const VH_FLOORS = [
  { id: 0, name: 'Ground floor', short: 'G', level: 0 },
  { id: 1, name: 'First floor', short: '1', level: 1 },
  { id: 2, name: 'Second floor', short: '2', level: 2 },
  { id: 3, name: 'Third floor', short: '3', level: 3, note: 'Top floor, under the slate roof' },
];
// the building, in (s, t): main range along Cross Street, the Half Street wing, and the end block with the carriage arch.
// 17 Dec: P201 and P301 put Units 15 and 23 in the end block (P001/P101 only show the bin and cycle stores under it), so it
// stays, as P700 and OSM show it.
export const VH_L = 42.0, VH_D = 11.2, VH_WS = 24.8, VH_WT = 19.7, VH_XS = 32.4, VH_XT = 26.2;
const fp = (s0, t0, s1, t1) => [s0, -t1, s1, -t0];
// slots on a typical floor (s0, t0, s1, t1)
const SLOT = {
  1: [0.3, 0.3, 8.0, VH_D - 0.3], 2: [8.0, 0.3, 15.0, VH_D - 0.3], 3: [15.0, 0.3, 25.0, VH_D - 0.3], '3a': [15.0, 0.3, 20.0, VH_D - 0.3], '3b': [20.0, 0.3, 25.0, VH_D - 0.3],
  4: [25.0, 0.3, 33.6, VH_D - 0.3], 5: [33.6, 0.3, VH_L - 0.3, VH_D - 0.3], 6: [33.6, VH_D, VH_L - 0.3, VH_WT - 0.3], 7: [VH_WS + 0.3, VH_D, 33.6, VH_WT - 0.3],
};
// ground floor (P001): units 1–3 up the main range, the entrance lobby, unit 4 on the Cross Street corner, 5–7 round the wing
const GF = { 1: [0.3, 0.3, 8.1, VH_D - 0.3], 2: [8.1, 0.3, 15.0, VH_D - 0.3], 3: [15.0, 0.3, 25.0, VH_D - 0.3], 4: [28.9, 0.3, VH_L - 0.3, 5.0],
  5: [33.6, 5.0, VH_L - 0.3, 12.6], 6: [33.6, 12.6, VH_L - 0.3, VH_WT - 0.3], 7: [VH_WS + 0.3, VH_D, 33.6, VH_WT - 0.3] };
// upper floors, as P101-P301: first floor 8 and 9 in the wing; second floor 15 in the end block, 22 and 16 in the wing; third
// floor 23 in the end block, 24 and 25 in the wing; then down the main range from the corner to the north end
const SL = { ...SLOT, X: [VH_XS + 0.3, VH_WT, VH_L - 0.3, VH_XT - 0.3], '6n': [36.8, VH_D, VH_L - 0.3, VH_WT - 0.3] };
const UP = { 1: [[8, 6], [9, 7], [10, 3], [11, 2], [12, 1], [13, 4], [14, 5]],
  2: [[15, 'X'], [22, '6n'], [16, 7], [17, 3], [18, 2], [19, 1], [20, 4], [21, 5]],
  3: [[23, 'X'], [24, 6], [25, 7], [26, 3], [27, 2], [28, 1], [29, 4], [30, 5]] };
// the apartment schedule: [beds, sq ft, gross asking price]
const SCHED = { 1: [1, 648, 162500], 2: [1, 544, 157500], 3: [2, 882, 257500], 4: [1, 519, 157500], 5: [1, 438, 152500], 6: [1, 509, 155000],
  7: [1, 582, 160000], 8: [1, 646, 162500], 9: [1, 599, 160000], 10: [2, 944, 262500], 11: [1, 533, 157500], 12: [2, 878, 257500],
  13: [1, 632, 162500], 14: [2, 695, 242500], 15: [2, 784, 250000], 16: [1, 586, 160000], 17: [2, 944, 262500], 18: [1, 533, 157500],
  19: [2, 878, 257500], 20: [1, 632, 162500], 21: [2, 695, 242500], 22: [1, 526, 157500], 23: [1, 579, 160000], 24: [1, 526, 157500],
  25: [1, 586, 160000], 26: [2, 881, 257500], 27: [1, 533, 157500], 28: [2, 878, 257500], 29: [1, 632, 162500], 30: [2, 695, 242500] };
const units = [];
const push = (plot, floor, r) => {
  const [s0, t0, s1, t1] = r, [beds, sqft, price] = SCHED[plot];
  units.push({ plot, floor, level: VH_LEVELS[floor], type: beds === 2 ? '2B' : '1B', beds, sqft, price, status: 'Available', fp: fp(s0, t0, s1, t1), slot: plot });
};
for (const [p, r] of Object.entries(GF)) push(+p, 0, r);
for (const [f, list] of Object.entries(UP)) for (const [p, k] of list) push(p, +f, SL[k]);
units.sort((a, b) => a.plot - b.plot);
const side = (u) => { const [s0, , s1] = u.fp, t1 = -u.fp[1]; return t1 > 20 ? 'End block, over Half Street and the yard' : s1 > 33 ? (t1 > 12 ? 'Half Street wing, over the yard' : 'Corner of Cross Street and Half Street') : t1 > 12 ? 'Courtyard side of the wing' : s0 < 8 ? 'North end, by the Silk Mill' : 'Cross Street front'; };
for (const u of units) { u.apt = `Apt ${u.plot}`; u.note = side(u); u.view = u.fp[2] > 33 ? 'Over Cross Street and Half Street' : 'Over Cross Street to the terraces opposite'; }
export const VH_UNITS = units;
export const VH_PITCH = {
  '1B': 'A one-bedroom flat in the converted mill: open-plan living, kitchen and dining behind the tall mill windows, a double bedroom and a shower room.',
  '2B': 'A two-bedroom flat in the converted mill: open-plan living, kitchen and dining, two bedrooms and a bathroom.',
};
