// Venture House, Cross Street, Macclesfield SK11 7PG (SJS Developments; drawings SJS-VH-001): a four-storey 19th-century
// mill on the corner of Cross Street and Half Street, converted to 30 flats (Cheshire East 25/3681/PRIOR-3MA, 26/2517/VOC;
// 26/4264/VOC pending turns Apts 14, 15, 21 and 30 into two-beds). FIRST DRAFT (16 Dec 2026): no price list yet, so every
// flat reads "Price TBC"; the flats' outlines are placeholders laid on the GA plans P001–P301 (rooms not traced).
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
  updated: '16 Dec 2026',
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
// the building, in (s, t): main range along Cross Street, the Half Street wing, and the end block with the carriage arch
// Chaz (16 Dec): follow the floor plans P001-P301 for the Half Street wing. They show the wing as one block, 16.6 m along
// Cross Street and 19.3 m deep, with no end block behind it (P700 and OSM showed one running on to 26.2 m, with a carriage arch).
export const VH_L = 42.0, VH_D = 11.2, VH_WS = 25.0, VH_WT = 19.3;
const fp = (s0, t0, s1, t1) => [s0, -t1, s1, -t0];
// slots on a typical floor (s0, t0, s1, t1)
const SLOT = {
  1: [0.3, 0.3, 8.0, VH_D - 0.3], 2: [8.0, 0.3, 15.0, VH_D - 0.3], 3: [15.0, 0.3, 25.0, VH_D - 0.3], '3a': [15.0, 0.3, 20.0, VH_D - 0.3], '3b': [20.0, 0.3, 25.0, VH_D - 0.3],
  4: [25.0, 0.3, 33.6, VH_D - 0.3], 5: [33.6, 0.3, VH_L - 0.3, VH_D - 0.3], 6: [33.6, VH_D, VH_L - 0.3, VH_WT - 0.3], 7: [VH_WS + 0.3, VH_D, 33.6, VH_WT - 0.3],
};
// ground floor (P001): units 1–3 up the main range, the entrance lobby, unit 4 on the Cross Street corner, 5–7 round the wing
const GF = { 1: [0.3, 0.3, 6.5, VH_D - 0.3], 2: [6.5, 0.3, 15.0, VH_D - 0.3], 3: [15.0, 0.3, 25.0, VH_D - 0.3], 4: [29.4, 0.3, VH_L - 0.3, 6.3],
  5: [33.6, 6.3, VH_L - 0.3, 12.7], 6: [33.6, 12.7, VH_L - 0.3, VH_WT - 0.3], 7: [VH_WS + 0.3, VH_D, 33.6, VH_WT - 0.3] };
// upper floors: numbering as P101 (8 and 9 in the wing, then down the main range from the wing to the north end, then the corner)
const UP = { 1: [[8, 6], [9, 7], [10, 3], [11, 2], [12, 1], [13, 4], [14, 5]],
  2: [[15, 6], [16, 7], [17, '3b'], [18, '3a'], [19, 2], [20, 1], [21, 4], [22, 5]],
  3: [[23, 6], [24, 7], [25, '3b'], [26, '3a'], [27, 2], [28, 1], [29, 4], [30, 5]] };
const TWO = new Set([3, 10, 12, 14, 15, 17, 21, 22, 24, 28, 30]);   // 11 two-beds if 26/4264/VOC is granted (19 one-bed + 11 two-bed)
const units = [];
const push = (plot, floor, r) => {
  const [s0, t0, s1, t1] = r, sqft = Math.round((s1 - s0) * (t1 - t0) * 0.72 * 10.7639 / 5) * 5;
  units.push({ plot, floor, level: VH_LEVELS[floor], type: TWO.has(plot) ? '2B' : '1B', beds: TWO.has(plot) ? 2 : 1, sqft, price: null, status: 'Available', fp: fp(s0, t0, s1, t1), slot: plot });
};
for (const [p, r] of Object.entries(GF)) push(+p, 0, r);
for (const [f, list] of Object.entries(UP)) for (const [p, k] of list) push(p, +f, SLOT[k]);
units.sort((a, b) => a.plot - b.plot);
const side = (u) => { const [s0, , s1] = u.fp, t1 = -u.fp[1]; return s1 > 33 ? (t1 > 12 ? 'Half Street wing, over the yard' : 'Corner of Cross Street and Half Street') : t1 > 12 ? 'Courtyard side of the wing' : s0 < 8 ? 'North end, by the Silk Mill' : 'Cross Street front'; };
for (const u of units) { u.apt = `Apt ${u.plot}`; u.note = side(u); u.view = u.fp[2] > 33 ? 'Over Cross Street and Half Street' : 'Over Cross Street to the terraces opposite'; }
export const VH_UNITS = units;
export const VH_PITCH = {
  '1B': 'A one-bedroom flat in the converted mill: open-plan living, kitchen and dining behind the tall mill windows, a double bedroom and a shower room.',
  '2B': 'A two-bedroom flat in the converted mill: open-plan living, kitchen and dining, two bedrooms and a bathroom.',
};
