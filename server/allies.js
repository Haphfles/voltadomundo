// People who are set free, the refuges they found, and the dead. The same rules at home (src/life.js) and online (core.js). Nothing in here draws anything.
// v.al: the allies [{ i: which name in REFUGE, n: how many live there }]. v.no: refuges that were robbed and are no friends any more.
// v.dl: the last twelve graves, v.dt: how many there ever were, v.mo: for how many of them somebody has said goodbye, v.dd: the day of the last one
import { room, folk, calm, stock, MATS, BAG } from './core.js';
export const REFUGE = ['Olho d’Água', 'Toca da Pedra', 'Buriti', 'Capão Grande', 'Vereda', 'Jatobá', 'Pouso Alto', 'Rio das Contas'], MOST = 4, ROADFOOD = 6, RESTDAYS = 2, SPARE = 90000;
export const allies = v => Array.isArray(v.al) ? v.al : [];
// enough food for the road, and not every night
export const ready = v => v.s.food < ROADFOOD ? 'food' : v.d - (v.ms ?? -9) < RESTDAYS ? 'tired' : '';
export const march = v => { if (ready(v)) return 0; v.s.food -= ROADFOOD; v.ms = v.d; return 1; };
// n people walked out. Some come home as far as there is room, the others go to a refuge, and that refuge is an ally from now on. The men who hunt them come sooner
export function freed(v, n) { const come = Math.max(0, Math.min(room(v) - folk(v), Math.ceil(n / 2))), rest = n - come, L = v.al = allies(v); let a = null, fresh = 0; v.n += come;
  if (rest) { const used = new Set([...L.map(q => q.i), ...(v.no || [])]), i = REFUGE.findIndex((_, k) => !used.has(k)); if (L.length < MOST && i >= 0) { L.push(a = { i, n: 4 + rest }); fresh = 1; } else if (L.length) { a = [...L].sort((p, q) => p.n - q.n)[0]; a.n += rest; } }
  calm(v, 6); if (v.nx) v.nx = Math.min(v.nx, v.d + 2); return { n, come, rest, to: a ? a.i : -1, fresh }; }
// somebody from here was seen stealing from them. They are allies no longer, and they come to take it back
export function broke(v, i, now, busy = 0) { const L = allies(v), a = L.find(q => q.i === i); if (!a) return 0; v.al = L.filter(q => q !== a); v.no = [...(v.no || []), i].slice(-6); calm(v, -8); if (!busy && !v.ra) { v.kd = 'revenge'; v.fr = REFUGE[i]; v.ra = now + SPARE; v.sn = 0; } return 1; }
// what somebody brings back from a visit
export const clean = bag => { const o = {}; let n = 0; for (const k of [...MATS, 'fruit']) { const m = Math.min(BAG - n, Math.max(0, Math.floor(+bag?.[k]) || 0)); if (m) { o[k] = m; n += m; } } return o; };
export function gift(v, rnd) { const L = allies(v); if (!L.length || rnd() > .12 * L.length) return null; const a = L[rnd() * L.length | 0], n = 3 + Math.min(5, a.n / 4 | 0); stock(v, n); return [a.i, n]; }
/* the dead. A positive number: old age. A negative one: a raid */
export function bury(v, raid) { if (v.n <= 6) return 0; v.n--; v.dt = (v.dt || 0) + 1; v.dd = v.d; const k = raid ? -v.dt : v.dt; v.dl = [...(v.dl || []), k].slice(-12); calm(v, -3); return k; }
// old age: seldom, and never twice in a week
export const aged = (v, rnd) => v.n > 8 && v.d - (v.dd ?? 0) >= 7 && rnd() < .12 ? bury(v, 0) : 0;
export const fallen = (v, won, hurt, rnd) => v.d - (v.dd ?? -9) >= 2 && rnd() < (won ? .1 : Math.min(.6, .3 + .1 * hurt)) ? bury(v, 1) : 0;
export function mourn(v) { if ((v.mo || 0) >= (v.dt || 0)) return 0; v.mo = v.dt; calm(v, 5); return 1; }
