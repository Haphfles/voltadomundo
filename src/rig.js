// Characters: loads the two bodies, retargets the Mixamo clips, and builds the extra moves with simple IK.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { FILES } from './files.js';
import { drape } from './skirt.js';
import { topology, dress, clothMat, skirtGeo, hat, curlTex, childHead, KID, kidSurf, kidWide } from './wardrobe.js';
import { CAST } from './cast.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const eu = (p = 0, y = 0, r = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(p, y, r, 'YXZ'));
const loader = new GLTFLoader();
const parse = f => new Promise((ok, no) => loader.parse(FILES[f].slice().buffer, '', ok, no));
export const HEIGHT = .925;                     // model units (1.9 tall) -> metres
const FPS = 30, bodies = {}, texes = {};
const short = n => n.replace(/^mixamorig:?/, '');

/* ---------- a body: skeleton + rest data ---------- */
async function loadBody(key) {
  const g = await parse(key + '.glb'), root = new THREE.Group(); root.add(g.scene); g.scene.updateMatrixWorld(true);
  const M = {}; g.scene.traverse(o => { if (o.isSkinnedMesh) M[o.name] = o; }); const mesh = M.skin, B = {}; mesh.skeleton.bones.forEach(b => B[short(b.name)] = b);
  const p = V(), box = new THREE.Box3(), pos = mesh.geometry.attributes.position;
  for (let i = 0; i < pos.count; i += 3) { mesh.getVertexPosition(i, p); mesh.localToWorld(p); box.expandByPoint(p); }
  g.scene.position.y -= box.min.y; g.scene.updateMatrixWorld(true);
  const rest = {}; for (const n in B) rest[n] = { lp: B[n].position.clone(), p: B[n].getWorldPosition(V()), q: B[n].getWorldQuaternion(Q()), l: B[n].quaternion.clone() };
  const names = new Set(mesh.skeleton.bones); let top = B.Hips; while (names.has(top.parent)) top = top.parent;
  const body = { key, root, mesh, skin: mesh, eyes: M.eyes, brows: M.brows, B, rest, clips: {}, armInv: top.parent.matrixWorld.clone().invert(), armQ: top.parent.getWorldQuaternion(Q()).invert() };
  topology(body); const E = M.eyes.geometry.attributes.position, c = V(), q = []; for (let i = 0; i < E.count; i++) { M.eyes.getVertexPosition(i, p); M.eyes.localToWorld(p); if (p.x > 0) { q.push(p.clone()); c.add(p); } } c.multiplyScalar(1 / q.length); const er = Math.max(...q.map(v => v.distanceTo(c))); const bx = new THREE.Box3().setFromPoints(q), r = Math.max(bx.max.x - bx.min.x, bx.max.y - bx.min.y) / 2;
  body.eye = { x: (bx.max.x + bx.min.x) / 2, y: (bx.max.y + bx.min.y) / 2, z: bx.max.z - r, r, geo: new THREE.SphereGeometry(r * 1.07, 14, 8, 0, 7, 0, Math.PI / 2) }; void er; bodies[key] = body; return body;
}
const legLen = r => r.LeftUpLeg.p.distanceTo(r.LeftLeg.p) + r.LeftLeg.p.distanceTo(r.LeftFoot.p);

/* ---------- Mixamo clips ---------- */
// from / to: trimmed part of the clip in seconds. speed: playback. keep: 'sway' keeps the hips path, 'root' keeps real travel
const MIX = {
  ...Object.fromEntries(['idle', 'idle2', 'idle3', 'talk', 'talk2', 'talk3', 'talk4', 'run', 'pick', 'clap'].map(n => [n, { keep: 'sway', loop: 1 }])),      // everyday moves: used if a file with that name is in mixamo/
  talk4: { keep: 'sway', loop: 1, from: 8.6, to: 16.2, blend: .5 }, gather: { keep: 'sway', loop: 1, from: .7, to: 5.3, blend: .4 }, wary: { keep: 'sway', loop: 1 }, guard: { as: 'fists', keep: 'sway', loop: 1 }, run: { keep: 'line', loop: 1 }, clap_seated: { as: 'sitclap', keep: 'sway', loop: 1 },
  bencao: { from: .12, to: 1.22, speed: 1.4 }, trip: { from: .55, to: 2.05, speed: 1.5, keep: 'root' }, armada_esquiva: { from: .55, to: 3.35, speed: 1.75 },
  // three ways to duck: down in a fifth of a second, up again in three quarters
  esquiva: { from: .35, to: 1.8, speed: 2, contact: .45 }, esquiva2: { from: .6, to: 2.3, speed: 2.2, contact: .45 }, esquiva3: { from: .15, to: 1.3, speed: 1.6, contact: .45 }, role: { from: .3, to: 1.95, speed: 1.8, keep: 'root' }, esquiva_flip: { as: 'flip', from: 1.6, to: 3.95, speed: 2, keep: 'root' },
  ginga: { keep: 'sway', loop: 1 }, walking: { as: 'walk', loop: 1 },
  armada: { from: .42, speed: 1.55 }, queixada: { from: 1.05, speed: 1.6 }, ponteira: { from: .1, speed: 1.45 },
  chapa: { from: .15, to: 1.32, speed: 1.4, contact: .36 }, frente: { from: .3, to: 2.05, speed: 1.55, contact: .38 },
  rasteira: { from: .3, to: 2.1, speed: 1.65, contact: .39 }, meialua: { from: 13.2, to: 14.85, speed: 1.4, contact: .52 },
  meialua_au: { from: 1.05, to: 4.75, speed: 1.75, contact: .31, again: .69 }, backflip: { from: .8, to: 2.3, speed: 1.5, keep: 'root' },
  jump: { as: 'leap', from: .02, to: .76, speed: 1.2, keep: 'line', contact: .76 }, jumping: { as: 'jump', from: .16, to: 1.62, speed: 1.6, keep: 'sway', contact: .64 },      // contact: the feet are back on the ground
  au: { from: .28, to: 2.55, speed: 1.85, keep: 'root' }, knocked_out: { as: 'ko', from: 1.05, to: 2.9, speed: 1.25, keep: 'root' },
};
async function loadClip(file, list) {
  const key = file.slice(5, -4), o = MIX[key] || {}, g = await parse(file), sc = g.scene, an = g.animations[0]; if (!an) return;
  const by = {}; sc.traverse(b => by[short(b.name)] = b); sc.updateMatrixWorld(true);
  const wr = n => ({ p: by[n].getWorldPosition(V()) });
  const L = legLen({ LeftUpLeg: wr('LeftUpLeg'), LeftLeg: wr('LeftLeg'), LeftFoot: wr('LeftFoot') });
  const mx = new THREE.AnimationMixer(sc); mx.clipAction(an).play();
  const t0 = o.from || 0, t1 = Math.min(o.to || 99, an.duration), n = Math.max(2, Math.round((t1 - t0) * FPS)), fr = [];
  const names = Object.keys(bodies.man.B).filter(b => by[b]);
  for (let i = 0; i <= n; i++) {
    mx.setTime(Math.min(t0 + (t1 - t0) * i / n, an.duration - 1e-4)); sc.updateMatrixWorld(true);
    const f = { hp: by.Hips.getWorldPosition(V()), hq: by.Hips.getWorldQuaternion(Q()), q: {} };
    for (const b of names) if (b !== 'Hips') f.q[b] = by[b].quaternion.clone(); fr.push(f);
  }
  // a loop cut out of a longer clip: its last moments melt into its first
  if (o.blend) { const m = Math.round(o.blend * FPS), a = fr[0]; for (let i = 0; i <= m; i++) { const f = fr[n - m + i], e = i / m, w = e * e * (3 - 2 * e); f.hp.lerp(a.hp, w); f.hq.slerp(a.hq, w); for (const b in f.q) f.q[b].slerp(a.q[b], w); } }
  for (const k in bodies) {
    const bd = bodies[k], s = legLen(bd.rest) / L;
    const frames = fr.map(f => ({ hp: f.hp.clone().multiplyScalar(s), hq: f.hq, q: f.q }));
    list.push(finish(bd, o.as || key, frames, { ...o, dur: (t1 - t0) }));
  }
}
/* apply frames to the body, put the feet on the floor, separate travel from movement, make a THREE clip */
function finish(bd, name, frames, o) {
  const { B } = bd, order = Object.keys(B); let low = 1e9, set = null; const foot = [];
  for (const f of frames) {
    setHips(bd, f.hp, f.hq); for (const b in f.q) B[b].quaternion.copy(f.q[b]); bd.root.updateMatrixWorld(true);
    const y = b => B[b].getWorldPosition(V());
    const l = y('LeftToeBase'), r = y('RightToeBase'); low = Math.min(low, l.y, r.y); foot.push(Math.max(l.y, r.y)); set ||= [l.x - f.hp.x, l.z - f.hp.z, r.x - f.hp.x, r.z - f.hp.z];
  }
  const dy = o.abs ? 0 : bd.rest.LeftToeBase.p.y - low, n = frames.length - 1;
  const p0 = frames[0].hp.clone(), p1 = frames[n].hp.clone(), mean = V(); frames.forEach(f => mean.addScaledVector(f.hp, 1 / (n + 1)));
  const travel = [], times = [], hp = [], tr = {}; for (const b of order) tr[b] = [];
  frames.forEach((f, i) => {
    const h = f.hp.clone(), k = i / n; h.y += dy; let t = V();
    if (o.abs) t = V();
    else if (o.keep === 'sway') { h.x -= mean.x; h.z -= mean.z; }
    else if (o.keep === 'line') { h.x -= p0.x + (p1.x - p0.x) * k; h.z -= p0.z + (p1.z - p0.z) * k; }
    else if (o.keep === 'root') { t.set(h.x - p0.x, 0, h.z - p0.z); h.x = h.z = 0; }
    else { const e = k * k * (3 - 2 * k); t.set((p1.x - p0.x) * e, 0, (p1.z - p0.z) * e); h.x -= p0.x + t.x; h.z -= p0.z + t.z; }
    travel.push(t); times.push(i / n * o.dur);
    setHips(bd, h, f.hq); B.Hips.position.toArray(hp, i * 3); B.Hips.quaternion.toArray(tr.Hips, i * 4);
    for (const b of order) if (b !== 'Hips') (f.q[b] || bd.rest[b].l).toArray(tr[b], i * 4);
  });
  const T = [new THREE.VectorKeyframeTrack(B.Hips.name + '.position', times, hp)];
  for (const b of order) T.push(new THREE.QuaternionKeyframeTrack(B[b].name + '.quaternion', times, tr[b]));
  const c = new THREE.AnimationClip(name, o.dur, T);
  c.meta = { set, again: o.again, speed: o.speed || 1, loop: !!o.loop, travel, contact: o.contact ?? foot.indexOf(Math.max(...foot)) / n, peak: Math.max(...foot) };
  bd.clips[name] = c; return c;
}
/* ---------- the same move on the other side ---------- */
// meta.set: where the two feet are when it begins (left x, z, right x, z, seen from the hips). The mirrored one is made the first time somebody needs it, and is called name~
const other = n => n.startsWith('Left') ? 'Right' + n.slice(4) : n.startsWith('Right') ? 'Left' + n.slice(5) : n;
export function mirrored(clips, name) { const id = name + '~'; if (clips[id]) return id; const bd = Object.values(bodies).find(b => b.clips === clips), src = clips[name], { B, rest } = bd, order = Object.keys(B), T = {}, up = bd.armInv.clone().invert(), upQ = bd.armQ.clone().invert(); for (const t of src.tracks) T[t.name] = t; const at = b => T[B[b].name + '.quaternion'].values, hp = T[B.Hips.name + '.position'], n = hp.times.length, P = new Float32Array(n * 3), O = {}, W = {}, X = {}, inv = {}, v = V(); for (const b of order) { O[b] = new Float32Array(n * 4); W[b] = Q(); X[b] = Q(); inv[b] = rest[b].q.clone().invert(); } const par = {}; for (const b of order) par[b] = b === 'Hips' ? null : short(B[b].parent.name);
  for (let i = 0; i < n; i++) { v.fromArray(hp.values, i * 3).applyMatrix4(up); v.x *= -1; v.applyMatrix4(bd.armInv).toArray(P, i * 3); for (const b of order) { W[b].fromArray(at(b), i * 4).premultiply(par[b] ? W[par[b]] : upQ); const m = X[other(b)].copy(W[b]).multiply(inv[b]); m.set(m.x, -m.y, -m.z, m.w).multiply(rest[other(b)].q); } for (const b of order) (par[b] ? Q().copy(X[par[b]]).invert() : bd.armQ.clone()).multiply(X[b]).normalize().toArray(O[b], i * 4); }
  const c = new THREE.AnimationClip(id, src.duration, [new THREE.VectorKeyframeTrack(hp.name, hp.times, P), ...order.map(b => new THREE.QuaternionKeyframeTrack(B[b].name + '.quaternion', hp.times, O[b]))]), s = src.meta.set; c.meta = { ...src.meta, set: [-s[2], s[3], -s[0], s[1]], travel: src.meta.travel.map(t => V(-t.x, t.y, t.z)) }; clips[id] = c; return id; }
