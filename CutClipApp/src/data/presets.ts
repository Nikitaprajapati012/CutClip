import type {
  AspectRatioOption,
  BitrateTier,
  ContentCategory,
  ExportFps,
  PlatformKey,
  ResolutionTier,
  TargetPlatform,
  VideoCodec,
} from '../types/cutclip';

export interface NicheCardPreset {
  id: ContentCategory;
  emoji: string;
  label: string;
  tagline: string;
  color: string;
  editHighlight: string;
}

export const NICHE_CARDS: NicheCardPreset[] = [
  {
    id: 'auto_detect',
    emoji: '🪄',
    label: 'Auto-Detect',
    tagline: 'AI picks pacing & LUT',
    color: '#38bdf8',
    editHighlight: 'Smart niche detection + 3s hook',
  },
  {
    id: 'cooking_food',
    emoji: '🍳',
    label: 'Cooking',
    tagline: 'ASMR sizzle + recipe tags',
    color: '#fb923c',
    editHighlight: 'True-color LUT · Keeps crunch & sizzle',
  },
  {
    id: 'grwm_gurwm',
    emoji: '✨',
    label: 'GRWM',
    tagline: 'Warm glow + product tags',
    color: '#f472b6',
    editHighlight: 'Skin-tone LUT · Tight pause cuts',
  },
  {
    id: 'mini_vlog',
    emoji: '🎬',
    label: 'Mini Vlog',
    tagline: '>350ms cuts + 2.5s zoom',
    color: '#a78bfa',
    editHighlight: 'High-retention hook + Lo-Fi ducking',
  },
  {
    id: 'daily_routine',
    emoji: '☀️',
    label: 'Routine',
    tagline: 'Morning aesthetic + stamps',
    color: '#facc15',
    editHighlight: 'Conversational cuts + time badges',
  },
  {
    id: 'dancing',
    emoji: '💃',
    label: 'Dancing',
    tagline: 'Beat-synced · No cut',
    color: '#ec4899',
    editHighlight: 'BPM downbeat cuts + speed ramps',
  },
  {
    id: 'travel',
    emoji: '✈️',
    label: 'Travel',
    tagline: 'Teal/orange + scene peaks',
    color: '#2dd4bf',
    editHighlight: 'Scene energy peaks + location tags',
  },
  {
    id: 'fashion',
    emoji: '👗',
    label: 'Fashion',
    tagline: 'Outfit match-cuts',
    color: '#c084fc',
    editHighlight: 'Full-body safe frame + beat hits',
  },
  {
    id: 'corporate_explainer',
    emoji: '💼',
    label: 'Corporate',
    tagline: 'De-reverb + clean cards',
    color: '#60a5fa',
    editHighlight: 'Office echo removed + clean captions',
  },
  {
    id: 'long_form',
    emoji: '🎥',
    label: 'Long 16:9',
    tagline: 'Chapters + 3 Shorts',
    color: '#34d399',
    editHighlight: 'Auto chapters + multi-clip split',
  },
];

export const PROMPT_STARTERS: Array<{ label: string; prompt: string; category: ContentCategory }> = [
  {
    label: '🍳 15s Pasta Hack',
    category: 'cooking_food',
    prompt:
      'Stop pouring out your pasta water. Save one ladle of starchy liquid to make glossy garlic pasta in 10 minutes without heavy cream.',
  },
  {
    label: '✨ Morning GRWM',
    category: 'grwm_gurwm',
    prompt:
      'Get ready with me for a packed creator shoot day. Three-step skincare glow, clean outfit check, and my coffee ritual.',
  },
  {
    label: '✈️ Bali Sunset Reel',
    category: 'travel',
    prompt:
      'Three hidden cliff viewpoints in Bali you should visit before sunrise. Skip the crowded tourist traps and catch golden hour.',
  },
  {
    label: '💼 AI Workflow Hook',
    category: 'corporate_explainer',
    prompt:
      'Editing one Reel used to kill my whole afternoon. Here is the 3-minute AI workflow that turns raw clips into 4K ready posts.',
  },
];

export const CAPTION_STYLES: Array<{ id: string; label: string; desc: string }> = [
  { id: 'hormozi_punch', label: 'Punch Bold', desc: 'Bold + Highlight' },
  { id: 'aesthetic_minimal', label: 'Minimal', desc: 'Clean Sans' },
  { id: 'high_contrast_fb', label: 'Boxed FB', desc: 'Silent-First' },
  { id: 'corporate_clean', label: 'Studio', desc: 'Crisp Sub' },
  { id: 'neon_glow', label: 'Neon Pop', desc: 'Cyber Glow' },
];

export type FilterCategory = 'Cinema' | 'Portrait' | 'Vibrant' | 'Moody' | 'Retro' | 'B&W';

export const COLOR_FILTERS: Array<{
  id: string;
  label: string;
  desc: string;
  cat: FilterCategory;
  swatch: string;
  tint: string;
}> = [
  // Cinema (6)
  { id: 'cutclip_crystal_rec709.cube', label: 'Original Rec709', desc: 'True Neutral', cat: 'Cinema', swatch: '#64748b', tint: 'transparent' },
  { id: 'teal_orange_travel.cube', label: 'Teal & Orange', desc: 'Blockbuster', cat: 'Cinema', swatch: '#14b8a6', tint: 'rgba(20, 184, 166, 0.16)' },
  { id: 'editorial_clean.cube', label: 'Film Matte', desc: '35mm Soft', cat: 'Cinema', swatch: '#94a3b8', tint: 'rgba(148, 163, 184, 0.12)' },
  { id: 'imax_steel.cube', label: 'IMAX Steel', desc: 'Cold Metal', cat: 'Cinema', swatch: '#38bdf8', tint: 'rgba(56, 189, 248, 0.14)' },
  { id: 'kodak_2383.cube', label: 'Amber Print 2383', desc: 'Print Film', cat: 'Cinema', swatch: '#d97706', tint: 'rgba(217, 119, 6, 0.13)' },
  { id: 'emerald_cinema.cube', label: 'Emerald Film', desc: 'Deep Forest', cat: 'Cinema', swatch: '#10b981', tint: 'rgba(16, 185, 129, 0.16)' },

  // Portrait & Skin (6)
  { id: 'natural_skin.cube', label: 'Natural Skin', desc: 'Balanced Tone', cat: 'Portrait', swatch: '#f5d0c5', tint: 'rgba(245, 208, 197, 0.10)' },
  { id: 'warm_skintone_glow.cube', label: 'Warm Glow', desc: 'Soft Skin', cat: 'Portrait', swatch: '#f472b6', tint: 'rgba(244, 114, 182, 0.12)' },
  { id: 'kodak_portra.cube', label: 'Soft Portrait 400', desc: 'Creamy Film', cat: 'Portrait', swatch: '#fda4af', tint: 'rgba(253, 164, 175, 0.12)' },
  { id: 'pastel_peach.cube', label: 'Soft Peach', desc: 'GRWM Glow', cat: 'Portrait', swatch: '#fdba74', tint: 'rgba(253, 186, 116, 0.13)' },
  { id: 'golden_silk.cube', label: 'Golden Silk', desc: 'Honey Skin', cat: 'Portrait', swatch: '#fbbf24', tint: 'rgba(251, 191, 36, 0.11)' },
  { id: 'rose_velvet.cube', label: 'Rose Velvet', desc: 'Studio Beauty', cat: 'Portrait', swatch: '#e11d48', tint: 'rgba(225, 29, 72, 0.10)' },

  // Vibrant & Color (6)
  { id: 'crisp_truecolor_food.cube', label: 'Crisp Food', desc: 'Appetizing', cat: 'Vibrant', swatch: '#fb923c', tint: 'rgba(251, 146, 60, 0.13)' },
  { id: 'vivid_stage_pop.cube', label: 'Vivid Pop', desc: 'High Punch', cat: 'Vibrant', swatch: '#ec4899', tint: 'rgba(236, 72, 153, 0.14)' },
  { id: 'golden_hour.cube', label: 'Golden Hour', desc: 'Sunset Warm', cat: 'Vibrant', swatch: '#facc15', tint: 'rgba(250, 204, 21, 0.14)' },
  { id: 'desert_dune.cube', label: 'Dune Amber', desc: 'Warm Sand', cat: 'Vibrant', swatch: '#f59e0b', tint: 'rgba(245, 158, 11, 0.15)' },
  { id: 'ultra_hdr_clean.cube', label: 'Studio HDR', desc: 'Crisp Clarity', cat: 'Vibrant', swatch: '#60a5fa', tint: 'rgba(96, 165, 250, 0.10)' },
  { id: 'tropical_boost.cube', label: 'Tropical', desc: 'Aqua Pop', cat: 'Vibrant', swatch: '#06b6d4', tint: 'rgba(6, 182, 212, 0.15)' },

  // Moody & Dark (6)
  { id: 'cyber_neon.cube', label: 'Cyber Neon', desc: 'Night Shift', cat: 'Moody', swatch: '#22d3ee', tint: 'rgba(34, 211, 238, 0.16)' },
  { id: 'tokyo_midnight.cube', label: 'Tokyo Night', desc: 'Cobalt Shadows', cat: 'Moody', swatch: '#6366f1', tint: 'rgba(99, 102, 241, 0.18)' },
  { id: 'moody_mocha.cube', label: 'Mocha Cafe', desc: 'Rich Espresso', cat: 'Moody', swatch: '#b45309', tint: 'rgba(180, 83, 9, 0.18)' },
  { id: 'nordic_cool.cube', label: 'Nordic Cool', desc: 'Ice Slate', cat: 'Moody', swatch: '#60a5fa', tint: 'rgba(59, 130, 246, 0.17)' },
  { id: 'midnight_shadow.cube', label: 'Dark Matte', desc: 'Deep Shadows', cat: 'Moody', swatch: '#475569', tint: 'rgba(30, 41, 59, 0.30)' },
  { id: 'violet_dusk.cube', label: 'Violet Dusk', desc: 'After Hours', cat: 'Moody', swatch: '#8b5cf6', tint: 'rgba(139, 92, 246, 0.17)' },

  // Retro & Analog Film (6)
  { id: 'vhs_1998.cube', label: 'Retro 1998', desc: 'VHS Fade', cat: 'Retro', swatch: '#c084fc', tint: 'rgba(192, 132, 252, 0.16)' },
  { id: 'sepia_classic.cube', label: 'Classic Sepia', desc: 'Antique Reel', cat: 'Retro', swatch: '#92400e', tint: 'rgba(146, 64, 14, 0.23)' },
  { id: 'fuji_superia.cube', label: 'Verdant Film', desc: 'Green Fade', cat: 'Retro', swatch: '#34d399', tint: 'rgba(52, 211, 153, 0.13)' },
  { id: 'polaroid_70s.cube', label: 'Instant 70s', desc: 'Cream Tint', cat: 'Retro', swatch: '#eab308', tint: 'rgba(234, 179, 8, 0.15)' },
  { id: 'kodachrome_64.cube', label: 'Crimson Slide 64', desc: 'Bold Red/Gold', cat: 'Retro', swatch: '#dc2626', tint: 'rgba(220, 38, 38, 0.13)' },
  { id: 'faded_archive.cube', label: 'Archive Fade', desc: 'Analog Dusty', cat: 'Retro', swatch: '#a8a29e', tint: 'rgba(120, 113, 108, 0.22)' },

  // Black & White (6)
  { id: 'noir_bw.cube', label: 'Noir B&W', desc: 'High Drama', cat: 'B&W', swatch: '#94a3b8', tint: 'rgba(15, 23, 42, 0.44)' },
  { id: 'leica_mono.cube', label: 'Silver Mono', desc: 'Crisp Silver', cat: 'B&W', swatch: '#cbd5e1', tint: 'rgba(24, 24, 27, 0.36)' },
  { id: 'silver_halide.cube', label: 'Silver Halide', desc: '35mm Grain', cat: 'B&W', swatch: '#e2e8f0', tint: 'rgba(51, 65, 85, 0.38)' },
  { id: 'soft_gray.cube', label: 'Soft Gray', desc: 'Lifted Blacks', cat: 'B&W', swatch: '#9ca3af', tint: 'rgba(100, 116, 139, 0.34)' },
  { id: 'newsprint_bw.cube', label: 'Print Ink', desc: 'Editorial Contrast', cat: 'B&W', swatch: '#64748b', tint: 'rgba(15, 23, 42, 0.48)' },
  { id: 'carbon_noir.cube', label: 'Carbon Noir', desc: 'Deep Charcoal', cat: 'B&W', swatch: '#475569', tint: 'rgba(2, 6, 23, 0.52)' },
];

export type AnimCategory = 'In' | 'Out' | 'Combo' | 'Camera' | 'FX';

export const ANIMATION_PRESETS: Array<{
  id: string;
  label: string;
  badge: string;
  cat: AnimCategory;
}> = [
  // In Animations (8)
  { id: 'none', label: 'None', badge: '○', cat: 'In' },
  { id: 'fade_in', label: 'Fade In', badge: '◐', cat: 'In' },
  { id: 'zoom_pop', label: 'Zoom Pop', badge: '⊕', cat: 'In' },
  { id: 'slide_up', label: 'Slide Up', badge: '↑', cat: 'In' },
  { id: 'slide_down', label: 'Slide Down', badge: '↓', cat: 'In' },
  { id: 'reveal_left', label: 'Reveal Left', badge: '◧', cat: 'In' },
  { id: 'curtain_wipe', label: 'Curtain Open', badge: '◫', cat: 'In' },
  { id: 'elastic_drop', label: 'Elastic Drop', badge: '⇣', cat: 'In' },

  // Out Animations (5)
  { id: 'fade_out', label: 'Fade Out', badge: '◑', cat: 'Out' },
  { id: 'shrink_out', label: 'Shrink Exit', badge: '⊖', cat: 'Out' },
  { id: 'drop_exit', label: 'Drop Exit', badge: '⤵', cat: 'Out' },
  { id: 'slide_away', label: 'Slide Away', badge: '⇢', cat: 'Out' },
  { id: 'zoom_out_exit', label: 'Zoom Out', badge: '⊙', cat: 'Out' },

  // Combo & Motion Loops (6)
  { id: 'spin_pop', label: 'Spin Pop', badge: '↻', cat: 'Combo' },
  { id: 'bounce', label: 'Bounce In', badge: '◉', cat: 'Combo' },
  { id: 'pendulum', label: 'Pendulum', badge: '⌖', cat: 'Combo' },
  { id: 'rubber_snap', label: 'Rubber Snap', badge: '⧖', cat: 'Combo' },
  { id: 'flip_3d', label: '3D Flip', badge: '◈', cat: 'Combo' },
  { id: 'swing_drop', label: 'Swing Drop', badge: '↺', cat: 'Combo' },

  // Camera & Cinema Moves (7)
  { id: 'ken_burns', label: 'Ken Burns', badge: '⬚', cat: 'Camera' },
  { id: 'dolly_push', label: 'Dolly Push', badge: '◎', cat: 'Camera' },
  { id: 'halo_zoom', label: 'Halo Pull', badge: '✧', cat: 'Camera' },
  { id: 'slide_left', label: 'Whip Left', badge: '←', cat: 'Camera' },
  { id: 'slide_right', label: 'Whip Right', badge: '→', cat: 'Camera' },
  { id: 'horizon_tilt', label: 'Horizon Tilt', badge: '∠', cat: 'Camera' },
  { id: 'barrel_roll', label: 'Barrel Spin', badge: '⟳', cat: 'Camera' },

  // Creative FX (6)
  { id: 'glitch_in', label: 'Glitch Hit', badge: '⚡', cat: 'FX' },
  { id: 'flash_in', label: 'Strobe Flash', badge: '✶', cat: 'FX' },
  { id: 'shake_hit', label: 'Impact Shake', badge: '≋', cat: 'FX' },
  { id: 'pulse_beat', label: 'Beat Pulse', badge: '♫', cat: 'FX' },
  { id: 'heartbeat', label: 'Heartbeat', badge: '♥', cat: 'FX' },
  { id: 'rgb_jitter', label: 'Vibe Jitter', badge: '≈', cat: 'FX' },
];

