// The meeting place for Dublin in miniature. It keeps nothing: it passes on where each gull is,
// decides who holds the DART, the drone and the clockwork, and remembers how well the bonfire is burning.
import { DurableObject } from 'cloudflare:workers';
import * as rules from './rules.js';

const FULL = 30, ISLANDS = 20, WEEK = 7 * 864e5, MONTH = 30 * 864e5, SPOTS = ['bridge', 'hill', 'sea', 'light', 'mill', 'stack'], TICK = 100, STATE = 16;
const NAMES = ['Fionnuala', 'Cian', 'Aoife', 'Oisín', 'Saoirse', 'Dara', 'Niamh', 'Tadhg', 'Róisín', 'Fionn', 'Ciara', 'Senan', 'Gráinne', 'Cormac', 'Orla', 'Conor', 'Sinéad', 'Declan', 'Maeve', 'Eoin', 'Bríd', 'Ronan', 'Deirdre', 'Lorcan', 'Caoimhe', 'Donal', 'Eimear', 'Páidí', 'Nuala', 'Colm'];

// Names: letters, a few digits, fourteen at most, and nothing you would not say to a child. The list is scrambled so nobody has to read it
const rot = s => s.replace(/[a-z]/g, c => String.fromCharCode((c.charCodeAt(0) - 84) % 26 + 97));
const NEVER = rot('shpx fuvg phag avttre avttn snttbg sntbg xvxr jrgonpx puvax cnxv ergneq encvfg uvgyre anmv cbea cravf intvan qvyqb juber fyhg ovgpu onfgneq jnax wvmm chffl crqb cnrqb genaal fcnfgvp pnenyub ohprgn ivnqb chgn cbeen sbqn cvebpn kbkbgn phmnb neebzonqb cvxrl').split(' '), WORDS = new Set(rot('nff nefr pbpx qvpx gvg gvgf phz snt fcvp pbba encr nany xxx ph tbbx qlxr xanpxre vfvf').split(' '));
function proper(raw) {
  const name = String(raw ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} '’-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14).trim();
  if (!/\p{L}{2}/u.test(name) || (name.match(/\p{N}/gu) ?? []).length > 3) return null;
  const plain = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[013457]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't' })[c]), solid = plain.replace(/[^a-z]/g, ''), once = s => s.replace(/(.)\1+/g, '$1');
  if (NEVER.some(w => solid.includes(w) || once(solid).includes(once(w)))) return null;
  return WORDS.has(solid) || plain.split(/[^a-z]+/).some(w => WORDS.has(w)) ? null : name;
}

export default {
  async fetch(req, env) {
    if (new URL(req.url).pathname !== '/fly') return new Response('The gulls are out. Join them from the island.\n');
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('WebSocket only\n', { status: 426 });
    const from = req.headers.get('Origin') ?? 'null', ok = (env.SITES ?? '').split(',').map(s => s.trim()).filter(Boolean);
    if (from !== 'null' && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(from) && !ok.includes(from)) return new Response('Not from here\n', { status: 403 });
    // everyone on the first island that has room
    for (let i = 1; i <= ISLANDS; i++) { const r = await env.ISLAND.get(env.ISLAND.idFromName('dublin-' + i)).fetch(req); if (r.status !== 409) return r; }
    return new Response('Every island is full\n', { status: 503 });
  },
};

