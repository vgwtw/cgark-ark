"""Draw the small pictures of the animals a player can pick (docs/models/pets/icons), in the fur colours set in index.html (COATS).
Needs numpy and Pillow. Run from the repo root: python3 tools/make_pet_icons.py"""
import json, re, struct
import numpy as np
from PIL import Image

SIZE, SS = 128, 4
PALETTE = Image.open('docs/models/pets/Textures/colormap.png').convert('RGB')
html = open('index.html', encoding='utf8').read()
COATS = {m[0]: ((int(m[1]), int(m[2])), m[3], m[4]) for m in
         re.findall(r"(\w+):\s*\{at:\[(\d+), (\d+)\], from:'(#\w{6})', to:'(#\w{6})'\}", html)}
rgb = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)], float)


def read(j, b, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]
    n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    dt = np.dtype({5126: '<f4', 5123: '<u2', 5125: '<u4', 5121: 'u1'}[a['componentType']])
    o = v.get('byteOffset', 0) + a.get('byteOffset', 0); st = v.get('byteStride', dt.itemsize * n)
    return np.array([np.frombuffer(b, dt, n, o + k * st) for k in range(a['count'])])


def matrix(n):
    if 'matrix' in n: return np.array(n['matrix']).reshape(4, 4).T
    x, y, z, w = n.get('rotation', [0, 0, 0, 1]); M = np.eye(4)
    M[:3, :3] = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]) * np.array(n.get('scale', [1, 1, 1]))
    M[:3, 3] = n.get('translation', [0, 0, 0]); return M


def draw(animal):
    d = open(f'assets-src/models/pets/animal-{animal}.glb', 'rb').read(); l = struct.unpack_from('<I', d, 12)[0]
    j = json.loads(d[20:20 + l]); b = d[28 + l:]
    tex = np.array(PALETTE, float)
    if animal in COATS:
        (x, y), c0, c1 = COATS[animal]; t = np.linspace(0, 1, 128)[:, None]
        tex[y:y + 128, x:x + 32] = (rgb(c0) * (1 - t) + rgb(c1) * t)[:, None]
    tris = []
    def walk(i, M):
        n = j['nodes'][i]; M = M @ matrix(n)
        for p in j['meshes'][n['mesh']]['primitives'] if 'mesh' in n else []:
            P = read(j, b, p['attributes']['POSITION']) @ M[:3, :3].T + M[:3, 3]; T = read(j, b, p['attributes']['TEXCOORD_0'])
            N = read(j, b, p['attributes']['NORMAL']) @ M[:3, :3].T; I = read(j, b, p['indices']).reshape(-1, 3); tris.append((P[I], T[I], N[I]))
        for c in n.get('children', []): walk(c, M)
    for r in j['scenes'][j.get('scene', 0)]['nodes']: walk(r, np.eye(4))
    P, T, N = (np.concatenate(x) for x in zip(*tris)); N /= np.linalg.norm(N, axis=2, keepdims=True) + 1e-9
    a, e = np.radians(32), np.radians(22)   # seen from the front, a little to the side and above
    R = np.array([[1, 0, 0], [0, np.cos(e), -np.sin(e)], [0, np.sin(e), np.cos(e)]]) @ np.array([[np.cos(a), 0, np.sin(a)], [0, 1, 0], [-np.sin(a), 0, np.cos(a)]])
    V = P @ R.T; lo, hi = V.reshape(-1, 3).min(0), V.reshape(-1, 3).max(0); S = SIZE * SS; k = S * .94 / max(hi[0] - lo[0], hi[1] - lo[1])
    X = (V[..., 0] - (lo[0] + hi[0]) / 2) * k + S / 2; Y = S / 2 - (V[..., 1] - (lo[1] + hi[1]) / 2) * k; Z = V[..., 2]
    shade = np.clip(.72 + .4 * (N @ (np.array([.35, .8, .6]) / 1.06)), .5, 1.08)
    img = np.zeros((S, S, 4)); depth = np.full((S, S), -1e9)
    for x, y, z, uv, s in zip(X, Y, Z, T, shade):
        x0, x1, y0, y1 = int(max(0, x.min())), int(min(S - 1, x.max() + 1)), int(max(0, y.min())), int(min(S - 1, y.max() + 1))
        D = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
        if abs(D) < 1e-6 or x1 < x0 or y1 < y0: continue
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5)
        w0 = ((y[1] - y[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y[2])) / D; w1 = ((y[2] - y[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y[2])) / D; w2 = 1 - w0 - w1
        zz = w0 * z[0] + w1 * z[1] + w2 * z[2]; box = depth[y0:y1 + 1, x0:x1 + 1]; m = (w0 >= -1e-4) & (w1 >= -1e-4) & (w2 >= -1e-4) & (zz > box)
        if not m.any(): continue
        W = np.stack([w0[m], w1[m], w2[m]], 1); q = W @ uv; box[m] = zz[m]
        c = tex[np.clip((q[:, 1] % 1 * 512).astype(int), 0, 511), np.clip((q[:, 0] % 1 * 512).astype(int), 0, 511)]
        img[y0:y1 + 1, x0:x1 + 1][m] = np.concatenate([np.clip(c * (W @ s)[:, None], 0, 255), np.full((len(c), 1), 255)], 1)
    al = img[..., 3:] / 255; f = lambda A: A.reshape(SIZE, SS, SIZE, SS, -1).mean((1, 3)); al2 = f(al); col = f(img[..., :3] * al) / np.maximum(al2, 1e-6)
    Image.fromarray(np.concatenate([col, al2 * 255], 2).round().astype('uint8'), 'RGBA').save(f'docs/models/pets/icons/animal-{animal}.png', optimize=True)


picks = re.findall(r"skill:.*?animal: '(\w+)'", re.search(r'ARK_SKILLS = \[(.*?)\];', open('docs/roster.js', encoding='utf8').read(), re.S)[1])
for name in picks: draw(name); print('icon', name)
