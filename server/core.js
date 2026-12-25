// The rules of the online game. Knows nothing about where it runs: local.js runs it on a computer, worker.js on Cloudflare.
// A Room is one quilombo with the people in it. The Atlas is the map with all quilombos.
// A connection has send(text), close() and st (a small object that is kept while the room sleeps).
import { WILD, DISHES, COOKING, begin, make, move, apart, sow, wet, reap, inBloom, lodge } from './home.js';
export const MAX = 10, BEDS = 12, MINE = 4, GAME = 20, TOWNS = 300;
const LOOKS = new Set(['hero3', 'kito', 'luzia', 'amaro', 'joana', 'bento', 'zefa', 'tião', 'rosa', 'carrier', 'dita', 'joaquim']), ANIMS = new Set(['idle', 'ginga', 'clap', 'berimbau', 'sit', 'pick', 'pour', 'cheer', 'drum', 'lie']);
const KICKS = new Set(['ponteira', 'queixada', 'armada', 'rasteira', 'chapa', 'bencao', 'frente', 'meialua', 'meialua_au', 'esquiva', 'au', 'backflip']), CROPS = { beans: 2, corn: 5, gourd: 8, cassava: 15, okra: 4 };
/* ---------- a life online: reputation, ranks, wounds and age ---------- */
// Only time in which the person really plays counts. A year goes by every YEAR minutes. Whoever has the reputation of a master and is old enough becomes one: from then on they do not get older, only wiser
export const CITY = 'a-cidade', YEAR = 5, YOUNG = 18, ELDER = 70, MATURE = 45, RANKS = [['Newcomer', 0], ['Player', 30], ['Bamba', 100], ['Contramestre', 220], ['Mestre', 400]], PLAYS = { drum: 1, viola: 2, medio: 3, gunga: 4 }, BOUT = 120;
export const ageOf = me => Math.min(ELDER, YOUNG + Math.floor((me.ma || me.m) / YEAR)), rankOf = me => me.ma ? 4 : Math.min(3, RANKS.findLastIndex(q => me.r >= q[1])), wisdom = me => me.ma ? Math.floor((me.m - me.ma) / 10) : 0;
export const newborn = () => ({ m: 0, r: 0, w: 0, l: 0, b: 0, h: 0, ma: 0, v: {} }); // minutes, reputation, wins, losses, people beaten, wound, when they became a master, how often each person was beaten
const HIT = { ponteira: 7, queixada: 10, armada: 14, rasteira: 6, chapa: 9, bencao: 8, frente: 11, meialua: 24, meialua_au: 17 }, card = me => ({ ag: ageOf(me), rk: rankOf(me), hu: me.h || 0 }), WOUND = new Set(['cut', 'rib', 'ankle']);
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
};
// Every quilombo lies differently in its own country. Its id decides: which side the river is on, how it bends, where the hill and the open fields are, how the houses stand.
// Pedra Alta keeps the first plan. lay is the same on the server and in the game, because the server checks where people stand
const PLANS = new Map(), num32 = s => [...String(s)].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
export function layout(id) { if (PLANS.has(id)) return PLANS.get(id); const plain = !id || id === 'pedra-alta', h = plain ? 0 : num32(id), dice = n => (num32(id + '/' + n) >>> 8) % 1000 / 1000, m = plain ? 1 : h >>> 5 & 1 ? -1 : 1, s = plain ? 0 : h >>> 9 & 1;
  const [base, amp, fq, ph] = plain ? [60, 8, .045, 0] : [[60, 8, .045, 0], [63, 13, .036, 1.3], [56, 5, .085, .6], [62, 11, .055, 3.4]][h >>> 12 & 3], bend = z => -base + amp * Math.sin(z * fq + ph), river_ = z => m * bend(z), zz = z => s ? 2 - z : z, off = n => plain ? 0 : (dice(n) - .5) * 5;
  const nodes = NODES.map(([k, x, z], i) => k === 'clay' ? [k, river_(z) + m * 8.5, z] : k === 'stone' || k === 'thatch' ? [k, m * x, zz(z)] : k === 'fruit' && x < 0 && z < -40 ? [k, m * (bend(z) + 21), z] : [k, m * (x + off('x' + i)), z + off('z' + i)]);
  const at = {}; for (const k in BUILDINGS) at[k] = BUILDINGS[k].at.map(([x, z, r]) => k === 'weir' ? [river_(6) + m * 5.4, 6, m * 1.57] : [m * x, z, m * r]);
  // seeds, fish and game: each spot moves along until it is clear of everything else
  const hill = [m * 57, zz(-38)], quiet = [[m * -33, 77], [hill[0] + m * 2, hill[1] - 1], [m * 37, -74], [river_(-64) + m * 9, -64]], open = (x, z) => nodes.every(q => Math.hypot(q[1] - x, q[2] - z) > 5.6) && quiet.every(q => Math.hypot(q[0] - x, q[1] - z) > 6) && Math.hypot(hill[0] - x, hill[1] - z) > 6 && Math.abs(x - river_(z)) > 15 && Object.values(at).flat().every(q => Math.hypot(q[0] - x, q[1] - z) > 5), finds = [];
  for (const [k, a, r] of WILD) { if (k === 'fish') { finds.push([k, river_(r) + m * 8.1, r]); continue; } for (let j = 0; j < 60; j++) { const A = m * (a + (j % 2 ? 1 : -1) * Math.ceil(j / 2) * .11), R = Math.min(78, r + j % 3 * 3), x = Math.sin(A) * R, z = Math.cos(A) * R; if (j < 59 && !(open(x, z) && finds.every(q => Math.hypot(q[1] - x, q[2] - z) > 6))) continue; finds.push([k, x, z]); break; } }
  const L = { id: id || 'pedra-alta', plain, m, s, river: river_, NODES: nodes, FINDS: finds, at, PILE: { x: m * PILE.x, z: PILE.z }, GATES: GATES.map(([a, w]) => [(m * a + Math.PI * 2) % (Math.PI * 2), w]).sort((a, b) => a[0] - b[0]), hill: [m * 57, zz(-38)], high: plain ? 1 : .8 + dice('hill') * .75, look: plain ? 0 : 1 + (h >>> 16) % 4, woods: plain ? 1 : .7 + dice('woods') * .7 }; if (PLANS.size > 400) PLANS.clear(); PLANS.set(id, L); return L; }
