"""Rooms, walls, doors and windows from the cadastral floor plans (tools/floorplans/floorN.png).

Each building on each photo is mapped by its four outer corners onto the model's footprint and the
red wall pixels are kept. Then:
  * outer walls are drawn straight along the footprint; their gaps on the plan are windows;
  * inner walls are cleaned (small breaks closed); gaps of door width become doors;
  * the spaces left between walls are rooms, numbered T<floor><nn> for now.
Writes js/floors.js. Run: python3 tools/floor_walls.py
"""
import json
from collections import deque
import numpy as np
from PIL import Image, ImageFilter

RES = 10                     # cells per metre
BAND = 8                     # outer wall band, cells
SIZE = {'block1': (50, 20), 'addition': (12, 20), 'block2': (14, 55)}
ORDER = ['block1', 'addition', 'block2']
# sides that touch the next building: plan gaps there are open passages, not windows (block2's: floors 1-2 only)
SHARED = {'block1': 'E', 'addition': 'WE', 'block2': 'W'}
SHARED_Z = {'block2': (-12.5, 7.5)}
# hand fixes from the school, per floor/building, rects in metres [x0, z0, x1, z1]:
#   open = take the wall away (the room keeps its own label), merge = take it away and join the rooms, wall = add a wall,
#   door = cut a doorway with a leaf, nodoor = shut a traced doorway with wall
EDITS = {
    1: {'block1': {'open': [[3.0, -9.6, 3.8, -4.1]],                  # T106 wash area: open to the hall, no door
                   'merge': [[7.3, -0.2, 12.3, 0.7], [10.2, 2.9, 12.3, 4.0]]},   # T109+T112+T114: one cloakroom
        'block2': {'wall': [[2.8, -11.8, 3.0, -9.1]],                  # T128 split: toilet / deputy's office
                   'open': [[3.0, -12.3, 6.2, -11.6]],
                   'nodoor': [[0.6, -12.1, 1.6, -11.5]],
                   'door': [[-1.0, -10.9, 0.6, -10.0]]}},
    2: {'block2': {'merge': [[0.2, -11.4, 2.8, -9.6], [0.6, 5.9, 6.2, 6.7]],   # T223+T224: one teachers' room
                   'wall': [[2.8, -12.6, 3.0, -8.8], [0.0, -12.6, 3.0, -12.4]],
                   'door': [[-1.3, -11.3, 0.3, -10.4]]}},
    3: {'block2': {'merge': [[0.2, -11.4, 2.8, -9.6]],                # staff toilet in the corner of the classroom
                   'wall': [[2.8, -12.6, 3.0, -8.8], [0.0, -12.6, 3.0, -12.4]],
                   'door': [[-1.3, -11.3, 0.3, -10.4]]}},
    4: {'block2': {'merge': [[0.2, -11.4, 2.8, -9.6]],                # staff toilet in the corner of the classroom
                   'wall': [[2.8, -12.6, 3.0, -8.8], [0.0, -12.6, 3.0, -12.4]],
                   'door': [[-1.3, -11.3, 0.3, -10.4]]}},
}
# temporary number held by the room at this point, so hand fixes do not renumber the others
PIN = {'T128': (1.2, -10.5), 'T230': (1.5, -10.5), 'T313': (1.5, -10.5), 'T415': (1.5, -10.5)}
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
    red = ((r - g) >= 25) & ((r - b) >= 15)                       # thick walls
    dark = ((r + g + b) < 200) & ((r - b) >= 8) & ((r - g) >= 8)   # thin partitions; blue text stays out
    return Image.fromarray((red | dark).astype(np.uint8) * 255)

