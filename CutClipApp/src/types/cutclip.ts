export type ContentCategory =
  | 'auto_detect'
  | 'cooking_food'
  | 'mini_vlog'
  | 'daily_routine'
  | 'grwm_gurwm'
  | 'travel'
  | 'fashion'
  | 'dancing'
  | 'corporate_explainer'
  | 'long_form';

export type QualityPreset =
  | '720p_30fps'
  | '1080p_30fps'
  | '1080p_60fps'
  | '2k_60fps'
  | '4k_30fps'
  | '4k_60fps';

export type ResolutionTier = '720p' | '1080p' | '2k' | '4k';
export type ExportFps = 24 | 30 | 60;
export type VideoCodec = 'h264' | 'h265';
export type BitrateTier = 'standard' | 'high' | 'master';
export type AspectRatioOption =
  | '9:16'
  | '16:9'
  | '4:5'
  | '3:4'
  | '1:1'
  | '4:3'
  | '3:2'
  | '2:3'
  | '2.35:1'
  | '21:9';
export type AppMode = 'quick' | 'pro' | 'ai';
export type { PlanFeatureKey, PlanTierId } from '../data/plans';
export type AppThemeId =
  | 'obsidian_cyan'
  | 'royal_amethyst'
  | 'crimson_studio'
  | 'emerald_pro'
  | 'gold_prestige'
  | 'sapphire_glass'
  | 'sunset_amber'
  | 'cyber_magenta'
  | 'arctic_slate'
  | 'blush_pearl';

export type TargetPlatform =
  | 'youtube_shorts'
  | 'youtube_long'
  | 'instagram_reels'
  | 'facebook_reels'
  | 'facebook_watch';

export type PlatformKey = 'youtube' | 'instagram' | 'facebook';

export interface PickedClip {
  id: string;
  uri: string;
  fileName: string;
  type: string;
  duration?: number;
  width?: number;
  height?: number;
  fileSize?: number;
  selectionOrder?: number;
}

export interface CaptionWord {
  word_id: string;
  text: string;
  start_sec: number;
  end_sec: number;
  emphasis: boolean;
  color_hex: string;
  deleted: boolean;
}

export interface ZoomKeyframe {
  at_sec: number;
  scale: number;
  easing: string;
}

export interface TimelineSegment {
  segment_id: string;
  clip_id: string;
  is_hook: boolean;
  is_blank?: boolean;
  source_start_sec: number;
  source_end_sec: number;
  timeline_start_sec: number;
  timeline_end_sec: number;
  speed: number;
  rotation_deg?: number;
  fine_rotate_deg?: number;
  flip_h?: boolean;
  flip_v?: boolean;
  reversed?: boolean;
  crop_mode?: string;
  animation_in?: string;
  volume?: number;
  clip_filter?: string | null;
  clip_video_fx?: string | null;
  mask_shape?: string;
  mask_border_hex?: string;
  mask_scale?: number;
  mask_invert?: boolean;
  mask_feather?: number;
  mask_x_pct?: number;
  mask_y_pct?: number;
  mask_rotation_deg?: number;
  opacity?: number;
  fade_in_sec?: number;
  fade_out_sec?: number;
  crop_focal_point: { x: number; y: number };
  crop_ratio?: string;
  clip_background?: {
    background_hex?: string;
    background_gradient?: [string, string] | null;
    background_blur?: boolean;
    background_blur_amount?: number;
    background_pattern?: string;
    background_padding?: number;
  } | null;
  zoom_keyframes: ZoomKeyframe[];
  transition_in: string;
  sfx_cue: string | null;
  excluded_by_user: boolean;
}

export interface StickerOverlay {
  sticker_id: string;
  emoji: string;
  label: string;
  variant?: 'cta' | 'badge' | 'neon' | 'comic' | 'emoji' | 'gif' | 'photo' | 'text' | 'sound';
  sub_variant?: string;
  svg_url?: string;
  image_uri?: string;
  photo_shape?: 'rect' | 'circle' | 'pill' | 'polaroid';
  border_hex?: string;
  border_width?: number;
  sfx_id?: string;
  sfx_label?: string;
  sfx_volume?: number;
  bg_hex?: string;
  accent_hex?: string;
  opacity?: number;
  flip_h?: boolean;
  start_sec: number;
  end_sec: number;
  x_pct: number;
  y_pct: number;
  scale: number;
  animation: string;
}

