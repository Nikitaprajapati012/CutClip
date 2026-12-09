"""Free, open-source AI Prompt-to-Video engine (MoviePy + OpenCV + Pillow + edge-tts + optional Diffusers)."""

from __future__ import annotations

import asyncio
import concurrent.futures
import math
import os
import re
import shutil
import subprocess
import tempfile
import wave
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

import cv2  # type: ignore
import numpy as np
from moviepy import AudioFileClip, VideoClip  # type: ignore
from PIL import Image, ImageDraw, ImageFont

from .director import NICHE_KEYWORDS
from .media_pipeline import probe_video, run_cmd
from .models import CaptionWord, ContentCategory


NICHE_PALETTES: Dict[str, Tuple[Tuple[int, int, int], Tuple[int, int, int], Tuple[int, int, int]]] = {
    ContentCategory.COOKING_FOOD.value: ((26, 14, 10), (249, 115, 22), (250, 204, 21)),
    ContentCategory.GRWM_GURWM.value: ((36, 12, 48), (236, 72, 153), (244, 114, 182)),
    ContentCategory.TRAVEL.value: ((6, 36, 58), (13, 148, 136), (56, 189, 248)),
    ContentCategory.DANCING.value: ((18, 6, 46), (168, 85, 247), (244, 63, 94)),
    ContentCategory.CORPORATE_EXPLAINER.value: ((8, 20, 46), (37, 99, 235), (34, 211, 238)),
    ContentCategory.FASHION.value: ((24, 12, 36), (192, 132, 252), (251, 113, 133)),
    ContentCategory.DAILY_ROUTINE.value: ((28, 22, 16), (245, 158, 11), (56, 189, 248)),
}
DEFAULT_PALETTE = ((10, 18, 40), (6, 182, 212), (139, 92, 246))

NICHE_AUDIO_CHORDS: Dict[str, Tuple[float, float, float]] = {
    ContentCategory.COOKING_FOOD.value: (261.63, 329.63, 392.00),
    ContentCategory.GRWM_GURWM.value: (293.66, 369.99, 440.00),
    ContentCategory.TRAVEL.value: (246.94, 311.13, 392.00),
    ContentCategory.DANCING.value: (220.00, 261.63, 329.63),
    ContentCategory.CORPORATE_EXPLAINER.value: (261.63, 311.13, 392.00),
    ContentCategory.FASHION.value: (277.18, 349.23, 415.30),
}

NICHE_EDGE_VOICES: Dict[str, str] = {
    ContentCategory.COOKING_FOOD.value: "en-US-AriaNeural",
    ContentCategory.GRWM_GURWM.value: "en-US-JennyNeural",
    ContentCategory.TRAVEL.value: "en-GB-SoniaNeural",
    ContentCategory.DANCING.value: "en-US-AnaNeural",
    ContentCategory.CORPORATE_EXPLAINER.value: "en-US-GuyNeural",
    ContentCategory.FASHION.value: "en-GB-LibbyNeural",
    ContentCategory.DAILY_ROUTINE.value: "en-US-AndrewNeural",
}


def _load_font(size: int) -> ImageFont.ImageFont | ImageFont.FreeTypeFont:
    candidates = [
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/System/Library/Fonts/SFNSRounded.ttf",
        "/System/Library/Fonts/SFNS.ttf",
        "/System/Library/Fonts/HelveticaNeue.ttc",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size=size)
            except Exception:
                continue
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def detect_niche_from_prompt(prompt: str, requested: ContentCategory) -> str:
    if requested != ContentCategory.AUTO_DETECT:
        return requested.value
    lower = prompt.lower()
    best_cat = ContentCategory.MINI_VLOG.value
    best_hits = 0
    for cat, kws in NICHE_KEYWORDS.items():
        hits = sum(1 for kw in kws if kw in lower)
        if hits > best_hits:
            best_hits = hits
            best_cat = cat
    return best_cat


def _extract_prompt_themes(prompt: str) -> Set[str]:
    lower = prompt.lower()
    keywords = {
        "coffee", "pasta", "cook", "sunset", "sunrise", "bali", "beach",
        "ocean", "gym", "workout", "music", "dance", "ai", "code", "night", "rain",
    }
    return {kw for kw in keywords if kw in lower}


def build_prompt_scenes_and_words(
    prompt: str,
    niche: str,
    duration_sec: float,
) -> Tuple[List[dict], List[CaptionWord]]:
    clean_prompt = re.sub(r"\s+", " ", prompt).strip()
    clauses = [c.strip(" ,.;:") for c in re.split(r"[.!?\n]+|,\s+", clean_prompt) if c.strip()]
    if not clauses:
        clauses = ["Here is your AI generated story"]

    hook_line = clauses[0][:72]
    body_line = (
        clauses[1][:88]
        if len(clauses) > 1
        else f"3D animated character scene for {niche.replace('_', ' ')}"
    )
    payoff_line = clauses[2][:82] if len(clauses) > 2 else "Save this workflow and follow for more"

    scene_specs = [
        ("HOOK", hook_line, 0.0, round(duration_sec * 0.30, 2)),
        ("STORY", body_line, round(duration_sec * 0.30, 2), round(duration_sec * 0.72, 2)),
        ("PAYOFF", payoff_line, round(duration_sec * 0.72, 2), round(duration_sec, 2)),
    ]

    words: List[CaptionWord] = []
    word_idx = 1
    for _, line, s_start, s_end in scene_specs:
        tokens = [t for t in line.split() if t]
        if not tokens:
            continue
        span = max(0.3, s_end - s_start)
        step = span / len(tokens)
        for i, tok in enumerate(tokens):
            w_start = round(s_start + i * step, 3)
            w_end = round(s_start + (i + 1) * step - 0.02, 3)
            words.append(
                CaptionWord(
                    word_id=f"w_{word_idx:04d}",
                    text=tok,
                    start_sec=w_start,
                    end_sec=max(w_start + 0.08, w_end),
                    emphasis=len(tok.strip(".,!?")) >= 6,
                    color_hex="#FFE600" if len(tok.strip(".,!?")) >= 6 else "#FFFFFF",
                )
            )
            word_idx += 1

    scenes = [
        {"index": i + 1, "badge": badge, "text": text, "start": st, "end": en}
        for i, (badge, text, st, en) in enumerate(scene_specs)
    ]
    return scenes, words


