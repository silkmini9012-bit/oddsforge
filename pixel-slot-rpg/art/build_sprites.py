#!/usr/bin/env python3
"""FATE FOUNDRY - procedural pixel-art sprite builder (dev only, not shipped).

Draws every sprite as pixel data from code, using a locked 32-colour palette,
then packs them into assets/sprites.png + assets/sprites.json.

    python3 art/build_sprites.py

Every animated state is checked: no two frames of one animation may be equal.
"""
import json
import warnings
warnings.filterwarnings("ignore", category=DeprecationWarning)
import math
import os
import random
import sys

from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_PNG = os.path.join(ROOT, 'assets', 'sprites.png')
OUT_JSON = os.path.join(ROOT, 'assets', 'sprites.json')

PALETTE = ['#0b0a0f', '#16131c', '#221e2b', '#2f2940', '#433a55', '#5a4d6e', '#7a6a8f', '#a89bb5',
           '#d8cfe0', '#f2e8d5', '#3a0d12', '#6b1520', '#a32230', '#e0424a', '#ff8a5b', '#ffd166',
           '#7a5cff', '#4a33b8', '#1f6b4a', '#2fae7a', '#6ff2b0', '#0d2a4a', '#1e5f8c', '#3fa9d8',
           '#8ee6ff', '#4a2a12', '#8a5a20', '#c98a2e', '#f0b94a', '#8c1d3a', '#ff5fa2', '#b8b8c8']


def rgba(h):
    return (int(h[1:3], 16), int(h[3:5], 16), int(h[5:7], 16), 255)


(K, D1, D2, D3, P1, P2, P3, L1, L2, CR,
 R0, R1, R2, R3, OR, YL, V2, V1, G1, G2, G3,
 B0, B1, B2, B3, BR0, BR1, BR2, BR3, M1, PK, SV) = [rgba(h) for h in PALETTE]
PAL_SET = set(rgba(h) for h in PALETTE)


# ---------------------------------------------------------------- canvas
class Cv:
    def __init__(self, w, h):
        self.w, self.h = w, h
        self.im = Image.new('RGBA', (w, h), (0, 0, 0, 0))
        self.p = self.im.load()

    def px(self, x, y, c):
        x = int(math.floor(x + 0.5))
        y = int(math.floor(y + 0.5))
        if c and 0 <= x < self.w and 0 <= y < self.h:
            self.p[x, y] = c

    def get(self, x, y):
        if 0 <= x < self.w and 0 <= y < self.h:
            return self.p[x, y]
        return (0, 0, 0, 0)

    def rect(self, x0, y0, x1, y1, c):
        x0, x1 = sorted((int(round(x0)), int(round(x1))))
        y0, y1 = sorted((int(round(y0)), int(round(y1))))
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                self.px(x, y, c)

    def line(self, x0, y0, x1, y1, c, w=1):
        x0, y0, x1, y1 = [int(math.floor(v + 0.5)) for v in (x0, y0, x1, y1)]
        dx, dy = abs(x1 - x0), -abs(y1 - y0)
        sx = 1 if x0 < x1 else -1
        sy = 1 if y0 < y1 else -1
        err = dx + dy
        while True:
            self.px(x0, y0, c)
            if w > 1:
                self.px(x0 + 1, y0, c)
            if w > 2:
                self.px(x0, y0 + 1, c)
            if x0 == x1 and y0 == y1:
                break
            e2 = 2 * err
            if e2 >= dy:
                err += dy
                x0 += sx
            if e2 <= dx:
                err += dx
                y0 += sy

    def ell(self, cx, cy, rx, ry, c):
        for y in range(int(cy - ry - 1), int(cy + ry + 2)):
            for x in range(int(cx - rx - 1), int(cx + rx + 2)):
                if rx <= 0 or ry <= 0:
                    continue
                if ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1.0:
                    self.px(x, y, c)

    def disc(self, cx, cy, r, c):
        self.ell(cx, cy, r, r, c)

    def poly(self, pts, c):
        ys = [p[1] for p in pts]
        for y in range(int(math.floor(min(ys))), int(math.ceil(max(ys))) + 1):
            yc = y + 0.5
            xs = []
            n = len(pts)
            for i in range(n):
                x0, y0 = pts[i]
                x1, y1 = pts[(i + 1) % n]
                if (y0 <= yc < y1) or (y1 <= yc < y0):
                    xs.append(x0 + (yc - y0) * (x1 - x0) / (y1 - y0))
            xs.sort()
            for i in range(0, len(xs) - 1, 2):
                for x in range(int(math.ceil(xs[i] - 0.5)), int(math.floor(xs[i + 1] - 0.5)) + 1):
                    self.px(x, y, c)

    def paste(self, other, ox, oy):
        for y in range(other.h):
            for x in range(other.w):
                c = other.p[x, y]
                if c[3]:
                    self.px(x + ox, y + oy, c)


def from_image(im):
    cv = Cv(im.width, im.height)
    cv.im.paste(im, (0, 0))
    cv.p = cv.im.load()
    return cv


def outline(im, col=K):
    """1px outline (4-neighbour) around every opaque pixel."""
    w, h = im.size
    src = im.load()
    out = im.copy()
    o = out.load()
    for y in range(h):
        for x in range(w):
            if src[x, y][3]:
                continue
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < w and 0 <= ny < h and src[nx, ny][3]:
                    o[x, y] = col
                    break
    return out


def remap(im, mapping):
    out = im.copy()
    p = out.load()
    for y in range(out.height):
        for x in range(out.width):
            c = p[x, y]
            if c[3] and c in mapping:
                p[x, y] = mapping[c]
    return out


def lum(c):
    return 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]


def ramp_map(ramp):
    """Map every palette colour (except outline black) onto a ramp by luminance."""
    cols = sorted([c for c in PAL_SET if c != K], key=lum)
    m = {}
    n = len(cols)
    for i, c in enumerate(cols):
        m[c] = ramp[min(len(ramp) - 1, int(i * len(ramp) / n))]
    return m


GOLD_MAP = ramp_map([BR0, BR1, BR1, BR2, BR2, BR3, BR3, YL, YL, CR])
VOID_MAP = ramp_map([D1, D2, D3, V1, V1, V2, V2, PK, PK, B3])


def bbox(im):
    return im.getbbox()


def bottom_align(im, ay):
    b = bbox(im)
    if not b:
        return im
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    dy = ay - (b[3] - 1)
    out.paste(im.crop(b), (b[0], b[1] + dy))
    return out


def rot(im, deg, ay):
    r = im.rotate(deg, resample=Image.NEAREST, expand=False,
                  center=(im.width / 2, im.height / 2))
    return bottom_align(r, ay)


