# python3 scripts/fit_camera.py <frame.png> <lon> <lat> <zoom guess>  -> best (cx, cy, z) of the map camera for a reference frame
import json, sys, math, numpy as np, cv2
from PIL import Image
from scipy.optimize import minimize
ref = sys.argv[1]; lon0, lat0, z0 = float(sys.argv[2]), float(sys.argv[3]), float(sys.argv[4])
im = np.array(Image.open(ref).convert('RGB')).astype(int)
W, H = 1180, 833
sub = im[97:97+H, 0:W]
mask_ref = (sub.max(axis=2) > 62)
mask_ref = cv2.morphologyEx(mask_ref.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))).astype(bool)
world = json.load(open('/home/claude/outbreak/data/world-full.json')); pr = world['projection']
def ne1(lam, phi):
    p2 = phi*phi; p4 = p2*p2
    return lam*(0.8707-0.131979*p2+p4*(-0.013791+p4*(0.003971*p2-0.001529*p4))), phi*(1.007226+p2*(0.015085+p4*(-0.044475+0.028874*p2-0.005916*p4)))
def base(lon, lat):
    x, y = ne1(np.radians(lon), np.radians(lat)); return pr['tx'] + pr['scale']*x, pr['ty'] - pr['scale']*y
polys = []
for c in world['countries']:
    if c['id'] in ('GRL',): continue
    for p in c['polys']:
        r = np.array(p['rings'][0]); bx, by = base(r[:, 0], r[:, 1]); polys.append((bx, by))
s = 2
def raster(cx, cy, z):
    m = np.zeros((H//s, W//s), np.uint8)
    for bx, by in polys:
        pts = np.stack([(590 + (bx-cx)*z)/s, (416.5 + (by-cy)*z)/s], 1)
        if pts[:,0].max() < -50 or pts[:,0].min() > W/s+50 or pts[:,1].max() < -50 or pts[:,1].min() > H/s+50: continue
        cv2.fillPoly(m, [np.clip(pts, -3e4, 3e4).astype(np.int32)], 1)
    return m.astype(bool)
ref_s = cv2.resize(mask_ref.astype(np.uint8), (W//s, H//s), interpolation=cv2.INTER_AREA) > 0
def iou(a, b): return (a & b).sum() / max((a | b).sum(), 1)
bx0, by0 = base(lon0, lat0)
best = None
for z in np.linspace(z0*0.7, z0*1.4, 15):
    for dx in np.linspace(-120, 120, 9):
        for dy in np.linspace(-120, 120, 9):
            v = iou(raster(bx0+dx/z, by0+dy/z, z), ref_s)
            if best is None or v > best[0]: best = (v, bx0+dx/z, by0+dy/z, z)
f = lambda q: -iou(raster(q[0], q[1], q[2]), ref_s)
r = minimize(f, best[1:], method='Nelder-Mead', options={'xatol': 0.01, 'fatol': 1e-6, 'maxiter': 300})
print('IoU %.4f cx=%.3f cy=%.3f z=%.4f' % (-r.fun, *r.x))