export const TRANSITION_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'hard_cut', label: 'Hard Cut' },
  { id: 'crossfade_100ms', label: 'Crossfade' },
  { id: 'whoosh_slide', label: 'Whoosh' },
  { id: 'zoom_in', label: 'Zoom In' },
  { id: 'zoom_out', label: 'Zoom Out' },
  { id: 'whip_pan', label: 'Whip Pan' },
  { id: 'flash_beat', label: 'Flash Beat' },
  { id: 'film_burn', label: 'Film Burn' },
  { id: 'glitch_wipe', label: 'Glitch' },
  { id: 'luma_fade', label: 'Luma Fade' },
  { id: 'light_leak', label: 'Light Leak' },
  { id: 'spin_wipe', label: 'Spin Wipe' },
  { id: 'slide_push', label: 'Push Up' },
  { id: 'split_shutter', label: 'Shutter' },
  { id: 'blur_morph', label: 'Morph Blur' },
  { id: 'iris_open', label: 'Iris Circle' },
];

export const CROP_MODES: Array<{ id: string; label: string; ratioHint: string }> = [
  { id: 'fill', label: 'Fill', ratioHint: 'Full Screen' },
  { id: 'fit', label: 'Fit', ratioHint: 'No Crop' },
  { id: 'free', label: 'Free Frame', ratioHint: 'Custom Box' },
  { id: '1:1', label: '1:1', ratioHint: 'Square' },
  { id: '4:5', label: '4:5', ratioHint: 'IG Portrait' },
  { id: '4:3', label: '4:3', ratioHint: 'Classic' },
  { id: '16:9', label: '16:9', ratioHint: 'Widescreen' },
  { id: '2.35:1', label: '2.35:1', ratioHint: 'Anamorphic' },
];

export const CANVAS_ASPECT_PRESETS: Array<{
  id: string;
  label: string;
  platform: string;
  width: number;
  height: number;
}> = [
  { id: '9:16', label: '9:16', platform: 'Reels / Shorts', width: 2160, height: 3840 },
  { id: '16:9', label: '16:9', platform: 'YouTube', width: 3840, height: 2160 },
  { id: '4:5', label: '4:5', platform: 'IG Feed', width: 2160, height: 2700 },
  { id: '1:1', label: '1:1', platform: 'Square', width: 2160, height: 2160 },
  { id: '4:3', label: '4:3', platform: 'Classic', width: 2880, height: 2160 },
  { id: '2.35:1', label: '2.35:1', platform: 'Cinema', width: 3840, height: 1634 },
];

export const CANVAS_BG_PRESETS: Array<{
  id: string;
  label: string;
  hex: string;
  gradient?: [string, string];
  blur?: boolean;
}> = [
  { id: 'blur', label: 'Blur', hex: '#141b29', blur: true },
  { id: 'obsidian', label: 'Black', hex: '#07090D' },
  { id: 'aurora', label: 'Aurora', hex: '#0f172a', gradient: ['#0ea5e9', '#8b5cf6'] },
  { id: 'sunset', label: 'Sunset', hex: '#7c2d12', gradient: ['#f97316', '#ec4899'] },
  { id: 'cyber', label: 'Cyber', hex: '#1e1b4b', gradient: ['#22d3ee', '#f43f5e'] },
  { id: 'gold', label: 'Gold', hex: '#451a03', gradient: ['#f59e0b', '#78350f'] },
  { id: 'slate', label: 'Slate', hex: '#0f172a' },
  { id: 'indigo', label: 'Indigo', hex: '#1e1b4b' },
  { id: 'wine', label: 'Wine', hex: '#3f1d2b' },
  { id: 'emerald', label: 'Forest', hex: '#064e3b' },
  { id: 'cream', label: 'Cream', hex: '#fef3c7' },
  { id: 'white', label: 'White', hex: '#fafaf9' },
];

export const CANVAS_FRAME_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'neon', label: 'Neon Glow' },
  { id: 'polaroid', label: 'Polaroid' },
  { id: 'cinema', label: 'Cinema' },
];

export const CLIP_MASK_OPTIONS: Array<{ id: string; label: string; icon: string }> = [
  { id: 'none', label: 'None', icon: '□' },
  { id: 'linear', label: 'Linear', icon: '⬒' },
  { id: 'filmstrip', label: 'Filmstrip', icon: '▭' },
  { id: 'circle', label: 'Circle', icon: '○' },
  { id: 'oval', label: 'Oval', icon: '⬭' },
  { id: 'rounded_box', label: 'Frame', icon: '▢' },
  { id: 'diamond', label: 'Diamond', icon: '◇' },
  { id: 'star_vignette', label: 'Arch', icon: 'Arch' },
  { id: 'heart', label: 'Heart', icon: '♥' },
  { id: 'star', label: 'Star', icon: '★' },
  { id: 'split_lr', label: 'Split H', icon: '◧' },
  { id: 'split_tb', label: 'Split V', icon: '⬓' },
];

export const NUMERIC_SPEED_CHIPS: number[] = [0.5, 1, 1.5, 2, 3, 5, 10, 20];

export const ADJUST_LOOK_PRESETS: Array<{
  id: string;
  label: string;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  vignette: number;
  highlights: number;
  fade_matte: number;
}> = [
  {
    id: 'auto_enhance',
    label: 'Auto Enhance',
    brightness: 0.06,
    contrast: 1.16,
    saturation: 1.15,
    warmth: 0.04,
    vignette: 0.12,
    highlights: 0.05,
    fade_matte: 0,
  },
  {
    id: 'golden_skin',
    label: 'Golden Glow',
    brightness: 0.08,
    contrast: 1.08,
    saturation: 1.12,
    warmth: 0.2,
    vignette: 0.1,
    highlights: 0.1,
    fade_matte: 0.06,
  },
  {
    id: 'moody_contrast',
    label: 'Moody Pro',
    brightness: -0.06,
    contrast: 1.32,
    saturation: 0.88,
    warmth: -0.08,
    vignette: 0.42,
    highlights: -0.1,
    fade_matte: 0.14,
  },
  {
    id: 'crisp_daylight',
    label: 'Crisp Daylight',
    brightness: 0.04,
    contrast: 1.22,
    saturation: 1.24,
    warmth: -0.04,
    vignette: 0,
    highlights: 0.08,
    fade_matte: 0,
  },
];

export const CANVAS_PATTERN_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'none', label: 'Clean' },
  { id: 'grid', label: 'Studio Grid' },
  { id: 'dots', label: 'Halftone' },
  { id: 'stripes', label: 'Diagonal' },
  { id: 'vignette_glow', label: 'Ambient Glow' },
];

export const PIP_SHAPES: Array<{ id: 'rounded' | 'circle' | 'rect' | 'pill' | 'diamond' | 'heart'; label: string }> = [
  { id: 'rounded', label: 'Rounded' },
  { id: 'circle', label: 'Circle' },
  { id: 'rect', label: 'Box' },
  { id: 'pill', label: 'Pill' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'heart', label: 'Heart' },
];

export const PIP_BORDER_SWATCHES: string[] = [
  '#ffffff',
  '#22d3ee',
  '#facc15',
  '#f472b6',
  '#34d399',
  'transparent',
];

export const VOICE_FX_OPTIONS: Array<{ id: string; label: string; badge: string }> = [
  { id: 'original', label: 'Natural', badge: '🎙️' },
  { id: 'chipmunk', label: 'Chipmunk', badge: '🐿️' },
  { id: 'deep', label: 'Deep Bass', badge: '🔊' },
  { id: 'robot', label: 'Synth Bot', badge: '🤖' },
  { id: 'echo', label: 'Hall Echo', badge: '🌊' },
  { id: 'radio', label: 'Lo-Fi Radio', badge: '📻' },
];

export const SPEED_CURVES: Array<{ id: string; label: string; speed: number }> = [
  { id: 'normal', label: 'Normal', speed: 1.0 },
  { id: 'montage', label: 'Montage', speed: 1.5 },
  { id: 'hero', label: 'Hero Slow', speed: 0.5 },
  { id: 'bullet', label: 'Bullet', speed: 2.0 },
  { id: 'hyper', label: 'Hyperlapse', speed: 3.0 },
];

export type VideoFxCategory = 'All' | 'Light' | 'Retro' | 'Motion' | 'Frame';

export const VIDEO_FX_CATEGORIES: VideoFxCategory[] = ['All', 'Light', 'Retro', 'Motion', 'Frame'];

export const VIDEO_FX_OPTIONS: Array<{
  id: string;
  label: string;
  tint: string;
  badge: string;
  desc: string;
  category: VideoFxCategory;
  accent: string;
}> = [
  { id: 'none', label: 'Clean', tint: 'transparent', badge: '○', desc: 'Original', category: 'All', accent: '#94a3b8' },
  { id: 'sunbeam', label: 'Sunbeam', tint: 'rgba(251, 191, 36, 0.22)', badge: '☀️', desc: 'Golden Rays', category: 'Light', accent: '#fbbf24' },
  { id: 'light_leak', label: 'Prism Leak', tint: 'rgba(249, 115, 22, 0.20)', badge: '🌈', desc: 'Lens Flare', category: 'Light', accent: '#fb923c' },
  { id: 'halation', label: 'Soft Halo', tint: 'rgba(255, 244, 232, 0.16)', badge: '🫧', desc: 'Dream Bloom', category: 'Light', accent: '#fde68a' },
  { id: 'sparkle_bokeh', label: 'Stardust', tint: 'rgba(250, 204, 21, 0.14)', badge: '✦', desc: 'Twinkle FX', category: 'Light', accent: '#facc15' },
  { id: 'strobe_flash', label: 'Beat Flash', tint: 'rgba(248, 250, 252, 0.18)', badge: '⚡', desc: 'Club Pulse', category: 'Light', accent: '#e2e8f0' },
  { id: 'vhs_98', label: 'VHS 1998', tint: 'rgba(168, 85, 247, 0.16)', badge: '📼', desc: 'Tape Scan', category: 'Retro', accent: '#c084fc' },
  { id: 'cinema_grain', label: '35mm Film', tint: 'rgba(148, 163, 184, 0.14)', badge: '🎞️', desc: 'Analog Matte', category: 'Retro', accent: '#cbd5e1' },
  { id: 'super8_frame', label: 'Super 8', tint: 'rgba(217, 119, 6, 0.15)', badge: '📽️', desc: 'Reel Border', category: 'Retro', accent: '#f59e0b' },
  { id: 'sepia_dust', label: 'Amber Dust', tint: 'rgba(180, 83, 9, 0.20)', badge: '🏜️', desc: 'Archival', category: 'Retro', accent: '#d97706' },
  { id: 'glitch', label: 'Cyber RGB', tint: 'rgba(34, 211, 238, 0.16)', badge: '⚡', desc: 'Signal Split', category: 'Motion', accent: '#22d3ee' },
  { id: 'velocity_blur', label: 'Speed Blur', tint: 'rgba(56, 189, 248, 0.15)', badge: '💨', desc: 'Radial Streak', category: 'Motion', accent: '#38bdf8' },
  { id: 'cam_shake', label: 'Cam Shake', tint: 'rgba(244, 63, 94, 0.12)', badge: '📳', desc: 'Impact Jolt', category: 'Motion', accent: '#fb7185' },
  { id: 'neon_edge', label: 'Neon Pop', tint: 'rgba(236, 72, 153, 0.16)', badge: '✨', desc: 'Cyber Glow', category: 'Motion', accent: '#f472b6' },
  { id: 'cinema_bars', label: 'Cinema 2.35', tint: 'transparent', badge: '🎬', desc: 'Widescreen', category: 'Frame', accent: '#e2e8f0' },
  { id: 'rec_hud', label: 'REC Pro', tint: 'transparent', badge: '🔴', desc: 'Viewfinder', category: 'Frame', accent: '#ef4444' },
  { id: 'crt_scan', label: 'CRT TV', tint: 'rgba(16, 185, 129, 0.14)', badge: '📺', desc: 'Raster Grid', category: 'Frame', accent: '#34d399' },
  { id: 'blur_halo', label: 'Focus Halo', tint: 'rgba(15, 23, 42, 0.22)', badge: '◎', desc: 'Soft Vignette', category: 'Frame', accent: '#818cf8' },
];

export type SfxCategory = 'All' | 'Transitions' | 'Pop & UI' | 'Impacts';

export const SFX_OPTIONS: Array<{
  id: string | null;
  label: string;
  icon: string;
  cat: Exclude<SfxCategory, 'All'>;
  durationSec: number;
}> = [
  { id: null, label: 'None', icon: '○', cat: 'Pop & UI', durationSec: 0 },
  { id: 'whoosh', label: 'Whoosh', icon: '💨', cat: 'Transitions', durationSec: 0.7 },
  { id: 'pop', label: 'Pop', icon: '🫧', cat: 'Pop & UI', durationSec: 0.35 },
  { id: 'ding', label: 'Ding', icon: '🔔', cat: 'Pop & UI', durationSec: 0.6 },
  { id: 'bass_drop', label: 'Bass Drop', icon: '🥁', cat: 'Impacts', durationSec: 1.4 },
  { id: 'shutter', label: 'Shutter', icon: '📸', cat: 'Pop & UI', durationSec: 0.3 },
  { id: 'glitch_zap', label: 'Glitch', icon: '⚡', cat: 'Transitions', durationSec: 0.5 },
  { id: 'magic_chime', label: 'Sparkle', icon: '✨', cat: 'Pop & UI', durationSec: 0.9 },
  { id: 'riser_build', label: 'Riser', icon: '📈', cat: 'Transitions', durationSec: 1.8 },
  { id: 'applause', label: 'Cheers', icon: '👏', cat: 'Impacts', durationSec: 2.1 },
  { id: 'whip_swoosh', label: 'Whip Pan', icon: '🌀', cat: 'Transitions', durationSec: 0.55 },
  { id: 'vinyl_spin', label: 'Vinyl Stop', icon: '💿', cat: 'Transitions', durationSec: 0.85 },
  { id: 'notify_ping', label: 'Ping Alert', icon: '📲', cat: 'Pop & UI', durationSec: 0.45 },
  { id: 'impact_hit', label: 'Cinema Hit', icon: '💥', cat: 'Impacts', durationSec: 1.2 },
  { id: 'keyboard_clk', label: 'Type Click', icon: '⌨️', cat: 'Pop & UI', durationSec: 0.4 },
  { id: 'tick_tock', label: 'Clock Tick', icon: '⏱️', cat: 'Impacts', durationSec: 1.0 },
];

