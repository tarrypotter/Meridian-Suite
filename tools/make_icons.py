#!/usr/bin/env python3
"""Meridian Suite PWA 아이콘 생성기.

어두운 잉크 바탕 위에 지구본 둘레(헤어라인 링)와 자오선(액센트 세로선),
그리고 기준선(가로 지름선)을 그린다. 1024px로 그린 뒤 4x 다운샘플한다.

  python3 tools/make_icons.py
"""
import os
from PIL import Image, ImageDraw

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S = 1024
INK = (12, 14, 17, 255)       # #0C0E11
PAPER = (242, 241, 238, 255)  # #F2F1EE
DIM = (107, 113, 120, 255)    # #6B7178
ACCENT = (255, 122, 69, 255)  # #FF7A45


def draw_mark(img, stroke_scale=1.0):
    d = ImageDraw.Draw(img)
    cx = cy = S // 2
    r = 284
    ring_w = int(46 * stroke_scale)

    # 기준선(가로 지름) — 링보다 먼저 그어 링 안쪽에만 보이게
    d.line([(cx - r, cy), (cx + r, cy)], fill=DIM, width=int(26 * stroke_scale))
    # 자오선(세로) — 액센트
    d.line([(cx, cy - r - 36), (cx, cy + r + 36)], fill=ACCENT, width=ring_w)
    # 둘레 링
    bbox = [cx - r, cy - r, cx + r, cy + r]
    d.ellipse(bbox, outline=PAPER, width=ring_w)
    # 둔각 끝을 둥글게 다듬기
    cap = ring_w // 2
    for y in (cy - r - 36, cy + r + 36):
        d.ellipse([cx - cap, y - cap, cx + cap, y + cap], fill=ACCENT)


def rounded_mask(radius):
    m = Image.new("L", (S, S), 0)
    ImageDraw.Draw(m).rounded_rectangle([0, 0, S - 1, S - 1], radius=radius, fill=255)
    return m


def make(full_bleed=False, radius=228, scale=1.0):
    # 슈퍼샘플링(2x) 후 축소
    ss = 2
    big = Image.new("RGBA", (S * ss, S * ss), (0, 0, 0, 0))
    d = ImageDraw.Draw(big)
    if full_bleed:
        d.rectangle([0, 0, S * ss, S * ss], fill=INK)
    else:
        d.rounded_rectangle([0, 0, S * ss, S * ss], radius=radius * ss, fill=INK)
    mark = Image.new("RGBA", (S * ss, S * ss), (0, 0, 0, 0))
    # draw_mark는 S 좌표 기준이므로 임시 이미지에 그린 뒤 확대 합성
    tmp = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    draw_mark(tmp, scale)
    mark = tmp.resize((S * ss, S * ss), Image.LANCZOS)
    big.alpha_composite(mark)
    out = big.resize((S, S), Image.LANCZOS)
    return out


def save(img, name, size, opaque_bg=None):
    im = img.resize((size, size), Image.LANCZOS)
    path = os.path.join(ROOT, name)
    im.save(path, "PNG", optimize=True)
    print("wrote", name, im.size, os.path.getsize(path), "bytes")


def main():
    any_icon = make(full_bleed=False, radius=228, scale=1.0)
    # maskable: 안전 영역(80%) 안에 마크가 들어오도록 전체 배경 + 마크 축소
    maskable = Image.new("RGBA", (S, S), INK)
    small = make(full_bleed=True, radius=0, scale=0.82)
    maskable.alpha_composite(small)
    # apple-touch-icon: 불투명 전체 배경(iOS가 둥글게 잘라 줌)
    apple = Image.new("RGBA", (S, S), INK)
    apple_mark = make(full_bleed=False, radius=0, scale=0.92)
    apple.alpha_composite(apple_mark)
    fav = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    fav_d = ImageDraw.Draw(fav)
    fav_d.rounded_rectangle([0, 0, S - 1, S - 1], radius=260, fill=INK)
    fav_mark = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    draw_mark(fav_mark, 1.55)
    fav.alpha_composite(fav_mark)

    save(any_icon, "icon-192.png", 192)
    save(any_icon, "icon-512.png", 512)
    save(maskable, "icon-maskable-512.png", 512)
    save(apple, "apple-touch-icon.png", 180)
    save(fav, "favicon-32.png", 32)


if __name__ == "__main__":
    main()
