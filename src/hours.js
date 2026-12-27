// The hour of the day. The places where you live and play (your quilombo, the city, the street roda, the free roda) have the light of the real hour in Brazil.
// The chapters of the story keep the hour they were written for.
import * as THREE from 'three';
import { rnd, tex, time } from './world.js';
import { INKS } from './inks.js';
import * as S from './audio.js';
// Brasília time is three hours behind Greenwich all year. at: a fixed hour, for tests. skew: how wrong the clock of this computer is, as the server sees it
export const HOURS = { at: null, skew: 0 };
const ms = () => Date.now() + HOURS.skew - 108e5;
export const inBrazil = () => HOURS.at ?? ms() % 864e5 / 36e5;
export const clockText = () => { const m = Math.floor(inBrazil() * 60); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
// in December the sun is up from 5:15 to 18:55, in June from 6:45 to 17:30. The keys below are written for a day from 6 to 18
export function sunHour(h = inBrazil(), day = Math.floor(ms() / 864e5 % 365.25)) { const c = Math.cos((day - 355) / 365.25 * 2 * Math.PI), up = 6 - .75 * c, down = 18.2 + .7 * c; return h < up ? h / up * 6 : h < down ? 6 + (h - up) / (down - up) * 12 : 18 + (h - down) / (24 - down) * 6; }
const C = c => new THREE.Color(c), base = { sky: 0xbfd8ff, gr: 0x8a7350, cloud: .6, stars: 0, near: 32, far: 165 };
const h = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255], ink = (a, b, c, print, lit) => ({ ink: h(a), mid: h(b), hi: h(c), print, lit });
const soft = { lift: [.0, .004, .03], gain: [1.02, 1.0, .96], sat: 1.02, con: .16, exp: 1.42, haze: .4, rays: .6, vig: .36, bloom: .6 };
const night = { ...base, dark: 1, rimC: 0xa8c4ff, rimI: 1.5, grade: { ...soft, lift: [.0, .01, .04], gain: [.98, 1.0, 1.02], sat: .96, rays: .2, haze: .2, bloom: .8, ...ink(0x080b18, 0x35506e, 0xf2dfb0, .34, 1.5) }, sun: [22, 26, 16], sunC: 0xaec4f0, sunI: 2.1, sky: 0x9aa8dc, gr: 0x4c4c60, amb: 1.7, top: 0x0b1230, hor: 0x3c5078, fog: 0x2c3a58, stars: .9, cloud: .35, hill: 0x18243c, far_: 0x24304e };
const dawn = { ...base, dark: .45, rimC: 0xffdcc0, rimI: 1.4, grade: { ...soft, exp: 1.3, ...ink(0x15101c, 0xb0705a, 0xfde8c8, .3, 1.2) }, sun: [38, 14, 10], sunC: 0xffc8a0, sunI: 2.7, sky: 0xc4c4e8, gr: 0x7a6a64, amb: 1.8, top: 0x6c80b0, hor: 0xf8c09a, fog: 0xd8bcb0, stars: .1, hill: 0x56648a, far_: 0x7a7c9c };
const day = { ...base, dark: 0, look: 'day', rimC: 0xfff0c8, rimI: 1.5, grade: { lift: [.0, .016, .012], gain: [1.04, 1.02, .92], sat: 1.1, con: .2, exp: 1.06, haze: .45, rays: .8, vig: .34, bloom: .55 }, sun: [34, 25, 22], sunC: 0xffe2b0, sunI: 3.7, amb: 1.15, near: 34, far: 170, hill: 0x467c78, far_: 0x6f94a0 };
const gold = { ...base, dark: .4, look: 'eve', rimC: 0xffcf90, rimI: 1.6, grade: soft, sun: [-40, 17, -14], sunC: 0xffc88a, sunI: 3.0, sky: 0xc0bce0, gr: 0x7a6a5c, amb: 2.2, stars: 0, cloud: .7, hill: 0x4a4860, far_: 0x64506a };
const red = { ...base, dark: .75, look: 'dusk', rimC: 0xffa060, rimI: 1.9, grade: { lift: [.02, -.004, .035], gain: [1.08, .97, .88], sat: 1.0, con: .16, exp: 1.42, haze: .55, rays: .7, vig: .42, bloom: .8 }, sun: [-40, 11, -14], sunC: 0xff9450, sunI: 3.3, sky: 0xb4a8d8, gr: 0x7a564c, amb: 2.1, near: 28, far: 150, stars: .2, cloud: .8, hill: 0x3c3450, far_: 0x4a3650 };
const violet = { ...base, dark: .95, rimC: 0xe0b0d0, rimI: 1.5, grade: { ...soft, ...ink(0x0e0a1a, 0x6a4468, 0xf6d8b0, .33, 1.4) }, sun: [-10, 26, -4], sunC: 0xc8a8d8, sunI: 1.1, sky: 0xa8a0d8, gr: 0x5c4c5c, amb: 2.1, top: 0x1c1c48, hor: 0xb0606a, fog: 0x6c4c64, stars: .5, cloud: .6, hill: 0x2a2744, far_: 0x36304e };
const full = o => { const l = INKS[o.look]; if (!l) return o; const { disc, discC, ...q } = l; void disc; void discC; return { ...o, ...q, grade: { ...o.grade, ...q.grade } }; };
// the bright day of the city has its own sky, and each quilombo its own
const DAY = { land: full(day), city: { ...full({ ...day, look: 'city', rimC: 0xffeccc, rimI: 1.3, grade: { ...day.grade, lift: [.0, .02, .03], sat: .98, con: .24, exp: 1.08, haze: .35, rays: .6 }, sun: [-9, 38, 20], sunC: 0xffe0ac, sunI: 3.9, amb: 1.75, near: 40, far: 210, hill: 0x4f7484, far_: 0x4f7484 }) } };
const G_ = full(gold), R_ = full(red), keys = (kind, tint) => { const D0 = { ...DAY[kind], ...tint }, city = kind === 'city', D = { ...D0, grade: { ...D0.grade, print: city ? .3 : .36, mid: h(city ? 0xb8693c : 0xb0883a), exp: city ? 1.22 : 1.12 } };
  // the morning: clear and a little cool, with long shadows from the other side
  const M = { ...D, rimC: 0xffecd0, sun: city ? [12, 24, 34] : [40, 19, 14], sunC: 0xffdcb4, sunI: 3.3, sky: 0xcfe0ff, amb: city ? 1.9 : 1.4, top: city ? 0x4a98a4 : 0x7fa6b0, hor: 0xfbe6bc, fog: city ? 0xe4d6bc : 0xdcd6bc, grade: { ...D.grade, print: .27, mid: h(0xa08a5c), hi: h(0xfdf0cc), exp: 1.16, sat: 1.04 } };
  return [[0, night], [4.9, night], [6.1, dawn], [7.4, M], [8.8, M], [11, D], [15.2, D], [16.8, G_], [17.6, R_], [18.15, R_], [18.8, violet], [19.7, night], [24, night]]; };
