import type {
  AspectRatioOption,
  BitrateTier,
  CompositionBlueprint,
  ContentCategory,
  ExportFps,
  PlatformKey,
  ResolutionTier,
  TargetPlatform,
  VideoCodec,
} from '../types/cutclip';
import type { LottiePresetId } from './lottieAnimations';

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

export type CaptionStyleCategory = 'All' | 'Dynamic' | 'Karaoke' | 'Minimal' | 'Social' | 'Editorial';

export const CAPTION_STYLE_CATEGORIES: CaptionStyleCategory[] = [
  'All',
  'Dynamic',
  'Karaoke',
  'Minimal',
  'Social',
  'Editorial',
];

export const CAPTION_STYLES: Array<{
  id: string;
  label: string;
  desc: string;
  accent: string;
  category: Exclude<CaptionStyleCategory, 'All'>;
}> = [
  // Dynamic
  { id: 'hormozi_punch', label: 'Punch Bold', desc: 'Bold + Highlight', accent: '#facc15', category: 'Dynamic' },
  { id: 'word_pop', label: 'Word Pop', desc: 'Kinetic Scale', accent: '#fb7185', category: 'Dynamic' },
  { id: 'outline_bold', label: 'Sticker Edge', desc: 'Double Outline', accent: '#ffffff', category: 'Dynamic' },
  { id: 'impact_slash', label: 'Kinetic Slash', desc: 'High Energy', accent: '#f43f5e', category: 'Dynamic' },
  { id: 'comic_bubble', label: 'Comic Pop', desc: '3D Comic Edge', accent: '#facc15', category: 'Dynamic' },
  { id: 'beast_punch', label: 'Creator Heavy', desc: 'Ultra Impact', accent: '#facc15', category: 'Dynamic' },
  { id: 'tiktok_bold', label: 'TikTok Bold', desc: 'Crisp Shadow', accent: '#ffffff', category: 'Dynamic' },
  { id: 'retro_arcade', label: 'Retro Arcade', desc: '3D Pixel Pop', accent: '#38bdf8', category: 'Dynamic' },
  // Karaoke
  { id: 'karaoke_pill', label: 'Karaoke Pill', desc: 'Active Word Pill', accent: '#34d399', category: 'Karaoke' },
  { id: 'box_highlight', label: 'Marker Sweep', desc: 'Color Sweep', accent: '#facc15', category: 'Karaoke' },
  { id: 'glow_karaoke', label: 'Glow Sync', desc: 'Neon Highlight', accent: '#38bdf8', category: 'Karaoke' },
  { id: 'underline_sweep', label: 'Laser Line', desc: 'Underline Sync', accent: '#a855f7', category: 'Karaoke' },
  { id: 'grad_sweep', label: 'Grad Sweep', desc: 'Gradient Active', accent: '#fb7185', category: 'Karaoke' },
  { id: 'dual_tone', label: 'Dual Tone', desc: 'Split Contrast', accent: '#22d3ee', category: 'Karaoke' },
  // Social
  { id: 'high_contrast_fb', label: 'Boxed Social', desc: 'Silent-First', accent: '#fde047', category: 'Social' },
  { id: 'neon_glow', label: 'Cyber Neon', desc: 'Cyber Glow', accent: '#22d3ee', category: 'Social' },
  { id: 'reels_gradient', label: 'Reels Grad', desc: 'Sunset Accent', accent: '#fb7185', category: 'Social' },
  { id: 'tape_callout', label: 'Tape Tag', desc: 'Tilted Strip', accent: '#facc15', category: 'Social' },
  { id: 'podcast_bold', label: 'Podcast Split', desc: 'Clean Contrast', accent: '#38bdf8', category: 'Social' },
  { id: 'youtube_card', label: 'YT Card', desc: 'Red Accent Bar', accent: '#ef4444', category: 'Social' },
  { id: 'news_ticker', label: 'Breaking Bar', desc: 'Live Strip', accent: '#f97316', category: 'Social' },
  // Minimal
  { id: 'aesthetic_minimal', label: 'Minimal', desc: 'Clean Sans', accent: '#f8fafc', category: 'Minimal' },
  { id: 'corporate_clean', label: 'Studio Lower', desc: 'Accent Rule', accent: '#38bdf8', category: 'Minimal' },
  { id: 'glass_sub', label: 'Apple Glass', desc: 'Frosted Pill', accent: '#e2e8f0', category: 'Minimal' },
  { id: 'vlog_clean', label: 'Vlog Sub', desc: 'Soft Shadow', accent: '#fde047', category: 'Minimal' },
  { id: 'minimal_pill', label: 'Soft Pill', desc: 'Muted Badge', accent: '#a5b4fc', category: 'Minimal' },
  { id: 'whisper_soft', label: 'Whisper', desc: 'Airy Light', accent: '#cbd5e1', category: 'Minimal' },
  { id: 'clean_slate', label: 'Slate Bar', desc: 'Subtle Strip', accent: '#94a3b8', category: 'Minimal' },
  // Editorial
  { id: 'cream_serif', label: 'Vogue Serif', desc: 'Soft Italic', accent: '#fde68a', category: 'Editorial' },
  { id: 'cinema_sub', label: 'Cinema 2.35', desc: 'Wide Letter', accent: '#e2e8f0', category: 'Editorial' },
  { id: 'mono_type', label: 'Timecode', desc: 'Mono HUD', accent: '#34d399', category: 'Editorial' },
  { id: 'highlight_box', label: 'Journal Box', desc: 'Warm Paper', accent: '#fef08a', category: 'Editorial' },
];

export type FilterCategory = 'Enhance' | 'Cinema' | 'Portrait' | 'Vibrant' | 'Moody' | 'Retro' | 'B&W';

export const COLOR_FILTERS: Array<{
  id: string;
  label: string;
  desc: string;
  cat: FilterCategory;
  swatch: string;
  tint: string;
}> = [
  // Crystal-Clear, Bright & Clean Enhancement Filters (First by default!)
  { id: 'crystal_clear.cube', label: 'Crystal HD', desc: '+Clarity Crisp', cat: 'Enhance', swatch: '#38bdf8', tint: 'rgba(224, 242, 254, 0.14)' },
  { id: 'bright_fresh.cube', label: 'Bright Fresh', desc: '+Bright Lift', cat: 'Enhance', swatch: '#fde047', tint: 'rgba(255, 255, 240, 0.16)' },
  { id: 'clean_studio.cube', label: 'Clean Daylight', desc: 'Pure Balanced', cat: 'Enhance', swatch: '#f8fafc', tint: 'rgba(255, 255, 255, 0.12)' },
  { id: 'warm_sunlight.cube', label: 'Warm Honey', desc: 'Rich Warmth', cat: 'Enhance', swatch: '#fb923c', tint: 'rgba(251, 191, 36, 0.16)' },
  { id: 'vivo_clarity.cube', label: 'True Pop HD', desc: 'Punch + Sharp', cat: 'Enhance', swatch: '#34d399', tint: 'rgba(167, 243, 208, 0.12)' },
  { id: 'natural_glow.cube', label: 'Luminous Skin', desc: 'Bright Beauty', cat: 'Enhance', swatch: '#fda4af', tint: 'rgba(255, 228, 230, 0.15)' },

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
  // In Animations (16)
  { id: 'none', label: 'None', badge: '○', cat: 'In' },
  { id: 'fade_in', label: 'Fade In', badge: '◐', cat: 'In' },
  { id: 'zoom_pop', label: 'Zoom Pop', badge: '⊕', cat: 'In' },
  { id: 'slide_up', label: 'Slide Up', badge: '↑', cat: 'In' },
  { id: 'slide_down', label: 'Slide Down', badge: '↓', cat: 'In' },
  { id: 'reveal_left', label: 'Reveal Left', badge: '◧', cat: 'In' },
  { id: 'curtain_wipe', label: 'Curtain Open', badge: '◫', cat: 'In' },
  { id: 'elastic_drop', label: 'Elastic Drop', badge: '⇣', cat: 'In' },
  { id: 'whip_zoom', label: 'Whip Zoom', badge: '⚡', cat: 'In' },
  { id: 'blur_zoom_in', label: 'Lens Focus', badge: '◎', cat: 'In' },
  { id: 'swing_in', label: 'Swing In', badge: '↺', cat: 'In' },
  { id: 'mini_zoom', label: 'Mini Zoom', badge: '⊕', cat: 'In' },
  { id: 'split_open', label: 'Split Open', badge: '◫', cat: 'In' },
  { id: 'pop_up', label: 'Pop Up', badge: '↑', cat: 'In' },
  { id: 'rock_in', label: 'Rock In', badge: '∠', cat: 'In' },
  { id: 'blur_drop', label: 'Blur Drop', badge: '↓', cat: 'In' },

  // Out Animations (12)
  { id: 'fade_out', label: 'Fade Out', badge: '◑', cat: 'Out' },
  { id: 'shrink_out', label: 'Shrink Exit', badge: '⊖', cat: 'Out' },
  { id: 'drop_exit', label: 'Drop Exit', badge: '⤵', cat: 'Out' },
  { id: 'slide_away', label: 'Slide Away', badge: '⇢', cat: 'Out' },
  { id: 'zoom_out_exit', label: 'Zoom Out', badge: '⊙', cat: 'Out' },
  { id: 'flash_cut_out', label: 'Flash Exit', badge: '✶', cat: 'Out' },
  { id: 'swipe_down', label: 'Swipe Down', badge: '↓', cat: 'Out' },
  { id: 'fold_out', label: 'Fold Out', badge: '◈', cat: 'Out' },
  { id: 'blur_out', label: 'Blur Out', badge: '◑', cat: 'Out' },
  { id: 'spin_exit', label: 'Spin Exit', badge: '↻', cat: 'Out' },
  { id: 'snap_out', label: 'Snap Out', badge: '⊖', cat: 'Out' },
  { id: 'shutter_out', label: 'Shutter Out', badge: '◫', cat: 'Out' },

  // Combo & Motion Loops (14)
  { id: 'spin_pop', label: 'Spin Pop', badge: '↻', cat: 'Combo' },
  { id: 'bounce', label: 'Bounce In', badge: '◉', cat: 'Combo' },
  { id: 'pendulum', label: 'Pendulum', badge: '⌖', cat: 'Combo' },
  { id: 'rubber_snap', label: 'Rubber Snap', badge: '⧖', cat: 'Combo' },
  { id: 'flip_3d', label: '3D Flip', badge: '◈', cat: 'Combo' },
  { id: 'swing_drop', label: 'Swing Drop', badge: '↺', cat: 'Combo' },
  { id: 'spin_zoom', label: 'Spin Zoom', badge: '🌀', cat: 'Combo' },
  { id: 'turn_3d', label: '3D Card Turn', badge: '▭', cat: 'Combo' },
  { id: 'distort_left', label: 'Distort Left', badge: '←', cat: 'Combo' },
  { id: 'wobble', label: 'Wobble', badge: '≈', cat: 'Combo' },
  { id: 'zoom_spin', label: 'Zoom Spin', badge: '↻', cat: 'Combo' },
  { id: 'flip_drop', label: 'Flip Drop', badge: '↓', cat: 'Combo' },
  { id: 'spring_twist', label: 'Spring Twist', badge: '⟳', cat: 'Combo' },
  { id: 'pendulum_zoom', label: 'Pendulum Zoom', badge: '⊕', cat: 'Combo' },

  // Camera & Cinema Moves (12)
  { id: 'ken_burns', label: 'Ken Burns', badge: '⬚', cat: 'Camera' },
  { id: 'dolly_push', label: 'Dolly Push', badge: '◎', cat: 'Camera' },
  { id: 'dolly_pull', label: 'Dolly Pull', badge: '⊙', cat: 'Camera' },
  { id: 'halo_zoom', label: 'Halo Pull', badge: '✧', cat: 'Camera' },
  { id: 'slide_left', label: 'Whip Left', badge: '←', cat: 'Camera' },
  { id: 'slide_right', label: 'Whip Right', badge: '→', cat: 'Camera' },
  { id: 'horizon_tilt', label: 'Horizon Tilt', badge: '∠', cat: 'Camera' },
  { id: 'barrel_roll', label: 'Barrel Spin', badge: '⟳', cat: 'Camera' },
  { id: 'orbit_drift', label: 'Orbit Drift', badge: '↻', cat: 'Camera' },
  { id: 'handheld', label: 'Handheld', badge: '≋', cat: 'Camera' },
  { id: 'crash_zoom', label: 'Crash Zoom', badge: '⚡', cat: 'Camera' },
  { id: 'cinema_pan', label: 'Cinema Pan', badge: '→', cat: 'Camera' },

  // Creative FX (12)
  { id: 'glitch_in', label: 'Glitch Hit', badge: '⚡', cat: 'FX' },
  { id: 'flash_in', label: 'Strobe Flash', badge: '✶', cat: 'FX' },
  { id: 'shake_hit', label: 'Impact Shake', badge: '≋', cat: 'FX' },
  { id: 'pulse_beat', label: 'Beat Pulse', badge: '♫', cat: 'FX' },
  { id: 'heartbeat', label: 'Heartbeat', badge: '♥', cat: 'FX' },
  { id: 'rgb_jitter', label: 'Vibe Jitter', badge: '≈', cat: 'FX' },
  { id: 'glitch_snap', label: 'Glitch Snap', badge: '❖', cat: 'FX' },
  { id: 'rgb_split', label: 'RGB Split', badge: '❖', cat: 'FX' },
  { id: 'neon_flicker', label: 'Neon Flicker', badge: '✶', cat: 'FX' },
  { id: 'echo_wave', label: 'Echo Wave', badge: '≈', cat: 'FX' },
  { id: 'shockwave', label: 'Shockwave', badge: '◎', cat: 'FX' },
  { id: 'vhs_drop', label: 'VHS Drop', badge: '⚡', cat: 'FX' },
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
  { id: 'fill', label: 'Fill', ratioHint: 'Full' },
  { id: 'fit', label: 'Fit', ratioHint: 'Fit' },
  { id: 'free', label: 'Free', ratioHint: 'Custom' },
  { id: '1:1', label: '1:1', ratioHint: 'Square' },
  { id: '4:5', label: '4:5', ratioHint: 'Feed' },
  { id: '3:4', label: '3:4', ratioHint: 'Portrait' },
  { id: '4:3', label: '4:3', ratioHint: 'Classic' },
  { id: '3:2', label: '3:2', ratioHint: 'Photo' },
  { id: '2:3', label: '2:3', ratioHint: 'Tall' },
  { id: '16:9', label: '16:9', ratioHint: 'Wide' },
  { id: '2.35:1', label: '2.35:1', ratioHint: 'Cinema' },
  { id: '21:9', label: '21:9', ratioHint: 'Ultra' },
];

export const CANVAS_ASPECT_PRESETS: Array<{
  id: string;
  label: string;
  platform: string;
  width: number;
  height: number;
}> = [
  { id: '9:16', label: '9:16', platform: 'Reels / Shorts', width: 2160, height: 3840 },
  { id: '4:5', label: '4:5', platform: 'IG Feed', width: 2160, height: 2700 },
  { id: '3:4', label: '3:4', platform: 'Portrait', width: 2160, height: 2880 },
  { id: '1:1', label: '1:1', platform: 'Square', width: 2160, height: 2160 },
  { id: '4:3', label: '4:3', platform: 'Classic', width: 2880, height: 2160 },
  { id: '3:2', label: '3:2', platform: 'DSLR', width: 3240, height: 2160 },
  { id: '2:3', label: '2:3', platform: 'Tall Photo', width: 2160, height: 3240 },
  { id: '16:9', label: '16:9', platform: 'YouTube', width: 3840, height: 2160 },
  { id: '2.35:1', label: '2.35:1', platform: 'Cinema', width: 3840, height: 1634 },
  { id: '21:9', label: '21:9', platform: 'UltraWide', width: 3840, height: 1646 },
];