// The register: one line for every gull, with its name and where it built its nest.
// A gull is known by a random key its browser keeps, and only a digest of that is stored here
export class Town extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.sql = ctx.storage.sql; this.sql.exec('CREATE TABLE IF NOT EXISTS gulls (id TEXT PRIMARY KEY, name TEXT, hue INTEGER, x REAL, y REAL, z REAL, a REAL, seen INTEGER)'); if (!this.sql.exec('PRAGMA table_info(gulls)').toArray().some(c => c.name === 'data')) this.sql.exec('ALTER TABLE gulls ADD COLUMN data TEXT'); if (!this.sql.exec('PRAGMA table_info(gulls)').toArray().some(c => c.name === 'spot')) this.sql.exec('ALTER TABLE gulls ADD COLUMN spot TEXT'); }
  purse(r) { const p = r.data ? JSON.parse(r.data) : rules.fresh(); p.hue0 ??= r.hue; return p; }
  keep(id, p) { this.sql.exec('UPDATE gulls SET data = ? WHERE id = ?', JSON.stringify(p), id); }
  // one errand at a time: open the purse, apply a rule, put it back
  do(id, rule, ...args) { const r = this.row(id); if (!r) return null; const p = this.purse(r), out = rules[rule](p, ...args); this.keep(id, p); if (out?.hue !== undefined) this.sql.exec('UPDATE gulls SET hue = ? WHERE id = ?', out.hue, id); return { out, p }; }
  find(k) { return /^[0-9a-f]{12}$/.test(k) ? this.sql.exec('SELECT * FROM gulls WHERE substr(id, 1, 12) = ?', k).toArray()[0] : null; }
  peek(k) { const r = this.find(k); if (!r || r.x === null) return null; const p = this.purse(r); return { k, name: r.name, room: p.room, rooms: p.rooms ?? [], stash: p.stash }; }
  raid(id, k, by) { const v = this.find(k), t = this.row(id); if (!v || !t || v.id === id || v.x === null) return null; const a = this.purse(t), b = this.purse(v), out = rules.raid(a, b, k, Date.now(), by); this.keep(id, a); this.keep(v.id, b); return { out, p: a, stash: b.stash }; }
  news(id) { const r = this.row(id), p = this.purse(r), n = p.news; if (n.length) { p.news = []; this.keep(id, p); } return n; }
  row(id) { return this.sql.exec('SELECT * FROM gulls WHERE id = ?', id).toArray()[0]; }
  who(id) {
    const r = this.row(id); if (r) { if (Date.now() - r.seen > 36e5) this.sql.exec('UPDATE gulls SET seen = ? WHERE id = ?', Date.now(), id); return r; }
    const n = parseInt(id.slice(0, 8), 16); this.sql.exec('INSERT INTO gulls (id, name, hue, seen) VALUES (?, ?, ?, ?)', id, NAMES[n % NAMES.length], (n >> 5 & 0xffff) % 12, Date.now()); return this.row(id);
  }
  rename(id, name) { this.sql.exec('UPDATE gulls SET name = ? WHERE id = ?', name, id); }
  // once, and for good. Says why not, or nothing at all
  build(id, [x, y, z, a], spot) {
    const r = this.row(id); if (!r || r.x !== null) return 'You already have a nest';
    const near = this.sql.exec('SELECT name FROM gulls WHERE x BETWEEN ? AND ? AND z BETWEEN ? AND ? AND y BETWEEN ? AND ? LIMIT 1', x - 3.4, x + 3.4, z - 3.4, z + 3.4, y - 4, y + 4).toArray()[0]; if (near) return `Too close to ${near.name}’s nest`;
    if (spot && this.sql.exec('SELECT id FROM gulls WHERE spot = ? AND x IS NOT NULL', spot).toArray().length) return 'Somebody lives here'; if (!spot) { const p = this.purse(r), n = p.twigs ?? 0; if (n < rules.NEST) return `${rules.NEST - n} more twigs needed`; p.twigs = n - rules.NEST; this.keep(id, p); }
    this.sql.exec('UPDATE gulls SET x = ?, y = ?, z = ?, a = ?, spot = ? WHERE id = ?', x, y, z, a, spot, id); return '';
  }
  // a nest nobody has come home to for a week comes down. The gull keeps its name, chips and furniture, and can build again.
  // After a month away everything about it is forgotten
  sweep() { this.sql.exec('DELETE FROM gulls WHERE seen < ?', Date.now() - MONTH); for (const r of this.sql.exec('SELECT * FROM gulls WHERE x IS NOT NULL AND seen < ?', Date.now() - WEEK).toArray()) this.fell(r); }
  fell(r) { const p = this.purse(r); p.lost = 1; this.keep(r.id, p); this.sql.exec('UPDATE gulls SET x = NULL, y = NULL, z = NULL, a = NULL, spot = NULL WHERE id = ?', r.id); }
  lost(id) { const r = this.row(id), p = this.purse(r); if (!p.lost) return false; delete p.lost; this.keep(id, p); return true; }
  // friends: both have to want it, and either can end it
  befriend(a, b) { const A = this.row(a), B = this.row(b); if (!A || !B || a === b) return false; for (const [r, k] of [[A, b.slice(0, 12)], [B, a.slice(0, 12)]]) { const p = this.purse(r); p.pals = [...(p.pals ?? []).filter(q => q !== k), k].slice(-60); this.keep(r.id, p); } return true; }
  unfriend(a, k) { const A = this.row(a), B = this.find(k); for (const [r, q] of [[A, k], [B, a.slice(0, 12)]]) if (r) { const p = this.purse(r); p.pals = (p.pals ?? []).filter(o => o !== q); this.keep(r.id, p); } return B?.id ?? null; }
  pals(id) { const r = this.row(id); return r ? (this.purse(r).pals ?? []).map(k => this.find(k)).filter(Boolean).map(o => ({ k: o.id.slice(0, 12), name: o.name, hue: o.hue })) : []; }
  // for whoever looks after the island
  survey() { return this.sql.exec('SELECT * FROM gulls WHERE x IS NOT NULL ORDER BY seen DESC LIMIT 300').toArray().map(r => ({ k: r.id.slice(0, 12), name: r.name, hue: r.hue, p: [r.x, r.y, r.z, r.a], seen: r.seen, stash: this.purse(r).stash })); }
  raze(k) { const r = this.find(k); if (!r || r.x === null) return false; this.fell(r); return true; }
  nests() { this.sweep(); return this.sql.exec('SELECT * FROM gulls WHERE x IS NOT NULL ORDER BY seen DESC LIMIT 300').toArray().map(r => ({ k: r.id.slice(0, 12), name: r.name, hue: r.hue, p: [r.x, r.y, r.z, r.a] })); }
}