export const STEPS = Object.values(BUILDINGS).reduce((n, b) => n + b.need.length, 0);
export const village = (now = Date.now()) => ({ d: 1, at: now, s: { log: 0, clay: 0, stone: 0, thatch: 0, food: 12 }, b: {}, n: 8, h: 50, g: {}, r: 0, ra: 0, nx: 4, f: 0 });
const lim = (v, a, b) => Math.max(a, Math.min(b, v)), lv = (v, k) => v.b[k] || 0;
export const level = lv, built = v => Object.keys(BUILDINGS).reduce((n, k) => n + lv(v, k), 0), sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
export const room = v => 10 + 4 * lv(v, 'house'), larderMax = v => 40 + 60 * lv(v, 'store'), pileMax = v => 40 + 40 * lv(v, 'store'), eats = v => Math.ceil(v.n / 3), makes = v => 4 * lv(v, 'mill') + 4 * lv(v, 'weir');
export const safety = v => Math.min(100, 8 + 24 * lv(v, 'wall') + 18 * lv(v, 'tower') + 16 * lv(v, 'traps') + Math.min(10, v.n / 3 | 0));
// where harmony is heading: a roof for everybody, food in the store, a place to play, a place to heal, and flowers (bl: how many are in bloom)
export const wish = v => lim(38 + (v.n <= room(v) ? 8 : -14) + (v.s.food >= eats(v) * 2 ? 10 : 0) + 18 * lv(v, 'roda') + 14 * lv(v, 'heal') + 6 * lv(v, 'well') + (safety(v) >= 50 ? 6 : 0) + Math.min(8, v.bl || 0), 0, 100);
export const cost = (v, k) => BUILDINGS[k]?.need[lv(v, k)] || null, afford = (v, k) => { const c = cost(v, k); return !!c && Object.entries(c).every(([m, n]) => v.s[m] >= n); };
export const ripe = (v, i, now) => !v.g[i] || now - v.g[i] > REGROW;
export const calm = (v, n) => { v.h = lim(Math.round(v.h + n), 0, 100); };
export const stock = (v, food) => { v.s.food = lim(v.s.food + food, 0, larderMax(v)); };
export function take(v, bag, i, now) { const q = NODES[i]; if (!q || !ripe(v, i, now) || sum(bag) >= BAG) return 0; const n = Math.min(2, BAG - sum(bag)); bag[q[0]] = (bag[q[0]] || 0) + n; v.g[i] = now; for (const k in v.g) if (now - v.g[k] > REGROW) delete v.g[k]; return n; }
export function give(v, bag) { const got = { ...bag }; for (const k in bag) { if (k === 'fruit') stock(v, bag[k] * 2); else if (MATS.includes(k)) v.s[k] = Math.min(pileMax(v), v.s[k] + bag[k]); delete bag[k]; } return got; }
// q: how well the people kept the beat while they worked, 0 to 1
export function raise(v, k, q = .5) { if (!Object.hasOwn(BUILDINGS, k) || !afford(v, k)) return 0; for (const [m, n] of Object.entries(cost(v, k))) v.s[m] -= n; v.b[k] = lv(v, k) + 1; calm(v, 2 + Math.round(4 * lim(q, 0, 1))); return v.b[k]; }
export const feastCost = v => Math.max(8, v.n); export function feast(v) { if (v.f === v.d || v.s.food < feastCost(v)) return 0; v.s.food -= feastCost(v); v.f = v.d; calm(v, 14); return 1; }
// one day goes by. Tells what happened
export function dawn(v, now, rnd = Math.random) { v.d++; v.at = now; const e = eats(v), m = makes(v), o = { d: v.d, eat: e, made: m, came: 0, left: 0, hungry: 0, work: {}, raid: 0 }; v.s.food += m - e; if (v.s.food < 0) { v.s.food = 0; o.hungry = 1; calm(v, -12); } stock(v, 0); calm(v, (wish(v) - v.h) * .3);
  for (let i = Math.floor(v.n / 5 * v.h / 50 + rnd()); i > 0; i--) { const k = MATS[rnd() * 4 | 0]; if (v.s[k] < pileMax(v)) { v.s[k]++; o.work[k] = (o.work[k] || 0) + 1; } }
  if (o.hungry && v.h < 25 && v.n > 6) { v.n--; o.left = 1; } else if (!o.hungry && v.h >= 40 && v.n < room(v) && v.s.food >= e) { o.came = Math.min(room(v) - v.n, 1 + (v.h >= 62) + (v.h >= 80)); v.n += o.came; }
  if (v.d >= v.nx) { v.nx = v.d + 4; v.ra = now + WARN; o.raid = 1; } return o; }