// a move cut out of another one: path(u) says which moment of it (0 to 1) is shown at the moment u of the new one
function cut(name, from, dur, path, o = {}) { for (const k in bodies) { const c = bodies[k].clips, s = c[from], n = s.tracks[0].times.length - 1, N = Math.round(dur * FPS), times = Array.from({ length: N + 1 }, (_, i) => i / N * dur), tracks = s.tracks.map(t => { const w = t.getValueSize(), out = []; for (let i = 0; i <= N; i++) { const f = path(i / N) * n, a = Math.min(n, f | 0), b = Math.min(n, a + 1), e = f - a; if (w === 4) out.push(...Q().fromArray(t.values, a * 4).slerp(Q().fromArray(t.values, b * 4), e).toArray()); else for (let j = 0; j < w; j++) out.push(t.values[a * w + j] * (1 - e) + t.values[b * w + j] * e); } return new t.constructor(t.name, times, out); }), q = new THREE.AnimationClip(name, dur, tracks); q.meta = { ...s.meta, speed: 1, contact: .45, travel: times.map(() => V()), ...o }; c[name] = q; } }
function setHips(bd, p, q) { bd.B.Hips.position.copy(p).applyMatrix4(bd.armInv); bd.B.Hips.quaternion.copy(bd.armQ).multiply(q); }

/* ---------- hand-made moves ---------- */
// Everything is in body space: x = the character's left, y = up, z = forward, model units. Hands follow the chest unless LHw/RHw (world) is given.
const STAND = { hip: [0, .97, 0], hr: [0, 0, 0], sp: [.04, 0, 0], hd: [0, 0, 0], LF: [.14, .11, 0], RF: [-.14, .11, 0], lf: [0, .15, 0], rf: [0, -.15, 0],
  LK: [.1, 0, 1], RK: [-.1, 0, 1], LH: [.27, .93, .1], RH: [-.27, .93, .1], LE: [.4, 0, -1], RE: [-.4, 0, -1], turn: [0, 0, 0], fist: [0, 0], lh: [0, 0, 0], rh: [0, 0, 0], sh: [-.06, -.06], ext: [.965] };      // ext: how straight an arm may get (1 = locked elbow). lh / rh: turn of the wrist, sh: shoulders up or down
const FING = ['Index', 'Middle', 'Ring', 'Pinky'];
function basisQ(d0, p0, d1, p1) {
  const mk = (d, p) => { const a = d.clone().normalize(), b = p.clone().addScaledVector(a, -p.dot(a)).normalize(), c = V().crossVectors(a, b); return new THREE.Matrix4().makeBasis(a, b, c); };
  const m = mk(d1, p1).multiply(mk(d0, p0).transpose()); return Q().setFromRotationMatrix(m);
}
function solve(bd, P) {
  const { rest: R } = bd, W = {}, q = {}, v = a => V(...a);
  const turn = eu(0, P.turn[0], 0), piv = V(P.turn[1], 0, P.turn[2]), tp = a => a.sub(piv).applyQuaternion(turn).add(piv);
  const hq = turn.clone().multiply(eu(...P.hr)), hp = tp(v(P.hip)); W.Hips = { p: hp, d: hq };
  const child = (n, par, d) => { const o = R[n].p.clone().sub(R[par].p).applyQuaternion(W[par].d).add(W[par].p); W[n] = { p: o, d }; };
  const sp = eu(...P.sp), id = Q(); let prev = 'Hips';
  ['Spine', 'Spine1', 'Spine2'].forEach((n, i) => { child(n, prev, hq.clone().multiply(id.clone().slerp(sp, (i + 1) / 3))); prev = n; });
  const hd = turn.clone().multiply(eu(...P.hd)), ch = W.Spine2.d;
  child('Neck', 'Spine2', ch.clone().slerp(hd, .5)); child('Head', 'Neck', hd);
  for (const [s, S, sg] of [['L', 'Left', 1], ['R', 'Right', -1]]) {
    const two = (a, b, c, target, pole, p0, cap = .999) => {
      const l1 = R[a].p.distanceTo(R[b].p), l2 = R[b].p.distanceTo(R[c].p), A = W[a].p, D = target.clone().sub(A), L = l1 + l2, x = D.length() / L, d = L * Math.min(.999, x < cap - .1 ? x : cap - .1 + .1 * Math.tanh((x - cap + .1) / .1)); D.normalize();
      if (pole.lengthSq() < 1e-6) pole.set(0, 0, 1); const pl = pole.clone().addScaledVector(D, -pole.dot(D)).normalize(), ca = Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))), sa = Math.sqrt(1 - ca * ca);
      const u = D.clone().multiplyScalar(ca).addScaledVector(pl, sa), K = A.clone().addScaledVector(u, l1), w = A.clone().addScaledVector(D, d).sub(K);
      const rd1 = R[b].p.clone().sub(R[a].p), rd2 = R[c].p.clone().sub(R[b].p);
      const bend = V().crossVectors(D, pl), rb = V().crossVectors(rd1.clone().normalize(), p0);
      W[a].d = basisQ(rd1, rb, u, bend); W[b] = { p: K, d: basisQ(rd2, rb, w, bend) }; W[c] = { p: K.clone().add(w), d: W[b].d };
    };
    child(S + 'UpLeg', 'Hips', hq);
    two(S + 'UpLeg', S + 'Leg', S + 'Foot', tp(v(P[s + 'F'])), v(P[s + 'K']).applyQuaternion(hq), V(0, 0, 1), 1.099);
    const f = P[s === 'L' ? 'lf' : 'rf']; W[S + 'Foot'].d = turn.clone().multiply(eu(...f));
    child(S + 'Shoulder', 'Spine2', ch.clone().multiply(eu(0, 0, sg * P.sh[s === 'L' ? 0 : 1]))); child(S + 'Arm', S + 'Shoulder', ch);
    const hw = P[s + 'Hw'] ? tp(v(P[s + 'Hw'])) : v(P[s + 'H']).sub(R.Spine2.p).applyQuaternion(ch).add(W.Spine2.p);
    two(S + 'Arm', S + 'ForeArm', S + 'Hand', hw, v(P[s + 'E']).applyQuaternion(ch), V(0, 0, -1), P[s + 'Hw'] ? .99 : P.ext[0]); const wr = P[s === 'L' ? 'lh' : 'rh']; W[S + 'ForeArm'].d = W[S + 'ForeArm'].d.clone().multiply(eu(wr[0] * .45, 0, 0)); W[S + 'Hand'].d = W[S + 'Hand'].d.clone().multiply(eu(...wr));
  }
  const world = n => W[n].d.clone().multiply(R[n].q);
  for (const n in W) if (n !== 'Hips') { const par = short(bd.B[n].parent.name); q[n] = world(par).invert().multiply(world(n)); }
  for (const [S, k] of [['Left', 0], ['Right', 1]]) for (const f of FING) for (const j of [1, 2, 3]) {
    const n = S + 'Hand' + f + j; if (bd.B[n]) q[n] = bd.rest[n].l.clone().multiply(eu(.17 + FING.indexOf(f) * .07 + (j === 1 ? .06 : j === 2 ? .16 : .05) + P.fist[k] * 1.12, 0, 0)); }
  for (const [S, k, s] of [['Left', 0, 1], ['Right', 1, -1]]) for (const j of [1, 2, 3]) { const n = S + 'HandThumb' + j; if (bd.B[n]) q[n] = bd.rest[n].l.clone().multiply(eu(j === 1 ? P.fist[k] * .35 : .1 + P.fist[k] * .5, 0, -s * (j === 1 ? .10 + P.fist[k] * .35 : .06 + P.fist[k] * .45))); }
  return { hp, hq: world('Hips'), q };
}
const mixP = (a, b, k) => { const o = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) { const x = a[n] ?? b[n], y = b[n] ?? a[n]; o[n] = x.map((v, i) => v + (y[i] - v) * k); } return o; };
const keyed = K => u => { let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++;
  let k = Math.max(0, Math.min(1, (u - K[i][0]) / (K[i + 1][0] - K[i][0]))); const e = K[i + 1][2] || 'io'; k = e === 'in' ? k * k : e === 'out' ? 1 - (1 - k) ** 2 : e === 'lin' ? k : k * k * (3 - 2 * k);
  return mixP({ ...STAND, ...K[i][1] }, { ...STAND, ...K[i + 1][1] }, k); };
