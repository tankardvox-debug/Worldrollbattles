import sys, numpy as np, cv2
exec(open('/home/claude/outbreak/scripts/fit_projection.py').read().split("res = {}")[0])
# refine NaturalEarth1 without Greenland; score = overlap on coastline-rich land (ignore dark-flag holes by closing the ref mask)
polys2 = []
for f in d['features']:
    if f['properties'].get('ADM0_A3') in ('ATA', 'GRL'): continue
    g = f['geometry']; parts = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    for p in parts: polys2.append([np.array(r) for r in p])
polys[:] = polys2
ref_c = cv2.morphologyEx(land_ref.astype(np.uint8), cv2.MORPH_CLOSE, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15))).astype(bool)
def score(q):
    m = raster('naturalearth1', q[0], q[1], q[2], 1)
    return -((ref_c & m).sum() / (ref_c | m).sum())
q0 = [225.62, 562.22, 462.20]
r = minimize(score, q0, method='Nelder-Mead', options={'xatol': 0.01, 'fatol': 1e-6, 'maxiter': 200})
print('refined', -r.fun, r.x.tolist())