export const AUDIO_MIX_PRESETS: Array<{
  id: string;
  label: string;
  desc: string;
  voiceVol: number;
  musicVol: number;
  duckEnabled: boolean;
  duckedVol: number;
  eqPreset: string;
  targetLufs: number;
}> = [
  {
    id: 'vlog_balanced',
    label: 'Vlog Mix',
    desc: 'Clear Voice + Gentle BG',
    voiceVol: 1.0,
    musicVol: 0.3,
    duckEnabled: true,
    duckedVol: 0.12,
    eqPreset: 'studio_warmth_presence',
    targetLufs: -14,
  },
  {
    id: 'podcast_clean',
    label: 'Podcast Studio',
    desc: 'Crisp Dialogue Priority',
    voiceVol: 1.2,
    musicVol: 0.14,
    duckEnabled: true,
    duckedVol: 0.06,
    eqPreset: 'podcast_crisp',
    targetLufs: -14,
  },
  {
    id: 'music_forward',
    label: 'Music Edit',
    desc: 'Beat-Driven Montage',
    voiceVol: 0.65,
    musicVol: 0.78,
    duckEnabled: false,
    duckedVol: 0.45,
    eqPreset: 'broadcast_punch',
    targetLufs: -12,
  },
  {
    id: 'cinema_score',
    label: 'Cinema Score',
    desc: 'Wide Dynamic Atmosphere',
    voiceVol: 0.9,
    musicVol: 0.55,
    duckEnabled: true,
    duckedVol: 0.18,
    eqPreset: 'studio_warmth_presence',
    targetLufs: -14,
  },
];

export const VOICE_EQ_PRESETS: Array<{
  id: string;
  label: string;
  desc: string;
  bands: [number, number, number, number, number];
}> = [
  { id: 'studio_warmth_presence', label: 'Studio Warmth', desc: 'Balanced Vocal', bands: [0.45, 0.72, 0.58, 0.8, 0.62] },
  { id: 'podcast_crisp', label: 'Podcast Crisp', desc: 'Clear Voice', bands: [0.25, 0.42, 0.78, 0.92, 0.74] },
  { id: 'asmr_detail', label: 'ASMR Boost', desc: 'Crisp Sizzle', bands: [0.35, 0.5, 0.65, 0.85, 0.96] },
  { id: 'broadcast_punch', label: 'Broadcast', desc: '-12 LUFS Punch', bands: [0.82, 0.68, 0.72, 0.88, 0.65] },
  { id: 'deep_bass', label: 'Deep Bass', desc: 'Rich Low End', bands: [0.95, 0.84, 0.52, 0.48, 0.4] },
  { id: 'vocal_air', label: 'Vocal Air', desc: 'Bright Presence', bands: [0.3, 0.48, 0.7, 0.88, 0.92] },
  { id: 'lofi_mellow', label: 'Lo-Fi Mellow', desc: 'Warm Tape Roll', bands: [0.76, 0.82, 0.55, 0.35, 0.22] },
];

export type SongCategory =
  | 'All'
  | 'Lo-Fi'
  | 'Hype'
  | 'Cinema'
  | 'Pop'
  | 'Acoustic'
  | 'Ambient'
  | 'Afro'
  | 'Gaming';

export const SONG_LIBRARY: Array<{
  id: string;
  title: string;
  genre: string;
  cat: Exclude<SongCategory, 'All'>;
  bpm: number;
  duration: string;
  tag: string;
}> = [
  // Lo-Fi (4)
  { id: 'lofi_indie_01', title: 'Midnight Coffee', genre: 'Upbeat Lo-Fi', cat: 'Lo-Fi', bpm: 104, duration: '2:15', tag: 'Vlog · Cooking' },
  { id: 'lofi_rain_06', title: 'Rainy Studio', genre: 'Chillhop', cat: 'Lo-Fi', bpm: 84, duration: '2:40', tag: 'Tutorial · Study' },
  { id: 'lofi_vinyl_08', title: 'Warm Cassette', genre: 'Tape Lo-Fi', cat: 'Lo-Fi', bpm: 90, duration: '2:28', tag: 'Morning · Desk' },
  { id: 'lofi_tokyo_09', title: 'Shibuya Drift', genre: 'Jazzhop', cat: 'Lo-Fi', bpm: 96, duration: '2:12', tag: 'City · Coffee' },

  // Hype & Beats (4)
  { id: 'trap_hype_02', title: 'Creator Bounce', genre: 'Hip-Hop Trap', cat: 'Hype', bpm: 128, duration: '1:45', tag: 'Hooks · Fast' },
  { id: 'club_hype_07', title: 'Stadium Drop', genre: 'Future Bass', cat: 'Hype', bpm: 134, duration: '1:35', tag: 'Dance · Gym' },
  { id: 'drill_pulse_10', title: 'City Night Beat', genre: '808 Bounce', cat: 'Hype', bpm: 140, duration: '1:55', tag: 'Sport · Car' },
  { id: 'phonk_drive_11', title: 'Velocity Phonk', genre: 'Drift Phonk', cat: 'Hype', bpm: 138, duration: '1:48', tag: 'Edit · Speed' },

  // Cinema & Dramatic (4)
  { id: 'synth_neon_04', title: 'Neon Pulse', genre: 'Synthwave', cat: 'Cinema', bpm: 118, duration: '2:00', tag: 'AI · Tech' },
  { id: 'hans_rise_12', title: 'Horizon Score', genre: 'Trailer Strings', cat: 'Cinema', bpm: 88, duration: '3:05', tag: 'Reveal · Epic' },
  { id: 'noir_piano_13', title: 'Velvet Monochrome', genre: 'Felt Piano', cat: 'Cinema', bpm: 74, duration: '2:50', tag: 'Story · Doc' },
  { id: 'atlas_pulse_14', title: 'Deep Telemetry', genre: 'Tech Documentary', cat: 'Cinema', bpm: 110, duration: '2:32', tag: 'Explainer · Biz' },

  // Pop & Upbeat (4)
  { id: 'pop_ukulele_05', title: 'Morning Glow', genre: 'Upbeat Indie', cat: 'Pop', bpm: 112, duration: '1:50', tag: 'GRWM · Daily' },
  { id: 'disco_funk_15', title: 'Golden Disco', genre: 'Nu-Disco Funk', cat: 'Pop', bpm: 120, duration: '2:08', tag: 'Fashion · Haul' },
  { id: 'summer_house_16', title: 'Coastal Club', genre: 'Tropical House', cat: 'Pop', bpm: 122, duration: '2:20', tag: 'Travel · Pool' },
  { id: 'retro_pop_17', title: '80s Starlight', genre: 'Synth Pop', cat: 'Pop', bpm: 116, duration: '2:04', tag: 'Transition · Cut' },

  // Acoustic & Organic (4)
  { id: 'acoustic_sun_03', title: 'Golden Horizon', genre: 'Cinematic Acoustic', cat: 'Acoustic', bpm: 92, duration: '2:30', tag: 'Travel · Story' },
  { id: 'fingerstyle_18', title: 'Sunday Porch', genre: 'Guitar Solo', cat: 'Acoustic', bpm: 86, duration: '2:18', tag: 'Recipe · Warm' },
  { id: 'bossa_cafe_19', title: 'Rio Morning', genre: 'Soft Bossa', cat: 'Acoustic', bpm: 108, duration: '2:45', tag: 'Latte · Vlog' },
  { id: 'marimba_fresh_20', title: 'Crisp Morning', genre: 'Minimal Marimba', cat: 'Acoustic', bpm: 114, duration: '1:58', tag: 'Clean · Demo' },

  // Ambient & Voice-First (4 + None)
  { id: 'ambient_pad_21', title: 'Pure Atmosphere', genre: 'Soft Drone', cat: 'Ambient', bpm: 70, duration: '3:20', tag: 'Podcast · Deep' },
  { id: 'glass_bells_22', title: 'Minimal Focus', genre: 'Ambient Pluck', cat: 'Ambient', bpm: 80, duration: '2:55', tag: 'Tips · UI' },
  { id: 'space_horizon_23', title: 'Zero Gravity', genre: 'Cyber Ambient', cat: 'Ambient', bpm: 76, duration: '3:10', tag: 'B-Roll · Sky' },

  // Afro & Groove (3)
  { id: 'afro_lagos_24', title: 'Lagos Sunlight', genre: 'Afrobeats Bounce', cat: 'Afro', bpm: 106, duration: '2:14', tag: 'Lifestyle · Dance' },
  { id: 'afro_ama_25', title: 'Amapiano Log', genre: 'Amapiano Groove', cat: 'Afro', bpm: 113, duration: '2:30', tag: 'Transition · Vibe' },
  { id: 'afro_palm_26', title: 'Island Groove', genre: 'Palmhouse Rhythm', cat: 'Afro', bpm: 100, duration: '2:05', tag: 'Travel · Summer' },

  // Gaming & Fast Synth (3)
  { id: 'game_boss_27', title: 'Arcade Boss', genre: 'Synth Chiptune', cat: 'Gaming', bpm: 144, duration: '1:50', tag: 'Highlights · Fast' },
  { id: 'game_cyber_28', title: 'Cyber Arena', genre: 'Electro Clutch', cat: 'Gaming', bpm: 132, duration: '2:02', tag: 'Montage · FPS' },
  { id: 'game_retro_29', title: 'Retro Bitpop', genre: 'Bitpop Synth', cat: 'Gaming', bpm: 126, duration: '1:56', tag: 'Unboxing · Speed' },

  { id: 'none', title: 'Original Audio Only', genre: 'None', cat: 'Ambient', bpm: 0, duration: '0:00', tag: 'Mute Song' },
];

export const MUSIC_GENRES: string[] = SONG_LIBRARY.map(s => s.genre);

export type StickerTab = 'emojis' | 'stickers' | 'gif';
export type EmojiSubGroup = 'All' | 'Faces' | 'Hands' | 'Vibes' | 'Creator' | 'Travel';
export type StickerCategory =
  | 'Emojis'
  | 'CTA'
  | 'Social'
  | 'Comic FX'
  | 'Studio'
  | 'Aesthetic'
  | 'Shapes'
  | 'GIF';

export interface StudioStickerPreset {
  id: string;
  emoji: string;
  label: string;
  badgeText: string;
  category: StickerCategory;
  subGroup?: string;
  emojiGroup?: Exclude<EmojiSubGroup, 'All'>;
  subStyle?: 'editorial' | 'glass' | 'neon' | 'comic' | 'cta' | 'studio';
  variant: 'cta' | 'badge' | 'neon' | 'comic' | 'emoji' | 'gif';
  loopMotion?: 'pulse' | 'bounce' | 'float' | 'flash' | 'swing';
  bgHex: string;
  accentHex: string;
  keywords?: string[];
}

export const EMOJI_SUBGROUPS: EmojiSubGroup[] = ['All', 'Faces', 'Hands', 'Vibes', 'Creator', 'Travel'];