function make(name, dur, src, o = {}) {
  const n = Math.max(2, Math.round(dur * (o.fps || FPS))), at = typeof src === 'function' ? src : keyed(src);
  for (const key in bodies) { if (bodies[key].clips[name]) continue;    // a Mixamo clip with this name wins
    const fr = [], po = i => ({ ...STAND, ...at(o.loop ? ((i / n) % 1 + 1) % 1 : Math.min(1, Math.max(0, i / n))) }); for (let i = 0; i <= n; i++) { const p = po(i); if (!o.firm) { const a = po(i - 1), b = po(i + 1); for (const [H, w] of [['LH', 'lh'], ['RH', 'rh']]) { const k = p[H + 'w'] ? H + 'w' : H; if (a[k] && b[k]) { const vy = (b[k][1] - a[k][1]) / (2 * dur / n), vz = (b[k][2] - a[k][2]) / (2 * dur / n); p[w] = [p[w][0] + .34 * Math.tanh(vy * .55) - .16 * Math.tanh(vz * .5), p[w][1], p[w][2]]; } } } fr.push(solve(bodies[key], p)); } finish(bodies[key], name, fr, { abs: 1, dur, ...o }); }
}
function handmade() {
  const S = Math.sin, C = Math.cos, T = Math.PI * 2, slow = { loop: 1, fps: 14 }, dw = (x, k = 2.4) => Math.tanh(k * S(x)) / Math.tanh(k), add = (a, b) => a.map((v, i) => v + b[i]);
  // weight on one leg: hips slide over it and tilt, the chest answers the other way. w = 1 is the left leg
  const weight = (w, b = 0, yaw = 0) => ({ hip: [.052 * w, .962 - .004 * Math.abs(w), -.012], hr: [.02, .07 * w + yaw, .055 * w], sp: [.05 + .012 * b, -.09 * w - yaw * .5, -.095 * w], hd: [.05, 0, -.02 * w], LF: [.125, .11, .05 - .03 * w], RF: [-.125, .11, .02 + .03 * w], lf: [0, .28, 0], rf: [0, -.24, 0], LK: [.18, 0, 1], RK: [-.18, 0, 1], LH: [.258 - .012 * w, 1.02 + .008 * b, .085 + .016 * b - .02 * w], RH: [-.258 - .012 * w, 1.02 + .008 * b, .085 + .016 * b + .02 * w], LE: [.30, 0, -1], RE: [-.30, 0, -1], lh: [.10, .25, -.06], rh: [.10, -.25, .06], fist: [.16, .16] });
  make('idle', 9, u => { const p = weight(dw(u * T), S(u * T * 3)); p.hd = [.05, .10 * S(u * T * 2 + 1), p.hd[2]]; return p; }, slow);
  make('idle2', 11, u => { const p = weight(.55 + .45 * dw(u * T), S(u * T * 4)); return { ...p, LH: [.235, 1.075, .055], LE: [1, 0, -.35], lh: [.9, .5, 0], fist: [.35, .1] }; }, slow);                // hand on the hip
  make('idle3', 10, u => { const p = weight(-.6 + .4 * dw(u * T), S(u * T * 3)); return { ...p, LH: [-.035, 1.015, .215], RH: [-.055, .965, .20], LE: [.9, -.2, -.45], RE: [-.8, -.2, -.6], lh: [.3, 0, 0], rh: [.1, 0, 0], fist: [.65, .25], sh: [-.06, -.06] }; }, slow);   // one hand resting on the other wrist
  // talking with the hands. Palms turn up (-1.3) to offer, down (1) to settle
  const el = { LE: [.55, -1, -.35], RE: [-.55, -1, -.35] }, tk = (K, w0, w1) => { const f = keyed(K); return u => { const w = w0 + w1 * dw(u * T), p = weight(w, S(u * T * 2)), h = f(u); return { ...p, ...h, hip: p.hip, hr: p.hr, LF: p.LF, RF: p.RF, lf: p.lf, rf: p.rf, LK: p.LK, RK: p.RK, sp: add(p.sp, h.sp), hd: add(p.hd, h.hd) }; }; };
  const o0 = { sp: [0, 0, 0], hd: [0, 0, 0], LH: [.258, 1.025, .09], RH: [-.258, 1.025, .09], LE: [.30, 0, -1], RE: [-.30, 0, -1], lh: [.1, .25, 0], rh: [.1, -.25, 0], fist: [.16, .16], sh: [-.06, -.06] };
  const near = h => h && [h[0] * 1.04, h[1] + .035, h[2] < .22 ? h[2] : h[2] * .8], g = (o) => { const r = { ...o0, ...el, ...o }; for (const k of ['LH', 'RH']) if (o[k]) r[k] = near(o[k]); return r; };     // hands talk close to the body, elbows by the ribs
  make('talk', 5, tk([[0, o0], [.10, g({ RH: [-.22, 1.20, .33], rh: [-1.1, 0, 0], sp: [.05, .05, 0], hd: [-.03, .05, .03], LE: o0.LE })], [.17, g({ RH: [-.24, 1.13, .36], rh: [-1.3, 0, -.1], sp: [.07, .05, 0], hd: [.07, .05, .03], LE: o0.LE })], [.28, g({ RH: [-.30, 1.21, .33], rh: [-1.3, 0, 0], sp: [.04, .02, 0], hd: [-.02, -.04, -.03], LE: o0.LE })], [.36, g({ RH: [-.31, 1.14, .35], rh: [-1.35, 0, 0], sp: [.07, .02, 0], hd: [.06, -.04, -.03], LE: o0.LE })], [.55, g({ RH: [-.27, 1.08, .28], rh: [-.7, 0, 0], sp: [.04, 0, 0], LE: o0.LE })], [.66, g({ RH: [-.20, 1.24, .34], rh: [-.9, 0, 0], sp: [.06, .08, 0], hd: [.02, .08, .05], LE: o0.LE })], [.74, g({ RH: [-.23, 1.13, .36], rh: [-1.1, 0, 0], sp: [.08, .07, 0], hd: [.08, .06, .04], LE: o0.LE })], [1, o0]], -.3, .5), slow);
  make('talk2', 5.6, tk([[0, o0], [.12, g({ LH: [.24, 1.16, .32], RH: [-.24, 1.16, .32], lh: [-1.1, 0, 0], rh: [-1.1, 0, 0], sp: [.05, 0, 0], hd: [-.04, 0, .04] })], [.2, g({ LH: [.35, 1.14, .31], RH: [-.35, 1.14, .31], lh: [-1.4, 0, 0], rh: [-1.4, 0, 0], sp: [.02, 0, 0], hd: [0, 0, .07], sh: [.08, .08] })], [.4, g({ LH: [.33, 1.08, .32], RH: [-.33, 1.09, .32], lh: [-1.3, 0, 0], rh: [-1.3, 0, 0], sp: [.06, 0, 0], hd: [.06, 0, .02] })], [.55, g({ LH: [.12, 1.13, .31], RH: [-.10, 1.10, .30], lh: [-.4, 0, 0], rh: [-.4, 0, 0], sp: [.08, 0, 0], hd: [.08, -.06, 0], fist: [.3, .3] })], [.76, g({ LH: [.13, 1.09, .30], RH: [-.11, 1.06, .29], lh: [-.4, 0, 0], rh: [-.4, 0, 0], sp: [.06, 0, 0], hd: [.02, .05, 0], fist: [.3, .3] })], [1, o0]], .2, -.6), slow);
  make('talk3', 5.4, tk([[0, o0], [.14, g({ RH: [-.03, 1.33, .185], RE: [-.9, -.75, .1], rh: [.1, 0, 0], sp: [.03, -.03, 0], hd: [.06, 0, -.05], LE: o0.LE, fist: [0, .1] })], [.4, g({ RH: [-.035, 1.325, .185], RE: [-.9, -.75, .1], rh: [.1, 0, 0], sp: [.06, -.03, 0], hd: [.10, .05, -.05], LE: o0.LE, fist: [0, .1] })], [.54, g({ RH: [-.27, 1.18, .36], rh: [-1.35, 0, 0], sp: [.05, .06, 0], hd: [-.03, 0, .03], LE: o0.LE })], [.74, g({ RH: [-.29, 1.12, .34], rh: [-1.3, 0, 0], sp: [.05, .04, 0], hd: [.03, 0, .02], LE: o0.LE })], [1, o0]], .3, .5), slow);           // hand on the heart
  make('talk4', 4.6, tk([[0, { ...o0, LH: [.235, 1.075, .055], LE: [1, 0, -.35], lh: [.9, .5, 0] }], ...[[.12, 1.40, .30], [.2, 1.27, .43], [.3, 1.38, .33], [.38, 1.26, .43], [.56, 1.30, .35], [.68, 1.24, .44], [.8, 1.2, .36]].map(([k, y, z], i) => [k, g({ RH: [-.17, y, z], rh: [.35, 0, 0], sp: [.05 + (i % 2) * .07, .12, 0], hd: [(i % 2) * .07 - .03, .05, 0], fist: [.3, .75], LH: [.235, 1.075, .055], LE: [1, 0, -.35], lh: [.9, .5, 0] })]), [1, { ...o0, LH: [.235, 1.075, .055], LE: [1, 0, -.35], lh: [.9, .5, 0] }]], .6, .3), slow);          // scolding, finger out
  make('guard', 1.6, u => ({ hip: [.02 * S(u * T), .885 + .014 * S(u * T * 2), .01 * C(u * T)], hr: [.05, -.42, .02 * S(u * T)], sp: [.2, .1, -.03 * S(u * T)], hd: [.06, .05, 0], LF: [.17, .11, .24], RF: [-.2, .13, -.22], lf: [0, .1, 0], rf: [.18, -.5, 0], LH: [.17, 1.26 + .012 * S(u * T * 2), .37], RH: [-.26, 1.22 + .02 * S(u * T * 2 + 1), .16], LE: [.7, -1, 0], RE: [-.8, -1, -.3], sh: [.05, .05], fist: [.85, 1] }), { loop: 1 });
  make('guardstep', .74, u => { const st = (p) => Math.max(0, S((u + p) * T)); return { hip: [.03 * S(u * T), .885 + .018 * Math.abs(S(u * T)), 0], hr: [.05, -.42, .03 * S(u * T)], sp: [.22, .1, -.04 * S(u * T)], hd: [.06, .05, 0], LF: [.17 + .05 * C(u * T), .11 + .07 * st(0), .24], RF: [-.2 + .05 * C((u + .5) * T), .13 + .07 * st(.5), -.22], lf: [0, .1, 0], rf: [.18, -.5, 0], LH: [.17, 1.26, .37], RH: [-.26, 1.22, .16], LE: [.7, -1, 0], RE: [-.8, -1, -.3], sh: [.05, .05], fist: [.85, 1] }; }, { loop: 1 });
  // a foot's journey through one step, as points it glides through: [time, forward, height, tilt]
  const path = pts => u => { const n = pts.length; u = ((u % 1) + 1) % 1; let i = n - 1; for (let j = 0; j < n; j++) if (u >= pts[j][0]) i = j; const P = k => { const q = pts[((k % n) + n) % n], w = Math.floor(k / n); return [q[0] + w, ...q.slice(1)]; }, a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2); if (u < b[0]) u += 1; const t = (u - b[0]) / (c[0] - b[0]);
    return [1, 2, 3].map(j => { const m0 = (c[j] - a[j]) / (c[0] - a[0]) * (c[0] - b[0]) * .8, m1 = (d[j] - b[j]) / (d[0] - b[0]) * (c[0] - b[0]) * .8, t2 = t * t, t3 = t2 * t; return b[j] * (2 * t3 - 3 * t2 + 1) + m0 * (t3 - 2 * t2 + t) + c[j] * (3 * t2 - 2 * t3) + m1 * (t3 - t2); }); };
  const runF = path([[0, .30, .13, -.25], [.10, .10, .11, 0], [.22, -.20, .13, .45], [.32, -.46, .30, 1.15], [.45, -.44, .60, 1.55], [.60, -.02, .52, 1.0], [.74, .36, .42, .35], [.88, .46, .27, -.15]]);
  make('run', .62, u => { const l = runF(u), r = runF(u + .5), s = S((u - .02) * T), c = C((u - .02) * T); return { hip: [-.018 * s, .905 - .032 * C((u - .1) * T * 2), .02], hr: [.12, -.16 * c, -.05 * s], sp: [.20, .34 * c, .06 * s], hd: [.02, 0, 0], LF: [.075, l[1], l[0] - .04], RF: [-.075, r[1], r[0] - .04], lf: [l[2], 0, 0], rf: [r[2], 0, 0], LK: [.06, 0, 1], RK: [-.06, 0, 1],
    LH: [.235 - .10 * Math.max(0, -c), 1.215 - .125 * c, .135 - .175 * c], RH: [-.235 + .10 * Math.max(0, c), 1.215 + .125 * c, .135 + .175 * c], LE: [.42, -.35, -1], RE: [-.42, -.35, -1], sh: [.03, .03], fist: [.5, .5] }; }, { loop: 1 });
  const stepF = (len, lift) => path([[0, len, .115, -.22], [.12, len * .62, .11, 0], [.35, 0, .11, 0], [.55, -len * .85, .13, .4], [.66, -len * .9, .13 + lift * .9, .75], [.8, -len * .1, .12 + lift, .3], [.92, len * .8, .12 + lift * .4, -.15]]);
  const snF = stepF(.26, .10); make('sneak', 1.1, u => { const l = snF(u), r = snF(u + .5), s = S(u * T); return { hip: [.02 * s, .78, 0], hr: [.2, -.1 * C(u * T), 0], sp: [.4, .16 * C(u * T), 0], hd: [0, 0, 0], LF: [.1, l[1], l[0]], RF: [-.1, r[1], r[0]], lf: [l[2], 0, 0], rf: [r[2], 0, 0], LH: [.24, 1.1, .24 - .08 * C(u * T)], RH: [-.24, 1.1, .24 + .08 * C(u * T)], ...el }; }, { loop: 1 });
  const top = { LH: [.16, 1.88, .03], RH: [-.285, 1.04, .10], LE: [1, -.1, .1], fist: [.2, .15], sh: [.28, -.06] }, caF = stepF(.29, .09);
  make('carry', 1.08, u => { const l = caF(u), r = caF(u + .5), s = S((u - .1) * T), c = C(u * T); return { ...top, hip: [.03 * s, .945 - .012 * C(u * T * 2), 0], hr: [.03, -.10 * c, .06 * s], sp: [0, .10 * c, -.06 * s], hd: [0, 0, 0], LF: [.09, l[1], l[0]], RF: [-.09, r[1], r[0]], lf: [l[2], .1, 0], rf: [r[2], -.1, 0], RH: [-.275, 1.06 + .03 * Math.abs(c), .09 + .15 * c], RE: [-.5, -.1, -1] }; }, { loop: 1 });
  make('carryidle', 6, u => { const w = weight(.8 * dw(u * T), S(u * T * 2)); return { ...w, sp: [.01, w.sp[1], w.sp[2]], hd: [0, 0, 0], ...top }; }, slow);
  // coffee: one hand holds the branch, the other strips it; then the cherries go in the basket tied at the waist. High, middle, low
  const CESTO = [0, 1.10, .33], wk = (hip, lean, yaw, nod, o) => ({ hip: [.02 * Math.sign(yaw), hip, -.03], hr: [lean * .35, yaw * .4, 0], sp: [lean, yaw * .6, -yaw * .15], hd: [nod, yaw * .5, 0], LF: [.17, .11, .10], RF: [-.17, .11, -.06], lf: [0, .25, 0], rf: [0, -.3, 0], LK: [.25, 0, 1], RK: [-.25, 0, 1], LE: [.75, -1, -.25], RE: [-.75, -1, -.25], lh: [-.25, 0, 0], rh: [-.25, 0, 0], sh: [.02, .02], ...o });
  const strip = (s, y, hip, lean, k) => { const A = s > 0 ? 'L' : 'R', H = s > 0 ? 'R' : 'L', x = s * (.10 - .06 * k), nod = (1.45 - y) * .55 - .12; return wk(hip, lean, s * .22, nod, { [A + 'Hw']: [x, y + .07 - .20 * k, .56 - .15 * k], [H + 'Hw']: [-s * .17, y + .10 - .05 * k, .52 - .03 * k], fist: s > 0 ? [.25 + .5 * k, .7] : [.7, .25 + .5 * k] }); };
  const drop = (s, y, hip, open) => { const A = s > 0 ? 'L' : 'R', H = s > 0 ? 'R' : 'L'; return wk(hip + .02, .16, s * .05, .42, { [A + 'Hw']: [s * .05, CESTO[1] + .13 - .05 * open, CESTO[2] + .03], [H + 'Hw']: [-s * .20, y + .06, .47], fist: s > 0 ? [open ? .05 : .8, .6] : [.6, open ? .05 : .8] }); };
  const bout = (t, s, y, hip, lean) => [[t, strip(s, y, hip, lean, 0)], [t + .045, strip(s, y, hip, lean, 1), 'in'], [t + .085, strip(s, y + .06, hip, lean, .05), 'out'], [t + .13, strip(s, y + .02, hip, lean, 1), 'in'], [t + .185, drop(s, y, hip, 0)], [t + .21, drop(s, y, hip, 1)]];
  make('pick', 7.6, [...bout(0, -1, 1.50, .955, .10), ...bout(.25, 1, 1.30, .94, .20), ...bout(.50, -1, 1.02, .87, .42), ...bout(.75, 1, 1.38, .95, .16), [1, strip(-1, 1.50, .955, .10, 0)]], { loop: 1, fps: 24 });
  // tipping the waist basket into the big one on the ground
  const tipIt = (k, sh) => wk(.95 - .18 * k, .10 + .62 * k, 0, .1 + .25 * k, { LHw: [.17, 1.06 - .26 * k + sh, .36 + .16 * k], RHw: [-.17, 1.06 - .26 * k + sh, .36 + .16 * k], fist: [.6, .6], lh: [.3 + .5 * k, 0, 0], rh: [.3 + .5 * k, 0, 0] });
  make('pour', 2.4, [[0, {}], [.18, tipIt(0, 0)], [.42, tipIt(1, 0)], [.52, tipIt(1, .06)], [.6, tipIt(1, 0)], [.68, tipIt(1, .05)], [.76, tipIt(1, 0)], [1, {}]]);
  // clapping round the circle: one clap on every beat, stepping from foot to foot
  make('clap', 2.6, u => { const q = u * 4, f = q - Math.floor(q + .5), open = Math.min(1, Math.abs(f) * 2.6) ** .75, w = C(u * T * 2) * -1, lift = Math.max(0, S(u * T * 2 + .6)), li2 = Math.max(0, -S(u * T * 2 + .6)); return { hip: [.055 * w, .945 - .018 * (1 - open), 0], hr: [.04, .10 * w, .05 * w], sp: [.07 + .03 * (1 - open), -.10 * w, -.09 * w], hd: [.02 + .06 * (1 - open), .06 * w, .03 * w], LF: [.14 + .02 * w, .11 + .05 * li2 * (w < 0 ? 1 : 0), .03], RF: [-.14 + .02 * w, .11 + .05 * lift * (w > 0 ? 1 : 0), .02], LH: [.035 + .15 * open, 1.27 + .03 * open, .33], RH: [-.03 - .13 * open, 1.255 - .02 * open, .34], LE: [.8, -.8, 0], RE: [-.8, -.8, 0], lh: [-.25, 0, 0], rh: [-.25, 0, 0], fist: [0, 0], sh: [0, 0] }; }, { loop: 1 });
  const seat = { hip: [0, .50, -.07], hr: [-.12, 0, 0], LF: [.19, .11, .36], RF: [-.21, .11, .30], lf: [0, .3, 0], rf: [0, -.3, 0], LK: [.35, .5, 1], RK: [-.35, .5, 1] };
  make('sit', 9, u => { const b = S(u * T * 3), w = dw(u * T); return { ...seat, hr: [-.05, 0, .02 * w], sp: [.42 + .015 * b, .05 * w, -.05 * w], hd: [.12, .16 * S(u * T + 1), 0], LHw: [.05, .60, .40], RHw: [-.04, .58, .41], LE: [1, -.2, -.3], RE: [-1, -.2, -.3], fist: [.35, .35], lh: [.4, 0, 0], rh: [.4, 0, 0] }; }, slow);        // elbows on the knees
  // drumming: two beats, right-left with a ghost note, and the back rides it
  make('drum', 1.3, u => { const hitL = [.25, .62, .75], hitR = [0, .5, .88], up = (hs, h) => { let d = 9; for (const x of hs) { let e = u - x; e -= Math.round(e); d = Math.min(d, Math.abs(e)); } return h * Math.min(1, d * 7) ** .7; }, a = up(hitL, .16), b = up(hitR, .22), r = S(u * T), n = Math.abs(S(u * T)); return { ...seat, hip: [.012 * r, .50, -.07], sp: [.26 + .05 * n, .10 * r, -.04 * r], hd: [.02 + .11 * n, .08 * r, .06 * r], LF: [.29, .11, .36], RF: [-.29, .11, .36], LK: [.8, .4, 1], RK: [-.8, .4, 1], LHw: [.075, .81 + a, .36 - a * .2], RHw: [-.075, .81 + b, .36 - b * .2], LE: [.8, -.75, -.4], RE: [-.8, -.75, -.4], lh: [.55, 0, -a * 1.6], rh: [.55, 0, b * 1.6], sh: [.02 + a * .3, .02 + b * .3] }; }, { loop: 1, firm: 1 });
  make('berimbau', 2.6, u => { const hits = [.0, .125, .25, .5, .625, .75, .82], d = Math.min(...hits.map(x => { let e = u - x; e -= Math.round(e); return Math.abs(e); })), k = Math.min(1, d * 14) ** .7, w = S(u * T); return { ...weight(.7 * w), hip: [.045 * w, .955, -.01], hd: [.10 + .04 * S(u * T * 2), .10 * w - .06, .06 * w], LH: [.17, 1.22 + .008 * w, .33], RH: [.015 - .15 * k, 1.245 + .02 * k, .37 - .05 * k], LE: [.75, -.9, 0], RE: [-.9, -.6, 0], lh: [-.1, 0, 0], rh: [.2, 0, 0], fist: [1, 1] }; }, { loop: 1, firm: 1 });
  make('pound', 1.5, u => { const k = u < .55 ? S(u / .55 * Math.PI / 2) : 1 - ((u - .55) / .2 > 1 ? 1 : ((u - .55) / .2) ** 2), y = Math.max(0, k); return { hip: [0, .90 + .05 * y, -.02], hr: [.10 - .06 * y, 0, 0], sp: [.38 - .30 * y, .06, 0], hd: [.22 - .1 * y, 0, 0], LF: [.2, .11, .06], RF: [-.2, .11, -.1], RHw: [-.02, 1.02 + .34 * y, .44], LHw: [.02, .84 + .34 * y, .44], LE: [.9, -.4, -.3], RE: [-.9, -.4, -.3], rh: [-.2, 0, 0], fist: [1, 1], sh: [.05 + .1 * y, .05 + .1 * y] }; }, { loop: 1, firm: 1 });     // corn in the mortar
  // raking the drying coffee: long pulls, a step, the back does the work
  make('rake', 2.6, u => { const k = .5 - .5 * C(u * T), y = .02 * S(u * T); return { hip: [0, .925, -.05 + .10 * k], hr: [.10 + .08 * k, -.35, 0], sp: [.16 + .24 * k, -.10, 0], hd: [.30, .25, 0], LF: [.14, .11, .24], RF: [-.16, .11, -.20], lf: [0, .1, 0], rf: [.1, -.5, 0], RHw: [-.14, 1.13 + y, .10 + .24 * k], LHw: [.10, .98 + y, .27 + .24 * k], LE: [.8, -.7, -.3], RE: [-.8, -.5, -.6], fist: [.95, .95], rh: [-.1, 0, 0], sh: [.02, .02] }; }, { loop: 1, firm: 1 });
  make('kneel', 7, u => { const b = S(u * T * 3); return { hip: [0, .47, -.1], hr: [.25, 0, 0], sp: [.5 + .05 * b, .05 * S(u * T), 0], hd: [.55 + .05 * S(u * T), .06 * S(u * T), 0], LF: [.14, .16, -.42], RF: [-.14, .16, -.42], lf: [1.35, 0, 0], rf: [1.35, 0, 0], LHw: [.2, .44, .28], RHw: [-.2, .44, .26], lh: [.6, 0, 0], rh: [.6, 0, 0], sh: [.04 * b, .04 * b] }; }, slow);
  // esquiva: drop low and away, one hand guarding the face
  const low = { hip: [.1, .5, -.08], hr: [.35, .35, .1], sp: [.55, .15, .35], hd: [.1, 0, .5], LF: [.42, .11, .1], RF: [-.34, .11, -.3], lf: [0, .5, 0], rf: [.35, -.2, 0], LK: [.5, .2, 1], RK: [-.7, .2, .8], LHw: [.5, .12, .34], RH: [-.02, 1.52, .26], RE: [-.8, -.8, 0], LE: [.7, 0, -.6] };
  make('esquiva', .72, [[0, {}], [.28, low, 'out'], [.62, low], [1, {}]], { speed: 1 });
  // rasteira: low sweep, hand on the floor, the leg draws an arc
  const ras = (a) => { const r = .8; return { hip: [.02, .42, -.05], hr: [.2, a * .55, 0], sp: [.35, 0, .25], hd: [.05, 0, 0], LF: [.16, .11, .02], RF: [S(a) * r - .02, .13, C(a) * r], rf: [-.1, a - .9, .3], LK: [.6, .5, 1], RK: [0, 1, .3], LHw: [.44, .1, -.18], RH: [-.1, 1.45, .32], RE: [-.8, -.8, 0] }; };
  make('rasteira', .8, [[0, {}], [.22, ras(-2), 'out'], [.4, ras(-.6), 'in'], [.6, ras(.9), 'lin'], [.72, ras(1.5), 'out'], [1, {}]], { contact: .47 });
  // meia-lua de compasso: hands down, heel sweeps a full circle
  const ml = (tn, y, ext) => ({ turn: [tn, .05, .1], hip: [0, .84, .02], hr: [1.15, 0, 0], sp: [.75, 0, 0], hd: [2.1, 0, 0], LF: [.05, .11, .1], lf: [0, 0, 0], RF: [-.1, y, -.16 - .72 * ext], rf: [1.2, 0, 0], LK: [.1, 0, 1], RK: [-.3, .2, -.2], LHw: [.2, .1, .52], RHw: [-.16, .1, .55], LE: [.6, .3, -1], RE: [-.6, .3, -1] });
  make('meialua', 1.15, [[0, {}], [.2, { turn: [-1.2, .05, .1], hip: [0, .6, 0], sp: [.8, 0, 0], hd: [.4, 0, 0], RF: [-.4, .11, -.3], LHw: [.2, .4, .4], RHw: [-.1, .3, .4] }], [.36, ml(-2.7, .5, .75), 'in'], [.5, ml(-3.9, 1.2, 1), 'lin'], [.64, ml(-5.1, 1.0, 1), 'lin'], [.78, ml(-5.9, .4, .6), 'out'], [1, { turn: [-T, .05, .1] }]], { contact: .52 });
  make('bencao', .75, [[0, {}], [.3, { hip: [0, .95, -.02], sp: [-.1, 0, 0], RF: [-.08, .8, .22], RK: [0, .6, 1] }], [.48, { hip: [0, .95, .1], hr: [-.25, 0, 0], sp: [-.2, 0, 0], RF: [-.02, 1.12, .86], rf: [-1.2, 0, 0], LH: [.45, 1.2, 0], RH: [-.45, 1.15, -.1] }, 'out'], [.6, { hip: [0, .95, .1], hr: [-.2, 0, 0], RF: [-.02, 1.1, .82], rf: [-1.1, 0, 0] }], [1, {}]], { contact: .5 });
  const grd = { hip: [0, .9, 0], hr: [0, -.35, 0], sp: [.14, 0, 0], LF: [.16, .11, .2], RF: [-.2, .11, -.2], LH: [.2, 1.25, .34], RH: [-.24, 1.2, .2], LE: [.6, -1, 0], RE: [-.6, -1, -.2], fist: [.8, 1] };
  make('swing', 1.25, [[0, grd], [.42, { ...grd, hip: [0, .92, -.12], hr: [0, -.7, 0], sp: [-.12, -.45, 0], RH: [-.42, 1.72, -.12], RE: [-1, -.2, -.6] }, 'out'], [.52, { ...grd, hip: [0, .92, -.12], hr: [0, -.75, 0], sp: [-.14, -.5, 0], RH: [-.44, 1.74, -.14], RE: [-1, -.2, -.6] }], [.64, { ...grd, hip: [0, .8, .22], hr: [.15, .35, 0], sp: [.45, .4, 0], RH: [.02, 1.05, .52], RF: [-.2, .13, -.24], LF: [.16, .11, .42], fist: [.8, 1] }, 'in'], [.8, { ...grd, hip: [0, .8, .2], hr: [.12, .4, 0], sp: [.4, .5, 0], RH: [.18, .92, .38], LF: [.16, .11, .42] }, 'out'], [1, grd]], { contact: .62 });
  make('punch', .95, [[0, grd], [.4, { ...grd, hr: [0, -.8, 0], sp: [.05, -.4, 0], RH: [-.32, 1.28, -.05] }], [.55, { ...grd, hip: [0, .86, .18], hr: [0, .3, 0], sp: [.2, .45, 0], ext: [1.05], RH: [-.05, 1.42, .62], LF: [.16, .11, .36] }, 'in'], [.68, { ...grd, hip: [0, .87, .16], hr: [0, .25, 0], sp: [.2, .4, 0], RH: [-.06, 1.4, .56], LF: [.16, .11, .36] }], [1, grd]], { contact: .54 });
  make('hit', .55, [[0, {}], [.22, { hip: [0, .9, -.16], hr: [-.12, .3, 0], sp: [-.35, .35, .1], hd: [-.4, .5, 0], LF: [.16, .11, .1], RF: [-.18, .11, -.32], LH: [.42, 1.1, .2], RH: [-.42, 1.05, .1] }, 'out'], [1, {}]]);
  // out of the way of a kick: one quick step back, chest away, weapon kept up
  make('recuo', .62, [[0, grd], [.32, { ...grd, hip: [0, .84, -.20], hr: [-.10, -.30, 0], sp: [-.30, -.15, 0], hd: [.10, .1, 0], LF: [.16, .16, .02], RF: [-.2, .11, -.44], LH: [.24, 1.30, .22], RH: [-.32, 1.24, .02] }, 'out'], [.6, { ...grd, hip: [0, .86, -.12], sp: [-.12, -.1, 0], RF: [-.2, .11, -.32] }], [1, grd]], { contact: .45 });
  make('gut', .7, [[0, {}], [.25, { hip: [0, .82, -.2], hr: [.3, 0, 0], sp: [.7, 0, 0], hd: [.4, 0, 0], LF: [.16, .11, -.02], RF: [-.16, .11, -.3], LH: [.1, 1.05, .25], RH: [-.1, 1.02, .25] }, 'out'], [.55, { hip: [0, .84, -.16], hr: [.25, 0, 0], sp: [.6, 0, 0], hd: [.3, 0, 0], LH: [.1, 1.05, .25], RH: [-.1, 1.02, .25] }], [1, {}]]);
  // tripped: falls on the back
  const down = { hip: [0, .16, -.25], hr: [-1.5, 0, 0], sp: [-.05, 0, 0], hd: [-1.3, 0, 0], LF: [.2, .12, .6], RF: [-.2, .12, .55], lf: [-1.1, .3, 0], rf: [-1.1, -.3, 0], LK: [.2, 0, 1], RK: [-.2, 0, 1], LHw: [.62, .08, -.55], RHw: [-.62, .08, -.5], LE: [0, 0, -1], RE: [0, 0, -1] };
  // asleep on a bed or in a hammock: on the back, hands on the belly, breathing slowly
  make('lie', 5, u => { const b = S(u * T); return { hip: [0, .15, -.02], hr: [-1.53, 0, 0], sp: [.02, 0, 0], hd: [.10, .12, 0], LF: [.12, .12, .86], RF: [-.10, .12, .84], lf: [-1.2, .25, 0], rf: [-1.2, -.25, 0], LK: [.15, 1, .1], RK: [-.15, 1, .1], LHw: [.06, .30 + .008 * b, -.24], RHw: [-.07, .305 + .008 * b, -.20], LE: [1, .1, 0], RE: [-1, .1, 0], lh: [.2, 0, 0], rh: [.2, 0, 0], fist: [.3, .3] }; }, slow);
  make('trip', .7, [[0, {}], [.35, { ...down, hip: [0, .62, -.1], hr: [-.9, 0, 0], hd: [-.6, 0, 0], LF: [.2, .62, .55], RF: [-.2, .5, .6], LHw: [.6, .7, -.3], RHw: [-.6, .7, -.3] }, 'lin'], [.62, down, 'in'], [1, down]]);
  make('getup', 1.1, [[0, down], [.35, { hip: [0, .3, -.2], hr: [-.3, .3, 0], sp: [.5, 0, 0], hd: [.1, 0, 0], LF: [.2, .11, .2], RF: [-.25, .11, .1], LK: [.3, 1, .6], RK: [-.3, 1, .6], LHw: [.4, .08, -.4], RHw: [-.35, .4, .1] }], [.7, { hip: [0, .62, -.05], hr: [.4, 0, 0], sp: [.6, 0, 0], LF: [.16, .11, .15], RF: [-.2, .11, -.2], LHw: [.25, .5, .3], RHw: [-.25, .5, .2] }], [1, {}]]);
  make('give', 1.6, [[0, {}], [.35, { sp: [.2, 0, 0], LH: [.14, 1.15, .42], RH: [-.14, 1.15, .42], LE: [.5, -1, 0], RE: [-.5, -1, 0] }], [.65, { sp: [.2, 0, 0], LH: [.14, 1.15, .42], RH: [-.14, 1.15, .42], LE: [.5, -1, 0], RE: [-.5, -1, 0] }], [1, {}]]);
  // wrists in irons: hands together in front, shoulders down
  const CU = { LH: [.062, 1.00, .235], RH: [-.062, .99, .235], LE: [.8, -.15, -.6], RE: [-.8, -.15, -.6], lh: [.15, 0, 0], rh: [.15, 0, 0], fist: [.45, .45], sh: [-.09, -.09] };
  make('cuffed', 9, u => { const w = weight(.7 * dw(u * T), S(u * T * 3)); return { ...w, ...CU, sp: [.10 + .012 * S(u * T * 3), w.sp[1], w.sp[2]], hd: [.16 + .05 * S(u * T + 1), .10 * S(u * T * 2), 0] }; }, slow);
  const cwF = stepF(.20, .07); make('cuffwalk', 1.12, u => { const l = cwF(u), r = cwF(u + .5), s = S((u - .1) * T), c = C(u * T); return { ...CU, hip: [.03 * s, .945 - .012 * C(u * T * 2), 0], hr: [.03, -.07 * c, .05 * s], sp: [.13, .07 * c, -.05 * s], hd: [.16, 0, 0], LF: [.09, l[1], l[0]], RF: [-.09, r[1], r[0]], lf: [l[2], .1, 0], rf: [r[2], -.1, 0] }; }, { loop: 1 });
  // working a pin in the lock, eyes on the hands
  make('pinwork', 1.4, u => ({ ...CU, sp: [.16, 0, 0], hd: [.42, 0, .04 * S(u * T)], LH: [.045, 1.13, .29], RH: [-.05, 1.15 + .012 * S(u * T * 2), .285], rh: [.1, .5 * S(u * T), .25 * S(u * T * 2)], fist: [.3, .85] }), { loop: 1 });
  // both hands take the bowl, dip it, and drink
  const cup = (y, z, o) => ({ ...CU, LH: undefined, RH: undefined, LHw: [.075, y, z], RHw: [-.075, y, z], fist: [.35, .35], ...o }), tidy = o => Object.fromEntries(Object.entries(o).filter(e => e[1]));
  make('drink', 4.2, [[0, CU], [.14, tidy(cup(1.24, .50, { sp: [.30, 0, 0], hd: [.30, 0, 0] }))], [.23, tidy(cup(1.05, .54, { hip: [0, .94, -.05], sp: [.48, 0, 0], hd: [.34, 0, 0] }))], [.34, tidy(cup(1.30, .42, { sp: [.14, 0, 0], hd: [.24, 0, 0] }))], [.46, tidy(cup(1.60, .335, { sp: [-.02, 0, 0], hd: [-.10, 0, 0] }))], [.60, tidy(cup(1.645, .325, { sp: [-.05, 0, 0], hd: [-.26, 0, 0] }))], [.80, tidy(cup(1.665, .32, { sp: [-.06, 0, 0], hd: [-.34, 0, 0] }))], [.90, tidy(cup(1.25, .36, { sp: [.06, 0, 0], hd: [.1, 0, 0] }))], [1, CU]]);
  // she lets her knees go: sits, and lies back
  make('faint', 1.9, [[0, CU], [.28, { ...CU, hip: [.05, .70, -.08], hr: [.1, .1, .1], sp: [.3, .1, .15], hd: [.5, 0, .3], LK: [.4, 0, 1], RK: [-.1, 0, 1] }], [.58, { ...CU, hip: [.05, .20, -.32], hr: [-.35, .1, .05], sp: [.35, 0, .1], hd: [.4, 0, .2], LF: [.16, .11, .28], RF: [-.12, .11, .30], LK: [.3, 1, .6], RK: [-.1, 1, .6] }, 'in'], [.86, { ...CU, hip: [0, .16, -.30], hr: [-1.45, .1, 0], sp: [-.02, 0, 0], hd: [-1.3, .35, 0], LF: [.20, .11, .40], RF: [-.16, .12, .55], lf: [-.5, .3, 0], rf: [-1.0, -.3, 0], LK: [.3, 1, .4], RK: [-.2, .3, 1] }, 'in'], [1, { ...CU, hip: [0, .16, -.30], hr: [-1.47, .1, 0], sp: [-.02, 0, 0], hd: [-1.3, .4, 0], LF: [.20, .11, .42], RF: [-.16, .12, .56], lf: [-.5, .3, 0], rf: [-1.0, -.3, 0], LK: [.3, 1, .4], RK: [-.2, .3, 1] }]]);
  make('cheer', 1.3, u => { const j = Math.max(0, S(u * T * 2)); return { hip: [.03 * S(u * T), .93 + .06 * j, 0], hr: [0, .15 * S(u * T), 0], sp: [-.04, -.1 * S(u * T), 0], hd: [-.12, 0, .06 * S(u * T)], LF: [.15, .11 + .05 * j, 0], RF: [-.15, .11 + .05 * j, 0], lf: [.35 * j, .2, 0], rf: [.35 * j, -.2, 0], LH: [.36, 1.90 + .08 * j, .20], RH: [-.33, 1.84 + .10 * Math.max(0, S(u * T * 2 + 1)), .24], LE: [1, -.2, .25], RE: [-1, -.2, .25], fist: [.9, .9], sh: [.3, .25] }; }, { loop: 1 });
}
export async function loadCast() {
  await loadBody('man'); await loadBody('woman');
  for (const f in FILES) if (f.startsWith('clip_')) await loadClip(f, []);
  handmade();
  // the esquiva backwards: down into the negativa, the first half of the rolê, and the same way up again
  cut('negativa', 'role', .84, u => u < .38 ? .42 * Math.sin(u / .38 * Math.PI / 2) : u < .58 ? .42 : .42 - .40 * ((u - .58) / .42) ** 1.4);
  for (const k in bodies) { const b = bodies[k]; for (const n in b.B) { b.B[n].position.copy(b.rest[n].lp); b.B[n].quaternion.copy(b.rest[n].l); } b.root.updateMatrixWorld(true); }
  await Promise.all(Object.keys(FILES).filter(f => f.endsWith('.jpg')).map(async f => {
    const t = await new THREE.TextureLoader().loadAsync(URL.createObjectURL(new Blob([FILES[f]], { type: 'image/jpeg' })));
    if (!f.endsWith('_n.jpg')) t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; texes[f.slice(4, -4)] = t; }));
}
export const clipInfo = n => bodies.man.clips[n].meta;

