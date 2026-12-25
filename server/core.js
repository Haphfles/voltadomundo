// The rules of the online game. Knows nothing about where it runs: local.js runs it on a computer, worker.js on Cloudflare.
// A Room is one quilombo with the people in it. The Atlas is the map with all quilombos.
// A connection has send(text), close() and st (a small object that is kept while the room sleeps).
export const MAX = 10, BEDS = 12, MINE = 4, GAME = 20, TOWNS = 300;
const LOOKS = new Set(['hero3', 'kito', 'luzia', 'amaro', 'joana', 'bento', 'zefa', 'tião', 'rosa', 'carrier', 'dita', 'joaquim']), ANIMS = new Set(['idle', 'ginga', 'clap', 'berimbau', 'sit', 'pick', 'pour', 'cheer']);
const KICKS = new Set(['ponteira', 'queixada', 'armada', 'rasteira', 'chapa', 'frente', 'meialua', 'meialua_au', 'esquiva', 'au', 'backflip']), CROPS = { beans: 2, corn: 5, gourd: 8, cassava: 15 };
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
  const L = { id: id || 'pedra-alta', plain, m, s, river: river_, NODES: nodes, at, PILE: { x: m * PILE.x, z: PILE.z }, GATES: GATES.map(([a, w]) => [(m * a + Math.PI * 2) % (Math.PI * 2), w]).sort((a, b) => a[0] - b[0]), hill: [m * 57, zz(-38)], high: plain ? 1 : .8 + dice('hill') * .75, look: plain ? 0 : 1 + (h >>> 16) % 4, woods: plain ? 1 : .7 + dice('woods') * .7 }; if (PLANS.size > 400) PLANS.clear(); PLANS.set(id, L); return L; }
export const STEPS = Object.values(BUILDINGS).reduce((n, b) => n + b.need.length, 0);
export const village = (now = Date.now()) => ({ d: 1, at: now, s: { log: 0, clay: 0, stone: 0, thatch: 0, food: 12 }, b: {}, n: 8, h: 50, g: {}, r: 0, ra: 0, nx: 4, f: 0 });
const lim = (v, a, b) => Math.max(a, Math.min(b, v)), lv = (v, k) => v.b[k] || 0;
export const level = lv, built = v => Object.keys(BUILDINGS).reduce((n, k) => n + lv(v, k), 0), sum = o => Object.values(o || {}).reduce((a, b) => a + b, 0);
export const room = v => 10 + 4 * lv(v, 'house'), larderMax = v => 40 + 60 * lv(v, 'store'), pileMax = v => 40 + 40 * lv(v, 'store'), eats = v => Math.ceil(v.n / 3), makes = v => 4 * lv(v, 'mill') + 4 * lv(v, 'weir');
export const safety = v => Math.min(100, 8 + 24 * lv(v, 'wall') + 18 * lv(v, 'tower') + 16 * lv(v, 'traps') + Math.min(10, v.n / 3 | 0));
// where harmony is heading: a roof for everybody, food in the store, a place to play and a place to heal
export const wish = v => lim(38 + (v.n <= room(v) ? 8 : -14) + (v.s.food >= eats(v) * 2 ? 10 : 0) + 18 * lv(v, 'roda') + 14 * lv(v, 'heal') + 6 * lv(v, 'well') + (safety(v) >= 50 ? 6 : 0), 0, 100);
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

