import { z } from 'zod';

export const ContentCategorySchema = z.enum([
  'auto_detect',
  'cooking_food',
  'mini_vlog',
  'daily_routine',
  'grwm_gurwm',
  'travel',
  'fashion',
  'dancing',
  'corporate_explainer',
  'long_form',
]);
export type ContentCategory = z.infer<typeof ContentCategorySchema>;

export const ProjectStatusSchema = z.enum([
  'draft',
  'uploading',
  'analyzing',
  'ready_for_review',
  'rendering',
  'completed',
  'failed',
]);
export type ProjectStatus = z.infer<typeof ProjectStatusSchema>;

export const TargetPlatformSchema = z.enum([
  'youtube_shorts',
  'youtube_long',
  'instagram_reels',
  'facebook_reels',
  'facebook_watch',
]);
export type TargetPlatform = z.infer<typeof TargetPlatformSchema>;

export const QualityPresetSchema = z.enum([
  '720p_30fps',
  '1080p_30fps',
  '1080p_60fps',
  '2k_60fps',
  '4k_30fps',
  '4k_60fps',
]);
export type QualityPreset = z.infer<typeof QualityPresetSchema>;

export const ResolutionTierSchema = z.enum(['720p', '1080p', '2k', '4k']);
export type ResolutionTier = z.infer<typeof ResolutionTierSchema>;

export const VideoCodecSchema = z.enum(['h264', 'h265']);
export type VideoCodec = z.infer<typeof VideoCodecSchema>;

export const BitrateTierSchema = z.enum(['standard', 'high', 'master']);
export type BitrateTier = z.infer<typeof BitrateTierSchema>;

export const EditModeSchema = z.enum(['full_auto', 'hybrid_auto', 'manual']);
export type EditMode = z.infer<typeof EditModeSchema>;

export const PlanTierIdSchema = z.enum(['free', 'creator', 'pro_studio']);
export type PlanTierId = z.infer<typeof PlanTierIdSchema>;

export const VoiceSettingsSchema = z.object({
  preserve_original_voice: z.boolean().default(true),
  noise_reduction_strength: z.number().min(0).max(1).default(0.75),
  de_reverb: z.boolean().default(true),
  target_lufs: z.number().default(-14.0),
  voiceover_language: z.string().default('en'),
});
export type VoiceSettings = z.infer<typeof VoiceSettingsSchema>;

export const RawClipAssetSchema = z.object({
  clip_id: z.string(),
  filename: z.string(),
  uri: z.string(),
  proxy_uri: z.string().nullable().optional(),
  audio_wav_uri: z.string().nullable().optional(),
  duration_sec: z.number().min(0),
  width: z.number().int(),
  height: z.number().int(),
  fps: z.number(),
});
export type RawClipAsset = z.infer<typeof RawClipAssetSchema>;

export const DEFAULT_PLATFORMS: TargetPlatform[] = [
  'youtube_shorts',
  'instagram_reels',
  'facebook_reels',
];

export const CutClipProjectSchema = z.object({
  project_id: z.string(),
  user_id: z.string(),
  title: z.string().min(1).max(200),
  category: ContentCategorySchema.default('auto_detect'),
  detected_category: z.string().nullable().optional(),
  status: ProjectStatusSchema.default('draft'),
  edit_mode: EditModeSchema.default('hybrid_auto'),
  quality_preset: QualityPresetSchema.default('4k_60fps'),
  voice_settings: VoiceSettingsSchema.default({}),
  raw_clips: z.array(RawClipAssetSchema).default([]),
  total_duration_sec: z.number().min(0).optional(),
  target_platforms: z.array(TargetPlatformSchema).default(DEFAULT_PLATFORMS),
  active_blueprint_id: z.string().nullable().optional(),
  error_message: z.string().nullable().optional(),
  created_at: z.string().default(() => new Date().toISOString()),
  updated_at: z.string().default(() => new Date().toISOString()),
});
export type CutClipProject = z.infer<typeof CutClipProjectSchema>;

