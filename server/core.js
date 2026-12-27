// The rules of the online game. Knows nothing about where it runs: local.js runs it on a computer, worker.js on Cloudflare.
// A Room is one quilombo with the people in it. The Atlas is the map with all quilombos.
// A connection has send(text), close() and st (a small object that is kept while the room sleeps).
import { WILD, DISHES, COOKING, begin, make, move, apart, sow, wet, reap, inBloom, lodge } from './home.js';
import { allies, march, freed, broke, clean, gift, aged, mourn } from './allies.js';
import * as Night from './night.js';
import { plan as plot, watched, warning, nightIn, muster, step, over, claim, moved, release, wound, result } from './raid.js';
export { nightIn };
// MAX: how many people can play in one place at a time. FOLK: how many can live in a quilombo, players and villagers together
export const MAX = 15, FOLK = 100, BEDS = 12, MINE = 4, GAME = 20, TOWNS = 300;
const LOOKS = new Set(['hero3', 'kito', 'luzia', 'amaro', 'joana', 'bento', 'zefa', 'tião', 'rosa', 'carrier', 'dita', 'joaquim']), ANIMS = new Set(['idle', 'ginga', 'clap', 'berimbau', 'sit', 'pick', 'pour', 'cheer', 'drum', 'lie']);
const KICKS = new Set(['ponteira', 'queixada', 'armada', 'rasteira', 'chapa', 'bencao', 'frente', 'meialua', 'meialua_au', 'esquiva', 'au', 'backflip', 'jump', 'leap']), CROPS = { beans: 2, corn: 5, gourd: 8, cassava: 15, okra: 4 };
/* ---------- a life online: reputation, ranks, wounds and age ---------- */
// Only time in which the person really plays counts. A year goes by every YEAR minutes. Whoever has the reputation of a master and is old enough becomes one: from then on they do not get older, only wiser
export const CITY = 'a-cidade', YEAR = 5, YOUNG = 18, ELDER = 70, MATURE = 45, RANKS = [['Newcomer', 0], ['Player', 30], ['Bamba', 100], ['Contramestre', 220], ['Mestre', 400]], PLAYS = { drum: 1, viola: 2, medio: 3, gunga: 4 }, BOUT = 120;
export const ageOf = me => Math.min(ELDER, YOUNG + Math.floor((me.ma || me.m) / YEAR)), rankOf = me => me.ma ? 4 : Math.min(3, RANKS.findLastIndex(q => me.r >= q[1])), wisdom = me => me.ma ? Math.floor((me.m - me.ma) / 10) : 0;
export const newborn = () => ({ m: 0, r: 0, w: 0, l: 0, b: 0, h: 0, ma: 0, v: {}, sk: { str: 0, spd: 0, acc: 0 }, x: {} }); // minutes, reputation, wins, losses, people beaten, wound, when they became a master, how often each person was beaten
const HIT = { ponteira: 7, queixada: 10, armada: 14, rasteira: 6, chapa: 9, bencao: 8, frente: 11, meialua: 24, meialua_au: 17 }, PUBLIC = /^[0-9a-f]{18}$/, card = me => ({ ag: ageOf(me), rk: rankOf(me), hu: me.h || 0 }), WOUND = new Set(['cut', 'rib', 'ankle']);
const num = (v, a, b) => Math.max(a, Math.min(b, Number.isFinite(+v) ? Math.round(+v * 100) / 100 : 0));
// names: letters only, short, and nothing ugly in English or Portuguese (also with numbers for letters or spaces between them)
const UGLY = ['nigg', 'niger', 'fuck', 'shit', 'cunt', 'bitch', 'whore', 'slut', 'rape', 'hitler', 'nazi', 'faggot', 'penis', 'dick', 'pussy', 'porn', 'puta', 'puto', 'caralho', 'buceta', 'boceta', 'viado', 'veado', 'bicha', 'cuzao', 'foder', 'fodase', 'fdp', 'merda', 'porra', 'macaco', 'macaca', 'crioul', 'estupr', 'arrombad', 'piroca', 'pinto', 'xoxota', 'escravo', 'slave', 'monkey', 'kkk'];
export function cleanName(s) { s = String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{M}' -]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim(); const flat = s.normalize('NFD').replace(/[^a-z]/gi, '').toLowerCase(), tight = flat.replace(/(.)\1+/g, '$1'); if (flat.length < 2 || UGLY.some(u => flat.includes(u) || u.length > 3 && tight.includes(u.replace(/(.)\1+/g, '$1')) && !['niger'].includes(u))) return null; return s; }
export const growth = (b, now) => b?.c ? Math.min(1, (now - b.t + (b.w ? (now - b.w) * .5 : 0)) / (CROPS[b.c] * 60000)) : 0;
// a name for a quilombo is put together from two lists, so nobody can write anything on the map
export const FIRST = ['Pedra', 'Serra', 'Mata', 'Lagoa', 'Barra', 'Cachoeira', 'Várzea', 'Gruta', 'Colina', 'Ladeira'], SECOND = ['Alta', 'Funda', 'Clara', 'do Sol', 'da Lua', 'das Flores', 'do Vento', 'da Onça', 'do Ipê', 'das Águas', 'do Tambor', 'da Palmeira'];

/* ---------- the village: the same rules at home and online ---------- */
// The land goes on for LAND metres around the roda. The river runs along river(z). NODES are the places where something can be gathered; what is taken grows back after REGROW
export const LAND = 92, REGROW = 240000, DAY = 180000, WARN = 60000, BAG = 8, MATS = ['log', 'clay', 'stone', 'thatch'], PILE = { x: -4.4, z: 15.2 }, GATES = [[0, 5], [1.373, 2.3], [4.515, 2.3]];
export const river = z => -60 + 8 * Math.sin(z * .045);
export const NODES = [...[[-14, 44], [14, 46], [-26, 52], [28, 58], [8, 61], [-10, 67], [-33, 33], [-20, -44], [4, -47], [20, -56], [-36, -38], [-8, -65], [37, 9], [66, 6]].map(q => ['log', ...q]), ...[-46, -24, -4, 18, 42].map(z => ['clay', river(z) + 8.5, z]), ...[[45, -29], [51, -45], [63, -35], [43, -52], [68, -49], [57, -20]].map(q => ['stone', ...q]), ...[[41, 30], [49, 40], [57, 29], [44, 52], [61, 45], [53, 57]].map(q => ['thatch', ...q]), ...[[39, -9], [-34, -64], [24, 76], [72, 24], [-37, -13]].map(q => ['fruit', ...q])];
// at: where each level stands [x, z, turn]. need: what each level costs
export const BUILDINGS = {
  house: { at: [[-11.5, -22.4, .3], [3.6, -24.2, -.1], [18.6, -18.4, -.75], [-24.6, 1.4, 1.5]], need: [{ log: 3, clay: 4, thatch: 4 }, { log: 3, clay: 4, thatch: 4 }, { log: 4, clay: 5, thatch: 4 }, { log: 4, clay: 5, thatch: 4 }] },
  store: { at: [[-10.6, 16.2, .5]], need: [{ log: 5, thatch: 4 }] },
  well: { at: [[-5.2, 9.6, 0]], need: [{ log: 2, stone: 6 }] },
  mill: { at: [[12, -9.4, -.6]], need: [{ log: 4, clay: 4, stone: 2 }] },
  weir: { at: [[river(6) + 5.4, 6, 1.57]], need: [{ log: 4, stone: 4 }] },
  wall: { at: [[-7.4, 27.4, 3.14], [-7.4, 27.4, 3.14]], need: [{ log: 8 }, { log: 8, stone: 4 }] },
  tower: { at: [[8.2, 25.4, 3.14]], need: [{ log: 8, thatch: 2 }] },
  traps: { at: [[7.6, 35.5, 0]], need: [{ log: 4, thatch: 3 }] },
  heal: { at: [[24.4, -.6, -1.6]], need: [{ log: 3, clay: 4, thatch: 3 }] },
  roda: { at: [[-6.6, 2.2, 1.8]], need: [{ log: 5, clay: 5, thatch: 2 }] },
  // outside the fence. layout() looks for the best ground in each quilombo. pop: how many people must live here before it makes sense
  field: { at: [], pop: [14, 26, 45, 65], need: [{ log: 4, stone: 2 }, { log: 5, stone: 3 }, { log: 6, stone: 4 }, { log: 6, stone: 5 }] },
  hamlet: { at: [], pop: [20, 32, 44, 56, 68, 80], need: [{ log: 8, clay: 8, thatch: 8 }, { log: 9, clay: 9, thatch: 9 }, { log: 10, clay: 10, thatch: 10 }, { log: 11, clay: 11, thatch: 10 }, { log: 12, clay: 12, thatch: 11 }, { log: 13, clay: 13, thatch: 12 }] },
  forge: { at: [], pop: [24], need: [{ log: 6, clay: 6, stone: 8 }] },
  lookout: { at: [], pop: [30], need: [{ log: 10, stone: 6, thatch: 3 }] },
};
// Every quilombo lies differently in its own country. Its id decides: which side the river is on, how it bends, where the hill and the open fields are, how the houses stand.
// Pedra Alta keeps the first plan. lay is the same on the server and in the game, because the server checks where people stand
// the paths of the open land [from x, z, to x, z], for the first plan
export const ROADS = [[0, 26, 0, 46], [0, 46, -20, 58], [0, 46, 20, 60], [20, 60, 30, 88], [-20, 58, -30, 74], [29, 6, 42, 0], [42, 0, 52, -28], [42, 0, 50, 34], [42, 0, 90, 8], [-29, -6, -46, -2], [-46, -2, -51, 18], [-46, -2, -48, -26], [-48, -26, -20, -44], [-20, -44, 4, -52], [4, -52, 34, -70], [4, -52, 2, -90], [52, -28, 34, -70], [-20, 58, -50, 42]];
export const offRoad = (x, z) => Math.min(...ROADS.map(([a, b, c, d]) => { const u = c - a, v = d - b, k = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v))); return Math.hypot(x - a - u * k, z - b - v * k); }));
const PLANS = new Map(), num32 = s => [...String(s)].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
export function layout(id) { if (PLANS.has(id)) return PLANS.get(id); const plain = !id || id === 'pedra-alta', h = plain ? 0 : num32(id), dice = n => (num32(id + '/' + n) >>> 8) % 1000 / 1000, m = plain ? 1 : h >>> 5 & 1 ? -1 : 1, s = plain ? 0 : h >>> 9 & 1;
  const [base, amp, fq, ph] = plain ? [60, 8, .045, 0] : [[60, 8, .045, 0], [63, 13, .036, 1.3], [56, 5, .085, .6], [62, 11, .055, 3.4]][h >>> 12 & 3], bend = z => -base + amp * Math.sin(z * fq + ph), river_ = z => m * bend(z), zz = z => s ? 2 - z : z, off = n => plain ? 0 : (dice(n) - .5) * 5;
  const nodes = NODES.map(([k, x, z], i) => k === 'clay' ? [k, river_(z) + m * 8.5, z] : k === 'stone' || k === 'thatch' ? [k, m * x, zz(z)] : k === 'fruit' && x < 0 && z < -40 ? [k, m * (bend(z) + 21), z] : [k, m * (x + off('x' + i)), z + off('z' + i)]);
  const at = {}; for (const k in BUILDINGS) at[k] = BUILDINGS[k].at.map(([x, z, r]) => k === 'weir' ? [river_(6) + m * 5.4, 6, m * 1.57] : [m * x, z, m * r]);
  // seeds, fish and game: each spot moves along until it is clear of everything else
  const hill = [m * 57, zz(-38)], quiet = [[m * -33, 77], [hill[0] + m * 2, hill[1] - 1], [m * 37, -74], [river_(-64) + m * 9, -64]], open = (x, z) => nodes.every(q => Math.hypot(q[1] - x, q[2] - z) > 5.6) && quiet.every(q => Math.hypot(q[0] - x, q[1] - z) > 6) && Math.hypot(hill[0] - x, hill[1] - z) > 6 && Math.abs(x - river_(z)) > 15 && Object.values(at).flat().every(q => Math.hypot(q[0] - x, q[1] - z) > 5), finds = [];
  for (const [k, a, r] of WILD) { if (k === 'fish') { finds.push([k, river_(r) + m * 8.1, r]); continue; } for (let j = 0; j < 60; j++) { const A = m * (a + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * .11), R = Math.min(78, r + j % 3 * 3), x = Math.sin(A) * R, z = Math.cos(A) * R; if (j < 59 && !(open(x, z) && finds.every(q => Math.hypot(q[1] - x, q[2] - z) > 6))) continue; finds.push([k, x, z]); break; } }
  // fields, small villages, the forge and the lookout: the spot with the most room round it, not too far out
  { const put = [], spot = (r, near, far) => { let best = null, top = -99; for (let i = 0; i < 90; i++) for (let R = near; R <= far; R += 3) { const a = i / 90 * Math.PI * 2, x = Math.sin(a) * R, z = Math.cos(a) * R, gap = Math.min(...nodes.map(q => Math.hypot(q[1] - x, q[2] - z) - r - 2.2), ...finds.map(q => Math.hypot(q[1] - x, q[2] - z) - r - 1.5), ...quiet.map(q => Math.hypot(q[0] - x, q[1] - z) - r - 3), ...put.map(q => Math.hypot(q[0] - x, q[1] - z) - r - q[2] - 2), Math.abs(x - river_(z)) - r - 11, Math.hypot(hill[0] - x, hill[1] - z) - r - 17, offRoad(m * x, z) - r * .8), s = Math.min(gap, 1.5) - (R - near) * .012; if (s > top) { top = s; best = [x, z]; } } put.push([...best, r]); return best; }, face = ([x, z]) => [Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.atan2(-x, -z)];
    at.hamlet = []; at.field = []; for (let i = 0; i < 4; i++) at.hamlet.push(face(spot(7.5, 44, 74))); at.forge = [face(spot(4, 38, 60))]; for (let i = 0; i < 4; i++) at.field.push(face(spot(5.5, 40, 76))); for (let i = 0; i < 2; i++) at.hamlet.push(face(spot(7, 44, 80))); const k = Math.hypot(...hill); at.lookout = [[hill[0] - hill[0] / k * 6, hill[1] - hill[1] / k * 6, Math.atan2(-hill[0], -hill[1])]]; }
  const L = { id: id || 'pedra-alta', plain, m, s, river: river_, NODES: nodes, FINDS: finds, at, PILE: { x: m * PILE.x, z: PILE.z }, GATES: GATES.map(([a, w]) => [(m * a + Math.PI * 2) % (Math.PI * 2), w]).sort((a, b) => a[0] - b[0]), hill: [m * 57, zz(-38)], high: plain ? 1 : .8 + dice('hill') * .75, look: plain ? 0 : 1 + (h >>> 16) % 4, woods: plain ? 1 : .7 + dice('woods') * .7 }; if (PLANS.size > 400) PLANS.clear(); PLANS.set(id, L); return L; }