export const CANVAS_BG_PRESETS: Array<{
  id: string;
  label: string;
  hex: string;
  gradient?: [string, string];
  blur?: boolean;
  blurAmount?: number;
  category?: 'blur' | 'solid' | 'gradient' | 'aesthetic';
  wallpaperArt?: 'mountains' | 'moon_stars' | 'retro_sun' | 'botanical' | 'bauhaus' | 'clouds' | 'prism' | 'sakura';
  wallpaperOrbs?: Array<{ top: string; left: string; size: number; color: string; opacity: number }>;
}> = [
  // Blur (10 shades)
  { id: 'blur_subtle', label: 'Subtle', hex: '#1e293b', blur: true, blurAmount: 4, category: 'blur' },
  { id: 'blur_light', label: 'Light', hex: '#1e293b', blur: true, blurAmount: 8, category: 'blur' },
  { id: 'blur_soft', label: 'Soft', hex: '#172033', blur: true, blurAmount: 12, category: 'blur' },
  { id: 'blur_portrait', label: 'Portrait', hex: '#172033', blur: true, blurAmount: 16, category: 'blur' },
  { id: 'blur', label: 'Studio', hex: '#141b29', blur: true, blurAmount: 20, category: 'blur' },
  { id: 'blur_bokeh', label: 'Bokeh', hex: '#111827', blur: true, blurAmount: 24, category: 'blur' },
  { id: 'blur_cinematic', label: 'Cinema', hex: '#0f172a', blur: true, blurAmount: 28, category: 'blur' },
  { id: 'blur_heavy', label: 'Heavy', hex: '#0b1120', blur: true, blurAmount: 32, category: 'blur' },
  { id: 'blur_deep', label: 'Deep', hex: '#090d16', blur: true, blurAmount: 36, category: 'blur' },
  { id: 'blur_ultra', label: 'Ultra', hex: '#020617', blur: true, blurAmount: 40, category: 'blur' },

  // Gradient (24)
  { id: 'aurora', label: 'Aurora', hex: '#0f172a', gradient: ['#0ea5e9', '#8b5cf6'], category: 'gradient' },
  { id: 'sunset', label: 'Sunset', hex: '#7c2d12', gradient: ['#f97316', '#ec4899'], category: 'gradient' },
  { id: 'cyber', label: 'Cyber', hex: '#1e1b4b', gradient: ['#22d3ee', '#f43f5e'], category: 'gradient' },
  { id: 'gold', label: 'Gold', hex: '#451a03', gradient: ['#f59e0b', '#78350f'], category: 'gradient' },
  { id: 'ocean', label: 'Ocean', hex: '#0f172a', gradient: ['#0284c7', '#0f172a'], category: 'gradient' },
  { id: 'neon_mint', label: 'Neon Mint', hex: '#064e3b', gradient: ['#10b981', '#06b6d4'], category: 'gradient' },
  { id: 'midnight', label: 'Midnight', hex: '#0f172a', gradient: ['#0f172a', '#312e81'], category: 'gradient' },
  { id: 'solar', label: 'Solar', hex: '#ea580c', gradient: ['#ea580c', '#facc15'], category: 'gradient' },
  { id: 'instagram', label: 'Insta Glow', hex: '#833ab4', gradient: ['#833ab4', '#fd1d1d'], category: 'gradient' },
  { id: 'candy', label: 'Candy', hex: '#ec4899', gradient: ['#f472b6', '#c084fc'], category: 'gradient' },
  { id: 'berry', label: 'Berry', hex: '#881337', gradient: ['#be123c', '#7e22ce'], category: 'gradient' },
  { id: 'twilight', label: 'Twilight', hex: '#1e1b4b', gradient: ['#3b82f6', '#9333ea'], category: 'gradient' },
  { id: 'emerald_grad', label: 'Emerald', hex: '#064e3b', gradient: ['#059669', '#064e3b'], category: 'gradient' },
  { id: 'fire', label: 'Fire', hex: '#991b1b', gradient: ['#ef4444', '#f59e0b'], category: 'gradient' },
  { id: 'ice', label: 'Ice', hex: '#0c4a6e', gradient: ['#38bdf8', '#e0f2fe'], category: 'gradient' },
  { id: 'violet', label: 'Violet', hex: '#4c1d95', gradient: ['#7c3aed', '#2dd4bf'], category: 'gradient' },
  { id: 'rose_gold', label: 'Rose Gold', hex: '#881337', gradient: ['#fda4af', '#fbbf24'], category: 'gradient' },
  { id: 'deep_space', label: 'Deep Space', hex: '#020617', gradient: ['#020617', '#1e293b'], category: 'gradient' },
  { id: 'electric', label: 'Electric', hex: '#1d4ed8', gradient: ['#2563eb', '#06b6d4'], category: 'gradient' },
  { id: 'tropical', label: 'Tropical', hex: '#047857', gradient: ['#34d399', '#fbbf24'], category: 'gradient' },
  { id: 'mango', label: 'Mango', hex: '#ea580c', gradient: ['#fb923c', '#f43f5e'], category: 'gradient' },
  { id: 'lagoon', label: 'Lagoon', hex: '#0e7490', gradient: ['#06b6d4', '#3b82f6'], category: 'gradient' },
  { id: 'plum_dusk', label: 'Plum Dusk', hex: '#3b0764', gradient: ['#6b21a8', '#1e1b4b'], category: 'gradient' },
  { id: 'cyber_lime', label: 'Cyber Lime', hex: '#14532d', gradient: ['#84cc16', '#06b6d4'], category: 'gradient' },

  // Solid (26)
  { id: 'obsidian', label: 'Black', hex: '#07090D', category: 'solid' },
  { id: 'charcoal', label: 'Charcoal', hex: '#18181b', category: 'solid' },
  { id: 'graphite', label: 'Graphite', hex: '#27272a', category: 'solid' },
  { id: 'slate', label: 'Slate', hex: '#0f172a', category: 'solid' },
  { id: 'white', label: 'White', hex: '#fafaf9', category: 'solid' },
  { id: 'snow', label: 'Snow', hex: '#ffffff', category: 'solid' },
  { id: 'cream', label: 'Cream', hex: '#fef3c7', category: 'solid' },
  { id: 'ivory', label: 'Ivory', hex: '#f5f5f4', category: 'solid' },
  { id: 'navy', label: 'Navy', hex: '#0a192f', category: 'solid' },
  { id: 'indigo', label: 'Indigo', hex: '#1e1b4b', category: 'solid' },
  { id: 'cobalt', label: 'Cobalt', hex: '#1d4ed8', category: 'solid' },
  { id: 'royal_blue', label: 'Royal', hex: '#2563eb', category: 'solid' },
  { id: 'sky', label: 'Sky', hex: '#0284c7', category: 'solid' },
  { id: 'cyan', label: 'Cyan', hex: '#06b6d4', category: 'solid' },
  { id: 'teal', label: 'Teal', hex: '#0f766e', category: 'solid' },
  { id: 'emerald', label: 'Forest', hex: '#064e3b', category: 'solid' },
  { id: 'mint', label: 'Mint', hex: '#10b981', category: 'solid' },
  { id: 'lime', label: 'Lime', hex: '#84cc16', category: 'solid' },
  { id: 'yellow', label: 'Yellow', hex: '#eab308', category: 'solid' },
  { id: 'amber', label: 'Amber', hex: '#d97706', category: 'solid' },
  { id: 'orange', label: 'Orange', hex: '#ea580c', category: 'solid' },
  { id: 'coral', label: 'Coral', hex: '#f43f5e', category: 'solid' },
  { id: 'crimson', label: 'Crimson', hex: '#991b1b', category: 'solid' },
  { id: 'wine', label: 'Wine', hex: '#3f1d2b', category: 'solid' },
  { id: 'pink', label: 'Pink', hex: '#ec4899', category: 'solid' },
  { id: 'plum', label: 'Plum', hex: '#581c87', category: 'solid' },

  // Aesthetic Wallpapers (16 rich multi-layered wallpapers)
  {
    id: 'dreamy_sky',
    label: 'Dreamy Sky',
    hex: '#0f172a',
    gradient: ['#1e3a8a', '#312e81'],
    category: 'aesthetic',
    wallpaperArt: 'clouds',
    wallpaperOrbs: [
      { top: '8%', left: '12%', size: 200, color: '#38bdf8', opacity: 0.42 },
      { top: '38%', left: '48%', size: 230, color: '#c084fc', opacity: 0.36 },
      { top: '68%', left: '18%', size: 170, color: '#f472b6', opacity: 0.28 },
    ],
  },
  {
    id: 'sunset_aura',
    label: 'Sunset Aura',
    hex: '#2e1065',
    gradient: ['#4c1d95', '#881337'],
    category: 'aesthetic',
    wallpaperArt: 'retro_sun',
    wallpaperOrbs: [
      { top: '12%', left: '52%', size: 210, color: '#fb923c', opacity: 0.52 },
      { top: '42%', left: '14%', size: 220, color: '#f472b6', opacity: 0.4 },
      { top: '70%', left: '46%', size: 180, color: '#facc15', opacity: 0.28 },
    ],
  },
  {
    id: 'sage_mist',
    label: 'Sage Meadow',
    hex: '#064e3b',
    gradient: ['#065f46', '#022c22'],
    category: 'aesthetic',
    wallpaperArt: 'botanical',
    wallpaperOrbs: [
      { top: '10%', left: '18%', size: 210, color: '#6ee7b7', opacity: 0.36 },
      { top: '44%', left: '52%', size: 190, color: '#fde68a', opacity: 0.3 },
      { top: '72%', left: '22%', size: 180, color: '#34d399', opacity: 0.26 },
    ],
  },
  {
    id: 'lavender_haze',
    label: 'Lavender',
    hex: '#2e1065',
    gradient: ['#4c1d95', '#1e1b4b'],
    category: 'aesthetic',
    wallpaperArt: 'moon_stars',
    wallpaperOrbs: [
      { top: '8%', left: '45%', size: 220, color: '#ddd6fe', opacity: 0.4 },
      { top: '46%', left: '12%', size: 200, color: '#f0abfc', opacity: 0.34 },
      { top: '72%', left: '50%', size: 180, color: '#818cf8', opacity: 0.3 },
    ],
  },
  {
    id: 'peach_bloom',
    label: 'Peach Cloud',
    hex: '#7c2d12',
    gradient: ['#9a3412', '#4c0519'],
    category: 'aesthetic',
    wallpaperArt: 'clouds',
    wallpaperOrbs: [
      { top: '10%', left: '16%', size: 210, color: '#fed7aa', opacity: 0.44 },
      { top: '45%', left: '50%', size: 220, color: '#fda4af', opacity: 0.38 },
      { top: '74%', left: '20%', size: 170, color: '#fbbf24', opacity: 0.28 },
    ],
  },
  {
    id: 'tokyo_neon',
    label: 'Tokyo Neon',
    hex: '#090d16',
    gradient: ['#0f172a', '#1e1b4b'],
    category: 'aesthetic',
    wallpaperArt: 'prism',
    wallpaperOrbs: [
      { top: '12%', left: '8%', size: 190, color: '#22d3ee', opacity: 0.48 },
      { top: '42%', left: '52%', size: 210, color: '#ec4899', opacity: 0.46 },
      { top: '74%', left: '24%', size: 180, color: '#a855f7', opacity: 0.34 },
    ],
  },
  {
    id: 'golden_hour',
    label: 'Golden Hour',
    hex: '#451a03',
    gradient: ['#78350f', '#292524'],
    category: 'aesthetic',
    wallpaperArt: 'mountains',
    wallpaperOrbs: [
      { top: '14%', left: '34%', size: 230, color: '#fbbf24', opacity: 0.45 },
      { top: '54%', left: '12%', size: 180, color: '#fb7185', opacity: 0.32 },
      { top: '70%', left: '52%', size: 170, color: '#f97316', opacity: 0.3 },
    ],
  },
  {
    id: 'arctic_glow',
    label: 'Arctic Glow',
    hex: '#082f49',
    gradient: ['#0c4a6e', '#020617'],
    category: 'aesthetic',
    wallpaperArt: 'mountains',
    wallpaperOrbs: [
      { top: '10%', left: '40%', size: 220, color: '#67e8f9', opacity: 0.4 },
      { top: '48%', left: '14%', size: 200, color: '#818cf8', opacity: 0.36 },
      { top: '74%', left: '48%', size: 180, color: '#34d399', opacity: 0.28 },
    ],
  },
  {
    id: 'rose_quartz',
    label: 'Rose Quartz',
    hex: '#500724',
    gradient: ['#831843', '#31102f'],
    category: 'aesthetic',
    wallpaperArt: 'sakura',
    wallpaperOrbs: [
      { top: '12%', left: '20%', size: 200, color: '#fbcfe8', opacity: 0.4 },
      { top: '48%', left: '52%', size: 210, color: '#fda4af', opacity: 0.38 },
      { top: '74%', left: '18%', size: 170, color: '#f472b6', opacity: 0.3 },
    ],
  },
  {
    id: 'matcha',
    label: 'Matcha Cream',
    hex: '#1a2e05',
    gradient: ['#365314', '#14532d'],
    category: 'aesthetic',
    wallpaperArt: 'botanical',
    wallpaperOrbs: [
      { top: '12%', left: '42%', size: 210, color: '#bef264', opacity: 0.38 },
      { top: '52%', left: '10%', size: 190, color: '#fef08a', opacity: 0.3 },
      { top: '74%', left: '48%', size: 170, color: '#86efac', opacity: 0.26 },
    ],
  },
  {
    id: 'cotton_candy',
    label: 'Cotton Candy',
    hex: '#3b0764',
    gradient: ['#581c87', '#1e3a8a'],
    category: 'aesthetic',
    wallpaperArt: 'clouds',
    wallpaperOrbs: [
      { top: '12%', left: '14%', size: 210, color: '#f9a8d4', opacity: 0.46 },
      { top: '46%', left: '48%', size: 220, color: '#7dd3fc', opacity: 0.44 },
      { top: '74%', left: '20%', size: 180, color: '#fde047', opacity: 0.26 },
    ],
  },
  {
    id: 'mocha',
    label: 'Mocha Latte',
    hex: '#292524',
    gradient: ['#44403c', '#1c1917'],
    category: 'aesthetic',
    wallpaperArt: 'bauhaus',
    wallpaperOrbs: [
      { top: '14%', left: '18%', size: 210, color: '#d6d3d1', opacity: 0.28 },
      { top: '48%', left: '48%', size: 200, color: '#f59e0b', opacity: 0.25 },
      { top: '72%', left: '16%', size: 180, color: '#a8a29e', opacity: 0.22 },
    ],
  },
  {
    id: 'northern_lights',
    label: 'Aurora Sky',
    hex: '#020617',
    gradient: ['#042f2e', '#0f172a'],
    category: 'aesthetic',
    wallpaperArt: 'moon_stars',
    wallpaperOrbs: [
      { top: '10%', left: '12%', size: 220, color: '#2dd4bf', opacity: 0.42 },
      { top: '38%', left: '46%', size: 230, color: '#a855f7', opacity: 0.36 },
      { top: '68%', left: '18%', size: 190, color: '#38bdf8', opacity: 0.32 },
    ],
  },
  {
    id: 'cherry_blossom',
    label: 'Sakura',
    hex: '#4c0519',
    gradient: ['#881337', '#4a044e'],
    category: 'aesthetic',
    wallpaperArt: 'sakura',
    wallpaperOrbs: [
      { top: '10%', left: '28%', size: 220, color: '#fbcfe8', opacity: 0.44 },
      { top: '46%', left: '54%', size: 200, color: '#f472b6', opacity: 0.38 },
      { top: '72%', left: '14%', size: 190, color: '#e879f9', opacity: 0.3 },
    ],
  },
  {
    id: 'cosmic_dusk',
    label: 'Cosmic Dusk',
    hex: '#090d16',
    gradient: ['#1e1b4b', '#090d16'],
    category: 'aesthetic',
    wallpaperArt: 'moon_stars',
    wallpaperOrbs: [
      { top: '12%', left: '48%', size: 210, color: '#6366f1', opacity: 0.44 },
      { top: '48%', left: '12%', size: 200, color: '#ec4899', opacity: 0.36 },
      { top: '74%', left: '42%', size: 180, color: '#22d3ee', opacity: 0.32 },
    ],
  },
  {
    id: 'pastel_prism',
    label: 'Pastel Prism',
    hex: '#312e81',
    gradient: ['#4338ca', '#7e22ce'],
    category: 'aesthetic',
    wallpaperArt: 'bauhaus',
    wallpaperOrbs: [
      { top: '10%', left: '14%', size: 210, color: '#a5f3fc', opacity: 0.42 },
      { top: '44%', left: '48%', size: 220, color: '#fde68a', opacity: 0.36 },
      { top: '72%', left: '18%', size: 190, color: '#fbcfe8', opacity: 0.36 },
    ],
  },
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
  { id: 'hexagon', label: 'Hexagon', icon: '⬡' },
  { id: 'triangle', label: 'Triangle', icon: '△' },
  { id: 'pentagon', label: 'Pentagon', icon: '⬠' },
  { id: 'cross', label: 'Cross', icon: '✚' },
  { id: 'pill', label: 'Pill', icon: '▭' },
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

export const CANVAS_PATTERN_OPTIONS: Array<{
  id: string;
  label: string;
  category?: 'none' | 'pattern' | 'texture';
  baseHex?: string;
}> = [
  { id: 'none', label: 'Clean', category: 'none', baseHex: '#07090D' },
  // Patterns (20)
  { id: 'grid', label: 'Studio Grid', category: 'pattern', baseHex: '#1e3a8a' },
  { id: 'dots', label: 'Halftone', category: 'pattern', baseHex: '#064e3b' },
  { id: 'stripes', label: 'Diagonal', category: 'pattern', baseHex: '#9f1239' },
  { id: 'vignette_glow', label: 'Ambient Glow', category: 'pattern', baseHex: '#2e1065' },
  { id: 'checker', label: 'Checker', category: 'pattern', baseHex: '#f3e8ff' },
  { id: 'crosshatch', label: 'Crosshatch', category: 'pattern', baseHex: '#0f766e' },
  { id: 'chevron', label: 'Chevron', category: 'pattern', baseHex: '#1e1b4b' },
  { id: 'polka', label: 'Polka Dots', category: 'pattern', baseHex: '#831843' },
  { id: 'scanlines', label: 'Scanlines', category: 'pattern', baseHex: '#022c22' },
  { id: 'mirrors', label: 'Mirrors', category: 'pattern', baseHex: '#0c4a6e' },
  { id: 'terrazzo', label: 'Terrazzo', category: 'pattern', baseHex: '#fef3c7' },
  { id: 'waves', label: 'Waves', category: 'pattern', baseHex: '#0284c7' },
  { id: 'diamonds', label: 'Diamonds', category: 'pattern', baseHex: '#4c1d95' },
  { id: 'stars', label: 'Starfield', category: 'pattern', baseHex: '#090d16' },
  { id: 'confetti', label: 'Confetti', category: 'pattern', baseHex: '#fdf2f8' },
  { id: 'hexagons', label: 'Honeycomb', category: 'pattern', baseHex: '#78350f' },
  { id: 'triangles', label: 'Prism', category: 'pattern', baseHex: '#1e293b' },
  { id: 'zigzag', label: 'Zigzag', category: 'pattern', baseHex: '#ea580c' },
  { id: 'circuit', label: 'Circuit', category: 'pattern', baseHex: '#042f2e' },
  { id: 'hearts', label: 'Hearts', category: 'pattern', baseHex: '#500724' },
  // Textures (16)
  { id: 'grain', label: 'Film Grain', category: 'texture', baseHex: '#18181b' },
  { id: 'paper', label: 'Paper', category: 'texture', baseHex: '#f5f0e6' },
  { id: 'concrete', label: 'Concrete', category: 'texture', baseHex: '#475569' },
  { id: 'canvas', label: 'Canvas', category: 'texture', baseHex: '#e7dfd3' },
  { id: 'noise', label: 'Vintage Noise', category: 'texture', baseHex: '#1e1b4b' },
  { id: 'linen', label: 'Linen', category: 'texture', baseHex: '#cbd5e1' },
  { id: 'marble', label: 'Marble', category: 'texture', baseHex: '#f8fafc' },
  { id: 'brushed', label: 'Brushed', category: 'texture', baseHex: '#334155' },
  { id: 'wood', label: 'Wood', category: 'texture', baseHex: '#451a03' },
  { id: 'frosted', label: 'Frosted', category: 'texture', baseHex: '#0f172a' },
  { id: 'terracotta_clay', label: 'Clay', category: 'texture', baseHex: '#9a3412' },
  { id: 'denim', label: 'Denim', category: 'texture', baseHex: '#1e3a8a' },
  { id: 'gold_foil', label: 'Gold Foil', category: 'texture', baseHex: '#713f12' },
  { id: 'holographic', label: 'Holo', category: 'texture', baseHex: '#312e81' },
  { id: 'sandstone', label: 'Sandstone', category: 'texture', baseHex: '#d6b48a' },
  { id: 'leather', label: 'Leather', category: 'texture', baseHex: '#271c19' },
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
  { id: 'golden_flare', label: 'Gold Flare', tint: 'rgba(245, 158, 11, 0.22)', badge: '🔆', desc: 'Anamorphic', category: 'Light', accent: '#f59e0b' },
  { id: 'dream_mist', label: 'Dream Mist', tint: 'rgba(224, 231, 255, 0.18)', badge: '🌫️', desc: 'Cine Bloom', category: 'Light', accent: '#c7d2fe' },
  { id: 'vhs_98', label: 'VHS 1998', tint: 'rgba(168, 85, 247, 0.16)', badge: '📼', desc: 'Tape Scan', category: 'Retro', accent: '#c084fc' },
  { id: 'cinema_grain', label: '35mm Film', tint: 'rgba(148, 163, 184, 0.14)', badge: '🎞️', desc: 'Analog Matte', category: 'Retro', accent: '#cbd5e1' },
  { id: 'super8_frame', label: 'Super 8', tint: 'rgba(217, 119, 6, 0.15)', badge: '📽️', desc: 'Reel Border', category: 'Retro', accent: '#f59e0b' },
  { id: 'sepia_dust', label: 'Amber Dust', tint: 'rgba(180, 83, 9, 0.20)', badge: '🏜️', desc: 'Archival', category: 'Retro', accent: '#d97706' },
  { id: 'polaroid_fade', label: 'Instant Fade', tint: 'rgba(254, 243, 199, 0.16)', badge: '📷', desc: 'Matte Print', category: 'Retro', accent: '#fcd34d' },
  { id: 'camcorder_90s', label: '90s Cam', tint: 'rgba(56, 189, 248, 0.14)', badge: '📹', desc: 'DV Tape', category: 'Retro', accent: '#7dd3fc' },
  { id: 'glitch', label: 'Cyber RGB', tint: 'rgba(34, 211, 238, 0.16)', badge: '⚡', desc: 'Signal Split', category: 'Motion', accent: '#22d3ee' },
  { id: 'prism_split', label: 'Prism Split', tint: 'rgba(232, 121, 249, 0.18)', badge: '💎', desc: 'Chromatic', category: 'Motion', accent: '#e879f9' },
  { id: 'velocity_blur', label: 'Speed Blur', tint: 'rgba(56, 189, 248, 0.15)', badge: '💨', desc: 'Radial Streak', category: 'Motion', accent: '#38bdf8' },
  { id: 'zoom_pulse', label: 'Beat Zoom', tint: 'rgba(99, 102, 241, 0.16)', badge: '🎯', desc: 'Punch Beat', category: 'Motion', accent: '#818cf8' },
  { id: 'cam_shake', label: 'Cam Shake', tint: 'rgba(244, 63, 94, 0.12)', badge: '📳', desc: 'Impact Jolt', category: 'Motion', accent: '#fb7185' },
  { id: 'neon_edge', label: 'Neon Pop', tint: 'rgba(236, 72, 153, 0.16)', badge: '✨', desc: 'Cyber Glow', category: 'Motion', accent: '#f472b6' },
  { id: 'thermal_heat', label: 'Thermal', tint: 'rgba(239, 68, 68, 0.22)', badge: '🌡️', desc: 'IR Heat', category: 'Motion', accent: '#f87171' },
  { id: 'cinema_bars', label: 'Cinema 2.35', tint: 'transparent', badge: '🎬', desc: 'Widescreen', category: 'Frame', accent: '#e2e8f0' },
  { id: 'rec_hud', label: 'REC Pro', tint: 'transparent', badge: '🔴', desc: 'Viewfinder', category: 'Frame', accent: '#ef4444' },
  { id: 'crt_scan', label: 'CRT TV', tint: 'rgba(16, 185, 129, 0.14)', badge: '📺', desc: 'Raster Grid', category: 'Frame', accent: '#34d399' },
  { id: 'blur_halo', label: 'Focus Halo', tint: 'rgba(15, 23, 42, 0.22)', badge: '◎', desc: 'Soft Vignette', category: 'Frame', accent: '#818cf8' },
  { id: 'vignette_noir', label: 'Noir Frame', tint: 'rgba(2, 6, 23, 0.28)', badge: '🖤', desc: 'Dark Edge', category: 'Frame', accent: '#94a3b8' },
  { id: 'halo_bloom', label: 'Halo Bloom', tint: 'rgba(255, 251, 235, 0.20)', badge: '✨', desc: 'Crystal Glow', category: 'Light', accent: '#fde047' },
  { id: 'crimson_leak', label: 'Ruby Leak', tint: 'rgba(244, 63, 94, 0.18)', badge: '🌹', desc: 'Edge Flare', category: 'Light', accent: '#fb7185' },
  { id: 'aurora_glow', label: 'Aurora Glow', tint: 'rgba(45, 212, 191, 0.18)', badge: '🌌', desc: 'Polar Mist', category: 'Light', accent: '#2dd4bf' },
  { id: 'golden_dust', label: 'Gold Dust', tint: 'rgba(251, 191, 36, 0.16)', badge: '✨', desc: 'Sparkle Particle', category: 'Light', accent: '#fbbf24' },
  { id: 'rgb_split', label: 'RGB Drift', tint: 'rgba(56, 189, 248, 0.15)', badge: '🔮', desc: 'Prism Wave', category: 'Motion', accent: '#38bdf8' },
  { id: 'motion_echo', label: 'Motion Echo', tint: 'rgba(167, 139, 250, 0.16)', badge: '〰', desc: 'Silk Trail', category: 'Motion', accent: '#a78bfa' },
  { id: 'mirror_split', label: 'Mirror Split', tint: 'rgba(34, 211, 238, 0.16)', badge: '🪞', desc: 'Symmetry', category: 'Motion', accent: '#22d3ee' },
  { id: 'kaleidoscope', label: 'Kaleido', tint: 'rgba(232, 121, 249, 0.18)', badge: '💠', desc: 'Prism Multi', category: 'Motion', accent: '#e879f9' },
  { id: 'kodak_8mm', label: '8mm Kodak', tint: 'rgba(217, 119, 6, 0.18)', badge: '🎞️', desc: 'Warm Reel', category: 'Retro', accent: '#f59e0b' },
  { id: 'vhs_track', label: 'VHS Track', tint: 'rgba(139, 92, 246, 0.18)', badge: '📼', desc: 'Tape Glitch', category: 'Retro', accent: '#a78bfa' },
  { id: 'film_burn', label: 'Film Burn', tint: 'rgba(239, 68, 68, 0.20)', badge: '🔥', desc: 'Edge Burn', category: 'Retro', accent: '#f87171' },
  { id: 'fisheye_lens', label: 'Fisheye', tint: 'rgba(14, 165, 233, 0.14)', badge: '🔵', desc: 'Wide Lens', category: 'Frame', accent: '#38bdf8' },
  { id: 'neon_frame', label: 'Neon Grid', tint: 'rgba(236, 72, 153, 0.16)', badge: '🟪', desc: 'Cyber Frame', category: 'Frame', accent: '#f472b6' },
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
  | 'Graphics'
  | 'Emojis'
  | 'IG Stories'
  | 'Seasonal'
  | 'CTA'
  | 'Social'
  | 'Comic FX'
  | 'Studio'
  | 'Aesthetic'
  | 'Shapes'
  | 'GIF';

export type StickerRenderStyle =
  | 'editorial'
  | 'glass'
  | 'neon'
  | 'comic'
  | 'cta'
  | 'studio'
  | 'ig_location'
  | 'ig_music'
  | 'ig_mention'
  | 'ig_poll'
  | 'ig_time'
  | 'polaroid'
  | 'festive'
  | 'graphic';

export type GifVectorStyle =
  | 'vinyl_spin'
  | 'sparkle_burst'
  | 'neon_arrow'
  | 'rec_reticle'
  | 'eq_bars'
  | 'heart_aura'
  | 'fire_flame'
  | 'confetti_pop'
  | 'glitch_scan'
  | 'bell_shake'
  | 'crown_glow'
  | 'swipe_hand'
  | 'bolt_flash'
  | 'star_chrome'
  | 'diamond_gem'
  | 'trophy_gold'
  | 'speech_bubble'
  | 'play_badge'
  | 'verified_tick'
  | 'sun_burst'
  | 'crescent_moon'
  | 'target_ring'
  | 'y2k_butterfly'
  | 'neon_smile'
  | 'retro_cassette'
  | 'film_frame'
  | 'flower_pop'
  | 'rainbow_arc'
  | 'camera_lens'
  | 'cyber_eye'
  | 'aura_rings';

export interface StudioStickerPreset {
  id: string;
  emoji: string;
  label: string;
  badgeText: string;
  subText?: string;
  category: StickerCategory;
  subGroup?: string;
  emojiGroup?: Exclude<EmojiSubGroup, 'All'>;
  subStyle?: StickerRenderStyle;
  gifStyle?: GifVectorStyle;
  variant: 'cta' | 'badge' | 'neon' | 'comic' | 'emoji' | 'gif' | 'photo' | 'text' | 'sound';
  loopMotion?: 'pulse' | 'bounce' | 'float' | 'flash' | 'swing';
  bgHex: string;
  accentHex: string;
  keywords?: string[];
  sfxId?: string;
  sfxLabel?: string;
  sfxCat?: 'Pop & UI' | 'Transitions' | 'Impacts';
  sfxDurationSec?: number;
}

export const EMOJI_SUBGROUPS: EmojiSubGroup[] = ['All', 'Faces', 'Hands', 'Vibes', 'Creator', 'Travel'];

export const STICKER_PACK: StudioStickerPreset[] = [
  // Illustrated SVG Graphic Stickers (Visual-First, Zero Text Clutter)
  { id: 'gfx_neon_heart', emoji: '♥', label: 'Heart', badgeText: '♥', category: 'Graphics', subStyle: 'graphic', gifStyle: 'heart_aura', variant: 'neon', bgHex: '#2e0618', accentHex: '#fb7185', keywords: ['heart', 'love', 'like', 'graphic'] },
  { id: 'gfx_sparkle_burst', emoji: '✦', label: 'Sparkle', badgeText: '✦', category: 'Graphics', subStyle: 'graphic', gifStyle: 'sparkle_burst', variant: 'neon', bgHex: '#1e1b4b', accentHex: '#fde047', keywords: ['sparkle', 'magic', 'star', 'shine'] },
  { id: 'gfx_chrome_star', emoji: '★', label: 'Star', badgeText: '★', category: 'Graphics', subStyle: 'graphic', gifStyle: 'star_chrome', variant: 'neon', bgHex: '#0f172a', accentHex: '#facc15', keywords: ['star', 'favorite', 'gold', 'rating'] },
  { id: 'gfx_crown_gold', emoji: '👑', label: 'Crown', badgeText: '👑', category: 'Graphics', subStyle: 'graphic', gifStyle: 'crown_glow', variant: 'neon', bgHex: '#271a04', accentHex: '#fbbf24', keywords: ['crown', 'king', 'queen', 'vip'] },
  { id: 'gfx_bolt_flash', emoji: '⚡', label: 'Bolt', badgeText: '⚡', category: 'Graphics', subStyle: 'graphic', gifStyle: 'bolt_flash', variant: 'neon', bgHex: '#1e1b4b', accentHex: '#38bdf8', keywords: ['bolt', 'lightning', 'energy', 'fast'] },
  { id: 'gfx_fire_flame', emoji: '🔥', label: 'Flame', badgeText: '🔥', category: 'Graphics', subStyle: 'graphic', gifStyle: 'fire_flame', variant: 'neon', bgHex: '#431407', accentHex: '#fb923c', keywords: ['fire', 'flame', 'hot', 'lit'] },
  { id: 'gfx_neon_arrow', emoji: '↗', label: 'Arrow', badgeText: '↗', category: 'Graphics', subStyle: 'graphic', gifStyle: 'neon_arrow', variant: 'neon', bgHex: '#082f49', accentHex: '#22d3ee', keywords: ['arrow', 'pointer', 'direction'] },
  { id: 'gfx_diamond_gem', emoji: '💎', label: 'Gem', badgeText: '💎', category: 'Graphics', subStyle: 'graphic', gifStyle: 'diamond_gem', variant: 'neon', bgHex: '#0f172a', accentHex: '#38bdf8', keywords: ['diamond', 'gem', 'luxury'] },
  { id: 'gfx_trophy_gold', emoji: '🏆', label: 'Trophy', badgeText: '🏆', category: 'Graphics', subStyle: 'graphic', gifStyle: 'trophy_gold', variant: 'neon', bgHex: '#271a04', accentHex: '#facc15', keywords: ['trophy', 'win', 'award'] },
  { id: 'gfx_speech_bubble', emoji: '💬', label: 'Bubble', badgeText: '💬', category: 'Graphics', subStyle: 'graphic', gifStyle: 'speech_bubble', variant: 'badge', bgHex: '#1e293b', accentHex: '#f8fafc', keywords: ['chat', 'speech', 'bubble', 'talk'] },
  { id: 'gfx_play_badge', emoji: '▶', label: 'Play', badgeText: '▶', category: 'Graphics', subStyle: 'graphic', gifStyle: 'play_badge', variant: 'neon', bgHex: '#450a0a', accentHex: '#ef4444', keywords: ['play', 'video', 'youtube'] },
  { id: 'gfx_verified_tick', emoji: '✓', label: 'Verified', badgeText: '✓', category: 'Graphics', subStyle: 'graphic', gifStyle: 'verified_tick', variant: 'badge', bgHex: '#064e3b', accentHex: '#34d399', keywords: ['check', 'verified', 'done'] },
  { id: 'gfx_sun_burst', emoji: '☀️', label: 'Sun', badgeText: '☀️', category: 'Graphics', subStyle: 'graphic', gifStyle: 'sun_burst', variant: 'neon', bgHex: '#431407', accentHex: '#facc15', keywords: ['sun', 'summer', 'bright'] },
  { id: 'gfx_crescent_moon', emoji: '🌙', label: 'Moon', badgeText: '🌙', category: 'Graphics', subStyle: 'graphic', gifStyle: 'crescent_moon', variant: 'neon', bgHex: '#0f172a', accentHex: '#c084fc', keywords: ['moon', 'night', 'dream'] },
  { id: 'gfx_target_ring', emoji: '◎', label: 'Target', badgeText: '◎', category: 'Graphics', subStyle: 'graphic', gifStyle: 'target_ring', variant: 'neon', bgHex: '#090d16', accentHex: '#f43f5e', keywords: ['target', 'focus', 'aim'] },
  { id: 'gfx_vinyl_spin', emoji: '♫', label: 'Vinyl', badgeText: '♫', category: 'Graphics', subStyle: 'graphic', gifStyle: 'vinyl_spin', variant: 'neon', bgHex: '#111827', accentHex: '#34d399', keywords: ['vinyl', 'music', 'disc'] },
  { id: 'gfx_y2k_butterfly', emoji: '🦋', label: 'Butterfly', badgeText: '🦋', category: 'Graphics', subStyle: 'graphic', gifStyle: 'y2k_butterfly', variant: 'neon', bgHex: '#2e1065', accentHex: '#e879f9', keywords: ['butterfly', 'y2k', 'aesthetic', 'glow'] },
  { id: 'gfx_neon_smile', emoji: '☺', label: 'Acid Smile', badgeText: '☺', category: 'Graphics', subStyle: 'graphic', gifStyle: 'neon_smile', variant: 'neon', bgHex: '#1c1917', accentHex: '#facc15', keywords: ['smile', 'acid', 'y2k', 'happy', 'retro'] },
  { id: 'gfx_retro_cassette', emoji: '📼', label: 'Cassette', badgeText: '📼', category: 'Graphics', subStyle: 'graphic', gifStyle: 'retro_cassette', variant: 'neon', bgHex: '#1e1b4b', accentHex: '#38bdf8', keywords: ['cassette', 'retro', 'tape', 'music', '90s'] },
  { id: 'gfx_film_frame', emoji: '🎞️', label: '35mm Film', badgeText: '🎞️', category: 'Graphics', subStyle: 'graphic', gifStyle: 'film_frame', variant: 'neon', bgHex: '#090d16', accentHex: '#fde68a', keywords: ['film', '35mm', 'cinema', 'aesthetic'] },
  { id: 'gfx_flower_pop', emoji: '✿', label: 'Daisy Pop', badgeText: '✿', category: 'Graphics', subStyle: 'graphic', gifStyle: 'flower_pop', variant: 'neon', bgHex: '#4c0519', accentHex: '#f472b6', keywords: ['flower', 'daisy', 'cute', 'aesthetic'] },
  { id: 'gfx_rainbow_arc', emoji: '🌈', label: 'Prism Arc', badgeText: '🌈', category: 'Graphics', subStyle: 'graphic', gifStyle: 'rainbow_arc', variant: 'neon', bgHex: '#0f172a', accentHex: '#38bdf8', keywords: ['rainbow', 'prism', 'pastel', 'vibe'] },
  { id: 'gfx_camera_lens', emoji: '📷', label: 'Optic Lens', badgeText: '📷', category: 'Graphics', subStyle: 'graphic', gifStyle: 'camera_lens', variant: 'neon', bgHex: '#020617', accentHex: '#22d3ee', keywords: ['camera', 'lens', 'vlog', 'photo'] },
  { id: 'gfx_cyber_eye', emoji: '👁️', label: 'Cyber Eye', badgeText: '👁️', category: 'Graphics', subStyle: 'graphic', gifStyle: 'cyber_eye', variant: 'neon', bgHex: '#090d16', accentHex: '#a78bfa', keywords: ['eye', 'cyber', 'vision', 'look'] },
  { id: 'gfx_aura_rings', emoji: '✦', label: 'Aura Ring', badgeText: '✦', category: 'Graphics', subStyle: 'graphic', gifStyle: 'aura_rings', variant: 'neon', bgHex: '#1e1b4b', accentHex: '#38bdf8', keywords: ['aura', 'ring', 'sparkle', 'magic'] },

  // Creator Story Interactive-Style Stickers (10)
  { id: 'ig_location_city', emoji: '📍', label: 'LOCATION PIN', badgeText: '📍 GOLDEN HOUR SPOT', subText: 'CREATOR PIN', category: 'IG Stories', subStyle: 'ig_location', variant: 'badge', bgHex: '#ffffff', accentHex: '#7c3aed', keywords: ['reels', 'location', 'pin', 'place', 'travel'] },
  { id: 'ig_location_mumbai', emoji: '📍', label: 'CITY PIN', badgeText: '📍 MUMBAI · IN', subText: 'STORY LOCATION', category: 'IG Stories', subStyle: 'ig_location', variant: 'badge', bgHex: '#f8fafc', accentHex: '#e11d48', keywords: ['mumbai', 'india', 'city', 'location', 'reels'] },
  { id: 'ig_music_widget', emoji: '♫', label: 'MUSIC CARD', badgeText: 'NOW PLAYING', subText: 'Midnight Lo-Fi · Studio Audio', category: 'IG Stories', subStyle: 'ig_music', variant: 'neon', bgHex: '#111827', accentHex: '#34d399', keywords: ['music', 'song', 'spotify', 'reels', 'audio'] },
  { id: 'ig_mention_tag', emoji: '@', label: '@MENTION', badgeText: '@CREATOR.REEL', subText: 'STORY MENTION', category: 'IG Stories', subStyle: 'ig_mention', variant: 'badge', bgHex: '#fdf2f8', accentHex: '#db2777', keywords: ['mention', 'tag', 'reels', 'profile', 'user'] },
  { id: 'ig_hashtag_reel', emoji: '#', label: '#HASHTAG', badgeText: '#REELS2027', subText: 'TRENDING TAG', category: 'IG Stories', subStyle: 'ig_mention', variant: 'neon', bgHex: '#fff7ed', accentHex: '#ea580c', keywords: ['hashtag', 'reels', 'viral', 'shorts'] },
  { id: 'ig_rate_slider', emoji: '😍', label: 'EMOJI SLIDER', badgeText: 'RATE THIS FIT 😍', subText: '───●── 100%', category: 'IG Stories', subStyle: 'ig_poll', variant: 'badge', bgHex: '#1e1b4b', accentHex: '#f472b6', keywords: ['slider', 'rate', 'reels', 'poll', 'reaction'] },
  { id: 'ig_poll_card', emoji: '📊', label: 'STORY POLL', badgeText: 'VIBE CHECK?', subText: '🔥 OBSESSED  |  ✨ YES', category: 'IG Stories', subStyle: 'ig_poll', variant: 'badge', bgHex: '#0f172a', accentHex: '#38bdf8', keywords: ['poll', 'vote', 'reels', 'yes', 'question'] },
  { id: 'ig_time_clock', emoji: '🕒', label: 'TIME STAMP', badgeText: '07:45 PM', subText: 'DEC 2026 · LIVE', category: 'IG Stories', subStyle: 'ig_time', variant: 'badge', bgHex: '#090d16', accentHex: '#f8fafc', keywords: ['time', 'clock', 'hour', 'stamp', 'reels'] },
  { id: 'ig_polaroid_stamp', emoji: '📷', label: 'INSTANT FILM', badgeText: 'MEMORIES // 01', subText: 'KODAK PORTRA 400', category: 'IG Stories', subStyle: 'polaroid', variant: 'badge', bgHex: '#f8fafc', accentHex: '#18181b', keywords: ['polaroid', 'frame', 'photo', 'aesthetic', 'film'] },
  { id: 'ig_qna_box', emoji: '💬', label: 'ASK BOX', badgeText: 'DROP A THOUGHT', subText: 'Type something...', category: 'IG Stories', subStyle: 'ig_poll', variant: 'badge', bgHex: '#312e81', accentHex: '#e0e7ff', keywords: ['ask', 'question', 'qna', 'comment', 'reels'] },

  // Seasonal & Festival Designer Stickers (7)
  { id: 'seas_xmas_glow', emoji: '🎄', label: 'XMAS 2026', badgeText: '🎄 MERRY & BRIGHT', subText: 'DECEMBER 25', category: 'Seasonal', subStyle: 'festive', variant: 'neon', bgHex: '#450a0a', accentHex: '#fbbf24', keywords: ['christmas', 'xmas', 'december', 'holiday', 'winter'] },
  { id: 'seas_nye_2027', emoji: '🎆', label: 'HELLO 2027', badgeText: '🎆 2027 ERA', subText: 'MIDNIGHT DROP', category: 'Seasonal', subStyle: 'festive', variant: 'neon', bgHex: '#1e1b4b', accentHex: '#facc15', keywords: ['new year', '2027', 'party', 'countdown', 'nye'] },
  { id: 'seas_uttarayan', emoji: '🪁', label: 'KAI PO CHE', badgeText: '🪁 KAI PO CHE!', subText: 'UTTARAYAN JAN 14', category: 'Seasonal', subStyle: 'festive', variant: 'badge', bgHex: '#0c4a6e', accentHex: '#fbbf24', keywords: ['uttarayan', 'kite', 'makar sankranti', 'festival'] },
  { id: 'seas_diwali_diya', emoji: '🪔', label: 'SHUBH DIWALI', badgeText: '🪔 LIGHTS & GLOW', subText: 'FESTIVE NIGHTS', category: 'Seasonal', subStyle: 'festive', variant: 'neon', bgHex: '#451a03', accentHex: '#fde047', keywords: ['diwali', 'diya', 'festive', 'lights'] },
  { id: 'seas_holi_color', emoji: '🎨', label: 'HOLI HAI', badgeText: '🎨 COLOR SPLASH', subText: 'SPRING FEST', category: 'Seasonal', subStyle: 'festive', variant: 'badge', bgHex: '#831843', accentHex: '#22d3ee', keywords: ['holi', 'color', 'spring', 'festival'] },
  { id: 'seas_winter_cozy', emoji: '❄️', label: 'WINTER COZY', badgeText: '❄️ SNOW SEASON', subText: 'CHAI & HOODIES', category: 'Seasonal', subStyle: 'glass', variant: 'badge', bgHex: '#0f172a', accentHex: '#bae6fd', keywords: ['winter', 'snow', 'cold', 'cozy', 'december'] },

  // Sleek Editorial & Creator CTA Badges (8)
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
  { id: 'wait_for_it', emoji: '⏳', label: 'WAIT FOR IT', badgeText: '⏳ WAIT FOR IT', category: 'Social', subStyle: 'neon', variant: 'cta', bgHex: '#1e1b4b', accentHex: '#facc15', keywords: ['wait', 'hook', 'reveal', 'creator'] },
  { id: 'day_in_my_life', emoji: '☀️', label: 'DAY IN LIFE', badgeText: 'DAY IN MY LIFE', category: 'Social', subStyle: 'editorial', variant: 'badge', bgHex: '#0f172a', accentHex: '#38bdf8', keywords: ['vlog', 'day', 'routine', 'creator'] },
  { id: 'before_after', emoji: '⇄', label: 'BEFORE/AFTER', badgeText: 'BEFORE ⇄ AFTER', category: 'Studio', subStyle: 'glass', variant: 'badge', bgHex: '#18181b', accentHex: '#34d399', keywords: ['before', 'after', 'edit', 'transform'] },
  { id: 'unboxing_box', emoji: '📦', label: 'UNBOXING', badgeText: '📦 UNBOXING', category: 'Studio', subStyle: 'editorial', variant: 'badge', bgHex: '#431407', accentHex: '#fb923c', keywords: ['unboxing', 'haul', 'review', 'product'] },
  { id: 'pro_tip_badge', emoji: '💡', label: 'PRO TIP', badgeText: '💡 PRO TIP', category: 'CTA', subStyle: 'neon', variant: 'cta', bgHex: '#064e3b', accentHex: '#6ee7b7', keywords: ['tip', 'hack', 'tutorial', 'creator'] },
  { id: 'must_have_badge', emoji: '⭐', label: 'MUST HAVE', badgeText: '⭐ MUST HAVE', category: 'CTA', subStyle: 'editorial', variant: 'cta', bgHex: '#831843', accentHex: '#f9a8d4', keywords: ['must', 'favorite', 'shop', 'recommend'] },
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

  // Latest 2027 Reels, Glassmorphism, Y2K Chrome & Timecode Drops (10)
  { id: 'ig_add_yours', emoji: '✨', label: 'ADD YOURS', badgeText: '✨ ADD YOURS', subText: '2027 REELS CHAIN', category: 'IG Stories', subStyle: 'ig_poll', variant: 'badge', bgHex: '#312e81', accentHex: '#f472b6', keywords: ['add yours', 'chain', 'reels', 'remix', 'collab'] },
  { id: 'ig_countdown_drop', emoji: '⏳', label: 'COUNTDOWN', badgeText: 'DROP IN 00:12:45', subText: 'SET REMINDER 🔔', category: 'IG Stories', subStyle: 'ig_poll', variant: 'neon', bgHex: '#0f172a', accentHex: '#22d3ee', keywords: ['countdown', 'drop', 'launch', 'timer', 'live'] },
  { id: 'ig_spotify_vinyl', emoji: '🎧', label: 'SOUNDTRACK', badgeText: 'AFTER HOURS', subText: 'STEREO · LOSS-LESS', category: 'IG Stories', subStyle: 'ig_music', variant: 'neon', bgHex: '#090d16', accentHex: '#a78bfa', keywords: ['music', 'spotify', 'track', 'song', 'vibe'] },
  { id: 'y2k_chrome_star', emoji: '🪩', label: 'Y2K CHROME', badgeText: '✦ DIGITAL DREAM ✦', subText: 'Y2K EDITION', category: 'Aesthetic', subStyle: 'glass', variant: 'neon', bgHex: '#18181b', accentHex: '#e2e8f0', keywords: ['y2k', 'chrome', 'silver', 'cyber', 'aesthetic'] },
  { id: 'receipt_daily', emoji: '🧾', label: 'DAILY RECEIPT', badgeText: 'MATCHA · GRWM · EDIT', subText: 'TOTAL: 100% VIBES', category: 'Aesthetic', subStyle: 'studio', variant: 'badge', bgHex: '#18181b', accentHex: '#fde68a', keywords: ['receipt', 'aesthetic', 'daily', 'vlog', 'paper'] },
  { id: 'glass_location_tokyo', emoji: '📍', label: 'TOKYO VLOG', badgeText: '📍 SHIBUYA · TOKYO', subText: 'GLASS PIN', category: 'IG Stories', subStyle: 'ig_location', variant: 'badge', bgHex: '#0f172a', accentHex: '#38bdf8', keywords: ['tokyo', 'shibuya', 'japan', 'travel', 'city'] },
  { id: 'cine_timecode_pro', emoji: '🎞️', label: 'TC 00:24', badgeText: 'TC 00:01:24:08', subText: 'APPLE LOG · S-GAMUT3', category: 'Studio', subStyle: 'studio', variant: 'badge', bgHex: '#020617', accentHex: '#34d399', keywords: ['timecode', 'log', 'cinema', 'camera', 'color'] },
  { id: 'cta_pinned_comment', emoji: '📌', label: 'PINNED', badgeText: '📌 READ PINNED', subText: 'FULL RECIPE BELOW', category: 'CTA', subStyle: 'glass', variant: 'cta', bgHex: '#090d16', accentHex: '#fbbf24', keywords: ['pinned', 'comment', 'recipe', 'caption', 'below'] },
  { id: 'comic_real_talk', emoji: '💬', label: 'NO SKIP', badgeText: 'WAIT FOR END!!', subText: '10/10 WATCH', category: 'Comic FX', subStyle: 'comic', variant: 'comic', bgHex: '#ec4899', accentHex: '#ffffff', keywords: ['wait', 'hook', 'comic', 'watch'] },
  { id: 'chapter_drop_02', emoji: '02', label: 'ACT II', badgeText: 'ACT II // THE GLOW', subText: 'CHAPTER MARKER', category: 'Shapes', subStyle: 'glass', variant: 'neon', bgHex: '#0f172a', accentHex: '#f472b6', keywords: ['chapter', 'act', 'part', 'story'] },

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
  { id: 'em_wave', emoji: '👋', label: 'Wave', badgeText: '👋', category: 'Emojis', emojiGroup: 'Hands', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['wave', 'hi', 'hello', 'intro'] },
  { id: 'em_sunglasses', emoji: '😎', label: 'Cool', badgeText: '😎', category: 'Emojis', emojiGroup: 'Faces', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['cool', 'shades', 'vibe', 'boss'] },
  { id: 'em_mind_blown', emoji: '🤯', label: 'Mind Blown', badgeText: '🤯', category: 'Emojis', emojiGroup: 'Faces', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['shock', 'crazy', 'mindblown', 'hack'] },
  { id: 'em_party_face', emoji: '🥳', label: 'Party', badgeText: '🥳', category: 'Emojis', emojiGroup: 'Faces', variant: 'emoji', bgHex: '#141720', accentHex: '#ffffff', keywords: ['party', 'celebrate', 'bday', 'fun'] },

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

  // Animated Vector Loop GIFs (24 — Instagram/InShot crisp SVG animated motion stickers)
  { id: 'gif_live_pulse', emoji: '🔴', label: 'LIVE PULSE', badgeText: 'LIVE · ON AIR', subText: 'VECTOR PULSE', category: 'GIF', subGroup: 'Creator HUD', gifStyle: 'rec_reticle', variant: 'gif', loopMotion: 'pulse', bgHex: '#7f1d1d', accentHex: '#fca5a5', keywords: ['live', 'pulse', 'stream', 'on air'] },
  { id: 'gif_sparkle', emoji: '✨', label: 'SPARKLE FX', badgeText: 'SPARKLE AURA', subText: 'GLOW BURST', category: 'GIF', subGroup: 'Motion Loops', gifStyle: 'sparkle_burst', variant: 'gif', loopMotion: 'flash', bgHex: '#1e1b4b', accentHex: '#93c5fd', keywords: ['sparkle', 'glitter', 'glow', 'stars'] },
  { id: 'gif_fire_loop', emoji: '🔥', label: 'FIRE BOOST', badgeText: 'TRENDING', subText: 'VIRAL FLAME', category: 'GIF', subGroup: 'Reactions', gifStyle: 'fire_flame', variant: 'gif', loopMotion: 'bounce', bgHex: '#7c2d12', accentHex: '#fdba74', keywords: ['fire', 'trending', 'viral', 'hot'] },
  { id: 'gif_heart_pop', emoji: '💖', label: 'HEART POP', badgeText: 'LOVE IT', subText: 'DOUBLE TAP', category: 'GIF', subGroup: 'Reactions', gifStyle: 'heart_aura', variant: 'gif', loopMotion: 'pulse', bgHex: '#831843', accentHex: '#f9a8d4', keywords: ['heart', 'love', 'like', 'cute'] },
  { id: 'gif_clapper', emoji: '🎬', label: 'VINYL SPIN', badgeText: 'NOW PLAYING', subText: 'VINYL LOOP', category: 'GIF', subGroup: 'Creator HUD', gifStyle: 'vinyl_spin', variant: 'gif', loopMotion: 'swing', bgHex: '#141720', accentHex: '#34d399', keywords: ['music', 'vinyl', 'audio', 'playing', 'action'] },
  { id: 'gif_swipe_up', emoji: '⬆️', label: 'NEON ARROW', badgeText: 'LOOK HERE', subText: 'HAND DRAWN', category: 'GIF', subGroup: 'CTAs', gifStyle: 'neon_arrow', variant: 'gif', loopMotion: 'float', bgHex: '#1e3a8a', accentHex: '#93c5fd', keywords: ['swipe', 'up', 'arrow', 'link', 'scribble'] },
  { id: 'gif_neon_bolt', emoji: '⚡', label: 'ENERGY FLASH', badgeText: 'HIGH ENERGY', subText: 'ELECTRIC FX', category: 'GIF', subGroup: 'Motion Loops', gifStyle: 'sparkle_burst', variant: 'gif', loopMotion: 'flash', bgHex: '#713f12', accentHex: '#fde047', keywords: ['energy', 'bolt', 'flash', 'fast'] },
  { id: 'gif_confetti', emoji: '🎉', label: 'CONFETTI POP', badgeText: 'PARTY FX', subText: 'FESTIVE BURST', category: 'GIF', subGroup: 'Reactions', gifStyle: 'confetti_pop', variant: 'gif', loopMotion: 'bounce', bgHex: '#064e3b', accentHex: '#6ee7b7', keywords: ['confetti', 'party', 'happy', 'win', 'celebrate'] },
  { id: 'gif_bell_ring', emoji: '🔔', label: 'NOTIFY BELL', badgeText: 'SUBSCRIBE', subText: 'RING SWING', category: 'GIF', subGroup: 'CTAs', gifStyle: 'bell_shake', variant: 'gif', loopMotion: 'swing', bgHex: '#991b1b', accentHex: '#fef08a', keywords: ['bell', 'subscribe', 'notify', 'youtube'] },
  { id: 'gif_eyes_blink', emoji: '👀', label: 'WATCH CLOSE', badgeText: 'WAIT FOR IT', subText: 'REACTION FX', category: 'GIF', subGroup: 'Reactions', gifStyle: 'heart_aura', variant: 'gif', loopMotion: 'bounce', bgHex: '#1c202b', accentHex: '#f8fafc', keywords: ['eyes', 'look', 'watch', 'attention'] },
  { id: 'gif_sound_eq', emoji: '🎵', label: 'BEAT EQ', badgeText: 'AUDIO PULSE', subText: 'SOUND WAVE', category: 'GIF', subGroup: 'Creator HUD', gifStyle: 'eq_bars', variant: 'gif', loopMotion: 'pulse', bgHex: '#0f172a', accentHex: '#38bdf8', keywords: ['music', 'eq', 'beat', 'sound', 'audio'] },
  { id: 'gif_prism_ring', emoji: '🌈', label: 'PRISM HALO', badgeText: 'PRISM AURA', subText: 'COLOR LOOP', category: 'GIF', subGroup: 'Aesthetic FX', gifStyle: 'sparkle_burst', variant: 'gif', loopMotion: 'swing', bgHex: '#3b0764', accentHex: '#e879f9', keywords: ['prism', 'rainbow', 'glow', 'aesthetic'] },
  { id: 'gif_target_lock', emoji: '🎯', label: 'FOCUS LOCK', badgeText: 'TARGET LOCK', subText: 'HUD RETICLE', category: 'GIF', subGroup: 'Creator HUD', gifStyle: 'rec_reticle', variant: 'gif', loopMotion: 'pulse', bgHex: '#064e3b', accentHex: '#34d399', keywords: ['target', 'focus', 'hud', 'zoom'] },
  { id: 'gif_star_aura', emoji: '🌟', label: 'STAR AURA', badgeText: 'SUPER STAR', subText: 'GLOW LOOP', category: 'GIF', subGroup: 'Motion Loops', gifStyle: 'sparkle_burst', variant: 'gif', loopMotion: 'bounce', bgHex: '#422006', accentHex: '#fde047', keywords: ['star', 'burst', 'sparkle', 'win'] },
  { id: 'gif_vinyl_gold', emoji: '💿', label: 'GOLD DISC', badgeText: 'HIT TRACK', subText: 'SPIN LOOP', category: 'GIF', subGroup: 'Motion Loops', gifStyle: 'vinyl_spin', variant: 'gif', loopMotion: 'swing', bgHex: '#1e1b4b', accentHex: '#fbbf24', keywords: ['disc', 'vinyl', 'spin', 'music'] },
  { id: 'gif_rec_blink', emoji: '⭕', label: 'CAM RETICLE', badgeText: 'REC · 4K', subText: 'VIEWFINDER', category: 'GIF', subGroup: 'Creator HUD', gifStyle: 'rec_reticle', variant: 'gif', loopMotion: 'flash', bgHex: '#090b10', accentHex: '#ef4444', keywords: ['rec', 'camera', 'record', '4k'] },
  { id: 'gif_rocket', emoji: '🚀', label: 'LAUNCH FLY', badgeText: 'VIRAL BOOST', subText: 'FLOAT TRAIL', category: 'GIF', subGroup: 'Motion Loops', gifStyle: 'neon_arrow', variant: 'gif', loopMotion: 'float', bgHex: '#172554', accentHex: '#38bdf8', keywords: ['rocket', 'launch', 'viral', 'fly'] },
  { id: 'gif_hundred', emoji: '💯', label: 'CROWN VIP', badgeText: '100% REAL', subText: 'GOLD HALO', category: 'GIF', subGroup: 'Reactions', gifStyle: 'crown_glow', variant: 'gif', loopMotion: 'pulse', bgHex: '#065f46', accentHex: '#a7f3d0', keywords: ['100', 'real', 'true', 'bounce', 'crown'] },
  { id: 'gif_dm_bounce', emoji: '💬', label: 'COMMENT', badgeText: 'COMMENT NOW', subText: 'IG PROMPT', category: 'GIF', subGroup: 'CTAs', gifStyle: 'swipe_hand', variant: 'gif', loopMotion: 'float', bgHex: '#312e81', accentHex: '#c7d2fe', keywords: ['comment', 'dm', 'chat', 'reply'] },
  { id: 'gif_music_vibe', emoji: '🎵', label: 'SOUNDWAVE', badgeText: 'AUDIO VIBE', subText: 'LIVE BARS', category: 'GIF', subGroup: 'Creator HUD', gifStyle: 'eq_bars', variant: 'gif', loopMotion: 'swing', bgHex: '#134e4a', accentHex: '#5eead4', keywords: ['music', 'audio', 'song', 'vibe'] },
  { id: 'gif_arrow_tap', emoji: '👇', label: 'TAP LINK', badgeText: 'CLICK BELOW', subText: 'BOUNCE POINTER', category: 'GIF', subGroup: 'CTAs', gifStyle: 'swipe_hand', variant: 'gif', loopMotion: 'bounce', bgHex: '#1e293b', accentHex: '#60a5fa', keywords: ['tap', 'link', 'below', 'arrow'] },
  { id: 'gif_glitch_cam', emoji: '📺', label: 'GLITCH SCAN', badgeText: 'GLITCH FX', subText: 'RGB PRISM', category: 'GIF', subGroup: 'Aesthetic FX', gifStyle: 'glitch_scan', variant: 'gif', loopMotion: 'flash', bgHex: '#164e63', accentHex: '#22d3ee', keywords: ['glitch', 'tv', 'cyber', 'retro'] },
  { id: 'gif_beat_bars', emoji: '📶', label: 'BEAT EQ', badgeText: 'BEAT SYNC', subText: 'SPECTRUM', category: 'GIF', subGroup: 'Aesthetic FX', gifStyle: 'eq_bars', variant: 'gif', loopMotion: 'bounce', bgHex: '#312e81', accentHex: '#a5b4fc', keywords: ['beat', 'eq', 'equalizer', 'music'] },
  { id: 'gif_halo_spin', emoji: '💫', label: 'HALO AURA', badgeText: 'GLOW AURA', subText: 'SHIMMER', category: 'GIF', subGroup: 'Aesthetic FX', gifStyle: 'sparkle_burst', variant: 'gif', loopMotion: 'swing', bgHex: '#4a044e', accentHex: '#f0abfc', keywords: ['halo', 'glow', 'star', 'aura'] },
  { id: 'gif_countdown', emoji: '⏱️', label: '3-2-1 DROP', badgeText: '3 · 2 · 1 GO', subText: 'BEAT DROP', category: 'GIF', subGroup: 'Motion Loops', gifStyle: 'rec_reticle', variant: 'gif', loopMotion: 'pulse', bgHex: '#7f1d1d', accentHex: '#fde047', keywords: ['countdown', '321', 'timer', 'drop'] },
  { id: 'gif_star_burst', emoji: '🌟', label: 'STAR BURST', badgeText: 'STARLIGHT', subText: 'SPARKLE', category: 'GIF', subGroup: 'Aesthetic FX', gifStyle: 'sparkle_burst', variant: 'gif', loopMotion: 'flash', bgHex: '#713f12', accentHex: '#fef08a', keywords: ['star', 'shine', 'gold', 'sparkle'] },
  { id: 'gif_verified', emoji: '💠', label: 'PRO CROWN', badgeText: 'CREATOR PRO', subText: 'VERIFIED', category: 'GIF', subGroup: 'Creator HUD', gifStyle: 'crown_glow', variant: 'gif', loopMotion: 'pulse', bgHex: '#0c4a6e', accentHex: '#7dd3fc', keywords: ['verified', 'pro', 'badge', 'diamond'] },
  { id: 'gif_swipe_next', emoji: '👉', label: 'SWIPE NEXT', badgeText: 'NEXT PART →', subText: 'ARROW LOOP', category: 'GIF', subGroup: 'CTAs', gifStyle: 'neon_arrow', variant: 'gif', loopMotion: 'float', bgHex: '#4c1d95', accentHex: '#ddd6fe', keywords: ['swipe', 'next', 'arrow', 'part'] },
  { id: 'gif_spectrum', emoji: '〰', label: 'AUDIO WAVE', badgeText: 'SPECTRUM', subText: 'BASS PULSE', category: 'GIF', subGroup: 'Aesthetic FX', gifStyle: 'vinyl_spin', variant: 'gif', loopMotion: 'pulse', bgHex: '#0f172a', accentHex: '#2dd4bf', keywords: ['audio', 'wave', 'sound', 'spectrum'] },
];

export const TEXT_STICKER_PRESETS: StudioStickerPreset[] = [
  { id: 'txt_wait_for_it', emoji: '👀', label: 'WAIT FOR IT', badgeText: 'WAIT FOR IT...', subText: 'HOOK CALLOUT', category: 'CTA', subStyle: 'neon', variant: 'text', bgHex: '#0f172a', accentHex: '#38bdf8', keywords: ['wait', 'hook', 'text', 'callout'] },
  { id: 'txt_pov', emoji: '🎬', label: 'POV TAG', badgeText: 'POV:', subText: 'STORYTELLING', category: 'IG Stories', subStyle: 'glass', variant: 'text', bgHex: '#1e1b4b', accentHex: '#e0e7ff', keywords: ['pov', 'story', 'reels', 'text'] },
  { id: 'txt_grwm', emoji: '✨', label: 'GRWM', badgeText: 'GRWM ✨', subText: 'MORNING ROUTINE', category: 'Aesthetic', subStyle: 'editorial', variant: 'text', bgHex: '#1c1917', accentHex: '#fde047', keywords: ['grwm', 'aesthetic', 'vlog', 'text'] },
  { id: 'txt_part_02', emoji: '»', label: 'PART 02', badgeText: 'PART 02 »', subText: 'SERIES TAG', category: 'CTA', subStyle: 'cta', variant: 'text', bgHex: '#9d174d', accentHex: '#fdf2f8', keywords: ['part 2', 'series', 'text'] },
  { id: 'txt_unboxing', emoji: '📦', label: 'UNBOXING', badgeText: 'UNBOXING', subText: 'FIRST LOOK', category: 'Social', subStyle: 'comic', variant: 'text', bgHex: '#18181b', accentHex: '#facc15', keywords: ['unboxing', 'haul', 'review', 'text'] },
  { id: 'txt_before_after', emoji: '⚡', label: 'BEFORE/AFTER', badgeText: 'BEFORE → AFTER', subText: 'TRANSFORMATION', category: 'CTA', subStyle: 'neon', variant: 'text', bgHex: '#090d16', accentHex: '#34d399', keywords: ['before', 'after', 'glowup', 'text'] },
  { id: 'txt_top_3', emoji: '🏆', label: 'TOP 3 TIPS', badgeText: 'TOP 3 TIPS', subText: 'MUST SAVE', category: 'CTA', subStyle: 'cta', variant: 'text', bgHex: '#1e3a8a', accentHex: '#ffffff', keywords: ['top 3', 'tips', 'list', 'text'] },
  { id: 'txt_shot_4k', emoji: '🎥', label: 'SHOT ON 4K', badgeText: 'SHOT ON 4K · 60FPS', subText: 'CINEMA GRADE', category: 'Studio', subStyle: 'studio', variant: 'text', bgHex: '#020617', accentHex: '#34d399', keywords: ['4k', 'camera', 'cinema', 'text'] },
  { id: 'txt_bts', emoji: '🎞️', label: 'BTS', badgeText: 'BEHIND THE SCENES', subText: 'RAW CUT', category: 'Studio', subStyle: 'polaroid', variant: 'text', bgHex: '#f8fafc', accentHex: '#18181b', keywords: ['bts', 'behind the scenes', 'film', 'text'] },
  { id: 'txt_tutorial', emoji: '💡', label: 'TUTORIAL', badgeText: 'STEP BY STEP', subText: 'HOW TO', category: 'Social', subStyle: 'glass', variant: 'text', bgHex: '#0f172a', accentHex: '#a78bfa', keywords: ['tutorial', 'how to', 'guide', 'text'] },
  { id: 'txt_new_drop', emoji: '🔥', label: 'NEW DROP', badgeText: 'NEW VIDEO OUT NOW', subText: 'WATCH FULL', category: 'CTA', subStyle: 'neon', variant: 'text', bgHex: '#450a0a', accentHex: '#fb923c', keywords: ['new', 'drop', 'video', 'text'] },
  { id: 'txt_no_filter', emoji: '🌿', label: 'NO FILTER', badgeText: 'NO FILTER · RAW', subText: 'TRUE COLOR', category: 'Aesthetic', subStyle: 'glass', variant: 'text', bgHex: '#064e3b', accentHex: '#a7f3d0', keywords: ['no filter', 'raw', 'natural', 'text'] },
];

export const SOUND_STICKER_PACK: StudioStickerPreset[] = [
  { id: 'snd_bell_sub', emoji: '🔔', label: 'Subscribe Ding', badgeText: 'SUBSCRIBE 🔔', subText: 'Bell Ding · 0.6s', category: 'CTA', subStyle: 'graphic', gifStyle: 'bell_shake', variant: 'sound', loopMotion: 'swing', bgHex: '#7f1d1d', accentHex: '#fef08a', sfxId: 'ding', sfxLabel: 'Ding', sfxCat: 'Pop & UI', sfxDurationSec: 0.6, keywords: ['bell', 'subscribe', 'ding', 'sound'] },
  { id: 'snd_pop_heart', emoji: '🫧', label: 'Heart Pop', badgeText: 'LOVE POP', subText: 'Bubble Pop · 0.4s', category: 'GIF', subStyle: 'graphic', gifStyle: 'heart_aura', variant: 'sound', loopMotion: 'pulse', bgHex: '#831843', accentHex: '#f9a8d4', sfxId: 'pop', sfxLabel: 'Pop', sfxCat: 'Pop & UI', sfxDurationSec: 0.35, keywords: ['heart', 'pop', 'bubble', 'sound'] },
  { id: 'snd_shutter_rec', emoji: '📸', label: 'Snap Shutter', badgeText: 'CAPTURE · 4K', subText: 'Shutter · 0.3s', category: 'Studio', subStyle: 'graphic', gifStyle: 'rec_reticle', variant: 'sound', loopMotion: 'flash', bgHex: '#090d16', accentHex: '#38bdf8', sfxId: 'shutter', sfxLabel: 'Shutter', sfxCat: 'Pop & UI', sfxDurationSec: 0.3, keywords: ['camera', 'shutter', 'snap', 'photo', 'sound'] },
  { id: 'snd_magic_sparkle', emoji: '✨', label: 'Magic Chime', badgeText: 'SPARKLE FX', subText: 'Chime · 0.9s', category: 'Aesthetic', subStyle: 'graphic', gifStyle: 'sparkle_burst', variant: 'sound', loopMotion: 'flash', bgHex: '#1e1b4b', accentHex: '#fde047', sfxId: 'magic_chime', sfxLabel: 'Sparkle', sfxCat: 'Pop & UI', sfxDurationSec: 0.9, keywords: ['sparkle', 'magic', 'chime', 'sound'] },
  { id: 'snd_whoosh_arrow', emoji: '💨', label: 'Swipe Whoosh', badgeText: 'SWIPE NEXT', subText: 'Whoosh · 0.7s', category: 'CTA', subStyle: 'graphic', gifStyle: 'neon_arrow', variant: 'sound', loopMotion: 'float', bgHex: '#082f49', accentHex: '#22d3ee', sfxId: 'whoosh', sfxLabel: 'Whoosh', sfxCat: 'Transitions', sfxDurationSec: 0.7, keywords: ['whoosh', 'swipe', 'arrow', 'transition', 'sound'] },
  { id: 'snd_glitch_zap', emoji: '⚡', label: 'Glitch Zap', badgeText: 'GLITCH CUT', subText: 'Electric Zap · 0.5s', category: 'GIF', subStyle: 'graphic', gifStyle: 'glitch_scan', variant: 'sound', loopMotion: 'flash', bgHex: '#164e63', accentHex: '#22d3ee', sfxId: 'glitch_zap', sfxLabel: 'Glitch', sfxCat: 'Transitions', sfxDurationSec: 0.5, keywords: ['glitch', 'zap', 'electric', 'sound'] },
  { id: 'snd_bass_flame', emoji: '🥁', label: 'Bass Drop', badgeText: 'BEAT DROP', subText: 'Bass Drop · 1.4s', category: 'GIF', subStyle: 'graphic', gifStyle: 'eq_bars', variant: 'sound', loopMotion: 'bounce', bgHex: '#312e81', accentHex: '#a78bfa', sfxId: 'bass_drop', sfxLabel: 'Bass Drop', sfxCat: 'Impacts', sfxDurationSec: 1.4, keywords: ['bass', 'drop', 'beat', 'music', 'sound'] },
  { id: 'snd_cinema_hit', emoji: '💥', label: 'Cinema Impact', badgeText: 'BOOM HIT', subText: 'Cinema Hit · 1.2s', category: 'Comic FX', subStyle: 'graphic', gifStyle: 'fire_flame', variant: 'sound', loopMotion: 'bounce', bgHex: '#431407', accentHex: '#fb923c', sfxId: 'impact_hit', sfxLabel: 'Cinema Hit', sfxCat: 'Impacts', sfxDurationSec: 1.2, keywords: ['boom', 'impact', 'hit', 'flame', 'sound'] },
  { id: 'snd_confetti_cheer', emoji: '👏', label: 'Party Cheers', badgeText: 'CELEBRATE', subText: 'Applause · 2.1s', category: 'Social', subStyle: 'graphic', gifStyle: 'confetti_pop', variant: 'sound', loopMotion: 'bounce', bgHex: '#064e3b', accentHex: '#6ee7b7', sfxId: 'applause', sfxLabel: 'Cheers', sfxCat: 'Impacts', sfxDurationSec: 2.1, keywords: ['applause', 'cheers', 'confetti', 'party', 'sound'] },
  { id: 'snd_ping_chat', emoji: '📲', label: 'Ping Alert', badgeText: 'NEW COMMENT', subText: 'Ping · 0.45s', category: 'Social', subStyle: 'graphic', gifStyle: 'speech_bubble', variant: 'sound', loopMotion: 'pulse', bgHex: '#1e293b', accentHex: '#38bdf8', sfxId: 'notify_ping', sfxLabel: 'Ping Alert', sfxCat: 'Pop & UI', sfxDurationSec: 0.45, keywords: ['ping', 'alert', 'chat', 'notify', 'sound'] },
  { id: 'snd_vinyl_stop', emoji: '💿', label: 'Vinyl Stop', badgeText: 'RECORD STOP', subText: 'Vinyl Stop · 0.85s', category: 'GIF', subStyle: 'graphic', gifStyle: 'vinyl_spin', variant: 'sound', loopMotion: 'swing', bgHex: '#111827', accentHex: '#34d399', sfxId: 'vinyl_spin', sfxLabel: 'Vinyl Stop', sfxCat: 'Transitions', sfxDurationSec: 0.85, keywords: ['vinyl', 'stop', 'scratch', 'music', 'sound'] },
  { id: 'snd_type_verified', emoji: '⌨️', label: 'Type Click', badgeText: 'VERIFIED ✓', subText: 'Type Click · 0.4s', category: 'Social', subStyle: 'graphic', gifStyle: 'verified_tick', variant: 'sound', loopMotion: 'pulse', bgHex: '#064e3b', accentHex: '#34d399', sfxId: 'keyboard_clk', sfxLabel: 'Type Click', sfxCat: 'Pop & UI', sfxDurationSec: 0.4, keywords: ['type', 'click', 'keyboard', 'verified', 'sound'] },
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
  { id: 'editorial_clean', label: 'Editorial' },
  { id: 'serif_classic', label: 'Serif' },
  { id: 'handwritten', label: 'Script' },
  { id: 'mono_code', label: 'Mono HUD' },
  { id: 'neon_tech', label: 'Tech Wide' },
  { id: 'condensed_impact', label: 'Display' },
  { id: 'airy_light', label: 'Airy' },
  { id: 'condensed_tall', label: 'Tall Caps' },
  { id: 'rounded_soft', label: 'Soft Sans' },
  { id: 'vintage_serif', label: 'Vintage' },
  { id: 'typewriter_mono', label: 'Typewriter' },
  { id: 'headline_heavy', label: 'Headline' },
  { id: 'luxury_thin', label: 'Luxury' },
  { id: 'comic_bold', label: 'Comic Bold' },
  { id: 'minimal_mono', label: 'Clean Mono' },
];

export const OVERLAY_SIZE_OPTIONS: Array<{ id: string; size: number; label: string }> = [
  { id: 'sm', size: 12, label: 'S' },
  { id: 'md', size: 16, label: 'M' },
  { id: 'lg', size: 22, label: 'L' },
  { id: 'xl', size: 30, label: 'XL' },
  { id: 'xxl', size: 40, label: 'XXL' },
];

export const OVERLAY_BG_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'glass', label: 'Glass' },
  { id: 'aurora_glass', label: 'Aurora' },
  { id: 'neon_glow', label: 'Neon Glow' },
  { id: 'cyber_frame', label: 'Cyber' },
  { id: 'outline_stroke', label: 'Outline' },
  { id: 'brutalist_box', label: 'Brutalist' },
  { id: 'pastel_pill', label: 'Soft Pill' },
  { id: 'sunset_glow', label: 'Sunset' },
  { id: 'block_3d', label: '3D Block' },
  { id: 'highlight_pop', label: 'Highlight' },
  { id: 'gold_luxury', label: 'Gold Luxe' },
  { id: 'pill_dark', label: 'Dark Pill' },
  { id: 'solid_neon', label: 'Solid Pop' },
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
  '#000000',
];