export const STICKER_PACK: StudioStickerPreset[] = [
  // Sleek Editorial & Creator CTA Badges (7)
  { id: 'subscribe', emoji: '▶', label: 'SUBSCRIBE', badgeText: '▶ SUBSCRIBE', category: 'CTA', subStyle: 'cta', variant: 'cta', bgHex: '#dc2626', accentHex: '#ffffff', keywords: ['subscribe', 'youtube', 'bell', 'channel', 'follow'] },
  { id: 'follow', emoji: '+', label: 'FOLLOW +', badgeText: '+ FOLLOW', category: 'CTA', subStyle: 'glass', variant: 'cta', bgHex: '#312e81', accentHex: '#e0e7ff', keywords: ['follow', 'social', 'profile', 'creator'] },
  { id: 'save_post', emoji: '★', label: 'SAVE REEL', badgeText: '★ SAVE THIS', category: 'CTA', subStyle: 'neon', variant: 'neon', bgHex: '#0f172a', accentHex: '#38bdf8', keywords: ['save', 'bookmark', 'star', 'reel', 'tips'] },
  { id: 'link_bio', emoji: '↗', label: 'LINK IN BIO', badgeText: '↗ LINK IN BIO', category: 'CTA', subStyle: 'glass', variant: 'cta', bgHex: '#090d16', accentHex: '#22d3ee', keywords: ['link', 'bio', 'shop', 'swipe', 'arrow'] },
  { id: 'part2', emoji: '»', label: 'PART 02', badgeText: 'PART 02 »', category: 'CTA', subStyle: 'editorial', variant: 'cta', bgHex: '#9d174d', accentHex: '#fdf2f8', keywords: ['part 2', 'series', 'next', 'episode', 'story'] },
  { id: 'tap_like', emoji: '♥', label: 'LIKE & SAVE', badgeText: '♥ DOUBLE TAP', category: 'CTA', subStyle: 'neon', variant: 'neon', bgHex: '#881337', accentHex: '#fecdd3', keywords: ['like', 'love', 'heart', 'double tap'] },
  { id: 'stop_scrolling', emoji: '⚡', label: 'HOOK ALERT', badgeText: '⚡ STOP SCROLLING', category: 'CTA', subStyle: 'cta', variant: 'cta', bgHex: '#b91c1c', accentHex: '#fef08a', keywords: ['hook', 'viral', 'stop', 'attention', 'scroll'] },
  { id: 'share_reel', emoji: '➤', label: 'SHARE THIS', badgeText: '➤ SEND TO FRIEND', category: 'CTA', subStyle: 'glass', variant: 'cta', bgHex: '#0369a1', accentHex: '#f0f9ff', keywords: ['share', 'send', 'dm', 'friend'] },

  // Modern Social & Lifestyle Tags (10)
  { id: 'fire', emoji: '🔥', label: 'TRENDING', badgeText: '🔥 TRENDING NOW', category: 'Social', subStyle: 'neon', variant: 'badge', bgHex: '#431407', accentHex: '#fb923c', keywords: ['fire', 'hot', 'trending', 'viral'] },
  { id: 'live_dot', emoji: '●', label: 'LIVE NOW', badgeText: '● ON AIR · LIVE', category: 'Social', subStyle: 'cta', variant: 'cta', bgHex: '#dc2626', accentHex: '#ffffff', keywords: ['live', 'stream', 'broadcast', 'on air'] },
  { id: 'uhd_4k', emoji: '◈', label: '4K 60FPS', badgeText: '4K · 60FPS HDR', category: 'Social', subStyle: 'glass', variant: 'neon', bgHex: '#090d16', accentHex: '#93c5fd', keywords: ['4k', 'hdr', 'quality', '60fps', 'pro'] },
  { id: 'verified', emoji: '✓', label: 'TOP PICK', badgeText: '✓ EDITOR PICK', category: 'Social', subStyle: 'glass', variant: 'badge', bgHex: '#064e3b', accentHex: '#6ee7b7', keywords: ['verified', 'check', 'approved', 'top', 'pick'] },
  { id: 'new_drop', emoji: '✦', label: 'NEW DROP', badgeText: '✦ NEW DROP', category: 'Social', subStyle: 'neon', variant: 'neon', bgHex: '#1e1b4b', accentHex: '#a5b4fc', keywords: ['new', 'drop', 'launch', 'release', 'sparkle'] },
  { id: 'pov_tag', emoji: '◎', label: 'POV //', badgeText: 'POV : :', category: 'Social', subStyle: 'editorial', variant: 'badge', bgHex: '#18181b', accentHex: '#f4f4f5', keywords: ['pov', 'story', 'aesthetic', 'minimal'] },
  { id: 'grwm_tag', emoji: '✨', label: 'GRWM', badgeText: '✦ G R W M', category: 'Social', subStyle: 'editorial', variant: 'badge', bgHex: '#2e1065', accentHex: '#f0abfc', keywords: ['grwm', 'morning', 'routine', 'beauty', 'fashion'] },
  { id: 'top_tips', emoji: '3', label: '3 PRO TIPS', badgeText: '03 · PRO TIPS', category: 'Social', subStyle: 'glass', variant: 'badge', bgHex: '#0f172a', accentHex: '#e2e8f0', keywords: ['tips', 'guide', 'tutorial', '3 steps'] },
  { id: 'three_steps', emoji: '03', label: '3 STEPS', badgeText: '03 · STEPS ONLY', category: 'Social', subStyle: 'neon', variant: 'neon', bgHex: '#0f172a', accentHex: '#38bdf8', keywords: ['steps', 'howto', 'tutorial'] },
  { id: 'before_after_tag', emoji: '⇆', label: 'TRANSFORM', badgeText: 'BEFORE ⇆ AFTER', category: 'Social', subStyle: 'glass', variant: 'badge', bgHex: '#1e1b4b', accentHex: '#e879f9', keywords: ['before', 'after', 'transform', 'glowup'] },

  // Expressive Pop & Kinetic Tags (9)
  { id: 'bolt', emoji: '⚡', label: 'WOW FX', badgeText: '⚡ WOW!', category: 'Comic FX', subStyle: 'comic', variant: 'comic', bgHex: '#facc15', accentHex: '#0f172a', keywords: ['wow', 'bolt', 'energy', 'fast'] },
  { id: 'boom', emoji: '💥', label: 'BOOM!', badgeText: '💥 BOOM!!', category: 'Comic FX', subStyle: 'comic', variant: 'comic', bgHex: '#ea580c', accentHex: '#ffffff', keywords: ['boom', 'explosion', 'impact', 'drop'] },
  { id: 'omg', emoji: '‼', label: 'OMG !!', badgeText: 'OMG !!', category: 'Comic FX', subStyle: 'comic', variant: 'comic', bgHex: '#db2777', accentHex: '#ffffff', keywords: ['omg', 'shock', 'reaction'] },
  { id: 'mindblown', emoji: '★', label: 'GENIUS', badgeText: '★ GENIUS', category: 'Comic FX', subStyle: 'comic', variant: 'comic', bgHex: '#0891b2', accentHex: '#ffffff', keywords: ['genius', 'smart', 'hack', 'trick'] },
  { id: 'hundred', emoji: '100', label: '100% REAL', badgeText: '100% REAL', category: 'Comic FX', subStyle: 'comic', variant: 'comic', bgHex: '#059669', accentHex: '#ffffff', keywords: ['100', 'real', 'true', 'fact'] },
  { id: 'alert', emoji: '!', label: 'WAIT FOR IT', badgeText: '! WAIT FOR IT', category: 'Comic FX', subStyle: 'comic', variant: 'comic', bgHex: '#b91c1c', accentHex: '#fef08a', keywords: ['wait', 'ending', 'hook', 'surprise'] },
  { id: 'no_cap', emoji: '🧢', label: 'NO CAP', badgeText: 'NO CAP', category: 'Comic FX', subStyle: 'comic', variant: 'comic', bgHex: '#1d4ed8', accentHex: '#ffffff', keywords: ['no cap', 'honest', 'review'] },
  { id: 'rating_10', emoji: '★', label: '10 / 10', badgeText: '★ 10 / 10', category: 'Comic FX', subStyle: 'editorial', variant: 'comic', bgHex: '#713f12', accentHex: '#fef08a', keywords: ['rating', '10', 'review', 'score'] },
  { id: 'plot_twist', emoji: '🌀', label: 'PLOT TWIST', badgeText: '🌀 PLOT TWIST', category: 'Comic FX', subStyle: 'comic', variant: 'comic', bgHex: '#be123c', accentHex: '#fef08a', keywords: ['plot twist', 'surprise', 'story'] },

  // Pro Cinema & Camera HUD Stickers (9)
  { id: 'rec_cam', emoji: '◉', label: '[ ● REC ]', badgeText: '[ ● REC · 4K ]', category: 'Studio', subStyle: 'studio', variant: 'neon', bgHex: '#090b10', accentHex: '#ef4444', keywords: ['rec', 'camera', 'record', 'hud', 'film'] },
  { id: 'bts_tag', emoji: '▣', label: 'BTS CUT', badgeText: '▣ BEHIND SCENES', category: 'Studio', subStyle: 'studio', variant: 'badge', bgHex: '#141720', accentHex: '#60a5fa', keywords: ['bts', 'behind', 'studio', 'director'] },
  { id: 'sound_on', emoji: '♪', label: 'SOUND ON', badgeText: '♪ SOUND ON', category: 'Studio', subStyle: 'glass', variant: 'neon', bgHex: '#0f172a', accentHex: '#38bdf8', keywords: ['sound', 'audio', 'music', 'headphones'] },
  { id: 'iso_tag', emoji: '⌖', label: 'ISO 400', badgeText: 'ISO 400 · f/1.8', category: 'Studio', subStyle: 'studio', variant: 'badge', bgHex: '#090b10', accentHex: '#e2e8f0', keywords: ['iso', 'camera', 'lens', 'photography'] },
  { id: 'slowmo', emoji: '◔', label: '24P CINEMA', badgeText: '24FPS · CINEMA', category: 'Studio', subStyle: 'studio', variant: 'badge', bgHex: '#0d0f14', accentHex: '#c4b5fd', keywords: ['24fps', 'cinema', 'film', 'slowmo'] },
  { id: 'bonus', emoji: '✦', label: 'PRO TIP', badgeText: '✦ STUDIO TIP', category: 'Studio', subStyle: 'neon', variant: 'neon', bgHex: '#064e3b', accentHex: '#6ee7b7', keywords: ['pro', 'tip', 'secret', 'hack'] },
  { id: 'shot_on_4k', emoji: '◈', label: 'HDR GRADE', badgeText: '◈ SHOT ON 4K HDR', category: 'Studio', subStyle: 'studio', variant: 'badge', bgHex: '#090d16', accentHex: '#f8fafc', keywords: ['hdr', '4k', 'grade', 'film'] },
  { id: 'unbox_tag', emoji: '📦', label: 'UNBOXING', badgeText: 'UNBOXING // NEW', category: 'Studio', subStyle: 'editorial', variant: 'badge', bgHex: '#1c202b', accentHex: '#fde68a', keywords: ['unboxing', 'haul', 'package', 'review'] },

  // Editorial Aesthetic & Minimalist Glass Stamps (9)
  { id: 'daily_vlog', emoji: '☕', label: 'DAILY VLOG', badgeText: '☕ MORNING VLOG', category: 'Aesthetic', subStyle: 'editorial', variant: 'badge', bgHex: '#27201a', accentHex: '#fde68a', keywords: ['coffee', 'morning', 'vlog', 'cafe', 'cozy'] },
  { id: 'golden_hour', emoji: '🌅', label: 'GOLDEN HR', badgeText: '✦ GOLDEN HOUR', category: 'Aesthetic', subStyle: 'glass', variant: 'neon', bgHex: '#451a03', accentHex: '#fbbf24', keywords: ['sunset', 'golden', 'sun', 'warm', 'beach'] },
  { id: 'main_char', emoji: '✨', label: 'MAIN CHAR', badgeText: 'MAIN CHARACTER', category: 'Aesthetic', subStyle: 'editorial', variant: 'badge', bgHex: '#2e1065', accentHex: '#f5d0fe', keywords: ['main character', 'aesthetic', 'vibe', 'dreamy'] },
  { id: 'core_mem', emoji: '🎞️', label: 'MEMORIES', badgeText: '🎞️ CORE MEMORY', category: 'Aesthetic', subStyle: 'editorial', variant: 'badge', bgHex: '#18181b', accentHex: '#e2e8f0', keywords: ['memory', 'film', 'nostalgia', 'throwback'] },
  { id: 'ootd_check', emoji: '👗', label: 'OOTD CHECK', badgeText: 'OOTD · FIT CHECK', category: 'Aesthetic', subStyle: 'glass', variant: 'neon', bgHex: '#4c0519', accentHex: '#fbcfe8', keywords: ['ootd', 'fashion', 'outfit', 'style'] },
  { id: 'now_playing', emoji: '♫', label: 'NOW PLAYING', badgeText: '♫ NOW PLAYING', category: 'Aesthetic', subStyle: 'glass', variant: 'neon', bgHex: '#090d16', accentHex: '#34d399', keywords: ['music', 'song', 'spotify', 'track', 'playing'] },
  { id: 'day_in_life', emoji: '☀', label: 'MY DAY', badgeText: 'DAY IN MY LIFE', category: 'Aesthetic', subStyle: 'editorial', variant: 'badge', bgHex: '#1f1629', accentHex: '#f9a8d4', keywords: ['day', 'life', 'vlog', 'routine'] },
  { id: 'rate_98', emoji: '★', label: '9.8 / 10', badgeText: '★ RATED 9.8/10', category: 'Aesthetic', subStyle: 'glass', variant: 'neon', bgHex: '#1c1917', accentHex: '#fbbf24', keywords: ['rate', 'food', 'review', 'best'] },
  { id: 'unfiltered', emoji: '📷', label: 'RAW FILM', badgeText: 'RAW · UNFILTERED', category: 'Aesthetic', subStyle: 'studio', variant: 'badge', bgHex: '#0f172a', accentHex: '#e2e8f0', keywords: ['raw', 'camera', 'photo', 'clean'] },

  // Geometric Chapters, Focus Callouts & Arrows (7)
  { id: 'chapter_01', emoji: '01', label: 'CHAPTER 01', badgeText: 'CHAPTER // 01', category: 'Shapes', subStyle: 'studio', variant: 'neon', bgHex: '#020617', accentHex: '#38bdf8', keywords: ['chapter', 'intro', '01', 'part'] },
  { id: 'ep_01_tag', emoji: '01', label: 'VLOG EP.01', badgeText: 'EP. 01 // REEL', category: 'Shapes', subStyle: 'editorial', variant: 'badge', bgHex: '#18181b', accentHex: '#a5b4fc', keywords: ['episode', 'vlog', 'series'] },
  { id: 'curved_arrow', emoji: '↪', label: 'LOOK HERE', badgeText: '↪ LOOK HERE', category: 'Shapes', subStyle: 'comic', variant: 'comic', bgHex: '#facc15', accentHex: '#020617', keywords: ['arrow', 'point', 'look', 'callout'] },
  { id: 'focus_frame', emoji: '⌖', label: 'FOCUS BOX', badgeText: '[ + FOCUS ]', category: 'Shapes', subStyle: 'studio', variant: 'neon', bgHex: '#020617', accentHex: '#22d3ee', keywords: ['focus', 'frame', 'target', 'zoom'] },
  { id: 'finale_tag', emoji: '✦', label: 'FINALE', badgeText: '✦ THE FINALE', category: 'Shapes', subStyle: 'editorial', variant: 'cta', bgHex: '#1e1b4b', accentHex: '#c7d2fe', keywords: ['finale', 'end', 'outro', 'credits'] },
  { id: 'goal_100k', emoji: '🏆', label: 'MILESTONE', badgeText: '🏆 MILESTONE', category: 'Shapes', subStyle: 'comic', variant: 'comic', bgHex: '#f59e0b', accentHex: '#020617', keywords: ['goal', 'trophy', 'win', '100k'] },

  // Curated High-Resolution Creator & Lifestyle Emojis (54 across Faces, Hands, Vibes, Creator, Travel)
  // Faces (12)
  { id: 'em_heart_eyes', emoji: '😍', label: 'Heart Eyes', badgeText: '😍', category: 'Emojis', emojiGroup: 'Faces', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['love', 'happy', 'cute', 'adore', 'face'] },
  { id: 'em_star_eyes', emoji: '🤩', label: 'Star Struck', badgeText: '🤩', category: 'Emojis', emojiGroup: 'Faces', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['star', 'wow', 'excited', 'happy', 'face'] },
  { id: 'em_mind', emoji: '🤯', label: 'Mind Blown', badgeText: '🤯', category: 'Emojis', emojiGroup: 'Faces', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['mindblown', 'shock', 'omg', 'wow', 'crazy'] },
  { id: 'em_laugh', emoji: '😂', label: 'LOL Joy', badgeText: '😂', category: 'Emojis', emojiGroup: 'Faces', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['laugh', 'funny', 'haha', 'happy', 'comedy'] },
  { id: 'em_rofl', emoji: '🤣', label: 'ROFL', badgeText: '🤣', category: 'Emojis', emojiGroup: 'Faces', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['rofl', 'laugh', 'meme', 'funny'] },
  { id: 'em_cool', emoji: '😎', label: 'Cool Vibes', badgeText: '😎', category: 'Emojis', emojiGroup: 'Faces', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['cool', 'sunglasses', 'boss', 'chill'] },
  { id: 'em_party', emoji: '🥳', label: 'Party Face', badgeText: '🥳', category: 'Emojis', emojiGroup: 'Faces', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['party', 'celebrate', 'birthday', 'happy'] },
  { id: 'em_eyes', emoji: '👀', label: 'Look Close', badgeText: '👀', category: 'Emojis', emojiGroup: 'Faces', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['eyes', 'look', 'watch', 'secret', 'tea'] },
  { id: 'em_melt', emoji: '🫠', label: 'Melting', badgeText: '🫠', category: 'Emojis', emojiGroup: 'Faces', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['melt', 'hot', 'shy', 'awkward', 'cute'] },
  { id: 'em_wink', emoji: '😉', label: 'Wink', badgeText: '😉', category: 'Emojis', emojiGroup: 'Faces', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['wink', 'flirt', 'hint', 'smile'] },
  { id: 'em_plead', emoji: '🥹', label: 'Touched', badgeText: '🥹', category: 'Emojis', emojiGroup: 'Faces', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['cute', 'emotional', 'happy', 'cry', 'wholesome'] },
  { id: 'em_smirk', emoji: '😏', label: 'Smirk', badgeText: '😏', category: 'Emojis', emojiGroup: 'Faces', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['smirk', 'confident', 'slick'] },

  // Hands & Gestures (10)
  { id: 'em_clap', emoji: '👏', label: 'Applause', badgeText: '👏', category: 'Emojis', emojiGroup: 'Hands', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['clap', 'bravo', 'hand', 'cheer'] },
  { id: 'em_hands', emoji: '🙌', label: 'Raise Up', badgeText: '🙌', category: 'Emojis', emojiGroup: 'Hands', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['hands', 'hype', 'win', 'celebrate'] },
  { id: 'em_point_down', emoji: '👇', label: 'Point Down', badgeText: '👇', category: 'Emojis', emojiGroup: 'Hands', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['point', 'down', 'below', 'link', 'caption'] },
  { id: 'em_point_up', emoji: '👆', label: 'Point Up', badgeText: '👆', category: 'Emojis', emojiGroup: 'Hands', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['point', 'up', 'above', 'wait'] },
  { id: 'em_point_right', emoji: '👉', label: 'Point Next', badgeText: '👉', category: 'Emojis', emojiGroup: 'Hands', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['point', 'right', 'next', 'swipe'] },
  { id: 'em_flex', emoji: '💪', label: 'Strong', badgeText: '💪', category: 'Emojis', emojiGroup: 'Hands', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['muscle', 'gym', 'fitness', 'workout', 'strong'] },
  { id: 'em_heart_hands', emoji: '🫶', label: 'Heart Hands', badgeText: '🫶', category: 'Emojis', emojiGroup: 'Hands', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['heart', 'love', 'hands', 'thanks'] },
  { id: 'em_peace', emoji: '✌️', label: 'Peace', badgeText: '✌️', category: 'Emojis', emojiGroup: 'Hands', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['peace', 'chill', 'pose', 'bye'] },
  { id: 'em_ok', emoji: '👌', label: 'Chef Kiss', badgeText: '👌', category: 'Emojis', emojiGroup: 'Hands', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['ok', 'perfect', 'delicious', 'spot on'] },
  { id: 'em_salute', emoji: '🫡', label: 'Respect', badgeText: '🫡', category: 'Emojis', emojiGroup: 'Hands', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['salute', 'respect', 'yes', 'sir'] },

  // Vibes & Aesthetics (12)
  { id: 'em_fire', emoji: '🔥', label: 'Fire', badgeText: '🔥', category: 'Emojis', emojiGroup: 'Vibes', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['fire', 'lit', 'hot', 'trending'] },
  { id: 'em_spark', emoji: '✨', label: 'Sparkles', badgeText: '✨', category: 'Emojis', emojiGroup: 'Vibes', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['sparkle', 'magic', 'clean', 'glow', 'aesthetic'] },
  { id: 'em_100', emoji: '💯', label: '100', badgeText: '💯', category: 'Emojis', emojiGroup: 'Vibes', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['100', 'perfect', 'real', 'score'] },
  { id: 'em_boom', emoji: '💥', label: 'Boom', badgeText: '💥', category: 'Emojis', emojiGroup: 'Vibes', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['boom', 'bang', 'impact', 'drop'] },
  { id: 'em_zap', emoji: '⚡', label: 'Energy', badgeText: '⚡', category: 'Emojis', emojiGroup: 'Vibes', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['zap', 'lightning', 'energy', 'fast'] },
  { id: 'em_white_heart', emoji: '🤍', label: 'Pure Heart', badgeText: '🤍', category: 'Emojis', emojiGroup: 'Vibes', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['heart', 'white', 'minimal', 'aesthetic', 'love'] },
  { id: 'em_red_heart', emoji: '❤️', label: 'Love', badgeText: '❤️', category: 'Emojis', emojiGroup: 'Vibes', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['love', 'heart', 'red', 'romance'] },
  { id: 'em_butterfly', emoji: '🦋', label: 'Butterfly', badgeText: '🦋', category: 'Emojis', emojiGroup: 'Vibes', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['butterfly', 'aesthetic', 'blue', 'glowup'] },
  { id: 'em_mirror_ball', emoji: '🪩', label: 'Disco Ball', badgeText: '🪩', category: 'Emojis', emojiGroup: 'Vibes', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['disco', 'party', 'night', 'club', 'sparkle'] },
  { id: 'em_moon', emoji: '🌙', label: 'Crescent', badgeText: '🌙', category: 'Emojis', emojiGroup: 'Vibes', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['moon', 'night', 'dream', 'aesthetic'] },
  { id: 'em_crown', emoji: '👑', label: 'Crown', badgeText: '👑', category: 'Emojis', emojiGroup: 'Vibes', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['crown', 'king', 'queen', 'vip', 'luxury'] },
  { id: 'em_gem', emoji: '💎', label: 'Diamond', badgeText: '💎', category: 'Emojis', emojiGroup: 'Vibes', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['diamond', 'gem', 'luxury', 'rare'] },

  // Creator & Tech (10)
  { id: 'em_clapper', emoji: '🎬', label: 'Clapper', badgeText: '🎬', category: 'Emojis', emojiGroup: 'Creator', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['cinema', 'film', 'action', 'director', 'movie'] },
  { id: 'em_cam', emoji: '📸', label: 'Camera Flash', badgeText: '📸', category: 'Emojis', emojiGroup: 'Creator', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['camera', 'photo', 'flash', 'snap'] },
  { id: 'em_mic', emoji: '🎙️', label: 'Studio Mic', badgeText: '🎙️', category: 'Emojis', emojiGroup: 'Creator', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['mic', 'podcast', 'voice', 'audio'] },
  { id: 'em_music', emoji: '🎧', label: 'Headphones', badgeText: '🎧', category: 'Emojis', emojiGroup: 'Creator', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['headphones', 'music', 'song', 'beat'] },
  { id: 'em_rocket', emoji: '🚀', label: 'Rocket', badgeText: '🚀', category: 'Emojis', emojiGroup: 'Creator', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['rocket', 'launch', 'growth', 'viral', 'money'] },
  { id: 'em_trophy', emoji: '🏆', label: 'Trophy', badgeText: '🏆', category: 'Emojis', emojiGroup: 'Creator', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['trophy', 'win', 'award', 'best'] },
  { id: 'em_pin', emoji: '📌', label: 'Pushpin', badgeText: '📌', category: 'Emojis', emojiGroup: 'Creator', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['pin', 'save', 'note', 'important'] },
  { id: 'em_check', emoji: '✅', label: 'Checkmark', badgeText: '✅', category: 'Emojis', emojiGroup: 'Creator', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['check', 'done', 'yes', 'verified'] },
  { id: 'em_money', emoji: '💸', label: 'Cash Flow', badgeText: '💸', category: 'Emojis', emojiGroup: 'Creator', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['money', 'cash', 'finance', 'rich', 'business'] },
  { id: 'em_bulb', emoji: '💡', label: 'Big Idea', badgeText: '💡', category: 'Emojis', emojiGroup: 'Creator', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['idea', 'tip', 'light', 'hack'] },

  // Travel, Food & Lifestyle (10)
  { id: 'em_loc', emoji: '📍', label: 'Location', badgeText: '📍', category: 'Emojis', emojiGroup: 'Travel', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['location', 'map', 'travel', 'spot', 'place'] },
  { id: 'em_coffee', emoji: '☕', label: 'Matcha/Coffee', badgeText: '☕', category: 'Emojis', emojiGroup: 'Travel', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['coffee', 'cafe', 'morning', 'latte', 'food'] },
  { id: 'em_pasta', emoji: '🍝', label: 'Pasta', badgeText: '🍝', category: 'Emojis', emojiGroup: 'Travel', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['pasta', 'food', 'dinner', 'cook', 'recipe'] },
  { id: 'em_toast', emoji: '🥂', label: 'Cheers', badgeText: '🥂', category: 'Emojis', emojiGroup: 'Travel', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['cheers', 'party', 'drink', 'celebrate'] },
  { id: 'em_plane', emoji: '✈️', label: 'Flight', badgeText: '✈️', category: 'Emojis', emojiGroup: 'Travel', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['plane', 'flight', 'travel', 'trip', 'vacation'] },
  { id: 'em_palm', emoji: '🌴', label: 'Palm Tree', badgeText: '🌴', category: 'Emojis', emojiGroup: 'Travel', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['palm', 'beach', 'summer', 'vacation', 'tropical'] },
  { id: 'em_earth', emoji: '🌍', label: 'World', badgeText: '🌍', category: 'Emojis', emojiGroup: 'Travel', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['world', 'earth', 'travel', 'explore'] },
  { id: 'em_sunset', emoji: '🌅', label: 'Sunrise', badgeText: '🌅', category: 'Emojis', emojiGroup: 'Travel', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['sunset', 'sunrise', 'beach', 'travel'] },
  { id: 'em_bento', emoji: '🍱', label: 'Foodie', badgeText: '🍱', category: 'Emojis', emojiGroup: 'Travel', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['food', 'sushi', 'lunch', 'restaurant'] },
  { id: 'em_car', emoji: '🏎️', label: 'Drive', badgeText: '🏎️', category: 'Emojis', emojiGroup: 'Travel', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['car', 'drive', 'speed', 'roadtrip'] },

  // Animated Loop Motion GIFs (24 — sleek creator animations with rich keywords)
  { id: 'gif_live_pulse', emoji: '🔴', label: 'LIVE PULSE', badgeText: 'LIVE · ON AIR', category: 'GIF', subGroup: 'Motion Loops', variant: 'gif', loopMotion: 'pulse', bgHex: '#7f1d1d', accentHex: '#fca5a5', keywords: ['live', 'pulse', 'stream', 'on air'] },
  { id: 'gif_sparkle', emoji: '✨', label: 'SPARKLE FX', badgeText: 'SPARKLE LOOP', category: 'GIF', subGroup: 'Motion Loops', variant: 'gif', loopMotion: 'flash', bgHex: '#1e1b4b', accentHex: '#93c5fd', keywords: ['sparkle', 'glitter', 'glow', 'stars'] },
  { id: 'gif_fire_loop', emoji: '🔥', label: 'FIRE BOOST', badgeText: 'TRENDING', category: 'GIF', subGroup: 'Reactions', variant: 'gif', loopMotion: 'bounce', bgHex: '#7c2d12', accentHex: '#fdba74', keywords: ['fire', 'trending', 'viral', 'hot'] },
  { id: 'gif_heart_pop', emoji: '💖', label: 'HEART POP', badgeText: 'LOVE IT', category: 'GIF', subGroup: 'Reactions', variant: 'gif', loopMotion: 'pulse', bgHex: '#831843', accentHex: '#f9a8d4', keywords: ['heart', 'love', 'like', 'cute'] },
  { id: 'gif_clapper', emoji: '🎬', label: 'ACTION TAKE', badgeText: 'ACTION', category: 'GIF', subGroup: 'Creator HUD', variant: 'gif', loopMotion: 'swing', bgHex: '#141720', accentHex: '#e2e8f0', keywords: ['action', 'cinema', 'movie', 'clapper'] },
  { id: 'gif_swipe_up', emoji: '⬆️', label: 'SWIPE UP', badgeText: 'SWIPE UP', category: 'GIF', subGroup: 'CTAs', variant: 'gif', loopMotion: 'float', bgHex: '#1e3a8a', accentHex: '#93c5fd', keywords: ['swipe', 'up', 'arrow', 'link'] },
  { id: 'gif_neon_bolt', emoji: '⚡', label: 'ENERGY FLASH', badgeText: 'HIGH ENERGY', category: 'GIF', subGroup: 'Motion Loops', variant: 'gif', loopMotion: 'flash', bgHex: '#713f12', accentHex: '#fde047', keywords: ['energy', 'bolt', 'flash', 'fast'] },
  { id: 'gif_confetti', emoji: '🎉', label: 'CELEBRATE', badgeText: 'PARTY FX', category: 'GIF', subGroup: 'Reactions', variant: 'gif', loopMotion: 'bounce', bgHex: '#064e3b', accentHex: '#6ee7b7', keywords: ['confetti', 'party', 'happy', 'win'] },
  { id: 'gif_bell_ring', emoji: '🔔', label: 'NOTIFY BELL', badgeText: 'SUBSCRIBE', category: 'GIF', subGroup: 'CTAs', variant: 'gif', loopMotion: 'swing', bgHex: '#991b1b', accentHex: '#fef08a', keywords: ['bell', 'subscribe', 'notify', 'youtube'] },
  { id: 'gif_eyes_blink', emoji: '👀', label: 'WATCH CLOSE', badgeText: 'LOOK HERE', category: 'GIF', subGroup: 'Reactions', variant: 'gif', loopMotion: 'bounce', bgHex: '#1c202b', accentHex: '#f8fafc', keywords: ['eyes', 'look', 'watch', 'attention'] },
  { id: 'gif_rec_blink', emoji: '⭕', label: 'REC [BLINK]', badgeText: 'REC · 4K', category: 'GIF', subGroup: 'Creator HUD', variant: 'gif', loopMotion: 'flash', bgHex: '#090b10', accentHex: '#ef4444', keywords: ['rec', 'camera', 'record', '4k'] },
  { id: 'gif_rocket', emoji: '🚀', label: 'LAUNCH FLY', badgeText: 'VIRAL BOOST', category: 'GIF', subGroup: 'Motion Loops', variant: 'gif', loopMotion: 'float', bgHex: '#172554', accentHex: '#38bdf8', keywords: ['rocket', 'launch', 'viral', 'fly'] },
  { id: 'gif_hundred', emoji: '💯', label: '100 BOUNCE', badgeText: '100% REAL', category: 'GIF', subGroup: 'Reactions', variant: 'gif', loopMotion: 'pulse', bgHex: '#065f46', accentHex: '#a7f3d0', keywords: ['100', 'real', 'true', 'bounce'] },
  { id: 'gif_dm_bounce', emoji: '💬', label: 'COMMENT', badgeText: 'COMMENT NOW', category: 'GIF', subGroup: 'CTAs', variant: 'gif', loopMotion: 'float', bgHex: '#312e81', accentHex: '#c7d2fe', keywords: ['comment', 'dm', 'chat', 'reply'] },
  { id: 'gif_music_vibe', emoji: '🎵', label: 'BEAT WAVE', badgeText: 'AUDIO VIBE', category: 'GIF', subGroup: 'Creator HUD', variant: 'gif', loopMotion: 'swing', bgHex: '#134e4a', accentHex: '#5eead4', keywords: ['music', 'audio', 'song', 'vibe'] },
  { id: 'gif_arrow_tap', emoji: '👇', label: 'TAP LINK', badgeText: 'CLICK BELOW', category: 'GIF', subGroup: 'CTAs', variant: 'gif', loopMotion: 'bounce', bgHex: '#1e293b', accentHex: '#60a5fa', keywords: ['tap', 'link', 'below', 'arrow'] },
  { id: 'gif_glitch_cam', emoji: '📺', label: 'GLITCH CAM', badgeText: 'GLITCH FX', category: 'GIF', subGroup: 'Aesthetic FX', variant: 'gif', loopMotion: 'flash', bgHex: '#164e63', accentHex: '#22d3ee', keywords: ['glitch', 'tv', 'cyber', 'retro'] },
  { id: 'gif_beat_bars', emoji: '📶', label: 'BEAT EQ', badgeText: 'BEAT SYNC', category: 'GIF', subGroup: 'Aesthetic FX', variant: 'gif', loopMotion: 'bounce', bgHex: '#312e81', accentHex: '#a5b4fc', keywords: ['beat', 'eq', 'equalizer', 'music'] },
  { id: 'gif_halo_spin', emoji: '💫', label: 'HALO AURA', badgeText: 'GLOW AURA', category: 'GIF', subGroup: 'Aesthetic FX', variant: 'gif', loopMotion: 'swing', bgHex: '#4a044e', accentHex: '#f0abfc', keywords: ['halo', 'glow', 'star', 'aura'] },
  { id: 'gif_countdown', emoji: '⏱️', label: '3-2-1 DROP', badgeText: '3 · 2 · 1 GO', category: 'GIF', subGroup: 'Motion Loops', variant: 'gif', loopMotion: 'pulse', bgHex: '#7f1d1d', accentHex: '#fde047', keywords: ['countdown', '321', 'timer', 'drop'] },
  { id: 'gif_star_burst', emoji: '🌟', label: 'STAR BURST', badgeText: 'STARLIGHT', category: 'GIF', subGroup: 'Aesthetic FX', variant: 'gif', loopMotion: 'flash', bgHex: '#713f12', accentHex: '#fef08a', keywords: ['star', 'shine', 'gold', 'sparkle'] },
  { id: 'gif_verified', emoji: '💠', label: 'PRO BADGE', badgeText: 'VERIFIED PRO', category: 'GIF', subGroup: 'Creator HUD', variant: 'gif', loopMotion: 'pulse', bgHex: '#0c4a6e', accentHex: '#7dd3fc', keywords: ['verified', 'pro', 'badge', 'diamond'] },
  { id: 'gif_swipe_next', emoji: '👉', label: 'SWIPE NEXT', badgeText: 'NEXT PART →', category: 'GIF', subGroup: 'CTAs', variant: 'gif', loopMotion: 'float', bgHex: '#4c1d95', accentHex: '#ddd6fe', keywords: ['swipe', 'next', 'arrow', 'part'] },
  { id: 'gif_clap_hype', emoji: '👏', label: 'APPLAUSE', badgeText: 'BRAVO !!', category: 'GIF', subGroup: 'Reactions', variant: 'gif', loopMotion: 'bounce', bgHex: '#065f46', accentHex: '#6ee7b7', keywords: ['clap', 'bravo', 'happy', 'win'] },
  { id: 'gif_spectrum', emoji: '〰', label: 'AUDIO WAVE', badgeText: 'SPECTRUM', category: 'GIF', subGroup: 'Aesthetic FX', variant: 'gif', loopMotion: 'pulse', bgHex: '#0f172a', accentHex: '#2dd4bf', keywords: ['audio', 'wave', 'sound', 'spectrum'] },
  { id: 'gif_sub_bell', emoji: '🔔', label: 'SUB + BELL', badgeText: 'SUB + BELL', category: 'GIF', subGroup: 'CTAs', variant: 'gif', loopMotion: 'bounce', bgHex: '#b91c1c', accentHex: '#ffffff', keywords: ['subscribe', 'bell', 'channel'] },
  { id: 'gif_ffwd', emoji: '⏩', label: 'FAST FWD', badgeText: '>> SPEED 2X', category: 'GIF', subGroup: 'Creator HUD', variant: 'gif', loopMotion: 'flash', bgHex: '#1e293b', accentHex: '#38bdf8', keywords: ['fast', 'speed', '2x', 'forward'] },
  { id: 'gif_flash_rec', emoji: '●', label: 'CAM REC', badgeText: '● REC 60FPS', category: 'GIF', subGroup: 'Creator HUD', variant: 'gif', loopMotion: 'flash', bgHex: '#090b10', accentHex: '#f87171', keywords: ['camera', 'rec', '60fps'] },
  { id: 'gif_save_pin', emoji: '📌', label: 'SAVE REEL', badgeText: '📌 SAVE REEL', category: 'GIF', subGroup: 'CTAs', variant: 'gif', loopMotion: 'pulse', bgHex: '#064e3b', accentHex: '#6ee7b7', keywords: ['save', 'pin', 'reel', 'bookmark'] },
];

