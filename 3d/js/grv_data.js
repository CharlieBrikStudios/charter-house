// The Grove, Buxton: the former Grove Hotel (c.1770, Grade II, HE 1257938) and its 1883 cast-iron glazed canopy on Grove
// Parade, on the corner of Terrace Road and Spring Gardens, Buxton SK17 6AJ. AH2 Buxton Ltd; Still House Design
// (HPK/2024/0299, listed building consent HPK/2024/0302). Seventeen apartments on the first, second and third floors
// (units 1–17); the ground floor stays as let shops under the canopy.
// Unit numbers, beds and areas from the approved GA plans (P101G, P201G, P301G: room schedules and the GIA schedule);
// prices from the Brik Studios price schedule (November 2026). Statuses are all Available until the Salesforce feed is in.
// Plan frame: u runs north along the Grove Parade front from the start of the curved corner (the Spring Gardens end),
// v runs back into the building (east). Metres off the plans at 1:100, laid on the OpenStreetMap / Overture footprint.
// Footprints are stored as [u0, v0, u1, v1] with v negated, the convention the engine uses for plan-frame buildings.
// Heights: the model's datum (y = 0) is the FIRST floor (+2.70 above the Grove Parade pavement), so floor f of the
// selector sits at f x 2.70 like the other plan-frame sites; the shops' ground floor is at y = -2.70.
import { GRV_FIT } from './grv_rooms.js?v=1796680000';
export const GRV_FH = 2.7;
export const GRV_GF = -2.7;   // the ground floor (shops), below the datum
export const GRV_SITE = {
  name: 'The Grove',
  address: 'Grove Parade · Buxton · SK17 6AJ',
  developer: 'AH2 Buxton Ltd',
  architect: 'Still House Design',
  completion: 'Mid 2027',    // Charlie, 16 Dec: refurbishment completes in about six months
  lease: '999 years',        // to confirm
  groundRent: 'Peppercorn',  // to confirm
  serviceCharge: null,       // to confirm
  reservation: 3000,
  whatsapp: '447353164480',
  phone: '07353 164480',
  email: 'charlie@brik-studios.com',
  updated: '16 Dec 2026',
  // model frame: x east, z south, origin at the start of the curved corner on the Grove Parade front
  // (OSGB 405901.5 E, 373562.5 N); u along the front on a bearing of about 334°, v back into the building
  origin: [0, 0], u: [-0.4415, -0.898],
  osgb: [405901.5, 373562.5],
};
export const GRV_FLOORS = [
  { id: 0, name: 'First floor', short: '1', level: 0 },
  { id: 1, name: 'Second floor', short: '2', level: 1 },
  { id: 2, name: 'Third floor', short: '3', level: 2, note: 'Top floor, under the slate roof' },
];
const fp = (u0, v0, u1, v1) => [u0, -v1, u1, -v0];
// slots off P101G / P301G (the second floor repeats the first: unit n + 6 above unit n)
const SLOT = {
  a: fp(-4.6, 6.5, 8.3, 16.0),    // the Spring Gardens wing (units 1, 7, 13)
  b: fp(-4.6, 0.2, 10.5, 6.0),    // the curved corner over Grove Parade and Spring Gardens (2, 8; 14 on the third)
  c: fp(10.5, 0.2, 17.5, 5.2),    // the middle of the Grove Parade front (3, 9)
  d: fp(17.5, 0.2, 26.0, 4.6),    // the north end of the front (4, 10)
  e: fp(21.8, 4.6, 26.0, 9.5),    // behind the north end (5, 11)
  f: fp(15.0, 9.5, 26.0, 16.4),   // the rear wing at the north end (6, 12)
  t15: fp(9.2, 0.2, 20.0, 5.2),   // third floor: 15 in the middle of the front
  t16: fp(20.0, 0.2, 26.0, 6.0),  // third floor: 16 at the north end
  t17: fp(10.2, 7.0, 19.0, 13.0), // third floor: 17 behind, over the courtyard
};
// [unit, floor index, slot, beds, GIA m², price]
// Units 4 and 5: the pricing sheet's sizes (69.2 / 42.3 m²), not the plans' (61.0 / 61.3), until James confirms (Chaz, 16 Dec)
const SCHED = [
  [1, 0, 'a', 2, 64.9, 234000], [2, 0, 'b', 2, 85.5, 265000], [3, 0, 'c', 1, 39.3, 177000], [4, 0, 'd', 2, 69.2, 265000], [5, 0, 'e', 1, 42.3, 182000], [6, 0, 'f', 2, 62.6, 218000],
  [7, 1, 'a', 2, 64.9, 229000], [8, 1, 'b', 2, 85.5, 265000], [9, 1, 'c', 1, 39.1, 177000], [10, 1, 'd', 2, 61.8, 244000], [11, 1, 'e', 1, 56.8, 187000], [12, 1, 'f', 2, 71.5, 229000],
  [13, 2, 'a', 1, 56.0, 192000], [14, 2, 'b', 2, 80.0, 265000], [15, 2, 't15', 2, 63.0, 239000], [16, 2, 't16', 2, 63.4, 239000], [17, 2, 't17', 1, 37.0, 161000],
];
const NOTE = {
  a: 'Spring Gardens wing, over the canopy', b: 'The curved corner of Grove Parade and Spring Gardens', c: 'Middle of the Grove Parade front',
  d: 'North end of the Grove Parade front', e: 'Behind the north end, quiet side', f: 'Rear wing, quiet side',
  t15: 'Top floor, Grove Parade front', t16: 'Top floor, north end of the front', t17: 'Top floor, over the courtyard',
};
const VIEW = {
  a: 'Over Spring Gardens and the glazed canopy', b: 'Dual aspect across to The Crescent, the Pump Room and The Slopes',
  c: 'Across Terrace Road to The Crescent and the Pump Room', d: 'Across to The Crescent and the Cavendish Arcade',
  e: 'Over the rear courtyard', f: 'Over the rear courtyard and the rooftops',
  t15: 'Across to The Crescent and The Slopes', t16: 'Across to The Crescent and the Cavendish Arcade', t17: 'Over the rooftops of the town',
};
export const GRV_UNITS = SCHED.map(([plot, floor, slot, beds, gia, price]) => ({
  plot, floor, slot, beds, price, status: 'Available',
  sqft: Math.round(gia * 10.7639), gia,
  type: (beds === 2 ? '2' : '1') + slot.toUpperCase().replace('T', ''),
  fp: GRV_FIT.units[plot] ? GRV_FIT.units[plot].fp : SLOT[slot].slice(),   // each flat's outline off the traced GA plans (16 Dec)
  poly: GRV_FIT.units[plot]?.poly,
  apt: `${GRV_FLOORS[floor].short}.${String(plot).padStart(2, '0')}`,
  note: NOTE[slot], view: VIEW[slot],
}));
