"""FFmpeg-based 4K/1080p video composition renderer with ASS kinetic captions and studio audio."""

from __future__ import annotations

import math
import subprocess
import tempfile
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from PIL import Image, ImageChops, ImageDraw, ImageFilter

from .director import canvas_dimensions
from .media_pipeline import probe_video, resolve_ffmpeg_binaries
from .models import (
    BitrateTier,
    CaptionWord,
    CompositionBlueprint,
    QualityPreset,
    ResolutionTier,
    TargetPlatform,
    TimelineSegment,
    VideoCodec,
)


def platform_aspect_ratio(platform: TargetPlatform) -> str:
    if platform == TargetPlatform.YOUTUBE_LONG:
        return "16:9"
    if platform == TargetPlatform.FACEBOOK_WATCH:
        return "4:5"
    return "9:16"


def _build_atempo_filters(speed: float) -> List[str]:
    """Chain valid FFmpeg atempo stages (0.5..2.0 each) to support 0.25x..20.0x speed."""
    remaining = max(0.25, min(20.0, float(speed)))
    stages: List[str] = []
    while remaining > 2.0:
        stages.append("atempo=2.0")
        remaining /= 2.0
    while remaining < 0.5:
        stages.append("atempo=0.5")
        remaining /= 0.5
    if abs(remaining - 1.0) > 0.01:
        stages.append(f"atempo={remaining:.4f}")
    return stages


def _hex_to_rgb(hex_str: str, fallback: Tuple[int, int, int] = (7, 9, 13)) -> Tuple[int, int, int]:
    cleaned = (hex_str or "").strip().lstrip("#")
    if len(cleaned) == 6:
        try:
            return (int(cleaned[0:2], 16), int(cleaned[2:4], 16), int(cleaned[4:6], 16))
        except ValueError:
            return fallback
    return fallback


def _draw_shape_alpha_luma(
    width: int,
    height: int,
    shape: str,
    scale: float = 1.0,
    x_pct: float = 50.0,
    y_pct: float = 50.0,
    feather: float = 0.0,
) -> Image.Image:
    """Render an anti-aliased grayscale shape mask (255 = inside shape, 0 = outside)."""
    ss = 2
    sw, sh = max(16, width * ss), max(16, height * ss)
    luma = Image.new("L", (sw, sh), 0)
    draw = ImageDraw.Draw(luma)
    s = max(0.2, min(1.0, float(scale or 1.0)))
    cx = sw * max(10.0, min(90.0, float(x_pct))) / 100.0
    cy = sh * max(10.0, min(90.0, float(y_pct))) / 100.0

    if shape == "circle":
        r = min(sw, sh) * 0.44 * s
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)
    elif shape in ("oval", "pill"):
        rx = sw * (0.47 if shape == "pill" else 0.44) * s
        ry = sh * (0.45 if shape == "pill" else 0.42) * s
        radius = min(rx, ry) if shape == "pill" else 0
        if shape == "pill":
            draw.rounded_rectangle((cx - rx, cy - ry, cx + rx, cy + ry), radius=radius, fill=255)
        else:
            draw.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=255)
    elif shape in ("rounded_box", "rounded"):
        rx = sw * 0.44 * s
        ry = sh * 0.44 * s
        draw.rounded_rectangle((cx - rx, cy - ry, cx + rx, cy + ry), radius=max(8, int(min(rx, ry) * 0.28)), fill=255)
    elif shape == "rect":
        rx = sw * 0.48 * s
        ry = sh * 0.48 * s
        draw.rectangle((cx - rx, cy - ry, cx + rx, cy + ry), fill=255)
    elif shape == "diamond":
        rx = sw * 0.46 * s
        ry = sh * 0.44 * s
        draw.polygon([(cx, cy - ry), (cx + rx, cy), (cx, cy + ry), (cx - rx, cy)], fill=255)
    elif shape == "star_vignette":
        rx = sw * 0.42 * s
        ry = sh * 0.44 * s
        draw.pieslice((cx - rx, cy - ry, cx + rx, cy - ry + rx * 2), start=180, end=360, fill=255)
        draw.rectangle((cx - rx, cy - ry + rx, cx + rx, cy + ry), fill=255)
    elif shape == "star":
        outer_r = min(sw, sh) * 0.46 * s
        inner_r = outer_r * 0.42
        pts: List[Tuple[float, float]] = []
        for idx in range(10):
            ang = -math.pi / 2 + idx * math.pi / 5
            rad = outer_r if idx % 2 == 0 else inner_r
            pts.append((cx + math.cos(ang) * rad, cy + math.sin(ang) * rad))
        draw.polygon(pts, fill=255)
    elif shape == "heart":
        rad = min(sw, sh) * 0.026 * s
        pts = []
        for deg in range(0, 360, 4):
            t = math.radians(deg)
            hx = 16 * (math.sin(t) ** 3)
            hy = -(13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t))
            pts.append((cx + hx * rad, cy + hy * rad))
        draw.polygon(pts, fill=255)
    elif shape == "split_lr":
        split_x = int(max(4, min(sw - 4, sw * 0.5 * s)))
        draw.rectangle((0, 0, split_x, sh), fill=255)
    elif shape == "split_tb":
        split_y = int(max(4, min(sh - 4, sh * 0.5 * s)))
        draw.rectangle((0, 0, sw, split_y), fill=255)
    else:
        draw.rectangle((0, 0, sw, sh), fill=255)

    out = luma.resize((width, height), Image.Resampling.LANCZOS)
    f_px = max(0.0, min(40.0, float(feather or 0.0)))
    if f_px > 0.5:
        out = out.filter(ImageFilter.GaussianBlur(radius=f_px))
    return out


