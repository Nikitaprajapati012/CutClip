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
  { id: 'hormozi_punch', label: 'Hormozi', desc: 'Bold + Highlight' },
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
  { id: 'kodak_2383.cube', label: 'Kodak 2383', desc: 'Print Film', cat: 'Cinema', swatch: '#d97706', tint: 'rgba(217, 119, 6, 0.13)' },
  { id: 'emerald_cinema.cube', label: 'Emerald Film', desc: 'Deep Forest', cat: 'Cinema', swatch: '#10b981', tint: 'rgba(16, 185, 129, 0.16)' },

  // Portrait & Skin (6)
  { id: 'natural_skin.cube', label: 'Natural Skin', desc: 'Balanced Tone', cat: 'Portrait', swatch: '#f5d0c5', tint: 'rgba(245, 208, 197, 0.10)' },
  { id: 'warm_skintone_glow.cube', label: 'Warm Glow', desc: 'Soft Skin', cat: 'Portrait', swatch: '#f472b6', tint: 'rgba(244, 114, 182, 0.12)' },
  { id: 'kodak_portra.cube', label: 'Portra 400', desc: 'Creamy Film', cat: 'Portrait', swatch: '#fda4af', tint: 'rgba(253, 164, 175, 0.12)' },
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
  { id: 'fuji_superia.cube', label: 'Fuji Superia', desc: 'Green Fade', cat: 'Retro', swatch: '#34d399', tint: 'rgba(52, 211, 153, 0.13)' },
  { id: 'polaroid_70s.cube', label: 'Polaroid 70s', desc: 'Cream Tint', cat: 'Retro', swatch: '#eab308', tint: 'rgba(234, 179, 8, 0.15)' },
  { id: 'kodachrome_64.cube', label: 'Kodachrome', desc: 'Bold Red/Gold', cat: 'Retro', swatch: '#dc2626', tint: 'rgba(220, 38, 38, 0.13)' },
  { id: 'faded_archive.cube', label: 'Archive Fade', desc: 'Analog Dusty', cat: 'Retro', swatch: '#a8a29e', tint: 'rgba(120, 113, 108, 0.22)' },

  // Black & White (6)
  { id: 'noir_bw.cube', label: 'Noir B&W', desc: 'High Drama', cat: 'B&W', swatch: '#94a3b8', tint: 'rgba(15, 23, 42, 0.44)' },
  { id: 'leica_mono.cube', label: 'Leica Mono', desc: 'Crisp Silver', cat: 'B&W', swatch: '#cbd5e1', tint: 'rgba(24, 24, 27, 0.36)' },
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
  { id: 'none', label: 'Full', icon: '□' },
  { id: 'circle', label: 'Circle', icon: '○' },
  { id: 'oval', label: 'Oval', icon: '⬭' },
  { id: 'rounded_box', label: 'Frame', icon: '▢' },
  { id: 'diamond', label: 'Diamond', icon: '◇' },
  { id: 'star_vignette', label: 'Arch', icon: 'Arch' },
  { id: 'heart', label: 'Heart', icon: '♥' },
  { id: 'star', label: 'Star', icon: '★' },
  { id: 'split_lr', label: 'Split H', icon: '◧' },
  { id: 'split_tb', label: 'Split V', icon: '⬒' },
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

export const VIDEO_FX_OPTIONS: Array<{ id: string; label: string; tint: string; badge: string; desc: string }> = [
  { id: 'none', label: 'None', tint: 'transparent', badge: '○', desc: 'Clean' },
  { id: 'vhs_98', label: 'VHS 98', tint: 'rgba(168, 85, 247, 0.14)', badge: '📼', desc: 'Scanlines' },
  { id: 'glitch', label: 'Glitch', tint: 'rgba(34, 211, 238, 0.14)', badge: '⚡', desc: 'RGB Split' },
  { id: 'sparkle_bokeh', label: 'Sparkle', tint: 'rgba(250, 204, 21, 0.10)', badge: '✦', desc: 'Stardust' },
  { id: 'sunbeam', label: 'Sunbeam', tint: 'rgba(251, 191, 36, 0.18)', badge: '☀️', desc: 'Warm Leak' },
  { id: 'cinema_bars', label: 'Cinema 21:9', tint: 'transparent', badge: '🎬', desc: 'Letterbox' },
  { id: 'rec_hud', label: 'REC Cam', tint: 'transparent', badge: '🔴', desc: 'Viewfinder' },
  { id: 'cinema_grain', label: 'Film Grain', tint: 'rgba(148, 163, 184, 0.12)', badge: '🎞️', desc: '35mm Matte' },
  { id: 'neon_edge', label: 'Neon Pop', tint: 'rgba(236, 72, 153, 0.14)', badge: '✨', desc: 'Cyber Glow' },
];