export class Room {
  // tell(info): lets the map know how many people are here
  constructor(store, conns, tell = () => {}, now = Date.now) { Object.assign(this, { store, conns, tell, now }); }
  async load() { if (this.beds) return; this.beds = await this.store.get('beds') || Array(BEDS).fill(null); this.crops = await this.store.get('crops') || 0; this.v = await this.store.get('v') || village(this.now()); }
  people() { return [...this.conns()].filter(c => c.st?.id); }
  all(m, not) { const s = JSON.stringify(m); for (const c of this.people()) if (c !== not) try { c.send(s); } catch {} }
  one(c, m) { try { c.send(JSON.stringify(m)); } catch {} }
  pub(c) { const { id, name, look, x, z, y, a, home } = c.st; return { id, name, look, x, z, y, a, home }; }
  // the roda: seats 1 and 2 play, then a line of people who want in. seat: 1 | 2 | 0, q: when they joined the line, s: when they sat down
  roda() { const P = this.people(), at = n => P.find(c => c.st.seat === n)?.st.id || 0; return { t: 'roda', a: at(1), b: at(2), line: P.filter(c => c.st.q).sort((a, b) => a.st.q - b.st.q).map(c => c.st.id) }; }
  set(c, o) { c.st = { ...c.st, ...o }; }
  settle(force) { const P = this.people(), now = this.now(); let ch = force, w = 0; for (;;) { const nx = P.filter(c => c.st.q).sort((a, b) => a.st.q - b.st.q)[0]; if (!nx) break; const free = [1, 2].find(n => !P.some(c => c.st.seat === n)); if (free) { this.set(nx, { seat: free, s: now, q: 0 }); ch = 1; continue; } // buying in: whoever has played longest gives up the place
      const old = P.filter(c => c.st.seat).sort((a, b) => a.st.s - b.st.s)[0], young = P.filter(c => c.st.seat).sort((a, b) => b.st.s - a.st.s)[0], left = GAME * 1000 - (now - young.st.s); if (left > 0) { w = Math.ceil(left / 1000); this.one(nx, { t: 'soon', s: w }); break; } const seat = old.st.seat; this.set(old, { seat: 0, s: 0 }); this.set(nx, { seat, s: now, q: 0 }); ch = 1; } if (ch) this.all(this.roda()); }
  // time only goes by while somebody is here
  wake(c) { const v = this.v, now = this.now(); if (this.people().filter(p => p !== c).length === 0 && now - v.at > DAY) { v.at = now; if (v.ra) v.ra = now + WARN; } return v; }
  async village(m, c) { const v = this.v, st = c.st, now = this.now(), L = layout(c.town), near = (q, r) => Math.hypot(q.x - st.x, q.z - st.z) < r, bag = { ...st.bag }; let news = null;
    if (m.t === 'take') { const i = num(m.i, 0, NODES.length - 1) | 0, q = L.NODES[i]; if (!near({ x: q[1], z: q[2] }, 9)) return; const n = take(v, bag, i, now); if (!n) { this.one(c, { t: 'v', v }); return; } this.set(c, { bag }); this.one(c, { t: 'bag', bag, k: q[0], n }); }
    else if (m.t === 'give') { if (!sum(bag) || !near(L.PILE, 10)) return; const got = give(v, bag); this.set(c, { bag }); this.one(c, { t: 'bag', bag }); news = { k: 'gave', by: st.name, id: st.id, got }; }
    else if (m.t === 'build') { const q = num(m.q, 0, 1); if (typeof m.k !== 'string' || !raise(v, m.k, q)) { this.one(c, { t: 'v', v }); return; } news = { k: 'built', by: st.name, id: st.id, b: m.k }; }
    else if (m.t === 'feast') { if (!feast(v)) return; news = { k: 'feast', by: st.name, id: st.id }; }
    else if (m.t === 'day') { if (v.ra && now >= v.ra) { const at = this.people().filter(p => p.st.z > 14 && p.st.z < 44 && Math.abs(p.st.x) < 16).length; news = { k: 'raid', at, ...raided(v, 12 * at) }; } else if (now - v.at >= DAY) news = { k: 'day', ...dawn(v, now) }; else return; this.count(); }
    await this.store.put('v', v); this.all({ t: 'v', v, news }); }
  async open(c) { await this.load(); c.st = { n: 0, at: this.now(), tk: 40 }; }
  count() { this.tell({ here: this.people().length, crops: this.crops, folk: this.v.n }); }
  async message(c, text) { await this.load(); const now = this.now(), st = c.st; if (!st) return; // everybody gets 25 messages a second, no more
    const tk = Math.min(40, st.tk + (now - st.at) * .025) - 1; if (tk < -200) { c.close(); return; } st.tk = tk; st.at = now; c.st = st; if (tk < 0) return; if (typeof text !== 'string' || text.length > 400) return; let m; try { m = JSON.parse(text); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'hi') { if (st.id) return; const name = cleanName(m.name); if (!name) { this.one(c, { t: 'no', why: 'name' }); return; } if (this.people().length >= MAX) { this.one(c, { t: 'no', why: 'full' }); return; } const key = String(m.key || '').slice(0, 40), used = new Set(this.people().map(p => p.st.id)); if (key.length < 8) return; let id = 1; while (used.has(id)) id++; const who = await fingerprint(key); for (const p of this.people()) if (p.st.who === who) { this.leave(p); p.st = null; p.close(); }
      c.st = { ...st, id, name, who, look: LOOKS.has(m.look) ? m.look : 'kito', home: String(m.home || '').slice(0, 40), x: num(m.x, -95, 95), z: num(m.z, -95, 95), y: 0, a: 'idle', seat: 0, q: 0, s: 0 }; this.one(c, { t: 'welcome', id, now, lay: 1, people: this.people().filter(p => p !== c).map(p => this.pub(p)), beds: this.beds.map(b => this.bed(b, who)), roda: this.roda(), crops: this.crops, v: this.wake(c) }); this.all({ t: 'join', p: this.pub(c) }, c); this.count(); return; }
    if (!st.id) return;
    if (m.t === 'm') { st.x = num(m.x, -95, 95); st.z = num(m.z, -95, 95); st.y = num(m.y, -7, 7); st.a = ANIMS.has(m.a) ? m.a : 'idle'; c.st = st; this.all({ t: 'm', id: st.id, x: st.x, z: st.z, y: st.y, a: st.a }, c); if (st.seat && Math.hypot(st.x, st.z) > 7) { this.set(c, { seat: 0, s: 0 }); this.settle(1); } return; }
    if (m.t === 'k') { if (!KICKS.has(m.n)) return; st.x = num(m.x, -95, 95); st.z = num(m.z, -95, 95); st.y = num(m.y, -7, 7); c.st = st; this.all({ t: 'k', id: st.id, n: m.n, x: st.x, z: st.z, y: st.y }, c); return; }
    if (m.t === 'touch') { const o = this.people().find(p => p.st.seat && p !== c); if (st.seat && o) this.all({ t: 'touch', id: st.id, by: o.st.id, ok: m.ok ? 1 : 0 }, c); return; }
    if (m.t === 'e') { this.all({ t: 'e', id: st.id, i: num(m.i, 0, 7) | 0 }, c); return; }
    if (m.t === 'n') { this.all({ t: 'n', id: st.id, n: num(m.n, 0, 2) | 0 }, c); return; }
    if (m.t === 'in') { if (!st.seat && !st.q) { this.set(c, { q: now }); this.settle(1); } else this.settle(0); return; }
    if (m.t === 'out') { this.set(c, { seat: 0, q: 0, s: 0 }); this.settle(1); return; }
    if (m.t === 'home') { this.set(c, { home: String(m.home || '').slice(0, 40) }); return; }
    if (['take', 'give', 'build', 'feast', 'day'].includes(m.t)) return this.village(m, c);
    const i = num(m.i, 0, BEDS - 1) | 0, b = this.beds[i]; let got = null;
    if (m.t === 'plant') { if (b || !CROPS[m.c] || !Object.hasOwn(CROPS, m.c)) return this.one(c, { t: 'bed', i, b: this.bed(b, st.who) }); if (this.beds.filter(q => q?.who === st.who).length >= MINE) { this.one(c, { t: 'no', why: 'beds' }); return this.one(c, { t: 'bed', i, b: null }); } this.beds[i] = { c: m.c, t: now, w: this.v.b.well ? now : 0, by: st.name, who: st.who }; }
    else if (m.t === 'water') { if (!b || b.w) return; b.w = now; }
    else if (m.t === 'pick') { if (!b || growth(b, now) < 1) return; if (b.who !== st.who && now - b.t < CROPS[b.c] * 60000 + 600000) { this.one(c, { t: 'no', why: 'theirs' }); return; } got = b.c; this.beds[i] = null; this.crops++; stock(this.v, { corn: 4, beans: 3, cassava: 8, gourd: 0 }[got]); } else return;
    await this.store.put('beds', this.beds); if (got) { await this.store.put('crops', this.crops); await this.store.put('v', this.v); this.all({ t: 'v', v: this.v }); this.one(c, { t: 'got', c: got }); this.count(); } for (const p of this.people()) this.one(p, { t: 'bed', i, b: this.bed(this.beds[i], p.st.who), crops: this.crops }); }
  bed(b, who) { return b && { c: b.c, t: b.t, w: b.w, by: b.by, mine: b.who === who ? 1 : 0 }; }
  leave(c) { const st = c.st; if (!st?.id) return; c.st = null; this.all({ t: 'leave', id: st.id }); if (st.seat || st.q) this.settle(1); this.count(); }
}
async function fingerprint(k) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('volta ' + k)); return [...new Uint8Array(h).slice(0, 9)].map(b => b.toString(16).padStart(2, '0')).join(''); }