def _write_segment_mask_matte(
    out_path: Path,
    width: int,
    height: int,
    shape: str,
    scale: float,
    invert: bool,
    feather: float,
    x_pct: float,
    y_pct: float,
    bg_hex: str,
) -> None:
    shape_luma = _draw_shape_alpha_luma(width, height, shape, scale, x_pct, y_pct, feather)
    matte_alpha = shape_luma if invert else ImageChops.invert(shape_luma)
    rgb = _hex_to_rgb(bg_hex)
    matte = Image.new("RGBA", (width, height), (rgb[0], rgb[1], rgb[2], 255))
    matte.putalpha(matte_alpha)
    matte.save(out_path, "PNG")


def _write_pip_cutout_assets(
    mask_path: Path,
    border_path: Path,
    width: int,
    height: int,
    shape: str,
    opacity: float,
    border_width: float,
    border_hex: str,
) -> None:
    alpha = _draw_shape_alpha_luma(width, height, shape, scale=1.0)
    op = max(0.2, min(1.0, float(opacity or 1.0)))
    if op < 0.995:
        alpha = alpha.point(lambda p: int(round(p * op)))
    alpha.save(mask_path, "PNG")

    bw = max(0, min(12, int(round(float(border_width or 0)))))
    border_img = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    if bw > 0 and (border_hex or "").lower() != "transparent":
        b_rgb = _hex_to_rgb(border_hex, (255, 255, 255))
        outer_mask = _draw_shape_alpha_luma(width, height, shape, scale=1.0)
        inner_scale = max(0.5, 1.0 - (bw * 2.4) / max(16.0, min(width, height)))
        inner_mask = _draw_shape_alpha_luma(width, height, shape, scale=inner_scale)
        ring_alpha = ImageChops.subtract(outer_mask, inner_mask)
        if op < 0.995:
            ring_alpha = ring_alpha.point(lambda p: int(round(p * op)))
        border_img = Image.new("RGBA", (width, height), (b_rgb[0], b_rgb[1], b_rgb[2], 255))
        border_img.putalpha(ring_alpha)
    border_img.save(border_path, "PNG")


def _format_ass_time(sec: float) -> str:
    total_cs = max(0, int(round(sec * 100)))
    cs = total_cs % 100
    total_s = total_cs // 100
    s = total_s % 60
    total_m = total_s // 60
    m = total_m % 60
    h = total_m // 60
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def _remap_words_to_timeline(
    words: List[CaptionWord],
    active_segments: List[TimelineSegment],
) -> List[Tuple[float, float, CaptionWord]]:
    """Project non-deleted transcript words onto active edited timeline timestamps."""
    remapped: List[Tuple[float, float, CaptionWord]] = []
    for seg in active_segments:
        for w in words:
            if w.deleted:
                continue
            if w.end_sec <= seg.source_start_sec or w.start_sec >= seg.source_end_sec:
                continue
            clipped_start = max(w.start_sec, seg.source_start_sec)
            clipped_end = min(w.end_sec, seg.source_end_sec)
            tl_start = seg.timeline_start_sec + (clipped_start - seg.source_start_sec) / max(seg.speed, 0.25)
            tl_end = seg.timeline_start_sec + (clipped_end - seg.source_start_sec) / max(seg.speed, 0.25)
            if tl_end - tl_start >= 0.05:
                remapped.append((round(tl_start, 3), round(tl_end, 3), w))
    return remapped


