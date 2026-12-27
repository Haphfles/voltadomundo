// Friends, and the one person you have tagged. The list is kept on the server (Atlas.social in core.js); the tag stays on this device.
import { SERVER } from './server.js';
const HOST = window.VOLTA_SERVER || SERVER;
// ok: the server knows friends. me: what it remembers about this player. F: friends, with the place they are in (at). A: people who ask
export const pals = { ok: 0, id: '', me: null, own: null, F: [], A: [], at: 0 };
export async function ties(M, what, id) { const c = new AbortController(), t = setTimeout(() => c.abort(), 9000); try { const r = await (await fetch(HOST + '/me', { method: 'POST', signal: c.signal, body: JSON.stringify({ key: M.key, do: what, id }) })).json(); if (!Array.isArray(r.F)) return null; Object.assign(pals, { ok: 1, own: null }, r, { at: Date.now() }); if (r.me) M.rk = r.me.rk; return r; } catch { return null; } finally { clearTimeout(t); } }
export const isPal = id => !!id && pals.F.some(q => q.id === id);
// where somebody is, from the map the server sends: the id of the place, or null
export const whereIs = (towns, id) => (towns || []).find(t => t.P?.some(q => q[2] === id))?.id || null;
