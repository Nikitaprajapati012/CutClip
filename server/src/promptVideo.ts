import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { ensureMusicPreviewWav } from './audioSynth.js';
import { NICHE_KEYWORDS } from './director.js';
import { resolveFfmpegBinaries, runCmd } from './mediaPipeline.js';
import type { CaptionWord, ContentCategory } from './models.js';

export interface TemplateStylePreset {
  character_style: string;
  role_badge: string;
  palette: [[number, number, number], [number, number, number], [number, number, number]];
  color_lut: string;
  video_fx: string;
  caption_template: string;
  frame_style: string;
  visualizer_style: string;
  music_title: string;
  music_genre: string;
  bpm: number;
  banner_color: string;
  banner_bg: string;
}

export const NICHE_PALETTES: Record<
  string,
  [[number, number, number], [number, number, number], [number, number, number]]
> = {
  cooking_food: [
    [26, 14, 10],
    [249, 115, 22],
    [250, 204, 21],
  ],
  grwm_gurwm: [
    [36, 12, 48],
    [236, 72, 153],
    [244, 114, 182],
  ],
  travel: [
    [6, 36, 58],
    [13, 148, 136],
    [56, 189, 248],
  ],
  dancing: [
    [18, 6, 46],
    [168, 85, 247],
    [244, 63, 94],
  ],
  corporate_explainer: [
    [8, 20, 46],
    [37, 99, 235],
    [34, 211, 238],
  ],
  fashion: [
    [24, 12, 36],
    [192, 132, 252],
    [251, 113, 133],
  ],
  daily_routine: [
    [28, 22, 16],
    [245, 158, 11],
    [56, 189, 248],
  ],
};

const DEFAULT_PALETTE: [
  [number, number, number],
  [number, number, number],
  [number, number, number],
] = [
  [10, 18, 40],
  [6, 182, 212],
  [139, 92, 246],
];

export const TEMPLATE_STYLE_PRESETS: Record<string, TemplateStylePreset> = {
  chef_avatar: {
    character_style: 'chef',
    role_badge: 'CHEF LEO',
    palette: [
      [28, 15, 8],
      [249, 115, 22],
      [250, 204, 21],
    ],
    color_lut: 'crisp_truecolor_food.cube',
    video_fx: 'none',
    caption_template: 'hormozi_punch',
    frame_style: 'none',
    visualizer_style: 'bars',
    music_title: 'Kitchen Bounce',
    music_genre: 'Upbeat Lo-Fi',
    bpm: 106,
    banner_color: '#facc15',
    banner_bg: 'pill_dark',
  },
  tech_host: {
    character_style: 'cyber_host',
    role_badge: 'CYBER REVIEW',
    palette: [
      [6, 16, 40],
      [37, 99, 235],
      [34, 211, 238],
    ],
    color_lut: 'cyber_neon.cube',
    video_fx: 'neon_edge',
    caption_template: 'neon_glow',
    frame_style: 'neon',
    visualizer_style: 'bars',
    music_title: 'Cyber Drive 2077',
    music_genre: 'Synthwave',
    bpm: 122,
    banner_color: '#22d3ee',
    banner_bg: 'neon_glow',
  },
  travel_guide: {
    character_style: 'explorer',
    role_badge: '3D EXPLORER',
    palette: [
      [6, 36, 56],
      [13, 148, 136],
      [251, 191, 36],
    ],
    color_lut: 'golden_hour.cube',
    video_fx: 'sunbeam',
    caption_template: 'aesthetic_minimal',
    frame_style: 'none',
    visualizer_style: 'none',
    music_title: 'Tropical Horizon',
    music_genre: 'Cinematic Acoustic',
    bpm: 110,
    banner_color: '#facc15',
    banner_bg: 'glass',
  },
  glow_coach: {
    character_style: 'glam',
    role_badge: 'GRWM STYLIST',
    palette: [
      [38, 14, 46],
      [236, 72, 153],
      [253, 186, 116],
    ],
    color_lut: 'pastel_peach.cube',
    video_fx: 'sparkle_bokeh',
    caption_template: 'aesthetic_minimal',
    frame_style: 'rounded',
    visualizer_style: 'none',
    music_title: 'Vanilla Latte',
    music_genre: 'Lo-Fi',
    bpm: 96,
    banner_color: '#f472b6',
    banner_bg: 'glass',
  },
  anime_coach: {
    character_style: 'anime',
    role_badge: 'ANIME COACH',
    palette: [
      [18, 10, 44],
      [139, 92, 246],
      [34, 211, 238],
    ],
    color_lut: 'vivid_stage_pop.cube',
    video_fx: 'none',
    caption_template: 'hormozi_punch',
    frame_style: 'none',
    visualizer_style: 'bars',
    music_title: 'Focus Mode Phonk',
    music_genre: 'Hype Trap',
    bpm: 134,
    banner_color: '#a78bfa',
    banner_bg: 'comic_pop',
  },
  studio_anchor: {
    character_style: 'anchor',
    role_badge: 'STUDIO ANCHOR',
    palette: [
      [10, 22, 36],
      [16, 185, 129],
      [56, 189, 248],
    ],
    color_lut: 'natural_skin.cube',
    video_fx: 'rec_hud',
    caption_template: 'corporate_clean',
    frame_style: 'none',
    visualizer_style: 'bars',
    music_title: 'Midnight Coffee',
    music_genre: 'Podcast Lo-Fi',
    bpm: 92,
    banner_color: '#34d399',
    banner_bg: 'pill_dark',
  },
  viral_chef: {
    character_style: 'chef',
    role_badge: 'VIRAL CHEF',
    palette: [
      [30, 14, 8],
      [234, 88, 12],
      [250, 204, 21],
    ],
    color_lut: 'crisp_truecolor_food.cube',
    video_fx: 'none',
    caption_template: 'hormozi_punch',
    frame_style: 'none',
    visualizer_style: 'bars',
    music_title: 'Sizzle Street',
    music_genre: 'Upbeat Lo-Fi',
    bpm: 108,
    banner_color: '#fb923c',
    banner_bg: 'comic_pop',
  },
  cinema_bali: {
    character_style: 'explorer',
    role_badge: 'CINEMA REEL',
    palette: [
      [4, 30, 46],
      [20, 184, 166],
      [251, 146, 60],
    ],
    color_lut: 'teal_orange_travel.cube',
    video_fx: 'cinema_bars',
    caption_template: 'aesthetic_minimal',
    frame_style: 'cinema',
    visualizer_style: 'none',
    music_title: '24p Coastal Drift',
    music_genre: 'Cinematic Acoustic',
    bpm: 100,
    banner_color: '#2dd4bf',
    banner_bg: 'gold_luxury',
  },
  glam_grwm: {
    character_style: 'glam',
    role_badge: 'GLOW UP',
    palette: [
      [40, 12, 50],
      [244, 114, 182],
      [253, 224, 71],
    ],
    color_lut: 'pastel_peach.cube',
    video_fx: 'sparkle_bokeh',
    caption_template: 'aesthetic_minimal',
    frame_style: 'rounded',
    visualizer_style: 'none',
    music_title: 'Peach Morning',
    music_genre: 'Pop Chill',
    bpm: 104,
    banner_color: '#f472b6',
    banner_bg: 'glass',
  },
  creator_saas: {
    character_style: 'cyber_host',
    role_badge: 'PRO EXPLAINER',
    palette: [
      [8, 18, 42],
      [59, 130, 246],
      [56, 189, 248],
    ],
    color_lut: 'editorial_clean.cube',
    video_fx: 'none',
    caption_template: 'corporate_clean',
    frame_style: 'none',
    visualizer_style: 'bars',
    music_title: 'Creator Studio Beat',
    music_genre: 'Tech Chill',
    bpm: 112,
    banner_color: '#60a5fa',
    banner_bg: 'pill_dark',
  },
};

