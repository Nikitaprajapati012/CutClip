"""Pure-Python synthesized music loops & SFX preview generator for CutClip Audio Studio."""

from __future__ import annotations

import math
import random
import struct
import wave
from pathlib import Path
from typing import Dict, List, Optional, Tuple

SAMPLE_RATE = 44100

# Track presets mirroring CutClipApp/src/data/presets.ts SONG_LIBRARY IDs
SONG_PROFILES: Dict[str, Tuple[int, str, float]] = {
    "lofi_indie_01": (104, "lofi", 220.0),
    "lofi_rain_06": (84, "lofi", 196.0),
    "lofi_vinyl_08": (90, "lofi", 246.94),
    "lofi_tokyo_09": (96, "lofi", 261.63),
    "trap_hype_02": (128, "hype", 110.0),
    "club_hype_07": (134, "hype", 130.81),
    "drill_pulse_10": (140, "hype", 98.0),
    "phonk_drive_11": (138, "hype", 123.47),
    "synth_neon_04": (118, "cinema", 164.81),
    "hans_rise_12": (88, "cinema", 146.83),
    "noir_piano_13": (74, "cinema", 174.61),
    "atlas_pulse_14": (110, "cinema", 196.0),
    "pop_ukulele_05": (112, "pop", 293.66),
    "disco_funk_15": (120, "pop", 220.0),
    "summer_house_16": (122, "pop", 246.94),
    "retro_pop_17": (116, "pop", 261.63),
    "acoustic_sun_03": (92, "acoustic", 196.0),
    "fingerstyle_18": (86, "acoustic", 220.0),
    "bossa_cafe_19": (108, "acoustic", 246.94),
    "marimba_fresh_20": (114, "acoustic", 329.63),
    "ambient_pad_21": (70, "ambient", 146.83),
    "glass_bells_22": (80, "ambient", 293.66),
    "space_horizon_23": (76, "ambient", 130.81),
    "afro_lagos_24": (106, "afro", 220.0),
    "afro_ama_25": (113, "afro", 196.0),
    "afro_palm_26": (100, "afro", 246.94),
    "game_boss_27": (144, "gaming", 164.81),
    "game_cyber_28": (132, "gaming", 146.83),
    "game_retro_29": (126, "gaming", 261.63),
}

SFX_DURATIONS: Dict[str, float] = {
    "whoosh": 0.7,
    "pop": 0.35,
    "ding": 0.6,
    "bass_drop": 1.4,
    "shutter": 0.3,
    "glitch_zap": 0.5,
    "magic_chime": 0.9,
    "riser_build": 1.6,
    "applause": 1.8,
    "whip_swoosh": 0.55,
    "vinyl_spin": 0.85,
    "notify_ping": 0.45,
    "impact_hit": 1.1,
    "keyboard_clk": 0.4,
    "tick_tock": 1.0,
}


def _write_stereo_wav(path: Path, left: List[float], right: List[float]) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    peak = max(max((abs(s) for s in left), default=1.0), max((abs(s) for s in right), default=1.0), 0.1)
    scale = 27500.0 / max(1.0, peak)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SAMPLE_RATE)
        frames = bytearray()
        for lv, rv in zip(left, right):
            cl = max(-32767, min(32767, int(lv * scale)))
            cr = max(-32767, min(32767, int(rv * scale)))
            frames.extend(struct.pack("<hh", cl, cr))
        wf.writeframes(bytes(frames))
    return path


def _write_mono_wav(path: Path, samples: List[float]) -> Path:
    return _write_stereo_wav(path, samples, samples)


