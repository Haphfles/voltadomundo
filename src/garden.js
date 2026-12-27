// The garden: beds of earth where corn, beans, cassava and gourds grow by the real clock, also while the game is closed.
// A bed is { c: crop, t: when it was planted, w: when it was watered }. The same beds are used at home and in the online quilombos.
import * as THREE from 'three';
import { choose, wait, pop, spark } from './engine.js';
import * as S from './audio.js';
import { matte } from './world.js';
export const CROPS = {
  beans: { name: 'Beans', mins: 2, give: 3, food: 1, look: ['bush', .42, 3, 0x8fc05a] },
  corn: { name: 'Corn', mins: 5, give: 4, food: 1, look: ['corn', .95, 5] },
  gourd: { name: 'Gourds', mins: 8, give: 2, food: 0, look: ['fern', .8, 3, 0x9cc060] },
  cassava: { name: 'Cassava', mins: 15, give: 4, food: 2, look: ['coffeeBare', .85, 3, 0x9ed070] },
  okra: { name: 'Okra', mins: 4, give: 4, food: 1, look: ['bush', .52, 3, 0xa8c878] },
};
export const BEDS = Array.from({ length: 8 }, (_, i) => ({ x: 5.0 + (i % 4) * 1.9, z: 14.6 + (i >> 2) * 2.7 }));
// 0 = just planted, 1 = ready. Water makes the rest of the time count half as much again
export const growth = (b, now = Date.now()) => b?.c ? Math.min(1, Math.max(0, now - b.t + (b.w ? (now - b.w) * .5 : 0)) / (CROPS[b.c].mins * 60000)) : 0;
export const minutes = (b, now = Date.now()) => Math.max(1, Math.ceil((1 - growth(b, now)) * CROPS[b.c].mins / (b.w ? 1.5 : 1)));

// draws the beds. get() returns the list of beds, clock() the time
export function garden(w, get, clock = Date.now, at = BEDS) { const earth = matte(0x5a3a22), wet = matte(0x3a2415), rim = matte(0x7a5534), beds = at.map(({ x, z }) => { const g = w.group(x, z), m = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 8, 0, 6.3, 0, 1.57), earth); m.scale.set(.82, .2, .95); m.receiveShadow = true; g.add(m); for (const s of [-1, 1]) g.box(s * .84, .05, 0, .06, .14, 1.7, rim); for (const s of [-1, 1]) g.box(0, .05, s * .86, 1.7, .14, .06, rim); return { x, z, g, m, c: null, leaf: null, fruit: null }; });
  const clear = b => { for (const n of ['leaf', 'fruit']) if (b[n]) { w.scene.remove(b[n]); b[n] = null; } }; let t = 1;
  const draw = () => { const L = get(), now = clock(); beds.forEach((b, i) => { const d = L[i], c = d?.c || null, k = growth(d, now); b.m.material = d?.w && k < 1 ? wet : earth; if (c !== b.c) { clear(b); b.c = c; if (c) { const [kind, s, n, tint] = CROPS[c].look, y = w.h(b.x, b.z), G = b.leaf = new THREE.Group(), pts = Array.from({ length: n }, (_, j) => [b.x + (n > 3 ? (j % 2 - .5) * .7 : 0), b.z + (j / (n - 1) - .5) * 1.25, s * (.88 + (j * 7 % 5) * .05)]); G.position.set(b.x, y + .12, b.z); for (const q of w.plant(kind, pts, { tint })) { q.position.set(-b.x, -y, -b.z); G.add(q); } w.add(G);
          const F = b.fruit = new THREE.Group(); F.position.set(b.x, y + .1, b.z); if (c === 'gourd') for (const [x, z, r] of [[.3, .5, .17], [-.32, .1, .2], [.22, -.45, .15]]) { const q = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), matte(0xc08a44)); q.position.set(x, r + .06, z); q.scale.y = 1.15; q.castShadow = true; F.add(q); } if (c === 'corn') for (let j = 0; j < 5; j++) { const q = new THREE.Mesh(new THREE.CapsuleGeometry(.045, .15, 4, 8), matte(0xe8c040)); q.position.set((j % 2 - .5) * .7 + .09, .95 + (j % 3) * .1, (j / 4 - .5) * 1.25); q.rotation.z = -.35; F.add(q); } if (c === 'beans') for (let j = 0; j < 9; j++) { const q = new THREE.Mesh(new THREE.CapsuleGeometry(.022, .12, 3, 6), matte(0xb8402a)); const a = j * 2.4; q.position.set(Math.cos(a) * .3, .3 + (j % 3) * .08, (j % 3 - 1) * .55 + Math.sin(a) * .25); q.rotation.z = .4; F.add(q); } if (c === 'okra') for (let j = 0; j < 9; j++) { const q = new THREE.Mesh(new THREE.ConeGeometry(.028, .17, 5), matte(0x7f9f3e)); const a = j * 2.4; q.position.set(Math.cos(a) * .3, .5 + (j % 3) * .07, (j % 3 - 1) * .55 + Math.sin(a) * .22); q.castShadow = true; F.add(q); } if (c === 'cassava') for (let j = 0; j < 3; j++) { const q = new THREE.Mesh(new THREE.CapsuleGeometry(.06, .3, 4, 8), matte(0x8a5a38)); q.position.set(.3 - j * .3, .1, (j - 1) * .5); q.rotation.set(1.3, j, .4); F.add(q); } w.add(F); } }
      if (b.leaf) { b.leaf.scale.setScalar(.12 + .88 * k ** .8); b.fruit.visible = k >= 1; } }); }; draw(); w.ticks.push(d => { if ((t += d) > .5) { t = 0; draw(); } }); return { beds, draw }; }