export class Island extends DurableObject {
  builds = new Map(); get town() { return this.env.TOWN.get(this.env.TOWN.idFromName('dublin')); }
  gulls = new Map(); // seat number -> { ws, state, phone, asleep, ... }
  host = 0; driver = 0; pilot = 0; santa = 0; drone = null; fire = { k: 1, out: 0, at: Date.now() }; last = 0; timer = 0; dirty = new Set();

  fetch(req) {
    const ip = req.headers.get('CF-Connecting-IP') ?? '';
    if (this.gulls.size >= FULL || (ip && [...this.gulls.values()].filter(g => g.ip === ip).length >= 25)) return new Response(null, { status: 409 });
    const [mine, theirs] = Object.values(new WebSocketPair()).reverse(); mine.accept(); mine.binaryType = 'arraybuffer';
    let id = 1; while (this.gulls.has(id)) id++;
    const g = { id, ws: mine, ip, state: null, phone: new URL(req.url).searchParams.has('phone'), asleep: false, since: Date.now(), beat: Date.now(), n: 0, sec: 0 };
    this.gulls.set(id, g);
    const bye = () => this.leave(g);
    mine.addEventListener('message', e => { try { this.hear(g, e.data); } catch { /* nonsense is ignored */ } }); mine.addEventListener('close', bye); mine.addEventListener('error', bye);
    this.elect(); this.burn();
    this.tell(g, { t: 'hi', id, here: [...this.gulls.values()].filter(o => o !== g).map(o => ({ id: o.id, name: o.name, hue: o.hue, hat: o.hat, fit: o.fit, k: o.key?.slice(0, 12) })), host: this.host, driver: this.driver, pilot: this.pilot, santa: this.santa, drone: this.drone, fire: this.embers() });
    const old = [...this.gulls.values()].filter(o => o !== g && o.state); if (old.length) this.push(g, this.pack(old));
    this.all({ t: 'in', id }, id);
    return new Response(null, { status: 101, webSocket: theirs });
  }