/* ---------- things people wear and hold ---------- */
const mat = (c, r = .9, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: r, ...o });
export const RIM = { value: new THREE.Color(0xffffff) };      // colour of the edge light, set by each place
export const rim = (m, k = .5, skin = 0) => { m.onBeforeCompile = s => { s.uniforms.rimC = RIM; s.fragmentShader = 'uniform vec3 rimC;\n' + s.fragmentShader.replace('#include <opaque_fragment>', `
  float nv = clamp(dot(normalize(vViewPosition), normal), 0., 1.), rr = pow(1. - nv, 3.); float up = .35 + .65 * clamp(normal.y * .6 + .5, 0., 1.);
  outgoingLight += (diffuseColor.rgb * .6 + .05) * rimC * rr * up * ${k.toFixed(2)};
  ${skin ? 'float lum = dot(outgoingLight, vec3(.3, .6, .1)); outgoingLight += diffuseColor.rgb * vec3(.16, .04, .02) * smoothstep(.0, .06, lum) * smoothstep(.30, .05, lum);' : ''}
  #include <opaque_fragment>${skin ? '\nif (uFlat.x > .5) gl_FragColor.a = .9; // skin: stays brown in any print' : ''}`); }; m.customProgramCacheKey = () => 'rim' + k + skin; return m; };
