// Tiviot Dale, Stockport SK1 1TA (21 Living; Ollier Smurthwaite Architects, job A810; planning DC/093405): a new six-storey
// red-brick block on the corner of Tiviot Dale and Percy Street, the "mini Flatiron". Ground floor: two commercial units
// behind five tall brick arches on each street front, the residents' entrance at the north end of Tiviot Dale. First to
// fourth floors: six one-bedroom apartments a floor (types 1A to 1F). Fifth floor: 1A, two two-bedroom apartments, 1E, 1F.
// 29 homes in all. Prices, rents and releases: the BRIK price map (7 Oct 2026), not yet in Salesforce.
// No winter gardens (Charlie, 16 Dec: "I'd assume no winter gardens on any of these").
// Plan frame: origin = the outer north-west corner on Tiviot Dale (block plan A810_P_005, fitted to the town's map to 0.25 m);
// x runs south along the Tiviot Dale front to the corner, z = -v, the building lies at negative z (v into the building).
// Heights are metres above the residential ground floor (+44.30 m AOD).
export const TVD_FH = 2.925;
// floor levels: ground (+44.30), then +48.02 and every 2.925 m to the fifth (+59.72)
export const TVD_LEVELS = [0, 3.72, 6.645, 9.57, 12.495, 15.42];
export const TVD_SITE = {
  name: 'Tiviot Dale',
  address: 'Tiviot Dale · Percy Street · Stockport · SK1',
  developer: '21 Living',
  architect: 'Ollier Smurthwaite Architects',
  completion: 'TBC',
  lease: 'TBC',
  groundRent: 'TBC',
  serviceCharge: null,
  reservation: 2500,
  phone: '07353 164480',
  email: 'charlie@brik-studios.com',
  updated: '7 Oct 2026 (price map, not yet confirmed)',
  // model frame: x east, z south (Charter House's, which is the map turned 35.25°). Origin = the outer north-west corner;
  // the Tiviot Dale front runs on u = [0.8369, 0.5473] (the block plan fitted to the town's buildings)
  origin: [-394.213, -50.429], u: [0.836947, 0.547283], v: [-0.547283, 0.836947],
  aod0: 44.30,
};
export const TVD_FLOORS = [
  { id: 0, name: 'Ground floor', short: 'G', level: 0, note: 'Two shops or cafés behind the brick arches, and the residents’ entrance' },
  { id: 1, name: 'First floor', short: '1', level: 1 },
  { id: 2, name: 'Second floor', short: '2', level: 2 },
  { id: 3, name: 'Third floor', short: '3', level: 3 },
  { id: 4, name: 'Fourth floor', short: '4', level: 4 },
  { id: 5, name: 'Fifth floor', short: '5', level: 5, note: 'The top floor: the two two-bedroom homes on the corner' },
];
// ---- the outline (local x, z): the Tiviot Dale front, the rounded corner, Percy Street, the east wall, the north wall
export const TVD_A = [0, 0], TVD_X = [19.338, 0], TVD_C = [13.574, -18.344], TVD_B = [2.863, -21.525];
export const TVD_R = 1.6;                                   // the rounded corner (block plan); the CGI's curve
const PD = [(TVD_C[0] - TVD_X[0]) / 19.228, (TVD_C[1] - TVD_X[1]) / 19.228];   // along Percy Street, from the corner
export const TVD_PD = PD, TVD_PIN = [-0.954, 0.2998];       // Percy Street direction and its inward normal
export const TVD_T = TVD_R / Math.tan((72.56 / 2) * Math.PI / 180);   // tangent length of the corner fillet
export const TVD_T1 = [TVD_X[0] - TVD_T, 0], TVD_T2 = [TVD_X[0] + PD[0] * TVD_T, PD[1] * TVD_T];
export const TVD_CC = [TVD_T1[0], -TVD_R];                  // the corner's centre
export function tvdCorner(n = 12) {
  const a0 = Math.atan2(TVD_T1[1] - TVD_CC[1], TVD_T1[0] - TVD_CC[0]), a1 = Math.atan2(TVD_T2[1] - TVD_CC[1], TVD_T2[0] - TVD_CC[0]);
  let da = a1 - a0; if (da > Math.PI) da -= 2 * Math.PI; if (da < -Math.PI) da += 2 * Math.PI;
  const out = []; for (let i = 0; i <= n; i++) { const a = a0 + da * i / n; out.push([TVD_CC[0] + TVD_R * Math.cos(a), TVD_CC[1] + TVD_R * Math.sin(a)]); }
  return out;
}
// counter-clockwise seen from above with z as the second axis: A, along Tiviot Dale, round the corner, up Percy Street, C, B
export const TVD_OUTLINE = [TVD_A, ...tvdCorner(12), TVD_C, TVD_B];
// a point on Percy Street: s metres from the corner's apex, t metres in from the face
const P = (s, t) => [+(TVD_X[0] + PD[0] * s + TVD_PIN[0] * t).toFixed(3), +(TVD_X[1] + PD[1] * s + TVD_PIN[1] * t).toFixed(3)];
const DEP = 6.6;   // flats run 6.6 m back from the street fronts to the corridor
// each flat's outline (local x, z), after the price map's layout on the Ollier Smurthwaite finishes plans (A810_T_121–125; the
// plans carry no plot numbers): 1A at the north end of Tiviot Dale, 1B, then 1C in the wedge of the rounded corner, 1D and 1E on
// Percy Street, 1F on the east corner. The Tiviot Dale band (6.6 m deep) and the Percy Street band meet at Q (10.35, -6.6),
// 9.0 m along Percy Street from the corner, so the corner flat is the wedge in front of Q. Outlines are approximate (draft 1).
const CQ = [10.35, -DEP];
const ARC = () => tvdCorner(8).map(([x, z]) => [+(x - 0.3).toFixed(3), +(z - 0.12).toFixed(3)]);
const ED = [(TVD_B[0] - TVD_C[0]) / 11.173, (TVD_B[1] - TVD_C[1]) / 11.173];   // along the east wall, from Percy Street
const E_ = (s, t) => [+(TVD_C[0] + ED[0] * s - ED[1] * t).toFixed(3), +(TVD_C[1] + ED[1] * s + ED[0] * t).toFixed(3)];
const POLY = {
  '1A': [[0.3, -0.3], [5.2, -0.3], [5.2, -DEP], [3.4, -DEP], [3.4, -9.6], [0.75, -9.6]],
  '1B': [[5.2, -0.3], [10.35, -0.3], CQ, [5.2, -DEP]],
  '1C': [[10.35, -0.3], ...ARC(), P(9.0, 0.3), CQ],
  '1D': [P(9.0, 0.3), P(13.9, 0.3), P(13.9, DEP), CQ],
  '1E': [P(13.9, 0.3), P(18.4, 0.3), P(18.4, DEP), P(13.9, DEP)],
  '1F': [P(18.4, 0.3), E_(0.4, 0.3), E_(4.6, 0.3), E_(4.6, 5.6), P(18.4, DEP)],
  '2A': [[5.2, -0.3], [10.35, -0.3], CQ, [5.2, -DEP]],
  '2B': [[10.35, -0.3], ...ARC(), P(13.9, 0.3), P(13.9, DEP), CQ],
};
// [plot, floor, type, beds, sq ft, price, rent pcm, status, release] (BRIK price map, 7 Oct 2026; plot numbers as the price map)
const SCHED = [
  [1, 1, '1D', 1, 388, 187500, 1250, 'Available', 'R1'],
  [2, 1, '1E', 1, 391, 190000, 1250, 'Available', 'R2'],
  [3, 1, '1F', 1, 396, 190500, 1250, 'Available', 'R2'],
  [4, 1, '1A', 1, 400, 187500, 1250, 'Available', 'R1'],
  [5, 1, '1B', 1, 396, 192500, 1250, 'Available', 'R3'],
  [6, 1, '1C', 1, 404, 193500, 1250, 'Available', 'R3'],
  [7, 2, '1D', 1, 388, 189500, 1250, 'Available', 'R1'],
  [8, 2, '1E', 1, 391, 192000, 1250, 'Available', 'R2'],
  [9, 2, '1F', 1, 396, 192500, 1250, 'Available', 'R2'],
  [10, 2, '1A', 1, 400, 189500, 1250, 'Available', 'R1'],
  [11, 2, '1B', 1, 396, 194500, 1250, 'Available', 'R3'],
  [12, 2, '1C', 1, 404, 195500, 1250, 'Available', 'R3'],
  [13, 3, '1D', 1, 388, 191500, 1250, 'Available', 'R1'],
  [14, 3, '1E', 1, 391, 194000, 1250, 'Available', 'R2'],
  [15, 3, '1F', 1, 396, 194500, 1250, 'Available', 'R2'],
  [16, 3, '1A', 1, 400, 191500, 1250, 'Available', 'R1'],
  [17, 3, '1B', 1, 396, 196500, 1250, 'Available', 'R3'],
  [18, 3, '1C', 1, 404, 197500, 1250, 'Available', 'R3'],
  [19, 4, '1D', 1, 388, 193500, 1250, 'Available', 'R1'],
  [20, 4, '1E', 1, 391, 196000, 1250, 'Available', 'R2'],
  [21, 4, '1F', 1, 396, 196500, 1250, 'Available', 'R2'],
  [22, 4, '1A', 1, 400, 193500, 1250, 'Available', 'R1'],
  [23, 4, '1B', 1, 396, 198500, 1250, 'Available', 'R3'],
  [24, 4, '1C', 1, 404, 199500, 1250, 'Available', 'R3'],
  [25, 5, '1A', 1, 400, 200500, 1250, 'Available', 'R1'],
  [26, 5, '2A', 2, 594, 283000, 1500, 'Available', 'R1'],
  [27, 5, '2B', 2, 660, 312000, 1500, 'Available', 'R3'],
  [28, 5, '1E', 1, 391, 203000, 1250, 'Available', 'R2'],
  [29, 5, '1F', 1, 396, 203500, 1250, 'Available', 'R2'],
];
const NOTE = {
  '1A': 'North end of Tiviot Dale', '1B': 'Tiviot Dale front', '1C': 'The rounded corner of Tiviot Dale and Percy Street',
  '1D': 'Percy Street', '1E': 'Percy Street', '1F': 'Percy Street, the east corner',
  '2A': 'Top floor, Tiviot Dale front', '2B': 'Top floor, the rounded corner',
};
const VIEW = {
  '1A': 'West over Tiviot Dale', '1B': 'West over Tiviot Dale', '1C': 'Dual aspect round the curved corner: Tiviot Dale and Percy Street',
  '1D': 'South over Percy Street to Bridge Street', '1E': 'South over Percy Street', '1F': 'South-east over Percy Street',
  '2A': 'West over Tiviot Dale from the top floor', '2B': 'Round the corner from the top floor: Tiviot Dale and Percy Street',
};
const fpOf = (poly) => { const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]); return [Math.min(...xs), -Math.max(...zs), Math.max(...xs), -Math.min(...zs)]; };
export const TVD_UNITS = SCHED.map(([plot, floor, type, beds, sqft, price, rent, status, release]) => {
  const poly = POLY[type].map(([x, z]) => [x, z]);
  const u = { plot, floor, type, beds, sqft, price, rent, status, release, poly, fp: fpOf(poly) };
  u.apt = `${floor}.${String(plot).padStart(2, '0')}`;
  u.level = TVD_LEVELS[floor];
  u.slot = type;
  u.note = NOTE[type]; u.view = VIEW[type];
  if (type === '1C' || type === '2B') u.corner = true;
  return u;
});
export const TVD_PITCH = {
  '1A': 'A one-bedroom apartment at the north end of the Tiviot Dale front.',
  '1B': 'A one-bedroom apartment on the Tiviot Dale front, with tall paired windows.',
  '1C': 'The corner one-bedroom apartment, wrapping the rounded brick corner of Tiviot Dale and Percy Street.',
  '1D': 'A one-bedroom apartment on Percy Street.',
  '1E': 'A one-bedroom apartment on Percy Street.',
  '1F': 'A one-bedroom apartment on the east corner of Percy Street.',
  '2A': 'A two-bedroom apartment on the top floor, over Tiviot Dale.',
  '2B': 'The top-floor corner: a two-bedroom apartment round the curved brick corner, the largest home in the building.',
};
