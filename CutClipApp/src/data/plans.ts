import type { AspectRatioOption, BitrateTier, ExportFps, ResolutionTier, VideoCodec } from '../types/cutclip';

export type PlanTierId = 'free' | 'creator' | 'pro_studio';

export type PlanFeatureKey =
  | 'export_2k'
  | 'export_4k'
  | 'export_60fps'
  | 'export_hevc'
  | 'export_master_bitrate'
  | 'visual_fx'
  | 'all_filters'
  | 'pro_adjust'
  | 'ai_auto_master'
  | 'clip_animations'
  | 'transitions_pro'
  | 'mask_pip'
  | 'camera_keyframes'
  | 'speed_10x'
  | 'speed_20x'
  | 'stickers_gif'
  | 'text_styles_pro'
  | 'noise_cancellation'
  | 'audio_studio_pro'
  | 'audio_duck_master'
  | 'ai_story_video'
  | 'pro_templates'
  | 'all_themes';

export interface PlanDefinition {
  id: PlanTierId;
  name: string;
  shortBadge: string;
  priceLabel: string;
  tagline: string;
  accentHex: string;
  maxResolution: ResolutionTier;
  maxFps: ExportFps;
  maxSpeed: number;
  allowHevc: boolean;
  allowMasterBitrate: boolean;
  highlights: string[];
}

const PLAN_RANK: Record<PlanTierId, number> = {
  free: 0,
  creator: 1,
  pro_studio: 2,
};

export const PLAN_CATALOG: PlanDefinition[] = [
  {
    id: 'free',
    name: 'Starter Free',
    shortBadge: 'FREE',
    priceLabel: '$0 / mo',
    tagline: 'Essential cuts, captions & 1080p export',
    accentHex: '#94a3b8',
    maxResolution: '1080p',
    maxFps: 30,
    maxSpeed: 4,
    allowHevc: false,
    allowMasterBitrate: false,
    highlights: [
      'Up to 1080p · 30 FPS export (H.264)',
      'Basic Trim, Split, Speed (up to 4x) & Canvas',
      'Basic Fade/Slide Animations & 12 Starter Filters',
      'Basic Audio (Volume/Fade) & Free Seasonal Reels',
    ],
  },
  {
    id: 'creator',
    name: 'Creator Plus',
    shortBadge: 'CREATOR',
    priceLabel: '$9 / mo',
    tagline: '2K 60fps, Visual FX, Noise Cancellation & Pro Reels',
    accentHex: '#38bdf8',
    maxResolution: '2k',
    maxFps: 60,
    maxSpeed: 10,
    allowHevc: false,
    allowMasterBitrate: false,
    highlights: [
      '2K QHD · 60 FPS silky export',
      'AI Noise Cancellation (De-Noise + De-Reverb) & Voiceover',
      'All 36 Filters, 18 Visual FX, Pro Animations & Whip Transitions',
      'Masks, Picture-in-Picture, Designer Stickers & 29 GIFs',
      'Creator & Seasonal Pro Templates + 30 Music Tracks',
    ],
  },
  {
    id: 'pro_studio',
    name: 'Studio Pro',
    shortBadge: 'STUDIO PRO',
    priceLabel: '$19 / mo',
    tagline: '4K60 HEVC Master, AI Mastering, Keyframes & All Templates',
    accentHex: '#f59e0b',
    maxResolution: '4k',
    maxFps: 60,
    maxSpeed: 20,
    allowHevc: true,
    allowMasterBitrate: true,
    highlights: [
      '4K Ultra HD · 60 FPS · H.265 HEVC & Master CRF 15',
      'AI Auto-Ducking, 5-Band Vocal EQ & Voice Changer FX',
      '1-Tap AI Auto Master + Dynamic Camera Keyframes',
      'Speed up to 20x + Optical Smooth + AI Director Mode',
      'All 10 Luxury UI Themes & Every Pro/Festival Template',
    ],
  },
];

