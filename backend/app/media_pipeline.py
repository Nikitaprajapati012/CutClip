"""FFmpeg media ingestion, proxy generation, VAD silence detection, CV face tracking, and ASR."""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import cv2  # type: ignore

from .models import CaptionWord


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
    """Return duration, width, height, fps, and has_audio for an input media file."""
    if ffprobe_bin:
        proc = run_cmd(
            [
                ffprobe_bin,
                "-v",
                "quiet",
                "-print_format",
                "json",
                "-show_format",
                "-show_streams",
                str(video_path),
            ]
        )
        data = json.loads(proc.stdout)
        streams = data.get("streams", [])
        v_stream = next((s for s in streams if s.get("codec_type") == "video"), {})
        has_audio = any(s.get("codec_type") == "audio" for s in streams)
        fps_raw = v_stream.get("avg_frame_rate") or v_stream.get("r_frame_rate") or "30/1"
        try:
            num, den = (int(x) for x in fps_raw.split("/")) if "/" in fps_raw else (int(float(fps_raw)), 1)
            fps = round(num / max(den, 1), 2) if num > 0 else 30.0
        except (ValueError, ZeroDivisionError):
            fps = 30.0
        if fps <= 0.0 or fps > 240.0:
            fps = 30.0
        dur_val = data.get("format", {}).get("duration") or v_stream.get("duration") or 0.0
        try:
            duration_sec = round(float(dur_val), 3)
        except (TypeError, ValueError):
            duration_sec = 0.0
        return {
            "duration_sec": duration_sec,
            "width": int(v_stream.get("width", 1080)),
            "height": int(v_stream.get("height", 1920)),
            "fps": fps,
            "has_audio": has_audio,
        }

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
    has_audio = "Audio:" in stderr

    return {
        "duration_sec": round(duration, 3),
        "width": width,
        "height": height,
        "fps": fps,
        "has_audio": has_audio,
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


def generate_proxy_video(video_path: Path, proxy_path: Path, ffmpeg_bin: str) -> None:
    """Create a fast-scrubbing 720p max-dimension H.264 proxy for smooth mobile editing."""
    run_cmd(
        [
            ffmpeg_bin,
            "-y",
            "-i",
            str(video_path),
            "-vf",
            "scale='min(720,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-crf",
            "25",
            "-g",
            "30",
            "-threads",
            "0",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "128k",
            "-movflags",
            "+faststart",
            str(proxy_path),
        ]
    )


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


def analyze_face_focal_points(
    video_path: Path,
    sample_interval_sec: float = 0.5,
    ema_alpha: float = 0.25,
    max_samples: int = 40,
) -> List[Dict[str, float]]:
    """
    Sample frames via OpenCV and compute EMA-smoothed normalized (x, y) face focal points
    for stable 9:16 vertical auto-reframing. Caps total sampled frames and downscales
    large video frames so 4K/long camera videos analyze in ~1s without stalling uploads.
    """
    cascade_path = Path(cv2.data.haarcascades) / "haarcascade_frontalface_default.xml"
    if not cascade_path.exists():
        return [{"t": 0.0, "x": 0.5, "y": 0.35}]

    face_cascade = cv2.CascadeClassifier(str(cascade_path))
    cap = cv2.VideoCapture(str(video_path))
    if not cap.isOpened():
        return [{"t": 0.0, "x": 0.5, "y": 0.35}]

    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    if fps <= 0.0 or fps > 240.0:
        fps = 30.0
    frame_count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    step = max(1, int(round(fps * sample_interval_sec)))
    if frame_count > 0 and max_samples > 0:
        step = max(step, frame_count // max_samples)

    tracks: List[Dict[str, float]] = []
    ema_x, ema_y = 0.5, 0.35
    idx = 0

    try:
        while idx < frame_count and len(tracks) < max_samples:
            cap.set(cv2.CAP_PROP_POS_FRAMES, idx)
            ok, frame = cap.read()
            if not ok or frame is None:
                break
            fh_orig, fw_orig = frame.shape[:2]
            if max(fh_orig, fw_orig) > 480:
                scale = 480.0 / float(max(fh_orig, fw_orig))
                frame = cv2.resize(
                    frame,
                    (max(2, int(round(fw_orig * scale))), max(2, int(round(fh_orig * scale)))),
                    interpolation=cv2.INTER_AREA,
                )
            h, w = frame.shape[:2]
            gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
            faces = face_cascade.detectMultiScale(gray, scaleFactor=1.15, minNeighbors=5, minSize=(28, 28))
            if len(faces) > 0:
                # Choose largest detected face as primary speaker/subject
                fx, fy, fw, fh = max(faces, key=lambda b: b[2] * b[3])
                raw_x = min(max((fx + fw / 2.0) / max(w, 1), 0.15), 0.85)
                raw_y = min(max((fy + fh / 2.0) / max(h, 1), 0.15), 0.75)
                ema_x = ema_alpha * raw_x + (1.0 - ema_alpha) * ema_x
                ema_y = ema_alpha * raw_y + (1.0 - ema_alpha) * ema_y
            tracks.append({"t": round(idx / fps, 3), "x": round(ema_x, 3), "y": round(ema_y, 3)})
            idx += step
    finally:
        cap.release()

    return tracks or [{"t": 0.0, "x": 0.5, "y": 0.35}]


def transcribe_audio(
    wav_path: Path,
    model_size: str = "base",
    language: Optional[str] = None,
) -> Tuple[List[CaptionWord], str]:
    """
    Transcribe audio with word-level timestamps using:
      1. faster-whisper (local)
      2. openai-whisper (local)
      3. Deepgram Nova-2 REST API (DEEPGRAM_API_KEY)
      4. OpenAI Whisper REST API (OPENAI_API_KEY)
    """
    # 1) Local faster-whisper
    try:
        from faster_whisper import WhisperModel  # type: ignore

        model = WhisperModel(model_size, device="cpu", compute_type="int8")
        segments, _ = model.transcribe(str(wav_path), word_timestamps=True, language=language)
        words: List[CaptionWord] = []
        idx = 1
        for seg in segments:
            for w in getattr(seg, "words", []) or []:
                words.append(
                    CaptionWord(
                        word_id=f"w_{idx:04d}",
                        text=w.word.strip(),
                        start_sec=round(float(w.start), 3),
                        end_sec=round(float(w.end), 3),
                    )
                )
                idx += 1
        return words, f"faster-whisper:{model_size}"
    except ImportError:
        pass

    # 2) Local openai-whisper
    try:
        import whisper  # type: ignore

        model = whisper.load_model(model_size)
        result = model.transcribe(str(wav_path), word_timestamps=True, language=language)
        words = []
        idx = 1
        for seg in result.get("segments", []):
            for w in seg.get("words", []):
                words.append(
                    CaptionWord(
                        word_id=f"w_{idx:04d}",
                        text=str(w["word"]).strip(),
                        start_sec=round(float(w["start"]), 3),
                        end_sec=round(float(w["end"]), 3),
                    )
                )
                idx += 1
        return words, f"openai-whisper:{model_size}"
    except ImportError:
        pass

    # 3) Deepgram Nova-2 API
    deepgram_key = os.environ.get("DEEPGRAM_API_KEY")
    if deepgram_key:
        import requests

        with open(wav_path, "rb") as f:
            resp = requests.post(
                "https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true&punctuate=true",
                headers={
                    "Authorization": f"Token {deepgram_key}",
                    "Content-Type": "audio/wav",
                },
                data=f.read(),
                timeout=120,
            )
        resp.raise_for_status()
        dg_words = (
            resp.json()
            .get("results", {})
            .get("channels", [{}])[0]
            .get("alternatives", [{}])[0]
            .get("words", [])
        )
        words = [
            CaptionWord(
                word_id=f"w_{i:04d}",
                text=str(w.get("punctuated_word") or w.get("word", "")).strip(),
                start_sec=round(float(w["start"]), 3),
                end_sec=round(float(w["end"]), 3),
            )
            for i, w in enumerate(dg_words, start=1)
        ]
        return words, "deepgram:nova-2"

    # 4) OpenAI Whisper REST API
    openai_key = os.environ.get("OPENAI_API_KEY")
    if openai_key:
        import requests

        with open(wav_path, "rb") as f:
            resp = requests.post(
                "https://api.openai.com/v1/audio/transcriptions",
                headers={"Authorization": f"Bearer {openai_key}"},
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
            CaptionWord(
                word_id=f"w_{i:04d}",
                text=str(w["word"]).strip(),
                start_sec=round(float(w["start"]), 3),
                end_sec=round(float(w["end"]), 3),
            )
            for i, w in enumerate(payload.get("words", []), start=1)
        ]
        return words, "openai-api:whisper-1"

    return [], "none"


def generate_demo_video(output_path: Path, ffmpeg_bin: str) -> None:
    """Create a 9-second synthetic 1080x1920 video with active audio segments and 2 silences."""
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