export const SafeZoneSchema = z.object({
  top_pct: z.number().default(14.0),
  bottom_pct: z.number().default(22.0),
  right_pct: z.number().default(18.0),
});
export type SafeZone = z.infer<typeof SafeZoneSchema>;

export const CanvasConfigSchema = z.object({
  aspect_ratio: z.string().default('9:16'),
  width: z.number().int().default(2160),
  height: z.number().int().default(3840),
  fps: z.number().int().default(60),
  background_hex: z.string().default('#07090D'),
  background_blur: z.boolean().default(false),
  background_blur_amount: z.number().int().default(20),
  background_padding: z.number().int().default(0),
  background_pattern: z.string().default('none'),
  background_gradient: z.array(z.string()).nullable().optional(),
  frame_style: z.string().default('none'),
  safe_zone: SafeZoneSchema.default({}),
});
export type CanvasConfig = z.infer<typeof CanvasConfigSchema>;

export const BlueprintProfileSchema = z.object({
  category: z.string(),
  pacing_style: z.string().default('viral_fast'),
  loop_enabled: z.boolean().default(true),
  color_lut: z.string().default('cutclip_crystal_rec709.cube'),
  ai_sharpen: z.boolean().default(true),
  brightness: z.number().default(0.0),
  contrast: z.number().default(1.0),
  saturation: z.number().default(1.0),
  warmth: z.number().default(0.0),
  vignette: z.number().default(0.0),
  filter_intensity: z.number().default(1.0),
  fx_intensity: z.number().default(0.8),
  video_fx: z.string().default('none'),
  visualizer_style: z.string().default('none'),
  fade_matte: z.number().default(0.0),
  highlights: z.number().default(0.0),
  color_curve: z
    .object({
      channel: z.enum(['rgb', 'r', 'g', 'b']).default('rgb'),
      shadows: z.number().default(0.25),
      midtones: z.number().default(0.5),
      highlights: z.number().default(0.75),
    })
    .optional(),
  filter_hsl: z
    .object({
      hue_deg: z.number().default(0),
      sat_boost: z.number().default(1.0),
      luma_shift: z.number().default(0),
    })
    .optional(),
});
export type BlueprintProfile = z.infer<typeof BlueprintProfileSchema>;

export const ViralHookSchema = z.object({
  enabled: z.boolean().default(true),
  source_clip_id: z.string().default('clip_001'),
  source_start_sec: z.number(),
  source_end_sec: z.number(),
  hook_text: z.string(),
  hook_type: z.string().default('curiosity'),
});
export type ViralHook = z.infer<typeof ViralHookSchema>;

export const FocalPointSchema = z.object({
  x: z.number().min(0).max(1).default(0.5),
  y: z.number().min(0).max(1).default(0.35),
});
export type FocalPoint = z.infer<typeof FocalPointSchema>;

export const ZoomKeyframeSchema = z.object({
  at_sec: z.number(),
  scale: z.number().default(1.0),
  easing: z.string().default('punch'),
});
export type ZoomKeyframe = z.infer<typeof ZoomKeyframeSchema>;

export const BRollOverlaySchema = z.object({
  query: z.string(),
  asset_uri: z.string().nullable().optional(),
  opacity: z.number().default(1.0),
});
export type BRollOverlay = z.infer<typeof BRollOverlaySchema>;