export function getTemplatePreset(templateId?: string | null): TemplateStylePreset | null {
  if (!templateId) return null;
  return TEMPLATE_STYLE_PRESETS[templateId] ?? null;
}

export function detectNicheFromPrompt(prompt: string, requested: ContentCategory): string {
  if (requested !== 'auto_detect') return requested;
  const lower = prompt.toLowerCase();
  let bestCat = 'mini_vlog';
  let bestHits = 0;
  for (const [cat, kws] of Object.entries(NICHE_KEYWORDS)) {
    const hits = kws.reduce((acc, kw) => (lower.includes(kw) ? acc + 1 : acc), 0);
    if (hits > bestHits) {
      bestHits = hits;
      bestCat = cat;
    }
  }
  return bestCat;
}

export interface PromptScene {
  index: number;
  badge: string;
  text: string;
  start: number;
  end: number;
}

function roundN(v: number, digits = 3): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

export function buildPromptScenesAndWords(
  prompt: string,
  niche: string,
  durationSec: number,
): [PromptScene[], CaptionWord[]] {
  const cleanPrompt = prompt.replace(/\s+/g, ' ').trim();
  const clauses = cleanPrompt
    .split(/[.!?\n]+|,\s+/)
    .map(c => c.replace(/^[\s,.;:]+|[\s,.;:]+$/g, ''))
    .filter(Boolean);
  if (!clauses.length) clauses.push('Every detail shapes the final story');

  const topicLabel = niche
    .split('_')
    .map(p => (p ? p[0].toUpperCase() + p.slice(1) : p))
    .join(' ');
  const hookLine = clauses[0].slice(0, 76);
  const bodyLine =
    clauses.length > 1
      ? clauses[1].slice(0, 96)
      : `Step inside the ${topicLabel.toLowerCase()} breakdown — why every second and transition matters.`;
  const payoffLine =
    clauses.length > 2
      ? clauses[2].slice(0, 88)
      : `Clear execution wins attention. Save this ${topicLabel.toLowerCase()} story.`;

  const specs: Array<[string, string, number, number]> = [
    ['01 HOOK', hookLine, 0.0, roundN(durationSec * 0.3, 2)],
    ['02 STORY', bodyLine, roundN(durationSec * 0.3, 2), roundN(durationSec * 0.72, 2)],
    ['03 PAYOFF', payoffLine, roundN(durationSec * 0.72, 2), roundN(durationSec, 2)],
  ];

  const words: CaptionWord[] = [];
  let wordIdx = 1;
  for (const [, line, sStart, sEnd] of specs) {
    const tokens = line.split(/\s+/).filter(Boolean);
    if (!tokens.length) continue;
    const span = Math.max(0.3, sEnd - sStart);
    const step = span / tokens.length;
    for (let i = 0; i < tokens.length; i += 1) {
      const wStart = roundN(sStart + i * step, 3);
      const wEnd = roundN(sStart + (i + 1) * step - 0.02, 3);
      const isEmph = tokens[i].replace(/^[.,!?]+|[.,!?]+$/g, '').length >= 6;
      words.push({
        word_id: `w_${String(wordIdx).padStart(4, '0')}`,
        text: tokens[i],
        start_sec: wStart,
        end_sec: Math.max(wStart + 0.08, wEnd),
        emphasis: isEmph,
        color_hex: isEmph ? '#FFE600' : '#FFFFFF',
        deleted: false,
      });
      wordIdx += 1;
    }
  }

  const scenes: PromptScene[] = specs.map(([badge, text, start, end], i) => ({
    index: i + 1,
    badge,
    text,
    start,
    end,
  }));
  return [scenes, words];
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function wrapLines(text: string, maxChars: number, maxLines = 3): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (!words.length) return [''];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i += 1) {
    const candidate = `${current} ${words[i]}`;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        const rest = words.slice(i).join(' ');
        current = rest.length > maxChars ? `${rest.slice(0, maxChars - 3).trim()}...` : rest;
        break;
      }
    }
  }
  lines.push(current);
  return lines.slice(0, maxLines);
}