export const danger = v => Math.min(96, 20 + 9 * v.r);
// the hunters arrive. more: help from the people standing at the gate. Returns how the village did
export function raided(v, more = 0) { const a = danger(v), d = safety(v) + more; v.ra = 0; v.r++; const won = d >= a; let lost = 0; if (won) calm(v, 6); else { lost = Math.ceil(v.s.food / 3); v.s.food -= lost; calm(v, -10); } return { won, lost, a, d }; }
export const slug = s => s.normalize('NFD').replace(/[^a-z ]/gi, '').toLowerCase().replace(/ /g, '-');

// how far a voice carries, in metres
export const EARSHOT = 28;
export class Room {
  // tell(info): lets the map know how many people are here
  // book: where the life of each person is kept, the same for all places. { get(who), put(who, me, name), top() }
  constructor(store, conns, tell = () => {}, now = Date.now, book = new Shelf(), rnd = Math.random) { Object.assign(this, { store, conns, tell, now, book, rnd }); }
  get street() { return this.town === CITY; }
  async load() { if (this.beds) return; this.beds = await this.store.get('beds') || Array(BEDS).fill(null); this.crops = await this.store.get('crops') || 0; this.v = await this.store.get('v') || village(this.now()); this.D = await this.store.get('things') || begin(); this.C = await this.store.get('cots') || []; }
  people() { return [...this.conns()].filter(c => c.st?.id); }
  all(m, not) { const s = JSON.stringify(m); for (const c of this.people()) if (c !== not) try { c.send(s); } catch {} }
  one(c, m) { try { c.send(JSON.stringify(m)); } catch {} }
  pub(c) { const { id, name, look, sty, x, z, y, a, home, me, ear } = c.st; return { id, name, look, sty, x, z, y, a, home, ear: ear || 0, ...card(me) }; }
  // a piece of voice goes to those who stand near and want to hear. Nothing of it is kept. c.vq: how much this person may still send
  voice(c, b) { const st = c.st, now = this.now(), n = b.byteLength; if (!st?.id || !(n > 8 && n <= 900)) return; const q = Math.min(20, (c.vq ?? 20) + (now - (c.vt ?? now)) * .0125); c.vt = now; if (q < 1) { c.vq = q; return; } c.vq = q - 1; const o = new Uint8Array(n + 1); o[0] = st.id; o.set(new Uint8Array(b.buffer || b, b.byteOffset || 0, n), 1); for (const p of this.people()) { if (p === c || Math.hypot(p.st.x - st.x, p.st.z - st.z) > EARSHOT) continue; if (p.st.ear) try { p.send(o); } catch {} else if (!(now - p.vh < 60000)) { p.vh = now; this.one(p, { t: 'talks', id: st.id }); } } }
  // the roda: seats 1 and 2 play, then a line of people who want in. seat: 1 | 2 | 0, q: when they joined the line, s: when they sat down
  roda() { const P = this.people(), at = n => P.find(c => c.st.seat === n)?.st.id || 0; return { t: 'roda', a: at(1), b: at(2), line: P.filter(c => c.st.q).sort((a, b) => a.st.q - b.st.q).map(c => c.st.id) }; }
  set(c, o) { c.st = { ...c.st, ...o }; }
  settle(force) { const P = this.people(), now = this.now(); let ch = force, w = 0; for (;;) { const nx = P.filter(c => c.st.q).sort((a, b) => a.st.q - b.st.q)[0]; if (!nx) break; const free = [1, 2].find(n => !P.some(c => c.st.seat === n)); if (free) { this.set(nx, { seat: free, s: now, q: 0 }); ch = 1; continue; } // buying in: whoever has played longest gives up the place
      const old = P.filter(c => c.st.seat).sort((a, b) => a.st.s - b.st.s)[0], young = P.filter(c => c.st.seat).sort((a, b) => b.st.s - a.st.s)[0], left = (this.street ? BOUT : GAME) * 1000 - (now - young.st.s); if (left > 0) { w = Math.ceil(left / 1000); this.one(nx, { t: 'soon', s: w }); break; } const seat = old.st.seat; this.set(old, { seat: 0, s: 0 }); this.set(nx, { seat, s: now, q: 0 }); ch = 1; } if (ch) { this.all(this.roda()); if (this.street) for (const c of P) { const vs = c.st.seat ? P.find(p => p !== c && p.st.seat)?.st.id || 0 : -1; if (c.st.vs === vs) continue; this.set(c, { vs }); if (vs < 0) continue; this.set(c, { hp: 100, k: null, kn: now + 22000 + this.rnd() * 35000, kw: 0 }); this.all({ t: 'hp', id: c.st.id, hp: 100, by: 0 }); } } }
  /* the street: here a golpe is a golpe */
  hit(c, o, now) { const k = o.st.k; if (!k || now - k.t > 4000 || !HIT[k.n]) return; this.set(o, { k: null }); const dmg = Math.round(HIT[k.n] * (k.r ? 1.6 : .8)), hp = Math.max(0, c.st.hp - dmg); this.set(c, { hp }); this.all({ t: 'hp', id: c.st.id, by: o.st.id, hp, r: k.r }); return hp ? 0 : this.ko(c, o); }
  async ko(c, o) { const L = { ...c.st.me }, W = { ...o.st.me, v: { ...o.st.me.v } }, id = c.st.who.slice(0, 8), n = W.v[id] || 0, up = n > 4 ? 0 : Math.max(1, Math.round((10 + 5 * rankOf(L)) / (n + 1))); W.v[id] = n + 1; const ks = Object.keys(W.v); if (ks.length > 40) delete W.v[ks.find(k => k !== id)]; W.w++; if (!n) W.b++; W.r += up; L.l++; if (!n) L.r++; if (!L.h && this.rnd() < .6) L.h = this.rnd() < .5 ? 'rib' : 'ankle'; this.set(c, { seat: 0, s: 0, q: 0, hp: 100 }); this.all({ t: 'ko', id: c.st.id, by: o.st.id, up }); this.life(c, L); this.life(o, W); await this.keep(c); await this.keep(o); this.settle(1); }
  // a new state of somebody's life: they see all of it, the others only what can be seen
  life(c, me) { if (!me.ma && me.r >= RANKS[4][1] && ageOf(me) >= MATURE) me.ma = me.m || .01; const was = JSON.stringify(card(c.st.me)); this.set(c, { me }); this.one(c, { t: 'me', me: this.mine(me) }); const k = card(me); if (JSON.stringify(k) !== was) this.all({ t: 'who', id: c.st.id, ...k }, c); }
  mine(me) { const { v, ...q } = me; return { ...q, ...card(me), wi: wisdom(me) }; }
  async keep(c) { await this.book.put(c.st.who, c.st.me, c.st.name); this.set(c, { sv: this.now() }); }
  /* what people make, plant and cook, and where they sleep. The rules are in home.js */
  th(q, who) { const { who: w, ...o } = q; return { ...o, mine: w === who ? 1 : 0 }; }
  cots(who) { return this.C.map(({ who: w, by, c }) => ({ by, c, mine: w === who ? 1 : 0 })); }
  async rest() { await this.store.put('cots', this.C); for (const p of this.people()) this.one(p, { t: 'cots', L: this.cots(p.st.who) }); }
  // a bed in the place where somebody lives. Whoever moves away gives it back
  async lodge(c) { if (this.street) return; const st = c.st, n = this.C.length, had = this.C.find(q => q.who === st.who); if (st.home === c.town) { lodge(this.C, st.who, st.name, this.now(), new Set(this.people().map(p => p.st.who))); } else if (had) this.C = this.C.filter(q => q !== had); else return; if (had && n === this.C.length) return this.store.put('cots', this.C); return this.rest(); }
  async homely(m, c) { const st = c.st, v = this.v, D = this.D, now = this.now(), L = layout(c.town), who = st.who, x = num(m.x, -30, 30), z = num(m.z, -30, 30), a = num(m.a, -7, 7), i = num(m.i, 0, 1e9) | 0, near = q => q && Math.hypot(q.x - st.x, q.z - st.z) < 9; let q = null, gone = 0, news = null;
    if (m.t === 'blanket') { const b = this.C.find(o => o.who === who); if (!b) return; b.c = num(m.c, 0, 7) | 0; return this.rest(); }
    if (m.t === 'cook') { if (!Object.hasOwn(DISHES, m.d) || now - (st.ck || 0) < COOKING) return; this.set(c, { ck: now }); const d = DISHES[m.d], good = num(m.q, 0, 1) >= .42; stock(v, good ? d.bowls : d.bowls / 2 | 0); calm(v, good ? d.calm : 0); news = { k: 'cook', by: st.name, id: st.id, d: m.d, ok: good ? 1 : 0 }; }
    else { if (m.t === 'mk') { if (!near({ x, z })) return; q = make(L, v, D, m.k, x, z, a, who, st.name); if (q) news = { k: 'made', by: st.name, id: st.id, w: q.k }; } else if (!near(D.L.find(o => o.i === i))) return; else if (m.t === 'mv') q = move(L, D, i, x, z, a, who); else if (m.t === 'rm') { q = apart(v, D, i, who, pileMax(v)); gone = 1; } else if (m.t === 'sow') { q = sow(D, i, m.f, who, now); if (q && v.b.well) q.w = now; } else if (m.t === 'wet') q = wet(D, i, now); else if (m.t === 'reap') { q = reap(D, i, now); if (q) this.one(c, { t: 'seeds', f: q.f }); }
      if (!q) { this.one(c, { t: 'no', why: m.t === 'mk' || m.t === 'mv' ? 'room' : 'bad' }); return; } await this.store.put('things', D); for (const p of this.people()) this.one(p, { t: 'th', i: q.i, q: gone ? null : this.th(q, p.st.who) }); if (!['mk', 'rm'].includes(m.t)) return; }
    v.bl = inBloom(D, now); await this.store.put('v', v); this.all({ t: 'v', v, news }); }
  // time only goes by while somebody is here
  wake(c) { const v = this.v, now = this.now(); if (this.people().filter(p => p !== c).length === 0 && now - v.at > DAY) { v.at = now; if (v.ra) v.ra = now + WARN; } return v; }
  async village(m, c) { if (this.street) return; const v = this.v, st = c.st, now = this.now(), L = layout(c.town), near = (q, r) => Math.hypot(q.x - st.x, q.z - st.z) < r, bag = { ...st.bag }; let news = null;
    if (m.t === 'take') { const i = num(m.i, 0, NODES.length - 1) | 0, q = L.NODES[i]; if (!near({ x: q[1], z: q[2] }, 9)) return; const n = take(v, bag, i, now); if (!n) { this.one(c, { t: 'v', v }); return; } this.set(c, { bag }); this.one(c, { t: 'bag', bag, k: q[0], n }); }
    else if (m.t === 'give') { if (!sum(bag) || !near(L.PILE, 10)) return; const got = give(v, bag); this.set(c, { bag }); this.one(c, { t: 'bag', bag }); news = { k: 'gave', by: st.name, id: st.id, got }; }
    else if (m.t === 'build') { const q = num(m.q, 0, 1); if (typeof m.k !== 'string' || !raise(v, m.k, q)) { this.one(c, { t: 'v', v }); return; } news = { k: 'built', by: st.name, id: st.id, b: m.k }; }
    else if (m.t === 'feast') { if (!feast(v)) return; news = { k: 'feast', by: st.name, id: st.id }; }
    else if (m.t === 'day') { if (v.ra && now >= v.ra) { const at = this.people().filter(p => p.st.z > 14 && p.st.z < 44 && Math.abs(p.st.x) < 16).length; news = { k: 'raid', at, ...raided(v, 12 * at) }; } else if (now - v.at >= DAY) { v.bl = inBloom(this.D, now); news = { k: 'day', ...dawn(v, now) }; } else return; this.count(); }
    await this.store.put('v', v); this.all({ t: 'v', v, news }); }
  async open(c) { this.town = c.town; await this.load(); c.st = { n: 0, at: this.now(), tk: 40 }; }
  count() { this.said = this.now(); this.tell({ here: this.people().length, crops: this.crops, folk: this.v.n, P: this.people().map(c => [c.st.name, rankOf(c.st.me)]) }); }
  async message(c, text) { await this.load(); if (typeof text !== 'string') return this.voice(c, text); const now = this.now(), st = c.st; if (!st) return; // everybody gets 25 messages a second, no more
    const gap = now - st.at, tk = Math.min(40, st.tk + gap * .025) - 1; if (tk < -200) { c.close(); return; } st.tk = tk; st.at = now; c.st = st; if (tk < 0) return; if (typeof text !== 'string' || text.length > 400) return; let m; try { m = JSON.parse(text); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'hi') { if (st.id) return; const name = cleanName(m.name); if (!name) { this.one(c, { t: 'no', why: 'name' }); return; } if (this.people().length >= MAX) { this.one(c, { t: 'no', why: 'full' }); return; } const key = String(m.key || '').slice(0, 40), used = new Set(this.people().map(p => p.st.id)); if (key.length < 8) return; let id = 1; while (used.has(id)) id++; const who = await fingerprint(key), me = { ...newborn(), ...await this.book.get(who) }; for (const p of this.people()) if (p.st.who === who) { this.leave(p); p.st = null; p.close(); }
      c.st = { ...st, id, name, who, look: LOOKS.has(m.look) ? m.look : 'kito', sty: /^[0-9a-z]{5}$/.test(m.sty) ? m.sty : '', home: String(m.home || '').slice(0, 40), x: num(m.x, -95, 95), z: num(m.z, -95, 95), y: 0, a: 'idle', seat: 0, q: 0, s: 0, hp: 100, me, sv: now }; this.one(c, { t: 'welcome', id, now, lay: 1, me: this.mine(me), people: this.people().filter(p => p !== c).map(p => this.pub(p)), beds: this.beds.map(b => this.bed(b, who)), roda: this.roda(), crops: this.crops, v: this.wake(c), dec: 1, vo: 1, th: this.D.L.map(q => this.th(q, who)), cots: this.cots(who) }); this.all({ t: 'join', p: this.pub(c) }, c); this.count(); return this.lodge(c); }
    if (!st.id) return; if (now - (this.said || 0) > 180000) this.count();
    if (gap < 60000) { const old = st.me, me = { ...old, m: old.m + Math.max(0, gap) / 60000 }; if (ageOf(old) !== ageOf(me) || wisdom(old) !== wisdom(me) || !me.ma && me.r >= RANKS[4][1] && ageOf(me) >= MATURE) this.life(c, me); else this.set(c, { me }); if (now - (st.sv || 0) > 180000) await this.keep(c); Object.assign(st, c.st); }
    if (this.street && st.seat && now > st.kn && ['m', 'k'].includes(m.t)) { st.kn = now + 60000 + this.rnd() * 60000; st.kw = now; c.st = st; this.all({ t: 'knife', id: st.id }); }
    if (m.t === 'm') { st.x = num(m.x, -95, 95); st.z = num(m.z, -95, 95); st.y = num(m.y, -7, 7); st.a = ANIMS.has(m.a) ? m.a : 'idle'; c.st = st; this.all({ t: 'm', id: st.id, x: st.x, z: st.z, y: st.y, a: st.a }, c); if (st.seat && Math.hypot(st.x, st.z) > 7) { const o = this.people().find(p => p.st.seat && p !== c); if (this.street && o && st.hp <= 35) return this.ko(c, o); // running away when it is nearly over
      this.set(c, { seat: 0, s: 0 }); this.settle(1); } return; }
    if (m.t === 'k') { if (!KICKS.has(m.n)) return; st.x = num(m.x, -95, 95); st.z = num(m.z, -95, 95); st.y = num(m.y, -7, 7); st.k = { n: m.n, r: m.r ? 1 : 0, t: now }; c.st = st; this.all({ t: 'k', id: st.id, n: m.n, x: st.x, z: st.z, y: st.y, r: m.r ? 1 : 0 }, c); return; }
    if (m.t === 'touch') { const o = this.people().find(p => p.st.seat && p !== c); if (st.seat && o) this.all({ t: 'touch', id: st.id, by: o.st.id, ok: m.ok ? 1 : 0 }, c); if (this.street && st.seat && o && !m.ok) return this.hit(c, o, now); return; }
    if (m.t === 'cut') { if (!this.street || !st.kw || now - st.kw > 9000) return; const hp = Math.max(1, st.hp - 14); this.set(c, { kw: 0, hp }); this.all({ t: 'hp', id: st.id, hp, by: 0, cut: 1 }); this.life(c, { ...st.me, h: 'cut' }); return this.keep(c); }
    if (m.t === 'npc') { const solo = !this.people().some(p => p !== c && p.st.seat); if (!this.street || !st.seat || !solo || m.won && (now - st.s < 4000 || now - (st.np || 0) < 8000)) return; const me = { ...st.me }; if (m.won) { me.n = (me.n || 0) + 1; me.r += me.r < 120 ? 4 : 1; } else if (!me.h && this.rnd() < .4) me.h = this.rnd() < .5 ? 'rib' : 'ankle'; this.set(c, { np: now, ...(m.won ? {} : { seat: 0, s: 0 }) }); this.life(c, me); await this.keep(c); if (!m.won) this.settle(1); return; }
    if (m.t === 'heal') { if (this.street || !st.me.h) return; this.life(c, { ...st.me, h: 0 }); return this.keep(c); }
    if (m.t === 'top') { this.one(c, { t: 'top', L: await this.book.top() }); return; }
    if (m.t === 'sty') { if (/^[0-9a-z]{5}$/.test(m.sty)) this.set(c, { sty: m.sty }); return; }
    if (m.t === 'e') { this.all({ t: 'e', id: st.id, i: num(m.i, 0, 7) | 0 }, c); return; }
    if (m.t === 'ear') { const ear = m.on ? 1 : 0; if (ear !== (st.ear || 0)) { this.set(c, { ear }); this.all({ t: 'ear', id: st.id, on: ear }, c); } return; }
    if (m.t === 'n') { const b = Object.hasOwn(PLAYS, m.b) ? m.b : 'gunga'; if (m.b && rankOf(st.me) < PLAYS[b]) return; this.all({ t: 'n', id: st.id, n: num(m.n, 0, 2) | 0, b }, c); return; }
    if (m.t === 'in') { if (this.street && st.me.h) { this.one(c, { t: 'no', why: 'hurt' }); return; } if (!st.seat && !st.q) { this.set(c, { q: now }); this.settle(1); } else this.settle(0); return; }
    if (m.t === 'out') { this.set(c, { seat: 0, q: 0, s: 0 }); this.settle(1); return; }
    if (m.t === 'home') { this.set(c, { home: String(m.home || '').slice(0, 40) }); return this.lodge(c); }
    if (['take', 'give', 'build', 'feast', 'day'].includes(m.t)) return this.village(m, c);
    if (['mk', 'mv', 'rm', 'sow', 'wet', 'reap', 'cook', 'blanket'].includes(m.t)) return this.street ? undefined : this.homely(m, c);
    if (this.street) return; const i = num(m.i, 0, BEDS - 1) | 0, b = this.beds[i]; let got = null;
    if (m.t === 'plant') { if (b || !CROPS[m.c] || !Object.hasOwn(CROPS, m.c)) return this.one(c, { t: 'bed', i, b: this.bed(b, st.who) }); if (this.beds.filter(q => q?.who === st.who).length >= MINE) { this.one(c, { t: 'no', why: 'beds' }); return this.one(c, { t: 'bed', i, b: null }); } this.beds[i] = { c: m.c, t: now, w: this.v.b.well ? now : 0, by: st.name, who: st.who }; }
    else if (m.t === 'water') { if (!b || b.w) return; b.w = now; }
    else if (m.t === 'pick') { if (!b || growth(b, now) < 1) return; if (b.who !== st.who && now - b.t < CROPS[b.c] * 60000 + 600000) { this.one(c, { t: 'no', why: 'theirs' }); return; } got = b.c; this.beds[i] = null; this.crops++; stock(this.v, { corn: 4, beans: 3, cassava: 8, gourd: 0, okra: 3 }[got]); } else return;
    await this.store.put('beds', this.beds); if (got) { await this.store.put('crops', this.crops); await this.store.put('v', this.v); this.all({ t: 'v', v: this.v }); this.one(c, { t: 'got', c: got }); this.count(); } for (const p of this.people()) this.one(p, { t: 'bed', i, b: this.bed(this.beds[i], p.st.who), crops: this.crops }); }
  bed(b, who) { return b && { c: b.c, t: b.t, w: b.w, by: b.by, mine: b.who === who ? 1 : 0 }; }
  leave(c) { const st = c.st; if (!st?.id) return; const kept = this.book.put(st.who, st.me, st.name); c.st = null; this.all({ t: 'leave', id: st.id }); if (st.seat || st.q) this.settle(1); this.count(); return kept; }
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

const STALE = 15 * 60000;
export class Atlas {
  /* the book: everybody's life, and the names people talk about */
  person(who) { return this.store.get('p:' + who); }
  async keep(who, me, name) { await this.store.put('p:' + who, me); if (me.w || me.n) { const L = (await this.names()).filter(q => q.who !== who); L.push({ who, name, r: me.r, b: me.b, rk: rankOf(me) }); L.sort((a, b) => b.r - a.r); this.best = L.slice(0, 10); await this.store.put('best', this.best); } }
  async names() { return this.best ||= await this.store.get('best') || []; }
  async top() { return (await this.names()).map(({ who, ...q }) => q); }
  constructor(store, now = Date.now) { this.store = store; this.now = now; this.here = {}; }
  async load() { if (this.towns) return; this.towns = await this.store.get('towns') || { 'pedra-alta': { name: 'Pedra Alta', x: .44, y: .46, crops: 0 } }; this.here = await this.store.get('here') || {}; }
  // people are only counted while they are connected. A place with people in it tells it again every three minutes; a count nobody has renewed for a while is forgotten.
  // It is written down, because the map falls asleep between two questions
  async list() { await this.load(); const now = this.now(), n = id => this.here[id] && now - this.here[id].at < STALE ? this.here[id].n : 0, P = id => n(id) && this.here[id].P || []; return [{ id: CITY, name: 'A Cidade', ...PORT, crops: 0, folk: 0, here: n(CITY), P: P(CITY), street: 1 }, ...Object.entries(this.towns).map(([id, t]) => ({ id, name: t.name, x: t.x, y: t.y, crops: t.crops || 0, folk: t.folk || 8, here: n(id), P: P(id) }))]; }
  async has(id) { await this.load(); return id === CITY || Object.hasOwn(this.towns, id); }
  async report(id, { here, crops, folk = 8, P = [] }) { await this.load(); const now = this.now(); if (here) this.here[id] = { n: here, at: now, P }; else delete this.here[id]; for (const k in this.here) if (now - this.here[k].at > STALE) delete this.here[k]; await this.store.put('here', this.here); const t = this.towns[id]; if (t && (t.crops !== crops || t.folk !== folk)) { t.crops = crops; t.folk = folk; await this.store.put('towns', this.towns); } }
  // one quilombo per person. The place on the map is as far from the others as possible
  async found(key, a, b) { await this.load(); const name = `${FIRST[a | 0]} ${SECOND[b | 0]}`, id = slug(name); if (!FIRST[a | 0] || !SECOND[b | 0] || String(key || '').length < 8) return { why: 'bad' }; if (Object.hasOwn(this.towns, id)) return { why: 'taken' }; const who = await fingerprint(String(key).slice(0, 40)), T = [...Object.values(this.towns)]; if (T.some(t => t.who === who)) return { why: 'one' }; if (T.length >= TOWNS) return { why: 'many' };
    let best = null, far = -1; for (let i = 0; i < 60; i++) { const x = .08 + Math.random() * .66, y = .1 + Math.random() * .74; if (!inland(x, y)) continue; const d = Math.min(...[...T, PORT].map(t => Math.hypot(t.x - x, t.y - y))); if (d > far) { far = d; best = { x, y }; } } this.towns[id] = { name, x: +best.x.toFixed(3), y: +best.y.toFixed(3), crops: 0, who }; await this.store.put('towns', this.towns); return { id }; }
}
// the coast runs from the top right to the bottom left. The same line is drawn in the game (src/online.js)
export const coast = y => .93 - .62 * y ** 1.7 + .03 * Math.sin(y * 13);
export const PORT = { x: +(coast(.6) - .035).toFixed(3), y: .6 };
export const inland = (x, y) => x < coast(y) - .09;
