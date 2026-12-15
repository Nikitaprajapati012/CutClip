"""Pydantic data contracts matching CutClip Project and Composition Blueprint schemas."""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class ContentCategory(str, Enum):
    AUTO_DETECT = "auto_detect"
    COOKING_FOOD = "cooking_food"
    MINI_VLOG = "mini_vlog"
    DAILY_ROUTINE = "daily_routine"
    GRWM_GURWM = "grwm_gurwm"
    TRAVEL = "travel"
    FASHION = "fashion"
    DANCING = "dancing"
    CORPORATE_EXPLAINER = "corporate_explainer"
    LONG_FORM = "long_form"


class ProjectStatus(str, Enum):
    DRAFT = "draft"
    UPLOADING = "uploading"
    ANALYZING = "analyzing"
    READY_FOR_REVIEW = "ready_for_review"
    RENDERING = "rendering"
    COMPLETED = "completed"
    FAILED = "failed"


class TargetPlatform(str, Enum):
    YOUTUBE_SHORTS = "youtube_shorts"
    YOUTUBE_LONG = "youtube_long"
    INSTAGRAM_REELS = "instagram_reels"
    FACEBOOK_REELS = "facebook_reels"
    FACEBOOK_WATCH = "facebook_watch"


class QualityPreset(str, Enum):
    HD_30 = "720p_30fps"
    FHD_30 = "1080p_30fps"
    FHD_60 = "1080p_60fps"
    QHD_60 = "2k_60fps"
    UHD_30 = "4k_30fps"
    UHD_60 = "4k_60fps"


class ResolutionTier(str, Enum):
    HD_720P = "720p"
    FHD_1080P = "1080p"
    QHD_2K = "2k"
    UHD_4K = "4k"


class VideoCodec(str, Enum):
    H264 = "h264"
    H265 = "h265"


class BitrateTier(str, Enum):
    STANDARD = "standard"
    HIGH = "high"
    MASTER = "master"


class EditMode(str, Enum):
    FULL_AUTO = "full_auto"
    HYBRID_AUTO = "hybrid_auto"
    MANUAL = "manual"


class VoiceSettings(BaseModel):
    preserve_original_voice: bool = True
    noise_reduction_strength: float = Field(default=0.75, ge=0.0, le=1.0)
    de_reverb: bool = True
    target_lufs: float = -14.0
    voiceover_language: str = "en"


class RawClipAsset(BaseModel):
    clip_id: str
    filename: str
    uri: str
    proxy_uri: Optional[str] = None
    audio_wav_uri: Optional[str] = None
    duration_sec: float = Field(ge=0.0)
    width: int
    height: int
    fps: float


class CutClipProject(BaseModel):
    project_id: str
    user_id: str
    title: str = Field(min_length=1, max_length=200)
    category: ContentCategory = ContentCategory.AUTO_DETECT
    detected_category: Optional[str] = None
    status: ProjectStatus = ProjectStatus.DRAFT
    edit_mode: EditMode = EditMode.HYBRID_AUTO
    quality_preset: QualityPreset = QualityPreset.UHD_60
    voice_settings: VoiceSettings = Field(default_factory=VoiceSettings)
    raw_clips: List[RawClipAsset] = Field(default_factory=list)
    target_platforms: List[TargetPlatform] = Field(
        default_factory=lambda: [
            TargetPlatform.YOUTUBE_SHORTS,
            TargetPlatform.INSTAGRAM_REELS,
            TargetPlatform.FACEBOOK_REELS,
        ]
    )
    active_blueprint_id: Optional[str] = None
    error_message: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    updated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())


class SafeZone(BaseModel):
    top_pct: float = 14.0
    bottom_pct: float = 22.0
    right_pct: float = 18.0


class CanvasConfig(BaseModel):
    aspect_ratio: str = "9:16"
    width: int = 2160
    height: int = 3840
    fps: int = 60
    background_hex: str = "#07090D"
    background_blur: bool = False
    background_blur_amount: int = 20
    background_padding: int = 0
    background_pattern: str = "none"
    background_gradient: Optional[List[str]] = None
    frame_style: str = "none"
    safe_zone: SafeZone = Field(default_factory=SafeZone)


class BlueprintProfile(BaseModel):
    category: str
    pacing_style: str = "viral_fast"
    loop_enabled: bool = True
    color_lut: str = "cutclip_crystal_rec709.cube"
    ai_sharpen: bool = True
    brightness: float = 0.0
    contrast: float = 1.0
    saturation: float = 1.0
    warmth: float = 0.0
    vignette: float = 0.0
    filter_intensity: float = 1.0
    fx_intensity: float = 0.8
    video_fx: str = "none"
    visualizer_style: str = "none"
    fade_matte: float = 0.0
    highlights: float = 0.0


