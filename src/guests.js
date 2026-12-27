// A guest in somebody else's quilombo. What grows there is theirs: whoever is seen taking it becomes an enemy, and the people come running.
// The server decides who is seen (server/core.js). This page only shows it.
import { G, Actor, fighter, tip, pop } from './engine.js';
import * as S from './audio.js';
const MEN = ['amaro', 'tião', 'joaquim', 'bento'], NEAR = 56, PEACE = 4;
// bag: what I carry. people: how many live here. on: they are angry already
export function guests(w, { p, bag, send, people, on, busy }) { const X = { foe: on, men: [] }; let next = 3, down = 0; const load = () => Object.values(bag).reduce((a, b) => a + b, 0), up = () => X.men.filter(a => a.hp > 0 && !a.gone), note = (t, s = 9000) => { tip(t); setTimeout(() => G.world === w && tip(''), s); };
  const home = () => { const L = up(); X.men = []; for (const a of L) { a.team = 'none'; a.brain = null; a.goTo(0, 4, { sp: 2 }).then(() => a.remove()); setTimeout(() => !a.gone && a.remove(), 14000); } };
  const come = () => { const n = Math.min(4, 2 + Math.floor(people() / 40)), base = Math.atan2(-p.x, -p.z); for (let i = 0; i < n; i++) { const t = base + (i - (n - 1) / 2) * .5, a = new Actor(MEN[i], p.x + Math.sin(t) * 14, p.z + Math.cos(t) * 14, { team: 'foe', hp: 60, right: 'club', extra: 1 }); fighter(a, { cool: 2.2, punch: .4, ring: 2.5, sp: 4.3, mult: .75 }); a.cool = .8 + i * .5; X.men.push(a); } S.sfx('alert'); next = 60; };
  X.set = v => { const was = X.foe; X.foe = v; if (v) { note('They saw you. In this quilombo you are an enemy now, and they may come to your home for revenge', 11000); if (!up().length) come(); } else if (was) { home(); S.sfx('win'); note('You brought back more than you took. There is peace again'); } };
  // on the ground: they take it all back, and leave you there
  const failed = G.fail; G.fail = () => { const m = up(); failed?.(); if (G.world !== w || !m.length) return; m.forEach(a => a.loop('cheer')); if (load()) { send({ t: 'caught' }); note('They took everything back'); } next = 75; down = 1; setTimeout(() => { if (G.world === w) { home(); down = 0; } }, 2600); };
  w.ticks.push(dt => { if (!X.foe || G.mode !== 'play' || p.hp <= 0 || down) return; const R = Math.hypot(p.x, p.z); if (up().length) { if (R > 80) home(); return; } if (R < NEAR && !busy() && (next -= dt) <= 0) { if (load() >= PEACE) { next = 20; note('They see what you carry, and let you pass. Give it to their pile, and there is peace'); } else come(); } }); return X; }
