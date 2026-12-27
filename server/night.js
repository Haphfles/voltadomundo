// A night out together: up to four people of the same quilombo set people free. One calls, the others say yes, then they leave at the same time.
// The night itself is played on their pages (src/together.js). The server only says who is there, passes on what they do, and writes down how it ended.
// r.N: { id, w: 'farm' or 'city', h: how many nights the caller has had, M: [{ id, who, name }] (the first one leads), st: 0 gathering 1 out, t }. r.Q: news for those who come back
import { march, freed, ROADFOOD } from './allies.js';
export const PARTY = 4, WAITING = 300000, NIGHT = 1800000, TIRED = 600000, WORDS = new Set(['ready', 'all', 'own', 'hit', 'down', 'act', 'note', 'alarm', 'men', 'open', 'fell', 'up', 'in', 'out', 'hurt', 'end']);
const num = (v, a, b) => { v = +v; return v >= a && v <= b ? v : v > b ? b : a; };
const list = N => N ? { w: N.w, M: N.M.map(q => [q.id, q.name]), most: PARTY } : null;
export const call = r => r.N && !r.N.st ? list(r.N) : null;
// those who are out together with this person
export const mates = (r, c) => r.every().filter(p => p !== c && p.st.nt && p.st.nt === c.st.nt);
const pass = (r, c, m) => { const s = JSON.stringify({ ...m, id: c.st.id }); for (const p of mates(r, c)) try { p.send(s); } catch {} };
export async function save(r) { await r.store.put('night', r.N); }
export const stale = (N, now) => !N || now - N.t > (N.st ? NIGHT : WAITING);
const tell = r => { for (const p of r.people()) if (!r.guest(p)) r.one(p, { t: 'nw', N: call(r) }); };
const danger = r => r.R || r.v.ra;
export async function gather(r, m, c) { const st = c.st, now = r.now(), no = why => r.one(c, { t: 'no', why }); if (r.N && stale(r.N, now)) { r.N = null; await save(r); tell(r); } const N = r.N, in_ = N?.M.some(q => q.id === st.id); if (r.guest(c)) return no('guest');
  if (m.t === 'nc') { if (N) return N.st ? no('out') : no('call'); if (!['farm', 'city'].includes(m.w)) return; if (danger(r)) return no('raid'); if (now - (st.me.fd || 0) < TIRED) return no('tired'); if (r.v.s.food < ROADFOOD) return no('food'); r.N = { id: now, w: m.w, h: num(m.h, 0, 99) | 0, M: [{ id: st.id, who: st.who, name: st.name }], st: 0, t: now }; }
  else if (!N || N.st) return r.one(c, { t: 'nw', N: null });
  else if (m.t === 'nj') { if (in_) return; if (N.M.length >= PARTY) return no('party'); N.M.push({ id: st.id, who: st.who, name: st.name }); }
  else if (m.t === 'nx') { if (!in_) return; if (N.M[0].id === st.id) r.N = null; else N.M = N.M.filter(q => q.id !== st.id); }
  else if (m.t === 'ng') { if (N.M[0].id !== st.id) return; if (danger(r)) return no('raid'); if (r.v.s.food < ROADFOOD) return no('food'); return leave_(r, c, now); }
  await save(r); tell(r); }
async function leave_(r, c, now) { const N = r.N, v = r.v, P = N.M.map(q => r.people().find(p => p.st.id === q.id)).filter(Boolean); N.M = N.M.filter(q => P.some(p => p.st.id === q.id)); v.ms = undefined; march(v); N.st = 1; N.t = now; const L = P.map(p => r.pub(p)); r.set(c, { me: { ...c.st.me, fd: now } });
  for (const p of P) { r.set(p, { nt: N.id, seat: 0, q: 0, s: 0 }); r.one(p, { t: 'ngo', w: N.w, h: N.h, M: L }); } await save(r); for (const p of P) r.all({ t: 'leave', id: p.st.id }); tell(r); r.settle(1); await r.store.put('v', v); r.all({ t: 'v', v, news: { k: 'march', by: N.M.map(q => q.name).join(', '), id: 0 } }); await r.keep(c); }
// what they do out there. Only numbers and known words are passed on
export async function out(r, m, c) { const st = c.st, now = r.now(), nums = (L, n) => (Array.isArray(L) ? L : []).slice(0, n).map(v => Math.round(num(v, -99999, 99999)));
  if (m.t === 'np') { st.x = num(m.x, -95, 95); st.z = num(m.z, -95, 95); st.y = num(m.y, -7, 7); c.st = st; const L = (Array.isArray(m.L) ? m.L : []).slice(0, 14).map(q => nums(q, 6)); return pass(r, c, { t: 'np', x: st.x, z: st.z, y: st.y, L }); }
  if (m.t === 'ne') { if (WORDS.has(m.k)) pass(r, c, { t: 'ne', k: m.k, a: nums(m.a, 24) }); return; }
  if (m.t === 'k') { if (r.KICKS.has(m.n)) pass(r, c, { t: 'k', n: m.n, x: num(m.x, -95, 95), z: num(m.z, -95, 95), y: num(m.y, -7, 7), r: m.r ? 1 : 0, s: m.s ? 1 : 0, e: num(m.e, 0, 3) | 0 }); return; }
  if (m.t === 'e') return pass(r, c, { t: 'e', i: num(m.i, 0, 7) | 0 });
  if (m.t === 'ear') { r.set(c, { ear: m.on ? 1 : 0 }); return pass(r, c, { t: 'ear', on: c.st.ear }); }
  // how it ended. Said once: by the one who leads, or by the next one when the first has gone silent
  if (m.t === 'nf') { const N = r.N; if (!N || N.id !== st.nt || !N.M.some(q => q.id === st.id) || now - N.t < 15000) return; const n = num(m.n, 0, 6) | 0; r.N = null; await save(r); if (!n) return; const v = r.v, news = { k: 'freed', by: N.M.map(q => q.name).join(', '), id: 0, ...freed(v, n) }; r.Q = { L: N.M.map(q => q.who), news, t: now }; await r.store.put('v', v); r.all({ t: 'v', v, news }); r.count(); } }
// somebody is gone: closed the page, lost the line, or is on the way home
export async function gone(r, st) { const N = r.N; if (st.nt) { const s = JSON.stringify({ t: 'nl', id: st.id }); for (const p of r.every()) if (p.st.nt === st.nt) try { p.send(s); } catch {} } const i = N ? N.M.findIndex(q => q.id === st.id && (!N.st || N.id === st.nt)) : -1; if (i < 0) return; if (!N.st && !i || N.M.length === 1) r.N = null; else N.M.splice(i, 1); if (!N.st) tell(r); await save(r); }
// home again: the news they missed on the way
export function back(r, c) { const Q = r.Q; if (!Q || r.now() - Q.t > 180000) { r.Q = null; return; } if (!Q.L.includes(c.st.who)) return; Q.L = Q.L.filter(w => w !== c.st.who); r.one(c, { t: 'v', v: r.v, news: Q.news }); }
