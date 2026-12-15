import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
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
import {
  CAPTION_STYLES,
  COLOR_FILTERS,
  READY_VIDEO_TEMPLATES,
  SONG_LIBRARY,
  type ReadyTemplateCategory,
  type ReadyVideoTemplate,
} from '../data/presets';
import {
  getLibraryAudioUrl,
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
  TextOverlayItem,
} from '../types/cutclip';
import { StudioIcon } from './StudioIcon';

interface ReadyTemplatesModalProps {
  visible: boolean;
  theme: ThemePalette;
  apiBase?: string;
  busy: boolean;
  creationProgress?: ProjectCreationProgress | null;
  onClose: () => void;
  onUseWithClips: (tpl: ReadyVideoTemplate, clips: PickedClip[]) => void;
  onInstantCreate: (tpl: ReadyVideoTemplate) => void;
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
    font_size: 16,
    color_hex: tpl.accent,
    start_sec: 0,
    end_sec: Number(Math.min(3.5, totalDur * 0.45).toFixed(2)),
    x_pct: 50,
    y_pct: 12,
    scale: 1.0,
  };

  const rawActive = blueprint.timeline_segments.filter(s => !s.excluded_by_user);
  const rawExcluded = blueprint.timeline_segments.filter(s => s.excluded_by_user);
  let sourceSegments = rawActive;

  // Smart auto-slicing: if the creator picks fewer clips than template slots (e.g., 1 long clip),
  // subdivide source material cleanly across every beat slot so the full template pacing works.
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
  }

  let runningTimeline = 0;
  const patchedActive = sourceSegments.map((seg, idx) => {
    const slot = tpl.slots[idx % tpl.slots.length];
    const nextSpeed = slot?.speed ?? seg.speed ?? 1.0;
    const rawSpan = Math.max(0.4, seg.source_end_sec - seg.source_start_sec);
    const outDur = Number((rawSpan / Math.max(0.25, nextSpeed)).toFixed(3));
    const st = Number(runningTimeline.toFixed(3));
    const en = Number((st + outDur).toFixed(3));
    runningTimeline = en;
    return {
      ...seg,
      speed: nextSpeed,
      transition_in: slot?.transition ?? seg.transition_in,
      clip_filter: tpl.filterId,
      clip_video_fx: tpl.videoFx,
      timeline_start_sec: st,
      timeline_end_sec: en,
    };
  });
  const patchedSegments = [...patchedActive, ...rawExcluded];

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
      visualizer_style: tpl.visualizer,
      ai_sharpen: true,
    },
    canvas: {
      ...blueprint.canvas,
      aspect_ratio: tpl.aspect,
      width: canvasDims.width,
      height: canvasDims.height,
    },
    captions: {
      ...blueprint.captions,
      template_id: tpl.captionStyle,
    },
    timeline_segments: patchedSegments.length > 0 ? patchedSegments : blueprint.timeline_segments,
    overlays: [
      hookOverlay,
      ...existingOverlays.filter(o => o.overlay_id !== hookOverlay.overlay_id),
    ],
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
        end_sec: Number(Math.max(1, runningTimeline || totalDur).toFixed(2)),
        is_local: false,
      },
    },
  };
}

const CATEGORIES: ReadyTemplateCategory[] = [
  'All',
  'Trending',
  'Aesthetic',
  'Beat Sync',
  'Cinematic',
  'Transform',
  'Product & Ad',
  'Travel & Vlog',
  'Tutorial',
  'Gaming',
];

const QUICK_ASPECTS: AspectRatioOption[] = ['9:16', '4:5', '16:9'];
const STAGE_BAR_HEIGHTS = [8, 15, 11, 18, 13, 19, 10];

