// The look of an online player: a character plus a short code, one letter for each choice, for example kito~32041.
// The order is shirt, trousers or skirt, hair, beard (men) or beads (women), scar. 0 means: as the character is. The server only passes the code on.
import { Color } from 'three';
import { CAST } from './cast.js';
const black = 0x15100d;
// dyes of the time: raw cotton, indigo, clay, urucum, turmeric, leaves, bark, ash
export const DYES = [null, 0xe9dfc6, 0xc8b48a, 0xc08a35, 0x9c5233, 0x8f2f22, 0x2f4560, 0x5f86a0, 0x5d6b3c, 0x6b4a6a, 0x4a3a2c, 0x8d8a80];
const HAIR = ['As it is', 'Cropped', 'Short', 'Round', 'Big', 'Grey', 'Headscarf', 'Straw hat'], BEARD = ['As it is', 'No beard', 'Short beard', 'Full beard', 'Chin beard'], BEADS = ['As it is', 'No beads', 'One string', 'Two strings'], SCAR = ['No scar', 'Across the brow', 'On the cheek', 'On the forehead', 'Across the nose'];
export const isMan = who => CAST[who].body === 'man';
// what can be chosen for a character: [name of the choice, list]
export const choices = who => { const m = isMan(who); return [['Shirt', [...DYES, ...(m ? ['none'] : [])]], [m ? 'Trousers' : 'Skirt', DYES], ['Hair', HAIR], m ? ['Beard', BEARD] : ['Beads', BEADS], ['Scar', SCAR]]; };
const good = s => /^[0-9a-z]{5}$/.test(s || ''), digits = s => [...(good(s) ? s : '00000')].map(c => parseInt(c, 36));
export const tame = (who, s) => { const C = choices(who); return digits(s).map((n, i) => (n < C[i][1].length ? n : 0).toString(36)).join(''); };
export const turn = (who, s, i, d) => { const D = digits(tame(who, s)), n = choices(who)[i][1].length; D[i] = (D[i] + d + n) % n; return D.map(q => q.toString(36)).join(''); };
export const chosen = (who, s, i) => choices(who)[i][1][digits(tame(who, s))[i]];
// everybody starts different. r gives numbers from 0 to 1
export const roll = (who, r = Math.random) => { const C = choices(who); return C.map(([, L], i) => { const n = L.length; return (i === 4 ? (r() < .4 ? 1 + r() * (n - 1) | 0 : 0) : i < 2 ? 1 + r() * (DYES.length - 1) | 0 : r() * n | 0).toString(36); }).join(''); };
// a look for somebody whose look is not known (an older server does not pass it on): always the same for the same name
export const fromName = (who, name) => { let h = [...name].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0; return roll(who, () => (h = Math.imul(h ^ h >>> 15, 2246822519) + 0x9e3779b9 >>> 0) / 4294967296); };
// makes the person known to the game and gives back the name to use
// how old somebody looks. 0: young, 1: grown, 2: the first grey, 3: old
const stage = age => age < 34 ? 0 : age < 46 ? 1 : age < 58 ? 2 : 3;
// age: in years, or nothing when it is not known. hurt: cut, rib or ankle, shown by a bandage
export function styled(who, code, age, hurt) { const id0 = dressed(who, code); if (age === undefined) return id0; const s = stage(age), id = `${id0}~${s}${hurt || ''}`; if (CAST[id]) return id; const c = CAST[id0], f = { ...c.figure }, o = { ...c, figure: f };
  delete o.old; delete o.greyBrow; delete o.stoop; f.sag = [0, .35, .75, 1.1][s]; f.cheek = (f.cheek || 0) + [0, .1, .25, .4][s]; if (s === 3) { o.old = 1; o.greyBrow = 1; o.stoop = .07; if (!c.old) o.tint = new Color(c.tint).lerp(new Color(0xffffff), .16).getHex(); } const grey = [0, .08, .45, .9][s]; o.wear = c.wear.map(w => ['hair', 'beard'].includes(w.cut) ? { ...w, grey: Math.max(w.grey || 0, grey) } : w); if (hurt) o.band = hurt; CAST[id] = o; return id; }
function dressed(who, code) { code = tame(who, code); if (code === '00000') return who; const id = who + '~' + code; if (CAST[id]) return id; const c = CAST[who], m = isMan(who), [sh, tr, ha, ex, sc] = digits(code), L = choices(who).map(q => q[1]); let wear = c.wear.map(w => ({ ...w })), o = { ...c };
  const is = n => w => w.cut === n, not = (...n) => w => !n.includes(w.cut);
  if (sh) { if (L[0][sh] === 'none') wear = wear.filter(not('shirt')); else { if (!wear.some(is('shirt'))) wear.splice(1, 0, { cut: 'shirt', sleeve: .35, hem: .985, tail: .08, vee: .22, wear: .4 }); wear.forEach(w => { if (w.cut === 'shirt') { w.color = L[0][sh]; w.wear = .3; } }); } }
  if (tr) { if (c.skirt) o.skirt = { ...c.skirt, color: DYES[tr], wear: .3 }; else wear.forEach(w => { if (w.cut === 'trousers') { w.color = DYES[tr]; w.wear = .4; delete w.patch; } }); }
  if (ha) { const grey = ha === 5 ? 1 : 0; wear = wear.filter(not('hair', 'scarf')); delete o.hat; if (ha === 6) wear.push({ cut: 'scarf', color: DYES[1 + (sh + tr * 3 + 2) % (DYES.length - 1)], wear: .15, up: .036 }); else wear.push({ cut: 'hair', color: black, ...[, { up: .004, curl: .003 }, { up: .013, curl: .007 }, { up: .032, curl: .014 }, { up: .052, curl: .020 }, { up: .013, curl: .007, grey: 1 }, , { up: .008, curl: .005 }][ha] }); if (ha === 7) o.hat = { crown: .09, brim: .11, droop: .03, color: 0xb0935a, bend: .018 }; if (grey) { o.greyBrow = 1; wear.forEach(w => { if (w.cut === 'beard') w.grey = 1; }); } }
  if (ex && m) { wear = wear.filter(not('beard')); const grey = ha === 5 ? 1 : 0; if (ex > 1) wear.push({ cut: 'beard', color: black, grey, ...[, , { up: .007, curl: .004 }, { up: .014, curl: .006, long: .016 }, { up: .007, curl: .003, side: 0 }][ex] }); }
  if (ex && !m) o.beads = ex - 1; o.wear = wear; o.cut = sc; CAST[id] = o; return id; }
