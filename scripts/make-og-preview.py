"""
Generates a 1200x630 vintage underground rock livehouse Open Graph preview card
at D:\\the-lost-riffs-v2\\public\\og-preview.png (warm amber/crimson — zero neon).
"""
import math
import os
import random
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1200, 630
OUT_PATH = r"D:\the-lost-riffs-v2\public\og-preview.png"


def load_font(candidates, size):
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except Exception:
                pass
    return ImageFont.load_default()


SERIF_BOLD = [
    r"C:\Windows\Fonts\georgiab.ttf",
    r"C:\Windows\Fonts\timesbd.ttf",
    r"C:\Windows\Fonts\palab.ttf",
]
SERIF_REG = [
    r"C:\Windows\Fonts\georgia.ttf",
    r"C:\Windows\Fonts\times.ttf",
]
MONO_BOLD = [
    r"C:\Windows\Fonts\consolab.ttf",
    r"C:\Windows\Fonts\courbd.ttf",
    r"C:\Windows\Fonts\arialbd.ttf",
]

rng = random.Random(2016)

# 1. Espresso-charcoal brick base
img = Image.new("RGBA", (W, H), (18, 12, 9, 255))
brick = Image.new("RGBA", (W, H), (0, 0, 0, 0))
bd = ImageDraw.Draw(brick)
rows, cols = 12, 10
bh, bw = H / rows, W / cols
for r in range(rows):
    off = 0 if r % 2 == 0 else bw * 0.5
    for c in range(-1, cols + 1):
        x0 = c * bw + off + 3
        y0 = r * bh + 3
        x1 = x0 + bw - 6
        y1 = y0 + bh - 6
        v = rng.random()
        col = (int(34 + v * 16), int(20 + v * 9), int(15 + v * 6), 255)
        bd.rectangle([x0, y0, x1, y1], fill=col)
img = Image.alpha_composite(img, brick)

# 2. Warm radial spotlight glow & diagonal cones (amber + deep crimson)
glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
gd = ImageDraw.Draw(glow)

# Center warm tungsten pool
gd.ellipse([260, -140, 940, 560], fill=(232, 158, 66, 72))
# Left crimson par-can beam
gd.polygon([(190, -20), (260, -20), (540, 640), (60, 640)], fill=(170, 50, 36, 48))
# Center warm amber beam
gd.polygon([(550, -20), (650, -20), (880, 640), (320, 640)], fill=(238, 168, 72, 62))
# Right crimson par-can beam
gd.polygon([(940, -20), (1010, -20), (1140, 640), (660, 640)], fill=(170, 50, 36, 44))
# Floor reflection warmth
gd.ellipse([180, 440, 1020, 740], fill=(214, 134, 52, 55))

glow = glow.filter(ImageFilter.GaussianBlur(42))
img = Image.alpha_composite(img, glow)

# 3. Soft warm bokeh dust & Edison bulb dots
bokeh = Image.new("RGBA", (W, H), (0, 0, 0, 0))
bkd = ImageDraw.Draw(bokeh)
for _ in range(52):
    x = rng.randint(40, W - 40)
    y = rng.randint(30, H - 30)
    rad = rng.randint(2, 9)
    alpha = rng.randint(35, 135)
    bkd.ellipse([x - rad, y - rad, x + rad, y + rad], fill=(255, 214, 148, alpha))

# Top string of subtle Edison bulbs
for i in range(9):
    bx = 120 + i * 120
    by = 48 + int(math.sin((i / 8) * math.pi) * 28)
    bkd.ellipse([bx - 16, by - 16, bx + 16, by + 16], fill=(255, 198, 118, 95))
    bkd.ellipse([bx - 5, by - 5, bx + 5, by + 5], fill=(255, 240, 206, 230))
bokeh = bokeh.filter(ImageFilter.GaussianBlur(4))
img = Image.alpha_composite(img, bokeh)

# 4. Subtle edge vignette
vig = Image.new("RGBA", (W, H), (0, 0, 0, 0))
vd = ImageDraw.Draw(vig)
for step in range(18):
    pad = step * 18
    a = int((1 - step / 18) * 26)
    vd.rectangle([pad, pad, W - pad, H - pad], outline=(8, 5, 3, a), width=22)
img = Image.alpha_composite(img, vig)

# 5. Subtle electric guitar silhouette on far right (classic indie poster touch)
gs = Image.new("RGBA", (W, H), (0, 0, 0, 0))
gsd = ImageDraw.Draw(gs)
cx, cy = 995, 330
gsd.ellipse([cx - 72, cy - 25, cx + 72, cy + 125], fill=(28, 18, 12, 165), outline=(212, 148, 68, 120), width=4)
gsd.ellipse([cx - 52, cy - 95, cx + 52, cy + 10], fill=(28, 18, 12, 165), outline=(212, 148, 68, 120), width=4)
gsd.rectangle([cx - 12, cy - 250, cx + 12, cy - 60], fill=(28, 18, 12, 185), outline=(212, 148, 68, 100), width=2)
gsd.rectangle([cx - 22, cy - 300, cx + 22, cy - 246], fill=(28, 18, 12, 185), outline=(212, 148, 68, 110), width=2)
gsd.ellipse([cx - 24, cy + 15, cx + 24, cy + 63], fill=(200, 140, 62, 65))
gs = gs.rotate(-22, center=(cx, cy), resample=Image.Resampling.BICUBIC)
img = Image.alpha_composite(img, gs)

# 6. Double vintage gold/crimson poster frame
draw = ImageDraw.Draw(img)
draw.rectangle([28, 28, W - 28, H - 28], outline=(200, 146, 72, 220), width=5)
draw.rectangle([42, 42, W - 42, H - 42], outline=(156, 52, 38, 195), width=2)

# 7. Typography (left-center balanced)
f_eyebrow = load_font(MONO_BOLD, 22)
f_title = load_font(SERIF_BOLD, 98)
f_sub = load_font(MONO_BOLD, 23)
f_pill = load_font(MONO_BOLD, 17)

draw.text((88, 148), "THE BASEMENT LIVEHOUSE  ·  EST. 2016", font=f_eyebrow, fill=(232, 169, 76, 255))

# Title shadow + cream ink
draw.text((92, 194), "THE LOST", font=f_title, fill=(8, 4, 2, 190))
draw.text((88, 190), "THE LOST", font=f_title, fill=(246, 234, 212, 255))
draw.text((92, 294), "RIFFS", font=f_title, fill=(8, 4, 2, 190))
draw.text((88, 290), "RIFFS", font=f_title, fill=(255, 216, 142, 255))

# Accent divider
draw.rectangle([88, 416, 520, 421], fill=(194, 66, 52, 255))

draw.text((88, 440), "3D Underground Rock Club Adventure", font=f_sub, fill=(224, 206, 178, 255))

# Footer pills
pills = ["PLAY IN BROWSER", "NO DOWNLOAD", "PC & MOBILE"]
px = 88
py = 502
for label in pills:
    bbox = draw.textbbox((0, 0), label, font=f_pill)
    tw = bbox[2] - bbox[0]
    pw = tw + 34
    ph = 38
    draw.rounded_rectangle([px, py, px + pw, py + ph], radius=19, fill=(32, 22, 16, 220), outline=(212, 154, 76, 210), width=2)
    draw.text((px + 17, py + 9), label, font=f_pill, fill=(244, 228, 198, 255))
    px += pw + 16

os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
img.convert("RGB").save(OUT_PATH, format="PNG", optimize=True)
print(f"Saved OG preview: {OUT_PATH} ({os.path.getsize(OUT_PATH)/1024:.1f} KB)")
