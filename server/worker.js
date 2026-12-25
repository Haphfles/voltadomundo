// The online game on Cloudflare. One Durable Object for each quilombo, one for the map. They sleep when nobody sends anything.
import { DurableObject } from 'cloudflare:workers'; import { Room, Atlas } from './core.js';
const store = s => ({ get: k => s.get(k), put: (k, v) => s.put(k, v) }), CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type', 'access-control-allow-methods': 'GET,POST', 'cache-control': 'no-store' }, json = o => new Response(JSON.stringify(o), { headers: { ...CORS, 'content-type': 'application/json' } });
export class Quilombo extends DurableObject {
  constructor(ctx, env) { super(ctx, env); ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('p', 'P')); this.map = new Map(); this.room = new Room(store(ctx.storage), () => ctx.getWebSockets().map(w => this.conn(w)), i => { const id = this.id_ || this.room.people()[0]?.town; if (id) ctx.waitUntil(env.MAPA.get(env.MAPA.idFromName('mapa')).report(id, i)); }); }
  // what a person is doing is kept with the connection, so it survives the sleep
  conn(w) { let c = this.map.get(w); if (!c) { let st = w.deserializeAttachment(); c = { town: st?.town, send: s => w.send(s), close: () => { try { w.close(1000); } catch {} }, get st() { return st; }, set st(v) { st = v && { ...v, town: c.town }; try { w.serializeAttachment(st); } catch {} } }; this.map.set(w, c); } return c; }
  async fetch(q) { const town = new URL(q.url).pathname.slice(3); this.id_ = town; const [a, b] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(b); const c = this.conn(b); c.town = town; await this.room.open(c); return new Response(null, { status: 101, webSocket: a }); }
  async webSocketMessage(w, m) { const c = this.conn(w); this.id_ ||= c.town; await this.room.message(c, m); }
  async webSocketClose(w) { const c = this.conn(w); this.id_ ||= c.town; await this.room.load(); this.room.leave(c); this.map.delete(w); try { w.close(1000); } catch {} }
  webSocketError(w) { return this.webSocketClose(w); }
}
export class Mapa extends DurableObject { constructor(ctx, env) { super(ctx, env); this.a = new Atlas(store(ctx.storage)); } list() { return this.a.list(); } has(id) { return this.a.has(id); } report(id, i) { return this.a.report(id, i); } found(k, a, b) { return this.a.found(k, a, b); } }
export default { async fetch(q, env) { const u = new URL(q.url), mapa = env.MAPA.get(env.MAPA.idFromName('mapa')); if (q.method === 'OPTIONS') return new Response(null, { headers: CORS }); if (u.pathname === '/map') return json(await mapa.list());
  if (u.pathname === '/found' && q.method === 'POST') { try { const t = await q.text(); if (t.length > 500) throw 0; const m = JSON.parse(t); return json(await mapa.found(m.key, m.a, m.b)); } catch { return json({ why: 'bad' }); } }
  if (u.pathname.startsWith('/q/') && q.headers.get('upgrade') === 'websocket') { const id = u.pathname.slice(3); if (!await mapa.has(id)) return new Response('no such quilombo', { status: 404 }); return env.QUILOMBO.get(env.QUILOMBO.idFromName(id)).fetch(q); } return new Response('Volta do Mundo', { headers: CORS }); } };
