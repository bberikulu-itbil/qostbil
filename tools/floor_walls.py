"""Trace the walls of the cadastral floor plans (tools/floorplans/floorN.png) for the 3D "rooms" view.

Each building on each photo is mapped by its four outer corners onto the model's footprint,
red wall pixels are kept, specks (text, leader lines) dropped, and the walls written as
rectangles in the building's local metres (x across, z along; plan top = back of the campus).
Writes js/floors.js. Run: python3 tools/floor_walls.py
"""
import json
import numpy as np
from PIL import Image, ImageFilter

RES = 10  # cells per metre
# building: (width, depth) of the model footprint
SIZE = {'block1': (50, 20), 'addition': (12, 20), 'block2': (14, 55)}
# floor -> building -> plan corners TL, TR, BR, BL (pixels)
CORNERS = {
    1: {'block1': [(45, 333), (797, 343), (797, 627), (42, 617)],
        'addition': [(797, 300), (1005, 300), (1005, 578), (797, 578)],
        'block2': [(1003, 73), (1190, 88), (1210, 915), (1013, 915)]},
    2: {'block1': [(33, 322), (780, 325), (780, 612), (33, 612)],
        'addition': [(782, 280), (995, 280), (995, 555), (782, 555)],
        'block2': [(993, 35), (1168, 42), (1168, 865), (990, 887)]},
    3: {'block2': [(175, 108), (400, 125), (395, 1000), (172, 1008)]},
    4: {'block2': [(195, 88), (410, 103), (400, 985), (185, 993)]},
}

def wall_mask(path):
    a = np.asarray(Image.open(path).convert('RGB')).astype(int)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    return Image.fromarray((((r - g) >= 25) & ((r - b) >= 15)).astype(np.uint8) * 255)

def perspective_coeffs(dst, src):
    # coefficients mapping output (dst) points to input (src) points, as PIL expects
    A, B = [], []
    for (x, y), (u, v) in zip(dst, src):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); B.append(v)
    return np.linalg.solve(np.array(A, float), np.array(B, float)).tolist()

def drop_specks(m, min_cells):
    from collections import deque
    h, w = m.shape
    seen = np.zeros_like(m, bool)
    for y in range(h):
        for x in range(w):
            if m[y, x] and not seen[y, x]:
                q, comp = deque([(y, x)]), []
                seen[y, x] = True
                while q:
                    cy, cx = q.popleft()
                    comp.append((cy, cx))
                    for ny, nx in ((cy + 1, cx), (cy - 1, cx), (cy, cx + 1), (cy, cx - 1)):
                        if 0 <= ny < h and 0 <= nx < w and m[ny, nx] and not seen[ny, nx]:
                            seen[ny, nx] = True
                            q.append((ny, nx))
                ys = [p[0] for p in comp]; xs = [p[1] for p in comp]
                long_side = max(max(ys) - min(ys), max(xs) - min(xs)) + 1
                if len(comp) < min_cells and long_side < 12:   # keep short but real wall stubs
                    for cy, cx in comp:
                        m[cy, cx] = False
    return m

def rects(m):
    """Greedy merge: runs per row, extended downwards while the same run repeats."""
    h, w = m.shape
    open_runs, out = {}, []
    for y in range(h + 1):
        runs = set()
        if y < h:
            x = 0
            while x < w:
                if m[y, x]:
                    s = x
                    while x < w and m[y, x]:
                        x += 1
                    runs.add((s, x))
                x += 1
        for run in list(open_runs):
            if run not in runs:
                out.append((run[0], open_runs.pop(run), run[1], y))
        for run in runs:
            open_runs.setdefault(run, y)
    return out

floors = {}
for f, blds in CORNERS.items():
    mask = wall_mask(f'tools/floorplans/floor{f}.png')
    for name, corners in blds.items():
        W, D = SIZE[name]
        ow, oh = W * RES, D * RES
        coeffs = perspective_coeffs([(0, 0), (ow, 0), (ow, oh), (0, oh)], corners)
        warped = mask.transform((ow, oh), Image.PERSPECTIVE, coeffs, Image.BILINEAR)
        warped = warped.filter(ImageFilter.MaxFilter(3))          # thin partitions -> ~0.3 m walls
        m = drop_specks(np.asarray(warped) > 100, 30)
        Image.fromarray(m.astype(np.uint8) * 255).save(f'/tmp/floor{f}_{name}.png')
        rs = rects(m)
        floors.setdefault(f, {})[name] = [[round(x0 / RES - W / 2, 2), round(y0 / RES - D / 2, 2),
                                           round((x1 - x0) / RES, 2), round((y1 - y0) / RES, 2)] for x0, y0, x1, y1 in rs]
        print(f'floor {f} {name}: {len(rs)} wall pieces')

with open('js/floors.js', 'w') as fh:
    fh.write('// Walls per floor, traced from the cadastral floor plans by tools/floor_walls.py.\n')
    fh.write('// floor -> building -> [x, z, width, depth] in metres from the building centre (top-left corner).\n')
    fh.write('window.BIL_FLOORS = ' + json.dumps(floors, separators=(',', ':')) + ';\n')