export type TextStyleCategory =
  | 'All'
  | 'Trending'
  | 'WordArt'
  | '3D & Pop'
  | 'Neon'
  | 'Minimal'
  | 'Editorial'
  | 'Social'
  | 'Gradient';

export const TEXT_STYLE_CATEGORIES: TextStyleCategory[] = [
  'All',
  'Trending',
  'WordArt',
  '3D & Pop',
  'Neon',
  'Minimal',
  'Editorial',
  'Social',
  'Gradient',
];

export interface TextGradientPreset {
  id: string;
  label: string;
  colors: [string, string];
}

export const TEXT_GRADIENT_PRESETS: TextGradientPreset[] = [
  { id: 'sunset_coral', label: 'Sunset', colors: ['#fb7185', '#facc15'] },
  { id: 'cyber_cyan', label: 'Cyber', colors: ['#22d3ee', '#818cf8'] },
  { id: 'gold_champagne', label: 'Gold', colors: ['#fef08a', '#d97706'] },
  { id: 'emerald_mint', label: 'Mint', colors: ['#34d399', '#38bdf8'] },
  { id: 'rose_violet', label: 'Velvet', colors: ['#f472b6', '#a855f7'] },
  { id: 'obsidian_chrome', label: 'Chrome', colors: ['#ffffff', '#94a3b8'] },
  { id: 'peach_amber', label: 'Peach', colors: ['#fdba74', '#f43f5e'] },
  { id: 'aurora_ice', label: 'Aurora', colors: ['#a5f3fc', '#c084fc'] },
  { id: 'crimson_fire', label: 'Inferno', colors: ['#ef4444', '#f97316'] },
  { id: 'royal_indigo', label: 'Royal', colors: ['#60a5fa', '#c084fc'] },
  { id: 'lime_surge', label: 'Lime', colors: ['#bef264', '#10b981'] },
  { id: 'berry_pop', label: 'Berry', colors: ['#f43f5e', '#ec4899'] },
  { id: 'neon_teal', label: 'Teal', colors: ['#2dd4bf', '#3b82f6'] },
  { id: 'obsidian_gold', label: 'Bronze', colors: ['#fde68a', '#92400e'] },
  { id: 'cotton_candy', label: 'Candy', colors: ['#f9a8d4', '#93c5fd'] },
  { id: 'electric_lime', label: 'Volt', colors: ['#d9f99d', '#22d3ee'] },
  { id: 'mango_punch', label: 'Mango', colors: ['#fde047', '#f97316'] },
  { id: 'midnight_blue', label: 'Midnight', colors: ['#38bdf8', '#1d4ed8'] },
  { id: 'rose_gold', label: 'Rose Gold', colors: ['#fda4af', '#fbbf24'] },
  { id: 'platinum_ice', label: 'Platinum', colors: ['#f8fafc', '#64748b'] },
];

