# Fit the map projection of the reference frames: rasterise Natural Earth land under candidate projections and
# maximise the overlap (IoU) with the land mask measured from a reference frame (pass-the-bomb preview, frame 0, full world view).
import json, sys, math, numpy as np, cv2
from PIL import Image
from scipy.optimize import minimize
REF = sys.argv[1] if len(sys.argv) > 1 else '/home/claude/work/ref/pb/f001.png'
im = np.array(Image.open(REF).convert('RGB')).astype(int)
X0, X1, Y0, Y1 = 0, 1180, 97, 929
sub = im[Y0:Y1, X0:X1]
land_ref = (sub.max(axis=2) > 62)                      # background is max-channel <= ~40; flags and unclaimed ground are brighter
land_ref = cv2.morphologyEx(land_ref.astype(np.uint8), cv2.MORPH_OPEN, np.ones((2, 2), np.uint8)).astype(bool)
H, W = land_ref.shape
d = json.load(open('/home/claude/outbreak/data/ne/ne_50m_admin_0_countries.geojson'))
polys = []
for f in d['features']:
    if f['properties'].get('ADM0_A3') == 'ATA': continue
    g = f['geometry']; parts = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    for p in parts:
        polys.append([np.array(r) for r in p])
def robinson(lam, phi):
    T = [(1,0),(0.9986,0.062),(0.9954,0.124),(0.99,0.186),(0.9822,0.248),(0.973,0.31),(0.96,0.372),(0.9427,0.434),(0.9216,0.4958),(0.8962,0.5571),(0.8679,0.6176),(0.835,0.6769),(0.7986,0.7346),(0.7597,0.7903),(0.7186,0.8435),(0.6732,0.8936),(0.6213,0.9394),(0.5722,0.9761),(0.5322,1)]
    a = np.abs(np.degrees(phi)) / 5; i = np.minimum(a.astype(int), 17); fr = a - i
    xs = np.array([t[0] for t in T]); ys = np.array([t[1] for t in T])
    X = xs[i] + (xs[i+1] - xs[i]) * fr; Y = ys[i] + (ys[i+1] - ys[i]) * fr
    return 0.8487 * lam * X, 1.3523 * np.sign(phi) * Y
def naturalearth1(lam, phi):
    p2 = phi*phi; p4 = p2*p2
    return lam*(0.8707-0.131979*p2+p4*(-0.013791+p4*(0.003971*p2-0.001529*p4))), phi*(1.007226+p2*(0.015085+p4*(-0.044475+0.028874*p2-0.005916*p4)))
def equalearth(lam, phi):
    A1,A2,A3,A4 = 1.340264,-0.081106,0.000893,0.003796
    th = np.arcsin(math.sqrt(3)/2*np.sin(phi)); t2 = th*th; t6 = t2**3
    return lam*np.cos(th)/(math.sqrt(3)/2*(A1+3*A2*t2+t6*(7*A3+9*A4*t2))), th*(A1+A2*t2+t6*(A3+A4*t2))
def winkel(lam, phi):
    al = np.arccos(np.cos(phi)*np.cos(lam/2)); sinc = np.where(al == 0, 1, np.sin(al)/np.where(al == 0, 1, al))
    return 0.5*(2*np.cos(phi)*np.sin(lam/2)/sinc + lam*(2/math.pi)), 0.5*(np.sin(phi)/sinc + phi)
def mollweide(lam, phi):
    th = phi.copy()
    for _ in range(8): th = th - (2*th + np.sin(2*th) - math.pi*np.sin(phi))/(2 + 2*np.cos(2*th) + 1e-12)
    return 2*math.sqrt(2)/math.pi*lam*np.cos(th), math.sqrt(2)*np.sin(th)
PROJ = {
  'equirect': lambda l, p: (l, p),
  'mercator': lambda l, p: (l, np.log(np.tan(math.pi/4 + np.clip(p, -1.45, 1.45)/2))),
  'miller': lambda l, p: (l, 1.25*np.log(np.tan(math.pi/4 + 0.4*np.clip(p, -1.45, 1.45)))),
  'robinson': robinson, 'naturalearth1': naturalearth1, 'equalearth': equalearth, 'winkel': winkel, 'mollweide': mollweide,
}
def raster(name, s, tx, ty, scale_down=2):
    m = np.zeros((H // scale_down, W // scale_down), np.uint8); f = PROJ[name]
    for p in polys:
        for k, r in enumerate(p):
            lam = np.radians(r[:, 0]); phi = np.radians(r[:, 1]); x, y = f(lam, phi)
            pts = np.stack([(tx + s*x)/scale_down, (ty - s*y)/scale_down], 1).astype(np.int32)
            cv2.fillPoly(m, [pts], 1 if k == 0 else 0)
    return m.astype(bool)
ref_small = cv2.resize(land_ref.astype(np.uint8), (W//2, H//2), interpolation=cv2.INTER_AREA) > 0
def iou(a, b): return (a & b).sum() / max((a | b).sum(), 1)
res = {}
for name in PROJ:
    best = None
    # coarse grid: scale and offsets
    for s in np.linspace(120, 330, 15) if name in ('equirect', 'mercator', 'miller') else np.linspace(100, 330, 15):
        # probe the vertical offset from the projected equator
        for tx in (W*0.5 - 20, W*0.5, W*0.5 + 20):
            for ty in np.linspace(380, 620, 9):
                v = iou(raster(name, s, tx, ty), ref_small)
                if best is None or v > best[0]: best = (v, s, tx, ty)
    f = lambda q: -iou(raster(name, q[0], q[1], q[2]), ref_small)
    r = minimize(f, best[1:], method='Nelder-Mead', options={'xatol': 0.05, 'fatol': 1e-5, 'maxiter': 250})
    res[name] = (-r.fun, *r.x); print(name, 'IoU %.4f' % -r.fun, 's=%.3f tx=%.2f ty=%.2f' % tuple(r.x), flush=True)
json.dump(res, open('/home/claude/outbreak/data/projection-fit.json', 'w'))
