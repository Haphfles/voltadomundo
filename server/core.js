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
export const slug = s => s.normalize('NFD').replace(/[^a-z ]/gi, '').toLowerCase().replace(/ /g, '-');

export class Room {
  // tell(info): lets the map know how many people are here
  constructor(store, conns, tell = () => {}, now = Date.now) { Object.assign(this, { store, conns, tell, now }); }
  async load() { if (this.beds) return; this.beds = await this.store.get('beds') || Array(BEDS).fill(null); this.crops = await this.store.get('crops') || 0; }
  people() { return [...this.conns()].filter(c => c.st?.id); }
  all(m, not) { const s = JSON.stringify(m); for (const c of this.people()) if (c !== not) try { c.send(s); } catch {} }
  one(c, m) { try { c.send(JSON.stringify(m)); } catch {} }
  pub(c) { const { id, name, look, x, z, y, a, home } = c.st; return { id, name, look, x, z, y, a, home }; }
  // the roda: seats 1 and 2 play, then a line of people who want in. seat: 1 | 2 | 0, q: when they joined the line, s: when they sat down
  roda() { const P = this.people(), at = n => P.find(c => c.st.seat === n)?.st.id || 0; return { t: 'roda', a: at(1), b: at(2), line: P.filter(c => c.st.q).sort((a, b) => a.st.q - b.st.q).map(c => c.st.id) }; }
  set(c, o) { c.st = { ...c.st, ...o }; }
  settle(force) { const P = this.people(), now = this.now(); let ch = force, w = 0; for (;;) { const nx = P.filter(c => c.st.q).sort((a, b) => a.st.q - b.st.q)[0]; if (!nx) break; const free = [1, 2].find(n => !P.some(c => c.st.seat === n)); if (free) { this.set(nx, { seat: free, s: now, q: 0 }); ch = 1; continue; } // buying in: whoever has played longest gives up the place
      const old = P.filter(c => c.st.seat).sort((a, b) => a.st.s - b.st.s)[0], young = P.filter(c => c.st.seat).sort((a, b) => b.st.s - a.st.s)[0], left = GAME * 1000 - (now - young.st.s); if (left > 0) { w = Math.ceil(left / 1000); this.one(nx, { t: 'soon', s: w }); break; } const seat = old.st.seat; this.set(old, { seat: 0, s: 0 }); this.set(nx, { seat, s: now, q: 0 }); ch = 1; } if (ch) this.all(this.roda()); }
  async open(c) { await this.load(); c.st = { n: 0, at: this.now(), tk: 40 }; }
  count() { this.tell({ here: this.people().length, crops: this.crops }); }
  async message(c, text) { await this.load(); const now = this.now(), st = c.st; if (!st) return; // everybody gets 25 messages a second, no more
    const tk = Math.min(40, st.tk + (now - st.at) * .025) - 1; if (tk < -200) { c.close(); return; } st.tk = tk; st.at = now; c.st = st; if (tk < 0) return; if (typeof text !== 'string' || text.length > 400) return; let m; try { m = JSON.parse(text); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'hi') { if (st.id) return; const name = cleanName(m.name); if (!name) { this.one(c, { t: 'no', why: 'name' }); return; } if (this.people().length >= MAX) { this.one(c, { t: 'no', why: 'full' }); return; } const key = String(m.key || '').slice(0, 40), used = new Set(this.people().map(p => p.st.id)); if (key.length < 8) return; let id = 1; while (used.has(id)) id++; const who = await fingerprint(key); for (const p of this.people()) if (p.st.who === who) { this.leave(p); p.st = null; p.close(); }
      c.st = { ...st, id, name, who, look: LOOKS.has(m.look) ? m.look : 'kito', home: String(m.home || '').slice(0, 40), x: num(m.x, -30, 30), z: num(m.z, -30, 40), y: 0, a: 'idle', seat: 0, q: 0, s: 0 }; this.one(c, { t: 'welcome', id, now, people: this.people().filter(p => p !== c).map(p => this.pub(p)), beds: this.beds.map(b => this.bed(b, who)), roda: this.roda(), crops: this.crops }); this.all({ t: 'join', p: this.pub(c) }, c); this.count(); return; }
    if (!st.id) return;
    if (m.t === 'm') { st.x = num(m.x, -30, 30); st.z = num(m.z, -30, 40); st.y = num(m.y, -7, 7); st.a = ANIMS.has(m.a) ? m.a : 'idle'; c.st = st; this.all({ t: 'm', id: st.id, x: st.x, z: st.z, y: st.y, a: st.a }, c); if (st.seat && Math.hypot(st.x, st.z) > 7) { this.set(c, { seat: 0, s: 0 }); this.settle(1); } return; }
    if (m.t === 'k') { if (!KICKS.has(m.n)) return; st.x = num(m.x, -30, 30); st.z = num(m.z, -30, 40); st.y = num(m.y, -7, 7); c.st = st; this.all({ t: 'k', id: st.id, n: m.n, x: st.x, z: st.z, y: st.y }, c); return; }
    if (m.t === 'touch') { const o = this.people().find(p => p.st.seat && p !== c); if (st.seat && o) this.all({ t: 'touch', id: st.id, by: o.st.id, ok: m.ok ? 1 : 0 }, c); return; }
    if (m.t === 'e') { this.all({ t: 'e', id: st.id, i: num(m.i, 0, 7) | 0 }, c); return; }
    if (m.t === 'n') { this.all({ t: 'n', id: st.id, n: num(m.n, 0, 2) | 0 }, c); return; }
    if (m.t === 'in') { if (!st.seat && !st.q) { this.set(c, { q: now }); this.settle(1); } else this.settle(0); return; }
    if (m.t === 'out') { this.set(c, { seat: 0, q: 0, s: 0 }); this.settle(1); return; }
    if (m.t === 'home') { this.set(c, { home: String(m.home || '').slice(0, 40) }); return; }
    const i = num(m.i, 0, BEDS - 1) | 0, b = this.beds[i]; let got = null;
    if (m.t === 'plant') { if (b || !CROPS[m.c] || !Object.hasOwn(CROPS, m.c)) return this.one(c, { t: 'bed', i, b: this.bed(b, st.who) }); if (this.beds.filter(q => q?.who === st.who).length >= MINE) { this.one(c, { t: 'no', why: 'beds' }); return this.one(c, { t: 'bed', i, b: null }); } this.beds[i] = { c: m.c, t: now, w: 0, by: st.name, who: st.who }; }
    else if (m.t === 'water') { if (!b || b.w) return; b.w = now; }
    else if (m.t === 'pick') { if (!b || growth(b, now) < 1) return; if (b.who !== st.who && now - b.t < CROPS[b.c] * 60000 + 600000) { this.one(c, { t: 'no', why: 'theirs' }); return; } got = b.c; this.beds[i] = null; this.crops++; } else return;
    await this.store.put('beds', this.beds); if (got) { await this.store.put('crops', this.crops); this.one(c, { t: 'got', c: got }); this.count(); } for (const p of this.people()) this.one(p, { t: 'bed', i, b: this.bed(this.beds[i], p.st.who), crops: this.crops }); }
  bed(b, who) { return b && { c: b.c, t: b.t, w: b.w, by: b.by, mine: b.who === who ? 1 : 0 }; }
  leave(c) { const st = c.st; if (!st?.id) return; c.st = null; this.all({ t: 'leave', id: st.id }); if (st.seat || st.q) this.settle(1); this.count(); }
}
async function fingerprint(k) { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('volta ' + k)); return [...new Uint8Array(h).slice(0, 9)].map(b => b.toString(16).padStart(2, '0')).join(''); }