export interface TextLabelShapeOption {
  id: string;
  label: string;
  bgStyle: string;
  defaultColor: string;
  defaultOpacity: number;
  defaultRadius: number;
}

export const TEXT_LABEL_SHAPES: TextLabelShapeOption[] = [
  { id: 'none', label: 'None', bgStyle: 'none', defaultColor: 'transparent', defaultOpacity: 0, defaultRadius: 0 },
  { id: 'pill', label: 'Pill', bgStyle: 'pill_dark', defaultColor: '#090d16', defaultOpacity: 0.85, defaultRadius: 99 },
  { id: 'rounded', label: 'Rounded', bgStyle: 'pill_dark', defaultColor: '#090d16', defaultOpacity: 0.88, defaultRadius: 10 },
  { id: 'sharp', label: 'Sharp', bgStyle: 'brutalist_box', defaultColor: '#f8fafc', defaultOpacity: 0.96, defaultRadius: 2 },
  { id: 'glass', label: 'Glass', bgStyle: 'glass', defaultColor: '#ffffff', defaultOpacity: 0.18, defaultRadius: 14 },
  { id: 'outline', label: 'Frame', bgStyle: 'cyber_frame', defaultColor: '#090d16', defaultOpacity: 0.65, defaultRadius: 8 },
  { id: 'marker', label: 'Marker', bgStyle: 'highlight_pop', defaultColor: '#facc15', defaultOpacity: 0.96, defaultRadius: 5 },
  { id: 'block_3d', label: '3D Block', bgStyle: 'block_3d', defaultColor: '#7c3aed', defaultOpacity: 1.0, defaultRadius: 8 },
  { id: 'bubble', label: 'Bubble', bgStyle: 'pastel_pill', defaultColor: '#3b82f6', defaultOpacity: 0.95, defaultRadius: 20 },
  { id: 'tape', label: 'Tape', bgStyle: 'comic_pop', defaultColor: '#facc15', defaultOpacity: 0.98, defaultRadius: 4 },
];

