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

async function renderSceneCardPng(
  outPath: string,
  w: number,
  h: number,
  scene: PromptScene,
  roleBadge: string,
  palette: [[number, number, number], [number, number, number], [number, number, number]],
): Promise<void> {
  const [bgDark, accentA, accentB] = palette;
  const pillW = Math.min(360, Math.trunc(w * 0.62));
  const pillX = Math.trunc((w - pillW) / 2);
  const pillY = Math.trunc(h * 0.07);
  const cardX = Math.trunc(w * 0.08);
  const cardW = Math.trunc(w * 0.84);
  const cardY = Math.trunc(h * 0.22);
  const cardH = Math.trunc(h * 0.36);

  const lines = wrapLines(scene.text, w > h ? 34 : 22, 3);
  const headlineSize = Math.max(24, Math.trunc(Math.min(w, h) * 0.044));
  const badgeSize = Math.max(14, Math.trunc(Math.min(w, h) * 0.022));
  const lineHeight = Math.trunc(headlineSize * 1.32);
  const textStartY = Math.trunc(cardY + cardH * 0.42 - ((lines.length - 1) * lineHeight) / 2);

  const textElements = lines
    .map(
      (ln, idx) =>
        `<text x="${Math.trunc(w / 2)}" y="${textStartY + idx * lineHeight}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${headlineSize}" fill="#f8fafc">${escapeXml(ln)}</text>`,
    )
    .join('');

  const barCount = 16;
  const specW = Math.trunc(w * 0.56);
  const specX0 = Math.trunc((w - specW) / 2);
  const specBaseY = Math.trunc(h * 0.89);
  const bw = Math.max(5, Math.trunc(specW / (barCount * 2)));
  const gap = Math.trunc(specW / barCount);
  const bars = Array.from({ length: barCount }, (_, bi) => {
    const amp = 0.35 + 0.65 * Math.abs(Math.sin(scene.index * 1.3 + bi * 0.6));
    const bh = Math.trunc(8 + amp * 28);
    const bx = specX0 + bi * gap + Math.trunc((gap - bw) / 2);
    const col = bi % 2 === 0 ? rgbStr(accentA) : rgbStr(accentB);
    return `<rect x="${bx}" y="${specBaseY - bh}" width="${bw}" height="${bh}" rx="${Math.max(2, Math.trunc(bw / 2))}" fill="${col}" fill-opacity="0.88"/>`;
  }).join('');

  const progressRatio = scene.index / 3;
  const barX = Math.trunc(w * 0.16);
  const barTotalW = Math.trunc(w * 0.68);
  const barY = Math.trunc(h * 0.925);

  const svg = `
  <svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
    <defs>
      <linearGradient id="bgGrad" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${rgbStr(bgDark)}"/>
        <stop offset="55%" stop-color="${rgbStr(accentA)}" stop-opacity="0.45"/>
        <stop offset="100%" stop-color="${rgbStr(accentB)}" stop-opacity="0.35"/>
      </linearGradient>
      <radialGradient id="glow" cx="50%" cy="32%" r="48%">
        <stop offset="0%" stop-color="${rgbStr(accentB)}" stop-opacity="0.45"/>
        <stop offset="100%" stop-color="${rgbStr(bgDark)}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="${rgbStr(bgDark)}"/>
    <rect width="${w}" height="${h}" fill="url(#bgGrad)"/>
    <rect width="${w}" height="${h}" fill="url(#glow)"/>
    <rect x="${pillX}" y="${pillY}" width="${pillW}" height="34" rx="17" fill="#080e1e" fill-opacity="0.82" stroke="${rgbStr(accentB)}" stroke-width="2"/>
    <text x="${Math.trunc(w / 2)}" y="${pillY + 22}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${badgeSize}" fill="#f8fafc">${escapeXml(`${scene.badge} · ${roleBadge}`)}</text>
    <rect x="${cardX}" y="${cardY}" width="${cardW}" height="${cardH}" rx="24" fill="#0b1224" fill-opacity="0.72" stroke="${rgbStr(accentA)}" stroke-opacity="0.65" stroke-width="2"/>
    ${textElements}
    <text x="${Math.trunc(w / 2)}" y="${cardY + cardH - 28}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="600" font-size="${badgeSize}" fill="${rgbStr(accentB)}">CUTCLIP AI STORYTELLER</text>
    ${bars}
    <rect x="${barX}" y="${barY}" width="${barTotalW}" height="5" rx="3" fill="#1e293b" fill-opacity="0.8"/>
    <rect x="${barX}" y="${barY}" width="${Math.max(8, Math.trunc(barTotalW * progressRatio))}" height="5" rx="3" fill="${rgbStr(accentB)}"/>
  </svg>`;

  await sharp(Buffer.from(svg)).png().toFile(outPath);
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
  const roleBadge = tplPreset
    ? tplPreset.role_badge
    : niche.replace(/_/g, ' ').toUpperCase();
  const palette = tplPreset ? tplPreset.palette : NICHE_PALETTES[niche] ?? DEFAULT_PALETTE;
  const [scenes, words] = buildPromptScenesAndWords(prompt, niche, durationSec);

  const [w, h] =
    aspectRatio === '16:9'
      ? [1280, 720]
      : aspectRatio === '4:5'
        ? [720, 900]
        : [720, 1280];
  const fps = 24;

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

    const cardPaths: string[] = [];
    const args: string[] = ['-y'];
    const filterParts: string[] = [];
    const concatInputs: string[] = [];

    for (let i = 0; i < scenes.length; i += 1) {
      const sc = scenes[i];
      const scDur = Math.max(0.5, roundN(sc.end - sc.start, 3));
      const cardPath = path.join(tmpDir, `scene_${i}.png`);
      await renderSceneCardPng(cardPath, w, h, sc, roleBadge, palette);
      cardPaths.push(cardPath);
      args.push('-loop', '1', '-framerate', String(fps), '-t', scDur.toFixed(3), '-i', cardPath);
      const nFrames = Math.max(12, Math.round(scDur * fps));
      filterParts.push(
        `[${i}:v]scale=${w}:${h},zoompan=z='1.0+0.05*min(1\\,on/${nFrames})':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=${w}x${h}:fps=${fps},setsar=1[sv${i}]`,
      );
      concatInputs.push(`[sv${i}]`);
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
