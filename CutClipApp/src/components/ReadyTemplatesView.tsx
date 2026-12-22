import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import { SafeLottieView } from './SafeGuards';
import {
  getPlanDefinition,
  getRequiredPlanBadge,
  hasPlanAccess,
  type PlanFeatureKey,
  type PlanTierId,
} from '../data/plans';
import {
  LOTTIE_PRESET_OPTIONS,
  getLottieAnimationSource,
  type LottiePresetId,
} from '../data/lottieAnimations';
import {
  CAPTION_STYLES,
  COLOR_FILTERS,
  OSS_COMMUNITY_TEMPLATES,
  READY_VIDEO_TEMPLATES,
  SONG_LIBRARY,
  getSeasonCountdownBadge,
  getSeasonalSpotlightCopy,
  getTemplateLottiePreset,
  isUpcomingSeasonalTemplate,
  type ReadyTemplateCategory,
  type ReadyVideoTemplate,
} from '../data/presets';
import {
  deleteCustomTemplate,
  fetchTemplateCatalog,
  getLibraryAudioUrl,
  saveCustomTemplate,
} from '../services/api';
import {
  hasNativeOrderedVideoPicker,
  pickOrderedVideos,
  playAuditionSound,
  stopAuditionSound,
  subscribeAuditionEnded,
} from '../services/audioBridge';
import { CARD_ELEVATION, RADII, type ThemePalette } from '../theme/tokens';
import type {
  AspectRatioOption,
  CompositionBlueprint,
  PickedClip,
  ProjectCreationProgress,
  SfxEvent,
  StickerOverlay,
  TextOverlayItem,
} from '../types/cutclip';
import { StudioIcon } from './StudioIcon';

interface ReadyTemplatesModalProps {
  visible: boolean;
  theme: ThemePalette;
  apiBase?: string;
  planId?: PlanTierId;
  busy: boolean;
  creationProgress?: ProjectCreationProgress | null;
  onClose: () => void;
  onUseWithClips: (tpl: ReadyVideoTemplate, clips: PickedClip[]) => void;
  onInstantCreate: (tpl: ReadyVideoTemplate) => void;
  onRequestUpgrade?: (featureKey: PlanFeatureKey, label: string) => void;
  onError: (msg: string) => void;
}

/**
 * Applies a Ready-Made Video Template's complete creative recipe (music, LUT,
 * video FX, captions, hook banner, beat visualizer, speeds & transitions) to a blueprint.
 * Intelligently auto-slices a single longer video (or fewer clips) across all template beat slots.
 */