function rgbStr([r, g, b]: [number, number, number]): string {
  return `rgb(${r},${g},${b})`;
}

type VisualWorld =
  | 'ocean_sunset'
  | 'cyber_neon'
  | 'cosmic_space'
  | 'nature_mountain'
  | 'culinary_studio'
  | 'stage_beat'
  | 'beauty_silk'
  | 'speed_street';

interface PromptVisualPlan {
  world: VisualWorld;
  palette: [[number, number, number], [number, number, number], [number, number, number]];
  energy: number;
}

const WORLD_PALETTES: Record<
  VisualWorld,
  [[number, number, number], [number, number, number], [number, number, number]]
> = {
  ocean_sunset: [
    [24, 14, 42],
    [249, 115, 22],
    [250, 204, 21],
  ],
  cyber_neon: [
    [6, 14, 38],
    [59, 130, 246],
    [34, 211, 238],
  ],
  cosmic_space: [
    [9, 8, 32],
    [139, 92, 246],
    [56, 189, 248],
  ],
  nature_mountain: [
    [8, 28, 36],
    [16, 185, 129],
    [251, 191, 36],
  ],
  culinary_studio: [
    [30, 14, 8],
    [234, 88, 12],
    [250, 204, 21],
  ],
  stage_beat: [
    [20, 6, 44],
    [168, 85, 247],
    [244, 63, 94],
  ],
  beauty_silk: [
    [38, 12, 48],
    [236, 72, 153],
    [253, 186, 116],
  ],
  speed_street: [
    [10, 14, 28],
    [239, 68, 68],
    [56, 189, 248],
  ],
};

