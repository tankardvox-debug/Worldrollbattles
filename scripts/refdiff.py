# python3 scripts/refdiff.py <ref.png> <mine.png> <out_prefix>  -> per-region error and a diff heat-map
import sys, numpy as np
from PIL import Image
a = np.array(Image.open(sys.argv[1]).convert('RGB')).astype(float); b = np.array(Image.open(sys.argv[2]).convert('RGB')).astype(float)
d = np.abs(a - b).mean(axis=2)
regions = {'hud (0-93)': (0, 93, 0, 1920), 'map panel': (97, 930, 0, 1180), 'right panel': (97, 930, 1183, 1920), 'caption bar': (933, 1080, 0, 1920), 'whole frame': (0, 1080, 0, 1920)}
for k, (y0, y1, x0, x1) in regions.items():
    r = d[y0:y1, x0:x1]; print('%-14s mean abs err %.2f   >40: %.1f%%   >90: %.1f%%' % (k, r.mean(), (r > 40).mean() * 100, (r > 90).mean() * 100))
heat = np.clip(d * 3, 0, 255).astype(np.uint8); Image.fromarray(heat).save(sys.argv[3] + '_diff.png')
side = np.concatenate([a, b], axis=1).astype(np.uint8); Image.fromarray(side).resize((1920, 540)).save(sys.argv[3] + '_side.png')