def perspective_coeffs(dst, src):
    A, B = [], []
    for (x, y), (u, v) in zip(dst, src):
        A.append([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.append(u)
        A.append([0, 0, 0, x, y, 1, -v * x, -v * y]); B.append(v)
    return np.linalg.solve(np.array(A, float), np.array(B, float)).tolist()

def components(m):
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
                yield comp

def bbox(comp):
    ys = [p[0] for p in comp]; xs = [p[1] for p in comp]
    return min(xs), min(ys), max(xs) + 1, max(ys) + 1

def rects(m):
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

def filt(m, f):
    return np.asarray(Image.fromarray(m.astype(np.uint8) * 255).filter(f)) > 127

def runs_of(profile):
    out, x = [], 0
    while x < len(profile):
        s = x
        while x < len(profile) and profile[x] == profile[s]:
            x += 1
        out.append((bool(profile[s]), s, x))
    return out

def to_m(x0, y0, x1, y1, W, D):
    return [round(x0 / RES - W / 2, 2), round(y0 / RES - D / 2, 2), round((x1 - x0) / RES, 2), round((y1 - y0) / RES, 2)]

floors = {}
try:                                                  # the numbers given out last time
    OLD = json.loads(open('js/floors.js').read().split('= ', 1)[1].rstrip().rstrip(';'))
except FileNotFoundError:
    OLD = {}
for f, blds in CORNERS.items():
    mask = wall_mask(f'tools/floorplans/floor{f}.png')
    names = []
    for name in ORDER:
        if name not in blds:
            continue
        W, D = SIZE[name]
        ow, oh = W * RES, D * RES
        warped = mask.transform((ow, oh), Image.PERSPECTIVE, perspective_coeffs([(0, 0), (ow, 0), (ow, oh), (0, oh)], blds[name]), Image.BILINEAR)
        m = filt(np.asarray(warped) > 100, ImageFilter.MaxFilter(3))
        for comp in components(m.copy()):           # specks: text, leader lines
            x0, y0, x1, y1 = bbox(comp)
            if len(comp) < 30 and max(x1 - x0, y1 - y0) < 12:
                for y, x in comp:
                    m[y, x] = False

        # outer walls: straight along the footprint, plan gaps of window size are windows
        walls, windows = [], []
        T = 4                                         # outer wall thickness, cells
        edges = {'N': (m[:BAND, :].any(0), 0), 'S': (m[-BAND:, :].any(0), oh - T),
                 'W': (m[:, :BAND].any(1), 0), 'E': (m[:, -BAND:].any(1), ow - T)}
        for side, (prof, at) in edges.items():
            for is_wall, a, b in runs_of(prof):
                gap = b - a
                zc = ((a + b) / 2) / RES - D / 2
                shared = side in SHARED.get(name, '') and (f <= 2 if name == 'block2' else True) and \
                    SHARED_Z.get(name, (-99, 99))[0] < zc < SHARED_Z.get(name, (-99, 99))[1]
                if not is_wall and shared:
                    continue                          # passage into the next building
                if not is_wall and 6 <= gap <= 50:
                    kind = windows
                elif not is_wall and gap > 50:
                    continue                          # open to the next building
                else:
                    kind = walls
                r = (a, at, b, at + T) if side in 'NS' else (at, a, at + T, b)
                kind.append(to_m(*r, W, D) + ([side] if kind is windows else []))

        # inner walls: close small breaks; door-size breaks become doors
        inner = m.copy()
        inner[:BAND, :] = inner[-BAND:, :] = False
        inner[:, :BAND] = inner[:, -BAND:] = False
        closed = filt(filt(inner, ImageFilter.MaxFilter(13)), ImageFilter.MinFilter(13))
        filled = closed & ~filt(inner, ImageFilter.MaxFilter(3))
        doors = []
        # rooms are split by shut doors, and by wider openings too
        shut = closed | filt(filt(inner, ImageFilter.MaxFilter(21)), ImageFilter.MinFilter(21))
        for comp in components(filled.copy()):
            x0, y0, x1, y1 = bbox(comp)
            long_side, short = max(x1 - x0, y1 - y0), min(x1 - x0, y1 - y0)
            if 7 <= long_side <= 16 and short <= 6:
                doors.append(to_m(x0, y0, x1, y1, W, D))
                for y, x in comp:
                    closed[y, x] = False
        ed = EDITS.get(f, {}).get(name, {})
        cells = lambda r: (slice(max(0, int((r[1] + D / 2) * RES)), int((r[3] + D / 2) * RES)),
                           slice(max(0, int((r[0] + W / 2) * RES)), int((r[2] + W / 2) * RES)))
        hit = lambda dr, r: dr[0] < r[2] and dr[0] + dr[2] > r[0] and dr[1] < r[3] and dr[1] + dr[3] > r[1]
        room_walls = np.zeros_like(closed)
        room_clear = np.zeros_like(closed)
        for r in ed.get('open', []) + ed.get('merge', []):
            closed[cells(r)] = False
        for r in ed.get('merge', []):
            room_clear[cells(r)] = True
        for r in ed.get('wall', []) + ed.get('nodoor', []):
            closed[cells(r)] = room_walls[cells(r)] = True
        doors = [dr for dr in doors if not any(hit(dr, r) for r in ed.get('nodoor', []) + ed.get('open', []) + ed.get('merge', []))]
        for r in ed.get('door', []):
            closed[cells(r)] = False
            doors.append([r[0], r[1], round(r[2] - r[0], 2), round(r[3] - r[1], 2)])
        walls += [to_m(*r, W, D) for r in rects(closed)]

        # rooms: what is left between the walls
        solid = ((shut | m) & ~room_clear) | room_walls
        solid[:BAND, :] = solid[-BAND:, :] = True
        solid[:, :BAND] = solid[:, -BAND:] = True
        rooms = []
        for comp in components(~filt(solid, ImageFilter.MaxFilter(3))):
            if len(comp) < 250:                       # < 2.5 m2: shafts, cupboards
                continue
            ys = np.array([p[0] for p in comp]); xs = np.array([p[1] for p in comp])
            rooms.append({'cells': set(comp), 'x': round(xs.mean() / RES - W / 2, 2), 'z': round(ys.mean() / RES - D / 2, 2),
                          'area': round(len(comp) / RES ** 2 * 1.08, 1)})   # 1.08: walls were grown by the filter
        # keep the numbers the school has already named: pinned points first, then last run's centres
        marks = [(rid, p) for rid, p in PIN.items() if rid[1] == str(f)] + \
                [(o['id'], (o['x'], o['z'])) for o in OLD.get(str(f), {}).get(name, {}).get('rooms', [])]
        for rid, (px, pz) in marks:
            for r in rooms:
                if 'id' not in r and (int((pz + D / 2) * RES), int((px + W / 2) * RES)) in r['cells'] and \
                        all(q.get('id') != rid for q in rooms):
                    r['id'] = rid
        for r in rooms:                                # floor grid, 0.5 m cells, for placing furniture
            cy = np.array([c[0] for c in r['cells']]) // 5; cx = np.array([c[1] for c in r['cells']]) // 5
            gx0, gz0, gw, gh = cx.min(), cy.min(), cx.max() - cx.min() + 1, cy.max() - cy.min() + 1
            cnt = np.zeros((gh, gw), int)
            np.add.at(cnt, (cy - gz0, cx - gx0), 1)
            bits = ''.join('1' if v > 12 else '0' for v in (cnt.ravel()))
            bits += '0' * (-len(bits) % 4)
            r['g'] = [round(gx0 * 0.5 - W / 2, 2), round(gz0 * 0.5 - D / 2, 2), int(gw), format(int(bits, 2), 'x').zfill(len(bits) // 4)]
            del r['cells']
        floors.setdefault(f, {})[name] = {'walls': walls, 'windows': windows, 'doors': doors, 'rooms': rooms}
        names.append(name)

    # temporary numbers, per floor: block 1, then the connecting block, then block 2; back to front, left to right
    used = {r['id'] for name in names for r in floors[f][name]['rooms'] if 'id' in r}
    n = 0
    for name in names:
        for r in sorted(floors[f][name]['rooms'], key=lambda r: (round(r['z'] / 3), r['x'])):
            if 'id' in r:
                continue
            n += 1
            while f'T{f}{n:02d}' in used:
                n += 1
            r['id'] = f'T{f}{n:02d}'
        b = floors[f][name]
        print(f"floor {f} {name}: {len(b['walls'])} walls, {len(b['windows'])} windows, {len(b['doors'])} doors, {len(b['rooms'])} rooms")

with open('js/floors.js', 'w') as fh:
    fh.write('// Rooms per floor, traced from the cadastral floor plans by tools/floor_walls.py.\n')
    fh.write('// floor -> building -> walls/windows/doors as [x, z, width, depth] (metres from the building centre,\n')
    fh.write('// top-left corner; windows add the side N/E/S/W) and rooms {id, x, z, area, g}: g = [x0, z0, columns, hex]\n')
    fh.write('// is the room floor on a 0.5 m grid, one bit per cell, row by row from (x0, z0).\n')
    fh.write('window.BIL_FLOORS = ' + json.dumps(floors, separators=(',', ':')) + ';\n')