class ViralHook(BaseModel):
    enabled: bool = True
    source_clip_id: str
    source_start_sec: float
    source_end_sec: float
    hook_text: str
    hook_type: str = "curiosity"


class FocalPoint(BaseModel):
    x: float = Field(default=0.5, ge=0.0, le=1.0)
    y: float = Field(default=0.35, ge=0.0, le=1.0)


class ZoomKeyframe(BaseModel):
    at_sec: float
    scale: float = 1.0
    easing: str = "punch"


class BRollOverlay(BaseModel):
    query: str
    asset_uri: Optional[str] = None
    opacity: float = 1.0


class TimelineSegment(BaseModel):
    segment_id: str
    clip_id: str
    is_hook: bool = False
    source_start_sec: float = Field(ge=0.0)
    source_end_sec: float = Field(ge=0.0)
    timeline_start_sec: float = Field(ge=0.0)
    timeline_end_sec: float = Field(ge=0.0)
    speed: float = 1.0
    rotation_deg: int = 0
    fine_rotate_deg: float = 0.0
    flip_h: bool = False
    flip_v: bool = False
    reversed: bool = False
    crop_mode: str = "fill"
    animation_in: str = "none"
    volume: float = 1.0
    clip_filter: Optional[str] = None
    clip_video_fx: Optional[str] = None
    mask_shape: str = "none"
    mask_scale: float = 1.0
    mask_invert: bool = False
    mask_feather: float = 0.0
    mask_x_pct: float = 50.0
    mask_y_pct: float = 50.0
    mask_rotation_deg: float = 0.0
    opacity: float = 1.0
    fade_in_sec: float = 0.0
    fade_out_sec: float = 0.0
    crop_focal_point: FocalPoint = Field(default_factory=FocalPoint)
    zoom_keyframes: List[ZoomKeyframe] = Field(default_factory=list)
    transition_in: str = "hard_cut"
    sfx_cue: Optional[str] = None
    b_roll_overlay: Optional[BRollOverlay] = None
    excluded_by_user: bool = False


class PipOverlayItem(BaseModel):
    pip_id: str
    label: str = "PIP Cam"
    shape: str = "rounded"
    source_clip_id: Optional[str] = None
    local_uri: Optional[str] = None
    animation: str = "none"
    x_pct: float = 72.0
    y_pct: float = 24.0
    scale: float = 1.0
    opacity: float = 1.0
    border_color: str = "#ffffff"
    border_width: float = 2.0
    rotation_deg: float = 0.0
    flip_h: bool = False
    flip_v: bool = False
    muted: bool = True
    shadow: bool = True
    start_sec: float = 0.0
    end_sec: float = 5.0


class StickerOverlay(BaseModel):
    sticker_id: str
    emoji: str
    label: str
    variant: Optional[str] = None
    sub_variant: Optional[str] = None
    bg_hex: Optional[str] = None
    accent_hex: Optional[str] = None
    opacity: float = 1.0
    flip_h: bool = False
    start_sec: float = 0.0
    end_sec: float = 4.0
    x_pct: float = 50.0
    y_pct: float = 28.0
    scale: float = 1.0
    animation: str = "pop"


class TextOverlayItem(BaseModel):
    overlay_id: str
    text: str
    style: str = "neon"
    font_style: str = "bold_sans"
    font_size: int = 16
    bg_style: str = "pill_dark"
    color_hex: str = "#FFFFFF"
    opacity: float = 1.0
    letter_spacing: float = 0.0
    word_spacing: float = 0.0
    rotation_deg: float = 0.0
    shadow: bool = True
    stroke_color: Optional[str] = None
    pill_radius: Optional[float] = None
    align: str = "center"
    animation: str = "none"
    start_sec: float = 0.0
    end_sec: float = 4.0
    x_pct: float = 50.0
    y_pct: float = 22.0
    scale: float = 1.0


class SfxEvent(BaseModel):
    event_id: str
    sfx_id: str
    label: str
    at_sec: float = 0.0
    volume: float = 0.85
    audio_url: Optional[str] = None
    local_uri: Optional[str] = None
    duration_sec: Optional[float] = None


class CaptionWord(BaseModel):
    word_id: str
    text: str
    start_sec: float
    end_sec: float
    emphasis: bool = False
    color_hex: str = "#FFFFFF"
    emoji: Optional[str] = None
    deleted: bool = False


class CaptionsConfig(BaseModel):
    enabled: bool = True
    template_id: str = "hormozi_punch"
    font_family: str = "Montserrat-ExtraBold"
    position_y_pct: float = 68.0
    words: List[CaptionWord] = Field(default_factory=list)


class VocalChain(BaseModel):
    denoise_model: str = "deepfilternet3"
    eq_preset: str = "studio_warmth_presence"
    voice_fx: str = "original"
    pitch_semitones: float = 0.0
    target_lufs: float = -14.0
    true_peak_db: float = -1.0
    gain_db: float = 0.0
    volume: float = 1.0
    mute: bool = False
    solo: bool = False
    noise_reduction_strength: float = 0.75
    de_reverb: bool = True


