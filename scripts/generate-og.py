#!/usr/bin/env python3
"""
Generate publication-grade 1200x627 Open Graph preview cards for blog articles
matching Dr. Aamir Rashid's Oxford Navy & Warm Gold editorial aesthetic.
"""

import json
import os
import sys
import textwrap
from PIL import Image, ImageDraw, ImageFont, ImageOps

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROFILE_IMG = os.path.join(ROOT, "assets", "profile.jpg")

WIDTH, HEIGHT = 1200, 627
NAVY_BG = (19, 34, 66)
NAVY_DARK = (13, 25, 50)
GRID_LINE = (31, 49, 86)
GOLD = (212, 175, 106)
WHITE = (250, 249, 246)
TEXT_MUTED = (182, 196, 218)
PILL_BG = (28, 46, 84)
PILL_BORDER = (68, 92, 134)


def load_font(candidates, size):
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


SERIF_BOLD = [
    "/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf",
    "/usr/share/fonts/truetype/freefont/FreeSerifBold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Bold.ttf",
]
SANS_REG = [
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
]
SANS_BOLD = [
    "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
]
MONO_BOLD = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf",
    "/usr/share/fonts/truetype/liberation/LiberationMono-Bold.ttf",
]


def draw_grid(draw):
    step = 48
    for x in range(0, WIDTH, step):
        draw.line([(x, 0), (x, HEIGHT)], fill=GRID_LINE, width=1)
    for y in range(0, HEIGHT, step):
        draw.line([(0, y), (WIDTH, y)], fill=GRID_LINE, width=1)


def make_circular_avatar(path, size):
    img = Image.open(path).convert("RGBA")
    img = ImageOps.fit(img, (size, size), centering=(0.5, 0.2))
    mask = Image.new("L", (size, size), 0)
    mask_draw = ImageDraw.Draw(mask)
    mask_draw.ellipse((0, 0, size - 1, size - 1), fill=255)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out


def generate_card(title, pillar, subtitle, url_text, out_path, tags=None):
    img = Image.new("RGB", (WIDTH, HEIGHT), NAVY_BG)
    draw = ImageDraw.Draw(img)

    # Subtle architectural grid
    draw_grid(draw)

    # Top and bottom gold hairline bars
    draw.rectangle([(0, 0), (WIDTH, 8)], fill=GOLD)
    draw.rectangle([(0, HEIGHT - 6), (WIDTH, HEIGHT)], fill=GOLD)

    # Eyebrow bar + pillar label
    f_eyebrow = load_font(SANS_BOLD, 18)
    draw.rectangle([(76, 68), (128, 72)], fill=GOLD)
    draw.text((144, 59), pillar.upper(), font=f_eyebrow, fill=GOLD)

    # Wrapped serif title
    title_size = 50 if len(title) <= 58 else 44
    f_title = load_font(SERIF_BOLD, title_size)
    wrap_chars = 38 if title_size == 50 else 44
    lines = textwrap.wrap(title, width=wrap_chars)[:3]
    y = 112
    for line in lines:
        draw.text((76, y), line, font=f_title, fill=WHITE)
        y += int(title_size * 1.22)

    # Subtitle / deck
    f_sub = load_font(SANS_REG, 22)
    wrapped_sub = textwrap.wrap(subtitle, width=84)
    if len(wrapped_sub) > 2:
        sub_lines = [wrapped_sub[0], wrapped_sub[1].rstrip(".,;:—- ") + "…"]
    else:
        sub_lines = wrapped_sub
    y += 14
    for line in sub_lines:
        draw.text((76, y), line, font=f_sub, fill=TEXT_MUTED)
        y += 32

    # Tag pills
    if tags:
        f_tag = load_font(SANS_BOLD, 16)
        px = 76
        py = min(max(y + 18, 395), 420)
        for tag in tags[:4]:
            bbox = draw.textbbox((0, 0), tag, font=f_tag)
            tw = bbox[2] - bbox[0]
            pw = tw + 28
            if px + pw > WIDTH - 76:
                break
            draw.rounded_rectangle(
                [(px, py), (px + pw, py + 34)],
                radius=6,
                fill=PILL_BG,
                outline=PILL_BORDER,
                width=1,
            )
            draw.text((px + 14, py + 8), tag, font=f_tag, fill=WHITE)
            px += pw + 12

    # Footer divider
    draw.line([(76, 488), (WIDTH - 76, 488)], fill=PILL_BORDER, width=1)

    # Author avatar + credentials on bottom left
    avatar_x = 76
    if os.path.exists(PROFILE_IMG):
        avatar_size = 72
        avatar = make_circular_avatar(PROFILE_IMG, avatar_size)
        draw.ellipse(
            [(avatar_x - 3, 513), (avatar_x + avatar_size + 3, 513 + avatar_size + 6)],
            outline=GOLD,
            width=2,
        )
        img.paste(avatar, (avatar_x, 516), avatar)
        text_x = avatar_x + avatar_size + 20
    else:
        text_x = avatar_x

    f_author = load_font(SERIF_BOLD, 26)
    f_affil = load_font(SANS_REG, 17)
    draw.text((text_x, 520), "Dr. Aamir Rashid", font=f_author, fill=WHITE)
    draw.text(
        (text_x, 554),
        "Associate Professor · UET Taxila · PhD INP Toulouse",
        font=f_affil,
        fill=TEXT_MUTED,
    )

    # URL on bottom right
    url_sz = 18 if len(url_text) <= 46 else (15 if len(url_text) <= 58 else 14)
    f_url = load_font(MONO_BOLD, url_sz)
    url_bbox = draw.textbbox((0, 0), url_text, font=f_url)
    url_w = url_bbox[2] - url_bbox[0]
    url_y = 540 if url_sz == 18 else 524
    draw.text((WIDTH - 76 - url_w, url_y), url_text, font=f_url, fill=GOLD)

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    img.save(out_path, format="PNG", optimize=True)


def main():
    if len(sys.argv) < 2:
        print("Usage: generate-og.py <spec.json>", file=sys.stderr)
        sys.exit(1)

    with open(sys.argv[1], "r", encoding="utf-8") as f:
        specs = json.load(f)

    for spec in specs:
        generate_card(
            title=spec["title"],
            pillar=spec["pillar"],
            subtitle=spec["subtitle"],
            url_text=spec["url"],
            out_path=spec["out"],
            tags=spec.get("tags", []),
        )
        print(f"Generated OG card: {os.path.relpath(spec['out'], ROOT)}")


if __name__ == "__main__":
    main()
