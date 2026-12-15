"""Turn the hand-drawn road plan (tools/road-plan.png) into ground masks for the 3D model.

The plan is drawn at 4.5 px per metre. Block 2 (14x55 m, centre x=-18, z=-7.5 in the model)
is the anchor. Writes images/ground-road.png and images/ground-walk.png (white = surface)
and prints the plan's tree positions in model metres.
Run: python3 tools/plan_ground.py
"""
from PIL import Image, ImageFilter

K = 4.5                      # px per metre
ANCHOR_PX = (398.5, 227.5)   # centre of block 2 on the plan
ANCHOR_M = (-18.0, -7.5)
PAD_R = 80                   # the plan stops at the dormitory: repeat its right edge to x~100 m
UP = 4                       # upscale so the edges stay crisp on the ground

def model_xz(px, py):
    return ANCHOR_M[0] + (px - ANCHOR_PX[0]) / K, ANCHOR_M[1] + (py - ANCHOR_PX[1]) / K

def near(c, ref, tol=14):
    return all(abs(a - b) <= tol for a, b in zip(c, ref))

src = Image.open('tools/road-plan.png').convert('RGB')
W, H = src.size
img = Image.new('RGB', (W + PAD_R, H))
img.paste(src, (0, 0))
edge = src.crop((W - 1, 0, W, H))
for x in range(W, W + PAD_R):
    img.paste(edge, (x, 0))

road = Image.new('L', img.size, 0)
walk = Image.new('L', img.size, 0)
rp, wp, ip = road.load(), walk.load(), img.load()
for y in range(15, 657):            # rows above 15 and below 657 are the screenshot's border
    for x in range(6, img.size[0]):
        c = ip[x, y]
        if near(c, (159, 169, 183)) or near(c, (85, 97, 115), 20):
            rp[x, y] = 255
        elif near(c, (138, 138, 138), 8):
            (rp if y >= 470 else wp)[x, y] = 255   # dark band by the avenue = bus lane; inside = footpaths
        elif min(c) >= 200 and max(c) - min(c) <= 12:
            wp[x, y] = 255                          # pavements, curbs, zebra stripes
# labels written on buildings and fields are not pavements: drop white next to them
solid = Image.new('L', img.size, 0)
sp = solid.load()
for y in range(H):
    for x in range(img.size[0]):
        c = ip[x, y]
        if any(near(c, r, 10) for r in ((204, 45, 32), (194, 194, 194), (222, 222, 222), (115, 180, 124), (97, 78, 124))):
            sp[x, y] = 255
sp2 = solid.filter(ImageFilter.MaxFilter(5)).load()
for y in range(H):
    for x in range(img.size[0]):
        if sp2[x, y]:
            wp[x, y] = 0
for y in range(330, 362):            # the little «I ❤ BIL» label in the park
    for x in range(232, 249):
        wp[x, y] = 0
# the avenue's name is written across the far pavement: paint it over
for y in range(628, 657):
    for x in range(290, 570):
        rp[x, y], wp[x, y] = (0, 255) if y >= 643 else (255, 0)
# close the 1-3 px holes left by text, arrows and the frame line
road = road.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
size = (img.size[0] * UP, img.size[1] * UP)
road.resize(size, Image.NEAREST).save('images/ground-road.png', optimize=True)
walk.resize(size, Image.NEAREST).save('images/ground-walk.png', optimize=True)

x0, z0 = model_xz(0, 0)
x1, z1 = model_xz(img.size[0], H)
print(f'ground plane: x {x0:.2f}..{x1:.2f}, z {z0:.2f}..{z1:.2f}')

# trees: dark-green blobs
seen = set()
trees = []
for y in range(H):
    for x in range(W):
        if (x, y) in seen or not near(src.getpixel((x, y)), (47, 105, 44), 10):
            continue
        stack, pts = [(x, y)], []
        seen.add((x, y))
        while stack:
            a, b = stack.pop()
            pts.append((a, b))
            for n in ((a + 1, b), (a - 1, b), (a, b + 1), (a, b - 1)):
                if 0 <= n[0] < W and 0 <= n[1] < H and n not in seen and near(src.getpixel(n), (47, 105, 44), 10):
                    seen.add(n)
                    stack.append(n)
        if len(pts) >= 12:
            cx = sum(p[0] for p in pts) / len(pts)
            cy = sum(p[1] for p in pts) / len(pts)
            trees.append(tuple(round(v, 1) for v in model_xz(cx, cy)))
print('trees', len(trees), str([list(t) for t in trees]).replace(' ', ''))