function parsePromptVisualPlan(
  prompt: string,
  niche: string,
  tplPreset: TemplateStylePreset | null,
): PromptVisualPlan {
  const lower = prompt.toLowerCase();
  const rules: Array<[VisualWorld, RegExp]> = [
    ['cosmic_space', /\b(space|galaxy|star|stars|moon|planet|rocket|universe|astro|cosmos|meteor|nebula)\b/],
    ['ocean_sunset', /\b(sunset|sunrise|beach|ocean|sea|wave|waves|coast|bali|tropical|island|sun|horizon)\b/],
    ['cyber_neon', /\b(cyber|neon|tech|ai|robot|future|code|coding|hologram|digital|matrix|synth|sci-fi)\b/],
    ['speed_street', /\b(car|cars|drift|race|bike|road|street|drive|highway|train|flight|speed)\b/],
    ['culinary_studio', /\b(food|cook|cooking|kitchen|coffee|tea|pizza|pasta|cake|chef|sizzle|recipe|bake|meal)\b/],
    ['stage_beat', /\b(dance|dancing|music|party|club|concert|beat|gym|workout|fitness|run|sport|stage|dj)\b/],
    ['beauty_silk', /\b(fashion|glow|beauty|skincare|makeup|mirror|luxury|grwm|pastel|aesthetic|outfit)\b/],
    ['nature_mountain', /\b(mountain|forest|hike|nature|camp|river|lake|tree|trees|park|morning|cloud|valley)\b/],
  ];

  let world: VisualWorld | null = null;
  for (const [candidate, rx] of rules) {
    if (rx.test(lower)) {
      world = candidate;
      break;
    }
  }

  if (!world) {
    if (niche === 'cooking_food') world = 'culinary_studio';
    else if (niche === 'travel') world = 'ocean_sunset';
    else if (niche === 'dancing') world = 'stage_beat';
    else if (niche === 'grwm_gurwm' || niche === 'fashion') world = 'beauty_silk';
    else if (niche === 'corporate_explainer') world = 'cyber_neon';
    else world = 'nature_mountain';
  }

  const palette = tplPreset
    ? tplPreset.palette
    : NICHE_PALETTES[niche] ?? WORLD_PALETTES[world];
  const energy = /\b(fast|rush|hype|drift|party|beat|energy|action|explode|fire)\b/.test(lower)
    ? 1.35
    : 1.0;
  return { world, palette, energy };
}

function buildWavePath(
  w: number,
  baseY: number,
  amp: number,
  freq: number,
  phase: number,
  bottomY: number,
): string {
  const steps = 16;
  const pts: string[] = [`M 0,${bottomY}`, `L 0,${baseY.toFixed(1)}`];
  for (let i = 1; i <= steps; i += 1) {
    const x = (w * i) / steps;
    const y = baseY + Math.sin(phase + (i / steps) * Math.PI * 2 * freq) * amp;
    pts.push(`L ${x.toFixed(1)},${y.toFixed(1)}`);
  }
  pts.push(`L ${w},${bottomY} Z`);
  return pts.join(' ');
}

