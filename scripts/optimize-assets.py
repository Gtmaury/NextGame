import os
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
THUMBS_DIR = ROOT / "public" / "assets" / "thumbs"
SPRITES_DIR = ROOT / "public" / "assets" / "sprites"
ART_DIR = Path(r"C:\Users\maugonzalez\.gemini\antigravity\brain\74d2fea0-cb68-432d-8abd-e6735b18ed4b")

THUMBS_DIR.mkdir(parents=True, exist_ok=True)
SPRITES_DIR.mkdir(parents=True, exist_ok=True)


def is_magenta(r, g, b):
    # Catch pure #FF00FF plus JPEG compression halos around magenta
    if r > 155 and g < 115 and b > 145 and (r - g) > 70 and (b - g) > 60:
        return True
    if r > 190 and g < 140 and b > 180:
        return True
    return False


def key_out_magenta(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    # Flood-fill from borders so internal pink/purple colors stay safe!
    visited = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        q.append((x, 0))
        q.append((x, h - 1))
    for y in range(h):
        q.append((0, y))
        q.append((w - 1, y))

    while q:
        x, y = q.popleft()
        if x < 0 or x >= w or y < 0 or y >= h or visited[y][x]:
            continue
        visited[y][x] = True
        r, g, b, a = px[x, y]
        if a == 0 or is_magenta(r, g, b):
            px[x, y] = (0, 0, 0, 0)
            q.append((x + 1, y))
            q.append((x - 1, y))
            q.append((x, y + 1))
            q.append((x, y - 1))

    # Second pass: remove small enclosed magenta pockets (e.g. between wheels/pipes/wings)
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and r > 185 and g < 85 and b > 180:
                px[x, y] = (0, 0, 0, 0)

    # Edge despill: kill faint pink fringe on border pixels touching transparency
    to_clear = []
    for y in range(1, h - 1):
        for x in range(1, w - 1):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            adj_trans = (
                px[x - 1, y][3] == 0
                or px[x + 1, y][3] == 0
                or px[x, y - 1][3] == 0
                or px[x, y + 1][3] == 0
            )
            if adj_trans and r > 120 and b > 120 and g < 110 and (r + b) > 2.6 * (g + 25):
                to_clear.append((x, y))
    for x, y in to_clear:
        px[x, y] = (0, 0, 0, 0)

    return rgba


def trim_and_resize(rgba: Image.Image, max_dim: int, keep_square=False) -> Image.Image:
    bbox = rgba.getbbox()
    if bbox:
        rgba = rgba.crop(bbox)
    w, h = rgba.size
    if max(w, h) > max_dim:
        scale = max_dim / max(w, h)
        nw = max(1, round(w * scale))
        nh = max(1, round(h * scale))
        rgba = rgba.resize((nw, nh), Image.Resampling.NEAREST)
    if keep_square:
        side = max(rgba.size)
        pad = Image.new("RGBA", (side, side), (0, 0, 0, 0))
        pad.paste(rgba, ((side - rgba.width) // 2, (side - rgba.height) // 2))
        rgba = pad
    return rgba


def save_tiny_png(img: Image.Image, out_path: Path, colors: int = 96):
    # Quantize with alpha safely using Pillow FASTOCTREE for ultra-tiny pixel art PNGs
    q = img.quantize(colors=colors, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    q.save(out_path, format="PNG", optimize=True)


def extract_region(rgba: Image.Image, box_frac) -> Image.Image:
    w, h = rgba.size
    l = int(w * box_frac[0])
    t = int(h * box_frac[1])
    r = int(w * box_frac[2])
    b = int(h * box_frac[3])
    return rgba.crop((l, t, r, b))


def build_slice_tomato():
    # Crisp 20x20 chunky retro smiling tomato matching exact thick-black-outline sticker style
    art = [
        "........###.........",
        ".......#ggg#........",
        "......#gGggG#.#.....",
        "....###gGgg#gGg#....",
        "...#ggg#gggGg##.....",
        "..#RRRR#gGggg#RR#...",
        ".#RWWWRR####RRRrr#..",
        ".#RWWRRRRRRRRRRRr#..",
        "#RRWRRRRRRRRRRRRrr#.",
        "#RRRR##RRRRR##RRrr#.",
        "#RRRR##RRRRR##RRrr#.",
        "#RRRRRRRRRRRRRRRrr#.",
        "#RRRRRR#RRR#RRRRrr#.",
        "#RRRRRRR###RRRRRrr#.",
        ".#RRRRRRRRRRRRRrr#..",
        ".#RRRRRRRRRRRRrrr#..",
        "..#RRrrrrrrrrrrr#...",
        "...##rrrrrrrrr##....",
        ".....#########......",
        "....................",
    ]
    pal = {
        ".": (0, 0, 0, 0),
        "#": (18, 12, 20, 255),
        "R": (244, 52, 74, 255),
        "r": (190, 24, 50, 255),
        "W": (255, 224, 228, 255),
        "G": (104, 224, 72, 255),
        "g": (46, 168, 48, 255),
    }
    w, h = len(art[0]), len(art)
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    px = img.load()
    for y, row in enumerate(art):
        for x, ch in enumerate(row):
            px[x, y] = pal[ch]
    img = img.resize((w * 4, h * 4), Image.Resampling.NEAREST)
    save_tiny_png(trim_and_resize(img, 84), SPRITES_DIR / "slice-fruit.png", colors=32)


def make_icons():
    for size, name in [(192, "icon-192.png"), (512, "icon-512.png")]:
        img = Image.new("RGBA", (size, size), (12, 11, 10, 255))
        draw = ImageDraw.Draw(img)
        pad = size // 10
        draw.rounded_rectangle(
            [pad, pad, size - pad, size - pad],
            radius=size // 4,
            fill=(245, 158, 11, 255),
        )
        # Subtle inner border highlight
        draw.rounded_rectangle(
            [pad + 4, pad + 4, size - pad - 4, size - pad - 4],
            radius=size // 4 - 4,
            outline=(255, 232, 163, 255),
            width=max(2, size // 64),
        )
        # Play triangle + retro vertical dash
        x0 = int(size * 0.38)
        x1 = int(size * 0.72)
        y0 = int(size * 0.30)
        y1 = int(size * 0.70)
        ym = size // 2
        draw.polygon([(x0, y0), (x1, ym), (x0, y1)], fill=(24, 16, 4, 255))
        dx0 = int(size * 0.27)
        dx1 = int(size * 0.33)
        draw.rounded_rectangle(
            [dx0, int(size * 0.36), dx1, int(size * 0.64)],
            radius=max(2, size // 48),
            fill=(68, 42, 6, 255),
        )
        img.save(ROOT / "public" / name, format="PNG", optimize=True)


def main():
    before = 0
    after = 0

    # Replace 3 weak thumbs with newly generated high-res pixel art
    new_thumbs = {
        "flap.png": ART_DIR / "flap_1798565899945.jpg",
        "swipe.png": ART_DIR / "swipe_v2_1798565938059.jpg",
        "hold.png": ART_DIR / "hold_1798565915719.jpg",
    }
    for name, src in new_thumbs.items():
        if src.exists():
            rgba = key_out_magenta(Image.open(src))
            out = trim_and_resize(rgba, 224, keep_square=True)
            save_tiny_png(out, THUMBS_DIR / name, colors=96)
            print(f"[new thumb] {name}: {out.size} -> {(THUMBS_DIR / name).stat().st_size} B")

    # Optimize all existing thumbs (in place)
    for p in sorted(THUMBS_DIR.glob("*.png")):
        if p.name in new_thumbs:
            after += p.stat().st_size
            continue
        before += p.stat().st_size
        rgba = key_out_magenta(Image.open(p))
        out = trim_and_resize(rgba, 224, keep_square=True)
        save_tiny_png(out, p, colors=96)
        sz = p.stat().st_size
        after += sz
        print(f"[thumb] {p.name}: {out.size} -> {sz} B")

    # Optimize all existing sprites (in place)
    for p in sorted(SPRITES_DIR.glob("*.png")):
        before += p.stat().st_size
        rgba = key_out_magenta(Image.open(p))
        max_dim = 128 if p.name == "jump-ground.png" else 96
        out = trim_and_resize(rgba, max_dim, keep_square=False)
        save_tiny_png(out, p, colors=64)
        sz = p.stat().st_size
        after += sz
        print(f"[sprite] {p.name}: {out.size} -> {sz} B")

    # Add newly generated hazard sprites
    new_sprites = {
        "catch-bomb.png": ART_DIR / "catch_bomb_1798565916565.jpg",
        "tapdot-skull.png": ART_DIR / "tapdot_skull_1798565916015.jpg",
    }
    for name, src in new_sprites.items():
        if src.exists():
            rgba = key_out_magenta(Image.open(src))
            out = trim_and_resize(rgba, 96, keep_square=False)
            save_tiny_png(out, SPRITES_DIR / name, colors=64)
            sz = (SPRITES_DIR / name).stat().st_size
            after += sz
            print(f"[new sprite] {name}: {out.size} -> {sz} B")

    # Extract crisp flap-bird from flap artwork (middle region away from pipes!)
    flap_src = ART_DIR / "flap_1798565899945.jpg"
    if flap_src.exists():
        rgba = key_out_magenta(Image.open(flap_src))
        bird = extract_region(rgba, (0.28, 0.34, 0.72, 0.66))
        out = trim_and_resize(bird, 96, keep_square=False)
        save_tiny_png(out, SPRITES_DIR / "flap-bird.png", colors=64)
        sz = (SPRITES_DIR / "flap-bird.png").stat().st_size
        after += sz
        print(f"[extracted] flap-bird.png: {out.size} -> {sz} B")

    # Extract crisp swipe-car & swipe-barrier from swipe_v2 artwork
    swipe_src = ART_DIR / "swipe_v2_1798565938059.jpg"
    if swipe_src.exists():
        rgba = key_out_magenta(Image.open(swipe_src))
        # Car sits cleanly between x=0.30..0.70
        car = extract_region(rgba, (0.30, 0.16, 0.70, 0.78))
        out_car = trim_and_resize(car, 96, keep_square=False)
        save_tiny_png(out_car, SPRITES_DIR / "swipe-car.png", colors=64)
        sz = (SPRITES_DIR / "swipe-car.png").stat().st_size
        after += sz
        print(f"[extracted] swipe-car.png: {out_car.size} -> {sz} B")

        # Left angry cone sits cleanly at x=0.05..0.30, y=0.32..0.64
        cone = extract_region(rgba, (0.05, 0.32, 0.30, 0.64))
        out_cone = trim_and_resize(cone, 80, keep_square=False)
        save_tiny_png(out_cone, SPRITES_DIR / "swipe-barrier.png", colors=64)
        sz = (SPRITES_DIR / "swipe-barrier.png").stat().st_size
        after += sz
        print(f"[extracted] swipe-barrier.png: {out_cone.size} -> {sz} B")

    build_slice_tomato()
    after += (SPRITES_DIR / "slice-fruit.png").stat().st_size
    make_icons()
    print(f"\nDONE! Total optimized: {before / 1024:.1f} KB -> {after / 1024:.1f} KB")


if __name__ == "__main__":
    main()