function hold(o, B, side, pos, rot) { const b = B[side + 'Hand']; o.position.copy(pos); o.rotation.set(...rot); const s = b.getWorldScale(V()).x; o.scale.multiplyScalar(1 / s); o.position.multiplyScalar(1 / s); b.add(o); return o; }
const cyl = (a, b, h, m, s = 7) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(a, b, h, s), m); c.castShadow = true; return c; };
export const PROPS = {
  club: () => { const g = new THREE.Group(), c = cyl(.035, .018, .75, mat(0x5a3a20)); c.position.y = .26; g.add(c); return g; },
  facao: () => { const g = new THREE.Group(), h = cyl(.018, .02, .13, mat(0x3a2416)), b = new THREE.Mesh(new THREE.BoxGeometry(.012, .5, .055), mat(0xb9bcc0, .35, { metalness: .8 })); b.position.y = .31; b.castShadow = true; g.add(h, b); return g; },
  torch: () => { const g = new THREE.Group(), c = cyl(.024, .017, .62, mat(0x5a3a20)), r = cyl(.042, .036, .13, mat(0x2a1c12)), f = new THREE.Mesh(new THREE.ConeGeometry(.055, .24, 9), new THREE.MeshBasicMaterial({ color: 0xffb040 })), f2 = new THREE.Mesh(new THREE.ConeGeometry(.03, .14, 8), new THREE.MeshBasicMaterial({ color: 0xfff0b0 })); c.position.y = .2; r.position.y = .52; f.position.y = .68; f2.position.y = .64; g.add(c, r, f, f2); f.onBeforeRender = () => { const t = performance.now() / 1000; f.scale.set(1 + .14 * Math.sin(t * 19), 1 + .22 * Math.sin(t * 13.7), 1 + .14 * Math.cos(t * 17)); }; return g; },
  lantern: () => { const g = new THREE.Group(), l = new THREE.Mesh(new THREE.CylinderGeometry(.06, .07, .16, 8), new THREE.MeshStandardMaterial({ color: 0xffc46a, emissive: 0xffa034, emissiveIntensity: 3 })); l.position.y = -.2; const t = cyl(.02, .08, .05, mat(0x222222)); t.position.y = -.1; g.add(l, t); return g; },
  // kind: gunga (big gourd, deep), medio, viola (small gourd, high)
  berimbau: (o = {}) => { const [gr, gc] = { gunga: [.125, 0x8f5a2a], medio: [.102, 0xb07a3a], viola: [.080, 0xc79a52] }[o.bow || 'gunga'], g = new THREE.Group(), pts = []; for (let i = 0; i <= 16; i++) { const k = i / 16; pts.push(V(0, -.36 + k * 1.42, .15 * Math.sin(k * Math.PI))); }
    const w0 = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .012, 7), rim(mat(0x7a4c24, .5))); const w = cyl(.004, .004, 1.42, mat(0xd8d8d8, .3, { metalness: .6 })); w.position.y = .35; const c = new THREE.Mesh(new THREE.SphereGeometry(gr, 20, 14, 0, 7, 0, 2.1), rim(mat(gc, .45), .6)); c.material.side = THREE.DoubleSide; c.rotation.x = -Math.PI / 2; c.position.set(0, -.10, .085 + gr * .95); w0.castShadow = c.castShadow = true; g.add(w0, w, c); return g; },
  baqueta: () => { const g = new THREE.Group(), s = cyl(.004, .005, .36, mat(0x8a6236)); s.position.y = .13; const x = new THREE.Mesh(new THREE.ConeGeometry(.034, .085, 10), mat(0xb8904e)); x.position.set(0, -.07, 0); g.add(s, x); return g; },
  rodo: () => { const g = new THREE.Group(), m = mat(0x8a6236), c = cyl(.014, .016, 1.75, m); c.position.y = .52; const b = new THREE.Mesh(new THREE.BoxGeometry(.62, .12, .03), m); b.position.y = 1.38; b.castShadow = true; g.add(c, b); return g; },
  axe: () => { const g = new THREE.Group(), c = cyl(.015, .019, .82, mat(0x9a6a3c)), b = new THREE.Mesh(new THREE.BoxGeometry(.034, .13, .19), mat(0x9aa0a4, .4, { metalness: .5 })), e = new THREE.Mesh(new THREE.BoxGeometry(.014, .19, .05), b.material); c.position.y = .30; b.position.set(0, .65, .07); e.position.set(0, .65, .18); b.castShadow = true; g.add(c, b, e); return g; },
  pick: () => { const g = new THREE.Group(), c = cyl(.016, .02, .86, mat(0x9a6a3c)), b = new THREE.Mesh(new THREE.TorusGeometry(.34, .022, 6, 12, 1.5), mat(0x7c8286, .45, { metalness: .5 })); c.position.y = .32; b.rotation.set(0, Math.PI / 2, 0); b.rotateZ(Math.PI / 2 - .75); b.position.set(0, .40, 0); b.castShadow = true; g.add(c, b); return g; },
  hoe: () => { const g = new THREE.Group(), c = cyl(.014, .017, 1.65, mat(0x9a6a3c)), b = new THREE.Mesh(new THREE.BoxGeometry(.24, .20, .018), mat(0x7c8286, .45, { metalness: .5 })); c.position.y = .47; b.position.set(0, 1.24, .09); b.rotation.x = 1.05; b.castShadow = true; g.add(c, b); return g; },
  broom: () => { const g = new THREE.Group(), c = cyl(.012, .013, 1.5, mat(0x9a6a3c)), b = new THREE.Mesh(new THREE.ConeGeometry(.15, .42, 9), mat(0xc9a050)); c.position.y = .42; b.position.y = 1.30; b.rotation.x = Math.PI; b.castShadow = true; g.add(c, b); return g; },
  knife: () => { const g = new THREE.Group(), h = cyl(.013, .015, .11, mat(0x3a2416)), b = new THREE.Mesh(new THREE.BoxGeometry(.008, .20, .034), mat(0xc4c8cc, .3, { metalness: .7 })); b.position.y = .15; b.castShadow = true; g.add(h, b); return g; },
  mallet: () => { const g = new THREE.Group(), c = cyl(.013, .016, .34, mat(0x9a6a3c)), b = cyl(.055, .055, .17, mat(0x6b4326), 10); c.position.y = .12; b.position.y = .30; b.rotation.x = Math.PI / 2; g.add(c, b); return g; },
  gourd: () => { const g = new THREE.Group(), m = mat(0xb5793a, .7); m.side = THREE.DoubleSide; const b = new THREE.Mesh(new THREE.SphereGeometry(.10, 16, 9, 0, 7, Math.PI * .42, Math.PI * .58), m), w = new THREE.Mesh(new THREE.CircleGeometry(.092, 16), mat(0x7fb0b4, .2)); w.rotation.x = -Math.PI / 2; w.position.y = .012; b.castShadow = true; const q = new THREE.Group(); q.add(b, w); q.position.set(0, .10, .04); q.rotation.x = -Math.PI / 2; g.add(q); return g; },
  pestle: () => { const g = new THREE.Group(), c = cyl(.024, .03, 1.15, mat(0x8a6236)); c.position.y = -.18; g.add(c); return g; },
};
// things that must point the right way in the hand: the pose they are used in, and how they stand in it
const UPRIGHT = { torch: ['walk', [.42, 0, .12]], berimbau: ['berimbau', [.10, Math.PI, .16]], pestle: ['pound', [0, 0, 0]], rodo: ['rake', [2.16, 0, 0]], hoe: ['rake', [2.16, 0, 0]], broom: ['rake', [2.30, 0, 0]] };
function stand(inst, side, n) { const [clip, rot] = UPRIGHT[n], { root, mesh, B } = inst, cl = inst.clips[clip], h = B[side === 'left' ? 'LeftHand' : 'RightHand'], it = inst[side], keep = mesh.skeleton.bones.map(b => b.quaternion.clone()); for (const t of cl.tracks) { const [b, k] = t.name.split('.'), bone = mesh.skeleton.bones.find(x => x.name === b); if (bone && k === 'quaternion') bone.quaternion.fromArray(t.values, 0); } root.updateMatrixWorld(true);
  const hq = root.getWorldQuaternion(Q()).invert().multiply(h.getWorldQuaternion(Q())), want = eu(...rot), ws = h.getWorldScale(V()).x; it.quaternion.copy(hq.clone().invert().multiply(want)); const off = n === 'berimbau' ? V(0, 0, .105) : V(); it.position.set(0, .085, .025).multiplyScalar(1 / ws).sub(off.applyQuaternion(want).applyQuaternion(hq.invert()).multiplyScalar(1 / ws)); mesh.skeleton.bones.forEach((b, i) => b.quaternion.copy(keep[i])); root.updateMatrixWorld(true); }
