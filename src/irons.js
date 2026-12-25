// Irons: a ring on each wrist, a short chain between them, and longer chains from one person to the next.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), MAX = 900;
export function irons(w) {
  const iron = new THREE.MeshStandardMaterial({ color: 0x5a5552, roughness: .5, metalness: .3 }), ring = new THREE.TorusGeometry(.039, .0125, 6, 16).rotateX(Math.PI / 2), lg = new THREE.TorusGeometry(.020, .0068, 5, 9).scale(1.5, 1, 1);
  const links = new THREE.InstancedMesh(lg, iron, MAX); links.count = 0; links.frustumCulled = false; links.castShadow = true; w.add(links);
  const strands = [], cuffs = new Map(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), r = new THREE.Quaternion(), X = V(1), one = V(1, 1, 1), a = V(), b = V(), c = V(), d = V(), at = (A, s, v) => A.p.B[s + 'Hand'].getWorldPosition(v);
  // A, B: actors. sa, sb: which wrist. len: how long the chain is, in metres
  const strand = (A, sa, B, sb, len) => { const s = { A, B, sa, sb, len }; strands.push(s); return s; };
  w.ticks.push(() => { let n = 0; for (const s of strands) { if (!s.A.root.visible || !s.B.root.visible) continue; at(s.A, s.sa, a); at(s.B, s.sb, b); const D = a.distanceTo(b), L = Math.max(s.len, D), k = Math.ceil(L / .046), sag = .46 * Math.sqrt(Math.max(0, L * L - D * D)), p = (t, v) => { v.lerpVectors(a, b, t); v.y = Math.max(.02 + w.h(v.x, v.z), v.y - sag * 4 * t * (1 - t)); return v; };
      for (let i = 0; i < k && n < MAX; i++) { p((i + .5) / k, c); p((i + .6) / k, d).sub(c).normalize(); q.setFromUnitVectors(X, d); r.setFromAxisAngle(X, i % 2 * Math.PI / 2 + .4); links.setMatrixAt(n++, M.compose(c, q.multiply(r), one)); } }
    links.count = n; links.instanceMatrix.needsUpdate = true; });
  return {
    cuff(A) { const size = A.o.size || A.p.cast.size || 1, rs = ['Left', 'Right'].map(s => { const h = A.p.B[s + 'Hand'], m = new THREE.Mesh(ring, iron), k = size / h.getWorldScale(V()).x; m.scale.set(k, k * 1.5, k); m.castShadow = true; h.add(m); return m; }); A.bound = 1; A.rest = 'cuffed'; A.cur && A.loop('idle', 0, Math.random()); cuffs.set(A, { rs, s: strand(A, 'Left', A, 'Right', .20 * size + .03) }); return A; },
    link: (A, B, len = 1.5) => strand(A, 'Left', B, 'Right', len),
    // open: the irons come off and lie on the ground
    free(A) { const c = cuffs.get(A); if (!c) return; cuffs.delete(A); c.rs.forEach(m => m.removeFromParent()); for (let i = strands.length; i--;) if (strands[i].A === A || strands[i].B === A) strands.splice(i, 1); A.bound = 0; A.rest = null; const g = w.group(A.x + Math.sin(A.yaw) * .3, A.z + Math.cos(A.yaw) * .3, .7); for (const s of [-1, 1]) { const m = new THREE.Mesh(ring, iron); m.position.set(s * .09, .013, s * .03); m.castShadow = true; g.add(m); } for (let i = 0; i < 6; i++) { const m = new THREE.Mesh(lg, iron); m.position.set(-.055 + i * .022, .012, .03 * Math.sin(i * 1.7)); m.rotation.set(Math.PI / 2, 0, i * .9); g.add(m); } return g; },
  }; }