// what somebody can do at each bed right now
export function chores(get, clock = Date.now, at = BEDS) { const L = get(), now = clock(); return at.map((q, i) => { const b = L[i], k = growth(b, now), n = b?.c && CROPS[b.c].name; return { at: { ...q, dim: 1 }, id: 'bed', i, r: 1.35, act: !b?.c ? 'plant' : k >= 1 ? 'pick' : b.w ? 'wait' : 'water', label: !b?.c ? 'Plant something' : k >= 1 ? `Harvest: ${n}` : b.w ? `${n}, ready in ${minutes(b, now)} min` : `Water: ${n}, ready in ${minutes(b, now)} min`, ...(i === 1 ? { tag: 'Garden', top: 1.9 } : {}) }; }); }
export const state = (get, clock) => chores(get, clock).map(c => c.label).join();
export async function pickCrop(okra = 1) { const ks = Object.keys(CROPS).filter(k => okra || k !== 'okra'), i = await choose('What do you plant?', 'It grows by the real clock, also while you are away. Water makes it faster.', [...ks.map(k => ({ label: CROPS[k].name, sub: `Ready in ${CROPS[k].mins} min. ${{ beans: 'For the pot, or the market', corn: 'For the pot, or the market', gourd: 'The belly of a berimbau', cassava: 'Slow, and it feeds twice as many', okra: 'For the caruru. Its seeds crossed the ocean' }[k]}` })), { label: 'Not now' }]); return ks[i] || null; }
// the body bends down, then something happens to the bed
export async function bend(w, p, q, water, tool = 'knife') { const br = p.brain, off = p.tool(water ? 'gourd' : tool); p.brain = null; p.face(q); p.loop(water ? 'pour' : tool === 'hoe' ? 'rake' : 'pick'); await wait(.6); S.sfx(water ? 'splash' : 'pick', .7); if (water) spark({ x: q.x, y: w.h(q.x, q.z) + .35, z: q.z }, 0xa8d8f0, 12, .6); await wait(.7); if (!water) S.sfx('pick'); off(); p.brain = br; p.loop('idle'); }
export const gain = (p, c) => pop(`+${CROPS[c].give} ${c}`, p);
