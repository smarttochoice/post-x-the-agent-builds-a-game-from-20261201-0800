# Paints the video's frames with PIL: opening hook cards, the prompt being
# typed, the agent-working terminal, then real gameplay — draw calls dumped
# by game/demo.js from the same engine that ships in game/index.html.
# The game in this entry: NEON BREAKOUT.
# Run: python3 render_frames.py   -> writes frames/f0000.png ... (780 frames)
import json
import math
import os

from PIL import Image
from PIL import ImageDraw
from PIL import ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.join(HERE, 'frames')
os.makedirs(OUT_DIR, exist_ok=True)

FRAME_W = 1080
FRAME_H = 1920
RATE = 30

FONT_DIR = '/usr/share/fonts/truetype/dejavu'
SANS_PATH = os.path.join(FONT_DIR, 'DejaVuSans.ttf')
SANS_BOLD_PATH = os.path.join(FONT_DIR, 'DejaVuSans-Bold.ttf')
MONO_PATH = os.path.join(FONT_DIR, 'DejaVuSansMono.ttf')
MONO_BOLD_PATH = os.path.join(FONT_DIR, 'DejaVuSansMono-Bold.ttf')

BACKGROUND = '#0b1026'
CARD_FILL = '#141a3d'
CARD_EDGE = '#2a3560'


def rgb_of(code):
    body = code[1:] if code.startswith('#') else code
    return (int(body[0:2], 16), int(body[2:4], 16), int(body[4:6], 16))


def face(path, size):
    return ImageFont.truetype(path, size)


def fade_toward(fg, bg, amount):
    # Blend a foreground colour toward the background: over a solid
    # backdrop this is exactly what an alpha fade looks like, so the text
    # can be drawn straight onto the frame in the blended colour.
    return tuple(
        int(round(b + (f - b) * amount / 255.0)) for f, b in zip(fg, bg)
    )


def split_lines(drawer, text, fnt, limit):
    rows = []
    current = ''
    for word in text.split(' '):
        trial = (current + ' ' + word).strip()
        if drawer.textlength(trial, font=fnt) <= limit:
            current = trial
        else:
            rows.append(current)
            current = word
    if current:
        rows.append(current)
    return rows


def blank(color):
    return Image.new('RGB', (FRAME_W, FRAME_H), color)


# ---------------- scene A: hook, 0-4s ----------------
HOOK_LINES = [
    {'from': 0, 'copy': 'ONE PROMPT.', 'face': SANS_BOLD_PATH, 'size': 118, 'ink': '#ffffff'},
    {'from': 30, 'copy': 'ONE GAME.', 'face': SANS_BOLD_PATH, 'size': 118, 'ink': '#ffd23f'},
    {'from': 60, 'copy': 'ZERO CODE', 'face': SANS_BOLD_PATH, 'size': 100, 'ink': '#ffffff'},
    {'from': 60, 'copy': 'TYPED BY HAND.', 'face': SANS_BOLD_PATH, 'size': 100, 'ink': '#9aa3ff'},
]


