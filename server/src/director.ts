import crypto from 'node:crypto';
import {
  AudioMixSchema,
  BlueprintProfileSchema,
  CanvasConfigSchema,
  CaptionWord,
  CaptionsConfigSchema,
  CompositionBlueprint,
  ContentCategory,
  FocalPoint,
  QualityPreset,
  RawClipAsset,
  ResolutionTier,
  SafeZoneSchema,
  TimelineSegment,
  ZoomKeyframe,
} from './models.js';

export const FILLER_WORDS = new Set(['um', 'uh', 'erm', 'ah', 'like', 'you know']);

export interface NicheProfile {
  category: string;
  pacing_style: string;
  silence_cut_enabled: boolean;
  min_silence_sec: number;
  zoom_interval_sec: number;
  zoom_scale: number;
  color_lut: string;
  caption_template: string;
  bg_music_genre: string;
  bpm: number;
  recommended_post_time: string;
}

export const NICHE_PROFILES: Record<string, NicheProfile> = {
  cooking_food: {
    category: 'cooking_food',
    pacing_style: 'viral_fast',
    silence_cut_enabled: true,
    min_silence_sec: 0.4,
    zoom_interval_sec: 2.5,
    zoom_scale: 1.15,
    color_lut: 'crisp_truecolor_food.cube',
    caption_template: 'hormozi_punch',
    bg_music_genre: 'Upbeat Lo-Fi',
    bpm: 102,
    recommended_post_time: 'Thursday 18:30 IST',
  },
  mini_vlog: {
    category: 'mini_vlog',
    pacing_style: 'viral_fast',
    silence_cut_enabled: true,
    min_silence_sec: 0.35,
    zoom_interval_sec: 2.5,
    zoom_scale: 1.15,
    color_lut: 'cutclip_crystal_rec709.cube',
    caption_template: 'hormozi_punch',
    bg_music_genre: 'Upbeat Indie',
    bpm: 108,
    recommended_post_time: 'Today 19:00 IST',
  },
  daily_routine: {
    category: 'daily_routine',
    pacing_style: 'conversational',
    silence_cut_enabled: true,
    min_silence_sec: 0.35,
    zoom_interval_sec: 3.0,
    zoom_scale: 1.12,
    color_lut: 'warm_morning_rec709.cube',
    caption_template: 'aesthetic_minimal',
    bg_music_genre: 'Lo-Fi',
    bpm: 92,
    recommended_post_time: 'Tomorrow 08:30 IST',
  },
  grwm_gurwm: {
    category: 'grwm_gurwm',
    pacing_style: 'conversational',
    silence_cut_enabled: true,
    min_silence_sec: 0.35,
    zoom_interval_sec: 2.5,
    zoom_scale: 1.15,
    color_lut: 'warm_skintone_glow.cube',
    caption_template: 'aesthetic_minimal',
    bg_music_genre: 'Lo-Fi',
    bpm: 96,
    recommended_post_time: 'Friday 19:30 IST',
  },
  travel: {
    category: 'travel',
    pacing_style: 'cinematic',
    silence_cut_enabled: true,
    min_silence_sec: 0.5,
    zoom_interval_sec: 3.5,
    zoom_scale: 1.1,
    color_lut: 'teal_orange_travel.cube',
    caption_template: 'aesthetic_minimal',
    bg_music_genre: 'Cinematic Acoustic',
    bpm: 110,
    recommended_post_time: 'Saturday 11:00 IST',
  },
  fashion: {
    category: 'fashion',
    pacing_style: 'beat_synced',
    silence_cut_enabled: true,
    min_silence_sec: 0.4,
    zoom_interval_sec: 2.0,
    zoom_scale: 1.15,
    color_lut: 'editorial_clean.cube',
    caption_template: 'aesthetic_minimal',
    bg_music_genre: 'Synthwave',
    bpm: 118,
    recommended_post_time: 'Friday 20:00 IST',
  },
  dancing: {
    category: 'dancing',
    pacing_style: 'beat_synced',
    silence_cut_enabled: false,
    min_silence_sec: 999.0,
    zoom_interval_sec: 2.0,
    zoom_scale: 1.12,
    color_lut: 'vivid_stage_pop.cube',
    caption_template: 'aesthetic_minimal',
    bg_music_genre: 'Original Track',
    bpm: 124,
    recommended_post_time: 'Saturday 20:30 IST',
  },
  corporate_explainer: {
    category: 'corporate_explainer',
    pacing_style: 'corporate',
    silence_cut_enabled: true,
    min_silence_sec: 0.35,
    zoom_interval_sec: 4.0,
    zoom_scale: 1.1,
    color_lut: 'neutral_studio_rec709.cube',
    caption_template: 'corporate_clean',
    bg_music_genre: 'Minimal Corporate',
    bpm: 95,
    recommended_post_time: 'Tuesday 09:30 IST',
  },
  long_form: {
    category: 'long_form',
    pacing_style: 'conversational',
    silence_cut_enabled: true,
    min_silence_sec: 0.45,
    zoom_interval_sec: 6.0,
    zoom_scale: 1.1,
    color_lut: 'cutclip_crystal_rec709.cube',
    caption_template: 'corporate_clean',
    bg_music_genre: 'Lo-Fi',
    bpm: 90,
    recommended_post_time: 'Sunday 17:00 IST',
  },
};