// a hand that holds something is closed. The everyday poses have open hands, so the fingers of the guard pose are laid over them after every step of the animation
const FIST = /(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)/, OPEN = new Set(['berimbau', 'baqueta', 'gourd', 'lantern']);
export function fists(inst) { const L = []; for (const [side, S] of [['right', 'Right'], ['left', 'Left']]) { const n = inst[side]?.visible && inst[side].userData.n; if (!n || OPEN.has(n)) continue; for (const t of inst.clips.guard?.tracks || []) { const [b, k] = t.name.split('.'), m = FIST.exec(b); if (!m || m[1] !== S || k !== 'quaternion') continue; const bone = inst.mesh.skeleton.bones.find(q => q.name === b); if (bone) L.push([bone, Q().fromArray(t.values, 0)]); } } inst.fist = L.length ? () => { for (const [b, q] of L) b.quaternion.copy(q); } : null; inst.fist?.(); }
// what is swung lies a little forward in the fist, as a real grip does
const LEAN = { club: 1.08, facao: 1.12, torch: .62, axe: 1.2, knife: 1.15, pick: 1.25 };
const seat = (inst, n, o) => { const it = hold(PROPS[n](o), inst.B, 'Right', V(0, .088, .03), [LEAN[n] || Math.PI / 2, 0, 0]); it.userData.n = n; return it; };
// a tool for one job: put it in the right hand, get back the way to put it away
export function grip(inst, n) { const old = inst.right; if (old) old.visible = false; const it = inst.right = seat(inst, n); if (UPRIGHT[n]) stand(inst, 'right', n); fists(inst); return () => { it.removeFromParent(); if (inst.right === it) inst.right = old; if (old) old.visible = true; fists(inst); }; }
/* ---------- putting a person together ---------- */
// eyes are marked (alpha .7), so that film.js keeps them cream and dark and never prints them red
// the eye, painted clean: cream white, dark brown iris, one glint
const eyeTex = (k = 1, sh = 1, ring = '#1c0f08', iris = '#3a2010') => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), dot = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }; g.fillStyle = '#d8ccb4'; g.fillRect(0, 0, 256, 256); dot(128, 128, 32 * k, ring); dot(128, 128 + 3 * k, 26 * k, iris); dot(128, 128, (sh > 1 ? 18 : 15) * k, '#0a0605'); dot(128 - 9 * k, 128 - 10 * k, 6 * k * sh, '#fff4dc'); if (sh > 1) dot(128 + 10 * k, 128 + 11 * k, 3.2 * k, '#d9b48a'); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; return t; };
const mats = {}, eyeM = (id = 'eye', ...t) => mats[id] ||= (() => { const m = new THREE.MeshStandardMaterial({ map: eyeTex(...t), color: id === 'eye' ? 0xe8e2d8 : 0xffffff, roughness: .6 }); if (id === 'kideye') { m.color.set(0xe6d6b8); m.emissive.set(0xffd49a); m.emissiveMap = m.map; m.emissiveIntensity = .34; } m.defines.EYE = ''; m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\nif (uFlat.x > .5) gl_FragColor.a = .7;'); }; m.customProgramCacheKey = () => 'eye'; return m; })(), kidEye = () => eyeM('kideye', 2.0, 1.5, '#160801', '#4a1c06'), hairM = () => mats.hair ||= rim(new THREE.MeshStandardMaterial({ vertexColors: true, map: curlTex(), bumpMap: curlTex(), bumpScale: 7, roughness: .9, side: THREE.DoubleSide }), .5);
const clothM = l => l ? mats.lea ||= rim(clothMat({ map: null, roughness: .55, bumpScale: .4 }), .45) : mats.clo ||= rim(clothMat(), .5);
// a child's skin: the grown texture almost painted over with its own cheek colour
const kidSkin = c => mats['kt' + c.tex] ||= (() => { const im = texes[c.tex].image, w = 512, v = document.createElement('canvas'); v.width = v.height = w; const g = v.getContext('2d'); g.drawImage(im, 0, 0, w, w); const bd = bodies[c.body], t = bd.top, P = t.P, uv = bd.skin.geometry.attributes.uv, m = [0, 0, 0]; let n = 0; for (let i = 0; i < t.map.length; i++) { const j = t.map[i] * 3, x = Math.abs(P[j]), y = P[j + 1] - t.head.ny; if (Math.abs(y - .085) < .012 && x < .03 && P[j + 2] > .05) { const d = g.getImageData(uv.getX(i) * w | 0, uv.getY(i) * w | 0, 1, 1).data; for (let k = 0; k < 3; k++) m[k] += d[k]; n++; } } g.globalAlpha = .86; g.fillStyle = `rgb(${m.map(q => q / Math.max(1, n) | 0)})`; g.fillRect(0, 0, w, w); const q = new THREE.CanvasTexture(v); q.colorSpace = THREE.SRGBColorSpace; q.flipY = false; return q; })();
const skinM = c => mats[c.tex + c.tint + (c.old || 0) + (c.kid || 0)] ||= rim(new THREE.MeshStandardMaterial({ map: c.kid ? kidSkin(c) : texes[c.tex], normalMap: texes[c.body + (c.old ? '_old_n' : '_n')], normalScale: new THREE.Vector2(...(c.old ? [1, -1] : c.kid ? [.2, -.2] : [.8, -.8])), color: c.tint, roughness: c.body === 'man' ? .52 : c.kid ? .85 : .56, vertexColors: !!c.kid }), .75, 1);
const skirts = {};
// a child's face: bigger eyes, and brows that are thin, high and open instead of stern. f moves a point given in body space
const kidGeo = {}, reshape = (id, bd, geo, f) => kidGeo[id] ||= (() => { const g = geo.clone(), p = g.attributes.position.clone(), v = V(), back = bd.toBind.clone().invert(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(back); f(v); v.applyMatrix4(bd.toBind); p.setXYZ(i, v.x, v.y, v.z); } g.setAttribute('position', p); return g; })();
const kidFace = (bd, inst, c, pin, M, front) => { M.eyes.visible = M.brows.visible = false; const h = bd.top.head, { ex, ey, R, open } = KID, ink = mats.kidink ||= mat(0x140b07, .95), skin = kidLid(c), f = c.face || {};
  { const g = mats.kidnoseG ||= new THREE.SphereGeometry(.0128, 24, 18), y = .001, m = new THREE.Mesh(g, skin); m.position.set(0, h.ny + y, kidSurf(0, y) + .0030); m.scale.set(1.18, .92, .95); pin(m, 'Head'); }
  for (const s of [1, -1]) { const y = .016, m = new THREE.Mesh(kidEar(), skin); m.position.set((kidWide(y) + .013) * s, h.ny + y, -.004); m.rotation.set(0, .55 * s, -.16 * s); pin(m, 'Head'); }
  // the mouth: one ink line, corners up or down (smile), that opens into an oval when he talks (morph 0)
  { const { smile = 0 } = f, w = .0165, P = [], Q = [], I = [], N = 20, put = (x, y, o) => o.push(x, h.ny + y, Math.max(front(x, h.ny + y), kidSurf(x, y) - .02) + .0012); for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, mid = -.0345 + smile * (u * u - .4), th = .0013 * Math.sqrt(Math.max(.12, 1 - u * u)), o = Math.sqrt(Math.max(0, 1 - u * u)); for (const s of [1, 0, -1]) { put(u * w, mid + s * th, P); put(u * w * .8, mid * (1 - o) - .0365 * o + s * (th * .5 + .0095 * o), Q); } if (i < N) for (const k of [0, 1]) { const a = i * 3 + k; I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.morphAttributes.position = [new THREE.Float32BufferAttribute(Q, 3)]; g.computeVertexNormals(); const m = new THREE.Mesh(g, mats.kidmouth ||= mat(0x2a0d08, .95)); pin(m, 'Head'); inst.mouth = [m]; }
  inst.balls = []; inst.lids = []; for (const s of [1, -1]) { const e = new THREE.Mesh(kidPatch(s, h.ny), kidEye()); pin(e, 'Head'); inst.balls.push(e); const l = new THREE.Mesh(kidPatch(s, h.ny, 1), skin); pin(l, 'Head'); l.slide = 1; inst.lids.push(l);
    // the brow: a thick brush stroke that follows the forehead. up: how high, tilt: inner end raised (worry), arch
    const { up = .0390, tilt = .30, arch = .010, thick = .0062, len = .030 } = f, P = [], N = 12; for (let i = 0; i <= N; i++) { const u = i / N * 2 - 1, x = ex + u * len, y = ey + up - u * tilt * len + arch * (1 - u * u); P.push(V(x * s, h.ny + y, kidSurf(x, y) + .0012)); }
    const cv = new THREE.CatmullRomCurve3(P), tb = new THREE.TubeGeometry(cv, 22, 1, 8), p = tb.attributes.position, q = V(); for (let i = 0; i <= 22; i++) { const u = i / 22, w = thick * (.42 + .75 * Math.sin(Math.PI * Math.min(1, u * .82 + .16)) ** .7) * (u > .97 || u < .03 ? .45 : 1); cv.getPointAt(u, q); for (let j = 0; j <= 8; j++) { const k = i * 9 + j; p.setXYZ(k, q.x + (p.getX(k) - q.x) * w, q.y + (p.getY(k) - q.y) * w, q.z + (p.getZ(k) - q.z) * w * .6); } } tb.computeVertexNormals(); const b = new THREE.Mesh(tb, ink); b.castShadow = false; pin(b, 'Head'); } };
// an eye is not a ball: it is a low dome laid on the curve of the face, so nothing sticks out from the side. lid: the same patch, a little higher, that slides down (morph 0 = shut)
const kidPatch = (s, ny, lid) => mats['kp' + s + (lid || 0)] ||= (() => { const { ex, ey, R, open } = KID, A = 40, C = 14, P = [], Q = [], uv = [], I = [], hi = lid ? .0012 : 0, rr = open * (lid ? 1.03 : 1), at = (x, y, o) => { const q = Math.hypot(x, y) / open, X = ex + x, Y = ey + y; o.push(X * s, ny + Y, kidSurf(X, Y) + hi + (q < 1 ? .0042 * Math.sqrt(1 - q * q) : 0) - .0012 - (q > .97 ? .003 * (q - .97) / .06 : 0)); };
  for (let c = 0; c <= C; c++) for (let a = 0; a <= A; a++) { const t = a / A * Math.PI * 2, q = c / C * rr, x = Math.cos(t) * q, y = Math.sin(t) * q; if (lid) { const w = Math.sqrt(Math.max(0, rr * rr - x * x)), k = (y / (w || 1) + 1) / 2, edge = .70 * w - .10 * (rr - w); at(x, edge + (w - edge) * k, P); at(x, y, Q); } else at(x, y, P); uv.push(.5 + (x + .0022) * s / R * .5, .5 - (y + .0005) / R * .5); if (c < C && a < A) { const i = c * (A + 1) + a, j = i + A + 1; s > 0 ? I.push(i, j, i + 1, j, j + 1, i + 1) : I.push(i, i + 1, j, j, i + 1, j + 1); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(lid ? uv.map(() => .5) : uv, 2)); g.setIndex(I); if (lid) g.morphAttributes.position = [new THREE.Float32BufferAttribute(Q, 3)]; g.computeVertexNormals(); return g; })();
const kidEar = () => mats.kidearG ||= (() => { const g = new THREE.SphereGeometry(1, 28, 20), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), q = Math.hypot(x, y), dent = z > 0 ? .95 * Math.max(0, 1 - (q / .80) ** 4) : 0; p.setXYZ(i, x * .0265 * (1 + .14 * y), y * .0330, z * .0125 - dent * .0125); } g.computeVertexNormals(); return g; })();
const kidLid = c => mats['kl' + c.tint] ||= rim(new THREE.MeshStandardMaterial({ map: kidSkin(c), color: c.tint, roughness: .9 }), .75, 1);
export function makePerson(who, o = {}) {
  const c = CAST[who]; if (!c) throw new Error('Nobody called ' + who); const bd = bodies[c.body], root = skClone(bd.root), M = {}; root.traverse(x => { if (x.isSkinnedMesh) M[x.name] = x; }); const mesh = M.skin, D = dress(bd, who, c);
  const B = {}; mesh.skeleton.bones.forEach(b => B[short(b.name)] = b); root.updateMatrixWorld(true);
  mesh.geometry = D.skin; mesh.material = skinM(c); M.eyes.material = eyeM(); M.brows.material = mat(c.greyBrow ? 0x8d8880 : c.brow ?? (c.kid ? 0x1c100a : 0x17110e), .95); for (const m of Object.values(M)) { m.frustumCulled = false; m.receiveShadow = true; } mesh.castShadow = true;
  const inst = { root, mesh, B, M_: M, clips: bd.clips, cast: c, jaws: [mesh], shirt: c.wear.some(w => w.cut === 'shirt' && (!w.tucked || who.includes('~'))) }; // over a loose shirt the arms hang free: a hand on the hip or crossed hands cut through the cloth
  mesh.updateMorphTargets(); const add = (geo, m) => { const s = new THREE.SkinnedMesh(geo, m); if (geo.morphAttributes.position) inst.jaws.push(s); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; mesh.parent.add(s); s.position.copy(mesh.position); s.quaternion.copy(mesh.quaternion); s.scale.copy(mesh.scale); s.bind(mesh.skeleton, mesh.bindMatrix); return s; };
  for (const p of D.parts) add(p.geo, p.hair ? hairM() : clothM(p.w.leather)); if (c.skirt) inst.cutSkirt = (skirts[who] ||= skirtGeo(bd, { figure: c.figure, ...c.skirt }));
  const lidM = mats['lid' + c.tint + c.tex] ||= mat(new THREE.Color(c.tex === 'man_light' ? 0xc99a80 : 0x8a5f45).multiply(new THREE.Color(c.tint)), .6), eye = bd.eye; inst.lids = [1, -1].map(s => { const l = new THREE.Mesh(eye.geo, lidM); l.position.set(eye.x * s, eye.y, eye.z); return l; }); inst.lid = c.old ? -.34 : c.kid ? -.84 : -.70; 
  const pin = (x, bone) => { root.add(x); root.updateMatrixWorld(true); B[bone].attach(x); }, h = bd.top.head;
  if (c.kid) kidFace(bd, inst, c, pin, M, D.skin.userData.front); else inst.lids.forEach(l => { pin(l, 'Head'); l.q0 = l.quaternion.clone(); });
  // an old scar, healed lighter than the skin: a thin raised line that follows the face. Only online players choose one
  if (c.cut) { const S = [[[.043, .078], [.036, .058], [.034, .046]], [[.066, .012], [.054, -.004], [.040, -.018]], [[-.034, .098], [-.012, .104], [.012, .096]], [[-.026, .026], [0, .021], [.027, .013]]][c.cut - 1], F = D.skin.userData.front, C2 = new THREE.CatmullRomCurve3(S.map(([x, y]) => V(x, y, 0))), P = C2.getSpacedPoints(14).map(q => V(q.x, h.ny + q.y, F(q.x, h.ny + q.y) - .0004)).filter(q => q.z > 0), cv = new THREE.CatmullRomCurve3(P), g = new THREE.TubeGeometry(cv, 24, 1, 6), a = g.attributes.position, q = V(); for (let i = 0; i <= 24; i++) { cv.getPointAt(i / 24, q); const w = .0036 * Math.sin(Math.PI * (.12 + .76 * i / 24)) * (.85 + .3 * Math.sin(i * 2.3)); for (let j = 0; j <= 6; j++) { const k = i * 7 + j; a.setXYZ(k, q.x + (a.getX(k) - q.x) * w, q.y + (a.getY(k) - q.y) * w, q.z + (a.getZ(k) - q.z) * w * .6); } } g.computeVertexNormals(); const m = new THREE.Mesh(g, mats['scar' + c.tint] ||= mat(new THREE.Color(0xffc4a4).multiply(new THREE.Color(c.tint)), .6)); pin(m, 'Head'); }
  if (c.hat && !o.nohat) { const t = hat(c.hat); t.position.set(0, h.y + .148 * h.s, h.z + .010); t.rotation.x = -.10; t.scale.setScalar(1.02); pin(t, 'Head'); inst.hat = t; }
  if (c.wear.some(w => w.cut === 'scarf')) { const w = c.wear.find(w => w.cut === 'scarf'), k = new THREE.Group(), m = rim(mat(w.color)), up = (w.up || .03) * .5; const bit = (x, y, z, sx, sy, sz, r) => { const q = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), m); q.position.set(x, y, z); q.scale.set(sx, sy, sz); q.rotation.z = r; q.castShadow = true; k.add(q); }; bit(0, 0, 0, .021, .017, .017, 0); bit(.030, .020, -.006, .030, .011, .010, .75); bit(-.028, .022, -.006, .028, .010, .010, -.85); bit(.028, -.004, -.004, .024, .008, .009, -.35); k.position.set(.028, h.y + .172 * h.s, h.z + .084 + up); k.rotation.x = -.35; pin(k, 'Head'); }
  if (c.beads && !o.nobeads) { const nk = bd.rest.Neck.p, g = new THREE.Group(), m = mats.bead ||= mat(0x9c1a12, .3), geo = mats.bg ||= new THREE.SphereGeometry(.0105, 7, 5), n = 34, im = new THREE.InstancedMesh(geo, m, n * c.beads), X = new THREE.Matrix4(); for (let r = 0; r < c.beads; r++) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, f = Math.max(0, Math.cos(a)); im.setMatrixAt(r * n + i, X.makeTranslation(Math.sin(a) * (.082 + r * .012), nk.y - .015 - (.075 + r * .045) * f ** 1.3 - .01 * Math.abs(Math.sin(a)), nk.z + .020 + Math.cos(a) * (.084 + .052 * f))); } im.castShadow = true; g.add(im); pin(g, 'Spine2'); inst.beads = g; }
  // a bandage: strips of raw cotton round the arm, the ribs or the ankle. The knife leaves a stain
  if (c.band) { const g = new THREE.Group(), m = mats.linen ||= rim(mat(0xe2d6ba)), [a, b, k, r, n] = { cut: ['LeftArm', 'LeftForeArm', .62, .058, 4], rib: ['Spine1', 'Spine2', .3, .172, 5], ankle: ['RightLeg', 'RightFoot', .80, .056, 4] }[c.band], A = B[a].getWorldPosition(V()), Z = B[b].getWorldPosition(V()), d = Z.clone().sub(A), up = d.clone().normalize(), sc = root.getWorldScale(V()).x || 1; root.worldToLocal(A); root.worldToLocal(Z); d.copy(Z).sub(A); up.copy(d).normalize(); g.position.copy(A).addScaledVector(d, k); g.quaternion.setFromUnitVectors(V(0, 1, 0), up); for (let i = 0; i < n; i++) { const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, .030, 18, 1, true), m); t.position.y = (i - (n - 1) / 2) * .021; t.rotation.set(.10 * Math.sin(i * 2.1), i, .12 * Math.cos(i * 1.7)); t.castShadow = true; if (c.band === 'rib') { t.scale.set(1.08, 1, 1.0); t.position.z = .012; } g.add(t); } if (c.band === 'cut') { const s = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), mats.stain ||= mat(0x8a2418)); s.scale.set(.012, .022, .024); s.position.set(r - .004, 0, .006); g.add(s); } void sc; pin(g, a); }
  if (c.rope) { const p = D.parts.find(p => p.w.cut === 'trousers'), R = p.waist, m = mats.rope ||= mat(0x9a7c4c, 1), g = new THREE.Group(), pts = R.map(([x, y, z]) => V(x, y, z)), t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 48, .0085, 6, true), m); g.add(t); const f = pts.reduce((a, b) => b.z > a.z ? b : a); for (const [dx, l] of [[.02, .15], [-.012, .11]]) { const e = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(f.x, f.y, f.z + .006), V(f.x + dx, f.y - l * .4, f.z + .012), V(f.x + dx * 1.6, f.y - l, f.z + .004)]), 8, .0065, 5), m); g.add(e); } const k = new THREE.Mesh(new THREE.SphereGeometry(.015, 8, 6), m); k.position.set(f.x, f.y, f.z + .008); g.add(k); g.traverse(x => x.castShadow = true); pin(g, 'Hips'); }
  if (c.buttons) { const g = new THREE.Group(), m = mats.brass ||= mat(0xc9a24a, .35, { metalness: .8 }); for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(mats.bt ||= new THREE.SphereGeometry(.009, 8, 6), m); const y = 1.50 - i * .075, F = D.parts.filter(p => p.front).pop().front.filter(q => Math.abs(q[0] - y) < .03); b.position.set(0, y, Math.max(.1, ...F.map(q => q[1])) + .002); g.add(b); } pin(g, 'Spine1'); }
  if (o.cesto) { const g = new THREE.Group(), bk = mats.bsk ||= new THREE.MeshStandardMaterial({ map: clothMat().map, color: 0xc09a5c, roughness: 1, side: THREE.DoubleSide }), r = .15, b = new THREE.Mesh(new THREE.CylinderGeometry(r, r * .78, .19, 14, 1, true), bk), bt = new THREE.Mesh(new THREE.CircleGeometry(r * .8, 14), bk), im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.02, 0), mats.cherry ||= mat(0xb52418, .5), 70), X = new THREE.Matrix4(); bt.rotation.x = -Math.PI / 2; bt.position.y = -.09; const rm = new THREE.Mesh(new THREE.TorusGeometry(r, .009, 6, 20), bk); rm.rotation.x = Math.PI / 2; rm.position.y = .095;
    for (let i = 0; i < 70; i++) { const t = i * 2.4, q = Math.sqrt((i % 35) / 35) * r * .85; im.setMatrixAt(i, X.makeTranslation(Math.cos(t) * q, -.045 + (i / 70) * .13, Math.sin(t) * q)); } im.count = 0; const st = new THREE.Mesh(new THREE.TorusGeometry(.185, .010, 6, 28), mats.rope ||= mat(0x9a7c4c, 1)); st.rotation.x = Math.PI / 2; st.position.set(0, .06, -.20); st.scale.set(1, .85, 1); g.add(b, bt, rm, im, st); g.position.set(0, 1.0, .30); g.traverse(x => x.castShadow = true); im.frustumCulled = false; pin(g, 'Hips'); inst.cesto = g; g.fill = im; }
  if (o.right) inst.right = seat(inst, o.right, o);
  if (o.left) inst.left = hold(PROPS[o.left](o), B, 'Left', V(0, .09, .03), [Math.PI / 2, 0, 0]);
  // some things must stand upright in the hand: measure the pose they are used in and correct for it
  for (const side of ['left', 'right']) if (UPRIGHT[o[side]]) stand(inst, side, o[side]); fists(inst);
  if (c.head) B.Head.scale.setScalar(c.head); if (c.kid) { for (const n of ['LeftArm', 'RightArm']) B[n].position.multiplyScalar(.80); B.Neck.position.multiplyScalar(.90); B.Head.position.multiplyScalar(.50); for (const n of ['LeftHand', 'RightHand', 'LeftFoot', 'RightFoot']) B[n].scale.setScalar(1.08); M.brows.scale.setScalar(1); }
  root.scale.setScalar(HEIGHT * (o.size || c.size || 1)); root.userData.person = 1; if (inst.cutSkirt) drape(inst, bd, inst.cutSkirt, clothM()); return inst;
}
