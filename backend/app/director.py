"""AI Director Brain: niche classification, hook selection, pacing, and platform bifurcation."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Any, Dict, List, Optional, Tuple

from .models import (
    AudioMix,
    BgMusicConfig,
    BlueprintProfile,
    CanvasConfig,
    CaptionWord,
    CaptionsConfig,
    CompositionBlueprint,
    ContentCategory,
    FocalPoint,
    QualityPreset,
    RawClipAsset,
    ResolutionTier,
    SafeZone,
    TimelineSegment,
    ViralHook,
    VocalChain,
    ZoomKeyframe,
)

FILLER_WORDS = {"um", "uh", "erm", "ah", "like", "you know"}


@dataclass(frozen=True)
class NicheProfile:
    category: str
    pacing_style: str
    silence_cut_enabled: bool
    min_silence_sec: float
    zoom_interval_sec: float
    zoom_scale: float
    color_lut: str
    caption_template: str
    bg_music_genre: str
    bpm: int
    recommended_post_time: str


NICHE_PROFILES: Dict[str, NicheProfile] = {
    ContentCategory.COOKING_FOOD.value: NicheProfile(
        category="cooking_food",
        pacing_style="viral_fast",
        silence_cut_enabled=True,
        min_silence_sec=0.40,
        zoom_interval_sec=2.5,
        zoom_scale=1.15,
        color_lut="crisp_truecolor_food.cube",
        caption_template="hormozi_punch",
        bg_music_genre="Upbeat Lo-Fi",
        bpm=102,
        recommended_post_time="Thursday 18:30 IST",
    ),
    ContentCategory.MINI_VLOG.value: NicheProfile(
        category="mini_vlog",
        pacing_style="viral_fast",
        silence_cut_enabled=True,
        min_silence_sec=0.35,
        zoom_interval_sec=2.5,
        zoom_scale=1.15,
        color_lut="cutclip_crystal_rec709.cube",
        caption_template="hormozi_punch",
        bg_music_genre="Upbeat Indie",
        bpm=108,
        recommended_post_time="Today 19:00 IST",
    ),
    ContentCategory.DAILY_ROUTINE.value: NicheProfile(
        category="daily_routine",
        pacing_style="conversational",
        silence_cut_enabled=True,
        min_silence_sec=0.35,
        zoom_interval_sec=3.0,
        zoom_scale=1.12,
        color_lut="warm_morning_rec709.cube",
        caption_template="aesthetic_minimal",
        bg_music_genre="Lo-Fi",
        bpm=92,
        recommended_post_time="Tomorrow 08:30 IST",
    ),
    ContentCategory.GRWM_GURWM.value: NicheProfile(
        category="grwm_gurwm",
        pacing_style="conversational",
        silence_cut_enabled=True,
        min_silence_sec=0.35,
        zoom_interval_sec=2.5,
        zoom_scale=1.15,
        color_lut="warm_skintone_glow.cube",
        caption_template="aesthetic_minimal",
        bg_music_genre="Lo-Fi",
        bpm=96,
        recommended_post_time="Friday 19:30 IST",
    ),
    ContentCategory.TRAVEL.value: NicheProfile(
        category="travel",
        pacing_style="cinematic",
        silence_cut_enabled=True,
        min_silence_sec=0.50,
        zoom_interval_sec=3.5,
        zoom_scale=1.10,
        color_lut="teal_orange_travel.cube",
        caption_template="aesthetic_minimal",
        bg_music_genre="Cinematic Acoustic",
        bpm=110,
        recommended_post_time="Saturday 11:00 IST",
    ),
    ContentCategory.FASHION.value: NicheProfile(
        category="fashion",
        pacing_style="beat_synced",
        silence_cut_enabled=True,
        min_silence_sec=0.40,
        zoom_interval_sec=2.0,
        zoom_scale=1.15,
        color_lut="editorial_clean.cube",
        caption_template="aesthetic_minimal",
        bg_music_genre="Synthwave",
        bpm=118,
        recommended_post_time="Friday 20:00 IST",
    ),
    ContentCategory.DANCING.value: NicheProfile(
        category="dancing",
        pacing_style="beat_synced",
        silence_cut_enabled=False,  # Never cut musical pauses on dance reels
        min_silence_sec=999.0,
        zoom_interval_sec=2.0,
        zoom_scale=1.12,
        color_lut="vivid_stage_pop.cube",
        caption_template="aesthetic_minimal",
        bg_music_genre="Original Track",
        bpm=124,
        recommended_post_time="Saturday 20:30 IST",
    ),
    ContentCategory.CORPORATE_EXPLAINER.value: NicheProfile(
        category="corporate_explainer",
        pacing_style="corporate",
        silence_cut_enabled=True,
        min_silence_sec=0.35,
        zoom_interval_sec=4.0,
        zoom_scale=1.10,
        color_lut="neutral_studio_rec709.cube",
        caption_template="corporate_clean",
        bg_music_genre="Minimal Corporate",
        bpm=95,
        recommended_post_time="Tuesday 09:30 IST",
    ),
    ContentCategory.LONG_FORM.value: NicheProfile(
        category="long_form",
        pacing_style="conversational",
        silence_cut_enabled=True,
        min_silence_sec=0.45,
        zoom_interval_sec=6.0,
        zoom_scale=1.10,
        color_lut="cutclip_crystal_rec709.cube",
        caption_template="corporate_clean",
        bg_music_genre="Lo-Fi",
        bpm=90,
        recommended_post_time="Sunday 17:00 IST",
    ),
}

NICHE_KEYWORDS: Dict[str, Tuple[str, ...]] = {
    ContentCategory.COOKING_FOOD.value: ("cook", "pan", "garlic", "recipe", "bake", "pasta", "taste", "salt", "kitchen"),
    ContentCategory.GRWM_GURWM.value: ("grwm", "gurwm", "makeup", "skincare", "serum", "outfit", "ready with me", "lipstick"),
    ContentCategory.TRAVEL.value: ("flight", "airport", "hotel", "beach", "mountain", "trip", "itinerary", "travel"),
    ContentCategory.FASHION.value: ("fit", "jacket", "sneakers", "styling", "wardrobe", "dress", "fashion"),
    ContentCategory.DANCING.value: ("choreo", "dance", "beat", "step", "groove"),
    ContentCategory.CORPORATE_EXPLAINER.value: ("kpi", "strategy", "revenue", "startup", "product", "workflow", "team", "meeting"),
    ContentCategory.DAILY_ROUTINE.value: ("morning", "routine", "wake up", "gym", "coffee", "journal"),
}


def classify_niche(requested: ContentCategory, words: List[CaptionWord], duration_sec: float) -> str:
    """Resolve creator niche from explicit category or transcript/duration heuristics."""
    if requested != ContentCategory.AUTO_DETECT:
        return requested.value

    if duration_sec >= 180.0:
        return ContentCategory.LONG_FORM.value

    transcript_lower = " ".join(w.text.lower() for w in words)
    best_cat = ContentCategory.MINI_VLOG.value
    best_hits = 0
    for cat, kws in NICHE_KEYWORDS.items():
        hits = sum(1 for kw in kws if kw in transcript_lower)
        if hits > best_hits:
            best_hits = hits
            best_cat = cat
    return best_cat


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

    merged: List[Tuple[float, float]] = []
    for start, end in kept:
        if merged and start <= merged[-1][1] + 0.05:
            merged[-1] = (merged[-1][0], max(merged[-1][1], end))
        else:
            merged.append((start, end))
    return merged or [(0.0, round(duration_sec, 3))]


def canvas_dimensions(
    quality_preset: QualityPreset,
    aspect_ratio: str,
    resolution_tier: Optional[ResolutionTier] = None,
    fps_override: Optional[int] = None,
) -> Tuple[int, int, int]:
    """Return (width, height, fps) for a target quality preset / custom export settings."""
    if resolution_tier is None:
        if quality_preset == QualityPreset.HD_30:
            resolution_tier = ResolutionTier.HD_720P
        elif quality_preset == QualityPreset.QHD_60:
            resolution_tier = ResolutionTier.QHD_2K
        elif quality_preset in (QualityPreset.UHD_30, QualityPreset.UHD_60):
            resolution_tier = ResolutionTier.UHD_4K
        else:
            resolution_tier = ResolutionTier.FHD_1080P

    fps = fps_override or (
        60 if quality_preset in (QualityPreset.FHD_60, QualityPreset.QHD_60, QualityPreset.UHD_60) else 30
    )

    dim_table = {
        (ResolutionTier.HD_720P, "9:16"): (720, 1280),
        (ResolutionTier.HD_720P, "16:9"): (1280, 720),
        (ResolutionTier.HD_720P, "4:5"): (720, 900),
        (ResolutionTier.HD_720P, "1:1"): (720, 720),
        (ResolutionTier.HD_720P, "4:3"): (960, 720),
        (ResolutionTier.HD_720P, "2.35:1"): (1280, 544),
        (ResolutionTier.FHD_1080P, "9:16"): (1080, 1920),
        (ResolutionTier.FHD_1080P, "16:9"): (1920, 1080),
        (ResolutionTier.FHD_1080P, "4:5"): (1080, 1350),
        (ResolutionTier.FHD_1080P, "1:1"): (1080, 1080),
        (ResolutionTier.FHD_1080P, "4:3"): (1440, 1080),
        (ResolutionTier.FHD_1080P, "2.35:1"): (1920, 816),
        (ResolutionTier.QHD_2K, "9:16"): (1440, 2560),
        (ResolutionTier.QHD_2K, "16:9"): (2560, 1440),
        (ResolutionTier.QHD_2K, "4:5"): (1440, 1800),
        (ResolutionTier.QHD_2K, "1:1"): (1440, 1440),
        (ResolutionTier.QHD_2K, "4:3"): (1920, 1440),
        (ResolutionTier.QHD_2K, "2.35:1"): (2560, 1090),
        (ResolutionTier.UHD_4K, "9:16"): (2160, 3840),
        (ResolutionTier.UHD_4K, "16:9"): (3840, 2160),
        (ResolutionTier.UHD_4K, "4:5"): (1728, 2160),
        (ResolutionTier.UHD_4K, "1:1"): (2160, 2160),
        (ResolutionTier.UHD_4K, "4:3"): (2880, 2160),
        (ResolutionTier.UHD_4K, "2.35:1"): (3840, 1634),
    }
    width, height = dim_table.get((resolution_tier, aspect_ratio), (1080, 1920))
    return width, height, fps


def _lookup_focal_point(face_tracks: List[Dict[str, float]], mid_sec: float) -> FocalPoint:
    if not face_tracks:
        return FocalPoint(x=0.5, y=0.35)
    nearest = min(face_tracks, key=lambda p: abs(p["t"] - mid_sec))
    return FocalPoint(x=nearest["x"], y=nearest["y"])


def _build_platform_packages(category: str, hook_text: str, hook_start: float, post_time: str) -> Dict[str, Any]:
    readable = category.replace("_", " ").title()
    return {
        "youtube": {
            "title_variants": [
                f"Stop Doing {readable} the Slow Way (Try This)",
                f"{readable} Workflow: Crystal-Clear 4K Breakdown",
                f"Why Most Creators Lose Retention in {readable}",
            ],
            "description": (
                f"{hook_text}\n\n"
                "Edited automatically with CutClip AI Director: >350ms pause removal, "
                "studio vocal warmth (-14 LUFS), and 2.5s pattern-interrupt pacing.\n\n"
                "Chapters:\n0:00 Hook\n0:03 Core Breakdown\n0:07 Final Takeaway"
            ),
            "tags": ["cutclip", category, "shorts", "4kcreator", "contentworkflow"],
            "chapters": [
                {"time": "0:00", "label": "Viral Hook"},
                {"time": "0:03", "label": "Main Sequence"},
            ],
            "recommended_post_time": post_time,
        },
        "instagram": {
            "caption": f"{hook_text} Save this workflow before your next shoot.",
            "hashtags": ["#cutclip", "#contentcreator", f"#{category}", "#reelsworkflow"],
            "cover_frame_sec": hook_start,
            "recommended_post_time": post_time,
        },
        "facebook": {
            "caption": (
                f"{hook_text}\n\n"
                "Editing used to take half my day until I switched to automated silence + pacing cuts. "
                "How many hours does one Reel or Short take you right now?"
            ),
            "silent_first_captions": True,
            "recommended_post_time": post_time,
        },
    }


def recalculate_timeline_from_words(blueprint: CompositionBlueprint) -> CompositionBlueprint:
    """
    Recompute active timeline segments when a user deletes words in the Director's Deck
    or toggles segment exclusions. Segments whose covered words are all deleted are excluded.
    """
    words = blueprint.captions.words
    cursor = 0.0
    updated_segments: List[TimelineSegment] = []

    for seg in blueprint.timeline_segments:
        if not seg.is_hook and words:
            covered = [
                w
                for w in words
                if w.end_sec > seg.source_start_sec and w.start_sec < seg.source_end_sec
            ]
            if covered and all(w.deleted for w in covered):
                seg.excluded_by_user = True

        if seg.excluded_by_user:
            updated_segments.append(seg)
            continue

        dur = max(0.0, round((seg.source_end_sec - seg.source_start_sec) / max(seg.speed, 0.25), 3))
        seg.timeline_start_sec = round(cursor, 3)
        seg.timeline_end_sec = round(cursor + dur, 3)
        cursor = seg.timeline_end_sec
        updated_segments.append(seg)

    blueprint.timeline_segments = updated_segments
    blueprint.analysis_metadata["edited_duration_sec"] = round(cursor, 3)
    return blueprint


def build_blueprint(
    project_id: str,
    clip: RawClipAsset,
    silences: List[Tuple[float, float]],
    words: List[CaptionWord],
    face_tracks: List[Dict[str, float]],
    whisper_backend: str,
    requested_category: ContentCategory,
    quality_preset: QualityPreset,
    aspect_ratio: str = "9:16",
    version: int = 1,
    auto_hook: bool = True,
    auto_captions: bool = True,
) -> CompositionBlueprint:
    """Build a schema-compliant CompositionBlueprint using niche-aware AI directing rules."""
    detected_cat = classify_niche(requested_category, words, clip.duration_sec)
    niche = NICHE_PROFILES.get(detected_cat, NICHE_PROFILES[ContentCategory.MINI_VLOG.value])

    active_silences = silences if niche.silence_cut_enabled else []
    speech_cuts = invert_silences_to_speech_cuts(clip.duration_sec, active_silences)

    clean_words: List[CaptionWord] = []
    for w in words:
        is_filler = w.text.lower().strip(".,!?") in FILLER_WORDS
        clean_words.append(
            CaptionWord(
                word_id=w.word_id,
                text=w.text,
                start_sec=w.start_sec,
                end_sec=w.end_sec,
                emphasis=len(w.text.strip(".,!?")) >= 6,
                color_hex="#FFE600" if len(w.text.strip(".,!?")) >= 6 else "#FFFFFF",
                deleted=is_filler,
            )
        )

    hook_seg = (
        max(speech_cuts, key=lambda c: min(3.0, c[1] - c[0]))
        if speech_cuts
        else (0.0, min(3.0, clip.duration_sec))
    )
    hook_start = hook_seg[0]
    hook_end = round(min(hook_seg[1], hook_start + 3.0), 3)
    hook_words = [
        w.text
        for w in clean_words
        if not w.deleted and w.start_sec >= hook_start and w.end_sec <= hook_end
    ]
    hook_text = " ".join(hook_words) if hook_words else "Watch till the end for the full transformation."

    segments: List[TimelineSegment] = []
    timeline_cursor = 0.0

    if auto_hook and clip.duration_sec > 6.0 and (hook_end - hook_start) >= 1.0:
        hook_dur = round(hook_end - hook_start, 3)
        segments.append(
            TimelineSegment(
                segment_id="seg_hook_000",
                clip_id=clip.clip_id,
                is_hook=True,
                source_start_sec=hook_start,
                source_end_sec=hook_end,
                timeline_start_sec=0.0,
                timeline_end_sec=hook_dur,
                crop_focal_point=_lookup_focal_point(face_tracks, (hook_start + hook_end) / 2.0),
                zoom_keyframes=[ZoomKeyframe(at_sec=0.0, scale=niche.zoom_scale, easing="punch")],
                transition_in="hard_cut",
                sfx_cue="whoosh",
            )
        )
        timeline_cursor = hook_dur

    for idx, (src_start, src_end) in enumerate(speech_cuts, start=1):
        seg_dur = round(src_end - src_start, 3)
        if seg_dur <= 0:
            continue
        zoom_kfs = [
            ZoomKeyframe(
                at_sec=0.0,
                scale=1.0 if idx % 2 == 1 else niche.zoom_scale,
                easing="punch",
            )
        ]
        t = niche.zoom_interval_sec
        while t < seg_dur - 0.5:
            scale = niche.zoom_scale if int(t / niche.zoom_interval_sec) % 2 == 1 else 1.0
            zoom_kfs.append(ZoomKeyframe(at_sec=round(t, 2), scale=scale, easing="ease_in_out"))
            t += niche.zoom_interval_sec

        segments.append(
            TimelineSegment(
                segment_id=f"seg_{idx:03d}",
                clip_id=clip.clip_id,
                is_hook=False,
                source_start_sec=src_start,
                source_end_sec=src_end,
                timeline_start_sec=round(timeline_cursor, 3),
                timeline_end_sec=round(timeline_cursor + seg_dur, 3),
                crop_focal_point=_lookup_focal_point(face_tracks, (src_start + src_end) / 2.0),
                zoom_keyframes=zoom_kfs,
                transition_in="crossfade_100ms" if idx > 1 else "hard_cut",
                sfx_cue="pop" if idx % 3 == 0 else None,
            )
        )
        timeline_cursor = round(timeline_cursor + seg_dur, 3)

    width, height, fps = canvas_dimensions(quality_preset, aspect_ratio)

    return CompositionBlueprint(
        blueprint_id=str(uuid.uuid4()),
        project_id=project_id,
        version=version,
        analysis_metadata={
            "source_file": clip.filename,
            "source_duration_sec": clip.duration_sec,
            "edited_duration_sec": round(timeline_cursor, 3),
            "silence_threshold_sec": niche.min_silence_sec,
            "silences_removed_count": len(active_silences),
            "whisper_backend": whisper_backend,
            "detected_silences": [
                {"start_sec": s, "end_sec": e, "duration_sec": round(e - s, 3)}
                for s, e in active_silences
            ],
        },
        profile=BlueprintProfile(
            category=detected_cat,
            pacing_style=niche.pacing_style,
            loop_enabled=aspect_ratio == "9:16",
            color_lut=niche.color_lut,
            ai_sharpen=True,
        ),
        canvas=CanvasConfig(
            aspect_ratio=aspect_ratio,
            width=width,
            height=height,
            fps=fps,
            safe_zone=SafeZone(top_pct=14.0, bottom_pct=22.0, right_pct=18.0),
        ),
        viral_hook=ViralHook(
            enabled=auto_hook and clip.duration_sec > 6.0,
            source_clip_id=clip.clip_id,
            source_start_sec=hook_start,
            source_end_sec=hook_end,
            hook_text=hook_text,
            hook_type="curiosity",
        ),
        timeline_segments=segments,
        captions=CaptionsConfig(
            enabled=auto_captions,
            template_id=niche.caption_template,
            font_family="Montserrat-ExtraBold",
            position_y_pct=68.0,
            words=clean_words,
        ),
        audio_mix=AudioMix(
            vocal_chain=VocalChain(),
            bg_music=BgMusicConfig(genre=niche.bg_music_genre, bpm=niche.bpm),
        ),
        platform_packages=_build_platform_packages(
            detected_cat, hook_text, hook_start, niche.recommended_post_time
        ),
    )