export const TimelineSegmentSchema = z.object({
  segment_id: z.string(),
  clip_id: z.string(),
  is_hook: z.boolean().default(false),
  is_blank: z.boolean().optional(),
  source_start_sec: z.number().min(0),
  source_end_sec: z.number().min(0),
  timeline_start_sec: z.number().min(0),
  timeline_end_sec: z.number().min(0),
  speed: z.number().default(1.0),
  rotation_deg: z.number().int().default(0),
  fine_rotate_deg: z.number().default(0.0),
  flip_h: z.boolean().default(false),
  flip_v: z.boolean().default(false),
  reversed: z.boolean().default(false),
  crop_mode: z.string().default('fill'),
  animation_in: z.string().default('none'),
  volume: z.number().default(1.0),
  clip_filter: z.string().nullable().optional(),
  clip_video_fx: z.string().nullable().optional(),
  mask_shape: z.string().default('none'),
  mask_border_hex: z.string().nullable().optional(),
  mask_scale: z.number().default(1.0),
  mask_invert: z.boolean().default(false),
  mask_feather: z.number().default(0.0),
  mask_x_pct: z.number().default(50.0),
  mask_y_pct: z.number().default(50.0),
  mask_rotation_deg: z.number().default(0.0),
  opacity: z.number().default(1.0),
  fade_in_sec: z.number().default(0.0),
  fade_out_sec: z.number().default(0.0),
  crop_focal_point: FocalPointSchema.default({}),
  crop_ratio: z.string().nullable().optional(),
  clip_background: z
    .object({
      background_hex: z.string().optional(),
      background_gradient: z.array(z.string()).nullable().optional(),
      background_blur: z.boolean().optional(),
      background_blur_amount: z.number().optional(),
      background_pattern: z.string().optional(),
      background_padding: z.number().optional(),
    })
    .nullable()
    .optional(),
  zoom_keyframes: z.array(ZoomKeyframeSchema).default([]),
  transition_in: z.string().default('hard_cut'),
  sfx_cue: z.string().nullable().optional(),
  b_roll_overlay: BRollOverlaySchema.nullable().optional(),
  excluded_by_user: z.boolean().default(false),
});
export type TimelineSegment = z.infer<typeof TimelineSegmentSchema>;

export const PipOverlayItemSchema = z.object({
  pip_id: z.string(),
  label: z.string().default('PIP Cam'),
  shape: z.string().default('rounded'),
  source_clip_id: z.string().nullable().optional(),
  local_uri: z.string().nullable().optional(),
  animation: z.string().default('none'),
  x_pct: z.number().default(72.0),
  y_pct: z.number().default(24.0),
  scale: z.number().default(1.0),
  opacity: z.number().default(1.0),
  blend_mode: z.enum(['normal', 'screen', 'overlay', 'darken']).optional(),
  chroma_key_hex: z.string().nullable().optional(),
  border_color: z.string().default('#ffffff'),
  border_width: z.number().default(2.0),
  rotation_deg: z.number().default(0.0),
  flip_h: z.boolean().default(false),
  flip_v: z.boolean().default(false),
  muted: z.boolean().default(true),
  volume: z.number().default(1.0),
  shadow: z.boolean().default(true),
  speed: z.number().default(1.0),
  filter_id: z.string().optional(),
  crop_ratio: z.string().optional(),
  frozen: z.boolean().default(false),
  start_sec: z.number().default(0.0),
  end_sec: z.number().default(5.0),
});
export type PipOverlayItem = z.infer<typeof PipOverlayItemSchema>;

export const StickerOverlaySchema = z.object({
  sticker_id: z.string(),
  emoji: z.string(),
  label: z.string(),
  variant: z.string().nullable().optional(),
  sub_variant: z.string().nullable().optional(),
  svg_url: z.string().nullable().optional(),
  bg_hex: z.string().nullable().optional(),
  accent_hex: z.string().nullable().optional(),
  opacity: z.number().default(1.0),
  flip_h: z.boolean().default(false),
  start_sec: z.number().default(0.0),
  end_sec: z.number().default(4.0),
  x_pct: z.number().default(50.0),
  y_pct: z.number().default(28.0),
  scale: z.number().default(1.0),
  animation: z.string().default('pop'),
});
export type StickerOverlay = z.infer<typeof StickerOverlaySchema>;

export const TextOverlayItemSchema = z.object({
  overlay_id: z.string(),
  text: z.string(),
  style: z.string().default('neon'),
  font_style: z.string().default('bold_sans'),
  font_size: z.number().int().default(16),
  bg_style: z.string().default('pill_dark'),
  color_hex: z.string().default('#FFFFFF'),
  opacity: z.number().default(1.0),
  letter_spacing: z.number().default(0.0),
  word_spacing: z.number().default(0.0),
  rotation_deg: z.number().default(0.0),
  shadow: z.boolean().default(true),
  stroke_color: z.string().nullable().optional(),
  pill_radius: z.number().nullable().optional(),
  align: z.string().default('center'),
  animation: z.string().default('none'),
  start_sec: z.number().default(0.0),
  end_sec: z.number().default(4.0),
  x_pct: z.number().default(50.0),
  y_pct: z.number().default(22.0),
  scale: z.number().default(1.0),
});
export type TextOverlayItem = z.infer<typeof TextOverlayItemSchema>;

