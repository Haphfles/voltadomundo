// Money, seagull style. The same rules run on the server and, when there is nobody to ask, in your own browser.
// Every function takes the record of a gull, changes it, and returns what happened. `no` says why it did not.
export const HATS = { boat: 10, cone: 20, bobble: 25, cap: 30, bucket: 35, lucky: 50, viking: 70, garda: 80, top: 110, crown: 300 };
export const HUES = 12, SCARF = 10, BAGS = [20, 35, 60, 100], BAGCOST = [0, 45, 130, 320], SAFE = 40, GEAR = { binoculars: 60, camera: 120, jet: 250 }, ROOMFUL = 26;
// clothes by cut, each in as many designs as there are; ink by where it goes
export const CUTS = { tee: 30, long: 40, vest: 25, hoodie: 60 }, INK = { chest: 50, wing: 70, cheek: 30 }, TINTS = 8, DESIGNS = 24;
// a nest is made of twigs, and every room added takes more of them
export const NEST = 10, ROOMS = [15, 25, 40, 60, 80, 100];
export const HOME = { table: 20, chair: 25, lamp: 20, rug: 15, plant: 25, shelves: 40, sheep: 45, lights: 50, telly: 55, bath: 65, barrow: 75, disco: 90, jukebox: 110, tank: 130, arcade: 150, piano: 190, harp: 240, gold: 600 };
export const START = [['rug', -1.1, -.6, 0], ['table', .7, .2, 0], ['chair', -2.9, .95, -1.05], ['lamp', -4.5, 2.5, 0]];
const PAY = { chip: [3, 900], fish: [2, 900], perch: [5, 0], fire: [10, 20000], granny: [12, 20000], siren: [20, 60000], dart: [60, 90000], gift: [4, 500], santa: [60, 60000] };
// what you earned by working is never lost: whatever does not fit in the beak goes home by itself
const ERRANDS = ['fire', 'granny', 'siren', 'dart', 'gift', 'santa'];
export const fresh = () => ({ carry: 0, stash: 0, bag: 0, hats: [], hat: '', hues: [], room: START.map(a => [...a]), perches: [], gear: [], twigs: 0, rooms: [], at: {}, raids: {}, news: [], tops: [], top: '', tint: 3, ink: {} });
// what others can see you wearing
export const fit = r => { const i = r.ink ?? {}, s = Object.keys(INK).map(k => i[k] ? k + i[k] : '').join(''); return r.top || s ? `${r.top ? `${r.top}.${r.tint ?? 0}` : ''}|${s}` : ''; };
export const cap = r => BAGS[r.bag] ?? 20;
const take = (r, n) => { const k = Math.min(n, cap(r) - r.carry); r.carry += k; return k; };
export function earn(r, what, now, name) {
  const p = PAY[what]; if (!p || now - (r.at[what] ?? 0) < p[1]) return { no: '' };
  if (what === 'perch') { name = String(name).slice(0, 40); if (r.perches.includes(name) || r.perches.length > 11) return { no: '' }; r.perches.push(name); }
  r.at[what] = now; const got = take(r, p[0]), over = p[0] - got; if (over && ERRANDS.includes(what)) { r.stash += over; return { got, sent: over }; } return got ? { got } : { full: 1 };
}
export function bank(r) { const n = r.carry; r.stash += n; r.carry = 0; return { banked: n }; }
// what is at home counts too: the shop sends a boy round for it
const pay = (r, n) => { if (r.carry + r.stash < n) return false; const c = Math.min(r.carry, n); r.carry -= c; r.stash -= n - c; return true; };
const spot = (p, r) => Array.isArray(p) && p.length === 3 && p.every(Number.isFinite) && Math.hypot(p[0], p[1]) < (r.rooms?.length ? 28 : 8.2), roomful = r => ROOMFUL + 8 * (r.rooms?.length ?? 0);
export function gather(r, n, now) { if (now - (r.at.twig ?? 0) < 200) return { no: '' }; r.at.twig = now; const k = Math.max(1, Math.min(3, n | 0)); r.twigs = Math.min(999, (r.twigs ?? 0) + k); return { twigs: k }; }
// 0 to 2 open off the first room, 3 to 5 are beyond those
export function grow(r, i) { r.rooms ??= []; if (!(Number.isInteger(i) && i >= 0 && i < 6) || r.rooms.includes(i) || (i > 2 && !r.rooms.includes(i - 3))) return { no: '' }; const c = ROOMS[r.rooms.length]; if ((r.twigs ?? 0) < c) return { no: `${c - (r.twigs ?? 0)} more twigs needed` }; r.twigs -= c; r.rooms.push(i); return { grown: i }; }
export function buy(r, kind, id, p) {
  if (kind === 'hat') { if (!Object.hasOwn(HATS, id)) return { no: '' }; if (!r.hats.includes(id)) { if (!pay(r, HATS[id])) return { no: 'Not enough chips' }; r.hats.push(id); r.hat = id; return { bought: id }; } r.hat = r.hat === id ? '' : id; return { wore: 1 }; }
  if (kind === 'hue') { id = +id; if (!(Number.isInteger(id) && id >= 0 && id < HUES)) return { no: '' }; if (!r.hues.includes(id) && id !== r.hue0) { if (!pay(r, SCARF)) return { no: 'Not enough chips' }; r.hues.push(id); } return { hue: id }; }
  if (kind === 'bag') { const n = r.bag + 1; if (n >= BAGS.length) return { no: '' }; if (!pay(r, BAGCOST[n])) return { no: 'Not enough chips' }; r.bag = n; return { bought: 'bag' }; }
  if (kind === 'gear') { if (!Object.hasOwn(GEAR, id)) return { no: '' }; r.gear ??= []; if (r.gear.includes(id)) return { no: '' }; if (!pay(r, GEAR[id])) return { no: 'Not enough chips' }; r.gear.push(id); return { bought: id }; }
  if (kind === 'top') { const m = /^([a-z]+)(\d{1,2})$/.exec(id); if (!m || !Object.hasOwn(CUTS, m[1]) || !(+m[2] >= 1 && +m[2] <= DESIGNS)) return { no: '' }; r.tops ??= []; if (!r.tops.includes(id)) { if (!pay(r, CUTS[m[1]])) return { no: 'Not enough chips' }; r.tops.push(id); r.top = id; return { bought: id }; } r.top = r.top === id ? '' : id; return { wore: 1 }; }
  if (kind === 'tint') { id = +id; if (!(Number.isInteger(id) && id >= 0 && id < TINTS)) return { no: '' }; r.tint = id; return { wore: 1 }; }
  if (kind === 'ink') { const m = /^([a-z]+):(\d{1,2})$/.exec(id); if (!m || !Object.hasOwn(INK, m[1]) || !(+m[2] >= 0 && +m[2] <= DESIGNS)) return { no: '' }; r.ink ??= {}; const [, k, n] = m; if (!+n) { delete r.ink[k]; return { wore: 1 }; } if (r.ink[k] === +n) return { no: '' }; if (!pay(r, INK[k])) return { no: 'Not enough chips' }; r.ink[k] = +n; return { bought: 'ink' }; }
  if (kind === 'home') { if (!Object.hasOwn(HOME, id) || !spot(p, r)) return { no: '' }; if (r.room.length >= roomful(r)) return { no: 'No room for it' }; if (!pay(r, HOME[id])) return { no: 'Not enough chips' }; r.room.push([id, ...p]); return { bought: id }; }
  return { no: '' };
}
export function move(r, i, p) { if (!r.room[i] || !spot(p, r)) return { no: '' }; r.room[i] = [r.room[i][0], ...p]; return { moved: 1 }; }
export function sell(r, i) { const f = r.room[i]; if (!f) return { no: '' }; r.room.splice(i, 1); const got = Math.floor(HOME[f[0]] / 2); r.stash += got; return { sold: got }; }
// a raid takes at most a quarter of what is there, never the last forty, and only what the thief can carry
export function raid(thief, victim, key, now, by) {
  if (now - (thief.raids[key] ?? 0) < 12e5) return { no: 'You were just here' }; const spare = victim.stash - SAFE; if (spare < 4) return { no: 'Nothing worth taking' }; if (thief.carry >= cap(thief)) return { full: 1 };
  const got = take(thief, Math.max(1, Math.floor(spare / 4))); victim.stash -= got; thief.raids[key] = now; for (const k in thief.raids) if (now - thief.raids[k] > 12e5) delete thief.raids[k]; victim.news = [...victim.news, [by, got]].slice(-6); return { got };
}
export function spill(r, n) { const k = Math.min(r.carry, Math.max(0, Math.floor(n))); r.carry -= k; return k; }
export const pick = (r, n) => take(r, n);