def build_ass_subtitles(
    blueprint: CompositionBlueprint,
    platform: TargetPlatform,
    target_w: int,
    target_h: int,
) -> str:
    """Generate ASS subtitle script respecting safe zones and platform caption style."""
    active_segments = [s for s in blueprint.timeline_segments if not s.excluded_by_user]
    remapped = _remap_words_to_timeline(blueprint.captions.words, active_segments)

    template = blueprint.captions.template_id
    if platform in (TargetPlatform.FACEBOOK_REELS, TargetPlatform.FACEBOOK_WATCH):
        template = "high_contrast_fb"

    font_size = max(36, int(target_h * 0.036))
    margin_v = int(target_h * (blueprint.canvas.safe_zone.bottom_pct / 100.0))
    margin_l = int(target_w * 0.07)
    margin_r = int(target_w * (blueprint.canvas.safe_zone.right_pct / 100.0))

    # ASS colors are &HAABBGGRR
    if template == "high_contrast_fb":
        border_style = 3  # Opaque background box for silent-first feeds
        outline = 12
        shadow = 0
        back_col = "&H20000000"
        primary_col = "&H00FFFFFF"
    elif template == "aesthetic_minimal":
        border_style = 1
        outline = 3
        shadow = 1
        back_col = "&H64000000"
        primary_col = "&H00F8FAFC"
    else:  # hormozi_punch / corporate_clean
        border_style = 1
        outline = 5
        shadow = 2
        back_col = "&H80000000"
        primary_col = "&H00FFFFFF"

    header = (
        "[Script Info]\n"
        "ScriptType: v4.00+\n"
        f"PlayResX: {target_w}\n"
        f"PlayResY: {target_h}\n"
        "WrapStyle: 2\n"
        "ScaledBorderAndShadow: yes\n\n"
        "[V4+ Styles]\n"
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, "
        "Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, "
        "Alignment, MarginL, MarginR, MarginV, Encoding\n"
        f"Style: Default,Arial,{font_size},{primary_col},&H000000FF,&H00000000,{back_col},"
        f"-1,0,0,0,100,100,0,0,{border_style},{outline},{shadow},2,{margin_l},{margin_r},{margin_v},1\n\n"
        "[Events]\n"
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n"
    )

    # Group words into punchy 3-word phrases for high readability
    lines: List[str] = []
    chunk_size = 3
    for i in range(0, len(remapped), chunk_size):
        chunk = remapped[i : i + chunk_size]
        if not chunk:
            continue
        start_str = _format_ass_time(chunk[0][0])
        end_str = _format_ass_time(chunk[-1][1])
        styled_tokens: List[str] = []
        for _, _, w in chunk:
            txt = w.text.replace("{", "").replace("}", "")
            if w.emphasis:
                styled_tokens.append(r"{\c&H0000E6FF&\b1}" + txt.upper() + r"{\r}")
            else:
                styled_tokens.append(txt)
        lines.append(f"Dialogue: 0,{start_str},{end_str},Default,,0,0,0,,{' '.join(styled_tokens)}")

    # Burn custom user text overlays & stickers cleanly at their configured (x_pct, y_pct)
    for ov in blueprint.overlays:
        s_t = _format_ass_time(ov.start_sec)
        e_t = _format_ass_time(max(ov.start_sec + 0.3, ov.end_sec))
        px = int(target_w * min(max(ov.x_pct, 10.0), 90.0) / 100.0)
        py = int(target_h * min(max(ov.y_pct, 10.0), 88.0) / 100.0)
        txt = ov.text.replace("{", "").replace("}", "")
        ov_fs = max(28, int(font_size * (ov.font_size / 15.0) * ov.scale))
        hex_raw = ov.color_hex.lstrip("#")
        ass_col = (
            f"&H00{hex_raw[4:6]}{hex_raw[2:4]}{hex_raw[0:2]}&"
            if len(hex_raw) == 6
            else "&H00FFFFFF&"
        )
        lines.append(
            f"Dialogue: 1,{s_t},{e_t},Default,,0,0,0,,{{\\an5\\pos({px},{py})\\b1\\c{ass_col}\\fs{ov_fs}}}"
            + txt
        )

    for st in blueprint.stickers:
        s_t = _format_ass_time(st.start_sec)
        e_t = _format_ass_time(max(st.start_sec + 0.3, st.end_sec))
        px = int(target_w * min(max(st.x_pct, 10.0), 90.0) / 100.0)
        py = int(target_h * min(max(st.y_pct, 10.0), 88.0) / 100.0)
        st_size = int(font_size * 0.95 * max(0.6, min(st.scale, 1.8)))
        st_text = (st.label or st.emoji).replace("{", "").replace("}", "")
        lines.append(
            f"Dialogue: 2,{s_t},{e_t},Default,,0,0,0,,{{\\an5\\pos({px},{py})\\b1\\fs{st_size}}}"
            + st_text
        )

    return header + "\n".join(lines) + "\n"