export const NICHE_KEYWORDS: Record<string, string[]> = {
  cooking_food: ['cook', 'pan', 'garlic', 'recipe', 'bake', 'pasta', 'taste', 'salt', 'kitchen'],
  grwm_gurwm: ['grwm', 'gurwm', 'makeup', 'skincare', 'serum', 'outfit', 'ready with me', 'lipstick'],
  travel: ['flight', 'airport', 'hotel', 'beach', 'mountain', 'trip', 'itinerary', 'travel'],
  fashion: ['fit', 'jacket', 'sneakers', 'styling', 'wardrobe', 'dress', 'fashion'],
  dancing: ['choreo', 'dance', 'beat', 'step', 'groove'],
  corporate_explainer: ['kpi', 'strategy', 'revenue', 'startup', 'product', 'workflow', 'team', 'meeting'],
  daily_routine: ['morning', 'routine', 'wake up', 'gym', 'coffee', 'journal'],
};

function roundN(v: number, digits = 3): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

export function classifyNiche(
  requested: ContentCategory,
  words: CaptionWord[],
  durationSec: number,
): string {
  if (requested !== 'auto_detect') {
    return requested;
  }
  if (durationSec >= 180.0) {
    return 'long_form';
  }
  const transcriptLower = words.map(w => w.text.toLowerCase()).join(' ');
  let bestCat = 'mini_vlog';
  let bestHits = 0;
  for (const [cat, kws] of Object.entries(NICHE_KEYWORDS)) {
    const hits = kws.reduce((acc, kw) => (transcriptLower.includes(kw) ? acc + 1 : acc), 0);
    if (hits > bestHits) {
      bestHits = hits;
      bestCat = cat;
    }
  }
  return bestCat;
}

export function invertSilencesToSpeechCuts(
  durationSec: number,
  silences: Array<[number, number]>,
  padSec = 0.04,
  minSegmentSec = 0.3,
): Array<[number, number]> {
  if (!silences.length) {
    return [[0.0, roundN(durationSec, 3)]];
  }

  const sorted = [...silences].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const kept: Array<[number, number]> = [];
  let cursor = 0.0;
  for (const [sStart, sEnd] of sorted) {
    const segEnd = Math.min(durationSec, sStart + padSec);
    if (segEnd - cursor >= minSegmentSec) {
      kept.push([roundN(cursor, 3), roundN(segEnd, 3)]);
    }
    cursor = Math.max(cursor, sEnd - padSec);
  }
  if (durationSec - cursor >= minSegmentSec) {
    kept.push([roundN(cursor, 3), roundN(durationSec, 3)]);
  }

  const merged: Array<[number, number]> = [];
  for (const [start, end] of kept) {
    if (merged.length > 0 && start <= merged[merged.length - 1][1] + 0.05) {
      merged[merged.length - 1] = [merged[merged.length - 1][0], Math.max(merged[merged.length - 1][1], end)];
    } else {
      merged.push([start, end]);
    }
  }
  return merged.length ? merged : [[0.0, roundN(durationSec, 3)]];
}