export const SFX_OPTIONS: Array<{ id: string | null; label: string; icon: string }> = [
  { id: null, label: 'None', icon: '○' },
  { id: 'whoosh', label: 'Whoosh', icon: '💨' },
  { id: 'pop', label: 'Pop', icon: '🫧' },
  { id: 'ding', label: 'Ding', icon: '🔔' },
  { id: 'bass_drop', label: 'Bass Drop', icon: '🥁' },
  { id: 'shutter', label: 'Shutter', icon: '📸' },
  { id: 'glitch_zap', label: 'Glitch', icon: '⚡' },
  { id: 'magic_chime', label: 'Sparkle', icon: '✨' },
  { id: 'riser_build', label: 'Riser', icon: '📈' },
  { id: 'applause', label: 'Cheers', icon: '👏' },
  { id: 'whip_swoosh', label: 'Whip Pan', icon: '🌀' },
  { id: 'vinyl_spin', label: 'Vinyl Stop', icon: '💿' },
  { id: 'notify_ping', label: 'Ping Alert', icon: '📲' },
  { id: 'impact_hit', label: 'Cinema Hit', icon: '💥' },
  { id: 'keyboard_clk', label: 'Type Click', icon: '⌨️' },
  { id: 'tick_tock', label: 'Clock Tick', icon: '⏱️' },
];

export const VOICE_EQ_PRESETS: Array<{ id: string; label: string; desc: string }> = [
  { id: 'studio_warmth_presence', label: 'Studio Warmth', desc: 'Balanced Vocal' },
  { id: 'podcast_crisp', label: 'Podcast Crisp', desc: 'Clear Voice' },
  { id: 'asmr_detail', label: 'ASMR Boost', desc: 'Crisp Sizzle' },
  { id: 'broadcast_punch', label: 'Broadcast', desc: '-12 LUFS Punch' },
];

export type SongCategory = 'All' | 'Lo-Fi' | 'Hype' | 'Cinema' | 'Pop' | 'Acoustic' | 'Ambient';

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
  { id: 'none', title: 'Original Audio Only', genre: 'None', cat: 'Ambient', bpm: 0, duration: '0:00', tag: 'Mute Song' },
];

export const MUSIC_GENRES: string[] = SONG_LIBRARY.map(s => s.genre);

export type StickerTab = 'emojis' | 'stickers' | 'gif';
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
  variant: 'cta' | 'badge' | 'neon' | 'comic' | 'emoji' | 'gif';
  loopMotion?: 'pulse' | 'bounce' | 'float' | 'flash' | 'swing';
  bgHex: string;
  accentHex: string;
}