def render_blueprint_to_mp4(
    blueprint: CompositionBlueprint,
    clip_paths: Dict[str, Path],
    output_path: Path,
    platform: TargetPlatform,
    quality_preset: QualityPreset,
    resolution_tier: Optional[ResolutionTier] = None,
    fps_override: Optional[int] = None,
    codec: VideoCodec = VideoCodec.H264,
    bitrate_tier: BitrateTier = BitrateTier.HIGH,
    aspect_override: Optional[str] = None,
) -> Dict[str, float]:
    """
    Execute FFmpeg composition for a platform variant:
      - Cuts & stitches active timeline segments
      - Applies focal-point 9:16/16:9/4:5 framing and 1.15x punch-in zoom
      - Applies Contrast Adaptive Sharpening (cas)
      - Applies studio vocal EQ + micro-fades + -14 LUFS EBU R128 loudness normalization
      - Burns in ASS kinetic captions inside safe zones
    """
    ffmpeg_bin, ffprobe_bin = resolve_ffmpeg_binaries()
    active_segments = [s for s in blueprint.timeline_segments if not s.excluded_by_user]
    if not active_segments:
        raise ValueError("Cannot render blueprint with zero active timeline segments.")

    aspect_ratio = aspect_override or platform_aspect_ratio(platform)
    target_w, target_h, target_fps = canvas_dimensions(
        quality_preset,
        aspect_ratio,
        resolution_tier=resolution_tier,
        fps_override=fps_override,
    )

    # Map unique clip IDs to input indices (including optional PIP source clips)
    ordered_clip_ids: List[str] = []
    clip_has_audio: Dict[str, bool] = {}
    for seg in active_segments:
        if seg.clip_id not in ordered_clip_ids:
            if seg.clip_id not in clip_paths:
                raise FileNotFoundError(f"Missing media asset for clip_id={seg.clip_id}")
            ordered_clip_ids.append(seg.clip_id)
            meta = probe_video(clip_paths[seg.clip_id], ffmpeg_bin, ffprobe_bin)
            clip_has_audio[seg.clip_id] = bool(meta.get("has_audio", True))

    pip_items = list(getattr(blueprint, "pip_overlays", []) or [])[:4]
    for pip in pip_items:
        p_cid = getattr(pip, "source_clip_id", None)
        if p_cid and p_cid in clip_paths and p_cid not in ordered_clip_ids:
            ordered_clip_ids.append(p_cid)
            clip_has_audio[p_cid] = False

    input_idx = {cid: idx for idx, cid in enumerate(ordered_clip_ids)}

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="cutclip_render_") as tmpdir:
        tmp = Path(tmpdir)
        extra_image_inputs: List[Tuple[Path, float]] = []
        next_in_idx = len(ordered_clip_ids)

        filter_parts: List[str] = []
        concat_inputs: List[str] = []
        total_dur = 0.0

        for idx, seg in enumerate(active_segments):
            in_i = input_idx[seg.clip_id]
            seg_src_dur = max(0.05, round(seg.source_end_sec - seg.source_start_sec, 3))
            clamped_speed = max(0.25, min(20.0, float(seg.speed or 1.0)))
            seg_out_dur = max(0.05, round(seg_src_dur / clamped_speed, 3))
            total_dur += seg_out_dur

            zoom = max((kf.scale for kf in seg.zoom_keyframes), default=1.0)
            zoom = min(max(zoom, 1.0), 2.5)
            pre_w = max(2, int(round(target_w * zoom)) // 2 * 2)
            pre_h = max(2, int(round(target_h * zoom)) // 2 * 2)
            fx = seg.crop_focal_point.x
            fy = seg.crop_focal_point.y

            v_label = f"v{idx}"
            a_label = f"a{idx}"
            pts_factor = round(1.0 / clamped_speed, 5)

            v_steps: List[str] = [
                f"[{in_i}:v]trim=start={seg.source_start_sec:.3f}:end={seg.source_end_sec:.3f}",
                f"setpts={pts_factor}*(PTS-STARTPTS)",
            ]
            if getattr(seg, "reversed", False):
                v_steps.append("reverse")
            rot = int(getattr(seg, "rotation_deg", 0) or 0) % 360
            if rot == 90:
                v_steps.append("transpose=1")
            elif rot == 180:
                v_steps.append("hflip,vflip")
            elif rot == 270:
                v_steps.append("transpose=2")
            if getattr(seg, "flip_h", False):
                v_steps.append("hflip")
            if getattr(seg, "flip_v", False):
                v_steps.append("vflip")
            fine_rot = float(getattr(seg, "fine_rotate_deg", 0.0) or 0.0)
            if abs(fine_rot) > 0.5:
                rad = fine_rot * 3.14159265 / 180.0
                v_steps.append(f"rotate={rad:.4f}:fillcolor=black")

            crop_mode = getattr(seg, "crop_mode", "fill") or "fill"
            bg_hex = (getattr(blueprint.canvas, "background_hex", "#07090D") or "#07090D").lstrip("#")
            pad_color = f"0x{bg_hex}" if len(bg_hex) == 6 else "black"
            if crop_mode == "fit":
                v_steps.append(f"scale={target_w}:{target_h}:force_original_aspect_ratio=decrease:force_divisible_by=2")
                v_steps.append(f"pad={target_w}:{target_h}:(ow-iw)/2:(oh-ih)/2:{pad_color}")
            else:
                v_steps.append(f"scale={pre_w}:{pre_h}:force_original_aspect_ratio=increase:force_divisible_by=2")
                v_steps.append(f"crop={target_w}:{target_h}:(iw-ow)*{fx:.3f}:(ih-oh)*{fy:.3f}")

            v_steps.append(f"fps={target_fps},setsar=1")
            bri = max(-0.4, min(0.4, float(getattr(blueprint.profile, "brightness", 0.0) or 0.0)))
            con = max(0.5, min(1.8, float(getattr(blueprint.profile, "contrast", 1.0) or 1.0)))
            sat = max(0.0, min(2.0, float(getattr(blueprint.profile, "saturation", 1.0) or 1.0)))
            warm = max(-0.5, min(0.5, float(getattr(blueprint.profile, "warmth", 0.0) or 0.0)))
            vig = max(0.0, min(1.0, float(getattr(blueprint.profile, "vignette", 0.0) or 0.0)))
            fade_matte = max(0.0, min(0.5, float(getattr(blueprint.profile, "fade_matte", 0.0) or 0.0)))
            highlights = max(-0.4, min(0.4, float(getattr(blueprint.profile, "highlights", 0.0) or 0.0)))
            seg_opacity = max(0.1, min(1.0, float(getattr(seg, "opacity", 1.0) or 1.0)))
            if fade_matte > 0.01:
                bri = max(-0.4, min(0.4, bri + fade_matte * 0.25))
                con = max(0.5, con * (1.0 - fade_matte * 0.35))
            if abs(highlights) > 0.01:
                bri = max(-0.4, min(0.4, bri + highlights * 0.35))
            lut = getattr(seg, "clip_filter", None) or blueprint.profile.color_lut
            if lut in ("noir_bw.cube", "leica_mono.cube", "silver_halide.cube", "soft_gray.cube", "newsprint_bw.cube", "carbon_noir.cube"):
                sat = 0.0
                if lut in ("newsprint_bw.cube", "carbon_noir.cube", "noir_bw.cube"):
                    con = max(con, 1.15)
            elif lut in ("sepia_classic.cube", "polaroid_70s.cube", "faded_archive.cube"):
                sat = min(sat, 0.55) if lut == "sepia_classic.cube" else max(0.75, sat * 0.9)
                warm = max(warm, 0.28)
            elif lut in ("vivid_stage_pop.cube", "crisp_truecolor_food.cube", "tropical_boost.cube"):
                sat = max(sat, 1.2)
                con = max(con, 1.07)
            elif lut in ("golden_hour.cube", "desert_dune.cube", "golden_silk.cube", "pastel_peach.cube"):
                warm = max(warm, 0.22)
            elif lut in ("teal_orange_travel.cube", "tokyo_midnight.cube", "cyber_neon.cube", "imax_steel.cube", "nordic_cool.cube"):
                con = max(con, 1.08)
                if lut in ("imax_steel.cube", "nordic_cool.cube"):
                    warm = min(warm, -0.18)
            if abs(bri) > 0.01 or abs(con - 1.0) > 0.01 or abs(sat - 1.0) > 0.01:
                v_steps.append(f"eq=brightness={bri:.2f}:contrast={con:.2f}:saturation={sat:.2f}")
            if abs(warm) > 0.01:
                v_steps.append(f"colorbalance=rs={warm * 0.45:.2f}:bs={-warm * 0.45:.2f}")
            if vig > 0.02:
                v_steps.append(f"vignette=angle={vig * 0.65:.3f}")
            vfx_mode = getattr(seg, "clip_video_fx", None) or getattr(blueprint.profile, "video_fx", "none") or "none"
            if vfx_mode == "vhs_98":
                v_steps.append("noise=alls=14:allf=t+u,eq=saturation=0.82:contrast=1.08")
            elif vfx_mode == "glitch":
                v_steps.append("rgbashift=rh=4:bh=-4")
            elif vfx_mode == "sunbeam":
                v_steps.append("colorbalance=rs=0.14:gs=0.06:bs=-0.10")
            elif vfx_mode == "cinema_grain":
                v_steps.append("noise=alls=9:allf=t")
            elif vfx_mode == "neon_edge":
                v_steps.append("eq=saturation=1.35:contrast=1.14")
            elif vfx_mode == "sparkle_bokeh":
                v_steps.append("eq=brightness=0.05:saturation=1.18")
            elif vfx_mode == "cinema_bars":
                bar_h = max(24, int(target_h * 0.11))
                v_steps.append(f"drawbox=x=0:y=0:w=iw:h={bar_h}:color=black:t=fill")
                v_steps.append(f"drawbox=x=0:y=ih-{bar_h}:w=iw:h={bar_h}:color=black:t=fill")
            elif vfx_mode == "rec_hud":
                v_steps.append("eq=contrast=1.06:saturation=0.95")
            if blueprint.profile.ai_sharpen:
                v_steps.append("cas=strength=0.25")
            if seg_opacity < 0.99:
                v_steps.append(f"colorlevels=romax={seg_opacity:.2f}:gomax={seg_opacity:.2f}:bomax={seg_opacity:.2f}")
            seg_fade_in = float(getattr(seg, "fade_in_sec", 0.0) or 0.0)
            seg_fade_out = float(getattr(seg, "fade_out_sec", 0.0) or 0.0)
            if (getattr(seg, "animation_in", "none") == "fade_in" or seg_fade_in > 0.05) and seg_out_dur >= 0.4:
                d_in = min(max(seg_fade_in, 0.35), seg_out_dur * 0.45)
                v_steps.append(f"fade=t=in:st=0:d={d_in:.2f}")
            if seg_fade_out > 0.05 and seg_out_dur >= 0.4:
                d_out = min(seg_fade_out, seg_out_dur * 0.45)
                st_out = max(0.0, seg_out_dur - d_out)
                v_steps.append(f"fade=t=out:st={st_out:.2f}:d={d_out:.2f}")

            # True geometric anti-aliased segment mask matte (circle, oval, frame, diamond, arch, heart, star, split)
            mask_shape = getattr(seg, "mask_shape", "none") or "none"
            if mask_shape != "none":
                m_scale = max(0.2, min(1.0, float(getattr(seg, "mask_scale", 1.0) or 1.0)))
                m_inv = bool(getattr(seg, "mask_invert", False))
                m_feather = float(getattr(seg, "mask_feather", 0.0) or 0.0)
                m_xp = float(getattr(seg, "mask_x_pct", 50.0) or 50.0)
                m_yp = float(getattr(seg, "mask_y_pct", 50.0) or 50.0)
                mask_png = tmp / f"mask_seg_{idx}.png"
                _write_segment_mask_matte(
                    mask_png,
                    target_w,
                    target_h,
                    mask_shape,
                    m_scale,
                    m_inv,
                    m_feather,
                    m_xp,
                    m_yp,
                    getattr(blueprint.canvas, "background_hex", "#07090D") or "#07090D",
                )
                mask_in_idx = next_in_idx
                next_in_idx += 1
                extra_image_inputs.append((mask_png, seg_out_dur + 0.1))
                v_base_label = f"v{idx}_pre"
                filter_parts.append(",".join(v_steps) + f"[{v_base_label}]")
                filter_parts.append(
                    f"[{v_base_label}][{mask_in_idx}:v]overlay=0:0:shortest=1[{v_label}]"
                )
            else:
                v_chain = ",".join(v_steps) + f"[{v_label}]"
                filter_parts.append(v_chain)

            seg_vol = 0.0 if blueprint.audio_mix.vocal_chain.mute else float(
                getattr(seg, "volume", 1.0) * blueprint.audio_mix.vocal_chain.volume
            )
            seg_vol = max(0.0, min(2.0, seg_vol))
            if clip_has_audio[seg.clip_id]:
                fade_d = min(0.025, seg_out_dur / 4.0)
                fade_out_st = max(0.0, seg_out_dur - fade_d)
                vfx_audio = getattr(blueprint.audio_mix.vocal_chain, "voice_fx", "original") or "original"
                voice_fx_steps: List[str] = []
                if vfx_audio == "chipmunk":
                    voice_fx_steps = ["asetrate=48000*1.28", "aresample=48000", "atempo=0.78125"]
                elif vfx_audio == "deep":
                    voice_fx_steps = ["asetrate=48000*0.78", "aresample=48000", "atempo=1.28205"]
                elif vfx_audio == "echo":
                    voice_fx_steps = ["aecho=0.8:0.88:120:0.45"]
                elif vfx_audio == "radio":
                    voice_fx_steps = ["highpass=f=350", "lowpass=f=3200"]
                elif vfx_audio == "robot":
                    voice_fx_steps = ["aecho=0.8:0.88:14:0.55", "highpass=f=220"]
                a_steps = [
                    f"[{in_i}:a]atrim=start={seg.source_start_sec:.3f}:end={seg.source_end_sec:.3f}",
                    "asetpts=PTS-STARTPTS",
                    *(["areverse"] if getattr(seg, "reversed", False) else []),
                    *_build_atempo_filters(clamped_speed),
                    *voice_fx_steps,
                    f"volume={seg_vol:.2f}",
                    f"afade=t=in:st=0:d={fade_d:.3f}",
                    f"afade=t=out:st={fade_out_st:.3f}:d={fade_d:.3f}",
                    f"aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[{a_label}]",
                ]
                a_chain = ",".join(a_steps)
            else:
                a_chain = (
                    f"anullsrc=r=48000:cl=stereo:d={seg_out_dur:.3f}[{a_label}]"
                )
            filter_parts.append(a_chain)
            concat_inputs.append(f"[{v_label}][{a_label}]")

        n_segs = len(active_segments)
        filter_parts.append(f"{''.join(concat_inputs)}concat=n={n_segs}:v=1:a=1[v_cat][a_cat]")
        cur_v = "v_cat"

        # Canvas inset padding + frame borders
        bg_pad = max(0, min(24, int(getattr(blueprint.canvas, "background_padding", 0) or 0)))
        if bg_pad > 0:
            scale_pad = bg_pad * 2
            inner_w = max(64, (target_w - scale_pad * 2) // 2 * 2)
            inner_h = max(64, (target_h - scale_pad * 2) // 2 * 2)
            pad_bg = (getattr(blueprint.canvas, "background_hex", "#07090D") or "#07090D").lstrip("#")
            pad_c = f"0x{pad_bg}" if len(pad_bg) == 6 else "black"
            next_v = "v_pad"
            filter_parts.append(
                f"[{cur_v}]scale={inner_w}:{inner_h}:force_original_aspect_ratio=decrease:force_divisible_by=2,"
                f"pad={target_w}:{target_h}:(ow-iw)/2:(oh-ih)/2:{pad_c}[{next_v}]"
            )
            cur_v = next_v

        frame_style = getattr(blueprint.canvas, "frame_style", "none") or "none"
        if frame_style == "neon":
            next_v = "v_frm"
            filter_parts.append(f"[{cur_v}]drawbox=x=0:y=0:w=iw:h=ih:color=0x22d3ee:t=10[{next_v}]")
            cur_v = next_v
        elif frame_style == "polaroid":
            next_v = "v_frm"
            filter_parts.append(
                f"[{cur_v}]drawbox=x=0:y=0:w=iw:h=ih:color=0xfafaf9:t=18,"
                f"drawbox=x=0:y=ih-48:w=iw:h=48:color=0xfafaf9:t=fill[{next_v}]"
            )
            cur_v = next_v
        elif frame_style == "cinema":
            next_v = "v_frm"
            bar_f = max(24, int(target_h * 0.08))
            filter_parts.append(
                f"[{cur_v}]drawbox=x=0:y=0:w=iw:h={bar_f}:color=black:t=fill,"
                f"drawbox=x=0:y=ih-{bar_f}:w=iw:h={bar_f}:color=black:t=fill[{next_v}]"
            )
            cur_v = next_v

        # Enhanced time-scoped PIP overlays (source clip, flip, shape alpha cutout, border, rotation, opacity)
        for p_idx, pip in enumerate(pip_items):
            pw = max(64, int(target_w * 0.28 * max(0.5, min(2.4, float(pip.scale or 1.0)))) // 2 * 2)
            p_shape = getattr(pip, "shape", "rounded") or "rounded"
            ph = (
                pw
                if p_shape in ("circle", "diamond", "heart")
                else max(48, int(pw * (0.68 if p_shape == "pill" else 1.25)) // 2 * 2)
            )
            cx_px = int(round(target_w * float(pip.x_pct) / 100.0))
            cy_px = int(round(target_h * float(pip.y_pct) / 100.0))
            p_st = max(0.0, float(pip.start_sec or 0.0))
            p_en = max(p_st + 0.2, float(pip.end_sec or total_dur or 5.0))
            p_op = max(0.2, min(1.0, float(getattr(pip, "opacity", 1.0) or 1.0)))
            p_bw = float(getattr(pip, "border_width", 2.0) or 0.0)
            p_bcol = getattr(pip, "border_color", "#ffffff") or "#ffffff"
            p_rot = float(getattr(pip, "rotation_deg", 0.0) or 0.0)

            alpha_png = tmp / f"pip_alpha_{p_idx}.png"
            border_png = tmp / f"pip_border_{p_idx}.png"
            _write_pip_cutout_assets(alpha_png, border_png, pw, ph, p_shape, p_op, p_bw, p_bcol)

            alpha_in_idx = next_in_idx
            border_in_idx = next_in_idx + 1
            next_in_idx += 2
            pip_dur = max(0.5, total_dur + 0.2)
            extra_image_inputs.append((alpha_png, pip_dur))
            extra_image_inputs.append((border_png, pip_dur))

            main_branch = f"v_pm_{p_idx}"
            pip_src = f"v_ps_{p_idx}"
            pip_scaled = f"v_psc_{p_idx}"
            pip_rgba = f"v_prgba_{p_idx}"
            pip_masked = f"v_pmsk_{p_idx}"
            pip_bordered = f"v_pbrd_{p_idx}"
            pip_out = f"v_pip_{p_idx}"

            p_cid = getattr(pip, "source_clip_id", None)
            if p_cid and p_cid in input_idx:
                p_clip_in = input_idx[p_cid]
                filter_parts.append(f"[{cur_v}]null[{main_branch}]")
                pip_scale_steps = [
                    f"[{p_clip_in}:v]trim=duration={pip_dur:.3f},setpts=PTS-STARTPTS,fps={target_fps},setsar=1",
                ]
            else:
                filter_parts.append(f"[{cur_v}]split=2[{main_branch}][{pip_src}]")
                pip_scale_steps = [f"[{pip_src}]null"]

            if getattr(pip, "flip_h", False):
                pip_scale_steps.append("hflip")
            if getattr(pip, "flip_v", False):
                pip_scale_steps.append("vflip")
            pip_scale_steps.append(f"scale={pw}:{ph}:force_original_aspect_ratio=increase:force_divisible_by=2")
            pip_scale_steps.append(f"crop={pw}:{ph},format=rgba")
            filter_parts.append(",".join(pip_scale_steps) + f"[{pip_scaled}]")
            filter_parts.append(f"[{alpha_in_idx}:v]format=gray[{pip_rgba}]")
            filter_parts.append(f"[{pip_scaled}][{pip_rgba}]alphamerge[{pip_masked}]")
            if p_bw > 0 and p_bcol.lower() != "transparent":
                filter_parts.append(f"[{pip_masked}][{border_in_idx}:v]overlay=0:0:shortest=1[{pip_bordered}]")
            else:
                filter_parts.append(f"[{pip_masked}]null[{pip_bordered}]")

            if abs(p_rot % 360.0) > 0.5:
                rad = p_rot * math.pi / 180.0
                pip_rot_lbl = f"v_prot_{p_idx}"
                filter_parts.append(
                    f"[{pip_bordered}]rotate={rad:.4f}:c=none:ow=rotw({rad:.4f}):oh=roth({rad:.4f})[{pip_rot_lbl}]"
                )
                pip_final_src = pip_rot_lbl
            else:
                pip_final_src = pip_bordered

            filter_parts.append(
                f"[{main_branch}][{pip_final_src}]"
                f"overlay=x='max(0,min(W-w,{cx_px}-w/2))':y='max(0,min(H-h,{cy_px}-h/2))':"
                f"enable='between(t,{p_st:.2f},{p_en:.2f})':shortest=1[{pip_out}]"
            )
            cur_v = pip_out

        # Studio vocal warmth EQ + compressor + -14 LUFS normalization
        filter_parts.append(
            "[a_cat]"
            "highpass=f=80,"
            "equalizer=f=220:t=q:w=1.2:g=2.0,"
            "equalizer=f=4000:t=q:w=1.2:g=2.5,"
            "acompressor=threshold=-18dB:ratio=3:attack=10:release=120,"
            "loudnorm=I=-14:TP=-1.0:LRA=11"
            "[a_master]"
        )

        ass_content = build_ass_subtitles(blueprint, platform, target_w, target_h)
        has_dialogues = getattr(blueprint.captions, "enabled", True) and ("Dialogue:" in ass_content)
        if has_dialogues:
            (tmp / "captions.ass").write_text(ass_content, encoding="utf-8")
            filter_parts.append(f"[{cur_v}]ass=captions.ass[v_master]")
            v_map = "[v_master]"
        else:
            v_map = f"[{cur_v}]"

        vcodec = "libx265" if codec == VideoCodec.H265 else "libx264"
        crf_val = "15" if bitrate_tier == BitrateTier.MASTER else "22" if bitrate_tier == BitrateTier.STANDARD else "18"

        cmd: List[str] = [ffmpeg_bin, "-y"]
        for cid in ordered_clip_ids:
            cmd.extend(["-i", str(clip_paths[cid])])
        for img_path, img_dur in extra_image_inputs:
            cmd.extend(["-loop", "1", "-framerate", str(target_fps), "-t", f"{img_dur:.3f}", "-i", str(img_path)])

        cmd.extend(
            [
                "-filter_complex",
                ";".join(filter_parts),
                "-map",
                v_map,
                "-map",
                "[a_master]",
                "-c:v",
                vcodec,
                "-preset",
                "fast",
                "-crf",
                crf_val,
                "-pix_fmt",
                "yuv420p",
                "-c:a",
                "aac",
                "-b:a",
                "256k",
                "-movflags",
                "+faststart",
                str(output_path),
            ]
        )

        proc = subprocess.run(cmd, cwd=str(tmp), stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
        if proc.returncode != 0:
            raise RuntimeError(f"FFmpeg render failed ({proc.returncode}):\n{proc.stderr.strip()}")

    out_meta = probe_video(output_path, ffmpeg_bin, ffprobe_bin)
    return {
        "duration_sec": out_meta["duration_sec"],
        "file_size_bytes": output_path.stat().st_size,
        "width": out_meta["width"],
        "height": out_meta["height"],
    }
