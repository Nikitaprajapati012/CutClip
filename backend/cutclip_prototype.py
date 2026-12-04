#!/usr/bin/env python3
"""
CutClip Prototype Pipeline (v1.0)

Takes a raw video file, extracts 16kHz mono WAV audio via FFmpeg, runs Whisper
(faster-whisper, openai-whisper, or OpenAI Whisper API) for word-level timestamps,
detects silences (>350ms pauses) via FFmpeg silencedetect + speech gaps, computes
pattern-interrupt zoom keyframes (every 2.5s), selects a 3-second viral hook,
and outputs a CutClip Composition Blueprint (EDL JSON).

Includes `--demo` mode to generate a synthetic test video with speech-like audio
and silence pauses via FFmpeg so the full pipeline can be tested without external media.
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import uuid
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple


# ---------------------------------------------------------------------------
# FFmpeg Discovery & Media Probing
# ---------------------------------------------------------------------------

def resolve_ffmpeg_binaries() -> Tuple[str, Optional[str]]:
    """Locate ffmpeg and ffprobe binaries from PATH, scratch/bin, or imageio_ffmpeg."""
    ffmpeg_bin = shutil.which("ffmpeg")
    ffprobe_bin = shutil.which("ffprobe")

    scratch_ffmpeg = Path("/Users/nikita/.gemini/antigravity/scratch/bin/ffmpeg")
    if not ffmpeg_bin and scratch_ffmpeg.exists():
        ffmpeg_bin = str(scratch_ffmpeg)

    if not ffmpeg_bin:
        try:
            import imageio_ffmpeg  # type: ignore

            ffmpeg_bin = imageio_ffmpeg.get_ffmpeg_exe()
        except Exception:
            pass

    if not ffmpeg_bin:
        raise FileNotFoundError(
            "ffmpeg binary not found. Install ffmpeg or `pip install imageio-ffmpeg`."
        )

    if not ffprobe_bin and ffmpeg_bin:
        candidate = Path(ffmpeg_bin).with_name("ffprobe")
        if candidate.exists():
            ffprobe_bin = str(candidate)

    return ffmpeg_bin, ffprobe_bin


def run_cmd(cmd: List[str]) -> subprocess.CompletedProcess:
    """Execute a subprocess command and raise a descriptive error on failure."""
    proc = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
    if proc.returncode != 0:
        raise RuntimeError(
            f"Command failed ({proc.returncode}): {' '.join(cmd)}\n{proc.stderr.strip()}"
        )
    return proc


def probe_video(video_path: Path, ffmpeg_bin: str, ffprobe_bin: Optional[str]) -> Dict[str, Any]:
    """Return duration, width, height, and fps for the input video."""
    if ffprobe_bin:
        cmd = [
            ffprobe_bin,
            "-v",
            "quiet",
            "-print_format",
            "json",
            "-show_format",
            "-show_streams",
            str(video_path),
        ]
        proc = run_cmd(cmd)
        data = json.loads(proc.stdout)
        v_stream = next(
            (s for s in data.get("streams", []) if s.get("codec_type") == "video"), {}
        )
        fps_raw = v_stream.get("r_frame_rate", "30/1")
        num, den = (int(x) for x in fps_raw.split("/")) if "/" in fps_raw else (30, 1)
        return {
            "duration_sec": float(data.get("format", {}).get("duration", 0.0)),
            "width": int(v_stream.get("width", 1080)),
            "height": int(v_stream.get("height", 1920)),
            "fps": round(num / max(den, 1), 2),
        }

    # Fallback: parse `ffmpeg -i` stderr when ffprobe is unavailable
    proc = subprocess.run(
        [ffmpeg_bin, "-i", str(video_path)],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    stderr = proc.stderr
    dur_match = re.search(r"Duration:\s*(\d+):(\d+):(\d+\.\d+)", stderr)
    duration = 0.0
    if dur_match:
        h, m, s = dur_match.groups()
        duration = int(h) * 3600 + int(m) * 60 + float(s)

    res_match = re.search(r"Video:.*?(\d{3,5})x(\d{3,5})", stderr)
    width = int(res_match.group(1)) if res_match else 1080
    height = int(res_match.group(2)) if res_match else 1920

    fps_match = re.search(r"(\d+(?:\.\d+)?)\s*fps", stderr)
    fps = float(fps_match.group(1)) if fps_match else 30.0

    return {
        "duration_sec": round(duration, 3),
        "width": width,
        "height": height,
        "fps": fps,
    }


def extract_audio_wav(video_path: Path, wav_path: Path, ffmpeg_bin: str) -> None:
    """Extract 16kHz mono PCM WAV required by Whisper and VAD pipelines."""
    run_cmd(
        [
            ffmpeg_bin,
            "-y",
            "-i",
            str(video_path),
            "-vn",
            "-acodec",
            "pcm_s16le",
            "-ar",
            "16000",
            "-ac",
            "1",
            str(wav_path),
        ]
    )


# ---------------------------------------------------------------------------
# Silence Detection & Whisper Transcription
# ---------------------------------------------------------------------------

@dataclass
class WordToken:
    word_id: str
    text: str
    start_sec: float
    end_sec: float
    confidence: float = 0.95


def detect_silences_ffmpeg(
    wav_path: Path,
    ffmpeg_bin: str,
    noise_db: float = -35.0,
    min_silence_sec: float = 0.35,
) -> List[Tuple[float, float]]:
    """Detect silent intervals (>min_silence_sec) using FFmpeg silencedetect."""
    proc = subprocess.run(
        [
            ffmpeg_bin,
            "-i",
            str(wav_path),
            "-af",
            f"silencedetect=noise={noise_db}dB:d={min_silence_sec}",
            "-f",
            "null",
            "-",
        ],
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )

    silences: List[Tuple[float, float]] = []
    current_start: Optional[float] = None
    for line in proc.stderr.splitlines():
        start_m = re.search(r"silence_start:\s*([\d.]+)", line)
        if start_m:
            current_start = float(start_m.group(1))
        end_m = re.search(r"silence_end:\s*([\d.]+)", line)
        if end_m and current_start is not None:
            silences.append((round(current_start, 3), round(float(end_m.group(1)), 3)))
            current_start = None
    return silences


def transcribe_with_whisper(
    wav_path: Path,
    model_size: str = "base",
    language: Optional[str] = None,
) -> Tuple[List[WordToken], str]:
    """
    Transcribe audio with word-level timestamps using:
      1. faster-whisper (preferred local)
      2. openai-whisper (local fallback)
      3. OpenAI Whisper API (if OPENAI_API_KEY is set)
    Returns (words, backend_used).
    """
    # 1) Try faster-whisper
    try:
        from faster_whisper import WhisperModel  # type: ignore

        model = WhisperModel(model_size, device="cpu", compute_type="int8")
        segments, _ = model.transcribe(
            str(wav_path), word_timestamps=True, language=language
        )
        words: List[WordToken] = []
        idx = 1
        for seg in segments:
            for w in getattr(seg, "words", []) or []:
                words.append(
                    WordToken(
                        word_id=f"w_{idx:04d}",
                        text=w.word.strip(),
                        start_sec=round(float(w.start), 3),
                        end_sec=round(float(w.end), 3),
                        confidence=round(float(getattr(w, "probability", 0.95)), 3),
                    )
                )
                idx += 1
        return words, f"faster-whisper:{model_size}"
    except ImportError:
        pass

    # 2) Try openai-whisper
    try:
        import whisper  # type: ignore

        model = whisper.load_model(model_size)
        result = model.transcribe(
            str(wav_path), word_timestamps=True, language=language
        )
        words = []
        idx = 1
        for seg in result.get("segments", []):
            for w in seg.get("words", []):
                words.append(
                    WordToken(
                        word_id=f"w_{idx:04d}",
                        text=str(w["word"]).strip(),
                        start_sec=round(float(w["start"]), 3),
                        end_sec=round(float(w["end"]), 3),
                        confidence=round(float(w.get("probability", 0.95)), 3),
                    )
                )
                idx += 1
        return words, f"openai-whisper:{model_size}"
    except ImportError:
        pass

    # 3) Try OpenAI REST API if OPENAI_API_KEY is configured
    api_key = os.environ.get("OPENAI_API_KEY")
    if api_key:
        import requests

        with open(wav_path, "rb") as f:
            resp = requests.post(
                "https://api.openai.com/v1/audio/transcriptions",
                headers={"Authorization": f"Bearer {api_key}"},
                files={"file": (wav_path.name, f, "audio/wav")},
                data={
                    "model": "whisper-1",
                    "response_format": "verbose_json",
                    "timestamp_granularities[]": "word",
                },
                timeout=120,
            )
        resp.raise_for_status()
        payload = resp.json()
        words = [
            WordToken(
                word_id=f"w_{i:04d}",
                text=str(w["word"]).strip(),
                start_sec=round(float(w["start"]), 3),
                end_sec=round(float(w["end"]), 3),
                confidence=0.95,
            )
            for i, w in enumerate(payload.get("words", []), start=1)
        ]
        return words, "openai-api:whisper-1"

    return [], "none"


# ---------------------------------------------------------------------------
# Cut & EDL Blueprint Builder
# ---------------------------------------------------------------------------

FILLER_WORDS = {"um", "uh", "erm", "ah", "like", "you know"}


def invert_silences_to_speech_cuts(
    duration_sec: float,
    silences: List[Tuple[float, float]],
    pad_sec: float = 0.04,
    min_segment_sec: float = 0.30,
) -> List[Tuple[float, float]]:
    """Convert silent intervals into kept speech segments with micro-padding."""
    if not silences:
        return [(0.0, round(duration_sec, 3))]

    kept: List[Tuple[float, float]] = []
    cursor = 0.0
    for s_start, s_end in sorted(silences):
        seg_end = min(duration_sec, s_start + pad_sec)
        if seg_end - cursor >= min_segment_sec:
            kept.append((round(cursor, 3), round(seg_end, 3)))
        cursor = max(cursor, s_end - pad_sec)

    if duration_sec - cursor >= min_segment_sec:
        kept.append((round(cursor, 3), round(duration_sec, 3)))

    # Merge overlapping segments produced by padding
    merged: List[Tuple[float, float]] = []
    for start, end in kept:
        if merged and start <= merged[-1][1] + 0.05:
            merged[-1] = (merged[-1][0], max(merged[-1][1], end))
        else:
            merged.append((start, end))
    return merged


def build_composition_blueprint(
    video_path: Path,
    meta: Dict[str, Any],
    silences: List[Tuple[float, float]],
    words: List[WordToken],
    whisper_backend: str,
    category: str = "mini_vlog",
    aspect_ratio: str = "9:16",
    min_silence_sec: float = 0.35,
) -> Dict[str, Any]:
    """Assemble a schema-compliant CutClip Composition Blueprint (EDL JSON)."""
    duration_sec = meta["duration_sec"]
    speech_cuts = invert_silences_to_speech_cuts(duration_sec, silences)

    # Filter out filler words from captions
    clean_words = [
        w for w in words if w.text.lower().strip(".,!?") not in FILLER_WORDS
    ]

    # Pick a 3-second viral hook candidate (longest dense speech segment)
    hook_seg = max(speech_cuts, key=lambda c: min(3.0, c[1] - c[0])) if speech_cuts else (0.0, min(3.0, duration_sec))
    hook_start = hook_seg[0]
    hook_end = round(min(hook_seg[1], hook_start + 3.0), 3)
    hook_words = [
        w.text for w in clean_words if w.start_sec >= hook_start and w.end_sec <= hook_end
    ]

    # Map kept source segments onto a tight continuous timeline with 2.5s zoom interrupts
    timeline_segments: List[Dict[str, Any]] = []
    timeline_cursor = 0.0

    # Prepend viral hook teaser if video is > 6 seconds
    if duration_sec > 6.0 and (hook_end - hook_start) >= 1.0:
        hook_dur = round(hook_end - hook_start, 3)
        timeline_segments.append(
            {
                "segment_id": "seg_hook_000",
                "clip_id": video_path.name,
                "is_hook": True,
                "source_start_sec": hook_start,
                "source_end_sec": hook_end,
                "timeline_start_sec": 0.0,
                "timeline_end_sec": hook_dur,
                "speed": 1.0,
                "crop_focal_point": {"x": 0.5, "y": 0.35},
                "zoom_keyframes": [
                    {"at_sec": 0.0, "scale": 1.15, "easing": "punch"}
                ],
                "transition_in": "hard_cut",
                "sfx_cue": "whoosh",
                "b_roll_overlay": None,
                "excluded_by_user": False,
            }
        )
        timeline_cursor = hook_dur

    for idx, (src_start, src_end) in enumerate(speech_cuts, start=1):
        seg_dur = round(src_end - src_start, 3)
        if seg_dur <= 0:
            continue
        zoom_keyframes = [{"at_sec": 0.0, "scale": 1.0 if idx % 2 == 1 else 1.15, "easing": "punch"}]
        # Add 2.5s pattern interrupts inside longer segments
        t = 2.5
        while t < seg_dur - 0.5:
            scale = 1.15 if int(t / 2.5) % 2 == 1 else 1.0
            zoom_keyframes.append({"at_sec": round(t, 2), "scale": scale, "easing": "ease_in_out"})
            t += 2.5

        timeline_segments.append(
            {
                "segment_id": f"seg_{idx:03d}",
                "clip_id": video_path.name,
                "is_hook": False,
                "source_start_sec": src_start,
                "source_end_sec": src_end,
                "timeline_start_sec": round(timeline_cursor, 3),
                "timeline_end_sec": round(timeline_cursor + seg_dur, 3),
                "speed": 1.0,
                "crop_focal_point": {"x": 0.5, "y": 0.35},
                "zoom_keyframes": zoom_keyframes,
                "transition_in": "crossfade_100ms" if idx > 1 else "hard_cut",
                "sfx_cue": "pop" if idx % 3 == 0 else None,
                "b_roll_overlay": None,
                "excluded_by_user": False,
            }
        )
        timeline_cursor = round(timeline_cursor + seg_dur, 3)

    width, height = (2160, 3840) if aspect_ratio == "9:16" else (3840, 2160)
    project_id = str(uuid.uuid4())

    return {
        "blueprint_id": str(uuid.uuid4()),
        "project_id": project_id,
        "version": 1,
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "analysis_metadata": {
            "source_file": str(video_path),
            "source_duration_sec": duration_sec,
            "edited_duration_sec": round(timeline_cursor, 3),
            "silence_threshold_sec": min_silence_sec,
            "silences_removed_count": len(silences),
            "whisper_backend": whisper_backend,
            "detected_silences": [
                {"start_sec": s, "end_sec": e, "duration_sec": round(e - s, 3)}
                for s, e in silences
            ],
        },
        "profile": {
            "category": category,
            "pacing_style": "viral_fast",
            "loop_enabled": True,
            "color_lut": "cutclip_crystal_rec709.cube",
            "ai_sharpen": True,
        },
        "canvas": {
            "aspect_ratio": aspect_ratio,
            "width": width,
            "height": height,
            "fps": 60,
            "safe_zone": {"top_pct": 14.0, "bottom_pct": 22.0, "right_pct": 18.0},
        },
        "viral_hook": {
            "enabled": duration_sec > 6.0,
            "source_clip_id": video_path.name,
            "source_start_sec": hook_start,
            "source_end_sec": hook_end,
            "hook_text": " ".join(hook_words) if hook_words else "(Visual/Audio Hook Segment)",
            "hook_type": "curiosity",
        },
        "timeline_segments": timeline_segments,
        "captions": {
            "template_id": "hormozi_punch",
            "font_family": "Montserrat-ExtraBold",
            "position_y_pct": 68.0,
            "words": [
                {
                    "word_id": w.word_id,
                    "text": w.text,
                    "start_sec": w.start_sec,
                    "end_sec": w.end_sec,
                    "emphasis": len(w.text) >= 6,
                    "color_hex": "#FFE600" if len(w.text) >= 6 else "#FFFFFF",
                    "emoji": None,
                    "deleted": False,
                }
                for w in clean_words
            ],
        },
        "audio_mix": {
            "vocal_chain": {
                "denoise_model": "deepfilternet3",
                "eq_preset": "studio_warmth_presence",
                "target_lufs": -14.0,
                "true_peak_db": -1.0,
                "gain_db": 0.0,
            },
            "bg_music": {
                "track_id": "lofi_indie_01",
                "genre": "Upbeat Lo-Fi",
                "bpm": 104,
                "base_volume": 0.14,
                "ducked_volume": 0.04,
                "duck_attack_ms": 50,
                "duck_release_ms": 300,
            },
        },
        "platform_packages": {
            "youtube": {
                "title_variants": [
                    f"{category.replace('_', ' ').title()} Routine: The Faster Way",
                    "How I Cut My Daily Workflow Time in Half",
                ],
                "description": "Auto-generated by CutClip AI Director. Chapters and SEO tags included.",
                "tags": ["cutclip", category, "shorts", "creatorworkflow"],
                "recommended_post_time": "Today 18:30 IST",
            },
            "instagram": {
                "caption": "Save this workflow before your next shoot.",
                "hashtags": ["#cutclip", "#contentcreator", f"#{category}"],
                "cover_frame_sec": hook_start,
                "recommended_post_time": "Today 19:15 IST",
            },
            "facebook": {
                "caption": "How long does editing take you right now? Drop your workflow below.",
                "silent_first_captions": True,
                "recommended_post_time": "Today 20:00 IST",
            },
        },
    }


def generate_demo_video(output_path: Path, ffmpeg_bin: str) -> None:
    """Create a 9-second synthetic test video with active audio bursts and 2 clear silences."""
    # Audio: 0-2.5s tone, 2.5-3.6s silence (1.1s), 3.6-6.2s tone, 6.2-7.1s silence (0.9s), 7.1-9.0s tone
    filter_complex = (
        "sine=frequency=440:duration=2.5[a1];"
        "anullsrc=r=16000:cl=mono:d=1.1[s1];"
        "sine=frequency=523:duration=2.6[a2];"
        "anullsrc=r=16000:cl=mono:d=0.9[s2];"
        "sine=frequency=659:duration=1.9[a3];"
        "[a1][s1][a2][s2][a3]concat=n=5:v=0:a=1[aout]"
    )
    run_cmd(
        [
            ffmpeg_bin,
            "-y",
            "-f",
            "lavfi",
            "-i",
            "color=c=#141824:s=1080x1920:r=30:d=9.0",
            "-f",
            "lavfi",
            "-i",
            "anullsrc=r=16000:cl=mono:d=9.0",
            "-filter_complex",
            filter_complex,
            "-map",
            "0:v",
            "-map",
            "[aout]",
            "-c:v",
            "libx264",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-shortest",
            str(output_path),
        ]
    )


def main() -> int:
    parser = argparse.ArgumentParser(
        description="CutClip Prototype: Extract audio, run Whisper, detect silences, and output EDL Blueprint JSON."
    )
    parser.add_argument("video", nargs="?", help="Path to raw input video (.mp4/.mov)")
    parser.add_argument("--demo", action="store_true", help="Generate and process a synthetic 9s demo video")
    parser.add_argument("--category", default="mini_vlog", help="Creator category (cooking_food, grwm_gurwm, mini_vlog, etc.)")
    parser.add_argument("--aspect", default="9:16", choices=["9:16", "16:9"], help="Target aspect ratio")
    parser.add_argument("--whisper-model", default="base", help="Whisper model size (tiny, base, small, medium, large-v3)")
    parser.add_argument("--min-silence", type=float, default=0.35, help="Minimum silence duration in seconds to cut")
    parser.add_argument("--output", "-o", default="blueprint_output.json", help="Output EDL Blueprint JSON path")
    args = parser.parse_args()

    ffmpeg_bin, ffprobe_bin = resolve_ffmpeg_binaries()

    with tempfile.TemporaryDirectory(prefix="cutclip_") as tmpdir:
        tmp = Path(tmpdir)
        if args.demo:
            video_path = tmp / "demo_raw_vlog.mp4"
            generate_demo_video(video_path, ffmpeg_bin)
        elif args.video:
            video_path = Path(args.video).expanduser().resolve()
            if not video_path.exists():
                print(f"Error: Video file not found: {video_path}", file=sys.stderr)
                return 1
        else:
            parser.print_help()
            return 1

        wav_path = tmp / "audio_16k_mono.wav"
        meta = probe_video(video_path, ffmpeg_bin, ffprobe_bin)
        extract_audio_wav(video_path, wav_path, ffmpeg_bin)

        silences = detect_silences_ffmpeg(
            wav_path, ffmpeg_bin, min_silence_sec=args.min_silence
        )
        words, whisper_backend = transcribe_with_whisper(
            wav_path, model_size=args.whisper_model
        )

        blueprint = build_composition_blueprint(
            video_path=video_path,
            meta=meta,
            silences=silences,
            words=words,
            whisper_backend=whisper_backend,
            category=args.category,
            aspect_ratio=args.aspect,
            min_silence_sec=args.min_silence,
        )

        out_path = Path(args.output).expanduser().resolve()
        out_path.parent.mkdir(parents=True, exist_ok=True)
        out_path.write_text(json.dumps(blueprint, indent=2), encoding="utf-8")

        print(f"CutClip Prototype complete -> {out_path}")
        print(
            f"Source duration: {meta['duration_sec']}s | "
            f"Silences detected: {len(silences)} | "
            f"Edited duration: {blueprint['analysis_metadata']['edited_duration_sec']}s | "
            f"Segments: {len(blueprint['timeline_segments'])} | "
            f"Whisper backend: {whisper_backend}"
        )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
