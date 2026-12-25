// A home of one's own: flowers, pots, furniture, a bed for everybody, and the pot on the fire.
// The rules are the same at home (src/homes.js) and online (core.js). Nothing in here draws anything.
// need: what it costs from the pile of the village. r: the room it takes. soil: flowers can grow in it
export const MADE = {
  potS: { need: { clay: 1 }, r: .3, soil: 1 }, potL: { need: { clay: 3 }, r: .5, soil: 1 }, plot: { need: { stone: 2, log: 1 }, r: 1.15, soil: 1 },
  stool: { need: { log: 1 }, r: .4, seat: 1 }, bench: { need: { log: 2 }, r: .85, seat: 1 }, table: { need: { log: 3 }, r: 1.0 }, shelf: { need: { log: 2 }, r: .7 }, hammock: { need: { log: 2, thatch: 3 }, r: 1.35, seat: 1 }, lamp: { need: { log: 1, clay: 1 }, r: .3 },
};
// flowers of this land, and how many minutes they need. Water makes the rest go half as fast again, as in the garden
export const FLOWERS = { onze: 3, sempre: 4, girassol: 5, manaca: 7, heliconia: 9 }, SEEDS = 240000;
// what is cooked. need: from the pocket of whoever cooks. bowls: for the village. calm: a good meal keeps people together
export const DISHES = { beiju: { need: { cassava: 1 }, bowls: 4, calm: 1 }, angu: { need: { corn: 2 }, bowls: 5, calm: 1 }, pirao: { need: { fish: 1, cassava: 1 }, bowls: 7, calm: 3 }, caruru: { need: { okra: 3, fish: 1 }, bowls: 9, calm: 4 }, feijoada: { need: { beans: 3, meat: 1, cassava: 1 }, bowls: 16, calm: 7 } };
export const COTS = 15, MANY = 60, EACH = 14, COOKING = 40000;
const hy = Math.hypot, has = Object.hasOwn;
// where things grow wild and where fish and small game can be caught: [kind, direction, distance]. layout() in core.js finds the exact spot in each quilombo
export const WILD = [['onze', .32, 36], ['onze', 2.0, 40], ['sempre', .95, 42], ['sempre', 2.75, 47], ['girassol', 1.2, 37], ['girassol', 5.9, 40], ['manaca', 2.4, 52], ['manaca', 5.35, 45], ['heliconia', 3.3, 41], ['heliconia', 4.0, 55], ['meat', .6, 62], ['meat', 2.95, 62], ['fish', 0, -35], ['fish', 0, -13], ['fish', 0, 30]];
// the long house, the kitchen and the joiner's bench inside the fence. m: which side of the plan
export const PLACE = m => ({ long: { x: m * .9, z: -11.7 }, stove: { x: m * -7.6, z: -11.4 }, joiner: { x: m * -12.4, z: -2.9 } });
export const cot = (m, i) => ({ x: m * .9 + (i < 10 ? i - 4.5 : (i - 12) * 2.1) * .96, z: i < 10 ? -11.9 : -14.75 }); // ten beds in a row, heads to the back, and five more under the roof behind the wall

export const bloom = (q, now) => q.f ? Math.max(0, Math.min(1, (now - q.t + (q.w ? (now - q.w) * .5 : 0)) / (FLOWERS[q.f] * 60000))) : 0;
export const begin = () => ({ n: 1, L: [] });
const thing = (D, i) => D.L.find(q => q.i === i);
export { thing };
// can this stand here? Inside the fence, outside the roda, not on top of something and not where a building will stand
export function fits(L, D, k, x, z, skip = 0) { const r = MADE[k].r, d = hy(x, z); if (d > 28.3 - r || d < 8.8 + r * .5) return false; const P = PLACE(L.m); if (Math.abs(x - P.long.x) < 5.4 + r && z < P.long.z + 2.1 + r && z > P.long.z - 4.4 - r) return false; if (hy(x - P.stove.x, z - P.stove.z) < 1.9 + r || hy(x - P.joiner.x, z - P.joiner.z) < 1.6 + r || hy(x - L.PILE.x, z - L.PILE.z) < 1.9 + r) return false; if (Math.abs(x) < 1.7 + r && z > 8) return false; // the way to the gate stays open
  for (const b in L.at) for (const [a, c] of L.at[b]) if (b !== 'roda' && b !== 'wall' && hy(a - x, c - z) < 2.4 + r) return false; return !D.L.some(q => q.i !== skip && hy(q.x - x, q.z - z) < (q.r_ || MADE[q.k].r) + r); }
export function make(L, v, D, k, x, z, a, who, by) { if (!has(MADE, k) || D.L.length >= MANY || D.L.filter(q => q.who === who).length >= EACH || !fits(L, D, k, x, z)) return null; const c = MADE[k].need; if (!Object.entries(c).every(([m, n]) => v.s[m] >= n)) return null; for (const m in c) v.s[m] -= c[m]; const q = { i: D.n++, k, x, z, a, who, by }; D.L.push(q); return q; }
export function move(L, D, i, x, z, a, who) { const q = thing(D, i); if (!q || q.who !== who || !fits(L, D, q.k, x, z, i)) return null; Object.assign(q, { x, z, a }); return q; }
// taken apart: half of it goes back to the pile
export function apart(v, D, i, who, max = 99) { const q = thing(D, i); if (!q || q.who !== who) return null; D.L = D.L.filter(o => o !== q); for (const [m, n] of Object.entries(MADE[q.k].need)) v.s[m] = Math.min(max, v.s[m] + Math.floor(n / 2)); return q; }
export function sow(D, i, f, who, now) { const q = thing(D, i); if (!q || !MADE[q.k].soil || !has(FLOWERS, f) || q.f && q.who !== who) return null; q.f = f; q.t = now; q.w = q.s = 0; return q; }
export function wet(D, i, now) { const q = thing(D, i); if (!q?.f || q.w || bloom(q, now) >= 1) return null; q.w = now; return q; }
export const ready = (q, now) => !!q.f && bloom(q, now) >= 1 && now - (q.s || 0) > SEEDS;
export function reap(D, i, now) { const q = thing(D, i); if (!q || !ready(q, now)) return null; q.s = now; return q; }
export const inBloom = (D, now) => D.L.filter(q => q.f && bloom(q, now) >= 1).length;
// a bed for somebody who lives here. When the house is full, whoever has been away longest gives theirs up
export function lodge(C, who, by, now, here = new Set()) { let q = C.find(c => c.who === who); if (!q) { if (C.length < COTS) C.push(q = { who }); else { const old = C.filter(c => !here.has(c.who)).sort((a, b) => a.t - b.t)[0]; if (!old) return null; C[C.indexOf(old)] = q = { who }; } q.c = C.indexOf(q) * 3 % 8; } q.by = by; q.t = now; return q; }
