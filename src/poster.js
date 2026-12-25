// The opening screen, composed like a film poster: a huge sun, the man upside down in an aú, and the boy he was, looking up at him.
import * as THREE from 'three';
import { World, fbm, time, rnd } from './world.js';
import { G, Actor, shot } from './engine.js';
import * as S from './audio.js';
const C = c => new THREE.Color(c);
export async function poster(E) {
  const w = new World({ size: 30, h: (x, z) => .5 - Math.max(0, -z - 1) ** 2 * .02 - Math.max(0, z - 1.5) * .16 - Math.abs(x) * .035 + (fbm(x * .5 + 9, z * .5) - .5) * .16 }); G.player = null;
  w.real = 1; w.light({ sun: [.3, 4.2, -60], sunC: 0x4a1408, sunI: 9, sky: 0xc2402a, gr: 0x240806, amb: .16, top: 0x4a0a12, hor: 0xd23a16, fog: 0xd8481f, near: 14, far: 110, cloud: .35, rimC: 0xffb060, rimI: 2.2, grade: { exp: 1, sat: 1.12, con: .3, haze: 0, rays: 0, vig: .42, bloom: .5, grain: .06, lift: [.02, 0, .01] } });
  w.ground((x, z) => C(0x2a0d0a)); w.hills(0x2a070c, 190, 9, 2); E.world(w);
  // the sun: flat like ink on paper, a little paler at the top
  const sun = new THREE.Mesh(new THREE.CircleGeometry(1, 96), new THREE.ShaderMaterial({ fog: false, depthWrite: false, uniforms: { t: time }, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 p; void main(){ vec3 c = mix(vec3(1.25, .22, .05), vec3(1.5, .82, .3), smoothstep(-.75, .8, p.y)); gl_FragColor = vec4(c, 1.); }' })); sun.renderOrder = 1; w.add(sun);
  const man = new Actor('hero3', .45, 0, { yaw: 0, extra: 1 }), boy = new Actor('hero0', -1.4, .25, { yaw: Math.PI / 2 - .25, extra: 1, size: .66 }); boy.gaze = man;
  // he never lands: the wheel turns slowly through its highest point and back
  man._go('au', 0); man.cur.setLoop(THREE.LoopOnce); man.cur.timeScale = 0; man.state = 'hold'; const d = man.p.clips.au.duration; let t = 0; w.ticks.push(dt => { t += dt; man.cur.time = d * (POSE + .03 * Math.sin(t * .42)); });
  const g = []; for (let i = 0; i < 260; i++) { const x = rnd(-14, 14), z = rnd(-3, 5); if (Math.abs(x) < 2.7) continue; g.push([x, z, rnd(.6, 1.5), rnd(0, 6)]); } w.plant('grass', g);
  w.plant('palm', [[-5.3, -7, .62, 1], [-7.6, -10, .8, 3], [7.4, -9, .7, 2]]);
  w.scene.traverse(m => { if (m.isInstancedMesh) { const o = m.material; m.material = new THREE.MeshBasicMaterial({ color: 0x1c0607, map: o.map, alphaTest: o.alphaTest, side: o.side }); } });
  // embers from a fire nobody sees
  const n = 70, P = new Float32Array(n * 3), q = Array.from({ length: n }, () => [rnd(-7, 7), rnd(0, 6), rnd(-3, 4), rnd(.12, .4), rnd(0, 6)]), b = new THREE.BufferGeometry(); b.setAttribute('position', new THREE.BufferAttribute(P, 3)); const em = new THREE.Points(b, new THREE.PointsMaterial({ color: C(0xff9a40).multiplyScalar(1.3), size: .026, transparent: true, opacity: .9, depthWrite: false })); em.frustumCulled = false; w.add(em); w.ticks.push(() => { q.forEach((e, i) => { const k = (e[1] + time.value * e[3]) % 6; P[i * 3] = e[0] + Math.sin(k * 1.3 + e[4]) * .4; P[i * 3 + 1] = k; P[i * 3 + 2] = e[2]; }); b.attributes.position.needsUpdate = true; });
  // the picture is measured from the title: the two of them always stand just above it, on every screen
  const bill = document.querySelector('#menu .bill'); let was = ''; const frame = () => { const W = innerWidth, H = innerHeight, f = Math.min(.58, Math.max(.24, bill.offsetTop / H - .015)), k = [W, H, f.toFixed(3)].join(); if (k === was) return; was = k;
    const tall = H > W, tan = Math.tan((tall ? 28 * 1.35 : 27) * Math.PI / 360), d = tall ? Math.max(9, Math.min(16, 1.4 / f / tan)) : H < 460 ? 9.6 : 8 * Math.max(1, .5 / f), V = 2 * tan, look = .5 + (f - .5) * V * d, c = [0, .95], [R, sy] = tall ? [.5 * f, .68 * f] : [.37, .53 * f]; boy.x = tall ? -1.15 : -1.4;
    sun.scale.setScalar(R * V * 208); sun.position.set(tall ? 1 : 3, .95 + (look - .95) / d * 208 + (.5 - sy) * V * 208, -200); shot([...c, d + .4, 0, look, 0], [...c, d, 0, look, 0], 60, tall ? 28 : 27, 0); };
  frame(); w.ticks.push(frame);
  S.ambience('night'); S.play('berimbau', .5);
}
export const POSE = .592;