def scene_a(i):
    im = blank(BACKGROUND)
    d = ImageDraw.Draw(im)
    # Stars, scattered but fixed: a hash of the index, not random.
    for k in range(70):
        sx = ((k + 1) * 2654435761) % 4294967296 % FRAME_W
        sy = ((k + 1001) * 2654435761) % 4294967296 % FRAME_H
        d.ellipse([sx, sy, sx + 3, sy + 3], fill='#ffffff')
    cursor = 560
    base = rgb_of(BACKGROUND)
    for item in HOOK_LINES:
        if i >= item['from']:
            strength = min(255, (i - item['from']) * 25)
            colour = fade_toward(rgb_of(item['ink']), base, strength)
            f = face(item['face'], item['size'])
            d.text((FRAME_W // 2, cursor), item['copy'], font=f, fill=colour, anchor='mm')
        step = 190 if item['size'] > 120 else 150
        cursor += step
    if i >= 100:
        f = face(SANS_PATH, 44)
        d.text((FRAME_W // 2, 1560), 'watch my AI agent build it', font=f, fill='#9aa3ff', anchor='mm')
    return im


# ---------------- scene B: prompt + terminal, 4-10s ----------------
PROMPT = 'build me a tiny browser game I can actually play'
TERM_LINES = [
    'reading the prompt...',
    'writing game code...',
    'testing: 22 checks passed',
    "it runs. let's play.",
]


def scene_b(i):
    im = blank(BACKGROUND)
    d = ImageDraw.Draw(im)
    # The prompt card, with the prompt typing itself in.
    d.rounded_rectangle([70, 150, FRAME_W - 70, 560], radius=36, fill=CARD_FILL, outline=CARD_EDGE, width=3)
    d.text((110, 190), 'YOU', font=face(MONO_BOLD_PATH, 40), fill='#9aa3ff')
    typed = PROMPT[: max(0, (i - 5) // 2)]
    cursor_on = (i // 15) % 2 == 0 and i < 5 + len(PROMPT) * 2
    shown = typed + ('▌' if cursor_on else '')
    f = face(MONO_PATH, 46)
    rows = split_lines(d, shown, f, FRAME_W - 220)
    cursor = 260
    for row in rows:
        d.text((110, cursor), row, font=f, fill='#ffffff')
        cursor += 62
    # The terminal underneath: one line at a time, ticked when done.
    cursor = 660
    d.text((70, cursor), 'AGENT', font=face(MONO_BOLD_PATH, 40), fill='#7dff8a')
    cursor += 80
    for idx, txt in enumerate(TERM_LINES):
        begins = 70 + idx * 26
        if i >= begins:
            visible = txt[: max(0, (i - begins) * 2)]
            line_font = face(MONO_PATH, 42)
            d.text((70, cursor), '> ' + visible, font=line_font, fill='#e8f4ff')
            if len(visible) == len(txt):
                tick_x = 70 + d.textlength('> ' + txt, font=line_font) + 12
                d.text((tick_x, cursor), '✓', font=face(SANS_BOLD_PATH, 42), fill='#7dff8a')
        cursor += 78
    if i >= 170:
        tag = face(SANS_PATH, 44)
        d.text((FRAME_W // 2, 1500), 'no hands touched a keyboard.', font=tag, fill='#ffd23f', anchor='mm')
        d.text((FRAME_W // 2, 1570), 'one prompt in, one game out.', font=tag, fill='#ffffff', anchor='mm')
    return im


# ---------------- scene C: real gameplay ----------------
with open(os.path.join(HERE, 'demo-frames.json'), 'r') as handle:
    GAME_FRAMES = json.load(handle)


def game_font(spec, size):
    # A canvas font spec looks like 'bold 28px monospace' / '20px monospace'.
    bold = 'bold' in spec
    return face(MONO_BOLD_PATH if bold else MONO_PATH, size * 2)


def paint_game(ops):
    # One RGBA layer for the whole frame: every op draws into it with its
    # own alpha, then a single composite onto the background. Drawing each
    # op as its own full-frame layer would cost ~100 composites a frame.
    scale = 2
    under = Image.new('RGBA', (FRAME_W, FRAME_H), (11, 16, 38, 255))
    layer = Image.new('RGBA', (FRAME_W, FRAME_H), (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    saved = []
    ox, oy = 0, 0
    for op in ops:
        kind = op[0]
        if kind == 'save':
            saved.append((ox, oy))
        elif kind == 'restore':
            ox, oy = saved.pop() if saved else (0, 0)
        elif kind == 'tr':
            ox += op[1] * scale
            oy += op[2] * scale
        elif kind == 'rect':
            _, x, y, w, h, colour, alpha = op
            d.rectangle(
                [x * scale + ox, y * scale + oy, (x + w) * scale + ox, (y + h) * scale + oy],
                fill=rgb_of(colour) + (int(alpha * 255),),
            )
        elif kind == 'circle':
            _, x, y, r, colour, alpha = op
            d.ellipse(
                [x * scale - r * scale + ox, y * scale - r * scale + oy,
                 x * scale + r * scale + ox, y * scale + r * scale + oy],
                fill=rgb_of(colour) + (int(alpha * 255),),
            )
        elif kind == 'tri':
            _, x1, y1, x2, y2, x3, y3, colour, alpha = op
            d.polygon(
                [(x1 * scale + ox, y1 * scale + oy),
                 (x2 * scale + ox, y2 * scale + oy),
                 (x3 * scale + ox, y3 * scale + oy)],
                fill=rgb_of(colour) + (int(alpha * 255),),
            )
        elif kind == 'text':
            _, s, x, y, colour, fspec, align, alpha = op
            size = int(fspec.split('px')[0].split()[-1])
            f = game_font(fspec, size)
            if any(ord(c) > 0x2500 for c in s):
                f = face(SANS_BOLD_PATH if 'bold' in fspec else SANS_PATH, size * 2)
            anchor = {'left': 'lm', 'center': 'mm', 'right': 'rm'}[align]
            d.text(
                (x * scale + ox, y * scale + oy), s, font=f,
                fill=rgb_of(colour) + (int(alpha * 255),), anchor=anchor,
            )
    merged = Image.alpha_composite(under, layer)
    return merged.convert('RGB')


def scene_c(i):
    frame = GAME_FRAMES[min(i, len(GAME_FRAMES) - 1)]
    im = paint_game(frame)
    if i < 45:  # Title flash over the first 1.5s of gameplay.
        strength = 255 if i < 30 else int(255 * (45 - i) / 15)
        veil = Image.new('RGBA', (FRAME_W, FRAME_H), (0, 0, 0, 0))
        vd = ImageDraw.Draw(veil)
        vd.rectangle([0, 0, FRAME_W, FRAME_H], fill=(5, 8, 26, int(strength * 0.45)))
        vd.text((FRAME_W // 2, 900), 'THE FINISHED GAME',
                font=face(SANS_BOLD_PATH, 72), fill=(255, 255, 255, strength), anchor='mm')
        vd.text((FRAME_W // 2, 990), 'really playing, right now',
                font=face(SANS_PATH, 46), fill=(255, 210, 63, strength), anchor='mm')
        im = Image.alpha_composite(im.convert('RGBA'), veil).convert('RGB')
    return im


# ---------------- render all ----------------
total = 0
for i in range(120):
    scene_a(i).save(os.path.join(OUT_DIR, 'f%04d.png' % total))
    total += 1
for i in range(180):
    scene_b(i).save(os.path.join(OUT_DIR, 'f%04d.png' % total))
    total += 1
for i in range(len(GAME_FRAMES)):
    scene_c(i).save(os.path.join(OUT_DIR, 'f%04d.png' % total))
    total += 1
print('rendered', total, 'frames =', total / RATE, 'seconds')