export const AI_CHARACTER_TEMPLATES: Array<{
  id: string;
  avatar: string;
  role: string;
  title: string;
  subtitle: string;
  category: ContentCategory;
  prompt: string;
  duration: number;
  aspect: AspectRatioOption;
  accent: string;
}> = [
  {
    id: 'chef_avatar',
    avatar: '🧑‍🍳',
    role: '3D Chef Host',
    title: 'Viral Kitchen Coach',
    subtitle: '9:16 · 12s · Crisp Food LUT',
    category: 'cooking_food',
    prompt: 'Meet Chef Leo in a sunny kitchen studio: Save one ladle of pasta water for restaurant-glossy garlic noodles in 10 minutes!',
    duration: 12,
    aspect: '9:16',
    accent: '#fb923c',
  },
  {
    id: 'tech_host',
    avatar: '🤖',
    role: 'Cyber Tech Reviewer',
    title: 'AI Workflow Breakdown',
    subtitle: '16:9 · 12s · Neon Studio',
    category: 'corporate_explainer',
    prompt: 'Futuristic studio host breaks down how one open-source AI pipeline edits 4K creator Reels in under three minutes.',
    duration: 12,
    aspect: '16:9',
    accent: '#38bdf8',
  },
  {
    id: 'travel_guide',
    avatar: '🧭',
    role: '3D Explorer',
    title: 'Hidden Sunrise Cliffs',
    subtitle: '9:16 · 12s · Golden Cinema',
    category: 'travel',
    prompt: 'Animated explorer guides viewers across three secret coastal viewpoints before sunrise with cinematic drone pans.',
    duration: 12,
    aspect: '9:16',
    accent: '#2dd4bf',
  },
  {
    id: 'glow_coach',
    avatar: '✨',
    role: 'GRWM Stylist',
    title: 'Morning Glow Ritual',
    subtitle: '9:16 · 8s · Soft Peach',
    category: 'grwm_gurwm',
    prompt: 'Cheerful 3D stylist shares a three-step morning skincare glow routine, outfit check, and iced matcha ritual.',
    duration: 8,
    aspect: '9:16',
    accent: '#f472b6',
  },
  {
    id: 'anime_coach',
    avatar: '⚡',
    role: 'Anime Narrator',
    title: '20-Sec Focus Reset',
    subtitle: '9:16 · 20s · Kinetic Hook',
    category: 'daily_routine',
    prompt: 'Energetic animated character shares three rapid morning habits that unlock deep focus and creative momentum all day.',
    duration: 20,
    aspect: '9:16',
    accent: '#a78bfa',
  },
  {
    id: 'studio_anchor',
    avatar: '🎙️',
    role: 'Studio Anchor',
    title: 'Creator News Flash',
    subtitle: '4:5 · 12s · Podcast EQ',
    category: 'mini_vlog',
    prompt: 'Crisp virtual studio host delivers today’s top three creator editing shortcuts with punchy captions and zoom cuts.',
    duration: 12,
    aspect: '4:5',
    accent: '#34d399',
  },
];