export function canvasDimensions(
  qualityPreset: QualityPreset,
  aspectRatio: string,
  resolutionTier?: ResolutionTier | null,
  fpsOverride?: number | null,
): [number, number, number] {
  let tier = resolutionTier ?? null;
  if (!tier) {
    if (qualityPreset === '720p_30fps') tier = '720p';
    else if (qualityPreset === '2k_60fps') tier = '2k';
    else if (qualityPreset === '4k_30fps' || qualityPreset === '4k_60fps') tier = '4k';
    else tier = '1080p';
  }

  const fps =
    fpsOverride ??
    (qualityPreset === '1080p_60fps' || qualityPreset === '2k_60fps' || qualityPreset === '4k_60fps'
      ? 60
      : 30);

  const dimTable: Record<string, [number, number]> = {
    '720p|9:16': [720, 1280],
    '720p|16:9': [1280, 720],
    '720p|4:5': [720, 900],
    '720p|3:4': [720, 960],
    '720p|2:3': [720, 1080],
    '720p|3:2': [1080, 720],
    '720p|1:1': [720, 720],
    '720p|4:3': [960, 720],
    '720p|2.35:1': [1280, 544],
    '720p|21:9': [1280, 548],
    '1080p|9:16': [1080, 1920],
    '1080p|16:9': [1920, 1080],
    '1080p|4:5': [1080, 1350],
    '1080p|3:4': [1080, 1440],
    '1080p|2:3': [1080, 1620],
    '1080p|3:2': [1620, 1080],
    '1080p|1:1': [1080, 1080],
    '1080p|4:3': [1440, 1080],
    '1080p|2.35:1': [1920, 816],
    '1080p|21:9': [1920, 822],
    '2k|9:16': [1440, 2560],
    '2k|16:9': [2560, 1440],
    '2k|4:5': [1440, 1800],
    '2k|3:4': [1440, 1920],
    '2k|2:3': [1440, 2160],
    '2k|3:2': [2160, 1440],
    '2k|1:1': [1440, 1440],
    '2k|4:3': [1920, 1440],
    '2k|2.35:1': [2560, 1090],
    '2k|21:9': [2560, 1098],
    '4k|9:16': [2160, 3840],
    '4k|16:9': [3840, 2160],
    '4k|4:5': [1728, 2160],
    '4k|3:4': [2160, 2880],
    '4k|2:3': [2160, 3240],
    '4k|3:2': [3240, 2160],
    '4k|1:1': [2160, 2160],
    '4k|4:3': [2880, 2160],
    '4k|2.35:1': [3840, 1634],
    '4k|21:9': [3840, 1646],
  };
  let dims = dimTable[`${tier}|${aspectRatio}`];
  if (!dims) {
    const m = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec((aspectRatio || '').trim());
    const baseShort = tier === '720p' ? 720 : tier === '2k' ? 1440 : tier === '4k' ? 2160 : 1080;
    if (m) {
      const rw = parseFloat(m[1]);
      const rh = parseFloat(m[2]);
      if (rw > 0 && rh > 0) {
        const wEven = Math.max(64, Math.trunc(Math.round(rw >= rh ? (baseShort * 16) / 9 : baseShort) / 2) * 2);
        const hEven = Math.max(64, Math.trunc(Math.round((wEven * rh) / rw) / 2) * 2);
        dims = [wEven, hEven];
      }
    }
  }
  const [width, height] = dims ?? [1080, 1920];
  return [width, height, fps];
}

export interface FaceTrackSample {
  t: number;
  x: number;
  y: number;
}

