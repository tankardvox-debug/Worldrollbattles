import sys, json, numpy as np, cv2
sys.argv = [sys.argv[0]] + sys.argv[1:]
exec(open('/home/claude/outbreak/scripts/fit_projection.py').read().split("res = {}")[0])
name, s, tx, ty = sys.argv[2], *map(float, sys.argv[3:6])
m = raster(name, s, tx, ty, 1)
out = np.zeros((H, W, 3), np.uint8)
ref = land_ref
out[ref & m] = (80, 200, 80); out[ref & ~m] = (60, 60, 230); out[~ref & m] = (230, 120, 60)
print('IoU full-res', (ref & m).sum() / (ref | m).sum())
cv2.imwrite(sys.argv[6], out)