export const STEPS = Object.values(BUILDINGS).reduce((n, b) => n + b.need.length, 0);
export const village = (now = Date.now()) => ({ d: 1, at: now, s: { log: 0, clay: 0, stone: 0, thatch: 0, food: 12 }, b: {}, n: 8, h: 50, g: {}, r: 0, ra: 0, nx: 4, f: 0 });
const lim = (v, a, b) => Math.max(a, Math.min(b, v)), lv = (v, k) => v.b[k] || 0;
export const level = lv, built = v => Object.keys(BUILDINGS).reduce((n, k) => n + lv(v, k), 0), sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
// v.n villagers and v.p players who have their bed here
export const folk = v => v.n + (v.p || 0);
export const room = v => Math.min(FOLK, 10 + 4 * lv(v, 'house') + Math.round(74 * lv(v, 'hamlet') / 6)), larderMax = v => 40 + 60 * lv(v, 'store'), pileMax = v => 40 + 40 * lv(v, 'store'), eats = v => Math.ceil(folk(v) / 3), makes = v => 4 * lv(v, 'mill') + 4 * lv(v, 'weir') + 7 * lv(v, 'field');
export const safety = v => Math.min(100, 8 + 20 * lv(v, 'wall') + 14 * lv(v, 'tower') + 12 * lv(v, 'traps') + 10 * lv(v, 'lookout') + 8 * lv(v, 'forge') + 4 * allies(v).length + Math.min(10, folk(v) / 5 | 0)); // friends nearby keep their eyes open too
// where harmony is heading: a roof for everybody, food in the store, a place to play, a place to heal, and flowers (bl: how many are in bloom)
export const wish = v => lim(38 + (folk(v) <= room(v) ? 8 : -14) + (v.s.food >= eats(v) * 2 ? 10 : 0) + 18 * lv(v, 'roda') + 14 * lv(v, 'heal') + 6 * lv(v, 'well') + (safety(v) >= 50 ? 6 : 0) + Math.min(8, v.bl || 0), 0, 100);
export const waits = (v, k) => { const n = BUILDINGS[k].pop?.[lv(v, k)] || 0; return folk(v) < n ? n : 0; }; // how many people it needs first
export const cost = (v, k) => Object.hasOwn(BUILDINGS, k) && !waits(v, k) && BUILDINGS[k].need[lv(v, k)] || null, afford = (v, k) => { const c = cost(v, k); return !!c && Object.entries(c).every(([m, n]) => v.s[m] >= n); };
export const ripe = (v, i, now) => !v.g[i] || now - v.g[i] > REGROW;
export const calm = (v, n) => { v.h = lim(Math.round(v.h + n), 0, 100); };
export const stock = (v, food) => { v.s.food = lim(v.s.food + food, 0, larderMax(v)); };
export function take(v, bag, i, now) { const q = NODES[i]; if (!q || !ripe(v, i, now) || sum(bag) >= BAG) return 0; const n = Math.min(2, BAG - sum(bag)); bag[q[0]] = (bag[q[0]] || 0) + n; v.g[i] = now; for (const k in v.g) if (now - v.g[k] > REGROW) delete v.g[k]; return n; }
export function give(v, bag) { const got = { ...bag }; for (const k in bag) { if (k === 'fruit') stock(v, bag[k] * 2); else if (MATS.includes(k)) v.s[k] = Math.min(pileMax(v), v.s[k] + bag[k]); delete bag[k]; } return got; }
// q: how well the people kept the beat while they worked, 0 to 1
export function raise(v, k, q = .5) { if (!Object.hasOwn(BUILDINGS, k) || !afford(v, k)) return 0; for (const [m, n] of Object.entries(cost(v, k))) v.s[m] -= n; v.b[k] = lv(v, k) + 1; calm(v, 2 + Math.round(4 * lim(q, 0, 1))); return v.b[k]; }
export const feastCost = v => Math.min(40, Math.max(8, folk(v))); export function feast(v) { if (v.f === v.d || v.s.food < feastCost(v)) return 0; v.s.food -= feastCost(v); v.f = v.d; calm(v, 14); return 1; }
// one day goes by. Tells what happened
export function dawn(v, now, rnd = Math.random, night = nightIn(now)) { v.d++; v.at = now; const e = eats(v), m = makes(v), o = { d: v.d, eat: e, made: m, came: 0, left: 0, hungry: 0, work: {}, raid: 0 }; v.s.food += m - e; if (v.s.food < 0) { v.s.food = 0; o.hungry = 1; calm(v, -12); } stock(v, 0); calm(v, (wish(v) - v.h) * .3);
  for (let i = Math.floor((Math.min(v.n, 30) / 5 + Math.max(0, v.n - 30) / 12) * v.h / 50 + rnd()); i > 0; i--) { const k = MATS[rnd() * 4 | 0]; if (v.s[k] < pileMax(v)) { v.s[k]++; o.work[k] = (o.work[k] || 0) + 1; } }
  if (o.hungry && v.h < 25 && v.n > 6) { v.n--; o.left = 1; } else if (!o.hungry && v.h >= 40 && folk(v) < room(v) && v.s.food >= e) { const f = room(v) - folk(v); o.came = Math.min(f, 1 + (v.h >= 62) + (v.h >= 80) + (f / 8 | 0)); v.n += o.came; }
  if (v.d >= v.nx) { v.nx = v.d + (v.r > 5 ? 3 : 4); v.kd = plot(v, night, rnd); v.ra = now + warning(v); v.sn = watched(v, v.kd) ? 0 : 1; o.raid = v.sn ? 0 : 1; o.kind = v.sn ? '' : v.kd; } const g = gift(v, rnd), a = o.hungry ? 0 : aged(v, rnd); if (g) o.gift = g; if (a) o.died = a; return o; }
