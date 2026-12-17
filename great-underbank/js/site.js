// Which development this page sells: Charter House (default) or The Print House (window.__SITE = 'ph', set by the print-house/3d page).
// Everything the selector shows (units, floors, prices, copy) comes through here, so one engine serves both.
import * as CHD from './data.js?v=1796720000';
import { PH_SITE, PH_FLOORS, PH_UNITS, PH_FH } from './ph_data.js?v=1796720000';
import { OSL_SITE, OSL_FLOORS, OSL_UNITS, OSL_FH } from './osl_data.js?v=1796720000';
import { UBL_SITE, UBL_FLOORS, UBL_UNITS, UBL_FH } from './ubl_data.js?v=1796720000';
import { GUB_SITE, GUB_FLOORS, GUB_UNITS, GUB_FH } from './gub_data.js?v=1796720000';

export const IS_PH = typeof window !== 'undefined' && window.__SITE === 'ph';   // the Print House edition lives on its own link (print-house/3d) from 18 Nov; ?site=ph no longer opens it here
// Oldham Street Lofts, Hyde (window.__SITE = 'osl' or ?site=osl): a different town, built in the same plan-frame way as The Print House
export const IS_OSL = typeof window !== 'undefined' && (window.__SITE === 'osl' || /[?&]site=osl\b/.test(location.search));
// Underbank Lofts, St Petersgate, Stockport (window.__SITE = 'ubl' or ?site=ubl): in the same Stockport world as The Print House
export const IS_UBL = typeof window !== 'undefined' && (window.__SITE === 'ubl' || /[?&]site=ubl\b/.test(location.search));
// 13–15 Great Underbank, Stockport (window.__SITE = 'gub' or ?site=gub): James's listed shops with two flats over, in the same Stockport world
export const IS_GUB = typeof window !== 'undefined' && (window.__SITE === 'gub' || /[?&]site=gub\b/.test(location.search));
export const PLANF = IS_PH || IS_OSL || IS_UBL || IS_GUB;
export const START_AREA = typeof window !== 'undefined' && (window.__START === 'area' || /[?&]start=area\b/.test(location.search));
export const UNITS = IS_GUB ? GUB_UNITS : IS_UBL ? UBL_UNITS : IS_OSL ? OSL_UNITS : IS_PH ? PH_UNITS : CHD.UNITS;
export const FLOORS = IS_GUB ? GUB_FLOORS : IS_UBL ? UBL_FLOORS : IS_OSL ? OSL_FLOORS : IS_PH ? PH_FLOORS : CHD.FLOORS;
export const SITE = IS_GUB ? GUB_SITE : IS_UBL ? UBL_SITE : IS_OSL ? OSL_SITE : IS_PH ? PH_SITE : CHD.SITE;
export const FLOOR_H = IS_GUB ? GUB_FH : IS_UBL ? UBL_FH : IS_OSL ? OSL_FH : IS_PH ? PH_FH : CHD.FLOOR_H;
export const STATUS = {
  ...CHD.STATUS,
  'Exchanged': { key: 'sold', label: 'Reserved', color: '#e3242b' },   // every sold unit reads Reserved (Charlie, 8 Dec: "on all models, where it says sold on each unit, use the word reserved instead")
  'Complete': { key: 'sold', label: 'Reserved', color: '#e3242b' },
  // the Print House shows a sale agreed as sold too (Charlie, 8 Dec: "why these say sale agreed and some of them say sold... just say sold")
  'Coming soon': { key: 'available', label: 'Coming soon', color: '#f4d79a' },   // 13–15 Great Underbank: not priced yet
  ...(IS_PH ? { 'In Legals': { key: 'sold', label: 'Reserved', color: '#e3242b' } } : {}),
};
export const INTERIORS = CHD.INTERIORS;
export const SUN = PLANF ? {} : CHD.SUN;
export const fmtGBP = CHD.fmtGBP, sqm = CHD.sqm;
export const NAME = SITE.name;