export interface PipOverlayItem {
  pip_id: string;
  label: string;
  shape: 'rect' | 'circle' | 'rounded' | 'pill' | 'diamond' | 'heart';
  source_clip_id?: string;
  local_uri?: string;
  animation?: string;
  x_pct: number;
  y_pct: number;
  scale: number;
  opacity?: number;
  blend_mode?: 'normal' | 'screen' | 'overlay' | 'darken';
  chroma_key_hex?: string | null;
  border_color?: string;
  border_width?: number;
  rotation_deg?: number;
  flip_h?: boolean;
  flip_v?: boolean;
  muted?: boolean;
  volume?: number;
  shadow?: boolean;
  speed?: number;
  filter_id?: string;
  crop_ratio?: string;
  crop_focal_x?: number;
  crop_focal_y?: number;
  crop_zoom?: number;
  mask_shape?: string;
  mask_border_hex?: string;
  mask_scale?: number;
  mask_x_pct?: number;
  mask_y_pct?: number;
  frozen?: boolean;
  start_sec: number;
  end_sec: number;
}

export interface ProfileGradeExt {
  filter_intensity?: number;
}

export interface TextOverlayItem {
  overlay_id: string;
  text: string;
  style: string;
  font_style?: string;
  font_size?: number;
  bg_style?: string;
  color_hex: string;
  opacity?: number;
  letter_spacing?: number;
  word_spacing?: number;
  rotation_deg?: number;
  shadow?: boolean;
  shadow_color?: string;
  shadow_blur?: number;
  shadow_opacity?: number;
  shadow_offset_x?: number;
  shadow_offset_y?: number;
  stroke_color?: string;
  stroke_width?: number;
  outer_stroke_color?: string;
  outer_stroke_width?: number;
  gradient_colors?: [string, string];
  gradient_angle?: number;
  glow_color?: string;
  glow_intensity?: number;
  extrude_depth?: number;
  extrude_color?: string;
  glitch_offset?: number;
  label_color?: string;
  label_opacity?: number;
  label_border_color?: string;
  label_border_width?: number;
  label_padding_x?: number;
  label_padding_y?: number;
  pill_radius?: number;
  line_height_mult?: number;
  text_case?: 'none' | 'uppercase' | 'lowercase';
  blend_mode?: 'normal' | 'screen' | 'overlay' | 'soft' | 'vivid';
  style_preset_id?: string;
  align?: 'left' | 'center' | 'right';
  animation?: string;
  animation_out?: string;
  animation_loop?: string;
  animation_duration_sec?: number;
  start_sec: number;
  end_sec: number;
  x_pct: number;
  y_pct: number;
  scale: number;
}

export interface SfxEvent {
  event_id: string;
  sfx_id: string;
  label: string;
  at_sec: number;
  volume: number;
  audio_url?: string;
  local_uri?: string;
  duration_sec?: number;
}

export interface LocalAudioTrack {
  id: string;
  title: string;
  local_uri: string;
  audio_url?: string;
  duration_sec: number;
}

export interface YouTubePackage {
  title_variants: string[];
  description: string;
  tags: string[];
  chapters?: Array<{ time: string; label: string }>;
  recommended_post_time: string;
}

export interface InstagramPackage {
  caption: string;
  hashtags: string[];
  cover_frame_sec?: number;
  recommended_post_time: string;
}

export interface FacebookPackage {
  caption: string;
  silent_first_captions: boolean;
  recommended_post_time: string;
}

export interface PlatformPackages {
  youtube?: YouTubePackage;
  instagram?: InstagramPackage;
  facebook?: FacebookPackage;
}

