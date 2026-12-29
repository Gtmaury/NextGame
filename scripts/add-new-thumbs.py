from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
THUMBS_DIR = ROOT / "public" / "assets" / "thumbs"
SNAKE_SRC = Path(r"C:\Users\maugonzalez\.gemini\antigravity\brain\74d2fea0-cb68-432d-8abd-e6735b18ed4b\pixel_snake_icon_1798566750036.jpg")


def is_magenta(r, g, b):
    if r > 155 and g < 115 and b > 145 and (r - g) > 70 and (b - g) > 60:
        return True
    if r > 190 and g < 140 and b > 180:
        return True
    return False


def key_out_magenta(img: Image.Image) -> Image.Image:
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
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
            q.extend([(x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)])
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a > 0 and r > 185 and g < 85 and b > 180:
                px[x, y] = (0, 0, 0, 0)
    return rgba


def save_tiny(rgba: Image.Image, out_path: Path):
    bbox = rgba.getbbox()
    if bbox:
        rgba = rgba.crop(bbox)
    w, h = rgba.size
    if max(w, h) > 224:
        sc = 224 / max(w, h)
        rgba = rgba.resize((max(1, round(w * sc)), max(1, round(h * sc))), Image.Resampling.NEAREST)
    side = max(rgba.size)
    pad = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    pad.paste(rgba, ((side - rgba.width) // 2, (side - rgba.height) // 2))
    q = pad.quantize(colors=96, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    q.save(out_path, format="PNG", optimize=True)


def build_bricks_thumb():
    # Crisp 32x32 chunky pixel-art Brick Breaker sticker scaled nearest-neighbor to 224x224
    W, H = 32, 32
    img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    BLK = (18, 12, 22, 255)
    WHT = (255, 255, 255, 255)

    def brick(x, y, w, h, main, hi, lo):
        d.rectangle([x, y, x + w - 1, y + h - 1], fill=main, outline=BLK)
        d.line([(x + 1, y + 1), (x + w - 2, y + 1)], fill=hi)
        d.line([(x + 1, y + h - 2), (x + w - 2, y + h - 2)], fill=lo)
        d.point((x + 2, y + 2), fill=WHT)

    # Row 1: Coral, Gold, Teal
    brick(2, 3, 9, 5, (244, 63, 94, 255), (255, 130, 150, 255), (180, 26, 52, 255))
    brick(12, 3, 9, 5, (250, 204, 21, 255), (255, 240, 140, 255), (190, 136, 4, 255))
    brick(22, 3, 8, 5, (45, 212, 191, 255), (153, 246, 228, 255), (15, 118, 110, 255))
    # Row 2: Purple, Bursting sparks gap, Orange
    brick(2, 9, 9, 5, (167, 139, 250, 255), (216, 200, 255, 255), (109, 40, 217, 255))
    brick(22, 9, 8, 5, (251, 146, 60, 255), (255, 204, 150, 255), (194, 65, 12, 255))
    # Bursting pixel shards in center gap
    for sx, sy, col in [
        (13, 9, (250, 204, 21, 255)),
        (18, 9, (244, 63, 94, 255)),
        (12, 12, (255, 255, 255, 255)),
        (19, 13, (56, 189, 248, 255)),
        (15, 10, (255, 240, 140, 255)),
        (17, 12, (251, 146, 60, 255)),
    ]:
        d.rectangle([sx, sy, sx + 1, sy + 1], fill=col)

    # Motion trail dots behind ball
    d.rectangle([13, 21, 14, 22], fill=(56, 189, 248, 180))
    d.rectangle([15, 19, 16, 20], fill=(186, 230, 253, 220))
    # Glowing pixel ball
    d.rectangle([16, 15, 20, 19], fill=BLK)
    d.rectangle([17, 16, 19, 18], fill=(254, 240, 138, 255))
    d.point((17, 16), fill=WHT)

    # Chunky glowing cyan paddle
    d.rounded_rectangle([6, 25, 25, 29], radius=2, fill=(56, 189, 248, 255), outline=BLK)
    d.line([(8, 26), (23, 26)], fill=(186, 230, 253, 255))
    d.line([(8, 28), (23, 28)], fill=(2, 132, 199, 255))
    d.rectangle([8, 26, 10, 26], fill=WHT)

    scaled = img.resize((224, 224), Image.Resampling.NEAREST)
    save_tiny(scaled, THUMBS_DIR / "bricks.png")
    print(f"[thumb] bricks.png -> {(THUMBS_DIR / 'bricks.png').stat().st_size} B")


if SNAKE_SRC.exists():
    save_tiny(key_out_magenta(Image.open(SNAKE_SRC)), THUMBS_DIR / "snake.png")
    print(f"[thumb] snake.png -> {(THUMBS_DIR / 'snake.png').stat().st_size} B")

build_bricks_thumb()
