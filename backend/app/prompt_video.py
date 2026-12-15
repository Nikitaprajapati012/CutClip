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
from typing import Any, Dict, List, Optional, Set, Tuple

import cv2  # type: ignore
import numpy as np
from moviepy import AudioFileClip, VideoClip  # type: ignore
from PIL import Image, ImageDraw, ImageFont

from .audio_synth import ensure_music_preview_wav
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

TEMPLATE_STYLE_PRESETS: Dict[str, Dict[str, Any]] = {
    "chef_avatar": {
        "character_style": "chef",
        "role_badge": "CHEF LEO",
        "palette": ((28, 15, 8), (249, 115, 22), (250, 204, 21)),
        "color_lut": "crisp_truecolor_food.cube",
        "video_fx": "none",
        "caption_template": "hormozi_punch",
        "frame_style": "none",
        "visualizer_style": "bars",
        "music_title": "Kitchen Bounce",
        "music_genre": "Upbeat Lo-Fi",
        "bpm": 106,
        "banner_color": "#facc15",
        "banner_bg": "pill_dark",
    },
    "tech_host": {
        "character_style": "cyber_host",
        "role_badge": "CYBER REVIEW",
        "palette": ((6, 16, 40), (37, 99, 235), (34, 211, 238)),
        "color_lut": "cyber_neon.cube",
        "video_fx": "neon_edge",
        "caption_template": "neon_glow",
        "frame_style": "neon",
        "visualizer_style": "bars",
        "music_title": "Cyber Drive 2077",
        "music_genre": "Synthwave",
        "bpm": 122,
        "banner_color": "#22d3ee",
        "banner_bg": "neon_glow",
    },
    "travel_guide": {
        "character_style": "explorer",
        "role_badge": "3D EXPLORER",
        "palette": ((6, 36, 56), (13, 148, 136), (251, 191, 36)),
        "color_lut": "golden_hour.cube",
        "video_fx": "sunbeam",
        "caption_template": "aesthetic_minimal",
        "frame_style": "none",
        "visualizer_style": "none",
        "music_title": "Tropical Horizon",
        "music_genre": "Cinematic Acoustic",
        "bpm": 110,
        "banner_color": "#facc15",
        "banner_bg": "glass",
    },
    "glow_coach": {
        "character_style": "glam",
        "role_badge": "GRWM STYLIST",
        "palette": ((38, 14, 46), (236, 72, 153), (253, 186, 116)),
        "color_lut": "pastel_peach.cube",
        "video_fx": "sparkle_bokeh",
        "caption_template": "aesthetic_minimal",
        "frame_style": "rounded",
        "visualizer_style": "none",
        "music_title": "Vanilla Latte",
        "music_genre": "Lo-Fi",
        "bpm": 96,
        "banner_color": "#f472b6",
        "banner_bg": "glass",
    },
    "anime_coach": {
        "character_style": "anime",
        "role_badge": "ANIME COACH",
        "palette": ((18, 10, 44), (139, 92, 246), (34, 211, 238)),
        "color_lut": "vivid_stage_pop.cube",
        "video_fx": "none",
        "caption_template": "hormozi_punch",
        "frame_style": "none",
        "visualizer_style": "bars",
        "music_title": "Focus Mode Phonk",
        "music_genre": "Hype Trap",
        "bpm": 134,
        "banner_color": "#a78bfa",
        "banner_bg": "comic_pop",
    },
    "studio_anchor": {
        "character_style": "anchor",
        "role_badge": "STUDIO ANCHOR",
        "palette": ((10, 22, 36), (16, 185, 129), (56, 189, 248)),
        "color_lut": "natural_skin.cube",
        "video_fx": "rec_hud",
        "caption_template": "corporate_clean",
        "frame_style": "none",
        "visualizer_style": "bars",
        "music_title": "Midnight Coffee",
        "music_genre": "Podcast Lo-Fi",
        "bpm": 92,
        "banner_color": "#34d399",
        "banner_bg": "pill_dark",
    },
    "viral_chef": {
        "character_style": "chef",
        "role_badge": "VIRAL CHEF",
        "palette": ((30, 14, 8), (234, 88, 12), (250, 204, 21)),
        "color_lut": "crisp_truecolor_food.cube",
        "video_fx": "none",
        "caption_template": "hormozi_punch",
        "frame_style": "none",
        "visualizer_style": "bars",
        "music_title": "Sizzle Street",
        "music_genre": "Upbeat Lo-Fi",
        "bpm": 108,
        "banner_color": "#fb923c",
        "banner_bg": "comic_pop",
    },
    "cinema_bali": {
        "character_style": "explorer",
        "role_badge": "CINEMA REEL",
        "palette": ((4, 30, 46), (20, 184, 166), (251, 146, 60)),
        "color_lut": "teal_orange_travel.cube",
        "video_fx": "cinema_bars",
        "caption_template": "aesthetic_minimal",
        "frame_style": "cinema",
        "visualizer_style": "none",
        "music_title": "24p Coastal Drift",
        "music_genre": "Cinematic Acoustic",
        "bpm": 100,
        "banner_color": "#2dd4bf",
        "banner_bg": "gold_luxury",
    },
    "glam_grwm": {
        "character_style": "glam",
        "role_badge": "GLOW UP",
        "palette": ((40, 12, 50), (244, 114, 182), (253, 224, 71)),
        "color_lut": "pastel_peach.cube",
        "video_fx": "sparkle_bokeh",
        "caption_template": "aesthetic_minimal",
        "frame_style": "rounded",
        "visualizer_style": "none",
        "music_title": "Peach Morning",
        "music_genre": "Pop Chill",
        "bpm": 104,
        "banner_color": "#f472b6",
        "banner_bg": "glass",
    },
    "creator_saas": {
        "character_style": "cyber_host",
        "role_badge": "PRO EXPLAINER",
        "palette": ((8, 18, 42), (59, 130, 246), (56, 189, 248)),
        "color_lut": "editorial_clean.cube",
        "video_fx": "none",
        "caption_template": "corporate_clean",
        "frame_style": "none",
        "visualizer_style": "bars",
        "music_title": "Creator Studio Beat",
        "music_genre": "Tech Chill",
        "bpm": 112,
        "banner_color": "#60a5fa",
        "banner_bg": "pill_dark",
    },
}