const COL = new Set(['sunC', 'sky', 'gr', 'top', 'hor', 'fog', 'rimC', 'hill', 'far_']), lerp = (a, b, k) => a + (b - a) * k;
const mix = (a, b, k) => { const o = {}; for (const n of Object.keys(b)) { const x = a[n], y = b[n]; o[n] = n === 'grade' ? mix(x, y, k) : COL.has(n) ? C(x).lerp(C(y), k) : Array.isArray(y) ? y.map((v, i) => lerp(x[i], v, k)) : typeof y === 'number' ? lerp(x ?? y, y, k) : y; } return o; };
export function lightAt(t, kind, tint) { const K = keys(kind, tint), i = Math.max(1, K.findIndex(k => k[0] >= t)), [a, A] = K[i - 1], [b, B] = K[i], k = (t - a) / (b - a || 1), o = mix(A, B, k * k * (3 - 2 * k)); delete o.look;
  // the big flat disc: the sun from the right side of the picture to the left, then the moon the same way. Each goes under the hills before the other comes up
  const sun = t > 5.2 && t < 18.9, s = (t - 6) / 12, m = ((t + 24 - 18.9) % 24) / 10.3; o.disc = sun ? [.8 - 1.12 * s, Math.sin(s * Math.PI) * .85 + .1, -1, .2] : [.62 - 1.1 * m, Math.sin(m * Math.PI) * .6 - .1, -1, .13]; o.discC = sun ? [1.6, lerp(1.12, 1.42, 1 - o.dark), lerp(.62, .92, 1 - o.dark)] : [1.0, 1.06, .86]; if (kind === 'city') { o.amb *= 1 + .25 * o.dark; o.near *= 1.2; o.far = Math.max(o.far, 185); } return o; }
// give a place the light of the hour, and keep it moving. sound: what is heard by day
export function follow(w, kind = 'land', tint = {}, sound = 'day', at) { const now = () => lightAt(at ?? sunHour(), kind, tint); let t = 0, was = ''; w.light_(now()); w.live = 1; w.noon = f => { w.relight(lightAt(11, kind, tint)); try { return f(); } finally { w.relight(now()); } };
  // the lamps of the street, and fireflies in the grass
  if (kind === 'city') { for (const [x, y, z, s] of [[5.7, 2.6, 7.9, 1], [-5.7, 2.6, -1.9, 1.15], [0, 3.2, -16.6, 1.4]]) { const l = new THREE.PointLight(0xffb060, 0, 22, 1.5); l.position.set(x, y, z); w.add(l); w.ticks.push(() => l.intensity = 34 * s * Math.max(0, w.dark - .5) * 2); } }
  else { const g = new THREE.BufferGeometry(), P = [], m = new THREE.PointsMaterial({ size: .075, color: 0xd8ff7a, transparent: true, opacity: 0, map: tex.glow(), depthWrite: false, blending: THREE.AdditiveBlending }); for (let i = 0; i < 170; i++) { const a = rnd(0, 6.283), r = rnd(9, 34), x = Math.cos(a) * r, z = Math.sin(a) * r; P.push(x, w.h(x, z) + rnd(.3, 2.2), z); } g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); const f = new THREE.Points(g, m); f.frustumCulled = false; w.add(f); w.ticks.push(() => { f.visible = w.dark > .8; m.opacity = Math.max(0, w.dark - .8) * 5 * (.5 + .4 * Math.sin(time.value * 1.8)); f.position.y = Math.sin(time.value * .4) * .25; }); }
  w.ticks.push(dt => { if ((t -= dt) > 0 && HOURS.at === was) return; t = 3; was = HOURS.at; w.relight(now()); if (w.heard) S.ambience(w.dark > .7 ? 'night' : sound); }); return w; }