export const SfxEventSchema = z.object({
  event_id: z.string(),
  sfx_id: z.string(),
  label: z.string(),
  at_sec: z.number().default(0.0),
  volume: z.number().default(0.85),
  audio_url: z.string().nullable().optional(),
  local_uri: z.string().nullable().optional(),
  duration_sec: z.number().nullable().optional(),
});
export type SfxEvent = z.infer<typeof SfxEventSchema>;

export const CaptionWordSchema = z.object({
  word_id: z.string(),
  text: z.string(),
  start_sec: z.number(),
  end_sec: z.number(),
  emphasis: z.boolean().default(false),
  color_hex: z.string().default('#FFFFFF'),
  emoji: z.string().nullable().optional(),
  deleted: z.boolean().default(false),
});
export type CaptionWord = z.infer<typeof CaptionWordSchema>;

export const CaptionsConfigSchema = z.object({
  enabled: z.boolean().default(true),
  template_id: z.string().default('hormozi_punch'),
  font_family: z.string().default('Montserrat-ExtraBold'),
  position_y_pct: z.number().default(68.0),
  words: z.array(CaptionWordSchema).default([]),
});
export type CaptionsConfig = z.infer<typeof CaptionsConfigSchema>;

export const VocalChainSchema = z.object({
  denoise_model: z.string().default('deepfilternet3'),
  eq_preset: z.string().default('studio_warmth_presence'),
  voice_fx: z.string().default('original'),
  pitch_semitones: z.number().default(0.0),
  target_lufs: z.number().default(-14.0),
  true_peak_db: z.number().default(-1.0),
  gain_db: z.number().default(0.0),
  volume: z.number().default(1.0),
  mute: z.boolean().default(false),
  solo: z.boolean().default(false),
  noise_reduction_strength: z.number().default(0.75),
  de_reverb: z.boolean().default(true),
  voice_enhance_enabled: z.boolean().default(false),
  voice_enhance_mode: z.string().default('studio_crisp'),
});
export type VocalChain = z.infer<typeof VocalChainSchema>;

export const BgMusicConfigSchema = z.object({
  track_id: z.string().nullable().optional().default('lofi_indie_01'),
  track_title: z.string().default('Midnight Coffee Lo-Fi'),
  genre: z.string().default('Upbeat Lo-Fi'),
  bpm: z.number().nullable().optional().default(104),
  base_volume: z.number().default(0.32),
  ducked_volume: z.number().default(0.1),
  duck_enabled: z.boolean().default(true),
  fade_in: z.boolean().default(true),
  fade_out: z.boolean().default(true),
  fade_duration_sec: z.number().default(0.8),
  fade_curve: z.string().default('smooth'),
  beat_snap: z.boolean().default(false),
  mute: z.boolean().default(false),
  solo: z.boolean().default(false),
  start_sec: z.number().default(0.0),
  end_sec: z.number().nullable().optional(),
  track_offset_sec: z.number().default(0.0),
  loop_song: z.boolean().default(true),
  duck_attack_ms: z.number().int().default(50),
  duck_release_ms: z.number().int().default(300),
  audio_url: z.string().nullable().optional(),
  local_uri: z.string().nullable().optional(),
  is_local: z.boolean().default(false),
});
export type BgMusicConfig = z.infer<typeof BgMusicConfigSchema>;

export const AudioMixSchema = z.object({
  vocal_chain: VocalChainSchema.default({}),
  bg_music: BgMusicConfigSchema.default({}),
  extracted_audio: z.boolean().default(false),
  live_monitor: z.boolean().default(true),
});
export type AudioMix = z.infer<typeof AudioMixSchema>;