class BgMusicConfig(BaseModel):
    track_id: Optional[str] = "lofi_indie_01"
    track_title: str = "Midnight Coffee Lo-Fi"
    genre: str = "Upbeat Lo-Fi"
    bpm: Optional[float] = 104
    base_volume: float = 0.32
    ducked_volume: float = 0.10
    duck_enabled: bool = True
    fade_in: bool = True
    fade_out: bool = True
    fade_duration_sec: float = 0.8
    fade_curve: str = "smooth"
    beat_snap: bool = False
    mute: bool = False
    solo: bool = False
    start_sec: float = 0.0
    end_sec: Optional[float] = None
    track_offset_sec: float = 0.0
    loop_song: bool = True
    duck_attack_ms: int = 50
    duck_release_ms: int = 300
    audio_url: Optional[str] = None
    local_uri: Optional[str] = None
    is_local: bool = False


class AudioMix(BaseModel):
    vocal_chain: VocalChain = Field(default_factory=VocalChain)
    bg_music: BgMusicConfig = Field(default_factory=BgMusicConfig)
    extracted_audio: bool = False
    live_monitor: bool = True


class CompositionBlueprint(BaseModel):
    blueprint_id: str
    project_id: str
    version: int = 1
    generated_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    analysis_metadata: Dict[str, Any] = Field(default_factory=dict)
    profile: BlueprintProfile
    canvas: CanvasConfig
    viral_hook: Optional[ViralHook] = None
    timeline_segments: List[TimelineSegment]
    captions: CaptionsConfig
    audio_mix: AudioMix
    stickers: List[StickerOverlay] = Field(default_factory=list)
    overlays: List[TextOverlayItem] = Field(default_factory=list)
    pip_overlays: List[PipOverlayItem] = Field(default_factory=list)
    sfx_events: List[SfxEvent] = Field(default_factory=list)
    platform_packages: Dict[str, Any] = Field(default_factory=dict)


class RenderJob(BaseModel):
    job_id: str
    project_id: str
    blueprint_id: str
    platform: TargetPlatform
    aspect_ratio: str
    resolution: str
    fps: int = 60
    codec: VideoCodec = VideoCodec.H264
    bitrate_tier: BitrateTier = BitrateTier.HIGH
    status: str = "queued"
    progress_pct: int = 0
    output_filename: Optional[str] = None
    download_url: Optional[str] = None
    file_size_bytes: Optional[int] = None
    duration_sec: Optional[float] = None
    error_message: Optional[str] = None
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    completed_at: Optional[str] = None


class CreateDemoProjectRequest(BaseModel):
    title: str = "CutClip Demo Vlog"
    category: ContentCategory = ContentCategory.MINI_VLOG
    quality_preset: QualityPreset = QualityPreset.FHD_30
    auto_hook: bool = True
    auto_captions: bool = True
    target_platforms: List[TargetPlatform] = Field(
        default_factory=lambda: [
            TargetPlatform.YOUTUBE_SHORTS,
            TargetPlatform.INSTAGRAM_REELS,
            TargetPlatform.FACEBOOK_REELS,
        ]
    )


class PromptVideoRequest(BaseModel):
    prompt: str = Field(min_length=3, max_length=2000)
    title: Optional[str] = None
    template_id: Optional[str] = None
    category: ContentCategory = ContentCategory.AUTO_DETECT
    duration_sec: float = Field(default=12.0, ge=6.0, le=60.0)
    aspect_ratio: str = "9:16"
    quality_preset: QualityPreset = QualityPreset.FHD_60
    auto_hook: bool = True
    auto_captions: bool = True
    target_platforms: List[TargetPlatform] = Field(
        default_factory=lambda: [
            TargetPlatform.YOUTUBE_SHORTS,
            TargetPlatform.INSTAGRAM_REELS,
            TargetPlatform.FACEBOOK_REELS,
        ]
    )


class PlanTierId(str, Enum):
    FREE = "free"
    CREATOR = "creator"
    PRO_STUDIO = "pro_studio"


class PlanUpdateRequest(BaseModel):
    plan_id: PlanTierId


class RenderRequest(BaseModel):
    platforms: Optional[List[TargetPlatform]] = None
    quality_preset: Optional[QualityPreset] = None
    resolution_tier: Optional[ResolutionTier] = None
    fps: Optional[int] = Field(default=None, ge=24, le=60)
    codec: Optional[VideoCodec] = None
    bitrate_tier: Optional[BitrateTier] = None
    aspect_ratio: Optional[str] = None
    plan_id: Optional[PlanTierId] = None
    enforce_plan: bool = False
