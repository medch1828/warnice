"""Procedural placeholder illustrations drawn with Pillow.

These stand in for AI-generated stills so the full pipeline runs offline.
Each scene's `placeholder` block in scenes.json lists element tags:

    "person:sam:shocked"   -> character Sam with the "shocked" pose
    "compressor:small"     -> element with a variant
    "pallets_fresh@0.3"    -> optional "@x" to move the element horizontally (0..1)

All geometry is expressed as fractions of the canvas so 9:16 and 16:9 both work.
"""

from __future__ import annotations

import math
from dataclasses import dataclass

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from config import find_font

RGB = tuple[int, int, int]

SKY: dict[str, tuple[RGB, RGB]] = {
    "day": ((214, 232, 242), (140, 178, 201)),
    "night": ((8, 16, 38), (26, 44, 82)),
    "morning": ((250, 219, 168), (196, 160, 116)),
    "brand": ((8, 28, 61), (14, 112, 120)),
}
FLOOR: dict[str, RGB] = {
    "day": (120, 136, 146),
    "night": (22, 30, 48),
    "morning": (138, 120, 98),
    "brand": (8, 28, 61),
}


@dataclass(frozen=True)
class Look:
    skin: RGB
    hair: RGB
    vest: RGB
    shirt: RGB
    trousers: RGB
    beard: bool = False
    ponytail: bool = False


CHARACTERS: dict[str, Look] = {
    "sam": Look(skin=(150, 104, 74), hair=(70, 66, 64), vest=(31, 45, 92), shirt=(150, 156, 164),
                trousers=(44, 46, 56), beard=True),
    "lina": Look(skin=(214, 170, 128), hair=(22, 20, 24), vest=(14, 128, 128), shirt=(245, 245, 245),
                 trousers=(40, 42, 50), ponytail=True),
    "tech": Look(skin=(196, 144, 106), hair=(60, 40, 30), vest=(240, 120, 30), shirt=(240, 120, 30),
                 trousers=(240, 120, 30)),
    "client": Look(skin=(222, 180, 150), hair=(90, 60, 40), vest=(50, 50, 62), shirt=(230, 230, 236),
                   trousers=(50, 50, 62)),
}


def _font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    path = find_font()
    if path:
        return ImageFont.truetype(path, size)
    return ImageFont.load_default(size=size)