export class Atlas {
  constructor(store, now = Date.now) { this.store = store; this.now = now; this.here = {}; }
  async load() { if (this.towns) return; this.towns = await this.store.get('towns') || { 'pedra-alta': { name: 'Pedra Alta', x: .44, y: .46, crops: 0 } }; }
  // people are only counted while they are connected; a count nobody has renewed for a while is forgotten
  async list() { await this.load(); const now = this.now(); return Object.entries(this.towns).map(([id, t]) => ({ id, name: t.name, x: t.x, y: t.y, crops: t.crops || 0, folk: t.folk || 8, here: this.here[id] && now - this.here[id].at < 36e5 ? this.here[id].n : 0 })); }
  async has(id) { await this.load(); return Object.hasOwn(this.towns, id); }
  async report(id, { here, crops, folk = 8 }) { await this.load(); this.here[id] = { n: here, at: this.now() }; const t = this.towns[id]; if (t && (t.crops !== crops || t.folk !== folk)) { t.crops = crops; t.folk = folk; await this.store.put('towns', this.towns); } }
  // one quilombo per person. The place on the map is as far from the others as possible
  async found(key, a, b) { await this.load(); const name = `${FIRST[a | 0]} ${SECOND[b | 0]}`, id = slug(name); if (!FIRST[a | 0] || !SECOND[b | 0] || String(key || '').length < 8) return { why: 'bad' }; if (Object.hasOwn(this.towns, id)) return { why: 'taken' }; const who = await fingerprint(String(key).slice(0, 40)), T = Object.values(this.towns); if (T.some(t => t.who === who)) return { why: 'one' }; if (T.length >= TOWNS) return { why: 'many' };
    let best = null, far = -1; for (let i = 0; i < 60; i++) { const x = .08 + Math.random() * .66, y = .1 + Math.random() * .74; if (!inland(x, y)) continue; const d = Math.min(...T.map(t => Math.hypot(t.x - x, t.y - y))); if (d > far) { far = d; best = { x, y }; } } this.towns[id] = { name, x: +best.x.toFixed(3), y: +best.y.toFixed(3), crops: 0, who }; await this.store.put('towns', this.towns); return { id }; }
}
// the coast runs from the top right to the bottom left. The same line is drawn in the game (src/online.js)
export const coast = y => .93 - .62 * y ** 1.7 + .03 * Math.sin(y * 13);
export const inland = (x, y) => x < coast(y) - .09;