def _ease_out_cubic(x: float) -> float:
    clamped = max(0.0, min(1.0, x))
    return 1.0 - pow(1.0 - clamped, 3)


def _clamp_rgb(col: Tuple[int, int, int], factor: float) -> Tuple[int, int, int]:
    return (
        max(0, min(255, int(col[0] * factor))),
        max(0, min(255, int(col[1] * factor))),
        max(0, min(255, int(col[2] * factor))),
    )


def _draw_3d_sphere(
    draw: ImageDraw.ImageDraw,
    cx: int,
    cy: int,
    r: int,
    base_rgb: Tuple[int, int, int],
    alpha: int = 255,
) -> None:
    """Draw a 3D-shaded sphere using multi-layer radial highlight & rim falloff."""
    dark_rim = _clamp_rgb(base_rgb, 0.58)
    mid = base_rgb
    hi = (
        min(255, int(base_rgb[0] + (255 - base_rgb[0]) * 0.45)),
        min(255, int(base_rgb[1] + (255 - base_rgb[1]) * 0.45)),
        min(255, int(base_rgb[2] + (255 - base_rgb[2]) * 0.45)),
    )
    draw.ellipse((cx - r + 5, cy - r + 8, cx + r + 5, cy + r + 8), fill=(2, 6, 23, int(alpha * 0.35)))
    draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(*dark_rim, alpha))
    lx, ly = cx - int(r * 0.12), cy - int(r * 0.12)
    lr = int(r * 0.86)
    draw.ellipse((lx - lr, ly - lr, lx + lr, ly + lr), fill=(*mid, alpha))
    hx, hy = cx - int(r * 0.28), cy - int(r * 0.28)
    hr = max(4, int(r * 0.44))
    draw.ellipse((hx - hr, hy - hr, hx + hr, hy + hr), fill=(*hi, int(alpha * 0.72)))
    sr = max(2, int(r * 0.16))
    draw.ellipse((hx - sr, hy - sr, hx + sr, hy + sr), fill=(255, 255, 255, int(alpha * 0.88)))


