"""
Cuts the director's Unit Roster Reference sheet (docs/art/unit-roster-reference.webp) into one transparent PNG per unit in public/art/units/.
Usage: python3 tools/art/extract-roster.py [debug-dir]
Method: per cell, the parchment background is estimated per row from the cell's left and right edges, pixels far from it are the figure
(soft alpha ramp), tiny specks are dropped, the name pill and cell border are excluded by the crop, and the figure is trimmed and upscaled 2x.
"""
import json, sys
import numpy as np
from PIL import Image

SRC = 'docs/art/unit-roster-reference.webp'
OUT = 'public/art/units'
COLS = [(322, 540), (543, 760), (764, 982), (986, 1211), (1215, 1432), (1436, 1658)]
ROWS = [(219, 299), (328, 407), (436, 513), (542, 619), (648, 729)]
GRID = [
    ['tagalog_warrior', 'tagalog_bowman', 'tagalog_spearman', 'tagalog_champion', 'tagalog_conjurer', 'commander_tagalog'],
    ['pintado_warrior', 'pintado_marksman', 'pintado_spearman', 'pintado_berserker', 'pintado_shaman', 'commander_pintado'],
    ['moro_infantry', 'moro_ranger', 'moro_spearguard', 'moro_executioner', 'moro_mystic', 'commander_moro'],
    ['bontoc_warrior', 'kalinga_sharpshooter', 'ifugao_pikeman', 'ifugao_aristocrat', 'ibaloi_healer', 'commander_cordillera'],
    ['corrupted_soul', 'manananggal', 'tikbalang', 'kapre', 'mangkukulam', 'commander_aswang'],
]
im = np.asarray(Image.open(SRC).convert('RGB')).astype(np.float32)
index = {}
for r, (y0, y1) in enumerate(ROWS):
    for c, (x0, x1) in enumerate(COLS):
        uid = GRID[r][c]
        cell = im[y0:y1, x0:x1]
        bg = (np.median(cell[:, :5], axis=1, keepdims=True) + np.median(cell[:, -5:], axis=1, keepdims=True)) / 2
        d = np.sqrt(((cell - bg) ** 2).sum(axis=2))
        a = np.clip((d - 28) / 34, 0, 1)
        m = a > 0.5
        # keep only connected blobs of reasonable size (BFS labelling)
        lab = np.zeros(m.shape, np.int32); n = 0; sizes = {}
        H, W = m.shape
        for y in range(H):
            for x in range(W):
                if m[y, x] and not lab[y, x]:
                    n += 1; stack = [(y, x)]; lab[y, x] = n; cnt = 0
                    while stack:
                        cy, cx = stack.pop(); cnt += 1
                        for dy in (-1, 0, 1):
                            for dx in (-1, 0, 1):
                                ny, nx = cy + dy, cx + dx
                                if 0 <= ny < H and 0 <= nx < W and m[ny, nx] and not lab[ny, nx]:
                                    lab[ny, nx] = n; stack.append((ny, nx))
                    sizes[n] = cnt
                    pts = np.argwhere(lab == n) if cnt < 4000 else None
                    bw = bh = 99
                    if pts is not None:
                        bh = pts[:, 0].max() - pts[:, 0].min() + 1; bw = pts[:, 1].max() - pts[:, 1].min() + 1
                    if min(bw, bh) <= 3 and cnt < 4 * max(bw, bh): sizes[n] = 0  # border or pill-edge line, not a figure
        keep = {k for k, v in sizes.items() if v >= 25}
        a = a * np.isin(lab, list(keep))
        a = np.maximum(a, 0)
        ys, xs = np.nonzero(a > 0.05)
        y_a, y_b, x_a, x_b = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        rgb = np.clip(cell[y_a:y_b, x_a:x_b], 0, 255)
        # un-premultiply the parchment out of soft edges so no beige halo remains
        al = a[y_a:y_b, x_a:x_b, None]
        b = bg[y_a:y_b, :1, :]
        fg = np.where(al > 0.02, (rgb - (1 - al) * b) / np.maximum(al, 0.02), rgb)
        fg = fg * (0.35 + 0.65 * np.clip(al, 0, 1) ** 2)  # darken soft edge pixels so no pale parchment halo shows against the battlefield
        al = np.clip((al - 0.25) / 0.75, 0, 1)
        out = np.dstack([np.clip(fg, 0, 255), al[:, :, 0] * 255]).astype(np.uint8)
        img = Image.fromarray(out, 'RGBA')
        img = img.resize((img.width * 2, img.height * 2), Image.LANCZOS)
        img.save(f'{OUT}/{uid}.png', optimize=True)
        index[uid] = {'w': img.width, 'h': img.height}
index['commander'] = index['commander_tagalog']
Image.open(f'{OUT}/commander_tagalog.png').save(f'{OUT}/commander.png')
json.dump(index, open(f'{OUT}/index.json', 'w'), indent=2)
if len(sys.argv) > 1:
    sheet = Image.new('RGBA', (1500, 1100), (120, 110, 140, 255))
    x = y = 8; rowh = 0
    for uid in index:
        t = Image.open(f'{OUT}/{uid}.png')
        if x + t.width > 1490: x = 8; y += rowh + 8; rowh = 0
        sheet.alpha_composite(t, (x, y)); x += t.width + 8; rowh = max(rowh, t.height)
    sheet.save(sys.argv[1] + '/roster-extract.png')
print(len(index), 'sprites')
