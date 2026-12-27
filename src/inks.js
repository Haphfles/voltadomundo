// The look of each place, printed like the poster: a dark ink for the shadows, one strong colour, and paper for the light.
// print: how much of it shows (0 = off). top, hor, fog: the sky. disc: the big flat sun or moon [x, y, z, size], and its colour.
const h = c => [(c >> 16 & 255) / 255, (c >> 8 & 255) / 255, (c & 255) / 255];
const look = (ink, mid, hi, print, { lit = 1.1, ...sky }) => ({ grade: { ink: h(ink), mid: h(mid), hi: h(hi), print, lit }, ...sky }); // lit: extra light for the drawn look
const PAPER = [1.5, 1.12, .62], MOON = [1.0, 1.06, .86];
export const INKS = {
  sea: look(0x120708, 0xc9481c, 0xf6dfae, .6, { top: 0x7a1a12, hor: 0xf08a3a, fog: 0xd8743a, disc: [26, 11, -60, .2], discC: PAPER }),
  seaNight: look(0x05080f, 0x1d4a63, 0xe6dfbe, .55, { top: 0x04101c, hor: 0x1b4a60, disc: [-14, 13, -60, .15], discC: MOON }),
  farm: look(0x160807, 0xc8551a, 0xf8dfa4, .55, { top: 0xc2401a, hor: 0xf6b04a, fog: 0xe59a48, disc: [-.35, .2, -1, .2], discC: PAPER }),
  farmNight: look(0x0a0611, 0x4a2350, 0xf4cf8c, .5, { top: 0x0c0820, hor: 0x46225a, fog: 0x231436, lit: 2.0, disc: [.3, .3, -1, .13], discC: MOON }),
  forest: look(0x03090c, 0x14505a, 0xe2e4bc, .55, { top: 0x041318, hor: 0x1b5a62, fog: 0x103640, lit: 1.9, disc: [.25, .26, -1, .18], discC: MOON }),
  day: look(0x140c08, 0xb8801c, 0xfde6a4, .44, { top: 0xd98a20, hor: 0xf8d684, fog: 0xe6c983, disc: [-.3, .24, -1, .2], discC: [1.7, 1.45, .95] }),
  dusk: look(0x100610, 0xc4381a, 0xfbdca0, .42, { top: 0x5a0d14, hor: 0xe8451c, fog: 0xb83c22, disc: [-.28, .22, -1, .21], discC: PAPER }),
  // the evening in the open quilombos and on the screen where a look is chosen: the same poster, later. Violet shade, gold light, and the red only in the sky
  eve: look(0x15121f, 0xa66a3a, 0xfbe4b0, .31, { top: 0x4a4468, hor: 0xf29a50, fog: 0xc9a184, lit: 1.25, disc: [-.28, .22, -1, .21], discC: PAPER }),
  city: look(0x120a0c, 0xb8482a, 0xfbe8bc, .36, { top: 0x2a8088, hor: 0xf2dcae, fog: 0xe6c9a0, disc: [.3, .3, -1, .17], discC: [1.7, 1.4, .85] }),
};