export const CompositionBlueprintSchema = z.object({
  blueprint_id: z.string(),
  project_id: z.string(),
  version: z.number().int().default(1),
  generated_at: z.string().default(() => new Date().toISOString()),
  analysis_metadata: z.record(z.unknown()).default({}),
  profile: BlueprintProfileSchema,
  canvas: CanvasConfigSchema,
  viral_hook: ViralHookSchema.nullable().optional(),
  timeline_segments: z.array(TimelineSegmentSchema),
  captions: CaptionsConfigSchema,
  audio_mix: AudioMixSchema,
  stickers: z.array(StickerOverlaySchema).default([]),
  overlays: z.array(TextOverlayItemSchema).default([]),
  pip_overlays: z.array(PipOverlayItemSchema).default([]),
  sfx_events: z.array(SfxEventSchema).default([]),
  platform_packages: z.record(z.unknown()).default({}),
});
export type CompositionBlueprint = z.infer<typeof CompositionBlueprintSchema>;

export const RenderJobSchema = z.object({
  job_id: z.string(),
  project_id: z.string(),
  blueprint_id: z.string(),
  platform: TargetPlatformSchema,
  aspect_ratio: z.string(),
  resolution: z.string(),
  fps: z.number().int().default(60),
  codec: VideoCodecSchema.default('h264'),
  bitrate_tier: BitrateTierSchema.default('high'),
  status: z.string().default('queued'),
  progress_pct: z.number().int().default(0),
  output_filename: z.string().nullable().optional(),
  download_url: z.string().nullable().optional(),
  file_size_bytes: z.number().int().nullable().optional(),
  duration_sec: z.number().nullable().optional(),
  error_message: z.string().nullable().optional(),
  created_at: z.string().default(() => new Date().toISOString()),
  completed_at: z.string().nullable().optional(),
});
export type RenderJob = z.infer<typeof RenderJobSchema>;

export const CreateDemoProjectRequestSchema = z.object({
  title: z.string().default('CutClip Demo Vlog'),
  category: ContentCategorySchema.default('mini_vlog'),
  quality_preset: QualityPresetSchema.default('1080p_30fps'),
  auto_hook: z.boolean().default(true),
  auto_captions: z.boolean().default(true),
  target_platforms: z.array(TargetPlatformSchema).default(DEFAULT_PLATFORMS),
});
export type CreateDemoProjectRequest = z.infer<typeof CreateDemoProjectRequestSchema>;

export const PromptVideoRequestSchema = z.object({
  prompt: z.string().min(3).max(2000),
  title: z.string().nullable().optional(),
  template_id: z.string().nullable().optional(),
  category: ContentCategorySchema.default('auto_detect'),
  duration_sec: z.number().min(6.0).max(60.0).default(12.0),
  aspect_ratio: z.string().default('9:16'),
  quality_preset: QualityPresetSchema.default('1080p_60fps'),
  auto_hook: z.boolean().default(true),
  auto_captions: z.boolean().default(true),
  target_platforms: z.array(TargetPlatformSchema).default(DEFAULT_PLATFORMS),
});
export type PromptVideoRequest = z.infer<typeof PromptVideoRequestSchema>;

export const PlanUpdateRequestSchema = z.object({
  plan_id: PlanTierIdSchema,
});
export type PlanUpdateRequest = z.infer<typeof PlanUpdateRequestSchema>;

export const RenderRequestSchema = z.object({
  platforms: z.array(TargetPlatformSchema).nullable().optional(),
  quality_preset: QualityPresetSchema.nullable().optional(),
  resolution_tier: ResolutionTierSchema.nullable().optional(),
  fps: z.number().int().min(24).max(60).nullable().optional(),
  codec: VideoCodecSchema.nullable().optional(),
  bitrate_tier: BitrateTierSchema.nullable().optional(),
  aspect_ratio: z.string().nullable().optional(),
  plan_id: PlanTierIdSchema.nullable().optional(),
  enforce_plan: z.boolean().default(false),
});
export type RenderRequest = z.infer<typeof RenderRequestSchema>;
