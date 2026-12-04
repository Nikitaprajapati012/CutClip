export interface CaptionWord {
  word_id: string;
  text: string;
  start_sec: number;
  end_sec: number;
  emphasis: boolean;
  color_hex: string;
  emoji?: string | null;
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
  source_start_sec: number;
  source_end_sec: number;
  timeline_start_sec: number;
  timeline_end_sec: number;
  speed: number;
  crop_focal_point: { x: number; y: number };
  zoom_keyframes: ZoomKeyframe[];
  transition_in: string;
  sfx_cue: string | null;
  excluded_by_user: boolean;
}

export interface CompositionBlueprint {
  blueprint_id: string;
  project_id: string;
  version: number;
  generated_at?: string;
  analysis_metadata: {
    source_file?: string;
    source_duration_sec?: number;
    edited_duration_sec?: number;
    silence_threshold_sec?: number;
    silences_removed_count?: number;
    whisper_backend?: string;
  };
  profile: {
    category: string;
    pacing_style: string;
    loop_enabled: boolean;
    color_lut: string;
    ai_sharpen: boolean;
  };
  canvas: {
    aspect_ratio: string;
    width: number;
    height: number;
    fps: number;
    safe_zone: {
      top_pct: number;
      bottom_pct: number;
      right_pct: number;
    };
  };
  viral_hook?: {
    enabled: boolean;
    source_clip_id: string;
    source_start_sec: number;
    source_end_sec: number;
    hook_text: string;
    hook_type: string;
  };
  timeline_segments: TimelineSegment[];
  captions: {
    template_id: string;
    font_family: string;
    position_y_pct: number;
    words: CaptionWord[];
  };
  audio_mix: {
    vocal_chain: {
      denoise_model: string;
      eq_preset: string;
      target_lufs: number;
      true_peak_db: number;
    };
    bg_music: {
      genre: string;
      bpm?: number | null;
    };
  };
  platform_packages: {
    youtube?: {
      title_variants?: string[];
      description?: string;
      tags?: string[];
      recommended_post_time?: string;
    };
    instagram?: {
      caption?: string;
      hashtags?: string[];
      cover_frame_sec?: number;
      recommended_post_time?: string;
    };
    facebook?: {
      caption?: string;
      silent_first_captions?: boolean;
      recommended_post_time?: string;
    };
  };
}

export interface CutClipProject {
  project_id: string;
  title: string;
  category: string;
  detected_category?: string | null;
  status: string;
  quality_preset: string;
  target_platforms: string[];
  raw_clips: Array<{
    clip_id: string;
    filename: string;
    duration_sec: number;
    width: number;
    height: number;
    fps: number;
  }>;
}

export interface RenderJob {
  job_id: string;
  platform: string;
  aspect_ratio: string;
  resolution: string;
  status: string;
  progress_pct: number;
  download_url?: string | null;
  file_size_bytes?: number | null;
  duration_sec?: number | null;
  error_message?: string | null;
}