export class Atlas {
  constructor(store, now = Date.now) { this.store = store; this.now = now; this.here = {}; }
  async load() { if (this.towns) return; this.towns = await this.store.get('towns') || { 'pedra-alta': { name: 'Pedra Alta', x: .44, y: .46, crops: 0 } }; }
  // people are only counted while they are connected; a count nobody has renewed for a while is forgotten
  async list() { await this.load(); const now = this.now(); return Object.entries(this.towns).map(([id, t]) => ({ id, name: t.name, x: t.x, y: t.y, crops: t.crops || 0, here: this.here[id] && now - this.here[id].at < 36e5 ? this.here[id].n : 0 })); }
  async has(id) { await this.load(); return Object.hasOwn(this.towns, id); }
  async report(id, { here, crops }) { await this.load(); this.here[id] = { n: here, at: this.now() }; const t = this.towns[id]; if (t && t.crops !== crops) { t.crops = crops; await this.store.put('towns', this.towns); } }
  // one quilombo per person. The place on the map is as far from the others as possible
  async found(key, a, b) { await this.load(); const name = `${FIRST[a | 0]} ${SECOND[b | 0]}`, id = slug(name); if (!FIRST[a | 0] || !SECOND[b | 0] || String(key || '').length < 8) return { why: 'bad' }; if (Object.hasOwn(this.towns, id)) return { why: 'taken' }; const who = await fingerprint(String(key).slice(0, 40)), T = Object.values(this.towns); if (T.some(t => t.who === who)) return { why: 'one' }; if (T.length >= TOWNS) return { why: 'many' };
    let best = null, far = -1; for (let i = 0; i < 60; i++) { const x = .08 + Math.random() * .66, y = .1 + Math.random() * .74; if (!inland(x, y)) continue; const d = Math.min(...T.map(t => Math.hypot(t.x - x, t.y - y))); if (d > far) { far = d; best = { x, y }; } } this.towns[id] = { name, x: +best.x.toFixed(3), y: +best.y.toFixed(3), crops: 0, who }; await this.store.put('towns', this.towns); return { id }; }
}
// the coast runs from the top right to the bottom left. The same line is drawn in the game (src/online.js)
export const coast = y => .93 - .62 * y ** 1.7 + .03 * Math.sin(y * 13);
export const inland = (x, y) => x < coast(y) - .09;