def ensure_music_preview_wav(cache_dir: Path, track_id: str, duration_sec: float = 12.0) -> Path:
    safe_id = Path(track_id).name
    out_path = cache_dir / "music_v2" / f"{safe_id}.wav"
    if out_path.exists():
        return out_path

    bpm, style, root_hz = SONG_PROFILES.get(safe_id, (104, "lofi", 220.0))
    total_samples = int(SAMPLE_RATE * max(2.0, min(20.0, duration_sec)))
    beat_sec = 60.0 / max(60, bpm)
    rng = random.Random(hash(safe_id) & 0xFFFF)

    # Lush 4-bar chord voicings (maj7 / min7 intervals)
    chord_ratios = [
        (1.0, 1.25, 1.5, 1.875),
        (1.125, 1.333, 1.681, 2.0),
        (0.89, 1.125, 1.333, 1.667),
        (0.75, 1.0, 1.25, 1.5),
    ]
    melody_steps = [1.0, 1.25, 1.5, 1.875, 1.5, 1.333, 1.25, 1.125]

    left: List[float] = [0.0] * total_samples
    right: List[float] = [0.0] * total_samples
    fade_samples = int(0.05 * SAMPLE_RATE)

    for i in range(total_samples):
        t = i / SAMPLE_RATE
        beat_idx = int(t / beat_sec)
        beat_pos = (t % beat_sec) / beat_sec
        eighth_idx = int(t / (beat_sec * 0.5))
        eighth_pos = (t % (beat_sec * 0.5)) / (beat_sec * 0.5)
        chord = chord_ratios[(beat_idx // 2) % len(chord_ratios)]
        bass_f = root_hz * 0.5 * chord[0]

        # Warm sub + electric bass foundation
        bass = 0.24 * math.sin(2.0 * math.pi * bass_f * t) * (0.65 + 0.35 * math.exp(-beat_pos * 4.5))

        # Kick + rim/snare + crisp shaker groove
        drum = 0.0
        if beat_idx % 2 == 0 and beat_pos < 0.22:
            k_env = math.exp(-beat_pos * 19.0)
            k_freq = 128.0 * math.exp(-beat_pos * 14.0) + 44.0
            drum += 0.44 * k_env * math.sin(2.0 * math.pi * k_freq * beat_pos)
        if beat_idx % 2 == 1 and beat_pos < 0.16:
            s_env = math.exp(-beat_pos * 24.0)
            drum += s_env * (0.18 * (rng.random() * 2.0 - 1.0) + 0.14 * math.sin(2.0 * math.pi * 195.0 * beat_pos))
        if eighth_pos < 0.08:
            drum += 0.08 * math.exp(-eighth_pos * 38.0) * (rng.random() * 2.0 - 1.0)

        # Warm electric piano / pluck chords with stereo chorus detune
        chord_env = 0.52 + 0.48 * math.exp(-((t % (beat_sec * 2.0)) / (beat_sec * 2.0)) * 3.5)
        pad_l = 0.0
        pad_r = 0.0
        for ci, ratio in enumerate(chord):
            freq = root_hz * ratio
            det = 1.0 + (0.0025 if ci % 2 == 0 else -0.0025)
            pad_l += 0.11 * chord_env * math.sin(2.0 * math.pi * freq * t)
            pad_r += 0.11 * chord_env * math.sin(2.0 * math.pi * (freq * det) * t)

        # Expressive rhythmic topline melody
        mel_ratio = melody_steps[eighth_idx % len(melody_steps)]
        mel_mult = 2.0 if style in ("pop", "gaming", "hype") else 1.5
        mel_f = root_hz * chord[0] * mel_ratio * mel_mult
        mel_env = math.exp(-eighth_pos * (6.5 if style != "ambient" else 3.2))
        mel = 0.18 * mel_env * (math.sin(2.0 * math.pi * mel_f * t) + 0.32 * math.sin(4.0 * math.pi * mel_f * t))

        if style == "hype":
            drum *= 1.25
            bass += 0.14 * math.sin(2.0 * math.pi * (bass_f * 2.0) * t) * math.exp(-beat_pos * 6.0)
        elif style == "afro":
            sync_step = int(t / (beat_sec * 0.25)) % 4
            if sync_step in (0, 2, 3):
                log_p = (t % (beat_sec * 0.25)) / (beat_sec * 0.25)
                drum += 0.28 * math.exp(-log_p * 9.0) * math.sin(2.0 * math.pi * (bass_f * 1.5) * t)
        elif style == "gaming":
            sq = 1.0 if math.sin(2.0 * math.pi * mel_f * t) >= 0 else -1.0
            mel = 0.13 * mel_env * sq + 0.09 * mel
        elif style == "lofi":
            pad_l += 0.009 * (rng.random() * 2.0 - 1.0)
            pad_r += 0.009 * (rng.random() * 2.0 - 1.0)

        fade = 1.0
        if i < fade_samples:
            fade = i / max(1, fade_samples)
        elif i > total_samples - fade_samples:
            fade = (total_samples - i) / max(1, fade_samples)

        left[i] = max(-0.98, min(0.98, (bass + drum + pad_l + mel * 0.85) * fade))
        right[i] = max(-0.98, min(0.98, (bass + drum + pad_r + mel * 1.05) * fade))

    return _write_stereo_wav(out_path, left, right)


def ensure_sfx_preview_wav(cache_dir: Path, sfx_id: str) -> Path:
    safe_id = Path(sfx_id).name
    out_path = cache_dir / "sfx_v2" / f"{safe_id}.wav"
    if out_path.exists():
        return out_path

    dur = SFX_DURATIONS.get(safe_id, 0.7)
    n = int(SAMPLE_RATE * dur)
    rng = random.Random(hash(safe_id) & 0xFFFF)
    samples: List[float] = [0.0] * n

    for i in range(n):
        t = i / SAMPLE_RATE
        p = t / max(0.01, dur)
        sig = 0.0
        if safe_id in ("whoosh", "whip_swoosh"):
            env = math.sin(math.pi * p) ** 1.3
            sweep = math.sin(2.0 * math.pi * (240.0 + 780.0 * p) * t)
            sig = env * (0.45 * (rng.random() * 2.0 - 1.0) + 0.35 * sweep)
        elif safe_id == "pop":
            env = math.exp(-p * 14.0)
            freq = 680.0 - 460.0 * p
            sig = 0.75 * env * math.sin(2.0 * math.pi * freq * t)
        elif safe_id in ("ding", "notify_ping", "magic_chime"):
            env = math.exp(-p * 6.0)
            f0 = 880.0 if safe_id == "ding" else (1174.66 if safe_id == "notify_ping" else 1318.51)
            sig = 0.45 * env * (
                math.sin(2.0 * math.pi * f0 * t)
                + 0.45 * math.sin(2.0 * math.pi * f0 * 1.5 * t)
                + 0.25 * math.sin(2.0 * math.pi * f0 * 2.0 * t)
            )
        elif safe_id in ("bass_drop", "impact_hit"):
            env = math.exp(-p * 4.2)
            freq = 150.0 * math.exp(-p * 5.0) + 38.0
            sig = 0.85 * env * math.sin(2.0 * math.pi * freq * t)
        elif safe_id in ("shutter", "keyboard_clk", "tick_tock"):
            burst = (p < 0.14) or (safe_id == "tick_tock" and 0.48 < p < 0.62)
            if burst:
                sig = 0.65 * (rng.random() * 2.0 - 1.0) + 0.3 * math.sin(2.0 * math.pi * 1400.0 * t)
        elif safe_id == "riser_build":
            env = p ** 1.2
            freq = 180.0 + 1100.0 * (p ** 1.8)
            sig = 0.65 * env * math.sin(2.0 * math.pi * freq * t)
        elif safe_id == "glitch_zap":
            env = math.exp(-p * 6.5)
            freq = 440.0 + (420.0 if int(p * 14) % 2 == 0 else -180.0)
            sig = 0.6 * env * math.sin(2.0 * math.pi * freq * t)
        elif safe_id == "vinyl_spin":
            env = 1.0 - p * 0.85
            freq = 420.0 * (1.0 - 0.72 * p)
            sig = 0.6 * env * math.sin(2.0 * math.pi * freq * t)
        else:
            # Applause / general ambience texture
            env = math.sin(math.pi * p) ** 0.7
            sig = 0.55 * env * (rng.random() * 2.0 - 1.0)

        samples[i] = max(-0.98, min(0.98, sig))

    return _write_mono_wav(out_path, samples)