def get_template_preset(template_id: Optional[str]) -> Optional[Dict[str, Any]]:
    if not template_id:
        return None
    return TEMPLATE_STYLE_PRESETS.get(template_id)


def _load_font(size: int) -> ImageFont.ImageFont | ImageFont.FreeTypeFont:
    candidates = [
        "/System/Library/Fonts/Avenir Next.ttc",
        "/System/Library/Fonts/HelveticaNeue.ttc",
        "/System/Library/Fonts/SFCompact.ttf",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            try:
                idx = 1 if path.endswith("Avenir Next.ttc") or path.endswith("HelveticaNeue.ttc") else 0
                return ImageFont.truetype(path, size=size, index=idx)
            except Exception:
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


def _wrap_text_lines(
    text: str,
    font: ImageFont.ImageFont | ImageFont.FreeTypeFont,
    max_width: int,
    max_lines: int = 3,
) -> List[str]:
    words = [w for w in text.split() if w]
    if not words:
        return []
    lines: List[str] = []
    current = words[0]
    for word in words[1:]:
        trial = f"{current} {word}"
        try:
            bbox = font.getbbox(trial)
            tw = bbox[2] - bbox[0]
        except Exception:
            tw = len(trial) * 14
        if tw <= max_width:
            current = trial
        else:
            lines.append(current)
            current = word
            if len(lines) >= max_lines - 1:
                break
    consumed = sum(len(l.split()) for l in lines)
    rest = " ".join(words[consumed:]) if consumed < len(words) else ""
    if rest:
        if len(rest) > 42:
            rest = rest[:39].rstrip() + "..."
        lines.append(rest)
    elif current and len(lines) < max_lines:
        lines.append(current)
    return lines[:max_lines]


def build_prompt_scenes_and_words(
    prompt: str,
    niche: str,
    duration_sec: float,
) -> Tuple[List[dict], List[CaptionWord]]:
    clean_prompt = re.sub(r"\s+", " ", prompt).strip()
    clauses = [c.strip(" ,.;:") for c in re.split(r"[.!?\n]+|,\s+", clean_prompt) if c.strip()]
    if not clauses:
        clauses = ["Every detail shapes the final story"]

    topic_label = niche.replace("_", " ").title()
    hook_line = clauses[0][:76]
    body_line = (
        clauses[1][:96]
        if len(clauses) > 1
        else f"Step inside the {topic_label.lower()} breakdown — why every second and transition matters."
    )
    payoff_line = (
        clauses[2][:88]
        if len(clauses) > 2
        else f"Clear execution wins attention. Save this {topic_label.lower()} story."
    )

    scene_specs = [
        ("01 HOOK", hook_line, 0.0, round(duration_sec * 0.30, 2)),
        ("02 STORY", body_line, round(duration_sec * 0.30, 2), round(duration_sec * 0.72, 2)),
        ("03 PAYOFF", payoff_line, round(duration_sec * 0.72, 2), round(duration_sec, 2)),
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


def _draw_story_motion_graphics(
    draw: ImageDraw.ImageDraw,
    w: int,
    h: int,
    t: float,
    scene: dict,
    niche: str,
    themes: Set[str],
    accent_a: Tuple[int, int, int],
    accent_b: Tuple[int, int, int],
    role_badge: str,
    character_style: Optional[str],
    frame_env: float,
    font_headline: ImageFont.ImageFont | ImageFont.FreeTypeFont,
    font_sub: ImageFont.ImageFont | ImageFont.FreeTypeFont,
    font_small: ImageFont.ImageFont | ImageFont.FreeTypeFont,
) -> None:
    """Render sleek Instagram-style animated motion-graphics storytelling frames (zero cartoon stick-figures)."""
    s_idx = int(scene.get("index", 1))
    s_start = float(scene.get("start", 0.0))
    s_end = max(s_start + 0.5, float(scene.get("end", 4.0)))
    local_t = max(0.0, t - s_start)
    local_p = min(1.0, local_t / max(0.25, s_end - s_start))
    enter = _ease_out_cubic(min(1.0, local_t / 0.48))

    # Subtle architectural perspective lines + bokeh depth
    hero_top = int(h * 0.14)
    hero_bot = int(h * 0.49)
    hero_cy = (hero_top + hero_bot) // 2
    cx = w // 2

    for gi in range(6):
        gx = int(w * (0.14 + gi * 0.145))
        draw.line((gx, int(h * 0.10), gx, int(h * 0.84)), fill=(255, 255, 255, 10), width=1)
    for gy in range(int(h * 0.14), int(h * 0.82), max(48, h // 15)):
        draw.line((int(w * 0.08), gy, int(w * 0.92), gy), fill=(255, 255, 255, 10), width=1)

    for bi in range(12):
        bx = int((w * (0.08 + 0.082 * bi) + 22 * math.sin(t * 0.7 + bi * 1.1)) % w)
        by = int((h * (0.12 + ((bi * 0.19) % 0.72)) - t * (18 + (bi % 4) * 5)) % int(h * 0.86))
        br = 3 + (bi % 4) * 3
        col = accent_a if bi % 2 == 0 else accent_b
        draw.ellipse((bx - br, by - br, bx + br, by + br), fill=(*col, 42))

    # Theme classification for tailored vector motion illustrations
    visual_theme = (
        "travel"
        if character_style == "explorer" or niche == ContentCategory.TRAVEL.value or themes & {"bali", "beach", "ocean", "sunset", "sunrise"}
        else "tech"
        if character_style in ("cyber_host", "anchor") or niche == ContentCategory.CORPORATE_EXPLAINER.value or themes & {"ai", "code"}
        else "culinary"
        if character_style == "chef" or niche == ContentCategory.COOKING_FOOD.value or themes & {"coffee", "pasta", "cook"}
        else "fitness_beat"
        if character_style in ("dancer", "anime") or niche == ContentCategory.DANCING.value or themes & {"gym", "workout", "dance", "music"}
        else "editorial"
    )

    # Upper Hero Animated Illustration Canvas
    slide_y = int((1.0 - enter) * 28)
    stage_x0, stage_y0 = int(w * 0.09), hero_top + slide_y
    stage_x1, stage_y1 = int(w * 0.91), hero_bot + slide_y
    draw.rounded_rectangle(
        (stage_x0, stage_y0, stage_x1, stage_y1),
        radius=26,
        fill=(9, 14, 28, int(195 * enter)),
        outline=(*accent_b, int(115 * enter)),
        width=2,
    )
    # Corner editorial reticles
    ret = 16
    for rx, ry, dx, dy in (
        (stage_x0 + 14, stage_y0 + 14, 1, 1),
        (stage_x1 - 14, stage_y0 + 14, -1, 1),
        (stage_x0 + 14, stage_y1 - 14, 1, -1),
        (stage_x1 - 14, stage_y1 - 14, -1, -1),
    ):
        draw.line((rx, ry, rx + dx * ret, ry), fill=(*accent_b, 185), width=2)
        draw.line((rx, ry, rx, ry + dy * ret), fill=(*accent_b, 185), width=2)

    mid_x = (stage_x0 + stage_x1) // 2
    mid_y = (stage_y0 + stage_y1) // 2
    stage_w = stage_x1 - stage_x0
    stage_h = stage_y1 - stage_y0

    if visual_theme == "travel":
        # Horizon sun + parallax mountain peaks + animated arc route with moving beacon
        sun_r = max(24, int(min(stage_w, stage_h) * 0.13))
        sun_x = stage_x0 + int(stage_w * 0.72)
        sun_y = stage_y0 + int(stage_h * 0.34 - 10 * enter)
        draw.ellipse((sun_x - sun_r * 2, sun_y - sun_r * 2, sun_x + sun_r * 2, sun_y + sun_r * 2), fill=(*accent_b, 32))
        draw.ellipse((sun_x - sun_r, sun_y - sun_r, sun_x + sun_r, sun_y + sun_r), fill=(*accent_b, 225))
        base_y = stage_y1 - 18
        pan_shift = int(16 * local_p)
        draw.polygon(
            [(stage_x0 + 16, base_y), (stage_x0 + int(stage_w * 0.32) - pan_shift, mid_y - 12), (stage_x0 + int(stage_w * 0.64), base_y)],
            fill=(*_clamp_rgb(accent_a, 0.55), 220),
        )
        draw.polygon(
            [(stage_x0 + int(stage_w * 0.36), base_y), (stage_x0 + int(stage_w * 0.66) + pan_shift // 2, stage_y0 + int(stage_h * 0.28)), (stage_x1 - 16, base_y)],
            fill=(*accent_a, 210),
        )
        # Animated flight route bezier dots
        p0x, p0y = stage_x0 + int(stage_w * 0.16), mid_y + 18
        p2x, p2y = stage_x1 - int(stage_w * 0.16), stage_y0 + int(stage_h * 0.34)
        ctrl_x, ctrl_y = mid_x, stage_y0 + int(stage_h * 0.10)
        steps = 22
        drawn_steps = max(2, int(steps * min(1.0, local_p * 1.35 + 0.15)))
        for di in range(drawn_steps):
            u = di / steps
            px = int((1 - u) ** 2 * p0x + 2 * (1 - u) * u * ctrl_x + u ** 2 * p2x)
            py = int((1 - u) ** 2 * p0y + 2 * (1 - u) * u * ctrl_y + u ** 2 * p2y)
            draw.ellipse((px - 3, py - 3, px + 3, py + 3), fill=(248, 250, 252, 220 if di == drawn_steps - 1 else 135))
        draw.ellipse((p0x - 6, p0y - 6, p0x + 6, p0y + 6), fill=(*accent_b, 255))

    elif visual_theme == "tech":
        # Sleek floating frosted telemetry cards + climbing smooth bezier trend curve
        pad = 26
        draw.line((stage_x0 + pad, stage_y1 - 44, stage_x1 - pad, stage_y1 - 44), fill=(148, 163, 184, 70), width=2)
        pts: List[Tuple[int, int]] = []
        n_pts = 18
        active_pts = max(2, int(n_pts * min(1.0, local_p * 1.4 + 0.15)))
        span_x = stage_w - pad * 2
        for pi in range(active_pts):
            frac = pi / (n_pts - 1)
            px = stage_x0 + pad + int(span_x * frac)
            py = stage_y1 - 52 - int((stage_h * 0.50) * (frac ** 1.15 + 0.12 * math.sin(frac * 8.0 + t * 2.2)))
            pts.append((px, max(stage_y0 + 36, py)))
        if len(pts) >= 2:
            poly_fill = [(pts[0][0], stage_y1 - 44)] + pts + [(pts[-1][0], stage_y1 - 44)]
            draw.polygon(poly_fill, fill=(*accent_a, 52))
            draw.line(pts, fill=(*accent_b, 245), width=4)
            hx, hy = pts[-1]
            pulse_r = 9 + int(4 * abs(math.sin(t * 5.0)))
            draw.ellipse((hx - pulse_r, hy - pulse_r, hx + pulse_r, hy + pulse_r), fill=(*accent_b, 85))
            draw.ellipse((hx - 5, hy - 5, hx + 5, hy + 5), fill=(255, 255, 255, 255))
        # Floating mini glass pill metric
        m_w = max(96, int(stage_w * 0.28))
        mx0 = stage_x0 + pad + 8
        my0 = stage_y0 + 24
        draw.rounded_rectangle((mx0, my0, mx0 + m_w, my0 + 34), radius=10, fill=(15, 23, 42, 230), outline=(*accent_b, 170), width=1)
        pct_num = int(64 + 35 * min(1.0, local_p * 1.2))
        draw.text((mx0 + m_w // 2, my0 + 17), f"IMPACT {pct_num}%", fill=(*accent_b, 255), font=font_small, anchor="mm")

    elif visual_theme == "culinary":
        # Warm glowing culinary spotlight + ceramic dish + rising animated steam waves + 3 step pills
        plate_r = max(44, int(min(stage_w, stage_h) * 0.24))
        py_c = mid_y + 18
        draw.ellipse((mid_x - plate_r - 22, py_c - plate_r - 22, mid_x + plate_r + 22, py_c + plate_r + 22), fill=(*accent_a, 45))
        draw.ellipse((mid_x - plate_r, py_c - plate_r, mid_x + plate_r, py_c + plate_r), fill=(241, 245, 249, 235), outline=(*accent_b, 200), width=3)
        inner_r = int(plate_r * 0.68)
        draw.ellipse((mid_x - inner_r, py_c - inner_r, mid_x + inner_r, py_c + inner_r), fill=(*accent_a, 195))
        for si in range(-1, 2):
            pts = []
            for k in range(10):
                yy = py_c - plate_r - 8 - k * 8
                xx = mid_x + si * 28 + int(9 * math.sin(t * 3.8 + k * 0.55 + si))
                pts.append((xx, yy))
            draw.line(pts, fill=(255, 255, 255, 145), width=3)

    elif visual_theme == "fitness_beat":
        # Full-width kinetic symmetry waveform + pulsing BPM rings
        ring_r = int(min(stage_w, stage_h) * (0.22 + 0.04 * frame_env))
        draw.ellipse((mid_x - ring_r * 1.35, mid_y - ring_r * 1.35, mid_x + ring_r * 1.35, mid_y + ring_r * 1.35), outline=(*accent_a, 90), width=2)
        draw.ellipse((mid_x - ring_r, mid_y - ring_r, mid_x + ring_r, mid_y + ring_r), outline=(*accent_b, 210), width=4)
        n_bars = 20
        span_x = stage_w - 56
        step_x = span_x // n_bars
        bar_w = max(5, step_x - 6)
        for bi in range(n_bars):
            dist_center = abs(bi - (n_bars - 1) / 2.0) / (n_bars / 2.0)
            wave_v = (1.0 - 0.55 * dist_center) * (0.35 + 0.65 * frame_env) * abs(math.sin(t * 7.2 + bi * 0.45))
            bh = max(12, int(wave_v * stage_h * 0.55))
            bx = stage_x0 + 28 + bi * step_x
            b_col = accent_a if bi % 2 == 0 else accent_b
            draw.rounded_rectangle((bx, mid_y - bh // 2, bx + bar_w, mid_y + bh // 2), radius=max(2, bar_w // 2), fill=(*b_col, 230))

    else:
        # Clean Editorial Storyboard: progressive chapter cards + illuminated connecting timeline
        card_gap = 12
        card_w = (stage_w - 64 - card_gap * 2) // 3
        card_h = int(stage_h * 0.54)
        cy0 = mid_y - card_h // 2 + 8
        for ci in range(3):
            cx0 = stage_x0 + 32 + ci * (card_w + card_gap)
            is_cur = (ci + 1) == s_idx
            is_done = (ci + 1) < s_idx
            lift = -10 if is_cur else 0
            border_col = accent_b if is_cur else (accent_a if is_done else (100, 116, 139))
            fill_col = (18, 28, 52, 240) if is_cur else (12, 19, 36, 190)
            draw.rounded_rectangle(
                (cx0, cy0 + lift, cx0 + card_w, cy0 + card_h + lift),
                radius=14,
                fill=fill_col,
                outline=(*border_col, 235 if is_cur else 110),
                width=3 if is_cur else 1,
            )
            num_label = f"0{ci + 1}"
            draw.text((cx0 + card_w // 2, cy0 + lift + 26), num_label, fill=(*border_col, 255), font=font_headline, anchor="mm")
            bar_w = int((card_w - 24) * (0.85 if is_cur else 0.55))
            draw.rounded_rectangle((cx0 + 12, cy0 + lift + 52, cx0 + 12 + bar_w, cy0 + lift + 58), radius=3, fill=(*border_col, 200))
            draw.rounded_rectangle((cx0 + 12, cy0 + lift + 66, cx0 + card_w - 18, cy0 + lift + 72), radius=3, fill=(148, 163, 184, 90))
            if is_cur:
                ring_p = int(4 + 4 * abs(math.sin(t * 4.2)))
                draw.ellipse((cx0 + card_w - 16, cy0 + lift + 12, cx0 + card_w - 16 + ring_p, cy0 + lift + 12 + ring_p), fill=(*accent_b, 240))

    # Central Crystal-Clear Story Narrative Card
    card_x0, card_y0 = int(w * 0.08), int(h * 0.525) + slide_y // 2
    card_x1, card_y1 = int(w * 0.92), int(h * 0.785) + slide_y // 2
    draw.rounded_rectangle(
        (card_x0, card_y0, card_x1, card_y1),
        radius=24,
        fill=(6, 10, 22, 228),
        outline=(*accent_b, 145),
        width=2,
    )
    # Chapter progress indicator dots at top of card
    for ci in range(3):
        dot_x = card_x0 + 28 + ci * 28
        dot_y = card_y0 + 22
        active = (ci + 1) == s_idx
        passed = (ci + 1) < s_idx
        dot_w = 18 if active else 8
        dot_col = accent_b if active else (accent_a if passed else (71, 85, 105))
        draw.rounded_rectangle((dot_x, dot_y, dot_x + dot_w, dot_y + 6), radius=3, fill=(*dot_col, 240))

    tag_text = f"{scene['badge']}  ·  {role_badge}"
    draw.text((card_x1 - 24, card_y0 + 25), tag_text, fill=(*accent_b, 245), font=font_small, anchor="rm")

    # Word-wrapped Crisp Kinetic Headline inside Narrative Card
    story_text = str(scene.get("text", "")).strip()
    lines = _wrap_text_lines(story_text, font_headline, max_width=(card_x1 - card_x0 - 48), max_lines=3)
    line_y = card_y0 + 62
    for li, line in enumerate(lines):
        col = (255, 255, 255, 250) if li == 0 else (226, 232, 240, 235)
        draw.text((cx, line_y), line, fill=col, font=font_headline, anchor="ma")
        line_y += max(30, int(h * 0.036))

    sub_hint = "CLEAR STORYTELLING  ·  AUTO SYNCED" if s_idx == 1 else ("KEY INSIGHT" if s_idx == 2 else "TAKEAWAY & ACTION")
    draw.text((cx, card_y1 - 24), sub_hint, fill=(148, 163, 184, 210), font=font_sub, anchor="mm")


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
    """Create mixed 48kHz stereo WAV combining voiceover (if present) and musical studio groove."""
    niche_song_map = {
        ContentCategory.COOKING_FOOD.value: "lofi_indie_01",
        ContentCategory.GRWM_GURWM.value: "pop_ukulele_05",
        ContentCategory.TRAVEL.value: "afro_lagos_24",
        ContentCategory.DANCING.value: "trap_hype_02",
        ContentCategory.CORPORATE_EXPLAINER.value: "synth_neon_04",
        ContentCategory.FASHION.value: "disco_funk_15",
    }
    song_id = niche_song_map.get(niche, "lofi_tokyo_09")
    bed_wav = ensure_music_preview_wav(out_wav.parent / "bed_cache", song_id, duration_sec=max(4.0, duration_sec + 1.0))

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
        voice_filters.append("volume=1.18")
        voice_filters.append(f"apad=whole_dur={duration_sec:.2f}")
        v_chain = ",".join(voice_filters)

        run_cmd(
            [
                ffmpeg_bin,
                "-y",
                "-i",
                str(voice_path),
                "-stream_loop",
                "-1",
                "-i",
                str(bed_wav),
                "-filter_complex",
                f"[0:a]{v_chain}[vo];[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=0.18,atrim=0:{duration_sec:.2f}[bg];[vo][bg]amix=inputs=2:duration=first:normalize=0[out]",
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
            "-stream_loop",
            "-1",
            "-i",
            str(bed_wav),
            "-af",
            f"volume=0.35,atrim=0:{duration_sec:.2f}",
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
    template_id: Optional[str] = None,
) -> Tuple[List[CaptionWord], List[dict]]:
    """
    Generate an AI animated MP4 from a text prompt using 100% free open-source libraries:
      - MoviePy (MIT) for frame/audio compositing & H.264/AAC export
      - edge-tts / offline OS TTS for free neural narration + lip-synced mouth & word timings
      - OpenCV + Pillow + NumPy for 3D-shaded character animation, Ken Burns camera & audio spectrum
      - Optional Hugging Face `diffusers` (Apache-2.0) local neural video frames
    """
    os.environ.setdefault("IMAGEIO_FFMPEG_EXE", ffmpeg_bin)
    tpl_preset = get_template_preset(template_id)
    char_style = tpl_preset["character_style"] if tpl_preset else None
    role_badge = tpl_preset["role_badge"] if tpl_preset else niche.replace("_", " ").upper()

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

    bg_dark, accent_a, accent_b = (
        tpl_preset["palette"]
        if tpl_preset
        else NICHE_PALETTES.get(niche, DEFAULT_PALETTE)
    )
    output_path.parent.mkdir(parents=True, exist_ok=True)

    y_norm = np.linspace(0.0, 1.0, h, dtype=np.float32)[:, None]
    x_norm = np.linspace(0.0, 1.0, w, dtype=np.float32)[None, :]
    radial_field = (x_norm - 0.5) ** 2 + (y_norm - 0.28) ** 2

    badge_size = max(15, int(min(w, h) * 0.022))
    headline_size = max(24, int(min(w, h) * 0.040))
    sub_size = max(13, int(min(w, h) * 0.019))
    font_badge = _load_font(badge_size)
    font_headline = _load_font(headline_size)
    font_sub = _load_font(sub_size)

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
            scene = next((s for s in scenes if s["start"] <= t <= s["end"]), scenes[-1])
            overall_progress = max(0.0, min(1.0, t / max(0.2, duration_sec)))

            if diffusers_frames is not None:
                img = Image.fromarray(diffusers_frames[f_idx]).convert("RGBA")
            else:
                wave_grid = 0.5 + 0.5 * np.sin(x_norm * 3.5 + y_norm * 2.4 + t * 1.4)
                glow = np.exp(-radial_field * (3.2 + 0.8 * math.sin(t * 2.0)))
                shimmer = np.exp(-((x_norm * 0.8 + y_norm * 0.5 - ((t * 0.28) % 1.6) + 0.2) ** 2) * 32.0)

                base_arr = np.zeros((h, w, 3), dtype=np.float32)
                for c in range(3):
                    base_arr[:, :, c] = (
                        bg_dark[c] * (0.85 + 0.25 * (1.0 - y_norm))
                        + accent_a[c] * (0.24 * wave_grid + 0.30 * glow)
                        + accent_b[c] * (0.18 * (1.0 - wave_grid) * y_norm + 0.18 * shimmer)
                    )
                frame_rgb = np.clip(base_arr, 0, 255).astype(np.uint8)
                img = Image.fromarray(frame_rgb).convert("RGBA")

            overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
            odraw = ImageDraw.Draw(overlay)

            if diffusers_frames is None:
                _draw_story_motion_graphics(
                    odraw,
                    w,
                    h,
                    t,
                    scene,
                    niche,
                    themes,
                    accent_a,
                    accent_b,
                    role_badge=role_badge,
                    character_style=char_style,
                    frame_env=frame_envelopes[f_idx],
                    font_headline=font_headline,
                    font_sub=font_sub,
                    font_small=font_badge,
                )

            pill_w = min(330, int(w * 0.58))
            pill_x0 = (w - pill_w) // 2
            pill_y0 = int(h * 0.068)
            odraw.rounded_rectangle(
                (pill_x0, pill_y0, pill_x0 + pill_w, pill_y0 + 32),
                radius=16,
                fill=(8, 14, 30, 205),
                outline=(*accent_b, 210),
                width=2,
            )
            odraw.text(
                (w // 2, pill_y0 + 16),
                f"{scene['badge']} · {role_badge}",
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