export const danger = v => Math.min(96, 20 + 9 * v.r);
// the hunters arrive. more: help from the people standing at the gate. Returns how the village did
export function raided(v, more = 0) { const a = danger(v), d = safety(v) + more; v.ra = 0; v.r++; const won = d >= a; let lost = 0; if (won) calm(v, 6); else { lost = Math.ceil(v.s.food / 3); v.s.food -= lost; calm(v, -10); } return { won, lost, a, d }; }
// how long a quilombo stays angry with a thief, and how long one is left in peace after people came for revenge
export const GRUDGE = 24 * 3600000, TRUCE = 30 * 60000, FOUNDER = 2;
export const slug = s => s.normalize('NFD').replace(/[^a-z ]/gi, '').toLowerCase().replace(/ /g, '-');

// how far a voice carries, in metres
export const EARSHOT = 28;
export class Room {
  // tell(info): lets the map know how many people are here
  // book: where the life of each person is kept, the same for all places. { get(who), put(who, me, name), top() }
  constructor(store, conns, tell = () => {}, now = Date.now, book = new Shelf(), rnd = Math.random) { Object.assign(this, { store, conns, tell, now, book, rnd }); }
  get street() { return this.town === CITY; }
  async load() { if (this.beds) return; this.beds = await this.store.get('beds') || Array(BEDS).fill(null); this.crops = await this.store.get('crops') || 0; this.v = await this.store.get('v') || village(this.now()); this.D = await this.store.get('things') || begin(); this.C = await this.store.get('cots') || []; this.E = await this.store.get('foes') || {}; this.v.p = this.C.length; this.R = await this.store.get('raid') || null; if (this.R && this.now() - this.R.t > 300000) this.R = null; this.N = await this.store.get('night') || null; if (Night.stale(this.N, this.now())) this.N = null; }
  // everybody who is connected. people() leaves out those who are away on a night to free people (night.js)
  every() { return [...this.conns()].filter(c => c.st?.id); }
  people() { return this.every().filter(c => !c.st.nt); }
  get KICKS() { return KICKS; }
  all(m, not) { const s = JSON.stringify(m); for (const c of this.people()) if (c !== not) try { c.send(s); } catch {} }
  one(c, m) { try { c.send(JSON.stringify(m)); } catch {} }
  pub(c) { const { id, name, look, sty, x, z, y, a, home, me, ear } = c.st; return { id, name, look, sty, x, z, y, a, home, ear: ear || 0, who: c.st.who, foe: this.foe(c) ? 1 : 0, ...card(me) }; }
  // a piece of voice goes to those who stand near and want to hear. Nothing of it is kept. c.vq: how much this person may still send
  voice(c, b) { const st = c.st, now = this.now(), n = b.byteLength; if (!st?.id || !(n > 8 && n <= 900)) return; const q = Math.min(20, (c.vq ?? 20) + (now - (c.vt ?? now)) * .0125); c.vt = now; if (q < 1) { c.vq = q; return; } c.vq = q - 1; const o = new Uint8Array(n + 1); o[0] = st.id; o.set(new Uint8Array(b.buffer || b, b.byteOffset || 0, n), 1); for (const p of st.nt ? Night.mates(this, c) : this.people()) { if (p === c || Math.hypot(p.st.x - st.x, p.st.z - st.z) > EARSHOT) continue; if (p.st.ear) try { p.send(o); } catch {} else if (!(now - p.vh < 60000)) { p.vh = now; this.one(p, { t: 'talks', id: st.id }); } } }
  // the roda: seats 1 and 2 play, then a line of people who want in. seat: 1 | 2 | 0, q: when they joined the line, s: when they sat down
  roda() { const P = this.people(), at = n => P.find(c => c.st.seat === n)?.st.id || 0; return { t: 'roda', a: at(1), b: at(2), line: P.filter(c => c.st.q).sort((a, b) => a.st.q - b.st.q).map(c => c.st.id) }; }
  set(c, o) { const sat = c.st.seat; c.st = { ...c.st, ...o, ...(o.seat ? { g: 0, gn: 0 } : {}) }; if (o.seat === 0 && sat && !this.street) this.bow(c); }
  /* the roda of a quilombo: nobody is knocked out, but everybody watches. A dodge and a clean golpe count for you, a golpe you did not see counts against you */
  learn(me, k, n = 1, most = 5) { const x = { ...me.x }, sk = { ...me.sk }; if ((sk[k] || 0) < most) { x[k] = (x[k] || 0) + n; if (x[k] >= 12 * ((sk[k] || 0) + 1)) { x[k] = 0; sk[k] = (sk[k] || 0) + 1; } } return { ...me, x, sk }; }
  played(c, o, ok, now) { const k = o.st.k; if (!k || now - k.t > 4000) return; this.set(o, { k: null }); const up = (p, s, how) => { this.set(p, { g: (p.st.g || 0) + s, gn: (p.st.gn || 0) + 1 }); let me = p.st.me; for (const h of how) me = this.learn(me, h); if (how.length) this.life(p, me); }; if (ok) { up(c, 1, ['spd']); up(o, 0, []); } else { up(c, -1, []); up(o, k.r ? 2 : 1, k.r ? ['str', 'acc'] : ['str']); } }
  // the end of a game: what people say about it. Not more than so much in twenty minutes, and a title is never taken away again
  bow(c) { const { g = 0, gn = 0 } = c.st, me = { ...c.st.me }; if (gn < 4) return; let d = lim(Math.round(g / 2), -4, 5); if (!(me.m - (me.qt ?? -99) < 20)) { me.qt = me.m; me.qr = 0; } if (d > 0) { d = Math.min(d, 12 - me.qr); me.qr += d; } const r = Math.max(RANKS[rankOf(me)][1] * (me.ma ? 0 : 1), 0, me.r + d); d = r - me.r; me.r = r; this.set(c, { g: 0, gn: 0 }); this.one(c, { t: 'game', d, g }); this.life(c, me); this.keep(c); }
  settle(force) { const P = this.people(), now = this.now(); let ch = force, w = 0; for (;;) { const nx = P.filter(c => c.st.q).sort((a, b) => a.st.q - b.st.q)[0]; if (!nx) break; const free = [1, 2].find(n => !P.some(c => c.st.seat === n)); if (free) { this.set(nx, { seat: free, s: now, q: 0 }); ch = 1; continue; } // buying in: whoever has played longest gives up the place
      const old = P.filter(c => c.st.seat).sort((a, b) => a.st.s - b.st.s)[0], young = P.filter(c => c.st.seat).sort((a, b) => b.st.s - a.st.s)[0], left = (this.street ? BOUT : GAME) * 1000 - (now - young.st.s); if (left > 0) { w = Math.ceil(left / 1000); this.one(nx, { t: 'soon', s: w }); break; } const seat = old.st.seat; this.set(old, { seat: 0, s: 0 }); this.set(nx, { seat, s: now, q: 0 }); ch = 1; } if (ch) { this.all(this.roda()); if (this.street) for (const c of P) { const vs = c.st.seat ? P.find(p => p !== c && p.st.seat)?.st.id || 0 : -1; if (c.st.vs === vs) continue; this.set(c, { vs }); if (vs < 0) continue; this.set(c, { hp: 100, k: null, kn: now + 22000 + this.rnd() * 35000, kw: 0 }); this.all({ t: 'hp', id: c.st.id, hp: 100, by: 0 }); } } }
  /* the street: here a golpe is a golpe */
  hit(c, o, now) { const k = o.st.k; if (!k || now - k.t > 4000 || !HIT[k.n]) return; this.set(o, { k: null }); const dmg = Math.round(HIT[k.n] * (k.r ? 1.6 : .8)), hp = Math.max(0, c.st.hp - dmg); this.set(c, { hp }); this.all({ t: 'hp', id: c.st.id, by: o.st.id, hp, r: k.r }); return hp ? 0 : this.ko(c, o); }
  async ko(c, o) { const L = { ...c.st.me }, W = { ...o.st.me, v: { ...o.st.me.v } }, id = c.st.who.slice(0, 8), n = W.v[id] || 0, up = n > 4 ? 0 : Math.max(1, Math.round((10 + 5 * rankOf(L)) / (n + 1))); W.v[id] = n + 1; const ks = Object.keys(W.v); if (ks.length > 40) delete W.v[ks.find(k => k !== id)]; W.w++; if (!n) W.b++; W.r += up; L.l++; if (!n) L.r++; if (!L.h && this.rnd() < .6) L.h = this.rnd() < .5 ? 'rib' : 'ankle'; this.set(c, { seat: 0, s: 0, q: 0, hp: 100 }); this.all({ t: 'ko', id: c.st.id, by: o.st.id, up }); this.life(c, L); this.life(o, W); await this.keep(c); await this.keep(o); this.settle(1); }
  /* a raid (raid.js). It lives in the memory of the room: when everybody is gone, so are the hunters */
  siege() { const now = this.now(); this.R = muster(this.v, layout(this.town), now, { night: nightIn(now), rnd: this.rnd, people: this.people().length, safe: safety(this.v), folk: folk(this.v) }); return this.raid(); }
  raid(ev) { this.all({ t: 'raid', R: this.R, ev }); return this.store.put('raid', this.R); } // written down: the room may fall asleep
  async fight(now, ev = []) { const R = this.R, v = this.v; if (!R || now < (this.rt || 0) && !ev.length) return; this.rt = now + 250; const seen = R.seen, E = [...ev, ...step(R, v, now)]; if (E.length || seen !== R.seen) await this.raid(E); if (E.some(e => ['food', 'man', 'fire', 'down'].includes(e[1]))) { await this.store.put('v', v); this.all({ t: 'v', v }); }
    if (this.R && over(R, now)) { this.R = null; const at = this.people().length, r = result(R, v, calm, this.rnd); await this.store.put('v', v); await this.raid(); this.all({ t: 'v', v, news: { k: 'raid', at, ...r } }); this.count(); } }
  async hunt(m, c) { const R = this.R, now = this.now(), st = c.st; if (!R) return; const i = num(m.i, 0, 20) | 0; if (m.t === 'rc') { if (R.H.filter(h => h.by === st.id).length < 4 && claim(R, i, st.id, st.x, st.z, now)) return this.fight(now, [[i, 'met']]); return; }
    if (m.t === 'rp') { const L = []; for (const q of Array.isArray(m.L) ? m.L.slice(0, 4) : []) if (Array.isArray(q) && moved(R, q[0] | 0, st.id, num(q[1], -95, 95), num(q[2], -95, 95), num(q[3], -7, 7), now)) L.push([q[0] | 0, num(q[1], -95, 95), num(q[2], -95, 95), num(q[3], -7, 7)]); if (L.length) this.all({ t: 'rp', L }, c); return; }
    if (m.t === 'rx') { if (release(R, st.id, now)) await this.raid([]); return; }
    // a golpe on a hunter: not faster than a body can move, not further than a leg can reach
    const h = R.H[i], d = num(m.d, 0, 99); if (!h || now - (h.lh || 0) < 120 || d < 1) return; h.lh = now; const q = h.by ? h : null; if (q && Math.hypot(q.x - st.x, q.z - st.z) > 9) return; const r = wound(R, this.v, i, d, now); if (r) return this.fight(now, [[i, r > 1 ? 'down' : 'hit', st.id]]); }
  // a new state of somebody's life: they see all of it, the others only what can be seen
  life(c, me) { if (!me.ma && me.r >= RANKS[4][1] && ageOf(me) >= MATURE) me.ma = me.m || .01; const was = JSON.stringify(card(c.st.me)); this.set(c, { me }); this.one(c, { t: 'me', me: this.mine(me) }); const k = card(me); if (JSON.stringify(k) !== was) this.all({ t: 'who', id: c.st.id, ...k }, c); }
  mine(me) { const { v, x, qt, qr, nm, lk, sy, hm, bg, fa, fd, av, ...q } = me; return { ...q, ...card(me), wi: wisdom(me) }; }
  async keep(c) { const st = c.st; if (!st) return; await this.book.put(st.who, st.me, st.name); if (c.st) this.set(c, { sv: this.now() }); } // they may have left while it was written down
  /* what people make, plant and cook, and where they sleep. The rules are in home.js */
  th(q, who) { const { who: w, ...o } = q; return { ...o, mine: w === who ? 1 : 0 }; }
  cots(who) { return this.C.map(({ who: w, by, c }) => ({ by, c, mine: w === who ? 1 : 0 })); }
  async rest() { await this.store.put('cots', this.C); if (this.v.p !== this.C.length) { this.v.p = this.C.length; await this.store.put('v', this.v); this.all({ t: 'v', v: this.v }); } for (const p of this.people()) this.one(p, { t: 'cots', L: this.cots(p.st.who) }); }
  // a bed in the place where somebody lives. Whoever moves away gives it back
  async lodge(c) { if (this.street) return; const st = c.st, n = this.C.length, had = this.C.find(q => q.who === st.who); if (st.home === c.town) { lodge(this.C, st.who, st.name, this.now(), new Set(this.every().map(p => p.st.who))); } else if (had) this.C = this.C.filter(q => q !== had); else return; if (had && n === this.C.length) return this.store.put('cots', this.C); return this.rest(); }
  async homely(m, c) { const st = c.st, v = this.v, D = this.D, now = this.now(), L = layout(c.town), who = st.who, x = num(m.x, -30, 30), z = num(m.z, -30, 30), a = num(m.a, -7, 7), i = num(m.i, 0, 1e9) | 0, near = q => q && Math.hypot(q.x - st.x, q.z - st.z) < 9; let q = null, gone = 0, news = null;
    if (m.t === 'blanket') { const b = this.C.find(o => o.who === who); if (!b) return; b.c = num(m.c, 0, 7) | 0; return this.rest(); }
    if (m.t === 'cook') { if (!Object.hasOwn(DISHES, m.d) || now - (st.ck || 0) < COOKING) return; this.set(c, { ck: now }); const d = DISHES[m.d], good = num(m.q, 0, 1) >= .42; stock(v, good ? d.bowls : d.bowls / 2 | 0); calm(v, good ? d.calm : 0); news = { k: 'cook', by: st.name, id: st.id, d: m.d, ok: good ? 1 : 0 }; }
    else { if (m.t === 'mk') { if (!near({ x, z })) return; if (this.guest(c)) return this.one(c, { t: 'no', why: 'guest' }); q = make(L, v, D, m.k, x, z, a, who, st.name); if (q) news = { k: 'made', by: st.name, id: st.id, w: q.k }; } else if (!near(D.L.find(o => o.i === i))) return; else if (m.t === 'mv') q = move(L, D, i, x, z, a, who); else if (m.t === 'rm') { q = apart(v, D, i, who, pileMax(v)); gone = 1; } else if (m.t === 'sow') { q = sow(D, i, m.f, who, now); if (q && v.b.well) q.w = now; } else if (m.t === 'wet') q = wet(D, i, now); else if (m.t === 'reap') { q = reap(D, i, now); if (q) this.one(c, { t: 'seeds', f: q.f }); }
      if (!q) { this.one(c, { t: 'no', why: m.t === 'mk' || m.t === 'mv' ? 'room' : 'bad' }); return; } await this.store.put('things', D); for (const p of this.people()) this.one(p, { t: 'th', i: q.i, q: gone ? null : this.th(q, p.st.who) }); if (!['mk', 'rm'].includes(m.t)) return; }
    v.bl = inBloom(D, now); await this.store.put('v', v); this.all({ t: 'v', v, news }); }
  // time only goes by while somebody is here
  wake(c) { const v = this.v, now = this.now(); if (this.people().filter(p => p !== c).length === 0 && now - v.at > DAY) { v.at = now; if (v.ra) v.ra = now + WARN; } return v; }
  /* guests: whoever lives somewhere else. They may look, play, plant and bring something, but what grows here belongs to those who live here */
  guest(c) { return !this.street && !!c.st.home && c.st.home !== c.town; }
  foe(c) { const e = this.E?.[c.st.who]; return !!e && this.now() - e.t < GRUDGE; }
  // does anybody see it? Somebody who lives here and stands near, or the village itself: the more people and the higher the lookout, the sooner. By night less
  spotted(c, x, z) { if (this.people().some(p => p !== c && !this.guest(p) && Math.hypot(p.st.x - x, p.st.z - z) < 30)) return 1; const v = this.v; return this.rnd() < lim(.3 + .1 * lv(v, 'tower') + .14 * lv(v, 'lookout') + folk(v) / 400 + (Math.hypot(x, z) < 45 ? .15 : 0) - (nightIn(this.now()) ? .15 : 0), .15, .85); }
  async thief(c, k) { const now = this.now(), st = c.st, me = { ...st.me }; for (const w in this.E) if (now - this.E[w].t > GRUDGE) delete this.E[w]; this.E[st.who] = { t: now, n: st.name }; await this.store.put('foes', this.E); me.r = Math.max(me.ma ? 0 : RANKS[rankOf(me)][1], me.r - 3); this.life(c, me); this.all({ t: 'foe', id: st.id, on: 1, k }); await this.keep(c); if (this.rnd() < .7) await this.book.grudge?.(st.home, c.town, st.name); }
  async peace(c) { delete this.E[c.st.who]; await this.store.put('foes', this.E); this.all({ t: 'foe', id: c.st.id, on: 0 }); }
  // somebody from here stole somewhere else, and those people are on their way
  async avenge() { const v = this.v; if (v.ra || this.R || !this.people().some(p => !this.guest(p))) return null; const g = await this.book.avenge?.(this.town); if (!g) return null; v.kd = 'revenge'; v.fr = g.name; v.ra = this.now() + 90000; v.sn = 0; return { raid: 1, kind: 'revenge', from: g.name, by: g.by }; }
  async village(m, c) { if (this.street) return; if (['build', 'feast', 'march', 'freed', 'ally', 'mourn'].includes(m.t) && this.guest(c)) return this.one(c, { t: 'no', why: 'guest' }); const v = this.v, st = c.st, now = this.now(), L = layout(c.town), near = (q, r) => Math.hypot(q.x - st.x, q.z - st.z) < r, bag = { ...st.bag }; let news = null;
    if (m.t === 'take') { const i = num(m.i, 0, NODES.length - 1) | 0, q = L.NODES[i]; if (!near({ x: q[1], z: q[2] }, 9)) return; const was = v.g[i], n = take(v, bag, i, now); if (!n) { this.one(c, { t: 'v', v }); return; } const guest = this.guest(c); if (guest && this.spotted(c, q[1], q[2])) { if (was) v.g[i] = was; else delete v.g[i]; return this.thief(c, q[0]); } this.set(c, { bag, me: { ...st.me, bg: bag } }); if (guest) { this.one(c, { t: 'stole' }); await this.keep(c); } this.one(c, { t: 'bag', bag, k: q[0], n }); }
    else if (m.t === 'give') { if (!sum(bag) || !near(L.PILE, 10)) return; const many = sum(bag), got = give(v, bag); this.set(c, { bag, me: { ...st.me, bg: null } }); await this.keep(c); if (many >= 4 && this.foe(c)) await this.peace(c); this.one(c, { t: 'bag', bag }); news = { k: 'gave', by: st.name, id: st.id, got }; }
    else if (m.t === 'build') { const q = num(m.q, 0, 1); if (typeof m.k !== 'string' || !raise(v, m.k, q)) { this.one(c, { t: 'v', v }); return; } news = { k: 'built', by: st.name, id: st.id, b: m.k }; }
    else if (m.t === 'feast') { if (!feast(v)) return; news = { k: 'feast', by: st.name, id: st.id }; }
    else if (m.t === 'mourn') { if (!mourn(v)) return; news = { k: 'mourn', by: st.name, id: st.id }; }
    // a night to free people (src/rescue.js): first they set out, later they say how many came back. The night itself is played on their own page
    else if (m.t === 'march') { const me = st.me; if (now - (me.fd || 0) < 600000) return this.one(c, { t: 'no', why: 'tired' }); if (v.s.food < 6) return this.one(c, { t: 'no', why: 'food' }); v.ms = undefined; march(v); this.set(c, { me: { ...me, fd: now, fa: now } }); await this.keep(c); this.one(c, { t: 'march' }); news = { k: 'march', by: st.name, id: st.id }; }
    else if (m.t === 'freed') { const me = st.me, gone = now - (me.fa || 0); if (!me.fa || gone < 15000 || gone > 1800000) return; const n = num(m.n, 0, 7) | 0; this.set(c, { me: { ...me, fa: 0 } }); await this.keep(c); if (!n) return; news = { k: 'freed', by: st.name, id: st.id, ...freed(v, n) }; this.count(); }
    else if (m.t === 'ally') { const me = st.me, i = num(m.i, 0, 20) | 0; if (!allies(v).some(q => q.i === i) || now - (me.av || 0) < 20000) return; const b = clean(m.bag); this.set(c, { bag: b, me: { ...me, av: now, bg: b } }); await this.keep(c); this.one(c, { t: 'bag', bag: b }); if (!m.broke) return; broke(v, i, now, !!this.R); news = { k: 'broke', by: st.name, id: st.id, i }; }
    else if (m.t === 'day') { if (this.R) return; if (v.ra && now >= v.ra) await this.siege(); else if (now - v.at >= DAY) { v.bl = inBloom(this.D, now); news = { k: 'day', ...dawn(v, now) }; const g = await this.avenge(); if (g) Object.assign(news, g); } else return; this.count(); }
    await this.store.put('v', v); this.all({ t: 'v', v, news }); }
  async open(c) { this.town = c.town; await this.load(); c.st = { n: 0, at: this.now(), tk: 40 }; }
  count() { this.said = this.now(); this.tell({ here: this.every().length, crops: this.crops, folk: this.v.n, P: this.every().map(c => [c.st.name, rankOf(c.st.me), c.st.who]) }); }
  async message(c, text) { await this.load(); if (typeof text !== 'string') return this.voice(c, text); const now = this.now(), st = c.st; if (!st) return; // everybody gets 25 messages a second, no more
    const gap = now - st.at, tk = Math.min(40, st.tk + gap * .025) - 1; if (tk < -200) { c.close(); return; } st.tk = tk; st.at = now; c.st = st; if (tk < 0) return; if (typeof text !== 'string' || text.length > 400) return; let m; try { m = JSON.parse(text); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'hi') { if (st.id) return; const name = cleanName(m.name); if (!name) { this.one(c, { t: 'no', why: 'name' }); return; } if (this.every().length >= MAX) { this.one(c, { t: 'no', why: 'full' }); return; } const key = String(m.key || '').slice(0, 40), used = new Set(this.every().map(p => p.st.id)); if (key.length < 8) return; let id = 1; while (used.has(id)) id++; const who = await fingerprint(key), old = await this.book.get(who), me = { ...newborn(), ...old, nm: name, lk: LOOKS.has(m.look) ? m.look : 'kito', sy: /^[0-9a-z]{5}$/.test(m.sty) ? m.sty : '', hm: String(m.home || '').slice(0, 40) }; for (const p of this.every()) if (p.st.who === who) { this.leave(p); p.st = null; p.close(); }
      c.st = { ...st, id, name, who, look: LOOKS.has(m.look) ? m.look : 'kito', sty: /^[0-9a-z]{5}$/.test(m.sty) ? m.sty : '', home: String(m.home || '').slice(0, 40), bag: me.bg || {}, x: num(m.x, -95, 95), z: num(m.z, -95, 95), y: 0, a: 'idle', seat: 0, q: 0, s: 0, hp: 100, me, sv: now }; this.one(c, { t: 'welcome', id, now, lay: 1, me: this.mine(me), people: this.people().filter(p => p !== c).map(p => this.pub(p)), beds: this.beds.map(b => this.bed(b, who)), roda: this.roda(), crops: this.crops, v: this.wake(c), dec: 1, mv: 1, al: 1, tg: 1, nw: this.street || this.guest(c) ? null : Night.call(this), vo: 1, rk: 1, fr: 1, bag: c.st.bag, guest: this.guest(c) ? 1 : 0, foe: this.foe(c) ? 1 : 0, rd: this.R || null, th: this.D.L.map(q => this.th(q, who)), cots: this.cots(who) }); this.all({ t: 'join', p: this.pub(c) }, c); this.count(); await this.lodge(c); Night.back(this, c); if (old?.nm !== name || old?.lk !== me.lk || old?.sy !== me.sy || old?.hm !== me.hm) await this.keep(c); return; }
    if (!st.id) return; if (now - (this.said || 0) > 180000) this.count();
    if (gap < 60000) { const old = st.me, me = { ...old, m: old.m + Math.max(0, gap) / 60000 }; if (ageOf(old) !== ageOf(me) || wisdom(old) !== wisdom(me) || !me.ma && me.r >= RANKS[4][1] && ageOf(me) >= MATURE) this.life(c, me); else this.set(c, { me }); if (now - (st.sv || 0) > 180000) await this.keep(c); Object.assign(st, c.st); }
    if (st.nt) return Night.out(this, m, c); if (!this.street && ['nc', 'nj', 'nx', 'ng'].includes(m.t)) return Night.gather(this, m, c);
    if (this.street && st.seat && now > st.kn && ['m', 'k'].includes(m.t)) { st.kn = now + 60000 + this.rnd() * 60000; st.kw = now; c.st = st; this.all({ t: 'knife', id: st.id }); }
    if (m.t === 'm') { st.x = num(m.x, -95, 95); st.z = num(m.z, -95, 95); st.y = num(m.y, -7, 7); st.a = ANIMS.has(m.a) ? m.a : 'idle'; c.st = st; this.all({ t: 'm', id: st.id, x: st.x, z: st.z, y: st.y, a: st.a }, c); if (st.seat && Math.hypot(st.x, st.z) > 7) { const o = this.people().find(p => p.st.seat && p !== c); if (this.street && o && st.hp <= 35) return this.ko(c, o); // running away when it is nearly over
      this.set(c, { seat: 0, s: 0 }); this.settle(1); } return; }
    if (m.t === 'k') { if (!KICKS.has(m.n)) return; st.x = num(m.x, -95, 95); st.z = num(m.z, -95, 95); st.y = num(m.y, -7, 7); st.k = { n: m.n, r: m.r ? 1 : 0, t: now }; c.st = st; this.all({ t: 'k', id: st.id, n: m.n, x: st.x, z: st.z, y: st.y, r: m.r ? 1 : 0, ...(m.s === undefined ? {} : { s: m.s ? 1 : 0, e: num(m.e, 0, 3) | 0 }) }, c); return; }
    if (m.t === 'touch') { const o = this.people().find(p => p.st.seat && p !== c); if (st.seat && o) this.all({ t: 'touch', id: st.id, by: o.st.id, ok: m.ok ? 1 : 0 }, c); if (this.street && st.seat && o && !m.ok) return this.hit(c, o, now); if (!this.street && st.seat && o) this.played(c, o, m.ok, now); return; }
    // practice with Kito, while nobody else is there: it teaches, up to a point, and nobody talks about it
    if (m.t === 'kt') { if (this.street || !st.seat || this.people().some(p => p !== c && p.st.seat) || now - (st.kt || 0) < 2400) return; this.set(c, { kt: now }); this.life(c, this.learn(st.me, ['str', 'spd', 'acc'][num(m.k, 0, 2) | 0], 1, 2)); return; }
    if (m.t === 'cut') { if (!this.street || !st.kw || now - st.kw > 9000) return; const hp = Math.max(1, st.hp - 14); this.set(c, { kw: 0, hp }); this.all({ t: 'hp', id: st.id, hp, by: 0, cut: 1 }); this.life(c, { ...st.me, h: 'cut' }); return this.keep(c); }
    if (m.t === 'npc') { const solo = !this.people().some(p => p !== c && p.st.seat); if (!this.street || !st.seat || !solo || m.won && (now - st.s < 4000 || now - (st.np || 0) < 8000)) return; const me = { ...st.me }; if (m.won) { me.n = (me.n || 0) + 1; me.r += me.r < 120 ? 4 : 1; } else if (!me.h && this.rnd() < .4) me.h = this.rnd() < .5 ? 'rib' : 'ankle'; this.set(c, { np: now, ...(m.won ? {} : { seat: 0, s: 0 }) }); this.life(c, me); await this.keep(c); if (!m.won) this.settle(1); return; }
    if (m.t === 'heal') { if (this.street || !st.me.h) return; this.life(c, { ...st.me, h: 0 }); return this.keep(c); }
    if (m.t === 'top') { this.one(c, { t: 'top', L: await this.book.top() }); return; }
    if (m.t === 'sty') { if (/^[0-9a-z]{5}$/.test(m.sty)) this.set(c, { sty: m.sty, me: { ...st.me, sy: m.sty } }); return; }
    // a tap on the shoulder: look at your friends list, there is something new
    if (m.t === 'poke') { const o = this.people().find(p => p.st.who === m.who); if (o && now - (st.pk || 0) > 1000) { this.set(c, { pk: now }); this.one(o, { t: 'poke' }); } return; }
    if (m.t === 'caught') { this.set(c, { bag: {}, me: { ...st.me, bg: null } }); this.one(c, { t: 'bag', bag: {} }); return this.keep(c); }
    if (m.t === 'e') { this.all({ t: 'e', id: st.id, i: num(m.i, 0, 7) | 0 }, c); return; }
    if (m.t === 'ear') { const ear = m.on ? 1 : 0; if (ear !== (st.ear || 0)) { this.set(c, { ear }); this.all({ t: 'ear', id: st.id, on: ear }, c); } return; }
    if (m.t === 'n') { const b = Object.hasOwn(PLAYS, m.b) ? m.b : 'gunga'; if (m.b && rankOf(st.me) < PLAYS[b]) return; this.all({ t: 'n', id: st.id, n: num(m.n, 0, 2) | 0, b }, c); return; }
    if (m.t === 'in' && this.foe(c) && !this.street) return this.one(c, { t: 'no', why: 'foe' });
    if (m.t === 'in') { if (this.street && st.me.h) { this.one(c, { t: 'no', why: 'hurt' }); return; } if (!st.seat && !st.q) { this.set(c, { q: now }); this.settle(1); } else this.settle(0); return; }
    if (m.t === 'out') { this.set(c, { seat: 0, q: 0, s: 0 }); this.settle(1); return; }
    if (m.t === 'home') { if (this.foe(c) && !this.street) return this.one(c, { t: 'no', why: 'foe' }); const home = String(m.home || '').slice(0, 40); this.set(c, { home, me: { ...st.me, hm: home } }); return this.lodge(c); }
    if (this.R && !this.street) await this.fight(now);
    if (['rc', 'rp', 'rh', 'rx'].includes(m.t)) return this.street ? undefined : this.hunt(m, c);
    if (['take', 'give', 'build', 'feast', 'day', 'mourn', 'march', 'freed', 'ally'].includes(m.t)) return this.village(m, c);
    if (['mk', 'mv', 'rm', 'sow', 'wet', 'reap', 'cook', 'blanket'].includes(m.t)) return this.street ? undefined : this.homely(m, c);
    if (this.street) return; const i = num(m.i, 0, BEDS - 1) | 0, b = this.beds[i]; let got = null;
    if (m.t === 'plant') { if (b || !CROPS[m.c] || !Object.hasOwn(CROPS, m.c)) return this.one(c, { t: 'bed', i, b: this.bed(b, st.who) }); if (this.beds.filter(q => q?.who === st.who).length >= MINE) { this.one(c, { t: 'no', why: 'beds' }); return this.one(c, { t: 'bed', i, b: null }); } this.beds[i] = { c: m.c, t: now, w: this.v.b.well ? now : 0, by: st.name, who: st.who }; }
    else if (m.t === 'water') { if (!b || b.w) return; b.w = now; }
    else if (m.t === 'pick') { if (!b || growth(b, now) < 1) return; if (b.who !== st.who && now - b.t < CROPS[b.c] * 60000 + 600000) { this.one(c, { t: 'no', why: 'theirs' }); return; } got = b.c; this.beds[i] = null; this.crops++; stock(this.v, { corn: 4, beans: 3, cassava: 8, gourd: 0, okra: 3 }[got]); } else return;
    await this.store.put('beds', this.beds); if (got) { await this.store.put('crops', this.crops); await this.store.put('v', this.v); this.all({ t: 'v', v: this.v }); this.one(c, { t: 'got', c: got }); this.count(); } for (const p of this.people()) this.one(p, { t: 'bed', i, b: this.bed(this.beds[i], p.st.who), crops: this.crops }); }
  bed(b, who) { return b && { c: b.c, t: b.t, w: b.w, by: b.by, mine: b.who === who ? 1 : 0 }; }
  leave(c) { if (c.st?.id && c.st.seat && !this.street) this.bow(c); const st = c.st; if (!st?.id) return; const kept = this.book.put(st.who, st.me, st.name); c.st = null; if (this.R) { release(this.R, st.id, this.now()); if (!this.people().length) this.R = null; this.raid([]); } if (!st.nt) this.all({ t: 'leave', id: st.id }); if (this.N || st.nt) Night.gone(this, st); if (st.seat || st.q) this.settle(1); this.count(); return kept; }
}
// the simplest book, for tests
export class Shelf { constructor() { this.d = new Map(); } get(w) { return structuredClone(this.d.get(w)); } put(w, me) { this.d.set(w, structuredClone(me)); } top() { return []; } }
/* ---------- a phone as joystick ---------- */
// One game (host) and one phone (pad) share a code and pass each other short messages. Nothing is kept. c.st: { role, at, tk }
export const PADCODE = /^[A-Z2-9]{8}$/;
export class Line { constructor(conns, now = Date.now) { Object.assign(this, { conns, now }); }
  other(c) { return [...this.conns()].filter(p => p !== c && p.st?.role && p.st.role !== c.st.role); }
  tell(L, m) { const s = typeof m === 'string' ? m : JSON.stringify(m); for (const p of L) try { p.send(s); } catch {} }
  // the newest one stays: a phone that scans the code again takes over from its old self
  open(c, role) { for (const p of [...this.conns()]) if (p !== c && p.st?.role === role) { this.tell([p], { t: 'bye', why: 'other' }); p.st = null; p.close(); } c.st = { role, at: this.now(), tk: 80 }; const o = this.other(c); this.tell(o, { t: role, on: 1 }); if (o.length) this.tell([c], { t: role === 'pad' ? 'host' : 'pad', on: 1 }); }
  message(c, text) { const st = c.st, now = this.now(); if (!st?.role || typeof text !== 'string' || text.length > 6000 || text[0] !== '{') return; const tk = Math.min(80, st.tk + (now - st.at) * .06) - 1; if (tk < -400) { c.close(); return; } c.st = { ...st, tk, at: now }; if (tk >= 0) this.tell(this.other(c), text); }
  leave(c) { if (!c.st?.role) return; const o = this.other(c), role = c.st.role; c.st = null; if (![...this.conns()].some(p => p !== c && p.st?.role === role)) this.tell(o, { t: role, on: 0 }); }
}
async function fingerprint(k) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('volta ' + k)); return [...new Uint8Array(h).slice(0, 9)].map(b => b.toString(16).padStart(2, '0')).join(''); }