export const STUDIO_TEMPLATES: Array<{
  id: string;
  title: string;
  subtitle: string;
  category: ContentCategory;
  prompt: string;
  duration: number;
  aspect: AspectRatioOption;
  accent: string;
}> = [
  {
    id: 'viral_chef',
    title: 'Viral Kitchen Hack',
    subtitle: '3D Chef · Crisp LUT · 9:16',
    category: 'cooking_food',
    prompt: 'Stop pouring out your pasta water. Save one ladle of starchy liquid to make glossy garlic pasta in 10 minutes.',
    duration: 12,
    aspect: '9:16',
    accent: '#fb923c',
  },
  {
    id: 'cinema_bali',
    title: 'Sunset Cinema Reel',
    subtitle: 'Teal & Orange · 24p Vibe',
    category: 'travel',
    prompt: 'Three hidden cliff viewpoints in Bali before sunrise. Skip crowded tourist traps and catch golden hour.',
    duration: 12,
    aspect: '9:16',
    accent: '#2dd4bf',
  },
  {
    id: 'glam_grwm',
    title: 'Glow Up GRWM',
    subtitle: 'Soft Peach · Vanity Studio',
    category: 'grwm_gurwm',
    prompt: 'Get ready with me for a packed creator shoot day. Three-step skincare glow, outfit check, and morning coffee.',
    duration: 12,
    aspect: '9:16',
    accent: '#f472b6',
  },
  {
    id: 'creator_saas',
    title: 'Pro AI Explainer',
    subtitle: 'Studio EQ · Data Grid',
    category: 'corporate_explainer',
    prompt: 'Editing one Reel used to kill my whole afternoon. Here is the 3-minute AI workflow that creates 4K ready posts.',
    duration: 12,
    aspect: '16:9',
    accent: '#60a5fa',
  },
];

export const OVERLAY_PRESETS: Array<{ label: string; color: string }> = [
  { label: 'WAIT FOR IT 👀', color: '#facc15' },
  { label: 'SAVE THIS 📌', color: '#38bdf8' },
  { label: 'FOLLOW FOR PT 2', color: '#f472b6' },
  { label: 'PRO TIP 💡', color: '#34d399' },
  { label: 'COMMENT BELOW 💬', color: '#ffffff' },
  { label: 'WATCH TILL END ⚡', color: '#fb7185' },
];

export const OVERLAY_FONT_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'bold_sans', label: 'Bold' },
  { id: 'editorial_clean', label: 'Editorial' },
  { id: 'serif_classic', label: 'Serif' },
  { id: 'handwritten', label: 'Script' },
  { id: 'mono_code', label: 'Mono HUD' },
  { id: 'neon_tech', label: 'Tech Wide' },
  { id: 'condensed_impact', label: 'Display' },
  { id: 'airy_light', label: 'Airy' },
];

export const OVERLAY_SIZE_OPTIONS: Array<{ id: string; size: number; label: string }> = [
  { id: 'sm', size: 12, label: 'S' },
  { id: 'md', size: 15, label: 'M' },
  { id: 'lg', size: 19, label: 'L' },
  { id: 'xl', size: 23, label: 'XL' },
];

export const OVERLAY_BG_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'pill_dark', label: 'Pill' },
  { id: 'glass', label: 'Glass' },
  { id: 'outline_stroke', label: 'Outline' },
  { id: 'block_3d', label: '3D Block' },
  { id: 'highlight_pop', label: 'Highlight' },
  { id: 'solid_neon', label: 'Solid Color' },
  { id: 'neon_glow', label: 'Neon Glow' },
  { id: 'comic_pop', label: 'Comic Pop' },
  { id: 'gold_luxury', label: 'Gold Luxe' },
  { id: 'none', label: 'Clean' },
];

export const OVERLAY_COLOR_SWATCHES: string[] = [
  '#ffffff',
  '#facc15',
  '#22d3ee',
  '#f472b6',
  '#34d399',
  '#fb7185',
  '#a78bfa',
  '#fb923c',
];

export const TEXT_STYLE_COMBOS: Array<{
  id: string;
  label: string;
  sample: string;
  fontStyle: string;
  bgStyle: string;
  color: string;
  letterSpacing: number;
  previewBg: string;
  shadow?: boolean;
  strokeColor?: string;
  pillRadius?: number;
}> = [
  { id: 'editorial_serif', label: 'Editorial', sample: 'VOGUE', fontStyle: 'serif_classic', bgStyle: 'gold_luxury', color: '#fde68a', letterSpacing: 1.4, previewBg: '#1c1917', shadow: true, pillRadius: 10 },
  { id: 'frosted_hud', label: 'Glass Pill', sample: 'Studio', fontStyle: 'editorial_clean', bgStyle: 'glass', color: '#ffffff', letterSpacing: 0.4, previewBg: 'rgba(255,255,255,0.16)', pillRadius: 99 },
  { id: 'hollow_outline', label: 'Outline', sample: 'CREATOR', fontStyle: 'condensed_impact', bgStyle: 'outline_stroke', color: '#f8fafc', letterSpacing: 1.1, previewBg: '#090d16', strokeColor: '#22d3ee', pillRadius: 8 },
  { id: 'block_punch', label: '3D Block', sample: 'HYPE!', fontStyle: 'condensed_impact', bgStyle: 'block_3d', color: '#fef08a', letterSpacing: 0.6, previewBg: '#7c3aed', shadow: true, pillRadius: 6 },
  { id: 'neon_pulse', label: 'Neon Pop', sample: 'GLOW', fontStyle: 'neon_tech', bgStyle: 'neon_glow', color: '#22d3ee', letterSpacing: 0.8, previewBg: '#091526', strokeColor: '#22d3ee', pillRadius: 12 },
  { id: 'highlight_yellow', label: 'Highlight', sample: 'MARK', fontStyle: 'bold_sans', bgStyle: 'highlight_pop', color: '#090d16', letterSpacing: 0.3, previewBg: '#facc15', pillRadius: 6 },
  { id: 'cinema_sub', label: 'Cinema', sample: 'Film', fontStyle: 'airy_light', bgStyle: 'none', color: '#f8fafc', letterSpacing: 2.0, previewBg: '#111827', shadow: true, pillRadius: 4 },
  { id: 'mono_hud', label: 'Timecode', sample: '00:24', fontStyle: 'mono_code', bgStyle: 'pill_dark', color: '#34d399', letterSpacing: 1.0, previewBg: '#061a14', strokeColor: '#34d399', pillRadius: 6 },
  { id: 'creator_punch', label: 'Comic Pop', sample: 'BOOM!', fontStyle: 'bold_sans', bgStyle: 'comic_pop', color: '#facc15', letterSpacing: 0.5, previewBg: '#b91c1c', shadow: true, pillRadius: 8 },
  { id: 'rose_script', label: 'Silk Script', sample: 'Dream', fontStyle: 'handwritten', bgStyle: 'glass', color: '#fbcfe8', letterSpacing: 0.6, previewBg: '#4c0519', pillRadius: 18 },
];

