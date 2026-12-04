"""FFmpeg-based 4K/1080p video composition renderer with ASS kinetic captions and studio audio."""

from __future__ import annotations

import subprocess
import tempfile
from pathlib import Path
from typing import Dict, List, Optional, Tuple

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

    # Map unique clip IDs to input indices
    ordered_clip_ids: List[str] = []
    clip_has_audio: Dict[str, bool] = {}
    for seg in active_segments:
        if seg.clip_id not in ordered_clip_ids:
            if seg.clip_id not in clip_paths:
                raise FileNotFoundError(f"Missing media asset for clip_id={seg.clip_id}")
            ordered_clip_ids.append(seg.clip_id)
            meta = probe_video(clip_paths[seg.clip_id], ffmpeg_bin, ffprobe_bin)
            clip_has_audio[seg.clip_id] = bool(meta.get("has_audio", True))

    input_idx = {cid: idx for idx, cid in enumerate(ordered_clip_ids)}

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

        crop_mode = getattr(seg, "crop_mode", "fill") or "fill"
        if crop_mode == "fit":
            v_steps.append(f"scale={target_w}:{target_h}:force_original_aspect_ratio=decrease:force_divisible_by=2")
            v_steps.append(f"pad={target_w}:{target_h}:(ow-iw)/2:(oh-ih)/2:black")
        else:
            v_steps.append(f"scale={pre_w}:{pre_h}:force_original_aspect_ratio=increase:force_divisible_by=2")
            v_steps.append(f"crop={target_w}:{target_h}:(iw-ow)*{fx:.3f}:(ih-oh)*{fy:.3f}")

        v_steps.append(f"fps={target_fps},setsar=1")
        bri = max(-0.4, min(0.4, float(getattr(blueprint.profile, "brightness", 0.0) or 0.0)))
        con = max(0.5, min(1.8, float(getattr(blueprint.profile, "contrast", 1.0) or 1.0)))
        sat = max(0.0, min(2.0, float(getattr(blueprint.profile, "saturation", 1.0) or 1.0)))
        warm = max(-0.5, min(0.5, float(getattr(blueprint.profile, "warmth", 0.0) or 0.0)))
        vig = max(0.0, min(1.0, float(getattr(blueprint.profile, "vignette", 0.0) or 0.0)))
        lut = blueprint.profile.color_lut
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
        if blueprint.profile.ai_sharpen:
            v_steps.append("cas=strength=0.25")
        if getattr(seg, "animation_in", "none") == "fade_in" and seg_out_dur >= 0.4:
            v_steps.append("fade=t=in:st=0:d=0.35")
        v_chain = ",".join(v_steps) + f"[{v_label}]"
        filter_parts.append(v_chain)

        seg_vol = 0.0 if blueprint.audio_mix.vocal_chain.mute else float(
            getattr(seg, "volume", 1.0) * blueprint.audio_mix.vocal_chain.volume
        )
        seg_vol = max(0.0, min(2.0, seg_vol))
        if clip_has_audio[seg.clip_id]:
            fade_d = min(0.025, seg_out_dur / 4.0)
            fade_out_st = max(0.0, seg_out_dur - fade_d)
            a_steps = [
                f"[{in_i}:a]atrim=start={seg.source_start_sec:.3f}:end={seg.source_end_sec:.3f}",
                "asetpts=PTS-STARTPTS",
                *_build_atempo_filters(clamped_speed),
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
    has_dialogues = "Dialogue:" in ass_content

    output_path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="cutclip_render_") as tmpdir:
        tmp = Path(tmpdir)
        if has_dialogues:
            (tmp / "captions.ass").write_text(ass_content, encoding="utf-8")
            filter_parts.append("[v_cat]ass=captions.ass[v_master]")
            v_map = "[v_master]"
        else:
            v_map = "[v_cat]"

        vcodec = "libx265" if codec == VideoCodec.H265 else "libx264"
        crf_val = "15" if bitrate_tier == BitrateTier.MASTER else "22" if bitrate_tier == BitrateTier.STANDARD else "18"

        cmd: List[str] = [ffmpeg_bin, "-y"]
        for cid in ordered_clip_ids:
            cmd.extend(["-i", str(clip_paths[cid])])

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