class Canvas:
    """Thin wrapper around ImageDraw with fractional coordinates."""

    def __init__(self, size: tuple[int, int], time: str) -> None:
        self.W, self.H = size
        self.time = time if time in SKY else "day"
        self.img = Image.new("RGB", size)
        self.d = ImageDraw.Draw(self.img)
        self.ground = 0.80 * self.H if self.H > self.W else 0.84 * self.H
        # Base unit for character size: a fraction of height, clamped by width.
        self.ph = min(0.42 * self.H, 0.62 * self.W)

    def x(self, f: float) -> float:
        return f * self.W

    def y(self, f: float) -> float:
        return f * self.H

    # ------------------------------------------------------------- background
    def background(self) -> None:
        top, bottom = SKY[self.time]
        grad = Image.linear_gradient("L").resize((self.W, self.H))
        self.img.paste(Image.composite(Image.new("RGB", (self.W, self.H), bottom),
                                       Image.new("RGB", (self.W, self.H), top), grad))
        self.d = ImageDraw.Draw(self.img)
        if self.time != "brand":
            self.d.rectangle([0, self.ground, self.W, self.H], fill=FLOOR[self.time])
            # Floor reflection stripes.
            for i in range(6):
                yy = self.ground + (self.H - self.ground) * (i / 6) ** 1.6
                self.d.line([0, yy, self.W, yy], fill=_shade(FLOOR[self.time], 1.12), width=2)
        if self.time == "night":
            self.d.ellipse([self.x(0.80), self.y(0.05), self.x(0.80) + 0.08 * self.W,
                            self.y(0.05) + 0.08 * self.W], fill=(235, 238, 220))
            for i in range(25):
                sx = (i * 0.137) % 1.0
                sy = ((i * 0.071) % 0.25)
                self.d.ellipse([self.x(sx), self.y(sy), self.x(sx) + 3, self.y(sy) + 3], fill=(200, 210, 240))

    # ------------------------------------------------------------- elements
    def element(self, tag: str) -> None:
        pos = None
        if "@" in tag:
            tag, p = tag.split("@", 1)
            pos = float(p)
        parts = tag.split(":")
        kind, variant = parts[0], parts[1:] if len(parts) > 1 else []
        fn = getattr(self, f"_el_{kind}", None)
        if fn is None:
            raise ValueError(f"Unknown placeholder element: {kind!r}")
        fn(variant, pos)

    def _el_warehouse(self, v: list[str], pos: float | None) -> None:
        cx = self.x(pos if pos is not None else 0.5)
        w = 0.78 * self.W if self.H > self.W else 0.46 * self.W
        top = self.ground - 0.62 * self.H if self.H > self.W else self.ground - 0.72 * self.H
        steel = (176, 190, 200) if self.time != "night" else (70, 86, 110)
        # Wall + door frame.
        self.d.rectangle([cx - w / 2 - 30, top - 30, cx + w / 2 + 30, self.ground], fill=_shade(steel, 0.8))
        self.d.rectangle([cx - w / 2, top, cx + w / 2, self.ground], fill=steel)
        if "open" in v:
            # Open door: dark interior with warm haze, door panel swung right.
            self.d.rectangle([cx - w / 2 + 20, top + 20, cx + w / 2 - 20, self.ground], fill=(58, 52, 40))
            haze = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
            hd = ImageDraw.Draw(haze)
            for i in range(5):
                r = w * (0.25 + 0.08 * i)
                hd.ellipse([cx - r, top + 0.3 * (self.ground - top) - r / 3, cx + r,
                            top + 0.3 * (self.ground - top) + r / 3], fill=(240, 210, 160, 28))
            self._overlay(haze.filter(ImageFilter.GaussianBlur(30)))
            self.d.polygon([(cx + w / 2, top), (cx + w / 2 + 0.16 * w, top + 40),
                            (cx + w / 2 + 0.16 * w, self.ground - 10), (cx + w / 2, self.ground)],
                           fill=_shade(steel, 1.1), outline=_shade(steel, 0.6))
        else:
            # Plastic strip curtain.
            strips = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
            sd = ImageDraw.Draw(strips)
            n = 12
            for i in range(n):
                x0 = cx - w / 2 + 20 + i * (w - 40) / n
                sd.rectangle([x0 + 3, top + 20, x0 + (w - 40) / n - 3, self.ground],
                             fill=(200, 230, 255, 70), outline=(230, 245, 255, 120))
            self._overlay(strips)
            # Frost sign.
            self.d.rounded_rectangle([cx - 0.12 * w, top - 0.09 * w, cx + 0.12 * w, top - 0.02 * w],
                                     radius=10, fill=(20, 110, 160))
            f = _font(int(0.04 * w))
            self.d.text((cx, top - 0.055 * w), "-18°C", font=f, fill="white", anchor="mm")
        # Ceiling lights.
        for i in range(3):
            lx = cx - w / 3 + i * w / 3
            self.d.rounded_rectangle([lx - 0.1 * w, top - 0.2 * w, lx + 0.1 * w, top - 0.18 * w],
                                     radius=6, fill=(255, 255, 235) if self.time != "night" else (120, 150, 200))

    def _pallet(self, x0: float, w: float, fresh: bool, tilt: float = 0.0) -> None:
        g = self.ground
        base_h = 0.035 * self.ph * 2
        self.d.rectangle([x0, g - base_h, x0 + w, g], fill=(150, 110, 64), outline=(100, 70, 40), width=3)
        box_h = 0.16 * self.ph
        cols = [(110, 170, 90), (238, 238, 232), (230, 150, 60)] if fresh else [(120, 108, 60), (150, 130, 90), (96, 90, 50)]
        for row in range(3):
            for c in range(2):
                bx = x0 + 6 + c * (w - 12) / 2 + (tilt * row * 18 if not fresh else 0)
                by = g - base_h - (row + 1) * box_h
                self.d.rectangle([bx, by, bx + (w - 12) / 2 - 4, by + box_h - 4],
                                 fill=cols[(row + c) % 3], outline=_shade(cols[(row + c) % 3], 0.7), width=3)
                if fresh:
                    self.d.line([bx, by + 4, bx + (w - 12) / 2 - 4, by + 4], fill=(235, 248, 255), width=5)
        if not fresh:
            # Puddle + flies.
            self.d.ellipse([x0 - 0.2 * w, g - 8, x0 + 1.2 * w, g + 22], fill=(96, 120, 120))
            for i in range(4):
                fx = x0 + w * (0.2 + 0.2 * i)
                fy = g - base_h - 3.4 * box_h - 20 * (i % 2)
                self.d.ellipse([fx, fy, fx + 8, fy + 8], fill=(20, 20, 20))

    def _el_pallets_fresh(self, v: list[str], pos: float | None) -> None:
        self._pallets(True, pos)

    def _el_pallets_spoiled(self, v: list[str], pos: float | None) -> None:
        self._pallets(False, pos)

    def _pallets(self, fresh: bool, pos: float | None) -> None:
        w = 0.24 * self.ph * 1.4
        xs = [0.06, 0.74] if pos is None else [pos]
        for f in xs:
            self._pallet(self.x(f), w, fresh, tilt=0.0 if fresh else 0.6)

    def _el_compressor(self, v: list[str], pos: float | None) -> None:
        small = "small" in v
        s = (0.28 if small else 0.62) * min(self.W, self.H)
        cx = self.x(pos if pos is not None else (0.82 if small else 0.42))
        cy = self.y(0.36 if small else 0.45)
        body = (150, 160, 170) if self.time != "night" else (96, 110, 130)
        self.d.rounded_rectangle([cx - s / 2, cy - s / 2.6, cx + s / 2, cy + s / 2.6], radius=int(s * 0.05),
                                 fill=body, outline=_shade(body, 0.6), width=4)
        r = s * 0.26
        fx = cx - s * 0.12
        self.d.ellipse([fx - r, cy - r, fx + r, cy + r], fill=(40, 46, 56), outline=(20, 22, 28), width=5)
        for k in range(4):
            a = math.radians(20 + k * 90)
            self.d.polygon([(fx, cy), (fx + r * 0.9 * math.cos(a), cy + r * 0.9 * math.sin(a)),
                            (fx + r * 0.9 * math.cos(a + 0.6), cy + r * 0.9 * math.sin(a + 0.6))],
                           fill=(140, 150, 160))
        for k in range(5):
            vy = cy - s * 0.25 + k * s * 0.1
            self.d.line([cx + s * 0.22, vy, cx + s * 0.44, vy], fill=_shade(body, 0.6), width=5)
        if not small:
            # Vibration marks.
            for side in (-1, 1):
                for k in range(3):
                    ox = cx + side * (s / 2 + 18 + k * 18)
                    self.d.arc([ox - 14, cy - 40 - k * 12, ox + 14, cy + 40 + k * 12],
                               start=-60 if side > 0 else 120, end=60 if side > 0 else 240,
                               fill=(255, 180, 60), width=5)

    def _el_thermometer(self, v: list[str], pos: float | None) -> None:
        cx = self.x(pos if pos is not None else 0.80)
        top, bot = self.y(0.22), self.y(0.66)
        w = 0.06 * min(self.W, self.H)
        self.d.rounded_rectangle([cx - w, top - w * 0.6, cx + w, bot + w * 1.4], radius=int(w * 0.6),
                                 fill=(235, 240, 245), outline=(120, 130, 140), width=4)
        self.d.rounded_rectangle([cx - w * 0.25, top, cx + w * 0.25, bot], radius=int(w * 0.25), fill=(210, 215, 220))
        level = 0.55 if "rising" in v else 0.25
        self.d.rectangle([cx - w * 0.2, bot - (bot - top) * level, cx + w * 0.2, bot], fill=(220, 40, 40))
        self.d.ellipse([cx - w * 0.55, bot - w * 0.1, cx + w * 0.55, bot + w], fill=(220, 40, 40))
        # Safe band.
        self.d.rectangle([cx + w * 0.3, bot - (bot - top) * 0.35, cx + w * 0.45, bot - (bot - top) * 0.15],
                         fill=(60, 180, 120))
        if "rising" in v:
            f = _font(int(w * 0.9))
            self.d.text((cx - w * 1.6, top + (bot - top) * 0.4), "+2°", font=f, fill=(255, 90, 80), anchor="mm")
            ax = cx - w * 1.6
            self.d.polygon([(ax, top + (bot - top) * 0.12), (ax - w * 0.5, top + (bot - top) * 0.25),
                            (ax + w * 0.5, top + (bot - top) * 0.25)], fill=(255, 90, 80))

    def _el_sensor(self, v: list[str], pos: float | None) -> None:
        cx = self.x(pos if pos is not None else 0.84)
        cy = self.y(0.30)
        r = 0.05 * min(self.W, self.H)
        glow = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
        ImageDraw.Draw(glow).ellipse([cx - r * 2.5, cy - r * 2.5, cx + r * 2.5, cy + r * 2.5], fill=(0, 220, 200, 90))
        self._overlay(glow.filter(ImageFilter.GaussianBlur(int(r))))
        self.d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(246, 248, 250), outline=(180, 190, 200), width=3)
        self.d.ellipse([cx - r * 0.2, cy - r * 0.2, cx + r * 0.2, cy + r * 0.2], fill=(0, 220, 200))

    def _el_bed(self, v: list[str], pos: float | None) -> None:
        cx = self.x(pos if pos is not None else 0.42)
        w = 0.8 * self.W if self.H > self.W else 0.5 * self.W
        top = self.ground - 0.18 * self.H if self.H > self.W else self.ground - 0.3 * self.H
        self.d.rectangle([cx - w / 2, top - 0.1 * self.H, cx - w / 2 + 30, self.ground], fill=(70, 56, 46))
        self.d.rounded_rectangle([cx - w / 2, top, cx + w / 2, self.ground - 20], radius=20, fill=(60, 72, 110))
        # Window with moonlight.
        wx, wy = self.x(0.70), self.y(0.12)
        ww = 0.22 * min(self.W, self.H)
        self.d.rectangle([wx, wy, wx + ww, wy + ww * 1.2], fill=(30, 50, 90), outline=(90, 100, 130), width=6)
        self.d.line([wx + ww / 2, wy, wx + ww / 2, wy + ww * 1.2], fill=(90, 100, 130), width=6)

    def _el_alarm(self, v: list[str], pos: float | None) -> None:
        cx = self.x(pos if pos is not None else 0.20)
        cy = self.y(0.18)
        s = 0.14 * min(self.W, self.H)
        self.d.rounded_rectangle([cx - s, cy - s * 0.7, cx + s, cy + s * 0.7], radius=10, fill=(200, 188, 160),
                                 outline=(120, 110, 90), width=4)
        self.d.ellipse([cx - s * 0.45, cy - s * 0.45, cx + s * 0.45, cy + s * 0.45], fill=(140, 140, 140))
        self.d.ellipse([cx + s * 0.6, cy - s * 0.55, cx + s * 0.8, cy - s * 0.35], fill=(70, 70, 70))  # dead LED
        f = _font(int(s * 0.5))
        self.d.text((cx + s * 1.5, cy - s * 0.3), "z z z", font=f, fill=(170, 180, 210), anchor="lm")

    def _el_phone(self, v: list[str], pos: float | None) -> None:
        alert = "alert" in v
        cx = self.x(pos if pos is not None else 0.5)
        pw = 0.34 * min(self.W, self.H)
        ph = pw * 1.95
        cy = self.y(0.50) if alert else self.ground - ph * 0.5 - 20
        if alert:
            glow = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
            ImageDraw.Draw(glow).ellipse([cx - pw * 1.6, cy - ph, cx + pw * 1.6, cy + ph], fill=(255, 120, 90, 110))
            self._overlay(glow.filter(ImageFilter.GaussianBlur(int(pw * 0.4))))
        self.d.rounded_rectangle([cx - pw / 2, cy - ph / 2, cx + pw / 2, cy + ph / 2], radius=int(pw * 0.14),
                                 fill=(18, 18, 22), outline=(80, 80, 90), width=5)
        sx0, sy0, sx1, sy1 = cx - pw / 2 + 12, cy - ph / 2 + 24, cx + pw / 2 - 12, cy + ph / 2 - 24
        self.d.rounded_rectangle([sx0, sy0, sx1, sy1], radius=int(pw * 0.1),
                                 fill=(30, 40, 70) if alert else (40, 140, 90))
        f = _font(int(pw * 0.09))
        fs = _font(int(pw * 0.075))
        if alert:
            self.d.text(((sx0 + sx1) / 2, sy0 + pw * 0.18), "2:00", font=_font(int(pw * 0.22)), fill="white", anchor="mm")
            card = [sx0 + 10, sy0 + pw * 0.45, sx1 - 10, sy0 + pw * 0.95]
            self.d.rounded_rectangle(card, radius=16, fill=(250, 250, 252))
            self.d.ellipse([card[0] + 12, card[1] + 14, card[0] + 12 + pw * 0.1, card[1] + 14 + pw * 0.1],
                           fill=(230, 50, 50))
            self.d.text((card[0] + 24 + pw * 0.1, card[1] + 18), "ALERT", font=fs, fill=(230, 50, 50))
            self.d.text((card[0] + 14, card[1] + pw * 0.2), "Spoilage risk", font=f, fill=(20, 20, 30))
            self.d.text((card[0] + 14, card[1] + pw * 0.32), "Room 3", font=f, fill=(20, 20, 30))
        else:
            # Incoming call: avatar + ring arcs.
            self.d.ellipse([cx - pw * 0.15, sy0 + pw * 0.3, cx + pw * 0.15, sy0 + pw * 0.6], fill=(220, 230, 240))
            self.d.text((cx, sy0 + pw * 0.75), "Client", font=f, fill="white", anchor="mm")
            self.d.ellipse([cx - pw * 0.3 - 30, sy1 - 90, cx - pw * 0.3 + 30, sy1 - 30], fill=(230, 60, 60))
            self.d.ellipse([cx + pw * 0.3 - 30, sy1 - 90, cx + pw * 0.3 + 30, sy1 - 30], fill=(60, 200, 90))
            for k in range(3):
                r = pw * (0.65 + 0.15 * k)
                self.d.arc([cx - r, cy - r * 1.4, cx + r, cy + r * 1.4], start=-40, end=40, fill=(255, 210, 70), width=6)
                self.d.arc([cx - r, cy - r * 1.4, cx + r, cy + r * 1.4], start=140, end=220, fill=(255, 210, 70), width=6)

    def _el_clock_2am(self, v: list[str], pos: float | None) -> None:
        cx = self.x(pos if pos is not None else 0.18)
        cy = self.y(0.80) if self.H > self.W else self.y(0.70)
        s = 0.12 * min(self.W, self.H)
        self.d.rectangle([cx - s * 1.4, cy, cx + s * 1.4, self.H], fill=(52, 40, 34))  # nightstand
        self.d.rounded_rectangle([cx - s, cy - s * 0.8, cx + s, cy], radius=10, fill=(15, 15, 18))
        self.d.text((cx, cy - s * 0.4), "2:00", font=_font(int(s * 0.6)), fill=(255, 60, 60), anchor="mm")

    def _el_clients(self, v: list[str], pos: float | None) -> None:
        for i, f in enumerate((0.2, 0.5, 0.8)):
            self._person(CHARACTERS["client"], self.x(f), 0.85, "angry", tie=True, hair_alt=i)

    def _el_technician(self, v: list[str], pos: float | None) -> None:
        cx = self.x(pos if pos is not None else 0.70)
        self._person(CHARACTERS["tech"], cx, 0.9, "wrench")

    def _el_person(self, v: list[str], pos: float | None) -> None:
        name = v[0] if v else "sam"
        pose = v[1] if len(v) > 1 else "proud"
        look = CHARACTERS[name]
        cx = self.x(pos if pos is not None else 0.5)
        if pose == "asleep":
            self._lying(look, cx, awake=False)
        elif pose == "waking":
            self._lying(look, cx, awake=True)
        else:
            self._person(look, cx, 1.0, pose)

    def _el_mascot(self, v: list[str], pos: float | None) -> None:
        cx = self.x(pos if pos is not None else 0.5)
        s = 0.34 * min(self.W, self.H)
        cy = self.y(0.62) if self.H > self.W else self.y(0.6)
        # Glow.
        glow = Image.new("RGBA", self.img.size, (0, 0, 0, 0))
        ImageDraw.Draw(glow).ellipse([cx - s * 1.3, cy - s * 1.3, cx + s * 1.3, cy + s * 1.3], fill=(140, 220, 255, 90))
        self._overlay(glow.filter(ImageFilter.GaussianBlur(int(s * 0.3))))
        # Legs.
        for side in (-1, 1):
            self.d.rounded_rectangle([cx + side * s * 0.3 - s * 0.08, cy + s * 0.5, cx + side * s * 0.3 + s * 0.08,
                                      cy + s * 0.85], radius=10, fill=(170, 215, 240))
            self.d.ellipse([cx + side * s * 0.3 - s * 0.14, cy + s * 0.78, cx + side * s * 0.3 + s * 0.14,
                            cy + s * 0.92], fill="white")
        self.d.rounded_rectangle([cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2 + 10], radius=int(s * 0.18),
                                 fill=(186, 228, 250), outline=(120, 190, 230), width=6)
        self.d.polygon([(cx - s * 0.38, cy - s * 0.38), (cx - s * 0.1, cy - s * 0.38), (cx - s * 0.38, cy - s * 0.1)],
                       fill=(235, 250, 255))
        for side in (-1, 1):
            ex = cx + side * s * 0.16
            self.d.ellipse([ex - s * 0.07, cy - s * 0.12, ex + s * 0.07, cy + s * 0.04], fill=(20, 24, 34))
            self.d.ellipse([ex - s * 0.03, cy - s * 0.1, ex, cy - s * 0.07], fill="white")
        self.d.arc([cx - s * 0.2, cy - s * 0.05, cx + s * 0.2, cy + s * 0.25], start=10, end=170,
                   fill=(20, 24, 34), width=7)
        # Left arm resting, right arm thumbs-up.
        self.d.line([cx - s / 2, cy + s * 0.1, cx - s * 0.75, cy + s * 0.35], fill=(170, 215, 240), width=int(s * 0.07))
        self.d.ellipse([cx - s * 0.85, cy + s * 0.27, cx - s * 0.67, cy + s * 0.45], fill="white")
        self.d.line([cx + s / 2, cy + s * 0.05, cx + s * 0.75, cy - s * 0.2], fill=(170, 215, 240), width=int(s * 0.07))
        hx, hy = cx + s * 0.8, cy - s * 0.25
        self.d.rounded_rectangle([hx - s * 0.1, hy - s * 0.06, hx + s * 0.1, hy + s * 0.14], radius=12, fill="white",
                                 outline=(190, 200, 210), width=3)
        self.d.rounded_rectangle([hx - s * 0.04, hy - s * 0.24, hx + s * 0.05, hy], radius=10, fill="white",
                                 outline=(190, 200, 210), width=3)
        # Sparkles.
        for k in range(6):
            a = k * math.pi / 3 + 0.3
            sx, sy = cx + math.cos(a) * s * 1.1, cy + math.sin(a) * s * 1.0
            self._sparkle(sx, sy, s * 0.06)

    # ------------------------------------------------------------- characters
    def _person(self, look: Look, cx: float, scale: float, pose: str, tie: bool = False, hair_alt: int = 0) -> None:
        ph = self.ph * scale
        g = self.ground
        r = 0.11 * ph
        head_cy = g - ph + r
        neck = head_cy + r
        hip = g - 0.42 * ph
        bw = 0.36 * ph
        d = self.d
        # Legs + boots.
        for side in (-1, 1):
            lx = cx + side * bw * 0.22
            d.rounded_rectangle([lx - bw * 0.16, hip - 10, lx + bw * 0.16, g - 0.04 * ph], radius=8, fill=look.trousers)
            d.rounded_rectangle([lx - bw * 0.2, g - 0.06 * ph, lx + bw * 0.22, g], radius=8, fill=(30, 30, 34))
        # Torso: shirt then vest.
        d.rounded_rectangle([cx - bw / 2, neck, cx + bw / 2, hip + 10], radius=int(bw * 0.25), fill=look.shirt)
        d.rounded_rectangle([cx - bw / 2 + 4, neck + 4, cx + bw / 2 - 4, hip + 6], radius=int(bw * 0.22), fill=look.vest)
        if look.vest != look.shirt:
            d.polygon([(cx - bw * 0.12, neck), (cx + bw * 0.12, neck), (cx, neck + bw * 0.35)], fill=look.shirt)
            for k in range(4):  # quilting
                yy = neck + 0.1 * ph + k * 0.08 * ph
                d.line([cx - bw / 2 + 10, yy, cx - bw * 0.06, yy], fill=_shade(look.vest, 0.8), width=3)
                d.line([cx + bw * 0.06, yy, cx + bw / 2 - 10, yy], fill=_shade(look.vest, 0.8), width=3)
        if tie:
            d.polygon([(cx - 8, neck + 6), (cx + 8, neck + 6), (cx + 14, neck + 0.2 * ph), (cx, neck + 0.24 * ph),
                       (cx - 14, neck + 0.2 * ph)], fill=(150, 30, 40))
        arm_w = int(bw * 0.2)
        sh_l, sh_r = (cx - bw / 2 + arm_w / 2, neck + 0.05 * ph), (cx + bw / 2 - arm_w / 2, neck + 0.05 * ph)
        if pose in ("proud", "angry", "happy"):  # arms crossed
            d.rounded_rectangle([cx - bw * 0.55, neck + 0.16 * ph, cx + bw * 0.55, neck + 0.16 * ph + arm_w * 1.1],
                                radius=arm_w // 2, fill=_shade(look.vest, 1.15))
            for side in (-1, 1):
                hx = cx + side * bw * 0.42
                d.ellipse([hx - arm_w * 0.5, neck + 0.15 * ph, hx + arm_w * 0.5, neck + 0.15 * ph + arm_w],
                          fill=look.skin)
        elif pose == "shocked":  # hands on head
            for side, sh in ((-1, sh_l), (1, sh_r)):
                hand = (cx + side * r * 1.25, head_cy - r * 0.6)
                elbow = (cx + side * bw * 0.85, neck - 0.02 * ph)
                d.line([sh, elbow, hand], fill=_shade(look.vest, 1.15), width=arm_w, joint="curve")
                d.ellipse([hand[0] - arm_w * 0.6, hand[1] - arm_w * 0.6, hand[0] + arm_w * 0.6, hand[1] + arm_w * 0.6],
                          fill=look.skin)
        elif pose == "phone":
            d.line([sh_l, (cx - bw * 0.55, hip - 0.05 * ph)], fill=_shade(look.vest, 1.15), width=arm_w)
            hand = (cx + r * 1.05, head_cy + r * 0.1)
            d.line([sh_r, (cx + bw * 0.75, neck + 0.08 * ph), hand], fill=_shade(look.vest, 1.15), width=arm_w,
                   joint="curve")
            d.rounded_rectangle([hand[0] - 10, hand[1] - r * 0.7, hand[0] + 22, hand[1] + r * 0.4], radius=6,
                                fill=(20, 20, 24))
        elif pose == "wrench":
            # Left arm down, right arm raised towards the compressor holding a wrench.
            d.line([sh_l, (cx - bw * 0.55, hip - 0.05 * ph)], fill=_shade(look.vest, 0.9), width=arm_w)
            hand = (cx + bw * 1.0, neck - 0.04 * ph)
            d.line([sh_r, hand], fill=_shade(look.vest, 0.9), width=arm_w)
            d.line([hand, (hand[0] + 0.12 * ph, hand[1] - 0.08 * ph)], fill=(160, 170, 180), width=int(arm_w * 0.6))
            d.rectangle([cx - bw * 1.1, g - 0.14 * ph, cx - bw * 0.6, g], fill=(200, 40, 40))  # toolbox
        else:  # relaxed / despair
            for sh in (sh_l, sh_r):
                d.line([sh, (sh[0] + (sh[0] - cx) * 0.3, hip - 0.04 * ph)], fill=_shade(look.vest, 1.15), width=arm_w)
        # Head.
        if pose == "despair":
            head_cy += r * 0.35
        d.rectangle([cx - r * 0.35, head_cy + r * 0.6, cx + r * 0.35, neck + 6], fill=look.skin)
        d.ellipse([cx - r, head_cy - r, cx + r, head_cy + r], fill=look.skin)
        self._hair(look, cx, head_cy, r, hair_alt)
        self._face(look, cx, head_cy, r, pose)
        if pose == "despair":
            for side in (-1, 1):
                hx = cx + side * r * 0.45
                d.line([(cx + side * bw * 0.45, neck + 0.1 * ph), (hx, head_cy + r * 0.3)],
                       fill=_shade(look.vest, 1.15), width=arm_w)
                d.ellipse([hx - arm_w * 0.7, head_cy - r * 0.1, hx + arm_w * 0.7, head_cy + r * 0.6], fill=look.skin)

    def _hair(self, look: Look, cx: float, cy: float, r: float, alt: int = 0) -> None:
        d = self.d
        d.chord([cx - r * 1.02, cy - r * 1.05, cx + r * 1.02, cy + r * 0.6], start=180, end=360, fill=look.hair)
        if look.ponytail:
            d.ellipse([cx + r * 0.7, cy - r * 1.1, cx + r * 1.4, cy - r * 0.3], fill=look.hair)
            d.ellipse([cx + r * 1.0, cy - r * 0.6, cx + r * 1.6, cy + r * 0.6], fill=look.hair)
        if alt == 1:
            d.chord([cx - r * 1.05, cy - r * 1.1, cx + r * 0.3, cy + r * 0.2], start=180, end=320, fill=(40, 30, 26))

    def _face(self, look: Look, cx: float, cy: float, r: float, pose: str) -> None:
        d = self.d
        ink = (24, 22, 26)
        if look.beard:
            d.chord([cx - r * 0.95, cy - r * 0.3, cx + r * 0.95, cy + r * 1.02], start=0, end=180,
                    fill=_shade(look.hair, 1.25))
        ey = cy - r * 0.12
        for side in (-1, 1):
            ex = cx + side * r * 0.38
            if pose in ("asleep",):
                d.arc([ex - r * 0.16, ey - r * 0.1, ex + r * 0.16, ey + r * 0.14], start=0, end=180, fill=ink, width=4)
            elif pose == "shocked":
                d.ellipse([ex - r * 0.13, ey - r * 0.16, ex + r * 0.13, ey + r * 0.16], fill="white", outline=ink, width=3)
                d.ellipse([ex - r * 0.05, ey - r * 0.05, ex + r * 0.05, ey + r * 0.05], fill=ink)
            else:
                d.ellipse([ex - r * 0.08, ey - r * 0.1, ex + r * 0.08, ey + r * 0.1], fill=ink)
            if pose in ("angry", "despair"):
                d.line([ex - side * r * 0.2, ey - r * 0.3, ex + side * r * 0.15, ey - r * 0.18], fill=ink, width=5)
        my = cy + r * 0.45
        if pose in ("proud", "happy", "phone", "wrench", "waking"):
            d.arc([cx - r * 0.35, my - r * 0.3, cx + r * 0.35, my + r * 0.15], start=20, end=160, fill=ink, width=5)
        elif pose == "shocked":
            d.ellipse([cx - r * 0.16, my - r * 0.18, cx + r * 0.16, my + r * 0.22], fill=(80, 20, 30))
        elif pose in ("angry", "despair"):
            d.arc([cx - r * 0.3, my, cx + r * 0.3, my + r * 0.35], start=200, end=340, fill=ink, width=5)
        else:
            d.line([cx - r * 0.2, my, cx + r * 0.2, my], fill=ink, width=4)

    def _lying(self, look: Look, cx: float, awake: bool) -> None:
        """Character in bed (needs the `bed` element drawn first)."""
        d = self.d
        top = self.ground - 0.18 * self.H if self.H > self.W else self.ground - 0.3 * self.H
        w = 0.8 * self.W if self.H > self.W else 0.5 * self.W
        r = 0.11 * self.ph
        px = cx - w / 2 + r * 2.2
        if awake:
            # Propped up on one elbow.
            hy = top - r * 1.6
            d.rounded_rectangle([px - r * 1.2, hy + r * 0.8, px + r * 1.4, top + r], radius=int(r * 0.5), fill=look.vest)
            d.line([px + r * 1.2, hy + r * 1.6, px + r * 2.6, top + r * 0.2], fill=look.shirt, width=int(r * 0.5))
            d.ellipse([px - r, hy - r, px + r, hy + r], fill=look.skin)
            self._hair(look, px, hy, r)
            self._face(look, px, hy, r, "shocked")
        else:
            hy = top - r * 0.2
            d.ellipse([px - r * 1.6, top - r * 0.6, px + r * 1.6, top + r * 0.6], fill=(235, 235, 245))  # pillow
            d.ellipse([px - r, hy - r, px + r, hy + r], fill=look.skin)
            self._hair(look, px, hy, r)
            self._face(look, px, hy, r, "asleep")
            f = _font(int(r * 0.8))
            d.text((px + r * 1.4, hy - r * 2.2), "Z z", font=f, fill=(200, 210, 240))
        # Blanket.
        d.rounded_rectangle([px + r * 0.9, top + r * 0.2, cx + w / 2 - 10, self.ground - 30], radius=30,
                            fill=_shade(look.vest, 1.3))

    # ------------------------------------------------------------- helpers
    def _sparkle(self, x: float, y: float, s: float) -> None:
        self.d.polygon([(x, y - s), (x + s * 0.25, y - s * 0.25), (x + s, y), (x + s * 0.25, y + s * 0.25),
                        (x, y + s), (x - s * 0.25, y + s * 0.25), (x - s, y), (x - s * 0.25, y - s * 0.25)],
                       fill=(230, 248, 255))

    def _overlay(self, layer: Image.Image) -> None:
        self.img = Image.alpha_composite(self.img.convert("RGBA"), layer).convert("RGB")
        self.d = ImageDraw.Draw(self.img)


def _shade(c: RGB, f: float) -> RGB:
    return tuple(max(0, min(255, int(v * f))) for v in c)  # type: ignore[return-value]


def draw_placeholder(spec: dict, size: tuple[int, int]) -> Image.Image:
    """Render a placeholder still from a scene's `placeholder` block."""
    cv = Canvas(size, spec.get("time", "day"))
    cv.background()
    for tag in spec.get("elements", []):
        cv.element(tag)
    if cv.time == "night":  # cool night grade
        tint = Image.new("RGB", size, (20, 40, 90))
        cv.img = Image.blend(cv.img, tint, 0.18)
    return cv.img