export interface TextStyleCombo {
  id: string;
  label: string;
  category: Exclude<TextStyleCategory, 'All'>;
  sample: string;
  fontStyle: string;
  bgStyle: string;
  color: string;
  gradientColors?: [string, string];
  gradientAngle?: number;
  letterSpacing: number;
  previewBg: string;
  shadow?: boolean;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOpacity?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  strokeColor?: string;
  strokeWidth?: number;
  outerStrokeColor?: string;
  outerStrokeWidth?: number;
  glowColor?: string;
  glowIntensity?: number;
  extrudeDepth?: number;
  extrudeColor?: string;
  glitchOffset?: number;
  labelColor?: string;
  labelOpacity?: number;
  labelBorderColor?: string;
  labelBorderWidth?: number;
  pillRadius?: number;
  textCase?: 'none' | 'uppercase' | 'lowercase';
}

export const TEXT_STYLE_COMBOS: TextStyleCombo[] = [
  // Trending
  {
    id: 'frosted_hud',
    label: 'Studio Glass',
    category: 'Trending',
    sample: 'Studio',
    fontStyle: 'editorial_clean',
    bgStyle: 'glass',
    color: '#ffffff',
    letterSpacing: 0.4,
    previewBg: '#1e293b',
    labelColor: '#ffffff',
    labelOpacity: 0.18,
    pillRadius: 99,
    shadow: true,
    shadowColor: '#000000',
    shadowBlur: 4,
    shadowOpacity: 0.35,
    shadowOffsetX: 0,
    shadowOffsetY: 2,
  },
  {
    id: 'bold_caption',
    label: 'Creator Punch',
    category: 'Trending',
    sample: 'BOLD',
    fontStyle: 'condensed_impact',
    bgStyle: 'none',
    color: '#ffffff',
    letterSpacing: 0.8,
    previewBg: '#0f172a',
    strokeColor: '#020617',
    strokeWidth: 3,
    shadow: true,
    shadowColor: '#000000',
    shadowBlur: 6,
    shadowOpacity: 0.85,
    shadowOffsetX: 0,
    shadowOffsetY: 3,
    textCase: 'uppercase',
  },
  {
    id: 'highlight_yellow',
    label: 'Marker Tag',
    category: 'Trending',
    sample: 'FOCUS',
    fontStyle: 'bold_sans',
    bgStyle: 'highlight_pop',
    color: '#090d16',
    letterSpacing: 0.4,
    previewBg: '#111827',
    labelColor: '#facc15',
    labelOpacity: 0.98,
    pillRadius: 6,
    shadow: false,
  },
  {
    id: 'creator_gold',
    label: 'Luxe Gold',
    category: 'Trending',
    sample: 'LUXE',
    fontStyle: 'serif_classic',
    bgStyle: 'none',
    color: '#fde68a',
    gradientColors: ['#fef08a', '#d97706'],
    letterSpacing: 1.4,
    previewBg: '#1c1917',
    shadow: true,
    shadowColor: '#000000',
    shadowBlur: 8,
    shadowOpacity: 0.8,
    shadowOffsetX: 0,
    shadowOffsetY: 2,
  },

  // Minimal
  {
    id: 'minimal_swiss',
    label: 'Swiss Clean',
    category: 'Minimal',
    sample: '01 · EDIT',
    fontStyle: 'editorial_clean',
    bgStyle: 'none',
    color: '#f8fafc',
    letterSpacing: 1.8,
    previewBg: '#0f172a',
    shadow: true,
    shadowColor: '#000000',
    shadowBlur: 4,
    shadowOpacity: 0.6,
    shadowOffsetX: 0,
    shadowOffsetY: 1,
  },
  {
    id: 'cinema_sub',
    label: 'Cinema Sub',
    category: 'Minimal',
    sample: 'Film',
    fontStyle: 'airy_light',
    bgStyle: 'none',
    color: '#f8fafc',
    letterSpacing: 2.2,
    previewBg: '#111827',
    strokeColor: '#020617',
    strokeWidth: 1.5,
    shadow: true,
    shadowColor: '#000000',
    shadowBlur: 6,
    shadowOpacity: 0.85,
    shadowOffsetX: 0,
    shadowOffsetY: 2,
  },
  {
    id: 'mono_hud',
    label: 'Timecode',
    category: 'Minimal',
    sample: '00:24',
    fontStyle: 'mono_code',
    bgStyle: 'pill_dark',
    color: '#34d399',
    letterSpacing: 1.1,
    previewBg: '#061a14',
    labelColor: '#020617',
    labelOpacity: 0.86,
    strokeColor: '#34d399',
    pillRadius: 6,
  },
  {
    id: 'hollow_outline',
    label: 'Crisp Outline',
    category: 'Minimal',
    sample: 'MODERN',
    fontStyle: 'condensed_impact',
    bgStyle: 'none',
    color: '#ffffff',
    letterSpacing: 1.2,
    previewBg: '#090d16',
    strokeColor: '#38bdf8',
    strokeWidth: 2.5,
    textCase: 'uppercase',
  },

  // Neon
  {
    id: 'cyber_pulse',
    label: 'Cyber Neon',
    category: 'Neon',
    sample: 'CYBER',
    fontStyle: 'neon_tech',
    bgStyle: 'cyber_frame',
    color: '#22d3ee',
    letterSpacing: 1.2,
    previewBg: '#091526',
    labelColor: '#08162a',
    labelOpacity: 0.88,
    strokeColor: '#22d3ee',
    strokeWidth: 1,
    shadow: true,
    shadowColor: '#22d3ee',
    shadowBlur: 12,
    shadowOpacity: 0.9,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    pillRadius: 8,
  },
  {
    id: 'vapor_chrome',
    label: 'Vapor Glow',
    category: 'Neon',
    sample: 'DREAM',
    fontStyle: 'neon_tech',
    bgStyle: 'none',
    color: '#f472b6',
    letterSpacing: 1.4,
    previewBg: '#2e1065',
    strokeColor: '#fdf2f8',
    strokeWidth: 1.2,
    shadow: true,
    shadowColor: '#ec4899',
    shadowBlur: 14,
    shadowOpacity: 0.95,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
  },
  {
    id: 'electric_lime',
    label: 'Volt Glow',
    category: 'Neon',
    sample: 'VOLT',
    fontStyle: 'condensed_impact',
    bgStyle: 'none',
    color: '#bef264',
    letterSpacing: 1.0,
    previewBg: '#052e16',
    strokeColor: '#14532d',
    strokeWidth: 2,
    shadow: true,
    shadowColor: '#84cc16',
    shadowBlur: 12,
    shadowOpacity: 0.9,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    textCase: 'uppercase',
  },

  // Editorial
  {
    id: 'editorial_serif',
    label: 'Vogue Serif',
    category: 'Editorial',
    sample: 'VOGUE',
    fontStyle: 'serif_classic',
    bgStyle: 'gold_luxury',
    color: '#fde68a',
    letterSpacing: 1.5,
    previewBg: '#1c1917',
    labelColor: '#181208',
    labelOpacity: 0.92,
    shadow: true,
    shadowColor: '#000000',
    shadowBlur: 6,
    shadowOpacity: 0.65,
    shadowOffsetX: 0,
    shadowOffsetY: 2,
    pillRadius: 8,
  },
  {
    id: 'brutalist_ink',
    label: 'Brutalist',
    category: 'Editorial',
    sample: 'RAW 01',
    fontStyle: 'condensed_impact',
    bgStyle: 'brutalist_box',
    color: '#090d16',
    letterSpacing: 0.8,
    previewBg: '#1e293b',
    labelColor: '#f8fafc',
    labelOpacity: 0.98,
    strokeColor: '#090d16',
    pillRadius: 3,
    textCase: 'uppercase',
  },
  {
    id: 'rose_script',
    label: 'Silk Script',
    category: 'Editorial',
    sample: 'Velvet',
    fontStyle: 'handwritten',
    bgStyle: 'none',
    color: '#fbcfe8',
    letterSpacing: 0.6,
    previewBg: '#4c0519',
    shadow: true,
    shadowColor: '#831843',
    shadowBlur: 8,
    shadowOpacity: 0.85,
    shadowOffsetX: 1,
    shadowOffsetY: 2,
  },

  // Social
  {
    id: 'pastel_cloud',
    label: 'Soft Cloud',
    category: 'Social',
    sample: 'Daily',
    fontStyle: 'editorial_clean',
    bgStyle: 'pastel_pill',
    color: '#1e293b',
    letterSpacing: 0.5,
    previewBg: '#312e81',
    labelColor: '#e0e7ff',
    labelOpacity: 0.96,
    strokeColor: '#a5b4fc',
    pillRadius: 99,
  },
  {
    id: 'block_punch',
    label: 'Kinetic 3D',
    category: 'Social',
    sample: 'HYPE!',
    fontStyle: 'condensed_impact',
    bgStyle: 'block_3d',
    color: '#fef08a',
    letterSpacing: 0.6,
    previewBg: '#1e1b4b',
    labelColor: '#7c3aed',
    labelOpacity: 1.0,
    strokeColor: '#090d16',
    strokeWidth: 2,
    shadow: true,
    shadowColor: '#090d16',
    shadowBlur: 0,
    shadowOpacity: 0.95,
    shadowOffsetX: 3,
    shadowOffsetY: 3,
    pillRadius: 8,
  },
  {
    id: 'emerald_badge',
    label: 'Mint Pill',
    category: 'Social',
    sample: 'LIVE',
    fontStyle: 'bold_sans',
    bgStyle: 'solid_neon',
    color: '#064e3b',
    letterSpacing: 0.9,
    previewBg: '#022c22',
    labelColor: '#34d399',
    labelOpacity: 0.96,
    pillRadius: 99,
  },
  {
    id: 'sunset_amber',
    label: 'Warm Tag',
    category: 'Social',
    sample: 'GOLDEN',
    fontStyle: 'bold_sans',
    bgStyle: 'sunset_glow',
    color: '#fef08a',
    letterSpacing: 0.9,
    previewBg: '#431407',
    labelColor: '#431407',
    labelOpacity: 0.9,
    strokeColor: '#fb923c',
    pillRadius: 12,
  },

  // Gradient
  {
    id: 'grad_sunset',
    label: 'Sunset Grad',
    category: 'Gradient',
    sample: 'SUNSET',
    fontStyle: 'condensed_impact',
    bgStyle: 'none',
    color: '#fb7185',
    gradientColors: ['#fb7185', '#facc15'],
    letterSpacing: 1.0,
    previewBg: '#1e1b4b',
    strokeColor: '#090d16',
    strokeWidth: 2,
    shadow: true,
    shadowColor: '#000000',
    shadowBlur: 8,
    shadowOpacity: 0.75,
    shadowOffsetX: 0,
    shadowOffsetY: 2,
    textCase: 'uppercase',
  },
  {
    id: 'grad_aurora',
    label: 'Aurora Grad',
    category: 'Gradient',
    sample: 'AURORA',
    fontStyle: 'airy_light',
    bgStyle: 'aurora_glass',
    color: '#a5f3fc',
    gradientColors: ['#a5f3fc', '#c084fc'],
    letterSpacing: 1.4,
    previewBg: '#1e1b4b',
    labelColor: '#312e81',
    labelOpacity: 0.75,
    strokeColor: '#818cf8',
    pillRadius: 16,
  },
  {
    id: 'grad_cyber',
    label: 'Cyber Grad',
    category: 'Gradient',
    sample: 'FUTURE',
    fontStyle: 'neon_tech',
    bgStyle: 'none',
    color: '#22d3ee',
    gradientColors: ['#22d3ee', '#818cf8'],
    letterSpacing: 1.3,
    previewBg: '#090d16',
    strokeColor: '#020617',
    strokeWidth: 2,
    shadow: true,
    shadowColor: '#38bdf8',
    shadowBlur: 10,
    shadowOpacity: 0.75,
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    textCase: 'uppercase',
  },
  {
    id: 'grad_chrome',
    label: 'Silver Chrome',
    category: 'Gradient',
    sample: 'CHROME',
    fontStyle: 'bold_sans',
    bgStyle: 'none',
    color: '#ffffff',
    gradientColors: ['#ffffff', '#94a3b8'],
    gradientAngle: 90,
    letterSpacing: 1.2,
    previewBg: '#0f172a',
    strokeColor: '#020617',
    strokeWidth: 2.5,
    shadow: true,
    shadowColor: '#000000',
    shadowBlur: 6,
    shadowOpacity: 0.85,
    shadowOffsetX: 0,
    shadowOffsetY: 3,
    textCase: 'uppercase',
  },

  // WordArt (CapCut / YouTube Sticker Cutout & Chromatic)
  {
    id: 'sticker_cutout',
    label: 'Sticker Pop',
    category: 'WordArt',
    sample: 'VIRAL',
    fontStyle: 'condensed_impact',
    bgStyle: 'none',
    color: '#facc15',
    letterSpacing: 0.8,
    previewBg: '#1e1b4b',
    strokeColor: '#020617',
    strokeWidth: 2.5,
    outerStrokeColor: '#ffffff',
    outerStrokeWidth: 5.5,
    shadow: true,
    shadowColor: '#000000',
    shadowBlur: 8,
    shadowOpacity: 0.8,
    shadowOffsetX: 0,
    shadowOffsetY: 3,
    textCase: 'uppercase',
  },
  {
    id: 'double_outline_pink',
    label: 'Bubblegum',
    category: 'WordArt',
    sample: 'BOOM',
    fontStyle: 'condensed_impact',
    bgStyle: 'none',
    color: '#ffffff',
    gradientColors: ['#fbcfe8', '#f472b6'],
    letterSpacing: 0.8,
    previewBg: '#3b0764',
    strokeColor: '#831843',
    strokeWidth: 2.5,
    outerStrokeColor: '#ffffff',
    outerStrokeWidth: 5,
    textCase: 'uppercase',
  },
  {
    id: 'chromatic_glitch',
    label: 'VHS Split',
    category: 'WordArt',
    sample: 'GLITCH',
    fontStyle: 'condensed_impact',
    bgStyle: 'none',
    color: '#ffffff',
    letterSpacing: 1.5,
    previewBg: '#090d16',
    glitchOffset: 2.5,
    textCase: 'uppercase',
  },

  // 3D & Pop (Stacked Extrude)
  {
    id: 'retro_3d_gold',
    label: '3D Retro',
    category: '3D & Pop',
    sample: 'EPIC',
    fontStyle: 'condensed_impact',
    bgStyle: 'none',
    color: '#fef08a',
    letterSpacing: 1.0,
    previewBg: '#1e1b4b',
    strokeColor: '#090d16',
    strokeWidth: 2,
    extrudeDepth: 4,
    extrudeColor: '#dc2626',
    textCase: 'uppercase',
  },
  {
    id: 'arcade_3d_cyan',
    label: '3D Arcade',
    category: '3D & Pop',
    sample: 'LEVEL 1',
    fontStyle: 'bold_sans',
    bgStyle: 'none',
    color: '#ffffff',
    letterSpacing: 0.9,
    previewBg: '#0f172a',
    strokeColor: '#020617',
    strokeWidth: 1.8,
    extrudeDepth: 4,
    extrudeColor: '#3b82f6',
    textCase: 'uppercase',
  },
  {
    id: 'comic_3d_purple',
    label: 'Comic Pop',
    category: '3D & Pop',
    sample: 'POW!',
    fontStyle: 'condensed_impact',
    bgStyle: 'none',
    color: '#facc15',
    letterSpacing: 0.8,
    previewBg: '#2e1065',
    strokeColor: '#020617',
    strokeWidth: 2.2,
    extrudeDepth: 5,
    extrudeColor: '#7c3aed',
    textCase: 'uppercase',
  },
  {
    id: 'comic_bubble_bam',
    label: 'Comic BAM',
    category: 'WordArt',
    sample: 'BAM!',
    fontStyle: 'condensed_impact',
    bgStyle: 'comic_pop',
    color: '#090d16',
    letterSpacing: 0.9,
    previewBg: '#1e1b4b',
    labelColor: '#facc15',
    labelOpacity: 1.0,
    labelBorderColor: '#020617',
    labelBorderWidth: 2,
    pillRadius: 14,
    textCase: 'uppercase',
  },
  {
    id: 'neon_toxic',
    label: 'Hyper Neon',
    category: 'Neon',
    sample: 'HYPER',
    fontStyle: 'neon_tech',
    bgStyle: 'none',
    color: '#ffffff',
    letterSpacing: 1.5,
    previewBg: '#090d16',
    strokeColor: '#ec4899',
    strokeWidth: 1.8,
    glowColor: '#ec4899',
    glowIntensity: 15,
    textCase: 'uppercase',
  },
  {
    id: 'vlog_tokyo',
    label: 'Travel Vlog',
    category: 'Social',
    sample: 'DAY 01',
    fontStyle: 'editorial_clean',
    bgStyle: 'pill_dark',
    color: '#ffffff',
    letterSpacing: 1.6,
    previewBg: '#0f172a',
    labelColor: '#090d16',
    labelOpacity: 0.82,
    labelBorderColor: '#38bdf8',
    labelBorderWidth: 1.2,
    pillRadius: 99,
    textCase: 'uppercase',
  },
  {
    id: 'grad_inferno',
    label: 'Inferno',
    category: 'Gradient',
    sample: 'FIRE',
    fontStyle: 'condensed_impact',
    bgStyle: 'none',
    color: '#ef4444',
    gradientColors: ['#ef4444', '#facc15'],
    gradientAngle: 90,
    letterSpacing: 1.1,
    previewBg: '#1c0a09',
    strokeColor: '#090d16',
    strokeWidth: 2.5,
    outerStrokeColor: '#ffffff',
    outerStrokeWidth: 4.5,
    textCase: 'uppercase',
  },
  {
    id: 'podcast_bold_pro',
    label: 'Podcast Pro',
    category: 'Trending',
    sample: 'PODCAST',
    fontStyle: 'bold_sans',
    bgStyle: 'pill_dark',
    color: '#facc15',
    letterSpacing: 0.7,
    previewBg: '#0f172a',
    labelColor: '#020617',
    labelOpacity: 0.9,
    labelBorderColor: '#facc15',
    labelBorderWidth: 1.5,
    pillRadius: 10,
    textCase: 'uppercase',
  },
  {
    id: 'mr_beast_pop',
    label: 'Viral Impact',
    category: 'Trending',
    sample: 'WIN $1K',
    fontStyle: 'condensed_impact',
    bgStyle: 'none',
    color: '#ffffff',
    letterSpacing: 0.8,
    previewBg: '#1e293b',
    strokeColor: '#020617',
    strokeWidth: 3.5,
    shadow: true,
    shadowColor: '#000000',
    shadowBlur: 4,
    shadowOpacity: 0.9,
    shadowOffsetX: 2,
    shadowOffsetY: 3,
    textCase: 'uppercase',
  },
  {
    id: 'atelier_minimal',
    label: 'Atelier',
    category: 'Editorial',
    sample: 'ATELIER',
    fontStyle: 'vintage_serif',
    bgStyle: 'none',
    color: '#fef3c7',
    letterSpacing: 2.4,
    previewBg: '#1c1917',
    shadow: true,
    shadowColor: '#000000',
    shadowBlur: 6,
    shadowOpacity: 0.65,
    shadowOffsetX: 0,
    shadowOffsetY: 2,
    textCase: 'uppercase',
  },
  {
    id: 'cyber_grid_hud',
    label: 'HUD Frame',
    category: 'Neon',
    sample: 'REC 01',
    fontStyle: 'mono_code',
    bgStyle: 'cyber_frame',
    color: '#38bdf8',
    letterSpacing: 1.4,
    previewBg: '#08162a',
    labelColor: '#08162a',
    labelOpacity: 0.9,
    labelBorderColor: '#38bdf8',
    labelBorderWidth: 1.5,
    glowColor: '#38bdf8',
    glowIntensity: 8,
    pillRadius: 4,
    textCase: 'uppercase',
  },
  {
    id: 'tokyo_neon_pink',
    label: 'Tokyo Neon',
    category: 'Neon',
    sample: 'TOKYO',
    fontStyle: 'condensed_impact',
    bgStyle: 'none',
    color: '#ffffff',
    letterSpacing: 1.6,
    previewBg: '#1e0b36',
    strokeColor: '#f43f5e',
    strokeWidth: 2,
    glowColor: '#f43f5e',
    glowIntensity: 14,
    textCase: 'uppercase',
  },
  {
    id: 'gold_stamp_luxe',
    label: 'Gold Stamp',
    category: 'Editorial',
    sample: 'EST. 26',
    fontStyle: 'serif_classic',
    bgStyle: 'pill_dark',
    color: '#fde68a',
    gradientColors: ['#fef08a', '#d97706'],
    letterSpacing: 2.0,
    previewBg: '#1c1917',
    labelColor: '#0c0a09',
    labelOpacity: 0.92,
    labelBorderColor: '#d97706',
    labelBorderWidth: 1.5,
    pillRadius: 6,
    textCase: 'uppercase',
  },
  {
    id: 'coral_pop_3d',
    label: 'Coral 3D',
    category: '3D & Pop',
    sample: 'WOW!',
    fontStyle: 'condensed_impact',
    bgStyle: 'none',
    color: '#ffffff',
    letterSpacing: 0.9,
    previewBg: '#4c0519',
    strokeColor: '#020617',
    strokeWidth: 2,
    extrudeDepth: 5,
    extrudeColor: '#f43f5e',
    textCase: 'uppercase',
  },
  {
    id: 'mint_frosted_pill',
    label: 'Mint Frost',
    category: 'Minimal',
    sample: 'Fresh',
    fontStyle: 'rounded_soft',
    bgStyle: 'glass',
    color: '#a7f3d0',
    letterSpacing: 0.6,
    previewBg: '#064e3b',
    labelColor: '#ffffff',
    labelOpacity: 0.14,
    labelBorderColor: '#6ee7b7',
    labelBorderWidth: 1,
    pillRadius: 99,
  },
  {
    id: 'crimson_sticker',
    label: 'Alert Tag',
    category: 'WordArt',
    sample: 'NEW!',
    fontStyle: 'condensed_impact',
    bgStyle: 'none',
    color: '#ef4444',
    letterSpacing: 1.0,
    previewBg: '#090d16',
    strokeColor: '#020617',
    strokeWidth: 2.5,
    outerStrokeColor: '#ffffff',
    outerStrokeWidth: 5.5,
    textCase: 'uppercase',
  },
  {
    id: 'solar_flare_grad',
    label: 'Solar Grad',
    category: 'Gradient',
    sample: 'SOLAR',
    fontStyle: 'bold_sans',
    bgStyle: 'none',
    color: '#fde047',
    gradientColors: ['#fde047', '#f97316'],
    gradientAngle: 45,
    letterSpacing: 1.2,
    previewBg: '#271204',
    strokeColor: '#090d16',
    strokeWidth: 2,
    textCase: 'uppercase',
  },
  {
    id: 'midnight_glass_sub',
    label: 'Midnight',
    category: 'Minimal',
    sample: 'CHAPTER 1',
    fontStyle: 'airy_light',
    bgStyle: 'pill_dark',
    color: '#e2e8f0',
    letterSpacing: 2.2,
    previewBg: '#020617',
    labelColor: '#0f172a',
    labelOpacity: 0.78,
    pillRadius: 8,
    textCase: 'uppercase',
  },
  {
    id: 'emerald_3d_pop',
    label: 'Emerald 3D',
    category: '3D & Pop',
    sample: 'GO!',
    fontStyle: 'condensed_impact',
    bgStyle: 'none',
    color: '#d9f99d',
    letterSpacing: 1.0,
    previewBg: '#022c22',
    strokeColor: '#020617',
    strokeWidth: 2,
    extrudeDepth: 4,
    extrudeColor: '#10b981',
    textCase: 'uppercase',
  },
  {
    id: 'candy_grad_pop',
    label: 'Candy Pop',
    category: 'Gradient',
    sample: 'SWEET',
    fontStyle: 'rounded_soft',
    bgStyle: 'none',
    color: '#f9a8d4',
    gradientColors: ['#f9a8d4', '#93c5fd'],
    letterSpacing: 0.8,
    previewBg: '#1e1b4b',
    strokeColor: '#1e1b4b',
    strokeWidth: 2,
    textCase: 'uppercase',
  },
  {
    id: 'reel_hook_yellow',
    label: 'Reel Hook',
    category: 'Social',
    sample: 'WATCH',
    fontStyle: 'condensed_impact',
    bgStyle: 'highlight_pop',
    color: '#090d16',
    letterSpacing: 0.6,
    previewBg: '#0f172a',
    labelColor: '#facc15',
    labelOpacity: 1.0,
    pillRadius: 6,
    textCase: 'uppercase',
  },
];