def _draw_3d_torso(
    draw: ImageDraw.ImageDraw,
    x0: int,
    y0: int,
    x1: int,
    y1: int,
    radius: int,
    color_rgb: Tuple[int, int, int],
) -> None:
    """Draw a beveled 3D character torso capsule with top specular rim."""
    shadow_col = _clamp_rgb(color_rgb, 0.55)
    hi_col = (
        min(255, color_rgb[0] + 55),
        min(255, color_rgb[1] + 55),
        min(255, color_rgb[2] + 55),
    )
    draw.rounded_rectangle((x0 + 6, y0 + 8, x1 + 6, y1 + 8), radius=radius, fill=(2, 6, 23, 95))
    draw.rounded_rectangle((x0, y0, x1, y1), radius=radius, fill=(*shadow_col, 255))
    draw.rounded_rectangle((x0 + 3, y0 + 2, x1 - 5, y1 - 6), radius=max(4, radius - 3), fill=(*color_rgb, 255))
    draw.rounded_rectangle((x0 + 8, y0 + 5, x0 + (x1 - x0) // 2, y0 + 18), radius=6, fill=(*hi_col, 175))


def _draw_3d_face(
    draw: ImageDraw.ImageDraw,
    cx: int,
    cy: int,
    r: int,
    t: float,
    skin: Tuple[int, int, int] = (255, 210, 172),
    wink: bool = False,
    sunglasses: bool = False,
    speech_amp: Optional[float] = None,
) -> None:
    """Render an expressive 3D character head with eyes, rosy cheeks & lip-synced mouth."""
    _draw_3d_sphere(draw, cx, cy, r, skin)
    ch_r = max(5, int(r * 0.18))
    ch_y = cy + int(r * 0.16)
    draw.ellipse((cx - int(r * 0.55) - ch_r, ch_y - ch_r // 2, cx - int(r * 0.55) + ch_r, ch_y + ch_r // 2), fill=(244, 114, 182, 115))
    draw.ellipse((cx + int(r * 0.55) - ch_r, ch_y - ch_r // 2, cx + int(r * 0.55) + ch_r, ch_y + ch_r // 2), fill=(244, 114, 182, 115))

    blink = (t % 3.4) < 0.14
    eye_y = cy - int(r * 0.10)
    eye_dx = int(r * 0.34)
    er = max(5, int(r * 0.13))

    if sunglasses:
        gw = int(r * 0.44)
        gh = int(r * 0.30)
        draw.rounded_rectangle((cx - eye_dx - gw // 2, eye_y - gh // 2, cx - eye_dx + gw // 2, eye_y + gh // 2), radius=7, fill=(15, 23, 42, 255), outline=(56, 189, 248, 255), width=2)
        draw.rounded_rectangle((cx + eye_dx - gw // 2, eye_y - gh // 2, cx + eye_dx + gw // 2, eye_y + gh // 2), radius=7, fill=(15, 23, 42, 255), outline=(56, 189, 248, 255), width=2)
        draw.line((cx - eye_dx + gw // 2, eye_y, cx + eye_dx - gw // 2, eye_y), fill=(56, 189, 248, 255), width=3)
    else:
        for side in (-1, 1):
            ex = cx + side * eye_dx
            if blink or (wink and side == 1):
                draw.line((ex - er, eye_y, ex + er, eye_y), fill=(15, 23, 42, 255), width=4)
            else:
                draw.ellipse((ex - er, eye_y - er, ex + er, eye_y + er), fill=(255, 255, 255, 255))
                pr = max(3, int(er * 0.65))
                draw.ellipse((ex - pr, eye_y - pr, ex + pr, eye_y + pr), fill=(15, 23, 42, 255))
                draw.ellipse((ex - pr + 1, eye_y - pr + 1, ex - pr + 5, eye_y - pr + 5), fill=(255, 255, 255, 255))

    talk = max(0.0, min(1.0, speech_amp)) if speech_amp is not None else abs(math.sin(t * 7.5))
    mw = int(r * 0.32)
    mh = int(r * (0.09 + 0.19 * talk))
    my = cy + int(r * 0.32)
    if talk > 0.25:
        draw.chord((cx - mw, my - mh, cx + mw, my + mh), start=0, end=180, fill=(140, 25, 45, 245), outline=(180, 45, 65, 255), width=2)
    else:
        draw.arc((cx - mw, my - mh, cx + mw, my + mh), start=0, end=180, fill=(160, 35, 55, 255), width=4)


def _draw_3d_environment_bg(
    draw: ImageDraw.ImageDraw,
    w: int,
    h: int,
    t: float,
    niche: str,
    themes: Set[str],
    accent_a: Tuple[int, int, int],
    accent_b: Tuple[int, int, int],
) -> None:
    """Draw a rich, depth-layered 3D stage background tailored to niche & prompt themes."""
    floor_y = int(h * 0.56)
    floor_end = int(h * 0.65)

    for bi in range(8):
        bx = int((w * (0.12 + 0.11 * bi) + 18 * math.sin(t * 0.9 + bi)) % w)
        by = int((floor_y * (0.18 + ((bi * 0.23) % 0.65)) - t * (16 + bi * 3)) % max(40, floor_y - 20))
        br = 6 + (bi % 3) * 5
        draw.ellipse((bx - br, by - br, bx + br, by + br), fill=(*accent_b, 55))

    if niche == ContentCategory.COOKING_FOOD.value:
        for tx in range(0, w, 56):
            draw.line((tx, 0, tx, floor_y), fill=(255, 200, 150, 28), width=1)
        for ty in range(0, floor_y, 38):
            draw.line((0, ty, w, ty), fill=(255, 200, 150, 28), width=1)
        draw.polygon([(w // 2, 0), (int(w * 0.12), floor_y), (int(w * 0.88), floor_y)], fill=(251, 191, 36, 38))
        draw.rectangle((0, floor_y, w, floor_end), fill=(78, 52, 34, 240), outline=(251, 191, 36, 130), width=2)

    elif niche == ContentCategory.GRWM_GURWM.value:
        mx0, my0, mx1, my1 = int(w * 0.16), int(h * 0.10), int(w * 0.84), floor_y + 10
        draw.rounded_rectangle((mx0, my0, mx1, my1), radius=140, fill=(58, 24, 78, 130), outline=(244, 114, 182, 220), width=5)
        for bi in range(10):
            ang = math.pi * (bi / 9.0)
            bx = int(w * 0.5 - (mx1 - mx0) * 0.44 * math.cos(ang))
            by = int(my0 + 145 - 120 * math.sin(ang))
            pulse = int(175 + 80 * abs(math.sin(t * 4 + bi)))
            draw.ellipse((bx - 6, by - 6, bx + 6, by + 6), fill=(255, 250, 210, pulse))
        draw.rectangle((0, floor_y, w, floor_end), fill=(70, 32, 82, 235))

    elif niche == ContentCategory.TRAVEL.value:
        sun_cx, sun_cy = int(w * 0.76), int(h * 0.16 + 8 * math.sin(t * 1.2))
        _draw_3d_sphere(draw, sun_cx, sun_cy, 42, (251, 191, 36), alpha=240)
        draw.polygon([(0, floor_y), (int(w * 0.25), int(h * 0.28)), (int(w * 0.56), floor_y)], fill=(15, 76, 117, 195))
        draw.polygon([(int(w * 0.35), floor_y), (int(w * 0.68), int(h * 0.24)), (w, floor_y)], fill=(17, 94, 135, 210))
        px = int(((t * 130) % (w + 140)) - 70)
        py = int(h * 0.13 + 8 * math.sin(t * 2.5))
        draw.polygon([(px - 22, py), (px + 24, py), (px - 6, py - 12)], fill=(255, 255, 255, 240))
        draw.rectangle((0, floor_y - 12, w, floor_end), fill=(13, 148, 136, 220))
        for wi in range(0, w + 40, 48):
            wy = floor_y - 16 + int(8 * math.sin(t * 4.0 + wi * 0.05))
            draw.ellipse((wi - 28, wy, wi + 34, wy + 34), fill=(56, 189, 248, 175))

    elif niche == ContentCategory.DANCING.value:
        beat = math.sin(t * 6.0)
        draw.polygon([(w // 4, 0), (w // 2 + int(80 * beat), floor_y), (w // 2 + int(170 * beat), floor_y)], fill=(168, 85, 247, 65))
        draw.polygon([(3 * w // 4, 0), (w // 2 - int(170 * beat), floor_y), (w // 2 - int(80 * beat), floor_y)], fill=(244, 63, 94, 65))
        draw.rectangle((0, floor_y, w, floor_end), fill=(24, 16, 48, 240))
        for sx in (36, w - 76):
            draw.rounded_rectangle((sx, floor_y - 125, sx + 40, floor_y), radius=8, fill=(30, 41, 59, 240), outline=accent_b, width=2)
            _draw_3d_sphere(draw, sx + 20, floor_y - 45, 13 + int(3 * abs(beat)), accent_a)

    elif niche == ContentCategory.CORPORATE_EXPLAINER.value:
        draw.rectangle((int(w * 0.12), int(h * 0.11), int(w * 0.88), floor_y - 8), fill=(15, 23, 42, 165), outline=(56, 189, 248, 130), width=2)
        draw.rectangle((0, floor_y, w, floor_end), fill=(15, 30, 62, 235))

    else:
        draw.rounded_rectangle((int(w * 0.10), int(h * 0.12), int(w * 0.90), floor_y - 8), radius=24, fill=(15, 23, 42, 120), outline=(*accent_b, 140), width=2)
        draw.line((int(w * 0.14), int(h * 0.16), int(w * 0.86), int(h * 0.16)), fill=(*accent_a, 210), width=5)
        draw.rectangle((0, floor_y, w, floor_end), fill=(20, 28, 52, 235))

    if "coffee" in themes:
        kx, ky = int(w * 0.82), floor_y - 24
        draw.rounded_rectangle((kx - 16, ky - 22, kx + 16, ky + 12), radius=6, fill=(248, 250, 252, 245))
        draw.ellipse((kx - 14, ky - 26, kx + 14, ky - 18), fill=(120, 53, 15, 255))
    if "rain" in themes:
        for ri in range(14):
            rx = int((ri * 61 + t * 90) % w)
            ry = int((t * 320 + ri * 45) % floor_y)
            draw.line((rx, ry, rx - 5, ry + 14), fill=(125, 211, 252, 160), width=2)


def _draw_3d_character(
    draw: ImageDraw.ImageDraw,
    w: int,
    h: int,
    t: float,
    niche: str,
    accent_a: Tuple[int, int, int],
    accent_b: Tuple[int, int, int],
    speech_amp: Optional[float] = None,
) -> None:
    """Render an expressive 3D-shaded character performing niche-specific animated actions."""
    cx = w // 2
    floor_y = int(h * 0.56)
    stage_y = int(h * 0.34)
    bob = int(8 * math.sin(t * 3.8))
    r_head = max(40, int(min(w, h) * 0.082))

    draw.ellipse((cx - 88, floor_y - 12, cx + 88, floor_y + 14), fill=(2, 6, 23, 140))

    if niche == ContentCategory.COOKING_FOOD.value:
        hx, hy = cx - int(w * 0.07), stage_y + bob
        _draw_3d_sphere(draw, hx - 20, hy - int(r_head * 1.48), int(r_head * 0.65), (248, 250, 252))
        _draw_3d_sphere(draw, hx + 20, hy - int(r_head * 1.48), int(r_head * 0.65), (248, 250, 252))
        _draw_3d_sphere(draw, hx, hy - int(r_head * 1.62), int(r_head * 0.78), (255, 255, 255))
        draw.rounded_rectangle((hx - int(r_head * 0.92), hy - int(r_head * 1.25), hx + int(r_head * 0.92), hy - int(r_head * 0.76)), radius=10, fill=(241, 245, 249, 255))

        _draw_3d_torso(draw, hx - int(r_head * 1.15), hy + r_head - 6, hx + int(r_head * 1.15), floor_y + 2, 22, (249, 115, 22))
        _draw_3d_face(draw, hx, hy, r_head, t, speech_amp=speech_amp)
        draw.arc((hx - 24, hy + 4, hx, hy + 20), start=180, end=360, fill=(68, 42, 28, 255), width=5)
        draw.arc((hx, hy + 4, hx + 24, hy + 20), start=180, end=360, fill=(68, 42, 28, 255), width=5)

        pan_x = cx + int(w * 0.16)
        pan_y = stage_y + int(r_head * 1.08) + int(11 * math.sin(t * 5.2))
        draw.line((hx + r_head - 4, hy + r_head + 16, pan_x - 32, pan_y + 10), fill=(255, 210, 172, 255), width=14)
        _draw_3d_sphere(draw, pan_x - 34, pan_y + 10, 12, (255, 210, 172))
        draw.line((pan_x - 68, pan_y + 10, pan_x - 10, pan_y + 10), fill=(51, 65, 85, 255), width=10)
        draw.chord((pan_x - 42, pan_y - 12, pan_x + 74, pan_y + 38), start=0, end=180, fill=(30, 41, 59, 255), outline=(203, 213, 225, 255), width=3)
        for i in range(4):
            arc_p = abs(math.sin(t * 4.5 + i * 0.7))
            px = pan_x - 6 + i * 20
            py = pan_y - 14 - int(arc_p * 54)
            _draw_3d_sphere(draw, px, py, 9, (250, 204, 21))

    elif niche == ContentCategory.GRWM_GURWM.value:
        hx, hy = cx, stage_y + bob // 2
        _draw_3d_sphere(draw, hx, hy - 4, r_head + 16, (91, 33, 182))
        _draw_3d_torso(draw, hx - int(r_head * 0.98), hy + r_head - 4, hx + int(r_head * 0.98), floor_y + 2, 22, (236, 72, 153))
        _draw_3d_face(draw, hx, hy, r_head, t, wink=(int(t * 2) % 4 == 1), speech_amp=speech_amp)
        bx = hx + r_head + 30 + int(10 * math.sin(t * 4.8))
        by = hy + 16 + int(12 * math.cos(t * 4.8))
        draw.line((bx - 22, by + 36, bx + 6, by - 10), fill=(250, 204, 21, 255), width=7)
        _draw_3d_sphere(draw, bx + 10, by - 14, 12, (244, 114, 182))

    elif niche == ContentCategory.TRAVEL.value:
        hx, hy = cx, stage_y + bob
        _draw_3d_torso(draw, hx - int(r_head * 1.15), hy + r_head - 4, hx + int(r_head * 1.15), floor_y + 2, 22, (14, 165, 233))
        _draw_3d_face(draw, hx, hy, r_head, t, sunglasses=True, speech_amp=speech_amp)
        draw.rounded_rectangle((hx - int(r_head * 1.25), hy - int(r_head * 1.18), hx + int(r_head * 1.25), hy - int(r_head * 0.72)), radius=14, fill=(245, 158, 11, 255))
        _draw_3d_sphere(draw, hx, hy - int(r_head * 1.15), int(r_head * 0.65), (251, 191, 36))

    elif niche == ContentCategory.DANCING.value:
        beat = math.sin(t * 6.4)
        lean = int(16 * beat)
        hx, hy = cx + lean // 2, stage_y - 10 + abs(int(12 * beat))
        _draw_3d_torso(draw, hx - 26, hy + r_head - 4, hx + 26, hy + int(r_head * 2.3), 16, (236, 72, 153))
        l_hy = hy + r_head + int(24 * beat)
        r_hy = hy + r_head - int(24 * beat)
        draw.line((hx - 22, hy + r_head + 10, hx - 74, l_hy - 14), fill=(255, 210, 172, 255), width=13)
        draw.line((hx + 22, hy + r_head + 10, hx + 74, r_hy - 14), fill=(255, 210, 172, 255), width=13)
        _draw_3d_sphere(draw, hx - 74, l_hy - 14, 11, (255, 210, 172))
        _draw_3d_sphere(draw, hx + 74, r_hy - 14, 11, (255, 210, 172))
        _draw_3d_face(draw, hx, hy, r_head, t, speech_amp=speech_amp)

    elif niche == ContentCategory.CORPORATE_EXPLAINER.value:
        hx, hy = cx - int(w * 0.14), stage_y + bob // 2
        _draw_3d_torso(draw, hx - int(r_head * 1.05), hy + r_head - 4, hx + int(r_head * 1.05), floor_y + 2, 20, (30, 58, 138))
        draw.polygon([(hx, hy + r_head), (hx - 10, hy + r_head + 44), (hx + 10, hy + r_head + 44)], fill=(34, 211, 238, 255))
        _draw_3d_face(draw, hx, hy, r_head, t, speech_amp=speech_amp)
        bx0, by0 = cx + int(w * 0.04), stage_y - 36
        draw.rounded_rectangle((bx0, by0, bx0 + int(w * 0.34), by0 + int(r_head * 2.55)), radius=18, fill=(15, 23, 42, 225), outline=(56, 189, 248, 220), width=2)
        for ci in range(4):
            bar_prog = min(1.0, max(0.25, ((t * 0.8 + ci * 0.18) % 1.4)))
            bh = int((28 + ci * 22) * bar_prog)
            cx_bar = bx0 + 26 + ci * 46
            cy_bot = by0 + int(r_head * 2.2)
            _draw_3d_torso(draw, cx_bar, cy_bot - bh, cx_bar + 28, cy_bot, 6, accent_b)

    else:
        hx, hy = cx - int(w * 0.05), stage_y + bob
        _draw_3d_torso(draw, hx - int(r_head * 1.05), hy + r_head - 4, hx + int(r_head * 1.05), floor_y + 2, 22, accent_a)
        _draw_3d_face(draw, hx, hy, r_head, t, speech_amp=speech_amp)
        px, py = hx + r_head + 28, hy + 18 + int(8 * math.cos(t * 3.2))
        draw.rounded_rectangle((px - 22, py - 38, px + 22, py + 38), radius=9, fill=(15, 23, 42, 255), outline=(*accent_b, 255), width=3)
        _draw_3d_sphere(draw, px, py - 14, 9, (239, 68, 68), alpha=int(140 + 115 * abs(math.sin(t * 5.0))))


async def _run_edge_tts(script: str, voice: str, out_mp3: Path) -> List[CaptionWord]:
    """Generate free neural AI voiceover + word-level timestamps using open-source edge-tts."""
    import edge_tts  # type: ignore

    communicate = edge_tts.Communicate(script, voice)
    audio_chunks: List[bytes] = []
    words: List[CaptionWord] = []
    idx = 1

    async for chunk in communicate.stream():
        ctype = chunk.get("type")
        if ctype == "audio":
            data = chunk.get("data")
            if data:
                audio_chunks.append(data)
        elif ctype == "WordBoundary":
            tok = str(chunk.get("text", "")).strip()
            if not tok:
                continue
            start_s = float(chunk.get("offset", 0.0)) / 10_000_000.0
            dur_s = max(0.08, float(chunk.get("duration", 120_000.0)) / 10_000_000.0)
            clean_tok = tok.strip(".,!?;:")
            words.append(
                CaptionWord(
                    word_id=f"w_{idx:04d}",
                    text=tok,
                    start_sec=round(start_s, 3),
                    end_sec=round(start_s + dur_s, 3),
                    emphasis=len(clean_tok) >= 6,
                    color_hex="#FFE600" if len(clean_tok) >= 6 else "#FFFFFF",
                )
            )
            idx += 1

    if not audio_chunks:
        raise RuntimeError("edge-tts returned zero audio bytes.")
    out_mp3.write_bytes(b"".join(audio_chunks))
    return words


def _synthesize_free_voiceover(
    script: str,
    niche: str,
    work_dir: Path,
    ffmpeg_bin: str,
) -> Tuple[Optional[Path], List[CaptionWord], str]:
    """
    Synthesize spoken AI narration with 100% free open-source tools (no paid API keys):
      1. edge-tts neural voiceover (free, zero API key) + exact WordBoundary timestamps
      2. Offline OS speech synthesizer fallback (macOS `say` / Linux `espeak-ng` or `espeak`)
      3. None (falls back to harmonic ambient soundtrack)
    """
    if os.environ.get("CUTCLIP_OFFLINE_TTS", "") != "1":
        mp3_path = work_dir / "voice_edge.mp3"
        voice = NICHE_EDGE_VOICES.get(niche, "en-US-AriaNeural")
        try:
            async def _bounded() -> List[CaptionWord]:
                return await asyncio.wait_for(_run_edge_tts(script, voice, mp3_path), timeout=10.0)

            try:
                asyncio.get_running_loop()
                with concurrent.futures.ThreadPoolExecutor(max_workers=1) as pool:
                    words = pool.submit(lambda: asyncio.run(_bounded())).result(timeout=12.0)
            except RuntimeError:
                words = asyncio.run(_bounded())

            if mp3_path.exists() and mp3_path.stat().st_size > 512:
                return mp3_path, words, f"edge-tts:{voice}"
        except Exception:
            pass

    # Offline local fallback via built-in OS speech synthesizer
    say_bin = shutil.which("say")
    if say_bin:
        aiff_path = work_dir / "voice_say.aiff"
        wav_path = work_dir / "voice_say.wav"
        try:
            subprocess.run([say_bin, "-o", str(aiff_path), script], check=True, timeout=10)
            run_cmd([ffmpeg_bin, "-y", "-i", str(aiff_path), "-ar", "48000", "-ac", "1", str(wav_path)])
            if wav_path.exists() and wav_path.stat().st_size > 512:
                return wav_path, [], "os-say:offline"
        except Exception:
            pass

    espeak_bin = shutil.which("espeak-ng") or shutil.which("espeak")
    if espeak_bin:
        wav_path = work_dir / "voice_espeak.wav"
        try:
            subprocess.run([espeak_bin, "-w", str(wav_path), script], check=True, timeout=10)
            if wav_path.exists() and wav_path.stat().st_size > 512:
                return wav_path, [], "espeak:offline"
        except Exception:
            pass

    return None, [], "procedural-synth"


def _build_atempo_chain(speed: float) -> str:
    remaining = max(0.5, min(2.0, speed))
    stages: List[str] = []
    while remaining > 1.99:
        stages.append("atempo=2.0")
        remaining /= 2.0
    stages.append(f"atempo={remaining:.4f}")
    return ",".join(stages)


def _mix_soundtrack_wav(
    niche: str,
    duration_sec: float,
    voice_path: Optional[Path],
    out_wav: Path,
    ffmpeg_bin: str,
    ffprobe_bin: Optional[str],
) -> float:
    """Create mixed 48kHz WAV combining voiceover (if present) and harmonic ambient music."""
    f1, f2, f3 = NICHE_AUDIO_CHORDS.get(niche, (261.63, 329.63, 392.00))
    audio_expr = (
        f"0.28*sin(2*PI*{f1}*t)*(0.7+0.3*sin(2*PI*1.5*t))"
        f"+0.22*sin(2*PI*{f2}*t)"
        f"+0.18*sin(2*PI*{f3}*t)"
        f"+0.12*sin(2*PI*{f1 * 0.5}*t)"
    )

    time_scale = 1.0
    if voice_path and voice_path.exists():
        try:
            vmeta = probe_video(voice_path, ffmpeg_bin, ffprobe_bin)
            vdur = float(vmeta.get("duration_sec", 0.0) or 0.0)
        except Exception:
            vdur = 0.0

        voice_filters = ["aformat=sample_rates=48000:channel_layouts=stereo"]
        if vdur > duration_sec - 0.25 and duration_sec > 1.0:
            needed = min(1.75, max(1.0, vdur / max(0.8, duration_sec - 0.25)))
            time_scale = 1.0 / needed
            voice_filters.append(_build_atempo_chain(needed))
        voice_filters.append("volume=1.15")
        voice_filters.append(f"apad=whole_dur={duration_sec:.2f}")
        v_chain = ",".join(voice_filters)

        run_cmd(
            [
                ffmpeg_bin,
                "-y",
                "-i",
                str(voice_path),
                "-f",
                "lavfi",
                "-i",
                f"aevalsrc={audio_expr}:s=48000:d={duration_sec:.2f}",
                "-filter_complex",
                f"[0:a]{v_chain}[vo];[1:a]lowpass=f=1300,volume=0.11[bg];[vo][bg]amix=inputs=2:duration=first:normalize=0[out]",
                "-map",
                "[out]",
                "-t",
                f"{duration_sec:.2f}",
                "-ar",
                "48000",
                "-ac",
                "2",
                str(out_wav),
            ]
        )
        return time_scale

    run_cmd(
        [
            ffmpeg_bin,
            "-y",
            "-f",
            "lavfi",
            "-i",
            f"aevalsrc={audio_expr}:s=48000:d={duration_sec:.2f}",
            "-af",
            "lowpass=f=1800,volume=0.22",
            "-t",
            f"{duration_sec:.2f}",
            "-ar",
            "48000",
            "-ac",
            "2",
            str(out_wav),
        ]
    )
    return 1.0


def _extract_frame_envelopes(wav_path: Path, fps: int, total_frames: int) -> List[float]:
    """Compute normalized [0..1] RMS audio amplitude envelope per frame for lip-sync & spectrum."""
    try:
        with wave.open(str(wav_path), "rb") as wf:
            n_ch = wf.getnchannels()
            sr = wf.getframerate()
            raw = wf.readframes(wf.getnframes())
        samples = np.frombuffer(raw, dtype=np.int16).astype(np.float32)
        if n_ch > 1:
            samples = samples.reshape(-1, n_ch).mean(axis=1)
        samples /= 32768.0
        sp_frame = max(1, int(sr / max(1, fps)))
        envs: List[float] = []
        for idx in range(total_frames):
            s0 = idx * sp_frame
            seg = samples[s0 : s0 + sp_frame]
            rms = float(np.sqrt(np.mean(seg * seg))) if len(seg) > 0 else 0.0
            envs.append(rms)
        peak = max(envs) if envs else 1.0
        if peak < 1e-4:
            return [0.2] * total_frames
        return [min(1.0, e / (peak * 0.75)) for e in envs]
    except Exception:
        return [0.4] * total_frames


def _try_diffusers_ai_frames(
    prompt: str,
    niche: str,
    w: int,
    h: int,
    total_frames: int,
) -> Optional[List[np.ndarray]]:
    """
    Optional 100% free open-source HuggingFace `diffusers` neural video engine (Apache-2.0).
    Enabled when `CUTCLIP_AI_ENGINE=diffusers` and `torch` + `diffusers` are installed locally.
    """
    if os.environ.get("CUTCLIP_AI_ENGINE", "").lower() != "diffusers":
        return None
    try:
        import torch  # type: ignore
        from diffusers import TextToVideoSDPipeline  # type: ignore

        device = (
            "mps"
            if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available()
            else "cuda"
            if torch.cuda.is_available()
            else "cpu"
        )
        model_id = os.environ.get("CUTCLIP_DIFFUSION_MODEL", "ali-vilab/text-to-video-ms-1.7b")
        dtype = torch.float16 if device in ("cuda", "mps") else torch.float32
        pipe = TextToVideoSDPipeline.from_pretrained(model_id, torch_dtype=dtype)
        pipe = pipe.to(device)
        styled_prompt = f"{prompt}, {niche.replace('_', ' ')} cinematic 3d animation, vibrant lighting"
        result = pipe(styled_prompt, num_inference_steps=16, num_frames=16)
        raw_frames = result.frames[0]
        resized: List[np.ndarray] = []
        for f_idx in range(total_frames):
            src_idx = int((f_idx / max(1, total_frames - 1)) * (len(raw_frames) - 1))
            pil_img = Image.fromarray(np.array(raw_frames[src_idx]).astype(np.uint8)).resize((w, h), Image.Resampling.BILINEAR)
            resized.append(np.array(pil_img.convert("RGB")))
        return resized
    except Exception:
        return None


def synthesize_prompt_video_mp4(
    prompt: str,
    niche: str,
    duration_sec: float,
    aspect_ratio: str,
    output_path: Path,
    ffmpeg_bin: str,
) -> Tuple[List[CaptionWord], List[dict]]:
    """
    Generate an AI animated MP4 from a text prompt using 100% free open-source libraries:
      - MoviePy (MIT) for frame/audio compositing & H.264/AAC export
      - edge-tts / offline OS TTS for free neural narration + lip-synced mouth & word timings
      - OpenCV + Pillow + NumPy for 3D-shaded character animation, Ken Burns camera & audio spectrum
      - Optional Hugging Face `diffusers` (Apache-2.0) local neural video frames
    """
    os.environ.setdefault("IMAGEIO_FFMPEG_EXE", ffmpeg_bin)
    scenes, fallback_words = build_prompt_scenes_and_words(prompt, niche, duration_sec)
    themes = _extract_prompt_themes(prompt)
    w, h = (
        (1280, 720)
        if aspect_ratio == "16:9"
        else (720, 900)
        if aspect_ratio == "4:5"
        else (720, 1280)
    )
    fps = 24
    total_frames = max(24, int(round(duration_sec * fps)))

    bg_dark, accent_a, accent_b = NICHE_PALETTES.get(niche, DEFAULT_PALETTE)
    output_path.parent.mkdir(parents=True, exist_ok=True)

    y_norm = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    x_norm = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]
    radial_field = (x_norm - 0.5) ** 2 + (y_norm - 0.28) ** 2

    badge_size = max(16, int(min(w, h) * 0.025))
    font_badge = _load_font(badge_size)

    ffprobe_candidate = Path(ffmpeg_bin).with_name("ffprobe")
    ffprobe_bin = str(ffprobe_candidate) if ffprobe_candidate.exists() else None

    spoken_script = re.sub(r"\s+", " ", prompt).strip() or "Here is your AI animated story."
    diffusers_frames = _try_diffusers_ai_frames(spoken_script, niche, w, h, total_frames)

    with tempfile.TemporaryDirectory() as tmpdir_str:
        tmpdir = Path(tmpdir_str)
        voice_path, tts_words, _tts_backend = _synthesize_free_voiceover(
            spoken_script, niche, tmpdir, ffmpeg_bin
        )
        mixed_wav = tmpdir / "mixed_soundtrack.wav"
        time_scale = _mix_soundtrack_wav(
            niche=niche,
            duration_sec=duration_sec,
            voice_path=voice_path,
            out_wav=mixed_wav,
            ffmpeg_bin=ffmpeg_bin,
            ffprobe_bin=ffprobe_bin,
        )
        frame_envelopes = _extract_frame_envelopes(mixed_wav, fps, total_frames)

        if tts_words and len(tts_words) >= 3:
            words = [
                CaptionWord(
                    word_id=cw.word_id,
                    text=cw.text,
                    start_sec=round(min(duration_sec - 0.1, cw.start_sec * time_scale), 3),
                    end_sec=round(min(duration_sec, max(cw.start_sec * time_scale + 0.08, cw.end_sec * time_scale)), 3),
                    emphasis=cw.emphasis,
                    color_hex=cw.color_hex,
                )
                for cw in tts_words
            ]
        else:
            words = fallback_words

        def make_frame(t: float) -> np.ndarray:
            f_idx = min(total_frames - 1, max(0, int(round(t * fps))))
            speech_amp = frame_envelopes[f_idx] if voice_path else None
            scene = next((s for s in scenes if s["start"] <= t <= s["end"]), scenes[-1])
            overall_progress = max(0.0, min(1.0, t / max(0.2, duration_sec)))

            if diffusers_frames is not None:
                img = Image.fromarray(diffusers_frames[f_idx]).convert("RGBA")
            else:
                wave_grid = 0.5 + 0.5 * np.sin(x_norm * 3.5 + y_norm * 2.4 + t * 2.0)
                glow = np.exp(-radial_field * (3.4 + 1.0 * math.sin(t * 2.3)))
                shimmer = np.exp(-((x_norm * 0.8 + y_norm * 0.5 - ((t * 0.35) % 1.6) + 0.2) ** 2) * 35.0)

                base_arr = np.zeros((h, w, 3), dtype=np.float32)
                for c in range(3):
                    base_arr[:, :, c] = (
                        bg_dark[c] * (0.85 + 0.25 * (1.0 - y_norm))
                        + accent_a[c] * (0.28 * wave_grid + 0.34 * glow)
                        + accent_b[c] * (0.20 * (1.0 - wave_grid) * y_norm + 0.20 * shimmer)
                    )
                frame_rgb = np.clip(base_arr, 0, 255).astype(np.uint8)
                img = Image.fromarray(frame_rgb).convert("RGBA")

            overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            odraw = ImageDraw.Draw(overlay)

            if diffusers_frames is None:
                _draw_3d_environment_bg(odraw, w, h, t, niche, themes, accent_a, accent_b)
                _draw_3d_character(odraw, w, h, t, niche, accent_a, accent_b, speech_amp=speech_amp)

            pill_w = min(310, int(w * 0.54))
            pill_x0 = (w - pill_w) // 2
            pill_y0 = int(h * 0.078)
            odraw.rounded_rectangle(
                (pill_x0, pill_y0, pill_x0 + pill_w, pill_y0 + 34),
                radius=17,
                fill=(8, 14, 30, 195),
                outline=(*accent_b, 210),
                width=2,
            )
            odraw.text(
                (w // 2, pill_y0 + 17),
                f"{scene['badge']} · {niche.replace('_', ' ').upper()}",
                fill=(248, 250, 252, 245),
                font=font_badge,
                anchor="mm",
            )

            # Audio-reactive bottom spectrum + progress bar
            bar_count = 16
            spec_w = int(w * 0.56)
            spec_x0 = (w - spec_w) // 2
            spec_base_y = int(h * 0.895)
            bw = max(5, spec_w // (bar_count * 2))
            gap = spec_w // bar_count
            env_boost = 0.35 + 0.65 * frame_envelopes[f_idx]
            for bi in range(bar_count):
                amp = env_boost * (0.3 + 0.7 * abs(math.sin(t * 5.8 + bi * 0.55) * math.cos(t * 2.4 - bi * 0.25)))
                bh = int(6 + amp * 30)
                bx = spec_x0 + bi * gap + (gap - bw) // 2
                bar_col = accent_a if bi % 2 == 0 else accent_b
                odraw.rounded_rectangle((bx, spec_base_y - bh, bx + bw, spec_base_y), radius=max(2, bw // 2), fill=(*bar_col, 215))

            bar_x = int(w * 0.16)
            bar_total_w = int(w * 0.68)
            bar_y = int(h * 0.925)
            odraw.rounded_rectangle((bar_x, bar_y, bar_x + bar_total_w, bar_y + 5), radius=3, fill=(30, 41, 59, 175))
            fill_w = int(bar_total_w * overall_progress)
            if fill_w > 5:
                odraw.rounded_rectangle((bar_x, bar_y, bar_x + fill_w, bar_y + 5), radius=3, fill=(*accent_b, 240))

            composed = np.array(Image.alpha_composite(img, overlay).convert("RGB"), dtype=np.uint8)

            # Subtle MoviePy-friendly Ken Burns camera push (1.0x -> 1.06x)
            zoom = 1.0 + 0.06 * _ease_out_cubic(overall_progress)
            if zoom > 1.005:
                cw = max(2, int(w / zoom))
                ch = max(2, int(h / zoom))
                x0 = (w - cw) // 2
                y0 = (h - ch) // 2
                composed = cv2.resize(composed[y0 : y0 + ch, x0 : x0 + cw], (w, h), interpolation=cv2.INTER_LINEAR)

            # Quick flash crossfade at scene boundaries
            scene_elapsed = t - float(scene["start"])
            if scene["index"] > 1 and scene_elapsed < 0.22:
                fade_alpha = 1.0 - (scene_elapsed / 0.22)
                composed = np.clip(composed.astype(np.float32) * (1.0 - 0.32 * fade_alpha) + 255.0 * (0.14 * fade_alpha), 0, 255).astype(np.uint8)

            return composed

        video_clip = VideoClip(frame_function=make_frame, duration=duration_sec)
        audio_clip = AudioFileClip(str(mixed_wav))
        final_clip = video_clip.with_audio(audio_clip)
        try:
            final_clip.write_videofile(
                str(output_path),
                fps=fps,
                codec="libx264",
                audio_codec="aac",
                preset="fast",
                pixel_format="yuv420p",
                ffmpeg_params=["-crf", "20", "-movflags", "+faststart"],
                logger=None,
            )
        finally:
            final_clip.close()
            audio_clip.close()
            video_clip.close()

    return words, scenes
