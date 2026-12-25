// The songs. One voice calls and the circle answers, as in jongo and capoeira. The melodies were written for this game and are sung on open vowels.
// Each note is beat:length:semitones above A:vowel
const n = s => s.trim().split(/\s+/).map(q => { const [b, l, p, v] = q.split(':'); return { b: +b, l: +l, p: +p, v }; });
export const SONGS = {
  roda: { len: 32, parts: [
    { at: 0, who: 'lead', n: n('0:.5:7:e .5:.5:7:e 1:1.25:9:a 2.5:.5:7:o 3:.5:5:a 3.5:.5:4:e 4:1.5:2:a 6:.5:4:o 6.5:1:0:a') }, { at: 8, who: 'all', n: n('0:1:4:e 1:.5:4:e 1.5:1.25:5:a 3:.5:4:o 3.5:.5:2:a 4:1:4:e 5:.5:2:e 5.5:2:0:a') },
    { at: 16, who: 'lead', n: n('0:.5:12:e .5:1:12:e 1.5:.5:10:a 2:1.25:9:a 3.5:.5:7:o 4:1:9:a 5:.5:7:e 5.5:.5:5:a 6:1.25:4:a') }, { at: 24, who: 'all', n: n('0:1:4:e 1:.5:4:e 1.5:1.25:5:a 3:.5:4:o 3.5:.5:2:a 4:1:4:e 5:.5:2:e 5.5:2:0:a') }] },
  jongo: { len: 32, parts: [
    { at: 0, who: 'lead', n: n('0:.67:12:o .67:.33:10:o 1:1.2:7:e 2.33:.67:7:a 3:1:10:a 4:.67:7:o 4.67:.33:5:a 5:2:3:e') }, { at: 8, who: 'all', n: n('0:1:3:e 1:.67:5:e 1.67:.33:3:a 2:1.6:0:a 4:1:3:o 5:.67:0:o 5.67:1.8:0:a') },
    { at: 16, who: 'lead', n: n('0:1:7:e 1:.67:10:e 1.67:1.2:12:a 3.33:.67:10:o 4:.67:7:a 4.67:.33:5:a 5:2:7:o') }, { at: 24, who: 'all', n: n('0:1:3:e 1:.67:5:e 1.67:.33:3:a 2:1.6:0:a 4:1:3:o 5:.67:0:o 5.67:1.8:0:a') }] },
  hum: { len: 32, parts: [{ at: 8, who: 'hum', n: n('0:2.5:7:u 2.5:1.2:5:u 4:3.4:3:u 8:2:5:u 10:1:3:u 11:4:0:u') }] },
};
const V = { a: [[720, 1], [1180, .55], [2600, .3], [3300, .16]], e: [[440, 1], [1850, .42], [2500, .3], [3400, .14]], o: [[440, 1], [830, .55], [2450, .16], [3100, .1]], u: [[320, 1], [700, .28], [2300, .05], [3000, .03]] };
// who sings: pitch in octaves from A3, small delays and tunings, so that they never line up exactly
const WHO = { lead: [[0, 0, 0, 1]], hum: [[-1, 0, 0, 1]], all: [[-1, 9, .012, .9], [-1, -13, .03, .8], [0, 6, .02, .75], [0, -8, .038, .7], [0, 15, .008, .5], [1, -5, .028, .22], [1, 11, .044, .18]] };
export function sing(ac, t, q, who, beat, v, dst) { const L = q.l * beat, f = 220 * 2 ** (q.p / 12), sum = ac.createGain(), end = t + L + .25; sum.gain.value = 1; for (const [fr, g] of V[q.v]) { const b = ac.createBiquadFilter(), k = ac.createGain(); b.type = 'bandpass'; b.frequency.automationRate = 'k-rate'; b.frequency.setValueAtTime(fr * .86, t); b.frequency.linearRampToValueAtTime(fr, t + .09); b.Q.value = 5 + fr / 500; k.gain.value = g; sum.connect(b); b.connect(k); k.connect(dst); }
  for (const [oct, cents, late, w] of WHO[who]) { const o = ac.createOscillator(), g = ac.createGain(), lf = ac.createOscillator(), lg = ac.createGain(), s = t + late + Math.random() * .012, F = f * 2 ** (oct + cents / 1200); o.type = 'sawtooth'; o.frequency.setValueAtTime(F * .955, s); o.frequency.exponentialRampToValueAtTime(F, s + .075); o.frequency.setValueAtTime(F, Math.max(s + .08, s + L * .8)); o.frequency.linearRampToValueAtTime(F * .985, s + L); lf.frequency.value = 4.8 + Math.random() * 1.1; lg.gain.setValueAtTime(0, s); lg.gain.linearRampToValueAtTime(F * .011, s + Math.min(L, .5)); lf.connect(lg); lg.connect(o.frequency); o.frequency.automationRate = 'k-rate';
    const a = v * w * (who === 'all' ? .42 : 1); g.gain.setValueAtTime(.0001, s); g.gain.linearRampToValueAtTime(a, s + .055); g.gain.linearRampToValueAtTime(a * .8, s + L * .7); g.gain.linearRampToValueAtTime(.0001, s + L + .08); o.connect(g); g.connect(sum); o.start(s); lf.start(s); o.stop(end); lf.stop(end); } }
