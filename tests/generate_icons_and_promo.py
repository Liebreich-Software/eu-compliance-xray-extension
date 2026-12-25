#!/usr/bin/env python3
"""Generate real antialiased PNG icons (16, 32, 48, 128) and 440x280 Small Promo Tile."""

from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path("/srv/remote-workspace/_work/gen79_forgotten_assets_100x")
EXT_ICONS = ROOT / "eu-compliance-xray-extension" / "icons"
STORE_ASSETS = ROOT / "store-assets"
EXT_ICONS.mkdir(parents=True, exist_ok=True)
STORE_ASSETS.mkdir(parents=True, exist_ok=True)


def render_icon(size: int) -> Image.Image:
    """Render Liebreich Optical Liquid-Glass L-Mark with prismatic cyan/cobalt accent."""
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    pad = max(2, int(s * 0.05))
    radius = int(s * 0.22)

    # Outer prismatic bevel ring
    draw.rounded_rectangle(
        [pad, pad, s - pad - 1, s - pad - 1],
        radius=radius,
        fill=(24, 73, 169, 255),
    )

    # Inner recessed smoky optical core
    inset = max(2, int(s * 0.10))
    draw.rounded_rectangle(
        [inset, inset, s - inset - 1, s - inset - 1],
        radius=max(2, int(radius * 0.78)),
        fill=(17, 19, 21, 255),
        outline=(59, 130, 246, 220),
        width=max(1, int(s * 0.025)),
    )

    # Crisp Liebreich "L" mark (matches official /assets/logo.svg geometry)
    x0 = int(s * 0.30)
    y0 = int(s * 0.26)
    bar_w = max(2, int(s * 0.13))
    x1 = int(s * 0.71)
    y1 = int(s * 0.74)
    draw.rectangle([x0, y0, x0 + bar_w, y1], fill=(249, 248, 246, 255))
    draw.rectangle([x0, y1 - bar_w, x1, y1], fill=(249, 248, 246, 255))

    # Signature Cobalt-Cyan X-Ray Square Accent (top-right)
    sq = max(2, int(s * 0.16))
    sq_x = int(s * 0.56)
    sq_y = int(s * 0.26)
    draw.rounded_rectangle(
        [sq_x, sq_y, sq_x + sq, sq_y + sq],
        radius=max(1, int(sq * 0.22)),
        fill=(47, 212, 255, 255),
    )

    return img.resize((size, size), Image.Resampling.LANCZOS)


def render_small_promo() -> Image.Image:
    """Render 440x280 Chrome Web Store / Edge Add-ons Small Promo Tile."""
    w, h = 440, 280
    img = Image.new("RGBA", (w, h), (11, 13, 18, 255))
    draw = ImageDraw.Draw(img)

    # Subtle diagonal ambient gradient backdrop
    for y in range(h):
        t = y / max(1, h - 1)
        r = int(13 + 12 * t)
        g = int(17 + 16 * t)
        b = int(28 + 30 * t)
        draw.line([(0, y), (w, y)], fill=(r, g, b, 255))

    # Optical glass card
    draw.rounded_rectangle(
        [18, 18, w - 18, h - 18],
        radius=20,
        fill=(24, 28, 37, 235),
        outline=(59, 130, 246, 180),
        width=2,
    )

    # Embed 64px icon
    icon = render_icon(64)
    img.paste(icon, (36, 36), icon)

    try:
        font_lg = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 21)
        font_md = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", 14)
        font_sm = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 12)
    except OSError:
        font_lg = ImageFont.load_default()
        font_md = font_lg
        font_sm = font_lg

    draw.text((114, 40), "Liebreich X-Ray", fill=(248, 250, 252, 255), font=font_lg)
    draw.text((114, 68), "EU Compliance & E-Rechnung 2027", fill=(124, 179, 255, 255), font=font_md)

    pills = [
        ("BFSG / WCAG 2.2", (24, 73, 169, 255)),
        ("DMARC / NIS2", (6, 118, 71, 255)),
        ("XRechnung 3.0", (181, 71, 8, 255)),
    ]
    px = 36
    py = 124
    for label, color in pills:
        bbox = draw.textbbox((0, 0), label, font=font_sm)
        pw = (bbox[2] - bbox[0]) + 18
        draw.rounded_rectangle([px, py, px + pw, py + 28], radius=14, fill=color)
        draw.text((px + 9, py + 7), label, fill=(255, 255, 255, 255), font=font_sm)
        px += pw + 8

    draw.text((36, 174), "1-Click Live DOM, Contrast & Impressum Audit", fill=(203, 210, 220, 255), font=font_sm)
    draw.text((36, 196), "100% Local Zero-Egress XRechnung / ZUGFeRD", fill=(203, 210, 220, 255), font=font_sm)
    draw.text((36, 228), "liebreichsoftware.com", fill=(47, 212, 255, 255), font=font_md)

    return img.convert("RGB")


def main() -> None:
    for size in (16, 32, 48, 128):
        icon = render_icon(size)
        out = EXT_ICONS / f"icon-{size}.png"
        icon.save(out, format="PNG")
        print(f"Wrote {out} ({icon.size[0]}x{icon.size[1]})")

    promo = render_small_promo()
    promo_out = STORE_ASSETS / "promo-small-440x280.png"
    promo.save(promo_out, format="PNG")
    print(f"Wrote {promo_out} ({promo.size[0]}x{promo.size[1]})")


if __name__ == "__main__":
    main()