function buildWorldSvgElements(
  w: number,
  h: number,
  plan: PromptVisualPlan,
  sceneIdx: number,
  t: number,
): string {
  const [bgDark, accentA, accentB] = plan.palette;
  const colA = rgbStr(accentA);
  const colB = rgbStr(accentB);
  const phase = (sceneIdx * 1.4 + t * Math.PI * 2) * plan.energy;

  switch (plan.world) {
    case 'ocean_sunset': {
      const sunY = h * (0.44 - sceneIdx * 0.04 + t * 0.05);
      const sunR = Math.min(w, h) * (0.15 + 0.02 * Math.sin(phase));
      const wave1 = buildWavePath(w, h * 0.62, 16, 2.0, phase, h);
      const wave2 = buildWavePath(w, h * 0.72, 20, 1.5, -phase * 0.8 + 1.2, h);
      const wave3 = buildWavePath(w, h * 0.83, 14, 2.4, phase * 1.2 + 2.1, h);
      const birdX = w * (0.18 + ((sceneIdx * 0.25 + t * 0.55) % 0.75));
      const birdY = h * (0.24 + 0.03 * Math.sin(phase * 2));
      return `
        <circle cx="${(w * 0.5).toFixed(1)}" cy="${sunY.toFixed(1)}" r="${(sunR * 1.65).toFixed(1)}" fill="${colB}" fill-opacity="0.22"/>
        <circle cx="${(w * 0.5).toFixed(1)}" cy="${sunY.toFixed(1)}" r="${sunR.toFixed(1)}" fill="${colB}" fill-opacity="0.92"/>
        <path d="${wave1}" fill="${colA}" fill-opacity="0.45"/>
        <path d="${wave2}" fill="${rgbStr(bgDark)}" fill-opacity="0.68"/>
        <path d="${wave3}" fill="${colB}" fill-opacity="0.28"/>
        <path d="M ${(birdX - 18).toFixed(1)},${birdY.toFixed(1)} Q ${(birdX - 9).toFixed(1)},${(birdY - 10).toFixed(1)} ${birdX.toFixed(1)},${birdY.toFixed(1)} Q ${(birdX + 9).toFixed(1)},${(birdY - 10).toFixed(1)} ${(birdX + 18).toFixed(1)},${birdY.toFixed(1)}" stroke="#f8fafc" stroke-width="3" fill="none" stroke-opacity="0.78" stroke-linecap="round"/>
      `;
    }
    case 'cyber_neon': {
      const horizonY = h * 0.56;
      const gridLines = Array.from({ length: 8 }, (_, gi) => {
        const frac = ((gi / 8) + t * 0.5) % 1;
        const y = horizonY + frac * frac * (h - horizonY);
        return `<line x1="0" y1="${y.toFixed(1)}" x2="${w}" y2="${y.toFixed(1)}" stroke="${colB}" stroke-opacity="${(0.18 + frac * 0.55).toFixed(2)}" stroke-width="2"/>`;
      }).join('');
      const rays = [-0.45, -0.25, -0.08, 0.08, 0.25, 0.45]
        .map(
          off =>
            `<line x1="${(w * 0.5).toFixed(1)}" y1="${horizonY.toFixed(1)}" x2="${(w * (0.5 + off * 2.2)).toFixed(1)}" y2="${h}" stroke="${colA}" stroke-opacity="0.45" stroke-width="2"/>`,
        )
        .join('');
      const ringR = Math.min(w, h) * (0.16 + 0.03 * Math.sin(phase));
      return `
        <circle cx="${(w * 0.5).toFixed(1)}" cy="${(h * 0.34).toFixed(1)}" r="${(ringR * 1.4).toFixed(1)}" stroke="${colA}" stroke-opacity="0.35" stroke-width="4" fill="none"/>
        <circle cx="${(w * 0.5).toFixed(1)}" cy="${(h * 0.34).toFixed(1)}" r="${ringR.toFixed(1)}" stroke="${colB}" stroke-opacity="0.88" stroke-width="6" fill="none"/>
        <rect x="${(w * 0.12).toFixed(1)}" y="${(horizonY - 95).toFixed(1)}" width="54" height="95" fill="#0f172a" fill-opacity="0.85"/>
        <rect x="${(w * 0.28).toFixed(1)}" y="${(horizonY - 140).toFixed(1)}" width="68" height="140" fill="#0f172a" fill-opacity="0.9"/>
        <rect x="${(w * 0.62).toFixed(1)}" y="${(horizonY - 120).toFixed(1)}" width="64" height="120" fill="#0f172a" fill-opacity="0.9"/>
        <rect x="${(w * 0.78).toFixed(1)}" y="${(horizonY - 82).toFixed(1)}" width="50" height="82" fill="#0f172a" fill-opacity="0.85"/>
        ${rays}
        ${gridLines}
      `;
    }
    case 'cosmic_space': {
      const stars = Array.from({ length: 18 }, (_, si) => {
        const sx = ((si * 137) % 100) / 100 * w;
        const sy = ((si * 73) % 78) / 100 * h;
        const sr = 2 + ((si + sceneIdx) % 3) * 1.4 + Math.sin(phase + si) * 1.1;
        return `<circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="${Math.max(1.2, sr).toFixed(1)}" fill="#f8fafc" fill-opacity="${(0.45 + 0.45 * Math.abs(Math.sin(phase + si))).toFixed(2)}"/>`;
      }).join('');
      const planetX = w * (0.28 + t * 0.14);
      const planetY = h * (0.34 - t * 0.04);
      const rocketX = w * (0.68 - t * 0.18);
      const rocketY = h * (0.72 - t * 0.26);
      return `
        ${stars}
        <circle cx="${planetX.toFixed(1)}" cy="${planetY.toFixed(1)}" r="${(Math.min(w, h) * 0.14).toFixed(1)}" fill="${colA}" fill-opacity="0.86"/>
        <ellipse cx="${planetX.toFixed(1)}" cy="${planetY.toFixed(1)}" rx="${(Math.min(w, h) * 0.24).toFixed(1)}" ry="${(Math.min(w, h) * 0.055).toFixed(1)}" transform="rotate(-18 ${planetX.toFixed(1)} ${planetY.toFixed(1)})" stroke="${colB}" stroke-width="5" fill="none" stroke-opacity="0.78"/>
        <line x1="${(rocketX + 42).toFixed(1)}" y1="${(rocketY + 62).toFixed(1)}" x2="${rocketX.toFixed(1)}" y2="${rocketY.toFixed(1)}" stroke="${colB}" stroke-width="8" stroke-linecap="round" stroke-opacity="0.65"/>
        <circle cx="${rocketX.toFixed(1)}" cy="${rocketY.toFixed(1)}" r="12" fill="#f8fafc"/>
      `;
    }
    case 'culinary_studio': {
      const steam = [-1, 0, 1]
        .map(idx => {
          const sx = w * 0.5 + idx * 46;
          const drift = Math.sin(phase + idx * 1.3) * 18;
          const rise = t * 38;
          return `<path d="M ${sx.toFixed(1)},${(h * 0.58 - rise).toFixed(1)} Q ${(sx + drift).toFixed(1)},${(h * 0.48 - rise).toFixed(1)} ${(sx - drift * 0.6).toFixed(1)},${(h * 0.36 - rise).toFixed(1)}" stroke="#f8fafc" stroke-width="6" stroke-linecap="round" fill="none" stroke-opacity="${(0.55 - t * 0.25).toFixed(2)}"/>`;
        })
        .join('');
      const embers = Array.from({ length: 10 }, (_, ei) => {
        const ex = w * (0.2 + (ei * 0.07));
        const ey = h * (0.78 - ((t * 0.35 + ei * 0.11) % 0.45));
        return `<circle cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="${(3 + (ei % 3) * 2).toFixed(1)}" fill="${colB}" fill-opacity="0.75"/>`;
      }).join('');
      return `
        ${embers}
        ${steam}
        <path d="M ${(w * 0.24).toFixed(1)},${(h * 0.62).toFixed(1)} Q ${(w * 0.5).toFixed(1)},${(h * 0.84).toFixed(1)} ${(w * 0.76).toFixed(1)},${(h * 0.62).toFixed(1)} Z" fill="${colA}" fill-opacity="0.88"/>
        <ellipse cx="${(w * 0.5).toFixed(1)}" cy="${(h * 0.62).toFixed(1)}" rx="${(w * 0.26).toFixed(1)}" ry="18" fill="${colB}" fill-opacity="0.82"/>
      `;
    }
    case 'stage_beat': {
      const beamOffset = Math.sin(phase) * w * 0.26;
      const pulseR = Math.min(w, h) * (0.14 + 0.08 * Math.abs(Math.sin(phase * 1.5)));
      const bars = Array.from({ length: 14 }, (_, bi) => {
        const amp = 0.25 + 0.75 * Math.abs(Math.sin(phase * 1.6 + bi * 0.55));
        const bh = 24 + amp * (h * 0.16);
        const bw = Math.max(10, Math.trunc((w * 0.68) / 22));
        const bx = w * 0.16 + bi * ((w * 0.68) / 14);
        return `<rect x="${bx.toFixed(1)}" y="${(h * 0.84 - bh).toFixed(1)}" width="${bw}" height="${bh.toFixed(1)}" rx="${Math.trunc(bw / 2)}" fill="${bi % 2 === 0 ? colA : colB}" fill-opacity="0.88"/>`;
      }).join('');
      return `
        <polygon points="${(w * 0.2).toFixed(1)},0 ${(w * 0.5 + beamOffset - 90).toFixed(1)},${h} ${(w * 0.5 + beamOffset + 90).toFixed(1)},${h}" fill="${colA}" fill-opacity="0.24"/>
        <polygon points="${(w * 0.8).toFixed(1)},0 ${(w * 0.5 - beamOffset - 90).toFixed(1)},${h} ${(w * 0.5 - beamOffset + 90).toFixed(1)},${h}" fill="${colB}" fill-opacity="0.22"/>
        <circle cx="${(w * 0.5).toFixed(1)}" cy="${(h * 0.42).toFixed(1)}" r="${(pulseR * 1.5).toFixed(1)}" stroke="${colA}" stroke-width="4" fill="none" stroke-opacity="0.5"/>
        <circle cx="${(w * 0.5).toFixed(1)}" cy="${(h * 0.42).toFixed(1)}" r="${pulseR.toFixed(1)}" fill="${colB}" fill-opacity="0.35"/>
        ${bars}
      `;
    }
    case 'beauty_silk': {
      const silk1 = buildWavePath(w, h * 0.45, 36, 1.2, phase, h);
      const silk2 = buildWavePath(w, h * 0.62, 28, 1.6, -phase + 1.1, h);
      const orbs = Array.from({ length: 8 }, (_, oi) => {
        const ox = w * (0.14 + ((oi * 0.13 + t * 0.12) % 0.78));
        const oy = h * (0.2 + ((oi * 0.17) % 0.55) + 0.04 * Math.sin(phase + oi));
        const or = 14 + (oi % 4) * 12;
        return `<circle cx="${ox.toFixed(1)}" cy="${oy.toFixed(1)}" r="${or}" fill="${oi % 2 === 0 ? colB : '#ffffff'}" fill-opacity="0.22"/>`;
      }).join('');
      return `
        ${orbs}
        <path d="${silk1}" fill="${colA}" fill-opacity="0.32"/>
        <path d="${silk2}" fill="${colB}" fill-opacity="0.26"/>
      `;
    }
    case 'speed_street': {
      const horizonY = h * 0.48;
      const road = `<polygon points="${(w * 0.44).toFixed(1)},${horizonY.toFixed(1)} ${(w * 0.56).toFixed(1)},${horizonY.toFixed(1)} ${(w * 0.96).toFixed(1)},${h} ${(w * 0.04).toFixed(1)},${h}" fill="#090d16" fill-opacity="0.88"/>`;
      const dashes = Array.from({ length: 5 }, (_, di) => {
        const f = ((di / 5) + t * 0.85) % 1;
        const y1 = horizonY + f * f * (h - horizonY);
        const len = 14 + f * 48;
        return `<line x1="${(w * 0.5).toFixed(1)}" y1="${y1.toFixed(1)}" x2="${(w * 0.5).toFixed(1)}" y2="${(y1 + len).toFixed(1)}" stroke="${colB}" stroke-width="${(3 + f * 5).toFixed(1)}" stroke-linecap="round"/>`;
      }).join('');
      return `
        <circle cx="${(w * 0.5).toFixed(1)}" cy="${(horizonY - 24).toFixed(1)}" r="${(Math.min(w, h) * 0.14).toFixed(1)}" fill="${colA}" fill-opacity="0.35"/>
        ${road}
        ${dashes}
        <circle cx="${(w * 0.36).toFixed(1)}" cy="${(h * 0.72).toFixed(1)}" r="16" fill="${colA}" fill-opacity="0.85"/>
        <circle cx="${(w * 0.64).toFixed(1)}" cy="${(h * 0.72).toFixed(1)}" r="16" fill="${colA}" fill-opacity="0.85"/>
      `;
    }
    case 'nature_mountain':
    default: {
      const sunX = w * (0.28 + (sceneIdx * 0.22 + t * 0.16));
      const sunY = h * (0.34 - Math.sin(t * Math.PI) * 0.06);
      const mist1 = buildWavePath(w, h * 0.68, 12, 1.4, phase * 0.7, h);
      return `
        <circle cx="${sunX.toFixed(1)}" cy="${sunY.toFixed(1)}" r="${(Math.min(w, h) * 0.11).toFixed(1)}" fill="${colB}" fill-opacity="0.88"/>
        <polygon points="0,${(h * 0.72).toFixed(1)} ${(w * 0.28).toFixed(1)},${(h * 0.44).toFixed(1)} ${(w * 0.58).toFixed(1)},${(h * 0.72).toFixed(1)}" fill="${colA}" fill-opacity="0.52"/>
        <polygon points="${(w * 0.36).toFixed(1)},${(h * 0.74).toFixed(1)} ${(w * 0.72).toFixed(1)},${(h * 0.4).toFixed(1)} ${w},${(h * 0.74).toFixed(1)}" fill="${rgbStr(bgDark)}" fill-opacity="0.78"/>
        <path d="${mist1}" fill="#f8fafc" fill-opacity="0.16"/>
      `;
    }
  }
}

