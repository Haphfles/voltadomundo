// The rhythms of the berimbau, and who plays what. Read from the notation in Wikipedia "Capoeira toques" and Diaz (2007), after Shaffer (1977).
// 0 = dong (open), 1 = ding (stone pressed), 2 = tch (stone barely touching), c = only the rattle, . = silence.
// A phrase has 8 steps, four to a beat, written as it is taught: from the first note after the two tch. bpm: how fast it is played
export const TOQUES = {
  angola: { name: 'Angola', bpm: 80, p: ['0.1.c.22', '0.1.c.22'], say: 'Slow and sly. Tch-tch, dong, ding, and a breath.' },
  pequeno: { name: 'São Bento Pequeno', bpm: 88, p: ['1.0.c.22', '1.0.c.22'], say: 'Angola turned upside down: the high note comes first.' },
  grande: { name: 'São Bento Grande', bpm: 106, p: ['1.0.0.22', '1.0.0.22'], say: 'The fast game. Two low notes push the players on.' },
  cavalaria: { name: 'Cavalaria', bpm: 112, p: ['0.220.22', '0.220.1.'], say: 'Horses at a gallop. It means: the police are coming.' },
};
// what the viola does with the first phrase of a bar. a = the first note of the rhythm, b = the other one
const FREE = ['a.22b.22', 'a.baba.2', '.a.aa.22', 'a.2b.b22'];
const flip = p => p.replace(/[01]/g, c => 1 - c), dice = n => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
/* one bar of 16 steps. The gunga keeps the rhythm. The médio plays the same with high and low exchanged. The viola follows the gunga and leaves it for a moment, never twice in the same way.
   The singers and the drums count from the silence in the middle of the phrase, so the bar begins there: rest, tch-tch, dong, ding */
export function line(toque, bow, bar = 0) { let [a, b] = TOQUES[toque].p; if (bow === 'viola' && toque !== 'cavalaria' && dice(bar) < .6) a = FREE[dice(bar + .5) * FREE.length | 0].replace(/[ab]/g, c => c === 'a' ? a[0] : 1 - a[0]); let p = a + b; if (bow === 'medio') p = flip(p); return p.slice(-4) + p.slice(0, -4); }