const STALE = 15 * 60000, PALS = 50;
export class Atlas {
  /* the book: everybody's life, and the names people talk about */
  person(who) { return this.store.get('p:' + who); }
  async keep(who, me, name) { await this.store.put('p:' + who, me); if (me.w || me.n) { const L = (await this.names()).filter(q => q.who !== who); L.push({ who, name, r: me.r, b: me.b, rk: rankOf(me) }); L.sort((a, b) => b.r - a.r); this.best = L.slice(0, 10); await this.store.put('best', this.best); } }
  /* friends. Both have to want it: one asks, the other says yes. What comes back: my own card, my friends and where they are, and who is asking */
  async ties(who) { return await this.store.get('f:' + who) || { F: [], A: [] }; }
  async social(m) { await this.load(); const key = String(m?.key || '').slice(0, 40); if (key.length < 8) return { why: 'bad' }; const who = await fingerprint(key), me = await this.person(who), T = await this.ties(who), id = String(m.id || ''); let why = 0;
    if (m.do && PUBLIC.test(id) && id !== who && me?.nm) { const o = await this.person(id), O = await this.ties(id), has = L => L.some(q => q[0] === id), out = (L, w) => L.filter(q => q[0] !== w);
      if (m.do === 'add' && o?.nm && !has(T.F)) { if (has(T.A)) { if (T.F.length >= PALS || O.F.length >= PALS) why = 'pals'; else { T.A = out(T.A, id); T.F.push([id, o.nm]); O.A = out(O.A, who); O.F = [...out(O.F, who), [who, me.nm]]; } } else if (!O.A.some(q => q[0] === who)) O.A = [...O.A, [who, me.nm]].slice(-20); }
      if (m.do === 'no') { T.A = out(T.A, id); T.F = out(T.F, id); O.F = out(O.F, who); }
      if (['add', 'no'].includes(m.do) && !why) { await this.store.put('f:' + who, T); if (o) await this.store.put('f:' + id, O); } }
    const now = this.now(), on = new Map(); for (const k in this.here) if (now - this.here[k].at < STALE) for (const q of this.here[k].P || []) if (q[2]) on.set(q[2], [k, q[0], q[1]]);
    return { id: who, own: Object.keys(this.towns).find(k => this.towns[k].who === who) || null, me: me?.nm ? { name: me.nm, look: me.lk, sty: me.sy, home: me.hm, rk: rankOf(me), r: Math.floor(me.r) } : null, F: T.F.map(([id, name]) => { const o = on.get(id); return { id, name: o?.[1] || name, at: o?.[0] || null, rk: o?.[2] }; }), A: T.A.map(([id, name]) => ({ id, name })), ...(why ? { why } : {}) }; }
  /* revenge. from: the quilombo that was robbed, home: where the thief lives. One at a time, and then a while of peace */
  async grudge(home, from, by) { await this.load(); if (!Object.hasOwn(this.towns, home) || !Object.hasOwn(this.towns, from) || home === from) return 0; const old = await this.store.get('g:' + home), now = this.now(); if (old && (!old.done || now - old.done < TRUCE)) return 0; await this.store.put('g:' + home, { name: this.towns[from].name, by: String(by).slice(0, 14), at: now }); return 1; }
  async avenge(home) { const g = await this.store.get('g:' + home), now = this.now(); if (!g || g.done) return null; await this.store.put('g:' + home, { ...g, done: now }); return now - g.at > GRUDGE ? null : g; }
  async names() { return this.best ||= await this.store.get('best') || []; }
  async top() { return (await this.names()).map(({ who, ...q }) => q); }
  constructor(store, now = Date.now) { this.store = store; this.now = now; this.here = {}; }
  async load() { if (this.towns) return; this.towns = await this.store.get('towns') || { 'pedra-alta': { name: 'Pedra Alta', x: .44, y: .46, crops: 0 } }; this.here = await this.store.get('here') || {}; }
  // people are only counted while they are connected. A place with people in it tells it again every three minutes; a count nobody has renewed for a while is forgotten.
  // It is written down, because the map falls asleep between two questions
  async list() { await this.load(); const now = this.now(), n = id => this.here[id] && now - this.here[id].at < STALE ? this.here[id].n : 0, P = id => n(id) && this.here[id].P || []; return [{ id: CITY, name: 'A Cidade', ...PORT, crops: 0, folk: 0, here: n(CITY), P: P(CITY), street: 1 }, ...Object.entries(this.towns).map(([id, t]) => ({ id, name: t.name, x: t.x, y: t.y, crops: t.crops || 0, folk: t.folk || 8, by: t.by, here: n(id), P: P(id) }))]; }
  async has(id) { await this.load(); return id === CITY || Object.hasOwn(this.towns, id); }
  async report(id, { here, crops, folk = 8, P = [] }) { await this.load(); const now = this.now(); if (here) this.here[id] = { n: here, at: now, P }; else delete this.here[id]; for (const k in this.here) if (now - this.here[k].at > STALE) delete this.here[k]; await this.store.put('here', this.here); const t = this.towns[id]; if (t && (t.crops !== crops || t.folk !== folk)) { t.crops = crops; t.folk = folk; await this.store.put('towns', this.towns); } }
  // one quilombo per person. The place on the map is as far from the others as possible
  async found(key, a, b) { await this.load(); const name = `${FIRST[a | 0]} ${SECOND[b | 0]}`, id = slug(name); if (!FIRST[a | 0] || !SECOND[b | 0] || String(key || '').length < 8) return { why: 'bad' }; if (Object.hasOwn(this.towns, id)) return { why: 'taken' }; const who = await fingerprint(String(key).slice(0, 40)), T = [...Object.values(this.towns)]; if (T.some(t => t.who === who)) return { why: 'one' }; const me = await this.person(who); if (!me || rankOf(me) < FOUNDER) return { why: 'bamba' }; if (T.length >= TOWNS) return { why: 'many' };
    let best = null, far = -1; for (let i = 0; i < 60; i++) { const x = .08 + Math.random() * .66, y = .1 + Math.random() * .74; if (!inland(x, y)) continue; const d = Math.min(...[...T, PORT].map(t => Math.hypot(t.x - x, t.y - y))); if (d > far) { far = d; best = { x, y }; } } this.towns[id] = { name, x: +best.x.toFixed(3), y: +best.y.toFixed(3), crops: 0, who, by: me.nm }; await this.store.put('towns', this.towns); return { id }; }
}
// the coast runs from the top right to the bottom left. The same line is drawn in the game (src/online.js)
export const coast = y => .93 - .62 * y ** 1.7 + .03 * Math.sin(y * 13);
export const PORT = { x: +(coast(.6) - .035).toFixed(3), y: .6 };
export const inland = (x, y) => x < coast(y) - .09;
