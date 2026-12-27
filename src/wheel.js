// One round button for the whole game on a phone. Touch it: esquiva. Slide the finger: a golpe, a different one for each of the eight directions.
// The names around it are buttons too: touch one and that golpe comes out at once.
// Lie low and slide without lifting: esquiva first, then the answer.
import { G, press, stick, canJump } from './engine.js';
import { put } from './lang.js';
// clockwise, from the top. server/pad.js has the same order
export const WHEEL = ['ponteira', 'queixada', 'armada', 'chapa', 'rasteira', 'bencao', 'frente', 'meialua'], ARROWS = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'].map(a => a + '\uFE0E');
const NAMES = ['Ponteira', 'Queixada', 'Armada', 'Gancho', 'Rasteira', 'Bênção', 'Frente', 'Meia-lua'], KEYS = { J: 0, K: 1, L: 2, U: 3, H: 4, O: 5, I: 6, F: 7 };
// what a key is called on a phone: the direction to slide
export const onPhone = k => !/\b(touch|joy)\b/.test(document.body.className) ? k : k === 'C' ? 'Touch' : k === 'Space' ? 'Jump' : k in KEYS ? ARROWS[KEYS[k]] : k;
const HOLD = 130, FIRE = 24, KNOWN = 14, $ = s => document.querySelector(s);
export function initWheel(save, keep) {
  const el = $('#wheel'), knob = el.querySelector('i'), trio = $('#trio'), L = NAMES.map((n, i) => { const b = document.createElement('b'), a = i * Math.PI / 4; b.textContent = n; b.style.setProperty('--x', Math.sin(a).toFixed(3)); b.style.setProperty('--y', (-Math.cos(a)).toFixed(3)); el.append(b); return b; });
  let id = null, x0 = 0, y0 = 0, ready = 0, low = 0, timer = 0, named = 0;
  const go = (n, i = -1) => { press(n); navigator.vibrate?.(i < 0 ? 8 : 14); const e = i < 0 ? knob : L[i]; e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); if (i >= 0 && !named && (save.slid = (save.slid || 0) + 1) <= KNOWN) { keep(); known(); } };
  const known = () => el.classList.toggle('new', !(save.slid >= KNOWN)), duck = () => { clearTimeout(timer); if (!low) { low = 1; go('esquiva'); } }, aim = i => L.forEach((b, k) => b.classList.toggle('on', k === i));
  const move = e => { const dx = e.clientX - x0, dy = e.clientY - y0, d = Math.hypot(dx, dy), q = Math.min(1, 34 / (d || 1)), i = d > 11 ? (Math.round(Math.atan2(dx, -dy) / (Math.PI / 4)) + 8) % 8 : -1; knob.style.transform = `translate(${dx * q}px,${dy * q}px)`; aim(i); if (d > 11) clearTimeout(timer); if (named) return -1; if (ready && d > FIRE) { ready = 0; low = 1; go(WHEEL[i], i); } else if (!ready && d < 13) ready = 1; return i; };
  // the finger is gone. A phone does not always say so (somebody starts to talk and the button disappears under the finger), so a new touch always wins, and so does a conversation
  const drop = () => { clearTimeout(timer); id = null; ready = named = 0; knob.style.transform = ''; aim(-1); el.classList.remove('held'); };
  el.addEventListener('pointerdown', e => { e.preventDefault(); drop(); id = e.pointerId; try { el.setPointerCapture(id); } catch { /* the finger is gone already */ } x0 = e.clientX; y0 = e.clientY; ready = 1; low = 0; el.classList.add('held'); const i = L.indexOf(e.target.closest('b')); if (i >= 0) { named = 1; ready = 0; aim(i); go(WHEEL[i], i); return; } timer = setTimeout(duck, HOLD); });
  el.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
  // a very quick slide can end before it was far enough: it still counts
  const end = (e, off) => { if (e.pointerId !== id) return; const i = move(e); if (!off && ready && !low) i < 0 ? duck() : go(WHEEL[i], i); drop(); }; addEventListener('pointerup', e => end(e)); addEventListener('pointercancel', e => end(e, 1));
  trio.addEventListener('pointerdown', e => { const b = e.target.closest('button'); if (b) { e.preventDefault(); press(b.dataset.m); } });
  // the small button beside it is only there while a jump is possible
  const hop = $('#jump'); hop.addEventListener('pointerdown', e => { e.preventDefault(); press('jump'); navigator.vibrate?.(8); });
  // G.pads = [[golpe, name]...]: up to three plain buttons instead of the wheel, for an instrument or for furniture in the hands
  let was = '', pads = null; known(); setInterval(() => { if (id !== null && G.mode !== 'play') drop(); el.classList.toggle('fight', !!(G.combat || G.lockTo)); hop.classList.toggle('off', !canJump()); const A = G.allowed, some = A && A.length ? A : null, s = [G.axe >= 100 || G.freeAxe ? 1 : 0, Math.round(G.axe / 4), some, G.lang].join(); if (s !== was) { was = s; el.style.setProperty('--axe', G.freeAxe ? 1 : G.axe / 100); el.classList.toggle('full', G.axe >= 100 || !!G.freeAxe); L.forEach((b, i) => b.classList.toggle('want', !!some && some.includes(WHEEL[i]))); }
    if (pads !== G.pads) { pads = G.pads; el.hidden = !!pads; trio.hidden = !pads; trio.innerHTML = ''; for (const [m, t] of pads || []) { const b = document.createElement('button'); b.dataset.m = m; put(b, t); trio.append(b); } } }, 120);
}
// the left thumb: wherever it lands, the circle comes to it
export function initStick(view) {
  const pad = $('#pad'), knob = pad.firstElementChild; let pid = null, cx = 0, cy = 0, R = 62;
  const mv = e => { const x = (e.clientX - cx) / R, y = (e.clientY - cy) / R, l = Math.max(1, Math.hypot(x, y)); stick.far = l > (stick.far ? 1.2 : 1.4); pad.classList.toggle('far', stick.far); stick.x = x / l; stick.y = -y / l; knob.style.transform = `translate(${x / l * 40}px,${y / l * 40}px)`; };
  const down = (e, el) => { if (pid !== null && !e.isPrimary) return; /* the first finger on the glass: the old one is gone, whatever the phone said */ pid = e.pointerId; try { el.setPointerCapture(pid); } catch { /* gone */ } pad.style.translate = ''; const r = pad.getBoundingClientRect(), hx = r.left + r.width / 2, hy = r.top + r.height / 2; R = r.width / 2; cx = Math.max(R + 6, e.clientX); cy = Math.min(innerHeight - R - 6, e.clientY); pad.style.translate = `${cx - hx}px ${cy - hy}px`; pad.classList.add('held'); mv(e); };
  const up = e => { if (e.pointerId === pid) let_(); }, let_ = () => { pid = null; stick.x = stick.y = 0; stick.far = false; pad.classList.remove('far', 'held'); pad.style.translate = ''; knob.style.transform = ''; };
  for (const el of [pad, view]) { el.addEventListener('pointermove', e => e.pointerId === pid && mv(e)); }  addEventListener('pointerup', up); addEventListener('pointercancel', up); setInterval(() => { if (pid !== null && G.mode !== 'play') let_(); }, 120); pad.addEventListener('pointerdown', e => down(e, pad)); return e => down(e, view);
}