def flatten(im, f, ay, widen=1.2):
    b = bbox(im)
    if not b:
        return im
    c = im.crop(b)
    nw = min(im.width, max(1, int(round(c.width * widen))))
    nh = max(1, int(round(c.height * f)))
    c = c.resize((nw, nh), Image.NEAREST)
    out = Image.new('RGBA', im.size, (0, 0, 0, 0))
    cx = (b[0] + b[2]) // 2
    out.paste(c, (max(0, cx - nw // 2), ay - nh + 1))
    return out


def fade(im, level):
    out = im.copy()
    p = out.load()
    for y in range(out.height):
        for x in range(out.width):
            if level == 1 and (x + y) % 2 == 0:
                p[x, y] = (0, 0, 0, 0)
            elif level == 2 and not (x % 2 == 0 and y % 2 == 0):
                p[x, y] = (0, 0, 0, 0)
    return out


def debris(im, seed, n, ay):
    out = from_image(im)
    rnd = random.Random(seed)
    b = bbox(im) or (0, 0, im.width, im.height)
    cols = [c for c in set(im.getdata()) if c[3]] or [L1]
    cols.sort()
    for _ in range(n):
        x = rnd.randint(max(0, b[0] - 3), min(im.width - 1, b[2] + 2))
        y = rnd.randint(max(0, ay - 4), ay)
        out.px(x, y, rnd.choice(cols))
    return out.im


def death_frames(raw, n, ay, mode='topple'):
    """raw = un-outlined pose image (usually hurt pose)."""
    fr = []
    if mode == 'squash':
        seq = [flatten(raw, 0.8, ay, 1.1), flatten(raw, 0.55, ay, 1.3), flatten(raw, 0.3, ay, 1.5)]
        seq.append(fade(seq[-1], 1))
        while len(seq) < n:
            seq.append(fade(seq[-1], 2))
        return seq[:n]
    if n == 4:
        seq = [rot(raw, 30, ay), rot(raw, 90, ay), flatten(rot(raw, 90, ay), 0.6, ay)]
        seq.append(fade(seq[-1], 1))
    elif n == 5:
        seq = [rot(raw, 15, ay), rot(raw, 50, ay), rot(raw, 90, ay), flatten(rot(raw, 90, ay), 0.6, ay)]
        seq.append(fade(seq[-1], 1))
    else:
        r90 = rot(raw, 90, ay)
        seq = [rot(raw, 12, ay), rot(raw, 40, ay), r90, flatten(r90, 0.65, ay),
               debris(flatten(r90, 0.45, ay, 1.35), 7, 10, ay)]
        seq.append(fade(seq[-1], 1))
    return seq


# ---------------------------------------------------------------- registry
SPRITES = {}   # name -> dict(frames=[Image], fps, anchor, loop, extra)


def add(name, frames, fps, anchor, loop=True, do_outline=True, unique=True, **extra):
    imgs = [outline(f) if do_outline else f for f in frames]
    if unique and len(imgs) > 1:
        raw = [i.tobytes() for i in imgs]
        for a in range(len(raw)):
            for b in range(a + 1, len(raw)):
                if raw[a] == raw[b]:
                    raise SystemExit('DUPLICATE FRAMES in %s: %d == %d' % (name, a, b))
    for im in imgs:
        for c in set(im.getdata()):
            if c[3] and c not in PAL_SET:
                raise SystemExit('OFF-PALETTE colour %r in %s' % (c, name))
    SPRITES[name] = dict(frames=imgs, fps=fps, anchor=list(anchor), loop=loop, extra=extra)


# ================================================================ HEROES
HERO = 24
HAY = 22  # feet line

STYLES = {
    'wanderer': dict(cloak=(BR0, BR1), tunic=(P2, P3), belt=BR1, legs=D3, boots=BR0, skin=(OR, BR2),
                     weapon='sword', sleeve=P2),
    'blademaster': dict(cloak=(R1, R2), tunic=(R1, R2), belt=YL, legs=D2, boots=D1, skin=(OR, BR2),
                        weapon='greatsword', sleeve=R2),
    'warden': dict(cloak=(B0, B1), tunic=(B1, SV), belt=BR1, legs=B0, boots=D2, skin=(OR, BR2),
                   weapon='mace', sleeve=SV),
    'reaper': dict(cloak=(D2, D3), tunic=(D3, P1), belt=M1, legs=D2, boots=D1, skin=(OR, BR2),
                   weapon='scythe', sleeve=D3),
    'starseer': dict(cloak=(V1, V2), tunic=(V1, V2), belt=YL, legs=V1, boots=D3, skin=(OR, BR2),
                     weapon='staff', sleeve=V2),
}


def draw_weapon(cv, kind, hx, hy, ang):
    a = math.radians(ang)
    dx, dy = math.cos(a), math.sin(a)
    px_, py_ = -dy, dx  # perpendicular
    if kind == 'sword':
        cv.line(hx - dx, hy - dy, hx, hy, BR1)
        cv.px(hx + px_, hy + py_, BR2)
        cv.px(hx - px_, hy - py_, BR2)
        cv.line(hx + dx, hy + dy, hx + dx * 7, hy + dy * 7, SV)
        cv.px(hx + dx * 7, hy + dy * 7, L2)
        cv.px(hx + dx * 3, hy + dy * 3, L2)
    elif kind == 'greatsword':
        cv.line(hx - dx * 2, hy - dy * 2, hx, hy, R0)
        cv.line(hx + px_ * 2, hy + py_ * 2, hx - px_ * 2, hy - py_ * 2, YL)
        cv.line(hx + dx, hy + dy, hx + dx * 11, hy + dy * 11, SV)
        cv.line(hx + dx + px_, hy + dy + py_, hx + dx * 10 + px_, hy + dy * 10 + py_, L2)
        cv.px(hx + dx * 11, hy + dy * 11, CR)
    elif kind == 'mace':
        cv.line(hx - dx, hy - dy, hx + dx * 5, hy + dy * 5, BR1)
        cv.disc(hx + dx * 6, hy + dy * 6, 1.6, SV)
        cv.px(hx + dx * 6 - px_, hy + dy * 6 - py_, L2)
        cv.px(hx + dx * 7.5, hy + dy * 7.5, L1)
    elif kind == 'scythe':
        cv.line(hx - dx * 3, hy - dy * 3, hx + dx * 10, hy + dy * 10, BR1)
        ex, ey = hx + dx * 10, hy + dy * 10
        for k in range(1, 7):
            cx = ex + px_ * k - dx * (k * k * 0.12)
            cy = ey + py_ * k - dy * (k * k * 0.12)
            cv.px(cx, cy, L2 if k < 5 else SV)
            if k < 5:
                cv.px(cx + dx * 0.9, cy + dy * 0.9, SV)
        cv.px(ex, ey, G3)
    elif kind == 'staff':
        cv.line(hx - dx * 3, hy - dy * 3, hx + dx * 8, hy + dy * 8, BR2)
        sx, sy = hx + dx * 10, hy + dy * 10
        for ox, oy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            cv.px(sx + ox, sy + oy, YL)
        cv.px(sx, sy, CR)
        cv.px(sx + 2 * dx, sy + 2 * dy, YL)


def draw_shield(cv, x, y):
    cv.ell(x, y, 2.6, 3.2, B1)
    cv.ell(x, y, 1.4, 2.0, B2)
    cv.px(x, y, YL)
    for t in range(0, 360, 45):
        cv.px(x + 2.6 * math.cos(math.radians(t)), y + 3.2 * math.sin(math.radians(t)), SV)


def draw_head_side(cv, cls, st, x, y, sway, hurt):
    """x,y = top-left of a 5x6 head box, facing right."""
    sk, sk2 = st['skin']
    eye = None
    if cls == 'wanderer':
        cv.rect(x + 1, y + 3, x + 4, y + 5, sk)
        cv.px(x + 5, y + 3, sk)
        cv.rect(x + 1, y + 5, x + 3, y + 5, sk2)            # jaw line
        cv.rect(x - 1, y - 1, x + 4, y + 1, BR1)            # hood
        cv.rect(x - 1, y - 1, x + 0, y + 6, BR1)
        cv.rect(x - 1, y + 2, x - 1, y + 6, BR0)
        cv.rect(x + 1, y + 2, x + 4, y + 2, BR0)            # hood shadow over the brow
        cv.px(x + 4, y + 1, BR0)
        cv.px(x - 2, y + 1 + sway % 2, BR0)
        eye = (x + 3, y + 3)
    elif cls == 'blademaster':
        cv.rect(x + 1, y + 3, x + 3, y + 5, sk)
        cv.rect(x + 1, y + 5, x + 3, y + 5, sk2)
        cv.rect(x + 1, y + 3, x + 2, y + 3, sk2)            # brim shadow
        cv.rect(x - 1, y - 1, x + 4, y + 2, SV)             # steel helmet
        cv.rect(x, y - 1, x + 3, y - 1, L2)
        cv.rect(x - 1, y, x, y + 4, L1)
        cv.rect(x + 4, y + 2, x + 4, y + 4, SV)             # nose guard
        cv.line(x - 2, y + 1, x - 4, y + 2 + (sway % 3) - 1, R3)   # cloth tail
        cv.px(x - 5, y + 3 + (sway % 2), R2)
        eye = (x + 3, y + 3)
    elif cls == 'warden':
        cv.rect(x - 1, y - 1, x + 4, y + 5, SV)
        cv.rect(x, y - 1, x + 2, y - 1, L2)
        cv.rect(x - 1, y + 3, x + 0, y + 5, L1)
        cv.rect(x + 2, y + 2, x + 4, y + 2, K)              # visor slit
        cv.px(x + 4, y + 2, B3)
        cv.rect(x + 3, y + 4, x + 4, y + 5, L1)             # cheek plate
        cv.px(x + 1, y + 3, L1)
        cv.line(x, y - 2, x - 3 - sway % 2, y - 1 + sway % 2, B2)  # plume
        cv.px(x + 1, y - 2, B3)
        cv.px(x - 1, y - 2, B2)
    elif cls == 'reaper':
        cv.rect(x - 1, y - 2, x + 5, y + 6, D3)
        cv.px(x, y - 3, D3)
        cv.rect(x + 1, y - 2, x + 4, y - 2, P1)
        cv.rect(x - 1, y + 1, x - 1, y + 6, D2)
        cv.rect(x + 2, y + 1, x + 5, y + 5, K)              # deep hood
        cv.px(x + 3, y + 3, G3)
        cv.px(x + 5, y + 3, G3)
        cv.px(x + 4, y + 4, G1)
        cv.px(x - 2, y + 4 + sway % 2, D2)
    elif cls == 'starseer':
        cv.rect(x + 1, y + 2, x + 4, y + 5, sk)
        cv.px(x + 5, y + 3, sk)
        cv.rect(x + 1, y + 5, x + 3, y + 5, sk2)
        cv.rect(x - 1, y - 1, x + 3, y + 0, L2)             # long white hair
        cv.rect(x - 1, y, x + 0, y + 8, L2)
        cv.rect(x - 1, y + 2, x - 1, y + 8, L1)
        cv.px(x + 1, y - 1, CR)
        cv.px(x - 2, y + 7 + sway % 2, L2)
        cv.rect(x - 1, y + 1, x + 4, y + 1, YL)             # circlet
        cv.px(x + 4, y + 1, B3)
        eye = (x + 3, y + 3)
    if eye:
        if hurt:
            cv.px(eye[0], eye[1], K)
            cv.px(eye[0] + 1, eye[1] - 1, K)
            cv.px(eye[0] - 1, eye[1] - 1, K)
        else:
            cv.px(eye[0], eye[1], K)
            cv.px(eye[0] + 1, eye[1], CR)                   # eye highlight


def hero_side(cls, bob=0, lean=0, sway=0, fa=(13, 22), fb=(9, 22), ha=(3, 4), hb=(-2, 4),
              wang=-60, hurt=False):
    st = STYLES[cls]
    cv = Cv(HERO, HERO)
    bx = 10 + lean
    hipx, hipy = 11 + lean, 15 + bob
    # cloak (behind)
    c1, c2 = st['cloak']
    long_ = 19 if cls in ('reaper', 'warden', 'starseer') else 17
    pts = [(bx, 9 + bob), (bx + 1, 9 + bob), (bx, long_ + bob), (bx - 3 - sway, long_ + 1 + bob),
           (bx - 2 - sway // 2, 12 + bob)]
    cv.poly(pts, c1)
    cv.line(bx - 1, 10 + bob, bx - 3 - sway, long_ + bob, c2)
    if cls == 'reaper':
        cv.px(bx - 3 - sway, long_ + 2 + bob, D2)
        cv.px(bx - 1 - sway, long_ + 2 + bob, D2)
    # back arm
    sx, sy = 11 + lean, 10 + bob
    dark = st['cloak'][0]
    cv.line(sx, sy, sx + hb[0], sy + hb[1], dark)
    cv.px(sx + hb[0], sy + hb[1], st['skin'][1])
    # legs
    cv.line(hipx - 1, hipy, fb[0], fb[1] - 1, D1 if st['legs'] != D1 else D2, 2)
    cv.rect(fb[0], fb[1] - 1, fb[0] + 2, fb[1], st['boots'])
    cv.line(hipx, hipy, fa[0], fa[1] - 1, st['legs'], 2)
    cv.rect(fa[0], fa[1] - 1, fa[0] + 2, fa[1], st['boots'])
    # torso
    t1, t2 = st['tunic']
    cv.rect(bx, 9 + bob, bx + 4, 15 + bob, t1)
    cv.rect(bx + 3, 9 + bob, bx + 4, 12 + bob, t2)
    cv.rect(bx, 13 + bob, bx + 4, 13 + bob, st['belt'])
    if cls in ('reaper', 'starseer'):
        cv.rect(bx - 1, 15 + bob, bx + 4, 17 + bob, t1)
        cv.px(bx + 4, 16 + bob, t2)
    if cls == 'warden':
        cv.rect(bx + 1, 9 + bob, bx + 4, 9 + bob, L2)
    draw_head_side(cv, cls, st, 10 + lean, 3 + bob, sway, hurt)
    if cls == 'warden':
        draw_shield(cv, sx + hb[0] + 1, sy + hb[1])
    # weapon then front arm
    hx, hy = sx + 1 + ha[0], sy + ha[1]
    draw_weapon(cv, st['weapon'], hx, hy, wang)
    cv.line(sx + 1, sy, hx, hy, st['sleeve'])
    cv.px(hx, hy, st['skin'][0])
    return cv.im


def draw_head_front(cv, cls, st, x, y, back, sway):
    sk, sk2 = st['skin']

    def face(top, eyes=True):
        cv.rect(x, top, x + 4, y + 5, sk)
        cv.rect(x, y + 5, x + 4, y + 5, sk2)
        cv.px(x + 2, y + 5, sk)
        if eyes:
            cv.px(x + 1, y + 3, K)
            cv.px(x + 3, y + 3, K)
            cv.px(x + 1, y + 2, CR)
            cv.px(x + 3, y + 2, CR)
    if cls == 'wanderer':
        cv.rect(x - 1, y - 1, x + 5, y + 6, BR1)
        cv.rect(x - 1, y + 2, x - 1, y + 6, BR0)
        cv.rect(x + 5, y + 2, x + 5, y + 6, BR0)
        if not back:
            face(y + 2, False)
            cv.rect(x, y + 1, x + 4, y + 1, BR0)
            cv.px(x + 1, y + 3, K); cv.px(x + 3, y + 3, K)
            cv.px(x + 2, y + 3, CR)
        else:
            cv.line(x + 2, y, x + 2, y + 6, BR0)
            cv.px(x + 1, y + 6, BR0); cv.px(x + 3, y + 6, BR0)
    elif cls == 'blademaster':
        if not back:
            face(y + 2, False)
            cv.px(x + 1, y + 3, K); cv.px(x + 3, y + 3, K)
        cv.rect(x - 1, y - 1, x + 5, y + 1, SV)
        cv.rect(x, y - 1, x + 4, y - 1, L2)
        cv.rect(x - 1, y + 2, x + 5, y + 2, L1)
        if not back:
            cv.rect(x + 2, y + 2, x + 2, y + 4, SV)
            cv.px(x, y + 2, K); cv.px(x + 4, y + 2, K)
        else:
            cv.rect(x - 1, y + 2, x + 5, y + 4, L1)
            cv.line(x + 2, y + 3, x + 2 + (sway % 3) - 1, y + 7, R3)
            cv.px(x + 2, y + 2, R3)
    elif cls == 'warden':
        cv.rect(x - 1, y - 1, x + 5, y + 5, SV)
        cv.rect(x, y - 1, x + 3, y - 1, L2)
        cv.rect(x - 1, y + 3, x - 1, y + 5, L1)
        cv.rect(x + 5, y + 3, x + 5, y + 5, L1)
        if not back:
            cv.rect(x, y + 2, x + 4, y + 2, K)
            cv.px(x + 1, y + 2, B3)
            cv.px(x + 2, y + 3, K)
            cv.rect(x - 1, y + 4, x, y + 5, L1); cv.rect(x + 4, y + 4, x + 5, y + 5, L1)
        else:
            cv.line(x + 2, y, x + 2, y + 5, L1)
        cv.rect(x + 2, y - 3, x + 2, y - 2, B2)
        cv.px(x + 2 + (sway % 2), y - 3, B3)
    elif cls == 'reaper':
        cv.rect(x - 1, y - 1, x + 5, y + 6, D3)
        cv.px(x + 2, y - 2, D3)
        cv.rect(x, y - 1, x + 4, y - 1, P1)
        if not back:
            cv.rect(x, y + 1, x + 4, y + 5, K)
            cv.px(x + 1, y + 3, G3)
            cv.px(x + 3, y + 3, G3)
        else:
            cv.line(x + 2, y, x + 2, y + 6, D2)
            cv.px(x + 1, y + 6, D2); cv.px(x + 3, y + 5, D2)
    elif cls == 'starseer':
        if not back:
            face(y + 2)
        cv.rect(x - 1, y - 1, x + 5, y + 0, L2)
        cv.rect(x - 1, y, x - 1, y + 8, L2); cv.rect(x + 5, y, x + 5, y + 8, L2)
        cv.px(x - 1, y + 9, L1); cv.px(x + 5, y + 9, L1)
        if back:
            cv.rect(x - 1, y + 1, x + 5, y + 8, L2)
            cv.line(x + 1, y + 2, x + 1, y + 8, L1); cv.line(x + 3, y + 2, x + 3, y + 9, L1)
        cv.rect(x - 1, y + 1, x + 5, y + 1, YL)
        if not back:
            cv.px(x + 2, y + 1, B3)


def hero_front(cls, back, bob, liftl, liftr, swl, swr, sway):
    st = STYLES[cls]
    cv = Cv(HERO, HERO)
    t1, t2 = st['tunic']
    c1, c2 = st['cloak']
    sk = st['skin']
    # legs
    cv.rect(9, 16 + bob, 10, HAY - 1 - liftl, st['legs'])
    cv.rect(9, HAY - 1 - liftl, 10, HAY - liftl, st['boots'])
    cv.rect(13, 16 + bob, 14, HAY - 1 - liftr, st['legs'])
    cv.rect(13, HAY - 1 - liftr, 14, HAY - liftr, st['boots'])
    if back:
        # cloak with two fold lines, hem
        # cloak: trapezoid that flares with the stride, shaded right half
        fl = sway % 2
        cv.poly([(8, 9 + bob), (15.9, 9 + bob), (17 + fl, 18 + bob), (6.5 - fl, 18 + bob)], c2)
        cv.line(15, 10 + bob, 16 + fl, 18 + bob, c1)
        # two diagonal folds that swing with the stride, each with a 1px light edge
        f = (sway % 3) - 1
        hl = RIM.get(c2, c2)
        cv.line(9, 11 + bob, 11 + f, 17 + bob, c1)
        cv.line(10, 11 + bob, 12 + f, 16 + bob, hl)
        cv.line(14, 11 + bob, 12 + f + 1, 17 + bob, c1)
        cv.line(13, 11 + bob, 12 + f, 15 + bob, hl)
        # ragged hem + collar
        for hx_ in range(7 - fl, 17 + fl, 2):
            cv.px(hx_, 18 + bob, c1)
        cv.rect(8, 9 + bob, 15, 9 + bob, c1)
        cv.px(11, 10 + bob, c1); cv.px(12, 10 + bob, c1)
    else:
        cv.rect(8, 9 + bob, 15, 15 + bob, t1)
        cv.rect(10, 9 + bob, 13, 12 + bob, t2)
        cv.rect(8, 13 + bob, 15, 13 + bob, st['belt'])
        if cls in ('reaper', 'starseer'):
            cv.rect(8, 15 + bob, 15, 17 + bob, t1)
            cv.px(11, 16 + bob, t2)
    # shoulders + two-segment arms (elbows visible)
    sl = st['sleeve']
    cv.rect(7, 9 + bob, 8, 10 + bob, sl)
    cv.rect(15, 9 + bob, 16, 10 + bob, sl)
    lex, ley = 6, 12 + bob - swl // 2
    rex, rey = 17, 12 + bob - swr // 2
    lhx, lhy = 7, 14 + bob - swl
    rhx, rhy = 16, 14 + bob - swr
    cv.line(7, 10 + bob, lex, ley, sl); cv.line(lex, ley, lhx, lhy, sl)
    cv.line(16, 10 + bob, rex, rey, sl); cv.line(rex, rey, rhx, rhy, sl)
    cv.px(lex, ley, c1); cv.px(rex, rey, c1)            # elbow shading
    cv.px(lhx, lhy + 1, sk[0]); cv.px(rhx, rhy + 1, sk[0])
    # weapon: held in the hero's right hand (viewer left from the front, viewer right from behind), low
    hx, hy = (rhx, rhy + 1) if back else (lhx, lhy + 1)
    sd = 1 if back else -1
    kind = st['weapon']
    if kind == 'sword':
        cv.line(hx - 1, hy, hx + 1, hy, BR2)          # crossguard
        cv.line(hx + sd, hy + 1, hx + sd * 3, hy + 7, SV)
        cv.line(hx + sd * 2, hy + 1, hx + sd * 4, hy + 6, L2) if back else None
        cv.px(hx + sd * 3, hy + 7, CR)
    elif kind == 'greatsword':
        cv.line(hx - 1, hy, hx + 1, hy, YL)
        cv.line(hx, hy + 1, hx + sd * 3, hy + 8, SV)
        cv.line(hx + sd, hy + 1, hx + sd * 4, hy + 8, L2) if back else None
        cv.px(hx + sd * 3, hy + 8, CR)
    elif kind == 'mace':
        cv.line(hx, hy, hx + sd, hy + 4, BR1)
        cv.disc(hx + sd * 1.5, hy + 5.5, 1.4, SV)
    elif kind == 'scythe':
        cv.line(hx, hy + 3, hx, hy - 9, BR1)
        cv.line(hx, hy - 9, hx - sd * 4, hy - 7, L2)
        cv.px(hx - sd * 4, hy - 6, SV)
    elif kind == 'staff':
        cv.line(hx, hy + 3, hx, hy - 7, BR2)
        for ox, oy in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
            cv.px(hx + ox, hy - 9 + oy, YL)
        cv.px(hx, hy - 9, CR)
    if cls == 'warden':
        draw_shield(cv, lhx - 1 if back else rhx + 1, lhy if back else rhy)
    draw_head_front(cv, cls, st, 9, 3 + bob, back, sway)
    return cv.im


ATTACK_POSES = {
    # (hand, weapon angle, lean, bob, front foot dx)
    'sword': [((-2, 0), -160, -1, 0, 0), ((4, 2), -20, 1, 0, 2), ((4, 5), 40, 1, 1, 2), ((2, 4), -40, 0, 0, 1)],
    'greatsword': [((-2, -1), -150, -1, 0, 0), ((4, 1), -15, 2, 0, 2), ((4, 5), 50, 1, 1, 3), ((2, 4), -45, 0, 0, 1)],
    'mace': [((0, -3), -100, -1, 0, 0), ((4, 0), -40, 1, 0, 1), ((5, 5), 60, 2, 1, 3), ((2, 4), -60, 0, 0, 1)],
    'scythe': [((-2, -1), -200, -1, 0, 0), ((3, 1), -70, 1, 0, 1), ((5, 4), 10, 2, 1, 3), ((3, 5), 70, 1, 0, 1)],
    'staff': [((-1, 1), -120, -1, 0, 0), ((4, 2), -30, 1, 0, 2), ((5, 2), -5, 2, 0, 3), ((2, 4), -60, 0, 0, 1)],
}
IDLE_ANG = {'sword': -60, 'greatsword': -70, 'mace': -75, 'scythe': -95, 'staff': -88}


RIM = {BR0: BR1, BR1: BR2, BR2: BR3, BR3: YL, R0: R1, R1: R2, R2: R3, R3: OR, B0: B1, B1: B2, B2: B3,
       SV: L2, L1: L2, L2: CR, D1: D2, D2: D3, D3: P1, P1: P2, P2: P3, P3: L1, V1: V2, V2: L1, OR: CR,
       G1: G2, G2: G3, M1: R2}


def rim(im, maxy=12):
    """1px top-left rim highlight on head/shoulders so the hero pops from the floor."""
    out = im.copy()
    s = im.load()
    o = out.load()
    for y in range(min(maxy, im.height)):
        for x in range(im.width):
            c = s[x, y]
            if not c[3] or c not in RIM:
                continue
            up = s[x, y - 1][3] if y > 0 else 0
            lf = s[x - 1, y][3] if x > 0 else 0
            if not up or not lf:
                o[x, y] = RIM[c]
    return out


def build_hero(cls):
    st = STYLES[cls]
    w = st['weapon']
    ia = IDLE_ANG[w]
    idle = []
    for i in range(4):
        bob = [0, 0, 1, 1][i]
        sway = [0, 1, 2, 1][i]
        hy = 4 + [0, 0, 1, 1][i]
        idle.append(hero_side(cls, bob=bob, sway=sway, ha=(2, hy), hb=(-1, 4 + (i % 2)),
                              wang=ia + [0, -4, -6, -2][i]))
    idle = [rim(f) for f in idle]
    add('hero_%s_idle' % cls, idle, 6, (12, HAY))
    pt = SPRITES['hero_%s_idle' % cls]['frames'][0].crop((4, 0, 20, 16))
    add('portrait_' + cls, [pt], 1, (8, 8), do_outline=False)

    run = []
    for i in range(6):
        t = 2 * math.pi * i / 6
        s, c = math.sin(t), math.cos(t)
        la = int(round(2 * max(0, c)))
        lb = int(round(2 * max(0, -c)))
        fa = (int(round(11 + 4 * s)), HAY - la)
        fb = (int(round(11 - 4 * s)), HAY - lb)
        bob = 1 if abs(s) < 0.5 else 0
        ha = (int(round(1 - 3 * s)) + 1, 4 - (1 if s < -0.5 else 0))
        hb = (int(round(1 + 3 * s)) - 1, 4)
        run.append(hero_side(cls, bob=bob, lean=1, sway=2 + int(round(c)), fa=fa, fb=fb, ha=ha, hb=hb,
                             wang=ia + 25 + int(10 * s)))
    add('hero_%s_run' % cls, [rim(f) for f in run], 12, (12, HAY))

    for view, back in (('runD', False), ('runU', True)):
        fr = []
        for i in range(6):
            t = 2 * math.pi * i / 6
            s, c = math.sin(t), math.cos(t)
            ll = int(round(2 * max(0, c)))
            lr = int(round(2 * max(0, -c)))
            bob = 1 if abs(s) < 0.5 else 0
            fr.append(hero_front(cls, back, bob, ll, lr, int(round(2 * s)), int(round(-2 * s)), i))
        add('hero_%s_%s' % (cls, view), [rim(f) for f in fr], 12, (12, HAY))

    atk = []
    for (ha, ang, lean, bob, fdx) in ATTACK_POSES[w]:
        atk.append(hero_side(cls, bob=bob, lean=lean, sway=1 + lean, fa=(13 + fdx, HAY), fb=(8, HAY),
                             ha=ha, hb=(-2, 3), wang=ang))
    add('hero_%s_attack' % cls, [rim(f) for f in atk], 16, (12, HAY), loop=False)

    hurt_raw = [hero_side(cls, bob=0, lean=-2, sway=3, fa=(12, HAY), fb=(8, HAY), ha=(-1, 0), hb=(-3, 1),
                          wang=ia - 40, hurt=True),
                hero_side(cls, bob=1, lean=-1, sway=2, fa=(12, HAY), fb=(9, HAY), ha=(0, 2), hb=(-2, 2),
                          wang=ia - 20, hurt=True)]
    add('hero_%s_hurt' % cls, [rim(f) for f in hurt_raw], 12, (12, HAY), loop=False)
    add('hero_%s_death' % cls, death_frames(hurt_raw[1], 5, HAY), 8, (12, HAY), loop=False)


# ================================================================ ENEMIES (16x16)
EAY = 15


def goblin(t=0, mode='run', i=0):
    cv = Cv(16, 16)
    s, c = math.sin(t), math.cos(t)
    lean, bob = 0, 0
    ha = (2, 1)
    dang = -40
    eyec = YL
    if mode == 'run':
        bob = 1 if abs(s) < 0.5 else 0
        fa = (7 + int(round(3 * s)), EAY - int(round(max(0, c) * 2)))
        fb = (7 - int(round(3 * s)), EAY - int(round(max(0, -c) * 2)))
        ha = (int(round(-2 * s)) + 1, 1)
    elif mode == 'attack':
        P = [((-2, -2), -150, -1, 0), ((3, 0), -10, 1, 0), ((4, 1), 10, 2, 1), ((1, 1), -50, 0, 0)][i]
        ha, dang, lean, bob = P
        fa, fb = (9 + max(0, lean), EAY), (5, EAY)
    else:  # hurt
        lean, bob = -2, 1
        fa, fb = (8, EAY), (5, EAY)
        ha = (-2, -2)
        eyec = None
    x0 = 5 + lean
    # back leg / front leg
    cv.line(7 + lean, 11 + bob, fb[0], fb[1], G1)
    cv.line(8 + lean, 11 + bob, fa[0], fa[1], G2)
    # body
    cv.rect(x0, 8 + bob, x0 + 4, 11 + bob, G2)
    cv.rect(x0, 10 + bob, x0 + 4, 11 + bob, BR1)
    cv.px(x0 + 1, 11 + bob, BR0)
    # head (big)
    hx, hy = x0, 2 + bob
    cv.rect(hx, hy + 1, hx + 5, hy + 5, G2)
    cv.rect(hx + 1, hy, hx + 4, hy, G2)
    cv.rect(hx, hy + 4, hx + 1, hy + 5, G1)
    cv.line(hx - 1, hy + 2, hx - 3, hy - (i % 2 if mode == 'run' else 0), G2)  # ear swept back
    cv.px(hx - 2, hy + 2, G1)
    cv.rect(hx + 4, hy + 4, hx + 5, hy + 4, CR)  # fang/mouth
    if eyec:
        cv.px(hx + 4, hy + 2, eyec)
        cv.px(hx + 3, hy + 2, eyec)
        cv.rect(hx + 3, hy + 1, hx + 5, hy + 1, G1)
    else:
        cv.px(hx + 4, hy + 2, K)
        cv.px(hx + 3, hy + 1, K)
    # arm + dagger
    sx, sy = x0 + 3, 9 + bob
    hx2, hy2 = sx + ha[0], sy + ha[1]
    a = math.radians(dang)
    cv.line(hx2, hy2, hx2 + math.cos(a) * 4, hy2 + math.sin(a) * 4, SV)
    cv.line(sx, sy, hx2, hy2, G1)
    cv.px(hx2, hy2, G2)
    return cv.im


def bat(mode='run', i=0):
    cv = Cv(16, 16)
    cx, cy = 8, 7
    eyes = R3
    if mode == 'run':
        tip = [-5, -2, 3, 0][i]
        mid = [-3, -1, 1, 1][i]
        cy += [0, 1, 2, 1][i]
    elif mode == 'attack':
        tip, mid = [(-4, -2), (2, 1), (4, 2), (-1, 0)][i]
        cx += [0, 2, 3, 1][i]
        cy += [0, 1, 2, 1][i]
    else:
        tip, mid = -5, -4
        eyes = None
    for side in (-1, 1):
        pts = [(cx, cy - 1), (cx + side * 3, cy - 1 + mid), (cx + side * 7, cy + tip),
               (cx + side * 5, cy + 2 + max(0, tip) // 2), (cx + side * 3, cy + 2), (cx, cy + 2)]
        cv.poly(pts, P1)
        cv.line(cx + side * 2, cy, cx + side * 6, cy + tip, P2)
    cv.ell(cx, cy + 0.5, 2.2, 2.6, P2)
    cv.px(cx - 1, cy - 3, P2)
    cv.px(cx + 1, cy - 3, P2)
    if eyes:
        cv.px(cx - 1, cy, eyes)
        cv.px(cx + 1, cy, eyes)
        cv.px(cx - 1, cy - 1, OR)
        cv.px(cx + 1, cy - 1, OR)
    else:
        cv.px(cx - 1, cy, K)
        cv.px(cx + 1, cy, K)
    cv.px(cx, cy + 2, CR)
    if mode == 'attack' and i in (1, 2):
        cv.px(cx + 1, cy + 3, CR)
    return cv.im


def skeleton(t=0, mode='run', i=0):
    cv = Cv(16, 16)
    s, c = math.sin(t), math.cos(t)
    lean, bob = 0, 0
    ha, ang = (2, 1), -50
    eye = B3
    if mode == 'run':
        bob = 1 if abs(s) < 0.5 else 0
        fa = (8 + int(round(3 * s)), EAY - int(round(max(0, c) * 2)))
        fb = (7 - int(round(3 * s)), EAY - int(round(max(0, -c) * 2)))
        ha = (int(round(-2 * s)) + 1, 1)
    elif mode == 'attack':
        ha, ang, lean, bob = [((-2, -3), -140, -1, 0), ((3, -1), -30, 1, 0), ((3, 2), 45, 1, 1),
                              ((1, 1), -60, 0, 0)][i]
        fa, fb = (10, EAY), (5, EAY)
    else:
        lean, bob = -2, 1
        fa, fb = (8, EAY), (5, EAY)
        ha, ang = (-2, -2), -120
        eye = None
    x = 6 + lean
    cv.line(x + 1, 11 + bob, fb[0], fb[1], L1)
    cv.line(x + 2, 11 + bob, fa[0], fa[1], L2)
    cv.rect(x, 10 + bob, x + 3, 11 + bob, L1)  # pelvis
    cv.line(x + 1, 6 + bob, x + 1, 10 + bob, L2)  # spine
    for yy in (7, 9):
        cv.rect(x, yy + bob, x + 3, yy + bob, L2)
    # skull
    cv.rect(x - 1, 1 + bob, x + 3, 4 + bob, L2)
    cv.rect(x, 5 + bob, x + 3, 5 + bob, L1)
    cv.rect(x + 1, 2 + bob, x + 2, 3 + bob, K)
    cv.px(x - 1, 3 + bob, L1)
    if eye:
        cv.px(x + 2, 3 + bob, eye)
        cv.px(x + 1, 2 + bob, B2)
    cv.px(x + 3, 5 + bob, K)
    sx, sy = x + 2, 7 + bob
    hx, hy = sx + ha[0], sy + ha[1]
    a = math.radians(ang)
    cv.line(hx, hy, hx + math.cos(a) * 6, hy + math.sin(a) * 6, SV)
    cv.px(hx + math.cos(a) * 6, hy + math.sin(a) * 6, CR)
    cv.line(sx, sy, hx, hy, L1)
    return cv.im


def slime(mode='run', i=0):
    cv = Cv(16, 16)
    eyes = True
    if mode == 'run':
        rx, ry, dx, hl = [(6, 4, 0, 0), (5, 5, 0, 1), (5.5, 4.5, 1, 2), (7, 3, 0, 1)][i]
    elif mode == 'attack':
        rx, ry, dx, hl = [(5, 5, -1, 0), (7, 3, 2, 1), (6.5, 3.5, 3, 2), (6, 4, 1, 0)][i]
    else:
        rx, ry, dx, hl = 7, 3.5, -1, 1
        eyes = False
    cx, cy = 8 + dx, EAY - ry + 0.5
    cv.ell(cx, cy, rx, ry, B1)
    cv.ell(cx + 0.5, cy - 0.5, rx - 1.2, ry - 1.2, B2)
    cv.px(cx - rx / 2 + hl, cy - ry + 1.5, B3)
    cv.px(cx - rx / 2 + hl + 1, cy - ry + 1.5, B3)
    cv.rect(cx - rx + 1, EAY, cx + rx - 1, EAY, B0)
    cv.px(cx - rx / 2 + hl, cy - ry + 2.5, CR)
    if eyes:
        cv.px(cx + 1, cy - 2, CR)
        cv.px(cx + 3, cy - 2, CR)
        cv.px(cx + 1, cy - 1, K)
        cv.px(cx + 3, cy - 1, K)
    else:
        cv.px(cx + 1, cy - 1, B0)
        cv.px(cx + 3, cy - 1, B0)
        cv.px(cx + 2, cy, K)
    return cv.im


def wraith(mode='run', i=0):
    cv = Cv(16, 16)
    wig = [0, 1, 0, -1][i] if mode != 'hurt' else 2
    bob = [0, 1, 1, 0][i] if mode == 'run' else 0
    lean = 0
    arm = (3, 2)
    eye = PK
    if mode == 'attack':
        arm = [(1, -2), (2, -4), (4, -1), (3, 1)][i]
        lean = [0, -1, 1, 0][i]
    if mode == 'hurt':
        lean = -2
        eye = None
    x = 5 + lean
    # tail (tall, wavy)
    pts = [(x, 6 + bob), (x + 5, 6 + bob), (x + 5, 10 + bob), (x + 3 + wig, 13 + bob), (x + 1 - wig, 15),
           (x + wig, 12 + bob), (x - 1, 9 + bob)]
    cv.poly(pts, P2)
    cv.line(x + 1, 7 + bob, x + 1 - wig, 14, P3)
    # hood
    cv.rect(x, 1 + bob, x + 5, 6 + bob, P3)
    cv.rect(x - 1, 2 + bob, x - 1, 7 + bob, P2)
    cv.rect(x + 2, 2 + bob, x + 5, 5 + bob, K)
    if eye:
        cv.px(x + 3, 3 + bob, eye)
        cv.px(x + 5, 3 + bob, eye)
    # claw arm
    sx, sy = x + 4, 7 + bob
    cv.line(sx, sy, sx + arm[0], sy + arm[1], L1)
    cv.px(sx + arm[0] + 1, sy + arm[1], L2)
    if mode == 'attack' and i in (1, 2):
        cv.px(sx + arm[0] + 1, sy + arm[1] - 1, B3)
        cv.px(sx + arm[0] + 2, sy + arm[1] - 1, B2)
    return cv.im


def build_enemy(name, fn, has_t, squash=False):
    def call(mode, i, t=0.0):
        if has_t:
            return fn(t, mode, i)
        return fn(mode, i)
    run = [call('run', i, 2 * math.pi * i / 4) for i in range(4)]
    atk = [call('attack', i) for i in range(4)]
    hurt = [call('hurt', 0)]
    dth = death_frames(hurt[0], 4, EAY, 'squash' if squash else 'topple')
    sets = {'run': (run, 10, True), 'attack': (atk, 12, False), 'hurt': (hurt, 10, False),
            'death': (dth, 10, False)}
    for var, mp in (('', None), ('_gold', GOLD_MAP), ('_void', VOID_MAP)):
        for st, (fr, fps, loop) in sets.items():
            frames = fr if mp is None else [remap(f, mp) for f in fr]
            add('%s%s_%s' % (name, var, st), frames, fps, (8, EAY), loop=loop)


# ================================================================ ELITE (24x24)
def elite(scheme, mode='idle', i=0):
    arm1, arm2, trim = scheme
    cv = Cv(24, 24)
    bob, lean = 0, 0
    fa, fb = (14, HAY), (8, HAY)
    ha, ang = (3, 2), -70
    eye = R3 if trim != B3 else B3
    if mode == 'idle':
        bob = [0, 0, 1, 1][i]
        ang = -70 + [0, -3, -6, -3][i]
        ha = (3, 2 + [0, 1, 1, 0][i])
    elif mode == 'run':
        t = 2 * math.pi * i / 4
        s, c = math.sin(t), math.cos(t)
        fa = (12 + int(round(3 * s)), HAY - int(round(max(0, c) * 2)))
        fb = (10 - int(round(3 * s)), HAY - int(round(max(0, -c) * 2)))
        bob = 1 if abs(s) < 0.5 else 0
        lean = 1
        ang = -50 + int(10 * s)
    elif mode == 'attack':
        ha, ang, lean, bob = [((0, -3), -120, -1, 0), ((-1, -5), -160, -2, 0), ((2, -4), -90, 0, 0),
                              ((5, 0), -20, 2, 0), ((5, 4), 50, 2, 1), ((3, 3), -40, 1, 0)][i]
        fa = (14 + max(0, lean), HAY)
    else:
        lean, bob = -2, 1
        ha, ang = (-1, -2), -130
        eye = None
    x = 7 + lean
    cv.line(x + 3, 15 + bob, fb[0], fb[1] - 1, D2, 2)
    cv.rect(fb[0], fb[1] - 1, fb[0] + 2, fb[1], D1)
    cv.line(x + 5, 15 + bob, fa[0], fa[1] - 1, arm1, 2)
    cv.rect(fa[0], fa[1] - 1, fa[0] + 2, fa[1], SV)
    # body (bulky)
    cv.rect(x, 7 + bob, x + 8, 15 + bob, arm1)
    cv.rect(x + 1, 8 + bob, x + 7, 12 + bob, arm2)
    cv.rect(x, 13 + bob, x + 8, 13 + bob, trim)
    # pauldrons (extra armour)
    cv.ell(x + 1, 7 + bob, 2.5, 1.8, SV)
    cv.ell(x + 7, 7 + bob, 2.5, 1.8, SV)
    cv.px(x + 7, 6 + bob, L2)
    # head with horned helm
    cv.rect(x + 2, 1 + bob, x + 7, 6 + bob, G2)
    cv.rect(x + 2, 1 + bob, x + 7, 3 + bob, SV)
    cv.rect(x + 3, 4 + bob, x + 7, 4 + bob, K)
    if eye:
        cv.px(x + 6, 4 + bob, eye)
    cv.line(x + 2, 1 + bob, x, -1 + bob, L2)
    cv.line(x + 7, 1 + bob, x + 9, -1 + bob, L2)
    cv.rect(x + 5, 5 + bob, x + 7, 6 + bob, G1)
    cv.px(x + 7, 6 + bob, CR)
    # axe
    sx, sy = x + 6, 9 + bob
    hx, hy = sx + ha[0], sy + ha[1]
    a = math.radians(ang)
    dx, dy = math.cos(a), math.sin(a)
    cv.line(hx - dx * 2, hy - dy * 2, hx + dx * 9, hy + dy * 9, BR1)
    ex, ey = hx + dx * 8, hy + dy * 8
    cv.poly([(ex - dy * 0, ey + dx * 0), (ex - dy * 4 - dx * 2, ey + dx * 4 - dy * 2),
             (ex - dy * 4 + dx * 2, ey + dx * 4 + dy * 2)], SV)
    cv.px(ex - dy * 3, ey + dx * 3, trim)
    cv.line(sx, sy, hx, hy, arm2)
    cv.px(hx, hy, G2)
    return cv.im


def build_elites():
    for nm, scheme in (('elite_a', (R1, R2, BR3)), ('elite_b', (B0, B1, B3))):
        idle = [elite(scheme, 'idle', i) for i in range(4)]
        run = [elite(scheme, 'run', i) for i in range(4)]
        atk = [elite(scheme, 'attack', i) for i in range(6)]
        hurt = [elite(scheme, 'hurt', 0)]
        add(nm + '_idle', idle, 6, (12, HAY))
        add(nm + '_run', run, 9, (12, HAY))
        add(nm + '_attack', atk, 12, (12, HAY), loop=False)
        add(nm + '_hurt', hurt, 10, (12, HAY), loop=False)
        add(nm + '_death', death_frames(hurt[0], 6, HAY), 10, (12, HAY), loop=False)


# ================================================================ BOSS (40x40)
BAY = 46


def boss(mode='idle', i=0, crack=0):
    cv = Cv(48, 48)
    bob, lean = 0, 0
    core = [OR, YL, OR, R3][i % 4]
    ha, ang = (4, 2), -80
    fa, fb = (29, BAY), (16, BAY)
    eye = R3
    arms_up = 0
    if mode == 'idle':
        bob = [0, 1, 1, 0][i]
        ang = -80 + [0, -3, -5, -2][i]
    elif mode == 'run':
        t = 2 * math.pi * i / 4
        s, c = math.sin(t), math.cos(t)
        fa = (26 + int(round(4 * s)), BAY - int(round(max(0, c) * 3)))
        fb = (19 - int(round(4 * s)), BAY - int(round(max(0, -c) * 3)))
        bob = 1 if abs(s) < 0.5 else 0
        lean = 2
        ang = -30 + int(8 * s)
    elif mode == 'attack':
        ha, ang, lean, bob = [((1, -4), -110, -1, 0), ((-1, -8), -150, -2, 0), ((0, -9), -175, -3, -1),
                              ((5, -4), -60, 1, 0), ((7, 3), 10, 3, 2), ((5, 4), 30, 2, 1)][i]
        core = [OR, YL, CR, YL, R3, OR][i]
    elif mode == 'cast':
        arms_up = [3, 5, 6, 4][i]
        core = [YL, CR, YL, V2][i]
        bob = [0, -1, -1, 0][i]
    else:
        lean, bob = -3, 2
        ha, ang = (0, -4), -140
        eye = None
        core = R1
    bob += 7  # headroom for horns + raised hammer inside 48x48
    x = 12 + lean
    # tattered cape behind
    cv.poly([(x + 2, 13 + bob), (x + 18, 13 + bob), (x + 20, 36 + bob), (x + 15, 33 + bob), (x + 10, 37 + bob),
             (x + 5, 33 + bob), (x - 1, 36 + bob)], R0)
    cv.line(x + 5, 16 + bob, x + 3, 33 + bob, M1)
    # legs (hooves)
    cv.line(x + 7, 31 + bob, fb[0], fb[1] - 2, D2, 3)
    cv.rect(fb[0] - 1, fb[1] - 1, fb[0] + 3, fb[1], D1)
    cv.line(x + 13, 31 + bob, fa[0], fa[1] - 2, P1, 3)
    cv.rect(fa[0] - 1, fa[1] - 1, fa[0] + 3, fa[1], D2)
    # body
    cv.ell(x + 10, 22 + bob, 11, 11, D3)
    cv.ell(x + 11, 21 + bob, 8.5, 8.5, P1)
    cv.ell(x + 9, 18 + bob, 4, 3, P2)
    cv.rect(x + 2, 29 + bob, x + 18, 32 + bob, D3)
    cv.rect(x + 2, 29 + bob, x + 18, 29 + bob, BR1)
    cv.px(x + 10, 30 + bob, BR3)
    # molten core
    cv.disc(x + 12, 21 + bob, 3.6, R2)
    cv.disc(x + 12, 21 + bob, 2.4, core)
    cv.px(x + 12, 21 + bob, CR)
    cv.line(x + 7, 17 + bob, x + 9, 19 + bob, OR)
    cv.line(x + 15, 24 + bob, x + 17, 26 + bob, OR)
    if crack:
        cc = [OR, YL, R3][(crack - 1) % 3]
        c2 = [YL, CR, OR][(crack - 1) % 3]
        cx, cy = x + 12, 21 + bob
        for (ax, ay) in ((-7, -6), (6, -7), (-8, 4), (7, 6), (0, 9)):
            mx, my = cx + ax * 0.5 + (crack % 2), cy + ay * 0.5
            cv.line(cx, cy, mx, my, cc)
            cv.line(mx, my, cx + ax, cy + ay + (1 if crack == 2 else 0), c2 if crack == 3 else cc)
        cv.px(cx - 4, cy - 9, cc)
    # back arm
    if arms_up:
        cv.line(x + 3, 13 + bob, x - 2, 13 + bob - arms_up * 1.4, D3, 2)
        cv.disc(x - 2, 12 + bob - arms_up * 1.4, 2.2, P1)
    else:
        cv.line(x + 3, 13 + bob, x + 1, 25 + bob, D3, 2)
        cv.disc(x + 1, 26 + bob, 2.2, P1)
    # pauldrons (heavy silhouette)
    cv.ell(x + 3, 12 + bob, 5, 3.2, L1)
    cv.ell(x + 3, 11 + bob, 3.5, 1.6, SV)
    cv.line(x + 1, 9 + bob, x - 1, 6 + bob, L2)
    cv.ell(x + 18, 12 + bob, 5, 3.2, SV)
    cv.ell(x + 18, 11 + bob, 3.5, 1.6, L2)
    cv.line(x + 20, 9 + bob, x + 22, 6 + bob, CR)
    # head
    hx, hy = x + 9, 3 + bob
    cv.rect(hx, hy + 1, hx + 8, hy + 8, D3)
    cv.rect(hx + 1, hy, hx + 7, hy, D3)
    cv.rect(hx + 1, hy + 1, hx + 3, hy + 2, P1)
    cv.rect(hx + 4, hy + 3, hx + 8, hy + 4, K)
    if eye:
        cv.px(hx + 5, hy + 3, eye)
        cv.px(hx + 7, hy + 3, eye)
        cv.px(hx + 6, hy + 4, R1)
    cv.rect(hx + 4, hy + 7, hx + 8, hy + 7, CR)
    cv.px(hx + 5, hy + 8, CR); cv.px(hx + 7, hy + 8, CR)
    # big horns
    cv.line(hx + 1, hy + 2, hx - 4, hy - 2, L2, 2)
    cv.line(hx - 4, hy - 2, hx - 5, hy - 6, L2, 2)
    cv.px(hx - 5, hy - 7, CR)
    cv.line(hx + 7, hy + 1, hx + 11, hy - 3, L2, 2)
    cv.line(hx + 11, hy - 3, hx + 11, hy - 7, L2, 2)
    cv.px(hx + 12, hy - 8, CR)
    # hammer + front arm
    sx, sy = x + 16, 14 + bob
    if arms_up:
        hx2, hy2 = sx + 3, sy - arms_up * 1.5
        cv.line(sx, sy, hx2, hy2, P1, 2)
        cv.disc(hx2, hy2 - 1, 2.2, P2)
        for k in range(3):
            cv.px(hx2 - 2 + k * 2, hy2 - 4 - (k % 2), [V2, B3, V2][k])
        cv.px(x - 2, 8 + bob - arms_up, B3)
    else:
        hx2, hy2 = sx + ha[0], sy + ha[1]
        a = math.radians(ang)
        dx, dy = math.cos(a), math.sin(a)
        cv.line(hx2 - dx * 3, hy2 - dy * 3, hx2 + dx * 15, hy2 + dy * 15, BR1, 2)
        ex, ey = hx2 + dx * 15, hy2 + dy * 15
        pxv, pyv = -dy, dx
        cv.poly([(ex + pxv * 6 - dx * 2, ey + pyv * 6 - dy * 2), (ex + pxv * 6 + dx * 4, ey + pyv * 6 + dy * 4),
                 (ex - pxv * 6 + dx * 4, ey - pyv * 6 + dy * 4), (ex - pxv * 6 - dx * 2, ey - pyv * 6 - dy * 2)], P2)
        cv.line(ex + pxv * 5, ey + pyv * 5, ex - pxv * 5, ey - pyv * 5, L1)
        cv.px(ex + dx, ey + dy, core)
        cv.line(sx, sy, hx2, hy2, P1, 2)
        cv.disc(hx2, hy2, 1.8, P2)
    return cv.im


def build_boss():
    for pre, ck in (('boss_', 0), ('boss_p2_', 1)):
        def cr(i):
            return (i % 3) + 1 if ck else 0
        add(pre + 'idle', [boss('idle', i, cr(i)) for i in range(4)], 5, (24, BAY))
        add(pre + 'run', [boss('run', i, cr(i)) for i in range(4)], 10, (24, BAY))
        add(pre + 'attack', [boss('attack', i, cr(i)) for i in range(6)], 10 if not ck else 12, (24, BAY), loop=False)
        add(pre + 'cast', [boss('cast', i, cr(i)) for i in range(4)], 8, (24, BAY))
        hurt = [boss('hurt', 0, cr(0))]
        add(pre + 'hurt', hurt, 10, (24, BAY), loop=False)
        add(pre + 'death', death_frames(hurt[0], 6, BAY), 5, (24, BAY), loop=False)
    add('boss_crack', [boss('idle', 0, k) for k in (1, 2, 3)], 8, (24, BAY))


# ================================================================ FX / PROPS / UI
def build_fx():
    # 6x6 projectile/effect sprites
    def six():
        return Cv(6, 6)
    sl = []
    for i in range(3):
        cv = six()
        for k in range(6):
            a = math.radians(-70 + k * 28)
            r = 3.6 - i * 0.5
            cv.px(2 + math.cos(a) * r, 3 + math.sin(a) * r, [CR, L2, L1][i] if k % 2 == 0 else [L2, L1, P3][i])
        sl.append(cv.im)
    add('fx_slash', sl, 15, (3, 3), loop=False, do_outline=False)
    sp = []
    for i in range(3):
        cv = six()
        r = [1, 2, 3][i]
        col = [CR, YL, OR][i]
        for ox, oy in ((r, 0), (-r, 0), (0, r), (0, -r)):
            cv.px(3 + ox * 0.9, 3 + oy * 0.9, col)
        if i < 2:
            cv.px(3, 3, CR)
        else:
            cv.px(1, 1, OR)
            cv.px(5, 5, OR)
        sp.append(cv.im)
    add('fx_spark', sp, 20, (3, 3), loop=False, do_outline=False)
    st = []
    for i in range(2):
        cv = six()
        pts = ((0, -2), (0, 2), (-2, 0), (2, 0)) if i == 0 else ((-2, -2), (2, 2), (-2, 2), (2, -2))
        for ox, oy in pts:
            cv.px(3 + ox, 3 + oy, YL)
        for ox, oy in ((0, -1), (0, 1), (-1, 0), (1, 0)):
            cv.px(3 + ox, 3 + oy, YL)
        cv.px(3, 3, CR)
        st.append(cv.im)
    add('fx_star', st, 12, (3, 3), do_outline=False)
    sk = []
    for i in range(2):
        cv = six()
        cv.rect(1, 1, 4, 3, B3 if i == 0 else L2)
        cv.rect(2, 4, 3, 4, B3 if i == 0 else L2)
        cv.px(2, 2, K)
        cv.px(4, 2, K)
        cv.px(0, 2 + i, B2)
        cv.px(5, 3 - i, B2)
        sk.append(cv.im)
    add('fx_skull', sk, 10, (3, 3), do_outline=False)
    cn = []
    for i in range(4):
        cv = six()
        wdt = [2.4, 1.6, 0.7, 1.6][i]
        cv.ell(3, 3, wdt, 2.4, BR3 if i != 2 else BR2)
        if i == 0:
            cv.px(2, 2, YL)
            cv.px(3, 3, BR2)
        if i == 1:
            cv.px(3, 2, YL)
        if i == 3:
            cv.px(2, 4, BR2)
        cn.append(cv.im)
    add('fx_coin', cn, 10, (3, 3))
    rg = []
    for i in range(2):
        cv = six()
        for k in range(8):
            a = math.radians(k * 45 + i * 22)
            cv.px(2.5 + math.cos(a) * 2.4, 2.5 + math.sin(a) * 2.4, [V2, B3][(k + i) % 2])
        rg.append(cv.im)
    add('fx_ring', rg, 10, (3, 3), do_outline=False)
    ho = []
    for i in range(2):
        cv = six()
        cv.disc(2.5, 2.5, 2.2 - i * 0.4, R3)
        cv.px(2, 2, CR)
        cv.px(3, 1 + i, OR)
        ho.append(cv.im)
    add('fx_heal', ho, 6, (3, 3))
    eb = []
    for i in range(2):
        cv = six()
        cv.disc(2.5, 2.5, 2 - 0.4 * i, R2)
        cv.disc(2.5, 2.5, 1, OR)
        cv.px(2 + i, 2, YL)
        eb.append(cv.im)
    add('fx_bolt_e', eb, 10, (3, 3))
    bn = []
    for i in range(2):
        cv = six()
        if i == 0:
            cv.line(1, 1, 4, 4, L2)
            cv.px(0, 1, CR)
            cv.px(5, 4, CR)
        else:
            cv.line(1, 4, 4, 1, L2)
            cv.px(0, 4, CR)
            cv.px(5, 1, CR)
        bn.append(cv.im)
    add('fx_bone', bn, 12, (3, 3))

    # big melee arcs (32x32), drawn centred on the hero, rotated at runtime
    def arc(span, r0, r1, cols, n=4):
        fr = []
        for i in range(n):
            cv = Cv(36, 36)
            grow = [0.55, 1.0, 1.0, 0.9][i]
            thick = [1.5, 3.2, 2.0, 1.0][i]
            sweep = [0.45, 0.85, 1.0, 1.0][i]
            a0 = -span / 2
            a1 = -span / 2 + span * sweep
            steps = int(span * 1.4)
            for k in range(steps + 1):
                a = math.radians(a0 + (a1 - a0) * k / steps)
                for tt in range(int(thick * 2) + 1):
                    rr = (r1 * grow) - tt * 0.5
                    if rr < r0 * grow:
                        continue
                    col = cols[0] if tt == 0 else (cols[1] if tt < 3 else cols[2])
                    if i == 3 and (k + tt) % 2 == 0:
                        continue
                    cv.px(18 + math.cos(a) * rr, 18 + math.sin(a) * rr, col)
            fr.append(cv.im)
        return fr
    def smear(cols):
        fr = []
        for k in range(4):
            cv = Cv(40, 40)
            lead = -60 + k * 40
            for st_ in range(0, 61):
                a = lead - 50 + st_ * 50 / 60.0
                t = st_ / 60.0
                th = 1 + int(t * 3.2) if k < 3 else 1 + int(t * 2)
                for j in range(th):
                    if k == 3 and (st_ + j) % 2 == 0:
                        continue
                    r = 17 - j
                    col = cols[0] if (t > 0.7 and j < 2) else (cols[1] if t > 0.35 else cols[2])
                    cv.px(20 + math.cos(math.radians(a)) * r, 20 + math.sin(math.radians(a)) * r, col)
            fr.append(cv.im)
        return fr
    add('fx_smear_w', smear((CR, L2, L1)), 20, (20, 20), loop=False, do_outline=False)
    add('fx_smear_r', smear((CR, R3, R2)), 20, (20, 20), loop=False, do_outline=False)
    add('fx_smear_b', smear((CR, B3, B2)), 20, (20, 20), loop=False, do_outline=False)
    add('fx_smear_g', smear((CR, G3, G2)), 20, (20, 20), loop=False, do_outline=False)
    add('fx_smear_v', smear((CR, YL, V2)), 20, (20, 20), loop=False, do_outline=False)
    add('fx_smear_y', smear((CR, YL, BR3)), 20, (20, 20), loop=False, do_outline=False)
    add('fx_smear_p', smear((CR, PK, V2)), 20, (20, 20), loop=False, do_outline=False)
    cvs = Cv(12, 4)
    cvs.ell(5.5, 1.5, 5.5, 1.6, D1)
    cvs.rect(3, 1, 8, 2, K)
    add('shadow_hero', [cvs.im], 1, (6, 2), do_outline=False)
    add('fx_arc_w', arc(120, 6, 15, (CR, L2, L1)), 18, (18, 18), loop=False, do_outline=False)
    add('fx_arc_r', arc(160, 6, 17, (CR, R3, R2)), 18, (18, 18), loop=False, do_outline=False)
    add('fx_arc_b', arc(140, 6, 14, (B3, B2, B1)), 18, (18, 18), loop=False, do_outline=False)
    add('fx_arc_g', arc(200, 6, 16, (G3, G2, G1)), 18, (18, 18), loop=False, do_outline=False)
    add('fx_arc_v', arc(110, 5, 13, (CR, YL, V2)), 18, (18, 18), loop=False, do_outline=False)

    # aura orbiters 8x8 (2 frames)
    def eight():
        return Cv(8, 8)
    au = {}
    f = []
    for i in range(2):
        cv = eight()
        cv.poly([(4, 0 + i), (7, 5), (4, 7), (1, 5)], R3)
        cv.poly([(4, 2 + i), (6, 5), (4, 6), (2, 5)], OR)
        cv.px(4, 5, YL)
        f.append(cv.im)
    au['flame'] = f
    f = []
    for i in range(2):
        cv = eight()
        cv.poly([(4, 0), (6, 4), (4, 7), (2, 4)], B2)
        cv.line(4, 1, 4, 6, B3)
        cv.px(3 + i, 2 + i, CR)
        f.append(cv.im)
    au['ice'] = f
    f = []
    for i in range(2):
        cv = eight()
        pts = [(5, 0), (2, 4), (4, 4), (2, 7)] if i == 0 else [(3, 0), (5, 3), (3, 4), (5, 7)]
        for a in range(3):
            cv.line(pts[a][0], pts[a][1], pts[a + 1][0], pts[a + 1][1], YL if a != 1 else CR)
        cv.px(pts[0][0], pts[0][1], B3)
        f.append(cv.im)
    au['bolt'] = f
    f = []
    for i in range(2):
        cv = eight()
        cv.disc(3 + i, 4, 2.4, G1)
        cv.disc(3 + i, 4, 1.4, G2)
        cv.px(2 + i, 3, G3)
        cv.px(6 - i, 1 + i, G2)
        f.append(cv.im)
    au['poison'] = f
    f = []
    for i in range(2):
        cv = eight()
        cv.rect(1, 1 + i, 6, 4 + i, L2)
        cv.rect(2, 5 + i, 5, 6, L1)
        cv.px(2, 3 + i, K)
        cv.px(5, 3 + i, K)
        cv.px(3, 5 + i, K)
        f.append(cv.im)
    au['bone'] = f
    f = []
    for i in range(2):
        cv = eight()
        cv.disc(3.5, 3.5, 3, V1)
        cv.disc(3.5, 3.5, 1.8, D1)
        cv.px(1 + i * 5, 1, V2)
        cv.px(6 - i * 5, 6, PK)
        f.append(cv.im)
    au['void'] = f
    mote_glow = {'flame': (OR, R3), 'ice': (B3, B2), 'bolt': (YL, CR), 'poison': (G3, G2),
                 'bone': (L2, L1), 'void': (V2, PK)}
    for k, fr in au.items():
        add('aura_' + k, fr, 8, (4, 4))
        # mote: icon inside pulsing ring 12x12, 4 frames
        ms = []
        for i in range(4):
            cv = Cv(12, 12)
            r = [5.2, 4.6, 4.0, 4.6][i]
            for a in range(0, 360, 30):
                if (a // 30 + i) % 2 == 0:
                    cv.px(5.5 + math.cos(math.radians(a + i * 7)) * r, 5.5 + math.sin(math.radians(a + i * 7)) * r,
                          mote_glow[k][i % 2])
            cv.paste(from_image(outline(fr[i % 2])), 2, 2 - (1 if i in (1, 2) else 0))
            ms.append(cv.im)
        add('mote_' + k, ms, 8, (6, 6), do_outline=False)

    # sparkles for variants 8x8, 2 frames
    for nm, (a, b) in (('gold', (YL, CR)), ('void', (PK, V2))):
        fr = []
        for i in range(2):
            cv = eight()
            if i == 0:
                cv.line(3, 0, 3, 6, a)
                cv.line(0, 3, 6, 3, a)
                cv.px(3, 3, b)
            else:
                cv.px(1, 1, b)
                cv.px(5, 5, b)
                cv.px(5, 1, a)
                cv.px(1, 5, a)
                cv.px(3, 3, a)
            fr.append(cv.im)
        add('sparkle_' + nm, fr, 6, (3, 3), do_outline=False)

    # gems
    for nm, (a, b, c) in (('core', (B2, B3, CR)), ('gamble', (V1, V2, PK))):
        fr = []
        for i in range(4):
            cv = eight()
            cv.poly([(3.5, 0 + (i % 2)), (7, 3), (3.5, 7), (0, 3)], a)
            cv.poly([(3.5, 1 + (i % 2)), (5.5, 3), (3.5, 5), (1.5, 3)], b)
            cv.px(2 + (i // 2), 2 + (i % 2), c)
            fr.append(cv.im)
        add('gem_' + nm, fr, 8, (4, 4))

    # telegraph rune 12x12 2 frames
    fr = []
    for i in range(2):
        cv = Cv(12, 12)
        r = 5 - i
        for a in range(0, 360, 20):
            if (a // 20) % 2 == i:
                cv.px(5.5 + math.cos(math.radians(a)) * r, 5.5 + math.sin(math.radians(a)) * r, R3)
        cv.rect(4, 3, 7, 6, R2)
        cv.px(4, 4, K)
        cv.px(7, 4, K)
        cv.rect(5, 7, 6, 7, R2)
        fr.append(cv.im)
    add('telegraph', fr, 4, (6, 6), do_outline=False)

    # shadows (dithered)
    for nm, (w, h) in (('s', (10, 4)), ('m', (16, 5)), ('l', (26, 8)), ('xl', (36, 10))):
        cv = Cv(w, h)
        for y in range(h):
            for x in range(w):
                if ((x - (w - 1) / 2) / (w / 2)) ** 2 + ((y - (h - 1) / 2) / (h / 2)) ** 2 <= 1 and (x + y) % 2 == 0:
                    cv.px(x, y, K)
        add('shadow_' + nm, [cv.im], 1, (w // 2, h // 2), do_outline=False)

    # fire patch (dash leaves fire) 8x8 3 frames
    fr = []
    for i in range(3):
        cv = eight()
        for k in range(3):
            x = 1 + k * 2 + (i + k) % 2
            hgt = [3, 5, 4][(i + k) % 3]
            cv.line(x, 7, x, 7 - hgt, R3)
            cv.px(x, 7 - hgt + 1, OR)
            cv.px(x, 6, YL)
        fr.append(cv.im)
    add('fx_fire', fr, 10, (4, 6), do_outline=False)

    # lightning segment glow dot + poison puff
    fr = []
    for i in range(3):
        cv = Cv(10, 10)
        cv.disc(4.5, 4.5, [2, 3.5, 4.4][i], G1)
        cv.disc(4.5 + (i % 2), 4, [1, 2, 2.6][i], G2)
        if i < 2:
            cv.px(4, 3, G3)
        fr.append(cv.im)
    add('fx_puff', fr, 8, (5, 5), do_outline=False)


def build_tiles_props():
    rnd = random.Random(42)

    def tile(variant, cracked):
        cv = Cv(16, 16)
        base = [D1, D1, D2, D1][variant]
        cv.rect(0, 0, 15, 15, base)
        # flagstone seams
        cv.rect(0, 15, 15, 15, K)
        cv.rect(15, 0, 15, 15, K)
        if variant in (1, 3):
            cv.rect(0, 7, 15, 7, K)
            cv.rect(7 if variant == 1 else 9, 0, 7 if variant == 1 else 9, 6, K)
        if variant == 2:
            cv.rect(8, 0, 8, 15, K)
        for _ in range(7):
            x, y = rnd.randint(1, 13), rnd.randint(1, 13)
            cv.px(x, y, D2 if base == D1 else D3)
        cv.px(rnd.randint(1, 13), rnd.randint(1, 13), K)
        cv.rect(0, 0, 14, 0, D2 if base == D1 else D3)
        if cracked:
            x, y = rnd.randint(3, 6), 1
            for _ in range(12):
                cv.px(x, y, K)
                x += rnd.choice((-1, 0, 1))
                y += 1
                if y > 14:
                    break
            cv.px(x + 1, y - 3, D1)
            cv.px(x - 2, y - 6, D1)
        return cv.im
    for v in range(4):
        add('tile_%d' % v, [tile(v, False)], 1, (0, 0), do_outline=False)
    add('tile_crack_0', [tile(0, True)], 1, (0, 0), do_outline=False)
    add('tile_crack_1', [tile(2, True)], 1, (0, 0), do_outline=False)
    # edge wall tile
    cv = Cv(16, 16)
    cv.rect(0, 0, 15, 15, D3)
    cv.rect(0, 0, 15, 3, P1)
    cv.rect(0, 12, 15, 15, D1)
    cv.rect(0, 7, 15, 7, D2)
    cv.rect(7, 0, 7, 7, D2)
    cv.rect(3, 8, 3, 12, D2)
    cv.rect(11, 8, 11, 12, D2)
    cv.px(4, 2, P2)
    cv.px(12, 1, P2)
    add('tile_wall', [cv.im], 1, (0, 0), do_outline=False)

    # pillar 16x16 (stump with capital)
    cv = Cv(16, 16)
    cv.rect(3, 4, 12, 14, P1)
    cv.rect(3, 4, 5, 14, P2)
    cv.rect(10, 4, 12, 14, D3)
    cv.rect(2, 1, 13, 4, P2)
    cv.rect(2, 1, 13, 1, P3)
    cv.rect(2, 13, 13, 14, D3)
    cv.px(8, 8, D3)
    cv.px(7, 9, D3)
    cv.px(5, 6, L1)
    add('prop_pillar', [cv.im], 1, (8, 14))
    # brazier 3 frames
    fr = []
    for i in range(3):
        cv = Cv(16, 16)
        cv.rect(4, 9, 11, 10, BR1)
        cv.rect(5, 11, 10, 11, BR0)
        cv.line(6, 12, 5, 14, BR0)
        cv.line(9, 12, 10, 14, BR0)
        cv.rect(4, 9, 11, 9, BR2)
        fl = [(8, 2), (7, 3), (9, 1)][i]
        cv.poly([(5, 9), (fl[0] - 1, fl[1] + 2), (fl[0], fl[1]), (fl[0] + 2, fl[1] + 3), (11, 9)], R3)
        cv.poly([(6, 9), (fl[0], fl[1] + 3), (10, 9)], OR)
        cv.px(8, 7 + (i % 2), YL)
        cv.px(7 + i, 8, YL)
        fr.append(cv.im)
    add('prop_brazier', fr, 8, (8, 14))
    # bones
    cv = Cv(16, 16)
    cv.line(2, 12, 9, 10, L2)
    cv.px(1, 12, CR)
    cv.px(10, 10, CR)
    cv.line(6, 13, 13, 13, L1)
    cv.px(14, 13, L2)
    cv.rect(9, 7, 12, 10, L2)
    cv.px(10, 8, K)
    cv.px(12, 8, K)
    cv.rect(10, 11, 11, 11, L1)
    add('prop_bones', [cv.im], 1, (8, 13))


def build_symbols():
    def sym():
        return Cv(32, 32)
    out = {}
    cv = sym()  # SWORD
    cv.line(9, 23, 23, 9, SV, 3)
    cv.line(10, 22, 23, 9, L2)
    cv.line(23, 8, 25, 6, CR, 2)
    cv.line(6, 20, 12, 26, YL, 2)
    cv.line(5, 27, 8, 24, BR1, 2)
    cv.disc(4.5, 27.5, 1.5, R3)
    out['sword'] = cv.im
    cv = sym()  # SHIELD
    cv.poly([(6, 5), (26, 5), (26, 16), (16, 28), (6, 16)], SV)
    cv.poly([(8, 7), (24, 7), (24, 16), (16, 25), (8, 16)], B1)
    cv.poly([(16, 7), (24, 7), (24, 16), (16, 25)], B2)
    cv.rect(15, 8, 16, 23, YL)
    cv.rect(9, 13, 23, 14, YL)
    cv.px(10, 8, B3)
    out['shield'] = cv.im
    cv = sym()  # SKULL
    cv.ell(16, 13, 10, 9, L2)
    cv.rect(10, 18, 22, 25, L2)
    cv.ell(12, 14, 2.8, 3, K)
    cv.ell(20, 14, 2.8, 3, K)
    cv.px(12, 14, G3)
    cv.px(20, 14, G3)
    cv.poly([(16, 17), (14, 21), (18, 21)], K)
    for x in (12, 15, 18, 21):
        cv.rect(x, 23, x, 25, D3)
    cv.rect(8, 8, 9, 14, L1)
    out['skull'] = cv.im
    cv = sym()  # STAR
    pts = []
    for k in range(10):
        a = math.radians(-90 + k * 36)
        r = 13 if k % 2 == 0 else 5.5
        pts.append((16 + math.cos(a) * r, 16.5 + math.sin(a) * r))
    cv.poly(pts, YL)
    pts2 = [(16 + (p[0] - 16) * 0.6, 16.5 + (p[1] - 16.5) * 0.6) for p in pts]
    cv.poly(pts2, CR)
    cv.px(13, 14, BR3)
    cv.px(19, 14, BR3)
    out['star'] = cv.im
    cv = sym()  # COIN
    cv.disc(16, 16, 11.5, BR2)
    cv.disc(16, 15, 10, BR3)
    cv.disc(16, 15, 7, BR2)
    cv.rect(15, 9, 17, 21, YL)
    cv.rect(12, 11, 20, 12, YL)
    cv.rect(12, 18, 20, 19, YL)
    cv.px(10, 9, CR)
    cv.px(11, 8, CR)
    out['coin'] = cv.im
    cv = sym()  # blank: cracked stone
    cv.ell(16, 18, 10, 8, P1)
    cv.ell(15, 17, 8, 6, P2)
    cv.line(13, 11, 17, 18, D3)
    cv.line(17, 18, 15, 23, D3)
    cv.px(11, 14, P3)
    out['blank_stone'] = cv.im
    cv = sym()  # blank: dull rune tablet
    cv.rect(9, 6, 23, 26, D3)
    cv.rect(10, 7, 22, 25, P1)
    cv.line(13, 10, 19, 16, P3)
    cv.line(19, 10, 13, 22, P3)
    cv.px(16, 22, P2)
    out['blank_rune'] = cv.im
    cv = sym()  # blank: rusty key
    cv.disc(10, 12, 4.5, BR1)
    cv.disc(10, 12, 2, (0, 0, 0, 0)[:3] + (0,) if False else D2)
    cv.line(13, 15, 24, 24, BR1, 2)
    cv.line(21, 21, 19, 24, BR0, 2)
    cv.line(24, 24, 22, 27, BR0, 2)
    out['blank_key'] = cv.im
    for k, im in out.items():
        add('sym_' + k, [im], 1, (16, 16))


ICON_DEF = {}


def build_icons():
    def ic():
        return Cv(8, 8)
    icons = {}
    cv = ic(); cv.line(1, 6, 6, 1, SV); cv.px(6, 1, CR); cv.line(1, 4, 3, 6, YL); cv.px(1, 1, R3); cv.px(0, 2, R3); cv.px(2, 0, R3)
    icons['atk'] = cv.im
    cv = ic(); cv.poly([(4, 0), (1, 4), (3, 4), (2, 7), (6, 3), (4, 3), (5, 0)], V2); cv.px(4, 1, CR)
    icons['mom'] = cv.im
    cv = ic(); cv.rect(0, 1, 4, 5, G1); cv.rect(3, 2, 7, 6, G2); cv.px(4, 3, G3); cv.px(1, 2, G2)
    icons['echo'] = cv.im
    cv = ic(); cv.disc(2, 3, 1.8, R2); cv.disc(5, 3, 1.8, R2); cv.poly([(0.5, 3.5), (6.5, 3.5), (3.5, 7)], R2); cv.px(2, 2, R3)
    icons['vamp'] = cv.im
    cv = ic(); cv.ell(3.5, 3.5, 3.5, 2.2, L2); cv.disc(3.5, 3.5, 1.5, R3); cv.px(3, 3, K); cv.px(6, 0, YL)
    icons['crit'] = cv.im
    cv = ic(); cv.poly([(4, 0), (7, 5), (4, 7), (1, 5)], R3); cv.poly([(4, 3), (6, 6), (2, 6)], OR); cv.px(4, 6, YL)
    icons['ember'] = cv.im
    cv = ic(); cv.rect(2, 0, 4, 4, BR1); cv.rect(2, 5, 7, 6, BR1); cv.rect(2, 7, 7, 7, BR0); cv.line(0, 2, 1, 2, B3); cv.line(0, 4, 1, 4, B3)
    icons['swift'] = cv.im
    cv = ic(); cv.disc(3.5, 4, 3, BR3); cv.rect(3, 2, 4, 6, YL); cv.px(1, 0, YL); cv.px(3, 0, YL); cv.px(6, 0, YL)
    icons['midas'] = cv.im
    cv = ic(); cv.disc(2, 2.5, 1.8, R3); cv.disc(5, 2.5, 1.8, R3); cv.poly([(0.3, 3), (6.7, 3), (3.5, 6.8)], R3); cv.px(2, 2, CR)
    icons['heart'] = cv.im
    cv = ic(); cv.disc(3.5, 3.5, 3, BR3); cv.disc(3.5, 3.5, 1.6, BR2); cv.px(2, 2, YL)
    icons['gold'] = cv.im
    cv = ic(); cv.rect(1, 1, 6, 4, L2); cv.rect(2, 5, 5, 6, L2); cv.px(2, 3, K); cv.px(5, 3, K)
    icons['kills'] = cv.im
    cv = ic(); cv.poly([(3.5, 0), (7, 3.5), (3.5, 7), (0, 3.5)], V1); cv.poly([(3.5, 1.5), (5.5, 3.5), (3.5, 5.5), (1.5, 3.5)], V2); cv.px(3, 3, CR)
    icons['gem'] = cv.im
    cv = ic(); cv.poly([(3.5, 0), (7, 3.5), (3.5, 7), (0, 3.5)], D3); cv.poly([(3.5, 1.5), (5.5, 3.5), (3.5, 5.5), (1.5, 3.5)], D2)
    icons['gem_off'] = cv.im
    cv = ic()
    for ox, oy in ((0, -3), (0, 3), (-3, 0), (3, 0), (0, -2), (0, 2), (-2, 0), (2, 0), (0, -1), (0, 1), (-1, 0), (1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)):
        cv.px(3.5 + ox, 3.5 + oy, YL)
    cv.px(3.5, 3.5, CR)
    icons['star'] = cv.im
    cv = ic(); cv.rect(1, 1, 6, 6, P1); cv.rect(2, 2, 5, 5, D2)
    icons['star_off'] = cv.im
    cv = ic(); cv.rect(1, 1, 6, 6, R1); cv.rect(2, 2, 5, 5, R2); cv.px(3, 3, YL); cv.px(4, 4, YL)
    icons['fate'] = cv.im
    cv = ic(); cv.poly([(0, 2), (2, 2), (5, 0), (5, 7), (2, 5), (0, 5)], L2); cv.px(7, 2, L1); cv.px(7, 5, L1); cv.px(6, 3, L1); cv.px(6, 4, L1)
    icons['sound_on'] = cv.im
    cv = ic(); cv.poly([(0, 2), (2, 2), (5, 0), (5, 7), (2, 5), (0, 5)], P3); cv.px(6, 2, R3); cv.px(7, 3, R3); cv.px(6, 4, R3); cv.px(7, 5, R3)
    icons['sound_off'] = cv.im
    cv = ic(); cv.ell(3.5, 3.5, 3, 3, B1); cv.ell(3.5, 3.5, 2, 2, B2); cv.px(3, 3, B3)
    icons['shield'] = cv.im
    for k, im in icons.items():
        add('icon_' + k, [im], 1, (4, 4))


def build_ui():
    # health bar frame 72x8
    for nm, w in (('hpframe', 72), ('bossframe', 150), ('xpframe', 72)):
        cv = Cv(w, 8)
        cv.rect(0, 1, w - 1, 6, D3)
        cv.rect(1, 2, w - 2, 5, K)
        cv.rect(0, 1, 0, 6, L1)
        cv.rect(w - 1, 1, w - 1, 6, L1)
        cv.rect(1, 0, w - 2, 0, P2)
        cv.rect(1, 7, w - 2, 7, D1)
        if nm == 'bossframe':
            cv.rect(w // 2, 0, w // 2, 7, R2)
        add('ui_' + nm, [cv.im], 1, (0, 0), do_outline=False)
    # spin button 48x48 (up / down / disabled)
    fr = []
    for i in range(3):
        cv = Cv(50, 50)
        rim = [BR3, BR2, P2][i]
        face = [R2, R1, D3][i]
        hi = [R3, R2, P1][i]
        cv.disc(24.5, 25.5, 23, K)
        cv.disc(24.5, 24.5 + (1 if i == 1 else 0), 22, rim)
        cv.disc(24.5, 24.5 + (1 if i == 1 else 0), 19, face)
        cv.ell(22, 18 + (1 if i == 1 else 0), 12, 8, hi)
        for a in range(0, 360, 30):
            cv.px(24.5 + math.cos(math.radians(a)) * 20.5, 24.5 + (1 if i == 1 else 0) + math.sin(math.radians(a)) * 20.5,
                  [YL, BR3, P3][i])
        fr.append(cv.im)
    add('ui_spin', fr, 1, (25, 25), do_outline=False)
    fr = []
    for i in range(3):
        cv = Cv(30, 30)
        cv.disc(14.5, 15.5, 14, K)
        cv.disc(14.5, 14.5 + (1 if i == 1 else 0), 13, [B2, B1, P2][i])
        cv.disc(14.5, 14.5 + (1 if i == 1 else 0), 10.5, [B1, B0, D3][i])
        yy = 14 + (1 if i == 1 else 0)
        cv.poly([(8, yy - 4), (16, yy - 4), (21, yy), (16, yy + 4), (8, yy + 4), (12, yy)], [B3, B2, P3][i])
        fr.append(cv.im)
    add('ui_dash', fr, 1, (15, 15), do_outline=False)
    # joystick
    cv = Cv(36, 36)
    for a in range(0, 360, 10):
        cv.px(17.5 + math.cos(math.radians(a)) * 16, 17.5 + math.sin(math.radians(a)) * 16, P2 if a % 20 else P3)
    add('ui_stick_base', [cv.im], 1, (18, 18), do_outline=False)
    cv = Cv(14, 14)
    cv.disc(6.5, 6.5, 5.5, P3)
    cv.disc(6, 6, 3.5, L1)
    cv.px(5, 5, L2)
    add('ui_stick_knob', [cv.im], 1, (7, 7))
    # reel window / slot frame 112x42
    cv = Cv(112, 42)
    cv.rect(0, 0, 111, 41, BR1)
    cv.rect(1, 1, 110, 40, BR2)
    cv.rect(2, 2, 109, 39, BR0)
    for k in range(3):
        x = 4 + k * 36
        cv.rect(x - 1, 3, x + 32, 38, K)
        cv.rect(x, 4, x + 31, 37, (0, 0, 0, 0))
    cv.px(1, 1, YL)
    cv.px(110, 1, YL)
    cv.px(1, 40, YL)
    cv.px(110, 40, YL)
    im = cv.im
    p = im.load()
    for k in range(3):
        x = 4 + k * 36
        for yy in range(4, 38):
            for xx in range(x, x + 32):
                p[xx, yy] = (0, 0, 0, 0)
    add('ui_reels', [im], 1, (0, 0), do_outline=False)
    # card frame 58x84 (3 colours)
    for nm, (a, b) in (('core', (B1, B2)), ('aura', (V1, V2)), ('heal', (R1, R3))):
        cv = Cv(58, 84)
        cv.rect(0, 0, 57, 83, K)
        cv.rect(1, 1, 56, 82, a)
        cv.rect(3, 3, 54, 80, D1)
        cv.rect(3, 3, 54, 3, b)
        cv.rect(3, 80, 54, 80, b)
        for (x, y) in ((1, 1), (56, 1), (1, 82), (56, 82)):
            cv.px(x, y, YL)
        add('ui_card_' + nm, [cv.im], 1, (0, 0), do_outline=False)
    # evolution sigils 32x32 (2 frames each)
    sig = {'blademaster': (R3, OR), 'warden': (B3, B2), 'reaper': (G3, G2), 'starseer': (YL, V2)}
    for nm, (a, b) in sig.items():
        fr = []
        for i in range(2):
            cv = Cv(32, 32)
            for ang in range(0, 360, 6):
                r = 14 if i == 0 else 13
                if (ang // 6 + i) % 3:
                    cv.px(15.5 + math.cos(math.radians(ang)) * r, 15.5 + math.sin(math.radians(ang)) * r, b)
            for k in range(6 if nm != 'warden' else 4):
                ang = math.radians(k * (360 / (6 if nm != 'warden' else 4)) + i * 15)
                cv.line(15.5 + math.cos(ang) * 4, 15.5 + math.sin(ang) * 4,
                        15.5 + math.cos(ang) * 11, 15.5 + math.sin(ang) * 11, a)
            cv.disc(15.5, 15.5, 3, a)
            cv.px(15, 15, CR)
            fr.append(cv.im)
        add('sigil_' + nm, fr, 4, (16, 16))


# ---------------------------------------------------------------- FONT 5x7
FONT = {
    'A': ['.###.', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    'B': ['####.', '#...#', '#...#', '####.', '#...#', '#...#', '####.'],
    'C': ['.###.', '#...#', '#....', '#....', '#....', '#...#', '.###.'],
    'D': ['###..', '#..#.', '#...#', '#...#', '#...#', '#..#.', '###..'],
    'E': ['#####', '#....', '#....', '####.', '#....', '#....', '#####'],
    'F': ['#####', '#....', '#....', '####.', '#....', '#....', '#....'],
    'G': ['.###.', '#...#', '#....', '#.###', '#...#', '#...#', '.####'],
    'H': ['#...#', '#...#', '#...#', '#####', '#...#', '#...#', '#...#'],
    'I': ['.###.', '..#..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    'J': ['..###', '...#.', '...#.', '...#.', '#..#.', '#..#.', '.##..'],
    'K': ['#...#', '#..#.', '#.#..', '##...', '#.#..', '#..#.', '#...#'],
    'L': ['#....', '#....', '#....', '#....', '#....', '#....', '#####'],
    'M': ['#...#', '##.##', '#.#.#', '#.#.#', '#...#', '#...#', '#...#'],
    'N': ['#...#', '##..#', '#.#.#', '#..##', '#...#', '#...#', '#...#'],
    'O': ['.###.', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    'P': ['####.', '#...#', '#...#', '####.', '#....', '#....', '#....'],
    'Q': ['.###.', '#...#', '#...#', '#...#', '#.#.#', '#..#.', '.##.#'],
    'R': ['####.', '#...#', '#...#', '####.', '#.#..', '#..#.', '#...#'],
    'S': ['.####', '#....', '#....', '.###.', '....#', '....#', '####.'],
    'T': ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    'U': ['#...#', '#...#', '#...#', '#...#', '#...#', '#...#', '.###.'],
    'V': ['#...#', '#...#', '#...#', '#...#', '#...#', '.#.#.', '..#..'],
    'W': ['#...#', '#...#', '#...#', '#.#.#', '#.#.#', '##.##', '#...#'],
    'X': ['#...#', '#...#', '.#.#.', '..#..', '.#.#.', '#...#', '#...#'],
    'Y': ['#...#', '#...#', '.#.#.', '..#..', '..#..', '..#..', '..#..'],
    'Z': ['#####', '....#', '...#.', '..#..', '.#...', '#....', '#####'],
    '0': ['.###.', '#...#', '#..##', '#.#.#', '##..#', '#...#', '.###.'],
    '1': ['..#..', '.##..', '..#..', '..#..', '..#..', '..#..', '.###.'],
    '2': ['.###.', '#...#', '....#', '...#.', '..#..', '.#...', '#####'],
    '3': ['####.', '....#', '....#', '.###.', '....#', '....#', '####.'],
    '4': ['...#.', '..##.', '.#.#.', '#..#.', '#####', '...#.', '...#.'],
    '5': ['#####', '#....', '####.', '....#', '....#', '#...#', '.###.'],
    '6': ['.###.', '#....', '#....', '####.', '#...#', '#...#', '.###.'],
    '7': ['#####', '....#', '...#.', '..#..', '.#...', '.#...', '.#...'],
    '8': ['.###.', '#...#', '#...#', '.###.', '#...#', '#...#', '.###.'],
    '9': ['.###.', '#...#', '#...#', '.####', '....#', '....#', '.###.'],
    '.': ['.....', '.....', '.....', '.....', '.....', '.##..', '.##..'],
    ',': ['.....', '.....', '.....', '.....', '.##..', '..#..', '.#...'],
    ':': ['.....', '.##..', '.##..', '.....', '.##..', '.##..', '.....'],
    '!': ['..#..', '..#..', '..#..', '..#..', '..#..', '.....', '..#..'],
    '?': ['.###.', '#...#', '....#', '...#.', '..#..', '.....', '..#..'],
    '/': ['....#', '....#', '...#.', '..#..', '.#...', '#....', '#....'],
    '%': ['##..#', '##..#', '...#.', '..#..', '.#...', '#..##', '#..##'],
    '+': ['.....', '..#..', '..#..', '#####', '..#..', '..#..', '.....'],
    '-': ['.....', '.....', '.....', '#####', '.....', '.....', '.....'],
    'x': ['.....', '.....', '#...#', '.#.#.', '..#..', '.#.#.', '#...#'],
    ' ': ['.....'] * 7,
    "'": ['..#..', '..#..', '.#...', '.....', '.....', '.....', '.....'],
    '(': ['...#.', '..#..', '.#...', '.#...', '.#...', '..#..', '...#.'],
    ')': ['.#...', '..#..', '...#.', '...#.', '...#.', '..#..', '.#...'],
    '#': ['.#.#.', '#####', '.#.#.', '.#.#.', '.#.#.', '#####', '.#.#.'],
    '*': ['.....', '#.#.#', '.###.', '#####', '.###.', '#.#.#', '.....'],
    '=': ['.....', '.....', '#####', '.....', '#####', '.....', '.....'],
    '>': ['.#...', '..#..', '...#.', '....#', '...#.', '..#..', '.#...'],
    '<': ['...#.', '..#..', '.#...', '#....', '.#...', '..#..', '...#.'],
}
CHARS = ''.join(FONT.keys())


def build_font():
    colours = {'w': CR, 'y': YL, 'r': R3, 'g': G3, 'c': B3, 'p': PK, 'o': OR, 'd': P3}
    for key, col in colours.items():
        frames = []
        for ch in CHARS:
            cv = Cv(7, 9)
            for y, row in enumerate(FONT[ch]):
                for x, b in enumerate(row):
                    if b == '#':
                        cv.px(x + 1, y + 1, col)
            frames.append(outline(cv.im) if ch != ' ' else cv.im)
        add('font_' + key, frames, 1, (1, 1), do_outline=False, unique=False, chars=CHARS)


# ---------------------------------------------------------------- pack
def pack():
    entries = []
    for name, s in SPRITES.items():
        for fi, im in enumerate(s['frames']):
            entries.append((name, fi, im))
    order = sorted(range(len(entries)), key=lambda k: (-entries[k][2].height, -entries[k][2].width))
    W = 512
    x = y = rowh = 0
    pos = {}
    for k in order:
        im = entries[k][2]
        if x + im.width > W:
            x = 0
            y += rowh + 1
            rowh = 0
        pos[k] = (x, y)
        x += im.width + 1
        rowh = max(rowh, im.height)
    H = y + rowh + 1
    sheet = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    meta = {}
    for k, (name, fi, im) in enumerate(entries):
        px_, py_ = pos[k]
        sheet.paste(im, (px_, py_))
        s = SPRITES[name]
        m = meta.setdefault(name, dict(frames=[None] * len(s['frames']), fps=s['fps'], anchor=s['anchor'],
                                       loop=s['loop']))
        m.update(s['extra'])
        m['frames'][fi] = [px_, py_, im.width, im.height]
    return sheet, meta


def main():
    for cls in STYLES:
        build_hero(cls)
    build_enemy('goblin', goblin, True)
    build_enemy('bat', bat, False)
    build_enemy('skeleton', skeleton, True)
    build_enemy('slime', slime, False, squash=True)
    build_enemy('wraith', wraith, False)
    build_elites()
    build_boss()
    build_fx()
    build_tiles_props()
    build_symbols()
    build_icons()
    build_ui()
    build_font()
    sheet, meta = pack()
    os.makedirs(os.path.dirname(OUT_PNG), exist_ok=True)
    sheet.save(OUT_PNG, optimize=True)
    with open(OUT_JSON, 'w') as f:
        json.dump(meta, f, separators=(',', ':'))
    cols = set(c for c in sheet.getdata() if c[3])
    nframes = sum(len(m['frames']) for m in meta.values())
    print('sprites: %d animations, %d frames, sheet %dx%d, %d colours used (palette %d)'
          % (len(meta), nframes, sheet.width, sheet.height, len(cols), len(PALETTE)))
    assert cols <= PAL_SET, 'off-palette colours in sheet'


if __name__ == '__main__':
    main()
