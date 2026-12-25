// The lock on his wrists: the player spins the pin. Circles with the mouse or a finger, the round pad, or W D S A in turn.
// Slow is quiet. Fast makes noise and the guard turns. Turning while he looks makes the pin slip back.
import { stick, keys } from './engine.js';
const TAU = Math.PI * 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const WARDS = 3, TURNS = 2.4;                                            // three teeth, turns for each
export function spinner() {
  const cv = document.createElement('canvas'), N = 420; cv.id = 'spin'; cv.width = cv.height = N; document.body.append(cv); document.body.classList.add('spinning'); const g = cv.getContext('2d');
  let add = 0, lp = null, ls = null, gap = 0; const at = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; return Math.hypot(x, y) < 16 ? null : Math.atan2(x, -y); };
  const take = d => { if (Math.abs(d) < 2.3) add += d; }, down = e => { lp = e.target.closest?.('#pad') ? null : at(e); }, move = e => { if (e.pointerType === 'touch' && lp === null || e.target.closest?.('#pad')) return; const a = at(e); if (a !== null && lp !== null) take(wrap(a - lp)); lp = a; }, up = e => { if (e.pointerType === 'touch') lp = null; };
  addEventListener('pointerdown', down, true); addEventListener('pointermove', move, true); addEventListener('pointerup', up, true); addEventListener('pointercancel', up, true);
  const Z = { angle: 0, w: 0,
    // how far he turned since the last frame (clockwise only), and the speed in turns a second
    read(dt) { const x = stick.x + (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0), y = stick.y + (keys.KeyW || keys.ArrowUp ? 1 : 0) - (keys.KeyS || keys.ArrowDown ? 1 : 0); if (Math.hypot(x, y) > .4) { const a = Math.atan2(x, y); if (ls !== null) take(wrap(a - ls)); ls = a; gap = 0; } else if ((gap += dt) > .5) ls = null;
      const max = 3.2 * TAU * dt, d = Math.max(0, Math.min(max, add)); add = Math.max(0, add - d); if (add > 3) add = 3; Z.angle += d; Z.w += (d / TAU / Math.max(dt, .001) - Z.w) * (1 - Math.exp(-9 * dt)); return d / TAU; },
    clear() { add = 0; },
    draw({ ward, prog, noise, eye, slip, t }) { const c = N / 2, hot = eye > .75, paper = '#efe3c8', gold = '#f0b84a', red = '#e0482a'; g.clearRect(0, 0, N, N); g.save(); g.translate(c + (slip ? Math.sin(t * 70) * 6 * slip : 0), c); const disc = (r, f) => { g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); }, arc = (r, a, b, w, s) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, a - Math.PI / 2, b - Math.PI / 2); g.stroke(); };
      disc(196, 'rgba(14,9,7,.80)'); g.lineCap = 'butt';
      for (let i = 0; i < WARDS; i++) { const a = i / WARDS * TAU + .06, l = TAU / WARDS - .12, k = i < ward ? 1 : i === ward ? prog / TURNS : 0; arc(170, a, a + l, 18, 'rgba(239,227,200,.16)'); if (k > .004) arc(170, a, a + l * k, 18, i < ward ? paper : gold); }
      arc(150, 0, TAU, 5, 'rgba(239,227,200,.10)'); if (noise > .02) arc(150, 0, TAU * Math.min(1, noise), 5, red);                  // the noise he makes
      disc(128, hot ? '#4a1a10' : '#3a322c'); disc(112, hot ? '#5a2114' : '#4d443b'); for (let i = 0; i < 12; i++) { g.save(); g.rotate(i / 12 * TAU); g.fillStyle = 'rgba(14,9,7,.45)'; g.fillRect(-2, -112, 4, 12); g.restore(); }
      // the pin, bent like a crank
      g.save(); g.rotate(Z.angle); g.fillStyle = '#120c09'; g.beginPath(); g.arc(0, 0, 25, 0, TAU); g.fill(); g.fillStyle = hot ? '#d9a58e' : paper; g.beginPath(); g.roundRect(-8, -92, 16, 100, 8); g.fill(); g.beginPath(); g.arc(0, -88, 17, 0, TAU); g.fill(); g.fillStyle = 'rgba(14,9,7,.35)'; g.fillRect(2, -72, 5, 72); g.restore();
      // which way round, until he has it
      if (ward === 0 && prog < 1 && !hot) { const s = t * 3 % TAU; g.globalAlpha = .9; arc(64, s, s + 1.5, 6, gold); g.save(); g.rotate(s + 1.5); g.fillStyle = gold; g.beginPath(); g.moveTo(-1, -78); g.lineTo(18, -64); g.lineTo(-1, -50); g.fill(); g.restore(); g.globalAlpha = 1; }
      g.restore();
      // the guard's eye: shut, opening, open
      g.save(); g.translate(c, 40); g.fillStyle = hot ? red : '#120c09'; g.beginPath(); g.arc(0, 0, 36, 0, TAU); g.fill(); g.strokeStyle = paper; g.lineWidth = 5; g.lineCap = 'round'; const o = 15 * eye; g.beginPath(); g.moveTo(-22, 0); g.quadraticCurveTo(0, -o * 1.6, 22, 0); g.quadraticCurveTo(0, o * 1.6, -22, 0); g.stroke(); if (eye > .3) { g.fillStyle = paper; g.beginPath(); g.arc(0, 0, 7.5 * eye, 0, TAU); g.fill(); } g.restore(); },
    end() { removeEventListener('pointerdown', down, true); removeEventListener('pointermove', move, true); removeEventListener('pointerup', up, true); removeEventListener('pointercancel', up, true); cv.remove(); document.body.classList.remove('spinning'); } };
  return Z; }
