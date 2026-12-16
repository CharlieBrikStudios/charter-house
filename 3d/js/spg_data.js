// 7 St Petersgate, Stockport SK1 1EB (21 Living; Ollier Smurthwaite Architects, job A931): a three-storey Victorian brick office
// building next to Underbank Lofts, converted to nineteen apartments (office-to-residential prior approval plus a full application),
// with an office kept at the front of the ground floor. DRAFT (16 Dec 2026): shell from the A931 planning drawings (May 2026); plot
// outlines are approximate, from the proposed GF and 1F plans; prices from Brik's pricing sheet (Oct 2026). Internals kept light.
// Plan frame: u runs east along the party wall with Underbank Lofts from the St Petersgate front; local z runs south across the
// building, from the party wall (z = 0) to the wall on the neighbouring roof (z ~ 11.75 at the front). Footprints are stored as
// [u0, -z1, u1, -z0], the engine's plan-frame convention (as Underbank Lofts).
// Heights in metres above the St Petersgate pavement at the front door.
export const SPG_FH = 4.0;
export const SPG_LEVELS = [0.1, 4.45, 8.25];   // ground, first, second (front elevation: 1F sills +5.0, 2F sills +8.6)
export const SPG_SITE = {
  name: '7 St Petersgate',
  address: '7 St Petersgate · Stockport · SK1 1EB',
  developer: '21 Living',
  architect: 'Ollier Smurthwaite Architects',
  completion: 'TBC',
  lease: '999 years',
  groundRent: 'Nil',
  serviceCharge: null,
  reservation: 2500,
  phone: '07353 164480',
  email: 'charlie@brik-studios.com',
  updated: '16 Dec 2026',
  // model frame: x east, z south (Charter House's). Origin = the front corner on the party wall with Underbank Lofts (OSM 568384,
  // fitted to the architect's location plan); u along that wall, v = -z (towards Underbank Lofts)
  origin: [-169.1, 116.1], u: [0.9989, 0.0477], v: [0.0477, -0.9989],
};
export const SPG_FLOORS = [
  { id: 0, name: 'Ground floor', short: 'G', level: 0, note: 'Three homes at the back; an office at the front onto St Petersgate' },
  { id: 1, name: 'First floor', short: '1', level: 1 },
  { id: 2, name: 'Second floor', short: '2', level: 2 },
];
const fp = (u0, z0, u1, z1) => [u0, -z1, u1, -z0];
// approximate plot outlines (u0, z0, u1, z1) from the proposed 1F plan; the ground floor repeats x.01 to x.03 only
const SLOT = {
  '01': fp(16.8, 0.5, 30.5, 6.4), '02': fp(30.6, 3.3, 38.6, 8.2), '03': fp(30.5, 8.4, 38.3, 13.5), '04': fp(20.9, 7.6, 30.3, 12.6),
  '05': fp(15.0, 4.2, 20.9, 11.6), '06': fp(8.8, 4.2, 14.9, 11.3), '07': fp(0.4, 7.0, 8.6, 11.4), '08': fp(0.4, 0.4, 7.6, 7.0),
};
const M2 = { '01': 62, '02': 38, '03': 38, '04': 40, '05': 40, '06': 40, '07': 40, '08': 42 };
// Brik pricing (Oct 2026, total £3,873,000)
const PRICE = {
  G: { '01': 283000, '02': 181000, '03': 181000 },
  1: { '01': 283000, '02': 188000, '03': 188000, '04': 190500, '05': 180500, '06': 180500, '07': 190500, '08': 193000 },
  2: { '01': 288000, '02': 193000, '03': 193000, '04': 195500, '05': 185500, '06': 185500, '07': 195500, '08': 198000 },
};
const units = [];
for (const [f, short] of [[0, 'G'], [1, '1'], [2, '2']]) {
  for (const k of Object.keys(PRICE[short])) {
    const beds = k === '01' ? 2 : 1;
    units.push({
      plot: units.length + 1, apt: `${short}.${k}`, floor: f, slot: k, beds, sqft: Math.round(M2[k] * 10.764), price: PRICE[short][k], status: 'Available',
      type: beds === 2 ? 'S2' : 'S1', fp: SLOT[k].slice(), level: SPG_LEVELS[f],
      note: k === '01' ? 'Two bedrooms, over the courtyard behind Underbank Lofts' : k === '07' || k === '08' ? 'At the front, over St Petersgate' : k === '02' || k === '03' ? 'At the quiet east end' : 'Converted Victorian building',
      view: k === '07' || k === '08' ? 'St Petersgate' : k === '01' || k === '02' ? 'The courtyard behind Underbank Lofts' : 'Over the low roofs to the south-west',
    });
  }
}
export const SPG_UNITS = units;
export const SPG_PITCH = {
  S1: 'A one-bedroom apartment in a converted Victorian building on St Petersgate, beside Underbank Lofts.',
  S2: 'A two-bedroom apartment in a converted Victorian building on St Petersgate, beside Underbank Lofts.',
};
