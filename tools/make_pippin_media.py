"""Builds docs/pippin/ from Pippin's 03-art folder: the four star-counting videos, two wolf stills and two stars.

  python3 tools/make_pippin_media.py "<.../PIPPIN 面試資料/03-art>"

Needs Pillow and ffmpeg. Timings follow the author's page: countdown 3-2-1 (0.82 s + 0.18 s gap each),
then one symbol every 0.9 s. The wolf's outline shows one beat before the eyes open and fades one beat after.
"""
import subprocess, sys
from pathlib import Path
from PIL import Image

ART = Path(sys.argv[1])
OUT = Path(__file__).resolve().parent.parent / 'docs' / 'pippin'
OUT.mkdir(parents=True, exist_ok=True)
W, H, FPS, BEAT = 1280, 720, 30, .9
SEQ = list('★◆◆●★★◆★◆◆★★')

def art(name, size=None, how=Image.LANCZOS):
    im = Image.open(ART / name).convert('RGBA')
    return im.resize(size, how) if size else im

valley, sleeping, awake = (art(f'04-Wolf/{n}.png', (W, H), Image.NEAREST) for n in ('01-valley', '02-sleeping', '03-awake'))
digits = {n: art(f'01-Symbols/{f}.png', (92, 123)) for n, f in ((3, '06-count-3'), (2, '07-count-2'), (1, '08-count-1'))}
FILES = {'★': '01-star', '◆': '02-diamond', '●': '03-circle'}

def ease(x):                       # CSS ease-in-out, close enough
    x = min(1, max(0, x)); return x * x * (3 - 2 * x)

class Fade:                        # an opacity that glides to its target, like a CSS transition
    def __init__(self, dur, v=0): self.dur, self.a, self.b, self.t0 = dur, v, v, -9
    def at(self, t): return self.a + (self.b - self.a) * ease((t - self.t0) / self.dur)
    def to(self, v, t):
        if v != self.b: self.a, self.b, self.t0 = self.at(t), v, t

def paste(base, im, cx, cy, op=1):
    if op <= 0: return
    if op < 1:
        im = im.copy(); im.putalpha(im.getchannel('A').point(lambda p: round(p * op)))
    base.alpha_composite(im, (round(cx - im.width / 2), round(cy - im.height / 2)))

def scene(outline, lit):
    base = valley
    if outline > 0: base = Image.blend(base, sleeping, outline)
    if lit > 0: base = Image.blend(base, awake, lit)
    return base.copy()

def video(name, mode):
    size = .14 * H if mode == 'move' else .18 * H
    rail = art('01-Symbols/09-rail.png', (round(size * 2.95), round(size * .95)))
    sym = {c: art(f'01-Symbols/{f}.png', (round(size * .66),) * 2) for c, f in FILES.items()}
    cy = H * .185 if mode == 'move' else H * .84
    steps, opens = list(SEQ), SEQ.index('●')
    if mode == 'after': opens = len(SEQ)
    if mode in ('after', 'pause'): steps[opens:opens] = ['', '']
    count, tail = 3.0, 2.15 if mode == 'after' else 0
    total = count + len(steps) * BEAT + tail
    outline, lit, band = Fade(1.4), Fade(.6), Fade(.3, 1)
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
        '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(OUT / name)], stdin=subprocess.PIPE)
    for f in range(round(total * FPS)):
        t = f / FPS
        if t < count:
            im = scene(0, 0); n, p = 3 - int(t), t % 1
            if p < .82: paste(im, digits[n], W / 2, H / 2, ease(p / .12) * ease((.82 - p) / .16))
        else:
            i = int((t - count) / BEAT + 1e-6); p = t - count - i * BEAT
            if i < len(steps):
                outline.to(.82 if opens - 1 <= i <= opens + 2 else 0, t); lit.to(1 if opens <= i <= opens + 1 else 0, t)
                band.to(1 if steps[i] else 0, t)
            else:
                lit.to(0, t); band.to(0, t)
                if t - count - len(steps) * BEAT >= .65: outline.to(0, t)
            im = scene(outline.at(t), lit.at(t)); paste(im, rail, W / 2, cy, band.at(t))
            if i < len(steps) and steps[i]: paste(im, sym[steps[i]], W / 2, cy, .45 + .55 * ease(p / .26))
        ff.stdin.write(im.convert('RGB').tobytes())
    ff.stdin.close(); assert ff.wait() == 0
    print(name, f'{total:.2f}s', (OUT / name).stat().st_size // 1024, 'KB')

video('stars.mp4', '')             # 原版
video('stars-after.mp4', 'after')  # A 數完再睜眼
video('stars-move.mp4', 'move')    # B 符號移到額頭
video('stars-pause.mp4', 'pause')  # C 睜眼時暫停

for name, im in (('wolf-awake', awake), ('wolf-sleeping', sleeping)):
    im.convert('RGB').resize((768, 432), Image.NEAREST).save(OUT / f'{name}.webp', lossless=True)
for name, f in (('star', '01-Symbols/04-star-rule'), ('star-big', '01-Symbols/05-star-ending')):
    art(f'{f}.png').save(OUT / f'{name}.webp', quality=90)