function lookupFocalPoint(faceTracks: FaceTrackSample[], midSec: number): FocalPoint {
  if (!faceTracks.length) {
    return { x: 0.5, y: 0.35 };
  }
  let nearest = faceTracks[0];
  let bestDiff = Math.abs(nearest.t - midSec);
  for (let i = 1; i < faceTracks.length; i += 1) {
    const diff = Math.abs(faceTracks[i].t - midSec);
    if (diff < bestDiff) {
      bestDiff = diff;
      nearest = faceTracks[i];
    }
  }
  return { x: nearest.x, y: nearest.y };
}

function buildPlatformPackages(
  category: string,
  hookText: string,
  hookStart: number,
  postTime: string,
): Record<string, unknown> {
  const readable = category
    .split('_')
    .map(p => (p ? p[0].toUpperCase() + p.slice(1) : p))
    .join(' ');
  return {
    youtube: {
      title_variants: [
        `Stop Doing ${readable} the Slow Way (Try This)`,
        `${readable} Workflow: Crystal-Clear 4K Breakdown`,
        `Why Most Creators Lose Retention in ${readable}`,
      ],
      description:
        `${hookText}\n\n` +
        'Edited automatically with CutClip AI Director: >350ms pause removal, ' +
        'studio vocal warmth (-14 LUFS), and 2.5s pattern-interrupt pacing.\n\n' +
        'Chapters:\n0:00 Hook\n0:03 Core Breakdown\n0:07 Final Takeaway',
      tags: ['cutclip', category, 'shorts', '4kcreator', 'contentworkflow'],
      chapters: [
        { time: '0:00', label: 'Viral Hook' },
        { time: '0:03', label: 'Main Sequence' },
      ],
      recommended_post_time: postTime,
    },
    instagram: {
      caption: `${hookText} Save this workflow before your next shoot.`,
      hashtags: ['#cutclip', '#contentcreator', `#${category}`, '#reelsworkflow'],
      cover_frame_sec: hookStart,
      recommended_post_time: postTime,
    },
    facebook: {
      caption:
        `${hookText}\n\n` +
        'Editing used to take half my day until I switched to automated silence + pacing cuts. ' +
        'How many hours does one Reel or Short take you right now?',
      silent_first_captions: true,
      recommended_post_time: postTime,
    },
  };
}

export function recalculateTimelineFromWords(
  blueprint: CompositionBlueprint,
): CompositionBlueprint {
  const words = blueprint.captions.words ?? [];
  let cursor = 0.0;
  const updatedSegments: TimelineSegment[] = [];

  for (const seg of blueprint.timeline_segments) {
    const nextSeg: TimelineSegment = { ...seg };
    if (!nextSeg.is_hook && words.length > 0) {
      const covered = words.filter(
        w => w.end_sec > nextSeg.source_start_sec && w.start_sec < nextSeg.source_end_sec,
      );
      if (covered.length > 0 && covered.every(w => w.deleted)) {
        nextSeg.excluded_by_user = true;
      }
    }

    if (nextSeg.excluded_by_user) {
      updatedSegments.push(nextSeg);
      continue;
    }

    const dur = Math.max(
      0.0,
      roundN((nextSeg.source_end_sec - nextSeg.source_start_sec) / Math.max(nextSeg.speed, 0.25), 3),
    );
    nextSeg.timeline_start_sec = roundN(cursor, 3);
    nextSeg.timeline_end_sec = roundN(cursor + dur, 3);
    cursor = nextSeg.timeline_end_sec;
    updatedSegments.push(nextSeg);
  }

  return {
    ...blueprint,
    timeline_segments: updatedSegments,
    analysis_metadata: {
      ...blueprint.analysis_metadata,
      edited_duration_sec: roundN(cursor, 3),
    },
  };
}

export interface BuildBlueprintParams {
  projectId: string;
  clip: RawClipAsset;
  silences: Array<[number, number]>;
  words: CaptionWord[];
  faceTracks: FaceTrackSample[];
  whisperBackend: string;
  requestedCategory: ContentCategory;
  qualityPreset: QualityPreset;
  aspectRatio?: string;
  version?: number;
  autoHook?: boolean;
  autoCaptions?: boolean;
}