export const TEXT_ANIM_OPTIONS: Array<{ id: string; label: string; badge: string }> = [
  { id: 'none', label: 'Static', badge: '○' },
  { id: 'pop', label: 'Pop In', badge: '💥' },
  { id: 'typewriter', label: 'Typewriter', badge: '⌨️' },
  { id: 'fade', label: 'Fade', badge: '◐' },
  { id: 'slide_up', label: 'Slide Up', badge: '⬆' },
  { id: 'bounce', label: 'Spring', badge: '🎾' },
  { id: 'pulse', label: 'Pulse', badge: '💓' },
  { id: 'glitch_flicker', label: 'Glitch', badge: '⚡' },
];

export const RESOLUTION_OPTIONS: Array<{ id: ResolutionTier; label: string; sub: string }> = [
  { id: '720p', label: '720p', sub: 'HD Fast' },
  { id: '1080p', label: '1080p', sub: 'Full HD' },
  { id: '2k', label: '2K', sub: '1440p' },
  { id: '4k', label: '4K', sub: '2160p Ultra' },
];

export const FPS_OPTIONS: Array<{ id: ExportFps; label: string; sub: string }> = [
  { id: 24, label: '24 fps', sub: 'Cinema' },
  { id: 30, label: '30 fps', sub: 'Standard' },
  { id: 60, label: '60 fps', sub: 'Silky' },
];

export const ASPECT_OPTIONS: Array<{ id: AspectRatioOption; label: string; sub: string }> = [
  { id: '9:16', label: '9:16', sub: 'Reels/Shorts' },
  { id: '16:9', label: '16:9', sub: 'YouTube' },
  { id: '4:5', label: '4:5', sub: 'FB Feed' },
];

export const CODEC_OPTIONS: Array<{ id: VideoCodec; label: string }> = [
  { id: 'h264', label: 'H.264 (Universal)' },
  { id: 'h265', label: 'H.265 HEVC (4K Pro)' },
];

export const BITRATE_OPTIONS: Array<{ id: BitrateTier; label: string; sub: string }> = [
  { id: 'standard', label: 'Standard', sub: 'CRF 22' },
  { id: 'high', label: 'High', sub: 'CRF 18' },
  { id: 'master', label: 'Master', sub: 'CRF 15' },
];

export const TARGET_PLATFORM_OPTIONS: Array<{
  id: TargetPlatform;
  emoji: string;
  label: string;
  ratio: string;
}> = [
  { id: 'youtube_shorts', emoji: '▶️', label: 'YT Shorts', ratio: '9:16' },
  { id: 'youtube_long', emoji: '📺', label: 'YT Long', ratio: '16:9' },
  { id: 'instagram_reels', emoji: '📸', label: 'IG Reels', ratio: '9:16' },
  { id: 'facebook_reels', emoji: '📘', label: 'FB Reels', ratio: '9:16' },
  { id: 'facebook_watch', emoji: '🎞️', label: 'FB Watch', ratio: '4:5' },
];

export const PLATFORM_ALGO_RULES: Record<
  PlatformKey,
  {
    name: string;
    badge: string;
    accentColor: string;
    aspectSpec: string;
    safeZoneSpec: string;
    primarySignal: string;
    checklist: string[];
  }
> = {
  youtube: {
    name: 'YouTube Shorts & Long-Form',
    badge: 'YOUTUBE',
    accentColor: '#ef4444',
    aspectSpec: '9:16 Shorts (<=60s) · 16:9 4K60 Long',
    safeZoneSpec: 'Bottom 18% & Right 15% clear of UI buttons',
    primarySignal: 'CTR (3 A/B Titles) + >85% Retention via 3s Hook & Loop',
    checklist: [
      '3-second curiosity teaser placed at 0:00',
      'Timestamped chapters & search-dense description',
      'High-intent SEO tags for discovery',
    ],
  },
  instagram: {
    name: 'Instagram Reels',
    badge: 'INSTAGRAM',
    accentColor: '#ec4899',
    aspectSpec: '9:16 Clean 4K Master (Zero Watermarks)',
    safeZoneSpec: 'Top 14% · Bottom 22% · Right 18% strictly clear',
    primarySignal: 'DM Sends/Shares per reach + Saves per reach',
    checklist: [
      '1-line curiosity hook caption',
      'Explicit Save / Share trigger for viral reach',
      '3–5 high-signal semantic niche tags (no spam)',
    ],
  },
  facebook: {
    name: 'Facebook Reels & Watch',
    badge: 'FACEBOOK',
    accentColor: '#3b82f6',
    aspectSpec: '9:16 Reels · 4:5 Feed-Dominant',
    safeZoneSpec: 'Bottom 20% clear · High-contrast boxed captions',
    primarySignal: 'Silent-first 3s hold + Comment thread velocity',
    checklist: [
      'Silent-first opaque dark-box captions enabled at 0:00',
      'Emotional storytelling copy with debate prompt',
      'Scheduled 30 min ahead of audience peak window',
    ],
  },
};

export type ReadyTemplateCategory =
  | 'All'
  | 'Trending'
  | 'Aesthetic'
  | 'Beat Sync'
  | 'Cinematic'
  | 'Transform'
  | 'Product & Ad'
  | 'Travel & Vlog'
  | 'Tutorial'
  | 'Gaming';

export interface ReadyVideoTemplate {
  id: string;
  title: string;
  emoji: string;
  styleBadge?: string;
  typographyStyle?: string;
  cutPacing?: string;
  gradeSwatches?: [string, string, string];
  fontPreset?: 'bold_sans' | 'serif' | 'neon' | 'minimal';
  useGuide?: string;
  featured?: boolean;
  trending?: boolean;
  backdropHex: [string, string];
  category: Exclude<ReadyTemplateCategory, 'All' | 'Trending'>;
  contentCategory: ContentCategory;
  clipCount: number;
  durationSec: number;
  aspect: AspectRatioOption;
  bpm: number;
  songId: string;
  songTitle: string;
  songGenre: string;
  filterId: string;
  filterLabel: string;
  videoFx: string;
  captionStyle: string;
  visualizer: 'bars' | 'none';
  hookText: string;
  subtitle: string;
  accent: string;
  prompt: string;
  slots: Array<{ label: string; sec: number; speed: number; transition: string }>;
}