export const STICKER_PACK: StudioStickerPreset[] = [
  // Styled CTA Graphic Badges (6)
  { id: 'subscribe', emoji: '▶', label: 'SUBSCRIBE', badgeText: '▶ SUBSCRIBE', category: 'CTA', variant: 'cta', bgHex: '#dc2626', accentHex: '#ffffff' },
  { id: 'follow', emoji: '+', label: 'FOLLOW +', badgeText: '+ FOLLOW ME', category: 'CTA', variant: 'cta', bgHex: '#4f46e5', accentHex: '#f8fafc' },
  { id: 'save_post', emoji: '★', label: 'SAVE THIS', badgeText: '★ SAVE THIS', category: 'CTA', variant: 'neon', bgHex: '#0f172a', accentHex: '#38bdf8' },
  { id: 'link_bio', emoji: '↗', label: 'LINK IN BIO', badgeText: '↗ LINK IN BIO', category: 'CTA', variant: 'cta', bgHex: '#0f172a', accentHex: '#22d3ee' },
  { id: 'part2', emoji: '»', label: 'PART 2', badgeText: 'PART 2 »', category: 'CTA', variant: 'cta', bgHex: '#db2777', accentHex: '#ffffff' },
  { id: 'tap_like', emoji: '♥', label: 'LIKE & SAVE', badgeText: '♥ LIKE & SAVE', category: 'CTA', variant: 'neon', bgHex: '#9f1239', accentHex: '#fecdd3' },

  // Creator & Social Callouts (8)
  { id: 'fire', emoji: '🔥', label: 'TRENDING', badgeText: '🔥 TRENDING', category: 'Social', variant: 'badge', bgHex: '#7c2d12', accentHex: '#fb923c' },
  { id: 'live_dot', emoji: '●', label: 'LIVE NOW', badgeText: '● LIVE', category: 'Social', variant: 'cta', bgHex: '#dc2626', accentHex: '#ffffff' },
  { id: 'uhd_4k', emoji: '◈', label: '4K 60FPS', badgeText: '4K · 60FPS', category: 'Social', variant: 'neon', bgHex: '#141720', accentHex: '#93c5fd' },
  { id: 'verified', emoji: '✓', label: 'PRO PICK', badgeText: '✓ PRO PICK', category: 'Social', variant: 'badge', bgHex: '#064e3b', accentHex: '#34d399' },
  { id: 'new_drop', emoji: '✦', label: 'NEW DROP', badgeText: '✦ NEW DROP', category: 'Social', variant: 'neon', bgHex: '#1e1b4b', accentHex: '#a5b4fc' },
  { id: 'pov_tag', emoji: '◎', label: 'POV:', badgeText: 'POV : :', category: 'Social', variant: 'badge', bgHex: '#18181b', accentHex: '#f4f4f5' },
  { id: 'grwm_tag', emoji: '✨', label: 'GRWM', badgeText: '✦ GRWM', category: 'Social', variant: 'badge', bgHex: '#3b0764', accentHex: '#f0abfc' },
  { id: 'top_tips', emoji: '3', label: 'TOP 3 TIPS', badgeText: 'TOP 3 TIPS', category: 'Social', variant: 'badge', bgHex: '#1e293b', accentHex: '#e2e8f0' },

  // Comic & Dynamic Pop FX (8)
  { id: 'bolt', emoji: '⚡', label: 'WOW!', badgeText: '⚡ WOW!', category: 'Comic FX', variant: 'comic', bgHex: '#facc15', accentHex: '#0f172a' },
  { id: 'boom', emoji: '💥', label: 'BOOM!', badgeText: '💥 BOOM!!', category: 'Comic FX', variant: 'comic', bgHex: '#ea580c', accentHex: '#ffffff' },
  { id: 'omg', emoji: '‼', label: 'OMG !!', badgeText: 'OMG !!', category: 'Comic FX', variant: 'comic', bgHex: '#db2777', accentHex: '#ffffff' },
  { id: 'mindblown', emoji: '★', label: 'GENIUS', badgeText: '★ GENIUS', category: 'Comic FX', variant: 'comic', bgHex: '#0891b2', accentHex: '#ffffff' },
  { id: 'hundred', emoji: '100', label: '100% FACT', badgeText: '100% REAL', category: 'Comic FX', variant: 'comic', bgHex: '#059669', accentHex: '#ffffff' },
  { id: 'alert', emoji: '!', label: 'WAIT FOR IT', badgeText: '! WAIT FOR IT', category: 'Comic FX', variant: 'comic', bgHex: '#b91c1c', accentHex: '#fef08a' },
  { id: 'no_cap', emoji: '🧢', label: 'NO CAP', badgeText: 'NO CAP', category: 'Comic FX', variant: 'comic', bgHex: '#1d4ed8', accentHex: '#ffffff' },
  { id: 'rating_10', emoji: '★', label: '10 / 10', badgeText: '★ 10 / 10', category: 'Comic FX', variant: 'comic', bgHex: '#713f12', accentHex: '#fef08a' },

  // Pro Camera Viewfinder & Studio HUD (8)
  { id: 'rec_cam', emoji: '◉', label: '[ ● REC ]', badgeText: '[ ● REC ]', category: 'Studio', variant: 'neon', bgHex: '#090b10', accentHex: '#ef4444' },
  { id: 'bts_tag', emoji: '▣', label: 'BTS CUT', badgeText: '▣ BTS CUT', category: 'Studio', variant: 'badge', bgHex: '#1c202b', accentHex: '#5b8def' },
  { id: 'sound_on', emoji: '♪', label: 'SOUND ON', badgeText: '♪ SOUND ON', category: 'Studio', variant: 'neon', bgHex: '#141720', accentHex: '#60a5fa' },
  { id: 'iso_tag', emoji: '⌖', label: 'ISO 400 f/1.8', badgeText: 'ISO 400 · f/1.8', category: 'Studio', variant: 'badge', bgHex: '#0d0f14', accentHex: '#c4c9d4' },
  { id: 'slowmo', emoji: '◔', label: 'CINEMA 24P', badgeText: '24P CINEMA', category: 'Studio', variant: 'badge', bgHex: '#0d0f14', accentHex: '#a78bfa' },
  { id: 'bonus', emoji: '✦', label: 'PRO TIP', badgeText: '✦ PRO TIP', category: 'Studio', variant: 'neon', bgHex: '#064e3b', accentHex: '#6ee7b7' },
  { id: 'before_tag', emoji: '◀', label: 'BEFORE', badgeText: 'BEFORE | AFTER', category: 'Studio', variant: 'badge', bgHex: '#141720', accentHex: '#f3f4f6' },
  { id: 'unbox_tag', emoji: '📦', label: 'UNBOXING', badgeText: 'UNBOXING', category: 'Studio', variant: 'badge', bgHex: '#1c202b', accentHex: '#d4a373' },

  // Aesthetic & Lifestyle Badges (6)
  { id: 'daily_vlog', emoji: '☕', label: 'DAILY VLOG', badgeText: '☕ DAILY VLOG', category: 'Aesthetic', variant: 'badge', bgHex: '#27201a', accentHex: '#fde68a' },
  { id: 'golden_hour', emoji: '🌅', label: 'GOLDEN HOUR', badgeText: '✦ GOLDEN HOUR', category: 'Aesthetic', variant: 'neon', bgHex: '#451a03', accentHex: '#fbbf24' },
  { id: 'main_char', emoji: '✨', label: 'MAIN CHAR', badgeText: 'MAIN CHARACTER', category: 'Aesthetic', variant: 'badge', bgHex: '#3b0764', accentHex: '#f5d0fe' },
  { id: 'core_mem', emoji: '🎞️', label: 'CORE MEMORY', badgeText: '🎞️ CORE MEMORY', category: 'Aesthetic', variant: 'badge', bgHex: '#1e293b', accentHex: '#cbd5e1' },
  { id: 'ootd_check', emoji: '👗', label: 'OOTD CHECK', badgeText: 'OOTD CHECK ✓', category: 'Aesthetic', variant: 'neon', bgHex: '#500724', accentHex: '#f9a8d4' },
  { id: 'unfiltered', emoji: '📷', label: 'UNFILTERED', badgeText: 'RAW · UNFILTERED', category: 'Aesthetic', variant: 'badge', bgHex: '#0f172a', accentHex: '#e2e8f0' },

  // Chapters, Frames & Goal Stickers (6)
  { id: 'chapter_01', emoji: '01', label: 'CHAPTER 01', badgeText: 'CHAPTER 01', category: 'Shapes', variant: 'neon', bgHex: '#020617', accentHex: '#38bdf8' },
  { id: 'finale_tag', emoji: '✦', label: 'FINALE', badgeText: '✦ THE FINALE', category: 'Shapes', variant: 'cta', bgHex: '#1e1b4b', accentHex: '#c7d2fe' },
  { id: 'goal_100k', emoji: '🏆', label: '100K GOAL', badgeText: '🏆 100K GOAL', category: 'Shapes', variant: 'comic', bgHex: '#f59e0b', accentHex: '#020617' },
  { id: 'mic_drop', emoji: '🎤', label: 'MIC DROP', badgeText: '🎤 MIC DROP', category: 'Comic FX', variant: 'comic', bgHex: '#7c3aed', accentHex: '#ffffff' },
  { id: 'plot_twist', emoji: '🌀', label: 'PLOT TWIST', badgeText: '🌀 PLOT TWIST!', category: 'Comic FX', variant: 'comic', bgHex: '#be123c', accentHex: '#fef08a' },
  { id: 'share_reel', emoji: '➤', label: 'SHARE REEL', badgeText: '➤ SHARE THIS', category: 'CTA', variant: 'cta', bgHex: '#0284c7', accentHex: '#ffffff' },

  // Expressive & Creator Emojis (36)
  { id: 'em_fire', emoji: '🔥', label: '🔥', badgeText: '🔥', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_spark', emoji: '✨', label: '✨', badgeText: '✨', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_eyes', emoji: '👀', label: '👀', badgeText: '👀', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_100', emoji: '💯', label: '💯', badgeText: '💯', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_boom', emoji: '💥', label: '💥', badgeText: '💥', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_zap', emoji: '⚡', label: '⚡', badgeText: '⚡', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_heart_eyes', emoji: '😍', label: '😍', badgeText: '😍', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_star_eyes', emoji: '🤩', label: '🤩', badgeText: '🤩', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_mind', emoji: '🤯', label: '🤯', badgeText: '🤯', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_laugh', emoji: '😂', label: '😂', badgeText: '😂', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_cool', emoji: '😎', label: '😎', badgeText: '😎', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_party', emoji: '🥳', label: '🥳', badgeText: '🥳', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_clap', emoji: '👏', label: '👏', badgeText: '👏', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_hands', emoji: '🙌', label: '🙌', badgeText: '🙌', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_white_heart', emoji: '🤍', label: '🤍', badgeText: '🤍', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_red_heart', emoji: '❤️', label: '❤️', badgeText: '❤️', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_crown', emoji: '👑', label: '👑', badgeText: '👑', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_gem', emoji: '💎', label: '💎', badgeText: '💎', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_rocket', emoji: '🚀', label: '🚀', badgeText: '🚀', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_trophy', emoji: '🏆', label: '🏆', badgeText: '🏆', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_clapper', emoji: '🎬', label: '🎬', badgeText: '🎬', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_cam', emoji: '📸', label: '📸', badgeText: '📸', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_mic', emoji: '🎙️', label: '🎙️', badgeText: '🎙️', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_music', emoji: '🎧', label: '🎧', badgeText: '🎧', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_point_down', emoji: '👇', label: '👇', badgeText: '👇', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_point_up', emoji: '👆', label: '👆', badgeText: '👆', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_point_right', emoji: '👉', label: '👉', badgeText: '👉', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_pin', emoji: '📌', label: '📌', badgeText: '📌', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_loc', emoji: '📍', label: '📍', badgeText: '📍', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_check', emoji: '✅', label: '✅', badgeText: '✅', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_coffee', emoji: '☕', label: '☕', badgeText: '☕', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_pasta', emoji: '🍝', label: '🍝', badgeText: '🍝', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_toast', emoji: '🥂', label: '🥂', badgeText: '🥂', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_plane', emoji: '✈️', label: '✈️', badgeText: '✈️', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_palm', emoji: '🌴', label: '🌴', badgeText: '🌴', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },
  { id: 'em_flex', emoji: '💪', label: '💪', badgeText: '💪', category: 'Emojis', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff' },

  // Animated Loop Motion GIFs (16)
  { id: 'gif_live_pulse', emoji: '🔴', label: 'LIVE PULSE', badgeText: 'LIVE · ON AIR', category: 'GIF', subGroup: 'Motion Loops', variant: 'gif', loopMotion: 'pulse', bgHex: '#7f1d1d', accentHex: '#fca5a5' },
  { id: 'gif_sparkle', emoji: '✨', label: 'SPARKLE FX', badgeText: 'SPARKLE LOOP', category: 'GIF', subGroup: 'Motion Loops', variant: 'gif', loopMotion: 'flash', bgHex: '#1e1b4b', accentHex: '#93c5fd' },
  { id: 'gif_fire_loop', emoji: '🔥', label: 'FIRE BOOST', badgeText: 'TRENDING', category: 'GIF', subGroup: 'Reactions', variant: 'gif', loopMotion: 'bounce', bgHex: '#7c2d12', accentHex: '#fdba74' },
  { id: 'gif_heart_pop', emoji: '💖', label: 'HEART POP', badgeText: 'LOVE IT', category: 'GIF', subGroup: 'Reactions', variant: 'gif', loopMotion: 'pulse', bgHex: '#831843', accentHex: '#f9a8d4' },
  { id: 'gif_clapper', emoji: '🎬', label: 'ACTION TAKE', badgeText: 'ACTION', category: 'GIF', subGroup: 'Creator HUD', variant: 'gif', loopMotion: 'swing', bgHex: '#141720', accentHex: '#e2e8f0' },
  { id: 'gif_swipe_up', emoji: '⬆️', label: 'SWIPE UP', badgeText: 'SWIPE UP', category: 'GIF', subGroup: 'CTAs', variant: 'gif', loopMotion: 'float', bgHex: '#1e3a8a', accentHex: '#93c5fd' },
  { id: 'gif_neon_bolt', emoji: '⚡', label: 'ENERGY FLASH', badgeText: 'HIGH ENERGY', category: 'GIF', subGroup: 'Motion Loops', variant: 'gif', loopMotion: 'flash', bgHex: '#713f12', accentHex: '#fde047' },
  { id: 'gif_confetti', emoji: '🎉', label: 'CELEBRATE', badgeText: 'PARTY FX', category: 'GIF', subGroup: 'Reactions', variant: 'gif', loopMotion: 'bounce', bgHex: '#064e3b', accentHex: '#6ee7b7' },
  { id: 'gif_bell_ring', emoji: '🔔', label: 'NOTIFY BELL', badgeText: 'SUBSCRIBE', category: 'GIF', subGroup: 'CTAs', variant: 'gif', loopMotion: 'swing', bgHex: '#991b1b', accentHex: '#fef08a' },
  { id: 'gif_eyes_blink', emoji: '👀', label: 'WATCH CLOSE', badgeText: 'LOOK HERE', category: 'GIF', subGroup: 'Reactions', variant: 'gif', loopMotion: 'bounce', bgHex: '#1c202b', accentHex: '#f8fafc' },
  { id: 'gif_rec_blink', emoji: '⭕', label: 'REC [BLINK]', badgeText: 'REC · 4K', category: 'GIF', subGroup: 'Creator HUD', variant: 'gif', loopMotion: 'flash', bgHex: '#090b10', accentHex: '#ef4444' },
  { id: 'gif_rocket', emoji: '🚀', label: 'LAUNCH FLY', badgeText: 'VIRAL BOOST', category: 'GIF', subGroup: 'Motion Loops', variant: 'gif', loopMotion: 'float', bgHex: '#172554', accentHex: '#38bdf8' },
  { id: 'gif_hundred', emoji: '💯', label: '100 BOUNCE', badgeText: '100% REAL', category: 'GIF', subGroup: 'Reactions', variant: 'gif', loopMotion: 'pulse', bgHex: '#065f46', accentHex: '#a7f3d0' },
  { id: 'gif_dm_bounce', emoji: '💬', label: 'DM / COMMENT', badgeText: 'COMMENT NOW', category: 'GIF', subGroup: 'CTAs', variant: 'gif', loopMotion: 'float', bgHex: '#312e81', accentHex: '#c7d2fe' },
  { id: 'gif_music_vibe', emoji: '🎵', label: 'BEAT WAVE', badgeText: 'AUDIO VIBE', category: 'GIF', subGroup: 'Creator HUD', variant: 'gif', loopMotion: 'swing', bgHex: '#134e4a', accentHex: '#5eead4' },
  { id: 'gif_arrow_tap', emoji: '👇', label: 'TAP LINK', badgeText: 'CLICK BELOW', category: 'GIF', subGroup: 'CTAs', variant: 'gif', loopMotion: 'bounce', bgHex: '#1e293b', accentHex: '#60a5fa' },
  { id: 'gif_glitch_cam', emoji: '📺', label: 'GLITCH CAM', badgeText: 'GLITCH FX', category: 'GIF', subGroup: 'Aesthetic FX', variant: 'gif', loopMotion: 'flash', bgHex: '#164e63', accentHex: '#22d3ee' },
  { id: 'gif_beat_bars', emoji: '📶', label: 'BEAT EQ', badgeText: 'BEAT SYNC', category: 'GIF', subGroup: 'Aesthetic FX', variant: 'gif', loopMotion: 'bounce', bgHex: '#312e81', accentHex: '#a5b4fc' },
  { id: 'gif_halo_spin', emoji: '💫', label: 'HALO AURA', badgeText: 'GLOW AURA', category: 'GIF', subGroup: 'Aesthetic FX', variant: 'gif', loopMotion: 'swing', bgHex: '#4a044e', accentHex: '#f0abfc' },
  { id: 'gif_countdown', emoji: '⏱️', label: '3-2-1 DROP', badgeText: '3 · 2 · 1 GO', category: 'GIF', subGroup: 'Motion Loops', variant: 'gif', loopMotion: 'pulse', bgHex: '#7f1d1d', accentHex: '#fde047' },
  { id: 'gif_star_burst', emoji: '🌟', label: 'STAR BURST', badgeText: 'STARLIGHT', category: 'GIF', subGroup: 'Aesthetic FX', variant: 'gif', loopMotion: 'flash', bgHex: '#713f12', accentHex: '#fef08a' },
  { id: 'gif_verified', emoji: '💠', label: 'PRO BADGE', badgeText: 'VERIFIED PRO', category: 'GIF', subGroup: 'Creator HUD', variant: 'gif', loopMotion: 'pulse', bgHex: '#0c4a6e', accentHex: '#7dd3fc' },
  { id: 'gif_swipe_next', emoji: '👉', label: 'SWIPE NEXT', badgeText: 'NEXT PART →', category: 'GIF', subGroup: 'CTAs', variant: 'gif', loopMotion: 'float', bgHex: '#4c1d95', accentHex: '#ddd6fe' },
  { id: 'gif_clap_hype', emoji: '👏', label: 'APPLAUSE', badgeText: 'BRAVO !!', category: 'GIF', subGroup: 'Reactions', variant: 'gif', loopMotion: 'bounce', bgHex: '#065f46', accentHex: '#6ee7b7' },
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
  { id: 'bold_sans', label: 'Bold Sans' },
  { id: 'serif_classic', label: 'Serif' },
  { id: 'neon_tech', label: 'Tech' },
  { id: 'handwritten', label: 'Script' },
  { id: 'mono_code', label: 'Mono' },
];

export const OVERLAY_SIZE_OPTIONS: Array<{ id: string; size: number; label: string }> = [
  { id: 'sm', size: 12, label: 'S' },
  { id: 'md', size: 15, label: 'M' },
  { id: 'lg', size: 19, label: 'L' },
  { id: 'xl', size: 23, label: 'XL' },
];

export const OVERLAY_BG_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'pill_dark', label: 'Pill Dark' },
  { id: 'glass', label: 'Frosted' },
  { id: 'solid_neon', label: 'Solid Color' },
  { id: 'neon_glow', label: 'Neon Glow' },
  { id: 'comic_pop', label: 'Comic Pop' },
  { id: 'gold_luxury', label: 'Gold Luxe' },
  { id: 'none', label: 'Outline' },
];

export const OVERLAY_COLOR_SWATCHES: string[] = [
  '#ffffff',
  '#facc15',
  '#22d3ee',
  '#f472b6',
  '#34d399',
  '#fb7185',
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
