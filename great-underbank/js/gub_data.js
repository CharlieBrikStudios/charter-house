// 13–15 Great Underbank, Stockport SK1 1LF (James Dempsey's project; architect Gannon Works, job 25-02; planning DC/097973,
// registered, no decision at 15 Dec 2026). Grade II listed (entry 1356828), late 18th or early 19th century, three storeys in red
// brick with a modillion eaves cornice and a pitched slate roof. Two shops on the ground floor (no. 13 Greenhouse Books, no. 15
// Valli), their shopfronts restored; the first and second floors (offices) become two two-bedroom flats, 15A and 15B.
// Plan frame: u runs north along the Great Underbank front from the south corner of no. 15, v runs back into the building (east).
// Metres off the Gannon Works planning drawings at 1:100 (L(-2)002 P03, L(-4)002 Rev 01, L(-3)001 P03). Footprints are stored as
// [u0, v0, u1, v1] with v negated, the convention the engine uses for plan-frame buildings (local x = u, local z = -v).
// Heights are metres above the ground floor (+45.83 m AOD); first floor +3.42, second floor +6.38, eaves +8.93, ridge +11.43.
export const GUB_FH = 3.0;
export const GUB_LEVELS = [0, 3.42, 6.38];
export const GUB_SITE = {
  name: '13–15 Great Underbank',
  address: '13–15 Great Underbank · Stockport · SK1 1LF',
  developer: 'Brik Studios',
  architect: 'Gannon Works',
  completion: 'TBC',
  lease: 'TBC',
  groundRent: 'TBC',
  serviceCharge: 0,
  reservation: 0,
  phone: '07353 164480',
  email: 'charlie@brik-studios.com',
  updated: '16 Dec 2026',
  // model frame: x east, z south (Charter House's). Origin = the south corner of no. 15's front on Great Underbank (OpenStreetMap
  // footprints of nos. 13 and 15); the front runs north on a bearing of about 341°
  origin: [-265.4, 37.5], u: [-0.330, -0.944], v: [0.944, -0.330],
  aod0: 45.83,
};
export const GUB_FLOORS = [
  { id: 0, name: 'Ground floor', short: 'G', level: 0, note: 'Two restored shops: no. 13 and no. 15' },
  { id: 1, name: 'First floor', short: '1', level: 1 },
  { id: 2, name: 'Second floor', short: '2', level: 2, note: 'Under the original roof trusses, left on show' },
];
const fp = (u0, v0, u1, v1) => [u0, -v1, u1, -v0];
// both flats fill the main floor plate over the shops and the outrigger behind no. 15
const SCHED = [
  // [plot, name, floor, beds, sqft (approx., from the planning plans; to confirm), status]
  [1, '15A', 1, 2, 650, 'Available'],   // shown as available with "Price TBC" (a 'Coming soon' status read as sold: red cross, dimmed)
  [2, '15B', 2, 2, 650, 'Available'],
];
export const GUB_UNITS = SCHED.map(([plot, name, floor, beds, sqft, status]) => ({
  plot, floor, beds, sqft, price: null, status, type: '2B', slot: 'm', apt: name,
  fp: fp(0.35, 0.35, 7.65, 7.65), level: GUB_LEVELS[floor],
  note: floor === 2 ? 'Second floor, under the original roof trusses' : 'First floor, three tall sash windows onto Great Underbank',
  view: 'Over Great Underbank to Underbank Hall',
}));