export function applyReadyTemplateToBlueprint(
  blueprint: CompositionBlueprint,
  tpl: ReadyVideoTemplate,
): CompositionBlueprint {
  const totalDur = Math.max(
    blueprint.timeline_segments.reduce(
      (acc, s) => Math.max(acc, s.timeline_end_sec),
      0,
    ),
    tpl.durationSec,
  );
  const existingOverlays = blueprint.overlays ?? [];
  const resolvedFontStyle =
    tpl.fontPreset === 'serif'
      ? 'serif_editorial'
      : tpl.fontPreset === 'neon'
        ? 'neon_display'
        : 'bold_sans';
  const resolvedBgStyle =
    tpl.fontPreset === 'neon'
      ? 'neon_glow'
      : tpl.fontPreset === 'serif'
        ? 'gold_luxury'
        : tpl.fontPreset === 'minimal'
          ? 'glass'
          : 'pill_dark';

  const hookOverlay: TextOverlayItem = {
    overlay_id: `ovl_ready_${tpl.id}`,
    text: tpl.hookText,
    style: resolvedBgStyle,
    bg_style: resolvedBgStyle,
    font_style: resolvedFontStyle,
    font_size: 17,
    letter_spacing: 0.7,
    shadow: true,
    stroke_color: 'rgba(2, 6, 23, 0.85)',
    pill_radius: 12,
    animation: 'pop_in',
    color_hex: tpl.accent,
    start_sec: 0,
    end_sec: Number(Math.min(3.4, totalDur * 0.42).toFixed(2)),
    x_pct: 50,
    y_pct: 20,
    scale: 1.0,
  };

  const extraOverlays: TextOverlayItem[] = [];
  if (tpl.contextPillText) {
    extraOverlays.push({
      overlay_id: `ovl_ctx_${tpl.id}`,
      text: tpl.contextPillText,
      style: 'glass',
      bg_style: 'glass',
      font_style: resolvedFontStyle,
      font_size: 10.5,
      letter_spacing: 1.1,
      pill_radius: 99,
      animation: 'fade_in',
      color_hex: '#f8fafc',
      start_sec: 0,
      end_sec: Number(Math.min(4.2, totalDur).toFixed(2)),
      x_pct: 50,
      y_pct: 9,
      scale: 0.92,
    });
  }
  if (tpl.subOverlayText && totalDur >= 4.5) {
    extraOverlays.push({
      overlay_id: `ovl_sub_${tpl.id}`,
      text: tpl.subOverlayText,
      style: 'glass',
      bg_style: 'glass',
      font_style: resolvedFontStyle,
      font_size: 13,
      shadow: true,
      pill_radius: 10,
      animation: 'slide_up',
      color_hex: '#f8fafc',
      start_sec: Number(Math.min(3.2, totalDur * 0.34).toFixed(2)),
      end_sec: Number(Math.min(totalDur - 1.2, 6.8).toFixed(2)),
      x_pct: 50,
      y_pct: 76,
      scale: 0.98,
    });
  }
  if (tpl.ctaOverlayText && totalDur >= 6.0) {
    extraOverlays.push({
      overlay_id: `ovl_cta_${tpl.id}`,
      text: tpl.ctaOverlayText,
      style: resolvedBgStyle,
      bg_style: resolvedBgStyle,
      font_style: resolvedFontStyle,
      font_size: 15,
      letter_spacing: 0.5,
      shadow: true,
      pill_radius: 99,
      animation: 'pop_in',
      color_hex: tpl.accent,
      start_sec: Number(Math.max(4.5, totalDur - 2.8).toFixed(2)),
      end_sec: Number(totalDur.toFixed(2)),
      x_pct: 50,
      y_pct: 84,
      scale: 1.0,
    });
  }

  const rawActive = blueprint.timeline_segments.filter(s => !s.excluded_by_user);
  const rawExcluded = blueprint.timeline_segments.filter(s => s.excluded_by_user);
  let sourceSegments = rawActive;

  // Smart auto-slicing & beat-window highlight extraction:
  // - If fewer raw clips than template slots, subdivide cleanly across all beat slots.
  // - If enough raw clips are provided, auto-trim long raw clips into tight beat-synced highlight windows.
  if (rawActive.length > 0 && rawActive.length < tpl.slots.length && tpl.slots.length > 1) {
    const slotSum = tpl.slots.reduce((acc, sl) => acc + Math.max(0.5, sl.sec), 0) || 1;
    if (rawActive.length === 1) {
      const baseSeg = rawActive[0];
      const baseSpan = Math.max(0.8, baseSeg.source_end_sec - baseSeg.source_start_sec);
      if (baseSpan >= 2.0) {
        let srcCursor = baseSeg.source_start_sec;
        sourceSegments = tpl.slots.map((slot, sIdx) => {
          const share = Math.max(0.5, slot.sec) / slotSum;
          const segSpan =
            sIdx === tpl.slots.length - 1
              ? baseSeg.source_end_sec - srcCursor
              : Number((baseSpan * share).toFixed(3));
          const st = Number(srcCursor.toFixed(3));
          const en = Number(Math.min(baseSeg.source_end_sec, st + Math.max(0.45, segSpan)).toFixed(3));
          srcCursor = en;
          return {
            ...baseSeg,
            segment_id: sIdx === 0 ? baseSeg.segment_id : `${baseSeg.segment_id}_s${sIdx + 1}`,
            source_start_sec: st,
            source_end_sec: en,
            is_hook: sIdx === 0,
          };
        });
      }
    } else {
      const generated: typeof rawActive = [];
      for (let i = 0; i < tpl.slots.length; i += 1) {
        const donor = rawActive[i % rawActive.length];
        generated.push({
          ...donor,
          segment_id: i < rawActive.length ? donor.segment_id : `${donor.segment_id}_r${i + 1}`,
          is_hook: i === 0,
        });
      }
      sourceSegments = generated;
    }
  } else if (rawActive.length >= tpl.slots.length && tpl.slots.length > 1) {
    sourceSegments = rawActive.map((seg, idx) => {
      const slot = tpl.slots[idx % tpl.slots.length];
      const targetSrcSpan = Math.max(1.0, slot.sec * Math.max(0.4, slot.speed || 1.0));
      const fullSpan = Math.max(0.5, seg.source_end_sec - seg.source_start_sec);
      if (fullSpan <= targetSrcSpan * 1.35) {
        return { ...seg, is_hook: idx === 0 };
      }
      const skipLead = fullSpan > targetSrcSpan + 2.0 ? 0.6 : 0;
      const st = Number((seg.source_start_sec + skipLead).toFixed(3));
      const en = Number(Math.min(seg.source_end_sec, st + targetSrcSpan).toFixed(3));
      return {
        ...seg,
        source_start_sec: st,
        source_end_sec: en,
        is_hook: idx === 0,
      };
    });
  }

  const slotFallbackAnims = ['zoom_pop', 'slide_up', 'ken_burns', 'flash_in'];
  const generatedSfx: SfxEvent[] = [];
  let runningTimeline = 0;
  const patchedActive = sourceSegments.map((seg, idx) => {
    const slot = tpl.slots[idx % tpl.slots.length];
    const nextSpeed = slot?.speed ?? seg.speed ?? 1.0;
    const rawSpan = Math.max(0.4, seg.source_end_sec - seg.source_start_sec);
    const outDur = Number((rawSpan / Math.max(0.25, nextSpeed)).toFixed(3));
    const st = Number(runningTimeline.toFixed(3));
    const en = Number((st + outDur).toFixed(3));
    runningTimeline = en;

    const animIn = slot?.animationIn ?? slotFallbackAnims[idx % slotFallbackAnims.length];
    const targetZoom = slot?.zoomScale ?? (idx % 2 === 0 ? 1.08 : 1.14);
    const sfxCueId = slot?.sfxCue ?? (idx > 0 ? 'whoosh' : null);
    if (sfxCueId && idx > 0) {
      generatedSfx.push({
        event_id: `sfx_tpl_${tpl.id}_${idx}`,
        sfx_id: sfxCueId,
        label: sfxCueId === 'pop' ? 'Beat Pop' : 'Transition Whoosh',
        at_sec: st,
        volume: 0.72,
        duration_sec: 1.0,
      });
    }

    return {
      ...seg,
      speed: nextSpeed,
      transition_in: slot?.transition ?? seg.transition_in,
      animation_in: animIn,
      sfx_cue: sfxCueId,
      clip_filter: tpl.filterId,
      clip_video_fx: tpl.videoFx,
      crop_mode: seg.crop_mode ?? 'fill',
      zoom_keyframes:
        outDur >= 2.0
          ? [
              { at_sec: 0, scale: 1.0, easing: 'punch' },
              { at_sec: Number((outDur * 0.45).toFixed(2)), scale: targetZoom, easing: 'ease_in_out' },
              { at_sec: Number((outDur * 0.92).toFixed(2)), scale: Number((1.0 + (targetZoom - 1.0) * 0.45).toFixed(2)), easing: 'ease_in_out' },
            ]
          : [
              { at_sec: 0, scale: 1.0, easing: 'punch' },
              { at_sec: Number((outDur * 0.55).toFixed(2)), scale: targetZoom, easing: 'ease_in_out' },
            ],
      fade_in_sec: idx === 0 ? 0.25 : 0.0,
      fade_out_sec: idx === sourceSegments.length - 1 ? 0.3 : 0.0,
      timeline_start_sec: st,
      timeline_end_sec: en,
    };
  });
  const patchedSegments = [...patchedActive, ...rawExcluded];

  const finalDur = Number(Math.max(1, runningTimeline || totalDur).toFixed(2));
  const existingStickers = blueprint.stickers ?? [];
  const beatDropStart = Number((patchedActive[1]?.timeline_start_sec ?? Math.min(2.4, finalDur * 0.35)).toFixed(2));
  const beatGifSticker: StickerOverlay = {
    sticker_id: `gif_tpl_${tpl.id}`,
    emoji: tpl.emoji || '✨',
    label: tpl.styleBadge || 'BEAT SYNC',
    variant: 'gif',
    sub_variant: tpl.lottiePresetId || 'lottie_sparkle_burst',
    bg_hex: tpl.backdropHex[0],
    accent_hex: tpl.accent,
    start_sec: beatDropStart,
    end_sec: Number(Math.min(finalDur, beatDropStart + 3.0).toFixed(2)),
    x_pct: 80,
    y_pct: 28,
    scale: 0.92,
    animation: 'pop',
  };
  const seasonalSticker: StickerOverlay[] = tpl.stickerBadge
    ? [
        {
          sticker_id: `st_tpl_${tpl.id}`,
          emoji: tpl.stickerBadge.emoji,
          label: tpl.stickerBadge.label,
          variant: 'badge',
          sub_variant: tpl.stickerBadge.subStyle ?? 'festive',
          bg_hex: tpl.stickerBadge.bgHex,
          accent_hex: tpl.stickerBadge.accentHex,
          start_sec: 0.2,
          end_sec: Number(Math.min(4.8, finalDur).toFixed(2)),
          x_pct: 72,
          y_pct: 64,
          scale: 0.9,
          animation: 'pop',
        },
        beatGifSticker,
      ]
    : [beatGifSticker];

  const canvasDims =
    tpl.aspect === '16:9'
      ? { width: 3840, height: 2160 }
      : tpl.aspect === '4:5'
        ? { width: 1080, height: 1350 }
        : { width: 2160, height: 3840 };

  return {
    ...blueprint,
    profile: {
      ...blueprint.profile,
      category: tpl.contentCategory,
      color_lut: tpl.filterId,
      video_fx: tpl.videoFx,
      fx_intensity: 0.85,
      filter_intensity: 0.92,
      visualizer_style: tpl.visualizer,
      ai_sharpen: true,
      brightness: tpl.gradeAdjust?.brightness ?? blueprint.profile.brightness ?? 0.02,
      contrast: tpl.gradeAdjust?.contrast ?? blueprint.profile.contrast ?? 1.08,
      saturation: tpl.gradeAdjust?.saturation ?? blueprint.profile.saturation ?? 1.12,
      warmth: tpl.gradeAdjust?.warmth ?? blueprint.profile.warmth ?? 0.06,
      vignette: tpl.gradeAdjust?.vignette ?? blueprint.profile.vignette ?? 0.16,
      fade_matte: tpl.gradeAdjust?.fade_matte ?? blueprint.profile.fade_matte ?? 0.04,
      highlights: tpl.gradeAdjust?.highlights ?? blueprint.profile.highlights ?? 0.06,
    },
    canvas: {
      ...blueprint.canvas,
      aspect_ratio: tpl.aspect,
      width: canvasDims.width,
      height: canvasDims.height,
      background_blur: true,
    },
    captions: {
      ...blueprint.captions,
      template_id: tpl.captionStyle,
    },
    timeline_segments: patchedSegments.length > 0 ? patchedSegments : blueprint.timeline_segments,
    overlays: [
      hookOverlay,
      ...extraOverlays,
      ...existingOverlays.filter(
        o =>
          o.overlay_id !== hookOverlay.overlay_id &&
          !o.overlay_id.startsWith(`ovl_ctx_${tpl.id}`) &&
          !o.overlay_id.startsWith(`ovl_sub_${tpl.id}`) &&
          !o.overlay_id.startsWith(`ovl_cta_${tpl.id}`),
      ),
    ],
    stickers: [
      ...seasonalSticker,
      ...existingStickers.filter(
        s => s.sticker_id !== `st_tpl_${tpl.id}` && s.sticker_id !== `gif_tpl_${tpl.id}`,
      ),
    ],
    sfx_events:
      generatedSfx.length > 0
        ? [...generatedSfx, ...(blueprint.sfx_events ?? []).filter(e => !e.event_id.startsWith(`sfx_tpl_${tpl.id}`))]
        : blueprint.sfx_events,
    audio_mix: {
      ...blueprint.audio_mix,
      bg_music: {
        ...blueprint.audio_mix.bg_music,
        track_id: tpl.songId,
        track_title: tpl.songTitle,
        genre: tpl.songGenre,
        bpm: tpl.bpm,
        base_volume: 0.36,
        duck_enabled: true,
        ducked_volume: 0.14,
        fade_in: true,
        fade_out: true,
        start_sec: 0,
        end_sec: finalDur,
        is_local: false,
      },
    },
  };
}

const CATEGORIES: ReadyTemplateCategory[] = [
  'All',
  'Free',
  'Seasonal',
  'Trending',
  'My Templates',
  'Aesthetic',
  'Beat Sync',
  'Cinematic',
  'Transform',
  'Product & Ad',
  'Travel & Vlog',
  'Tutorial',
  'Gaming',
];

const CUSTOM_STARTER_RECIPES: Array<{
  id: string;
  label: string;
  desc: string;
  hook: string;
  aspect: AspectRatioOption;
  lottie: LottiePresetId;
  filterId: string;
  songId: string;
  videoFx: string;
  slots: ReadyVideoTemplate['slots'];
}> = [
  {
    id: 'velo_drop',
    label: '⚡ Velocity Ramp',
    desc: '0.8x -> 1.75x -> 0.7x Drop',
    hook: 'WAIT FOR THE BEAT DROP ⚡',
    aspect: '9:16',
    lottie: 'lottie_eq_wave',
    filterId: 'vivid_stage_pop.cube',
    songId: 'club_hype_07',
    videoFx: 'light_leak',
    slots: [
      { label: 'Slow Opener', sec: 3.0, speed: 0.8, transition: 'hard_cut', animationIn: 'fade_in', zoomScale: 1.06, sfxCue: 'whoosh' },
      { label: 'Velocity Cut', sec: 4.5, speed: 1.75, transition: 'whip_pan', animationIn: 'zoom_pop', zoomScale: 1.18, sfxCue: 'pop' },
      { label: 'Hero Slow-Mo', sec: 3.5, speed: 0.7, transition: 'zoom_in_pop', animationIn: 'ken_burns', zoomScale: 1.08 },
    ],
  },
  {
    id: 'pov_dump',
    label: '📸 POV 4-Shot Dump',
    desc: '4 Rapid Aesthetic Snapshots',
    hook: 'POV: MY WEEK IN 10 SECONDS ✨',
    aspect: '9:16',
    lottie: 'lottie_sparkle_burst',
    filterId: 'editorial_clean.cube',
    songId: 'pop_ukulele_05',
    videoFx: 'sparkle_bokeh',
    slots: [
      { label: '01 Snap', sec: 2.2, speed: 1.0, transition: 'hard_cut', animationIn: 'zoom_pop', zoomScale: 1.08, sfxCue: 'pop' },
      { label: '02 Vibe', sec: 2.4, speed: 1.2, transition: 'whip_pan', animationIn: 'slide_left', zoomScale: 1.12 },
      { label: '03 Coffee', sec: 2.8, speed: 0.9, transition: 'light_leak', animationIn: 'ken_burns', zoomScale: 1.14 },
      { label: '04 Night', sec: 2.6, speed: 1.0, transition: 'crossfade_100ms', animationIn: 'fade_in', zoomScale: 1.05 },
    ],
  },
  {
    id: 'ugc_hook',
    label: '🛍️ UGC Review Hook',
    desc: '2.5s Problem -> Demo -> Proof',
    hook: 'WHY CREATORS SWITCHED TO THIS',
    aspect: '9:16',
    lottie: 'lottie_pulse_ring',
    filterId: 'ultra_hdr_clean.cube',
    songId: 'disco_funk_15',
    videoFx: 'sunbeam',
    slots: [
      { label: 'Problem Hook', sec: 2.5, speed: 1.0, transition: 'hard_cut', animationIn: 'zoom_pop', zoomScale: 1.1 },
      { label: 'Live Demo', sec: 4.5, speed: 1.25, transition: 'slide_left', animationIn: 'slide_up', zoomScale: 1.14, sfxCue: 'whoosh' },
      { label: 'Verdict CTA', sec: 3.0, speed: 1.0, transition: 'zoom_in_pop', animationIn: 'fade_in', zoomScale: 1.06 },
    ],
  },
];

