// People at work: pickers who go from bush to bush, and carriers with a basket on the head. They run on their own until somebody hushes them.
import * as THREE from 'three';
import { G, Actor } from './engine.js';
// places to stand along one column of coffee. col: which column, side: 1 = to its left (+x), -1 = to its right
export function lane(w, col, side, z0, z1) { const x = 16 + col * 3.3, up = z1 > z0 ? 1 : -1; return w.rows.filter(r => Math.abs(r[0] - x) < .6 && (r[1] - z0) * up > -.6 && (z1 - r[1]) * up > -.6).sort((a, b) => (a[1] - b[1]) * up).map(r => ({ x: r[0] + side * 1.0, z: r[1], yaw: -side * Math.PI / 2 })); }
export function harvest(a, L, big) { let i = 0, dir = 1, st = 'pick', t = Math.random() * 6, load = Math.random() * 40 | 0, busy = 0; const fill = () => { if (a.p.cesto) a.p.cesto.fill.count = Math.min(70, load); }; fill(); a.walkSp = .85 + Math.random() * .25;
  const go = (q, dt, then) => { const dx = q.x - a.x, dz = q.z - a.z, d = Math.hypot(dx, dz); if (d < .14 || (busy += dt) > 9) { busy = 0; then(); return; } a.walk(dt, dx, dz, a.walkSp, 'walk'); };
  a.brain = dt => { if (a.hush || a.state !== 'free') return; const q = L[i]; if (st === 'pick') { if (a.name !== 'pick') a.loop('pick', .4, Math.random()); a.yaw += Math.atan2(Math.sin(q.yaw - a.yaw), Math.cos(q.yaw - a.yaw)) * (1 - Math.exp(-6 * dt)); t += dt; if (t > 1.9) { t = 0; load += 7; fill(); if (Math.random() < .3 || load % 21 === 0) { if (load > 62) st = 'full'; else { if (i + dir < 0 || i + dir >= L.length) dir = -dir; i = Math.max(0, Math.min(L.length - 1, i + dir)); st = 'go'; } } } }
    else if (st === 'go') go(q, dt, () => { st = 'pick'; t = 0; });
    else if (st === 'full') go(big, dt, () => { st = 'pour'; a.yaw = Math.atan2(big.x - a.x, big.z - a.z); a.face({ x: big.x, z: big.z + (big.z > 9 ? -.62 : .62) }); a.once('pour', { fade: .3, then: () => { load = 0; fill(); if (big.fill) big.fill.count = big.fill.count >= 14 ? 3 : big.fill.count + 3; i = 0; dir = 1; st = 'go'; } }); }); };
  a.brain.keep = 1; return a; }
// back and forth with a full basket, home with an empty one under the arm
export function porter(w, who, pts, colour, at = 0) { const a = new Actor(who, pts[0][0], pts[0][1], { extra: 1, anim: 'carry' }), g = new THREE.Group(), b = w.basket(g, 0, 0, 0, .3, colour), v = new THREE.Vector3(); a.root.add(g); w.ticks.push(() => { a.p.B.Head.getWorldPosition(v); a.root.worldToLocal(v); g.position.set(v.x, v.y + .24, v.z); });
  if (at) { a.x += (pts[1][0] - pts[0][0]) * at; a.z += (pts[1][1] - pts[0][1]) * at; } (async () => { for (;;) { for (const q of pts.slice(1)) await a.goTo(...q, { sp: 1.45, anim: 'carry', end: 'carryidle' }); if (b.fill) b.fill.count = 0; for (const q of [...pts].reverse().slice(1)) await a.goTo(...q, { sp: 1.6, anim: 'carry', end: 'carryidle' }); if (b.fill) b.fill.count = 14; if (a.gone) return; } })(); return a; }
// a basket on the back, for what has just been picked. Gives back the way to take it off
export function onBack(w, a, colour, r = .2) { const g = new THREE.Group(), v = new THREE.Vector3(); w.basket(g, 0, 0, 0, r, colour); a.root.add(g); let on = 1; w.ticks.push(() => { if (!on) return; (a.p.B.Spine2 || a.p.B.Spine1).getWorldPosition(v); a.root.worldToLocal(v); g.position.set(v.x, v.y - .25, v.z - .26); }); return () => { on = 0; g.removeFromParent(); }; }
void G;