async function renderAnimatedSceneFramePng(
  outPath: string,
  w: number,
  h: number,
  plan: PromptVisualPlan,
  sceneIdx: number,
  frameProgress: number,
): Promise<void> {
  const [bgDark, accentA, accentB] = plan.palette;
  const worldSvg = buildWorldSvgElements(w, h, plan, sceneIdx, frameProgress);

  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs>
      <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${rgbStr(bgDark)}"/>
        <stop offset="55%" stop-color="${rgbStr(accentA)}" stop-opacity="0.45"/>
        <stop offset="100%" stop-color="${rgbStr(accentB)}" stop-opacity="0.35"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="32%" r="52%">
        <stop offset="0%" stop-color="${rgbStr(accentB)}" stop-opacity="0.38"/>
        <stop offset="100%" stop-color="${rgbStr(bgDark)}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="${rgbStr(bgDark)}"/>
    <rect width="${w}" height="${h}" fill="url(#bgGrad)"/>
    <rect width="${w}" height="${h}" fill="url(#glow)"/>
    ${worldSvg}
  </svg>`;

  await sharp(Buffer.from(svg)).png().toFile(outPath);
}

function buildSceneVisualPrompts(prompt: string, niche: string): [string, string, string] {
  const clean = prompt.replace(/\s+/g, ' ').trim() || 'cinematic nature landscape';
  const nicheStyle =
    niche && niche !== 'auto_detect' && niche !== 'mini_vlog'
      ? `, ${niche.replace(/_/g, ' ')} aesthetic`
      : '';
  const suffix = `${nicheStyle}, cinematic lighting, ultra detailed, vivid colors, no text, no words, no letters, no watermark`;
  return [
    `Wide establishing shot of ${clean}${suffix}`,
    `Dynamic mid-action close-up of ${clean}${suffix}`,
    `Dramatic golden-hour finale shot of ${clean}${suffix}`,
  ];
}

async function fetchOpenSourceAiKeyframePng(
  scenePrompt: string,
  w: number,
  h: number,
  seed: number,
  outPath: string,
): Promise<boolean> {
  try {
    const aiW = w > h ? 768 : 512;
    const aiH = w > h ? 432 : w === h ? 512 : 896;
    const encoded = encodeURIComponent(scenePrompt.slice(0, 280));
    const url = `https://image.pollinations.ai/prompt/${encoded}?width=${aiW}&height=${aiH}&model=flux&nologo=true&seed=${seed}`;
    const res = await fetch(url, { signal: AbortSignal.timeout(22000) });
    if (!res.ok) return false;
    const arr = await res.arrayBuffer();
    if (arr.byteLength < 2048) return false;
    await sharp(Buffer.from(arr))
      .resize(w, h, { fit: 'cover', position: 'centre' })
      .png()
      .toFile(outPath);
    return true;
  } catch {
    return false;
  }
}