export const TEXT_ANIM_IN_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'fade', label: 'Fade In' },
  { id: 'pop', label: 'Pop In' },
  { id: 'elastic_zoom', label: 'Zoom Snap' },
  { id: 'kinetic_drop', label: 'Drop Slam' },
  { id: 'drop_bounce', label: 'Drop Bounce' },
  { id: 'slide_up', label: 'Slide Up' },
  { id: 'slide_down', label: 'Slide Down' },
  { id: 'slide_left', label: 'Slide Left' },
  { id: 'slide_right', label: 'Slide Right' },
  { id: 'expand_in', label: 'Expand' },
  { id: 'blur_in', label: 'Blur Focus' },
  { id: 'glitch_in', label: 'Glitch In' },
  { id: 'typewriter', label: 'Typewriter' },
  { id: 'tracking', label: 'Reveal' },
  { id: 'roll_in', label: 'Flip Roll' },
  { id: 'swing_in', label: 'Swing In' },
  { id: 'bounce', label: 'Spring' },
  { id: 'rotate_in', label: 'Spin In' },
  { id: 'elastic_drop', label: 'Elastic Drop' },
  { id: 'flash_in', label: 'Flash In' },
  { id: 'zoom_blur', label: 'Zoom Blur' },
];

export const TEXT_ANIM_OUT_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'fade_out', label: 'Fade Out' },
  { id: 'pop_out', label: 'Pop Out' },
  { id: 'zoom_out', label: 'Zoom Out' },
  { id: 'shrink_out', label: 'Shrink' },
  { id: 'slide_down_out', label: 'Slide Down' },
  { id: 'slide_up_out', label: 'Slide Up' },
  { id: 'slide_left_out', label: 'Slide Left' },
  { id: 'slide_right_out', label: 'Slide Right' },
  { id: 'slide_bounce_out', label: 'Bounce Out' },
  { id: 'wipe_out', label: 'Wipe Out' },
  { id: 'flip_out', label: 'Flip Out' },
  { id: 'swing_out', label: 'Swing Out' },
  { id: 'glitch_out', label: 'Glitch Out' },
  { id: 'dissolve_out', label: 'Dissolve' },
];

export const TEXT_ANIM_LOOP_OPTIONS: Array<{ id: string; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'pulse', label: 'Pulse' },
  { id: 'zoom_pulse', label: 'Zoom Pulse' },
  { id: 'heartbeat', label: 'Heartbeat' },
  { id: 'wave_float', label: 'Float' },
  { id: 'bounce_loop', label: 'Bounce' },
  { id: 'rubber_band', label: 'Rubber' },
  { id: 'glitch_flicker', label: 'RGB Glitch' },
  { id: 'neon_flash', label: 'Neon Flash' },
  { id: 'flicker', label: 'Flicker' },
  { id: 'shimmer', label: 'Shimmer' },
  { id: 'tilt_swing', label: 'Swing' },
  { id: 'vibrate', label: 'Jitter' },
  { id: 'sparkle_loop', label: 'Sparkle' },
  { id: 'pendulum', label: 'Pendulum' },
];

export const TEXT_ANIM_OPTIONS: Array<{ id: string; label: string; badge: string }> = [
  { id: 'none', label: 'Static', badge: '○' },
  { id: 'pop', label: 'Pop In', badge: '●' },
  { id: 'typewriter', label: 'Typewriter', badge: '▏' },
  { id: 'fade', label: 'Fade', badge: '◐' },
  { id: 'slide_up', label: 'Slide Up', badge: '↑' },
  { id: 'bounce', label: 'Spring', badge: '↷' },
  { id: 'pulse', label: 'Pulse', badge: '◉' },
  { id: 'glitch_flicker', label: 'Glitch', badge: '⚡' },
  { id: 'tracking', label: 'Tracking', badge: '↔' },
  { id: 'wave_float', label: 'Wave Float', badge: '∿' },
  { id: 'elastic_zoom', label: 'Elastic Snap', badge: '✦' },
  { id: 'neon_flash', label: 'Neon Flash', badge: '✧' },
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
  { id: '4:5', label: '4:5', sub: 'IG Feed' },
  { id: '3:4', label: '3:4', sub: 'Portrait' },
  { id: '1:1', label: '1:1', sub: 'Square' },
  { id: '4:3', label: '4:3', sub: 'Classic' },
  { id: '16:9', label: '16:9', sub: 'YouTube' },
  { id: '2.35:1', label: '2.35:1', sub: 'Cinema' },
  { id: '21:9', label: '21:9', sub: 'UltraWide' },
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
  { id: 'instagram_reels', emoji: '📸', label: 'Reels 9:16', ratio: '9:16' },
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
    name: 'Vertical Reels 9:16',
    badge: 'REELS',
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
  | 'Seasonal'
  | 'Trending'
  | 'Free'
  | 'My Templates'
  | 'Aesthetic'
  | 'Beat Sync'
  | 'Cinematic'
  | 'Transform'
  | 'Product & Ad'
  | 'Travel & Vlog'
  | 'Tutorial'
  | 'Gaming';

export type TemplateVisualArchetype =
  | 'festive_bokeh'
  | 'midnight_neon'
  | 'editorial_magazine'
  | 'split_glowup'
  | 'film_polaroid'
  | 'velocity_rush';

export interface ReadyVideoTemplate {
  id: string;
  title: string;
  emoji: string;
  requiredPlan?: 'free' | 'creator' | 'pro_studio';
  seasonEvent?: 'christmas' | 'new_year' | 'uttarayan' | 'diwali' | 'holi' | 'winter' | 'valentine' | 'summer';
  seasonLabel?: string;
  seasonMonths?: number[];
  seasonMonthDay?: [number, number];
  visualArchetype?: TemplateVisualArchetype;
  trendRankLabel?: string;
  contextPillText?: string;
  styleBadge?: string;
  typographyStyle?: string;
  cutPacing?: string;
  gradeSwatches?: [string, string, string];
  fontPreset?: 'bold_sans' | 'serif' | 'neon' | 'minimal';
  useGuide?: string;
  featured?: boolean;
  trending?: boolean;
  isCustom?: boolean;
  sourceType?: 'builtin' | 'opensource_feed' | 'user_custom';
  sourceLicense?: string;
  lottiePresetId?: LottiePresetId;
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
  subOverlayText?: string;
  ctaOverlayText?: string;
  stickerBadge?: {
    emoji: string;
    label: string;
    subStyle?: StickerRenderStyle;
    bgHex: string;
    accentHex: string;
  };
  gradeAdjust?: {
    brightness?: number;
    contrast?: number;
    saturation?: number;
    warmth?: number;
    vignette?: number;
    fade_matte?: number;
    highlights?: number;
  };
  subtitle: string;
  accent: string;
  prompt: string;
  slots: Array<{
    label: string;
    sec: number;
    speed: number;
    transition: string;
    animationIn?: string;
    zoomScale?: number;
    sfxCue?: string;
  }>;
}

export function getSeasonCountdownBadge(
  tpl: ReadyVideoTemplate,
  now: Date = new Date(),
): string {
  if (tpl.seasonMonthDay) {
    const [m, d] = tpl.seasonMonthDay;
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let target = new Date(now.getFullYear(), m - 1, d);
    if (target.getTime() < today.getTime()) {
      target = new Date(now.getFullYear() + 1, m - 1, d);
    }
    const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);
    if (diffDays === 0) return `${tpl.seasonLabel || 'TODAY'} · LIVE`;
    if (diffDays <= 45) return `${tpl.seasonLabel || 'UPCOMING'} · ${diffDays}d`;
  }
  return tpl.seasonLabel || tpl.styleBadge || 'SEASONAL';
}

export function isUpcomingSeasonalTemplate(
  tpl: ReadyVideoTemplate,
  now: Date = new Date(),
): boolean {
  if (tpl.category !== 'Seasonal' || !tpl.seasonMonths || tpl.seasonMonths.length === 0) {
    return false;
  }
  const curMonth = now.getMonth() + 1;
  const nextMonth = curMonth === 12 ? 1 : curMonth + 1;
  return tpl.seasonMonths.includes(curMonth) || tpl.seasonMonths.includes(nextMonth);
}

export function getSeasonalSpotlightCopy(now: Date = new Date()): {
  title: string;
  eventsLabel: string;
} {
  const m = now.getMonth() + 1;
  if (m === 12) {
    return {
      title: 'Upcoming Festival & Seasonal Reels',
      eventsLabel: '🎄 Christmas · 🎆 New Year 2027 · 🪁 Uttarayan',
    };
  }
  if (m === 1) {
    return {
      title: 'January Festival & New Year Reels',
      eventsLabel: '🎆 New Year · 🪁 Uttarayan (Makar Sankranti)',
    };
  }
  if (m === 2 || m === 3) {
    return {
      title: 'Spring & Festival Reels',
      eventsLabel: '🎨 Holi Color Splash · 🌸 Spring Glow',
    };
  }
  if (m === 10 || m === 11) {
    return {
      title: 'Festive & Holiday Reels',
      eventsLabel: '🪔 Diwali Glow · ✨ Festive Nights',
    };
  }
  return {
    title: 'Seasonal & Trending Studio Reels',
    eventsLabel: '✨ Aesthetic · Beat Sync · Festival Cuts',
  };
}

