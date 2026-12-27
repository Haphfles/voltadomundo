// The living layer: added on top of whatever clip is playing. Breath, a gaze that lands on people, blinking, speech, old backs.
import * as THREE from 'three';
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), S = Math.sin, v = new THREE.Vector3(), X = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion();
const still = new Set(['idle', 'idle2', 'idle3', 'talk', 'talk2', 'talk3', 'talk4', 'sit', 'walk', 'carry', 'carryidle', 'clap', 'sitclap', 'drum', 'berimbau', 'cheer', 'kneel', 'cuffed', 'cuffwalk']), busy = new Set(['pick', 'gather', 'pound', 'pour', 'rake']);
const LAYER = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head'];
// three.js only writes a bone when its clip moves it, so what we added last frame has to be taken away first (or backs keep folding)
export const unlive = a => { const c = a.live?.clean; if (c) for (const n of LAYER) a.p.B[n].quaternion.copy(c[n]); };
export const STANDING = new Set(['idle', 'idle2', 'idle3', 'talk', 'talk2', 'talk3', 'talk4']);
// people: { actors, player, speaker, listener }
export function live(a, dt, G, near) { const B = a.p.B, L = a.live ||= { s: Math.random() * 100, y: 0, p: 0, blink: 2 + Math.random() * 4, b: 0, j: 0, next: 0, gy: 0, gp: 0 }, t = L.s += dt, free = a.state === 'free' && a.hp > 0, calm = free && still.has(a.name), c = a.p.cast;
  const st = (c.stoop || 0) * (free ? 1 : .3), br = S(t * 1.55 + S(t * .31)) * (a.name === 'run' ? 0 : 1);
  const cl = L.clean ||= Object.fromEntries(LAYER.map(n => [n, new THREE.Quaternion()])); for (const n of LAYER) cl[n].copy(B[n].quaternion);
  B.Spine.rotateX(st * .5); B.Spine1.rotateX(st * .5 + br * .011); B.Spine2.rotateX(st * .35 + br * .014); B.Neck.rotateX(-st * .55 - br * .012); B.Head.rotateX(-st * .55 - (c.kid && calm ? .13 : 0));
  // where to look: whoever speaks, whoever I speak to, something that moves nearby, or nothing much
  let T = null, u = 1; if (calm || free && busy.has(a.name)) { if (G.speaker && G.mode === 'talk' && !busy.has(a.name)) T = a === G.speaker ? G.listener : (a.dist(G.speaker) < 14 ? G.speaker : null); if (!T && a !== G.player && G.player && a.dist(G.player) < (busy.has(a.name) ? 2.6 : 5.5) && S(t * .23) > -.35) { T = G.player; u = .85; } if (!T && a.gaze) T = a.gaze; }
  let ty = 0, tp = 0; if (T && T !== a) { const d = Math.hypot(T.x - a.x, T.z - a.z), y = wrap(Math.atan2(T.x - a.x, T.z - a.z) - a.yaw); if (Math.abs(y) < 2.2) { ty = clamp(y, -1.15, 1.15) * u; tp = clamp(-((T.y + (T.eyes || 1.6)) - (a.y + (a.name === 'sit' || a.name === 'drum' ? 1.1 : 1.6))) / Math.max(1, d), -.4, .4); } if (a.dist && G.speaker) ty += S(t * .9) * .025; }
  else if (calm) { if (t > L.next) { L.next = t + 1.6 + Math.random() * 3.6; L.gy = Math.random() < .35 ? 0 : (Math.random() - .5) * 1.0; L.gp = (Math.random() - .4) * .16; } ty = L.gy * .7; tp = L.gp; }
  L.y = damp(L.y, ty, 6, dt); L.p = damp(L.p, tp, 6, dt); if (Math.abs(L.y) + Math.abs(L.p) > .002) { B.Spine2.rotateY(L.y * .14); B.Neck.rotateY(L.y * .34); B.Head.rotateY(L.y * .5); B.Neck.rotateX(L.p * .35); B.Head.rotateX(L.p * .55); }
  if (!near) return;
  // eyelids: a quick shut, slower open; closed when knocked out
  L.blink -= dt; if (L.blink < 0) { L.blink = Math.random() < .15 ? .22 : 1.8 + Math.random() * 4.2; L.b = 1; } L.b = Math.max(0, L.b - dt * 6.5); const shut = a.state === 'ko' || a.name === 'kneel' || a.name === 'lie' ? 1 : S(Math.min(1, L.b * 1.0) * Math.PI) ** .6, o = a.p.lid; if (shut !== L.o) { L.o = shut; q.setFromAxisAngle(X, o + (.62 - o) * shut); for (const l of a.p.lids) if (l.slide) l.morphTargetInfluences[0] = shut; else l.quaternion.copy(l.q0).multiply(q); }
  // speech
  a.talking = Math.max(0, (a.talking || 0) - dt); const jw = a.talking > 0 ? Math.max(0, S(t * 17) * .5 + S(t * 11.3 + 1) * .4 + S(t * 4.1) * .35) : ['ko', 'hit', 'gut'].includes(a.name) ? .7 : 0; L.j = damp(L.j, Math.min(1, jw), 26, dt); for (const m of a.p.mouth || a.p.jaws) m.morphTargetInfluences[0] = L.j; void v; }