const QUICK_ASPECTS: AspectRatioOption[] = ['9:16', '4:5', '16:9'];
const STAGE_BAR_HEIGHTS = [8, 15, 11, 18, 13, 19, 10];

export const ReadyTemplatesModal = React.memo(function ReadyTemplatesModal({
  visible,
  theme,
  apiBase = '',
  planId = 'pro_studio',
  busy,
  creationProgress = null,
  onClose,
  onUseWithClips,
  onInstantCreate,
  onRequestUpgrade,
  onError,
}: ReadyTemplatesModalProps): React.JSX.Element | null {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [selectedCat, setSelectedCat] = useState<ReadyTemplateCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [customizingId, setCustomizingId] = useState<string | null>(null);
  const [auditioningTplId, setAuditioningTplId] = useState<string | null>(null);
  const [customHooks, setCustomHooks] = useState<Record<string, string>>({});
  const [customAspects, setCustomAspects] = useState<Record<string, AspectRatioOption>>({});
  const [customSongs, setCustomSongs] = useState<Record<string, string>>({});
  const [customFilters, setCustomFilters] = useState<Record<string, string>>({});
  const [customCaptions, setCustomCaptions] = useState<Record<string, string>>({});
  const [communityTemplates, setCommunityTemplates] = useState<ReadyVideoTemplate[]>(
    OSS_COMMUNITY_TEMPLATES,
  );
  const [customTemplates, setCustomTemplates] = useState<ReadyVideoTemplate[]>([]);
  const [syncingOss, setSyncingOss] = useState(false);
  const [ossLibraryLabel, setOssLibraryLabel] = useState(
    'lottie-react-native (Apache-2.0) + Iconify MIT',
  );
  const [showCreatorBuilder, setShowCreatorBuilder] = useState(false);
  const [newTplTitle, setNewTplTitle] = useState('My Viral 2027 Reel');
  const [newTplHook, setNewTplHook] = useState('WAIT FOR THE BEAT DROP ⚡');
  const [newTplAspect, setNewTplAspect] = useState<AspectRatioOption>('9:16');
  const [newTplLottie, setNewTplLottie] = useState<LottiePresetId>('lottie_sparkle_burst');
  const [newTplFilterId, setNewTplFilterId] = useState<string>('golden_hour.cube');
  const [newTplSongId, setNewTplSongId] = useState<string>('club_hype_07');
  const [newTplVideoFx, setNewTplVideoFx] = useState<string>('sparkle_bokeh');
  const [newTplSlots, setNewTplSlots] = useState<ReadyVideoTemplate['slots']>(
    CUSTOM_STARTER_RECIPES[0].slots,
  );
  const [savingCustom, setSavingCustom] = useState(false);

  async function refreshOpenSourceCatalog() {
    setSyncingOss(true);
    try {
      const cat = await fetchTemplateCatalog(apiBase);
      if (cat.community_templates.length > 0) {
        setCommunityTemplates(cat.community_templates);
      }
      setCustomTemplates(cat.custom_templates || []);
      if (cat.library) {
        setOssLibraryLabel(cat.library);
      }
    } finally {
      setSyncingOss(false);
    }
  }

  useEffect(() => {
    if (!visible) return;
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    if (proc?.env?.JEST_WORKER_ID) {
      void refreshOpenSourceCatalog();
      return;
    }
    const timer = setTimeout(() => {
      void refreshOpenSourceCatalog();
    }, 120);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, apiBase]);

  async function handleSaveCustomTemplate() {
    const cleanTitle = newTplTitle.trim() || 'My Viral Reel';
    const cleanHook = newTplHook.trim() || cleanTitle.toUpperCase();
    const songObj = SONG_LIBRARY.find(s => s.id === newTplSongId) ?? SONG_LIBRARY[0];
    const filterObj = COLOR_FILTERS.find(f => f.id === newTplFilterId) ?? COLOR_FILTERS[0];
    const totalDur = Math.max(
      3,
      Math.round(newTplSlots.reduce((acc, s) => acc + Math.max(0.5, s.sec), 0)),
    );
    const draft: ReadyVideoTemplate = {
      id: `custom_${Date.now().toString(36)}`,
      title: cleanTitle,
      emoji: '⭐',
      requiredPlan: 'free',
      isCustom: true,
      sourceType: 'user_custom',
      sourceLicense: 'Personal Creator Template',
      visualArchetype: 'velocity_rush',
      lottiePresetId: newTplLottie,
      styleBadge: 'MY TEMPLATE',
      typographyStyle: 'BOLD KINETIC',
      cutPacing: `${newTplSlots.length} Cuts · Custom`,
      gradeSwatches: ['#0f172a', filterObj.swatch || '#38bdf8', '#fde047'],
      fontPreset: 'bold_sans',
      useGuide: `Drop 1-${newTplSlots.length} raw clips — applies your personal CutFit template.`,
      backdropHex: ['#111827', '#1e1b4b'],
      category: 'My Templates',
      contentCategory: 'mini_vlog',
      clipCount: newTplSlots.length,
      durationSec: totalDur,
      aspect: newTplAspect,
      bpm: songObj.bpm > 0 ? songObj.bpm : 120,
      songId: songObj.id,
      songTitle: songObj.title,
      songGenre: songObj.genre,
      filterId: filterObj.id,
      filterLabel: filterObj.label,
      videoFx: newTplVideoFx,
      captionStyle: 'hormozi_punch',
      visualizer: 'bars',
      hookText: cleanHook,
      subOverlayText: `${filterObj.label} · ${newTplSlots.length}-Beat Custom Edit`,
      ctaOverlayText: 'FOLLOW FOR MORE 🔥',
      subtitle: `Personal creator recipe: ${newTplSlots.length} beat cuts · ${filterObj.label} · ${songObj.title}`,
      accent: filterObj.swatch || '#38bdf8',
      prompt: `Custom creator template "${cleanTitle}" (${newTplSlots.length} cuts, ${newTplAspect}).`,
      slots: newTplSlots,
    };
    setSavingCustom(true);
    try {
      const saved = await saveCustomTemplate(apiBase, draft);
      setCustomTemplates(prev => [saved, ...prev.filter(t => t.id !== saved.id)]);
      setShowCreatorBuilder(false);
      setSelectedCat('My Templates');
    } finally {
      setSavingCustom(false);
    }
  }

  async function handleDeleteCustomTemplate(id: string) {
    await deleteCustomTemplate(apiBase, id);
    setCustomTemplates(prev => prev.filter(t => t.id !== id));
  }

  const seasonalSpotlight = useMemo(() => getSeasonalSpotlightCopy(), []);
  const activePlan = useMemo(() => getPlanDefinition(planId), [planId]);

  function isTemplateLocked(tpl: ReadyVideoTemplate): boolean {
    const req = tpl.requiredPlan ?? 'free';
    if (req === 'pro_studio') return !hasPlanAccess(planId, 'ai_auto_master');
    if (req === 'creator') return !hasPlanAccess(planId, 'pro_templates');
    return false;
  }

  function getTemplatePlanLabel(tpl: ReadyVideoTemplate): string {
    const req = tpl.requiredPlan ?? 'free';
    if (req === 'pro_studio') return getRequiredPlanBadge('ai_auto_master');
    if (req === 'creator') return getRequiredPlanBadge('pro_templates');
    return 'FREE';
  }

  function handleLockedTemplateTap(tpl: ReadyVideoTemplate) {
    const reqKey: PlanFeatureKey =
      tpl.requiredPlan === 'pro_studio' ? 'ai_auto_master' : 'pro_templates';
    onRequestUpgrade?.(reqKey, `${tpl.title} Template`);
  }

  useEffect(() => {
    return subscribeAuditionEnded(() => {
      setAuditioningTplId(null);
    });
  }, []);

  useEffect(() => {
    if (!visible && auditioningTplId) {
      setAuditioningTplId(null);
      void stopAuditionSound();
    }
  }, [visible, auditioningTplId]);

  // Subtle ambient pulse for fancy live template stage cards (skipped in Jest)
  const previewPulse = useRef(new Animated.Value(0)).current;
  const listScrollRef = useRef<React.ComponentRef<typeof FlatList<ReadyVideoTemplate>>>(null);
  useEffect(() => {
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    if (!visible || proc?.env?.JEST_WORKER_ID) {
      previewPulse.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(previewPulse, { toValue: 1, duration: 950, useNativeDriver: true }),
        Animated.timing(previewPulse, { toValue: 0, duration: 950, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [visible, previewPulse]);

  const allTemplates = useMemo(() => {
    const merged: ReadyVideoTemplate[] = [];
    const seen = new Set<string>();
    for (const item of [...customTemplates, ...communityTemplates, ...READY_VIDEO_TEMPLATES]) {
      if (!seen.has(item.id)) {
        seen.add(item.id);
        merged.push(item);
      }
    }
    return merged;
  }, [customTemplates, communityTemplates]);

  const seasonalShowcaseTemplates = useMemo(() => {
    const seasonal = allTemplates.filter(t => t.category === 'Seasonal');
    return [
      ...seasonal.filter(t => isUpcomingSeasonalTemplate(t)),
      ...seasonal.filter(t => !isUpcomingSeasonalTemplate(t)),
    ];
  }, [allTemplates]);

  const trendingShowcaseTemplates = useMemo(() => {
    return allTemplates.filter(t => t.trending && t.category !== 'Seasonal');
  }, [allTemplates]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allTemplates.filter(tpl => {
      if (selectedCat === 'Trending' && (!tpl.trending || tpl.category === 'Seasonal')) {
        return false;
      }
      if (selectedCat === 'Seasonal' && tpl.category !== 'Seasonal') {
        return false;
      }
      if (selectedCat === 'Free' && (tpl.requiredPlan ?? 'free') !== 'free') {
        return false;
      }
      if (selectedCat === 'My Templates' && !tpl.isCustom && tpl.category !== 'My Templates') {
        return false;
      }
      if (
        selectedCat !== 'All' &&
        selectedCat !== 'Free' &&
        selectedCat !== 'Trending' &&
        selectedCat !== 'Seasonal' &&
        selectedCat !== 'My Templates' &&
        tpl.category !== selectedCat
      ) {
        return false;
      }
      if (
        q.length > 0 &&
        !tpl.title.toLowerCase().includes(q) &&
        !tpl.subtitle.toLowerCase().includes(q) &&
        !tpl.songTitle.toLowerCase().includes(q) &&
        !(tpl.seasonLabel || '').toLowerCase().includes(q) &&
        !(tpl.styleBadge || '').toLowerCase().includes(q) &&
        !(tpl.trendRankLabel || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
    if (selectedCat === 'All' && q.length === 0) {
      return [...list].sort((a, b) => {
        const aScore = a.isCustom ? -1 : isUpcomingSeasonalTemplate(a) ? 0 : 1;
        const bScore = b.isCustom ? -1 : isUpcomingSeasonalTemplate(b) ? 0 : 1;
        return aScore - bScore;
      });
    }
    return list;
  }, [allTemplates, selectedCat, searchQuery]);

  function resolveEffectiveTemplate(tpl: ReadyVideoTemplate): ReadyVideoTemplate {
    const pickedSongId = customSongs[tpl.id];
    const songObj = pickedSongId ? SONG_LIBRARY.find(s => s.id === pickedSongId) : undefined;
    const pickedFilterId = customFilters[tpl.id];
    const filterObj = pickedFilterId ? COLOR_FILTERS.find(f => f.id === pickedFilterId) : undefined;
    return {
      ...tpl,
      hookText: (customHooks[tpl.id] ?? tpl.hookText).trim() || tpl.hookText,
      aspect: customAspects[tpl.id] ?? tpl.aspect,
      songId: songObj?.id ?? tpl.songId,
      songTitle: songObj?.title ?? tpl.songTitle,
      songGenre: songObj?.genre ?? tpl.songGenre,
      bpm: songObj && songObj.bpm > 0 ? songObj.bpm : tpl.bpm,
      filterId: filterObj?.id ?? tpl.filterId,
      filterLabel: filterObj?.label ?? tpl.filterLabel,
      captionStyle: customCaptions[tpl.id] ?? tpl.captionStyle,
    };
  }

  async function handlePickClipsForTemplate(tpl: ReadyVideoTemplate) {
    if (isTemplateLocked(tpl)) {
      handleLockedTemplateTap(tpl);
      return;
    }
    const resolved = resolveEffectiveTemplate(tpl);
    try {
      let assets: Array<{
        uri?: string;
        fileName?: string;
        type?: string;
        duration?: number;
        width?: number;
        height?: number;
        fileSize?: number;
        selectionOrder?: number;
      }> = [];

      if (hasNativeOrderedVideoPicker()) {
        try {
          assets = await pickOrderedVideos('library');
        } catch (nativeErr) {
          const msg = nativeErr instanceof Error ? nativeErr.message : String(nativeErr);
          if (msg.toLowerCase().includes('cancel')) return;
          throw nativeErr;
        }
      } else {
        const res = await launchImageLibrary({
          mediaType: 'video',
          selectionLimit: 0,
          includeExtra: true,
        });
        if (res.didCancel) return;
        assets = res.assets ?? [];
      }

      const filtered = assets
        .filter(a => Boolean(a.uri))
        .sort((a, b) => (a.selectionOrder ?? 0) - (b.selectionOrder ?? 0));
      if (filtered.length === 0) {
        onError('No videos selected for template.');
        return;
      }
      const mapped: PickedClip[] = filtered.map((a, idx) => ({
        id: `${Date.now()}_${idx}`,
        uri: a.uri!,
        fileName: a.fileName || `tpl_clip_${idx + 1}.mp4`,
        type: a.type || 'video/mp4',
        duration: a.duration,
        width: a.width,
        height: a.height,
        fileSize: a.fileSize,
        selectionOrder: a.selectionOrder ?? idx,
      }));
      onUseWithClips(resolved, mapped);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Failed to open clip picker.');
    }
  }

  const eqPulseScale = previewPulse.interpolate({
    inputRange: [0, 1],
    outputRange: [0.88, 1.15],
  });

  if (!visible) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
    >
      {visible && (
        <View testID="ready-templates-modal" style={styles.screen}>
          <View style={styles.topBar}>
            <Pressable testID="close-ready-templates-btn" onPress={onClose} style={styles.backBtn}>
              <StudioIcon name="arrowLeft" size={16} color={theme.textPrimary} />
              <Text style={styles.backBtnText}>Back</Text>
            </Pressable>
            <View style={styles.flexOne}>
              <Text numberOfLines={1} style={styles.screenTitle}>Pro Studio Templates</Text>
              <Text numberOfLines={1} style={styles.screenSub}>
                Beat-Synced Multi-Layer · Motion FX · LUTs
              </Text>
            </View>
            <Pressable
              testID="ready-tpl-open-creator-btn"
              onPress={() => {
                setShowCreatorBuilder(v => {
                  const next = !v;
                  if (next) {
                    listScrollRef.current?.scrollToOffset({ offset: 0, animated: true });
                  }
                  return next;
                });
              }}
              style={[styles.createOwnPill, showCreatorBuilder && styles.createOwnPillActive]}
            >
              <Text style={[styles.createOwnPillText, showCreatorBuilder && styles.createOwnPillTextActive]}>
                {showCreatorBuilder ? '✕ Close' : '+ Create'}
              </Text>
            </Pressable>
            <View style={[styles.countPill, { borderColor: activePlan.accentHex, borderWidth: 1 }]}>
              <Text style={[styles.countPillText, { color: activePlan.accentHex }]}>
                {activePlan.shortBadge} · {filteredTemplates.length}
              </Text>
            </View>
          </View>

          <View style={styles.filterBlock}>
            <TextInput
              testID="ready-tpl-search-input"
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search Christmas, Uttarayan, New Year, Vlog, Beat..."
              placeholderTextColor={theme.textMuted}
              style={styles.searchInput}
            />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.catRow}
            >
              {CATEGORIES.map(cat => {
                const active = selectedCat === cat;
                return (
                  <Pressable
                    key={cat}
                    testID={`ready-tpl-cat-${cat}`}
                    onPress={() => setSelectedCat(cat)}
                    style={[styles.catPill, active && styles.catPillActive]}
                  >
                    <Text style={[styles.catPillText, active && styles.catPillTextActive]}>
                      {cat === 'Seasonal'
                        ? '✨ Seasonal'
                        : cat === 'Trending'
                          ? '🔥 Trending'
                          : cat === 'Free'
                            ? '🎁 Free'
                            : cat === 'My Templates'
                              ? `⭐ My (${customTemplates.length})`
                              : cat}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          {(() => {
            const isJestRuntime = Boolean(
              (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
                ?.JEST_WORKER_ID,
            );
            const listHeader = (
              <>
            {/* Compact Visual Studio Bar */}
            <View testID="ready-tpl-oss-bar" style={styles.ossSyncBar}>
              <Text numberOfLines={1} style={[styles.ossSyncTitle, styles.flexOne]}>
                ✨ FREE STUDIO PACKS · {communityTemplates.length + READY_VIDEO_TEMPLATES.filter(t => (t.requiredPlan ?? 'free') === 'free').length} READY
              </Text>
              <Pressable
                testID="ready-tpl-sync-oss-btn"
                onPress={() => void refreshOpenSourceCatalog()}
                disabled={syncingOss}
                style={styles.ossSyncBtn}
              >
                <Text style={styles.ossSyncBtnText}>
                  {syncingOss ? '...' : '↻ Sync'}
                </Text>
              </Pressable>
            </View>

            {/* Build Your Own Custom Pro Reel Template Drawer */}
            {showCreatorBuilder && (
              <View testID="custom-template-builder" style={styles.creatorBuilderBox}>
                <View style={styles.shelfHeaderRow}>
                  <Text style={styles.creatorBuilderTitle}>⭐ Create Your Own Reel Template</Text>
                  <Text style={styles.creatorBuilderMeta}>{newTplSlots.length} Beat Slots</Text>
                </View>

                <Text style={styles.customizerLabel}>1. Quick Trending Recipe Starter</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.customRow}>
                  {CUSTOM_STARTER_RECIPES.map(rec => (
                    <Pressable
                      key={rec.id}
                      testID={`custom-recipe-${rec.id}`}
                      onPress={() => {
                        setNewTplHook(rec.hook);
                        setNewTplAspect(rec.aspect);
                        setNewTplLottie(rec.lottie);
                        setNewTplFilterId(rec.filterId);
                        setNewTplSongId(rec.songId);
                        setNewTplVideoFx(rec.videoFx);
                        setNewTplSlots(rec.slots);
                      }}
                      style={styles.miniChip}
                    >
                      <Text style={styles.miniChipText}>{rec.label}</Text>
                    </Pressable>
                  ))}
                </ScrollView>

                <TextInput
                  testID="custom-tpl-title-input"
                  value={newTplTitle}
                  onChangeText={setNewTplTitle}
                  placeholder="Template Name (e.g. My 2027 Travel Reel)"
                  placeholderTextColor={theme.textMuted}
                  style={styles.customInput}
                />
                <TextInput
                  testID="custom-tpl-hook-input"
                  value={newTplHook}
                  onChangeText={setNewTplHook}
                  placeholder="Opener Hook Text..."
                  placeholderTextColor={theme.textMuted}
                  style={styles.customInput}
                />

                <Text style={styles.customizerLabel}>2. Open-Source Lottie Motion Overlay &amp; Aspect</Text>
                <View style={styles.customWrapRow}>
                  {QUICK_ASPECTS.map(r => (
                    <Pressable
                      key={r}
                      onPress={() => setNewTplAspect(r)}
                      style={[styles.miniChip, newTplAspect === r && styles.miniChipActive]}
                    >
                      <Text style={[styles.miniChipText, newTplAspect === r && styles.miniChipTextActive]}>
                        {r}
                      </Text>
                    </Pressable>
                  ))}
                  {LOTTIE_PRESET_OPTIONS.map(lp => (
                    <Pressable
                      key={lp.id}
                      testID={`custom-lottie-${lp.id}`}
                      onPress={() => setNewTplLottie(lp.id)}
                      style={[styles.miniChip, newTplLottie === lp.id && styles.miniChipActive]}
                    >
                      <Text style={[styles.miniChipText, newTplLottie === lp.id && styles.miniChipTextActive]}>
                        {lp.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>

                <Text style={styles.customizerLabel}>
                  3. Clip Beat Slots ({newTplSlots.map(s => `${s.sec}s@${s.speed}x`).join(' → ')})
                </Text>
                <View style={styles.customWrapRow}>
                  <Pressable
                    testID="custom-slot-add-btn"
                    onPress={() => {
                      if (newTplSlots.length < 6) {
                        setNewTplSlots(prev => [
                          ...prev,
                          {
                            label: `Beat ${prev.length + 1}`,
                            sec: 3.0,
                            speed: prev.length % 2 === 1 ? 1.5 : 1.0,
                            transition: 'whip_pan',
                            animationIn: 'zoom_pop',
                            zoomScale: 1.12,
                          },
                        ]);
                      }
                    }}
                    style={styles.miniChip}
                  >
                    <Text style={styles.miniChipText}>+ Add Clip Slot</Text>
                  </Pressable>
                  {newTplSlots.length > 1 && (
                    <Pressable
                      onPress={() => setNewTplSlots(prev => prev.slice(0, -1))}
                      style={styles.miniChip}
                    >
                      <Text style={styles.miniChipText}>- Remove Last</Text>
                    </Pressable>
                  )}
                </View>

                <Pressable
                  testID="custom-tpl-save-btn"
                  disabled={savingCustom}
                  onPress={() => void handleSaveCustomTemplate()}
                  style={styles.saveCustomBtn}
                >
                  <StudioIcon name="sparkles" size={14} color="#020617" />
                  <Text style={styles.saveCustomBtnText}>
                    {savingCustom ? 'Saving Template...' : 'Save to My Templates'}
                  </Text>
                </Pressable>
              </View>
            )}

            {/* Seasonal & Upcoming Festival Spotlight Banner */}
            <Pressable
              testID="ready-tpl-seasonal-banner"
              onPress={() => setSelectedCat('Seasonal')}
              style={styles.seasonalBanner}
            >
              <View style={styles.flexOne}>
                <Text style={styles.seasonalEyebrow}>{seasonalSpotlight.title}</Text>
                <Text style={styles.seasonalEvents}>{seasonalSpotlight.eventsLabel}</Text>
              </View>
              <View style={styles.seasonalCtaPill}>
                <Text style={styles.seasonalCtaText}>View All →</Text>
              </View>
            </Pressable>

            {/* Compact Visual Tip Pill */}
            <View testID="ready-tpl-howto-box" style={styles.howToBanner}>
              <StudioIcon name="film" size={13} color={theme.primary} />
              <Text numberOfLines={1} style={styles.howToText}>
                Pick a look → <Text style={styles.howToBold}>Add My Clips</Text>
              </Text>
            </View>

            {/* Distinct Showcase Shelves: Seasonal Calendar vs Viral Trending Formats */}
            {selectedCat === 'All' && searchQuery.trim().length === 0 && (
              <View testID="ready-tpl-featured-strip" style={styles.featuredSection}>
                <View style={styles.shelfHeaderRow}>
                  <Text style={styles.featuredHeader}>✨ SEASONAL FESTIVAL CALENDAR</Text>
                  <Pressable onPress={() => setSelectedCat('Seasonal')}>
                    <Text style={styles.shelfLinkText}>All Festivals →</Text>
                  </Pressable>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.featuredRow}
                >
                  {seasonalShowcaseTemplates.map(ft => {
                    const swatches = ft.gradeSwatches ?? [ft.backdropHex[0], ft.accent, '#f8fafc'];
                    const locked = isTemplateLocked(ft);
                    const tierLabel = getTemplatePlanLabel(ft);
                    const countdownText = getSeasonCountdownBadge(ft);
                    return (
                      <Pressable
                        key={`seas_${ft.id}`}
                        testID={`ready-tpl-seasonal-card-${ft.id}`}
                        onPress={() => handlePickClipsForTemplate(ft)}
                        disabled={busy}
                        style={[
                          styles.featuredCard,
                          { backgroundColor: ft.backdropHex[0], borderColor: `${ft.accent}99` },
                          locked && styles.lockedCardOpacity,
                        ]}
                      >
                        <View style={[styles.featuredGlowOrb, { backgroundColor: ft.accent }]} />
                        <View style={styles.featuredCardTop}>
                          <Text style={styles.featuredEmoji}>{ft.emoji}</Text>
                          <View style={[styles.featuredBadge, { backgroundColor: ft.accent }]}>
                            <Text style={styles.featuredBadgeText}>
                              {locked ? `${tierLabel} 🔒` : countdownText}
                            </Text>
                          </View>
                        </View>
                        <Text numberOfLines={1} style={styles.featuredTitle}>
                          {ft.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.featuredHookPreview}>
                          {ft.contextPillText || ft.hookText}
                        </Text>
                        <View style={styles.featuredBottomRow}>
                          <View style={styles.swatchRow}>
                            {swatches.map((hex, si) => (
                              <View
                                key={`${ft.id}_sw_${si}`}
                                style={[styles.swatchDot, { backgroundColor: hex }]}
                              />
                            ))}
                          </View>
                          <Text numberOfLines={1} style={styles.featuredMeta}>
                            + Clips · {ft.durationSec}s
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                <View style={[styles.shelfHeaderRow, styles.shelfSecondGap]}>
                  <Text style={styles.featuredHeader}>🔥 TRENDING VIRAL FORMATS</Text>
                  <Pressable onPress={() => setSelectedCat('Trending')}>
                    <Text style={styles.shelfLinkText}>All Trends →</Text>
                  </Pressable>
                </View>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.featuredRow}
                >
                  {trendingShowcaseTemplates.map(ft => {
                    const swatches = ft.gradeSwatches ?? [ft.backdropHex[0], ft.accent, '#f8fafc'];
                    const locked = isTemplateLocked(ft);
                    const tierLabel = getTemplatePlanLabel(ft);
                    return (
                      <Pressable
                        key={`trend_${ft.id}`}
                        testID={`ready-tpl-trending-card-${ft.id}`}
                        onPress={() => handlePickClipsForTemplate(ft)}
                        disabled={busy}
                        style={[
                          styles.featuredCard,
                          { backgroundColor: ft.backdropHex[1], borderColor: `${ft.accent}88` },
                          locked && styles.lockedCardOpacity,
                        ]}
                      >
                        <View style={[styles.featuredGlowOrb, { backgroundColor: ft.accent }]} />
                        <View style={styles.featuredCardTop}>
                          <Text style={[styles.featuredIndex, { color: ft.accent }]}>
                            {ft.emoji}
                          </Text>
                          <View style={[styles.featuredBadge, { backgroundColor: ft.accent }]}>
                            <Text style={styles.featuredBadgeText}>
                              {locked ? `${tierLabel} 🔒` : ft.trendRankLabel || ft.styleBadge || 'VIRAL'}
                            </Text>
                          </View>
                        </View>
                        <Text numberOfLines={1} style={styles.featuredTitle}>
                          {ft.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.featuredHookPreview}>
                          {ft.cutPacing || ft.hookText}
                        </Text>
                        <View style={styles.featuredBottomRow}>
                          <View style={styles.swatchRow}>
                            {swatches.map((hex, si) => (
                              <View
                                key={`${ft.id}_tsw_${si}`}
                                style={[styles.swatchDot, { backgroundColor: hex }]}
                              />
                            ))}
                          </View>
                          <Text numberOfLines={1} style={styles.featuredMeta}>
                            {ft.bpm} BPM · {ft.aspect}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {selectedCat === 'My Templates' && filteredTemplates.length === 0 && (
              <View testID="my-templates-empty" style={styles.howToBanner}>
                <Text style={styles.howToTitle}>NO CUSTOM TEMPLATES YET</Text>
                <Text style={styles.howToText}>
                  Tap <Text style={styles.howToBold}>+ Create</Text> above to design a reusable beat template or tap <Text style={styles.howToBold}>Save Template</Text> directly from any edited project!
                </Text>
              </View>
            )}
              </>
            );
            const renderTemplateCard = (tpl: ReadyVideoTemplate, index: number) => {
              const effective = resolveEffectiveTemplate(tpl);
              const isCustomizing = customizingId === tpl.id;
              const isAuditioning = auditioningTplId === tpl.id;
              const locked = isTemplateLocked(tpl);
              const tierLabel = getTemplatePlanLabel(tpl);
              const swatches = tpl.gradeSwatches ?? [tpl.backdropHex[0], tpl.accent, '#f8fafc'];
              const arch = tpl.visualArchetype ?? 'velocity_rush';
              const lottiePreset = getTemplateLottiePreset(tpl);
              const seasonalBadge =
                tpl.category === 'Seasonal' ? getSeasonCountdownBadge(tpl) : null;
              return (
                <View key={tpl.id} testID={`ready-tpl-card-${tpl.id}`} style={styles.tplCard}>
                  {/* Visual-First Full-Width Stage Hero Poster with Live MIT Lottie */}
                  <View
                    style={[
                      styles.stageThumb,
                      { backgroundColor: tpl.backdropHex[0], borderColor: `${tpl.accent}88` },
                    ]}
                  >
                    <View
                      style={[styles.stageLowerWash, { backgroundColor: tpl.backdropHex[1] }]}
                    />
                    <View
                      style={[styles.stageAuraTop, { backgroundColor: tpl.accent }]}
                    />
                    <View
                      style={[styles.stageDiagonalSheen, { backgroundColor: tpl.accent }]}
                    />
                    <View pointerEvents="none" style={styles.stageLottieOverlay}>
                      {index < 4 ? (
                        <SafeLottieView
                          source={getLottieAnimationSource(lottiePreset, tpl.accent)}
                          style={styles.stageLottieSize}
                          fallbackColor={tpl.accent}
                          fallbackSize={24}
                        />
                      ) : (
                        <StudioIcon name="sparkles" size={24} color={tpl.accent} />
                      )}
                    </View>
                    {arch === 'festive_bokeh' && (
                      <>
                        <View style={[styles.bokehDotLg, { backgroundColor: tpl.accent }]} />
                        <View style={[styles.bokehDotSm, { backgroundColor: '#ffffff' }]} />
                      </>
                    )}
                    {arch === 'split_glowup' && <View style={[styles.splitLineVertical, { backgroundColor: tpl.accent }]} />}
                    {arch === 'film_polaroid' && (
                      <View style={styles.polaroidFrameCorner} />
                    )}
                    {tpl.videoFx === 'cinema_bars' && (
                      <>
                        <View style={styles.letterboxTop} />
                        <View style={styles.letterboxBottom} />
                      </>
                    )}
                    <View style={styles.stageTopHud}>
                      <View style={[styles.tierPillMini, { backgroundColor: `${tpl.accent}28`, borderColor: tpl.accent }]}>
                        <Text style={[styles.tierPillMiniText, { color: tpl.accent }]}>
                          {tierLabel}{locked ? ' 🔒' : ''} · {effective.aspect}
                        </Text>
                      </View>
                      <Text style={styles.stageTimecode}>0:{String(tpl.durationSec).padStart(2, '0')}</Text>
                    </View>
                    <View
                      style={[
                        styles.stageHookPill,
                        {
                          borderColor: `${tpl.accent}cc`,
                          backgroundColor:
                            arch === 'midnight_neon'
                              ? 'rgba(9, 13, 22, 0.85)'
                              : 'rgba(2, 6, 23, 0.68)',
                        },
                      ]}
                    >
                      <Text
                        numberOfLines={2}
                        style={[
                          styles.stageHookText,
                          { color: '#f8fafc' },
                          tpl.fontPreset === 'serif' && styles.stageHookSerif,
                        ]}
                      >
                        {effective.hookText}
                      </Text>
                    </View>
                    <View style={styles.stageFooterHud}>
                      <View style={styles.swatchRow}>
                        {swatches.map((hex, si) => (
                          <View
                            key={`${tpl.id}_csw_${si}`}
                            style={[styles.swatchDotSm, { backgroundColor: hex }]}
                          />
                        ))}
                      </View>
                      <Animated.View
                        style={[styles.stageEqRow, { transform: [{ scaleY: eqPulseScale }] }]}
                      >
                        {STAGE_BAR_HEIGHTS.map((h, i) => (
                          <View
                            key={`${tpl.id}_eq_${i}`}
                            style={[styles.stageEqBar, { height: h, backgroundColor: tpl.accent }]}
                          />
                        ))}
                      </Animated.View>
                    </View>
                  </View>

                  {/* Sleek Visual Cut-Bar Rhythm Indicator */}
                  <View style={styles.slotVisualStrip}>
                    {tpl.slots.slice(0, 4).map((slot, sIdx) => (
                      <View
                        key={`${tpl.id}_slot_${sIdx}`}
                        style={[
                          styles.slotVisualBar,
                          {
                            flex: Math.max(1, slot.sec),
                            backgroundColor: sIdx % 2 === 0 ? tpl.accent : `${tpl.accent}66`,
                          },
                        ]}
                      />
                    ))}
                  </View>

                  {/* Minimal Scannable Footer: Title + Tag + Audio/Customize Icons */}
                  <View style={styles.cardMetaHeader}>
                    <View style={[styles.titleBadgeRow, styles.flexOne]}>
                      <Text numberOfLines={1} style={styles.tplTitle}>
                        {tpl.emoji} {tpl.title}
                      </Text>
                      {seasonalBadge ? (
                        <View style={[styles.hotPill, { backgroundColor: `${tpl.accent}24` }]}>
                          <Text style={[styles.hotPillText, { color: tpl.accent }]}>
                            {seasonalBadge}
                          </Text>
                        </View>
                      ) : tpl.trendRankLabel ? (
                        <View style={[styles.hotPill, { backgroundColor: `${tpl.accent}24` }]}>
                          <Text style={[styles.hotPillText, { color: tpl.accent }]}>
                            {tpl.trendRankLabel}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <View style={styles.utilityRow}>
                      <Pressable
                        testID={`ready-tpl-audition-${tpl.id}`}
                        onPress={() => {
                          if (isAuditioning) {
                            setAuditioningTplId(null);
                            void stopAuditionSound();
                          } else {
                            setAuditioningTplId(tpl.id);
                            if (apiBase) {
                              void playAuditionSound(
                                getLibraryAudioUrl(apiBase, effective.songId),
                                0.78,
                              );
                            }
                          }
                        }}
                        style={[styles.utilityChip, isAuditioning && styles.recipeChipPlaying]}
                      >
                        <Text numberOfLines={1} style={styles.recipeChipText}>
                          {isAuditioning ? '■' : '▶'} {effective.songTitle}
                        </Text>
                      </Pressable>

                      <Pressable
                        testID={`ready-tpl-customize-${tpl.id}`}
                        accessibilityLabel={`Customize ${tpl.title}`}
                        onPress={() => setCustomizingId(isCustomizing ? null : tpl.id)}
                        style={[styles.customizeToggle, isCustomizing && styles.customizeToggleActive]}
                      >
                        <StudioIcon name="sliders" size={12} color={isCustomizing ? '#ffffff' : theme.primary} />
                      </Pressable>
                    </View>
                  </View>

                  {/* Clean Full-Width Primary CTA Footer */}
                  <View style={styles.actionsRow}>
                    <Pressable
                      testID={`ready-tpl-pick-${tpl.id}`}
                      disabled={busy}
                      onPress={() => handlePickClipsForTemplate(tpl)}
                      style={[
                        styles.primaryBtn,
                        { backgroundColor: locked ? theme.surfaceSubtle : tpl.accent },
                        locked && { borderWidth: 1, borderColor: tpl.accent },
                        busy && styles.disabled,
                      ]}
                    >
                      {busy ? (
                        <Text style={[styles.primaryBtnText, locked && { color: tpl.accent }]}>
                          {Math.max(0, Math.min(100, Math.round(creationProgress?.percent ?? 0)))}%
                        </Text>
                      ) : (
                        <>
                          <StudioIcon
                            name={locked ? 'sparkles' : 'folder'}
                            size={14}
                            color={locked ? tpl.accent : '#020617'}
                          />
                          <Text style={[styles.primaryBtnText, locked && { color: tpl.accent }]}>
                            {locked ? `Unlock ${tierLabel}` : 'Add My Clips'}
                          </Text>
                        </>
                      )}
                    </Pressable>

                    <Pressable
                      testID={`ready-tpl-instant-${tpl.id}`}
                      disabled={busy}
                      onPress={() => {
                        if (locked) {
                          handleLockedTemplateTap(tpl);
                          return;
                        }
                        onInstantCreate(effective);
                      }}
                      style={[styles.demoMiniBtn, busy && styles.disabled]}
                    >
                      <Text style={styles.demoMiniBtnText}>Demo</Text>
                    </Pressable>
                    {tpl.isCustom && (
                      <Pressable
                        testID={`ready-tpl-delete-${tpl.id}`}
                        onPress={() => void handleDeleteCustomTemplate(tpl.id)}
                        style={styles.demoMiniBtn}
                      >
                        <Text style={styles.demoMiniBtnText}>✕</Text>
                      </Pressable>
                    )}
                  </View>

                  {/* Interactive Pre-Create Customizer Drawer */}
                  {isCustomizing && (
                    <View testID={`ready-tpl-customizer-${tpl.id}`} style={styles.customizerBox}>
                      <Text style={styles.customizerLabel}>Hook Headline Text</Text>
                      <TextInput
                        testID={`ready-tpl-hook-input-${tpl.id}`}
                        value={customHooks[tpl.id] ?? tpl.hookText}
                        onChangeText={txt => setCustomHooks(prev => ({ ...prev, [tpl.id]: txt }))}
                        placeholder="Custom opener hook..."
                        placeholderTextColor={theme.textMuted}
                        style={styles.customInput}
                      />

                      <Text style={styles.customizerLabel}>Aspect Ratio &amp; Captions</Text>
                      <View style={styles.customWrapRow}>
                        {QUICK_ASPECTS.map(r => {
                          const active = effective.aspect === r;
                          return (
                            <Pressable
                              key={r}
                              testID={`ready-tpl-ratio-${tpl.id}-${r}`}
                              onPress={() => setCustomAspects(prev => ({ ...prev, [tpl.id]: r }))}
                              style={[styles.miniChip, active && styles.miniChipActive]}
                            >
                              <Text style={[styles.miniChipText, active && styles.miniChipTextActive]}>
                                {r}
                              </Text>
                            </Pressable>
                          );
                        })}
                        {CAPTION_STYLES.slice(0, 3).map(cap => {
                          const active = effective.captionStyle === cap.id;
                          return (
                            <Pressable
                              key={cap.id}
                              onPress={() => setCustomCaptions(prev => ({ ...prev, [tpl.id]: cap.id }))}
                              style={[styles.miniChip, active && styles.miniChipActive]}
                            >
                              <Text style={[styles.miniChipText, active && styles.miniChipTextActive]}>
                                {cap.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>

                      <Text style={styles.customizerLabel}>Color Grade Look</Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.customRow}
                      >
                        {COLOR_FILTERS.slice(0, 7).map(flt => {
                          const active = effective.filterId === flt.id;
                          return (
                            <Pressable
                              key={flt.id}
                              onPress={() => setCustomFilters(prev => ({ ...prev, [tpl.id]: flt.id }))}
                              style={[styles.miniChip, active && styles.miniChipActive]}
                            >
                              <Text style={[styles.miniChipText, active && styles.miniChipTextActive]}>
                                {flt.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>

                      <Text style={styles.customizerLabel}>Music Track Swap</Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.customRow}
                      >
                        {SONG_LIBRARY.slice(0, 8).map(song => {
                          const active = effective.songId === song.id;
                          return (
                            <Pressable
                              key={song.id}
                              onPress={() => setCustomSongs(prev => ({ ...prev, [tpl.id]: song.id }))}
                              style={[styles.miniChip, active && styles.miniChipActive]}
                            >
                              <Text style={[styles.miniChipText, active && styles.miniChipTextActive]}>
                                ♪ {song.title}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                    </View>
                  )}
                </View>
              );
            };
            if (isJestRuntime) {
              return (
                <ScrollView
                  style={styles.listScroll}
                  contentContainerStyle={styles.listContent}
                  showsVerticalScrollIndicator={false}
                >
                  {listHeader}
                  {filteredTemplates.map((tpl, idx) => renderTemplateCard(tpl, idx))}
                </ScrollView>
              );
            }
            return (
              <FlatList
                ref={listScrollRef}
                data={filteredTemplates}
                keyExtractor={item => item.id}
                style={styles.listScroll}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                initialNumToRender={4}
                maxToRenderPerBatch={3}
                windowSize={5}
                removeClippedSubviews={Platform.OS === 'android'}
                ListHeaderComponent={listHeader}
                renderItem={({ item, index }) => renderTemplateCard(item, index)}
                numColumns={2}
                columnWrapperStyle={{ gap: 10 }}
              />
            );
          })()}
        </View>
      )}
    </Modal>
  );
});

function createStyles(t: ThemePalette) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: t.bg,
      paddingTop: Platform.OS === 'android' ? Math.max(24, (StatusBar.currentHeight ?? 28) + 8) : 52,
    },
    flexOne: { flex: 1 },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 14,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    backBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    backBtnText: { color: t.textPrimary, fontSize: 12, fontWeight: '800' },
    screenTitle: { color: t.textPrimary, fontSize: 16, fontWeight: '900' },
    screenSub: { color: t.textSecondary, fontSize: 11, fontWeight: '600' },
    countPill: {
      backgroundColor: t.primarySoft,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    countPillText: { color: t.primary, fontSize: 12, fontWeight: '900' },
    createOwnPill: {
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primary,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    createOwnPillActive: { backgroundColor: t.primary },
    createOwnPillText: { color: t.primary, fontSize: 11, fontWeight: '900' },
    createOwnPillTextActive: { color: '#ffffff' },
    ossSyncBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.md,
      paddingHorizontal: 11,
      paddingVertical: 8,
    },
    ossSyncTitle: { color: '#34d399', fontSize: 9, fontWeight: '900', letterSpacing: 0.7 },
    ossSyncSub: { color: t.textSecondary, fontSize: 10.5, fontWeight: '600', marginTop: 1 },
    ossSyncBtn: {
      backgroundColor: 'rgba(52,211,153,0.14)',
      borderWidth: 1,
      borderColor: '#34d399',
      borderRadius: RADII.pill,
      paddingHorizontal: 9,
      paddingVertical: 5,
    },
    ossSyncBtnText: { color: '#34d399', fontSize: 10.5, fontWeight: '900' },
    creatorBuilderBox: {
      backgroundColor: t.surfaceElevated,
      borderWidth: 1.4,
      borderColor: t.primary,
      borderRadius: RADII.lg,
      padding: 12,
      gap: 8,
    },
    creatorBuilderTitle: { color: t.textPrimary, fontSize: 13.5, fontWeight: '900' },
    creatorBuilderMeta: { color: t.primary, fontSize: 11, fontWeight: '800' },
    saveCustomBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: '#fbbf24',
      borderRadius: RADII.pill,
      paddingVertical: 10,
      marginTop: 2,
    },
    saveCustomBtnText: { color: '#020617', fontSize: 12, fontWeight: '900' },
    stageLottieOverlay: {
      position: 'absolute',
      top: 14,
      right: 10,
      width: 64,
      height: 64,
      opacity: 0.9,
    },
    stageLottieSize: { width: 64, height: 64 },
    filterBlock: { paddingHorizontal: 14, paddingTop: 10, gap: 8 },
    searchInput: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.md,
      color: t.textPrimary,
      fontSize: 12,
      paddingHorizontal: 11,
      paddingVertical: 8,
    },
    catRow: { gap: 7, paddingBottom: 4 },
    catPill: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingHorizontal: 11,
      paddingVertical: 6,
    },
    catPillActive: { backgroundColor: t.primary, borderColor: t.primary },
    catPillText: { color: t.textSecondary, fontSize: 11, fontWeight: '800' },
    catPillTextActive: { color: '#ffffff' },
    listScroll: { flex: 1 },
    listContent: { padding: 14, gap: 13, paddingBottom: 32 },
    seasonalBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primary,
      borderRadius: RADII.lg,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    seasonalEyebrow: {
      color: t.primary,
      fontSize: 10,
      fontWeight: '900',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    seasonalEvents: {
      color: t.textPrimary,
      fontSize: 12.5,
      fontWeight: '800',
      marginTop: 2,
    },
    seasonalCtaPill: {
      backgroundColor: t.primary,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    seasonalCtaText: {
      color: '#ffffff',
      fontSize: 10.5,
      fontWeight: '900',
    },
    lockedCardOpacity: { opacity: 0.86 },
    tierPillMini: {
      borderWidth: 1,
      borderRadius: 4,
      paddingHorizontal: 4,
      paddingVertical: 1,
    },
    tierPillMiniText: { fontSize: 7, fontWeight: '900' },
    tplSummaryLine: {
      color: t.primary,
      fontSize: 10.5,
      fontWeight: '800',
    },
    utilityRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flexWrap: 'wrap',
    },
    utilityChip: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    demoMiniBtn: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingHorizontal: 11,
      paddingVertical: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    demoMiniBtnText: {
      color: t.textSecondary,
      fontSize: 11,
      fontWeight: '800',
    },
    howToBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    howToTitle: {
      color: t.primary,
      fontSize: 9.5,
      fontWeight: '900',
      letterSpacing: 0.7,
    },
    howToText: {
      color: t.textSecondary,
      fontSize: 11,
      fontWeight: '600',
      lineHeight: 16,
    },
    howToBold: { color: t.textPrimary, fontWeight: '900' },
    featuredSection: { gap: 8 },
    shelfHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    shelfSecondGap: { marginTop: 6 },
    shelfLinkText: { color: t.primary, fontSize: 10.5, fontWeight: '800' },
    featuredHeader: {
      color: t.textSecondary,
      fontSize: 11,
      fontWeight: '900',
      letterSpacing: 0.6,
    },
    featuredRow: { gap: 9 },
    featuredCard: {
      width: 196,
      borderRadius: RADII.lg,
      borderWidth: 1.5,
      padding: 10,
      gap: 5,
      overflow: 'hidden',
      position: 'relative',
    },
    featuredGlowOrb: {
      position: 'absolute',
      top: -24,
      right: -20,
      width: 72,
      height: 72,
      borderRadius: 36,
      opacity: 0.16,
    },
    featuredEmoji: { fontSize: 15 },
    featuredCardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    featuredIndex: { fontSize: 12, fontWeight: '900', letterSpacing: 1 },
    featuredBadge: { borderRadius: RADII.pill, paddingHorizontal: 7, paddingVertical: 2 },
    featuredBadgeText: { color: '#020617', fontSize: 8.5, fontWeight: '900' },
    featuredTitle: { color: '#ffffff', fontSize: 13.5, fontWeight: '900' },
    featuredHookPreview: { color: 'rgba(248,250,252,0.85)', fontSize: 10, fontWeight: '700', fontStyle: 'italic' },
    featuredBottomRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 2,
    },
    swatchRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
    swatchDot: { width: 9, height: 9, borderRadius: 5, borderWidth: 1, borderColor: 'rgba(255,255,255,0.4)' },
    swatchDotSm: { width: 7, height: 7, borderRadius: 4, borderWidth: 0.8, borderColor: 'rgba(255,255,255,0.45)' },
    featuredMeta: { color: 'rgba(255,255,255,0.78)', fontSize: 9.5, fontWeight: '700' },
    tplCard: {
      flex: 1,
      backgroundColor: t.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: t.border,
      padding: 10,
      gap: 8,
      overflow: 'hidden',
    },
    accentStrip: { height: 3, width: '100%', borderRadius: 2 },
    cardBodyRow: { flexDirection: 'row', gap: 11, alignItems: 'stretch' },
    stageThumb: {
      width: '100%',
      height: 204,
      borderRadius: RADII.md,
      borderWidth: 1,
      overflow: 'hidden',
      padding: 10,
      alignItems: 'center',
      justifyContent: 'space-between',
      position: 'relative',
    },
    slotVisualStrip: {
      flexDirection: 'row',
      gap: 4,
      height: 5,
    },
    slotVisualBar: {
      height: '100%',
      borderRadius: 99,
    },
    cardMetaHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    stageLowerWash: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      height: '52%',
      opacity: 0.72,
    },
    stageAuraTop: {
      position: 'absolute',
      top: -18,
      left: -18,
      width: 58,
      height: 58,
      borderRadius: 29,
      opacity: 0.22,
    },
    stageDiagonalSheen: {
      position: 'absolute',
      top: 28,
      left: -24,
      width: 150,
      height: 22,
      opacity: 0.12,
      transform: [{ rotate: '-28deg' }],
    },
    bokehDotLg: {
      position: 'absolute',
      bottom: 24,
      right: 10,
      width: 16,
      height: 16,
      borderRadius: 8,
      opacity: 0.28,
    },
    bokehDotSm: {
      position: 'absolute',
      top: 32,
      right: 14,
      width: 7,
      height: 7,
      borderRadius: 4,
      opacity: 0.35,
    },
    splitLineVertical: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: '50%',
      width: 1.5,
      opacity: 0.36,
    },
    polaroidFrameCorner: {
      position: 'absolute',
      top: 6,
      left: 6,
      right: 6,
      bottom: 14,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.22)',
      borderRadius: 4,
    },
    stageContextPill: {
      backgroundColor: 'rgba(255,255,255,0.14)',
      borderRadius: RADII.pill,
      paddingHorizontal: 5,
      paddingVertical: 1.5,
      maxWidth: '94%',
    },
    stageContextText: {
      color: '#e2e8f0',
      fontSize: 6.8,
      fontWeight: '800',
      letterSpacing: 0.4,
    },
    stageSubOverlay: {
      fontSize: 6.8,
      fontWeight: '800',
      textAlign: 'center',
      marginTop: 2,
    },
    letterboxTop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 8,
      backgroundColor: 'rgba(2, 6, 23, 0.92)',
    },
    letterboxBottom: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      height: 8,
      backgroundColor: 'rgba(2, 6, 23, 0.92)',
    },
    stageTopHud: {
      width: '100%',
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    stageTimecode: { color: 'rgba(226,232,240,0.75)', fontSize: 7.5, fontWeight: '800' },
    stageRatioTag: { fontSize: 7.5, fontWeight: '900' },
    stageStyleTag: {
      borderRadius: 4,
      paddingHorizontal: 5,
      paddingVertical: 1.5,
    },
    stageStyleTagText: { fontSize: 7.2, fontWeight: '900', letterSpacing: 0.5 },
    stageHookPill: {
      backgroundColor: 'rgba(2, 6, 23, 0.72)',
      borderWidth: 1,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 7,
      maxWidth: '88%',
    },
    stageHookText: { fontSize: 13, fontWeight: '900', textAlign: 'center', letterSpacing: 0.4 },
    stageHookSerif: { fontStyle: 'italic', letterSpacing: 0.6 },
    stageFooterHud: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
    },
    stageEqRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 2,
      height: 18,
    },
    stageEqBar: { width: 3, borderRadius: 1.5 },
    recipeChipPlaying: {
      backgroundColor: t.primarySoft,
      borderColor: t.primary,
    },
    useGuideText: {
      color: t.textSecondary,
      fontSize: 10.5,
      fontWeight: '600',
      fontStyle: 'italic',
      marginTop: -2,
    },
    cardRightCol: { flex: 1, justifyContent: 'space-between', gap: 6 },
    cardHeader: { flexDirection: 'row', alignItems: 'flex-start' },
    titleBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    tplTitle: { color: t.textPrimary, fontSize: 15, fontWeight: '900', flexShrink: 1 },
    hotPill: { borderRadius: RADII.pill, paddingHorizontal: 6, paddingVertical: 2 },
    hotPillText: { fontSize: 8.5, fontWeight: '900', letterSpacing: 0.4 },
    tplSubtitle: { color: t.textSecondary, fontSize: 11, fontWeight: '600', marginTop: 2 },
    aspectBadge: {
      borderWidth: 1,
      borderRadius: RADII.pill,
      paddingHorizontal: 8,
      paddingVertical: 3,
    },
    aspectText: { fontSize: 10, fontWeight: '900' },
    recipeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
    recipeChip: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.sm,
      paddingHorizontal: 7,
      paddingVertical: 3,
    },
    recipeChipText: { color: t.textPrimary, fontSize: 10, fontWeight: '700' },
    customizeToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      alignSelf: 'flex-start',
      backgroundColor: t.primarySoft,
      borderRadius: RADII.pill,
      paddingHorizontal: 9,
      paddingVertical: 5,
    },
    customizeToggleActive: { backgroundColor: t.primary },
    customizeToggleText: { color: t.primary, fontSize: 10.5, fontWeight: '800' },
    customizeToggleTextActive: { color: '#ffffff' },
    storyboardStrip: { flexDirection: 'row', gap: 6 },
    slotPill: {
      backgroundColor: t.surfaceElevated,
      borderWidth: 1,
      borderRadius: RADII.sm,
      paddingHorizontal: 7,
      paddingVertical: 5,
    },
    slotLabel: { color: t.textPrimary, fontSize: 10, fontWeight: '800' },
    slotMeta: { color: t.textMuted, fontSize: 9, fontWeight: '700', marginTop: 1 },
    customizerBox: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      padding: 10,
      gap: 7,
    },
    customizerLabel: {
      color: t.textSecondary,
      fontSize: 10.5,
      fontWeight: '800',
      textTransform: 'uppercase',
    },
    customInput: {
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.sm,
      color: t.textPrimary,
      fontSize: 12,
      fontWeight: '700',
      paddingHorizontal: 9,
      paddingVertical: 6,
    },
    customRow: { flexDirection: 'row', gap: 6 },
    customWrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    miniChip: {
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    miniChipActive: { backgroundColor: t.primarySoft, borderColor: t.primary },
    miniChipText: { color: t.textSecondary, fontSize: 11, fontWeight: '700' },
    miniChipTextActive: { color: t.primary, fontWeight: '900' },
    slotTimelineRow: {
      flexDirection: 'row',
      gap: 5,
    },
    slotBeatBlock: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: 6,
      borderWidth: 1,
      borderColor: t.border,
      borderLeftWidth: 2.5,
      paddingHorizontal: 6,
      paddingVertical: 4,
      gap: 1,
    },
    slotBeatLabel: {
      color: t.textPrimary,
      fontSize: 9,
      fontWeight: '800',
    },
    slotBeatMeta: {
      fontSize: 8.5,
      fontWeight: '900',
    },
    actionsRow: { flexDirection: 'row', gap: 8, marginTop: 2 },
    secondaryBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.primary,
      borderRadius: RADII.pill,
      paddingVertical: 9,
    },
    secondaryBtnText: { color: t.primary, fontSize: 12, fontWeight: '800' },
    primaryBtn: {
      flex: 1.25,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      borderRadius: RADII.pill,
      paddingVertical: 9,
    },
    primaryBtnText: { color: '#020617', fontSize: 12, fontWeight: '900' },
    disabled: { opacity: 0.55 },
  });
}