export function ReadyTemplatesModal({
  visible,
  theme,
  apiBase = '',
  busy,
  creationProgress = null,
  onClose,
  onUseWithClips,
  onInstantCreate,
  onError,
}: ReadyTemplatesModalProps): React.JSX.Element {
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

  const featuredTemplates = useMemo(
    () => READY_VIDEO_TEMPLATES.filter(t => t.featured),
    [],
  );

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return READY_VIDEO_TEMPLATES.filter(tpl => {
      if (selectedCat === 'Trending' && !tpl.trending) return false;
      if (selectedCat !== 'All' && selectedCat !== 'Trending' && tpl.category !== selectedCat) {
        return false;
      }
      if (
        q.length > 0 &&
        !tpl.title.toLowerCase().includes(q) &&
        !tpl.subtitle.toLowerCase().includes(q) &&
        !tpl.songTitle.toLowerCase().includes(q) &&
        !(tpl.styleBadge || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [selectedCat, searchQuery]);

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
              <Text style={styles.screenTitle}>Creator Studio Templates</Text>
              <Text style={styles.screenSub}>
                Fancy creator styles, beat cuts, LUT grades &amp; kinetic titles
              </Text>
            </View>
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>{filteredTemplates.length}</Text>
            </View>
          </View>

          <View style={styles.filterBlock}>
            <TextInput
              testID="ready-tpl-search-input"
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="Search fancy styles, moods, BPM, music..."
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
                      {cat}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <ScrollView
            style={styles.listScroll}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Clear 3-Step Workflow Guide Banner */}
            <View testID="ready-tpl-howto-box" style={styles.howToBanner}>
              <Text style={styles.howToTitle}>HOW TO USE CREATOR TEMPLATES</Text>
              <Text style={styles.howToText}>
                1. Audition beat &amp; grade  ·  2. Tap{' '}
                <Text style={styles.howToBold}>Use My Clips</Text> (1+ videos auto-sliced to BPM)  ·  3. Customize &amp; Export
              </Text>
            </View>

            {/* Editor's Spotlight Featured Carousel when viewing All */}
            {selectedCat === 'All' && searchQuery.trim().length === 0 && (
              <View testID="ready-tpl-featured-strip" style={styles.featuredSection}>
                <Text style={styles.featuredHeader}>TRENDING CREATOR FORMATS</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.featuredRow}
                >
                  {featuredTemplates.map(ft => {
                    const swatches = ft.gradeSwatches ?? [ft.backdropHex[0], ft.accent, '#f8fafc'];
                    return (
                      <Pressable
                        key={`feat_${ft.id}`}
                        onPress={() => onInstantCreate(resolveEffectiveTemplate(ft))}
                        disabled={busy}
                        style={[
                          styles.featuredCard,
                          { backgroundColor: ft.backdropHex[0], borderColor: `${ft.accent}88` },
                        ]}
                      >
                        <View style={styles.featuredCardTop}>
                          <Text style={[styles.featuredIndex, { color: ft.accent }]}>
                            {ft.emoji}
                          </Text>
                          <View style={[styles.featuredBadge, { backgroundColor: ft.accent }]}>
                            <Text style={styles.featuredBadgeText}>
                              {ft.styleBadge || 'FEATURED'}
                            </Text>
                          </View>
                        </View>
                        <Text numberOfLines={1} style={styles.featuredTitle}>
                          {ft.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.featuredHookPreview}>
                          “{ft.hookText}”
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
                            {ft.bpm} BPM · {ft.aspect}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>
            )}

            {filteredTemplates.map(tpl => {
              const effective = resolveEffectiveTemplate(tpl);
              const isCustomizing = customizingId === tpl.id;
              const isAuditioning = auditioningTplId === tpl.id;
              const swatches = tpl.gradeSwatches ?? [tpl.backdropHex[0], tpl.accent, '#f8fafc'];
              return (
                <View key={tpl.id} testID={`ready-tpl-card-${tpl.id}`} style={styles.tplCard}>
                  <View style={[styles.accentStrip, { backgroundColor: tpl.accent }]} />

                  <View style={styles.cardBodyRow}>
                    {/* Editorial Reel Safe-Frame Mockup Preview */}
                    <View
                      style={[
                        styles.stageThumb,
                        { backgroundColor: tpl.backdropHex[0], borderColor: `${tpl.accent}77` },
                      ]}
                    >
                      <View
                        style={[styles.stageLowerWash, { backgroundColor: tpl.backdropHex[1] }]}
                      />
                      {tpl.videoFx === 'cinema_bars' && (
                        <>
                          <View style={styles.letterboxTop} />
                          <View style={styles.letterboxBottom} />
                        </>
                      )}
                      <View style={styles.stageTopHud}>
                        <Text style={styles.stageTimecode}>00:{String(tpl.durationSec).padStart(2, '0')}</Text>
                        <Text style={[styles.stageRatioTag, { color: tpl.accent }]}>
                          {effective.aspect}
                        </Text>
                      </View>
                      <View style={[styles.stageStyleTag, { backgroundColor: `${tpl.accent}24` }]}>
                        <Text numberOfLines={1} style={[styles.stageStyleTagText, { color: tpl.accent }]}>
                          {tpl.typographyStyle || tpl.styleBadge || 'CREATOR CUT'}
                        </Text>
                      </View>
                      <View style={[styles.stageHookPill, { borderColor: `${tpl.accent}aa` }]}>
                        <Text
                          numberOfLines={3}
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

                    {/* Details + Badges + Beat Audition + Customizer Toggle */}
                    <View style={styles.cardRightCol}>
                      <View style={styles.cardHeader}>
                        <View style={styles.flexOne}>
                          <View style={styles.titleBadgeRow}>
                            <Text numberOfLines={1} style={styles.tplTitle}>
                              {tpl.title}
                            </Text>
                            {tpl.trending && (
                              <View style={[styles.hotPill, { backgroundColor: `${tpl.accent}24` }]}>
                                <Text style={[styles.hotPillText, { color: tpl.accent }]}>TRENDING</Text>
                              </View>
                            )}
                          </View>
                          <Text numberOfLines={2} style={styles.tplSubtitle}>
                            {tpl.subtitle}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.recipeRow}>
                        <View style={[styles.aspectBadge, { borderColor: tpl.accent }]}>
                          <Text style={[styles.aspectText, { color: tpl.accent }]}>
                            {tpl.cutPacing || `${tpl.clipCount} Clip${tpl.clipCount > 1 ? 's' : ''}`}
                          </Text>
                        </View>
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
                          style={[styles.recipeChip, isAuditioning && styles.recipeChipPlaying]}
                        >
                          <Text style={styles.recipeChipText}>
                            {isAuditioning ? '⏹ Stop' : '▶'} ♪ {effective.songTitle}
                          </Text>
                        </Pressable>
                        <View style={styles.recipeChip}>
                          <Text style={styles.recipeChipText}>{effective.filterLabel}</Text>
                        </View>
                      </View>

                      <Pressable
                        testID={`ready-tpl-customize-${tpl.id}`}
                        onPress={() => setCustomizingId(isCustomizing ? null : tpl.id)}
                        style={[styles.customizeToggle, isCustomizing && styles.customizeToggleActive]}
                      >
                        <StudioIcon name="sliders" size={12} color={isCustomizing ? '#ffffff' : theme.primary} />
                        <Text
                          style={[
                            styles.customizeToggleText,
                            isCustomizing && styles.customizeToggleTextActive,
                          ]}
                        >
                          {isCustomizing ? 'Hide Customize' : 'Customize Look, Song & Hook'}
                        </Text>
                      </Pressable>
                    </View>
                  </View>

                  {tpl.useGuide ? (
                    <Text style={styles.useGuideText}>{tpl.useGuide}</Text>
                  ) : null}

                  {/* Visual Storyboard Timeline Bar */}
                  <View style={styles.storyboardStrip}>
                    {tpl.slots.map((slot, idx) => (
                      <View
                        key={`${tpl.id}_s${idx}`}
                        style={[
                          styles.slotPill,
                          {
                            flex: Math.max(1, slot.sec),
                            borderColor: idx === 0 ? tpl.accent : theme.border,
                          },
                        ]}
                      >
                        <Text numberOfLines={1} style={styles.slotLabel}>
                          {slot.label}
                        </Text>
                        <Text numberOfLines={1} style={styles.slotMeta}>
                          {slot.sec}s · {slot.speed}x
                        </Text>
                      </View>
                    ))}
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

                  <View style={styles.actionsRow}>
                    <Pressable
                      testID={`ready-tpl-pick-${tpl.id}`}
                      disabled={busy}
                      onPress={() => handlePickClipsForTemplate(tpl)}
                      style={[styles.secondaryBtn, busy && styles.disabled]}
                    >
                      <StudioIcon name="folder" size={14} color={theme.primary} />
                      <Text style={styles.secondaryBtnText}>Use My Clips (1+)</Text>
                    </Pressable>
                    <Pressable
                      testID={`ready-tpl-instant-${tpl.id}`}
                      disabled={busy}
                      onPress={() => onInstantCreate(effective)}
                      style={[styles.primaryBtn, { backgroundColor: tpl.accent }, busy && styles.disabled]}
                    >
                      {busy ? (
                        <Text style={styles.primaryBtnText}>
                          {Math.max(0, Math.min(100, Math.round(creationProgress?.percent ?? 0)))}%
                        </Text>
                      ) : (
                        <>
                          <StudioIcon name="sparkles" size={14} color="#020617" />
                          <Text style={styles.primaryBtnText}>Instant AI Story</Text>
                        </>
                      )}
                    </Pressable>
                  </View>
                </View>
              );
            })}
          </ScrollView>
        </View>
      )}
    </Modal>
  );
}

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
    howToBanner: {
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.md,
      paddingHorizontal: 11,
      paddingVertical: 8,
      gap: 2,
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
    featuredHeader: {
      color: t.textSecondary,
      fontSize: 11,
      fontWeight: '900',
      letterSpacing: 0.6,
    },
    featuredRow: { gap: 9 },
    featuredCard: {
      width: 190,
      borderRadius: RADII.lg,
      borderWidth: 1.5,
      padding: 10,
      gap: 5,
    },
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
      backgroundColor: t.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: t.border,
      padding: 12,
      gap: 10,
      overflow: 'hidden',
      ...CARD_ELEVATION,
    },
    accentStrip: { height: 3, width: '100%', borderRadius: 2 },
    cardBodyRow: { flexDirection: 'row', gap: 11, alignItems: 'stretch' },
    stageThumb: {
      width: 102,
      minHeight: 136,
      borderRadius: RADII.md,
      borderWidth: 1.5,
      overflow: 'hidden',
      padding: 6,
      alignItems: 'center',
      justifyContent: 'space-between',
      position: 'relative',
    },
    stageLowerWash: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      height: '52%',
      opacity: 0.72,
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
      borderRadius: 6,
      paddingHorizontal: 5,
      paddingVertical: 5,
      width: '100%',
    },
    stageHookText: { fontSize: 8.5, fontWeight: '900', textAlign: 'center', letterSpacing: 0.3 },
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