  loot = new Map(); lootN = 0;
  // what you may know about your own purse
  mine(p) { return { carry: p.carry, stash: p.stash, bag: p.bag, gear: p.gear ?? [], twigs: p.twigs ?? 0, rooms: p.rooms ?? [], hats: p.hats, hat: p.hat, tops: p.tops ?? [], top: p.top ?? '', tint: p.tint ?? 3, ink: p.ink ?? {}, hues: p.hues, hue0: p.hue0, room: p.room, perches: p.perches }; }
  async errand(g, rule, ...args) { const r = await this.town.do(g.key, rule, ...args); if (!r) return null; g.hat = r.p.hat; g.fit = rules.fit(r.p); this.tell(g, { t: 'purse', rule, out: r.out, p: this.mine(r.p) }); return r.out; }
  bag(n, p, by) { const id = ++this.lootN % 60000, b = { id, n, p, by }; this.loot.set(id, b); this.all({ t: 'loot', ...b }); setTimeout(() => { if (this.loot.get(id) === b) { this.loot.delete(id); this.all({ t: 'gone', id }); } }, 150000); }
  card(g) { return { id: g.id, name: g.name, hue: g.hue, hat: g.hat ?? '', fit: g.fit ?? '', k: g.key.slice(0, 12) }; }
  async meet(g, key) {
    if (!/^[\w-]{16,64}$/.test(key)) return; const d = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))), id = [...d].map(b => b.toString(16).padStart(2, '0')).join(''); await this.town.who(id); const nests = await this.town.nests(), r = await this.town.row(id), lost = await this.town.lost(id), news = await this.town.news(id), purse = (await this.town.do(id, 'pick', 0)).p;
    if (this.gulls.get(g.id) !== g) return; g.key = id; g.name = r.name; g.hue = r.hue; g.hat = purse.hat; g.fit = rules.fit(purse); g.nest = r.x === null ? null : [r.x, r.y, r.z, r.a]; g.spot = r.spot;
    this.tell(g, { t: 'you', ...this.card(g), nest: g.nest, nests, pals: await this.town.pals(id), purse: this.mine(purse), news, lost, loot: [...this.loot.values()] }); this.all({ t: 'who', ...this.card(g) }, g.id);
  }

  leave(g) { if (this.gulls.get(g.id) !== g) return; this.gulls.delete(g.id); this.dirty.delete(g.id); if (this.driver === g.id) this.driver = 0; if (this.pilot === g.id) this.pilot = 0; if (this.santa === g.id) this.santa = 0; this.all({ t: 'out', id: g.id }); this.elect(true); }
  // one browser runs the traffic and the timetable for everybody: a computer if there is one, whoever has been here longest
  elect(force) { const up = [...this.gulls.values()].filter(g => !g.asleep), now = this.gulls.get(this.host); if (now && !now.asleep && !(now.phone && up.some(g => !g.phone)) && !force) return; const best = now && !now.asleep && !now.phone ? now : up.sort((a, b) => a.phone - b.phone || a.since - b.since)[0]; this.host = best?.id ?? 0; this.roles(); }
  roles() { this.all({ t: 'r', host: this.host, driver: this.driver, pilot: this.pilot, santa: this.santa }); }

  hear(g, d) {
    const now = Date.now(); if (now - g.sec > 1000) { g.sec = now; g.n = 0; } if (++g.n > 90) { if (g.n > 400) g.ws.close(1008, 'Too much squawking'); return; }
    if (typeof d !== 'string') {
      const b = new Uint8Array(d); if (b[0] === 1 && b.length === STATE + 1) { g.state = b.slice(1); this.dirty.add(g.id); this.flush(); }
      else if (b[0] === 2 && b.length <= 64 && g.id === (this.driver || this.host)) this.relay(d, g.id);
      else if (b[0] === 3 && b.length <= 1200 && g.id === this.host) { this.relay(d, g.id); }
      return;
    }
    if (d.length > 300) return; const m = JSON.parse(d);
    if (m.t === 'me') { if (!g.met) { g.met = true; this.meet(g, String(m.key ?? '')).catch(() => { g.met = false; }); } }
    else if (m.t === 'name') {
      if (!g.key || now - (g.named ?? 0) < 1000) return; g.named = now; const name = proper(m.name); if (!name) return this.tell(g, { t: 'no', what: 'name', why: 'Try another name' });
      g.name = name; this.town.rename(g.key, name).then(() => this.all({ t: 'who', ...this.card(g) })).catch(() => { });
    } else if (m.t === 'nest') {
      const n = this.builds.get(g.ip) ?? 0; if (!g.key || g.nest || g.building || n > 20 || !Array.isArray(m.p) || m.p.length !== 4 || !m.p.every(v => Number.isFinite(v) && Math.abs(v) < 260)) return; g.building = true; const spot = SPOTS.includes(m.s) ? m.s : null;
      this.town.build(g.key, m.p, spot).then(why => { g.building = false; if (why) return this.tell(g, { t: 'no', what: 'nest', why }); g.nest = m.p; g.spot = spot; this.errand(g, 'pick', 0).catch(() => { }); this.builds.set(g.ip, n + 1); this.all({ t: 'nest', id: g.id, n: { ...this.card(g), p: m.p } }); }).catch(() => { g.building = false; });
    } else if (m.t === 'zz') { g.asleep = !!m.on; this.elect(); }
    else if (m.t === 'drive') { if (m.on ? !this.driver : this.driver === g.id) this.driver = m.on ? g.id : 0; this.roles(); }
    else if (m.t === 'pilot') { if (m.on ? !this.pilot : this.pilot === g.id) { this.pilot = m.on ? g.id : 0; if (!m.on && Array.isArray(m.p) && m.p.length === 4 && m.p.every(v => Number.isFinite(v) && Math.abs(v) < 700)) { this.drone = m.p; this.all({ t: 'drone', p: m.p }, g.id); } } this.roles(); }
    else if (m.t === 'f') { this.burn(); const f = this.fire; if (f.out) return; f.k -= Math.min(.6, Math.max(0, +m.n || 0)); const by = f.k <= 0 ? g.id : 0; if (by) { f.k = 0; f.out = now + 80000; if (g.key) this.errand(g, 'earn', 'fire', now); } this.all({ t: 'f', ...this.embers(), by }); }
    else if (m.t === 'admin' || m.t === 'raze') this.keeper(g, m, now).catch(() => { });
    else if (m.t === 'reins') { if (m.on ? !this.santa : this.santa === g.id) this.santa = m.on ? g.id : 0; this.roles(); }
    else if (m.t === 'gift') { if (this.santa === g.id) this.all({ t: 'gift' }, g.id); }
    else if (m.t === 'q') this.all({ t: 'q', id: g.id }, g.id);
    else if (m.t === 'say') { const i = m.i | 0; if (i < 0 || i > 5 || now - (g.spoke ?? 0) < 700) return; g.spoke = now; this.all({ t: 'say', id: g.id, i }, g.id); }
    else if (m.t === 'pal' || m.t === 'unpal') this.pal(g, m, now).catch(() => { });
    else if (m.t === 'p') this.all({ t: 'p', id: g.id, s: Math.min(1.2, Math.max(.2, +m.s || .6)), h: m.h ? 1 : 0 }, g.id);
    else if (m.t === 'g') { const o = this.gulls.get(m.to); if (o && o !== g) { this.all({ t: 'g', id: g.id, to: o.id }, g.id); if (o.key && o.state && o.state[0] === 0 && now - (o.shook ?? 0) > 6000) { o.shook = now; const v = new DataView(o.state.buffer, o.state.byteOffset), p = [1, 3, 5].map(i => v.getInt16(i) / 64); this.town.do(o.key, 'spill', 4).then(r => { if (!r?.out) return; this.tell(o, { t: 'purse', rule: 'spill', out: { spilt: r.out }, p: this.mine(r.p) }); this.bag(r.out, p, o.id); }); } } }
    else if (g.key && g.state) this.trade(g, m, now).catch(() => { });
  }

  // the secret, whatever capitals or stray spaces it was saved with
  phrase() { const k = Object.keys(this.env).find(k => k.trim().toUpperCase() === 'ADMIN'), v = k ? this.env[k] : null; return typeof v === 'string' ? v.trim() : null; }
  // the keeper of the island knows the pass phrase kept in the ADMIN secret. With no secret set, nobody does
  async keeper(g, m, now) {
    if (m.t === 'admin') { if (now - (g.tried ?? 0) < 1500 || (g.tries ?? 0) > 6) return this.tell(g, { t: 'admin', no: (g.tries ?? 0) > 6 ? 'Too many tries. Reload and try again' : 'One moment, then try again' }); g.tried = now; const want = this.phrase(); if (want === null) return this.tell(g, { t: 'admin', no: 'The server has no variable called ADMIN' }); if (want.length < 8) return this.tell(g, { t: 'admin', no: 'ADMIN is there, but shorter than 8 characters' }); const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))), a = await h(String(m.key ?? '').trim()), b = await h(want); let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; if (d) { g.tries = (g.tries ?? 0) + 1; return this.tell(g, { t: 'admin', no: 'That is not it' }); } g.keeper = true; }
    if (!g.keeper) return; if (m.t === 'raze') { const k = String(m.k); if (await this.town.raze(k)) { for (const o of this.gulls.values()) if (o.key?.startsWith(k)) { o.nest = null; await this.town.lost(o.key); } this.all({ t: 'fell', k }); } }
    this.tell(g, { t: 'admin', nests: await this.town.survey() });
  }

  async pal(g, m, now) {
    if (!g.key) return; const list = async o => this.tell(o, { t: 'pals', pals: await this.town.pals(o.key) });
    if (m.t === 'unpal') { const k = String(m.k); if (!/^[0-9a-f]{12}$/.test(k)) return; const id = await this.town.unfriend(g.key, k); await list(g); const o = id && [...this.gulls.values()].find(o => o.key === id); if (o) await list(o); return; }
    const o = this.gulls.get(m.to); if (!o?.key || o.key === g.key) return; g.asks ??= new Map(); const back = now - (o.asks?.get(g.key) ?? 0) < 6e4;
    if (back) { o.asks.delete(g.key); g.asks.delete(o.key); if (await this.town.befriend(g.key, o.key)) for (const [a, b] of [[g, o], [o, g]]) { await list(a); this.tell(a, { t: 'pal', id: b.id, yes: 1 }); } return; }
    if (now - (g.asks.get(o.key) ?? 0) < 8000) return; g.asks.set(o.key, now); this.tell(o, { t: 'pal', id: g.id });
  }

  async trade(g, m, now) {
    if (m.t === 'earn') { if (['chip', 'fish', 'perch', 'granny', 'siren', 'dart', 'gift', 'santa'].includes(m.what) && (m.what !== 'dart' || this.driver === g.id) && (!['gift', 'santa'].includes(m.what) || this.santa === g.id)) await this.errand(g, 'earn', m.what, now, m.name); }
    else if (m.t === 'bank') { if (g.nest) await this.errand(g, 'bank'); }
    else if (m.t === 'buy') { const o = await this.errand(g, 'buy', String(m.kind), typeof m.id === 'number' ? m.id : String(m.id), m.p); if (o?.hue !== undefined) g.hue = o.hue; if (o && !('no' in o)) this.all({ t: 'who', ...this.card(g) }); }
    else if (m.t === 'gather') await this.errand(g, 'gather', m.n | 0, now);
    else if (m.t === 'grow') { if (g.nest && !g.spot) await this.errand(g, 'grow', m.i | 0); }
    else if (m.t === 'move') await this.errand(g, 'move', m.i | 0, m.p);
    else if (m.t === 'sell') await this.errand(g, 'sell', m.i | 0);
    else if (m.t === 'peek') { const n = await this.town.peek(String(m.k)), o = [...this.gulls.values()].find(o => o.key?.startsWith(String(m.k))); this.tell(g, { t: 'peek', n: n && { ...n, home: !!o?.indoors } }); if (n && o && !o.indoors) this.tell(o, { t: 'alarm', name: g.name }); }
    else if (m.t === 'indoors') g.indoors = !!m.on;
    else if (m.t === 'raid') { const k = String(m.k), r = await this.town.raid(g.key, k, g.name); if (!r) return; this.tell(g, { t: 'purse', rule: 'raid', out: r.out, p: this.mine(r.p), stash: r.stash }); if (r.out.got) { const o = [...this.gulls.values()].find(o => o.key?.startsWith(k)); if (o) { const w = await this.town.do(o.key, 'pick', 0); await this.town.news(o.key); this.tell(o, { t: 'purse', rule: 'robbed', out: { by: g.name, n: r.out.got }, p: this.mine(w.p) }); } } }
    else if (m.t === 'spill') { if (now - (g.spilt ?? 0) < 400 || !Array.isArray(m.p) || m.p.length !== 3 || !m.p.every(v => Number.isFinite(v) && Math.abs(v) < 300) || this.loot.size > 80) return; g.spilt = now; const n = await this.errand(g, 'spill', 5); if (n) this.bag(n, m.p, g.id); }
    else if (m.t === 'grab') { const b = this.loot.get(m.id); if (!b) return; this.loot.delete(m.id); const n = await this.errand(g, 'pick', b.n); if (n < b.n) { b.n -= n; this.loot.set(b.id, b); this.all({ t: 'loot', ...b }); } else this.all({ t: 'gone', id: b.id, by: g.id }); }
    else if (m.t === 'shoo') { if (Array.isArray(m.c)) this.all({ t: 'shoo', c: m.c.slice(0, 8).map(c => c & 63) }, g.id); }
  }

  // the fire picks up again by itself, and is lit again eighty seconds after it goes out
  burn() { const f = this.fire, now = Date.now(); if (f.out && now >= f.out) { f.k = .06; f.at = f.out; f.out = 0; } if (!f.out) f.k = Math.min(1, f.k + (now - f.at) / 1000 * (f.k < .5 ? .05 : .025)); f.at = now; }
  embers() { return { k: +this.fire.k.toFixed(3), out: this.fire.out ? Math.max(.1, (this.fire.out - Date.now()) / 1000) : 0 }; }

  // positions go out together, ten times a second at most
  flush() { const wait = this.last + TICK - Date.now(); if (wait > 0) { this.timer ||= setTimeout(() => { this.timer = 0; this.flush(); }, wait); return; } this.last = Date.now(); const l = [...this.dirty].map(id => this.gulls.get(id)).filter(Boolean); this.dirty.clear(); if (this.gulls.size < 2 || !l.length) return; const b = this.pack(l); for (const g of this.gulls.values()) this.push(g, b); }
  pack(l) { const b = new Uint8Array(1 + l.length * (STATE + 1)); b[0] = 9; l.forEach((g, i) => { b[1 + i * (STATE + 1)] = g.id; b.set(g.state, 2 + i * (STATE + 1)); }); return b; }
  push(g, b) { try { g.ws.send(b); } catch { this.leave(g); } }
  relay(b, not) { for (const g of this.gulls.values()) if (g.id !== not) this.push(g, b); }
  tell(g, m) { this.push(g, JSON.stringify(m)); }
  all(m, not) { const s = JSON.stringify(m); for (const g of [...this.gulls.values()]) if (g.id !== not) this.push(g, s); }
}