export const READY_VIDEO_TEMPLATES: ReadyVideoTemplate[] = [
  {
    id: 'tpl_christmas_cozy',
    title: 'Christmas Cozy Glow',
    emoji: '🎄',
    requiredPlan: 'free',
    seasonEvent: 'christmas',
    seasonLabel: '🎄 Dec 25',
    seasonMonths: [12],
    seasonMonthDay: [12, 25],
    visualArchetype: 'festive_bokeh',
    contextPillText: '📍 DEC 25 · WINTER MAGIC',
    styleBadge: 'FESTIVAL DROP',
    typographyStyle: 'EDITORIAL SERIF',
    cutPacing: '0.8x -> 1.25x -> 0.85x',
    gradeSwatches: ['#7f1d1d', '#14532d', '#fbbf24'],
    fontPreset: 'serif',
    useGuide: 'Add 1-3 raw clips (lights, tree, gifts, cocoa) for a warm editorial Christmas Reel.',
    featured: true,
    trending: false,
    backdropHex: ['#2c0b12', '#102a1e'],
    category: 'Seasonal',
    contentCategory: 'mini_vlog',
    clipCount: 3,
    durationSec: 12,
    aspect: '9:16',
    bpm: 90,
    songId: 'lofi_morning_03',
    songTitle: 'Warm Cassette',
    songGenre: 'Warm Acoustic',
    filterId: 'golden_hour.cube',
    filterLabel: 'Golden Hour',
    videoFx: 'sparkle_bokeh',
    captionStyle: 'aesthetic_minimal',
    visualizer: 'none',
    hookText: 'DECEMBER MAGIC ✨',
    subOverlayText: 'Cozy lights · Holiday warmth',
    ctaOverlayText: 'MERRY & BRIGHT 🎄',
    stickerBadge: {
      emoji: '🎄',
      label: '🎄 MERRY & BRIGHT',
      subStyle: 'festive',
      bgHex: '#7f1d1d',
      accentHex: '#fbbf24',
    },
    gradeAdjust: {
      brightness: 0.04,
      contrast: 1.09,
      saturation: 1.14,
      warmth: 0.24,
      vignette: 0.28,
      fade_matte: 0.08,
    },
    subtitle: 'Golden bokeh lights, 0.8x cozy slow-mo opener & editorial serif titles',
    accent: '#fbbf24',
    prompt: 'Warm holiday Reel with golden fairy lights, cozy slow-motion reveal, and festive serif titles.',
    slots: [
      { label: 'Lights Opener', sec: 3.5, speed: 0.8, transition: 'crossfade_100ms', animationIn: 'fade_in', zoomScale: 1.1, sfxCue: 'pop' },
      { label: 'Festive Moment', sec: 4.5, speed: 1.25, transition: 'light_leak', animationIn: 'ken_burns', zoomScale: 1.16, sfxCue: 'whoosh' },
      { label: 'Warm Finale', sec: 4.0, speed: 0.85, transition: 'zoom_in_pop', animationIn: 'zoom_pop', zoomScale: 1.06 },
    ],
  },
  {
    id: 'tpl_new_year_2027',
    title: 'New Year 2027 Recap',
    emoji: '🎆',
    requiredPlan: 'creator',
    seasonEvent: 'new_year',
    seasonLabel: '🎆 Dec 31',
    seasonMonths: [12, 1],
    seasonMonthDay: [12, 31],
    visualArchetype: 'midnight_neon',
    contextPillText: '2026 -> 2027 · RECAP',
    styleBadge: 'NYE COUNTDOWN',
    typographyStyle: 'BOLD KINETIC',
    cutPacing: '0.8x -> 1.6x Beat Drop',
    gradeSwatches: ['#1e1b4b', '#ec4899', '#facc15'],
    fontPreset: 'bold_sans',
    useGuide: 'Drop 1-4 raw clips of your favorite 2026 nights — syncs into a 2027 midnight drop.',
    featured: true,
    trending: false,
    backdropHex: ['#170d33', '#420a5c'],
    category: 'Seasonal',
    contentCategory: 'travel',
    clipCount: 3,
    durationSec: 12,
    aspect: '9:16',
    bpm: 134,
    songId: 'club_hype_07',
    songTitle: 'Stadium Drop',
    songGenre: 'Future Bass',
    filterId: 'vivid_stage_pop.cube',
    filterLabel: 'Vivid Pop',
    videoFx: 'light_leak',
    captionStyle: 'hormozi_punch',
    visualizer: 'bars',
    hookText: '2026 → 2027 RECAP',
    subOverlayText: 'Moments that made the year',
    ctaOverlayText: 'HELLO 2027 🥂',
    stickerBadge: {
      emoji: '🎆',
      label: '🎆 2027 ERA',
      subStyle: 'festive',
      bgHex: '#312e81',
      accentHex: '#facc15',
    },
    gradeAdjust: {
      brightness: 0.03,
      contrast: 1.15,
      saturation: 1.2,
      warmth: 0.08,
      vignette: 0.24,
    },
    subtitle: 'Midnight beat velocity ramp, golden light leaks & kinetic 2027 countdown drop',
    accent: '#facc15',
    prompt: 'High-energy New Year recap Reel transitioning from nostalgic opener into beat-synced highlights.',
    slots: [
      { label: '2026 Flashback', sec: 3.2, speed: 0.8, transition: 'hard_cut', animationIn: 'slide_up', zoomScale: 1.08, sfxCue: 'whoosh' },
      { label: 'Midnight Blitz', sec: 4.8, speed: 1.6, transition: 'flash_cut', animationIn: 'flash_in', zoomScale: 1.18, sfxCue: 'pop' },
      { label: '2027 Reveal', sec: 4.0, speed: 1.0, transition: 'zoom_in_pop', animationIn: 'zoom_pop', zoomScale: 1.12 },
    ],
  },
  {
    id: 'tpl_uttarayan_kites',
    title: 'Uttarayan Terrace Vibes',
    emoji: '🪁',
    requiredPlan: 'free',
    seasonEvent: 'uttarayan',
    seasonLabel: '🪁 Jan 14',
    seasonMonths: [12, 1],
    seasonMonthDay: [1, 14],
    visualArchetype: 'velocity_rush',
    contextPillText: '📍 ROOFTOP · JAN 14',
    styleBadge: 'KITE FESTIVAL',
    typographyStyle: 'BOLD KINETIC',
    cutPacing: '1.0x -> 1.55x -> 0.8x',
    gradeSwatches: ['#0284c7', '#f59e0b', '#fb7185'],
    fontPreset: 'bold_sans',
    useGuide: 'Add 1-3 terrace, kite-flying, or golden sky clips for a vibrant Uttarayan Reel.',
    featured: true,
    trending: false,
    backdropHex: ['#0a2e4d', '#7c2d12'],
    category: 'Seasonal',
    contentCategory: 'travel',
    clipCount: 3,
    durationSec: 12,
    aspect: '9:16',
    bpm: 106,
    songId: 'afro_lagos_24',
    songTitle: 'Lagos Sunlight',
    songGenre: 'Upbeat Groove',
    filterId: 'tropical_boost.cube',
    filterLabel: 'Tropical',
    videoFx: 'sunbeam',
    captionStyle: 'hormozi_punch',
    visualizer: 'bars',
    hookText: 'KAI PO CHE! 🪁',
    subOverlayText: 'Rooftop kites · Golden sky',
    ctaOverlayText: 'HAPPY UTTARAYAN ☀️',
    stickerBadge: {
      emoji: '🪁',
      label: '🪁 KAI PO CHE!',
      subStyle: 'festive',
      bgHex: '#0369a1',
      accentHex: '#fbbf24',
    },
    gradeAdjust: {
      brightness: 0.05,
      contrast: 1.12,
      saturation: 1.24,
      warmth: 0.16,
      highlights: 0.12,
    },
    subtitle: 'Sunlit sky color boost, terrace whip cuts & sunset slow-mo kite finish',
    accent: '#38bdf8',
    prompt: 'Vibrant Makar Sankranti / Uttarayan rooftop kite festival Reel with sunny sky pop and joyful beat cuts.',
    slots: [
      { label: 'Terrace Intro', sec: 3.5, speed: 1.0, transition: 'hard_cut', animationIn: 'slide_up', zoomScale: 1.08, sfxCue: 'whoosh' },
      { label: 'Sky Whip', sec: 4.5, speed: 1.55, transition: 'whip_pan', animationIn: 'zoom_pop', zoomScale: 1.18, sfxCue: 'pop' },
      { label: 'Sunset Slow-Mo', sec: 4.0, speed: 0.8, transition: 'crossfade_100ms', animationIn: 'ken_burns', zoomScale: 1.06 },
    ],
  },
  {
    id: 'tpl_winter_cozy_cafe',
    title: 'Winter Snow & Matcha',
    emoji: '❄️',
    requiredPlan: 'free',
    seasonEvent: 'winter',
    seasonLabel: '❄️ Winter · Dec–Jan',
    seasonMonths: [12, 1],
    visualArchetype: 'film_polaroid',
    contextPillText: '❄️ DEC MORNING · 04°C',
    styleBadge: 'WINTER DIARY',
    typographyStyle: 'EDITORIAL SERIF',
    cutPacing: '0.85x Soft Matte',
    gradeSwatches: ['#0f172a', '#64748b', '#bae6fd'],
    fontPreset: 'serif',
    useGuide: 'Add 1-3 winter walk, sweater, or hot coffee clips for an aesthetic winter story.',
    trending: false,
    backdropHex: ['#0f172a', '#1e293b'],
    category: 'Seasonal',
    contentCategory: 'mini_vlog',
    clipCount: 3,
    durationSec: 12,
    aspect: '9:16',
    bpm: 84,
    songId: 'lofi_rain_06',
    songTitle: 'Rainy Studio',
    songGenre: 'Chillhop',
    filterId: 'nordic_cool.cube',
    filterLabel: 'Nordic Frost',
    videoFx: 'cinema_grain',
    captionStyle: 'aesthetic_minimal',
    visualizer: 'none',
    hookText: 'WINTER IN FRAME ❄️',
    subOverlayText: 'Crisp air · Warm cup · Slow days',
    ctaOverlayText: 'STAY COZY ☕',
    stickerBadge: {
      emoji: '❄️',
      label: '❄️ SNOW SEASON',
      subStyle: 'ig_time',
      bgHex: '#0f172a',
      accentHex: '#bae6fd',
    },
    gradeAdjust: {
      brightness: 0.02,
      contrast: 1.06,
      saturation: 0.96,
      warmth: -0.06,
      fade_matte: 0.12,
      vignette: 0.22,
    },
    subtitle: 'Nordic matte film grade, grain texture & serene winter coffee diary pacing',
    accent: '#bae6fd',
    prompt: 'Aesthetic winter morning Reel with film grain, warm coffee steam, and calm serif typography.',
    slots: [
      { label: 'Cold Morning', sec: 4.0, speed: 0.85, transition: 'crossfade_100ms', animationIn: 'fade_in', zoomScale: 1.08, sfxCue: 'whoosh' },
      { label: 'Warm Pour', sec: 4.0, speed: 1.0, transition: 'crossfade_100ms', animationIn: 'ken_burns', zoomScale: 1.14 },
      { label: 'Cozy Outro', sec: 4.0, speed: 0.9, transition: 'crossfade_100ms', animationIn: 'fade_in', zoomScale: 1.04 },
    ],
  },
  {
    id: 'tpl_diwali_lights',
    title: 'Festive Diya & Lights',
    emoji: '🪔',
    requiredPlan: 'creator',
    seasonEvent: 'diwali',
    seasonLabel: '🪔 Festive Glow',
    seasonMonths: [10, 11],
    visualArchetype: 'festive_bokeh',
    contextPillText: '🪔 NIGHTS OF LIGHT',
    styleBadge: 'FESTIVE REEL',
    typographyStyle: 'EDITORIAL SERIF',
    cutPacing: '0.85x Golden Slow-Mo',
    gradeSwatches: ['#78350f', '#f59e0b', '#fef08a'],
    fontPreset: 'serif',
    useGuide: 'Add 1-3 festive outfit, diya, or night-light clips for a luxury studio glow.',
    trending: false,
    backdropHex: ['#291306', '#451a03'],
    category: 'Seasonal',
    contentCategory: 'fashion',
    clipCount: 3,
    durationSec: 12,
    aspect: '9:16',
    bpm: 96,
    songId: 'lofi_tokyo_09',
    songTitle: 'Shibuya Drift',
    songGenre: 'Warm Chill',
    filterId: 'kodak_2383.cube',
    filterLabel: 'Amber Print',
    videoFx: 'sparkle_bokeh',
    captionStyle: 'aesthetic_minimal',
    visualizer: 'none',
    hookText: 'NIGHTS FULL OF LIGHT ✨',
    subOverlayText: 'Festive glow · Golden hour',
    ctaOverlayText: 'FESTIVE VIBES 🪔',
    stickerBadge: {
      emoji: '🪔',
      label: '🪔 LIGHTS & GLOW',
      subStyle: 'festive',
      bgHex: '#78350f',
      accentHex: '#fde047',
    },
    gradeAdjust: {
      brightness: 0.04,
      contrast: 1.1,
      saturation: 1.15,
      warmth: 0.25,
      vignette: 0.3,
    },
    subtitle: 'Golden amber film print, bokeh shimmer & graceful slow-motion outfit reveal',
    accent: '#f59e0b',
    prompt: 'Luxury festive night Reel with warm diya highlights, serif typography, and soft shimmer bokeh.',
    slots: [
      { label: 'Glow Detail', sec: 3.5, speed: 0.85, transition: 'crossfade_100ms', animationIn: 'fade_in', zoomScale: 1.1 },
      { label: 'Outfit Turn', sec: 4.5, speed: 0.9, transition: 'zoom_in_pop', animationIn: 'ken_burns', zoomScale: 1.14, sfxCue: 'whoosh' },
      { label: 'Lights Wide', sec: 4.0, speed: 1.0, transition: 'crossfade_100ms', animationIn: 'zoom_pop', zoomScale: 1.04 },
    ],
  },
  {
    id: 'tpl_holi_splash',
    title: 'Color Splash Slow-Mo',
    emoji: '🎨',
    requiredPlan: 'pro_studio',
    seasonEvent: 'holi',
    seasonLabel: '🎨 Holi · Spring',
    seasonMonths: [2, 3],
    visualArchetype: 'velocity_rush',
    contextPillText: '🎨 SPRING COLOR DROP',
    styleBadge: 'COLOR BURST',
    typographyStyle: 'BOLD KINETIC',
    cutPacing: '1.4x -> 0.55x Slow Drop',
    gradeSwatches: ['#db2777', '#facc15', '#06b6d4'],
    fontPreset: 'bold_sans',
    useGuide: 'Pick 1-3 outdoor action clips — snaps from fast build into crisp 0.55x slow-mo burst.',
    trending: false,
    backdropHex: ['#3b0764', '#083344'],
    category: 'Seasonal',
    contentCategory: 'dancing',
    clipCount: 3,
    durationSec: 10,
    aspect: '9:16',
    bpm: 138,
    songId: 'trap_hype_02',
    songTitle: 'Creator Bounce',
    songGenre: 'Hip-Hop Trap',
    filterId: 'vivid_stage_pop.cube',
    filterLabel: 'Vivid Pop',
    videoFx: 'rgb_split',
    captionStyle: 'hormozi_punch',
    visualizer: 'bars',
    hookText: 'WAIT FOR THE COLOR DROP 🎨',
    subOverlayText: 'Spring celebration · 0.55x slow-mo',
    ctaOverlayText: 'HAPPY HOLI ✨',
    stickerBadge: {
      emoji: '🎨',
      label: '🎨 COLOR SPLASH',
      subStyle: 'festive',
      bgHex: '#be185d',
      accentHex: '#facc15',
    },
    gradeAdjust: {
      contrast: 1.16,
      saturation: 1.28,
      highlights: 0.1,
    },
    subtitle: 'Explosive slow-mo beat drop with vivid color boost & crisp flash transitions',
    accent: '#f472b6',
    prompt: 'Vibrant Holi color burst Reel ramping from fast buildup into dramatic slow-motion explosion.',
    slots: [
      { label: 'Fast Build', sec: 3.0, speed: 1.4, transition: 'hard_cut', animationIn: 'slide_left', zoomScale: 1.08, sfxCue: 'whoosh' },
      { label: 'Slow-Mo Splash', sec: 4.0, speed: 0.55, transition: 'flash_cut', animationIn: 'zoom_pop', zoomScale: 1.18, sfxCue: 'pop' },
      { label: 'Party Outro', sec: 3.0, speed: 1.15, transition: 'whip_pan', animationIn: 'bounce', zoomScale: 1.05 },
    ],
  },
  {
    id: 'tpl_ig_pov_dump',
    title: 'POV: 0.5x Aesthetic Dump',
    emoji: '📸',
    requiredPlan: 'free',
    visualArchetype: 'film_polaroid',
    trendRankLabel: '#1 VIRAL FORMAT',
    contextPillText: 'POV // 0.5X PHOTO DUMP',
    styleBadge: 'VIRAL POV',
    typographyStyle: 'MINIMAL SANS',
    cutPacing: '0.9s Rapid Beat Snap',
    gradeSwatches: ['#18181b', '#e11d48', '#fde68a'],
    fontPreset: 'minimal',
    useGuide: 'Drop 1-4 raw everyday clips — auto-chops into trendy fast 4-beat Reels dump.',
    featured: true,
    trending: true,
    backdropHex: ['#18141c', '#311229'],
    category: 'Aesthetic',
    contentCategory: 'mini_vlog',
    clipCount: 4,
    durationSec: 10,
    aspect: '9:16',
    bpm: 112,
    songId: 'pop_ukulele_05',
    songTitle: 'Morning Glow',
    songGenre: 'Indie Pop',
    filterId: 'editorial_clean.cube',
    filterLabel: 'Film Matte',
    videoFx: 'light_leak',
    captionStyle: 'aesthetic_minimal',
    visualizer: 'bars',
    hookText: 'POV: MAIN CHARACTER WEEK ✨',
    subOverlayText: 'Late nights · Coffee runs · Core memories',
    ctaOverlayText: 'SAVE THIS AUDIO ♫',
    stickerBadge: {
      emoji: '📍',
      label: '📍 GOLDEN HOUR SPOT',
      subStyle: 'ig_location',
      bgHex: '#ffffff',
      accentHex: '#e11d48',
    },
    gradeAdjust: {
      brightness: 0.03,
      contrast: 1.08,
      saturation: 1.08,
      warmth: 0.08,
      fade_matte: 0.1,
    },
    subtitle: 'Viral 4-cut photo-dump cadence with frosted location pin & film leak cuts',
    accent: '#fb7185',
    prompt: 'Trendy POV photo-dump montage with brisk beat-synced snapshots and clean aesthetic labels.',
    slots: [
      { label: '01 Snap', sec: 2.2, speed: 1.0, transition: 'hard_cut', animationIn: 'zoom_pop', zoomScale: 1.08, sfxCue: 'pop' },
      { label: '02 Vibe Cut', sec: 2.5, speed: 1.25, transition: 'whip_pan', animationIn: 'slide_left', zoomScale: 1.12, sfxCue: 'whoosh' },
      { label: '03 Hero Slow', sec: 3.0, speed: 0.85, transition: 'light_leak', animationIn: 'ken_burns', zoomScale: 1.16 },
      { label: '04 Dump End', sec: 2.3, speed: 1.1, transition: 'flash_cut', animationIn: 'bounce', zoomScale: 1.05 },
    ],
  },
  {
    id: 'tpl_travel_beat',
    title: 'Kinetic Travel Montage',
    emoji: '01',
    requiredPlan: 'creator',
    visualArchetype: 'velocity_rush',
    trendRankLabel: '#2 VELOCITY SYNC',
    contextPillText: '📍 WANDER · 128 BPM',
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
    subOverlayText: 'Teal & Amber · Speed Whip',
    ctaOverlayText: 'ADD TO BUCKET LIST ✈️',
    stickerBadge: {
      emoji: '♫',
      label: '♫ Creator Bounce · 128 BPM',
      subStyle: 'ig_music',
      bgHex: '#0f172a',
      accentHex: '#2dd4bf',
    },
    gradeAdjust: {
      contrast: 1.12,
      saturation: 1.16,
      warmth: 0.1,
      vignette: 0.18,
    },
    subtitle: 'Beat-synced teal & amber travel edit with velocity whip ramp',
    accent: '#2dd4bf',
    prompt: 'Golden hour travel story showing departure, scenic mountain pass whip transition, and sunset horizon payoff.',
    slots: [
      { label: 'Opener Shot', sec: 3.5, speed: 1.0, transition: 'hard_cut', animationIn: 'slide_up', zoomScale: 1.06, sfxCue: 'whoosh' },
      { label: 'Speed Whip', sec: 4.5, speed: 1.5, transition: 'whip_pan', animationIn: 'zoom_pop', zoomScale: 1.18, sfxCue: 'pop' },
      { label: 'Horizon Hold', sec: 4.0, speed: 1.0, transition: 'crossfade_100ms', animationIn: 'ken_burns', zoomScale: 1.08 },
    ],
  },
  {
    id: 'tpl_before_after',
    title: 'Bass-Drop Reveal Cut',
    emoji: '02',
    requiredPlan: 'free',
    visualArchetype: 'split_glowup',
    trendRankLabel: '#3 GLOW-UP DROP',
    contextPillText: 'BEFORE ⇆ AFTER FLIP',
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
    hookText: 'WAIT FOR THE SHIFT ⚡',
    subOverlayText: '0.5s beat switch · Glow-up reveal',
    ctaOverlayText: 'WHICH LOOK WINS? 🔥',
    stickerBadge: {
      emoji: '😍',
      label: 'RATE THIS FIT 😍',
      subStyle: 'ig_poll',
      bgHex: '#1e1b4b',
      accentHex: '#f472b6',
    },
    gradeAdjust: {
      contrast: 1.14,
      saturation: 1.16,
      highlights: 0.08,
    },
    subtitle: 'Clean 3.5s tension build into sharp zoom-pop transformation',
    accent: '#ec4899',
    prompt: 'Clean transformation story building suspense before cutting sharply on the bass drop to reveal the finished look.',
    slots: [
      { label: 'Before Setup', sec: 3.5, speed: 1.0, transition: 'hard_cut', animationIn: 'fade_in', zoomScale: 1.06, sfxCue: 'whoosh' },
      { label: 'After Reveal', sec: 6.5, speed: 1.0, transition: 'zoom_in_pop', animationIn: 'zoom_pop', zoomScale: 1.16, sfxCue: 'pop' },
    ],
  },
  {
    id: 'tpl_tokyo_drift',
    title: 'Midnight Neo-Cinema',
    emoji: '03',
    requiredPlan: 'pro_studio',
    visualArchetype: 'midnight_neon',
    trendRankLabel: '#4 NIGHT REEL',
    contextPillText: '02:14 AM · ANAMORPHIC',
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
    subOverlayText: 'Midnight neon · Synthwave rush',
    ctaOverlayText: 'DRIVE WITH SOUND ON 🎧',
    stickerBadge: {
      emoji: '🕒',
      label: '02:14 AM · LIVE',
      subStyle: 'ig_time',
      bgHex: '#090d16',
      accentHex: '#22d3ee',
    },
    gradeAdjust: {
      contrast: 1.18,
      saturation: 1.2,
      vignette: 0.3,
    },
    subtitle: 'Midnight neon street LUT + synthwave rhythmic speed surge',
    accent: '#22d3ee',
    prompt: 'Late-night Tokyo visual story with illuminated neon streets, crisp motion titles, and synthwave pacing.',
    slots: [
      { label: 'Street Intro', sec: 3.5, speed: 0.85, transition: 'hard_cut', animationIn: 'slide_up', zoomScale: 1.08, sfxCue: 'whoosh' },
      { label: 'Neon Rush', sec: 4.5, speed: 1.6, transition: 'whip_pan', animationIn: 'flash_in', zoomScale: 1.18, sfxCue: 'pop' },
      { label: 'Skyline Hold', sec: 4.0, speed: 1.0, transition: 'crossfade_100ms', animationIn: 'ken_burns', zoomScale: 1.06 },
    ],
  },
  {
    id: 'tpl_product_ad',
    title: 'Studio Product Launch',
    emoji: '04',
    requiredPlan: 'creator',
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
    requiredPlan: 'pro_studio',
    visualArchetype: 'velocity_rush',
    trendRankLabel: '#5 VELOCITY PHONK',
    contextPillText: '2X BEAT DROP // GYM',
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
    subOverlayText: 'Slow tension -> 2x flash drop',
    ctaOverlayText: 'LOCKED IN ⚡',
    stickerBadge: {
      emoji: '⚡',
      label: 'HIGH ENERGY // 2X',
      subStyle: 'neon',
      bgHex: '#2e1065',
      accentHex: '#e879f9',
    },
    gradeAdjust: { contrast: 1.18, saturation: 1.15, vignette: 0.28 },
    subtitle: 'Slow-to-2x velocity curve synced with crisp flash cut',
    accent: '#a855f7',
    prompt: 'High-intensity athletic velocity edit contrasting focused preparation against explosive 2x momentum.',
    slots: [
      { label: 'Slow Tension', sec: 3.0, speed: 0.75, transition: 'hard_cut', animationIn: 'fade_in', zoomScale: 1.06, sfxCue: 'whoosh' },
      { label: '2x Velocity', sec: 3.5, speed: 2.0, transition: 'flash_cut', animationIn: 'flash_in', zoomScale: 1.2, sfxCue: 'pop' },
      { label: 'Final Punch', sec: 3.5, speed: 1.0, transition: 'whip_pan', animationIn: 'zoom_pop', zoomScale: 1.08 },
    ],
  },
  {
    id: 'tpl_kinetic_ad',
    title: '4:5 Feed Explainer Reel',
    emoji: '06',
    requiredPlan: 'free',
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
    requiredPlan: 'free',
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
    requiredPlan: 'free',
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
    requiredPlan: 'creator',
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
    requiredPlan: 'creator',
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
    requiredPlan: 'free',
    visualArchetype: 'editorial_magazine',
    trendRankLabel: '#6 EDITORIAL REEL',
    contextPillText: 'VOGUE // ISSUE NO. 26',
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
    subOverlayText: '0.5x Freeze Cover -> Runway Drop',
    ctaOverlayText: 'LOOKBOOK EDITION ✨',
    stickerBadge: {
      emoji: '📷',
      label: 'MEMORIES // 01',
      subStyle: 'polaroid',
      bgHex: '#f8fafc',
      accentHex: '#18181b',
    },
    gradeAdjust: { contrast: 1.1, warmth: 0.14, fade_matte: 0.1, vignette: 0.25 },
    subtitle: 'High-fashion editorial freeze frame dropping into runway motion',
    accent: '#fbbf24',
    prompt: 'Luxury fashion editorial story opening on a poised lookbook frame before flowing into dynamic runway motion.',
    slots: [
      { label: 'Freeze Cover', sec: 2.5, speed: 0.5, transition: 'flash_cut', animationIn: 'fade_in', zoomScale: 1.06, sfxCue: 'pop' },
      { label: 'Motion Reveal', sec: 7.5, speed: 1.15, transition: 'zoom_in_pop', animationIn: 'ken_burns', zoomScale: 1.14, sfxCue: 'whoosh' },
    ],
  },
  {
    id: 'tpl_glass_hud',
    title: 'Frosted Minimalist Log',
    emoji: '12',
    requiredPlan: 'creator',
    visualArchetype: 'film_polaroid',
    trendRankLabel: '#7 GLASS VLOG',
    contextPillText: '09:00 AM · DEEP WORK',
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
    subOverlayText: 'Nordic matte · Frosted HUD',
    ctaOverlayText: 'ROUTINE CHECK ☕',
    stickerBadge: {
      emoji: '@',
      label: '@CREATOR.REEL',
      subStyle: 'ig_mention',
      bgHex: '#fdf2f8',
      accentHex: '#818cf8',
    },
    gradeAdjust: { contrast: 1.06, warmth: -0.04, fade_matte: 0.1 },
    subtitle: 'Nordic cool color grade + clean glass HUD & Tokyo Jazzhop',
    accent: '#818cf8',
    prompt: 'Clean minimalist productivity story tracking morning desk flow, espresso break, and evening reflection.',
    slots: [
      { label: 'Desk Setup', sec: 4.0, speed: 1.0, transition: 'hard_cut', animationIn: 'fade_in', zoomScale: 1.06 },
      { label: 'Coffee Pour', sec: 4.0, speed: 0.85, transition: 'crossfade_100ms', animationIn: 'ken_burns', zoomScale: 1.12, sfxCue: 'whoosh' },
      { label: 'Evening Walk', sec: 4.0, speed: 1.0, transition: 'crossfade_100ms', animationIn: 'fade_in', zoomScale: 1.04 },
    ],
  },
  {
    id: 'tpl_afro_bounce',
    title: 'Sunset Groove Cut',
    emoji: '13',
    requiredPlan: 'creator',
    visualArchetype: 'velocity_rush',
    trendRankLabel: '#8 AFRO BEAT SYNC',
    contextPillText: 'GOLDEN COAST · 106 BPM',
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
    subOverlayText: 'Afrobeats syncopated beat flip',
    ctaOverlayText: 'SUMMER STATE OF MIND 🌴',
    stickerBadge: {
      emoji: '♫',
      label: '♫ Lagos Sunlight · 106 BPM',
      subStyle: 'ig_music',
      bgHex: '#064e3b',
      accentHex: '#34d399',
    },
    gradeAdjust: { brightness: 0.04, saturation: 1.2, warmth: 0.14 },
    subtitle: 'Syncopated Afro bounce cuts with vivid tropical sunlight boost',
    accent: '#34d399',
    prompt: 'Sunlit coastal story pulsing on an Afrobeats bounce with warm golden flare and rhythmic lifestyle cuts.',
    slots: [
      { label: 'Warm Intro', sec: 3.5, speed: 1.0, transition: 'hard_cut', animationIn: 'slide_up', zoomScale: 1.06, sfxCue: 'whoosh' },
      { label: 'Groove Flip', sec: 4.5, speed: 1.25, transition: 'whip_pan', animationIn: 'zoom_pop', zoomScale: 1.15, sfxCue: 'pop' },
      { label: 'Sunset Outro', sec: 4.0, speed: 1.0, transition: 'zoom_in_pop', animationIn: 'ken_burns', zoomScale: 1.08 },
    ],
  },
  {
    id: 'tpl_gaming_clutch',
    title: 'Hyper Clutch Montage',
    emoji: '14',
    requiredPlan: 'pro_studio',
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
  {
    id: 'tpl_velocity_pro_ramp',
    title: 'Velocity Pro Speed-Ramp',
    emoji: '⚡',
    requiredPlan: 'creator',
    visualArchetype: 'velocity_rush',
    lottiePresetId: 'lottie_eq_wave',
    trendRankLabel: 'PRO RAMP',
    contextPillText: 'VELOCITY // 4-BEAT SYNC',
    styleBadge: 'SPEED RAMP',
    typographyStyle: 'BOLD KINETIC',
    cutPacing: '1.8x -> 0.55x -> 1.65x -> 0.9x',
    gradeSwatches: ['#090d16', '#06b6d4', '#f43f5e'],
    fontPreset: 'bold_sans',
    useGuide: 'Drop 1-4 action, travel, or sports clips — builds dynamic speed-ramp curves synced to beat hits.',
    featured: true,
    trending: true,
    backdropHex: ['#090d16', '#0f2942'],
    category: 'Beat Sync',
    contentCategory: 'travel',
    clipCount: 4,
    durationSec: 12,
    aspect: '9:16',
    bpm: 136,
    songId: 'trap_hype_02',
    songTitle: 'Creator Bounce',
    songGenre: 'Hip-Hop Trap',
    filterId: 'teal_orange_cinema.cube',
    filterLabel: 'Teal & Orange',
    videoFx: 'rgb_split',
    captionStyle: 'hormozi_punch',
    visualizer: 'bars',
    hookText: 'WATCH THE BEAT SWITCH ⚡',
    subOverlayText: 'Dynamic 0.55x slow-mo impact',
    ctaOverlayText: 'SAVE THIS EDIT',
    stickerBadge: {
      emoji: '⚡',
      label: '⚡ 136 BPM SYNC',
      subStyle: 'neon',
      bgHex: '#0f172a',
      accentHex: '#22d3ee',
    },
    gradeAdjust: {
      brightness: 0.02,
      contrast: 1.16,
      saturation: 1.18,
      warmth: 0.04,
      vignette: 0.24,
      highlights: 0.08,
    },
    subtitle: '4-stage velocity curve (1.8x rush into 0.55x impact drop), whip pans & chromatic split FX',
    accent: '#22d3ee',
    prompt: 'High-impact 4-beat velocity speed-ramp reel with whip-pan transitions, slow-motion drop, and teal-orange cinema grade.',
    slots: [
      { label: '01 Rush', sec: 2.4, speed: 1.8, transition: 'hard_cut', animationIn: 'zoom_pop', zoomScale: 1.12, sfxCue: 'whoosh' },
      { label: '02 Impact', sec: 3.6, speed: 0.55, transition: 'flash_cut', animationIn: 'flash_in', zoomScale: 1.2, sfxCue: 'pop' },
      { label: '03 Whip', sec: 2.8, speed: 1.65, transition: 'whip_pan', animationIn: 'slide_left', zoomScale: 1.14, sfxCue: 'whoosh' },
      { label: '04 Lock', sec: 3.2, speed: 0.9, transition: 'zoom_in_pop', animationIn: 'ken_burns', zoomScale: 1.06 },
    ],
  },
  {
    id: 'tpl_cinema_docu_master',
    title: 'Cinema Documentary 4K',
    emoji: '🎬',
    requiredPlan: 'pro_studio',
    visualArchetype: 'film_polaroid',
    lottiePresetId: 'lottie_rec_sweep',
    trendRankLabel: 'FILM MASTER',
    contextPillText: '24FPS FILM // STORY ARC',
    styleBadge: 'DIRECTOR CUT',
    typographyStyle: 'EDITORIAL SERIF',
    cutPacing: '0.85x -> 1.0x -> 1.15x -> 0.8x',
    gradeSwatches: ['#18120e', '#d97706', '#fef3c7'],
    fontPreset: 'serif',
    useGuide: 'Add 1-4 storytelling or B-roll clips — applies Kodak film print, letterbox bars & narrative pacing.',
    featured: true,
    trending: false,
    backdropHex: ['#14100d', '#2b1d12'],
    category: 'Cinematic',
    contentCategory: 'mini_vlog',
    clipCount: 4,
    durationSec: 14,
    aspect: '9:16',
    bpm: 92,
    songId: 'lofi_tokyo_09',
    songTitle: 'Shibuya Drift',
    songGenre: 'Cinema Chill',
    filterId: 'kodak_2383.cube',
    filterLabel: 'Kodak 2383',
    videoFx: 'cinema_bars',
    captionStyle: 'aesthetic_minimal',
    visualizer: 'none',
    hookText: 'THE UNTOLD CHAPTER',
    subOverlayText: 'Shot on 24fps cinema profile',
    ctaOverlayText: 'PART TWO NEXT →',
    gradeAdjust: {
      brightness: 0.01,
      contrast: 1.12,
      saturation: 1.06,
      warmth: 0.14,
      vignette: 0.32,
      fade_matte: 0.1,
    },
    subtitle: 'Anamorphic letterbox bars, Kodak 2383 film print, editorial serif titles & 4-act pacing',
    accent: '#f59e0b',
    prompt: 'Cinematic 4-act documentary reel with film letterbox bars, warm Kodak 2383 grading, and reflective serif storytelling.',
    slots: [
      { label: 'Act I Setup', sec: 3.5, speed: 0.85, transition: 'crossfade_100ms', animationIn: 'fade_in', zoomScale: 1.06 },
      { label: 'Act II Core', sec: 4.0, speed: 1.0, transition: 'crossfade_100ms', animationIn: 'ken_burns', zoomScale: 1.12, sfxCue: 'whoosh' },
      { label: 'Act III Turn', sec: 3.5, speed: 1.15, transition: 'zoom_in_pop', animationIn: 'slide_up', zoomScale: 1.15, sfxCue: 'pop' },
      { label: 'Act IV Close', sec: 3.0, speed: 0.8, transition: 'crossfade_100ms', animationIn: 'fade_in', zoomScale: 1.04 },
    ],
  },
  {
    id: 'tpl_3d_product_showcase',
    title: 'Studio Product Showcase',
    emoji: '💎',
    requiredPlan: 'creator',
    visualArchetype: 'split_glowup',
    lottiePresetId: 'lottie_sparkle_burst',
    trendRankLabel: 'COMMERCIAL',
    contextPillText: 'STUDIO // MACRO REVEAL',
    styleBadge: 'BRAND PRO',
    typographyStyle: 'PRO CAPS',
    cutPacing: '1.3x -> 0.75x -> 1.4x -> 1.0x',
    gradeSwatches: ['#090d16', '#38bdf8', '#f8fafc'],
    fontPreset: 'bold_sans',
    useGuide: 'Drop 1-4 product or unboxing shots — pairs crisp HDR clarity with macro slow-mo & light leaks.',
    featured: false,
    trending: true,
    backdropHex: ['#0b132b', '#172554'],
    category: 'Product & Ad',
    contentCategory: 'corporate_explainer',
    clipCount: 4,
    durationSec: 11,
    aspect: '9:16',
    bpm: 122,
    songId: 'disco_funk_15',
    songTitle: 'Golden Disco',
    songGenre: 'Nu-Disco Funk',
    filterId: 'ultra_hdr_clean.cube',
    filterLabel: 'Studio HDR',
    videoFx: 'light_leak',
    captionStyle: 'high_contrast_fb',
    visualizer: 'bars',
    hookText: 'BUILT FOR CREATORS',
    subOverlayText: 'Precision detail · Clean HDR grade',
    ctaOverlayText: 'LINK IN DESCRIPTION',
    gradeAdjust: {
      brightness: 0.04,
      contrast: 1.14,
      saturation: 1.1,
      highlights: 0.1,
      vignette: 0.14,
    },
    subtitle: 'Commercial 4-shot product showcase with macro slow-mo reveal, light leaks & crisp HDR',
    accent: '#38bdf8',
    prompt: 'Clean commercial product showcase reel with fast hook snap, slow-motion macro detail reveal, and crisp HDR color.',
    slots: [
      { label: 'Hook Snap', sec: 2.2, speed: 1.3, transition: 'hard_cut', animationIn: 'zoom_pop', zoomScale: 1.1, sfxCue: 'pop' },
      { label: 'Macro Slow', sec: 3.3, speed: 0.75, transition: 'light_leak', animationIn: 'ken_burns', zoomScale: 1.16, sfxCue: 'whoosh' },
      { label: 'Feature Whip', sec: 2.8, speed: 1.4, transition: 'whip_pan', animationIn: 'slide_left', zoomScale: 1.14, sfxCue: 'pop' },
      { label: 'CTA Hold', sec: 2.7, speed: 1.0, transition: 'crossfade_100ms', animationIn: 'fade_in', zoomScale: 1.04 },
    ],
  },
  {
    id: 'tpl_split_glowup_2027',
    title: 'Before → After Glow-Up',
    emoji: '✨',
    requiredPlan: 'free',
    visualArchetype: 'split_glowup',
    lottiePresetId: 'lottie_sparkle_burst',
    trendRankLabel: 'VIRAL TRANSFORM',
    contextPillText: 'DAY 01 → FINAL REVEAL',
    styleBadge: 'GLOW-UP',
    typographyStyle: 'BOLD KINETIC',
    cutPacing: '0.85x -> 1.8x Snap -> 0.65x Reveal',
    gradeSwatches: ['#0f172a', '#ec4899', '#fbbf24'],
    fontPreset: 'bold_sans',
    useGuide: 'Drop 2-4 transformation clips (room, fitness, cooking, outfit) — snaps from raw tease into dramatic slow-mo reveal.',
    featured: true,
    trending: true,
    backdropHex: ['#1f0a24', '#090d16'],
    category: 'Transform',
    contentCategory: 'fashion',
    clipCount: 4,
    durationSec: 11,
    aspect: '9:16',
    bpm: 128,
    songId: 'club_hype_07',
    songTitle: 'Stadium Drop',
    songGenre: 'Future Bass',
    filterId: 'vivid_stage_pop.cube',
    filterLabel: 'Vivid Pop',
    videoFx: 'light_leak',
    captionStyle: 'hormozi_punch',
    visualizer: 'bars',
    hookText: 'WAIT FOR THE FINAL RESULT ✨',
    subOverlayText: 'Raw start · Beat snap transformation',
    ctaOverlayText: 'RATE THIS 1–10 🔥',
    stickerBadge: {
      emoji: '🔥',
      label: '🔥 GLOW UP',
      subStyle: 'neon',
      bgHex: '#831843',
      accentHex: '#f472b6',
    },
    gradeAdjust: {
      brightness: 0.03,
      contrast: 1.14,
      saturation: 1.2,
      warmth: 0.06,
      vignette: 0.18,
    },
    subtitle: 'Viral transformation snap: slow tease, whip transition, and 0.65x slow-mo reveal',
    accent: '#f472b6',
    prompt: 'High-contrast Before and After transformation reel with beat-synced snap cut and slow-motion reveal.',
    slots: [
      { label: '01 Before', sec: 2.6, speed: 0.85, transition: 'hard_cut', animationIn: 'fade_in', zoomScale: 1.06, sfxCue: 'whoosh' },
      { label: '02 Snap', sec: 2.2, speed: 1.8, transition: 'whip_pan', animationIn: 'zoom_pop', zoomScale: 1.15, sfxCue: 'pop' },
      { label: '03 Reveal', sec: 3.4, speed: 0.65, transition: 'flash_cut', animationIn: 'flash_in', zoomScale: 1.2, sfxCue: 'pop' },
      { label: '04 Flex', sec: 2.8, speed: 1.0, transition: 'zoom_in_pop', animationIn: 'ken_burns', zoomScale: 1.08 },
    ],
  },
  {
    id: 'tpl_35mm_editorial_diary',
    title: '35mm Film Aesthetic Diary',
    emoji: '🎞️',
    requiredPlan: 'free',
    visualArchetype: 'film_polaroid',
    lottiePresetId: 'lottie_pulse_ring',
    trendRankLabel: 'AESTHETIC #1',
    contextPillText: '35MM // PORTRA DIARY',
    styleBadge: '35MM FILM',
    typographyStyle: 'EDITORIAL SERIF',
    cutPacing: '0.85x Dreamy Matte',
    gradeSwatches: ['#1c1917', '#d97706', '#fde68a'],
    fontPreset: 'serif',
    useGuide: 'Add 1-4 lifestyle, cafe, or travel clips — applies warm 35mm grain, matte fade & soft serif titles.',
    featured: true,
    trending: true,
    backdropHex: ['#1c1917', '#292524'],
    category: 'Aesthetic',
    contentCategory: 'mini_vlog',
    clipCount: 4,
    durationSec: 12,
    aspect: '9:16',
    bpm: 94,
    songId: 'lofi_morning_03',
    songTitle: 'Warm Cassette',
    songGenre: 'Lo-Fi Chill',
    filterId: 'editorial_clean.cube',
    filterLabel: '35mm Portra',
    videoFx: 'cinema_grain',
    captionStyle: 'aesthetic_minimal',
    visualizer: 'none',
    hookText: 'ROMANTICIZING THE LITTLE THINGS',
    subOverlayText: 'Shot on 35mm · Golden light',
    ctaOverlayText: 'SAVE FOR YOUR NEXT EDIT 🎞️',
    stickerBadge: {
      emoji: '🎞️',
      label: '🎞️ 35MM FILM',
      subStyle: 'polaroid',
      bgHex: '#f8fafc',
      accentHex: '#d97706',
    },
    gradeAdjust: {
      brightness: 0.02,
      contrast: 1.07,
      saturation: 1.04,
      warmth: 0.14,
      vignette: 0.24,
      fade_matte: 0.12,
    },
    subtitle: 'Warm analog 35mm film grain, matte highlights, soft crossfades & editorial serif typography',
    accent: '#fbbf24',
    prompt: 'Warm 35mm analog film aesthetic diary reel with soft matte highlights, grain, and poetic serif captions.',
    slots: [
      { label: 'Frame 01', sec: 2.8, speed: 0.85, transition: 'crossfade_100ms', animationIn: 'fade_in', zoomScale: 1.06 },
      { label: 'Frame 02', sec: 3.0, speed: 0.9, transition: 'light_leak', animationIn: 'ken_burns', zoomScale: 1.12, sfxCue: 'whoosh' },
      { label: 'Frame 03', sec: 3.2, speed: 0.85, transition: 'crossfade_100ms', animationIn: 'slide_up', zoomScale: 1.14 },
      { label: 'Frame 04', sec: 3.0, speed: 1.0, transition: 'crossfade_100ms', animationIn: 'fade_in', zoomScale: 1.04 },
    ],
  },
  {
    id: 'tpl_neon_cyber_drop',
    title: 'Neon Cyber Beat-Drop',
    emoji: '⚡',
    requiredPlan: 'creator',
    visualArchetype: 'midnight_neon',
    lottiePresetId: 'lottie_eq_wave',
    trendRankLabel: '140 BPM DROP',
    contextPillText: 'CYBER // NIGHT PULSE',
    styleBadge: 'NEON PULSE',
    typographyStyle: 'NEON DISPLAY',
    cutPacing: '1.5x -> 0.5x Drop -> 1.7x Blitz',
    gradeSwatches: ['#090d16', '#a855f7', '#22d3ee'],
    fontPreset: 'neon',
    useGuide: 'Drop 1-4 night, car, gaming, or dance clips — syncs RGB split & flash cuts to a 140 BPM drop.',
    featured: true,
    trending: true,
    backdropHex: ['#090d16', '#2e1065'],
    category: 'Beat Sync',
    contentCategory: 'dancing',
    clipCount: 4,
    durationSec: 10,
    aspect: '9:16',
    bpm: 140,
    songId: 'trap_hype_02',
    songTitle: 'Creator Bounce',
    songGenre: 'Hyper Trap',
    filterId: 'neon_night_club.cube',
    filterLabel: 'Cyber Neon',
    videoFx: 'rgb_split',
    captionStyle: 'neon_glow',
    visualizer: 'bars',
    hookText: 'TURN THE VOLUME UP 🔊',
    subOverlayText: '140 BPM · RGB Beat Sync',
    ctaOverlayText: 'LOOP IT AGAIN ⚡',
    stickerBadge: {
      emoji: '🎧',
      label: '🎧 BEAT DROP',
      subStyle: 'neon',
      bgHex: '#1e1b4b',
      accentHex: '#c084fc',
    },
    gradeAdjust: {
      brightness: 0.01,
      contrast: 1.18,
      saturation: 1.24,
      vignette: 0.28,
    },
    subtitle: 'High-energy night club grade, RGB chromatic split, flash cuts & 0.5x bass-drop slow-mo',
    accent: '#c084fc',
    prompt: 'High-energy 140 BPM neon cyber beat-drop reel with RGB split FX, flash cuts, and slow-motion bass drop.',
    slots: [
      { label: 'Build', sec: 2.2, speed: 1.5, transition: 'hard_cut', animationIn: 'zoom_pop', zoomScale: 1.1, sfxCue: 'whoosh' },
      { label: 'Bass Drop', sec: 3.2, speed: 0.5, transition: 'flash_cut', animationIn: 'flash_in', zoomScale: 1.22, sfxCue: 'pop' },
      { label: 'Blitz', sec: 2.4, speed: 1.7, transition: 'whip_pan', animationIn: 'slide_left', zoomScale: 1.16, sfxCue: 'whoosh' },
      { label: 'Outro', sec: 2.2, speed: 1.0, transition: 'zoom_in_pop', animationIn: 'bounce', zoomScale: 1.06 },
    ],
  },
];

export const OSS_COMMUNITY_TEMPLATES: ReadyVideoTemplate[] = [
  {
    id: 'oss_ugc_problem_hook',
    title: 'UGC Brand Hook & Proof',
    emoji: '🛍️',
    requiredPlan: 'free',
    visualArchetype: 'split_glowup',
    lottiePresetId: 'lottie_sparkle_burst',
    trendRankLabel: 'CREATOR ECONOMY',
    contextPillText: 'UGC AD // 3-SEC HOOK',
    styleBadge: 'FREE PACK',
    typographyStyle: 'PRO CAPS',
    cutPacing: '2.5s Hook -> 1.25x Demo -> Proof',
    gradeSwatches: ['#0f172a', '#2563eb', '#38bdf8'],
    fontPreset: 'bold_sans',
    useGuide: 'Drop 1-3 product or talking-head clips — built for high-converting brand Reels & Shorts.',
    featured: true,
    trending: true,
    sourceType: 'opensource_feed',
    sourceLicense: 'MIT / Apache-2.0 Lottie',
    backdropHex: ['#0b132b', '#1e293b'],
    category: 'Product & Ad',
    contentCategory: 'corporate_explainer',
    clipCount: 3,
    durationSec: 10,
    aspect: '9:16',
    bpm: 120,
    songId: 'disco_funk_15',
    songTitle: 'Golden Disco',
    songGenre: 'Nu-Disco Funk',
    filterId: 'ultra_hdr_clean.cube',
    filterLabel: 'Studio HDR',
    videoFx: 'sunbeam',
    captionStyle: 'hormozi_punch',
    visualizer: 'bars',
    hookText: 'STOP BUYING THE WRONG ONE',
    subOverlayText: 'Real test · Side-by-side results',
    ctaOverlayText: 'SAVE BEFORE YOU SHOP 🔖',
    stickerBadge: {
      emoji: '★',
      label: '★ RATED 9.8/10',
      subStyle: 'glass',
      bgHex: '#0f172a',
      accentHex: '#38bdf8',
    },
    subtitle: 'Open-source MIT UGC script template: 2.5s scroll-stopper hook + fast demo + CTA',
    accent: '#38bdf8',
    prompt: 'High-converting UGC product review Reel opening on problem hook into crisp demo and honest verdict.',
    slots: [
      { label: '3s Pain Hook', sec: 2.5, speed: 1.0, transition: 'hard_cut', animationIn: 'zoom_pop', zoomScale: 1.1, sfxCue: 'pop' },
      { label: 'Fast Demo', sec: 4.5, speed: 1.25, transition: 'whip_pan', animationIn: 'slide_left', zoomScale: 1.14, sfxCue: 'whoosh' },
      { label: 'Result CTA', sec: 3.0, speed: 1.0, transition: 'zoom_in_pop', animationIn: 'fade_in', zoomScale: 1.05 },
    ],
  },
  {
    id: 'oss_faceless_loop',
    title: 'Faceless Seamless Loop',
    emoji: '♾️',
    requiredPlan: 'free',
    visualArchetype: 'film_polaroid',
    lottiePresetId: 'lottie_pulse_ring',
    trendRankLabel: '2027 LOOP TREND',
    contextPillText: 'SEAMLESS LOOP · QUOTE',
    styleBadge: 'FREE PACK',
    typographyStyle: 'EDITORIAL SERIF',
    cutPacing: '0.85x Atmospheric Loop',
    gradeSwatches: ['#18181b', '#78350f', '#fde68a'],
    fontPreset: 'serif',
    useGuide: 'Pick any 1-2 moody city, coffee, or desk B-roll clips for a viral seamless loop.',
    featured: true,
    trending: true,
    sourceType: 'opensource_feed',
    sourceLicense: 'MIT / Apache-2.0 Lottie',
    backdropHex: ['#181512', '#292524'],
    category: 'Aesthetic',
    contentCategory: 'mini_vlog',
    clipCount: 2,
    durationSec: 9,
    aspect: '9:16',
    bpm: 84,
    songId: 'lofi_rain_06',
    songTitle: 'Rainy Studio',
    songGenre: 'Chillhop',
    filterId: 'editorial_clean.cube',
    filterLabel: 'Film Matte',
    videoFx: 'cinema_grain',
    captionStyle: 'aesthetic_minimal',
    visualizer: 'bars',
    hookText: 'READ THIS BEFORE 2027 ✨',
    subOverlayText: 'Quiet consistency beats loud sprints',
    ctaOverlayText: 'WATCH AGAIN TO CATCH IT ♾️',
    stickerBadge: {
      emoji: '♫',
      label: '♫ Rainy Studio · Lo-Fi',
      subStyle: 'ig_music',
      bgHex: '#18181b',
      accentHex: '#fde68a',
    },
    subtitle: 'Viral faceless Reel loop: B-roll grain + centered serif wisdom + auto-replay hook',
    accent: '#fde68a',
    prompt: 'Seamless faceless motivational Reel with film matte aesthetic, serif headline, and chillhop groove.',
    slots: [
      { label: 'Moody Opener', sec: 4.5, speed: 0.85, transition: 'crossfade_100ms', animationIn: 'fade_in', zoomScale: 1.08 },
      { label: 'Loop Connect', sec: 4.5, speed: 0.9, transition: 'crossfade_100ms', animationIn: 'ken_burns', zoomScale: 1.14, sfxCue: 'whoosh' },
    ],
  },
  {
    id: 'oss_podcast_split_hook',
    title: 'Podcast Retention Punch',
    emoji: '🎙️',
    requiredPlan: 'free',
    visualArchetype: 'midnight_neon',
    lottiePresetId: 'lottie_eq_wave',
    trendRankLabel: 'CREATOR CLIPS',
    contextPillText: '🎙️ PODCAST CLIP · -14 LUFS',
    styleBadge: 'FREE PACK',
    typographyStyle: 'PRO CAPS',
    cutPacing: 'Zoom-In Every 3s',
    gradeSwatches: ['#090d16', '#4f46e5', '#a5b4fc'],
    fontPreset: 'bold_sans',
    useGuide: 'Drop any talking video — adds dynamic camera punch-ins + bold retention captions.',
    featured: true,
    trending: true,
    sourceType: 'opensource_feed',
    sourceLicense: 'MIT / Apache-2.0 Lottie',
    backdropHex: ['#090d16', '#1e1b4b'],
    category: 'Tutorial',
    contentCategory: 'corporate_explainer',
    clipCount: 3,
    durationSec: 12,
    aspect: '9:16',
    bpm: 96,
    songId: 'lofi_tokyo_09',
    songTitle: 'Shibuya Drift',
    songGenre: 'Jazzhop',
    filterId: 'cutclip_crystal_rec709.cube',
    filterLabel: 'Studio Crisp',
    videoFx: 'none',
    captionStyle: 'high_contrast_fb',
    visualizer: 'bars',
    hookText: 'MOST CREATORS MISS THIS RULE',
    subOverlayText: 'Dynamic 1.18x punch zoom · Vocal clear',
    ctaOverlayText: 'FOLLOW FOR PART 2 🎙️',
    stickerBadge: {
      emoji: '@',
      label: '@PODCAST.CLIPS',
      subStyle: 'ig_mention',
      bgHex: '#0f172a',
      accentHex: '#a5b4fc',
    },
    subtitle: 'Multi-punch zoom cuts every 3-4s engineered for Shorts, Reels & LinkedIn retention',
    accent: '#a5b4fc',
    prompt: 'High-retention talking-head podcast clip with alternating punch zooms and bold highlighted captions.',
    slots: [
      { label: 'Hook Statement', sec: 3.5, speed: 1.0, transition: 'hard_cut', animationIn: 'fade_in', zoomScale: 1.04 },
      { label: 'Tight Punch', sec: 4.5, speed: 1.0, transition: 'zoom_in_pop', animationIn: 'zoom_pop', zoomScale: 1.2, sfxCue: 'pop' },
      { label: 'Takeaway', sec: 4.0, speed: 1.0, transition: 'hard_cut', animationIn: 'ken_burns', zoomScale: 1.08 },
    ],
  },
];

export function getTemplateLottiePreset(tpl: ReadyVideoTemplate): LottiePresetId {
  if (tpl.lottiePresetId) return tpl.lottiePresetId;
  if (
    tpl.seasonEvent === 'christmas' ||
    tpl.seasonEvent === 'new_year' ||
    tpl.seasonEvent === 'holi'
  ) {
    return 'lottie_confetti_drop';
  }
  if (tpl.visualArchetype === 'midnight_neon' || tpl.category === 'Cinematic') {
    return 'lottie_rec_sweep';
  }
  if (tpl.visualArchetype === 'velocity_rush' || tpl.category === 'Beat Sync') {
    return 'lottie_eq_wave';
  }
  if (tpl.visualArchetype === 'split_glowup') {
    return 'lottie_pulse_ring';
  }
  return 'lottie_sparkle_burst';
}

export function blueprintToCustomTemplateDraft(
  bp: CompositionBlueprint,
  title: string,
): ReadyVideoTemplate {
  const activeSegs = bp.timeline_segments.filter(s => !s.excluded_by_user);
  const segList = activeSegs.length > 0 ? activeSegs : bp.timeline_segments;
  const slots =
    segList.length > 0
      ? segList.slice(0, 6).map((s, idx) => ({
          label: idx === 0 ? 'Hook Cut' : `Beat ${idx + 1}`,
          sec: Number(Math.max(0.8, s.timeline_end_sec - s.timeline_start_sec).toFixed(1)),
          speed: s.speed || 1.0,
          transition: s.transition_in || 'hard_cut',
          animationIn: s.animation_in || 'zoom_pop',
          zoomScale: s.zoom_keyframes?.[s.zoom_keyframes.length - 1]?.scale ?? 1.1,
          sfxCue: s.sfx_cue ?? undefined,
        }))
      : [
          { label: 'Hook Cut', sec: 3.5, speed: 1.0, transition: 'hard_cut', animationIn: 'zoom_pop', zoomScale: 1.1 },
          { label: 'Main Beat', sec: 4.5, speed: 1.25, transition: 'whip_pan', animationIn: 'ken_burns', zoomScale: 1.14 },
        ];
  const dur = Math.max(3, Math.round(slots.reduce((a, b) => a + b.sec, 0)));
  const filterObj = COLOR_FILTERS.find(f => f.id === bp.profile.color_lut);
  const songObj = SONG_LIBRARY.find(
    s => s.id === bp.audio_mix?.bg_music?.track_id || s.title === bp.audio_mix?.bg_music?.track_title,
  );
  const firstOverlay = bp.overlays?.[0]?.text;
  return {
    id: `custom_${Date.now().toString(36)}`,
    title: title.trim() || 'My Custom Reel',
    emoji: '⭐',
    requiredPlan: 'free',
    isCustom: true,
    sourceType: 'user_custom',
    sourceLicense: 'Personal Creator Template',
    visualArchetype: 'velocity_rush',
    lottiePresetId: 'lottie_sparkle_burst',
    styleBadge: 'MY TEMPLATE',
    typographyStyle: 'BOLD KINETIC',
    cutPacing: `${slots.length} Cuts · ${slots[0]?.speed ?? 1}x`,
    contextPillText: 'CREATED IN CUTFIT',
    backdropHex: ['#111827', '#1e1b4b'],
    category: 'My Templates',
    contentCategory: (bp.profile.category as ContentCategory) || 'mini_vlog',
    clipCount: slots.length,
    durationSec: dur,
    aspect: (bp.canvas?.aspect_ratio as AspectRatioOption) ?? '9:16',
    bpm: bp.audio_mix?.bg_music?.bpm ?? songObj?.bpm ?? 120,
    songId: bp.audio_mix?.bg_music?.track_id || songObj?.id || 'trap_hype_02',
    songTitle: bp.audio_mix?.bg_music?.track_title || songObj?.title || 'Creator Bounce',
    songGenre: bp.audio_mix?.bg_music?.genre || songObj?.genre || 'Hip-Hop Trap',
    filterId: bp.profile.color_lut || 'golden_hour.cube',
    filterLabel: filterObj?.label || 'Custom LUT',
    videoFx: bp.profile.video_fx || 'sparkle_bokeh',
    captionStyle: bp.captions?.template_id || 'hormozi_punch',
    visualizer: bp.profile.visualizer_style === 'none' ? 'none' : 'bars',
    hookText: firstOverlay || `${title.trim() || 'MY CUSTOM REEL'} ✨`.toUpperCase(),
    subOverlayText: `${filterObj?.label || 'Pro Grade'} · ${dur}s Custom Recipe`,
    ctaOverlayText: 'FOLLOW FOR MORE 🔥',
    subtitle: `Saved from editor (${slots.length} beat slots · ${filterObj?.label || 'Custom LUT'})`,
    accent: '#38bdf8',
    prompt: `Custom creator template "${title.trim() || 'My Custom Reel'}" saved from timeline.`,
    slots,
  };
}