export const FEATURE_MIN_PLAN: Record<PlanFeatureKey, { minPlan: PlanTierId; title: string }> = {
  export_2k: { minPlan: 'creator', title: '2K QHD Export' },
  export_4k: { minPlan: 'pro_studio', title: '4K Ultra HD Export' },
  export_60fps: { minPlan: 'creator', title: '60 FPS Smooth Playback Export' },
  export_hevc: { minPlan: 'pro_studio', title: 'H.265 HEVC Pro Codec' },
  export_master_bitrate: { minPlan: 'pro_studio', title: 'Master Bitrate (CRF 15)' },
  visual_fx: { minPlan: 'creator', title: '18 Categorized Visual Effects' },
  all_filters: { minPlan: 'creator', title: 'Full 36 Cinema Color LUT Library' },
  pro_adjust: { minPlan: 'creator', title: 'Pro Color Grading Adjustments' },
  ai_auto_master: { minPlan: 'pro_studio', title: '1-Tap AI Auto Master' },
  clip_animations: { minPlan: 'creator', title: 'Pro Clip Motion Animations' },
  transitions_pro: { minPlan: 'creator', title: 'Pro Whip, Glitch & Beat Transitions' },
  mask_pip: { minPlan: 'creator', title: 'Shape Masks & PIP Multi-Cam' },
  camera_keyframes: { minPlan: 'pro_studio', title: 'Dynamic Camera Motion Keyframes' },
  speed_10x: { minPlan: 'creator', title: 'High-Speed Ramp up to 10x' },
  speed_20x: { minPlan: 'pro_studio', title: 'Hyper Speed up to 20x & Optical Smooth' },
  stickers_gif: { minPlan: 'creator', title: 'Designer Stickers & Animated GIFs' },
  text_styles_pro: { minPlan: 'creator', title: 'Creative Text Templates & Motion' },
  noise_cancellation: { minPlan: 'creator', title: 'AI Noise Cancellation & De-Reverb' },
  audio_studio_pro: { minPlan: 'creator', title: 'Audio Studio SFX, Voiceover & 30 Tracks' },
  audio_duck_master: { minPlan: 'pro_studio', title: 'AI Auto-Ducking, 5-Band EQ & Voice FX' },
  ai_story_video: { minPlan: 'pro_studio', title: 'AI Storyteller Motion Video & AI Mode' },
  pro_templates: { minPlan: 'creator', title: 'Pro Ready-Made Reel Templates' },
  all_themes: { minPlan: 'creator', title: 'Luxury Studio UI Themes' },
};

export function getPlanDefinition(planId: PlanTierId): PlanDefinition {
  return PLAN_CATALOG.find(p => p.id === planId) ?? PLAN_CATALOG[0];
}

export function hasPlanAccess(currentPlan: PlanTierId, feature: PlanFeatureKey): boolean {
  const req = FEATURE_MIN_PLAN[feature]?.minPlan ?? 'free';
  return PLAN_RANK[currentPlan] >= PLAN_RANK[req];
}

export function getRequiredPlanBadge(feature: PlanFeatureKey): string {
  const req = FEATURE_MIN_PLAN[feature]?.minPlan ?? 'creator';
  return req === 'pro_studio' ? 'PRO' : req === 'creator' ? 'CREATOR' : 'FREE';
}

export function clampExportSettingsForPlan(
  planId: PlanTierId,
  settings: {
    resolution: ResolutionTier;
    fps: ExportFps;
    codec: VideoCodec;
    bitrateTier: BitrateTier;
    aspectRatio: AspectRatioOption;
  },
): {
  resolution: ResolutionTier;
  fps: ExportFps;
  codec: VideoCodec;
  bitrateTier: BitrateTier;
  aspectRatio: AspectRatioOption;
} {
  const plan = getPlanDefinition(planId);
  let resolution = settings.resolution;
  if (plan.maxResolution === '1080p' && (resolution === '2k' || resolution === '4k')) {
    resolution = '1080p';
  } else if (plan.maxResolution === '2k' && resolution === '4k') {
    resolution = '2k';
  }
  const fps: ExportFps = settings.fps > plan.maxFps ? plan.maxFps : settings.fps;
  const codec: VideoCodec = !plan.allowHevc && settings.codec === 'h265' ? 'h264' : settings.codec;
  const bitrateTier: BitrateTier =
    !plan.allowMasterBitrate && settings.bitrateTier === 'master' ? 'high' : settings.bitrateTier;
  return {
    ...settings,
    resolution,
    fps,
    codec,
    bitrateTier,
  };
}
