// hand-built scene states that reproduce the moments of the reference preview frames (for pixel comparison)
import fs from 'node:fs';
const hud = (o = {}) => ({ act: 'ACT 1', name: 'LIGHT THE FUSE', still: 195, total: 195, blown: 0, toss: null, ...o });
const cams = { world: { cx: 590, cy: 416.5, z: 1 }, f005: { cx: 875.228, cy: 402.705, z: 2.6779 }, f009: { cx: 913.379, cy: 400.351, z: 10.0605 }, f021: { cx: 654.115, cy: 565.649, z: 9.2321 } };
const carrier = { glow: 1, tint: [255, 80, 20, 0.34], outline: [255, 140, 60] };
const S = {};
S.f001 = { t: 0.5, cam: cams.world, hud: hud(), caption: { text: 'ONE BOMB. ONE WINNER.', hero: true }, reticle: { id: 'SYR', r: 22, color: [250, 235, 205], w: 3, alpha: 0.95 },
  panel: { header: ['NEW BOMB', 'FUSE LIT'], balls: [{ id: 'SYR', x: 1550, y: 440, R: 95, face: 'takenaback' }] } };
S.f005 = { t: 1.5, cam: cams.f005, hud: hud(), caption: { text: 'The bomb drops on Vietnam.' }, map: { VNM: carrier }, markers: [{ id: 'VNM', r: 22 }],
  panel: { header: ['NEW BOMB', 'FUSE LIT'], balls: [{ id: 'VNM', x: 1550, y: 440, R: 95, face: 'neutral', sweat: true, bomb: { dx: 73, dy: 52, r: 32 } }], bubbles: [{ text: 'Oh. Is that a bomb?', x: 1548, bottom: 336, tailX: 1548, k: 0.55 }] } };
S.f009 = { t: 2.5, cam: cams.f009, hud: hud({ toss: 1 }), map: { VNM: carrier, LAO: { glow: 0.55, tint: [255, 90, 30, 0.12], outline: [255, 104, 84] }, THA: { pale: true }, KHM: { pale: true }, CHN: { pale: true } }, markers: [{ id: 'VNM', r: 22 }], line: { from: { id: 'VNM' }, to: { id: 'LAO' }, p: 0 }, reticle: { id: 'LAO', r: 28 },
  panel: { header: ['TOSS 1', 'FUSE LIT'], balls: [{ id: 'VNM', x: 1368, y: 440, R: 95, face: 'angry', gx: 1, bomb: { dx: 73, dy: 52, r: 32 } }, { id: 'LAO', x: 1732, y: 440, R: 95, face: 'closed' }],
    dice: [{ id: 'VNM', x: 1368, y: 675, value: 12, p: 0.93, seed: 5 }, { id: 'LAO', x: 1732, y: 675, value: 19, p: 0.93, seed: 9 }] } };
S.f017 = { t: 4.5, cam: cams.f009, hud: hud({ toss: 3 }), caption: { text: 'Laos 15, Thailand 6. The bomb lands on Thailand.' }, map: { LAO: { glow: 0.6, outline: [255, 140, 70] }, THA: { glow: 1, tint: [255, 80, 20, 0.28], outline: [255, 110, 60] } }, markers: [{ id: 'THA', r: 22 }],
  panel: { header: ['TOSS 3', 'FUSE LIT'], balls: [{ id: 'LAO', x: 1368, y: 440, R: 95, face: 'grin' }, { id: 'THA', x: 1732, y: 440, R: 95, face: 'worried', bomb: { dx: -73, dy: 8, r: 32 } }],
    dice: [{ id: 'LAO', x: 1368, y: 725, value: 15, p: 1, glow: 1, scale: 1.06, seed: 3 }, { id: 'THA', x: 1732, y: 725, value: 6, p: 1, dim: 1, scale: 0.92, seed: 4 }], pill: { text: 'CAUGHT' } } };
S.f021 = { t: 5.5, cam: cams.f021, hud: hud({ still: 194, blown: 1 }), caption: { text: 'A new bomb drops on Lesotho.', alpha: 0.55 }, reticle: { id: 'LSO', r: 36 }, panel: { title: 1 } };
fs.writeFileSync('/tmp/refstates.json', JSON.stringify(S));