export interface CompositionBlueprint {
  blueprint_id: string;
  project_id: string;
  version: number;
  analysis_metadata: {
    source_file?: string;
    source_duration_sec?: number;
    edited_duration_sec?: number;
    silences_removed_count?: number;
    whisper_backend?: string;
  };
  profile: {
    category: string;
    pacing_style: string;
    loop_enabled: boolean;
    color_lut: string;
    ai_sharpen: boolean;
    brightness?: number;
    contrast?: number;
    saturation?: number;
    warmth?: number;
    vignette?: number;
    filter_intensity?: number;
    fx_intensity?: number;
    video_fx?: string;
    visualizer_style?: string;
    fade_matte?: number;
    highlights?: number;
    color_curve?: {
      channel: 'rgb' | 'r' | 'g' | 'b';
      shadows: number;
      midtones: number;
      highlights: number;
    };
    filter_hsl?: {
      hue_deg: number;
      sat_boost: number;
      luma_shift: number;
    };
  };
  canvas: {
    aspect_ratio: string;
    width: number;
    height: number;
    fps: number;
    background_hex?: string;
    background_blur?: boolean;
    background_blur_amount?: number;
    background_padding?: number;
    background_pattern?: string;
    background_gradient?: [string, string] | null;
    frame_style?: string;
    safe_zone: {
      top_pct: number;
      bottom_pct: number;
      right_pct: number;
    };
  };
  viral_hook?: {
    enabled: boolean;
    source_start_sec: number;
    source_end_sec: number;
    hook_text: string;
    hook_type: string;
  };
  timeline_segments: TimelineSegment[];
  captions: {
    enabled?: boolean;
    template_id: string;
    font_family: string;
    position_y_pct: number;
    highlight_color?: string;
    text_color?: string;
    font_size?: number;
    uppercase?: boolean;
    words_per_line?: number;
    align?: 'left' | 'center' | 'right';
    box_style?: 'none' | 'dark' | 'glass' | 'accent';
    stroke_style?: 'none' | 'thin' | 'bold';
    words: CaptionWord[];
  };
  audio_mix: {
    vocal_chain: {
      denoise_model: string;
      eq_preset: string;
      voice_fx?: string;
      pitch_semitones?: number;
      target_lufs: number;
      volume?: number;
      mute?: boolean;
      solo?: boolean;
      noise_reduction_strength?: number;
      de_reverb?: boolean;
      voice_enhance_enabled?: boolean;
      voice_enhance_mode?: 'studio_crisp' | 'podcast_warm' | 'de_noise' | 'broadcast';
    };
    bg_music: {
      track_id?: string;
      track_title?: string;
      genre: string;
      bpm?: number | null;
      base_volume?: number;
      ducked_volume?: number;
      duck_enabled?: boolean;
      fade_in?: boolean;
      fade_out?: boolean;
      fade_duration_sec?: number;
      fade_curve?: 'smooth' | 'linear' | 'punch';
      beat_snap?: boolean;
      mute?: boolean;
      solo?: boolean;
      start_sec?: number;
      end_sec?: number;
      track_offset_sec?: number;
      loop_song?: boolean;
      audio_url?: string;
      local_uri?: string;
      is_local?: boolean;
    };
    extracted_audio?: boolean;
    live_monitor?: boolean;
  };
  stickers?: StickerOverlay[];
  overlays?: TextOverlayItem[];
  pip_overlays?: PipOverlayItem[];
  sfx_events?: SfxEvent[];
  platform_packages: PlatformPackages;
}

export interface RawClipAsset {
  clip_id: string;
  filename: string;
  duration_sec: number;
  width: number;
  height: number;
  fps: number;
}

export interface CutClipProject {
  project_id: string;
  title: string;
  category: ContentCategory;
  detected_category?: string | null;
  status: string;
  quality_preset: QualityPreset;
  target_platforms: TargetPlatform[];
  raw_clips: RawClipAsset[];
  total_duration_sec?: number;
  created_at?: string;
  updated_at?: string;
}

export interface ProjectCreationProgress {
  percent: number;
  stage: string;
  detail?: string;
}

export interface RenderJob {
  job_id: string;
  platform: TargetPlatform;
  aspect_ratio: string;
  resolution: string;
  fps: number;
  codec: VideoCodec;
  bitrate_tier: BitrateTier;
  status: string;
  progress_pct: number;
  download_url?: string | null;
  file_size_bytes?: number | null;
  duration_sec?: number | null;
}