export async function synthesizePromptVideoMp4(params: {
  prompt: string;
  niche: string;
  durationSec: number;
  aspectRatio: string;
  outputPath: string;
  ffmpegBin: string;
  audioCacheDir?: string;
  templateId?: string | null;
}): Promise<[CaptionWord[], PromptScene[]]> {
  const {
    prompt,
    niche,
    durationSec,
    aspectRatio,
    outputPath,
    ffmpegBin,
    audioCacheDir,
    templateId = null,
  } = params;

  const tplPreset = getTemplatePreset(templateId);
  const plan = parsePromptVisualPlan(prompt, niche, tplPreset);
  const [scenes, words] = buildPromptScenesAndWords(prompt, niche, durationSec);

  const [w, h] =
    aspectRatio === '16:9'
      ? [1280, 720]
      : aspectRatio === '4:5'
        ? [720, 900]
        : [720, 1280];
  const fps = 24;
  const framesPerScene = 10;

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cutclip_prompt_'));

  try {
    const trackId =
      niche === 'cooking_food'
        ? 'lofi_indie_01'
        : niche === 'corporate_explainer'
          ? 'atlas_pulse_14'
          : niche === 'travel'
            ? 'acoustic_sun_03'
            : 'synth_neon_04';

    const musicWav = ensureMusicPreviewWav(
      audioCacheDir || tmpDir,
      trackId,
      Math.max(6.0, durationSec),
    );

    const allowRemoteAi =
      !process.env.NODE_TEST_CONTEXT &&
      process.env.NODE_ENV !== 'test' &&
      process.env.CUTCLIP_OFFLINE_AI !== '1';

    let usedAiKeyframes = false;
    const aiPaths = scenes.map((_, idx) => path.join(tmpDir, `ai_scene_${idx}.png`));
    if (allowRemoteAi) {
      const scenePrompts = buildSceneVisualPrompts(prompt, niche);
      const baseSeed = Math.floor(Date.now() % 100000);
      const results = await Promise.all(
        scenes.map((_, idx) =>
          fetchOpenSourceAiKeyframePng(
            scenePrompts[idx] ?? scenePrompts[0],
            w,
            h,
            baseSeed + idx * 17,
            aiPaths[idx],
          ),
        ),
      );
      usedAiKeyframes = results.every(Boolean);
    }

    const args: string[] = ['-y'];
    const filterParts: string[] = [];
    const concatInputs: string[] = [];

    if (usedAiKeyframes) {
      for (let i = 0; i < scenes.length; i += 1) {
        const sc = scenes[i];
        const scDur = Math.max(0.5, roundN(sc.end - sc.start, 3));
        const nFrames = Math.max(12, Math.round(scDur * fps));
        args.push('-loop', '1', '-framerate', String(fps), '-t', scDur.toFixed(3), '-i', aiPaths[i]);
        const motionExpr =
          i === 0
            ? `z='1.0+0.12*min(1\\,on/${nFrames})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`
            : i === 1
              ? `z='1.10':x='(iw-iw/zoom)*(0.2+0.6*min(1\\,on/${nFrames}))':y='ih/2-(ih/zoom/2)'`
              : `z='1.12-0.10*min(1\\,on/${nFrames})':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`;
        filterParts.push(
          `[${i}:v]scale=${w}:${h},zoompan=${motionExpr}:d=1:s=${w}x${h}:fps=${fps},setsar=1[sv${i}]`,
        );
        concatInputs.push(`[sv${i}]`);
      }
    } else {
      for (let i = 0; i < scenes.length; i += 1) {
        const sc = scenes[i];
        const scDur = Math.max(0.5, roundN(sc.end - sc.start, 3));
        const seqPattern = path.join(tmpDir, `scene_${i}_%02d.png`);
        for (let f = 0; f < framesPerScene; f += 1) {
          const framePath = path.join(tmpDir, `scene_${i}_${String(f).padStart(2, '0')}.png`);
          await renderAnimatedSceneFramePng(framePath, w, h, plan, i, f / Math.max(1, framesPerScene - 1));
        }
        const inRate = Math.max(0.5, framesPerScene / scDur);
        args.push('-framerate', inRate.toFixed(4), '-i', seqPattern);
        filterParts.push(
          `[${i}:v]scale=${w}:${h},fps=${fps},setsar=1[sv${i}]`,
        );
        concatInputs.push(`[sv${i}]`);
      }
    }

    const audioInIdx = scenes.length;
    args.push('-i', musicWav);

    filterParts.push(`${concatInputs.join('')}concat=n=${scenes.length}:v=1:a=0[v_out]`);
    filterParts.push(
      `[${audioInIdx}:a]aloop=loop=-1:size=2e+09,atrim=0:${durationSec.toFixed(3)},asetpts=PTS-STARTPTS,volume=0.65,aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a_out]`,
    );

    args.push(
      '-filter_complex',
      filterParts.join(';'),
      '-map',
      '[v_out]',
      '-map',
      '[a_out]',
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-shortest',
      '-movflags',
      '+faststart',
      outputPath,
    );

    await runCmd(ffmpegBin, args, { cwd: tmpDir });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  return [words, scenes];
}

export { resolveFfmpegBinaries };