export const READY_VIDEO_TEMPLATES: ReadyVideoTemplate[] = [
  {
    id: 'tpl_travel_beat',
    title: 'Kinetic Travel Montage',
    emoji: '01',
    styleBadge: 'VELOCITY RAMP',
    typographyStyle: 'BOLD KINETIC',
    cutPacing: '1.0x -> 1.5x Whip',
    gradeSwatches: ['#0f766e', '#2dd4bf', '#f59e0b'],
    fontPreset: 'bold_sans',
    useGuide: 'Pick 1-3 clips — auto-cuts opener, fast whip middle & golden horizon hold.',
    featured: true,
    trending: true,
    backdropHex: ['#071e22', '#0f3d42'],
    category: 'Travel & Vlog',
    contentCategory: 'travel',
    clipCount: 3,
    durationSec: 12,
    aspect: '9:16',
    bpm: 128,
    songId: 'trap_hype_02',
    songTitle: 'Creator Bounce',
    songGenre: 'Hip-Hop Trap',
    filterId: 'teal_orange_travel.cube',
    filterLabel: 'Teal Orange',
    videoFx: 'sunbeam',
    captionStyle: 'aesthetic_minimal',
    visualizer: 'bars',
    hookText: 'THE ROUTE NOBODY SHOWS',
    subtitle: 'Beat-synced teal & amber travel edit with velocity whip ramp',
    accent: '#2dd4bf',
    prompt: 'Golden hour travel story showing departure, scenic mountain pass whip transition, and sunset horizon payoff.',
    slots: [
      { label: 'Opener Shot', sec: 3.5, speed: 1.0, transition: 'hard_cut' },
      { label: 'Speed Whip', sec: 4.5, speed: 1.5, transition: 'whip_pan' },
      { label: 'Horizon Hold', sec: 4.0, speed: 1.0, transition: 'crossfade_100ms' },
    ],
  },
  {
    id: 'tpl_before_after',
    title: 'Bass-Drop Reveal Cut',
    emoji: '02',
    styleBadge: 'BEAT SWITCH',
    typographyStyle: 'PRO CAPS',
    cutPacing: '3.5s Build -> Drop',
    gradeSwatches: ['#831843', '#ec4899', '#fbbf24'],
    fontPreset: 'bold_sans',
    useGuide: 'Pick Before & After clips (or 1 clip auto-split at 3.5s bass drop).',
    trending: true,
    backdropHex: ['#240a1d', '#3b0764'],
    category: 'Transform',
    contentCategory: 'fashion',
    clipCount: 2,
    durationSec: 10,
    aspect: '9:16',
    bpm: 134,
    songId: 'club_hype_07',
    songTitle: 'Stadium Drop',
    songGenre: 'Future Bass',
    filterId: 'crisp_truecolor_food.cube',
    filterLabel: 'Crisp TrueColor',
    videoFx: 'sparkle_bokeh',
    captionStyle: 'hormozi_punch',
    visualizer: 'bars',
    hookText: 'WAIT FOR THE SHIFT',
    subtitle: 'Clean 3.5s tension build into sharp zoom-pop transformation',
    accent: '#ec4899',
    prompt: 'Clean transformation story building suspense before cutting sharply on the bass drop to reveal the finished look.',
    slots: [
      { label: 'Before Setup', sec: 3.5, speed: 1.0, transition: 'hard_cut' },
      { label: 'After Reveal', sec: 6.5, speed: 1.0, transition: 'zoom_in_pop' },
    ],
  },
  {
    id: 'tpl_tokyo_drift',
    title: 'Midnight Neo-Cinema',
    emoji: '03',
    styleBadge: 'ANAMORPHIC',
    typographyStyle: 'NEON HUD',
    cutPacing: '0.85x -> 1.6x Surge',
    gradeSwatches: ['#1e1b4b', '#0891b2', '#22d3ee'],
    fontPreset: 'neon',
    useGuide: 'Best with night street, car, or skyline shots — auto-adds cyberpunk HUD.',
    trending: true,
    backdropHex: ['#0b1026', '#0c3647'],
    category: 'Cinematic',
    contentCategory: 'travel',
    clipCount: 3,
    durationSec: 12,
    aspect: '9:16',
    bpm: 118,
    songId: 'synth_neon_04',
    songTitle: 'Neon Pulse',
    songGenre: 'Synthwave',
    filterId: 'tokyo_midnight.cube',
    filterLabel: 'Tokyo Night',
    videoFx: 'neon_edge',
    captionStyle: 'neon_glow',
    visualizer: 'bars',
    hookText: '02:14 AM // TOKYO',
    subtitle: 'Midnight neon street LUT + synthwave rhythmic speed surge',
    accent: '#22d3ee',
    prompt: 'Late-night Tokyo visual story with illuminated neon streets, crisp motion titles, and synthwave pacing.',
    slots: [
      { label: 'Street Intro', sec: 3.5, speed: 0.85, transition: 'hard_cut' },
      { label: 'Neon Rush', sec: 4.5, speed: 1.6, transition: 'whip_pan' },
      { label: 'Skyline Hold', sec: 4.0, speed: 1.0, transition: 'crossfade_100ms' },
    ],
  },
  {
    id: 'tpl_product_ad',
    title: 'Studio Product Launch',
    emoji: '04',
    styleBadge: 'COMMERCIAL',
    typographyStyle: 'MINIMAL SANS',
    cutPacing: 'Clean 2-Beat',
    gradeSwatches: ['#0f172a', '#1d4ed8', '#38bdf8'],
    fontPreset: 'minimal',
    useGuide: 'Pick 1-2 product closeups — locks crisp studio HDR grade & callouts.',
    backdropHex: ['#0b1220', '#172554'],
    category: 'Product & Ad',
    contentCategory: 'corporate_explainer',
    clipCount: 2,
    durationSec: 12,
    aspect: '9:16',
    bpm: 118,
    songId: 'synth_neon_04',
    songTitle: 'Neon Pulse',
    songGenre: 'Synthwave',
    filterId: 'imax_steel.cube',
    filterLabel: 'IMAX Steel',
    videoFx: 'neon_edge',
    captionStyle: 'corporate_clean',
    visualizer: 'bars',
    hookText: 'DESIGNED FOR CREATORS',
    subtitle: 'High-ticket studio product showcase with clean feature callouts',
    accent: '#38bdf8',
    prompt: 'Sleek flagship product launch presentation showing design craft, precision specs, and studio lighting.',
    slots: [
      { label: 'Hero Closeup', sec: 5.0, speed: 1.0, transition: 'hard_cut' },
      { label: 'Feature Spec', sec: 7.0, speed: 1.15, transition: 'slide_left' },
    ],
  },
  {
    id: 'tpl_gym_velocity',
    title: 'Hard-Cut Velocity 2x',
    emoji: '05',
    styleBadge: 'BEAT DUMP',
    typographyStyle: 'BOLD KINETIC',
    cutPacing: '0.75x -> 2.0x Flash',
    gradeSwatches: ['#2e1065', '#7e22ce', '#e879f9'],
    fontPreset: 'neon',
    useGuide: 'Drop 1-3 action clips — creates slow tension into 2x beat flash.',
    trending: true,
    backdropHex: ['#1c0b36', '#18181b'],
    category: 'Beat Sync',
    contentCategory: 'dancing',
    clipCount: 3,
    durationSec: 10,
    aspect: '9:16',
    bpm: 138,
    songId: 'phonk_drive_11',
    songTitle: 'Velocity Phonk',
    songGenre: 'Drift Phonk',
    filterId: 'tokyo_midnight.cube',
    filterLabel: 'Tokyo Night',
    videoFx: 'glitch',
    captionStyle: 'neon_glow',
    visualizer: 'bars',
    hookText: 'ZERO EXCUSES // 2X',
    subtitle: 'Slow-to-2x velocity curve synced with crisp flash cut',
    accent: '#a855f7',
    prompt: 'High-intensity athletic velocity edit contrasting focused preparation against explosive 2x momentum.',
    slots: [
      { label: 'Slow Tension', sec: 3.0, speed: 0.75, transition: 'hard_cut' },
      { label: '2x Velocity', sec: 3.5, speed: 2.0, transition: 'flash_cut' },
      { label: 'Final Punch', sec: 3.5, speed: 1.0, transition: 'whip_pan' },
    ],
  },
  {
    id: 'tpl_kinetic_ad',
    title: '4:5 Feed Explainer Reel',
    emoji: '06',
    styleBadge: 'EXPLAINER',
    typographyStyle: 'PRO CAPS',
    cutPacing: '3-Beat Hook',
    gradeSwatches: ['#172554', '#2563eb', '#93c5fd'],
    fontPreset: 'bold_sans',
    useGuide: 'Pick 1-3 clips — auto-structures Problem -> Demo -> Takeaway in 4:5.',
    backdropHex: ['#101e4a', '#1e1b4b'],
    category: 'Product & Ad',
    contentCategory: 'corporate_explainer',
    clipCount: 3,
    durationSec: 12,
    aspect: '4:5',
    bpm: 120,
    songId: 'disco_funk_15',
    songTitle: 'Golden Disco',
    songGenre: 'Nu-Disco Funk',
    filterId: 'ultra_hdr_clean.cube',
    filterLabel: 'Studio HDR',
    videoFx: 'none',
    captionStyle: 'high_contrast_fb',
    visualizer: 'none',
    hookText: 'HOW TOP TEAMS WORK FASTER',
    subtitle: 'High-retention 4:5 feed explainer with structured 3-step pacing',
    accent: '#60a5fa',
    prompt: 'Clear 3-step visual explainer breaking down a productivity bottleneck, smarter workflow, and measurable result.',
    slots: [
      { label: '01 Hook', sec: 3.0, speed: 1.0, transition: 'hard_cut' },
      { label: '02 Breakdown', sec: 5.0, speed: 1.25, transition: 'slide_left' },
      { label: '03 Result', sec: 4.0, speed: 1.0, transition: 'zoom_in_pop' },
    ],
  },
  {
    id: 'tpl_recipe_quick',
    title: 'Chef ASMR 3-Step Cut',
    emoji: '07',
    styleBadge: 'ASMR STORY',
    typographyStyle: 'EDITORIAL SERIF',
    cutPacing: '1.25x Prep -> Plated',
    gradeSwatches: ['#431407', '#ea580c', '#fde047'],
    fontPreset: 'serif',
    useGuide: 'Use 1-3 kitchen clips — crisp true-color grading & auto-captions.',
    backdropHex: ['#2b1106', '#4a1d0b'],
    category: 'Tutorial',
    contentCategory: 'cooking_food',
    clipCount: 3,
    durationSec: 12,
    aspect: '9:16',
    bpm: 104,
    songId: 'lofi_indie_01',
    songTitle: 'Midnight Coffee',
    songGenre: 'Upbeat Lo-Fi',
    filterId: 'crisp_truecolor_food.cube',
    filterLabel: 'TrueColor Warm',
    videoFx: 'none',
    captionStyle: 'hormozi_punch',
    visualizer: 'none',
    hookText: 'CRISPY IN 12 MINUTES',
    subtitle: 'Appetizing true-color culinary storytelling in 3 tight beats',
    accent: '#fb923c',
    prompt: 'Step-by-step culinary story featuring fresh knife prep, aromatic skillet sear, and finished plated dish.',
    slots: [
      { label: '01 Prep', sec: 4.0, speed: 1.25, transition: 'hard_cut' },
      { label: '02 Sizzle', sec: 4.0, speed: 1.0, transition: 'crossfade_100ms' },
      { label: '03 Serve', sec: 4.0, speed: 1.0, transition: 'zoom_in_pop' },
    ],
  },
  {
    id: 'tpl_morning_vlog',
    title: '06:00 AM Reset Vlog',
    emoji: '08',
    styleBadge: 'CLEAN VLOG',
    typographyStyle: 'MINIMAL SANS',
    cutPacing: 'Soft 6s/6s Crossfade',
    gradeSwatches: ['#4c0519', '#db2777', '#fda4af'],
    fontPreset: 'minimal',
    useGuide: 'Ideal for calm morning / desk / skincare footage with warm sunlight.',
    backdropHex: ['#2b0a1c', '#4a1230'],
    category: 'Travel & Vlog',
    contentCategory: 'grwm_gurwm',
    clipCount: 2,
    durationSec: 12,
    aspect: '9:16',
    bpm: 112,
    songId: 'pop_ukulele_05',
    songTitle: 'Morning Glow',
    songGenre: 'Upbeat Indie',
    filterId: 'golden_hour.cube',
    filterLabel: 'Golden Glow',
    videoFx: 'sunbeam',
    captionStyle: 'aesthetic_minimal',
    visualizer: 'none',
    hookText: '06:00 AM · SLOW RESET',
    subtitle: 'Sunlit lifestyle diary with warm indie groove & soft fades',
    accent: '#f472b6',
    prompt: 'Peaceful morning reset story highlighting coffee brewing, sunlit desk focus, and intentional daily habits.',
    slots: [
      { label: 'Morning Setup', sec: 6.0, speed: 1.0, transition: 'hard_cut' },
      { label: 'Ready & Out', sec: 6.0, speed: 1.0, transition: 'crossfade_100ms' },
    ],
  },
  {
    id: 'tpl_film_diary',
    title: '2.35:1 Monochrome Letterbox',
    emoji: '09',
    styleBadge: 'LETTERBOX',
    typographyStyle: 'EDITORIAL SERIF',
    cutPacing: '0.9x Slow Cinema',
    gradeSwatches: ['#18181b', '#52525b', '#e2e8f0'],
    fontPreset: 'serif',
    useGuide: 'Pick 1-2 scenic or portrait clips for 16:9 widescreen cinema matte.',
    backdropHex: ['#141417', '#27272a'],
    category: 'Cinematic',
    contentCategory: 'mini_vlog',
    clipCount: 2,
    durationSec: 12,
    aspect: '16:9',
    bpm: 74,
    songId: 'noir_piano_13',
    songTitle: 'Velvet Monochrome',
    songGenre: 'Felt Piano',
    filterId: 'editorial_clean.cube',
    filterLabel: 'Film Matte',
    videoFx: 'cinema_bars',
    captionStyle: 'aesthetic_minimal',
    visualizer: 'none',
    hookText: 'CHAPTER 01 · SUNDAY',
    subtitle: '16:9 matte film cinema look scored with intimate felt piano',
    accent: '#e2e8f0',
    prompt: 'Intimate short-film visual essay exploring quiet Sunday reflections with cinema letterbox framing.',
    slots: [
      { label: 'Wide Opening', sec: 6.0, speed: 0.9, transition: 'hard_cut' },
      { label: 'Quiet Closing', sec: 6.0, speed: 1.0, transition: 'crossfade_100ms' },
    ],
  },
  {
    id: 'tpl_podcast_clip',
    title: 'Talking-Head Retention Cut',
    emoji: '10',
    styleBadge: 'AUTO-DUCK',
    typographyStyle: 'PRO CAPS',
    cutPacing: 'Voice First + Duck',
    gradeSwatches: ['#0f172a', '#2563eb', '#60a5fa'],
    fontPreset: 'bold_sans',
    useGuide: 'Upload any talking video — auto-ducks Chillhop & adds boxed captions.',
    backdropHex: ['#0f172a', '#1e293b'],
    category: 'Tutorial',
    contentCategory: 'corporate_explainer',
    clipCount: 1,
    durationSec: 12,
    aspect: '9:16',
    bpm: 84,
    songId: 'lofi_rain_06',
    songTitle: 'Rainy Studio',
    songGenre: 'Chillhop',
    filterId: 'cutclip_crystal_rec709.cube',
    filterLabel: 'Studio Crisp',
    videoFx: 'cinema_bars',
    captionStyle: 'high_contrast_fb',
    visualizer: 'bars',
    hookText: 'THE #1 SYSTEM MISTAKE',
    subtitle: 'Auto-ducked Chillhop + crisp high-contrast silent-first captions',
    accent: '#60a5fa',
    prompt: 'Crystal-clear talking insight explaining one high-leverage habit change with structured key takeaways.',
    slots: [
      { label: 'Main Speaker', sec: 12.0, speed: 1.0, transition: 'hard_cut' },
    ],
  },
  {
    id: 'tpl_magazine_cover',
    title: 'Editorial Cover Freeze',
    emoji: '11',
    styleBadge: 'EDITORIAL FX',
    typographyStyle: 'EDITORIAL SERIF',
    cutPacing: '0.5x Freeze -> Flash',
    gradeSwatches: ['#431407', '#b45309', '#fbbf24'],
    fontPreset: 'serif',
    useGuide: 'Pick 1-2 outfit or portrait clips — slow freeze intro -> flash reveal.',
    featured: true,
    trending: true,
    backdropHex: ['#291308', '#431407'],
    category: 'Aesthetic',
    contentCategory: 'fashion',
    clipCount: 2,
    durationSec: 10,
    aspect: '9:16',
    bpm: 120,
    songId: 'disco_funk_15',
    songTitle: 'Golden Disco',
    songGenre: 'Nu-Disco Funk',
    filterId: 'editorial_clean.cube',
    filterLabel: 'Film Matte',
    videoFx: 'cinema_grain',
    captionStyle: 'aesthetic_minimal',
    visualizer: 'bars',
    hookText: 'ISSUE NO. 26 // RUNWAY',
    subtitle: 'High-fashion editorial freeze frame dropping into runway motion',
    accent: '#fbbf24',
    prompt: 'Luxury fashion editorial story opening on a poised lookbook frame before flowing into dynamic runway motion.',
    slots: [
      { label: 'Freeze Cover', sec: 2.5, speed: 0.5, transition: 'flash_cut' },
      { label: 'Motion Reveal', sec: 7.5, speed: 1.15, transition: 'zoom_in_pop' },
    ],
  },
  {
    id: 'tpl_glass_hud',
    title: 'Frosted Minimalist Log',
    emoji: '12',
    styleBadge: 'GLASS HUD',
    typographyStyle: 'MINIMAL SANS',
    cutPacing: 'Smooth 3-Scene',
    gradeSwatches: ['#0f172a', '#4338ca', '#818cf8'],
    fontPreset: 'minimal',
    useGuide: 'Use 1-3 clips — cool Nordic grade + subtle translucent title HUD.',
    featured: true,
    trending: true,
    backdropHex: ['#0f172a', '#1e1b4b'],
    category: 'Aesthetic',
    contentCategory: 'mini_vlog',
    clipCount: 3,
    durationSec: 12,
    aspect: '9:16',
    bpm: 96,
    songId: 'lofi_tokyo_09',
    songTitle: 'Shibuya Drift',
    songGenre: 'Jazzhop',
    filterId: 'nordic_cool.cube',
    filterLabel: 'Nordic Cool',
    videoFx: 'sparkle_bokeh',
    captionStyle: 'corporate_clean',
    visualizer: 'bars',
    hookText: 'DEEP WORK SESSION // 09:00',
    subtitle: 'Nordic cool color grade + clean glass HUD & Tokyo Jazzhop',
    accent: '#818cf8',
    prompt: 'Clean minimalist productivity story tracking morning desk flow, espresso break, and evening reflection.',
    slots: [
      { label: 'Desk Setup', sec: 4.0, speed: 1.0, transition: 'hard_cut' },
      { label: 'Coffee Pour', sec: 4.0, speed: 0.85, transition: 'crossfade_100ms' },
      { label: 'Evening Walk', sec: 4.0, speed: 1.0, transition: 'crossfade_100ms' },
    ],
  },
  {
    id: 'tpl_afro_bounce',
    title: 'Sunset Groove Cut',
    emoji: '13',
    styleBadge: 'AFRO SYNC',
    typographyStyle: 'BOLD KINETIC',
    cutPacing: '1.25x Beat Flip',
    gradeSwatches: ['#064e3b', '#059669', '#34d399'],
    fontPreset: 'bold_sans',
    useGuide: 'Pick 1-3 lifestyle clips — syncopated beat cuts + tropical color pop.',
    featured: true,
    trending: true,
    backdropHex: ['#052e24', '#065f46'],
    category: 'Beat Sync',
    contentCategory: 'dancing',
    clipCount: 3,
    durationSec: 12,
    aspect: '9:16',
    bpm: 106,
    songId: 'afro_lagos_24',
    songTitle: 'Lagos Sunlight',
    songGenre: 'Afrobeats Bounce',
    filterId: 'tropical_boost.cube',
    filterLabel: 'Tropical Boost',
    videoFx: 'sunbeam',
    captionStyle: 'hormozi_punch',
    visualizer: 'bars',
    hookText: 'GOLDEN COASTAL GROOVE',
    subtitle: 'Syncopated Afro bounce cuts with vivid tropical sunlight boost',
    accent: '#34d399',
    prompt: 'Sunlit coastal story pulsing on an Afrobeats bounce with warm golden flare and rhythmic lifestyle cuts.',
    slots: [
      { label: 'Warm Intro', sec: 3.5, speed: 1.0, transition: 'hard_cut' },
      { label: 'Groove Flip', sec: 4.5, speed: 1.25, transition: 'whip_pan' },
      { label: 'Sunset Outro', sec: 4.0, speed: 1.0, transition: 'zoom_in_pop' },
    ],
  },
  {
    id: 'tpl_gaming_clutch',
    title: 'Hyper Clutch Montage',
    emoji: '14',
    styleBadge: '2X CLUTCH',
    typographyStyle: 'NEON HUD',
    cutPacing: '1.5x -> 0.6x -> 2x',
    gradeSwatches: ['#3b0764', '#0e7490', '#c084fc'],
    fontPreset: 'neon',
    useGuide: 'Drop 1-3 highlight clips — auto slow-mo headshot into 2x whip finish.',
    backdropHex: ['#22063d', '#0b3847'],
    category: 'Gaming',
    contentCategory: 'dancing',
    clipCount: 3,
    durationSec: 10,
    aspect: '16:9',
    bpm: 144,
    songId: 'game_boss_27',
    songTitle: 'Arcade Boss',
    songGenre: 'Synth Chiptune',
    filterId: 'cyber_neon.cube',
    filterLabel: 'Cyber Neon',
    videoFx: 'glitch',
    captionStyle: 'neon_glow',
    visualizer: 'bars',
    hookText: '1V4 CLUTCH PROTOCOL',
    subtitle: '16:9 high-speed velocity highlight with flash cuts & neon synth',
    accent: '#c084fc',
    prompt: 'High-stakes 16:9 tactical highlight story breaking down setup, slow-motion precision strike, and victory run.',
    slots: [
      { label: 'Build Up', sec: 3.0, speed: 1.5, transition: 'hard_cut' },
      { label: 'Slow-Mo Shot', sec: 3.5, speed: 0.6, transition: 'flash_cut' },
      { label: 'Victory Run', sec: 3.5, speed: 2.0, transition: 'whip_pan' },
    ],
  },
];