export function buildBlueprint(params: BuildBlueprintParams): CompositionBlueprint {
  const {
    projectId,
    clip,
    silences,
    words,
    faceTracks,
    whisperBackend,
    requestedCategory,
    qualityPreset,
    aspectRatio = '9:16',
    version = 1,
    autoHook = true,
    autoCaptions = true,
  } = params;

  const detectedCat = classifyNiche(requestedCategory, words, clip.duration_sec);
  const niche = NICHE_PROFILES[detectedCat] ?? NICHE_PROFILES.mini_vlog;

  const activeSilences = niche.silence_cut_enabled ? silences : [];
  const speechCuts = invertSilencesToSpeechCuts(clip.duration_sec, activeSilences);

  const cleanWords: CaptionWord[] = words.map(w => {
    const stripped = w.text.toLowerCase().replace(/^[.,!?]+|[.,!?]+$/g, '');
    const isFiller = FILLER_WORDS.has(stripped);
    const isEmphasis = w.text.replace(/^[.,!?]+|[.,!?]+$/g, '').length >= 6;
    return {
      word_id: w.word_id,
      text: w.text,
      start_sec: w.start_sec,
      end_sec: w.end_sec,
      emphasis: isEmphasis,
      color_hex: isEmphasis ? '#FFE600' : '#FFFFFF',
      emoji: w.emoji ?? null,
      deleted: Boolean(w.deleted || isFiller),
    };
  });

  const hookSeg: [number, number] =
    speechCuts.length > 0
      ? speechCuts.reduce((best, cur) =>
          Math.min(3.0, cur[1] - cur[0]) > Math.min(3.0, best[1] - best[0]) ? cur : best,
        )
      : [0.0, Math.min(3.0, clip.duration_sec)];

  const hookStart = hookSeg[0];
  const hookEnd = roundN(Math.min(hookSeg[1], hookStart + 3.0), 3);
  const hookWords = cleanWords
    .filter(w => !w.deleted && w.start_sec >= hookStart && w.end_sec <= hookEnd)
    .map(w => w.text);
  const hookText =
    hookWords.length > 0 ? hookWords.join(' ') : 'Watch till the end for the full transformation.';

  const segments: TimelineSegment[] = [];
  let timelineCursor = 0.0;

  if (autoHook && clip.duration_sec > 6.0 && hookEnd - hookStart >= 1.0) {
    const hookDur = roundN(hookEnd - hookStart, 3);
    segments.push({
      segment_id: 'seg_hook_000',
      clip_id: clip.clip_id,
      is_hook: true,
      source_start_sec: hookStart,
      source_end_sec: hookEnd,
      timeline_start_sec: 0.0,
      timeline_end_sec: hookDur,
      speed: 1.0,
      rotation_deg: 0,
      fine_rotate_deg: 0.0,
      flip_h: false,
      flip_v: false,
      reversed: false,
      crop_mode: 'fill',
      animation_in: 'none',
      volume: 1.0,
      clip_filter: null,
      clip_video_fx: null,
      mask_shape: 'none',
      mask_scale: 1.0,
      mask_invert: false,
      mask_feather: 0.0,
      mask_x_pct: 50.0,
      mask_y_pct: 50.0,
      mask_rotation_deg: 0.0,
      opacity: 1.0,
      fade_in_sec: 0.0,
      fade_out_sec: 0.0,
      crop_focal_point: lookupFocalPoint(faceTracks, (hookStart + hookEnd) / 2.0),
      zoom_keyframes: [{ at_sec: 0.0, scale: niche.zoom_scale, easing: 'punch' }],
      transition_in: 'hard_cut',
      sfx_cue: 'whoosh',
      b_roll_overlay: null,
      excluded_by_user: false,
    });
    timelineCursor = hookDur;
  }

  speechCuts.forEach(([srcStart, srcEnd], i) => {
    const idx = i + 1;
    const segDur = roundN(srcEnd - srcStart, 3);
    if (segDur <= 0) return;

    const zoomKfs: ZoomKeyframe[] = [
      {
        at_sec: 0.0,
        scale: idx % 2 === 1 ? 1.0 : niche.zoom_scale,
        easing: 'punch',
      },
    ];
    let t = niche.zoom_interval_sec;
    while (t < segDur - 0.5) {
      const scale =
        Math.trunc(t / niche.zoom_interval_sec) % 2 === 1 ? niche.zoom_scale : 1.0;
      zoomKfs.push({ at_sec: roundN(t, 2), scale, easing: 'ease_in_out' });
      t += niche.zoom_interval_sec;
    }

    segments.push({
      segment_id: `seg_${String(idx).padStart(3, '0')}`,
      clip_id: clip.clip_id,
      is_hook: false,
      source_start_sec: srcStart,
      source_end_sec: srcEnd,
      timeline_start_sec: roundN(timelineCursor, 3),
      timeline_end_sec: roundN(timelineCursor + segDur, 3),
      speed: 1.0,
      rotation_deg: 0,
      fine_rotate_deg: 0.0,
      flip_h: false,
      flip_v: false,
      reversed: false,
      crop_mode: 'fill',
      animation_in: 'none',
      volume: 1.0,
      clip_filter: null,
      clip_video_fx: null,
      mask_shape: 'none',
      mask_scale: 1.0,
      mask_invert: false,
      mask_feather: 0.0,
      mask_x_pct: 50.0,
      mask_y_pct: 50.0,
      mask_rotation_deg: 0.0,
      opacity: 1.0,
      fade_in_sec: 0.0,
      fade_out_sec: 0.0,
      crop_focal_point: lookupFocalPoint(faceTracks, (srcStart + srcEnd) / 2.0),
      zoom_keyframes: zoomKfs,
      transition_in: idx > 1 ? 'crossfade_100ms' : 'hard_cut',
      sfx_cue: idx % 3 === 0 ? 'pop' : null,
      b_roll_overlay: null,
      excluded_by_user: false,
    });
    timelineCursor = roundN(timelineCursor + segDur, 3);
  });

  const [width, height, fps] = canvasDimensions(qualityPreset, aspectRatio);

  return {
    blueprint_id: crypto.randomUUID(),
    project_id: projectId,
    version,
    generated_at: new Date().toISOString(),
    analysis_metadata: {
      source_file: clip.filename,
      source_duration_sec: clip.duration_sec,
      edited_duration_sec: roundN(timelineCursor, 3),
      silence_threshold_sec: niche.min_silence_sec,
      silences_removed_count: activeSilences.length,
      whisper_backend: whisperBackend,
      detected_silences: activeSilences.map(([s, e]) => ({
        start_sec: s,
        end_sec: e,
        duration_sec: roundN(e - s, 3),
      })),
    },
    profile: BlueprintProfileSchema.parse({
      category: detectedCat,
      pacing_style: niche.pacing_style,
      loop_enabled: aspectRatio === '9:16',
      color_lut: niche.color_lut,
      ai_sharpen: true,
    }),
    canvas: CanvasConfigSchema.parse({
      aspect_ratio: aspectRatio,
      width,
      height,
      fps,
      safe_zone: SafeZoneSchema.parse({ top_pct: 14.0, bottom_pct: 22.0, right_pct: 18.0 }),
    }),
    viral_hook: {
      enabled: autoHook && clip.duration_sec > 6.0,
      source_clip_id: clip.clip_id,
      source_start_sec: hookStart,
      source_end_sec: hookEnd,
      hook_text: hookText,
      hook_type: 'curiosity',
    },
    timeline_segments: segments,
    captions: CaptionsConfigSchema.parse({
      enabled: autoCaptions,
      template_id: niche.caption_template,
      font_family: 'Montserrat-ExtraBold',
      position_y_pct: 68.0,
      words: cleanWords,
    }),
    audio_mix: AudioMixSchema.parse({
      vocal_chain: {},
      bg_music: { genre: niche.bg_music_genre, bpm: niche.bpm },
    }),
    stickers: [],
    overlays: [],
    pip_overlays: [],
    sfx_events: [],
    platform_packages: buildPlatformPackages(
      detectedCat,
      hookText,
      hookStart,
      niche.recommended_post_time,
    ),
  };
}
