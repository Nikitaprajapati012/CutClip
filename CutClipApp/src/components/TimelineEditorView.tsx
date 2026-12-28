import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Video, { type VideoRef } from 'react-native-video';
import ReactNativeBlobUtil from 'react-native-blob-util';
import { launchImageLibrary } from 'react-native-image-picker';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { TextStudioModal, type TextStudioTabId } from './TextStudioModal';
import { hasPlanAccess } from '../data/plans';
import {
  ADJUST_LOOK_PRESETS,
  ANIMATION_PRESETS,
  CANVAS_ASPECT_PRESETS,
  CANVAS_BG_PRESETS,
  CANVAS_FRAME_OPTIONS,
  CANVAS_PATTERN_OPTIONS,
  CLIP_MASK_OPTIONS,
  COLOR_FILTERS,
  CROP_MODES,
  EMOJI_SUBGROUPS,
  OVERLAY_COLOR_SWATCHES,
  PIP_BORDER_SWATCHES,
  PIP_SHAPES,
  SONG_LIBRARY,
  STICKER_PACK,
  TRANSITION_OPTIONS,
  VIDEO_FX_CATEGORIES,
  VIDEO_FX_OPTIONS,
  blueprintToCustomTemplateDraft,
  type AnimCategory,
  type EmojiSubGroup,
  type FilterCategory,
  type StickerCategory,
  type StickerTab,
  type StudioStickerPreset,
  type VideoFxCategory,
} from '../data/presets';
import {
  getClipFrameUrl,
  getLibraryAudioUrl,
  getProxyVideoUrl,
  getSfxAudioUrl,
  resolveAudioMediaUrl,
  saveCustomTemplate,
} from '../services/api';
import {
  hasNativeOrderedVideoPicker,
  pickOrderedVideos,
  stopAuditionSound,
  type DeviceMediaItem,
} from '../services/audioBridge';
import { DeviceMediaBrowserModal } from './DeviceMediaBrowserModal';
import { saveImageToCutFitGallery } from '../services/storage';
import { CARD_ELEVATION, RADII, type ThemePalette } from '../theme/tokens';
import type {
  AppMode,
  CompositionBlueprint,
  PickedClip,
  PipOverlayItem,
  PlanFeatureKey,
  PlanTierId,
  SfxEvent,
  StickerOverlay,
  TextOverlayItem,
  TimelineSegment,
} from '../types/cutclip';
import { AudioStudioScreen } from './AudioStudioScreen';
import { SafeSvgUri } from './SafeGuards';
import { GifVectorArtwork } from './StickerArtwork';
import { StickersScreenModal, type StickerStudioTab } from './StickersScreenModal';
import {
  ClipAnimationGraphic,
  TransitionDiagramGraphic,
  VisualFxThumbArtwork,
} from './StudioMotionVisuals';
import { StudioIcon, type StudioIconName } from './StudioIcon';
import { StudioProgressSlider } from './StudioProgressSlider';

function parseAspectRatioValue(ratioStr: string | undefined | null): number {
  const raw = (ratioStr || '').trim();
  const match = /^(\d+(?:\.\d+)?):(\d+(?:\.\d+)?)$/.exec(raw);
  if (match) {
    const w = parseFloat(match[1]);
    const h = parseFloat(match[2]);
    if (w > 0 && h > 0) return w / h;
  }
  return 9 / 16;
}

interface Props {
  theme: ThemePalette;
  appMode?: AppMode;
  planId?: PlanTierId;
  onRequestUpgrade?: (featureKey?: PlanFeatureKey, label?: string) => void;
  apiBase?: string;
  projectId?: string;
  firstClipId?: string;
  blueprint: CompositionBlueprint;
  proxyVideoUrl: string;
  localClipUris?: Record<string, string>;
  uploadedClipIds?: Record<string, boolean>;
  initialShowSafeZone?: boolean;
  isScreenActive?: boolean;
  onUpdateBlueprint: (updated: CompositionBlueprint) => void;
  onReplaceClip?: (clipId: string, newClip: PickedClip) => Promise<void> | void;
  onAppendClips?: (clips: PickedClip[]) => Promise<void> | void;
  onTextScreenActiveChange?: (active: boolean) => void;
  onNextSocial: () => void;
}

type EditorTool =
  | 'trim'
  | 'speed'
  | 'canvas'
  | 'background'
  | 'animate'
  | 'filter'
  | 'adjust'
  | 'transform'
  | 'rotate'
  | 'mask'
  | 'pip'
  | 'text'
  | 'stickers'
  | 'audio';

type TextSubTab = 'add' | 'style' | 'settings' | 'animate' | 'captions';

const WAVEFORM_BARS = [9, 17, 12, 21, 15, 24, 13, 19, 25, 14, 18, 22, 11, 20, 16, 23, 13, 18, 12, 16];

/** Map segment speed [0.25..20.0] <-> slider fraction [0..1] with 1.0x anchored at 0.25. */
function speedToFraction(speed: number): number {
  const s = Math.max(0.25, Math.min(20, speed || 1));
  if (s <= 1.0) return ((s - 0.25) / 0.75) * 0.25;
  if (s <= 4.0) return 0.25 + ((s - 1.0) / 3.0) * 0.40;
  return 0.65 + ((s - 4.0) / 16.0) * 0.35;
}

function fractionToSpeed(frac: number): number {
  const f = Math.max(0, Math.min(1, frac));
  let raw: number;
  if (f <= 0.25) {
    raw = 0.25 + (f / 0.25) * 0.75;
  } else if (f <= 0.65) {
    raw = 1.0 + ((f - 0.25) / 0.40) * 3.0;
  } else {
    raw = 4.0 + ((f - 0.65) / 0.35) * 16.0;
  }
  if (Math.abs(raw - 1.0) < 0.06) return 1.0;
  return raw >= 4 ? Number(raw.toFixed(1)) : Number(raw.toFixed(2));
}

function formatSpeedLabel(speed: number): string {
  const rounded = speed >= 4 ? Number(speed.toFixed(1)) : Number(speed.toFixed(2));
  return `${rounded.toString().replace(/\.0+$/, '')}x`;
}

function triggerHaptic(_ms = 8) {
  // Visual spring/layout feedback used instead of Android VIBRATE permission
}

function resolveInterpolatedZoom(seg: TimelineSegment | undefined, timelineTime: number): number {
  const kfs = seg?.zoom_keyframes;
  if (!seg || !kfs || kfs.length === 0) return 1.0;
  if (kfs.length === 1) return kfs[0].scale ?? 1.0;
  const first = kfs[0];
  const last = kfs[kfs.length - 1];
  const span = Math.max(0.25, (seg.timeline_end_sec ?? 0) - (seg.timeline_start_sec ?? 0));
  const localT = Math.max(0, Math.min(span, timelineTime - (seg.timeline_start_sec ?? 0)));
  const t0 = first.at_sec ?? 0;
  const t1 = (last.at_sec ?? 0) > t0 ? last.at_sec : span;
  const frac = Math.max(0, Math.min(1, (localT - t0) / Math.max(0.1, t1 - t0)));
  return Number((first.scale + (last.scale - first.scale) * frac).toFixed(3));
}

function DraggableStickerOverlay({
  st,
  stageWidth,
  stageHeight,
  selected,
  primaryColor,
  gifLoopVal,
  styles,
  onSelect,
  onCommitPosition,
  onSnapGuide,
  onDelete,
}: {
  st: StickerOverlay;
  stageWidth: number;
  stageHeight: number;
  selected: boolean;
  primaryColor: string;
  gifLoopVal: Animated.Value;
  styles: ReturnType<typeof createStyles>;
  onSelect: (st: StickerOverlay) => void;
  onCommitPosition: (stickerId: string, xPct: number, yPct: number) => void;
  onSnapGuide?: (guides: { x: boolean; y: boolean }) => void;
  onDelete: (stickerId: string) => void;
}): React.JSX.Element {
  const [boxWidth, setBoxWidth] = useState(0);
  const dragXY = useRef(new Animated.ValueXY()).current;
  const latestRef = useRef({ st, stageWidth, stageHeight, onSelect, onCommitPosition, onSnapGuide });
  latestRef.current = { st, stageWidth, stageHeight, onSelect, onCommitPosition, onSnapGuide };

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 2 || Math.abs(g.dy) > 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        latestRef.current.onSelect(latestRef.current.st);
      },
      onPanResponderMove: (_, g) => {
        dragXY.setValue({ x: g.dx, y: g.dy });
        const cur = latestRef.current;
        const w = Math.max(120, cur.stageWidth);
        const h = Math.max(180, cur.stageHeight);
        const rawX = cur.st.x_pct + (g.dx / w) * 100;
        const rawY = cur.st.y_pct + (g.dy / h) * 100;
        cur.onSnapGuide?.({ x: Math.abs(rawX - 50) <= 4, y: Math.abs(rawY - 50) <= 4 });
      },
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
        cur.onSnapGuide?.({ x: false, y: false });
        dragXY.setValue({ x: 0, y: 0 });
        if (Math.abs(g.dx) < 3 && Math.abs(g.dy) < 3) return;
        const w = Math.max(120, cur.stageWidth);
        const h = Math.max(180, cur.stageHeight);
        let nextX = Math.max(10, Math.min(90, cur.st.x_pct + (g.dx / w) * 100));
        let nextY = Math.max(8, Math.min(84, cur.st.y_pct + (g.dy / h) * 100));
        if (Math.abs(nextX - 50) <= 4) {
          nextX = 50;
          triggerHaptic(8);
        }
        if (Math.abs(nextY - 50) <= 4) {
          nextY = 50;
          triggerHaptic(8);
        }
        cur.onCommitPosition(cur.st.sticker_id, Number(nextX.toFixed(1)), Number(nextY.toFixed(1)));
      },
      onPanResponderTerminate: () => {
        latestRef.current.onSnapGuide?.({ x: false, y: false });
        dragXY.setValue({ x: 0, y: 0 });
      },
    }),
  ).current;

  const safeScale = Number.isFinite(st.scale) && st.scale > 0 ? st.scale : 1;
  const safeXPct = Number.isFinite(st.x_pct) ? st.x_pct : 50;
  const safeYPct = Number.isFinite(st.y_pct) ? st.y_pct : 25;
  const computedLeft =
    boxWidth > 0 && stageWidth > 0
      ? Math.max(8, Math.min(stageWidth - boxWidth - 8, (stageWidth * safeXPct) / 100 - boxWidth / 2))
      : undefined;
  const bg = st.bg_hex || '#0f172a';
  const accent = st.accent_hex || '#38bdf8';
  const isComic = st.variant === 'comic';
  const subVar = st.sub_variant || '';
  const isNeon = st.variant === 'neon' || subVar === 'festive';
  const isGlass = subVar === 'glass' || subVar === 'ig_time';
  const isEditorial = subVar === 'editorial' || subVar === 'polaroid';
  const isStudio = subVar === 'studio';
  const isIgLocation = subVar === 'ig_location';
  const isIgMusic = subVar === 'ig_music';
  const isIgMention = subVar === 'ig_mention';
  const isIgPoll = subVar === 'ig_poll';
  const isPolaroid = subVar === 'polaroid';
  const gifVecStyle = subVar.startsWith('gif:')
    ? subVar.slice(4)
    : STICKER_PACK.find(p => p.badgeText === st.label || p.id === subVar)?.gifStyle;
  const gifPulseScale = gifLoopVal.interpolate({
    inputRange: [0, 1],
    outputRange: [1 * safeScale, (st.animation === 'pulse' || st.animation === 'bounce' ? 1.14 : 1.05) * safeScale],
  });
  const gifFloatY = gifLoopVal.interpolate({
    inputRange: [0, 1],
    outputRange: [0, st.animation === 'float' || st.animation === 'bounce' ? -6 : 0],
  });
  const gifSwingDeg = gifLoopVal.interpolate({
    inputRange: [0, 1],
    outputRange: st.animation === 'swing' ? ['-5deg', '5deg'] : ['0deg', '0deg'],
  });
  const isAnimatedSticker = st.variant === 'gif' || st.variant === 'sound';
  const gifFlashOpacity =
    isAnimatedSticker && st.animation === 'flash'
      ? gifLoopVal.interpolate({ inputRange: [0, 0.5, 1], outputRange: [st.opacity ?? 1, 0.5, st.opacity ?? 1] })
      : (st.opacity ?? 1);

  return (
    <Animated.View
      testID={`stage-stk-${st.sticker_id}`}
      {...pan.panHandlers}
      onLayout={e => setBoxWidth(e.nativeEvent.layout.width)}
      style={[
        styles.stickerDragWrap,
        {
          top: `${safeYPct}%`,
          opacity: gifFlashOpacity,
          ...(computedLeft !== undefined ? { left: computedLeft } : {}),
          transform: [
            ...dragXY.getTranslateTransform(),
            { scaleX: st.flip_h ? -1 : 1 },
            ...(isAnimatedSticker
              ? [{ scale: gifPulseScale }, { translateY: gifFloatY }, { rotate: gifSwingDeg }]
              : [{ scale: safeScale }, ...(isComic ? [{ rotate: '-4deg' }] : [])]),
          ],
        },
        selected && { borderWidth: 1.5, borderColor: primaryColor, borderRadius: RADII.md, padding: 2 },
      ]}
    >
      {st.image_uri ? (
        <View
          style={{
            borderRadius:
              st.photo_shape === 'circle' || st.photo_shape === 'pill'
                ? 999
                : st.photo_shape === 'polaroid'
                  ? 8
                  : 12,
            borderWidth: st.border_width ?? (st.border_hex ? 3 : 0),
            borderColor: st.border_hex || 'transparent',
            backgroundColor: st.photo_shape === 'polaroid' ? '#f8fafc' : 'transparent',
            padding: st.photo_shape === 'polaroid' ? 5 : 0,
            paddingBottom: st.photo_shape === 'polaroid' ? 9 : 0,
            overflow: 'hidden',
            alignItems: 'center',
          }}
        >
          <Image
            source={{ uri: st.image_uri }}
            style={{
              width: st.photo_shape === 'pill' ? 92 : 68,
              height: st.photo_shape === 'pill' ? 58 : 68,
              borderRadius:
                st.photo_shape === 'circle' || st.photo_shape === 'pill'
                  ? 999
                  : st.photo_shape === 'polaroid'
                    ? 4
                    : 10,
            }}
            resizeMode="cover"
          />
          {st.photo_shape === 'polaroid' && (
            <Text numberOfLines={1} style={{ color: '#18181b', fontSize: 8.5, fontWeight: '900', marginTop: 4, maxWidth: 64 }}>
              {st.label}
            </Text>
          )}
        </View>
      ) : st.svg_url ? (
        <View
          style={{
            padding: 4,
            borderRadius: RADII.md,
            backgroundColor: 'rgba(15, 23, 42, 0.35)',
          }}
        >
          <SafeSvgUri
            uri={st.svg_url}
            width={40}
            height={40}
            fallbackColor={accent}
            fallbackSize={26}
          />
        </View>
      ) : st.variant === 'emoji' ? (
        <Text style={styles.emojiStageText}>{st.emoji || st.label}</Text>
      ) : st.variant === 'gif' || st.variant === 'sound' ? (
        <View
          style={[
            styles.gifStageCardInline,
            {
              backgroundColor: bg,
              borderColor: accent,
              shadowColor: accent,
              shadowOpacity: 0.45,
              shadowRadius: 8,
            },
          ]}
        >
          <GifVectorArtwork gifStyle={gifVecStyle} accent={accent} size={18} />
          <Text style={[styles.gifStageText, { color: accent }]}>{st.label}</Text>
          {st.sfx_label && (
            <Text style={{ fontSize: 10, color: accent, fontWeight: '900' }}>🔊</Text>
          )}
        </View>
      ) : isIgMusic ? (
        <View style={styles.igMusicStageCard}>
          <View style={[styles.igMusicCover, { backgroundColor: `${accent}30`, borderColor: accent }]}>
            <Text style={[styles.igMusicNote, { color: accent }]}>♫</Text>
          </View>
          <View>
            <Text style={styles.igMusicTitle}>{st.label}</Text>
            <Text style={[styles.igMusicSub, { color: accent }]}>IG REELS AUDIO</Text>
          </View>
        </View>
      ) : isIgLocation || isIgMention ? (
        <View
          style={[
            styles.igPillStageCard,
            {
              backgroundColor: bg,
              borderColor: accent,
            },
          ]}
        >
          <Text style={[styles.igPillStageText, { color: accent }]}>{st.label}</Text>
        </View>
      ) : isIgPoll ? (
        <View style={[styles.igPollStageCard, { backgroundColor: bg, borderColor: accent }]}>
          <Text style={[styles.igPollStageTitle, { color: '#ffffff' }]}>{st.label}</Text>
          <View style={styles.igPollTrack}>
            <View style={[styles.igPollFill, { backgroundColor: accent }]} />
          </View>
        </View>
      ) : isPolaroid ? (
        <View style={styles.polaroidStageCard}>
          <View style={styles.polaroidStageInner}>
            <Text style={styles.polaroidStageEmoji}>{st.emoji || '📷'}</Text>
          </View>
          <Text style={styles.polaroidStageCaption}>{st.label}</Text>
        </View>
      ) : (
        <View
          style={[
            styles.stickerStageBadgeInline,
            {
              backgroundColor: isGlass ? 'rgba(15, 23, 42, 0.62)' : bg,
              borderColor: isGlass ? 'rgba(255,255,255,0.42)' : accent,
              borderRadius: isComic || isStudio ? 6 : isEditorial ? 8 : 999,
              borderWidth: isNeon || isComic ? 2 : 1.25,
              ...(isNeon ? { shadowColor: accent, shadowOpacity: 0.65, shadowRadius: 8 } : {}),
            },
          ]}
        >
          <Text
            style={[
              styles.stickerStageText,
              {
                color: accent,
                letterSpacing: isEditorial || isStudio ? 1.0 : 0.4,
              },
            ]}
          >
            {st.label}
          </Text>
        </View>
      )}
      {selected && (
        <Pressable
          testID={`stage-delete-stk-${st.sticker_id}`}
          accessibilityLabel={`Delete sticker ${st.label}`}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={() => onDelete(st.sticker_id)}
          style={styles.stageDeleteDot}
        >
          <Text style={styles.stageDeleteDotText}>✕</Text>
        </Pressable>
      )}
    </Animated.View>
  );
}

function DraggableTextOverlay({
  ov,
  currentTime,
  stageWidth,
  stageHeight,
  selected,
  primaryColor,
  pillStyle,
  onSelect,
  onCommitPosition,
  onSnapGuide,
  onDelete,
}: {
  ov: TextOverlayItem;
  currentTime: number;
  stageWidth: number;
  stageHeight: number;
  selected: boolean;
  primaryColor: string;
  pillStyle: StyleProp<ViewStyle>;
  onSelect: (ov: TextOverlayItem) => void;
  onCommitPosition: (overlayId: string, xPct: number, yPct: number) => void;
  onSnapGuide?: (guides: { x: boolean; y: boolean }) => void;
  onDelete?: (overlayId: string) => void;
}): React.JSX.Element {
  const [pillWidth, setPillWidth] = useState(0);
  const [textBoxSize, setTextBoxSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const dragXY = useRef(new Animated.ValueXY()).current;
  const latestRef = useRef({ ov, stageWidth, stageHeight, onSelect, onCommitPosition, onSnapGuide });
  latestRef.current = { ov, stageWidth, stageHeight, onSelect, onCommitPosition, onSnapGuide };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 2 || Math.abs(g.dy) > 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        dragXY.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: (_, g) => {
        dragXY.setValue({ x: g.dx, y: g.dy });
        const cur = latestRef.current;
        const sw = Math.max(120, cur.stageWidth);
        const sh = Math.max(160, cur.stageHeight);
        const rawX = cur.ov.x_pct + (g.dx / sw) * 100;
        const rawY = cur.ov.y_pct + (g.dy / sh) * 100;
        cur.onSnapGuide?.({ x: Math.abs(rawX - 50) <= 4, y: Math.abs(rawY - 50) <= 4 });
      },
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
        cur.onSnapGuide?.({ x: false, y: false });
        dragXY.setValue({ x: 0, y: 0 });
        if (Math.abs(g.dx) < 5 && Math.abs(g.dy) < 5) {
          cur.onSelect(cur.ov);
          return;
        }
        const sw = Math.max(120, cur.stageWidth);
        const sh = Math.max(160, cur.stageHeight);
        let nextX = Math.max(12, Math.min(88, cur.ov.x_pct + (g.dx / sw) * 100));
        let nextY = Math.max(6, Math.min(84, cur.ov.y_pct + (g.dy / sh) * 100));
        if (Math.abs(nextX - 50) <= 4) {
          nextX = 50;
          triggerHaptic(8);
        }
        if (Math.abs(nextY - 50) <= 4) {
          nextY = 50;
          triggerHaptic(8);
        }
        cur.onCommitPosition(cur.ov.overlay_id, Number(nextX.toFixed(1)), Number(nextY.toFixed(1)));
      },
      onPanResponderTerminate: () => {
        latestRef.current.onSnapGuide?.({ x: false, y: false });
        dragXY.setValue({ x: 0, y: 0 });
      },
    }),
  ).current;

  const bgStyle = ov.bg_style || ov.style || 'pill_dark';
  const fontStyle = ov.font_style || 'bold_sans';
  const hexWithAlpha = (hex: string, alpha: number): string => {
    const clean = hex.replace('#', '');
    if (clean.length !== 6) return hex;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return hex;
    return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(2)})`;
  };
  const baseBgColor =
    bgStyle === 'none'
      ? 'transparent'
      : bgStyle === 'outline_stroke'
        ? 'rgba(2,6,23,0.28)'
        : bgStyle === 'glass'
          ? 'rgba(255,255,255,0.18)'
          : bgStyle === 'aurora_glass'
            ? 'rgba(49, 46, 129, 0.72)'
            : bgStyle === 'cyber_frame'
              ? 'rgba(8, 22, 42, 0.88)'
              : bgStyle === 'brutalist_box'
                ? '#f8fafc'
                : bgStyle === 'pastel_pill'
                  ? '#e0e7ff'
                  : bgStyle === 'sunset_glow'
                    ? 'rgba(67, 20, 7, 0.86)'
                    : bgStyle === 'highlight_pop'
                      ? '#facc15'
                      : bgStyle === 'block_3d'
                        ? '#7c3aed'
                        : bgStyle === 'solid_neon'
                          ? ov.color_hex
                          : bgStyle === 'neon_glow'
                            ? 'rgba(15,23,42,0.72)'
                            : bgStyle === 'comic_pop'
                              ? '#facc15'
                              : bgStyle === 'gold_luxury'
                                ? 'rgba(24,18,8,0.90)'
                                : 'rgba(2,6,23,0.82)';
  const bgColor =
    bgStyle === 'none'
      ? 'transparent'
      : ov.label_color
        ? hexWithAlpha(ov.label_color, ov.label_opacity ?? 0.88)
        : ov.label_opacity !== undefined && baseBgColor.startsWith('#')
          ? hexWithAlpha(baseBgColor, ov.label_opacity)
          : baseBgColor;
  const txtColor =
    !ov.label_color &&
    (bgStyle === 'solid_neon' ||
      bgStyle === 'comic_pop' ||
      bgStyle === 'highlight_pop' ||
      bgStyle === 'brutalist_box')
      ? '#090d16'
      : !ov.label_color && bgStyle === 'pastel_pill'
        ? '#1e293b'
        : !ov.label_color && bgStyle === 'gold_luxury'
          ? '#fde68a'
          : ov.color_hex;
  const strokeTint = ov.stroke_color || ov.color_hex;
  const strokeWidth = ov.stroke_width ?? 0;
  const outerStrokeTint = ov.outer_stroke_color || '#ffffff';
  const outerStrokeWidth = ov.outer_stroke_width ?? 0;
  const extrudeDepth = ov.extrude_depth ?? 0;
  const extrudeColor = ov.extrude_color || '#dc2626';
  const glitchOffset = ov.glitch_offset ?? 0;
  const glowIntensity = ov.glow_intensity ?? 0;
  const glowColor = ov.glow_color || ov.color_hex;
  const borderCol = selected
    ? primaryColor
    : ov.label_border_width && ov.label_border_width > 0 && ov.label_border_color
      ? ov.label_border_color
      : bgStyle === 'none'
        ? 'transparent'
        : bgStyle === 'outline_stroke' || bgStyle === 'cyber_frame'
          ? strokeTint
          : bgStyle === 'aurora_glass'
            ? '#818cf8'
            : bgStyle === 'pastel_pill'
              ? '#a5b4fc'
              : bgStyle === 'sunset_glow'
                ? '#fb923c'
                : bgStyle === 'glass'
                  ? 'rgba(255,255,255,0.48)'
                  : bgStyle === 'comic_pop' || bgStyle === 'block_3d' || bgStyle === 'brutalist_box'
                    ? '#020617'
                    : bgStyle === 'gold_luxury'
                      ? '#f59e0b'
                      : ov.color_hex;
  const computedLeft =
    pillWidth > 0 && stageWidth > 0
      ? Math.max(10, Math.min(stageWidth - pillWidth - 10, (stageWidth * ov.x_pct) / 100 - pillWidth / 2))
      : undefined;

  const ovAnim = ov.animation || 'none';
  const ovAnimOut = ov.animation_out || 'none';
  const ovAnimLoop = ov.animation_loop || 'none';
  const animDur = Math.max(0.2, ov.animation_duration_sec ?? 0.5);
  const inP = Math.max(0, Math.min(1, (currentTime - ov.start_sec) / animDur));
  const outP = Math.max(0, Math.min(1, (ov.end_sec - currentTime) / animDur));
  const loopAngle = (currentTime - ov.start_sec) * Math.PI * 2;

  let motionAlpha = 1;
  let motionTX = 0;
  let motionTY = 0;
  let motionScale = 1;
  let motionRotOffset = 0;

  if (ovAnim === 'fade' || ovAnim === 'blur_in') {
    motionAlpha *= inP;
    motionScale *= 0.94 + 0.06 * inP;
  } else if (ovAnim === 'pop' || ovAnim === 'elastic_zoom') {
    motionAlpha *= Math.min(1, inP * 2);
    motionScale *= 0.4 + 0.6 * inP;
  } else if (ovAnim === 'slide_up') {
    motionAlpha *= inP;
    motionTY += (1 - inP) * 24;
  } else if (ovAnim === 'slide_down' || ovAnim === 'kinetic_drop') {
    motionAlpha *= inP;
    motionTY -= (1 - inP) * 24;
  } else if (ovAnim === 'slide_left') {
    motionAlpha *= inP;
    motionTX += (1 - inP) * 32;
  } else if (ovAnim === 'slide_right') {
    motionAlpha *= inP;
    motionTX -= (1 - inP) * 32;
  } else if (ovAnim === 'roll_in') {
    motionRotOffset -= (1 - inP) * 16;
    motionTX -= (1 - inP) * 26;
    motionScale *= 0.75 + 0.25 * inP;
  } else if (ovAnim === 'bounce') {
    motionScale *= 1 + Math.sin(inP * Math.PI) * 0.12;
  }

  if (ovAnimOut !== 'none' && outP < 1) {
    if (ovAnimOut === 'fade_out' || ovAnimOut === 'dissolve_out') {
      motionAlpha *= outP;
    } else if (ovAnimOut === 'pop_out' || ovAnimOut === 'zoom_out') {
      motionAlpha *= outP;
      motionScale *= 0.3 + 0.7 * outP;
    } else if (ovAnimOut === 'slide_down_out') {
      motionAlpha *= outP;
      motionTY += (1 - outP) * 24;
    } else if (ovAnimOut === 'slide_up_out') {
      motionAlpha *= outP;
      motionTY -= (1 - outP) * 24;
    } else if (ovAnimOut === 'wipe_out') {
      motionAlpha *= outP;
      motionTX += (1 - outP) * 36;
    } else if (ovAnimOut === 'flip_out') {
      motionAlpha *= outP;
      motionRotOffset += (1 - outP) * 16;
    }
  }

  if (ovAnimLoop === 'pulse' || ovAnimLoop === 'heartbeat') {
    motionScale *= 1 + 0.07 * Math.sin(loopAngle);
  } else if (ovAnimLoop === 'wave_float' || ovAnimLoop === 'bounce_loop') {
    motionTY += Math.sin(loopAngle) * 5;
  } else if (ovAnimLoop === 'tilt_swing') {
    motionRotOffset += Math.sin(loopAngle) * 5;
  } else if (ovAnimLoop === 'vibrate' || ovAnimLoop === 'glitch_flicker') {
    motionTX += Math.sin(loopAngle * 4) * 2;
  } else if (ovAnimLoop === 'neon_flash' || ovAnimLoop === 'shimmer') {
    motionAlpha *= 0.65 + 0.35 * Math.abs(Math.cos(loopAngle * 0.8));
  }

  const ovAlpha = (ov.opacity ?? 1.0) * motionAlpha;
  const ovTrack = ov.letter_spacing ?? 0;
  const ovAlign = ov.align ?? 'center';
  const ovRotDeg = (ov.rotation_deg ?? (bgStyle === 'comic_pop' ? -2 : 0)) + motionRotOffset;
  const ovRadius = ov.pill_radius ?? (bgStyle === 'comic_pop' || bgStyle === 'block_3d' || bgStyle === 'highlight_pop' ? 6 : bgStyle === 'gold_luxury' ? 4 : undefined);
  const showShadow = ov.shadow ?? true;
  const shadowColor = ov.shadow_color
    ? hexWithAlpha(ov.shadow_color, ov.shadow_opacity ?? 0.85)
    : 'rgba(2,6,23,0.92)';
  const shadowRadius = ov.shadow_blur ?? 4;
  const shadowOffset = {
    width: ov.shadow_offset_x ?? 1,
    height: ov.shadow_offset_y ?? 1,
  };
  const rawDisplayText =
    ovAnim === 'typewriter'
      ? inP > 0.02 && inP < 1
        ? `${ov.text.slice(0, Math.max(1, Math.round(ov.text.length * inP)))} ▏`
        : `${ov.text} ▏`
      : ov.text;
  const displayText =
    ov.text_case === 'uppercase'
      ? rawDisplayText.toUpperCase()
      : ov.text_case === 'lowercase'
        ? rawDisplayText.toLowerCase()
        : rawDisplayText;
  const resolvedFontSize = ov.font_size ?? 15;
  const resolvedLineHeight = ov.line_height_mult
    ? Math.round(resolvedFontSize * ov.line_height_mult)
    : undefined;
  const resolvedLetterSpacing =
    ovTrack !== 0
      ? ovTrack
      : ovAnim === 'tracking'
        ? 2.2
        : fontStyle === 'editorial_clean' || fontStyle === 'airy_light'
          ? 1.1
          : fontStyle === 'neon_tech'
            ? 1.5
            : bgStyle === 'gold_luxury'
              ? 1.1
              : 0;
  const resolvedTextStyle = {
    color: txtColor,
    fontSize: resolvedFontSize,
    lineHeight: resolvedLineHeight,
    textAlign: ovAlign,
    fontWeight: (
      fontStyle === 'airy_light'
        ? '400'
        : fontStyle === 'serif_classic' || fontStyle === 'editorial_clean' || fontStyle === 'vintage_serif'
          ? '700'
          : fontStyle === 'rounded_soft'
            ? '600'
            : '900'
    ) as '400' | '600' | '700' | '900',
    fontStyle: (fontStyle === 'handwritten' ? 'italic' : 'normal') as 'italic' | 'normal',
    fontFamily:
      fontStyle === 'mono_code' || fontStyle === 'typewriter_mono'
        ? 'monospace'
        : fontStyle === 'serif_classic' || fontStyle === 'vintage_serif'
          ? 'serif'
          : undefined,
    textTransform: (ov.text_case && ov.text_case !== 'none'
      ? ov.text_case
      : fontStyle === 'condensed_impact' || fontStyle === 'condensed_tall'
        ? 'uppercase'
        : 'none') as 'none' | 'uppercase' | 'lowercase',
    letterSpacing: resolvedLetterSpacing,
  };
  const buildStrokeOffsets = (w: number) =>
    w > 0
      ? w <= 2
        ? [
            [-w, 0],
            [w, 0],
            [0, -w],
            [0, w],
          ]
        : [
            [-w, 0],
            [w, 0],
            [0, -w],
            [0, w],
            [-w * 0.72, -w * 0.72],
            [w * 0.72, -w * 0.72],
            [-w * 0.72, w * 0.72],
            [w * 0.72, w * 0.72],
          ]
      : [];
  const strokeOffsets = buildStrokeOffsets(strokeWidth);
  const outerStrokeOffsets = buildStrokeOffsets(outerStrokeWidth);
  const extrudeSteps = extrudeDepth > 0 ? Array.from({ length: Math.min(6, Math.round(extrudeDepth)) }, (_, i) => Math.min(6, Math.round(extrudeDepth)) - i) : [];
  const gradAngle = ov.gradient_angle ?? 0;
  const gradCoords =
    gradAngle === 45
      ? { x1: '0', y1: '1', x2: '1', y2: '0' }
      : gradAngle === 90
        ? { x1: '0', y1: '0', x2: '0', y2: '1' }
        : gradAngle === 135
          ? { x1: '0', y1: '0', x2: '1', y2: '1' }
          : { x1: '0', y1: '0', x2: '1', y2: '0' };
  const hasGradient = Boolean(ov.gradient_colors && ov.gradient_colors.length === 2);
  return (
    <Animated.View
      testID={`stage-ovl-${ov.overlay_id}`}
      {...panResponder.panHandlers}
      onLayout={e => setPillWidth(e.nativeEvent.layout.width)}
      style={[
        pillStyle,
        {
          top: `${ov.y_pct}%`,
          opacity: ovAlpha,
          ...(computedLeft !== undefined ? { left: computedLeft, alignSelf: 'auto' as const } : { alignSelf: 'center' as const }),
          backgroundColor: bgColor,
          borderColor: borderCol,
          borderWidth: selected
            ? 1.8
            : ov.label_border_width && ov.label_border_width > 0
              ? ov.label_border_width
              : bgStyle === 'none'
                ? 0
                : bgStyle === 'comic_pop' || bgStyle === 'outline_stroke' || bgStyle === 'block_3d'
                  ? 2
                  : 1,
          ...(ovRadius !== undefined ? { borderRadius: ovRadius } : {}),
          ...(ov.label_padding_x !== undefined ? { paddingHorizontal: ov.label_padding_x } : {}),
          ...(ov.label_padding_y !== undefined ? { paddingVertical: ov.label_padding_y } : {}),
          ...(bgStyle === 'neon_glow'
            ? { shadowColor: ov.color_hex, shadowOpacity: 0.9, shadowRadius: 10, elevation: 6 }
            : bgStyle === 'comic_pop' || bgStyle === 'block_3d'
              ? { shadowColor: bgStyle === 'block_3d' ? '#090d16' : '#020617', shadowOpacity: 0.9, shadowRadius: 0, shadowOffset: { width: 3, height: 3 } }
              : {}),
          transform: [
            { translateX: dragXY.x },
            { translateY: dragXY.y },
            { translateX: motionTX },
            { translateY: motionTY },
            ...(ovRotDeg !== 0 ? [{ rotate: `${ovRotDeg}deg` }] : []),
            { scale: motionScale },
          ],
        },
      ]}
    >
      <View
        style={{ position: 'relative', alignItems: ovAlign === 'left' ? 'flex-start' : ovAlign === 'right' ? 'flex-end' : 'center' }}
        onLayout={e => {
          const { width, height } = e.nativeEvent.layout;
          if (Math.abs(width - textBoxSize.w) > 1 || Math.abs(height - textBoxSize.h) > 1) {
            setTextBoxSize({ w: width, h: height });
          }
        }}
      >
        {extrudeSteps.map(step => (
          <Text
            key={`extrude_${step}`}
            pointerEvents="none"
            style={[
              resolvedTextStyle,
              {
                position: 'absolute',
                color: extrudeColor,
                transform: [{ translateX: step * 1.1 }, { translateY: step * 1.1 }],
              },
            ]}
          >
            {displayText}
          </Text>
        ))}
        {glitchOffset > 0 && (
          <>
            <Text
              pointerEvents="none"
              style={[
                resolvedTextStyle,
                {
                  position: 'absolute',
                  color: '#22d3ee',
                  opacity: 0.85,
                  transform: [{ translateX: -glitchOffset }, { translateY: -glitchOffset * 0.35 }],
                },
              ]}
            >
              {displayText}
            </Text>
            <Text
              pointerEvents="none"
              style={[
                resolvedTextStyle,
                {
                  position: 'absolute',
                  color: '#f43f5e',
                  opacity: 0.85,
                  transform: [{ translateX: glitchOffset }, { translateY: glitchOffset * 0.35 }],
                },
              ]}
            >
              {displayText}
            </Text>
          </>
        )}
        {outerStrokeOffsets.map(([dx, dy], idx) => (
          <Text
            key={`outer_stroke_${idx}`}
            pointerEvents="none"
            style={[
              resolvedTextStyle,
              {
                position: 'absolute',
                color: outerStrokeTint,
                transform: [{ translateX: dx }, { translateY: dy }],
              },
            ]}
          >
            {displayText}
          </Text>
        ))}
        {strokeOffsets.map(([dx, dy], idx) => (
          <Text
            key={`stroke_${idx}`}
            pointerEvents="none"
            style={[
              resolvedTextStyle,
              {
                position: 'absolute',
                color: strokeTint,
                transform: [{ translateX: dx }, { translateY: dy }],
              },
            ]}
          >
            {displayText}
          </Text>
        ))}
        <Text
          style={[
            resolvedTextStyle,
            hasGradient && textBoxSize.w > 0 ? { opacity: 0 } : undefined,
            glowIntensity > 0
              ? { textShadowColor: glowColor, textShadowRadius: glowIntensity, textShadowOffset: { width: 0, height: 0 } }
              : bgStyle === 'neon_glow' || ovAnim === 'neon_flash'
                ? { textShadowColor: ov.color_hex, textShadowRadius: 10, textShadowOffset: { width: 0, height: 0 } }
                : ovAnim === 'glitch_flicker'
                  ? { textShadowColor: '#22d3ee', textShadowRadius: 2, textShadowOffset: { width: 2, height: -1 } }
                  : showShadow
                    ? { textShadowColor: shadowColor, textShadowRadius: shadowRadius, textShadowOffset: shadowOffset }
                    : bgStyle === 'outline_stroke'
                      ? { textShadowColor: strokeTint, textShadowRadius: 3, textShadowOffset: { width: 0, height: 0 } }
                      : undefined,
          ]}
        >
          {displayText}
        </Text>
        {hasGradient && textBoxSize.w > 0 && textBoxSize.h > 0 && ov.gradient_colors && (
          <Svg
            pointerEvents="none"
            width={Math.ceil(textBoxSize.w)}
            height={Math.ceil(textBoxSize.h)}
            style={StyleSheet.absoluteFill}
          >
            <Defs>
              <LinearGradient
                id={`ov_grad_${ov.overlay_id}`}
                x1={gradCoords.x1}
                y1={gradCoords.y1}
                x2={gradCoords.x2}
                y2={gradCoords.y2}
              >
                <Stop offset="0" stopColor={ov.gradient_colors[0]} />
                <Stop offset="1" stopColor={ov.gradient_colors[1]} />
              </LinearGradient>
            </Defs>
            {displayText.split('\n').map((line, lineIdx, arr) => {
              const step = textBoxSize.h / Math.max(1, arr.length);
              const yPos = step * lineIdx + step * 0.78;
              const xPos =
                ovAlign === 'left' ? 0 : ovAlign === 'right' ? textBoxSize.w : textBoxSize.w / 2;
              const anchor = ovAlign === 'left' ? 'start' : ovAlign === 'right' ? 'end' : 'middle';
              return (
                <SvgText
                  key={`gline_${lineIdx}`}
                  x={xPos}
                  y={yPos}
                  textAnchor={anchor}
                  fontSize={resolvedFontSize}
                  fontWeight={resolvedTextStyle.fontWeight}
                  fontStyle={resolvedTextStyle.fontStyle}
                  letterSpacing={resolvedLetterSpacing}
                  fill={`url(#ov_grad_${ov.overlay_id})`}
                >
                  {line}
                </SvgText>
              );
            })}
          </Svg>
        )}
      </View>
      {selected && onDelete && (
        <Pressable
          testID={`stage-delete-ovl-${ov.overlay_id}`}
          accessibilityLabel={`Delete ${ov.text}`}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={() => onDelete(ov.overlay_id)}
          style={{
            position: 'absolute',
            top: -7,
            right: -7,
            width: 18,
            height: 18,
            borderRadius: 9,
            backgroundColor: '#ef4444',
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1,
            borderColor: '#ffffff',
          }}
        >
          <Text style={{ color: '#ffffff', fontSize: 10, fontWeight: '900', lineHeight: 12 }}>✕</Text>
        </Pressable>
      )}
    </Animated.View>
  );
}

function MaskShapeThumb({ shape, color }: { shape: string; color: string }) {
  const inner = buildShapeSvgPath(32, 32, shape, 0.88, 50, 50);
  return (
    <Svg width={28} height={28} viewBox="0 0 32 32" fill="none">
      {shape === 'none' ? (
        <Rect x="4" y="4" width="24" height="24" rx="4" stroke={color} strokeWidth="2" strokeDasharray="3 2" />
      ) : (
        <>
          <Rect x="2" y="2" width="28" height="28" rx="4" fill="rgba(148,163,184,0.16)" />
          <Path d={inner} fill={color} fillOpacity={0.28} stroke={color} strokeWidth="2" />
        </>
      )}
    </Svg>
  );
}

function buildShapeSvgPath(
  width: number,
  height: number,
  shape: string,
  scale: number,
  xPct = 50,
  yPct = 50,
): string {
  const w = Math.max(16, width);
  const h = Math.max(16, height);
  const s = Math.max(0.2, Math.min(2.0, scale || 1.0));
  const cx = (w * Math.max(15, Math.min(85, xPct))) / 100;
  const cy = (h * Math.max(15, Math.min(85, yPct))) / 100;

  if (shape === 'circle') {
    const r = Math.min(w, h) * 0.44 * s;
    return `M ${cx - r},${cy} A ${r},${r} 0 1,0 ${cx + r},${cy} A ${r},${r} 0 1,0 ${cx - r},${cy} Z`;
  }
  if (shape === 'oval' || shape === 'pill') {
    const rx = w * (shape === 'pill' ? 0.47 : 0.44) * s;
    const ry = h * (shape === 'pill' ? 0.45 : 0.42) * s;
    if (shape === 'pill') {
      const r = Math.min(rx, ry);
      const x0 = cx - rx;
      const y0 = cy - ry;
      const bw = rx * 2;
      const bh = ry * 2;
      return `M ${x0 + r},${y0} H ${x0 + bw - r} A ${r},${r} 0 0,1 ${x0 + bw},${y0 + r} V ${y0 + bh - r} A ${r},${r} 0 0,1 ${x0 + bw - r},${y0 + bh} H ${x0 + r} A ${r},${r} 0 0,1 ${x0},${y0 + bh - r} V ${y0 + r} A ${r},${r} 0 0,1 ${x0 + r},${y0} Z`;
    }
    return `M ${cx - rx},${cy} A ${rx},${ry} 0 1,0 ${cx + rx},${cy} A ${rx},${ry} 0 1,0 ${cx - rx},${cy} Z`;
  }
  if (shape === 'rounded_box' || shape === 'rounded') {
    const rx = w * 0.44 * s;
    const ry = h * 0.44 * s;
    const r = Math.max(6, Math.min(rx, ry) * 0.28);
    const x0 = cx - rx;
    const y0 = cy - ry;
    const bw = rx * 2;
    const bh = ry * 2;
    return `M ${x0 + r},${y0} H ${x0 + bw - r} A ${r},${r} 0 0,1 ${x0 + bw},${y0 + r} V ${y0 + bh - r} A ${r},${r} 0 0,1 ${x0 + bw - r},${y0 + bh} H ${x0 + r} A ${r},${r} 0 0,1 ${x0},${y0 + bh - r} V ${y0 + r} A ${r},${r} 0 0,1 ${x0 + r},${y0} Z`;
  }
  if (shape === 'rect') {
    const rx = w * 0.48 * s;
    const ry = h * 0.48 * s;
    return `M ${cx - rx},${cy - ry} H ${cx + rx} V ${cy + ry} H ${cx - rx} Z`;
  }
  if (shape === 'diamond') {
    const rx = w * 0.46 * s;
    const ry = h * 0.44 * s;
    return `M ${cx},${cy - ry} L ${cx + rx},${cy} L ${cx},${cy + ry} L ${cx - rx},${cy} Z`;
  }
  if (shape === 'star_vignette') {
    const rx = w * 0.42 * s;
    const ry = h * 0.44 * s;
    const topY = cy - ry;
    const botY = cy + ry;
    const archH = Math.min(ry, rx);
    return `M ${cx - rx},${botY} V ${topY + archH} A ${rx},${archH} 0 0,1 ${cx + rx},${topY + archH} V ${botY} Z`;
  }
  if (shape === 'star') {
    const outerR = Math.min(w, h) * 0.46 * s;
    const innerR = outerR * 0.42;
    const pts: string[] = [];
    for (let idx = 0; idx < 10; idx += 1) {
      const ang = -Math.PI / 2 + (idx * Math.PI) / 5;
      const rad = idx % 2 === 0 ? outerR : innerR;
      pts.push(`${idx === 0 ? 'M' : 'L'} ${(cx + Math.cos(ang) * rad).toFixed(1)},${(cy + Math.sin(ang) * rad).toFixed(1)}`);
    }
    return `${pts.join(' ')} Z`;
  }
  if (shape === 'heart') {
    const rad = Math.min(w, h) * 0.026 * s;
    const pts: string[] = [];
    for (let deg = 0; deg < 360; deg += 10) {
      const t = (deg * Math.PI) / 180;
      const hx = 16 * Math.sin(t) ** 3;
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      pts.push(`${deg === 0 ? 'M' : 'L'} ${(cx + hx * rad).toFixed(1)},${(cy + hy * rad).toFixed(1)}`);
    }
    return `${pts.join(' ')} Z`;
  }
  if (shape === 'split_lr') {
    const splitX = Math.max(4, Math.min(w - 4, w * 0.5 * s));
    return `M 0,0 H ${splitX} V ${h} H 0 Z`;
  }
  if (shape === 'split_tb') {
    const splitY = Math.max(4, Math.min(h - 4, h * 0.5 * s));
    return `M 0,0 H ${w} V ${splitY} H 0 Z`;
  }
  if (shape === 'filmstrip') {
    const stripH = Math.max(12, h * 0.56 * s);
    return `M 0,${cy - stripH * 0.5} H ${w} V ${cy + stripH * 0.5} H 0 Z`;
  }
  if (shape === 'hexagon') {
    const r = Math.min(w, h) * 0.45 * s;
    const pts = Array.from({ length: 6 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 3;
      return `${i === 0 ? 'M' : 'L'} ${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
    });
    return `${pts.join(' ')} Z`;
  }
  if (shape === 'triangle') {
    const r = Math.min(w, h) * 0.46 * s;
    const pts = Array.from({ length: 3 }, (_, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
      return `${i === 0 ? 'M' : 'L'} ${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
    });
    return `${pts.join(' ')} Z`;
  }
  if (shape === 'pentagon') {
    const r = Math.min(w, h) * 0.45 * s;
    const pts = Array.from({ length: 5 }, (_, i) => {
      const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
      return `${i === 0 ? 'M' : 'L'} ${(cx + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)}`;
    });
    return `${pts.join(' ')} Z`;
  }
  if (shape === 'cross') {
    const rx = w * 0.42 * s;
    const ry = h * 0.42 * s;
    const arm = Math.min(rx, ry) * 0.38;
    return `M ${cx - arm},${cy - ry} H ${cx + arm} V ${cy - arm} H ${cx + rx} V ${cy + arm} H ${cx + arm} V ${cy + ry} H ${cx - arm} V ${cy + arm} H ${cx - rx} V ${cy - arm} H ${cx - arm} Z`;
  }
  if (shape === 'linear') {
    const cutY = Math.max(10, Math.min(h - 10, cy));
    return `M 0,0 H ${w} V ${cutY} H 0 Z`;
  }
  return `M 0,0 H ${w} V ${h} H 0 Z`;
}

function ColorSpectrumBoard({
  testID,
  selectedHex,
  borderColor,
  huge = false,
  onPickColor,
  onClose,
}: {
  testID?: string;
  selectedHex?: string;
  borderColor: string;
  huge?: boolean;
  onPickColor: (hex: string) => void;
  onClose?: () => void;
}): React.JSX.Element {
  const [cursor, setCursor] = useState<{ xPct: number; yPct: number }>({ xPct: 55, yPct: 45 });
  const [boardSize, setBoardSize] = useState<{ w: number; h: number }>({ w: 280, h: huge ? 196 : 112 });
  const [satLevel, setSatLevel] = useState<number>(92);

  const hslToHex = (h: number, s: number, l: number): string => {
    const sNorm = s / 100;
    const lNorm = l / 100;
    const a = sNorm * Math.min(lNorm, 1 - lNorm);
    const f = (n: number) => {
      const k = (n + h / 30) % 12;
      const color = lNorm - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
      return Math.round(255 * color).toString(16).padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  };

  const pickFromTouch = (locX: number, locY: number) => {
    const bw = Math.max(120, boardSize.w);
    const bh = Math.max(60, boardSize.h);
    const xFrac = Math.max(0, Math.min(1, locX / bw));
    const yFrac = Math.max(0, Math.min(1, locY / bh));
    const hue = Math.round(xFrac * 360);
    const light = huge ? Math.round(94 - yFrac * 80) : Math.round(90 - yFrac * 74);
    const pickedHex = hslToHex(hue, satLevel, light);
    setCursor({ xPct: xFrac * 100, yPct: yFrac * 100 });
    onPickColor(pickedHex);
  };

  const colCount = huge ? 32 : 24;
  const hueCols = Array.from({ length: colCount }, (_, i) => Math.round((i / (colCount - 1)) * 348));
  const lightRows = huge
    ? [94, 86, 78, 70, 62, 54, 46, 38, 30, 22, 14]
    : [88, 76, 64, 52, 40, 28, 18];
  const neutralSwatches = [
    '#ffffff', '#e2e8f0', '#cbd5e1', '#94a3b8', '#64748b',
    '#475569', '#334155', '#1e293b', '#0f172a', '#000000',
  ];
  const displayHex = (selectedHex && selectedHex !== 'transparent' ? selectedHex : '#38bdf8').toUpperCase();

  return (
    <View style={{ gap: huge ? 8 : 0 }}>
      {huge && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View
              style={{
                width: 22,
                height: 22,
                borderRadius: 11,
                backgroundColor: displayHex,
                borderWidth: 1.5,
                borderColor: '#ffffff',
              }}
            />
            <Text style={{ color: '#e2e8f0', fontSize: 11, fontWeight: '800', letterSpacing: 0.4 }}>
              {displayHex}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            {(
              [
                { label: 'Vivid', sat: 94 },
                { label: 'Soft', sat: 64 },
                { label: 'Muted', sat: 34 },
              ] as const
            ).map(opt => {
              const activeSat = satLevel === opt.sat;
              return (
                <Pressable
                  key={opt.label}
                  testID={testID ? `${testID}-sat-${opt.label.toLowerCase()}` : undefined}
                  onPress={() => setSatLevel(opt.sat)}
                  style={{
                    paddingHorizontal: 8,
                    paddingVertical: 3,
                    borderRadius: 999,
                    backgroundColor: activeSat ? '#0891b2' : 'rgba(30,41,59,0.9)',
                    borderWidth: 1,
                    borderColor: activeSat ? '#22d3ee' : borderColor,
                  }}
                >
                  <Text style={{ color: activeSat ? '#ffffff' : '#cbd5e1', fontSize: 10, fontWeight: '700' }}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
            {onClose && (
              <Pressable
                testID={testID ? `${testID}-close` : undefined}
                onPress={onClose}
                style={{
                  paddingHorizontal: 8,
                  paddingVertical: 3,
                  borderRadius: 999,
                  backgroundColor: 'rgba(51,65,85,0.8)',
                  borderWidth: 1,
                  borderColor,
                }}
              >
                <Text style={{ color: '#f8fafc', fontSize: 10, fontWeight: '800' }}>Done</Text>
              </Pressable>
            )}
          </View>
        </View>
      )}
      <View
        testID={testID}
        onLayout={e => {
          const { width, height } = e.nativeEvent.layout;
          if (width > 40 && height > 30) {
            setBoardSize({ w: width, h: height });
          }
        }}
        onStartShouldSetResponder={() => true}
        onMoveShouldSetResponder={() => true}
        onResponderTerminationRequest={() => false}
        onResponderGrant={e => pickFromTouch(e.nativeEvent.locationX, e.nativeEvent.locationY)}
        onResponderMove={e => pickFromTouch(e.nativeEvent.locationX, e.nativeEvent.locationY)}
        style={{
          height: huge ? 196 : 112,
          borderRadius: RADII.md,
          overflow: 'hidden',
          borderWidth: 1.5,
          borderColor,
        }}
      >
        <View pointerEvents="none" style={{ flex: 1, flexDirection: 'column' }}>
          {lightRows.map(l => (
            <View key={`mr_${l}`} style={{ flex: 1, flexDirection: 'row' }}>
              {hueCols.map(h => (
                <View
                  key={`mc_${l}_${h}`}
                  style={{ flex: 1, backgroundColor: hslToHex(h, satLevel, l) }}
                />
              ))}
            </View>
          ))}
        </View>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: `${cursor.xPct}%`,
            top: `${cursor.yPct}%`,
            width: 20,
            height: 20,
            marginLeft: -10,
            marginTop: -10,
            borderRadius: 10,
            borderWidth: 2.5,
            borderColor: '#ffffff',
            backgroundColor: selectedHex && selectedHex !== 'transparent' ? selectedHex : '#38bdf8',
          }}
        />
      </View>
      {huge && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
          {neutralSwatches.map(hex => {
            const active = selectedHex?.toLowerCase() === hex;
            return (
              <Pressable
                key={`neutral_${hex}`}
                testID={testID ? `${testID}-neutral-${hex.replace('#', '')}` : undefined}
                onPress={() => onPickColor(hex)}
                style={{
                  flex: 1,
                  height: 22,
                  borderRadius: 6,
                  backgroundColor: hex,
                  borderWidth: active ? 2 : 1,
                  borderColor: active ? '#22d3ee' : borderColor,
                }}
              />
            );
          })}
        </View>
      )}
    </View>
  );
}

const CROP_RATIO_OPTIONS: ReadonlyArray<{
  id: string;
  label: string;
  w: number;
  h: number;
  dashed: boolean;
}> = [
  { id: 'original', label: 'Original', w: 18, h: 22, dashed: false },
  { id: 'free', label: 'Free', w: 20, h: 16, dashed: true },
  { id: '1:1', label: '1:1', w: 18, h: 18, dashed: false },
  { id: '4:5', label: '4:5', w: 16, h: 20, dashed: false },
  { id: '9:16', label: '9:16', w: 13, h: 22, dashed: false },
  { id: '16:9', label: '16:9', w: 24, h: 14, dashed: false },
  { id: '3:4', label: '3:4', w: 15, h: 20, dashed: false },
  { id: '4:3', label: '4:3', w: 20, h: 15, dashed: false },
  { id: '2:3', label: '2:3', w: 14, h: 21, dashed: false },
  { id: '3:2', label: '3:2', w: 21, h: 14, dashed: false },
  { id: '5:4', label: '5:4', w: 20, h: 16, dashed: false },
  { id: '21:9', label: '21:9', w: 26, h: 11, dashed: false },
  { id: '2:1', label: '2:1', w: 24, h: 12, dashed: false },
  { id: '1.85:1', label: '1.85:1', w: 23, h: 13, dashed: false },
];

const CROP_RATIO_ASPECT_MAP: Record<string, number | null> = {
  original: null,
  free: null,
  '1:1': 1,
  '4:5': 4 / 5,
  '9:16': 9 / 16,
  '16:9': 16 / 9,
  '3:4': 3 / 4,
  '4:3': 4 / 3,
  '2:3': 2 / 3,
  '3:2': 3 / 2,
  '5:4': 5 / 4,
  '21:9': 21 / 9,
  '2:1': 2,
  '1.85:1': 1.85,
};

const MASK_BORDER_SWATCHES = [
  '#ffffff', '#f8fafc', '#e2e8f0', '#94a3b8', '#475569', '#18181b', '#000000',
  '#fecdd3', '#fda4af', '#f43f5e', '#ef4444', '#dc2626', '#991b1b',
  '#fbcfe8', '#ec4899', '#d946ef', '#a855f7', '#8b5cf6', '#6366f1',
  '#bfdbfe', '#60a5fa', '#3b82f6', '#2563eb', '#0ea5e9', '#38bdf8',
  '#06b6d4', '#14b8a6', '#10b981', '#22c55e', '#84cc16', '#eab308',
  '#fbbf24', '#f59e0b', '#f97316', '#ea580c', '#9a3412', '#78350f',
];

function CropRatioStrip({
  selectedRatio,
  onSelectRatio,
  testIDPrefix,
  theme,
  styles,
}: {
  selectedRatio: string;
  onSelectRatio: (ratioId: string) => void;
  testIDPrefix: string;
  theme: ThemePalette;
  styles: ReturnType<typeof createStyles>;
}): React.JSX.Element {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
      {CROP_RATIO_OPTIONS.map(cr => {
        const active = selectedRatio === cr.id;
        return (
          <Pressable
            key={`${testIDPrefix}_${cr.id}`}
            testID={`${testIDPrefix}-${cr.id}`}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            onPress={() => onSelectRatio(cr.id)}
            style={[styles.canvasVisualTile, active && styles.canvasVisualTileActive]}
          >
            <View
              style={[
                styles.canvasRatioWireframe,
                {
                  width: cr.w,
                  height: cr.h,
                  borderColor: active ? theme.primary : theme.textMuted,
                  borderStyle: cr.dashed ? 'dashed' : 'solid',
                },
              ]}
            />
            <Text style={[styles.canvasRatioText, active && styles.miniPillTextActive]}>{cr.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

function MaskControlsPanel({
  maskShape,
  maskBorderHex,
  maskScale,
  showCustomColor,
  onToggleCustomColor,
  onSelectShape,
  onSelectColor,
  onChangeScale,
  shapeTestIDPrefix,
  controlTestIDPrefix,
  hugeColorBoard = false,
  theme,
  styles,
}: {
  maskShape: string;
  maskBorderHex?: string;
  maskScale: number;
  showCustomColor: boolean;
  onToggleCustomColor: () => void;
  onSelectShape: (shapeId: string, label: string) => void;
  onSelectColor: (hex: string) => void;
  onChangeScale: (nextScale: number) => void;
  shapeTestIDPrefix: string;
  controlTestIDPrefix: string;
  hugeColorBoard?: boolean;
  theme: ThemePalette;
  styles: ReturnType<typeof createStyles>;
}): React.JSX.Element {
  return (
    <>
      <ScrollView
        horizontal
        removeClippedSubviews={Platform.OS === 'android'}
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.thumbStrip}
      >
        {CLIP_MASK_OPTIONS.map(mk => {
          const active = maskShape === mk.id;
          return (
            <Pressable
              key={`${shapeTestIDPrefix}_${mk.id}`}
              testID={`${shapeTestIDPrefix}-${mk.id}`}
              onPress={() => onSelectShape(mk.id, mk.label)}
              style={[styles.maskTile, active && styles.maskTileActive]}
            >
              <View style={styles.maskTileBox}>
                <MaskShapeThumb shape={mk.id} color={active ? theme.primary : theme.textSecondary} />
              </View>
            </Pressable>
          );
        })}
      </ScrollView>
      {maskShape !== 'none' && (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
            <Pressable
              key={`${controlTestIDPrefix}_custom`}
              testID={`${controlTestIDPrefix}-custom-color-btn`}
              accessibilityRole="button"
              accessibilityLabel="Custom mask border color"
              onPress={onToggleCustomColor}
              style={[styles.canvasCircleWrap, showCustomColor && styles.canvasCircleWrapActive]}
            >
              <View
                style={[
                  styles.canvasCircleSwatch,
                  {
                    backgroundColor: maskBorderHex || '#1e293b',
                    borderStyle: 'dashed',
                    borderColor: theme.primary,
                  },
                ]}
              >
                <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '900' }}>+</Text>
              </View>
            </Pressable>
            {MASK_BORDER_SWATCHES.map(hex => {
              const active = (maskBorderHex || theme.primary) === hex;
              return (
                <Pressable
                  key={`${controlTestIDPrefix}_col_${hex}`}
                  testID={`${controlTestIDPrefix}-border-color-${hex.replace('#', '')}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() => onSelectColor(hex)}
                  style={[styles.canvasCircleWrap, active && styles.canvasCircleWrapActive]}
                >
                  <View style={[styles.canvasCircleSwatch, { backgroundColor: hex }]} />
                </Pressable>
              );
            })}
          </ScrollView>
          {showCustomColor && (
            <ColorSpectrumBoard
              testID={`${controlTestIDPrefix}-shade-board`}
              huge={hugeColorBoard}
              selectedHex={maskBorderHex}
              borderColor={theme.border}
              onPickColor={onSelectColor}
              onClose={hugeColorBoard ? onToggleCustomColor : undefined}
            />
          )}
          <StudioProgressSlider
            sliderTestID={`${controlTestIDPrefix}-scale-slider`}
            decTestID={`${controlTestIDPrefix}-scale-dec`}
            incTestID={`${controlTestIDPrefix}-scale-inc`}
            label="Size"
            valueText={`${Math.round(maskScale * 100)}%`}
            fraction={(maskScale - 0.2) / 0.8}
            defaultFraction={1.0}
            styles={styles}
            onChangeFraction={f =>
              onChangeScale(Number(Math.max(0.2, Math.min(1.0, 0.2 + f * 0.8)).toFixed(2)))
            }
            onDec={() =>
              onChangeScale(Number(Math.max(0.2, maskScale - 0.15).toFixed(2)))
            }
            onInc={() =>
              onChangeScale(Number(Math.min(1.0, maskScale + 0.15).toFixed(2)))
            }
          />
        </>
      )}
    </>
  );
}

function StageMaskOverlay({
  shape,
  scale,
  invert,
  feather,
  xPct,
  yPct,
  rotationDeg = 0,
  stageWidth,
  stageHeight,
  matteColor,
  matteGradient,
  matteOpacity = 0.94,
  primaryColor,
  borderColor,
  isEditing,
  onCommitPosition,
  onCommitScale,
  onTapStage,
}: {
  shape: string;
  scale: number;
  invert: boolean;
  feather: number;
  xPct: number;
  yPct: number;
  rotationDeg?: number;
  stageWidth: number;
  stageHeight: number;
  matteColor: string;
  matteGradient?: [string, string] | null;
  matteOpacity?: number;
  primaryColor: string;
  borderColor?: string;
  isEditing: boolean;
  onCommitPosition: (nx: number, ny: number) => void;
  onCommitScale?: (nextScale: number) => void;
  onTapStage?: () => void;
}): React.JSX.Element {
  const [livePos, setLivePos] = useState<{ x: number; y: number } | null>(null);
  const [liveScale, setLiveScale] = useState<number | null>(null);
  const latestRef = useRef({
    xPct,
    yPct,
    scale,
    stageWidth,
    stageHeight,
    onCommitPosition,
    onCommitScale,
    onTapStage,
  });
  latestRef.current = {
    xPct,
    yPct,
    scale,
    stageWidth,
    stageHeight,
    onCommitPosition,
    onCommitScale,
    onTapStage,
  };

  const isEditingRef = useRef(isEditing);
  isEditingRef.current = isEditing;

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => isEditingRef.current,
      onStartShouldSetPanResponderCapture: () => isEditingRef.current,
      onMoveShouldSetPanResponder: (_, g) => isEditingRef.current && (Math.abs(g.dx) > 3 || Math.abs(g.dy) > 3),
      onMoveShouldSetPanResponderCapture: (_, g) => isEditingRef.current && (Math.abs(g.dx) > 3 || Math.abs(g.dy) > 3),
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        const cur = latestRef.current;
        const w = Math.max(80, cur.stageWidth);
        const h = Math.max(120, cur.stageHeight);
        const nx = Math.max(15, Math.min(85, cur.xPct + (g.dx / w) * 100));
        const ny = Math.max(15, Math.min(85, cur.yPct + (g.dy / h) * 100));
        setLivePos({ x: Number(nx.toFixed(1)), y: Number(ny.toFixed(1)) });
      },
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
        setLivePos(null);
        if (Math.abs(g.dx) < 8 && Math.abs(g.dy) < 8) {
          cur.onTapStage?.();
          return;
        }
        const w = Math.max(80, cur.stageWidth);
        const h = Math.max(120, cur.stageHeight);
        const nx = Number(Math.max(15, Math.min(85, cur.xPct + (g.dx / w) * 100)).toFixed(1));
        const ny = Number(Math.max(15, Math.min(85, cur.yPct + (g.dy / h) * 100)).toFixed(1));
        cur.onCommitPosition(nx, ny);
      },
      onPanResponderTerminate: () => setLivePos(null),
    }),
  ).current;

  const resizePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => isEditingRef.current,
      onMoveShouldSetPanResponder: () => isEditingRef.current,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        const cur = latestRef.current;
        const nextS = Number(Math.max(0.2, Math.min(1.0, cur.scale + (g.dx + g.dy) / 140)).toFixed(2));
        setLiveScale(nextS);
      },
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
        setLiveScale(null);
        const nextS = Number(Math.max(0.2, Math.min(1.0, cur.scale + (g.dx + g.dy) / 140)).toFixed(2));
        cur.onCommitScale?.(nextS);
      },
      onPanResponderTerminate: () => setLiveScale(null),
    }),
  ).current;

  const w = Math.max(120, Math.round(stageWidth || 160));
  const h = Math.max(160, Math.round(stageHeight || 280));
  const curX = livePos ? livePos.x : xPct;
  const curY = livePos ? livePos.y : yPct;
  const curScale = liveScale ?? scale;
  const rotDeg = rotationDeg || 0;
  const cxPx = (w * curX) / 100;
  const cyPx = (h * curY) / 100;
  const outerPath = `M 0,0 H ${w} V ${h} H 0 Z`;
  const fixedMaskScale = 0.62;
  const frameOuterScale = Number((fixedMaskScale + Math.max(0.06, curScale * 0.62)).toFixed(3));
  const innerPath = buildShapeSvgPath(w, h, shape, fixedMaskScale, curX, curY);
  const frameOuterPath = buildShapeSvgPath(w, h, shape, frameOuterScale, curX, curY);
  const mattePath = invert ? innerPath : `${outerPath} ${frameOuterPath}`;
  const photoFrameBandPath = `${frameOuterPath} ${innerPath}`;
  const featherStroke = Math.max(
    shape === 'linear' ? 12 : 0,
    Math.min(24, feather || 0),
  );
  const handleLeft = Math.max(10, Math.min(w - 28, Math.round(cxPx + Math.min(w, h) * 0.24 * frameOuterScale)));
  const handleTop = Math.max(10, Math.min(h - 28, Math.round(cyPx + Math.min(w, h) * 0.24 * frameOuterScale)));

  return (
    <View
      testID={`stage-mask-${shape}`}
      pointerEvents={isEditing ? 'auto' : 'none'}
      style={[StyleSheet.absoluteFill, { zIndex: isEditing ? 24 : 14 }]}
    >
      <View
        {...(isEditing ? pan.panHandlers : {})}
        style={[
          StyleSheet.absoluteFill,
          rotDeg !== 0 ? { transform: [{ rotate: `${rotDeg}deg` }] } : undefined,
        ]}
      >
        <Svg width="100%" height="100%" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
          <Path
            d={mattePath}
            fill={matteGradient && matteGradient.length >= 2 ? matteGradient[0] : (matteColor || '#07090D')}
            fillOpacity={matteOpacity}
            fillRule="evenodd"
          />
          {borderColor ? (
            <Path
              d={photoFrameBandPath}
              fill={borderColor}
              fillOpacity={1}
              fillRule="evenodd"
            />
          ) : null}
          {!borderColor && featherStroke > 0.5 && (
            <>
              <Path
                d={innerPath}
                fill="none"
                stroke="#07090D"
                strokeOpacity={0.35}
                strokeWidth={featherStroke * 2.1}
              />
              <Path
                d={innerPath}
                fill="none"
                stroke="#07090D"
                strokeOpacity={0.55}
                strokeWidth={featherStroke * 1.1}
              />
            </>
          )}
          <Path
            d={innerPath}
            fill="none"
            stroke={borderColor ? 'rgba(255,255,255,0.45)' : (isEditing ? primaryColor : 'rgba(255,255,255,0.28)')}
            strokeWidth={isEditing ? 1.5 : 1}
          />
          <Path
            d={frameOuterPath}
            fill="none"
            stroke={borderColor || (isEditing ? primaryColor : 'rgba(255,255,255,0.22)')}
            strokeWidth={isEditing ? 2 : 1.2}
            strokeDasharray={isEditing ? '5 3' : undefined}
          />
        </Svg>
      </View>
      {isEditing && onCommitScale && (
        <View
          testID="stage-mask-resize-handle"
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          {...resizePan.panHandlers}
          style={{
            position: 'absolute',
            left: handleLeft,
            top: handleTop,
            width: 22,
            height: 22,
            borderRadius: 11,
            backgroundColor: primaryColor,
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 1.5,
            borderColor: '#ffffff',
            zIndex: 25,
          }}
        >
          <Text style={{ color: '#020617', fontSize: 10, fontWeight: '900', lineHeight: 12 }}>⤡</Text>
        </View>
      )}
    </View>
  );
}

function DraggablePipOverlay({
  pip,
  thumbUri,
  stageWidth,
  stageHeight,
  selected,
  primaryColor,
  onSelect,
  onCommitPosition,
  onCommitScale,
  onSnapGuide,
  onDelete,
}: {
  pip: PipOverlayItem;
  thumbUri: string;
  stageWidth: number;
  stageHeight: number;
  selected: boolean;
  primaryColor: string;
  onSelect: (pip: PipOverlayItem) => void;
  onCommitPosition: (id: string, nextX: number, nextY: number) => void;
  onCommitScale: (id: string, nextScale: number) => void;
  onSnapGuide?: (guides: { x: boolean; y: boolean }) => void;
  onDelete: (id: string) => void;
}): React.JSX.Element {
  const dragXY = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const [liveScale, setLiveScale] = useState<number | null>(null);
  const startRef = useRef({ xPct: pip.x_pct, yPct: pip.y_pct, scale: pip.scale || 1, w: stageWidth, h: stageHeight });
  const latestRef = useRef({ pip, onSelect, onCommitPosition, onCommitScale, onSnapGuide });
  latestRef.current = { pip, onSelect, onCommitPosition, onCommitScale, onSnapGuide };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 2 || Math.abs(g.dy) > 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const cur = latestRef.current.pip;
        startRef.current = {
          xPct: cur.x_pct,
          yPct: cur.y_pct,
          scale: cur.scale || 1,
          w: stageWidth,
          h: stageHeight,
        };
        latestRef.current.onSelect(cur);
      },
      onPanResponderMove: (_, g) => {
        dragXY.setValue({ x: g.dx, y: g.dy });
        const w = Math.max(80, startRef.current.w || 200);
        const h = Math.max(120, startRef.current.h || 300);
        const rawX = startRef.current.xPct + (g.dx / w) * 100;
        const rawY = startRef.current.yPct + (g.dy / h) * 100;
        latestRef.current.onSnapGuide?.({ x: Math.abs(rawX - 50) <= 4, y: Math.abs(rawY - 50) <= 4 });
      },
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current.pip;
        latestRef.current.onSnapGuide?.({ x: false, y: false });
        const w = Math.max(80, startRef.current.w || 200);
        const h = Math.max(120, startRef.current.h || 300);
        if (Math.abs(g.dx) > 2 || Math.abs(g.dy) > 2) {
          let nextX = Math.max(10, Math.min(90, startRef.current.xPct + (g.dx / w) * 100));
          let nextY = Math.max(8, Math.min(86, startRef.current.yPct + (g.dy / h) * 100));
          if (Math.abs(nextX - 50) <= 4) {
            nextX = 50;
            triggerHaptic(8);
          }
          if (Math.abs(nextY - 50) <= 4) {
            nextY = 50;
            triggerHaptic(8);
          }
          latestRef.current.onCommitPosition(cur.pip_id, Number(nextX.toFixed(1)), Number(nextY.toFixed(1)));
        }
        dragXY.setValue({ x: 0, y: 0 });
      },
      onPanResponderTerminate: () => {
        latestRef.current.onSnapGuide?.({ x: false, y: false });
        dragXY.setValue({ x: 0, y: 0 });
      },
    }),
  ).current;

  const resizePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const cur = latestRef.current.pip;
        startRef.current = {
          xPct: cur.x_pct,
          yPct: cur.y_pct,
          scale: cur.scale || 1,
          w: stageWidth,
          h: stageHeight,
        };
        latestRef.current.onSelect(cur);
      },
      onPanResponderMove: (_, g) => {
        const base = startRef.current.scale || 1;
        const delta = (g.dx + g.dy) / 110;
        const nextScale = Number(Math.max(0.5, Math.min(2.4, base + delta)).toFixed(2));
        setLiveScale(nextScale);
      },
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current.pip;
        setLiveScale(null);
        const base = startRef.current.scale || 1;
        const delta = (g.dx + g.dy) / 110;
        const nextScale = Number(Math.max(0.5, Math.min(2.4, base + delta)).toFixed(2));
        latestRef.current.onCommitScale(cur.pip_id, nextScale);
      },
      onPanResponderTerminate: () => setLiveScale(null),
    }),
  ).current;

  const effScale = Math.max(0.5, Math.min(2.4, liveScale ?? (pip.scale || 1.0)));
  const baseW = stageWidth > 0 ? Math.max(58, Math.round(stageWidth * 0.28)) : 60;
  const boxW = Math.round(baseW * effScale);
  const activeMask = pip.mask_shape && pip.mask_shape !== 'none' ? pip.mask_shape : null;
  const isVectorMaskShape = Boolean(activeMask) || pip.shape === 'diamond' || pip.shape === 'heart';
  const explicitCropRatio = pip.crop_ratio ? CROP_RATIO_ASPECT_MAP[pip.crop_ratio] ?? undefined : undefined;
  const boxH = explicitCropRatio
    ? Math.max(32, Math.round(boxW / explicitCropRatio))
    : pip.shape === 'circle' || pip.shape === 'diamond' || pip.shape === 'heart'
      ? boxW
      : pip.shape === 'pill'
        ? Math.round(boxW * 0.68)
        : Math.round(boxW * 1.25);
  const maxLeft = Math.max(4, stageWidth - boxW - 4);
  const maxTop = Math.max(4, stageHeight - boxH - 4);
  const leftPx =
    stageWidth > 0
      ? Math.max(4, Math.min(maxLeft, (stageWidth * pip.x_pct) / 100 - boxW / 2))
      : undefined;
  const topPx =
    stageHeight > 0
      ? Math.max(4, Math.min(maxTop, (stageHeight * pip.y_pct) / 100 - boxH / 2))
      : undefined;
  const pipOpacity = Math.max(0.2, Math.min(1, pip.opacity ?? 1));
  const borderColSetting = pip.border_color ?? '#ffffff';
  const rawBw = pip.border_width ?? 2;
  const pipBorderColor = borderColSetting === 'transparent' ? 'transparent' : borderColSetting;
  const pipBorderWidth = pipBorderColor === 'transparent' ? 0 : Math.max(0, Math.min(16, rawBw));
  const pipRotDeg = pip.rotation_deg ?? 0;
  const maskShapeToRender = activeMask ?? (pip.shape === 'diamond' || pip.shape === 'heart' ? pip.shape : null);
  const vectorCutoutPath = maskShapeToRender
    ? buildShapeSvgPath(
        boxW,
        boxH,
        maskShapeToRender,
        activeMask ? Math.max(0.2, Math.min(1.0, pip.mask_scale ?? 1.0)) : 0.96,
        activeMask ? (pip.mask_x_pct ?? 50) : 50,
        activeMask ? (pip.mask_y_pct ?? 50) : 50,
      )
    : '';
  const maskStrokeCol = activeMask
    ? pip.mask_border_hex || (pipBorderColor === 'transparent' ? '#ffffff' : pipBorderColor)
    : pipBorderColor;
  const pipFilterTint = pip.filter_id
    ? COLOR_FILTERS.find(f => f.id === pip.filter_id)?.tint
    : undefined;
  const pipCropZoom = Math.max(1, Math.min(3, pip.crop_zoom ?? 1));
  const pipFocalOffsetX = ((0.5 - (pip.crop_focal_x ?? 0.5)) * boxW * (pipCropZoom - 1)) * 0.5;
  const pipFocalOffsetY = ((0.5 - (pip.crop_focal_y ?? 0.5)) * boxH * (pipCropZoom - 1)) * 0.5;

  return (
    <Animated.View
      testID={`stage-pip-${pip.pip_id}`}
      {...panResponder.panHandlers}
      style={{
        position: 'absolute',
        ...(topPx !== undefined ? { top: topPx } : { top: `${pip.y_pct}%` }),
        ...(leftPx !== undefined ? { left: leftPx } : { right: 12 }),
        width: boxW,
        height: boxH,
        zIndex: selected ? 26 : 22,
        opacity: pipOpacity,
        borderRadius:
          isVectorMaskShape
            ? 4
            : pip.shape === 'circle' || pip.shape === 'pill'
              ? boxW / 2
              : pip.shape === 'rounded'
                ? 10
                : 3,
        borderWidth: isVectorMaskShape ? 0 : pipBorderWidth,
        borderColor: pipBorderColor,
        backgroundColor: isVectorMaskShape ? 'transparent' : '#0f172a',
        overflow: 'visible',
        shadowColor: '#000000',
        shadowOpacity: pip.shadow === false ? 0 : 0.45,
        shadowRadius: pip.shadow === false ? 0 : 6,
        elevation: pip.shadow === false ? 0 : 5,
        transform: [{ translateX: dragXY.x }, { translateY: dragXY.y }, { rotate: `${pipRotDeg}deg` }],
      }}
    >
      <View
        style={{
          flex: 1,
          borderRadius:
            isVectorMaskShape
              ? 4
              : pip.shape === 'circle' || pip.shape === 'pill'
                ? boxW / 2
                : pip.shape === 'rounded'
                  ? 8
                  : 2,
          overflow: 'hidden',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#0f172a',
        }}
      >
        {pip.local_uri || thumbUri ? (
          <Image
            fadeDuration={0}
            source={{ uri: pip.local_uri || thumbUri }}
            style={{
              width: '100%',
              height: '100%',
              transform: [
                { translateX: pipFocalOffsetX },
                { translateY: pipFocalOffsetY },
                { scale: pipCropZoom },
                { scaleX: pip.flip_h ? -1 : 1 },
                { scaleY: pip.flip_v ? -1 : 1 },
              ],
            }}
            resizeMode="cover"
          />
        ) : (
          <Text style={{ color: '#e2e8f0', fontSize: 9, fontWeight: '900' }}>{pip.label}</Text>
        )}
        {pipFilterTint ? (
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: pipFilterTint }]} />
        ) : null}
        {Boolean(maskShapeToRender) && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%" viewBox={`0 0 ${boxW} ${boxH}`}>
              <Path
                d={`M 0,0 H ${boxW} V ${boxH} H 0 Z ${vectorCutoutPath}`}
                fill="#07090D"
                fillOpacity={0.94}
                fillRule="evenodd"
              />
              <Path
                d={vectorCutoutPath}
                fill="none"
                stroke={maskStrokeCol === 'transparent' || (!activeMask && pipBorderWidth === 0) ? 'none' : maskStrokeCol}
                strokeWidth={activeMask ? Math.max(2, pipBorderWidth || 2) : (pipBorderColor === 'transparent' ? 0 : pipBorderWidth)}
              />
            </Svg>
          </View>
        )}
        {selected && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              borderRadius:
                isVectorMaskShape
                  ? 4
                  : pip.shape === 'circle' || pip.shape === 'pill'
                    ? boxW / 2
                    : pip.shape === 'rounded'
                      ? 8
                      : 2,
              borderWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: primaryColor,
            }}
          />
        )}
        {selected && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              bottom: 3,
              left: 4,
              backgroundColor: 'rgba(2,6,23,0.78)',
              paddingHorizontal: 4,
              paddingVertical: 1,
              borderRadius: 4,
            }}
          >
            <Text style={{ color: '#22d3ee', fontSize: 7, fontWeight: '900' }}>
              {Math.round(effScale * 100)}%
            </Text>
          </View>
        )}
      </View>
      {selected && (
        <>
          <Pressable
            testID={`stage-delete-pip-${pip.pip_id}`}
            accessibilityLabel={`Remove ${pip.label}`}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            onPress={() => onDelete(pip.pip_id)}
            style={{
              position: 'absolute',
              top: -7,
              right: -7,
              width: 18,
              height: 18,
              borderRadius: 9,
              backgroundColor: '#ef4444',
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1,
              borderColor: '#ffffff',
            }}
          >
            <Text style={{ color: '#ffffff', fontSize: 10, fontWeight: '900', lineHeight: 12 }}>✕</Text>
          </Pressable>
          <View
            testID={`stage-pip-resize-${pip.pip_id}`}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            {...resizePan.panHandlers}
            style={{
              position: 'absolute',
              bottom: -7,
              right: -7,
              width: 18,
              height: 18,
              borderRadius: 9,
              backgroundColor: primaryColor,
              alignItems: 'center',
              justifyContent: 'center',
              borderWidth: 1.5,
              borderColor: '#ffffff',
            }}
          >
            <Text style={{ color: '#020617', fontSize: 9, fontWeight: '900', lineHeight: 11 }}>⤡</Text>
          </View>
        </>
      )}
    </Animated.View>
  );
}

function InteractiveCropFrame({
  focalX,
  focalY,
  zoomScale,
  stageWidth,
  stageHeight,
  cropLabel,
  cropAspectRatio,
  isFixedRatio,
  primaryColor,
  styles,
  onCommitFocal,
  onCommitZoom,
  onTapStage,
}: {
  focalX: number;
  focalY: number;
  zoomScale: number;
  stageWidth: number;
  stageHeight: number;
  cropLabel: string;
  cropAspectRatio?: number | null;
  isFixedRatio?: boolean;
  primaryColor: string;
  styles: ReturnType<typeof createStyles>;
  onCommitFocal: (x: number, y: number) => void;
  onCommitZoom: (scale: number) => void;
  onTapStage?: () => void;
}): React.JSX.Element {
  const [liveFocal, setLiveFocal] = useState<{ x: number; y: number } | null>(null);
  const [liveZoom, setLiveZoom] = useState<number | null>(null);
  const latestRef = useRef({
    focalX,
    focalY,
    zoomScale,
    stageWidth,
    stageHeight,
    onCommitFocal,
    onCommitZoom,
    onTapStage,
  });
  latestRef.current = {
    focalX,
    focalY,
    zoomScale,
    stageWidth,
    stageHeight,
    onCommitFocal,
    onCommitZoom,
    onTapStage,
  };

  const panFrame = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 2 || Math.abs(g.dy) > 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        const cur = latestRef.current;
        const w = Math.max(80, cur.stageWidth);
        const h = Math.max(120, cur.stageHeight);
        const nx = Math.max(0.05, Math.min(0.95, cur.focalX + g.dx / w));
        const ny = Math.max(0.05, Math.min(0.95, cur.focalY + g.dy / h));
        setLiveFocal({ x: Number(nx.toFixed(2)), y: Number(ny.toFixed(2)) });
      },
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
        setLiveFocal(null);
        if (Math.abs(g.dx) < 8 && Math.abs(g.dy) < 8) {
          cur.onTapStage?.();
          return;
        }
        const w = Math.max(80, cur.stageWidth);
        const h = Math.max(120, cur.stageHeight);
        const nx = Number(Math.max(0.05, Math.min(0.95, cur.focalX + g.dx / w)).toFixed(2));
        const ny = Number(Math.max(0.05, Math.min(0.95, cur.focalY + g.dy / h)).toFixed(2));
        cur.onCommitFocal(nx, ny);
      },
      onPanResponderTerminate: () => setLiveFocal(null),
    }),
  ).current;

  const makeCornerPan = (sx: 1 | -1, sy: 1 | -1) =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        const cur = latestRef.current;
        const deltaScale = (sx * g.dx + sy * g.dy) / 110;
        const nextScale = Number(Math.max(1.0, Math.min(3.0, cur.zoomScale + deltaScale)).toFixed(2));
        setLiveZoom(nextScale);
      },
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
        setLiveZoom(null);
        const deltaScale = (sx * g.dx + sy * g.dy) / 110;
        const nextScale = Number(Math.max(1.0, Math.min(3.0, cur.zoomScale + deltaScale)).toFixed(2));
        cur.onCommitZoom(nextScale);
      },
      onPanResponderTerminate: () => setLiveZoom(null),
    });

  const tlCornerPan = useRef(makeCornerPan(1, 1)).current;
  const trCornerPan = useRef(makeCornerPan(-1, 1)).current;
  const blCornerPan = useRef(makeCornerPan(1, -1)).current;
  const brCornerPan = useRef(makeCornerPan(-1, -1)).current;

  const fx = liveFocal ? liveFocal.x : focalX;
  const fy = liveFocal ? liveFocal.y : focalY;
  const z = liveZoom !== null ? liveZoom : Math.max(1, zoomScale);
  const sw = Math.max(80, stageWidth);
  const sh = Math.max(120, stageHeight);
  const boxRatio = Math.max(0.28, Math.min(0.98, 1 / z));
  let boxW = Math.round(sw * boxRatio);
  let boxH = Math.round(sh * boxRatio);
  if (cropAspectRatio && cropAspectRatio > 0) {
    const maxW = sw * 0.92 * boxRatio;
    const maxH = sh * 0.92 * boxRatio;
    if (maxW / maxH > cropAspectRatio) {
      boxH = Math.round(maxH);
      boxW = Math.round(maxH * cropAspectRatio);
    } else {
      boxW = Math.round(maxW);
      boxH = Math.round(maxW / cropAspectRatio);
    }
  }
  const maxLeft = Math.max(3, sw - boxW - 3);
  const maxTop = Math.max(3, sh - boxH - 3);
  const boxLeft = Math.max(3, Math.min(maxLeft, Math.round(fx * sw - boxW / 2)));
  const boxTop = Math.max(3, Math.min(maxTop, Math.round(fy * sh - boxH / 2)));

  return (
    <View
      testID="crop-reticle-overlay"
      {...panFrame.panHandlers}
      style={[
        styles.cropReticleInteractive,
        {
          left: boxLeft,
          top: boxTop,
          width: boxW,
          height: boxH,
          borderColor: primaryColor,
        },
      ]}
    >
      <View pointerEvents="none" style={styles.cropGridH1} />
      <View pointerEvents="none" style={styles.cropGridH2} />
      <View pointerEvents="none" style={styles.cropGridV1} />
      <View pointerEvents="none" style={styles.cropGridV2} />
      <View
        {...tlCornerPan.panHandlers}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={[styles.cropCornerTouch, styles.cropCornerTL]}
      />
      <View
        {...trCornerPan.panHandlers}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={[styles.cropCornerTouch, styles.cropCornerTR]}
      />
      <View
        {...blCornerPan.panHandlers}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={[styles.cropCornerTouch, styles.cropCornerBL]}
      />
      <View
        testID="crop-corner-handle"
        {...brCornerPan.panHandlers}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        style={[styles.cropCornerTouch, styles.cropCornerInteractiveBR]}
      />
      <View pointerEvents="none" style={styles.cropReticleTag}>
        <Text style={styles.cropReticleText}>
          {cropLabel}{isFixedRatio ? ' · Drag' : ` · ${z.toFixed(2).replace(/\.00$/, '')}x`}
        </Text>
      </View>
    </View>
  );
}

const DraggableResizableSpanBar = React.memo(function DraggableResizableSpanBar({
  startSec,
  endSec,
  totalDuration,
  trackWidth,
  minSpanSec = 0.4,
  active,
  variant,
  accentColor,
  label,
  waveform,
  theme,
  testID,
  leftHandleTestID,
  rightHandleTestID,
  onSelect,
  onCommitTiming,
  onVerticalDragCommit,
  onDragActiveChange,
}: {
  startSec: number;
  endSec: number;
  totalDuration: number;
  trackWidth: number;
  minSpanSec?: number;
  active: boolean;
  variant: 'text' | 'sticker' | 'music' | 'pip' | 'sfx';
  accentColor?: string;
  label: string;
  waveform?: number[];
  theme: ThemePalette;
  testID?: string;
  leftHandleTestID?: string;
  rightHandleTestID?: string;
  onSelect: () => void;
  onCommitTiming: (nextStartSec: number, nextEndSec: number) => void;
  onVerticalDragCommit?: (deltaRow: number) => void;
  onDragActiveChange?: (dragging: boolean) => void;
}): React.JSX.Element {
  const [previewRange, setPreviewRange] = useState<{ start: number; end: number } | null>(null);
  const [previewDy, setPreviewDy] = useState(0);
  const latestRef = useRef({
    startSec,
    endSec,
    totalDuration,
    trackWidth,
    minSpanSec,
    variant,
    onSelect,
    onCommitTiming,
    onVerticalDragCommit,
    onDragActiveChange,
  });
  latestRef.current = {
    startSec,
    endSec,
    totalDuration,
    trackWidth,
    minSpanSec,
    variant,
    onSelect,
    onCommitTiming,
    onVerticalDragCommit,
    onDragActiveChange,
  };

  const calcSecPerPx = (cur: typeof latestRef.current) =>
    Math.max(0.5, cur.totalDuration) / Math.max(120, cur.trackWidth);

  const computeMovedRange = (cur: typeof latestRef.current, dx: number) => {
    const span = Math.max(cur.minSpanSec, cur.endSec - cur.startSec);
    const deltaSec = dx * calcSecPerPx(cur);
    if (cur.variant === 'music' && span >= cur.totalDuration - 0.12 && Math.abs(deltaSec) > 0.04) {
      if (deltaSec > 0) {
        const nextStart = Number(Math.min(Math.max(0, cur.totalDuration - 0.8), deltaSec).toFixed(2));
        return { start: nextStart, end: Number(cur.totalDuration.toFixed(2)) };
      }
      const nextEnd = Number(Math.max(Math.min(cur.totalDuration, 0.8), cur.totalDuration + deltaSec).toFixed(2));
      return { start: 0, end: nextEnd };
    }
    const maxStart = Math.max(0, cur.totalDuration - span);
    const nextStart = Number(Math.max(0, Math.min(maxStart, cur.startSec + deltaSec)).toFixed(2));
    return { start: nextStart, end: Number((nextStart + span).toFixed(2)) };
  };

  const movePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 2 || Math.abs(g.dy) > 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        latestRef.current.onDragActiveChange?.(true);
      },
      onPanResponderMove: (_, g) => {
        const cur = latestRef.current;
        if (cur.onVerticalDragCommit && Math.abs(g.dy) > Math.abs(g.dx) && Math.abs(g.dy) > 6) {
          setPreviewRange(null);
          setPreviewDy(Math.max(-28, Math.min(28, g.dy)));
          return;
        }
        setPreviewDy(0);
        setPreviewRange(computeMovedRange(cur, g.dx));
      },
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
        cur.onDragActiveChange?.(false);
        setPreviewRange(null);
        setPreviewDy(0);
        if (Math.abs(g.dx) < 5 && Math.abs(g.dy) < 5) {
          cur.onSelect();
          return;
        }
        if (cur.onVerticalDragCommit && Math.abs(g.dy) > Math.abs(g.dx) && Math.abs(g.dy) >= 10) {
          const steps =
            g.dy < 0
              ? -Math.max(1, Math.round(Math.abs(g.dy) / 22))
              : Math.max(1, Math.round(Math.abs(g.dy) / 22));
          cur.onVerticalDragCommit(steps);
          return;
        }
        const moved = computeMovedRange(cur, g.dx);
        cur.onCommitTiming(moved.start, moved.end);
      },
      onPanResponderTerminate: () => {
        latestRef.current.onDragActiveChange?.(false);
        setPreviewRange(null);
        setPreviewDy(0);
      },
    }),
  ).current;

  const leftPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        latestRef.current.onDragActiveChange?.(true);
      },
      onPanResponderMove: (_, g) => {
        const cur = latestRef.current;
        const deltaSec = g.dx * calcSecPerPx(cur);
        const maxStart = Math.max(0, cur.endSec - cur.minSpanSec);
        const nextStart = Number(Math.max(0, Math.min(maxStart, cur.startSec + deltaSec)).toFixed(2));
        setPreviewRange({ start: nextStart, end: cur.endSec });
      },
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
        cur.onDragActiveChange?.(false);
        setPreviewRange(null);
        if (Math.abs(g.dx) < 3) {
          cur.onSelect();
          return;
        }
        const deltaSec = g.dx * calcSecPerPx(cur);
        const maxStart = Math.max(0, cur.endSec - cur.minSpanSec);
        const nextStart = Number(Math.max(0, Math.min(maxStart, cur.startSec + deltaSec)).toFixed(2));
        cur.onCommitTiming(nextStart, cur.endSec);
      },
      onPanResponderTerminate: () => {
        latestRef.current.onDragActiveChange?.(false);
        setPreviewRange(null);
      },
    }),
  ).current;

  const rightPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        latestRef.current.onDragActiveChange?.(true);
      },
      onPanResponderMove: (_, g) => {
        const cur = latestRef.current;
        const deltaSec = g.dx * calcSecPerPx(cur);
        const minEnd = Math.min(cur.totalDuration, cur.startSec + cur.minSpanSec);
        const nextEnd = Number(Math.max(minEnd, Math.min(cur.totalDuration, cur.endSec + deltaSec)).toFixed(2));
        setPreviewRange({ start: cur.startSec, end: nextEnd });
      },
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
        cur.onDragActiveChange?.(false);
        setPreviewRange(null);
        if (Math.abs(g.dx) < 3) {
          cur.onSelect();
          return;
        }
        const deltaSec = g.dx * calcSecPerPx(cur);
        const minEnd = Math.min(cur.totalDuration, cur.startSec + cur.minSpanSec);
        const nextEnd = Number(Math.max(minEnd, Math.min(cur.totalDuration, cur.endSec + deltaSec)).toFixed(2));
        cur.onCommitTiming(cur.startSec, nextEnd);
      },
      onPanResponderTerminate: () => {
        latestRef.current.onDragActiveChange?.(false);
        setPreviewRange(null);
      },
    }),
  ).current;

  const shownStart = previewRange ? previewRange.start : startSec;
  const shownEnd = previewRange ? previewRange.end : endSec;
  const safeTotal = Math.max(0.5, totalDuration);
  const rawWidthPx = Math.max(46, ((shownEnd - shownStart) / safeTotal) * trackWidth);
  const widthPx = Math.min(trackWidth, rawWidthPx);
  const maxLeftPx = Math.max(0, trackWidth - widthPx);
  const leftPx = Math.max(0, Math.min(maxLeftPx, (shownStart / safeTotal) * trackWidth));

  const borderCol =
    variant === 'music'
      ? accentColor || theme.accent
      : variant === 'pip'
        ? '#22d3ee'
        : variant === 'sticker'
          ? accentColor || theme.primary
          : theme.primary;
  const bgCol =
    variant === 'music'
      ? theme.accentSoft
      : variant === 'pip'
        ? 'rgba(34,211,238,0.16)'
        : variant === 'sticker'
          ? theme.surfaceSubtle
          : active
            ? theme.primary
            : theme.primarySoft;
  const handleBg = active || previewRange !== null ? borderCol : theme.surfaceElevated;
  const textCol = (variant === 'text' || variant === 'pip') && active ? theme.primary : theme.textPrimary;

  return (
    <View
      testID={testID}
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: leftPx,
        width: widthPx,
        backgroundColor: bgCol,
        borderColor: borderCol,
        borderWidth: active || previewRange !== null || previewDy !== 0 ? 1.8 : 1.2,
        borderRadius: 6,
        flexDirection: 'row',
        alignItems: 'center',
        overflow: 'hidden',
        zIndex: previewDy !== 0 || previewRange !== null ? 25 : 1,
        transform: [{ translateY: previewDy }],
      }}
    >
      <View
        testID={leftHandleTestID}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 4 }}
        {...leftPan.panHandlers}
        style={{
          width: 20,
          height: '100%',
          backgroundColor: handleBg,
          alignItems: 'center',
          justifyContent: 'center',
          borderRightWidth: 1,
          borderRightColor: 'rgba(255,255,255,0.22)',
        }}
      >
        <Text style={{ color: '#fff', fontSize: 10, fontWeight: '900' }}>‹</Text>
      </View>

      <View
        {...movePan.panHandlers}
        style={{
          flex: 1,
          height: '100%',
          paddingHorizontal: 5,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
          overflow: 'hidden',
        }}
      >
        {waveform && waveform.length > 0 && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 1.5 }}>
            {waveform.slice(0, 10).map((hVal, idx) => (
              <View
                key={idx}
                style={{
                  width: 2,
                  height: Math.max(4, hVal * 0.5),
                  borderRadius: 1,
                  backgroundColor: borderCol,
                  opacity: 0.9,
                }}
              />
            ))}
          </View>
        )}
        <Text numberOfLines={1} style={{ color: textCol, fontSize: 9.5, fontWeight: '800', flex: 1 }}>
          {previewRange ? `${shownStart.toFixed(1)}s–${shownEnd.toFixed(1)}s` : label}
        </Text>
      </View>

      <View
        testID={rightHandleTestID}
        hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
        {...rightPan.panHandlers}
        style={{
          width: 20,
          height: '100%',
          backgroundColor: handleBg,
          alignItems: 'center',
          justifyContent: 'center',
          borderLeftWidth: 1,
          borderLeftColor: 'rgba(255,255,255,0.22)',
        }}
      >
        <Text style={{ color: '#fff', fontSize: 10, fontWeight: '900' }}>›</Text>
      </View>
    </View>
  );
}, (prev, next) =>
  prev.startSec === next.startSec &&
  prev.endSec === next.endSec &&
  prev.totalDuration === next.totalDuration &&
  prev.trackWidth === next.trackWidth &&
  prev.active === next.active &&
  prev.variant === next.variant &&
  prev.accentColor === next.accentColor &&
  prev.label === next.label &&
  prev.theme === next.theme,
);

const DraggableResizableVideoClip = React.memo(function DraggableResizableVideoClip({
  seg,
  clipIndex,
  thumbs,
  totalDuration,
  trackWidth,
  selected,
  canReorder,
  maxSourceDur,
  theme,
  onSelect,
  onCommitTrim,
  onReorder,
  onSlipSource,
}: {
  seg: TimelineSegment;
  clipIndex: number;
  thumbs: string[];
  totalDuration: number;
  trackWidth: number;
  selected: boolean;
  canReorder: boolean;
  maxSourceDur: number;
  theme: ThemePalette;
  onSelect: () => void;
  onCommitTrim: (segId: string, edge: 'start' | 'end', deltaSourceSec: number) => void;
  onReorder: (segId: string, deltaIdx: number) => void;
  onSlipSource: (segId: string, deltaSourceSec: number, maxDur: number) => void;
}): React.JSX.Element {
  const [liveState, setLiveState] = useState<{
    mode: 'move' | 'left' | 'right';
    deltaPx: number;
  } | null>(null);
  const segDur = Math.max(0.15, seg.timeline_end_sec - seg.timeline_start_sec);
  const leftPx = (seg.timeline_start_sec / Math.max(0.5, totalDuration)) * trackWidth;
  const baseWidthPx = Math.max(54, (segDur / Math.max(0.5, totalDuration)) * trackWidth);

  const latestRef = useRef({
    seg,
    totalDuration,
    trackWidth,
    baseWidthPx,
    canReorder,
    maxSourceDur,
    onSelect,
    onCommitTrim,
    onReorder,
    onSlipSource,
  });
  latestRef.current = {
    seg,
    totalDuration,
    trackWidth,
    baseWidthPx,
    canReorder,
    maxSourceDur,
    onSelect,
    onCommitTrim,
    onReorder,
    onSlipSource,
  };

  const toSourceDelta = (dx: number, cur: typeof latestRef.current) => {
    const timelineDelta = (dx / Math.max(120, cur.trackWidth)) * Math.max(0.5, cur.totalDuration);
    return timelineDelta * Math.max(cur.seg.speed || 1, 0.25);
  };

  const leftPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => setLiveState({ mode: 'left', deltaPx: g.dx }),
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
        setLiveState(null);
        if (Math.abs(g.dx) < 3) {
          cur.onSelect();
          return;
        }
        cur.onCommitTrim(cur.seg.segment_id, 'start', toSourceDelta(g.dx, cur));
      },
      onPanResponderTerminate: () => setLiveState(null),
    }),
  ).current;

  const rightPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => setLiveState({ mode: 'right', deltaPx: g.dx }),
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
        setLiveState(null);
        if (Math.abs(g.dx) < 3) {
          cur.onSelect();
          return;
        }
        cur.onCommitTrim(cur.seg.segment_id, 'end', toSourceDelta(g.dx, cur));
      },
      onPanResponderTerminate: () => setLiveState(null),
    }),
  ).current;

  let drawLeft = leftPx;
  let drawWidth = baseWidthPx;
  if (liveState?.mode === 'move') {
    drawLeft = Math.max(-12, Math.min(trackWidth - 36, leftPx + liveState.deltaPx));
  } else if (liveState?.mode === 'left') {
    const clampedShift = Math.max(-leftPx, Math.min(baseWidthPx - 36, liveState.deltaPx));
    drawLeft = leftPx + clampedShift;
    drawWidth = Math.max(36, baseWidthPx - clampedShift);
  } else if (liveState?.mode === 'right') {
    drawWidth = Math.max(36, Math.min(trackWidth - leftPx + 40, baseWidthPx + liveState.deltaPx));
  }

  const activeHandleColor = selected || liveState !== null ? theme.primary : theme.surfaceElevated;

  return (
    <View
      testID={`video-clip-${seg.segment_id}`}
      style={{
        position: 'absolute',
        top: 0,
        bottom: 0,
        left: drawLeft,
        width: drawWidth,
        borderRadius: 6,
        overflow: 'hidden',
        borderWidth: selected || liveState !== null ? 2 : 1,
        borderColor: seg.is_hook && !selected ? theme.warningBorder : selected ? theme.primary : theme.border,
        backgroundColor: '#0f172a',
        flexDirection: 'row',
        zIndex: liveState ? 15 : selected ? 5 : 1,
      }}
    >
      <View
        testID={`clip-resize-left-${seg.segment_id}`}
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 4 }}
        {...leftPan.panHandlers}
        style={{
          width: 18,
          height: '100%',
          backgroundColor: activeHandleColor,
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 4,
        }}
      >
        <Text style={{ color: '#fff', fontSize: 10, fontWeight: '900' }}>‹</Text>
      </View>

      <Pressable
        onPress={onSelect}
        style={{
          flex: 1,
          height: '100%',
          position: 'relative',
          flexDirection: 'row',
          overflow: 'hidden',
        }}
      >
        {thumbs.length > 0 ? (
          thumbs.map((uri, idx) => (
            <Image
              key={`${seg.segment_id}_tf_${idx}`}
              fadeDuration={0}
              source={uri ? { uri } : undefined}
              style={{ flex: 1, height: '100%', resizeMode: 'cover' }}
            />
          ))
        ) : (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <StudioIcon name="film" size={12} color={theme.primary} />
          </View>
        )}
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 2,
            left: 3,
            backgroundColor: 'rgba(2,6,23,0.78)',
            paddingHorizontal: 4,
            borderRadius: 3,
          }}
        >
          <Text style={{ color: '#f8fafc', fontSize: 7.5, fontWeight: '900' }}>
            {seg.is_blank ? 'BLANK' : seg.is_hook ? 'HOOK' : `C${clipIndex + 1}`}{seg.reversed ? ' · REV' : ''}
          </Text>
        </View>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            bottom: 2,
            right: 3,
            backgroundColor: 'rgba(2,6,23,0.78)',
            paddingHorizontal: 4,
            borderRadius: 3,
          }}
        >
          <Text style={{ color: '#e2e8f0', fontSize: 7.5, fontWeight: '800' }}>
            {segDur.toFixed(1)}s{seg.speed !== 1 ? ` · ${seg.speed}x` : ''}
          </Text>
        </View>
      </Pressable>

      <View
        testID={`clip-resize-right-${seg.segment_id}`}
        hitSlop={{ top: 6, bottom: 6, left: 4, right: 6 }}
        {...rightPan.panHandlers}
        style={{
          width: 18,
          height: '100%',
          backgroundColor: activeHandleColor,
          alignItems: 'center',
          justifyContent: 'center',
          zIndex: 4,
        }}
      >
        <Text style={{ color: '#fff', fontSize: 10, fontWeight: '900' }}>›</Text>
      </View>
    </View>
  );
}, (prev, next) =>
  prev.seg === next.seg &&
  prev.clipIndex === next.clipIndex &&
  prev.thumbs === next.thumbs &&
  prev.totalDuration === next.totalDuration &&
  prev.trackWidth === next.trackWidth &&
  prev.selected === next.selected &&
  prev.canReorder === next.canReorder &&
  prev.maxSourceDur === next.maxSourceDur &&
  prev.theme === next.theme,
);

const EMPTY_THUMBS: string[] = [];
const VIDEO_BUFFER_CONFIG = {
  minBufferMs: 1200,
  maxBufferMs: 10000,
  bufferForPlaybackMs: 350,
  bufferForPlaybackAfterRebufferMs: 700,
};

export const TimelineEditorView = React.memo(function TimelineEditorView({
  theme,
  appMode = 'pro',
  planId = 'pro_studio',
  onRequestUpgrade,
  apiBase = '',
  projectId = '',
  firstClipId = '',
  blueprint,
  proxyVideoUrl,
  localClipUris,
  uploadedClipIds,
  initialShowSafeZone = false,
  isScreenActive = true,
  onUpdateBlueprint,
  onReplaceClip,
  onAppendClips,
  onTextScreenActiveChange,
  onNextSocial,
}: Props): React.JSX.Element {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const blueprintRef = useRef(blueprint);
  blueprintRef.current = blueprint;
  const videoRef = useRef<VideoRef>(null);
  const musicPlayerRef = useRef<VideoRef>(null);
  const sfxPlayerRef = useRef<VideoRef>(null);
  const [videoReloadKey, setVideoReloadKey] = useState(0);
  const [failedVideoUrls, setFailedVideoUrls] = useState<Record<string, boolean>>({});
  const didAutoStartPlayRef = useRef(Boolean(proxyVideoUrl));
  const [openAudioModalReq, setOpenAudioModalReq] = useState<{
    tab: 'music' | 'effects' | 'record' | 'mixer' | 'voice';
    seq: number;
  } | null>(null);

  const [paused, setPaused] = useState(!proxyVideoUrl);
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  useEffect(() => {
    if (!isScreenActive) {
      setPaused(true);
    }
  }, [isScreenActive]);
  const [tapFeedback, setTapFeedback] = useState<'play' | 'pause' | null>(null);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [previewMuted, setPreviewMuted] = useState(false);
  const [fullscreenPreview, setFullscreenPreview] = useState(false);
  const [showClipVolume, setShowClipVolume] = useState(false);
  const [showTourModal, setShowTourModal] = useState(false);
  const [tourStep, setTourStep] = useState(0);
  const [dontShowTourAgain, setDontShowTourAgain] = useState(false);
  const tourAnim = useRef(new Animated.Value(0)).current;
  const tourLoopAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const gProcess = (globalThis as { process?: { env?: Record<string, string> } }).process;
    if (gProcess?.env?.JEST_WORKER_ID) return;
    const gAny = globalThis as { __cutfitFreshTourShown?: boolean };
    if (gAny.__cutfitFreshTourShown) return;
    const tourFlagPath = `${ReactNativeBlobUtil.fs.dirs.DocumentDir}/cutfit_tour_dismissed.txt`;
    ReactNativeBlobUtil.fs
      .exists(tourFlagPath)
      .then((exists: boolean) => {
        if (!exists && !gAny.__cutfitFreshTourShown) {
          gAny.__cutfitFreshTourShown = true;
          setShowTourModal(true);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!showTourModal) return;
    tourAnim.setValue(0);
    Animated.spring(tourAnim, {
      toValue: 1,
      friction: 6,
      tension: 80,
      useNativeDriver: true,
    }).start();
    tourLoopAnim.setValue(0);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(tourLoopAnim, { toValue: 1, duration: 950, useNativeDriver: true }),
        Animated.timing(tourLoopAnim, { toValue: 0, duration: 950, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [showTourModal, tourStep, tourAnim, tourLoopAnim]);
  const [watermarkRemoved, setWatermarkRemoved] = useState(false);
  const lastProgressCommitMsRef = useRef(0);
  const [showWatermarkModal, setShowWatermarkModal] = useState(false);
  const [adPlaying, setAdPlaying] = useState(false);
  const [adCountdownSec, setAdCountdownSec] = useState(5);
  const [showAddClipChooser, setShowAddClipChooser] = useState(false);
  const [showTimelineMediaBrowser, setShowTimelineMediaBrowser] = useState(false);

  useEffect(() => {
    if (planId === 'pro_studio') {
      setWatermarkRemoved(true);
    }
  }, [planId]);

  useEffect(() => {
    if (!adPlaying) return;
    if (adCountdownSec <= 0) {
      setAdPlaying(false);
      setWatermarkRemoved(true);
      setShowWatermarkModal(false);
      setEditActionHint('✓ Watermark removed for this video');
      return;
    }
    const timer = setTimeout(() => {
      setAdCountdownSec(s => Math.max(0, s - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [adPlaying, adCountdownSec]);
  const [currentTime, setCurrentTime] = useState(0);
  const currentTimeRef = useRef(0);
  currentTimeRef.current = currentTime;
  const [viewportSize, setViewportSize] = useState({ width: 0, height: 0 });
  const [stageSize, setStageSize] = useState({ width: 200, height: 300 });
  const [timelineViewportWidth, setTimelineViewportWidth] = useState(280);
  const [timelineZoom, setTimelineZoom] = useState<1 | 2 | 4>(1);
  const [parallelDragActive, setParallelDragActive] = useState(false);
  const [comparingOriginal, setComparingOriginal] = useState(false);
  const [splitCompare, setSplitCompare] = useState(false);
  const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({ x: false, y: false });
  const [showSafeZone, setShowSafeZone] = useState(initialShowSafeZone);
  const [selectedSegId, setSelectedSegId] = useState<string>(
    blueprint.timeline_segments[0]?.segment_id ?? '',
  );
  const [selectedStickerId, setSelectedStickerId] = useState<string | null>(null);
  const [stickerPickerOpen, setStickerPickerOpen] = useState(false);
  const [stickerPickerTab, setStickerPickerTab] = useState<StickerStudioTab>('stickers');
  const [selectedPipId, setSelectedPipId] = useState<string | null>(null);

  // Active editing tool dock drawer state
  const [activeTool, setActiveTool] = useState<EditorTool | null>(null);
  const [bgCategory, setBgCategory] = useState<'blur' | 'gradient' | 'solid' | 'aesthetic' | 'pattern' | 'texture'>('blur');
  const [showMaskCustomColor, setShowMaskCustomColor] = useState(false);
  const [pipSubTool, setPipSubTool] = useState<'edit' | 'duration' | 'filter' | 'volume' | 'animation' | 'crop' | 'mask' | 'speed'>('edit');
  const [showPipCustomColor, setShowPipCustomColor] = useState(false);
  const [pipColorPalette, setPipColorPalette] = useState<'all' | 'neon' | 'pastel' | 'warm' | 'cool' | 'mono'>('all');
  const [showPipSplitSheet, setShowPipSplitSheet] = useState(false);
  const [pipSplitPointSec, setPipSplitPointSec] = useState(0);
  const [pipSplitPipelineWidth, setPipSplitPipelineWidth] = useState(280);
  const [showPipMaskCustomColor, setShowPipMaskCustomColor] = useState(false);
  const [showPipCropModal, setShowPipCropModal] = useState(false);
  const [draftPipCropRatio, setDraftPipCropRatio] = useState<string>('original');
  const [draftPipCropFocal, setDraftPipCropFocal] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.5 });
  const [draftPipCropZoom, setDraftPipCropZoom] = useState<number>(1);
  const [pipCropStageSize, setPipCropStageSize] = useState<{ width: number; height: number }>({ width: 260, height: 340 });
  useEffect(() => {
    onTextScreenActiveChange?.(activeTool === 'text');
  }, [activeTool, onTextScreenActiveChange]);
  const [timelineCollapsed, setTimelineCollapsed] = useState(false);
  const [panelExpanded, setPanelExpanded] = useState(false);
  const [videoCollapsed, setVideoCollapsed] = useState(false);
  const [textSubTab, setTextSubTab] = useState<TextSubTab>('add');
  const [textStudioModalOpen, setTextStudioModalOpen] = useState(false);
  const workspaceScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const lastScrollYRef = useRef(0);
  const isUserScrollingRef = useRef(false);
  const lastScrollToggleMsRef = useRef(0);

  const [applyScopeByTool, setApplyScopeByTool] = useState<Record<string, 'clip' | 'all'>>({});
  const bottomTabScrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const bottomTabScrollXRef = useRef(0);
  const [showScopeFloatHint, setShowScopeFloatHint] = useState(false);
  const scopeFloatHintShownRef = useRef(false);
  const applyScope: 'clip' | 'all' = activeTool ? (applyScopeByTool[activeTool] ?? 'clip') : 'clip';
  const setApplyScope = (next: 'clip' | 'all' | ((prev: 'clip' | 'all') => 'clip' | 'all')) => {
    if (!activeTool) return;
    setApplyScopeByTool(prev => {
      const cur = prev[activeTool] ?? 'clip';
      return { ...prev, [activeTool]: typeof next === 'function' ? next(cur) : next };
    });
  };
  const [showEditGuide, setShowEditGuide] = useState(false);
  const [editActionHint, setEditActionHint] = useState('');
  const [savedTplFlag, setSavedTplFlag] = useState(false);
  const [undoStack, setUndoStack] = useState<CompositionBlueprint[]>([]);
  const [redoStack, setRedoStack] = useState<CompositionBlueprint[]>([]);

  // Text Overlay Composer State
  const [customOverlayInput, setCustomOverlayInput] = useState('');
  const [overlayFontStyle, setOverlayFontStyle] = useState<string>('bold_sans');
  const [overlayFontSize, setOverlayFontSize] = useState<number>(15);
  const [overlayColor, setOverlayColor] = useState<string>('#facc15');
  const [overlayBgStyle, setOverlayBgStyle] = useState<string>('pill_dark');
  const [overlayPosY, setOverlayPosY] = useState<number>(16);
  const [selectedOverlayId, setSelectedOverlayId] = useState<string | null>(null);

  // Sticker, Animation, Filter & Music Filter States
  const [stickerSubTab, setStickerSubTab] = useState<StickerTab>('emojis');
  const [stickerBadgeCat, setStickerBadgeCat] = useState<'All' | Exclude<StickerCategory, 'Emojis' | 'GIF'>>('All');
  const [gifSubCat, setGifSubCat] = useState<'All' | 'Motion Loops' | 'Reactions' | 'CTAs' | 'Creator HUD' | 'Aesthetic FX'>('All');
  const [stickerSearchQuery, setStickerSearchQuery] = useState('');
  const [stickerPosY, setStickerPosY] = useState<number>(22);
  const [stickerScale, setStickerScale] = useState<number>(1.0);
  const [stickerDuration, setStickerDuration] = useState<number>(3.5);
  const [recentStickerIds, setRecentStickerIds] = useState<string[]>([
    'subscribe',
    'now_playing',
    'shot_on_4k',
    'gif_spectrum',
  ]);
  const [animCat, setAnimCat] = useState<'All' | AnimCategory>('All');
  const [animDurationMs, setAnimDurationMs] = useState<number>(500);
  const [captionHighlightHex, setCaptionHighlightHex] = useState<string>('#fde047');
  const [filterCat, setFilterCat] = useState<FilterCategory>('Enhance');
  const [filterIntensity, setFilterIntensity] = useState<number>(blueprint.profile.filter_intensity ?? 1.0);
  const [filterFxView, setFilterFxView] = useState<'filters' | 'fx'>('filters');
  const [showFilterHsl, setShowFilterHsl] = useState(false);
  const [videoFxCat, setVideoFxCat] = useState<VideoFxCategory>('All');
  const [fxIntensity, setFxIntensity] = useState<number>(blueprint.profile.fx_intensity ?? 0.8);
  const [emojiGroupCat, setEmojiGroupCat] = useState<EmojiSubGroup>('All');
  const [overlayRotationDeg, setOverlayRotationDeg] = useState<number>(0);
  const [overlayShadow, setOverlayShadow] = useState<boolean>(true);

  const hasGifStickers = useMemo(
    () =>
      (blueprint.stickers ?? []).some(
        st => st.variant === 'gif' || st.sticker_id.startsWith('gif_'),
      ),
    [blueprint.stickers],
  );

  // Looping GIF motion driver for Animated GIF stickers (skipped in Jest and when no GIF stickers exist)
  const gifLoopVal = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    if (proc?.env?.JEST_WORKER_ID || !hasGifStickers) {
      gifLoopVal.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(gifLoopVal, { toValue: 1, duration: 550, useNativeDriver: true }),
        Animated.timing(gifLoopVal, { toValue: 0, duration: 550, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
    };
  }, [gifLoopVal, hasGifStickers]);

  // Live Animated entrance values applied directly to real Video view
  const animOpacity = useRef(new Animated.Value(1)).current;
  const animScale = useRef(new Animated.Value(1)).current;
  const animTranslateX = useRef(new Animated.Value(0)).current;
  const animTranslateY = useRef(new Animated.Value(0)).current;
  const animRotateDeg = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    return () => {
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    };
  }, []);

  const computedTotalDuration = useMemo(() => {
    const sum = blueprint.timeline_segments
      .filter(s => !s.excluded_by_user)
      .reduce(
        (acc, s) =>
          acc + Math.max(0.1, (s.source_end_sec - s.source_start_sec) / Math.max(s.speed || 1, 0.25)),
        0,
      );
    return Math.max(0.5, sum || blueprint.analysis_metadata.edited_duration_sec || 1.0);
  }, [blueprint.timeline_segments, blueprint.analysis_metadata.edited_duration_sec]);

  const activeNonExcludedSegments = useMemo(
    () => blueprint.timeline_segments.filter(s => !s.excluded_by_user),
    [blueprint.timeline_segments],
  );

  const selectedSegment: TimelineSegment | undefined =
    blueprint.timeline_segments.find(s => s.segment_id === selectedSegId) ??
    blueprint.timeline_segments[0];

  const activePlaybackSeg: TimelineSegment | undefined =
    findPlaybackSegmentAt(activeNonExcludedSegments, currentTime) ?? selectedSegment;

  const activePlaybackSegRef = useRef(activePlaybackSeg);
  activePlaybackSegRef.current = activePlaybackSeg;

  const activeClipId = activePlaybackSeg?.clip_id || firstClipId;
  const localActiveUri = localClipUris?.[activeClipId];
  const effectiveVideoUrl = localActiveUri
    ? localActiveUri
    : proxyVideoUrl
      ? apiBase && projectId && activeClipId && activeClipId !== firstClipId
        ? getProxyVideoUrl(apiBase, projectId, activeClipId)
        : proxyVideoUrl
      : '';

  useEffect(() => {
    if (effectiveVideoUrl && !didAutoStartPlayRef.current) {
      didAutoStartPlayRef.current = true;
      setPaused(false);
    }
  }, [effectiveVideoUrl]);

  function findPlaybackSegmentAt(
    segmentsList: TimelineSegment[],
    tSec: number,
  ): TimelineSegment | undefined {
    if (segmentsList.length === 0) return undefined;
    const clampedT = Math.max(0, tSec);
    for (let i = 0; i < segmentsList.length; i++) {
      const s = segmentsList[i];
      const isLast = i === segmentsList.length - 1;
      const inStart = clampedT >= s.timeline_start_sec - 0.001;
      const inEnd = isLast
        ? clampedT <= s.timeline_end_sec + 0.01
        : clampedT < s.timeline_end_sec - 0.001;
      if (inStart && inEnd) {
        return s;
      }
    }
    const nextAfter = segmentsList.find(s => clampedT < s.timeline_end_sec - 0.001);
    return nextAfter ?? segmentsList[segmentsList.length - 1];
  }

  function timelineTimeToSourceTime(
    tSec: number,
    segmentsList: TimelineSegment[] = activeNonExcludedSegments,
    fallbackSeg: TimelineSegment | undefined = selectedSegment,
  ): { seg?: TimelineSegment; sourceSec: number } {
    const seg = findPlaybackSegmentAt(segmentsList, tSec) ?? fallbackSeg;
    if (!seg) return { seg: undefined, sourceSec: Math.max(0, tSec) };
    const spd = Math.max(0.25, seg.speed || 1.0);
    const localTimeline = Math.max(0, tSec - seg.timeline_start_sec);
    const raw = seg.reversed
      ? Math.max(seg.source_start_sec, seg.source_end_sec - localTimeline * spd)
      : Math.min(seg.source_end_sec, seg.source_start_sec + localTimeline * spd);
    return { seg, sourceSec: Number(raw.toFixed(3)) };
  }

  function sourceTimeToTimelineTime(srcSec: number, hintSeg?: TimelineSegment): number {
    const seg =
      (hintSeg &&
      srcSec >= hintSeg.source_start_sec - 0.15 &&
      srcSec <= hintSeg.source_end_sec + 0.15
        ? hintSeg
        : activeNonExcludedSegments.find(
            s => srcSec >= s.source_start_sec - 0.05 && srcSec <= s.source_end_sec + 0.05,
          )) ?? hintSeg;
    if (!seg) return Math.max(0, srcSec);
    const spd = Math.max(0.25, seg.speed || 1.0);
    const relSrc = Math.max(
      0,
      Math.min(seg.source_end_sec - seg.source_start_sec, srcSec - seg.source_start_sec),
    );
    const segLimit = Math.max(seg.timeline_start_sec, seg.timeline_end_sec);
    return Number(
      Math.min(computedTotalDuration, segLimit, seg.timeline_start_sec + relSrc / spd).toFixed(3),
    );
  }

  const playbackSpeedForStepping = comparingOriginal
    ? 1.0
    : Math.max(0.25, activePlaybackSeg?.speed ?? 1.0);
  const isHighSpeedStepped = Boolean(effectiveVideoUrl) && !comparingOriginal && playbackSpeedForStepping > 4.0;
  const isReversedPreview = Boolean(effectiveVideoUrl) && !comparingOriginal && Boolean(activePlaybackSeg?.reversed);
  const isBlankPreview = !comparingOriginal && Boolean(activePlaybackSeg?.is_blank);
  const activeVideoFailed = Boolean(effectiveVideoUrl && failedVideoUrls[effectiveVideoUrl]);
  const useSteppedPlaybackDriver =
    !effectiveVideoUrl || activeVideoFailed || isHighSpeedStepped || isReversedPreview || isBlankPreview;

  const pendingSeekRef = useRef<{
    targetSec: number;
    fromSec: number | null;
    startedAtMs: number;
  } | null>(null);

  function seekNativeVideo(sec: number, fromSec: number | null = null) {
    if (!Number.isFinite(sec) || sec < 0) return;
    if (fromSec !== null && Number.isFinite(fromSec) && Math.abs(sec - fromSec) > 0.25) {
      pendingSeekRef.current = {
        targetSec: sec,
        fromSec,
        startedAtMs: Date.now(),
      };
    } else {
      pendingSeekRef.current = null;
    }
    try {
      if (typeof videoRef.current?.seek === 'function') {
        videoRef.current.seek(sec);
      }
    } catch {
      // Ignore seek calls while native ExoPlayer is resetting
    }
  }

  function syncAudioPlayersToTimeline(sec: number) {
    if (!Number.isFinite(sec)) return;
    const mStart = blueprint.audio_mix.bg_music.start_sec ?? 0;
    const mOffset = blueprint.audio_mix.bg_music.track_offset_sec ?? 0;
    const musicTarget = Number(Math.max(0, mOffset + Math.max(0, sec - mStart)).toFixed(2));
    try {
      if (Number.isFinite(musicTarget) && typeof musicPlayerRef.current?.seek === 'function') {
        musicPlayerRef.current.seek(musicTarget);
      }
    } catch {
      // Ignore seek race during music switch
    }
    const cue = (blueprint.sfx_events ?? []).find(ev => {
      const dur = ev.duration_sec ?? 2.2;
      return sec >= ev.at_sec - 0.05 && sec <= ev.at_sec + dur;
    });
    try {
      if (cue && typeof sfxPlayerRef.current?.seek === 'function') {
        sfxPlayerRef.current.seek(Math.max(0, sec - cue.at_sec));
      }
    } catch {
      // Ignore seek race during cue switch
    }
  }

  const timelineToSourceRef = useRef(timelineTimeToSourceTime);
  timelineToSourceRef.current = timelineTimeToSourceTime;

  function getFocusedClipRange(): { start: number; end: number } | null {
    if (activeTool === null) return null;
    if (activeTool === 'pip') {
      const targetPip = pipOverlays.find(p => p.pip_id === selectedPipId) ?? pipOverlays[pipOverlays.length - 1];
      if (targetPip && targetPip.end_sec > targetPip.start_sec + 0.1) {
        return { start: targetPip.start_sec, end: targetPip.end_sec };
      }
    }
    if (selectedSegment && selectedSegment.timeline_end_sec > selectedSegment.timeline_start_sec + 0.1) {
      return {
        start: selectedSegment.timeline_start_sec,
        end: selectedSegment.timeline_end_sec,
      };
    }
    return null;
  }

  const focusedClipRangeRef = useRef(getFocusedClipRange);
  focusedClipRangeRef.current = getFocusedClipRange;

  useEffect(() => {
    const range = focusedClipRangeRef.current();
    if (!range) return;
    const curT = currentTimeRef.current;
    if (curT < range.start - 0.05 || curT >= range.end - 0.08) {
      seekTo(range.start);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTool]);

  // Drives playback when offline/demo, reversed, or >4x fast-forward (up to 20x) cleanly
  useEffect(() => {
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    if (proc?.env?.JEST_WORKER_ID || paused || !useSteppedPlaybackDriver) return;
    const stepMs = 80;
    const id = setInterval(() => {
      const range = focusedClipRangeRef.current();
      const nextRaw = currentTimeRef.current + stepMs / 1000;
      const nextT = range
        ? nextRaw < range.start || nextRaw >= range.end
          ? range.start
          : Number(nextRaw.toFixed(3))
        : nextRaw >= computedTotalDuration
          ? 0
          : Number(nextRaw.toFixed(3));
      currentTimeRef.current = nextT;
      setCurrentTime(nextT);
      if (proxyVideoUrl && !activeVideoFailed && !isBlankPreview) {
        const { sourceSec } = timelineToSourceRef.current(nextT);
        seekNativeVideo(sourceSec);
      }
    }, stepMs);
    return () => clearInterval(id);
  }, [proxyVideoUrl, paused, computedTotalDuration, useSteppedPlaybackDriver, activeVideoFailed, isBlankPreview]);

  function handleVideoStageTap() {
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    const nextPaused = !pausedRef.current;
    pausedRef.current = nextPaused;
    setPaused(nextPaused);
    if (!nextPaused) {
      void stopAuditionSound();
      let targetTimeline = currentTimeRef.current;
      let shouldSeek = false;
      const range = getFocusedClipRange();
      if (range) {
        if (targetTimeline < range.start || targetTimeline >= range.end - 0.08) {
          targetTimeline = range.start;
          shouldSeek = true;
        }
      } else if (targetTimeline >= computedTotalDuration - 0.12) {
        targetTimeline = 0;
        shouldSeek = true;
      }
      if (shouldSeek) {
        seekTo(targetTimeline);
      } else {
        syncAudioPlayersToTimeline(targetTimeline);
      }
    }
    setTapFeedback(nextPaused ? 'pause' : 'play');
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    if (!proc?.env?.JEST_WORKER_ID) {
      tapTimerRef.current = setTimeout(() => setTapFeedback(null), 550);
    }
  }

  function triggerLiveAnimation(animType: string, customDurMs?: number) {
    const d = customDurMs ?? animDurationMs;
    animOpacity.setValue(1);
    animScale.setValue(1);
    animTranslateX.setValue(0);
    animTranslateY.setValue(0);
    animRotateDeg.setValue(0);

    if (animType === 'fade_in') {
      animOpacity.setValue(0.05);
      Animated.timing(animOpacity, { toValue: 1, duration: d, useNativeDriver: true }).start();
    } else if (animType === 'fade_out' || animType === 'flash_cut_out') {
      animOpacity.setValue(1);
      Animated.sequence([
        Animated.timing(animOpacity, { toValue: 0.12, duration: d, useNativeDriver: true }),
        Animated.timing(animOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    } else if (animType === 'shrink_out' || animType === 'zoom_out_exit' || animType === 'dolly_pull') {
      Animated.sequence([
        Animated.timing(animScale, { toValue: 0.65, duration: d, useNativeDriver: true }),
        Animated.spring(animScale, { toValue: 1, friction: 6, useNativeDriver: true }),
      ]).start();
    } else if (animType === 'drop_exit') {
      Animated.sequence([
        Animated.timing(animTranslateY, { toValue: 70, duration: d, useNativeDriver: true }),
        Animated.spring(animTranslateY, { toValue: 0, friction: 6, useNativeDriver: true }),
      ]).start();
    } else if (animType === 'slide_away') {
      Animated.sequence([
        Animated.timing(animTranslateX, { toValue: 90, duration: d, useNativeDriver: true }),
        Animated.spring(animTranslateX, { toValue: 0, friction: 6, useNativeDriver: true }),
      ]).start();
    } else if (animType === 'flash_in') {
      animOpacity.setValue(0.15);
      Animated.sequence([
        Animated.timing(animOpacity, { toValue: 1, duration: 110, useNativeDriver: true }),
        Animated.timing(animOpacity, { toValue: 0.35, duration: 110, useNativeDriver: true }),
        Animated.timing(animOpacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      ]).start();
    } else if (animType === 'zoom_pop' || animType === 'halo_zoom' || animType === 'curtain_wipe' || animType === 'whip_zoom' || animType === 'blur_zoom_in') {
      animScale.setValue(animType === 'halo_zoom' ? 1.32 : 0.62);
      Animated.spring(animScale, { toValue: 1, friction: 5, tension: 85, useNativeDriver: true }).start();
    } else if (animType === 'slide_up') {
      animTranslateY.setValue(78);
      Animated.timing(animTranslateY, { toValue: 0, duration: d, useNativeDriver: true }).start();
    } else if (animType === 'slide_down' || animType === 'elastic_drop') {
      animTranslateY.setValue(-78);
      if (animType === 'elastic_drop') {
        Animated.spring(animTranslateY, { toValue: 0, bounciness: 14, useNativeDriver: true }).start();
      } else {
        Animated.timing(animTranslateY, { toValue: 0, duration: d, useNativeDriver: true }).start();
      }
    } else if (animType === 'slide_left' || animType === 'reveal_left') {
      animTranslateX.setValue(85);
      Animated.timing(animTranslateX, { toValue: 0, duration: d, useNativeDriver: true }).start();
    } else if (animType === 'slide_right') {
      animTranslateX.setValue(-85);
      Animated.timing(animTranslateX, { toValue: 0, duration: d, useNativeDriver: true }).start();
    } else if (animType === 'glitch_in' || animType === 'shake_hit' || animType === 'rgb_jitter' || animType === 'glitch_snap') {
      const amp = animType === 'shake_hit' ? 16 : 11;
      Animated.sequence([
        Animated.timing(animTranslateX, { toValue: amp, duration: 55, useNativeDriver: true }),
        Animated.timing(animTranslateX, { toValue: -amp, duration: 55, useNativeDriver: true }),
        Animated.timing(animTranslateX, { toValue: amp * 0.6, duration: 55, useNativeDriver: true }),
        Animated.timing(animTranslateX, { toValue: 0, duration: 55, useNativeDriver: true }),
      ]).start();
    } else if (animType === 'spin_pop' || animType === 'swing_drop' || animType === 'flip_3d' || animType === 'pendulum' || animType === 'horizon_tilt' || animType === 'barrel_roll' || animType === 'spin_zoom' || animType === 'turn_3d') {
      animRotateDeg.setValue(animType === 'flip_3d' || animType === 'pendulum' ? 1 : -1);
      animScale.setValue(animType === 'horizon_tilt' ? 1.06 : 0.72);
      Animated.parallel([
        Animated.spring(animRotateDeg, { toValue: 0, friction: 4, useNativeDriver: true }),
        Animated.spring(animScale, { toValue: 1, friction: 5, useNativeDriver: true }),
      ]).start();
    } else if (animType === 'bounce' || animType === 'pulse_beat' || animType === 'rubber_snap' || animType === 'heartbeat') {
      animScale.setValue(animType === 'pulse_beat' || animType === 'heartbeat' ? 1.2 : 0.72);
      Animated.spring(animScale, { toValue: 1, bounciness: 14, useNativeDriver: true }).start();
    } else if (animType === 'ken_burns' || animType === 'dolly_push') {
      animScale.setValue(1.0);
      Animated.timing(animScale, {
        toValue: animType === 'dolly_push' ? 1.22 : 1.14,
        duration: Math.max(900, d * 2.4),
        useNativeDriver: true,
      }).start();
    }
  }

  const lastAnimSegRef = useRef<{ segId: string; prevTime: number }>({ segId: '', prevTime: -1 });
  const triggerAnimRef = useRef(triggerLiveAnimation);
  triggerAnimRef.current = triggerLiveAnimation;
  useEffect(() => {
    const seg = activePlaybackSeg;
    const prev = lastAnimSegRef.current;
    if (!seg) return;
    const anim = seg.animation_in ?? 'none';
    const segStart = seg.timeline_start_sec ?? 0;
    const localT = currentTime - segStart;
    const enteredNewSeg = prev.segId !== seg.segment_id;
    const loopedOrReenteredStart =
      prev.segId === seg.segment_id &&
      (currentTime < prev.prevTime - 0.15 || (prev.prevTime > segStart + 0.4 && localT <= 0.35));
    lastAnimSegRef.current = { segId: seg.segment_id, prevTime: currentTime };
    if (anim !== 'none' && (enteredNewSeg || loopedOrReenteredStart)) {
      triggerAnimRef.current(anim);
    }
  }, [activePlaybackSeg, currentTime]);

  const fxSourceSeg = activeTool === 'filter' && selectedSegment ? selectedSegment : activePlaybackSeg;
  const effectiveColorLut = fxSourceSeg?.clip_filter ?? blueprint.profile.color_lut;
  const activeFilter = useMemo(
    () => COLOR_FILTERS.find(f => f.id === effectiveColorLut) ?? COLOR_FILTERS[0],
    [effectiveColorLut],
  );

  const activeWords = useMemo(
    () => blueprint.captions.words.filter(w => !w.deleted),
    [blueprint.captions.words],
  );
  const currentChunk = useMemo(
    () =>
      activeWords
        .filter(w => currentTime >= w.start_sec - 0.15 && currentTime <= w.end_sec + 0.65)
        .slice(0, 3),
    [activeWords, currentTime],
  );
  const previewWords = useMemo(
    () => (currentChunk.length > 0 ? currentChunk : activeWords.slice(0, 3)),
    [currentChunk, activeWords],
  );

  const stickers = useMemo(() => blueprint.stickers ?? [], [blueprint.stickers]);
  const overlays = useMemo(() => blueprint.overlays ?? [], [blueprint.overlays]);
  const pipOverlays = useMemo(() => blueprint.pip_overlays ?? [], [blueprint.pip_overlays]);
  const sfxEvents = useMemo(() => blueprint.sfx_events ?? [], [blueprint.sfx_events]);

  const visibleStickers = useMemo(
    () => stickers.filter(st => currentTime >= st.start_sec - 0.1 && currentTime <= st.end_sec + 0.1),
    [stickers, currentTime],
  );
  const visibleOverlays = useMemo(
    () => overlays.filter(ov => currentTime >= ov.start_sec - 0.1 && currentTime <= ov.end_sec + 0.1),
    [overlays, currentTime],
  );
  const visiblePips = useMemo(
    () =>
      pipOverlays.filter(
        pip =>
          currentTime >= pip.start_sec - 0.01 &&
          (currentTime < pip.end_sec ||
            (pip.end_sec >= computedTotalDuration - 0.05 && currentTime <= pip.end_sec + 0.05)),
      ),
    [pipOverlays, currentTime, computedTotalDuration],
  );

  function triggerSmoothLayout() {
    // Instant tool/tab transitions without native LayoutAnimation tree traversal lag
  }

  useEffect(() => {
    const isTimelineLinked =
      activeTool === 'trim' ||
      activeTool === 'text' ||
      activeTool === 'stickers' ||
      activeTool === 'pip' ||
      activeTool === 'audio';
    triggerSmoothLayout();
    setPanelExpanded(false);
    setVideoCollapsed(false);
    setTimelineCollapsed(activeTool !== null && !isTimelineLinked);
    setEditActionHint('');
    setShowEditGuide(false);
    lastScrollYRef.current = 0;
    workspaceScrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [activeTool]);

  const sheetGestureStateRef = useRef({
    activeTool,
    panelExpanded,
    timelineCollapsed,
    setActiveTool,
  });
  sheetGestureStateRef.current = {
    activeTool,
    panelExpanded,
    timelineCollapsed,
    setActiveTool,
  };

  const videoGestureStateRef = useRef({
    activeTool,
    fullscreenPreview,
    videoCollapsed,
    panelExpanded,
  });
  videoGestureStateRef.current = {
    activeTool,
    fullscreenPreview,
    videoCollapsed,
    panelExpanded,
  };

  function handleVideoStageVerticalScroll(dy: number) {
    const cur = videoGestureStateRef.current;
    if (dy > 12) {
      triggerSmoothLayout();
      setVideoCollapsed(false);
      if (cur.activeTool !== null && cur.panelExpanded) {
        setPanelExpanded(false);
      }
      return;
    }
    if (dy < -12) {
      triggerSmoothLayout();
      if (cur.fullscreenPreview) {
        setFullscreenPreview(false);
      } else if (cur.activeTool !== null && !cur.panelExpanded) {
        setPanelExpanded(true);
        setTimelineCollapsed(true);
      }
    }
  }

  const [livePinchPad, setLivePinchPad] = useState<number | null>(null);
  const canvasBgPaddingRef = useRef<number>(0);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartPadRef = useRef<number>(0);
  const livePinchPadRef = useRef<number | null>(null);
  const onPinchCommitRef = useRef<(nextPad: number) => void>(() => {});

  onPinchCommitRef.current = (nextPad: number) => {
    commitBlueprint({
      ...blueprint,
      canvas: { ...blueprint.canvas, background_padding: Math.max(0, Math.min(48, Math.round(nextPad))) },
    });
  };

  const stageViewportPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: e => e.nativeEvent.touches.length >= 2,
      onStartShouldSetPanResponderCapture: e => e.nativeEvent.touches.length >= 2,
      onMoveShouldSetPanResponder: (e, g) =>
        e.nativeEvent.touches.length >= 2 ||
        (Math.abs(g.dy) > 14 && Math.abs(g.dy) > Math.abs(g.dx) * 1.15),
      onMoveShouldSetPanResponderCapture: e => e.nativeEvent.touches.length >= 2,
      onPanResponderGrant: e => {
        if (e.nativeEvent.touches.length >= 2) {
          const [t1, t2] = e.nativeEvent.touches;
          pinchStartDistRef.current = Math.hypot(t1.pageX - t2.pageX, t1.pageY - t2.pageY);
          pinchStartPadRef.current = canvasBgPaddingRef.current;
          livePinchPadRef.current = canvasBgPaddingRef.current;
          setLivePinchPad(canvasBgPaddingRef.current);
        } else {
          pinchStartDistRef.current = null;
        }
      },
      onPanResponderMove: e => {
        if (e.nativeEvent.touches.length >= 2) {
          const [t1, t2] = e.nativeEvent.touches;
          const dist = Math.hypot(t1.pageX - t2.pageX, t1.pageY - t2.pageY);
          if (pinchStartDistRef.current === null) {
            pinchStartDistRef.current = dist;
            pinchStartPadRef.current = canvasBgPaddingRef.current;
          } else {
            const delta = pinchStartDistRef.current - dist;
            const nextPad = Math.max(0, Math.min(48, Math.round(pinchStartPadRef.current + delta * 0.2)));
            livePinchPadRef.current = nextPad;
            setLivePinchPad(nextPad);
          }
        }
      },
      onPanResponderRelease: (_, g) => {
        if (pinchStartDistRef.current !== null) {
          pinchStartDistRef.current = null;
          if (livePinchPadRef.current !== null) {
            onPinchCommitRef.current(livePinchPadRef.current);
          }
          livePinchPadRef.current = null;
          setLivePinchPad(null);
          return;
        }
        handleVideoStageVerticalScroll(g.dy);
      },
      onPanResponderTerminate: () => {
        pinchStartDistRef.current = null;
        livePinchPadRef.current = null;
        setLivePinchPad(null);
      },
    }),
  ).current;

  const stageSurfacePan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dy) > 12 && Math.abs(g.dy) > Math.abs(g.dx) * 1.15,
      onMoveShouldSetPanResponderCapture: (_, g) =>
        Math.abs(g.dy) > 12 && Math.abs(g.dy) > Math.abs(g.dx) * 1.15,
      onPanResponderRelease: (_, g) => handleVideoStageVerticalScroll(g.dy),
    }),
  ).current;

  const sheetHandlePan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) =>
        Math.abs(g.dy) > 10 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderRelease: (_, g) => {
        const cur = sheetGestureStateRef.current;
        if (g.dy < -18) {
          triggerSmoothLayout();
          setPanelExpanded(true);
          setTimelineCollapsed(true);
          return;
        }
        if (g.dy > 20) {
          triggerSmoothLayout();
          if (cur.panelExpanded) {
            setPanelExpanded(false);
            const isLinked =
              cur.activeTool === 'trim' ||
              cur.activeTool === 'text' ||
              cur.activeTool === 'stickers' ||
              cur.activeTool === 'pip' ||
              cur.activeTool === 'audio';
            if (isLinked) setTimelineCollapsed(false);
          } else if (cur.timelineCollapsed && g.dy < 46) {
            setTimelineCollapsed(false);
          } else {
            cur.setActiveTool(null);
          }
        }
      },
    }),
  ).current;

  function handleWorkspaceScroll(e: NativeSyntheticEvent<NativeScrollEvent>) {
    if (activeTool === null) return;
    const y = e.nativeEvent.contentOffset.y;
    const dy = y - lastScrollYRef.current;
    lastScrollYRef.current = y;
    const now = Date.now();
    if (!isUserScrollingRef.current && y > 0) return;
    if (now - lastScrollToggleMsRef.current < 300) return;

    if (!panelExpanded && y > 16 && dy > 3) {
      lastScrollToggleMsRef.current = now;
      triggerSmoothLayout();
      setPanelExpanded(true);
      setTimelineCollapsed(true);
    } else if (panelExpanded && y <= 4 && dy < -3) {
      lastScrollToggleMsRef.current = now;
      triggerSmoothLayout();
      setPanelExpanded(false);
      const isLinked =
        activeTool === 'trim' ||
        activeTool === 'text' ||
        activeTool === 'stickers' ||
        activeTool === 'pip' ||
        activeTool === 'audio';
      if (isLinked) {
        setTimelineCollapsed(false);
      }
    }
  }

  function thumbUrl(sec: number, clipIdOverride?: string): string {
    const cid = clipIdOverride || firstClipId;
    if (!apiBase || !projectId || !cid) return '';
    return getClipFrameUrl(apiBase, projectId, cid, sec);
  }

  function getToolRequiredFeature(tool: EditorTool): PlanFeatureKey | null {
    if (tool === 'adjust') return 'pro_adjust';
    if (tool === 'mask' || tool === 'pip') return 'mask_pip';
    return null;
  }

  function toggleTool(tool: EditorTool) {
    const req = getToolRequiredFeature(tool);
    if (req && !hasPlanAccess(planId, req)) {
      onRequestUpgrade?.(req);
      return;
    }
    if (tool === 'audio') {
      setActiveTool('audio');
      setOpenAudioModalReq({ tab: 'mixer', seq: Date.now() });
      return;
    }
    React.startTransition(() => {
      setActiveTool(prev => (prev === tool ? null : tool));
    });
  }

  function commitBlueprint(next: CompositionBlueprint) {
    const activeSum = (next.timeline_segments ?? [])
      .filter(s => !s.excluded_by_user)
      .reduce(
        (acc, s) =>
          acc + Math.max(0.1, (s.source_end_sec - s.source_start_sec) / Math.max(s.speed || 1, 0.25)),
        0,
      );
    const enrichedNext: CompositionBlueprint = {
      ...next,
      analysis_metadata: {
        ...next.analysis_metadata,
        edited_duration_sec:
          activeSum > 0
            ? Number(activeSum.toFixed(3))
            : next.analysis_metadata.edited_duration_sec,
      },
    };
    setUndoStack(prev => [...prev.slice(-14), blueprintRef.current]);
    setRedoStack([]);
    onUpdateBlueprint(enrichedNext);
  }

  function handleUndo() {
    if (undoStack.length === 0) return;
    const prevBp = undoStack[undoStack.length - 1];
    setRedoStack(r => [...r, blueprint]);
    setUndoStack(u => u.slice(0, -1));
    onUpdateBlueprint(prevBp);
  }

  function handleRedo() {
    if (redoStack.length === 0) return;
    const nextBp = redoStack[redoStack.length - 1];
    setUndoStack(u => [...u, blueprint]);
    setRedoStack(r => r.slice(0, -1));
    onUpdateBlueprint(nextBp);
  }

  function seekTo(sec: number) {
    const clamped = Math.max(0, Math.min(sec, computedTotalDuration));
    currentTimeRef.current = clamped;
    setCurrentTime(clamped);
    if (proxyVideoUrl) {
      const { sourceSec } = timelineTimeToSourceTime(clamped);
      seekNativeVideo(sourceSec);
    }
    syncAudioPlayersToTimeline(clamped);
  }

  function recomputeTimelinePositions(segments: TimelineSegment[]): TimelineSegment[] {
    let cursor = 0;
    return segments.map(s => {
      if (s.excluded_by_user) return s;
      const span = Math.max(0.15, (s.source_end_sec - s.source_start_sec) / Math.max(s.speed || 1, 0.25));
      const updated: TimelineSegment = {
        ...s,
        timeline_start_sec: Number(cursor.toFixed(2)),
        timeline_end_sec: Number((cursor + span).toFixed(2)),
      };
      cursor += span;
      return updated;
    });
  }

  function updateSegment(segId: string, patch: Partial<TimelineSegment>) {
    const bp = blueprintRef.current;
    const prevSeg = bp.timeline_segments.find(s => s.segment_id === segId);
    const mapped = bp.timeline_segments.map(s =>
      s.segment_id === segId ? { ...s, ...patch } : s,
    );
    const recomputed = recomputeTimelinePositions(mapped);
    commitBlueprint({
      ...bp,
      timeline_segments: recomputed,
    });
    if (patch.speed !== undefined && prevSeg) {
      const nextSeg = recomputed.find(s => s.segment_id === segId);
      if (nextSeg) {
        const oldSpan = Math.max(0.1, prevSeg.timeline_end_sec - prevSeg.timeline_start_sec);
        const newSpan = Math.max(0.1, nextSeg.timeline_end_sec - nextSeg.timeline_start_sec);
        const wasInside =
          currentTimeRef.current >= prevSeg.timeline_start_sec &&
          currentTimeRef.current <= prevSeg.timeline_end_sec;
        const nextTotalDur = recomputed.reduce(
          (acc, s) =>
            s.excluded_by_user
              ? acc
              : Math.max(acc, s.timeline_end_sec),
          0,
        );
        if (wasInside) {
          const frac = Math.min(
            0.95,
            Math.max(0, (currentTimeRef.current - prevSeg.timeline_start_sec) / oldSpan),
          );
          const nextTimelineT = Number((nextSeg.timeline_start_sec + frac * newSpan).toFixed(3));
          currentTimeRef.current = nextTimelineT;
          setCurrentTime(nextTimelineT);
          if (proxyVideoUrl) {
            const activeList = recomputed.filter(s => !s.excluded_by_user);
            const { sourceSec } = timelineTimeToSourceTime(nextTimelineT, activeList, nextSeg);
            seekNativeVideo(sourceSec);
          }
        } else if (nextTotalDur > 0 && currentTimeRef.current > nextTotalDur) {
          const clampedT = Number(Math.max(0, nextTotalDur - 0.1).toFixed(3));
          currentTimeRef.current = clampedT;
          setCurrentTime(clampedT);
        }
      }
    }
  }

  function trimSegmentEdge(segId: string, edge: 'start' | 'end', deltaSec: number) {
    const bp = blueprintRef.current;
    const seg = bp.timeline_segments.find(s => s.segment_id === segId);
    if (!seg) return;
    const maxSourceEnd = Math.max(bp.analysis_metadata.source_duration_sec ?? 60, seg.source_end_sec + 10);
    if (edge === 'start') {
      const nextStart = Math.max(
        0,
        Math.min(seg.source_end_sec - 0.4, seg.source_start_sec + deltaSec),
      );
      updateSegment(seg.segment_id, {
        source_start_sec: Number(nextStart.toFixed(2)),
      });
    } else {
      const nextEnd = Math.min(
        maxSourceEnd,
        Math.max(seg.source_start_sec + 0.4, seg.source_end_sec + deltaSec),
      );
      updateSegment(seg.segment_id, {
        source_end_sec: Number(nextEnd.toFixed(2)),
      });
    }
  }

  function trimToPlayhead(edge: 'start' | 'end') {
    if (!selectedSegment) return;
    if (currentTime <= selectedSegment.timeline_start_sec || currentTime >= selectedSegment.timeline_end_sec) {
      return;
    }
    const offsetSrc =
      selectedSegment.source_start_sec +
      (currentTime - selectedSegment.timeline_start_sec) * Math.max(selectedSegment.speed || 1, 0.25);
    if (edge === 'start') {
      const nextStart = Math.min(selectedSegment.source_end_sec - 0.3, Math.max(0, offsetSrc));
      updateSegment(selectedSegment.segment_id, { source_start_sec: Number(nextStart.toFixed(2)) });
    } else {
      const nextEnd = Math.max(selectedSegment.source_start_sec + 0.3, offsetSrc);
      updateSegment(selectedSegment.segment_id, { source_end_sec: Number(nextEnd.toFixed(2)) });
    }
  }

  function reorderSegmentByDelta(segId: string, deltaIdx: number) {
    const bp = blueprintRef.current;
    const idx = bp.timeline_segments.findIndex(s => s.segment_id === segId);
    if (idx < 0) return;
    const targetIdx = Math.max(0, Math.min(bp.timeline_segments.length - 1, idx + deltaIdx));
    if (targetIdx === idx) return;
    const list = [...bp.timeline_segments];
    const [moved] = list.splice(idx, 1);
    list.splice(targetIdx, 0, moved);
    commitBlueprint({
      ...bp,
      timeline_segments: recomputeTimelinePositions(list),
    });
    setSelectedSegId(segId);
  }

  function slipSegmentWindow(segId: string, deltaSec: number, maxDur: number) {
    const bp = blueprintRef.current;
    const seg = bp.timeline_segments.find(s => s.segment_id === segId);
    if (!seg) return;
    const span = seg.source_end_sec - seg.source_start_sec;
    const maxStart = Math.max(0, maxDur - span);
    const nextStart = Number(Math.max(0, Math.min(maxStart, seg.source_start_sec + deltaSec)).toFixed(2));
    const nextEnd = Number((nextStart + span).toFixed(2));
    if (nextStart === seg.source_start_sec && nextEnd === seg.source_end_sec) return;
    updateSegment(seg.segment_id, { source_start_sec: nextStart, source_end_sec: nextEnd });
  }

  function splitSelectedSegment() {
    if (!selectedSegment) return;
    const dur = selectedSegment.source_end_sec - selectedSegment.source_start_sec;
    if (dur < 0.6) return;
    // Split precisely at playhead if inside this segment; fall back to midpoint otherwise
    const inSeg =
      currentTime > selectedSegment.timeline_start_sec + 0.3 &&
      currentTime < selectedSegment.timeline_end_sec - 0.3;
    const midSrc = inSeg
      ? Number(
          (
            selectedSegment.source_start_sec +
            (currentTime - selectedSegment.timeline_start_sec) * Math.max(selectedSegment.speed || 1, 0.25)
          ).toFixed(2),
        )
      : Number((selectedSegment.source_start_sec + dur / 2.0).toFixed(2));
    const safeMid = Math.max(
      selectedSegment.source_start_sec + 0.3,
      Math.min(selectedSegment.source_end_sec - 0.3, midSrc),
    );
    const firstHalf: TimelineSegment = { ...selectedSegment, source_end_sec: safeMid };
    const secondHalf: TimelineSegment = {
      ...selectedSegment,
      segment_id: `${selectedSegment.segment_id}_s_${Date.now().toString().slice(-3)}`,
      is_hook: false,
      source_start_sec: safeMid,
      transition_in: 'hard_cut',
    };

    const rawNext: TimelineSegment[] = [];
    for (const seg of blueprint.timeline_segments) {
      if (seg.segment_id === selectedSegment.segment_id) {
        rawNext.push(firstHalf, secondHalf);
      } else {
        rawNext.push(seg);
      }
    }
    commitBlueprint({
      ...blueprint,
      timeline_segments: recomputeTimelinePositions(rawNext),
    });
    triggerHaptic(10);
    setSelectedSegId(secondHalf.segment_id);
  }

  function handleSmartAutoMaster() {
    triggerHaptic(12);
    commitBlueprint({
      ...blueprint,
      profile: {
        ...blueprint.profile,
        ai_sharpen: true,
        brightness: 0.04,
        contrast: 1.1,
        saturation: 1.14,
        warmth: 0.06,
        highlights: 0.08,
        fade_matte: 0,
      },
      audio_mix: {
        ...blueprint.audio_mix,
        vocal_chain: {
          ...blueprint.audio_mix.vocal_chain,
          eq_preset: 'studio_warmth_presence',
        },
      },
    });
    setEditActionHint('✦ AI Auto-Master applied (Balanced Tone, Sharpen & Vocal EQ)');
  }

  function updateScopedSegments(
    segId: string,
    patch: Partial<TimelineSegment>,
    featureLabel?: string,
  ) {
    if (applyScope === 'all') {
      const mapped = blueprint.timeline_segments.map(s => ({ ...s, ...patch }));
      const recomputed = recomputeTimelinePositions(mapped);
      commitBlueprint({
        ...blueprint,
        timeline_segments: recomputed,
      });
      if (patch.speed !== undefined) {
        const curNext =
          recomputed.find(s => s.segment_id === segId) ?? recomputed[0];
        if (curNext) {
          const clampedT = Number(
            Math.max(
              curNext.timeline_start_sec,
              Math.min(curNext.timeline_end_sec - 0.05, currentTimeRef.current),
            ).toFixed(3),
          );
          currentTimeRef.current = clampedT;
          setCurrentTime(clampedT);
          if (proxyVideoUrl) {
            const activeList = recomputed.filter(s => !s.excluded_by_user);
            const { sourceSec } = timelineTimeToSourceTime(clampedT, activeList, curNext);
            seekNativeVideo(sourceSec);
          }
        }
      }
      if (featureLabel) {
        setEditActionHint(
          `✓✓ ${featureLabel} applied to all ${blueprint.timeline_segments.length} clip(s)`,
        );
      }
      return;
    }
    updateSegment(segId, patch);
    if (featureLabel) {
      const idx = blueprint.timeline_segments.findIndex(s => s.segment_id === segId);
      setEditActionHint(`✓ ${featureLabel} applied to clip ${Math.max(1, idx + 1)}`);
    }
  }

  useEffect(() => {
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    if (activeTool && !scopeFloatHintShownRef.current) {
      scopeFloatHintShownRef.current = true;
      setShowScopeFloatHint(true);
      if (proc?.env?.JEST_WORKER_ID === undefined) {
        const timer = setTimeout(() => setShowScopeFloatHint(false), 3800);
        return () => clearTimeout(timer);
      }
    }
    return undefined;
  }, [activeTool]);

  function handleSelectApplyScope(nextScope: 'clip' | 'all') {
    setShowScopeFloatHint(false);
    setApplyScope(nextScope);
    if (nextScope === 'clip') {
      const idx = blueprint.timeline_segments.findIndex(s => s.segment_id === selectedSegId);
      setEditActionHint(`✓ Single clip mode: edits affect clip ${Math.max(1, idx + 1)} only`);
      return;
    }
    if (!selectedSegment) return;
    if (activeTool === 'speed') {
      applySpeedToAllSegments(selectedSegment.speed);
      setEditActionHint(`✓✓ Speed (${formatSpeedLabel(selectedSegment.speed)}) applied to all clips`);
    } else if (activeTool === 'animate') {
      const mapped = blueprint.timeline_segments.map(s => ({
        ...s,
        animation_in: selectedSegment.animation_in ?? 'none',
        transition_in: selectedSegment.transition_in ?? 'none',
      }));
      commitBlueprint({ ...blueprint, timeline_segments: recomputeTimelinePositions(mapped) });
      setEditActionHint('✓✓ Animation & Transition applied to all clips');
    } else if (activeTool === 'filter') {
      const chosenLut = effectiveColorLut;
      const chosenFx = effectiveVideoFx;
      commitBlueprint({
        ...blueprint,
        profile: { ...blueprint.profile, color_lut: chosenLut, video_fx: chosenFx },
        timeline_segments: blueprint.timeline_segments.map(s => ({
          ...s,
          clip_filter: chosenLut,
          clip_video_fx: chosenFx,
        })),
      });
      setEditActionHint('✓✓ Filter & FX applied to all clips');
    } else if (activeTool === 'transform') {
      commitBlueprint({
        ...blueprint,
        timeline_segments: blueprint.timeline_segments.map(s => ({
          ...s,
          crop_mode: selectedSegment.crop_mode ?? 'fit',
          crop_focal_point: selectedSegment.crop_focal_point,
          zoom_keyframes: selectedSegment.zoom_keyframes,
        })),
      });
      setEditActionHint('✓✓ Crop & Zoom applied to all clips');
    } else if (activeTool === 'rotate') {
      commitBlueprint({
        ...blueprint,
        timeline_segments: blueprint.timeline_segments.map(s => ({
          ...s,
          rotation_deg: selectedSegment.rotation_deg ?? 0,
          fine_rotate_deg: selectedSegment.fine_rotate_deg ?? 0,
          flip_h: selectedSegment.flip_h ?? false,
          flip_v: selectedSegment.flip_v ?? false,
        })),
      });
      setEditActionHint('✓✓ Rotation & Flip applied to all clips');
    } else if (activeTool === 'mask') {
      commitBlueprint({
        ...blueprint,
        timeline_segments: blueprint.timeline_segments.map(s => ({
          ...s,
          mask_shape: selectedSegment.mask_shape ?? 'none',
          mask_border_hex: selectedSegment.mask_border_hex,
          mask_scale: selectedSegment.mask_scale ?? 1.0,
          mask_invert: selectedSegment.mask_invert ?? false,
          mask_feather: selectedSegment.mask_feather ?? 0,
          mask_x_pct: selectedSegment.mask_x_pct ?? 50,
          mask_y_pct: selectedSegment.mask_y_pct ?? 50,
          opacity: selectedSegment.opacity ?? 1.0,
        })),
      });
      setEditActionHint('✓✓ Mask & Opacity applied to all clips');
    } else if (activeTool === 'canvas') {
      commitBlueprint({
        ...blueprint,
        timeline_segments: blueprint.timeline_segments.map(s => ({
          ...s,
          crop_mode: selectedSegment.crop_mode ?? 'fit',
        })),
      });
      setEditActionHint('✓✓ Canvas Fit/Fill applied to all clips');
    } else if (activeTool === 'background') {
      const srcBg = selectedSegment.clip_background ?? {
        background_hex: blueprint.canvas.background_hex,
        background_gradient: blueprint.canvas.background_gradient ?? null,
        background_blur: Boolean(blueprint.canvas.background_blur),
        background_blur_amount: blueprint.canvas.background_blur_amount ?? 0,
        background_pattern: blueprint.canvas.background_pattern ?? 'none',
        background_padding: blueprint.canvas.background_padding ?? 0,
      };
      commitBlueprint({
        ...blueprint,
        canvas: {
          ...blueprint.canvas,
          ...srcBg,
        },
        timeline_segments: blueprint.timeline_segments.map(s => ({
          ...s,
          clip_background: null,
        })),
      });
      setEditActionHint('✓✓ Background applied to all clips');
    } else if (activeTool === 'trim' || activeTool === 'audio') {
      commitBlueprint({
        ...blueprint,
        timeline_segments: blueprint.timeline_segments.map(s => ({
          ...s,
          volume: selectedSegment.volume ?? 1.0,
          fade_in_sec: selectedSegment.fade_in_sec ?? 0,
          fade_out_sec: selectedSegment.fade_out_sec ?? 0,
        })),
      });
      setEditActionHint('✓✓ Audio & Fade applied to all clips');
    } else if (activeTool === 'text' && selectedOverlayId) {
      handleUpdateOverlayTiming(selectedOverlayId, {
        start_sec: 0,
        end_sec: Number(computedTotalDuration.toFixed(2)),
      });
      setEditActionHint('✓✓ Active text extended across full video');
    } else if (activeTool === 'stickers' && selectedStickerId) {
      handleUpdateStickerTiming(selectedStickerId, 0, Number(computedTotalDuration.toFixed(2)));
      setEditActionHint('✓✓ Active sticker extended across full video');
    } else if (activeTool === 'pip' && selectedPipId) {
      handleUpdatePipTiming(selectedPipId, 0, Number(computedTotalDuration.toFixed(2)));
      setEditActionHint('✓✓ Active PIP extended across full video');
    } else {
      setEditActionHint(`✓✓ All-clips mode active (${blueprint.timeline_segments.length} clips)`);
    }
  }

  function removeSelectedSegment() {
    if (!selectedSegment || blueprint.timeline_segments.length <= 1) return;
    const filtered = blueprint.timeline_segments.filter(
      s => s.segment_id !== selectedSegment.segment_id,
    );
    commitBlueprint({
      ...blueprint,
      timeline_segments: recomputeTimelinePositions(filtered),
    });
    setSelectedSegId(filtered[0]?.segment_id ?? '');
    setEditActionHint('✓ Deleted selected clip');
  }

  function moveSelectedSegment(direction: -1 | 1) {
    const idx = blueprint.timeline_segments.findIndex(s => s.segment_id === selectedSegId);
    if (idx < 0) return;
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= blueprint.timeline_segments.length) return;
    const copy = [...blueprint.timeline_segments];
    const tmp = copy[idx];
    copy[idx] = copy[swapIdx];
    copy[swapIdx] = tmp;
    commitBlueprint({
      ...blueprint,
      timeline_segments: recomputeTimelinePositions(copy),
    });
    setEditActionHint(`✓ Moved clip ${direction < 0 ? 'left' : 'right'}`);
  }

  function duplicateSelectedSegment() {
    if (!selectedSegment) return;
    const cloned: TimelineSegment = {
      ...selectedSegment,
      segment_id: `seg_dup_${Date.now().toString().slice(-4)}`,
      is_hook: false,
    };
    const insertIdx = blueprint.timeline_segments.findIndex(
      s => s.segment_id === selectedSegment.segment_id,
    );
    const list = [...blueprint.timeline_segments];
    list.splice(insertIdx >= 0 ? insertIdx + 1 : list.length, 0, cloned);
    commitBlueprint({
      ...blueprint,
      timeline_segments: recomputeTimelinePositions(list),
    });
    setSelectedSegId(cloned.segment_id);
    setEditActionHint('✓ Duplicated clip next on timeline');
  }

  function freezeSelectedSegment() {
    if (!selectedSegment) return;
    const dur = selectedSegment.source_end_sec - selectedSegment.source_start_sec;
    if (dur < 0.3) return;
    const inSeg =
      currentTime >= selectedSegment.timeline_start_sec &&
      currentTime <= selectedSegment.timeline_end_sec;
    const cursorSrc = inSeg
      ? selectedSegment.source_start_sec +
        (currentTime - selectedSegment.timeline_start_sec) *
          Math.max(selectedSegment.speed || 1, 0.25)
      : selectedSegment.source_start_sec + dur / 2;
    const freezeStart = Number(
      Math.max(
        selectedSegment.source_start_sec,
        Math.min(selectedSegment.source_end_sec - 0.35, cursorSrc),
      ).toFixed(2),
    );
    const freezeEnd = Number(
      Math.min(selectedSegment.source_end_sec, freezeStart + 0.35).toFixed(2),
    );
    const frozenSeg: TimelineSegment = {
      ...selectedSegment,
      segment_id: `seg_freeze_${Date.now().toString().slice(-4)}`,
      is_hook: false,
      source_start_sec: freezeStart,
      source_end_sec: freezeEnd,
      speed: 0.25,
      volume: 0,
      animation_in: 'none',
      transition_in: 'hard_cut',
    };
    const insertIdx = blueprint.timeline_segments.findIndex(
      s => s.segment_id === selectedSegment.segment_id,
    );
    const list = [...blueprint.timeline_segments];
    list.splice(insertIdx >= 0 ? insertIdx + 1 : list.length, 0, frozenSeg);
    commitBlueprint({
      ...blueprint,
      timeline_segments: recomputeTimelinePositions(list),
    });
    setSelectedSegId(frozenSeg.segment_id);
    setEditActionHint('✓ Freeze frame inserted at slow-hold speed');
  }

  function insertBlankSegment() {
    if (!selectedSegment) return;
    const blankSeg: TimelineSegment = {
      ...selectedSegment,
      segment_id: `seg_blank_${Date.now().toString().slice(-4)}`,
      is_hook: false,
      is_blank: true,
      source_start_sec: 0,
      source_end_sec: 2.0,
      speed: 1.0,
      volume: 0,
      animation_in: 'none',
      transition_in: 'hard_cut',
    };
    const insertIdx = blueprint.timeline_segments.findIndex(
      s => s.segment_id === selectedSegment.segment_id,
    );
    const list = [...blueprint.timeline_segments];
    list.splice(insertIdx >= 0 ? insertIdx + 1 : list.length, 0, blankSeg);
    commitBlueprint({
      ...blueprint,
      timeline_segments: recomputeTimelinePositions(list),
    });
    setSelectedSegId(blankSeg.segment_id);
    setEditActionHint('✓ Inserted 2.0s blank canvas pause clip');
  }

  function applySpeedToAllSegments(speed: number) {
    const mapped = blueprint.timeline_segments.map(s => ({ ...s, speed }));
    commitBlueprint({
      ...blueprint,
      timeline_segments: recomputeTimelinePositions(mapped),
    });
  }

  function handleAddSticker(item: StudioStickerPreset) {
    const start = Number(Math.max(0, currentTime).toFixed(2));
    const end = Number(Math.min(computedTotalDuration, start + stickerDuration).toFixed(2));
    const newId = `stk_${Date.now().toString().slice(-4)}`;
    const nextSticker: StickerOverlay = {
      sticker_id: newId,
      emoji: item.emoji,
      label: item.badgeText,
      variant: item.variant,
      sub_variant: item.gifStyle ? `gif:${item.gifStyle}` : item.subStyle,
      bg_hex: item.bgHex,
      accent_hex: item.accentHex,
      opacity: 1.0,
      flip_h: false,
      start_sec: start,
      end_sec: Math.max(start + 0.8, end),
      x_pct: 50,
      y_pct: stickerPosY,
      scale: stickerScale,
      animation: item.loopMotion || 'pop',
      ...(item.sfxId
        ? {
            sfx_id: item.sfxId,
            sfx_label: item.sfxLabel ?? item.label,
            sfx_volume: 0.9,
          }
        : {}),
    };
    const nextSfxEvents = item.sfxId
      ? [
          ...sfxEvents.filter(e => Math.abs(e.at_sec - start) > 0.2),
          {
            event_id: `sfx_stk_${Date.now().toString().slice(-4)}`,
            sfx_id: item.sfxId,
            label: item.sfxLabel ?? item.label,
            at_sec: start,
            volume: 0.9,
          },
        ]
      : blueprint.sfx_events;
    commitBlueprint({
      ...blueprint,
      stickers: [...stickers, nextSticker],
      ...(nextSfxEvents ? { sfx_events: nextSfxEvents } : {}),
    });
    setRecentStickerIds(prev => [item.id, ...prev.filter(id => id !== item.id)].slice(0, 8));
    setSelectedStickerId(newId);
  }

  function handleAddPhotoSticker(opts: {
    uri: string;
    label: string;
    shape: 'rect' | 'circle' | 'pill' | 'polaroid';
    borderHex?: string;
    borderWidth?: number;
  }) {
    const start = Number(Math.max(0, currentTime).toFixed(2));
    const end = Number(Math.min(computedTotalDuration, start + stickerDuration).toFixed(2));
    const newId = `stk_img_${Date.now().toString().slice(-4)}`;
    const nextSticker: StickerOverlay = {
      sticker_id: newId,
      emoji: '🖼️',
      label: opts.label,
      variant: 'photo',
      image_uri: opts.uri,
      photo_shape: opts.shape,
      border_hex: opts.borderHex,
      border_width: opts.borderWidth ?? (opts.borderHex ? 3 : 0),
      bg_hex: '#0f172a',
      accent_hex: opts.borderHex ?? '#ffffff',
      opacity: 1.0,
      flip_h: false,
      start_sec: start,
      end_sec: Math.max(start + 0.8, end),
      x_pct: 50,
      y_pct: stickerPosY,
      scale: stickerScale,
      animation: 'pop',
    };
    commitBlueprint({
      ...blueprint,
      stickers: [...stickers, nextSticker],
    });
    setSelectedStickerId(newId);
  }

  function handleAddOpenVector(vec: { id: string; title: string; svgUrl: string; accentHex: string }) {
    const start = Number(Math.max(0, currentTime).toFixed(2));
    const end = Number(Math.min(computedTotalDuration, start + stickerDuration).toFixed(2));
    const newId = `stk_vec_${Date.now().toString().slice(-4)}`;
    const nextSticker: StickerOverlay = {
      sticker_id: newId,
      emoji: '✨',
      label: vec.title.toUpperCase().slice(0, 18),
      variant: 'badge',
      sub_variant: `oss:${vec.id}`,
      svg_url: vec.svgUrl,
      bg_hex: '#0f172a',
      accent_hex: vec.accentHex,
      opacity: 1.0,
      flip_h: false,
      start_sec: start,
      end_sec: Math.max(start + 0.8, end),
      x_pct: 50,
      y_pct: stickerPosY,
      scale: stickerScale,
      animation: 'pop',
    };
    commitBlueprint({
      ...blueprint,
      stickers: [...stickers, nextSticker],
    });
    setSelectedStickerId(newId);
  }

  async function handleCaptureCurrentFrame() {
    const cid = activePlaybackSeg?.clip_id || firstClipId;
    if (!apiBase || !projectId || !cid) {
      setEditActionHint('Upload clip first to capture a still frame.');
      return;
    }
    const { sourceSec } = timelineTimeToSourceTime(currentTime);
    const frameUrl = getClipFrameUrl(apiBase, projectId, cid, Math.max(0, sourceSec));
    try {
      const saved = await saveImageToCutFitGallery(
        frameUrl,
        `CutFit_Frame_${Date.now()}.jpg`,
      );
      setEditActionHint(`✓ Captured frame (${currentTime.toFixed(1)}s) → ${saved.displayPath}`);
    } catch (err) {
      setEditActionHint(
        err instanceof Error ? err.message : 'Could not save captured frame.',
      );
    }
  }

  async function handleReplaceSelectedClip() {
    if (!selectedSegment) return;
    const cid = selectedSegment.clip_id || firstClipId;
    if (!cid) return;
    try {
      let picked: PickedClip | null = null;
      if (hasNativeOrderedVideoPicker()) {
        const res = await pickOrderedVideos('library');
        const first = res?.[0];
        if (first?.uri) {
          picked = {
            id: `rep_${Date.now()}`,
            uri: first.uri,
            fileName: first.fileName || 'replacement.mp4',
            type: first.type || 'video/mp4',
            duration: first.duration,
            width: first.width,
            height: first.height,
          };
        }
      } else {
        const res = await launchImageLibrary({
          mediaType: 'video',
          selectionLimit: 1,
          videoQuality: 'high',
        });
        const first = res.assets?.[0];
        if (first?.uri) {
          picked = {
            id: `rep_${Date.now()}`,
            uri: first.uri,
            fileName: first.fileName || 'replacement.mp4',
            type: first.type || 'video/mp4',
            duration: first.duration,
            width: first.width,
            height: first.height,
          };
        }
      }
      if (!picked) return;
      if (onReplaceClip) {
        await onReplaceClip(cid, picked);
      }
      setEditActionHint(`✓ Replaced clip (${picked.fileName})`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.toLowerCase().includes('cancel')) {
        setEditActionHint(msg || 'Could not replace clip.');
      }
    }
  }

  async function handleAppendMediaItems(items: DeviceMediaItem[]) {
    setShowTimelineMediaBrowser(false);
    const clips: PickedClip[] = items
      .filter(it => Boolean(it.uri))
      .map((it, idx) => ({
        id: `add_${Date.now()}_${idx}`,
        uri: it.uri,
        fileName: it.fileName || (it.mediaKind === 'photo' ? `photo_${idx + 1}.jpg` : `clip_${idx + 1}.mp4`),
        type: it.type || (it.mediaKind === 'photo' ? 'image/jpeg' : 'video/mp4'),
        duration: it.duration ?? (it.mediaKind === 'photo' ? 3.0 : undefined),
        width: it.width,
        height: it.height,
        selectionOrder: idx,
      }));
    if (clips.length === 0) return;
    if (onAppendClips) {
      await onAppendClips(clips);
      setEditActionHint(`✓ Added ${clips.length} clip(s) to timeline`);
    }
  }

  async function handleAppendSystemMedia(filter: 'all' | 'video' | 'photo') {
    setShowTimelineMediaBrowser(false);
    try {
      let picked: PickedClip[] = [];
      if (hasNativeOrderedVideoPicker()) {
        const res = await pickOrderedVideos('library', filter);
        picked = res
          .filter(r => Boolean(r.uri))
          .map((r, idx) => ({
            id: `add_${Date.now()}_${idx}`,
            uri: r.uri,
            fileName: r.fileName || `clip_${idx + 1}.mp4`,
            type: r.type || 'video/mp4',
            duration: r.duration,
            width: r.width,
            height: r.height,
            selectionOrder: idx,
          }));
      } else {
        const res = await launchImageLibrary({
          mediaType: filter === 'photo' ? 'photo' : filter === 'video' ? 'video' : 'mixed',
          selectionLimit: 0,
          videoQuality: 'high',
        });
        picked = (res.assets || [])
          .filter(a => Boolean(a.uri))
          .map((a, idx) => ({
            id: `add_${Date.now()}_${idx}`,
            uri: a.uri!,
            fileName: a.fileName || `clip_${idx + 1}.mp4`,
            type: a.type || 'video/mp4',
            duration: a.duration,
            width: a.width,
            height: a.height,
            selectionOrder: idx,
          }));
      }
      if (picked.length > 0 && onAppendClips) {
        await onAppendClips(picked);
        setEditActionHint(`✓ Added ${picked.length} clip(s) to timeline`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (!msg.toLowerCase().includes('cancel')) {
        setEditActionHint(msg || 'Could not add clip.');
      }
    }
  }

  function handleDuplicateSticker(sourceStk: StickerOverlay) {
    const dupId = `stk_dup_${Date.now().toString().slice(-4)}`;
    const copy: StickerOverlay = {
      ...sourceStk,
      sticker_id: dupId,
      x_pct: Number(Math.max(15, Math.min(85, sourceStk.x_pct + 10)).toFixed(1)),
      y_pct: Number(Math.max(10, Math.min(82, sourceStk.y_pct + 8)).toFixed(1)),
    };
    commitBlueprint({
      ...blueprint,
      stickers: [...stickers, copy],
    });
    setSelectedStickerId(dupId);
  }

  function handleUpdateStickerPosition(stickerId: string, xPct: number, yPct: number) {
    commitBlueprint({
      ...blueprint,
      stickers: stickers.map(st =>
        st.sticker_id === stickerId ? { ...st, x_pct: xPct, y_pct: yPct } : st,
      ),
    });
  }

  function handleVerticalMoveSticker(stickerId: string, deltaRow: number) {
    const idx = stickers.findIndex(s => s.sticker_id === stickerId);
    if (idx < 0 || deltaRow === 0) return;
    if (stickers.length > 1) {
      const targetIdx = Math.max(0, Math.min(stickers.length - 1, idx + deltaRow));
      if (targetIdx !== idx) {
        const nextList = [...stickers];
        const [moved] = nextList.splice(idx, 1);
        nextList.splice(targetIdx, 0, moved);
        commitBlueprint({ ...blueprint, stickers: nextList });
        return;
      }
    }
    commitBlueprint({
      ...blueprint,
      stickers: stickers.map(st =>
        st.sticker_id === stickerId
          ? { ...st, y_pct: Number(Math.max(8, Math.min(82, st.y_pct + deltaRow * 10)).toFixed(1)) }
          : st,
      ),
    });
  }

  function handleUpdateStickerTiming(stickerId: string, startSec: number, endSec: number) {
    commitBlueprint({
      ...blueprint,
      stickers: stickers.map(st => {
        if (st.sticker_id !== stickerId) return st;
        const nextStart = Math.max(0, Math.min(computedTotalDuration - 0.5, startSec));
        const nextEnd = Math.max(nextStart + 0.5, Math.min(computedTotalDuration, endSec));
        return {
          ...st,
          start_sec: Number(nextStart.toFixed(2)),
          end_sec: Number(nextEnd.toFixed(2)),
        };
      }),
    });
  }

  function handleUpdateMusicTiming(startSec: number, endSec: number) {
    const nextStart = Number(Math.max(0, Math.min(computedTotalDuration - 0.5, startSec)).toFixed(2));
    const nextEnd = Number(Math.max(nextStart + 0.5, Math.min(computedTotalDuration, endSec)).toFixed(2));
    commitBlueprint({
      ...blueprint,
      audio_mix: {
        ...blueprint.audio_mix,
        bg_music: {
          ...blueprint.audio_mix.bg_music,
          start_sec: nextStart,
          end_sec: nextEnd,
        },
      },
    });
  }

  function handleMoveSfxEvent(eventId: string, nextAtSec: number, nextEndSec?: number) {
    const clampedAt = Number(Math.max(0, Math.min(computedTotalDuration - 0.25, nextAtSec)).toFixed(2));
    commitBlueprint({
      ...blueprint,
      sfx_events: sfxEvents.map(ev =>
        ev.event_id === eventId
          ? {
              ...ev,
              at_sec: clampedAt,
              duration_sec:
                typeof nextEndSec === 'number'
                  ? Number(Math.max(0.3, Math.min(computedTotalDuration - clampedAt, nextEndSec - clampedAt)).toFixed(2))
                  : ev.duration_sec,
            }
          : ev,
      ),
    });
  }

  function handleUpdateSticker(stickerId: string, patch: Partial<StickerOverlay>) {
    commitBlueprint({
      ...blueprint,
      stickers: stickers.map(st => (st.sticker_id === stickerId ? { ...st, ...patch } : st)),
    });
  }

  function handleRemoveSticker(id: string) {
    if (selectedStickerId === id) {
      setSelectedStickerId(null);
    }
    commitBlueprint({
      ...blueprint,
      stickers: stickers.filter(s => s.sticker_id !== id),
    });
  }

  async function handleImportPipMedia() {
    try {
      const res = await launchImageLibrary({
        mediaType: 'mixed',
        selectionLimit: 1,
        includeExtra: true,
      });
      if (res.didCancel) return;
      const asset = (res.assets ?? []).find(a => Boolean(a.uri));
      if (!asset?.uri) return;
      const start = Number(Math.max(0, currentTime).toFixed(2));
      const end = Number(Math.min(computedTotalDuration, start + 5.0).toFixed(2));
      const newId = `pip_${Date.now().toString().slice(-4)}`;
      const nameClean = (asset.fileName || 'Gallery Cutout').replace(/\.[^.]+$/, '').slice(0, 14);
      const nextPip: PipOverlayItem = {
        pip_id: newId,
        label: nameClean || 'PIP Media',
        shape: 'rounded',
        local_uri: asset.uri,
        animation: 'pop',
        x_pct: 74,
        y_pct: 22,
        scale: 1.0,
        opacity: 1.0,
        border_color: '#ffffff',
        border_width: 2,
        rotation_deg: 0,
        flip_h: false,
        flip_v: false,
        muted: true,
        shadow: true,
        start_sec: start,
        end_sec: Math.max(start + 1.0, end),
      };
      commitBlueprint({
        ...blueprint,
        pip_overlays: [...pipOverlays, nextPip],
      });
      setSelectedPipId(newId);
    } catch {
      // Ignore canceled picker errors
    }
  }

  function handleAddPipOverlay(
    shapeOverride: 'rounded' | 'circle' | 'rect' | 'pill' | 'diamond' | 'heart' = 'rounded',
    presetOpts?: { x_pct?: number; y_pct?: number; scale?: number; label?: string; source_clip_id?: string },
  ) {
    const start = Number(Math.max(0, currentTime).toFixed(2));
    const end = Number(Math.min(computedTotalDuration, start + 5.0).toFixed(2));
    const newId = `pip_${Date.now().toString().slice(-4)}`;
    const defaultSrcClip =
      presetOpts?.source_clip_id ??
      (activeVideoSegments.length > 1
        ? activeVideoSegments[1]?.clip_id
        : selectedSegment?.clip_id ?? firstClipId);
    const nextPip: PipOverlayItem = {
      pip_id: newId,
      label: presetOpts?.label ?? `PIP ${pipOverlays.length + 1}`,
      shape: shapeOverride,
      source_clip_id: defaultSrcClip || undefined,
      x_pct: presetOpts?.x_pct ?? (shapeOverride === 'pill' ? 28 : 74),
      y_pct: presetOpts?.y_pct ?? 22,
      scale: presetOpts?.scale ?? 1.0,
      opacity: 1.0,
      border_color: '#ffffff',
      border_width: 2,
      rotation_deg: 0,
      flip_h: false,
      flip_v: false,
      muted: true,
      shadow: true,
      start_sec: start,
      end_sec: Math.max(start + 1.0, end),
    };
    commitBlueprint({
      ...blueprint,
      pip_overlays: [...pipOverlays, nextPip],
    });
    setSelectedPipId(newId);
  }

  function handleDuplicatePip(sourcePip: PipOverlayItem) {
    const dupId = `pip_${Date.now().toString().slice(-4)}`;
    const copy: PipOverlayItem = {
      ...sourcePip,
      pip_id: dupId,
      label: `${sourcePip.label} Copy`,
      x_pct: Number(Math.max(15, Math.min(85, sourcePip.x_pct - 12)).toFixed(1)),
      y_pct: Number(Math.max(12, Math.min(82, sourcePip.y_pct + 10)).toFixed(1)),
    };
    commitBlueprint({
      ...blueprint,
      pip_overlays: [...pipOverlays, copy],
    });
    setSelectedPipId(dupId);
  }

  function openPipSplitSheet(sourcePip: PipOverlayItem) {
    const span = sourcePip.end_sec - sourcePip.start_sec;
    if (span < 0.8) {
      setEditActionHint('PIP clip must be at least 0.8s to split');
      return;
    }
    const minCut = sourcePip.start_sec + 0.35;
    const maxCut = sourcePip.end_sec - 0.35;
    const initialCut =
      currentTime > minCut && currentTime < maxCut
        ? currentTime
        : sourcePip.start_sec + span * 0.5;
    setPipSplitPointSec(Number(Math.max(minCut, Math.min(maxCut, initialCut)).toFixed(2)));
    setShowPipSplitSheet(true);
  }

  function handleSplitPip(sourcePip: PipOverlayItem, customCutSec?: number) {
    const span = sourcePip.end_sec - sourcePip.start_sec;
    if (span < 0.8) return;
    const minCut = sourcePip.start_sec + 0.35;
    const maxCut = sourcePip.end_sec - 0.35;
    const fallbackCut =
      currentTime > minCut && currentTime < maxCut
        ? currentTime
        : sourcePip.start_sec + span * 0.5;
    const cutSec = Number(
      Math.max(minCut, Math.min(maxCut, customCutSec ?? fallbackCut)).toFixed(2),
    );
    const splitId = `pip_${Date.now().toString().slice(-4)}`;
    const leftHalf: PipOverlayItem = { ...sourcePip, end_sec: cutSec };
    const rightHalf: PipOverlayItem = {
      ...sourcePip,
      pip_id: splitId,
      label: `${sourcePip.label} 2`,
      start_sec: cutSec,
    };
    commitBlueprint({
      ...blueprint,
      pip_overlays: pipOverlays.flatMap(p => (p.pip_id === sourcePip.pip_id ? [leftHalf, rightHalf] : [p])),
    });
    triggerHaptic(10);
    setSelectedPipId(splitId);
  }

  async function handleReplacePipMedia(pipId: string) {
    try {
      const res = await launchImageLibrary({
        mediaType: 'mixed',
        selectionLimit: 1,
      });
      const picked = res?.assets?.[0];
      if (!picked?.uri) return;
      handleUpdatePip(pipId, {
        local_uri: picked.uri,
        label: picked.fileName?.slice(0, 12) || 'PIP Clip',
      });
    } catch {
      // Picker cancelled or unavailable
    }
  }

  function handleUpdatePipTiming(pipId: string, startSec: number, endSec: number) {
    const clampedStart = Number(Math.max(0, Math.min(computedTotalDuration - 0.4, startSec)).toFixed(2));
    const clampedEnd = Number(Math.max(clampedStart + 0.4, Math.min(computedTotalDuration, endSec)).toFixed(2));
    handleUpdatePip(pipId, { start_sec: clampedStart, end_sec: clampedEnd });
  }

  function handleUpdatePip(pipId: string, patch: Partial<PipOverlayItem>) {
    const curBp = blueprintRef.current;
    const nextBp: CompositionBlueprint = {
      ...curBp,
      pip_overlays: (curBp.pip_overlays ?? []).map(p => (p.pip_id === pipId ? { ...p, ...patch } : p)),
    };
    blueprintRef.current = nextBp;
    commitBlueprint(nextBp);
  }

  function handleRemovePip(pipId: string) {
    if (selectedPipId === pipId) {
      setSelectedPipId(null);
    }
    commitBlueprint({
      ...blueprint,
      pip_overlays: pipOverlays.filter(p => p.pip_id !== pipId),
    });
  }

  function applyStyleToSelectedOverlay(patch: Partial<TextOverlayItem>) {
    const targetId = selectedOverlayId ?? overlays[0]?.overlay_id;
    if (!targetId) {
      const start = Number(Math.max(0, currentTime).toFixed(2));
      const end = Number(Math.min(computedTotalDuration, start + 4.0).toFixed(2));
      const newId = `ovl_${Date.now().toString().slice(-4)}`;
      const item: TextOverlayItem = {
        overlay_id: newId,
        text: 'CutClip',
        style: overlayBgStyle,
        font_style: overlayFontStyle,
        font_size: overlayFontSize,
        bg_style: overlayBgStyle,
        color_hex: overlayColor,
        opacity: 1.0,
        letter_spacing: 0,
        rotation_deg: overlayRotationDeg,
        shadow: overlayShadow,
        align: 'center',
        animation: 'none',
        start_sec: start,
        end_sec: Math.max(start + 1.0, end),
        x_pct: 50,
        y_pct: overlayPosY,
        scale: 1.0,
        ...patch,
      };
      commitBlueprint({
        ...blueprint,
        overlays: [...overlays, item],
      });
      setSelectedOverlayId(newId);
      return;
    }
    if (!selectedOverlayId) {
      setSelectedOverlayId(targetId);
    }
    commitBlueprint({
      ...blueprint,
      overlays: overlays.map(ov =>
        ov.overlay_id === targetId ? { ...ov, ...patch } : ov,
      ),
    });
  }

  function handleAddTextOverlay(labelText: string, overrideColor?: string) {
    const trimmed = labelText.trim();
    if (!trimmed) return;
    const start = Number(Math.max(0, currentTime).toFixed(2));
    const end = Number(Math.min(computedTotalDuration, start + 4.0).toFixed(2));
    const newId = `ovl_${Date.now().toString().slice(-4)}`;
    const item: TextOverlayItem = {
      overlay_id: newId,
      text: trimmed,
      style: overlayBgStyle,
      font_style: overlayFontStyle,
      font_size: overlayFontSize,
      bg_style: overlayBgStyle,
      color_hex: overrideColor ?? overlayColor,
      opacity: 1.0,
      letter_spacing: 0,
      rotation_deg: overlayRotationDeg,
      shadow: overlayShadow,
      align: 'center',
      animation: 'none',
      start_sec: start,
      end_sec: Math.max(start + 1.0, end),
      x_pct: 50,
      y_pct: overlayPosY,
      scale: 1.0,
    };
    commitBlueprint({
      ...blueprint,
      overlays: [...overlays, item],
    });
    setSelectedOverlayId(newId);
    setCustomOverlayInput('');
  }

  function handleDuplicateOverlay(sourceOv: TextOverlayItem) {
    const dupId = `ovl_dup_${Date.now().toString().slice(-4)}`;
    const copy: TextOverlayItem = {
      ...sourceOv,
      overlay_id: dupId,
      y_pct: Number(Math.max(8, Math.min(82, sourceOv.y_pct + 9)).toFixed(1)),
    };
    commitBlueprint({
      ...blueprint,
      overlays: [...overlays, copy],
    });
    setSelectedOverlayId(dupId);
  }

  function handleVerticalMoveOverlay(overlayId: string, deltaRow: number) {
    const idx = overlays.findIndex(o => o.overlay_id === overlayId);
    if (idx < 0 || deltaRow === 0) return;
    if (overlays.length > 1) {
      const targetIdx = Math.max(0, Math.min(overlays.length - 1, idx + deltaRow));
      if (targetIdx !== idx) {
        const nextList = [...overlays];
        const [moved] = nextList.splice(idx, 1);
        nextList.splice(targetIdx, 0, moved);
        commitBlueprint({ ...blueprint, overlays: nextList });
        return;
      }
    }
    commitBlueprint({
      ...blueprint,
      overlays: overlays.map(ov =>
        ov.overlay_id === overlayId
          ? { ...ov, y_pct: Number(Math.max(6, Math.min(84, ov.y_pct + deltaRow * 10)).toFixed(1)) }
          : ov,
      ),
    });
  }

  function handleUpdateOverlayTiming(overlayId: string, patch: Partial<TextOverlayItem>) {
    commitBlueprint({
      ...blueprint,
      overlays: overlays.map(ov => {
        if (ov.overlay_id !== overlayId) return ov;
        const nextStart = Math.max(0, Math.min(computedTotalDuration - 0.5, patch.start_sec ?? ov.start_sec));
        const nextEnd = Math.max(nextStart + 0.5, Math.min(computedTotalDuration, patch.end_sec ?? ov.end_sec));
        return {
          ...ov,
          ...patch,
          start_sec: Number(nextStart.toFixed(2)),
          end_sec: Number(nextEnd.toFixed(2)),
        };
      }),
    });
  }

  function handleRemoveOverlay(id: string) {
    if (selectedOverlayId === id) {
      setSelectedOverlayId(null);
    }
    commitBlueprint({
      ...blueprint,
      overlays: overlays.filter(o => o.overlay_id !== id),
    });
  }

  function handleSelectSfx(sfx: { id: string | null; label: string }) {
    if (!selectedSegment) return;
    const nextEvents: SfxEvent[] = sfx.id
      ? [
          ...sfxEvents.filter(e => Math.abs(e.at_sec - currentTime) > 0.35),
          {
            event_id: `sfx_${Date.now().toString().slice(-4)}`,
            sfx_id: sfx.id,
            label: sfx.label,
            at_sec: Number(currentTime.toFixed(2)),
            volume: 0.9,
          },
        ]
      : sfxEvents;

    commitBlueprint({
      ...blueprint,
      timeline_segments: blueprint.timeline_segments.map(s =>
        s.segment_id === selectedSegment.segment_id ? { ...s, sfx_cue: sfx.id } : s,
      ),
      sfx_events: nextEvents,
    });
  }

  function handleToggleWord(wordId: string) {
    commitBlueprint({
      ...blueprint,
      captions: {
        ...blueprint.captions,
        words: blueprint.captions.words.map(w =>
          w.word_id === wordId ? { ...w, deleted: !w.deleted } : w,
        ),
      },
    });
  }

  const aspect = blueprint.canvas.aspect_ratio;
  const cropMode = activePlaybackSeg?.crop_mode ?? 'fit';
  const canvasRatioVal = parseAspectRatioValue(aspect);
  const rawStageAspect =
    cropMode && cropMode !== 'fill' && cropMode !== 'fit' && cropMode !== 'free'
      ? parseAspectRatioValue(cropMode)
      : canvasRatioVal;
  const stageAspect = Math.max(0.35, Math.min(2.6, Number.isFinite(rawStageAspect) && rawStageAspect > 0 ? rawStageAspect : 9 / 16));
  const computedStageBox = (() => {
    if (viewportSize.width <= 20 || viewportSize.height <= 20) return null;
    const availW = Math.max(120, viewportSize.width - 4);
    const availH = Math.max(100, viewportSize.height - 4);
    let fitW = Math.round(availH * stageAspect);
    let fitH = Math.round(availH);
    if (fitW > availW) {
      fitW = Math.round(availW);
      fitH = Math.max(100, Math.round(availW / stageAspect));
    }
    fitW = Math.max(120, fitW);
    return { width: fitW, height: fitH };
  })();
  const bgSourceSeg = activeTool !== null && selectedSegment ? selectedSegment : activePlaybackSeg;
  const activeBgObj = bgSourceSeg?.clip_background ?? blueprint.canvas;
  const canvasBgColor = activeBgObj.background_hex || '#07090D';
  const canvasBgGradient = activeBgObj.background_gradient ?? null;
  const canvasBgBlur = Boolean(activeBgObj.background_blur);
  const canvasBlurAmount = activeBgObj.background_blur_amount ?? 20;
  const canvasBgPadding = livePinchPad ?? (activeBgObj.background_padding ?? 0);
  canvasBgPaddingRef.current = activeBgObj.background_padding ?? 0;
  const canvasBgPattern = activeBgObj.background_pattern ?? 'none';
  const canvasFrameStyle = blueprint.canvas.frame_style ?? 'none';
  const visualizerEnabled = (blueprint.profile.visualizer_style ?? 'none') === 'bars';

  const commitBackground = (patch: Partial<NonNullable<TimelineSegment['clip_background']>>) => {
    const nextBg = { ...activeBgObj, ...patch };
    if (applyScope === 'all' || !selectedSegment) {
      commitBlueprint({
        ...blueprint,
        canvas: {
          ...blueprint.canvas,
          ...nextBg,
        },
        timeline_segments: blueprint.timeline_segments.map(s => ({
          ...s,
          clip_background: null,
        })),
      });
    } else {
      updateSegment(selectedSegment.segment_id, { clip_background: nextBg });
    }
  };
  onPinchCommitRef.current = (nextPad: number) => {
    commitBackground({ background_padding: Math.max(0, Math.min(48, Math.round(nextPad))) });
  };

  const rotateSourceSeg = activeTool === 'rotate' && selectedSegment ? selectedSegment : activePlaybackSeg;
  const segRot = rotateSourceSeg?.rotation_deg ?? 0;
  const segFineRot = rotateSourceSeg?.fine_rotate_deg ?? 0;
  const segFlipX = rotateSourceSeg?.flip_h ? -1 : 1;
  const segFlipY = rotateSourceSeg?.flip_v ? -1 : 1;
  const zoomTargetSeg = activeTool === 'transform' && selectedSegment ? selectedSegment : activePlaybackSeg;
  const segZoom = resolveInterpolatedZoom(zoomTargetSeg, currentTime);
  const segCropZoomBase = zoomTargetSeg?.zoom_keyframes?.[0]?.scale ?? 1.0;
  const cropPanX = ((zoomTargetSeg?.crop_focal_point?.x ?? 0.5) - 0.5) * -90 * (segZoom - 1);
  const cropPanY = ((zoomTargetSeg?.crop_focal_point?.y ?? 0.35) - 0.5) * -90 * (segZoom - 1);
  const animRotInterp = animRotateDeg.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-22deg', '0deg', '22deg'],
  });

  const activeSongTitle =
    blueprint.audio_mix.bg_music.track_title || blueprint.audio_mix.bg_music.genre || 'Midnight Coffee';
  const speedTargetSeg = activeTool === 'speed' && selectedSegment ? selectedSegment : activePlaybackSeg;
  const activePlaybackSpeed = speedTargetSeg?.speed ?? 1.0;
  const brightnessVal = blueprint.profile.brightness ?? 0;
  const contrastVal = blueprint.profile.contrast ?? 1.0;
  const saturationVal = blueprint.profile.saturation ?? 1.0;
  const warmthVal = blueprint.profile.warmth ?? 0;
  const vignetteVal = blueprint.profile.vignette ?? 0;
  const matteFadeVal = blueprint.profile.fade_matte ?? 0;
  const highlightsVal = blueprint.profile.highlights ?? 0;
  const colorCurveVal = blueprint.profile.color_curve ?? {
    channel: 'rgb' as const,
    shadows: 0.25,
    midtones: 0.5,
    highlights: 0.75,
  };
  const filterHslVal = blueprint.profile.filter_hsl ?? { hue_deg: 0, sat_boost: 1.0, luma_shift: 0 };
  const maskSourceSeg = activeTool === 'mask' && selectedSegment ? selectedSegment : activePlaybackSeg;
  const activeMaskShape = maskSourceSeg?.mask_shape ?? 'none';
  const activeMaskScale = maskSourceSeg?.mask_scale ?? 1.0;
  const activeMaskInvert = Boolean(maskSourceSeg?.mask_invert);
  const activeMaskFeather = maskSourceSeg?.mask_feather ?? 0;
  const activeMaskX = maskSourceSeg?.mask_x_pct ?? 50;
  const activeMaskY = maskSourceSeg?.mask_y_pct ?? 50;
  const activeMaskRot = maskSourceSeg?.mask_rotation_deg ?? 0;
  const activeClipFadeAlpha = (() => {
    if (comparingOriginal || !activePlaybackSeg) return 1;
    const localT = Math.max(0, currentTime - activePlaybackSeg.timeline_start_sec);
    const segSpan = Math.max(0.2, activePlaybackSeg.timeline_end_sec - activePlaybackSeg.timeline_start_sec);
    const remainT = Math.max(0, segSpan - localT);
    let alpha = 1;
    if ((activePlaybackSeg.fade_in_sec ?? 0) > 0 && localT < activePlaybackSeg.fade_in_sec!) {
      alpha = Math.min(alpha, Math.max(0.15, localT / activePlaybackSeg.fade_in_sec!));
    }
    if ((activePlaybackSeg.fade_out_sec ?? 0) > 0 && remainT < activePlaybackSeg.fade_out_sec!) {
      alpha = Math.min(alpha, Math.max(0.15, remainT / activePlaybackSeg.fade_out_sec!));
    }
    return alpha;
  })();

  const activeClipOpacity = (maskSourceSeg?.opacity ?? 1.0) * activeClipFadeAlpha;
  const effectiveVideoFx = fxSourceSeg?.clip_video_fx ?? blueprint.profile.video_fx ?? 'none';
  const activeVideoFx =
    VIDEO_FX_OPTIONS.find(fx => fx.id === effectiveVideoFx) ?? VIDEO_FX_OPTIONS[0];
  const songVol = blueprint.audio_mix.bg_music.base_volume ?? 0.32;
  const voiceVol = blueprint.audio_mix.vocal_chain.volume ?? 1.0;
  const rawMusicStart = blueprint.audio_mix.bg_music.start_sec ?? 0;
  const rawMusicEnd = blueprint.audio_mix.bg_music.end_sec ?? computedTotalDuration;
  const musicStartSec = Number(Math.max(0, Math.min(computedTotalDuration - 0.5, rawMusicStart)).toFixed(2));
  const musicEndSec = Number(Math.max(musicStartSec + 0.5, Math.min(computedTotalDuration, rawMusicEnd)).toFixed(2));
  const liveMonitorEnabled = blueprint.audio_mix.live_monitor ?? true;
  const matchedSongPresetId =
    blueprint.audio_mix.bg_music.track_id ??
    SONG_LIBRARY.find(
      s =>
        s.title === blueprint.audio_mix.bg_music.track_title ||
        s.genre === blueprint.audio_mix.bg_music.genre,
    )?.id;
  const activeMusicPlaybackUri =
    blueprint.audio_mix.bg_music.genre === 'None'
      ? ''
      : blueprint.audio_mix.bg_music.local_uri ||
        resolveAudioMediaUrl(apiBase, blueprint.audio_mix.bg_music.audio_url) ||
        (apiBase && matchedSongPresetId && matchedSongPresetId !== 'none'
          ? getLibraryAudioUrl(apiBase, matchedSongPresetId)
          : '');
  const voiceSoloed = Boolean(blueprint.audio_mix.vocal_chain.solo);
  const musicSoloed = Boolean(blueprint.audio_mix.bg_music.solo);
  const voiceMutedEffective = Boolean(
    blueprint.audio_mix.vocal_chain.mute || (musicSoloed && !voiceSoloed),
  );
  const musicMutedEffective = Boolean(
    blueprint.audio_mix.bg_music.mute || (voiceSoloed && !musicSoloed),
  );
  const speechAudibleNow =
    !voiceMutedEffective && (activePlaybackSeg?.volume ?? 1) > 0.05;
  const effectiveMusicPlaybackVol =
    (blueprint.audio_mix.bg_music.duck_enabled ?? true) && speechAudibleNow
      ? blueprint.audio_mix.bg_music.ducked_volume ?? Math.min(songVol, 0.12)
      : songVol;
  const musicPausedNow =
    paused ||
    musicMutedEffective ||
    !liveMonitorEnabled ||
    isHighSpeedStepped ||
    isReversedPreview ||
    currentTime < musicStartSec - 0.05 ||
    currentTime > musicEndSec + 0.05;
  const activeAudioCue = sfxEvents.find(ev => {
    const dur = ev.duration_sec ?? 2.2;
    return currentTime >= ev.at_sec - 0.05 && currentTime <= ev.at_sec + dur;
  });
  const activeAudioCueUri = activeAudioCue
    ? activeAudioCue.local_uri ||
      resolveAudioMediaUrl(apiBase, activeAudioCue.audio_url) ||
      (apiBase && activeAudioCue.sfx_id && activeAudioCue.sfx_id !== 'voiceover_rec'
        ? getSfxAudioUrl(apiBase, activeAudioCue.sfx_id)
        : '')
    : '';
  const videoSource = useMemo(
    () => (effectiveVideoUrl ? { uri: effectiveVideoUrl } : undefined),
    [effectiveVideoUrl],
  );
  const musicSource = useMemo(
    () => (activeMusicPlaybackUri ? { uri: activeMusicPlaybackUri } : undefined),
    [activeMusicPlaybackUri],
  );
  const sfxSource = useMemo(
    () => (activeAudioCueUri ? { uri: activeAudioCueUri } : undefined),
    [activeAudioCueUri],
  );

  const maxSourceDuration = Math.max(
    blueprint.analysis_metadata.source_duration_sec ?? 0,
    ...blueprint.timeline_segments.map(s => s.source_end_sec),
    15,
  );
  // Proportional filmstrip thumbnails per active video segment
  const activeVideoSegments = useMemo(
    () => blueprint.timeline_segments.filter(s => !s.excluded_by_user),
    [blueprint.timeline_segments],
  );
  const parallelContentWidth = Math.max(
    220,
    timelineViewportWidth * timelineZoom,
    activeVideoSegments.length * 108 + 56,
  );
  const playheadX = Math.max(
    0,
    Math.min(parallelContentWidth - 2, (currentTime / Math.max(0.5, computedTotalDuration)) * parallelContentWidth),
  );
  const rulerTicks = useMemo(
    () => [0, 0.25, 0.5, 0.75, 1].map(f => Number((computedTotalDuration * f).toFixed(1))),
    [computedTotalDuration],
  );
  const isAiPromptProject = blueprint.analysis_metadata.whisper_backend === 'ai-prompt-storyboard';
  const segmentThumbMap = useMemo(() => {
    const map: Record<string, string[]> = {};
    const totalSegs = blueprint.timeline_segments.length;
    const maxPerSeg = totalSegs > 8 ? 2 : 4;
    blueprint.timeline_segments.forEach(seg => {
      const srcDur = Math.max(0.5, seg.source_end_sec - seg.source_start_sec);
      const count = totalSegs > 8 ? 2 : Math.min(maxPerSeg, Math.max(2, Math.ceil(srcDur / 3.0)));
      const uris: string[] = [];
      const cid = seg.clip_id || firstClipId;
      const isPendingSync = Boolean(localClipUris?.[cid]) && !uploadedClipIds?.[cid];
      for (let i = 0; i < count; i++) {
        const sampleT = Number((seg.source_start_sec + (srcDur * (i + 0.5)) / count).toFixed(2));
        uris.push(!isPendingSync && apiBase && projectId && cid ? getClipFrameUrl(apiBase, projectId, cid, sampleT) : '');
      }
      map[seg.segment_id] = uris;
    });
    return map;
  }, [blueprint.timeline_segments, apiBase, projectId, firstClipId, localClipUris, uploadedClipIds]);

  const selectedCid = selectedSegment?.clip_id || firstClipId;
  const selectedPendingSync = Boolean(localClipUris?.[selectedCid]) && !uploadedClipIds?.[selectedCid];
  const sampleThumbUrl = selectedPendingSync
    ? ''
    : thumbUrl(Math.max(0.4, (selectedSegment?.source_start_sec ?? 0) + 0.5), selectedSegment?.clip_id);
  const rulerStartXRef = useRef(0);
  const rulerLatestRef = useRef({ parallelContentWidth, computedTotalDuration, seekTo });
  rulerLatestRef.current = { parallelContentWidth, computedTotalDuration, seekTo };
  const rulerScrubPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 1.5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: e => {
        const cur = rulerLatestRef.current;
        const locX = e.nativeEvent.locationX ?? 0;
        rulerStartXRef.current = locX;
        const frac = Math.max(0, Math.min(1, locX / Math.max(1, cur.parallelContentWidth)));
        cur.seekTo(frac * cur.computedTotalDuration);
      },
      onPanResponderMove: (_, g) => {
        const cur = rulerLatestRef.current;
        const frac = Math.max(0, Math.min(1, (rulerStartXRef.current + g.dx) / Math.max(1, cur.parallelContentWidth)));
        cur.seekTo(frac * cur.computedTotalDuration);
      },
      onPanResponderRelease: (_, g) => {
        const cur = rulerLatestRef.current;
        const frac = Math.max(0, Math.min(1, (rulerStartXRef.current + g.dx) / Math.max(1, cur.parallelContentWidth)));
        cur.seekTo(frac * cur.computedTotalDuration);
      },
    }),
  ).current;

  const hasActiveBottomSheet = activeTool !== null && !panelExpanded && !videoCollapsed;

  return (
    <View style={styles.container}>
      {/* BIG HERO VIDEO REVIEW STAGE (Starts directly after header, zero clutter labels) */}
      <View
        style={[
          styles.stageCard,
          styles.flexOne,
          !fullscreenPreview && { minHeight: 240 },
        ]}
      >

        <View
          testID="video-stage-viewport"
          onLayout={e => {
            const { width, height } = e.nativeEvent.layout;
            if (width > 20 && height > 20) {
              setViewportSize(prev =>
                Math.abs(prev.width - width) > 2 || Math.abs(prev.height - height) > 2
                  ? { width, height }
                  : prev,
              );
            }
          }}
          {...stageViewportPan.panHandlers}
          style={[
            styles.stageViewportWrap,
            styles.flexOne,
            !fullscreenPreview && { minHeight: 220, width: '100%' },
            showTourModal && tourStep === 3 && styles.tourHighlightRing,
          ]}
        >
          <View
            testID="video-stage-frame"
            onLayout={e => {
              const { width, height } = e.nativeEvent.layout;
              if (width > 20 && height > 20) {
                setStageSize({ width, height });
              }
            }}
            style={[
              styles.videoFrame,
              computedStageBox
                ? { width: computedStageBox.width, height: computedStageBox.height }
                : styles.videoFrameAutoFill,
              !computedStageBox && { aspectRatio: stageAspect },
              { backgroundColor: canvasBgColor },
              !comparingOriginal && canvasFrameStyle === 'rounded' && styles.frameRounded,
              !comparingOriginal && canvasFrameStyle === 'neon' && styles.frameNeon,
              !comparingOriginal && canvasFrameStyle === 'polaroid' && styles.framePolaroid,
              !comparingOriginal && canvasFrameStyle === 'cinema' && styles.frameCinema,
            ]}
          >
            {!comparingOriginal && !canvasBgBlur && canvasBgGradient && canvasBgGradient.length >= 2 ? (() => {
              const matchedAesthetic = CANVAS_BG_PRESETS.find(
                p =>
                  p.wallpaperOrbs &&
                  p.gradient &&
                  p.gradient[0] === canvasBgGradient[0] &&
                  p.gradient[1] === canvasBgGradient[1],
              );
              return (
                <View testID="stage-bg-gradient" pointerEvents="none" style={[StyleSheet.absoluteFill, { flexDirection: 'column', overflow: 'hidden' }]}>
                  {Array.from({ length: 16 }, (_, idx) => {
                    const t = idx / 15;
                    const parse = (h: string) => {
                      const c = h.replace('#', '');
                      return [
                        parseInt(c.slice(0, 2), 16) || 0,
                        parseInt(c.slice(2, 4), 16) || 0,
                        parseInt(c.slice(4, 6), 16) || 0,
                      ];
                    };
                    const [r1, g1, b1] = parse(canvasBgGradient[0]);
                    const [r2, g2, b2] = parse(canvasBgGradient[1]);
                    const r = Math.round(r1 + (r2 - r1) * t);
                    const g = Math.round(g1 + (g2 - g1) * t);
                    const b = Math.round(b1 + (b2 - b1) * t);
                    return (
                      <View
                        key={idx}
                        style={{ flex: 1, backgroundColor: `rgb(${r},${g},${b})` }}
                      />
                    );
                  })}
                  {matchedAesthetic?.wallpaperOrbs?.map((orb, oIdx) => (
                    <View
                      key={`orb_${oIdx}`}
                      style={{
                        position: 'absolute',
                        top: orb.top as `${number}%`,
                        left: orb.left as `${number}%`,
                        width: orb.size,
                        height: orb.size,
                        borderRadius: orb.size / 2,
                        backgroundColor: orb.color,
                        opacity: orb.opacity,
                      }}
                    />
                  ))}
                  {matchedAesthetic?.wallpaperArt === 'mountains' && (
                    <>
                      <View style={{ position: 'absolute', top: '16%', right: '18%', width: 64, height: 64, borderRadius: 32, backgroundColor: '#fde68a', opacity: 0.72 }} />
                      <View style={{ position: 'absolute', bottom: -60, left: -20, width: 240, height: 240, backgroundColor: 'rgba(15,23,42,0.55)', transform: [{ rotate: '45deg' }] }} />
                      <View style={{ position: 'absolute', bottom: -80, right: -30, width: 260, height: 260, backgroundColor: 'rgba(2,6,23,0.65)', transform: [{ rotate: '45deg' }] }} />
                    </>
                  )}
                  {matchedAesthetic?.wallpaperArt === 'moon_stars' && (
                    <>
                      <View style={{ position: 'absolute', top: '14%', right: '16%', width: 52, height: 52, borderRadius: 26, backgroundColor: '#fef9c3', opacity: 0.85 }} />
                      <View style={{ position: 'absolute', top: '12%', right: '12%', width: 46, height: 46, borderRadius: 23, backgroundColor: matchedAesthetic.gradient?.[0] ?? '#1e1b4b' }} />
                      {[
                        { top: '22%', left: '18%', s: 5 },
                        { top: '34%', left: '42%', s: 4 },
                        { top: '18%', left: '62%', s: 6 },
                        { top: '52%', left: '24%', s: 4 },
                        { top: '64%', left: '72%', s: 5 },
                      ].map((st, si) => (
                        <View key={`st_${si}`} style={{ position: 'absolute', top: st.top as `${number}%`, left: st.left as `${number}%`, width: st.s, height: st.s, borderRadius: 9, backgroundColor: '#fef08a', opacity: 0.85 }} />
                      ))}
                    </>
                  )}
                  {matchedAesthetic?.wallpaperArt === 'retro_sun' && (
                    <>
                      <View style={{ position: 'absolute', top: '20%', alignSelf: 'center', width: 140, height: 140, borderRadius: 70, backgroundColor: '#fb923c', opacity: 0.78 }} />
                      {[0, 1, 2, 3].map(ri => (
                        <View key={`rs_${ri}`} style={{ position: 'absolute', top: `${34 + ri * 4}%`, left: '22%', right: '22%', height: 4, backgroundColor: matchedAesthetic.gradient?.[1] ?? '#881337', opacity: 0.7 }} />
                      ))}
                    </>
                  )}
                  {matchedAesthetic?.wallpaperArt === 'clouds' && (
                    <>
                      <View style={{ position: 'absolute', top: '18%', left: '12%', width: 110, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.28)' }} />
                      <View style={{ position: 'absolute', top: '14%', left: '22%', width: 64, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.26)' }} />
                      <View style={{ position: 'absolute', bottom: '20%', right: '10%', width: 130, height: 48, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.22)' }} />
                    </>
                  )}
                  {matchedAesthetic?.wallpaperArt === 'botanical' && (
                    <>
                      <View style={{ position: 'absolute', bottom: 0, alignSelf: 'center', width: 180, height: 240, borderTopLeftRadius: 90, borderTopRightRadius: 90, borderWidth: 2, borderColor: 'rgba(255,255,255,0.22)' }} />
                      <View style={{ position: 'absolute', bottom: '18%', left: '28%', width: 34, height: 70, borderRadius: 18, backgroundColor: 'rgba(110,231,183,0.28)', transform: [{ rotate: '-28deg' }] }} />
                      <View style={{ position: 'absolute', bottom: '24%', right: '26%', width: 34, height: 70, borderRadius: 18, backgroundColor: 'rgba(167,243,208,0.24)', transform: [{ rotate: '32deg' }] }} />
                    </>
                  )}
                  {matchedAesthetic?.wallpaperArt === 'bauhaus' && (
                    <>
                      <View style={{ position: 'absolute', top: '16%', left: '14%', width: 84, height: 84, borderRadius: 42, backgroundColor: 'rgba(251,191,36,0.34)' }} />
                      <View style={{ position: 'absolute', bottom: '18%', right: '14%', width: 92, height: 92, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.16)' }} />
                      <View style={{ position: 'absolute', top: '44%', right: '24%', width: 56, height: 56, borderRadius: 28, borderWidth: 3, borderColor: 'rgba(255,255,255,0.35)' }} />
                    </>
                  )}
                  {matchedAesthetic?.wallpaperArt === 'prism' && (
                    <>
                      <View style={{ position: 'absolute', top: '18%', left: '-20%', width: '140%', height: 26, backgroundColor: 'rgba(34,211,238,0.28)', transform: [{ rotate: '-28deg' }] }} />
                      <View style={{ position: 'absolute', top: '34%', left: '-20%', width: '140%', height: 18, backgroundColor: 'rgba(236,72,153,0.28)', transform: [{ rotate: '-28deg' }] }} />
                    </>
                  )}
                  {matchedAesthetic?.wallpaperArt === 'sakura' && (
                    <>
                      {[
                        { top: '16%', left: '18%', r: '25deg' },
                        { top: '28%', left: '66%', r: '-35deg' },
                        { top: '54%', left: '24%', r: '55deg' },
                        { top: '72%', left: '62%', r: '-15deg' },
                      ].map((pt, pi) => (
                        <View key={`sk_${pi}`} style={{ position: 'absolute', top: pt.top as `${number}%`, left: pt.left as `${number}%`, width: 18, height: 10, borderRadius: 9, backgroundColor: '#fbcfe8', opacity: 0.7, transform: [{ rotate: pt.r }] }} />
                      ))}
                    </>
                  )}
                </View>
              );
            })() : null}
            {!comparingOriginal && canvasBgBlur ? (() => {
              const liveBlurFrameUri =
                (!isBlankPreview &&
                  (sampleThumbUrl || thumbUrl(0, activePlaybackSeg?.clip_id || firstClipId))) ||
                '';
              const blurIntensityAlpha = Math.min(0.45, Math.max(0.14, canvasBlurAmount / 90));
              return (
                <View testID="stage-bg-blur" pointerEvents="none" style={StyleSheet.absoluteFill}>
                  <View style={[styles.gradStopTop, { backgroundColor: '#1e293b', opacity: 0.9 }]} />
                  <View style={[styles.gradStopBottom, { backgroundColor: '#0f172a', opacity: 0.95 }]} />
                  {liveBlurFrameUri ? (
                    <Image
                      testID="stage-bg-blur-img"
                      fadeDuration={0}
                      pointerEvents="none"
                      source={{ uri: liveBlurFrameUri }}
                      blurRadius={Math.max(4, Math.min(35, Math.round(canvasBlurAmount * 0.85)))}
                      style={[
                        StyleSheet.absoluteFill,
                        { opacity: 0.94, transform: [{ scale: 1.16 }] },
                      ]}
                      resizeMode="cover"
                    />
                  ) : (
                    <View
                      testID="stage-bg-blur-fallback"
                      style={[
                        StyleSheet.absoluteFill,
                        { backgroundColor: 'rgba(148,163,184,0.22)' },
                      ]}
                    />
                  )}
                  <View
                    style={[
                      StyleSheet.absoluteFill,
                      { backgroundColor: `rgba(7,9,13,${blurIntensityAlpha.toFixed(2)})` },
                    ]}
                  />
                </View>
              );
            })() : null}
            {!comparingOriginal && canvasBgPattern !== 'none' && (
              <View
                testID={`stage-bg-pattern-${canvasBgPattern}`}
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  { overflow: 'hidden' },
                  canvasBgPattern === 'grid' && styles.patternGrid,
                  canvasBgPattern === 'dots' && styles.patternDots,
                  canvasBgPattern === 'stripes' && styles.patternStripes,
                  canvasBgPattern === 'vignette_glow' && styles.patternGlow,
                ]}
              >
                {(canvasBgPattern === 'dots' || canvasBgPattern === 'polka') && (
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', alignContent: 'space-around', padding: 8 }}>
                    {Array.from({ length: 48 }, (_, i) => (
                      <View
                        key={i}
                        style={{
                          width: canvasBgPattern === 'polka' ? 14 : 6,
                          height: canvasBgPattern === 'polka' ? 14 : 6,
                          borderRadius: 99,
                          margin: canvasBgPattern === 'polka' ? 12 : 10,
                          backgroundColor: canvasBgPattern === 'polka' ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.22)',
                        }}
                      />
                    ))}
                  </View>
                )}
                {canvasBgPattern === 'grid' && (
                  <View style={StyleSheet.absoluteFill}>
                    {Array.from({ length: 12 }, (_, i) => (
                      <View key={`h_${i}`} style={{ position: 'absolute', left: 0, right: 0, top: `${(i + 1) * 8}%`, height: 1, backgroundColor: 'rgba(255,255,255,0.12)' }} />
                    ))}
                    {Array.from({ length: 8 }, (_, i) => (
                      <View key={`v_${i}`} style={{ position: 'absolute', top: 0, bottom: 0, left: `${(i + 1) * 11}%`, width: 1, backgroundColor: 'rgba(255,255,255,0.12)' }} />
                    ))}
                  </View>
                )}
                {canvasBgPattern === 'checker' && (
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap' }}>
                    {Array.from({ length: 64 }, (_, i) => {
                      const row = Math.floor(i / 8);
                      const col = i % 8;
                      const light = (row + col) % 2 === 0;
                      return (
                        <View
                          key={i}
                          style={{
                            width: '12.5%',
                            height: '12.5%',
                            backgroundColor: light ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.18)',
                          }}
                        />
                      );
                    })}
                  </View>
                )}
                {(canvasBgPattern === 'stripes' || canvasBgPattern === 'crosshatch' || canvasBgPattern === 'chevron') && (
                  <View style={StyleSheet.absoluteFill}>
                    {Array.from({ length: 16 }, (_, i) => (
                      <View
                        key={`s1_${i}`}
                        style={{
                          position: 'absolute',
                          left: -80,
                          right: -80,
                          top: i * 38 - 40,
                          height: canvasBgPattern === 'stripes' ? 10 : 2,
                          backgroundColor: 'rgba(255,255,255,0.14)',
                          transform: [{ rotate: canvasBgPattern === 'chevron' ? (i % 2 === 0 ? '25deg' : '-25deg') : '-35deg' }],
                        }}
                      />
                    ))}
                    {canvasBgPattern === 'crosshatch' &&
                      Array.from({ length: 16 }, (_, i) => (
                        <View
                          key={`s2_${i}`}
                          style={{
                            position: 'absolute',
                            left: -80,
                            right: -80,
                            top: i * 38 - 40,
                            height: 2,
                            backgroundColor: 'rgba(255,255,255,0.12)',
                            transform: [{ rotate: '35deg' }],
                          }}
                        />
                      ))}
                  </View>
                )}
                {canvasBgPattern === 'mirrors' && (
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', alignContent: 'space-around', padding: 12 }}>
                    {Array.from({ length: 24 }, (_, i) => (
                      <View
                        key={i}
                        style={{
                          width: 24,
                          height: 24,
                          margin: 10,
                          borderWidth: 1.5,
                          borderColor: 'rgba(255,255,255,0.45)',
                          backgroundColor: i % 3 === 0 ? 'rgba(56,189,248,0.22)' : 'rgba(255,255,255,0.12)',
                          transform: [{ rotate: '45deg' }],
                        }}
                      />
                    ))}
                  </View>
                )}
                {canvasBgPattern === 'terrazzo' && (
                  <View style={StyleSheet.absoluteFill}>
                    {[
                      { top: '8%', left: '12%', w: 22, h: 14, c: '#f43f5e', r: '25deg' },
                      { top: '18%', left: '68%', w: 18, h: 18, c: '#0ea5e9', r: '-15deg' },
                      { top: '34%', left: '28%', w: 26, h: 12, c: '#f59e0b', r: '42deg' },
                      { top: '48%', left: '76%', w: 20, h: 16, c: '#10b981', r: '-32deg' },
                      { top: '65%', left: '16%', w: 24, h: 14, c: '#8b5cf6', r: '18deg' },
                      { top: '78%', left: '58%', w: 18, h: 20, c: '#ec4899', r: '-40deg' },
                      { top: '88%', left: '32%', w: 22, h: 12, c: '#0284c7', r: '12deg' },
                    ].map((chip, i) => (
                      <View
                        key={i}
                        style={{
                          position: 'absolute',
                          top: chip.top as `${number}%`,
                          left: chip.left as `${number}%`,
                          width: chip.w,
                          height: chip.h,
                          borderRadius: 4,
                          backgroundColor: chip.c,
                          opacity: 0.72,
                          transform: [{ rotate: chip.r }],
                        }}
                      />
                    ))}
                  </View>
                )}
                {canvasBgPattern === 'waves' && (
                  <View style={{ flex: 1, justifyContent: 'space-evenly' }}>
                    {Array.from({ length: 8 }, (_, i) => (
                      <View
                        key={i}
                        style={{
                          height: 28,
                          borderRadius: 99,
                          marginHorizontal: -20,
                          backgroundColor: i % 2 === 0 ? 'rgba(56,189,248,0.22)' : 'rgba(14,165,233,0.12)',
                          transform: [{ rotate: i % 2 === 0 ? '4deg' : '-4deg' }],
                        }}
                      />
                    ))}
                  </View>
                )}
                {canvasBgPattern === 'scanlines' && (
                  <View style={{ flex: 1, justifyContent: 'space-between' }}>
                    {Array.from({ length: 40 }, (_, i) => (
                      <View key={i} style={{ height: 2, backgroundColor: 'rgba(255,255,255,0.1)' }} />
                    ))}
                  </View>
                )}
                {(canvasBgPattern === 'grain' || canvasBgPattern === 'noise') && (
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', alignContent: 'space-around' }}>
                    {Array.from({ length: 90 }, (_, i) => (
                      <View
                        key={i}
                        style={{
                          width: 3,
                          height: 3,
                          borderRadius: 1.5,
                          margin: 6,
                          backgroundColor:
                            canvasBgPattern === 'noise'
                              ? i % 3 === 0
                                ? 'rgba(165,180,252,0.35)'
                                : 'rgba(244,114,182,0.3)'
                              : i % 2 === 0
                                ? 'rgba(255,255,255,0.2)'
                                : 'rgba(0,0,0,0.35)',
                        }}
                      />
                    ))}
                  </View>
                )}
                {(canvasBgPattern === 'paper' || canvasBgPattern === 'canvas' || canvasBgPattern === 'linen') && (
                  <View style={StyleSheet.absoluteFill}>
                    {Array.from({ length: 20 }, (_, i) => (
                      <View
                        key={`p_${i}`}
                        style={{
                          position: 'absolute',
                          left: 0,
                          right: 0,
                          top: `${i * 5}%`,
                          height: 1,
                          backgroundColor: 'rgba(68,64,60,0.12)',
                        }}
                      />
                    ))}
                    {canvasBgPattern !== 'linen' &&
                      Array.from({ length: 14 }, (_, i) => (
                        <View
                          key={`pv_${i}`}
                          style={{
                            position: 'absolute',
                            top: 0,
                            bottom: 0,
                            left: `${i * 7}%`,
                            width: 1,
                            backgroundColor: 'rgba(68,64,60,0.1)',
                          }}
                        />
                      ))}
                  </View>
                )}
                {canvasBgPattern === 'concrete' && (
                  <View style={StyleSheet.absoluteFill}>
                    {[
                      { top: '14%', left: '10%', w: 120, r: '-18deg' },
                      { top: '42%', left: '35%', w: 160, r: '24deg' },
                      { top: '72%', left: '18%', w: 140, r: '-12deg' },
                    ].map((c, i) => (
                      <View
                        key={i}
                        style={{
                          position: 'absolute',
                          top: c.top as `${number}%`,
                          left: c.left as `${number}%`,
                          width: c.w,
                          height: 2,
                          backgroundColor: 'rgba(255,255,255,0.18)',
                          transform: [{ rotate: c.r }],
                        }}
                      />
                    ))}
                  </View>
                )}
                {canvasBgPattern === 'marble' && (
                  <View style={StyleSheet.absoluteFill}>
                    {[
                      { top: '10%', left: '-10%', w: '120%', h: 4, r: '22deg', op: 0.2 },
                      { top: '45%', left: '-10%', w: '120%', h: 6, r: '-18deg', op: 0.16 },
                      { top: '76%', left: '-10%', w: '120%', h: 3, r: '14deg', op: 0.22 },
                    ].map((v, i) => (
                      <View
                        key={i}
                        style={{
                          position: 'absolute',
                          top: v.top as `${number}%`,
                          left: v.left as `${number}%`,
                          width: v.w as `${number}%`,
                          height: v.h,
                          backgroundColor: `rgba(100,116,139,${v.op})`,
                          transform: [{ rotate: v.r }],
                        }}
                      />
                    ))}
                  </View>
                )}
                {(canvasBgPattern === 'brushed' || canvasBgPattern === 'wood') && (
                  <View style={{ flex: 1, justifyContent: 'space-evenly' }}>
                    {Array.from({ length: 24 }, (_, i) => (
                      <View
                        key={i}
                        style={{
                          height: canvasBgPattern === 'wood' ? 3 : 1.5,
                          backgroundColor:
                            canvasBgPattern === 'wood'
                              ? i % 3 === 0
                                ? 'rgba(120,53,15,0.45)'
                                : 'rgba(217,119,6,0.2)'
                              : i % 2 === 0
                                ? 'rgba(255,255,255,0.16)'
                                : 'rgba(255,255,255,0.06)',
                        }}
                      />
                    ))}
                  </View>
                )}
                {canvasBgPattern === 'frosted' && (
                  <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(255,255,255,0.14)' }]} />
                )}
                {canvasBgPattern === 'diamonds' && (
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', alignContent: 'space-around', padding: 10 }}>
                    {Array.from({ length: 24 }, (_, i) => (
                      <View
                        key={i}
                        style={{
                          width: 22,
                          height: 22,
                          margin: 10,
                          backgroundColor: i % 2 === 0 ? 'rgba(167,139,250,0.34)' : 'rgba(232,121,249,0.22)',
                          transform: [{ rotate: '45deg' }],
                        }}
                      />
                    ))}
                  </View>
                )}
                {canvasBgPattern === 'stars' && (
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', alignContent: 'space-around', padding: 12 }}>
                    {Array.from({ length: 36 }, (_, i) => (
                      <View
                        key={i}
                        style={{
                          width: i % 3 === 0 ? 6 : 3,
                          height: i % 3 === 0 ? 6 : 3,
                          borderRadius: 99,
                          margin: 14,
                          backgroundColor: i % 4 === 0 ? '#fde047' : '#e0f2fe',
                          opacity: i % 2 === 0 ? 0.85 : 0.45,
                        }}
                      />
                    ))}
                  </View>
                )}
                {canvasBgPattern === 'confetti' && (
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', alignContent: 'space-around', padding: 8 }}>
                    {Array.from({ length: 32 }, (_, i) => {
                      const colors = ['#f43f5e', '#0ea5e9', '#f59e0b', '#10b981', '#a855f7'];
                      return (
                        <View
                          key={i}
                          style={{
                            width: i % 2 === 0 ? 12 : 6,
                            height: 5,
                            borderRadius: 2,
                            margin: 10,
                            backgroundColor: colors[i % colors.length],
                            opacity: 0.75,
                            transform: [{ rotate: `${(i * 37) % 180}deg` }],
                          }}
                        />
                      );
                    })}
                  </View>
                )}
                {(canvasBgPattern === 'hexagons' || canvasBgPattern === 'triangles' || canvasBgPattern === 'zigzag' || canvasBgPattern === 'circuit' || canvasBgPattern === 'hearts') && (
                  <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', alignContent: 'space-around', padding: 10 }}>
                    {Array.from({ length: 24 }, (_, i) => (
                      <View
                        key={i}
                        style={{
                          width: 22,
                          height: 22,
                          margin: 10,
                          borderRadius: canvasBgPattern === 'hearts' ? 11 : canvasBgPattern === 'hexagons' ? 6 : 2,
                          borderWidth: 2,
                          borderColor:
                            canvasBgPattern === 'hexagons'
                              ? 'rgba(251,191,36,0.45)'
                              : canvasBgPattern === 'circuit'
                                ? 'rgba(45,212,191,0.45)'
                                : canvasBgPattern === 'hearts'
                                  ? 'rgba(244,114,182,0.5)'
                                  : 'rgba(255,255,255,0.28)',
                          backgroundColor:
                            canvasBgPattern === 'hearts'
                              ? 'rgba(244,114,182,0.22)'
                              : canvasBgPattern === 'zigzag'
                                ? 'rgba(253,224,71,0.2)'
                                : 'transparent',
                          transform: [{ rotate: canvasBgPattern === 'triangles' ? '45deg' : '0deg' }],
                        }}
                      />
                    ))}
                  </View>
                )}
                {(canvasBgPattern === 'terracotta_clay' || canvasBgPattern === 'denim' || canvasBgPattern === 'gold_foil' || canvasBgPattern === 'holographic' || canvasBgPattern === 'sandstone' || canvasBgPattern === 'leather') && (
                  <View style={StyleSheet.absoluteFill}>
                    {Array.from({ length: 20 }, (_, i) => (
                      <View
                        key={`tx_${i}`}
                        style={{
                          position: 'absolute',
                          left: 0,
                          right: 0,
                          top: `${i * 5}%`,
                          height: canvasBgPattern === 'denim' ? 2 : 3,
                          backgroundColor:
                            canvasBgPattern === 'gold_foil'
                              ? i % 2 === 0
                                ? 'rgba(253,224,71,0.28)'
                                : 'rgba(245,158,11,0.14)'
                              : canvasBgPattern === 'holographic'
                                ? i % 3 === 0
                                  ? 'rgba(34,211,238,0.28)'
                                  : i % 3 === 1
                                    ? 'rgba(236,72,153,0.25)'
                                    : 'rgba(168,85,247,0.25)'
                                : canvasBgPattern === 'denim'
                                  ? 'rgba(147,197,253,0.16)'
                                  : 'rgba(255,255,255,0.12)',
                          transform: [{ rotate: canvasBgPattern === 'gold_foil' ? '-8deg' : '0deg' }],
                        }}
                      />
                    ))}
                  </View>
                )}
              </View>
            )}
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                {
                  top: comparingOriginal ? 0 : canvasBgPadding,
                  bottom: comparingOriginal ? 0 : canvasBgPadding,
                  left: comparingOriginal ? 0 : canvasBgPadding,
                  right: comparingOriginal ? 0 : canvasBgPadding,
                  borderRadius: !comparingOriginal && canvasBgPadding > 0 ? 10 : 0,
                  borderWidth: !comparingOriginal && canvasBgPadding > 0 ? 1 : 0,
                  borderColor: 'rgba(255,255,255,0.16)',
                  overflow: 'hidden',
                  opacity: comparingOriginal ? 1 : Math.max(0.1, Math.min(1, activeClipOpacity)),
                },
              ]}
            >
              <Animated.View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    opacity: comparingOriginal ? 1 : animOpacity,
                  transform: comparingOriginal
                    ? []
                    : [
                        { translateX: animTranslateX },
                        { translateY: animTranslateY },
                        { translateX: cropPanX },
                        { translateY: cropPanY },
                        { rotateZ: animRotInterp },
                        { scaleX: segZoom },
                        { scaleY: segZoom },
                        { scale: animScale },
                      ],
                },
              ]}
            >
              {!activeVideoFailed && isScreenActive && videoSource ? (
                <View
                  pointerEvents="none"
                  style={[
                    StyleSheet.absoluteFill,
                    isBlankPreview && { opacity: 0 },
                    !comparingOriginal && {
                      transform: [
                        { rotate: `${segRot + segFineRot}deg` },
                        { scaleX: segFlipX },
                        { scaleY: segFlipY },
                      ],
                    },
                  ]}
                >
                  <Video
                    key={`${effectiveVideoUrl}_${videoReloadKey}`}
                    ref={videoRef}
                    useTextureView={true}
                    pointerEvents="none"
                    source={videoSource}
                    style={StyleSheet.absoluteFill}
                    resizeMode={!comparingOriginal && cropMode === 'fill' ? 'cover' : 'contain'}
                    viewType={Platform.OS === 'android' ? 1 : 0}
                    controls={false}
                    focusable={false}
                    shutterColor="transparent"
                    hideShutterView
                    disableFocus
                    mixWithOthers="mix"
                    ignoreSilentSwitch="ignore"
                    bufferConfig={VIDEO_BUFFER_CONFIG}
                    progressUpdateInterval={120}
                    paused={!isScreenActive || paused || isHighSpeedStepped || isReversedPreview || isBlankPreview}
                    volume={Math.max(0, Math.min(1, voiceVol * (activePlaybackSeg?.volume ?? 1)))}
                    muted={
                      previewMuted ||
                      voiceMutedEffective ||
                      (activePlaybackSeg?.volume ?? 1) === 0 ||
                      isHighSpeedStepped ||
                      isReversedPreview ||
                      isBlankPreview
                    }
                  rate={comparingOriginal ? 1.0 : Math.min(20.0, Math.max(0.25, activePlaybackSpeed))}
                  repeat={false}
                  onError={() => {
                    pendingSeekRef.current = null;
                    if (effectiveVideoUrl) {
                      setFailedVideoUrls(prev =>
                        prev[effectiveVideoUrl] ? prev : { ...prev, [effectiveVideoUrl]: true },
                      );
                    }
                  }}
                  onLoad={() => {
                    if (effectiveVideoUrl && failedVideoUrls[effectiveVideoUrl]) {
                      setFailedVideoUrls(prev => ({ ...prev, [effectiveVideoUrl]: false }));
                    }
                    const { sourceSec } = timelineTimeToSourceTime(currentTimeRef.current);
                    if (sourceSec > 0.05) {
                      seekNativeVideo(sourceSec);
                    } else {
                      pendingSeekRef.current = null;
                    }
                  }}
                  onSeek={() => {
                    pendingSeekRef.current = null;
                  }}
                  onProgress={e => {
                    if (pausedRef.current || useSteppedPlaybackDriver) return;
                    const rawSrc = e.currentTime;
                    const pendingSeek = pendingSeekRef.current;
                    if (pendingSeek) {
                      const settled = Math.abs(rawSrc - pendingSeek.targetSec) <= 0.35;
                      const stillAtOldPos =
                        pendingSeek.fromSec !== null &&
                        Math.abs(rawSrc - pendingSeek.fromSec) <= 0.45 &&
                        !settled;
                      const expired = Date.now() - pendingSeek.startedAtMs > 2500;
                      if (stillAtOldPos && !expired) {
                        return;
                      }
                      pendingSeekRef.current = null;
                    }
                    const curSeg =
                      findPlaybackSegmentAt(activeNonExcludedSegments, currentTimeRef.current) ??
                      activePlaybackSegRef.current;
                    if (!curSeg) {
                      setCurrentTime(Math.min(computedTotalDuration, rawSrc));
                      return;
                    }
                    const activeIdx = activeNonExcludedSegments.findIndex(
                      s => s.segment_id === curSeg.segment_id,
                    );
                    if (rawSrc >= curSeg.source_end_sec - 0.08) {
                      const focusedRange = focusedClipRangeRef.current();
                      if (focusedRange && curSeg.timeline_end_sec >= focusedRange.end - 0.05) {
                        const { sourceSec: loopSrc } = timelineToSourceRef.current(focusedRange.start);
                        pendingSeekRef.current = {
                          targetSec: loopSrc,
                          fromSec: rawSrc,
                          startedAtMs: Date.now(),
                        };
                        seekTo(focusedRange.start);
                        return;
                      }
                      const nextSeg =
                        activeIdx >= 0 ? activeNonExcludedSegments[activeIdx + 1] : undefined;
                      if (nextSeg) {
                        currentTimeRef.current = nextSeg.timeline_start_sec;
                        setCurrentTime(nextSeg.timeline_start_sec);
                        const sameClip =
                          (nextSeg.clip_id || firstClipId) === (curSeg.clip_id || firstClipId);
                        if (
                          sameClip &&
                          (nextSeg.source_start_sec < curSeg.source_end_sec - 0.05 ||
                            Math.abs(nextSeg.source_start_sec - rawSrc) > 0.18)
                        ) {
                          seekNativeVideo(nextSeg.source_start_sec, rawSrc);
                        } else if (!sameClip) {
                          pendingSeekRef.current = {
                            targetSec: nextSeg.source_start_sec,
                            fromSec: rawSrc,
                            startedAtMs: Date.now(),
                          };
                        }
                        return;
                      }
                      seekTo(0);
                      return;
                    }
                    const nextTimeline = sourceTimeToTimelineTime(rawSrc, curSeg);
                    const focusedRange = focusedClipRangeRef.current();
                    if (focusedRange && nextTimeline >= focusedRange.end - 0.08) {
                      const { sourceSec: loopSrc } = timelineToSourceRef.current(focusedRange.start);
                      pendingSeekRef.current = {
                        targetSec: loopSrc,
                        fromSec: rawSrc,
                        startedAtMs: Date.now(),
                      };
                      seekTo(focusedRange.start);
                      return;
                    }
                    const nowMs = Date.now();
                    const isJest = Boolean(
                      (globalThis as { process?: { env?: Record<string, string> } }).process?.env?.JEST_WORKER_ID,
                    );
                    if (
                      Math.abs(nextTimeline - currentTimeRef.current) >= 0.08 &&
                      (isJest || nowMs - lastProgressCommitMsRef.current >= 100)
                    ) {
                      lastProgressCommitMsRef.current = nowMs;
                      currentTimeRef.current = nextTimeline;
                      if (isJest) {
                        setCurrentTime(prev => (Math.abs(prev - nextTimeline) < 0.05 ? prev : nextTimeline));
                      } else {
                        requestAnimationFrame(() => {
                          setCurrentTime(prev => (Math.abs(prev - nextTimeline) < 0.05 ? prev : nextTimeline));
                        });
                      }
                    }
                  }}
                  onEnd={() => {
                    const focusedRange = focusedClipRangeRef.current();
                    if (focusedRange) {
                      seekTo(focusedRange.start);
                      return;
                    }
                    const curSeg =
                      findPlaybackSegmentAt(activeNonExcludedSegments, currentTimeRef.current) ??
                      activePlaybackSegRef.current;
                    if (curSeg) {
                      const activeIdx = activeNonExcludedSegments.findIndex(
                        s => s.segment_id === curSeg.segment_id,
                      );
                      const nextSeg =
                        activeIdx >= 0 ? activeNonExcludedSegments[activeIdx + 1] : undefined;
                      if (nextSeg) {
                        const sameClip =
                          (nextSeg.clip_id || firstClipId) === (curSeg.clip_id || firstClipId);
                        seekTo(nextSeg.timeline_start_sec);
                        if (sameClip) {
                          setVideoReloadKey(k => k + 1);
                        }
                        return;
                      }
                    }
                    seekTo(0);
                    setVideoReloadKey(k => k + 1);
                  }}
                  />
                </View>
              ) : (sampleThumbUrl || activeClipId) && !isBlankPreview ? (
                <Image
                  fadeDuration={0}
                  pointerEvents="none"
                  source={{
                    uri:
                      (activeVideoFailed
                        ? thumbUrl(Math.max(0.2, Math.floor(currentTime)), activeClipId)
                        : '') ||
                      thumbUrl(Math.max(0.2, Math.floor(currentTime)), activeClipId) ||
                      sampleThumbUrl,
                  }}
                  style={StyleSheet.absoluteFill}
                  resizeMode={!comparingOriginal && cropMode === 'fill' ? 'cover' : 'contain'}
                />
              ) : null}
              </Animated.View>
              {isScreenActive && musicSource ? (
                <Video
                  ref={musicPlayerRef}
                  testID="live-bg-music-player"
                  source={musicSource}
                  paused={musicPausedNow}
                  muted={musicPausedNow || effectiveMusicPlaybackVol <= 0.01}
                  volume={Math.max(0, Math.min(1, effectiveMusicPlaybackVol))}
                  repeat={blueprint.audio_mix.bg_music.loop_song ?? true}
                  disableFocus
                  mixWithOthers="mix"
                  ignoreSilentSwitch="ignore"
                  playInBackground={false}
                  onError={() => {}}
                  onLoad={() => {
                    const mOffset = blueprint.audio_mix.bg_music.track_offset_sec ?? 0;
                    const tTarget = Math.max(0, mOffset + Math.max(0, currentTimeRef.current - musicStartSec));
                    try {
                      if (Number.isFinite(tTarget) && tTarget > 0.05 && typeof musicPlayerRef.current?.seek === 'function') {
                        musicPlayerRef.current.seek(tTarget);
                      }
                    } catch {
                      // Ignore seek timing race
                    }
                  }}
                  style={styles.hiddenAudioPlayer}
                />
              ) : null}
              {isScreenActive && sfxSource ? (
                <Video
                  key={activeAudioCue?.event_id ?? 'sfx'}
                  ref={sfxPlayerRef}
                  testID="live-sfx-audio-player"
                  source={sfxSource}
                  paused={!isScreenActive || paused || previewMuted || !liveMonitorEnabled || isHighSpeedStepped}
                  volume={Math.max(0, Math.min(1, activeAudioCue?.volume ?? 0.9))}
                  repeat={false}
                  disableFocus
                  mixWithOthers="mix"
                  ignoreSilentSwitch="ignore"
                  playInBackground={false}
                  onError={() => {}}
                  onLoad={() => {
                    const offset = Math.max(0, currentTimeRef.current - (activeAudioCue?.at_sec ?? 0));
                    try {
                      if (Number.isFinite(offset) && offset > 0.08 && typeof sfxPlayerRef.current?.seek === 'function') {
                        sfxPlayerRef.current.seek(offset);
                      }
                    } catch {
                      // Ignore seek timing race
                    }
                  }}
                  style={styles.hiddenAudioPlayer}
                />
              ) : null}
            </View>

            {/* Full-Frame Tap + Vertical Scroll/Swipe Catcher Over Video */}
            <View
              testID="video-stage-gesture-surface"
              collapsable={false}
              {...stageSurfacePan.panHandlers}
              style={styles.videoTapCatcher}
            >
              <Pressable
                testID="video-stage-pressable"
                collapsable={false}
                accessibilityRole="button"
                accessibilityLabel={paused ? 'Tap video to play' : 'Tap video to pause'}
                onPress={handleVideoStageTap}
                style={StyleSheet.absoluteFill}
              />
            </View>

            {/* Live LUT Color Tint & Exposure/Contrast/Saturation Overlay */}
            {!comparingOriginal && activeFilter.tint !== 'transparent' && (
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: activeFilter.tint, opacity: filterIntensity },
                ]}
              />
            )}
            {!comparingOriginal &&
              (Math.abs(filterHslVal.hue_deg) > 1 ||
                Math.abs(filterHslVal.sat_boost - 1.0) > 0.03 ||
                Math.abs(filterHslVal.luma_shift) > 0.02) && (() => {
                const hNorm = ((filterHslVal.hue_deg % 360) + 360) % 360;
                const hueCol =
                  Math.abs(filterHslVal.hue_deg) > 1
                    ? hNorm < 90
                      ? `rgba(251,146,60,${Math.min(0.22, Math.abs(filterHslVal.hue_deg) / 180)})`
                      : hNorm < 210
                        ? `rgba(52,211,153,${Math.min(0.22, Math.abs(filterHslVal.hue_deg) / 180)})`
                        : `rgba(96,165,250,${Math.min(0.22, Math.abs(filterHslVal.hue_deg) / 180)})`
                    : filterHslVal.luma_shift >= 0
                      ? `rgba(255,255,255,${Math.min(0.24, Math.abs(filterHslVal.luma_shift))})`
                      : `rgba(2,6,23,${Math.min(0.28, Math.abs(filterHslVal.luma_shift))})`;
                return (
                  <View
                    testID="stage-filter-hsl-overlay"
                    pointerEvents="none"
                    style={[StyleSheet.absoluteFill, { backgroundColor: hueCol }]}
                  />
                );
              })()}
            {!comparingOriginal && activeVideoFx.tint !== 'transparent' && (
              <View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, { backgroundColor: activeVideoFx.tint, opacity: fxIntensity }]}
              />
            )}
            {!comparingOriginal && effectiveVideoFx === 'vhs_98' && (
              <View testID="stage-fx-vhs_98" pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fxIntensity }]}>
                <View style={styles.vhsScanline1} />
                <View style={styles.vhsScanline2} />
                <View style={styles.vhsScanline3} />
                <View style={styles.vhsBadge}>
                  <Text style={styles.vhsBadgeText}>VHS • 98</Text>
                </View>
              </View>
            )}
            {!comparingOriginal && (effectiveVideoFx === 'glitch' || effectiveVideoFx === 'rgb_split') && (
              <View testID={`stage-fx-${effectiveVideoFx}`} pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fxIntensity }]}>
                <View style={styles.glitchBarCyan} />
                <View style={styles.glitchBarMagenta} />
              </View>
            )}
            {!comparingOriginal && (effectiveVideoFx === 'halo_bloom' || effectiveVideoFx === 'crimson_leak') && (
              <View
                testID={`stage-fx-${effectiveVideoFx}`}
                pointerEvents="none"
                style={[
                  styles.sunbeamOverlay,
                  {
                    backgroundColor: effectiveVideoFx === 'crimson_leak' ? 'rgba(244,63,94,0.22)' : 'rgba(254,249,195,0.18)',
                    opacity: fxIntensity,
                  },
                ]}
              />
            )}
            {!comparingOriginal && effectiveVideoFx === 'sparkle_bokeh' && (
              <Animated.View
                testID="stage-fx-sparkle_bokeh"
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    opacity: gifLoopVal.interpolate({
                      inputRange: [0, 0.5, 1],
                      outputRange: [0.45 * fxIntensity, 1 * fxIntensity, 0.45 * fxIntensity],
                    }),
                  },
                ]}
              >
                <Text style={[styles.sparkleStar, styles.sparklePos1]}>✦</Text>
                <Text style={[styles.sparkleStar, styles.sparklePos2]}>✧</Text>
                <Text style={[styles.sparkleStar, styles.sparklePos3]}>✦</Text>
                <Text style={[styles.sparkleStar, styles.sparklePos4]}>✧</Text>
              </Animated.View>
            )}
            {!comparingOriginal && effectiveVideoFx === 'sunbeam' && (
              <View testID="stage-fx-sunbeam" pointerEvents="none" style={[styles.sunbeamOverlay, { opacity: fxIntensity }]} />
            )}
            {!comparingOriginal && effectiveVideoFx === 'light_leak' && (
              <View testID="stage-fx-light_leak" pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fxIntensity }]}>
                <View style={styles.lightLeakTop} />
                <View style={styles.lightLeakSide} />
              </View>
            )}
            {!comparingOriginal && effectiveVideoFx === 'halation' && (
              <View testID="stage-fx-halation" pointerEvents="none" style={[styles.halationOverlay, { opacity: fxIntensity }]} />
            )}
            {!comparingOriginal && effectiveVideoFx === 'strobe_flash' && (
              <Animated.View
                testID="stage-fx-strobe_flash"
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    backgroundColor: '#ffffff',
                    opacity: gifLoopVal.interpolate({
                      inputRange: [0, 0.45, 0.55, 1],
                      outputRange: [0.02, 0.26 * fxIntensity, 0.04, 0.02],
                    }),
                  },
                ]}
              />
            )}
            {!comparingOriginal && effectiveVideoFx === 'super8_frame' && (
              <View testID="stage-fx-super8_frame" pointerEvents="none" style={[styles.super8FrameOverlay, { opacity: fxIntensity }]} />
            )}
            {!comparingOriginal && effectiveVideoFx === 'sepia_dust' && (
              <View testID="stage-fx-sepia_dust" pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fxIntensity }]}>
                <View style={styles.sepiaDustTint} />
                <Text style={[styles.dustSpeck, { top: '20%', left: '24%' }]}>·</Text>
                <Text style={[styles.dustSpeck, { top: '62%', right: '22%' }]}>•</Text>
              </View>
            )}
            {!comparingOriginal && effectiveVideoFx === 'velocity_blur' && (
              <View testID="stage-fx-velocity_blur" pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: fxIntensity }]}>
                <View style={styles.velocityBlurLeft} />
                <View style={styles.velocityBlurRight} />
              </View>
            )}
            {!comparingOriginal && effectiveVideoFx === 'cam_shake' && (
              <Animated.View
                testID="stage-fx-cam_shake"
                pointerEvents="none"
                style={[
                  styles.camShakeFrame,
                  {
                    opacity: fxIntensity,
                    transform: [
                      { translateX: gifLoopVal.interpolate({ inputRange: [0, 0.5, 1], outputRange: [-2, 2, -2] }) },
                      { translateY: gifLoopVal.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, -2, 1] }) },
                    ],
                  },
                ]}
              />
            )}
            {!comparingOriginal && effectiveVideoFx === 'cinema_bars' && (
              <View testID="stage-fx-cinema_bars" pointerEvents="none" style={StyleSheet.absoluteFill}>
                <View style={styles.cinemaBarTop} />
                <View style={styles.cinemaBarBottom} />
              </View>
            )}
            {!comparingOriginal && effectiveVideoFx === 'rec_hud' && (
              <View testID="stage-fx-rec_hud" pointerEvents="none" style={StyleSheet.absoluteFill}>
                <View style={styles.recCornerTL} />
                <View style={styles.recCornerTR} />
                <View style={styles.recCornerBL} />
                <View style={styles.recCornerBR} />
                <View style={styles.recHudPill}>
                  <View style={styles.recRedDot} />
                  <Text style={styles.recHudText}>REC 4K</Text>
                </View>
              </View>
            )}
            {!comparingOriginal && effectiveVideoFx === 'crt_scan' && (
              <View testID="stage-fx-crt_scan" pointerEvents="none" style={[styles.crtScanOverlay, { opacity: fxIntensity }]}>
                <View style={styles.crtLineTop} />
                <View style={styles.crtLineMid} />
              </View>
            )}
            {!comparingOriginal && effectiveVideoFx === 'blur_halo' && (
              <View testID="stage-fx-blur_halo" pointerEvents="none" style={[styles.blurHaloOverlay, { opacity: fxIntensity }]} />
            )}
            {!comparingOriginal && effectiveVideoFx === 'cinema_grain' && (
              <View testID="stage-fx-cinema_grain" pointerEvents="none" style={[styles.cinemaGrainOverlay, { opacity: fxIntensity }]} />
            )}
            {!comparingOriginal && effectiveVideoFx === 'neon_edge' && (
              <View testID="stage-fx-neon_edge" pointerEvents="none" style={[styles.neonEdgeOverlay, { opacity: fxIntensity }]} />
            )}
            {!comparingOriginal && contrastVal !== 1.0 && (
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    backgroundColor:
                      contrastVal > 1.0
                        ? `rgba(2,6,23,${Math.min(0.18, (contrastVal - 1.0) * 0.18)})`
                        : `rgba(148,163,184,${Math.min(0.25, (1.0 - contrastVal) * 0.4)})`,
                  },
                ]}
              />
            )}
            {!comparingOriginal && saturationVal !== 1.0 && (
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    backgroundColor:
                      saturationVal < 1.0
                        ? `rgba(100,116,139,${Math.min(0.45, (1.0 - saturationVal) * 0.45)})`
                        : `rgba(255,155,80,${Math.min(0.16, (saturationVal - 1.0) * 0.14)})`,
                  },
                ]}
              />
            )}
            {!comparingOriginal && (activePlaybackSpeed !== 1.0 || activePlaybackSeg?.reversed) && (
              <View testID="stage-live-speed-pill" pointerEvents="none" style={styles.stageLiveSpeedHud}>
                <Text style={styles.stageLiveSpeedText}>
                  {activePlaybackSeg?.reversed ? 'REV · ' : ''}
                  {formatSpeedLabel(activePlaybackSpeed)}
                </Text>
              </View>
            )}
            {!comparingOriginal && brightnessVal !== 0 && (
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    backgroundColor:
                      brightnessVal > 0
                        ? `rgba(255,255,255,${Math.min(0.28, brightnessVal * 0.45)})`
                        : `rgba(2,6,23,${Math.min(0.38, Math.abs(brightnessVal) * 0.55)})`,
                  },
                ]}
              />
            )}
            {!comparingOriginal && warmthVal !== 0 && (
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    backgroundColor:
                      warmthVal > 0
                        ? `rgba(251, 146, 60, ${Math.min(0.24, warmthVal * 0.4)})`
                        : `rgba(56, 189, 248, ${Math.min(0.24, Math.abs(warmthVal) * 0.4)})`,
                  },
                ]}
              />
            )}
            {!comparingOriginal && vignetteVal > 0 && (
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  { borderWidth: 22, borderColor: `rgba(2,6,23,${Math.min(0.55, vignetteVal * 0.5)})` },
                ]}
              />
            )}
            {!comparingOriginal && matteFadeVal > 0 && (
              <View
                testID="stage-fx-matte"
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: `rgba(148,163,184,${Math.min(0.28, matteFadeVal * 0.55)})` },
                ]}
              />
            )}
            {!comparingOriginal && highlightsVal !== 0 && (
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    backgroundColor:
                      highlightsVal > 0
                        ? `rgba(255,255,255,${Math.min(0.22, highlightsVal * 0.5)})`
                        : `rgba(15,23,42,${Math.min(0.28, Math.abs(highlightsVal) * 0.55)})`,
                  },
                ]}
              />
            )}
            {!comparingOriginal &&
              (Math.abs(colorCurveVal.shadows - 0.25) > 0.02 ||
                Math.abs(colorCurveVal.midtones - 0.5) > 0.02 ||
                Math.abs(colorCurveVal.highlights - 0.75) > 0.02) && (() => {
                const delta =
                  (colorCurveVal.shadows - 0.25) * 0.5 +
                  (colorCurveVal.midtones - 0.5) +
                  (colorCurveVal.highlights - 0.75) * 0.5;
                const alpha = Math.min(0.26, Math.abs(delta) * 0.36);
                const tint =
                  colorCurveVal.channel === 'r'
                    ? delta >= 0
                      ? `rgba(248,113,113,${alpha})`
                      : `rgba(34,211,238,${alpha})`
                    : colorCurveVal.channel === 'g'
                      ? delta >= 0
                        ? `rgba(74,222,128,${alpha})`
                        : `rgba(217,70,239,${alpha})`
                      : colorCurveVal.channel === 'b'
                        ? delta >= 0
                          ? `rgba(96,165,250,${alpha})`
                          : `rgba(250,204,21,${alpha})`
                        : delta >= 0
                          ? `rgba(255,255,255,${alpha})`
                          : `rgba(2,6,23,${alpha})`;
                return <View testID="stage-color-curve-tint" pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: tint }]} />;
              })()}
            {!comparingOriginal && activeMaskShape !== 'none' && (
              <StageMaskOverlay
                shape={activeMaskShape}
                scale={activeMaskScale}
                invert={activeMaskInvert}
                feather={activeMaskFeather}
                xPct={activeMaskX}
                yPct={activeMaskY}
                rotationDeg={activeMaskRot}
                stageWidth={stageSize.width}
                stageHeight={stageSize.height}
                matteColor={canvasBgColor || '#07090D'}
                matteGradient={canvasBgGradient}
                matteOpacity={canvasBgBlur ? 0.35 : 0.96}
                primaryColor={maskSourceSeg?.mask_border_hex || theme.primary}
                borderColor={maskSourceSeg?.mask_border_hex}
                isEditing={activeTool === 'mask'}
                onTapStage={handleVideoStageTap}
                onCommitPosition={(nx, ny) => {
                  if (maskSourceSeg) {
                    updateSegment(maskSourceSeg.segment_id, { mask_x_pct: nx, mask_y_pct: ny });
                  }
                }}
                onCommitScale={nextScale => {
                  if (maskSourceSeg) {
                    updateSegment(maskSourceSeg.segment_id, { mask_scale: nextScale });
                  }
                }}
              />
            )}

            {/* Interactive Visual Crop Frame Directly Manageable in Video View */}
            {activeTool === 'background' && (
              <View
                testID="bg-pinch-hint"
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  bottom: 10,
                  alignSelf: 'center',
                  backgroundColor: 'rgba(2, 6, 23, 0.72)',
                  borderRadius: 99,
                  paddingHorizontal: 10,
                  paddingVertical: 4,
                  borderWidth: 1,
                  borderColor: 'rgba(255,255,255,0.18)',
                }}
              >
                <Text style={{ color: '#e2e8f0', fontSize: 10, fontWeight: '700' }}>
                  {livePinchPad !== null
                    ? `Zoom ${Math.max(50, Math.round(100 - livePinchPad))}%`
                    : 'Pinch to zoom in / out'}
                </Text>
              </View>
            )}
            {!comparingOriginal && activeTool === 'transform' && selectedSegment && (() => {
              const activeCropRatio = selectedSegment.crop_ratio ?? 'original';
              const isFixed = activeCropRatio !== 'original' && activeCropRatio !== 'free';
              return (
                <InteractiveCropFrame
                  focalX={selectedSegment.crop_focal_point.x}
                  focalY={selectedSegment.crop_focal_point.y}
                  zoomScale={segZoom}
                  stageWidth={stageSize.width}
                  stageHeight={stageSize.height}
                  cropLabel={activeCropRatio.toUpperCase()}
                  cropAspectRatio={CROP_RATIO_ASPECT_MAP[activeCropRatio] ?? null}
                  isFixedRatio={isFixed}
                  primaryColor={theme.primary}
                  styles={styles}
                  onTapStage={handleVideoStageTap}
                  onCommitFocal={(nx, ny) =>
                    updateSegment(selectedSegment.segment_id, {
                      crop_focal_point: { x: nx, y: ny },
                    })
                  }
                  onCommitZoom={nextScale =>
                    updateSegment(selectedSegment.segment_id, {
                      zoom_keyframes: [{ at_sec: 0, scale: nextScale, easing: 'punch' }],
                    })
                  }
                />
              );
            })()}

            {/* Safe-Zone Guides */}
            {showSafeZone && (
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <View style={styles.safeTop} />
                <View style={styles.safeBottom} />
                <View style={styles.safeRight} />
              </View>
            )}

            {/* Stage Music Beat Visualizer */}
            {!comparingOriginal && visualizerEnabled && (
              <View testID="stage-beat-visualizer" pointerEvents="none" style={styles.stageVisualizerRow}>
                {WAVEFORM_BARS.slice(0, 14).map((barH, idx) => (
                  <Animated.View
                    key={`vis_${idx}`}
                    style={[
                      styles.stageVisualizerBar,
                      {
                        height: Math.max(6, Math.round(barH * 0.95)),
                        backgroundColor: idx % 2 === 0 ? theme.primary : '#22d3ee',
                        transform: [
                          {
                            scaleY: gifLoopVal.interpolate({
                              inputRange: [0, 0.5, 1],
                              outputRange: idx % 2 === 0 ? [0.55, 1.25, 0.55] : [1.15, 0.5, 1.15],
                            }),
                          },
                        ],
                      },
                    ]}
                  />
                ))}
              </View>
            )}

            {/* Draggable PIP Reaction Cam / Cutout Overlays */}
            {!comparingOriginal && visiblePips.map(pip => (
              <DraggablePipOverlay
                key={pip.pip_id}
                pip={pip}
                thumbUri={
                  pip.source_clip_id
                    ? thumbUrl(Math.max(0.4, (Math.floor(currentTime) % 4) + 0.4), pip.source_clip_id)
                    : sampleThumbUrl
                }
                stageWidth={stageSize.width}
                stageHeight={stageSize.height}
                selected={selectedPipId === pip.pip_id}
                primaryColor={theme.primary}
                onSelect={item => {
                  setSelectedPipId(item.pip_id);
                  setActiveTool('pip');
                }}
                onCommitPosition={(id, nx, ny) => handleUpdatePip(id, { x_pct: nx, y_pct: ny })}
                onCommitScale={(id, nextScale) => handleUpdatePip(id, { scale: nextScale })}
                onSnapGuide={setSnapGuides}
                onDelete={handleRemovePip}
              />
            ))}

            {/* Draggable Stylized Badge Stickers, GIFs & Emojis */}
            {!comparingOriginal && visibleStickers.map(st => (
              <DraggableStickerOverlay
                key={st.sticker_id}
                st={st}
                stageWidth={stageSize.width}
                stageHeight={stageSize.height}
                selected={selectedStickerId === st.sticker_id}
                primaryColor={theme.primary}
                gifLoopVal={gifLoopVal}
                styles={styles}
                onSelect={item => {
                  setSelectedStickerId(item.sticker_id);
                  setActiveTool('stickers');
                }}
                onCommitPosition={handleUpdateStickerPosition}
                onSnapGuide={setSnapGuides}
                onDelete={handleRemoveSticker}
              />
            ))}

            {/* Draggable Live Custom Overlays (2D Drag on Stage + Persisted x_pct / y_pct) */}
            {visibleOverlays.map(ov => (
              <DraggableTextOverlay
                key={ov.overlay_id}
                ov={ov}
                currentTime={currentTime}
                stageWidth={stageSize.width}
                stageHeight={stageSize.height}
                selected={selectedOverlayId === ov.overlay_id}
                primaryColor={theme.primary}
                pillStyle={styles.customOverlayPill}
                onSelect={item => {
                  setSelectedOverlayId(item.overlay_id);
                  setActiveTool('text');
                  setTextSubTab('add');
                }}
                onCommitPosition={(id, nextX, nextY) =>
                  handleUpdateOverlayTiming(id, { x_pct: nextX, y_pct: nextY })
                }
                onSnapGuide={setSnapGuides}
                onDelete={handleRemoveOverlay}
              />
            ))}

            {/* Magnetic Center Alignment Crosshair Guides */}
            {snapGuides.x && <View testID="stage-snap-guide-v" pointerEvents="none" style={styles.snapGuideV} />}
            {snapGuides.y && <View testID="stage-snap-guide-h" pointerEvents="none" style={styles.snapGuideH} />}

            {/* Pro Split Compare Curtain (Left RAW vs Right GRADE) */}
            {splitCompare && !comparingOriginal && (
              <View testID="stage-split-compare-curtain" pointerEvents="none" style={StyleSheet.absoluteFill}>
                <View style={styles.splitCurtainRawHalf}>
                  <View style={styles.splitTagPill}>
                    <Text numberOfLines={1} style={styles.splitTagText}>RAW</Text>
                  </View>
                </View>
                <View style={styles.splitDividerLine} />
                <View style={[styles.splitTagPill, styles.splitTagRight]}>
                  <Text numberOfLines={1} style={[styles.splitTagText, { color: '#38bdf8' }]}>GRADE</Text>
                </View>
              </View>
            )}

            {/* Kinetic Word-by-Word Karaoke Captions */}
            {!comparingOriginal && (blueprint.captions.enabled ?? true) && previewWords.length > 0 && (() => {
              const capTpl = blueprint.captions.template_id;
              const capHl = blueprint.captions.highlight_color ?? captionHighlightHex;
              const capTextCol = blueprint.captions.text_color ?? '#ffffff';
              const capFontSize = blueprint.captions.font_size ?? 14;
              const capUppercase = blueprint.captions.uppercase ?? (capTpl === 'hormozi_punch' || capTpl === 'word_pop' || capTpl === 'beast_punch');
              const capAlign = blueprint.captions.align ?? 'center';
              const capBox = blueprint.captions.box_style ?? 'none';
              const capStroke = blueprint.captions.stroke_style ?? 'none';
              const wpl = blueprint.captions.words_per_line ?? 6;
              const activeIdx = previewWords.findIndex(
                w => currentTime >= w.start_sec - 0.12 && currentTime <= w.end_sec + 0.12,
              );
              const sliceStart =
                wpl >= 6 || activeIdx < 0
                  ? 0
                  : Math.max(0, Math.floor(activeIdx / wpl) * wpl);
              const visibleWords =
                wpl >= 6 ? previewWords : previewWords.slice(sliceStart, sliceStart + wpl);
              return (
                <View
                  pointerEvents="none"
                  style={[
                    styles.captionOverlay,
                    { bottom: `${Math.max(12, 100 - blueprint.captions.position_y_pct)}%` },
                    (capTpl === 'high_contrast_fb' || capTpl === 'karaoke_pill' || capTpl === 'box_highlight' || capBox === 'dark') &&
                      styles.captionBoxed,
                    (capTpl === 'neon_glow' || capTpl === 'glow_karaoke') && styles.captionNeon,
                    (capTpl === 'glass_sub' || capBox === 'glass') && {
                      backgroundColor: 'rgba(255,255,255,0.16)',
                      borderColor: 'rgba(255,255,255,0.38)',
                      borderWidth: 1,
                      borderRadius: 99,
                      paddingHorizontal: 14,
                      paddingVertical: 5,
                    },
                    capBox === 'accent' && {
                      backgroundColor: capHl,
                      borderRadius: 8,
                      paddingHorizontal: 12,
                      paddingVertical: 4,
                    },
                    capTpl === 'tape_callout' && {
                      backgroundColor: '#facc15',
                      borderColor: '#020617',
                      borderWidth: 1.5,
                      borderRadius: 4,
                      transform: [{ rotate: '-2deg' }],
                    },
                    capTpl === 'mono_type' && {
                      backgroundColor: 'rgba(2,6,23,0.86)',
                      borderColor: '#34d399',
                      borderWidth: 1,
                      borderRadius: 6,
                    },
                    capTpl === 'corporate_clean' && {
                      borderLeftWidth: 3,
                      borderLeftColor: capHl,
                      paddingLeft: 10,
                      backgroundColor: 'rgba(2,6,23,0.72)',
                    },
                  ]}
                >
                  <Text style={[styles.captionOverlayText, { textAlign: capAlign }]}>
                    {visibleWords.map((w, wIdx) => {
                      const isSpeaking = currentTime >= w.start_sec - 0.12 && currentTime <= w.end_sec + 0.12;
                      const wordStr = capUppercase || w.emphasis ? w.text.toUpperCase() : w.text;
                      return (
                        <Text
                          key={w.word_id}
                          style={[
                            styles.captionWordBase,
                            {
                              color: capTpl === 'tape_callout' ? '#090d16' : capTextCol,
                              fontSize: capFontSize,
                            },
                            capTpl === 'cream_serif' && { fontFamily: 'serif', fontStyle: 'italic' },
                            capTpl === 'cinema_sub' && { letterSpacing: 1.5, fontWeight: '600' },
                            capTpl === 'mono_type' && { fontFamily: 'monospace', color: '#a7f3d0' },
                            (capTpl === 'outline_bold' || capTpl === 'impact_slash' || capStroke !== 'none') && {
                              textShadowColor: '#020617',
                              textShadowRadius: capStroke === 'bold' ? 4 : 2,
                              textShadowOffset: { width: capStroke === 'bold' ? 2 : 1, height: capStroke === 'bold' ? 2 : 1 },
                              fontWeight: '900',
                            },
                            isSpeaking && [
                              styles.captionWordActive,
                              {
                                color:
                                  capTpl === 'tape_callout'
                                    ? '#dc2626'
                                    : capTpl === 'reels_gradient'
                                      ? '#fb7185'
                                      : capHl,
                              },
                              (capTpl === 'karaoke_pill' || capTpl === 'box_highlight') && {
                                backgroundColor: capHl,
                                color: '#090d16',
                              },
                              capTpl === 'underline_sweep' && {
                                textDecorationLine: 'underline',
                                textDecorationColor: capHl,
                              },
                              (capTpl === 'glow_karaoke' || capTpl === 'neon_glow') && {
                                textShadowColor: capHl,
                                textShadowRadius: 10,
                                textShadowOffset: { width: 0, height: 0 },
                              },
                              (capTpl === 'word_pop' || capTpl === 'impact_slash') && {
                                fontSize: capFontSize + 3,
                                fontWeight: '900',
                              },
                            ],
                            w.emphasis && styles.captionWordEmph,
                          ]}
                        >
                          {wordStr}
                          {wIdx < visibleWords.length - 1 ? ' ' : ''}
                        </Text>
                      );
                    })}
                  </Text>
                </View>
              );
            })()}

            {(paused || tapFeedback !== null) && (
              <View pointerEvents="none" style={styles.playOverlayPill}>
                <StudioIcon name={paused ? 'play' : 'pause'} size={20} color="#ffffff" />
              </View>
            )}

            {/* Video Stage Watermark (removable via Free Rewarded Ad or Pro plan) */}
            {!watermarkRemoved && (
              <Pressable
                testID="stage-watermark-badge"
                accessibilityRole="button"
                accessibilityLabel="Remove CutFit watermark"
                onPress={() => {
                  setAdPlaying(false);
                  setAdCountdownSec(5);
                  setShowWatermarkModal(true);
                }}
                style={[styles.stageWatermarkBadge, showTourModal && tourStep === 4 && styles.tourHighlightRing]}
              >
                <Text style={styles.stageWatermarkText}>CutFit</Text>
                <View style={styles.stageWatermarkCloseDot}>
                  <Text style={styles.stageWatermarkCloseX}>×</Text>
                </View>
              </Pressable>
            )}

            {/* Hairline Playback Progress Indicator Along Stage Bottom */}
            <View pointerEvents="none" style={styles.stageHairlineTrack}>
              <View
                style={[
                  styles.stageHairlineFill,
                  {
                    width: `${Math.min(100, Math.max(0, (currentTime / Math.max(0.5, computedTotalDuration)) * 100))}%`,
                  },
                ]}
              />
            </View>
          </View>
          <Pressable
            testID="video-view-handle"
            accessibilityRole="button"
            accessibilityLabel={
              fullscreenPreview
                ? 'Collapse expanded video view'
                : videoCollapsed
                  ? 'Expand video view'
                  : 'Resize video view'
            }
            onPress={() => handleVideoStageVerticalScroll(fullscreenPreview || !videoCollapsed ? -32 : 32)}
            style={styles.videoViewGrabberBtn}
          >
            <View style={styles.videoViewGrabberPill} />
          </Pressable>
        </View>
      </View>

      {/* ZONE 4: CUTFIT COLLAPSIBLE PARALLEL MULTI-STREAM TIMELINE (MERGED HANDLE WHEN COLLAPSED TO MAXIMIZE VIDEO STAGE) */}
      {!fullscreenPreview && (activeTool === null || !timelineCollapsed) && (
      <View
        testID="parallel-timeline-studio"
        style={[
          styles.timelineWindow,
          activeTool !== null && styles.timelineWindowCompact,
          showTourModal && tourStep === 0 && styles.tourHighlightRing,
        ]}
      >
        <View style={styles.parallelTimelineGrid}>
          {/* Fixed Left Stream Labels Column */}
          <View style={[styles.parallelLabelCol, activeTool !== null && styles.parallelLabelColCompact]}>
            <View style={styles.timelineHeaderBtns}>
              <Pressable
                testID="timeline-zoom-toggle"
                onPress={() => {
                  triggerHaptic(6);
                  triggerSmoothLayout();
                  setTimelineZoom(z => (z === 1 ? 2 : z === 2 ? 4 : 1));
                }}
                style={[styles.zoomToggleBtn, { flex: 1 }]}
              >
                <Text style={styles.zoomToggleText}>{timelineZoom}x</Text>
              </Pressable>
              {activeTool !== null && (
                <Pressable
                  testID="timeline-collapse-toggle"
                  accessibilityRole="button"
                  accessibilityLabel="Collapse timeline tracks"
                  onPress={() => {
                    triggerSmoothLayout();
                    setTimelineCollapsed(true);
                  }}
                  style={styles.timelineHideBtn}
                >
                  <StudioIcon name="chevronUp" size={11} color={theme.textSecondary} />
                </Pressable>
              )}
            </View>
            <View
              style={[
                styles.parallelRowLabelBox,
                styles.labelAccentVideo,
                styles.videoTrackLabelRow,
                { height: activeTool !== null ? 34 : 46 },
                activeTool === 'trim' && styles.parallelRowLabelActive,
              ]}
            >
              <Pressable
                testID="video-timeline-speaker-btn"
                accessibilityLabel={
                  (selectedSegment?.volume ?? 1) === 0
                    ? 'Unmute selected raw clip'
                    : 'Mute selected raw clip'
                }
                onPress={() => {
                  if (!selectedSegment) return;
                  const nextVol = (selectedSegment.volume ?? 1) === 0 ? 1.0 : 0.0;
                  commitBlueprint({
                    ...blueprint,
                    timeline_segments: blueprint.timeline_segments.map(s =>
                      s.segment_id === selectedSegment.segment_id ? { ...s, volume: nextVol } : s,
                    ),
                  });
                  setEditActionHint(
                    nextVol === 0 ? '✓ Muted selected clip' : '✓ Unmuted selected clip',
                  );
                }}
                style={styles.videoTrackSpeakerBtn}
              >
                <StudioIcon
                  name={(selectedSegment?.volume ?? 1) === 0 ? 'mute' : 'sound'}
                  size={11}
                  color={(selectedSegment?.volume ?? 1) === 0 ? '#f43f5e' : theme.primary}
                />
              </Pressable>
              <Pressable
                testID="timeline-add-clip-btn"
                accessibilityLabel="Add raw photo, video, or blank clip to timeline"
                onPress={() => setShowAddClipChooser(true)}
                style={[styles.videoTrackAddBtn, showTourModal && tourStep === 2 && styles.tourHighlightRing]}
              >
                <StudioIcon name="plus" size={11} color="#ffffff" />
              </Pressable>
            </View>
            {activeTool === 'text' && (
            <Pressable
              testID="timeline-label-text"
              onPress={() => setActiveTool('text')}
              style={[
                styles.parallelRowLabelBox,
                styles.labelAccentText,
                {
                  height:
                    overlays.length <= 1
                      ? 22
                      : Math.min(46, overlays.length * 22 + (overlays.length - 1) * 2),
                },
                styles.parallelRowLabelActive,
              ]}
            >
              <Text numberOfLines={1} style={[styles.parallelTrackLabel, styles.miniPillTextActive]}>
                TEXT
              </Text>
            </Pressable>
            )}
            {activeTool === 'stickers' && (
            <Pressable
              testID="timeline-label-sticker"
              onPress={() => setActiveTool('stickers')}
              style={[
                styles.parallelRowLabelBox,
                styles.labelAccentSticker,
                {
                  height:
                    stickers.length <= 1
                      ? 22
                      : Math.min(46, stickers.length * 22 + (stickers.length - 1) * 2),
                },
                styles.parallelRowLabelActive,
              ]}
            >
              <Text numberOfLines={1} style={[styles.parallelTrackLabel, styles.miniPillTextActive]}>
                STICKER
              </Text>
            </Pressable>
            )}
            {activeTool === 'pip' && (
              <Pressable
                onPress={() => setActiveTool('pip')}
                style={[
                  styles.parallelRowLabelBox,
                  styles.labelAccentPip,
                  {
                    height:
                      pipOverlays.length <= 1
                        ? 22
                        : Math.min(48, pipOverlays.length * 22 + (pipOverlays.length - 1) * 2),
                  },
                  styles.parallelRowLabelActive,
                ]}
              >
                <Text numberOfLines={1} style={[styles.parallelTrackLabel, styles.miniPillTextActive]}>
                  PIP
                </Text>
              </Pressable>
            )}
            {activeTool === 'audio' && (
            <Pressable
              onPress={() => {
                setActiveTool('audio');
                setOpenAudioModalReq({ tab: 'music', seq: Date.now() });
              }}
              style={[
                styles.parallelRowLabelBox,
                styles.labelAccentMusic,
                { height: 22 },
                styles.parallelRowLabelActive,
              ]}
            >
              <Text numberOfLines={1} style={[styles.parallelTrackLabel, styles.miniPillTextActive]}>
                MUSIC
              </Text>
            </Pressable>
            )}
          </View>

          {/* Right Synchronized Horizontal Multi-Track Grid */}
          <View
            style={styles.parallelTracksViewport}
            onLayout={e => {
              const w = e.nativeEvent.layout.width;
              if (w > 80) setTimelineViewportWidth(w);
            }}
          >
            <ScrollView
              testID="parallel-timeline-scroll"
              horizontal
              scrollEnabled={!parallelDragActive}
              nestedScrollEnabled
              showsHorizontalScrollIndicator
            >
              <View style={{ width: parallelContentWidth, position: 'relative', gap: 4 }}>
                {/* Shared Interactive Scrubbable Time Ruler */}
                <View {...rulerScrubPan.panHandlers}>
                  <Pressable
                    testID="parallel-time-ruler"
                    onPress={e => {
                      const frac = Math.max(0, Math.min(1, e.nativeEvent.locationX / Math.max(1, parallelContentWidth)));
                      seekTo(frac * computedTotalDuration);
                    }}
                    style={styles.parallelRulerRow}
                  >
                    {rulerTicks.map((tick, tIdx) => (
                      <View key={`tick_${tIdx}`} style={styles.rulerTickItem}>
                        <View style={styles.rulerTickMark} />
                        <Text style={styles.rulerTickText}>
                          {tick.toFixed(1)}s
                        </Text>
                      </View>
                    ))}
                  </Pressable>
                </View>

                {/* Stream 1: VIDEO CLIP STREAM (Parallel, Draggable & Left/Right Resizable) */}
                <View testID="horizontal-video-stream" style={[styles.parallelVideoRow, activeTool !== null && styles.parallelVideoRowCompact]}>
                  {activeVideoSegments.map((seg, idx) => (
                    <DraggableResizableVideoClip
                      key={seg.segment_id}
                      seg={seg}
                      clipIndex={idx}
                      thumbs={segmentThumbMap[seg.segment_id] ?? EMPTY_THUMBS}
                      totalDuration={computedTotalDuration}
                      trackWidth={parallelContentWidth}
                      selected={seg.segment_id === selectedSegment?.segment_id}
                      canReorder={activeVideoSegments.length > 1}
                      maxSourceDur={maxSourceDuration}
                      theme={theme}
                      onSelect={() => {
                        setSelectedSegId(seg.segment_id);
                        seekTo(seg.timeline_start_sec);
                      }}
                      onCommitTrim={trimSegmentEdge}
                      onReorder={reorderSegmentByDelta}
                      onSlipSource={slipSegmentWindow}
                    />
                  ))}
                  {activeVideoSegments.map((seg, idx) =>
                    idx > 0 ? (
                      <Pressable
                        key={`trans_${seg.segment_id}`}
                        onPress={() => {
                          setSelectedSegId(seg.segment_id);
                          setActiveTool('animate');
                        }}
                        style={[
                          styles.parallelTransNode,
                          {
                            left: Math.max(
                              8,
                              (seg.timeline_start_sec / Math.max(0.5, computedTotalDuration)) * parallelContentWidth - 10,
                            ),
                          },
                        ]}
                      >
                        <Text style={styles.transitionNodeText}>⬌</Text>
                      </Pressable>
                    ) : null,
                  )}
                </View>

                {/* Stream 2: DEDICATED TEXT OVERLAY STREAM (Shown only when Text tab is selected) */}
                {activeTool === 'text' && (
                <View
                  testID="overlay-timeline-track"
                  style={[
                    styles.parallelOverlayRow,
                    {
                      minHeight: 22,
                      height:
                        overlays.length <= 1
                          ? 22
                          : Math.min(46, overlays.length * 22 + (overlays.length - 1) * 2),
                    },
                  ]}
                >
                  {overlays.length === 0 ? (
                    <Pressable onPress={() => setActiveTool('text')} style={styles.emptyLaneTap}>
                      <Text style={styles.emptyLaneText}>+ Text</Text>
                    </Pressable>
                  ) : (
                    <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={overlays.length > 3}>
                      <View style={styles.overlayBarsStack}>
                        {overlays.map(ov => (
                          <View key={ov.overlay_id} style={styles.laneRow}>
                            <DraggableResizableSpanBar
                              testID={`timeline-ovl-${ov.overlay_id}`}
                              leftHandleTestID={`ovl-resize-left-${ov.overlay_id}`}
                              rightHandleTestID={`ovl-resize-right-${ov.overlay_id}`}
                              startSec={ov.start_sec}
                              endSec={ov.end_sec}
                              totalDuration={computedTotalDuration}
                              trackWidth={parallelContentWidth}
                              active={selectedOverlayId === ov.overlay_id}
                              variant="text"
                              theme={theme}
                              label={`T · ${ov.text} (${ov.start_sec.toFixed(1)}s–${ov.end_sec.toFixed(1)}s)`}
                              onSelect={() => {
                                setSelectedOverlayId(ov.overlay_id);
                                setActiveTool('text');
                                setTextSubTab('add');
                                seekTo(ov.start_sec);
                              }}
                              onCommitTiming={(nextStart, nextEnd) =>
                                handleUpdateOverlayTiming(ov.overlay_id, {
                                  start_sec: nextStart,
                                  end_sec: nextEnd,
                                })
                              }
                              onVerticalDragCommit={steps => handleVerticalMoveOverlay(ov.overlay_id, steps)}
                            />
                          </View>
                        ))}
                      </View>
                    </ScrollView>
                  )}
                </View>
                )}

                {/* Stream 2B: DEDICATED STICKER STREAM (Shown only when Stickers tab is selected) */}
                {activeTool === 'stickers' && (
                <View
                  testID="sticker-timeline-track"
                  style={[
                    styles.parallelOverlayRow,
                    {
                      minHeight: 22,
                      height:
                        stickers.length <= 1
                          ? 22
                          : Math.min(46, stickers.length * 22 + (stickers.length - 1) * 2),
                    },
                  ]}
                >
                  {stickers.length === 0 ? (
                    <Pressable onPress={() => setActiveTool('stickers')} style={styles.emptyLaneTap}>
                      <Text style={styles.emptyLaneText}>+ Sticker</Text>
                    </Pressable>
                  ) : (
                    <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={stickers.length > 3}>
                      <View style={styles.overlayBarsStack}>
                        {stickers.map(st => (
                          <View key={st.sticker_id} style={styles.laneRow}>
                            <DraggableResizableSpanBar
                              testID={`timeline-stk-${st.sticker_id}`}
                              leftHandleTestID={`stk-resize-left-${st.sticker_id}`}
                              rightHandleTestID={`stk-resize-right-${st.sticker_id}`}
                              startSec={st.start_sec}
                              endSec={st.end_sec}
                              totalDuration={computedTotalDuration}
                              trackWidth={parallelContentWidth}
                              active={selectedStickerId === st.sticker_id || activeTool === 'stickers'}
                              variant="sticker"
                              accentColor={st.accent_hex || theme.primary}
                              theme={theme}
                              label={`${st.sfx_label ? '🔊 ' : ''}${st.emoji ? `${st.emoji} ` : ''}${st.label} (${st.start_sec.toFixed(1)}s–${st.end_sec.toFixed(1)}s)`}
                              onSelect={() => {
                                setSelectedStickerId(st.sticker_id);
                                setActiveTool('stickers');
                                seekTo(st.start_sec);
                              }}
                              onCommitTiming={(nextStart, nextEnd) =>
                                handleUpdateStickerTiming(st.sticker_id, nextStart, nextEnd)
                              }
                              onVerticalDragCommit={steps => handleVerticalMoveSticker(st.sticker_id, steps)}
                            />
                          </View>
                        ))}
                      </View>
                    </ScrollView>
                  )}
                </View>
                )}

                {/* Stream 3: PIP STREAM (Shown only when PIP tab is selected) */}
                {activeTool === 'pip' && (
                  <View
                    testID="pip-timeline-track"
                    style={[
                      styles.parallelPipRow,
                      {
                        minHeight: 22,
                        height:
                          pipOverlays.length <= 1
                            ? 22
                            : Math.min(48, pipOverlays.length * 22 + (pipOverlays.length - 1) * 2),
                      },
                    ]}
                  >
                    <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={pipOverlays.length > 1}>
                      <View style={styles.overlayBarsStack}>
                        {pipOverlays.map(pip => (
                          <View key={pip.pip_id} style={styles.laneRow}>
                            <DraggableResizableSpanBar
                              testID={`timeline-pip-${pip.pip_id}`}
                              leftHandleTestID={`pip-resize-left-${pip.pip_id}`}
                              rightHandleTestID={`pip-resize-right-${pip.pip_id}`}
                              startSec={pip.start_sec}
                              endSec={pip.end_sec}
                              totalDuration={computedTotalDuration}
                              trackWidth={parallelContentWidth}
                              active={selectedPipId === pip.pip_id}
                              variant="pip"
                              accentColor="#22d3ee"
                              theme={theme}
                              label={`PIP · ${pip.label} (${pip.start_sec.toFixed(1)}s–${pip.end_sec.toFixed(1)}s)`}
                              onSelect={() => {
                                setSelectedPipId(pip.pip_id);
                                setActiveTool('pip');
                                seekTo(pip.start_sec);
                              }}
                              onCommitTiming={(nextStart, nextEnd) =>
                                handleUpdatePipTiming(pip.pip_id, nextStart, nextEnd)
                              }
                            />
                          </View>
                        ))}
                      </View>
                    </ScrollView>
                  </View>
                )}

                {/* Stream 4: MUSIC STREAM (Shown only when Audio/Music tab is selected) */}
                {activeTool === 'audio' && (
                <View testID="music-timeline-track" style={[styles.parallelMusicRow, styles.parallelLaneCompact]}>
                  {blueprint.audio_mix.bg_music.genre === 'None' ? (
                    <Pressable
                      onPress={() => {
                        setActiveTool('audio');
                        setOpenAudioModalReq({ tab: 'music', seq: Date.now() });
                      }}
                      style={styles.emptyLaneTap}
                    >
                      <Text style={styles.emptyLaneText}>+ Music</Text>
                    </Pressable>
                  ) : (
                    <DraggableResizableSpanBar
                      testID="timeline-music-bar"
                      leftHandleTestID="music-resize-left"
                      rightHandleTestID="music-resize-right"
                      startSec={musicStartSec}
                      endSec={musicEndSec}
                      totalDuration={computedTotalDuration}
                      trackWidth={parallelContentWidth}
                      active={activeTool === 'audio'}
                      variant="music"
                      waveform={WAVEFORM_BARS}
                      theme={theme}
                      label={`${activeSongTitle} (${musicStartSec.toFixed(1)}s–${musicEndSec.toFixed(1)}s · ${Math.round(songVol * 100)}%)`}
                      onSelect={() => {
                        setActiveTool('audio');
                        setOpenAudioModalReq({ tab: 'music', seq: Date.now() });
                      }}
                      onCommitTiming={handleUpdateMusicTiming}
                      onDragActiveChange={setParallelDragActive}
                    />
                  )}
                </View>
                )}

                {/* Continuous Vertical Playhead Across All Parallel Streams */}
                <View pointerEvents="none" style={[styles.parallelPlayheadLine, { left: playheadX }]}>
                  <View style={styles.parallelPlayheadCap} />
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </View>
      )}

      {/* ACTIVE EXPANDABLE FEATURE SHEET */}
      {!fullscreenPreview && activeTool !== null && (
        <View
          testID="panel-sheet-handle"
          {...sheetHandlePan.panHandlers}
          style={styles.sheetHandleWrap}
        >
          <View style={styles.sheetHandleBar}>
            <View style={styles.sheetLeftCluster}>
              <Pressable
                testID="panel-back-btn"
                accessibilityRole="button"
                accessibilityLabel="Back to bottom tabs"
                onPress={() => setActiveTool(null)}
                style={styles.miniIconBtn}
              >
                <StudioIcon name="arrowLeft" size={13} color={theme.textPrimary} />
              </Pressable>
              {timelineCollapsed && (
                <View testID="timeline-collapsed-bar">
                  <Pressable
                    testID="timeline-collapse-toggle"
                    accessibilityRole="button"
                    accessibilityLabel="Expand timeline tracks"
                    onPress={() => {
                      triggerSmoothLayout();
                      setTimelineCollapsed(false);
                      setPanelExpanded(false);
                    }}
                    style={styles.timelineCollapsedPill}
                  >
                    <StudioIcon name="film" size={11} color={theme.primary} />
                    <Text style={styles.timelineCollapsedText}>{activeVideoSegments.length}</Text>
                    <StudioIcon name="chevronDown" size={11} color={theme.primary} />
                  </Pressable>
                </View>
              )}
              <Text numberOfLines={1} style={styles.sheetHandleTitle}>
                {activeTool === 'canvas'
                  ? 'Canvas'
                  : activeTool === 'background'
                    ? 'Background'
                    : activeTool === 'trim'
                    ? 'Edit'
                    : activeTool === 'filter'
                      ? 'Filters'
                      : activeTool === 'transform'
                        ? 'Crop'
                        : activeTool === 'text'
                          ? 'Text'
                          : activeTool === 'stickers'
                            ? 'Stickers'
                            : activeTool.charAt(0).toUpperCase() + activeTool.slice(1)}
              </Text>
            </View>
            <View testID="edit-apply-scope-bar" style={styles.scopeSegTrack}>
              <Pressable
                testID="apply-scope-one-btn"
                accessibilityRole="button"
                accessibilityLabel="Apply to this clip only"
                onPress={() => handleSelectApplyScope('clip')}
                style={[styles.scopeSegBtn, applyScope === 'clip' && styles.scopeSegBtnActive]}
              >
                <StudioIcon
                  name="check"
                  size={13}
                  color={applyScope === 'clip' ? theme.onPrimary : theme.textSecondary}
                />
              </Pressable>
              <Pressable
                testID="apply-scope-all-btn"
                accessibilityRole="button"
                accessibilityLabel="Apply to all clips"
                onPress={() => handleSelectApplyScope('all')}
                style={[styles.scopeSegBtn, applyScope === 'all' && styles.scopeSegBtnActive]}
              >
                <StudioIcon
                  name="doubleCheck"
                  size={13}
                  color={applyScope === 'all' ? theme.onPrimary : theme.textSecondary}
                />
              </Pressable>
              {showScopeFloatHint && (
                <Pressable
                  testID="scope-float-hint"
                  onPress={() => setShowScopeFloatHint(false)}
                  style={styles.scopeFloatTip}
                >
                  <Text style={styles.scopeFloatTipText}>✓ Single clip · ✓✓ All clips</Text>
                </Pressable>
              )}
            </View>
            <View style={styles.sheetHandleActions}>
              <Pressable
                testID="panel-undo-btn"
                accessibilityLabel="Undo last edit"
                onPress={handleUndo}
                disabled={undoStack.length === 0}
                style={[styles.miniIconBtn, undoStack.length === 0 && styles.disabledBtn]}
              >
                <StudioIcon name="undo" size={12} color={theme.textPrimary} />
              </Pressable>
              <Pressable
                testID="panel-redo-btn"
                accessibilityLabel="Redo last edit"
                onPress={handleRedo}
                disabled={redoStack.length === 0}
                style={[styles.miniIconBtn, redoStack.length === 0 && styles.disabledBtn]}
              >
                <StudioIcon name="redo" size={12} color={theme.textPrimary} />
              </Pressable>
              <Pressable
                testID="panel-reset-btn"
                accessibilityLabel="Reset current tool"
                onPress={() => {
                  if (activeTool === 'filter') {
                    setFxIntensity(0.8);
                    setFilterIntensity(1.0);
                    commitBlueprint({
                      ...blueprint,
                      profile: {
                        ...blueprint.profile,
                        color_lut: 'cutclip_crystal_rec709.cube',
                        video_fx: 'none',
                        brightness: 0.0,
                        contrast: 1.0,
                        saturation: 1.0,
                        fx_intensity: 0.8,
                        filter_intensity: 1.0,
                      },
                      timeline_segments: blueprint.timeline_segments.map(seg => ({
                        ...seg,
                        clip_filter: null,
                        clip_video_fx: null,
                      })),
                    });
                  } else if (activeTool === 'canvas') {
                    commitBlueprint({
                      ...blueprint,
                      canvas: { ...blueprint.canvas, aspect_ratio: '9:16', frame_style: 'none' },
                    });
                  } else if (activeTool === 'background') {
                    if (applyScope === 'all' || !selectedSegment) {
                      commitBlueprint({
                        ...blueprint,
                        canvas: {
                          ...blueprint.canvas,
                          background_hex: undefined,
                          background_gradient: null,
                          background_blur: false,
                          background_blur_amount: 0,
                          background_pattern: 'none',
                          background_padding: 0,
                        },
                        timeline_segments: blueprint.timeline_segments.map(s => ({
                          ...s,
                          clip_background: null,
                        })),
                      });
                    } else {
                      updateSegment(selectedSegment.segment_id, {
                        clip_background: {
                          background_hex: undefined,
                          background_gradient: null,
                          background_blur: false,
                          background_blur_amount: 0,
                          background_pattern: 'none',
                          background_padding: 0,
                        },
                      });
                    }
                  } else if (activeTool === 'adjust') {
                    commitBlueprint({
                      ...blueprint,
                      profile: {
                        ...blueprint.profile,
                        brightness: 0,
                        contrast: 1.0,
                        saturation: 1.0,
                        warmth: 0,
                        vignette: 0,
                        fade_matte: 0,
                        highlights: 0,
                        color_curve: undefined,
                      },
                    });
                  } else if (activeTool === 'transform' && selectedSegment) {
                    updateSegment(selectedSegment.segment_id, {
                      crop_ratio: 'original',
                      crop_focal_point: { x: 0.5, y: 0.5 },
                      zoom_keyframes: [{ at_sec: 0, scale: 1.0, easing: 'none' }],
                    });
                  } else if (activeTool === 'mask' && selectedSegment) {
                    updateScopedSegments(selectedSegment.segment_id, {
                      mask_shape: 'none',
                      mask_border_hex: undefined,
                      mask_scale: 1.0,
                      mask_invert: false,
                      mask_feather: 0,
                      mask_x_pct: 50,
                      mask_y_pct: 50,
                      mask_rotation_deg: 0,
                    }, 'Reset Mask');
                  } else if (activeTool === 'rotate' && selectedSegment) {
                    updateScopedSegments(selectedSegment.segment_id, { rotation_deg: 0, fine_rotate_deg: 0, flip_h: false, flip_v: false }, 'Reset Rotate');
                  }
                }}
                style={styles.miniIconBtn}
              >
                <StudioIcon name="refresh" size={12} color={theme.textPrimary} />
              </Pressable>
              <Pressable
                testID="panel-expand-collapse-btn"
                accessibilityRole="button"
                accessibilityLabel={panelExpanded ? 'Collapse feature panel' : 'Expand feature panel'}
                onPress={() => {
                  triggerSmoothLayout();
                  if (panelExpanded) {
                    setPanelExpanded(false);
                    if (
                      activeTool === 'trim' ||
                      activeTool === 'text' ||
                      activeTool === 'stickers' ||
                      activeTool === 'pip' ||
                      activeTool === 'audio'
                    ) {
                      setTimelineCollapsed(false);
                    }
                  } else {
                    setPanelExpanded(true);
                    setTimelineCollapsed(true);
                  }
                }}
                style={[styles.sheetActionChip, panelExpanded && styles.sheetActionChipActive]}
              >
                <StudioIcon
                  name={panelExpanded ? 'chevronDown' : 'chevronUp'}
                  size={12}
                  color={panelExpanded ? theme.primary : theme.textSecondary}
                />
              </Pressable>
              <Pressable
                testID="panel-done-btn"
                accessibilityRole="button"
                accessibilityLabel="Done editing tool"
                onPress={() => setActiveTool(null)}
                style={styles.sheetDonePill}
              >
                <Text style={styles.sheetDoneText}>Done</Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}
      {!fullscreenPreview && (activeTool !== null || appMode === 'ai') && (
      <ScrollView
        ref={workspaceScrollRef}
        testID="editor-workspace-scroll"
        style={
          activeTool !== null
            ? hasActiveBottomSheet
              ? timelineCollapsed
                ? styles.workspacePaneSnugFull
                : styles.workspacePaneSnugTimeline
              : styles.workspacePane
            : styles.aiStripPane
        }
        contentContainerStyle={styles.workspaceBody}
        showsVerticalScrollIndicator={activeTool !== null}
        nestedScrollEnabled
        scrollEventThrottle={16}
        onScrollBeginDrag={() => {
          isUserScrollingRef.current = true;
        }}
        onScrollEndDrag={() => {
          isUserScrollingRef.current = false;
        }}
        onMomentumScrollEnd={() => {
          isUserScrollingRef.current = false;
        }}
        onScroll={handleWorkspaceScroll}
        keyboardShouldPersistTaps="handled"
      >

        {/* AI DIRECTOR ONE-TAP POLISH STRIP */}
        {appMode === 'ai' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.aiPolishStrip}>
            <Pressable
              onPress={() =>
                commitBlueprint({
                  ...blueprint,
                  profile: {
                    ...blueprint.profile,
                    ai_sharpen: true,
                    contrast: 1.12,
                    saturation: 1.15,
                    color_lut: 'crisp_truecolor_food.cube',
                  },
                })
              }
              style={styles.aiPolishPill}
            >
              <StudioIcon name="sparkles" size={13} color={theme.primary} />
              <Text style={styles.aiPolishText}>AI Crisp 4K Enhance</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                commitBlueprint({
                  ...blueprint,
                  captions: { ...blueprint.captions, template_id: 'hormozi_punch' },
                })
              }
              style={styles.aiPolishPill}
            >
              <StudioIcon name="text" size={13} color={theme.primary} />
              <Text style={styles.aiPolishText}>AI Punch Captions</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                commitBlueprint({
                  ...blueprint,
                  audio_mix: {
                    ...blueprint.audio_mix,
                    vocal_chain: { ...blueprint.audio_mix.vocal_chain, eq_preset: 'studio_warmth_presence', mute: false },
                  },
                })
              }
              style={styles.aiPolishPill}
            >
              <StudioIcon name="audio" size={13} color={theme.successText} />
              <Text style={styles.aiPolishText}>AI Studio Vocal EQ</Text>
            </Pressable>
            {(
              [
                {
                  id: 'tpl_cyber',
                  label: 'Cyber Neon Look',
                  lut: 'cyber_neon.cube',
                  fx: 'neon_edge',
                  cap: 'neon_glow',
                  frame: 'neon',
                },
                {
                  id: 'tpl_cinema',
                  label: 'Golden Cinema Look',
                  lut: 'teal_orange_travel.cube',
                  fx: 'cinema_bars',
                  cap: 'aesthetic_minimal',
                  frame: 'cinema',
                },
                {
                  id: 'tpl_peach',
                  label: 'Soft Peach Look',
                  lut: 'pastel_peach.cube',
                  fx: 'sparkle_bokeh',
                  cap: 'aesthetic_minimal',
                  frame: 'rounded',
                },
              ] as const
            ).map(tplLook => (
              <Pressable
                key={tplLook.id}
                testID={`ai-look-${tplLook.id}`}
                onPress={() =>
                  commitBlueprint({
                    ...blueprint,
                    profile: {
                      ...blueprint.profile,
                      color_lut: tplLook.lut,
                      video_fx: tplLook.fx,
                      ai_sharpen: true,
                    },
                    canvas: { ...blueprint.canvas, frame_style: tplLook.frame },
                    captions: { ...blueprint.captions, template_id: tplLook.cap },
                  })
                }
                style={styles.aiPolishPill}
              >
                <StudioIcon name="filter" size={13} color={theme.accent} />
                <Text style={styles.aiPolishText}>{tplLook.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
        )}

      {/* TOOL 1: CLEAR LABELED CLIP EDIT BAR (NO REPEATS) */}
      {activeTool === 'trim' && selectedSegment && (
        <View testID="clip-edit-icon-bar" style={styles.card}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.iconActionStrip}>
            <Pressable
              testID="split-segment-btn"
              accessibilityLabel="Split clip at playhead"
              onPress={() => {
                splitSelectedSegment();
                setEditActionHint('✓ Split clip into two parts at playhead');
              }}
              style={styles.clipActionTile}
            >
              <StudioIcon name="split" size={16} color={theme.primary} />
              <Text style={styles.clipActionLabel}>Split</Text>
            </Pressable>
            <Pressable
              testID="trim-in-playhead-btn"
              accessibilityLabel="Trim start to playhead"
              onPress={() => {
                trimToPlayhead('start');
                setEditActionHint('✓ Trimmed clip start to current playhead');
              }}
              style={styles.clipActionTile}
            >
              <StudioIcon name="arrowRight" size={15} color={theme.primary} />
              <Text style={styles.clipActionLabel}>Trim In</Text>
            </Pressable>
            <Pressable
              testID="trim-out-playhead-btn"
              accessibilityLabel="Trim end to playhead"
              onPress={() => {
                trimToPlayhead('end');
                setEditActionHint('✓ Trimmed clip end to current playhead');
              }}
              style={styles.clipActionTile}
            >
              <StudioIcon name="arrowLeft" size={15} color={theme.primary} />
              <Text style={styles.clipActionLabel}>Trim Out</Text>
            </Pressable>
            <Pressable
              testID="duplicate-segment-btn"
              accessibilityLabel="Duplicate clip"
              onPress={duplicateSelectedSegment}
              style={styles.clipActionTile}
            >
              <StudioIcon name="duplicate" size={16} color={theme.primary} />
              <Text style={styles.clipActionLabel}>Duplicate</Text>
            </Pressable>
            <Pressable
              testID="freeze-segment-btn"
              accessibilityLabel="Freeze frame"
              onPress={freezeSelectedSegment}
              style={styles.clipActionTile}
            >
              <StudioIcon name="freeze" size={16} color={theme.primary} />
              <Text style={styles.clipActionLabel}>Freeze</Text>
            </Pressable>
            <Pressable
              testID="insert-blank-segment-btn"
              accessibilityLabel="Insert blank canvas pause clip"
              onPress={insertBlankSegment}
              style={styles.clipActionTile}
            >
              <StudioIcon name="canvas" size={15} color={theme.primary} />
              <Text style={styles.clipActionLabel}>Blank</Text>
            </Pressable>
            <Pressable
              testID="replace-clip-btn"
              accessibilityLabel="Replace clip"
              onPress={() => void handleReplaceSelectedClip()}
              style={styles.clipActionTile}
            >
              <StudioIcon name="refresh" size={15} color={theme.primary} />
              <Text style={styles.clipActionLabel}>Replace</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="Move clip earlier"
              onPress={() => moveSelectedSegment(-1)}
              style={styles.clipActionTile}
            >
              <StudioIcon name="prev" size={15} color={theme.primary} />
              <Text style={styles.clipActionLabel}>Order ◀</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="Move clip later"
              onPress={() => moveSelectedSegment(1)}
              style={styles.clipActionTile}
            >
              <StudioIcon name="next" size={15} color={theme.primary} />
              <Text style={styles.clipActionLabel}>Order ▶</Text>
            </Pressable>
            <Pressable
              testID="slip-back-btn"
              accessibilityLabel="Shift source video earlier"
              onPress={() => {
                slipSegmentWindow(selectedSegment.segment_id, -0.5, maxSourceDuration);
                setEditActionHint('✓ Shifted source video 0.5s earlier');
              }}
              style={styles.clipActionTile}
            >
              <StudioIcon name="rewind" size={15} color={theme.textSecondary} />
              <Text style={styles.clipActionLabel}>Shift ◀</Text>
            </Pressable>
            <Pressable
              testID="slip-fwd-btn"
              accessibilityLabel="Shift source video later"
              onPress={() => {
                slipSegmentWindow(selectedSegment.segment_id, 0.5, maxSourceDuration);
                setEditActionHint('✓ Shifted source video 0.5s later');
              }}
              style={styles.clipActionTile}
            >
              <StudioIcon name="forward" size={15} color={theme.textSecondary} />
              <Text style={styles.clipActionLabel}>Shift ▶</Text>
            </Pressable>
            <Pressable
              testID="reverse-segment-btn"
              accessibilityLabel="Reverse clip"
              onPress={() =>
                updateScopedSegments(
                  selectedSegment.segment_id,
                  { reversed: !selectedSegment.reversed },
                  'Reverse',
                )
              }
              style={[styles.clipActionTile, selectedSegment.reversed && styles.iconActionBtnActive]}
            >
              <StudioIcon
                name="reverse"
                size={16}
                color={selectedSegment.reversed ? theme.onPrimary : theme.primary}
              />
              <Text style={[styles.clipActionLabel, selectedSegment.reversed && styles.clipActionLabelActive]}>
                Reverse
              </Text>
            </Pressable>
            <Pressable
              testID="clip-fade-btn"
              accessibilityLabel="Toggle clip fade in and out"
              onPress={() => {
                const enabled = (selectedSegment.fade_in_sec ?? 0) > 0;
                updateScopedSegments(
                  selectedSegment.segment_id,
                  { fade_in_sec: enabled ? 0 : 0.5, fade_out_sec: enabled ? 0 : 0.5 },
                  enabled ? 'Fade Off' : '0.5s Fade',
                );
              }}
              style={[
                styles.clipActionTile,
                (selectedSegment.fade_in_sec ?? 0) > 0 && styles.iconActionBtnActive,
              ]}
            >
              <StudioIcon
                name="sparkles"
                size={15}
                color={(selectedSegment.fade_in_sec ?? 0) > 0 ? theme.onPrimary : theme.primary}
              />
              <Text
                style={[
                  styles.clipActionLabel,
                  (selectedSegment.fade_in_sec ?? 0) > 0 && styles.clipActionLabelActive,
                ]}
              >
                Fade
              </Text>
            </Pressable>
            <Pressable
              testID="toggle-clip-mute-btn"
              accessibilityLabel="Toggle clip sound"
              onPress={() =>
                updateScopedSegments(
                  selectedSegment.segment_id,
                  { volume: (selectedSegment.volume ?? 1) === 0 ? 1.0 : 0.0 },
                  (selectedSegment.volume ?? 1) === 0 ? 'Unmute' : 'Mute',
                )
              }
              style={[
                styles.clipActionTile,
                (selectedSegment.volume ?? 1) === 0 && styles.iconActionBtnWarn,
              ]}
            >
              <StudioIcon
                name={(selectedSegment.volume ?? 1) === 0 ? 'mute' : 'sound'}
                size={16}
                color={(selectedSegment.volume ?? 1) === 0 ? theme.dangerText : theme.primary}
              />
              <Text
                style={[
                  styles.clipActionLabel,
                  (selectedSegment.volume ?? 1) === 0 && styles.clipActionLabelWarn,
                ]}
              >
                {(selectedSegment.volume ?? 1) === 0 ? 'Unmute' : 'Mute'}
              </Text>
            </Pressable>
            <Pressable
              testID="clip-volume-toggle-btn"
              accessibilityLabel="Clip volume slider"
              onPress={() => setShowClipVolume(v => !v)}
              style={[styles.clipActionTile, showClipVolume && styles.iconActionBtnActive]}
            >
              <StudioIcon
                name="sliders"
                size={16}
                color={showClipVolume ? theme.onPrimary : theme.primary}
              />
              <Text style={[styles.clipActionLabel, showClipVolume && styles.clipActionLabelActive]}>
                Volume
              </Text>
            </Pressable>
            <Pressable
              testID="toggle-clip-active-btn"
              accessibilityLabel="Toggle clip visibility"
              onPress={() => {
                updateSegment(selectedSegment.segment_id, {
                  excluded_by_user: !selectedSegment.excluded_by_user,
                });
                setEditActionHint(
                  selectedSegment.excluded_by_user ? '✓ Clip restored on timeline' : '✓ Clip hidden from timeline',
                );
              }}
              style={[
                styles.clipActionTile,
                selectedSegment.excluded_by_user && styles.iconActionBtnWarn,
              ]}
            >
              <StudioIcon
                name={selectedSegment.excluded_by_user ? 'eyeOff' : 'eye'}
                size={16}
                color={selectedSegment.excluded_by_user ? theme.dangerText : theme.successText}
              />
              <Text
                style={[
                  styles.clipActionLabel,
                  selectedSegment.excluded_by_user && styles.clipActionLabelWarn,
                ]}
              >
                {selectedSegment.excluded_by_user ? 'Show' : 'Hide'}
              </Text>
            </Pressable>
            {blueprint.timeline_segments.length > 1 && (
              <Pressable
                testID="delete-segment-btn"
                accessibilityLabel="Delete clip"
                onPress={removeSelectedSegment}
                style={[styles.clipActionTile, styles.dangerPill]}
              >
                <StudioIcon name="trash" size={16} color={theme.dangerText} />
                <Text style={[styles.clipActionLabel, styles.clipActionLabelWarn]}>Delete</Text>
              </Pressable>
            )}
          </ScrollView>
          {showClipVolume && (
            <StudioProgressSlider
              sliderTestID="clip-volume-slider"
              decTestID="clip-volume-dec"
              incTestID="clip-volume-inc"
              label="Clip Vol"
              valueText={`${Math.round((selectedSegment.volume ?? 1.0) * 100)}%`}
              fraction={(selectedSegment.volume ?? 1.0) / 2.0}
              defaultFraction={0.5}
              styles={styles}
              onChangeFraction={frac =>
                updateScopedSegments(
                  selectedSegment.segment_id,
                  { volume: Number((frac * 2.0).toFixed(2)) },
                  'Clip Volume',
                )
              }
              onDec={() =>
                updateScopedSegments(
                  selectedSegment.segment_id,
                  { volume: Number(Math.max(0, (selectedSegment.volume ?? 1.0) - 0.15).toFixed(2)) },
                  'Clip Volume',
                )
              }
              onInc={() =>
                updateScopedSegments(
                  selectedSegment.segment_id,
                  { volume: Number(Math.min(2.0, (selectedSegment.volume ?? 1.0) + 0.15).toFixed(2)) },
                  'Clip Volume',
                )
              }
            />
          )}
        </View>
      )}

      {/* TOOL 2: VISUAL SPEED & VELOCITY CURVES STUDIO (0.25x – 20x) */}
      {activeTool === 'speed' && selectedSegment && (() => {
        const curSp = selectedSegment.speed || 1;
        return (
          <View testID="speed-progress-panel" style={styles.card}>
            <StudioProgressSlider
              sliderTestID="speed-progress-slider"
              decTestID="speed-dec-btn"
              incTestID="speed-inc-btn"
              valueText={formatSpeedLabel(curSp)}
              fraction={speedToFraction(curSp)}
              defaultFraction={0.25}
              styles={styles}
              onChangeFraction={frac => {
                const nextSp = fractionToSpeed(frac);
                const reqKey: PlanFeatureKey | null =
                  nextSp > 10 ? 'speed_20x' : nextSp > 4 ? 'speed_10x' : null;
                if (reqKey && !hasPlanAccess(planId, reqKey)) {
                  onRequestUpgrade?.(reqKey, `${formatSpeedLabel(nextSp)} Speed`);
                  return;
                }
                updateScopedSegments(selectedSegment.segment_id, { speed: nextSp }, 'Speed');
              }}
              onDec={() => {
                const step = curSp > 5 ? 1.0 : curSp > 2 ? 0.5 : 0.25;
                updateScopedSegments(
                  selectedSegment.segment_id,
                  { speed: Number(Math.max(0.25, curSp - step).toFixed(2)) },
                  'Speed',
                );
              }}
              onInc={() => {
                const step = curSp >= 5 ? 1.0 : curSp >= 2 ? 0.5 : 0.25;
                const nextSp = Number(Math.min(20.0, curSp + step).toFixed(2));
                const reqKey: PlanFeatureKey | null =
                  nextSp > 10 ? 'speed_20x' : nextSp > 4 ? 'speed_10x' : null;
                if (reqKey && !hasPlanAccess(planId, reqKey)) {
                  onRequestUpgrade?.(reqKey, `${formatSpeedLabel(nextSp)} Speed`);
                  return;
                }
                updateScopedSegments(selectedSegment.segment_id, { speed: nextSp }, 'Speed');
              }}
            />
          </View>
        );
      })()}

      {/* TOOL 2B: CANVAS (ASPECT RATIO + FRAME BORDERS) */}
      {activeTool === 'canvas' && (
        <View testID="canvas-studio-panel" style={styles.card}>
          {/* Aspect Ratio Wireframes */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
            {CANVAS_ASPECT_PRESETS.map(ca => {
              const active = blueprint.canvas.aspect_ratio === ca.id;
              const boxW = ca.width > ca.height ? 26 : ca.width === ca.height ? 18 : 13;
              const boxH = ca.width > ca.height ? 15 : ca.width === ca.height ? 18 : 22;
              return (
                <Pressable
                  key={ca.id}
                  testID={`canvas-ratio-${ca.id}`}
                  accessibilityLabel={`${ca.label} ${ca.platform}`}
                  onPress={() =>
                    commitBlueprint({
                      ...blueprint,
                      canvas: {
                        ...blueprint.canvas,
                        aspect_ratio: ca.id,
                        width: ca.width,
                        height: ca.height,
                      },
                      timeline_segments: blueprint.timeline_segments.map(seg => ({
                        ...seg,
                        crop_mode: seg.crop_mode && seg.crop_mode !== 'fill' ? seg.crop_mode : 'fit',
                      })),
                    })
                  }
                  style={[styles.canvasVisualTile, active && styles.canvasVisualTileActive]}
                >
                  <View
                    style={[
                      styles.canvasRatioWireframe,
                      {
                        width: boxW,
                        height: boxH,
                        borderColor: active ? theme.primary : theme.textMuted,
                      },
                    ]}
                  />
                  <Text style={[styles.canvasRatioText, active && styles.miniPillTextActive]}>
                    {ca.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Frame Border Styles */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
            {CANVAS_FRAME_OPTIONS.map(fr => {
              const active = (blueprint.canvas.frame_style ?? 'none') === fr.id;
              return (
                <Pressable
                  key={fr.id}
                  testID={`canvas-frame-${fr.id}`}
                  accessibilityRole="button"
                  accessibilityLabel={fr.label}
                  onPress={() =>
                    commitBlueprint({
                      ...blueprint,
                      canvas: { ...blueprint.canvas, frame_style: fr.id },
                    })
                  }
                  style={[styles.canvasVisualTile, active && styles.canvasVisualTileActive]}
                >
                  <View
                    style={[
                      styles.canvasFramePreview,
                      {
                        width: 34,
                        height: 26,
                        overflow: 'hidden',
                        backgroundColor: '#0f172a',
                        justifyContent: 'flex-end',
                      },
                      fr.id === 'rounded' && { borderRadius: 8, borderColor: '#38bdf8', borderWidth: 1.5 },
                      fr.id === 'polaroid' && { borderWidth: 2, borderBottomWidth: 7, borderColor: '#f8fafc', borderRadius: 2 },
                      fr.id === 'cinema' && { borderTopWidth: 5, borderBottomWidth: 5, borderColor: '#020617' },
                      fr.id === 'neon' && { borderColor: '#22d3ee', borderWidth: 2, borderRadius: 4 },
                      active && { backgroundColor: '#1e293b' },
                    ]}
                  >
                    <View style={{ position: 'absolute', top: 3, right: 4, width: 6, height: 6, borderRadius: 3, backgroundColor: fr.id === 'neon' ? '#ec4899' : '#fbbf24', opacity: 0.85 }} />
                    <View style={{ height: '42%', backgroundColor: fr.id === 'neon' ? 'rgba(34,211,238,0.28)' : 'rgba(56,189,248,0.28)' }} />
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* TOOL 2C: DEDICATED BACKGROUND STUDIO (BLUR / COLOR / GRADIENT / PATTERN / MARGIN) */}
      {activeTool === 'background' && (
        <View testID="background-studio-panel" style={styles.card}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
            {(
              [
                { id: 'blur', label: 'Blur' },
                { id: 'gradient', label: 'Gradient' },
                { id: 'solid', label: 'Solid' },
                { id: 'aesthetic', label: 'Aesthetic' },
                { id: 'pattern', label: 'Pattern' },
                { id: 'texture', label: 'Texture' },
              ] as const
            ).map(cat => {
              const selected = bgCategory === cat.id;
              return (
                <Pressable
                  key={`bgcat_${cat.id}`}
                  testID={`bg-cat-${cat.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => {
                    triggerSmoothLayout();
                    setBgCategory(cat.id);
                  }}
                  style={[styles.miniPill, selected && styles.miniPillActive]}
                >
                  <Text style={[styles.miniPillText, selected && styles.miniPillTextActive]}>{cat.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {(bgCategory === 'blur' ||
            bgCategory === 'gradient' ||
            bgCategory === 'solid' ||
            bgCategory === 'aesthetic') && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
            {CANVAS_BG_PRESETS.filter(bg => {
              if (bgCategory === 'blur') return Boolean(bg.blur);
              if (bgCategory === 'gradient') return bg.category === 'gradient' || (Boolean(bg.gradient) && bg.category !== 'aesthetic');
              if (bgCategory === 'aesthetic') return bg.category === 'aesthetic';
              if (bgCategory === 'solid') return !bg.blur && !bg.gradient;
              return true;
            }).map(bg => {
              const active = bg.blur
                ? Boolean(activeBgObj.background_blur) && (activeBgObj.background_blur_amount ?? 20) === (bg.blurAmount ?? 20)
                : bg.gradient
                  ? !activeBgObj.background_blur &&
                    (activeBgObj.background_pattern ?? 'none') === 'none' &&
                    activeBgObj.background_gradient?.[0] === bg.gradient[0] &&
                    activeBgObj.background_gradient?.[1] === bg.gradient[1]
                  : !activeBgObj.background_blur &&
                    (activeBgObj.background_pattern ?? 'none') === 'none' &&
                    !activeBgObj.background_gradient &&
                    Boolean(activeBgObj.background_hex) &&
                    activeBgObj.background_hex === bg.hex;
              return (
                <Pressable
                  key={`bg_${bg.id}`}
                  testID={`bg-swatch-${bg.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={bg.label}
                  onPress={() =>
                    commitBackground({
                      background_hex: bg.hex,
                      background_gradient: bg.blur ? null : (bg.gradient ?? null),
                      background_blur: Boolean(bg.blur),
                      background_blur_amount: bg.blur ? (bg.blurAmount ?? 20) : 0,
                      background_pattern: 'none',
                      background_padding:
                        (activeBgObj.background_padding ?? 0) === 0 ? 10 : activeBgObj.background_padding,
                    })
                  }
                  style={[styles.canvasCircleWrap, active && styles.canvasCircleWrapActive]}
                >
                  <View style={[styles.canvasCircleSwatch, { backgroundColor: bg.hex, overflow: 'hidden' }]}>
                    {bg.gradient ? (
                      <View style={{ flex: 1, width: '100%', height: '100%', flexDirection: 'column' }}>
                        {[0, 0.2, 0.4, 0.6, 0.8, 1].map((t, idx) => {
                          const parse = (h: string) => {
                            const c = h.replace('#', '');
                            return [
                              parseInt(c.slice(0, 2), 16) || 0,
                              parseInt(c.slice(2, 4), 16) || 0,
                              parseInt(c.slice(4, 6), 16) || 0,
                            ];
                          };
                          const [r1, g1, b1] = parse(bg.gradient![0]);
                          const [r2, g2, b2] = parse(bg.gradient![1]);
                          const r = Math.round(r1 + (r2 - r1) * t);
                          const g = Math.round(g1 + (g2 - g1) * t);
                          const b = Math.round(b1 + (b2 - b1) * t);
                          return (
                            <View
                              key={idx}
                              style={{ flex: 1, backgroundColor: `rgb(${r},${g},${b})` }}
                            />
                          );
                        })}
                        {bg.wallpaperOrbs?.map((orb, oIdx) => (
                          <View
                            key={`sorb_${oIdx}`}
                            style={{
                              position: 'absolute',
                              top: orb.top as `${number}%`,
                              left: orb.left as `${number}%`,
                              width: 16,
                              height: 16,
                              borderRadius: 8,
                              backgroundColor: orb.color,
                              opacity: Math.min(0.85, orb.opacity + 0.25),
                            }}
                          />
                        ))}
                        {bg.wallpaperArt === 'mountains' && (
                          <View style={{ position: 'absolute', bottom: -6, left: 2, width: 20, height: 20, backgroundColor: 'rgba(15,23,42,0.75)', transform: [{ rotate: '45deg' }] }} />
                        )}
                        {bg.wallpaperArt === 'moon_stars' && (
                          <View style={{ position: 'absolute', top: 5, right: 6, width: 9, height: 9, borderRadius: 5, backgroundColor: '#fef08a' }} />
                        )}
                        {bg.wallpaperArt === 'retro_sun' && (
                          <View style={{ position: 'absolute', top: 6, alignSelf: 'center', width: 14, height: 14, borderRadius: 7, backgroundColor: '#fb923c' }} />
                        )}
                        {bg.wallpaperArt === 'clouds' && (
                          <View style={{ position: 'absolute', bottom: 7, alignSelf: 'center', width: 18, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.6)' }} />
                        )}
                        {bg.wallpaperArt === 'botanical' && (
                          <View style={{ position: 'absolute', bottom: 0, alignSelf: 'center', width: 16, height: 20, borderTopLeftRadius: 8, borderTopRightRadius: 8, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.55)' }} />
                        )}
                        {bg.wallpaperArt === 'bauhaus' && (
                          <View style={{ position: 'absolute', top: 6, left: 6, width: 11, height: 11, borderRadius: 6, backgroundColor: '#fbbf24' }} />
                        )}
                        {bg.wallpaperArt === 'prism' && (
                          <View style={{ position: 'absolute', top: 12, left: -4, width: 38, height: 4, backgroundColor: '#22d3ee', transform: [{ rotate: '-28deg' }] }} />
                        )}
                        {bg.wallpaperArt === 'sakura' && (
                          <View style={{ position: 'absolute', top: 8, left: 8, width: 8, height: 5, borderRadius: 4, backgroundColor: '#fbcfe8', transform: [{ rotate: '25deg' }] }} />
                        )}
                      </View>
                    ) : bg.blur ? (() => {
                      const lvl = Math.max(0.15, Math.min(1, (bg.blurAmount ?? 20) / 40));
                      return (
                        <View
                          style={{
                            width: '100%',
                            height: '100%',
                            backgroundColor: '#1e3a8a',
                            overflow: 'hidden',
                          }}
                        >
                          <View style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '55%', backgroundColor: '#38bdf8', opacity: 0.45 + (1 - lvl) * 0.35 }} />
                          <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: '48%', backgroundColor: '#0f172a', opacity: 0.65 }} />
                          <View
                            style={{
                              position: 'absolute',
                              top: 6,
                              left: 8,
                              width: 14,
                              height: 14,
                              borderRadius: 7,
                              backgroundColor: '#e0f2fe',
                              opacity: 0.75 - lvl * 0.35,
                            }}
                          />
                          <View
                            style={[
                              StyleSheet.absoluteFill,
                              { backgroundColor: `rgba(186, 230, 253, ${0.12 + lvl * 0.48})` },
                            ]}
                          />
                        </View>
                      );
                    })() : null}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
          )}

          {(bgCategory === 'pattern' || bgCategory === 'texture') && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
            {CANVAS_PATTERN_OPTIONS.filter(pat => {
              if (bgCategory === 'pattern') return pat.id === 'none' || pat.category === 'pattern';
              if (bgCategory === 'texture') return pat.id === 'none' || pat.category === 'texture';
              return true;
            }).map(pat => {
              const active = (activeBgObj.background_pattern ?? 'none') === pat.id;
              return (
                <Pressable
                  key={`bgpat_${pat.id}`}
                  testID={`bg-pattern-${pat.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  onPress={() =>
                    commitBackground({
                      background_blur: false,
                      background_blur_amount: 0,
                      background_gradient: null,
                      background_hex: pat.baseHex ?? '#0f172a',
                      background_pattern: pat.id,
                      background_padding:
                        pat.id !== 'none' && (activeBgObj.background_padding ?? 0) === 0
                          ? 10
                          : activeBgObj.background_padding,
                    })
                  }
                  style={[styles.canvasVisualTile, active && styles.canvasVisualTileActive]}
                >
                  <View style={[styles.canvasPatternPreview, { overflow: 'hidden', backgroundColor: pat.baseHex ?? '#0f172a' }]}>
                    {pat.id === 'none' && (
                      <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 1.5, borderColor: theme.textMuted }} />
                    )}
                    {pat.id === 'grid' && (
                      <View style={{ width: 20, height: 20, justifyContent: 'space-evenly' }}>
                        <View style={{ height: 1, backgroundColor: '#38bdf8' }} />
                        <View style={{ height: 1, backgroundColor: '#38bdf8' }} />
                        <View style={{ position: 'absolute', left: 6, top: 0, bottom: 0, width: 1, backgroundColor: '#38bdf8' }} />
                        <View style={{ position: 'absolute', left: 13, top: 0, bottom: 0, width: 1, backgroundColor: '#38bdf8' }} />
                      </View>
                    )}
                    {pat.id === 'dots' && (
                      <View style={{ width: 20, height: 20, flexDirection: 'row', flexWrap: 'wrap', gap: 3, alignItems: 'center', justifyContent: 'center', padding: 2 }}>
                        {[0, 1, 2, 3].map(i => (
                          <View key={i} style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#34d399' }} />
                        ))}
                      </View>
                    )}
                    {pat.id === 'stripes' && (
                      <View style={{ width: 24, height: 24, justifyContent: 'space-evenly', transform: [{ rotate: '-35deg' }] }}>
                        <View style={{ height: 3, backgroundColor: '#fb7185' }} />
                        <View style={{ height: 3, backgroundColor: '#fbbf24' }} />
                      </View>
                    )}
                    {pat.id === 'vignette_glow' && (
                      <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: '#e879f9' }} />
                    )}
                    {pat.id === 'checker' && (
                      <View style={{ width: 20, height: 20, flexDirection: 'row', flexWrap: 'wrap' }}>
                        {[0, 1, 2, 3].map(i => (
                          <View
                            key={i}
                            style={{
                              width: 10,
                              height: 10,
                              backgroundColor: i === 0 || i === 3 ? '#a855f7' : '#f3e8ff',
                            }}
                          />
                        ))}
                      </View>
                    )}
                    {pat.id === 'crosshatch' && (
                      <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
                        <View style={{ position: 'absolute', width: 22, height: 1.5, backgroundColor: '#5eead4', transform: [{ rotate: '45deg' }] }} />
                        <View style={{ position: 'absolute', width: 22, height: 1.5, backgroundColor: '#5eead4', transform: [{ rotate: '-45deg' }] }} />
                      </View>
                    )}
                    {pat.id === 'chevron' && (
                      <View style={{ width: 14, height: 14, borderTopWidth: 2.5, borderRightWidth: 2.5, borderColor: '#fbbf24', transform: [{ rotate: '-45deg' }, { translateY: 2 }] }} />
                    )}
                    {pat.id === 'polka' && (
                      <View style={{ width: 20, height: 20, flexDirection: 'row', flexWrap: 'wrap', gap: 3, alignItems: 'center', justifyContent: 'center', padding: 2 }}>
                        {[0, 1, 2, 3].map(i => (
                          <View key={i} style={{ width: 5, height: 5, borderRadius: 2.5, backgroundColor: i % 2 === 0 ? '#fbcfe8' : '#fef08a' }} />
                        ))}
                      </View>
                    )}
                    {pat.id === 'scanlines' && (
                      <View style={{ width: 20, height: 18, justifyContent: 'space-between' }}>
                        {[0, 1, 2, 3].map(i => (
                          <View key={i} style={{ height: 1.5, backgroundColor: '#34d399' }} />
                        ))}
                      </View>
                    )}
                    {pat.id === 'grain' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#334155', flexDirection: 'row', flexWrap: 'wrap', padding: 2, gap: 2 }}>
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => (
                          <View key={i} style={{ width: 3, height: 3, borderRadius: 1.5, backgroundColor: i % 2 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(0,0,0,0.4)' }} />
                        ))}
                      </View>
                    )}
                    {pat.id === 'paper' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#e7e5e4', borderRadius: 3, padding: 3, justifyContent: 'space-around' }}>
                        <View style={{ height: 1, backgroundColor: 'rgba(120,113,108,0.35)' }} />
                        <View style={{ height: 1, backgroundColor: 'rgba(120,113,108,0.25)' }} />
                      </View>
                    )}
                    {pat.id === 'concrete' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#64748b', borderRadius: 3, alignItems: 'center', justifyContent: 'center' }}>
                        <View style={{ width: 12, height: 1.5, backgroundColor: 'rgba(255,255,255,0.3)', transform: [{ rotate: '-20deg' }] }} />
                      </View>
                    )}
                    {pat.id === 'canvas' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#d6d3d1', borderWidth: 1, borderColor: 'rgba(68,64,60,0.35)', borderStyle: 'dashed' }} />
                    )}
                    {pat.id === 'noise' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#1e1b4b', flexDirection: 'row', flexWrap: 'wrap', gap: 1.5, padding: 2 }}>
                        {[0, 1, 2, 3, 4, 5].map(i => (
                          <View key={i} style={{ width: 4, height: 2, backgroundColor: i % 2 === 0 ? '#a5b4fc' : '#f472b6' }} />
                        ))}
                      </View>
                    )}
                    {pat.id === 'linen' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#cbd5e1', justifyContent: 'space-evenly' }}>
                        <View style={{ height: 1, backgroundColor: 'rgba(51,65,85,0.3)' }} />
                        <View style={{ height: 1, backgroundColor: 'rgba(51,65,85,0.3)' }} />
                      </View>
                    )}
                    {pat.id === 'marble' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#f8fafc', borderRadius: 3, alignItems: 'center', justifyContent: 'center' }}>
                        <View style={{ width: 18, height: 2, backgroundColor: 'rgba(100,116,139,0.45)', transform: [{ rotate: '25deg' }] }} />
                      </View>
                    )}
                    {pat.id === 'brushed' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#475569', justifyContent: 'space-evenly' }}>
                        <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.35)' }} />
                        <View style={{ height: 1, backgroundColor: 'rgba(255,255,255,0.2)' }} />
                      </View>
                    )}
                    {pat.id === 'mirrors' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#0f172a', alignItems: 'center', justifyContent: 'center' }}>
                        <View style={{ width: 10, height: 10, borderWidth: 1.5, borderColor: '#38bdf8', backgroundColor: 'rgba(56,189,248,0.25)', transform: [{ rotate: '45deg' }] }} />
                      </View>
                    )}
                    {pat.id === 'terrazzo' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#f5f5f4', flexDirection: 'row', flexWrap: 'wrap', padding: 3, gap: 3 }}>
                        <View style={{ width: 5, height: 4, backgroundColor: '#f43f5e', borderRadius: 1 }} />
                        <View style={{ width: 4, height: 5, backgroundColor: '#0ea5e9', borderRadius: 1 }} />
                        <View style={{ width: 5, height: 4, backgroundColor: '#f59e0b', borderRadius: 1 }} />
                      </View>
                    )}
                    {pat.id === 'waves' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#0c4a6e', justifyContent: 'space-evenly', paddingHorizontal: 2 }}>
                        <View style={{ height: 3, borderRadius: 2, backgroundColor: 'rgba(56,189,248,0.55)' }} />
                        <View style={{ height: 3, borderRadius: 2, backgroundColor: 'rgba(56,189,248,0.35)' }} />
                      </View>
                    )}
                    {pat.id === 'wood' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#451a03', justifyContent: 'space-evenly' }}>
                        <View style={{ height: 2, backgroundColor: 'rgba(217,119,6,0.45)' }} />
                        <View style={{ height: 1.5, backgroundColor: 'rgba(120,53,15,0.6)' }} />
                      </View>
                    )}
                    {pat.id === 'frosted' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#1e293b', alignItems: 'center', justifyContent: 'center' }}>
                        <View style={{ width: 14, height: 14, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.28)' }} />
                      </View>
                    )}
                    {pat.id === 'diamonds' && (
                      <View style={{ width: 20, height: 20, alignItems: 'center', justifyContent: 'center' }}>
                        <View style={{ width: 10, height: 10, backgroundColor: '#c084fc', transform: [{ rotate: '45deg' }] }} />
                      </View>
                    )}
                    {pat.id === 'stars' && (
                      <View style={{ width: 20, height: 20, flexDirection: 'row', flexWrap: 'wrap', gap: 4, alignItems: 'center', justifyContent: 'center', padding: 3 }}>
                        <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#fde047' }} />
                        <View style={{ width: 3, height: 3, borderRadius: 2, backgroundColor: '#e0f2fe' }} />
                        <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: '#fde047' }} />
                      </View>
                    )}
                    {pat.id === 'confetti' && (
                      <View style={{ width: 20, height: 20, flexDirection: 'row', flexWrap: 'wrap', gap: 3, alignItems: 'center', justifyContent: 'center', padding: 3 }}>
                        <View style={{ width: 6, height: 3, backgroundColor: '#f43f5e', borderRadius: 1 }} />
                        <View style={{ width: 6, height: 3, backgroundColor: '#0ea5e9', borderRadius: 1 }} />
                        <View style={{ width: 6, height: 3, backgroundColor: '#f59e0b', borderRadius: 1 }} />
                      </View>
                    )}
                    {pat.id === 'hexagons' && (
                      <View style={{ width: 12, height: 12, borderRadius: 3, borderWidth: 2, borderColor: '#fbbf24' }} />
                    )}
                    {pat.id === 'triangles' && (
                      <View style={{ width: 10, height: 10, borderWidth: 2, borderColor: '#38bdf8', transform: [{ rotate: '45deg' }] }} />
                    )}
                    {pat.id === 'zigzag' && (
                      <View style={{ width: 16, height: 10, borderTopWidth: 2.5, borderLeftWidth: 2.5, borderColor: '#fef08a', transform: [{ rotate: '45deg' }] }} />
                    )}
                    {pat.id === 'circuit' && (
                      <View style={{ width: 16, height: 16, borderWidth: 1.5, borderColor: '#2dd4bf', borderRadius: 3, alignItems: 'center', justifyContent: 'center' }}>
                        <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: '#2dd4bf' }} />
                      </View>
                    )}
                    {pat.id === 'hearts' && (
                      <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: '#f472b6' }} />
                    )}
                    {pat.id === 'terracotta_clay' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#9a3412', justifyContent: 'space-evenly' }}>
                        <View style={{ height: 2, backgroundColor: 'rgba(254,215,170,0.35)' }} />
                        <View style={{ height: 2, backgroundColor: 'rgba(254,215,170,0.2)' }} />
                      </View>
                    )}
                    {pat.id === 'denim' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#1e3a8a', justifyContent: 'space-evenly' }}>
                        <View style={{ height: 1.5, backgroundColor: 'rgba(147,197,253,0.45)' }} />
                        <View style={{ height: 1.5, backgroundColor: 'rgba(147,197,253,0.35)' }} />
                      </View>
                    )}
                    {pat.id === 'gold_foil' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#713f12', justifyContent: 'space-evenly' }}>
                        <View style={{ height: 2.5, backgroundColor: '#fde047', opacity: 0.7 }} />
                        <View style={{ height: 2, backgroundColor: '#f59e0b', opacity: 0.55 }} />
                      </View>
                    )}
                    {pat.id === 'holographic' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#312e81', justifyContent: 'space-evenly' }}>
                        <View style={{ height: 3, backgroundColor: '#22d3ee', opacity: 0.75 }} />
                        <View style={{ height: 3, backgroundColor: '#ec4899', opacity: 0.75 }} />
                      </View>
                    )}
                    {pat.id === 'sandstone' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#d6b48a', justifyContent: 'space-evenly' }}>
                        <View style={{ height: 1.5, backgroundColor: 'rgba(120,53,15,0.35)' }} />
                        <View style={{ height: 1.5, backgroundColor: 'rgba(120,53,15,0.2)' }} />
                      </View>
                    )}
                    {pat.id === 'leather' && (
                      <View style={{ width: 20, height: 20, backgroundColor: '#271c19', borderWidth: 1, borderColor: 'rgba(214,211,209,0.25)', borderStyle: 'dashed' }} />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
          )}

        </View>
      )}

      {/* TOOL 3: VISUAL ANIMATION & TRANSITION STUDIO */}
      {activeTool === 'animate' && selectedSegment && (
        <View style={styles.card}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
            {(['All', 'In', 'Out', 'Combo', 'Camera', 'FX'] as const).map(cat => (
              <Pressable
                key={cat}
                onPress={() => {
                  triggerSmoothLayout();
                  setAnimCat(cat);
                }}
                style={[styles.miniPill, animCat === cat && styles.miniPillActive]}
              >
                <Text style={[styles.miniPillText, animCat === cat && styles.miniPillTextActive]}>{cat}</Text>
              </Pressable>
            ))}
            {[
              { label: '0.3s', ms: 300 },
              { label: '0.5s', ms: 500 },
              { label: '0.9s', ms: 900 },
              { label: '1.2s', ms: 1200 },
            ].map(sp => (
              <Pressable
                key={sp.ms}
                onPress={() => setAnimDurationMs(sp.ms)}
                style={[styles.miniPill, animDurationMs === sp.ms && styles.miniPillActive]}
              >
                <Text style={[styles.miniPillText, animDurationMs === sp.ms && styles.miniPillTextActive]}>
                  {sp.label}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          <ScrollView
            horizontal
            removeClippedSubviews={Platform.OS === 'android'}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.thumbStrip}
          >
            {ANIMATION_PRESETS.filter(a => animCat === 'All' || a.cat === animCat).map(an => {
              const active = (selectedSegment.animation_in ?? 'none') === an.id;
              const isFreeAnim =
                an.id === 'none' ||
                an.id === 'fade_in' ||
                an.id === 'fade_out' ||
                an.id === 'slide_up' ||
                an.id === 'slide_down' ||
                an.id === 'slide_left' ||
                an.id === 'slide_right';
              const isProStudioAnim =
                an.cat === 'FX' ||
                an.id === 'flip_3d' ||
                an.id === 'barrel_roll' ||
                an.id === 'horizon_tilt' ||
                an.id === 'elastic_drop' ||
                an.id === 'spin_zoom' ||
                an.id === 'turn_3d';
              const reqAnimFeature: PlanFeatureKey | null = isFreeAnim
                ? null
                : isProStudioAnim
                  ? 'camera_keyframes'
                  : 'clip_animations';
              const animLocked = Boolean(reqAnimFeature && !hasPlanAccess(planId, reqAnimFeature));
              return (
                <Pressable
                  key={an.id}
                  testID={`anim-opt-${an.id}`}
                  onPress={() => {
                    if (animLocked && reqAnimFeature) {
                      onRequestUpgrade?.(reqAnimFeature, `${an.label} Animation`);
                      return;
                    }
                    updateScopedSegments(selectedSegment.segment_id, { animation_in: an.id }, an.label);
                    const sStart = selectedSegment.timeline_start_sec ?? 0;
                    if (!selectedSegment.reversed && Math.abs(currentTime - sStart) > 0.12) {
                      seekTo(sStart);
                    }
                    triggerLiveAnimation(an.id);
                  }}
                  style={[
                    styles.visualThumbCard,
                    active && styles.visualThumbCardActive,
                    animLocked && styles.lockedBtnOpacity,
                  ]}
                >
                  <View style={styles.visualThumbBox}>
                    {sampleThumbUrl ? (
                      <Image fadeDuration={0} source={{ uri: sampleThumbUrl }} style={[styles.visualThumbImg, { opacity: 0.52 }]} />
                    ) : null}
                    <View style={styles.thumbOverlayBadge}>
                      <ClipAnimationGraphic
                        animId={an.id}
                        accent={active ? theme.primary : '#f8fafc'}
                        size={22}
                      />
                    </View>
                    {animLocked && reqAnimFeature && (
                      <View style={styles.lockOverlayPill}>
                        <Text style={styles.lockOverlayText}>
                          {reqAnimFeature === 'camera_keyframes' ? 'PRO' : 'CREATOR'}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text numberOfLines={1} style={[styles.thumbCardLabel, active && styles.thumbCardLabelActive]}>
                    {an.label}{animLocked ? ' 🔒' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={styles.label}>Transitions</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbStrip}>
            {TRANSITION_OPTIONS.map(tr => {
              const active = selectedSegment.transition_in === tr.id;
              const isFreeTransition = tr.id === 'hard_cut' || tr.id === 'crossfade_100ms';
              const trLocked = !isFreeTransition && !hasPlanAccess(planId, 'transitions_pro');
              return (
                <Pressable
                  key={tr.id}
                  testID={`transition-opt-${tr.id}`}
                  onPress={() => {
                    if (trLocked) {
                      onRequestUpgrade?.('transitions_pro', `${tr.label} Transition`);
                      return;
                    }
                    updateScopedSegments(selectedSegment.segment_id, { transition_in: tr.id }, tr.label);
                  }}
                  style={[
                    styles.visualTransitionCard,
                    active && styles.visualTransitionCardActive,
                    trLocked && styles.lockedBtnOpacity,
                  ]}
                >
                  <TransitionDiagramGraphic
                    transId={tr.id}
                    accent={active ? theme.primary : '#38bdf8'}
                  />
                  <Text numberOfLines={1} style={[styles.thumbCardLabel, active && styles.thumbCardLabelActive]}>
                    {tr.label}{trLocked ? ' 🔒' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* TOOL 4: CRYSTAL CLARITY FILTERS & VISUAL EFFECTS STUDIO */}
      {activeTool === 'filter' && (
        <View style={styles.card}>
          <View style={styles.filterTabTrack}>
            {(
              [
                { id: 'filters', label: 'Filters' },
                { id: 'fx', label: 'Effects' },
              ] as const
            ).map(vw => {
              const active = filterFxView === vw.id;
              return (
                <Pressable
                  key={vw.id}
                  testID={`filter-view-${vw.id}`}
                  onPress={() => setFilterFxView(vw.id)}
                  style={[styles.filterTabBtn, active && styles.filterTabBtnActive]}
                >
                  <Text style={[styles.filterTabText, active && styles.filterTabTextActive]}>
                    {vw.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {filterFxView !== 'fx' && (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
                {(['Enhance', 'Cinema', 'Portrait', 'Vibrant', 'Moody', 'Retro', 'B&W'] as const).map(cat => (
                  <Pressable
                    key={cat}
                    onPress={() => setFilterCat(cat)}
                    style={[styles.miniPill, filterCat === cat && styles.miniPillActive]}
                  >
                    <Text style={[styles.miniPillText, filterCat === cat && styles.miniPillTextActive]}>{cat}</Text>
                  </Pressable>
                ))}
              </ScrollView>

              <ScrollView
                horizontal
                removeClippedSubviews={Platform.OS === 'android'}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.thumbStrip}
              >
                {COLOR_FILTERS.filter(f => f.cat === filterCat).map((flt, fIdx) => {
                  const active = effectiveColorLut === flt.id;
                  const globalIdx = COLOR_FILTERS.findIndex(x => x.id === flt.id);
                  const locked = (globalIdx >= 0 ? globalIdx : fIdx) >= 12 && !hasPlanAccess(planId, 'all_filters');
                  return (
                    <Pressable
                      key={flt.id}
                      testID={`filter-thumb-${flt.id}`}
                      onPress={() => {
                        if (locked) {
                          onRequestUpgrade?.('all_filters', `${flt.label} LUT`);
                          return;
                        }
                        if (applyScope === 'clip' && selectedSegment) {
                          updateScopedSegments(selectedSegment.segment_id, { clip_filter: flt.id }, flt.label);
                        } else {
                          commitBlueprint({
                            ...blueprint,
                            profile: { ...blueprint.profile, color_lut: flt.id },
                            timeline_segments: blueprint.timeline_segments.map(s => ({
                              ...s,
                              clip_filter: flt.id,
                            })),
                          });
                          setEditActionHint(`✓✓ ${flt.label} filter applied to all clips`);
                        }
                      }}
                      style={[styles.visualThumbCard, active && styles.visualThumbCardActive, locked && styles.lockedBtnOpacity]}
                    >
                      <View style={[styles.visualThumbBox, { borderColor: flt.swatch }]}>
                        {sampleThumbUrl ? (
                          <Image fadeDuration={0} source={{ uri: sampleThumbUrl }} style={styles.visualThumbImg} />
                        ) : (
                          <View style={[StyleSheet.absoluteFill, { backgroundColor: `${flt.swatch}40` }]} />
                        )}
                        {flt.tint !== 'transparent' && (
                          <View
                            style={[
                              StyleSheet.absoluteFill,
                              { backgroundColor: flt.tint, opacity: filterIntensity },
                            ]}
                          />
                        )}
                        {locked && (
                          <View style={styles.lockOverlayPill}>
                            <Text style={styles.lockOverlayText}>CREATOR</Text>
                          </View>
                        )}
                      </View>
                      <Text numberOfLines={1} style={[styles.thumbCardLabel, active && styles.thumbCardLabelActive]}>
                        {flt.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <StudioProgressSlider
                sliderTestID="filter-strength-slider"
                decTestID="filter-strength-dec"
                incTestID="filter-strength-inc"
                label="Mix"
                valueText={`${Math.round(filterIntensity * 100)}%`}
                fraction={filterIntensity}
                defaultFraction={1.0}
                styles={styles}
                onChangeFraction={frac => {
                  const nextV = Number(frac.toFixed(2));
                  setFilterIntensity(nextV);
                  commitBlueprint({
                    ...blueprint,
                    profile: { ...blueprint.profile, filter_intensity: nextV },
                  });
                }}
                onDec={() => {
                  const nextV = Number(Math.max(0, filterIntensity - 0.1).toFixed(2));
                  setFilterIntensity(nextV);
                  commitBlueprint({
                    ...blueprint,
                    profile: { ...blueprint.profile, filter_intensity: nextV },
                  });
                }}
                onInc={() => {
                  const nextV = Number(Math.min(1, filterIntensity + 0.1).toFixed(2));
                  setFilterIntensity(nextV);
                  commitBlueprint({
                    ...blueprint,
                    profile: { ...blueprint.profile, filter_intensity: nextV },
                  });
                }}
              />

              {/* Filter Options: Quick Strength Presets, Raw Compare & HSL Tuner */}
              <View testID="filter-options-bar" style={styles.trackStrip}>
                {[
                  { id: 'subtle', label: '45%', val: 0.45 },
                  { id: 'balanced', label: '75%', val: 0.75 },
                  { id: 'full', label: '100%', val: 1.0 },
                ].map(opt => {
                  const activeOpt = Math.abs(filterIntensity - opt.val) < 0.05;
                  return (
                    <Pressable
                      key={opt.id}
                      testID={`filter-opt-${opt.id}`}
                      onPress={() => {
                        setFilterIntensity(opt.val);
                        commitBlueprint({
                          ...blueprint,
                          profile: { ...blueprint.profile, filter_intensity: opt.val },
                        });
                      }}
                      style={[styles.miniPill, activeOpt && styles.miniPillActive]}
                    >
                      <Text style={[styles.miniPillText, activeOpt && styles.miniPillTextActive]}>
                        {opt.label}
                      </Text>
                    </Pressable>
                  );
                })}
                <Pressable
                  testID="filter-hsl-toggle-btn"
                  onPress={() => setShowFilterHsl(v => !v)}
                  style={[styles.miniPill, showFilterHsl && styles.miniPillActive]}
                >
                  <Text style={[styles.miniPillText, showFilterHsl && styles.miniPillTextActive]}>
                    HSL
                  </Text>
                </Pressable>
                <Pressable
                  testID="filter-compare-btn"
                  onPress={() => setComparingOriginal(v => !v)}
                  style={[styles.miniPill, comparingOriginal && styles.miniPillActive]}
                >
                  <Text style={[styles.miniPillText, comparingOriginal && styles.miniPillTextActive]}>
                    {comparingOriginal ? 'Raw ON' : 'Before'}
                  </Text>
                </Pressable>
              </View>

              {showFilterHsl && (
                <View testID="filter-hsl-panel" style={styles.curvePanel}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.label}>HSL</Text>
                    <Pressable
                      testID="filter-hsl-reset-btn"
                      onPress={() =>
                        commitBlueprint({
                          ...blueprint,
                          profile: { ...blueprint.profile, filter_hsl: undefined },
                        })
                      }
                      style={styles.miniPill}
                    >
                      <Text style={styles.miniPillText}>Reset</Text>
                    </Pressable>
                  </View>
                  <StudioProgressSlider
                    sliderTestID="filter-hue-slider"
                    decTestID="filter-hue-dec"
                    incTestID="filter-hue-inc"
                    label="Hue"
                    valueText={`${filterHslVal.hue_deg >= 0 ? '+' : ''}${Math.round(filterHslVal.hue_deg)}°`}
                    fraction={(filterHslVal.hue_deg + 45) / 90}
                    defaultFraction={0.5}
                    styles={styles}
                    onChangeFraction={f =>
                      commitBlueprint({
                        ...blueprint,
                        profile: {
                          ...blueprint.profile,
                          filter_hsl: { ...filterHslVal, hue_deg: Math.round(-45 + f * 90) },
                        },
                      })
                    }
                    onDec={() =>
                      commitBlueprint({
                        ...blueprint,
                        profile: {
                          ...blueprint.profile,
                          filter_hsl: { ...filterHslVal, hue_deg: Math.max(-45, filterHslVal.hue_deg - 5) },
                        },
                      })
                    }
                    onInc={() =>
                      commitBlueprint({
                        ...blueprint,
                        profile: {
                          ...blueprint.profile,
                          filter_hsl: { ...filterHslVal, hue_deg: Math.min(45, filterHslVal.hue_deg + 5) },
                        },
                      })
                    }
                  />
                  <StudioProgressSlider
                    sliderTestID="filter-hsl-sat-slider"
                    decTestID="filter-hsl-sat-dec"
                    incTestID="filter-hsl-sat-inc"
                    label="Sat"
                    valueText={`${Math.round(filterHslVal.sat_boost * 100)}%`}
                    fraction={(filterHslVal.sat_boost - 0.5) / 1.3}
                    defaultFraction={0.5 / 1.3}
                    styles={styles}
                    onChangeFraction={f =>
                      commitBlueprint({
                        ...blueprint,
                        profile: {
                          ...blueprint.profile,
                          filter_hsl: { ...filterHslVal, sat_boost: Number((0.5 + f * 1.3).toFixed(2)) },
                        },
                      })
                    }
                    onDec={() =>
                      commitBlueprint({
                        ...blueprint,
                        profile: {
                          ...blueprint.profile,
                          filter_hsl: { ...filterHslVal, sat_boost: Number(Math.max(0.5, filterHslVal.sat_boost - 0.1).toFixed(2)) },
                        },
                      })
                    }
                    onInc={() =>
                      commitBlueprint({
                        ...blueprint,
                        profile: {
                          ...blueprint.profile,
                          filter_hsl: { ...filterHslVal, sat_boost: Number(Math.min(1.8, filterHslVal.sat_boost + 0.1).toFixed(2)) },
                        },
                      })
                    }
                  />
                  <StudioProgressSlider
                    sliderTestID="filter-hsl-luma-slider"
                    decTestID="filter-hsl-luma-dec"
                    incTestID="filter-hsl-luma-inc"
                    label="Light"
                    valueText={`${filterHslVal.luma_shift >= 0 ? '+' : ''}${Math.round(filterHslVal.luma_shift * 100)}%`}
                    fraction={(filterHslVal.luma_shift + 0.25) / 0.5}
                    defaultFraction={0.5}
                    styles={styles}
                    onChangeFraction={f =>
                      commitBlueprint({
                        ...blueprint,
                        profile: {
                          ...blueprint.profile,
                          filter_hsl: { ...filterHslVal, luma_shift: Number((-0.25 + f * 0.5).toFixed(2)) },
                        },
                      })
                    }
                    onDec={() =>
                      commitBlueprint({
                        ...blueprint,
                        profile: {
                          ...blueprint.profile,
                          filter_hsl: { ...filterHslVal, luma_shift: Number(Math.max(-0.25, filterHslVal.luma_shift - 0.05).toFixed(2)) },
                        },
                      })
                    }
                    onInc={() =>
                      commitBlueprint({
                        ...blueprint,
                        profile: {
                          ...blueprint.profile,
                          filter_hsl: { ...filterHslVal, luma_shift: Number(Math.min(0.25, filterHslVal.luma_shift + 0.05).toFixed(2)) },
                        },
                      })
                    }
                  />
                </View>
              )}
            </>
          )}

          {filterFxView !== 'filters' && (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
                {VIDEO_FX_CATEGORIES.map(fxCat => (
                  <Pressable
                    key={fxCat}
                    testID={`video-fx-cat-${fxCat.toLowerCase()}`}
                    onPress={() => setVideoFxCat(fxCat)}
                    style={[styles.miniPill, videoFxCat === fxCat && styles.miniPillActive]}
                  >
                    <Text style={[styles.miniPillText, videoFxCat === fxCat && styles.miniPillTextActive]}>
                      {fxCat}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>

              <ScrollView
                horizontal
                removeClippedSubviews={Platform.OS === 'android'}
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.thumbStrip}
              >
                {VIDEO_FX_OPTIONS.filter(
                  fx => videoFxCat === 'All' || fx.id === 'none' || fx.category === videoFxCat,
                ).map(fx => {
                  const active = effectiveVideoFx === fx.id;
                  const locked = fx.id !== 'none' && !hasPlanAccess(planId, 'visual_fx');
                  return (
                    <Pressable
                      key={fx.id}
                      testID={`video-fx-${fx.id}`}
                      onPress={() => {
                        if (locked) {
                          onRequestUpgrade?.('visual_fx', `${fx.label} Visual Effect`);
                          return;
                        }
                        if (applyScope === 'clip' && selectedSegment) {
                          updateScopedSegments(selectedSegment.segment_id, { clip_video_fx: fx.id }, fx.label);
                        } else {
                          commitBlueprint({
                            ...blueprint,
                            profile: { ...blueprint.profile, video_fx: fx.id, fx_intensity: fxIntensity },
                            timeline_segments: blueprint.timeline_segments.map(s => ({
                              ...s,
                              clip_video_fx: fx.id,
                            })),
                          });
                          setEditActionHint(`✓✓ ${fx.label} FX applied to all clips`);
                        }
                      }}
                      style={[
                        styles.effectCard,
                        { borderColor: active ? theme.primary : `${fx.accent}55` },
                        active && styles.effectCardActive,
                        locked && styles.lockedBtnOpacity,
                      ]}
                    >
                      <View style={[styles.visualThumbBox, { borderColor: fx.accent }]}>
                        {sampleThumbUrl ? (
                          <Image fadeDuration={0} source={{ uri: sampleThumbUrl }} style={styles.visualThumbImg} />
                        ) : (
                          <View style={[StyleSheet.absoluteFill, { backgroundColor: `${fx.accent}33` }]} />
                        )}
                        {fx.tint !== 'transparent' && (
                          <View style={[StyleSheet.absoluteFill, { backgroundColor: fx.tint, opacity: fxIntensity }]} />
                        )}
                        <VisualFxThumbArtwork fxId={fx.id} accent={fx.accent} />
                        <View style={styles.thumbOverlayBadge}>
                          <Text style={styles.thumbBadgeEmoji}>{fx.badge}</Text>
                        </View>
                      </View>
                      <Text numberOfLines={1} style={[styles.effectTitle, active && styles.miniPillTextActive]}>
                        {fx.label}{locked ? ' 🔒' : ''}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {effectiveVideoFx !== 'none' && (
                <StudioProgressSlider
                  sliderTestID="fx-intensity-slider"
                  decTestID="fx-intensity-dec"
                  incTestID="fx-intensity-inc"
                  label="FX Strength"
                  valueText={`${Math.round(fxIntensity * 100)}%`}
                  fraction={fxIntensity}
                  defaultFraction={0.8}
                  styles={styles}
                  onChangeFraction={frac => {
                    const nextV = Number(Math.max(0.15, Math.min(1.0, frac)).toFixed(2));
                    setFxIntensity(nextV);
                    commitBlueprint({
                      ...blueprint,
                      profile: { ...blueprint.profile, fx_intensity: nextV },
                    });
                  }}
                  onDec={() => {
                    const nextV = Number(Math.max(0.15, fxIntensity - 0.1).toFixed(2));
                    setFxIntensity(nextV);
                    commitBlueprint({
                      ...blueprint,
                      profile: { ...blueprint.profile, fx_intensity: nextV },
                    });
                  }}
                  onInc={() => {
                    const nextV = Number(Math.min(1.0, fxIntensity + 0.1).toFixed(2));
                    setFxIntensity(nextV);
                    commitBlueprint({
                      ...blueprint,
                      profile: { ...blueprint.profile, fx_intensity: nextV },
                    });
                  }}
                />
              )}
            </>
          )}
        </View>
      )}

      {/* TOOL 4B: PRO COLOR ADJUSTMENTS (DRAGGABLE SLIDERS FOR BRIGHTNESS, CONTRAST, SATURATION, WARMTH, VIGNETTE) */}
      {activeTool === 'adjust' && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Adjust</Text>
            <View style={styles.stageActions}>
              <Pressable
                testID="adjust-auto-enhance-btn"
                onPress={() => {
                  if (!hasPlanAccess(planId, 'ai_auto_master')) {
                    onRequestUpgrade?.('ai_auto_master', 'AI Auto Master');
                    return;
                  }
                  handleSmartAutoMaster();
                }}
                style={[styles.actionPill, styles.actionPillActive]}
              >
                <StudioIcon name="sparkles" size={12} color={theme.onPrimary} />
                <Text style={[styles.actionPillText, styles.actionPillTextActive]}>
                  Auto{!hasPlanAccess(planId, 'ai_auto_master') ? ' 🔒' : ''}
                </Text>
              </Pressable>
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
            {ADJUST_LOOK_PRESETS.map(preset => (
              <Pressable
                key={preset.id}
                testID={`adjust-preset-${preset.id}`}
                onPress={() =>
                  commitBlueprint({
                    ...blueprint,
                    profile: {
                      ...blueprint.profile,
                      brightness: preset.brightness,
                      contrast: preset.contrast,
                      saturation: preset.saturation,
                      warmth: preset.warmth,
                      vignette: preset.vignette,
                      highlights: preset.highlights,
                      fade_matte: preset.fade_matte,
                    },
                  })
                }
                style={styles.miniPill}
              >
                <Text style={styles.miniPillText}>{preset.label}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <StudioProgressSlider
            sliderTestID="adj-brightness-slider"
            decTestID="adj-brightness-dec"
            incTestID="adj-brightness-inc"
            label="Brightness"
            valueText={`${brightnessVal >= 0 ? '+' : ''}${Math.round(brightnessVal * 100)}%`}
            fraction={(brightnessVal + 0.4) / 0.8}
            defaultFraction={0.5}
            styles={styles}
            onChangeFraction={f =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, brightness: Number((-0.4 + f * 0.8).toFixed(2)) },
              })
            }
            onDec={() =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, brightness: Number(Math.max(-0.4, brightnessVal - 0.08).toFixed(2)) },
              })
            }
            onInc={() =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, brightness: Number(Math.min(0.4, brightnessVal + 0.08).toFixed(2)) },
              })
            }
          />
          <StudioProgressSlider
            sliderTestID="adj-contrast-slider"
            decTestID="adj-contrast-dec"
            incTestID="adj-contrast-inc"
            label="Contrast"
            valueText={`${Math.round(contrastVal * 100)}%`}
            fraction={(contrastVal - 0.5) / 1.3}
            defaultFraction={0.5 / 1.3}
            styles={styles}
            onChangeFraction={f =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, contrast: Number((0.5 + f * 1.3).toFixed(2)) },
              })
            }
            onDec={() =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, contrast: Number(Math.max(0.5, contrastVal - 0.1).toFixed(2)) },
              })
            }
            onInc={() =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, contrast: Number(Math.min(1.8, contrastVal + 0.1).toFixed(2)) },
              })
            }
          />
          <StudioProgressSlider
            sliderTestID="adj-saturation-slider"
            decTestID="adj-saturation-dec"
            incTestID="adj-saturation-inc"
            label="Saturation"
            valueText={`${Math.round(saturationVal * 100)}%`}
            fraction={saturationVal / 2.0}
            defaultFraction={0.5}
            styles={styles}
            onChangeFraction={f =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, saturation: Number((f * 2.0).toFixed(2)) },
              })
            }
            onDec={() =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, saturation: Number(Math.max(0.0, saturationVal - 0.15).toFixed(2)) },
              })
            }
            onInc={() =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, saturation: Number(Math.min(2.0, saturationVal + 0.15).toFixed(2)) },
              })
            }
          />
          <StudioProgressSlider
            sliderTestID="adj-warmth-slider"
            decTestID="adj-warmth-dec"
            incTestID="adj-warmth-inc"
            label="Warmth"
            valueText={`${warmthVal >= 0 ? '+' : ''}${Math.round(warmthVal * 100)}%`}
            fraction={(warmthVal + 0.5) / 1.0}
            defaultFraction={0.5}
            styles={styles}
            onChangeFraction={f =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, warmth: Number((-0.5 + f * 1.0).toFixed(2)) },
              })
            }
            onDec={() =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, warmth: Number(Math.max(-0.5, warmthVal - 0.1).toFixed(2)) },
              })
            }
            onInc={() =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, warmth: Number(Math.min(0.5, warmthVal + 0.1).toFixed(2)) },
              })
            }
          />
          <StudioProgressSlider
            sliderTestID="adj-vignette-slider"
            decTestID="adj-vignette-dec"
            incTestID="adj-vignette-inc"
            label="Vignette"
            valueText={`${Math.round(vignetteVal * 100)}%`}
            fraction={vignetteVal}
            defaultFraction={0}
            styles={styles}
            onChangeFraction={f =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, vignette: Number(f.toFixed(2)) },
              })
            }
            onDec={() =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, vignette: Number(Math.max(0.0, vignetteVal - 0.15).toFixed(2)) },
              })
            }
            onInc={() =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, vignette: Number(Math.min(1.0, vignetteVal + 0.15).toFixed(2)) },
              })
            }
          />
          <StudioProgressSlider
            sliderTestID="adj-highlights-slider"
            decTestID="adj-highlights-dec"
            incTestID="adj-highlights-inc"
            label="Highlights"
            valueText={`${highlightsVal >= 0 ? '+' : ''}${Math.round(highlightsVal * 100)}%`}
            fraction={(highlightsVal + 0.4) / 0.8}
            defaultFraction={0.5}
            styles={styles}
            onChangeFraction={f =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, highlights: Number((-0.4 + f * 0.8).toFixed(2)) },
              })
            }
            onDec={() =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, highlights: Number(Math.max(-0.4, highlightsVal - 0.08).toFixed(2)) },
              })
            }
            onInc={() =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, highlights: Number(Math.min(0.4, highlightsVal + 0.08).toFixed(2)) },
              })
            }
          />
          <StudioProgressSlider
            sliderTestID="adj-matte-slider"
            decTestID="adj-matte-dec"
            incTestID="adj-matte-inc"
            label="Matte Fade"
            valueText={`${Math.round(matteFadeVal * 200)}%`}
            fraction={matteFadeVal / 0.5}
            defaultFraction={0}
            styles={styles}
            onChangeFraction={f =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, fade_matte: Number((f * 0.5).toFixed(2)) },
              })
            }
            onDec={() =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, fade_matte: Number(Math.max(0.0, matteFadeVal - 0.08).toFixed(2)) },
              })
            }
            onInc={() =>
              commitBlueprint({
                ...blueprint,
                profile: { ...blueprint.profile, fade_matte: Number(Math.min(0.5, matteFadeVal + 0.08).toFixed(2)) },
              })
            }
          />

          {/* RGB Tone Curves (Shadows / Midtones / Highlights across Master, R, G, B) */}
          <View testID="adjust-curves-panel" style={styles.curvePanel}>
            <View style={styles.rowBetween}>
              <Text style={styles.label}>Curves</Text>
              <Pressable
                testID="curve-reset-btn"
                onPress={() =>
                  commitBlueprint({
                    ...blueprint,
                    profile: { ...blueprint.profile, color_curve: undefined },
                  })
                }
                style={styles.miniPill}
              >
                <Text style={styles.miniPillText}>Reset</Text>
              </Pressable>
            </View>
            <View style={styles.curveBodyRow}>
              <Svg width={78} height={58} viewBox="0 0 78 58" style={styles.curveSvgBox}>
                <Rect x={1} y={1} width={76} height={56} rx={6} fill="#0b1220" stroke="#1e293b" strokeWidth={1} />
                <Path d="M 4 54 L 74 4" stroke="rgba(148,163,184,0.28)" strokeWidth={1} strokeDasharray="3 3" fill="none" />
                {(() => {
                  const y0 = 54;
                  const x1 = 21.5;
                  const y1 = 54 - colorCurveVal.shadows * 50;
                  const x2 = 39;
                  const y2 = 54 - colorCurveVal.midtones * 50;
                  const x3 = 56.5;
                  const y3 = 54 - colorCurveVal.highlights * 50;
                  const strokeCol =
                    colorCurveVal.channel === 'r'
                      ? '#f87171'
                      : colorCurveVal.channel === 'g'
                        ? '#4ade80'
                        : colorCurveVal.channel === 'b'
                          ? '#60a5fa'
                          : '#e2e8f0';
                  return (
                    <>
                      <Path
                        d={`M 4 ${y0} L ${x1} ${y1.toFixed(1)} L ${x2} ${y2.toFixed(1)} L ${x3} ${y3.toFixed(1)} L 74 4`}
                        stroke={strokeCol}
                        strokeWidth={2}
                        fill="none"
                      />
                      <Circle cx={x1} cy={y1} r={2.8} fill={strokeCol} />
                      <Circle cx={x2} cy={y2} r={2.8} fill={strokeCol} />
                      <Circle cx={x3} cy={y3} r={2.8} fill={strokeCol} />
                    </>
                  );
                })()}
              </Svg>
              <View style={styles.curveChannelsCol}>
                <View style={styles.curveChannelRow}>
                  {(
                    [
                      { id: 'rgb', label: 'Master', color: '#e2e8f0' },
                      { id: 'r', label: 'R', color: '#f87171' },
                      { id: 'g', label: 'G', color: '#4ade80' },
                      { id: 'b', label: 'B', color: '#60a5fa' },
                    ] as const
                  ).map(ch => {
                    const activeCh = colorCurveVal.channel === ch.id;
                    return (
                      <Pressable
                        key={ch.id}
                        testID={`curve-ch-${ch.id}`}
                        onPress={() =>
                          commitBlueprint({
                            ...blueprint,
                            profile: {
                              ...blueprint.profile,
                              color_curve: { ...colorCurveVal, channel: ch.id },
                            },
                          })
                        }
                        style={[styles.miniPill, activeCh && { borderColor: ch.color, backgroundColor: `${ch.color}22` }]}
                      >
                        <Text style={[styles.miniPillText, activeCh && { color: ch.color }]}>{ch.label}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <StudioProgressSlider
                  sliderTestID="curve-shadows-slider"
                  decTestID="curve-shadows-dec"
                  incTestID="curve-shadows-inc"
                  label="Shadows"
                  valueText={`${Math.round(colorCurveVal.shadows * 100)}%`}
                  fraction={colorCurveVal.shadows}
                  defaultFraction={0.25}
                  styles={styles}
                  onChangeFraction={f =>
                    commitBlueprint({
                      ...blueprint,
                      profile: {
                        ...blueprint.profile,
                        color_curve: { ...colorCurveVal, shadows: Number(Math.max(0.05, Math.min(0.65, f)).toFixed(2)) },
                      },
                    })
                  }
                  onDec={() =>
                    commitBlueprint({
                      ...blueprint,
                      profile: {
                        ...blueprint.profile,
                        color_curve: { ...colorCurveVal, shadows: Number(Math.max(0.05, colorCurveVal.shadows - 0.05).toFixed(2)) },
                      },
                    })
                  }
                  onInc={() =>
                    commitBlueprint({
                      ...blueprint,
                      profile: {
                        ...blueprint.profile,
                        color_curve: { ...colorCurveVal, shadows: Number(Math.min(0.65, colorCurveVal.shadows + 0.05).toFixed(2)) },
                      },
                    })
                  }
                />
                <StudioProgressSlider
                  sliderTestID="curve-midtones-slider"
                  decTestID="curve-midtones-dec"
                  incTestID="curve-midtones-inc"
                  label="Midtones"
                  valueText={`${Math.round(colorCurveVal.midtones * 100)}%`}
                  fraction={colorCurveVal.midtones}
                  defaultFraction={0.5}
                  styles={styles}
                  onChangeFraction={f =>
                    commitBlueprint({
                      ...blueprint,
                      profile: {
                        ...blueprint.profile,
                        color_curve: { ...colorCurveVal, midtones: Number(Math.max(0.15, Math.min(0.85, f)).toFixed(2)) },
                      },
                    })
                  }
                  onDec={() =>
                    commitBlueprint({
                      ...blueprint,
                      profile: {
                        ...blueprint.profile,
                        color_curve: { ...colorCurveVal, midtones: Number(Math.max(0.15, colorCurveVal.midtones - 0.05).toFixed(2)) },
                      },
                    })
                  }
                  onInc={() =>
                    commitBlueprint({
                      ...blueprint,
                      profile: {
                        ...blueprint.profile,
                        color_curve: { ...colorCurveVal, midtones: Number(Math.min(0.85, colorCurveVal.midtones + 0.05).toFixed(2)) },
                      },
                    })
                  }
                />
                <StudioProgressSlider
                  sliderTestID="curve-highlights-slider"
                  decTestID="curve-highlights-dec"
                  incTestID="curve-highlights-inc"
                  label="Highs"
                  valueText={`${Math.round(colorCurveVal.highlights * 100)}%`}
                  fraction={colorCurveVal.highlights}
                  defaultFraction={0.75}
                  styles={styles}
                  onChangeFraction={f =>
                    commitBlueprint({
                      ...blueprint,
                      profile: {
                        ...blueprint.profile,
                        color_curve: { ...colorCurveVal, highlights: Number(Math.max(0.35, Math.min(0.95, f)).toFixed(2)) },
                      },
                    })
                  }
                  onDec={() =>
                    commitBlueprint({
                      ...blueprint,
                      profile: {
                        ...blueprint.profile,
                        color_curve: { ...colorCurveVal, highlights: Number(Math.max(0.35, colorCurveVal.highlights - 0.05).toFixed(2)) },
                      },
                    })
                  }
                  onInc={() =>
                    commitBlueprint({
                      ...blueprint,
                      profile: {
                        ...blueprint.profile,
                        color_curve: { ...colorCurveVal, highlights: Number(Math.min(0.95, colorCurveVal.highlights + 0.05).toFixed(2)) },
                      },
                    })
                  }
                />
              </View>
            </View>
          </View>
        </View>
      )}

      {/* TOOL 5: CROP FRAME RATIO (PER CLIP) */}
      {activeTool === 'transform' && selectedSegment && (
        <View style={styles.card}>
          <CropRatioStrip
            selectedRatio={selectedSegment.crop_ratio ?? 'original'}
            onSelectRatio={ratioId => updateSegment(selectedSegment.segment_id, { crop_ratio: ratioId })}
            testIDPrefix="crop-ratio"
            theme={theme}
            styles={styles}
          />
        </View>
      )}

      {/* TOOL 5A: DEDICATED ROTATE & STRAIGHTEN TOOL */}
      {activeTool === 'rotate' && selectedSegment && (
        <View testID="rotate-studio-panel" style={styles.card}>
          <Text style={styles.cardTitle}>
            Rotate &amp; Straighten ({((selectedSegment.rotation_deg ?? 0) + (selectedSegment.fine_rotate_deg ?? 0)).toFixed(0)}°)
          </Text>
          <View style={styles.iconActionStrip}>
            <Pressable
              testID="rotate-tool-ccw-btn"
              accessibilityLabel="Rotate 90 left"
              onPress={() =>
                updateScopedSegments(selectedSegment.segment_id, {
                  rotation_deg: ((selectedSegment.rotation_deg ?? 0) + 270) % 360,
                }, 'Rotate -90°')
              }
              style={styles.clipActionTile}
            >
              <StudioIcon name="rotateCcw" size={16} color={theme.primary} />
              <Text style={styles.clipActionLabel}>-90°</Text>
            </Pressable>
            <Pressable
              testID="rotate-tool-cw-btn"
              accessibilityLabel="Rotate 90 right"
              onPress={() =>
                updateScopedSegments(selectedSegment.segment_id, {
                  rotation_deg: ((selectedSegment.rotation_deg ?? 0) + 90) % 360,
                }, 'Rotate +90°')
              }
              style={styles.clipActionTile}
            >
              <StudioIcon name="rotateCw" size={16} color={theme.primary} />
              <Text style={styles.clipActionLabel}>+90°</Text>
            </Pressable>
            <Pressable
              testID="rotate-tool-180-btn"
              onPress={() =>
                updateScopedSegments(selectedSegment.segment_id, {
                  rotation_deg: ((selectedSegment.rotation_deg ?? 0) + 180) % 360,
                }, 'Rotate 180°')
              }
              style={styles.clipActionTile}
            >
              <Text style={styles.miniPillText}>180°</Text>
              <Text style={styles.clipActionLabel}>Invert</Text>
            </Pressable>
            <Pressable
              testID="rotate-tool-fliph-btn"
              onPress={() =>
                updateScopedSegments(selectedSegment.segment_id, { flip_h: !selectedSegment.flip_h }, 'Flip H')
              }
              style={[styles.clipActionTile, selectedSegment.flip_h && styles.iconActionBtnActive]}
            >
              <StudioIcon name="flipH" size={16} color={selectedSegment.flip_h ? theme.onPrimary : theme.primary} />
              <Text style={[styles.clipActionLabel, selectedSegment.flip_h && styles.clipActionLabelActive]}>
                Flip H
              </Text>
            </Pressable>
            <Pressable
              testID="rotate-tool-flipv-btn"
              onPress={() =>
                updateScopedSegments(selectedSegment.segment_id, { flip_v: !selectedSegment.flip_v }, 'Flip V')
              }
              style={[styles.clipActionTile, selectedSegment.flip_v && styles.iconActionBtnActive]}
            >
              <StudioIcon name="flipV" size={16} color={selectedSegment.flip_v ? theme.onPrimary : theme.primary} />
              <Text style={[styles.clipActionLabel, selectedSegment.flip_v && styles.clipActionLabelActive]}>
                Flip V
              </Text>
            </Pressable>
          </View>
          <StudioProgressSlider
            sliderTestID="rotate-angle-slider"
            decTestID="rotate-angle-dec"
            incTestID="rotate-angle-inc"
            label="Straighten"
            valueText={`${(selectedSegment.fine_rotate_deg ?? 0) >= 0 ? '+' : ''}${Math.round(selectedSegment.fine_rotate_deg ?? 0)}°`}
            fraction={((selectedSegment.fine_rotate_deg ?? 0) + 45) / 90}
            defaultFraction={0.5}
            styles={styles}
            onChangeFraction={f =>
              updateScopedSegments(selectedSegment.segment_id, {
                fine_rotate_deg: Number((-45 + f * 90).toFixed(1)),
              }, 'Tilt')
            }
            onDec={() =>
              updateScopedSegments(selectedSegment.segment_id, {
                fine_rotate_deg: Number(Math.max(-45, (selectedSegment.fine_rotate_deg ?? 0) - 5).toFixed(1)),
              }, 'Tilt')
            }
            onInc={() =>
              updateScopedSegments(selectedSegment.segment_id, {
                fine_rotate_deg: Number(Math.min(45, (selectedSegment.fine_rotate_deg ?? 0) + 5).toFixed(1)),
              }, 'Tilt')
            }
          />
        </View>
      )}

      {/* TOOL 5B: MASK ON FRAME */}
      {activeTool === 'mask' && selectedSegment && (
        <View style={styles.card}>
          <MaskControlsPanel
            maskShape={selectedSegment.mask_shape ?? 'none'}
            maskBorderHex={selectedSegment.mask_border_hex}
            maskScale={selectedSegment.mask_scale ?? 1.0}
            showCustomColor={showMaskCustomColor}
            onToggleCustomColor={() => setShowMaskCustomColor(v => !v)}
            onSelectShape={(shapeId, label) =>
              updateScopedSegments(selectedSegment.segment_id, { mask_shape: shapeId }, `Mask ${label}`)
            }
            onSelectColor={hex =>
              updateScopedSegments(selectedSegment.segment_id, { mask_border_hex: hex }, 'Mask Color')
            }
            onChangeScale={nextScale =>
              updateScopedSegments(selectedSegment.segment_id, { mask_scale: nextScale }, 'Mask Size')
            }
            shapeTestIDPrefix="clip-mask"
            controlTestIDPrefix="mask"
            theme={theme}
            styles={styles}
          />
        </View>
      )}

      {/* TOOL 5C: PICTURE-IN-PICTURE (INSHOT-STYLE, ZERO SCROLL) */}
      {activeTool === 'pip' && (
        <View style={styles.card}>
          {pipOverlays.length === 0 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Pressable testID="pip-import-media-btn" onPress={handleImportPipMedia} style={[styles.actionPill, styles.actionPillActive]}>
                <Text style={styles.actionPillTextActive}>+ Add PIP</Text>
              </Pressable>
              <Pressable testID="pip-add-btn" onPress={() => handleAddPipOverlay('rounded')} style={styles.actionPill}>
                <Text style={styles.actionPillText}>+ PIP Cam</Text>
              </Pressable>
            </View>
          ) : (() => {
            const activePip = pipOverlays.find(p => p.pip_id === selectedPipId) ?? pipOverlays[pipOverlays.length - 1];
            if (!activePip) return null;
            return (
              <>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.iconActionStrip}>
                  <Pressable
                    testID="pip-action-add"
                    onPress={handleImportPipMedia}
                    style={styles.clipActionTile}
                  >
                    <StudioIcon name="plus" size={16} color={theme.primary} />
                    <Text style={styles.clipActionLabel}>PIP</Text>
                  </Pressable>
                  <Pressable
                    testID="pip-action-edit"
                    onPress={() => setPipSubTool('edit')}
                    style={[styles.clipActionTile, pipSubTool === 'edit' && styles.iconActionBtnActive]}
                  >
                    <StudioIcon name="sliders" size={16} color={pipSubTool === 'edit' ? theme.onPrimary : theme.primary} />
                    <Text style={[styles.clipActionLabel, pipSubTool === 'edit' && styles.clipActionLabelActive]}>Edit</Text>
                  </Pressable>
                  <Pressable
                    testID="pip-action-duration"
                    onPress={() => setPipSubTool('duration')}
                    style={[styles.clipActionTile, pipSubTool === 'duration' && styles.iconActionBtnActive]}
                  >
                    <StudioIcon name="clock" size={16} color={pipSubTool === 'duration' ? theme.onPrimary : theme.primary} />
                    <Text style={[styles.clipActionLabel, pipSubTool === 'duration' && styles.clipActionLabelActive]}>Duration</Text>
                  </Pressable>
                  <Pressable
                    testID="pip-split-btn"
                    onPress={() => openPipSplitSheet(activePip)}
                    style={styles.clipActionTile}
                  >
                    <StudioIcon name="split" size={16} color={theme.primary} />
                    <Text style={styles.clipActionLabel}>Split</Text>
                  </Pressable>
                  <Pressable
                    testID="pip-delete-btn"
                    onPress={() => handleRemovePip(activePip.pip_id)}
                    style={[styles.clipActionTile, styles.dangerPill]}
                  >
                    <StudioIcon name="trash" size={16} color={theme.dangerText} />
                    <Text style={[styles.clipActionLabel, styles.clipActionLabelWarn]}>Delete</Text>
                  </Pressable>
                  <Pressable
                    testID="pip-action-filter"
                    onPress={() => setPipSubTool('filter')}
                    style={[styles.clipActionTile, pipSubTool === 'filter' && styles.iconActionBtnActive]}
                  >
                    <StudioIcon name="filter" size={16} color={pipSubTool === 'filter' ? theme.onPrimary : theme.primary} />
                    <Text style={[styles.clipActionLabel, pipSubTool === 'filter' && styles.clipActionLabelActive]}>Filter</Text>
                  </Pressable>
                  <Pressable
                    testID="pip-action-volume"
                    onPress={() => setPipSubTool('volume')}
                    style={[styles.clipActionTile, pipSubTool === 'volume' && styles.iconActionBtnActive]}
                  >
                    <StudioIcon name="sound" size={16} color={pipSubTool === 'volume' ? theme.onPrimary : theme.primary} />
                    <Text style={[styles.clipActionLabel, pipSubTool === 'volume' && styles.clipActionLabelActive]}>Volume</Text>
                  </Pressable>
                  <Pressable
                    testID="pip-action-animation"
                    onPress={() => setPipSubTool('animation')}
                    style={[styles.clipActionTile, pipSubTool === 'animation' && styles.iconActionBtnActive]}
                  >
                    <StudioIcon name="animate" size={16} color={pipSubTool === 'animation' ? theme.onPrimary : theme.primary} />
                    <Text style={[styles.clipActionLabel, pipSubTool === 'animation' && styles.clipActionLabelActive]}>Animation</Text>
                  </Pressable>
                  <Pressable
                    testID="pip-action-crop"
                    onPress={() => {
                      setPipSubTool('crop');
                      setDraftPipCropRatio(activePip.crop_ratio ?? 'original');
                      setDraftPipCropFocal({
                        x: activePip.crop_focal_x ?? 0.5,
                        y: activePip.crop_focal_y ?? 0.5,
                      });
                      setDraftPipCropZoom(activePip.crop_zoom ?? 1);
                      setShowPipCropModal(true);
                    }}
                    style={[styles.clipActionTile, pipSubTool === 'crop' && styles.iconActionBtnActive]}
                  >
                    <StudioIcon name="crop" size={16} color={pipSubTool === 'crop' ? theme.onPrimary : theme.primary} />
                    <Text style={[styles.clipActionLabel, pipSubTool === 'crop' && styles.clipActionLabelActive]}>Crop</Text>
                  </Pressable>
                  <Pressable
                    testID="pip-action-mask"
                    onPress={() => setPipSubTool('mask')}
                    style={[styles.clipActionTile, pipSubTool === 'mask' && styles.iconActionBtnActive]}
                  >
                    <StudioIcon name="mask" size={16} color={pipSubTool === 'mask' ? theme.onPrimary : theme.primary} />
                    <Text style={[styles.clipActionLabel, pipSubTool === 'mask' && styles.clipActionLabelActive]}>Mask</Text>
                  </Pressable>
                  <Pressable
                    testID="pip-action-speed"
                    onPress={() => setPipSubTool('speed')}
                    style={[styles.clipActionTile, pipSubTool === 'speed' && styles.iconActionBtnActive]}
                  >
                    <StudioIcon name="speed" size={16} color={pipSubTool === 'speed' ? theme.onPrimary : theme.primary} />
                    <Text style={[styles.clipActionLabel, pipSubTool === 'speed' && styles.clipActionLabelActive]}>Speed</Text>
                  </Pressable>
                  <Pressable
                    testID="pip-replace-btn"
                    onPress={() => handleReplacePipMedia(activePip.pip_id)}
                    style={styles.clipActionTile}
                  >
                    <StudioIcon name="refresh" size={16} color={theme.primary} />
                    <Text style={styles.clipActionLabel}>Replace</Text>
                  </Pressable>
                  <Pressable
                    testID="pip-duplicate-btn"
                    onPress={() => handleDuplicatePip(activePip)}
                    style={styles.clipActionTile}
                  >
                    <StudioIcon name="duplicate" size={16} color={theme.primary} />
                    <Text style={styles.clipActionLabel}>Duplicate</Text>
                  </Pressable>
                  <Pressable
                    testID="pip-freeze-btn"
                    onPress={() => handleUpdatePip(activePip.pip_id, { frozen: !activePip.frozen })}
                    style={[styles.clipActionTile, activePip.frozen && styles.iconActionBtnActive]}
                  >
                    <StudioIcon name="freeze" size={16} color={activePip.frozen ? theme.onPrimary : theme.primary} />
                    <Text style={[styles.clipActionLabel, activePip.frozen && styles.clipActionLabelActive]}>Freeze</Text>
                  </Pressable>
                </ScrollView>

                {pipSubTool === 'duration' && (
                  <View style={{ gap: 6 }}>
                    <StudioProgressSlider
                      sliderTestID="pip-dur-slider"
                      label="Duration"
                      valueText={`${(activePip.end_sec - activePip.start_sec).toFixed(1)}s`}
                      fraction={Math.max(0.05, Math.min(1, (activePip.end_sec - activePip.start_sec) / Math.max(1, computedTotalDuration)))}
                      defaultFraction={0.5}
                      styles={styles}
                      onChangeFraction={f => {
                        const dur = Math.max(0.5, f * Math.max(1, computedTotalDuration));
                        handleUpdatePipTiming(activePip.pip_id, activePip.start_sec, activePip.start_sec + dur);
                      }}
                    />
                  </View>
                )}

                {pipSubTool === 'filter' && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbStrip}>
                    {COLOR_FILTERS.slice(0, 18).map(flt => {
                      const activeF = (activePip.filter_id ?? 'cutclip_crystal_rec709.cube') === flt.id;
                      return (
                        <Pressable
                          key={`pf_${flt.id}`}
                          testID={`pip-filter-${flt.id}`}
                          onPress={() => handleUpdatePip(activePip.pip_id, { filter_id: flt.id })}
                          style={[styles.visualThumbCard, activeF && styles.visualThumbCardActive]}
                        >
                          <View style={styles.visualThumbBox}>
                            {sampleThumbUrl ? (
                              <Image fadeDuration={0} source={{ uri: sampleThumbUrl }} style={styles.visualThumbImg} />
                            ) : null}
                            <View style={[StyleSheet.absoluteFill, { backgroundColor: flt.tint || 'transparent' }]} />
                          </View>
                          <Text numberOfLines={1} style={[styles.thumbCardLabel, activeF && styles.thumbCardLabelActive]}>
                            {flt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                )}

                {pipSubTool === 'volume' && (
                  <View style={{ gap: 6 }}>
                    <StudioProgressSlider
                      sliderTestID="pip-volume-slider"
                      decTestID="pip-volume-dec"
                      incTestID="pip-volume-inc"
                      label="Volume"
                      valueText={`${Math.round((activePip.volume ?? 1.0) * 100)}%`}
                      fraction={(activePip.volume ?? 1.0) / 2.0}
                      defaultFraction={0.5}
                      styles={styles}
                      onChangeFraction={f =>
                        handleUpdatePip(activePip.pip_id, {
                          volume: Number((f * 2.0).toFixed(2)),
                          muted: f <= 0.02,
                        })
                      }
                      onDec={() =>
                        handleUpdatePip(activePip.pip_id, {
                          volume: Number(Math.max(0, (activePip.volume ?? 1.0) - 0.15).toFixed(2)),
                        })
                      }
                      onInc={() =>
                        handleUpdatePip(activePip.pip_id, {
                          volume: Number(Math.min(2.0, (activePip.volume ?? 1.0) + 0.15).toFixed(2)),
                          muted: false,
                        })
                      }
                    />
                  </View>
                )}

                {pipSubTool === 'animation' && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbStrip}>
                    {ANIMATION_PRESETS.slice(0, 20).map(an => {
                      const activeA = (activePip.animation ?? 'none') === an.id;
                      return (
                        <Pressable
                          key={`pan_${an.id}`}
                          testID={`pip-subanim-${an.id}`}
                          onPress={() => handleUpdatePip(activePip.pip_id, { animation: an.id })}
                          style={[styles.visualThumbCard, activeA && styles.visualThumbCardActive]}
                        >
                          <View style={styles.visualThumbBox}>
                            {sampleThumbUrl ? (
                              <Image fadeDuration={0} source={{ uri: sampleThumbUrl }} style={[styles.visualThumbImg, { opacity: 0.52 }]} />
                            ) : null}
                            <View style={styles.thumbOverlayBadge}>
                              <ClipAnimationGraphic animId={an.id} accent={activeA ? theme.primary : '#f8fafc'} size={22} />
                            </View>
                          </View>
                          <Text numberOfLines={1} style={[styles.thumbCardLabel, activeA && styles.thumbCardLabelActive]}>
                            {an.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                )}

                {pipSubTool === 'crop' && (
                  <View style={{ gap: 8 }}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.miniPillText}>
                        Crop Ratio: {(activePip.crop_ratio ?? 'original').toUpperCase()}
                      </Text>
                      <Pressable
                        testID="pip-open-crop-modal-btn"
                        onPress={() => {
                          setDraftPipCropRatio(activePip.crop_ratio ?? 'original');
                          setDraftPipCropFocal({
                            x: activePip.crop_focal_x ?? 0.5,
                            y: activePip.crop_focal_y ?? 0.5,
                          });
                          setDraftPipCropZoom(activePip.crop_zoom ?? 1);
                          setShowPipCropModal(true);
                        }}
                        style={[styles.miniPill, styles.miniPillActive]}
                      >
                        <Text style={styles.miniPillTextActive}>Open Crop Window</Text>
                      </Pressable>
                    </View>
                  </View>
                )}

                {pipSubTool === 'speed' && (
                  <StudioProgressSlider
                    sliderTestID="pip-speed-slider"
                    decTestID="pip-speed-dec"
                    incTestID="pip-speed-inc"
                    label="Speed"
                    valueText={formatSpeedLabel(activePip.speed ?? 1)}
                    fraction={speedToFraction(activePip.speed ?? 1)}
                    defaultFraction={0.25}
                    styles={styles}
                    onChangeFraction={f => handleUpdatePip(activePip.pip_id, { speed: fractionToSpeed(f) })}
                    onDec={() => {
                      const cur = activePip.speed ?? 1;
                      const step = cur > 5 ? 1.0 : cur > 2 ? 0.5 : 0.25;
                      handleUpdatePip(activePip.pip_id, { speed: Number(Math.max(0.25, cur - step).toFixed(2)) });
                    }}
                    onInc={() => {
                      const cur = activePip.speed ?? 1;
                      const step = cur >= 5 ? 1.0 : cur >= 2 ? 0.5 : 0.25;
                      handleUpdatePip(activePip.pip_id, { speed: Number(Math.min(20.0, cur + step).toFixed(2)) });
                    }}
                  />
                )}

                {pipSubTool === 'mask' && (
                  <View style={{ gap: 8 }}>
                    <MaskControlsPanel
                      maskShape={activePip.mask_shape ?? 'none'}
                      maskBorderHex={activePip.mask_border_hex}
                      maskScale={activePip.mask_scale ?? 1.0}
                      showCustomColor={showPipMaskCustomColor}
                      onToggleCustomColor={() => setShowPipMaskCustomColor(v => !v)}
                      onSelectShape={shapeId => {
                        const mappedShape =
                          shapeId === 'circle' || shapeId === 'heart' || shapeId === 'diamond' || shapeId === 'pill'
                            ? shapeId
                            : shapeId === 'rounded_box'
                              ? 'rounded'
                              : activePip.shape;
                        handleUpdatePip(activePip.pip_id, {
                          mask_shape: shapeId,
                          shape: mappedShape,
                        });
                      }}
                      onSelectColor={hex => handleUpdatePip(activePip.pip_id, { mask_border_hex: hex })}
                      onChangeScale={nextScale => handleUpdatePip(activePip.pip_id, { mask_scale: nextScale })}
                      shapeTestIDPrefix="pip-mask"
                      controlTestIDPrefix="pip-mask"
                      hugeColorBoard
                      theme={theme}
                      styles={styles}
                    />
                  </View>
                )}

                {pipSubTool === 'edit' && (() => {
                  const paletteMap: Record<'all' | 'neon' | 'pastel' | 'warm' | 'cool' | 'mono', string[]> = {
                    all: [
                      ...PIP_BORDER_SWATCHES,
                      '#f43f5e', '#ec4899', '#a855f7', '#6366f1', '#0ea5e9',
                      '#14b8a6', '#22c55e', '#eab308', '#f97316', '#94a3b8', '#000000',
                    ],
                    neon: ['#22d3ee', '#00f5d4', '#39ff14', '#facc15', '#ff007f', '#c026d3', '#7c3aed', '#3b82f6'],
                    pastel: ['#bae6fd', '#a7f3d0', '#fef08a', '#fbcfe8', '#ddd6fe', '#fed7aa', '#fecdd3', '#e2e8f0'],
                    warm: ['#ef4444', '#f43f5e', '#f97316', '#f59e0b', '#eab308', '#fbbf24', '#be123c', '#9a3412'],
                    cool: ['#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#14b8a6', '#10b981', '#1d4ed8'],
                    mono: ['#ffffff', '#f1f5f9', '#cbd5e1', '#94a3b8', '#64748b', '#334155', '#18181b', '#000000', 'transparent'],
                  };
                  const activeSwatches = paletteMap[pipColorPalette].filter((v, idx, arr) => arr.indexOf(v) === idx);
                  return (
                    <View style={{ gap: 8 }}>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
                        {(
                          [
                            { id: 'all', label: 'All' },
                            { id: 'neon', label: 'Neon' },
                            { id: 'pastel', label: 'Pastel' },
                            { id: 'warm', label: 'Warm' },
                            { id: 'cool', label: 'Cool' },
                            { id: 'mono', label: 'Mono' },
                          ] as const
                        ).map(pal => {
                          const activePal = pipColorPalette === pal.id;
                          return (
                            <Pressable
                              key={`pip_pal_${pal.id}`}
                              testID={`pip-palette-${pal.id}`}
                              onPress={() => setPipColorPalette(pal.id)}
                              style={[styles.miniPill, activePal && styles.miniPillActive]}
                            >
                              <Text style={[styles.miniPillText, activePal && styles.miniPillTextActive]}>
                                {pal.label}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
                        <Pressable
                          key="pip_border_custom"
                          testID="pip-custom-color-btn"
                          accessibilityRole="button"
                          accessibilityLabel="Custom PIP border color"
                          onPress={() => setShowPipCustomColor(v => !v)}
                          style={[styles.canvasCircleWrap, showPipCustomColor && styles.canvasCircleWrapActive]}
                        >
                          <View
                            style={[
                              styles.canvasCircleSwatch,
                              {
                                backgroundColor:
                                  activePip.border_color && activePip.border_color !== 'transparent'
                                    ? activePip.border_color
                                    : '#1e293b',
                                borderStyle: 'dashed',
                                borderColor: theme.primary,
                              },
                            ]}
                          >
                            <Text style={{ color: '#ffffff', fontSize: 13, fontWeight: '900' }}>+</Text>
                          </View>
                        </Pressable>
                        {activeSwatches.map(hex => {
                          const active = (activePip.border_color ?? '#ffffff') === hex;
                          return (
                            <Pressable
                              key={hex}
                              testID={`pip-border-${hex === 'transparent' ? 'none' : hex}`}
                              onPress={() => handleUpdatePip(activePip.pip_id, { border_color: hex })}
                              style={[
                                styles.swatchChip,
                                active && styles.swatchChipActive,
                                {
                                  backgroundColor: hex === 'transparent' ? theme.surfaceSubtle : hex,
                                  borderColor: hex === 'transparent' ? theme.border : hex,
                                },
                              ]}
                            >
                              {hex === 'transparent' ? <Text style={styles.miniPillText}>No Border</Text> : null}
                            </Pressable>
                          );
                        })}
                      </ScrollView>
                      {showPipCustomColor && (
                        <ColorSpectrumBoard
                          testID="pip-shade-board"
                          huge
                          selectedHex={activePip.border_color === 'transparent' ? undefined : activePip.border_color}
                          borderColor={theme.border}
                          onPickColor={hex => handleUpdatePip(activePip.pip_id, { border_color: hex })}
                          onClose={() => setShowPipCustomColor(false)}
                        />
                      )}
                      <StudioProgressSlider
                        sliderTestID="pip-frame-size-slider"
                        decTestID="pip-frame-size-dec"
                        incTestID="pip-frame-size-inc"
                        label="Frame Size"
                        valueText={`${Math.round((activePip.scale ?? 1.0) * 100)}%`}
                        fraction={Math.max(0, Math.min(1, ((activePip.scale ?? 1.0) - 0.5) / 1.9))}
                        defaultFraction={(1.0 - 0.5) / 1.9}
                        styles={styles}
                        onChangeFraction={f =>
                          handleUpdatePip(activePip.pip_id, {
                            scale: Number(Math.max(0.5, Math.min(2.4, 0.5 + f * 1.9)).toFixed(2)),
                          })
                        }
                        onDec={() =>
                          handleUpdatePip(activePip.pip_id, {
                            scale: Number(Math.max(0.5, (activePip.scale ?? 1.0) - 0.15).toFixed(2)),
                          })
                        }
                        onInc={() =>
                          handleUpdatePip(activePip.pip_id, {
                            scale: Number(Math.min(2.4, (activePip.scale ?? 1.0) + 0.15).toFixed(2)),
                          })
                        }
                      />
                      <StudioProgressSlider
                        sliderTestID="pip-border-width-slider"
                        decTestID="pip-border-dec"
                        incTestID="pip-border-inc"
                        label="Border"
                        valueText={`${Math.round(activePip.border_width ?? 2)}px`}
                        fraction={(activePip.border_width ?? 2) / 16}
                        defaultFraction={2 / 16}
                        styles={styles}
                        onChangeFraction={f =>
                          handleUpdatePip(activePip.pip_id, {
                            border_width: Number(Math.max(0, Math.min(16, Math.round(f * 16))).toFixed(0)),
                          })
                        }
                        onDec={() =>
                          handleUpdatePip(activePip.pip_id, {
                            border_width: Math.max(0, (activePip.border_width ?? 2) - 2),
                          })
                        }
                        onInc={() =>
                          handleUpdatePip(activePip.pip_id, {
                            border_width: Math.min(16, (activePip.border_width ?? 2) + 2),
                          })
                        }
                      />
                    </View>
                  );
                })()}
              </>
            );
          })()}
        </View>
      )}

      {/* TOOL 6: STANDARD CLEAN TEXT SELECTION STUDIO */}
      {activeTool === 'text' && (
        <View style={styles.card}>
          {!textStudioModalOpen && (
            <View style={styles.textLauncherRow}>
              {(
                [
                  { id: 'style', icon: 'sparkles', label: 'Styles' },
                  { id: 'animate', icon: 'animate', label: 'Motion' },
                  { id: 'captions', icon: 'film', label: 'Captions' },
                  { id: 'settings', icon: 'settings', label: 'Settings' },
                ] as Array<{ id: TextStudioTabId; icon: StudioIconName; label: string }>
              ).map(st => {
                const locked =
                  (st.id === 'style' || st.id === 'animate') &&
                  !hasPlanAccess(planId, 'text_styles_pro');
                return (
                  <Pressable
                    key={st.id}
                    testID={`text-subtab-${st.id}`}
                    onPress={() => {
                      if (locked) {
                        onRequestUpgrade?.('text_styles_pro', `Creative Text ${st.label}`);
                        return;
                      }
                      setTextSubTab(st.id);
                      setTextStudioModalOpen(true);
                    }}
                    style={styles.textLauncherCard}
                  >
                    <View style={styles.textLauncherIconWrap}>
                      <StudioIcon name={st.icon} size={14} color={theme.primary} />
                    </View>
                    <Text numberOfLines={1} style={styles.textLauncherTitle}>
                      {st.label}{locked ? ' 🔒' : ''}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          <View style={styles.subTabBody}>
            <View style={styles.overlayInputRow}>
              <TextInput
                testID="overlay-text-input"
                style={styles.overlayInput}
                value={customOverlayInput}
                onChangeText={setCustomOverlayInput}
                placeholder="Enter text overlay..."
                placeholderTextColor={theme.textMuted}
              />
              <Pressable
                testID="add-overlay-btn"
                onPress={() => handleAddTextOverlay(customOverlayInput)}
                style={styles.addOverlayBtn}
              >
                <Text style={styles.addOverlayText}>+ Add</Text>
              </Pressable>
              {selectedOverlayId && customOverlayInput.trim().length > 0 && (
                <Pressable
                  testID="update-overlay-btn"
                  onPress={() => {
                    handleUpdateOverlayTiming(selectedOverlayId, { text: customOverlayInput.trim() });
                    setCustomOverlayInput('');
                  }}
                  style={[styles.addOverlayBtn, styles.saveOverlayBtn]}
                >
                  <Text style={styles.addOverlayText}>Save</Text>
                </Pressable>
              )}
            </View>

            {overlays.length > 0 && (
              <View style={styles.inspectorRow}>
                {overlays.map(ov => {
                  const sel = selectedOverlayId === ov.overlay_id;
                  return (
                    <View key={ov.overlay_id} style={[styles.ovlChipBtn, sel && styles.ovlChipBtnActive]}>
                      <Pressable
                        onPress={() => {
                          setSelectedOverlayId(ov.overlay_id);
                          setCustomOverlayInput(ov.text);
                          seekTo(ov.start_sec);
                        }}
                      >
                        <Text style={styles.ovlChipText}>{ov.text}</Text>
                      </Pressable>
                      <Pressable
                        testID={`ovl-full-dur-${ov.overlay_id}`}
                        accessibilityLabel={`Stretch ${ov.text} to video end`}
                        onPress={() =>
                          handleUpdateOverlayTiming(ov.overlay_id, {
                            start_sec: 0,
                            end_sec: computedTotalDuration,
                          })
                        }
                        style={styles.ovlFullBtn}
                      >
                        <Text style={styles.ovlFullText}>Full</Text>
                      </Pressable>
                      <Pressable
                        testID={`dup-ovl-chip-${ov.overlay_id}`}
                        accessibilityLabel={`Duplicate ${ov.text}`}
                        onPress={() => handleDuplicateOverlay(ov)}
                        style={styles.ovlFullBtn}
                      >
                        <Text style={styles.ovlFullText}>Dup</Text>
                      </Pressable>
                      <Pressable
                        testID={`remove-ovl-chip-${ov.overlay_id}`}
                        accessibilityLabel={`Delete ${ov.text}`}
                        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        onPress={() => handleRemoveOverlay(ov.overlay_id)}
                        style={styles.ovlChipDeleteBtn}
                      >
                        <StudioIcon name="trash" size={11} color={theme.dangerText} />
                      </Pressable>
                    </View>
                  );
                })}
              </View>
            )}
          </View>
        </View>
      )}

      {/* TOOL 7: 3-TAB STICKERS STUDIO (EMOJIS | STICKERS | GIF) */}
      <TextStudioModal
        visible={textStudioModalOpen}
        initialTab={textSubTab === 'add' ? 'style' : textSubTab}
        onChangeTab={tab => setTextSubTab(tab)}
        onClose={() => {
          setTextStudioModalOpen(false);
          setTextSubTab('add');
        }}
        theme={theme}
        sliderStyles={styles}
        planId={planId}
        onRequestUpgrade={onRequestUpgrade}
        activeOv={overlays.find(o => o.overlay_id === selectedOverlayId) ?? overlays[0]}
        totalDuration={computedTotalDuration}
        overlayFontStyle={overlayFontStyle}
        overlayFontSize={overlayFontSize}
        overlayColor={overlayColor}
        overlayBgStyle={overlayBgStyle}
        overlayPosY={overlayPosY}
        overlayRotationDeg={overlayRotationDeg}
        overlayShadow={overlayShadow}
        onSelectFontStyle={setOverlayFontStyle}
        onSelectFontSize={setOverlayFontSize}
        onSelectColor={setOverlayColor}
        onSelectBgStyle={setOverlayBgStyle}
        onSelectPosY={setOverlayPosY}
        onSelectRotationDeg={setOverlayRotationDeg}
        onSelectShadow={setOverlayShadow}
        onApplyPatch={applyStyleToSelectedOverlay}
        onUpdateOverlay={handleUpdateOverlayTiming}
        onDuplicateOverlay={handleDuplicateOverlay}
        captions={blueprint.captions}
        captionHighlightHex={captionHighlightHex}
        onChangeHighlightHex={setCaptionHighlightHex}
        onPatchCaptions={patch =>
          commitBlueprint({
            ...blueprint,
            captions: { ...blueprint.captions, ...patch },
          })
        }
        onToggleWord={handleToggleWord}
        onRestoreAllWords={() =>
          commitBlueprint({
            ...blueprint,
            captions: {
              ...blueprint.captions,
              words: blueprint.captions.words.map(w => ({ ...w, deleted: false })),
            },
          })
        }
        renderColorBoard={({ testID, selectedHex, onPickColor, onClose }) => (
          <ColorSpectrumBoard
            testID={testID}
            huge
            selectedHex={selectedHex}
            borderColor={theme.border}
            onPickColor={onPickColor}
            onClose={onClose}
          />
        )}
      />
      {/* TOOL 7: MAIN STICKER TAB SCREEN (Icon + Text Categories -> Opens Sticker Picker Screen) */}
      {activeTool === 'stickers' && (
        <View testID="stickers-main-panel" style={styles.stickersMainPanel}>
          {(() => {
            const activeStk = stickers.find(s => s.sticker_id === selectedStickerId) ?? null;
            if (!activeStk) return null;
            return (
              <View testID="sticker-stream-actions" style={styles.stickerStreamActionBar}>
                <Pressable
                  testID="sticker-stream-delete-btn"
                  accessibilityRole="button"
                  accessibilityLabel="Delete selected sticker"
                  onPress={() => handleRemoveSticker(activeStk.sticker_id)}
                  style={styles.stickerActionDeleteBtn}
                >
                  <StudioIcon name="trash" size={16} color="#f43f5e" />
                </Pressable>
                <Pressable
                  testID="sticker-stream-flip-btn"
                  accessibilityRole="button"
                  accessibilityLabel="Flip selected sticker horizontally"
                  onPress={() => handleUpdateSticker(activeStk.sticker_id, { flip_h: !activeStk.flip_h })}
                  style={[styles.stickerActionIconBtn, activeStk.flip_h && styles.stickerActionIconBtnActive]}
                >
                  <StudioIcon
                    name="flipH"
                    size={15}
                    color={activeStk.flip_h ? theme.primary : theme.textPrimary}
                  />
                </Pressable>
                <Pressable
                  testID="sticker-stream-duplicate-btn"
                  accessibilityRole="button"
                  accessibilityLabel="Duplicate selected sticker"
                  onPress={() => handleDuplicateSticker(activeStk)}
                  style={styles.stickerActionIconBtn}
                >
                  <StudioIcon name="duplicate" size={15} color={theme.textPrimary} />
                </Pressable>
                <Pressable
                  testID="sticker-stream-deselect-btn"
                  accessibilityRole="button"
                  accessibilityLabel="Deselect sticker"
                  onPress={() => setSelectedStickerId(null)}
                  style={styles.stickerActionIconBtn}
                >
                  <StudioIcon name="close" size={14} color={theme.textSecondary} />
                </Pressable>
              </View>
            );
          })()}

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.stickersMainRow}
          >
            {(
              [
                { id: 'import', label: 'Import', icon: 'image' },
                { id: 'gif', label: 'GIF', icon: 'animate' },
                { id: 'stickers', label: 'Sticker', icon: 'sticker' },
                { id: 'text', label: 'Text', icon: 'text' },
                { id: 'emojis', label: 'Emoji', icon: 'smile' },
                { id: 'sound', label: 'Sound', icon: 'sound' },
                { id: 'oss', label: 'Vectors', icon: 'sparkles' },
                { id: 'custom', label: 'Custom', icon: 'plus' },
              ] as Array<{ id: StickerStudioTab; label: string; icon: StudioIconName }>
            ).map(opt => {
              const locked =
                (opt.id === 'stickers' || opt.id === 'gif') &&
                !hasPlanAccess(planId, 'stickers_gif');
              return (
                <Pressable
                  key={opt.id}
                  testID={`sticker-option-${opt.id}`}
                  onPress={() => {
                    if (locked) {
                      onRequestUpgrade?.(
                        'stickers_gif',
                        opt.id === 'gif' ? 'Animated GIFs' : 'Designer Stickers',
                      );
                      return;
                    }
                    setStickerPickerTab(opt.id);
                    setStickerPickerOpen(true);
                  }}
                  style={styles.stickerMainCatBtn}
                >
                  <View style={styles.stickerMainCatIconBox}>
                    <StudioIcon name={opt.icon} size={18} color={theme.primary} />
                  </View>
                  <Text numberOfLines={1} style={styles.stickerMainCatLabel}>
                    {opt.label}
                    {locked ? ' 🔒' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}

      <StickersScreenModal
        visible={activeTool === 'stickers' && stickerPickerOpen}
        initialTab={stickerPickerTab}
        theme={theme}
        planId={planId}
        currentTime={currentTime}
        stickers={stickers}
        selectedSticker={stickers.find(s => s.sticker_id === selectedStickerId) ?? null}
        recentStickerIds={recentStickerIds}
        stickerPosY={stickerPosY}
        stickerScale={stickerScale}
        stickerDuration={stickerDuration}
        onClose={() => setStickerPickerOpen(false)}
        onSelectPosY={setStickerPosY}
        onSelectScale={setStickerScale}
        onSelectDuration={setStickerDuration}
        onAddSticker={handleAddSticker}
        onAddOpenVector={handleAddOpenVector}
        onAddPhotoSticker={handleAddPhotoSticker}
        onUpdateSticker={handleUpdateSticker}
        onDuplicateSticker={handleDuplicateSticker}
        onRemoveSticker={handleRemoveSticker}
        onRequestUpgrade={onRequestUpgrade}
      />

      {/* TOOL 8: CUTFIT AUDIO STUDIO WORKSPACE & FULL SCREEN */}
      {activeTool === 'audio' && (
        <AudioStudioScreen
          theme={theme}
          apiBase={apiBase}
          projectId={projectId}
          blueprint={blueprint}
          proxyVideoUrl={proxyVideoUrl}
          videoSegments={activeVideoSegments}
          currentTime={currentTime}
          computedTotalDuration={computedTotalDuration}
          paused={paused}
          selectedSegment={selectedSegment}
          applyScope={applyScope}
          canUndo={undoStack.length > 0}
          onUndo={handleUndo}
          onCloseStudio={() => setActiveTool(null)}
          onToggleApplyScope={() => setApplyScope(prev => (prev === 'clip' ? 'all' : 'clip'))}
          onTogglePlayPause={handleVideoStageTap}
          onSeekTo={seekTo}
          onCommitBlueprint={commitBlueprint}
          onUpdateMusicTiming={handleUpdateMusicTiming}
          onSelectSfx={handleSelectSfx}
          showGuide={showEditGuide}
          onToggleGuide={() => setShowEditGuide(prev => !prev)}
          openModalRequest={openAudioModalReq}
          planId={planId}
          onRequestUpgrade={onRequestUpgrade}
        />
      )}
      </ScrollView>
      )}

      {/* ZONE 5: FIXED BOTTOM EDITING FEATURE PANEL (shown in default view; hidden while a tab screen is open) */}
      {!fullscreenPreview && activeTool === null && (
      <View testID="bottom-tab-bar" style={styles.toolRailWrap}>
        <ScrollView
          ref={bottomTabScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          onScroll={e => {
            bottomTabScrollXRef.current = e.nativeEvent.contentOffset.x;
          }}
          onLayout={() => {
            if (bottomTabScrollXRef.current > 0) {
              bottomTabScrollRef.current?.scrollTo({
                x: bottomTabScrollXRef.current,
                animated: false,
              });
            }
          }}
          contentContainerStyle={styles.toolDock}
        >
          {(
            (appMode === 'quick'
              ? [
                  { id: 'canvas', icon: 'canvas', label: 'Canvas' },
                  { id: 'background', icon: 'sun', label: 'Background' },
                  { id: 'trim', icon: 'split', label: 'Edit' },
                  { id: 'speed', icon: 'speed', label: 'Speed' },
                  { id: 'filter', icon: 'filter', label: 'Filters & FX' },
                  { id: 'rotate', icon: 'rotateCw', label: 'Rotate' },
                  { id: 'text', icon: 'text', label: 'Text' },
                  { id: 'audio', icon: 'audio', label: 'Audio' },
                ]
              : appMode === 'ai'
                ? [
                    { id: 'text', icon: 'text', label: 'Captions' },
                    { id: 'canvas', icon: 'canvas', label: 'Canvas' },
                    { id: 'background', icon: 'sun', label: 'Background' },
                    { id: 'filter', icon: 'filter', label: 'Filters & FX' },
                    { id: 'adjust', icon: 'sliders', label: 'Adjust' },
                    { id: 'rotate', icon: 'rotateCw', label: 'Rotate' },
                    { id: 'animate', icon: 'animate', label: 'Animate' },
                    { id: 'audio', icon: 'audio', label: 'Voice EQ' },
                    { id: 'trim', icon: 'split', label: 'Clips' },
                  ]
                : [
                    { id: 'canvas', icon: 'canvas', label: 'Canvas' },
                    { id: 'background', icon: 'sun', label: 'Background' },
                    { id: 'trim', icon: 'split', label: 'Edit' },
                    { id: 'speed', icon: 'speed', label: 'Speed' },
                    { id: 'animate', icon: 'animate', label: 'Animate' },
                    { id: 'filter', icon: 'filter', label: 'Filters & FX' },
                    { id: 'adjust', icon: 'sliders', label: 'Adjust' },
                    { id: 'transform', icon: 'crop', label: 'Crop' },
                    { id: 'rotate', icon: 'rotateCw', label: 'Rotate' },
                    { id: 'mask', icon: 'mask', label: 'Mask' },
                    { id: 'pip', icon: 'maximize', label: 'PIP' },
                    { id: 'text', icon: 'text', label: 'Text' },
                    { id: 'stickers', icon: 'sticker', label: 'Stickers' },
                    { id: 'audio', icon: 'audio', label: 'Audio' },
                  ]) as Array<{ id: EditorTool; icon: StudioIconName; label: string }>
          ).map(tool => {
            const active = activeTool === tool.id;
            const req = getToolRequiredFeature(tool.id);
            const locked = Boolean(req && !hasPlanAccess(planId, req));
            return (
              <Pressable
                key={tool.id}
                testID={`editor-tool-${tool.id}`}
                onPress={() => toggleTool(tool.id)}
                style={[
                  styles.dockItem,
                  activeTool !== null && styles.dockItemCompact,
                  active && styles.dockItemActive,
                  locked && styles.lockedBtnOpacity,
                ]}
              >
                <StudioIcon
                  name={tool.icon}
                  size={18}
                  color={active ? theme.primary : theme.textSecondary}
                />
                <Text style={[styles.dockLabel, active && styles.dockLabelActive]}>
                  {tool.label}{locked ? ' 🔒' : ''}
                </Text>
              </Pressable>
            );
          })}
          <Pressable
            testID="editor-tool-capture"
            accessibilityRole="button"
            accessibilityLabel="Capture current video frame"
            onPress={() => void handleCaptureCurrentFrame()}
            style={styles.dockItem}
          >
            <StudioIcon name="camera" size={18} color={theme.textSecondary} />
            <Text style={styles.dockLabel}>Capture</Text>
          </Pressable>
          <Pressable
            testID="editor-tour-btn"
            accessibilityRole="button"
            accessibilityLabel="Open Studio Tour Guide"
            onPress={() => {
              setTourStep(0);
              setShowTourModal(true);
            }}
            style={styles.dockItem}
          >
            <StudioIcon name="sparkles" size={18} color={theme.primary} />
            <Text style={[styles.dockLabel, { color: theme.primary }]}>Tour</Text>
          </Pressable>
        </ScrollView>
      </View>
      )}

      {/* PIP Split Bottom Sheet Modal */}
      {(() => {
        const activeSplitPip =
          pipOverlays.find(p => p.pip_id === selectedPipId) ?? pipOverlays[pipOverlays.length - 1];
        if (!showPipSplitSheet || !activeSplitPip) return null;
        const minCut = Number((activeSplitPip.start_sec + 0.35).toFixed(2));
        const maxCut = Number((activeSplitPip.end_sec - 0.35).toFixed(2));
        const clampedCut = Number(Math.max(minCut, Math.min(maxCut, pipSplitPointSec)).toFixed(2));
        const totalSpan = Math.max(0.8, activeSplitPip.end_sec - activeSplitPip.start_sec);
        const cutPct = Math.max(
          4,
          Math.min(96, ((clampedCut - activeSplitPip.start_sec) / totalSpan) * 100),
        );
        const pipThumbUri =
          activeSplitPip.local_uri ||
          (activeSplitPip.source_clip_id ? localClipUris?.[activeSplitPip.source_clip_id] : undefined) ||
          sampleThumbUrl;
        const pipelineTicks = Array.from({ length: 5 }, (_, i) =>
          Number((activeSplitPip.start_sec + (totalSpan * i) / 4).toFixed(1)),
        );
        const handlePipelineTouch = (locX: number) => {
          const w = Math.max(80, pipSplitPipelineWidth);
          const frac = Math.max(0, Math.min(1, locX / w));
          const raw = activeSplitPip.start_sec + frac * totalSpan;
          setPipSplitPointSec(Number(Math.max(minCut, Math.min(maxCut, raw)).toFixed(2)));
        };
        return (
          <Modal
            visible={showPipSplitSheet}
            transparent
            animationType="slide"
            onRequestClose={() => setShowPipSplitSheet(false)}
          >
            <Pressable
              style={styles.bottomSheetBackdrop}
              onPress={() => setShowPipSplitSheet(false)}
            >
              <Pressable
                testID="pip-split-sheet"
                style={styles.bottomSheetCard}
                onPress={() => {}}
              >
                <View style={styles.bottomSheetHandle} />
                <View style={styles.rowBetween}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <StudioIcon name="split" size={16} color={theme.primary} />
                    <Text style={styles.overlayModalTitle}>Split</Text>
                    <View style={styles.pipSplitLabelPill}>
                      <Text style={styles.pipSplitLabelPillText}>{activeSplitPip.label}</Text>
                    </View>
                  </View>
                  <Pressable
                    testID="pip-split-close-btn"
                    onPress={() => setShowPipSplitSheet(false)}
                    style={styles.miniIconBtn}
                  >
                    <StudioIcon name="close" size={13} color={theme.textMuted} />
                  </Pressable>
                </View>

                {/* PIP Video Pipeline Filmstrip with Draggable Cut Line */}
                <View style={styles.pipPipelineShell}>
                  <View style={styles.pipPipelineRuler}>
                    {pipelineTicks.map((tSec, idx) => (
                      <Text key={`ptick_${idx}`} style={styles.pipPipelineTickText}>
                        {tSec.toFixed(1)}s
                      </Text>
                    ))}
                  </View>
                  <View
                    testID="pip-split-pipeline"
                    onLayout={e => {
                      const w = e.nativeEvent.layout.width;
                      if (w > 60) setPipSplitPipelineWidth(w);
                    }}
                    onStartShouldSetResponder={() => true}
                    onMoveShouldSetResponder={() => true}
                    onResponderTerminationRequest={() => false}
                    onResponderGrant={e => handlePipelineTouch(e.nativeEvent.locationX)}
                    onResponderMove={e => handlePipelineTouch(e.nativeEvent.locationX)}
                    style={styles.pipPipelineStrip}
                  >
                    <View pointerEvents="none" style={styles.pipPipelineFramesRow}>
                      {Array.from({ length: 10 }, (_, idx) => (
                        <View key={`pframe_${idx}`} style={styles.pipPipelineFrameCell}>
                          {pipThumbUri ? (
                            <Image
                              fadeDuration={0}
                              source={{ uri: pipThumbUri }}
                              style={styles.pipPipelineFrameImg}
                              resizeMode="cover"
                            />
                          ) : (
                            <View style={styles.pipPipelineFramePlaceholder} />
                          )}
                        </View>
                      ))}
                    </View>
                    <View
                      pointerEvents="none"
                      style={[
                        styles.pipPipelineLeftTint,
                        { width: `${cutPct}%` },
                      ]}
                    />
                    <View
                      pointerEvents="none"
                      style={[styles.pipPipelineNeedle, { left: `${cutPct}%` }]}
                    >
                      <View style={styles.pipPipelineNeedleBadge}>
                        <Text style={styles.pipPipelineNeedleBadgeText}>
                          {clampedCut.toFixed(2)}s
                        </Text>
                      </View>
                      <View style={styles.pipPipelineNeedleLine} />
                    </View>
                  </View>
                </View>

                <View style={styles.pipSplitFooter}>
                  <Pressable
                    testID="pip-split-cancel-btn"
                    onPress={() => setShowPipSplitSheet(false)}
                    style={[styles.actionPill, { flex: 1, alignItems: 'center' }]}
                  >
                    <Text style={styles.actionPillText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    testID="pip-split-confirm-btn"
                    onPress={() => {
                      handleSplitPip(activeSplitPip, clampedCut);
                      setShowPipSplitSheet(false);
                      setEditActionHint(`✓ Split ${activeSplitPip.label} at ${clampedCut.toFixed(2)}s`);
                    }}
                    style={[styles.actionPill, styles.actionPillActive, { flex: 1.4, alignItems: 'center' }]}
                  >
                    <Text style={styles.actionPillTextActive}>Split</Text>
                  </Pressable>
                </View>
              </Pressable>
            </Pressable>
          </Modal>
        );
      })()}

      {/* Dedicated PIP Crop Window Modal (Same as Main Video Crop) */}
      {(() => {
        const activeCropPip =
          pipOverlays.find(p => p.pip_id === selectedPipId) ?? pipOverlays[pipOverlays.length - 1];
        if (!showPipCropModal || !activeCropPip) return null;
        const pipCropThumbUri =
          activeCropPip.local_uri ||
          (activeCropPip.source_clip_id ? localClipUris?.[activeCropPip.source_clip_id] : undefined) ||
          sampleThumbUrl;
        const isFixed = draftPipCropRatio !== 'original' && draftPipCropRatio !== 'free';
        return (
          <Modal
            visible={showPipCropModal}
            transparent
            animationType="slide"
            onRequestClose={() => setShowPipCropModal(false)}
          >
            <View testID="pip-crop-modal" style={styles.pipCropWindowBackdrop}>
              <View style={styles.pipCropWindowHeader}>
                <Pressable
                  testID="pip-crop-cancel-btn"
                  onPress={() => setShowPipCropModal(false)}
                  style={styles.miniPill}
                >
                  <Text style={styles.miniPillText}>Back</Text>
                </Pressable>
                <Text style={styles.overlayModalTitle}>Crop PIP · {activeCropPip.label}</Text>
                <Pressable
                  testID="pip-crop-done-btn"
                  onPress={() => {
                    handleUpdatePip(activeCropPip.pip_id, {
                      crop_ratio: draftPipCropRatio,
                      crop_focal_x: draftPipCropFocal.x,
                      crop_focal_y: draftPipCropFocal.y,
                      crop_zoom: draftPipCropZoom,
                    });
                    setShowPipCropModal(false);
                    setPipSubTool('edit');
                    setEditActionHint(`✓ Cropped PIP (${draftPipCropRatio.toUpperCase()})`);
                  }}
                  style={[styles.miniPill, styles.miniPillActive]}
                >
                  <Text style={styles.miniPillTextActive}>Done</Text>
                </Pressable>
              </View>

              <View
                style={styles.pipCropStageBox}
                onLayout={e => {
                  const { width, height } = e.nativeEvent.layout;
                  if (width > 80 && height > 80) {
                    setPipCropStageSize({ width, height });
                  }
                }}
              >
                {pipCropThumbUri ? (
                  <Image
                    fadeDuration={0}
                    source={{ uri: pipCropThumbUri }}
                    style={{
                      width: '100%',
                      height: '100%',
                      transform: [{ scale: draftPipCropZoom }],
                    }}
                    resizeMode="contain"
                  />
                ) : (
                  <View style={styles.pipPipelineFramePlaceholder} />
                )}
                <InteractiveCropFrame
                  focalX={draftPipCropFocal.x}
                  focalY={draftPipCropFocal.y}
                  zoomScale={draftPipCropZoom}
                  stageWidth={pipCropStageSize.width}
                  stageHeight={pipCropStageSize.height}
                  cropLabel={draftPipCropRatio.toUpperCase()}
                  cropAspectRatio={CROP_RATIO_ASPECT_MAP[draftPipCropRatio] ?? null}
                  isFixedRatio={isFixed}
                  primaryColor={theme.primary}
                  styles={styles}
                  onTapStage={() => {}}
                  onCommitFocal={(nx, ny) => setDraftPipCropFocal({ x: nx, y: ny })}
                  onCommitZoom={nextZoom => setDraftPipCropZoom(nextZoom)}
                />
              </View>

              <View style={styles.pipCropRatioBar}>
                <CropRatioStrip
                  selectedRatio={draftPipCropRatio}
                  onSelectRatio={setDraftPipCropRatio}
                  testIDPrefix="pip-crop"
                  theme={theme}
                  styles={styles}
                />
              </View>
            </View>
          </Modal>
        );
      })()}

      {/* Add Raw Clip Chooser Modal (Photo/Video vs Blank) */}
      <Modal
        visible={showAddClipChooser}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddClipChooser(false)}
      >
        <Pressable
          style={styles.overlayModalBackdrop}
          onPress={() => setShowAddClipChooser(false)}
        >
          <Pressable
            testID="timeline-add-clip-modal"
            style={styles.overlayModalCard}
            onPress={() => {}}
          >
            <View style={styles.rowBetween}>
              <Text style={styles.overlayModalTitle}>Add to Timeline</Text>
              <Pressable
                onPress={() => setShowAddClipChooser(false)}
                style={styles.miniIconBtn}
              >
                <StudioIcon name="close" size={13} color={theme.textMuted} />
              </Pressable>
            </View>
            <View style={styles.addClipOptionsRow}>
              <Pressable
                testID="timeline-add-media-btn"
                onPress={() => {
                  setShowAddClipChooser(false);
                  setShowTimelineMediaBrowser(true);
                }}
                style={styles.addClipOptionTile}
              >
                <StudioIcon name="film" size={20} color={theme.primary} />
                <Text style={styles.addClipOptionLabel}>Photo / Video</Text>
              </Pressable>
              <Pressable
                testID="timeline-add-blank-btn"
                onPress={() => {
                  setShowAddClipChooser(false);
                  insertBlankSegment();
                }}
                style={styles.addClipOptionTile}
              >
                <StudioIcon name="canvas" size={20} color={theme.accent} />
                <Text style={styles.addClipOptionLabel}>Blank</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Tabbed Device Media Browser for Timeline Append */}
      <DeviceMediaBrowserModal
        visible={showTimelineMediaBrowser}
        theme={theme}
        initialTab="all"
        onClose={() => setShowTimelineMediaBrowser(false)}
        onConfirmSelection={items => void handleAppendMediaItems(items)}
        onOpenSystemPicker={filter => void handleAppendSystemMedia(filter)}
        onError={msg => setEditActionHint(msg)}
      />

      {/* Watermark Removal Modal (Watch Free Ad or Upgrade) */}
      <Modal
        visible={showWatermarkModal}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!adPlaying) setShowWatermarkModal(false);
        }}
      >
        <Pressable
          style={styles.overlayModalBackdrop}
          onPress={() => {
            if (!adPlaying) setShowWatermarkModal(false);
          }}
        >
          <Pressable
            testID="watermark-ad-modal"
            style={styles.overlayModalCard}
            onPress={() => {}}
          >
            <View style={styles.rowBetween}>
              <Text style={styles.overlayModalTitle}>Remove Watermark</Text>
              {!adPlaying && (
                <Pressable
                  onPress={() => setShowWatermarkModal(false)}
                  style={styles.miniIconBtn}
                >
                  <StudioIcon name="close" size={13} color={theme.textMuted} />
                </Pressable>
              )}
            </View>

            {adPlaying ? (
              <View style={styles.adPreviewBox}>
                <Text style={styles.adBadgeText}>FREE REWARDED PREVIEW</Text>
                <Text style={styles.adTimerText}>{adCountdownSec}s</Text>
                <Text style={styles.adSubText}>Unlocking watermark-free export...</Text>
              </View>
            ) : (
              <View style={styles.adActionStack}>
                <Pressable
                  testID="watch-free-ad-btn"
                  onPress={() => {
                    setAdCountdownSec(5);
                    setAdPlaying(true);
                  }}
                  style={styles.watchAdBtn}
                >
                  <StudioIcon name="play" size={15} color="#ffffff" />
                  <Text style={styles.watchAdBtnText}>Free Remove (Watch 5s Ad)</Text>
                </Pressable>
                <Pressable
                  testID="watermark-upgrade-btn"
                  onPress={() => {
                    setShowWatermarkModal(false);
                    onRequestUpgrade?.('export_4k', 'Watermark-Free Studio');
                  }}
                  style={styles.upgradeOutlineBtn}
                >
                  <Text style={styles.upgradeOutlineBtnText}>Remove Permanently (Pro)</Text>
                </Pressable>
              </View>
            )}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Interactive Studio Tour Guide Modal */}
      <Modal
        visible={showTourModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowTourModal(false)}
      >
        <Pressable
          style={[
            styles.overlayModalBackdrop,
            tourStep <= 2 ? styles.tourBackdropBottom : styles.tourBackdropTop,
          ]}
          onPress={() => setShowTourModal(false)}
        >
          <Pressable
            testID="editor-tour-modal"
            style={styles.overlayModalCard}
            onPress={() => {}}
          >
            {(() => {
              const TOUR_STEPS = [
                {
                  icon: 'film' as StudioIconName,
                  title: 'Video & Overlay Tracks',
                  body: 'Tap any clip on VIDEO, TEXT, PIP, or MUSIC lanes to edit. Drag bars to move or drag edges (‹ ›) to trim.',
                },
                {
                  icon: 'maximize' as StudioIconName,
                  title: 'Zoom In / Out Timeline',
                  body: 'Tap the zoom pill (1x) next to the timeline tracks to zoom from 0.5x to 3x for frame-accurate edits.',
                },
                {
                  icon: 'plus' as StudioIconName,
                  title: 'Add Photo/Video or Blank',
                  body: 'Tap + at the end of the VIDEO track to insert a new Photo, Video clip, or a 2.0s Blank pause clip.',
                },
                {
                  icon: 'play' as StudioIconName,
                  title: 'Video Stage & Swipe',
                  body: 'Tap the video preview to Play/Pause. Drag the handle bar below the video up or down to resize.',
                },
                {
                  icon: 'sparkles' as StudioIconName,
                  title: 'Watermark & Export',
                  body: 'Tap CutFit × on the video stage to remove the watermark free with a short ad, then tap Export →.',
                },
              ];
              const step = TOUR_STEPS[tourStep] ?? TOUR_STEPS[0];
              const isLast = tourStep >= TOUR_STEPS.length - 1;
              return (
                <>
                  <View style={styles.rowBetween}>
                    <Text style={styles.tourStepPill}>
                      Tour {tourStep + 1} / {TOUR_STEPS.length}
                    </Text>
                    <Pressable
                      testID="close-tour-btn"
                      onPress={() => setShowTourModal(false)}
                      style={styles.miniIconBtn}
                    >
                      <StudioIcon name="close" size={13} color={theme.textMuted} />
                    </Pressable>
                  </View>
                  <Animated.View
                    style={[
                      styles.tourBodyBox,
                      {
                        opacity: tourAnim,
                        transform: [
                          {
                            scale: tourAnim.interpolate({
                              inputRange: [0, 1],
                              outputRange: [0.9, 1],
                            }),
                          },
                        ],
                      },
                    ]}
                  >
                    {/* Live Animated Process Stage */}
                    <View style={styles.tourDemoStage}>
                      {tourStep === 0 && (
                        <View style={styles.tourDemoTrack}>
                          <Animated.View
                            style={[
                              styles.tourDemoClipBar,
                              {
                                transform: [
                                  {
                                    translateX: tourLoopAnim.interpolate({
                                      inputRange: [0, 1],
                                      outputRange: [-18, 22],
                                    }),
                                  },
                                ],
                              },
                            ]}
                          />
                        </View>
                      )}
                      {tourStep === 1 && (
                        <Animated.View
                          style={[
                            styles.tourDemoZoomBar,
                            {
                              transform: [
                                {
                                  scaleX: tourLoopAnim.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [0.6, 1.35],
                                  }),
                                },
                              ],
                            },
                          ]}
                        />
                      )}
                      {tourStep === 2 && (
                        <View style={styles.tourDemoTrack}>
                          <View style={styles.tourDemoClipBarStatic} />
                          <Animated.View
                            style={[
                              styles.tourDemoClipNew,
                              {
                                opacity: tourLoopAnim,
                                transform: [
                                  {
                                    scale: tourLoopAnim.interpolate({
                                      inputRange: [0, 1],
                                      outputRange: [0.5, 1],
                                    }),
                                  },
                                ],
                              },
                            ]}
                          />
                        </View>
                      )}
                      {tourStep === 3 && (
                        <Animated.View
                          style={[
                            styles.tourDemoStageBox,
                            {
                              transform: [
                                {
                                  scaleY: tourLoopAnim.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [0.75, 1.15],
                                  }),
                                },
                              ],
                            },
                          ]}
                        >
                          <StudioIcon name="play" size={16} color="#ffffff" />
                        </Animated.View>
                      )}
                      {tourStep === 4 && (
                        <Animated.View
                          style={[
                            styles.tourDemoWatermark,
                            {
                              opacity: tourLoopAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [1, 0.15],
                              }),
                            },
                          ]}
                        >
                          <Text style={styles.tourDemoWmText}>CutFit ×</Text>
                        </Animated.View>
                      )}
                    </View>
                    <Text style={styles.tourTitle}>{step.title}</Text>
                    <Text style={styles.tourDesc}>{step.body}</Text>
                  </Animated.View>
                  <Pressable
                    testID="tour-dont-show-checkbox"
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: dontShowTourAgain }}
                    onPress={() => setDontShowTourAgain(v => !v)}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}
                  >
                    <View
                      style={{
                        width: 18,
                        height: 18,
                        borderRadius: 4,
                        borderWidth: 1.5,
                        borderColor: dontShowTourAgain ? theme.primary : theme.textMuted,
                        backgroundColor: dontShowTourAgain ? theme.primary : 'transparent',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      {dontShowTourAgain && (
                        <Text style={{ color: '#ffffff', fontSize: 11, fontWeight: '900', lineHeight: 13 }}>✓</Text>
                      )}
                    </View>
                    <Text style={styles.tourNavBtnText}>Do not show again</Text>
                  </Pressable>
                  <View style={styles.tourFooterRow}>
                    <Pressable
                      testID="tour-skip-btn"
                      onPress={() => {
                        if (dontShowTourAgain) {
                          const tourFlagPath = `${ReactNativeBlobUtil.fs.dirs.DocumentDir}/cutfit_tour_dismissed.txt`;
                          ReactNativeBlobUtil.fs.writeFile(tourFlagPath, '1', 'utf8').catch(() => {});
                        }
                        setShowTourModal(false);
                      }}
                      style={styles.tourNavBtn}
                    >
                      <Text style={styles.tourNavBtnText}>Skip</Text>
                    </Pressable>
                    <Pressable
                      testID="tour-next-btn"
                      onPress={() => {
                        if (isLast) {
                          if (dontShowTourAgain) {
                            const tourFlagPath = `${ReactNativeBlobUtil.fs.dirs.DocumentDir}/cutfit_tour_dismissed.txt`;
                            ReactNativeBlobUtil.fs.writeFile(tourFlagPath, '1', 'utf8').catch(() => {});
                          }
                          setShowTourModal(false);
                        } else {
                          setTourStep(s => s + 1);
                        }
                      }}
                      style={styles.tourPrimaryBtn}
                    >
                      <Text style={styles.tourPrimaryBtnText}>
                        {isLast ? 'Done' : 'Next'}
                      </Text>
                    </Pressable>
                  </View>
                </>
              );
            })()}
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
});

const createStyles = (t: ThemePalette) =>
  StyleSheet.create({
    container: { flex: 1, gap: 3 },
    flexOne: { flex: 1 },
    stageCard: {
      backgroundColor: t.surface,
      borderRadius: RADII.lg,
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderWidth: 1,
      borderColor: t.border,
      gap: 3,
      ...CARD_ELEVATION,
    },
    stageExportPill: {
      paddingHorizontal: 7,
      height: 25,
      borderRadius: RADII.pill,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stageExportText: { color: t.onPrimary, fontSize: 9.5, fontWeight: '800' },
    stageHeader: {
      gap: 4,
    },
    stageTopActionsBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 6,
    },
    stageMetaScroll: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 1,
    },
    stageMetaChip: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: RADII.pill,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.border,
    },
    stageBadgeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap', flex: 1 },
    stageBadge: { color: t.primary, fontSize: 10, fontWeight: '900' },
    aiLiveBadge: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: RADII.pill,
      backgroundColor: t.accentSoft,
      borderWidth: 1,
      borderColor: t.accent,
    },
    aiLiveText: { color: t.textPrimary, fontSize: 9, fontWeight: '900' },
    lutMiniBadge: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: RADII.pill,
      borderWidth: 1,
      backgroundColor: t.surfaceSubtle,
    },
    lutMiniText: { color: t.textSecondary, fontSize: 9.5, fontWeight: '700' },
    stageActions: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
    stageActionsScroll: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 2 },
    miniIconBtn: {
      backgroundColor: t.surfaceSubtle,
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    comparePillBtn: {
      paddingHorizontal: 6,
      height: 24,
      borderRadius: RADII.pill,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    comparePillActive: { borderColor: '#f59e0b', backgroundColor: t.warningBg },
    comparePillText: { color: t.textSecondary, fontSize: 9.5, fontWeight: '800' },
    comparePillTextActive: { color: '#f59e0b' },
    snapGuideV: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: '50%',
      width: 1.5,
      backgroundColor: '#22d3ee',
      opacity: 0.9,
      zIndex: 45,
    },
    snapGuideH: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: '50%',
      height: 1.5,
      backgroundColor: '#22d3ee',
      opacity: 0.9,
      zIndex: 45,
    },
    splitCurtainRawHalf: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      width: '50%',
      backgroundColor: 'rgba(15, 23, 42, 0.14)',
      alignItems: 'flex-start',
      justifyContent: 'flex-end',
      padding: 6,
    },
    splitDividerLine: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: '50%',
      width: 1.5,
      backgroundColor: '#f8fafc',
    },
    splitTagPill: {
      backgroundColor: 'rgba(2, 6, 23, 0.82)',
      paddingHorizontal: 5,
      paddingVertical: 1.5,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.22)',
    },
    splitTagRight: {
      position: 'absolute',
      bottom: 6,
      right: 6,
    },
    splitTagText: {
      color: '#f8fafc',
      fontSize: 7.5,
      fontWeight: '900',
      letterSpacing: 0.6,
    },
    disabledBtn: { opacity: 0.35 },
    safeToggleActive: {
      borderColor: '#f43f5e',
      backgroundColor: 'rgba(244,63,94,0.16)',
    },
    stageViewportWrap: { width: '100%', alignItems: 'center', justifyContent: 'center' },
    videoFrame: {
      maxWidth: '100%',
      backgroundColor: '#05070B',
      borderRadius: RADII.md,
      overflow: 'hidden',
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: 'rgba(255, 255, 255, 0.12)',
    },
    videoFrameAutoFill: {
      height: '100%',
      maxHeight: '100%',
    },
    videoFrameCompact: {
      height: 152,
    },
    videoFrameMedium: {
      height: 176,
    },
    videoFrameExpandedSheet: {
      height: 116,
    },
    videoFrameCollapsed: {
      height: 112,
    },
    videoViewGrabberBtn: {
      width: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      paddingTop: 4,
      paddingBottom: 1,
    },
    videoViewGrabberPill: {
      width: 36,
      height: 3.5,
      borderRadius: 2,
      backgroundColor: t.border,
    },
    videoTapCatcher: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      backgroundColor: 'rgba(0,0,0,0.001)',
      zIndex: 15,
    },
    stageLiveSpeedHud: {
      position: 'absolute',
      top: 8,
      left: 8,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADII.pill,
      backgroundColor: 'rgba(15,23,42,0.78)',
      borderWidth: 1,
      borderColor: t.primary,
      zIndex: 27,
    },
    stageLiveSpeedText: { color: t.primary, fontSize: 10, fontWeight: '900' },
    stageHairlineTrack: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      height: 2.5,
      backgroundColor: 'rgba(255,255,255,0.16)',
      zIndex: 28,
    },
    stageHairlineFill: {
      height: '100%',
      backgroundColor: t.primary,
    },
    stickerDragWrap: {
      position: 'absolute',
      alignSelf: 'center',
      zIndex: 23,
      elevation: 5,
    },
    gifStageCardInline: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 13,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      borderWidth: 1.5,
    },
    stickerStageBadgeInline: {
      paddingHorizontal: 12,
      paddingVertical: 5,
    },
    igMusicStageCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: 'rgba(15, 23, 42, 0.88)',
      borderRadius: 12,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.22)',
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    igMusicCover: {
      width: 26,
      height: 26,
      borderRadius: 6,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    igMusicNote: { fontSize: 13, fontWeight: '900' },
    igMusicTitle: { color: '#f8fafc', fontSize: 10.5, fontWeight: '900' },
    igMusicSub: { fontSize: 8, fontWeight: '800', letterSpacing: 0.6 },
    igPillStageCard: {
      borderRadius: 8,
      borderWidth: 1.4,
      paddingHorizontal: 11,
      paddingVertical: 5,
      shadowColor: '#000',
      shadowOpacity: 0.25,
      shadowRadius: 6,
    },
    igPillStageText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.5 },
    igPollStageCard: {
      borderRadius: 10,
      borderWidth: 1.3,
      paddingHorizontal: 11,
      paddingVertical: 6,
      gap: 4,
      minWidth: 120,
    },
    igPollStageTitle: { fontSize: 10.5, fontWeight: '900', textAlign: 'center' },
    igPollTrack: {
      height: 5,
      borderRadius: 99,
      backgroundColor: 'rgba(255,255,255,0.18)',
      overflow: 'hidden',
    },
    igPollFill: { width: '74%', height: '100%', borderRadius: 99 },
    polaroidStageCard: {
      backgroundColor: '#f8fafc',
      padding: 5,
      paddingBottom: 7,
      borderRadius: 6,
      alignItems: 'center',
      gap: 3,
      shadowColor: '#000',
      shadowOpacity: 0.35,
      shadowRadius: 8,
    },
    polaroidStageInner: {
      width: 64,
      height: 44,
      borderRadius: 3,
      backgroundColor: '#18181b',
      alignItems: 'center',
      justifyContent: 'center',
    },
    polaroidStageEmoji: { fontSize: 20 },
    polaroidStageCaption: { color: '#18181b', fontSize: 8.5, fontWeight: '900', letterSpacing: 0.8 },
    stageDeleteDot: {
      position: 'absolute',
      top: -7,
      right: -7,
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: '#ef4444',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: '#ffffff',
    },
    stageDeleteDotText: {
      color: '#ffffff',
      fontSize: 10,
      fontWeight: '900',
      lineHeight: 12,
    },
    cropReticleInteractive: {
      position: 'absolute',
      borderWidth: 2,
      borderRadius: 4,
      zIndex: 18,
    },
    cropCornerTouch: {
      width: 24,
      height: 24,
      zIndex: 20,
    },
    cropCornerInteractiveBR: {
      position: 'absolute',
      bottom: -4,
      right: -4,
      width: 22,
      height: 22,
      borderBottomWidth: 3.5,
      borderRightWidth: 3.5,
      borderColor: '#ffffff',
    },
    sliderTrackHit: {
      flex: 1,
      paddingVertical: 10,
      justifyContent: 'center',
    },
    iconActionStrip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 2,
    },
    clipActionTile: {
      minWidth: 54,
      height: 48,
      paddingHorizontal: 7,
      paddingVertical: 5,
      borderRadius: RADII.md,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
    },
    clipActionLabel: {
      color: t.textSecondary,
      fontSize: 9.5,
      fontWeight: '800',
    },
    clipActionLabelActive: { color: t.onPrimary },
    clipActionLabelWarn: { color: t.dangerText },
    editGuideCard: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      padding: 9,
    },
    editGuideText: {
      color: t.textSecondary,
      fontSize: 10.5,
      fontWeight: '600',
      lineHeight: 16,
    },
    iconActionBtn: {
      width: 40,
      height: 38,
      borderRadius: RADII.md,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    iconActionBtnActive: {
      backgroundColor: t.primary,
      borderColor: t.primary,
    },
    iconActionBtnWarn: {
      backgroundColor: t.dangerBg,
      borderColor: t.dangerText,
    },
    cropReticleBox: {
      position: 'absolute',
      top: 10,
      bottom: 10,
      left: 10,
      right: 10,
      borderWidth: 1.5,
      borderColor: t.primary,
      borderRadius: 4,
    },
    cropGridH1: {
      position: 'absolute',
      top: '33.3%',
      left: 0,
      right: 0,
      height: 1,
      backgroundColor: 'rgba(255,255,255,0.28)',
    },
    cropGridH2: {
      position: 'absolute',
      top: '66.6%',
      left: 0,
      right: 0,
      height: 1,
      backgroundColor: 'rgba(255,255,255,0.28)',
    },
    cropGridV1: {
      position: 'absolute',
      left: '33.3%',
      top: 0,
      bottom: 0,
      width: 1,
      backgroundColor: 'rgba(255,255,255,0.28)',
    },
    cropGridV2: {
      position: 'absolute',
      left: '66.6%',
      top: 0,
      bottom: 0,
      width: 1,
      backgroundColor: 'rgba(255,255,255,0.28)',
    },
    cropCornerTL: {
      position: 'absolute',
      top: -2,
      left: -2,
      width: 14,
      height: 14,
      borderTopWidth: 3,
      borderLeftWidth: 3,
      borderColor: '#ffffff',
    },
    cropCornerTR: {
      position: 'absolute',
      top: -2,
      right: -2,
      width: 14,
      height: 14,
      borderTopWidth: 3,
      borderRightWidth: 3,
      borderColor: '#ffffff',
    },
    cropCornerBL: {
      position: 'absolute',
      bottom: -2,
      left: -2,
      width: 14,
      height: 14,
      borderBottomWidth: 3,
      borderLeftWidth: 3,
      borderColor: '#ffffff',
    },
    cropCornerBR: {
      position: 'absolute',
      bottom: -2,
      right: -2,
      width: 14,
      height: 14,
      borderBottomWidth: 3,
      borderRightWidth: 3,
      borderColor: '#ffffff',
    },
    cropReticleTag: {
      position: 'absolute',
      top: 6,
      left: 6,
      backgroundColor: 'rgba(13,15,20,0.82)',
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: t.primary,
    },
    cropReticleText: { color: '#ffffff', fontSize: 9.5, fontWeight: '800' },
    emojiStageWrap: {
      position: 'absolute',
      alignSelf: 'center',
    },
    emojiStageText: {
      fontSize: 30,
      textShadowColor: 'rgba(0,0,0,0.45)',
      textShadowOffset: { width: 0, height: 2 },
      textShadowRadius: 4,
    },
    safeTop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: '14%',
      backgroundColor: 'rgba(244, 63, 94, 0.16)',
      borderBottomWidth: 1,
      borderColor: 'rgba(244, 63, 94, 0.55)',
    },
    safeBottom: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      height: '22%',
      backgroundColor: 'rgba(244, 63, 94, 0.16)',
      borderTopWidth: 1,
      borderColor: 'rgba(244, 63, 94, 0.55)',
    },
    safeRight: {
      position: 'absolute',
      top: '14%',
      bottom: '22%',
      right: 0,
      width: '18%',
      backgroundColor: 'rgba(244, 63, 94, 0.12)',
      borderLeftWidth: 1,
      borderColor: 'rgba(244, 63, 94, 0.55)',
    },
    stickerLayer: { position: 'absolute' },
    stickerStageBadge: {
      position: 'absolute',
      alignSelf: 'center',
      paddingHorizontal: 14,
      paddingVertical: 6,
      shadowColor: '#000',
      shadowOpacity: 0.45,
      shadowRadius: 6,
      elevation: 4,
    },
    stickerStageText: { fontSize: 13, fontWeight: '900', letterSpacing: 0.6 },
    videoTrackInline: { flex: 1 },
    miniFilmBox: {
      width: 46,
      height: 54,
      borderRadius: 6,
      overflow: 'hidden',
      borderWidth: 1.5,
      borderColor: t.border,
      backgroundColor: '#0f172a',
    },
    overlayLaneShell: {
      flex: 1,
      minHeight: 32,
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: t.border,
      paddingVertical: 4,
      paddingHorizontal: 4,
      justifyContent: 'center',
    },
    emptyLaneTap: { paddingVertical: 4, paddingHorizontal: 6 },
    emptyLaneText: { color: t.textMuted, fontSize: 10, fontWeight: '600' },
    overlayBarsStack: { gap: 2 },
    laneRow: { height: 22, width: '100%', position: 'relative' },
    timelineOvlBar: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      backgroundColor: t.primarySoft,
      borderWidth: 1.5,
      borderColor: t.primary,
      borderRadius: 6,
      paddingHorizontal: 6,
      justifyContent: 'center',
    },
    timelineOvlBarActive: { backgroundColor: t.primary },
    timelineStkBar: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      backgroundColor: t.accentSoft,
      borderWidth: 1.5,
      borderRadius: 6,
      paddingHorizontal: 6,
      justifyContent: 'center',
    },
    timelineOvlText: { color: t.textPrimary, fontSize: 9.5, fontWeight: '800' },
    overlayTimingSection: { gap: 7, marginTop: 2 },
    ovlChipBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      paddingLeft: 10,
      paddingRight: 6,
      paddingVertical: 5,
      borderRadius: RADII.pill,
    },
    ovlChipBtnActive: { borderColor: t.primary, backgroundColor: t.primarySoft },
    ovlChipText: { color: t.textPrimary, fontSize: 11, fontWeight: '700' },
    ovlChipDeleteBtn: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: t.dangerBg,
      alignItems: 'center',
      justifyContent: 'center',
    },
    deleteTextBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.dangerBg,
      borderWidth: 1,
      borderColor: t.dangerText,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: RADII.pill,
    },
    deleteTextBtnLabel: { color: t.dangerText, fontSize: 10.5, fontWeight: '800' },
    timingBox: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      padding: 9,
      borderWidth: 1,
      borderColor: t.primary,
      gap: 6,
    },
    timingMeta: { color: t.primary, fontSize: 11, fontWeight: '800' },
    stickerBadgeCard: {
      width: '31.5%',
      paddingVertical: 8,
      paddingHorizontal: 6,
      borderWidth: 1.25,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
    },
    igStickerPickerCard: {
      width: '48.5%',
      paddingVertical: 9,
      paddingHorizontal: 8,
      borderWidth: 1.4,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
    },
    stickerBadgeText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.4, textAlign: 'center' },
    stickerSubTag: { fontSize: 7.5, fontWeight: '800', color: 'rgba(226,232,240,0.68)', letterSpacing: 0.6 },
    emojiTileCard: {
      width: '15%',
      aspectRatio: 1,
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emojiTileText: { fontSize: 22 },
    gifStageCard: {
      position: 'absolute',
      alignSelf: 'center',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 13,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      borderWidth: 1.5,
      shadowColor: '#000',
      shadowOpacity: 0.45,
      shadowRadius: 6,
      elevation: 4,
    },
    gifStageEmoji: { fontSize: 15 },
    gifStageText: { fontSize: 12, fontWeight: '900', letterSpacing: 0.5 },
    gifGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
    gifPickerCard: {
      width: '48.5%',
      padding: 9,
      borderRadius: RADII.md,
      borderWidth: 1.2,
      gap: 3,
    },
    gifPickerTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    gifPickerEmoji: { fontSize: 20 },
    gifLoopPill: {
      backgroundColor: 'rgba(13,15,20,0.72)',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.2)',
    },
    gifLoopText: { color: '#ffffff', fontSize: 8.5, fontWeight: '900', letterSpacing: 0.6 },
    gifPickerTitle: { fontSize: 11, fontWeight: '900' },
    gifPickerSub: { color: '#cbd5e1', fontSize: 9, fontWeight: '700' },
    customOverlayPill: {
      position: 'absolute',
      alignSelf: 'center',
      borderWidth: 1,
      borderRadius: RADII.pill,
      paddingHorizontal: 12,
      paddingVertical: 5,
      zIndex: 24,
      elevation: 6,
    },
    captionOverlay: {
      position: 'absolute',
      left: '7%',
      right: '7%',
      alignItems: 'center',
      backgroundColor: 'rgba(2, 6, 23, 0.62)',
      borderRadius: 10,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    captionBoxed: { backgroundColor: 'rgba(2, 6, 23, 0.90)', borderRadius: 8 },
    captionNeon: {
      backgroundColor: 'rgba(139, 92, 246, 0.38)',
      borderWidth: 1,
      borderColor: '#38bdf8',
      borderRadius: 10,
    },
    captionOverlayText: {
      fontSize: 15,
      fontWeight: '900',
      textAlign: 'center',
      textShadowColor: '#000000',
      textShadowOffset: { width: 0, height: 1 },
      textShadowRadius: 3,
    },
    captionWordBase: { color: '#f8fafc', fontWeight: '800' },
    captionWordActive: { color: '#fde047', fontWeight: '900' },
    captionWordEmph: { color: '#38bdf8', fontWeight: '900' },
    playOverlayPill: {
      backgroundColor: 'rgba(2, 6, 23, 0.72)',
      paddingHorizontal: 18,
      paddingVertical: 14,
      borderRadius: RADII.pill,
      zIndex: 25,
    },
    scrubberInlineRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingTop: 2,
    },
    rulerHitboxFlex: { flex: 1, paddingVertical: 6, justifyContent: 'center' },
    rulerTrack: {
      height: 6,
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.pill,
      position: 'relative',
      justifyContent: 'center',
    },
    rulerFill: { height: '100%', backgroundColor: t.primary, borderRadius: RADII.pill },
    playheadNeedle: {
      position: 'absolute',
      width: 12,
      height: 12,
      top: -3,
      marginLeft: -6,
      backgroundColor: '#f8fafc',
      borderWidth: 2,
      borderColor: '#f43f5e',
      borderRadius: 6,
    },
    speedPillMini: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: RADII.pill,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primary,
    },
    speedPillMiniText: { color: t.primary, fontSize: 10, fontWeight: '900' },
    dangerPill: { backgroundColor: t.dangerBg, borderColor: t.dangerText },
    gradeReadoutRow: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.sm,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderWidth: 1,
      borderColor: t.border,
    },
    gradeReadoutText: { color: t.textSecondary, fontSize: 10, fontWeight: '700', textAlign: 'center' },
    transportRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    timecode: {
      color: t.primary,
      fontSize: 10.5,
      fontWeight: '900',
      fontVariant: ['tabular-nums'],
      flexShrink: 0,
    },
    helperNote: {
      color: t.textMuted,
      fontSize: 10.5,
      fontWeight: '600',
      lineHeight: 15,
    },
    transportBtns: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    transportIconBtn: {
      backgroundColor: t.surfaceSubtle,
      width: 34,
      height: 32,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    playMainBtn: {
      backgroundColor: t.primary,
      paddingHorizontal: 14,
      height: 32,
      borderRadius: RADII.pill,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tracksShortcutBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      height: 32,
      paddingHorizontal: 10,
      borderRadius: RADII.sm,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    tracksShortcutBtnActive: {
      borderColor: t.primary,
      backgroundColor: t.primarySoft,
    },
    tracksShortcutText: { color: t.textSecondary, fontSize: 11, fontWeight: '800' },
    tracksShortcutTextActive: { color: t.primary },
    workspacePane: { flexGrow: 0, flexShrink: 1, maxHeight: 310 },
    workspacePaneSnug: { flexGrow: 0, flexShrink: 1, maxHeight: 265 },
    workspacePaneSnugFull: { flexGrow: 0, flexShrink: 1, maxHeight: 272 },
    workspacePaneSnugTimeline: { flexGrow: 0, flexShrink: 1, maxHeight: 215 },
    workspacePaneTextStudio: { flexGrow: 0, flexShrink: 1, maxHeight: 380 },
    aiStripPane: { flexGrow: 0, maxHeight: 46 },
    workspaceBody: { paddingBottom: 2, gap: 4 },
    sheetHandleWrap: {
      gap: 2,
    },
    sheetHandleBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: t.surface,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 7,
      paddingVertical: 3,
      gap: 4,
    },
    sheetLeftCluster: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      flexShrink: 1,
      minWidth: 0,
    },
    sheetHandleTitle: {
      color: t.textPrimary,
      fontSize: 11,
      fontWeight: '900',
      flexShrink: 0,
    },
    scopeSegTrack: {
      flexDirection: 'row',
      alignItems: 'center',
      position: 'relative',
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.border,
      padding: 2,
      gap: 2,
    },
    scopeFloatTip: {
      position: 'absolute',
      top: -30,
      left: -28,
      backgroundColor: '#0f172a',
      borderWidth: 1,
      borderColor: t.primary,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
      zIndex: 50,
      shadowColor: '#000000',
      shadowOpacity: 0.4,
      shadowRadius: 6,
      elevation: 6,
    },
    scopeFloatTipText: {
      color: '#f8fafc',
      fontSize: 10,
      fontWeight: '800',
    },
    scopeSegBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: RADII.pill,
    },
    scopeSegBtnActive: {
      backgroundColor: t.primary,
    },
    scopeSegText: {
      color: t.textSecondary,
      fontSize: 9.5,
      fontWeight: '800',
    },
    scopeSegTextActive: {
      color: t.onPrimary,
    },
    editFeedbackBar: {
      backgroundColor: t.primarySoft,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 9,
      paddingVertical: 3,
    },
    editFeedbackText: {
      color: t.primary,
      fontSize: 10,
      fontWeight: '800',
    },
    sheetGrabberPill: {
      width: 34,
      height: 4,
      borderRadius: 2,
      backgroundColor: t.border,
    },
    sheetHandleActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    sheetActionChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADII.pill,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    sheetActionChipActive: {
      borderColor: t.primary,
      backgroundColor: t.primarySoft,
    },
    sheetActionChipText: { color: t.textSecondary, fontSize: 10, fontWeight: '800' },
    sheetActionChipTextActive: { color: t.primary },
    sheetDonePill: {
      paddingHorizontal: 9,
      paddingVertical: 3.5,
      borderRadius: RADII.pill,
      backgroundColor: t.primary,
    },
    sheetDoneText: { color: t.onPrimary, fontSize: 10, fontWeight: '900' },
    timelineCollapsedBar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.surface,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 8,
      paddingVertical: 4,
      gap: 8,
    },
    timelineCollapsedPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.primarySoft,
      borderRadius: RADII.pill,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderWidth: 1,
      borderColor: t.border,
    },
    timelineCollapsedText: { color: t.primary, fontSize: 10, fontWeight: '800' },
    timelineMiniScrubWrap: {
      flex: 1,
      height: 4,
      borderRadius: 2,
      backgroundColor: t.surfaceSubtle,
      overflow: 'hidden',
    },
    timelineMiniScrubFill: {
      height: '100%',
      backgroundColor: t.primary,
    },
    timelineMiniTime: {
      color: t.textMuted,
      fontSize: 9.5,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    miniActionLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.primarySoft,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.border,
    },
    miniActionLinkText: { color: t.primary, fontSize: 10.5, fontWeight: '800' },
    panelTracksBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.surfaceSubtle,
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.border,
    },
    panelTracksText: { color: t.textPrimary, fontSize: 10.5, fontWeight: '800' },
    toolRailWrap: { paddingTop: 2, paddingBottom: 2 },
    timelineWindow: {
      backgroundColor: t.surface,
      borderRadius: RADII.lg,
      paddingHorizontal: 9,
      paddingVertical: 8,
      borderWidth: 1,
      borderColor: t.border,
      gap: 5,
      ...CARD_ELEVATION,
    },
    timelineWindowCompact: {
      paddingVertical: 5,
      paddingHorizontal: 7,
    },
    parallelTimelineGrid: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 6,
    },
    parallelLabelCol: {
      width: 52,
      gap: 4,
    },
    parallelLabelColCompact: {
      width: 56,
      gap: 3,
    },
    timelineHeaderBtns: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
    },
    timelineHideBtn: {
      width: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    zoomToggleBtn: {
      height: 18,
      borderRadius: RADII.pill,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    zoomToggleText: { color: t.primary, fontSize: 9, fontWeight: '900' },
    parallelRowLabelBox: {
      justifyContent: 'center',
      paddingHorizontal: 6,
      borderRadius: 5,
      borderLeftWidth: 2.5,
      borderLeftColor: t.border,
      backgroundColor: t.surfaceSubtle,
    },
    labelAccentVideo: { borderLeftColor: t.primary },
    labelAccentText: { borderLeftColor: '#f59e0b' },
    labelAccentSticker: { borderLeftColor: '#ec4899' },
    labelAccentPip: { borderLeftColor: '#22d3ee' },
    labelAccentMusic: { borderLeftColor: t.accent },
    parallelTrackLabel: {
      color: t.textSecondary,
      fontSize: 9,
      fontWeight: '900',
      letterSpacing: 0.3,
    },
    parallelRowLabelActive: {
      backgroundColor: t.primarySoft,
    },
    stickerMainCatBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      width: 64,
      height: 62,
      paddingHorizontal: 6,
      paddingVertical: 6,
      borderRadius: 12,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    stickerMainCatIconBox: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: t.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stickerMainCatLabel: {
      color: t.textPrimary,
      fontSize: 10,
      fontWeight: '800',
    },
    stickersMainPanel: { gap: 8, paddingVertical: 4 },
    stickersMainRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    stickerStreamActionBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingTop: 2,
    },
    stickerActionDeleteBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: 'rgba(244, 63, 94, 0.14)',
      borderWidth: 1,
      borderColor: 'rgba(244, 63, 94, 0.45)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    stickerActionIconBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stickerActionIconBtnActive: {
      backgroundColor: t.primarySoft,
      borderColor: t.primary,
    },
    parallelTracksViewport: { flex: 1, paddingRight: 8 },
    parallelRulerRow: {
      height: 18,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingLeft: 4,
      paddingRight: 2,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    rulerTickText: { color: t.textMuted, fontSize: 8.5, fontWeight: '700', fontVariant: ['tabular-nums'] },
    rulerTickItem: { flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'flex-end', gap: 1 },
    rulerTickMark: { width: 1, height: 4, backgroundColor: t.textMuted, opacity: 0.65 },
    timelineAddClipBtn: {
      position: 'absolute',
      right: 4,
      top: 11,
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 22,
      elevation: 4,
    },
    timelineAddClipBtnCompact: {
      top: 5,
    },
    canvasBgChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: RADII.pill,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    canvasBgChipActive: {
      borderColor: t.primary,
      backgroundColor: t.primarySoft,
    },
    canvasBgSwatch: {
      width: 13,
      height: 13,
      borderRadius: 6.5,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.35)',
    },
    parallelVideoRow: {
      height: 46,
      position: 'relative',
      backgroundColor: t.surfaceSubtle,
      borderRadius: 6,
    },
    parallelVideoRowCompact: {
      height: 34,
    },
    parallelLaneCompact: {
      height: 22,
    },
    parallelTransNode: {
      position: 'absolute',
      top: 12,
      width: 20,
      height: 22,
      borderRadius: 6,
      backgroundColor: t.surfaceElevated,
      borderWidth: 1,
      borderColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
      zIndex: 20,
    },
    parallelOverlayRow: {
      minHeight: 22,
      position: 'relative',
      backgroundColor: t.surfaceSubtle,
      borderRadius: 6,
      justifyContent: 'center',
      overflow: 'hidden',
    },
    parallelPipRow: {
      height: 26,
      position: 'relative',
      backgroundColor: t.surfaceSubtle,
      borderRadius: 6,
      justifyContent: 'center',
      overflow: 'hidden',
    },
    parallelMusicRow: {
      height: 28,
      position: 'relative',
      backgroundColor: t.surfaceSubtle,
      borderRadius: 6,
      justifyContent: 'center',
    },
    parallelPlayheadLine: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      width: 2,
      backgroundColor: '#f43f5e',
      zIndex: 30,
    },
    parallelPlayheadCap: {
      position: 'absolute',
      top: -1,
      left: -3,
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#f43f5e',
    },
    collapseHeaderBtn: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 8,
    },
    collapsePill: {
      backgroundColor: t.primarySoft,
      paddingHorizontal: 9,
      paddingVertical: 4,
      borderRadius: RADII.pill,
    },
    tracksBody: { gap: 8, paddingTop: 4 },
    timelineTitle: { color: t.textPrimary, fontSize: 12, fontWeight: '800' },
    trackRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    trackLabel: { width: 46, color: t.textMuted, fontSize: 10, fontWeight: '900' },
    trackStrip: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    clipGroup: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    transitionNode: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.sm,
      paddingHorizontal: 5,
      paddingVertical: 6,
    },
    transitionNodeText: { color: t.primary, fontSize: 11, fontWeight: '900' },
    clipBlock: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.sm,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderWidth: 1.5,
      borderColor: t.border,
    },
    clipBlockHook: { borderColor: t.warningBorder },
    clipBlockCut: { opacity: 0.4 },
    clipBlockSelected: { borderColor: t.primary, backgroundColor: t.primarySoft },
    clipBlockTitle: { color: t.textPrimary, fontSize: 11, fontWeight: '900' },
    clipBlockMeta: { color: t.textSecondary, fontSize: 10, fontWeight: '600' },
    songTrackBar: {
      flex: 1,
      backgroundColor: t.accentSoft,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: t.accent,
      paddingHorizontal: 8,
      paddingVertical: 5,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    waveformRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    waveBar: { width: 2.5, backgroundColor: t.accent, borderRadius: 2 },
    songTrackLabel: { color: t.textPrimary, fontSize: 10, fontWeight: '800', flex: 1 },
    toolDock: {
      backgroundColor: t.surface,
      borderRadius: RADII.md,
      padding: 4,
      borderWidth: 1,
      borderColor: t.border,
      gap: 4,
      ...CARD_ELEVATION,
    },
    dockItem: {
      minWidth: 52,
      minHeight: 44,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: RADII.md,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    dockItemCompact: {
      minWidth: 48,
      minHeight: 38,
      paddingHorizontal: 8,
      paddingVertical: 4,
    },
    dockItemActive: { backgroundColor: t.primarySoft, borderColor: t.primary },
    dockLabel: { color: t.textSecondary, fontSize: 10, fontWeight: '800' },
    dockLabelActive: { color: t.primary },
    card: {
      backgroundColor: t.surface,
      borderRadius: RADII.lg,
      paddingHorizontal: 9,
      paddingVertical: 7,
      borderWidth: 1,
      borderColor: t.border,
      gap: 5,
      ...CARD_ELEVATION,
    },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    cardTitle: { color: t.textPrimary, fontSize: 13, fontWeight: '900' },
    closeDrawerBtn: {
      backgroundColor: t.surfaceSubtle,
      width: 28,
      height: 28,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // Horizontal Video Filmstrip Stream
    filmstripShell: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      paddingVertical: 6,
      paddingHorizontal: 4,
      position: 'relative',
    },
    filmstripCenterNeedle: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: '50%',
      width: 2,
      backgroundColor: '#f43f5e',
      zIndex: 5,
    },
    filmstripTrack: { flexDirection: 'row', gap: 3, paddingHorizontal: 8 },
    filmFrameBox: {
      width: 54,
      height: 82,
      borderRadius: 6,
      overflow: 'hidden',
      borderWidth: 1.5,
      borderColor: t.border,
      backgroundColor: '#0f172a',
    },
    filmFrameBoxSelected: { borderColor: t.primary },
    filmFrameBoxPlayhead: { borderColor: '#f43f5e', borderWidth: 2 },
    filmFrameImg: { width: '100%', height: '100%', resizeMode: 'cover' },
    filmFrameFallback: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    filmTimeTag: {
      position: 'absolute',
      bottom: 2,
      left: 2,
      backgroundColor: 'rgba(2,6,23,0.75)',
      paddingHorizontal: 4,
      borderRadius: 4,
    },
    filmTimeText: { color: '#f8fafc', fontSize: 8, fontWeight: '800' },
    // Speed badge
    speedBadge: {
      backgroundColor: t.primarySoft,
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.primary,
    },
    speedBadgeText: { color: t.primary, fontSize: 11, fontWeight: '900' },
    speedScaleRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 36,
      marginTop: -2,
    },
    speedScaleTick: {
      color: t.textMuted,
      fontSize: 10,
      fontWeight: '700',
    },
    curvePanel: {
      marginTop: 4,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: t.border,
      gap: 8,
    },
    curveBodyRow: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 10,
    },
    curveSvgBox: {
      marginTop: 2,
    },
    curveChannelsCol: {
      flex: 1,
      gap: 4,
    },
    curveChannelRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 5,
      marginBottom: 2,
    },
    // Animate & Filter Visual Thumbnails
    thumbStrip: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
    maskTile: {
      width: 44,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 4,
      borderRadius: RADII.md,
      borderWidth: 1.5,
      borderColor: t.border,
      backgroundColor: t.surfaceSubtle,
    },
    maskTileActive: { borderColor: t.primary, backgroundColor: t.primarySoft },
    maskTileBox: {
      width: 34,
      height: 34,
      borderRadius: RADII.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    maskTileLabel: { color: t.textMuted, fontSize: 10, fontWeight: '700' },
    maskTileLabelActive: { color: t.primary, fontWeight: '900' },
    maskFeatherRow: { flexDirection: 'row', gap: 8 },
    maskFeatherTile: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 7,
      borderRadius: RADII.md,
      borderWidth: 1.5,
      borderColor: t.border,
      backgroundColor: t.surfaceSubtle,
    },
    maskFeatherTileActive: { borderColor: t.primary, backgroundColor: t.primarySoft },
    visualThumbCard: {
      width: 60,
      alignItems: 'center',
      gap: 3,
      padding: 3,
      borderRadius: RADII.md,
      borderWidth: 1.5,
      borderColor: t.border,
      backgroundColor: t.surfaceSubtle,
    },
    visualThumbCardActive: { borderColor: t.primary, backgroundColor: t.primarySoft },
    visualThumbBox: {
      width: 52,
      height: 48,
      borderRadius: RADII.sm,
      overflow: 'hidden',
      backgroundColor: '#0f172a',
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    visualThumbImg: { width: '100%', height: '100%', resizeMode: 'cover' },
    thumbOverlayBadge: {
      position: 'absolute',
      backgroundColor: 'rgba(2,6,23,0.72)',
      width: 26,
      height: 26,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center',
    },
    thumbBadgeEmoji: { fontSize: 15 },
    thumbCardLabel: { color: t.textPrimary, fontSize: 10, fontWeight: '800' },
    thumbCardLabelActive: { color: t.primary },
    thumbCardSub: { color: t.textMuted, fontSize: 9 },
    textLauncherRow: {
      flexDirection: 'row',
      gap: 6,
    },
    textLauncherCard: {
      flex: 1,
      paddingVertical: 8,
      paddingHorizontal: 6,
      borderRadius: RADII.md,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      gap: 3,
    },
    textLauncherIconWrap: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: t.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    textLauncherTitle: {
      color: t.textPrimary,
      fontSize: 11,
      fontWeight: '800',
    },
    textLauncherSub: {
      color: t.textMuted,
      fontSize: 9,
      fontWeight: '600',
    },
    // Filter & FX One-Row Two-Tab Track
    filterTabTrack: {
      flexDirection: 'row',
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      padding: 3,
      gap: 4,
      borderWidth: 1,
      borderColor: t.border,
    },
    filterTabBtn: {
      flex: 1,
      paddingVertical: 7,
      borderRadius: RADII.sm,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterTabBtnActive: { backgroundColor: t.primary },
    filterTabText: { color: t.textMuted, fontSize: 11, fontWeight: '800' },
    filterTabTextActive: { color: t.onPrimary },
    // Standard Text Studio Tabs
    textSubTabTrack: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      flexGrow: 0,
    },
    textSubTabTrackContent: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 4,
      gap: 6,
    },
    textSubTabBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 13,
      paddingVertical: 7,
      borderRadius: RADII.sm,
    },
    textSubTabBtnActive: { backgroundColor: t.primary },
    textSubTabText: { color: t.textMuted, fontSize: 11, fontWeight: '800' },
    textSubTabTextActive: { color: t.onPrimary },
    textVerticalScrollCompact: { maxHeight: 195 },
    textVerticalScrollExpanded: { maxHeight: 295 },
    textVerticalScrollBody: { paddingBottom: 18, gap: 12 },
    subTabBody: { gap: 12 },
    aaFontCard: {
      width: 68,
      paddingVertical: 10,
      borderRadius: RADII.md,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1.5,
      borderColor: t.border,
      alignItems: 'center',
      gap: 2,
    },
    aaFontCardActive: { borderColor: t.primary, backgroundColor: t.primarySoft },
    aaGlyph: { color: t.textPrimary, fontSize: 20, fontWeight: '900' },
    aaFontName: { color: t.textMuted, fontSize: 10, fontWeight: '700' },
    gridButtonsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    actionPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primary,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: RADII.pill,
    },
    actionPillActive: { backgroundColor: t.primary },
    mutedPill: { backgroundColor: t.surfaceSubtle, borderColor: t.border },
    actionPillText: { color: t.primary, fontSize: 11, fontWeight: '900' },
    actionPillTextActive: { color: t.onPrimary },
    keepToggle: { backgroundColor: t.successBg, paddingHorizontal: 10, paddingVertical: 4, borderRadius: RADII.pill },
    keepToggleCut: { backgroundColor: t.dangerBg },
    keepToggleText: { color: t.textPrimary, fontSize: 11, fontWeight: '800' },
    trimControlsRow: { flexDirection: 'row', gap: 6 },
    trimBtn: {
      flex: 1,
      backgroundColor: t.surfaceSubtle,
      paddingVertical: 8,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
    },
    trimBtnText: { color: t.textPrimary, fontSize: 11, fontWeight: '800' },
    inspectorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
    label: { color: t.textSecondary, fontSize: 11, fontWeight: '700' },
    miniPill: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    miniPillActive: { borderColor: t.primary, backgroundColor: t.primarySoft },
    miniPillText: { color: t.textSecondary, fontSize: 11, fontWeight: '700' },
    miniPillTextActive: { color: t.primary },
    colorSwatchBtn: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: 'rgba(255,255,255,0.25)',
    },
    colorSwatchActive: { borderColor: t.primary, transform: [{ scale: 1.15 }] },
    styleGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    styleChip: {
      width: '48%',
      backgroundColor: t.surfaceSubtle,
      padding: 10,
      borderRadius: RADII.md,
      borderWidth: 1.5,
      borderColor: t.border,
    },
    styleChipActive: { borderColor: t.primary, backgroundColor: t.primarySoft },
    styleChipTitle: { color: t.textPrimary, fontSize: 12, fontWeight: '800' },
    styleChipSub: { color: t.textSecondary, fontSize: 10 },
    overlayInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
    overlayInput: {
      flex: 1,
      backgroundColor: t.surfaceSubtle,
      color: t.textPrimary,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.sm,
      paddingHorizontal: 10,
      paddingVertical: 8,
      fontSize: 12,
    },
    addOverlayBtn: { backgroundColor: t.primary, paddingHorizontal: 14, paddingVertical: 9, borderRadius: RADII.sm },
    saveOverlayBtn: { backgroundColor: t.accent },
    ovlFullBtn: {
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: RADII.pill,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.border,
    },
    ovlFullText: { color: t.primary, fontSize: 9.5, fontWeight: '800' },
    addOverlayText: { color: t.onPrimary, fontSize: 12, fontWeight: '900' },
    removeChip: {
      backgroundColor: t.dangerBg,
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.dangerText,
    },
    removeChipText: { color: t.textPrimary, fontSize: 11, fontWeight: '800' },
    stickerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    stickerCard: {
      width: '23%',
      backgroundColor: t.surfaceSubtle,
      paddingVertical: 8,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      gap: 2,
    },
    stickerEmoji: { fontSize: 20 },
    stickerLabel: { color: t.textSecondary, fontSize: 10, fontWeight: '700' },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 5 },
    wordChip: {
      backgroundColor: t.surfaceSubtle,
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: t.border,
    },
    wordChipDeleted: { backgroundColor: t.dangerBg, borderColor: t.dangerText },
    wordText: { color: t.textPrimary, fontSize: 12, fontWeight: '600' },
    wordEmphasis: { color: t.warningBorder, fontWeight: '900' },
    wordDeleted: { color: t.dangerText, textDecorationLine: 'line-through' },
    aiPolishStrip: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
    aiPolishPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: t.surfaceElevated,
      borderWidth: 1,
      borderColor: t.primary,
      borderRadius: RADII.pill,
      paddingHorizontal: 11,
      paddingVertical: 7,
    },
    aiPolishText: { color: t.textPrimary, fontSize: 11, fontWeight: '800' },
    sliderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    sliderLabel: { width: 72, color: t.textSecondary, fontSize: 11, fontWeight: '700' },
    stepMiniBtn: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepMiniText: { color: t.textPrimary, fontSize: 14, fontWeight: '900' },
    sliderTrackShell: {
      position: 'relative',
      justifyContent: 'center',
      height: 16,
    },
    sliderTrackBg: {
      height: 6,
      borderRadius: 3,
      backgroundColor: t.surfaceSubtle,
      overflow: 'hidden',
    },
    sliderTrackFill: {
      height: '100%',
      backgroundColor: t.primary,
      borderRadius: 3,
    },
    sliderDefaultTick: {
      position: 'absolute',
      top: 3,
      width: 2,
      height: 10,
      marginLeft: -1,
      backgroundColor: 'rgba(255,255,255,0.45)',
      borderRadius: 1,
    },
    sliderThumb: {
      position: 'absolute',
      top: 1,
      width: 14,
      height: 14,
      marginLeft: -7,
      borderRadius: 7,
      backgroundColor: '#ffffff',
      borderWidth: 2.5,
      borderColor: t.primary,
      shadowColor: '#000',
      shadowOpacity: 0.35,
      shadowRadius: 3,
      elevation: 3,
    },
    sliderVal: { width: 46, textAlign: 'right', color: t.primary, fontSize: 11, fontWeight: '800' },
    gradStopTop: {
      flex: 1,
      opacity: 0.92,
    },
    gradStopBottom: {
      flex: 1,
      opacity: 0.92,
    },
    swatchHalfTop: {
      width: '100%',
      height: '50%',
    },
    swatchHalfBottom: {
      width: '100%',
      height: '50%',
    },
    canvasVisualTile: {
      minWidth: 52,
      paddingHorizontal: 9,
      paddingVertical: 7,
      borderRadius: RADII.md,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1.2,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    canvasVisualTileActive: {
      borderColor: t.primary,
      backgroundColor: t.primarySoft,
    },
    canvasRatioWireframe: {
      borderWidth: 1.6,
      borderRadius: 3,
    },
    canvasRatioText: {
      color: t.textSecondary,
      fontSize: 10,
      fontWeight: '800',
    },
    canvasMiniLabel: {
      color: t.textMuted,
      fontSize: 9,
      fontWeight: '800',
    },
    canvasCircleWrap: {
      padding: 2.5,
      borderRadius: 99,
      borderWidth: 1.8,
      borderColor: 'transparent',
    },
    canvasCircleWrapActive: {
      borderColor: t.primary,
    },
    canvasCircleSwatch: {
      width: 30,
      height: 30,
      borderRadius: 15,
      overflow: 'hidden',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: t.border,
    },
    canvasFramePreview: {
      width: 22,
      height: 22,
      borderRadius: 2,
      borderWidth: 1.5,
      borderColor: t.textMuted,
      backgroundColor: t.surfaceElevated,
    },
    canvasPatternPreview: {
      width: 22,
      height: 22,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    canvasPatGridIcon: {
      width: 14,
      height: 14,
      borderWidth: 1,
      borderColor: t.textMuted,
    },
    canvasPatDotsRow: {
      flexDirection: 'row',
      gap: 4,
    },
    canvasPatDot: {
      width: 4,
      height: 4,
      borderRadius: 2,
      backgroundColor: t.textSecondary,
    },
    canvasPatStripeIcon: {
      width: 24,
      height: 4,
      backgroundColor: t.textMuted,
      transform: [{ rotate: '-35deg' }],
    },
    canvasPatGlowIcon: {
      width: 12,
      height: 12,
      borderRadius: 6,
      opacity: 0.85,
    },
    frameRounded: {
      borderRadius: 22,
      borderWidth: 2,
      borderColor: 'rgba(255,255,255,0.28)',
    },
    frameNeon: {
      borderRadius: 16,
      borderWidth: 2.5,
      borderColor: '#22d3ee',
      shadowColor: '#22d3ee',
      shadowOpacity: 0.8,
      shadowRadius: 12,
    },
    framePolaroid: {
      borderRadius: 6,
      borderTopWidth: 10,
      borderLeftWidth: 10,
      borderRightWidth: 10,
      borderBottomWidth: 26,
      borderColor: '#fafaf9',
    },
    frameCinema: {
      borderRadius: 4,
      borderTopWidth: 14,
      borderBottomWidth: 14,
      borderLeftWidth: 2,
      borderRightWidth: 2,
      borderColor: '#020617',
    },
    vhsScanline1: {
      position: 'absolute',
      top: '22%',
      left: 0,
      right: 0,
      height: 2,
      backgroundColor: 'rgba(255,255,255,0.28)',
    },
    vhsScanline2: {
      position: 'absolute',
      top: '56%',
      left: 0,
      right: 0,
      height: 3,
      backgroundColor: 'rgba(216,180,254,0.25)',
    },
    vhsScanline3: {
      position: 'absolute',
      top: '82%',
      left: 0,
      right: 0,
      height: 2,
      backgroundColor: 'rgba(255,255,255,0.22)',
    },
    vhsBadge: {
      position: 'absolute',
      top: 10,
      left: 10,
      backgroundColor: 'rgba(2,6,23,0.68)',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
    },
    vhsBadgeText: {
      color: '#e9d5ff',
      fontSize: 9,
      fontWeight: '900',
      letterSpacing: 1,
    },
    glitchBarCyan: {
      position: 'absolute',
      top: '30%',
      left: 6,
      right: 24,
      height: 6,
      backgroundColor: 'rgba(34,211,238,0.42)',
    },
    glitchBarMagenta: {
      position: 'absolute',
      top: '34%',
      left: 22,
      right: 4,
      height: 5,
      backgroundColor: 'rgba(244,63,94,0.42)',
    },
    sparkleStar: {
      position: 'absolute',
      color: '#fef08a',
      fontSize: 16,
      fontWeight: '900',
      textShadowColor: '#facc15',
      textShadowRadius: 6,
    },
    sparklePos1: { top: '16%', left: '16%' },
    sparklePos2: { top: '26%', right: '18%' },
    sparklePos3: { bottom: '28%', left: '72%' },
    sparklePos4: { top: '54%', left: '14%' },
    sunbeamOverlay: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: 'rgba(251,191,36,0.16)',
      borderTopWidth: 28,
      borderTopColor: 'rgba(254,240,138,0.22)',
    },
    lightLeakTop: {
      position: 'absolute',
      top: -12,
      right: -12,
      width: '58%',
      height: '44%',
      borderRadius: 90,
      backgroundColor: 'rgba(249,115,22,0.26)',
    },
    lightLeakSide: {
      position: 'absolute',
      bottom: 10,
      left: -14,
      width: '42%',
      height: '38%',
      borderRadius: 90,
      backgroundColor: 'rgba(236,72,153,0.18)',
    },
    halationOverlay: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      borderWidth: 10,
      borderColor: 'rgba(254,243,199,0.24)',
      backgroundColor: 'rgba(255,251,235,0.08)',
    },
    super8FrameOverlay: {
      position: 'absolute',
      top: 4,
      right: 4,
      bottom: 4,
      left: 4,
      borderRadius: 14,
      borderWidth: 8,
      borderColor: '#020617',
    },
    sepiaDustTint: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: 'rgba(180,83,9,0.18)',
    },
    dustSpeck: { position: 'absolute', color: 'rgba(254,243,199,0.55)', fontSize: 18, fontWeight: '900' },
    velocityBlurLeft: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      width: 14,
      backgroundColor: 'rgba(56,189,248,0.18)',
    },
    velocityBlurRight: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      right: 0,
      width: 14,
      backgroundColor: 'rgba(56,189,248,0.18)',
    },
    camShakeFrame: {
      position: 'absolute',
      top: 2,
      right: 2,
      bottom: 2,
      left: 2,
      borderWidth: 2,
      borderColor: 'rgba(244,63,94,0.45)',
    },
    crtScanOverlay: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      borderWidth: 2,
      borderColor: 'rgba(52,211,153,0.45)',
    },
    crtLineTop: { position: 'absolute', top: '33%', left: 0, right: 0, height: 1, backgroundColor: 'rgba(52,211,153,0.35)' },
    crtLineMid: { position: 'absolute', top: '66%', left: 0, right: 0, height: 1, backgroundColor: 'rgba(52,211,153,0.35)' },
    blurHaloOverlay: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      borderWidth: 22,
      borderColor: 'rgba(2,6,23,0.52)',
      borderRadius: 36,
    },
    cinemaBarTop: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: '12%',
      backgroundColor: '#020617',
    },
    cinemaBarBottom: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,
      height: '12%',
      backgroundColor: '#020617',
    },
    recCornerTL: {
      position: 'absolute',
      top: 10,
      left: 10,
      width: 14,
      height: 14,
      borderTopWidth: 2,
      borderLeftWidth: 2,
      borderColor: 'rgba(255,255,255,0.75)',
    },
    recCornerTR: {
      position: 'absolute',
      top: 10,
      right: 10,
      width: 14,
      height: 14,
      borderTopWidth: 2,
      borderRightWidth: 2,
      borderColor: 'rgba(255,255,255,0.75)',
    },
    recCornerBL: {
      position: 'absolute',
      bottom: 10,
      left: 10,
      width: 14,
      height: 14,
      borderBottomWidth: 2,
      borderLeftWidth: 2,
      borderColor: 'rgba(255,255,255,0.75)',
    },
    recCornerBR: {
      position: 'absolute',
      bottom: 10,
      right: 10,
      width: 14,
      height: 14,
      borderBottomWidth: 2,
      borderRightWidth: 2,
      borderColor: 'rgba(255,255,255,0.75)',
    },
    recHudPill: {
      position: 'absolute',
      top: 12,
      left: 28,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: 'rgba(2,6,23,0.65)',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 4,
    },
    recRedDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: '#ef4444',
    },
    recHudText: {
      color: '#f8fafc',
      fontSize: 9,
      fontWeight: '900',
      letterSpacing: 0.8,
    },
    cinemaGrainOverlay: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: 'rgba(214,211,209,0.08)',
      borderWidth: 16,
      borderColor: 'rgba(2,6,23,0.28)',
    },
    neonEdgeOverlay: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      borderWidth: 3,
      borderColor: '#ec4899',
      shadowColor: '#ec4899',
      shadowOpacity: 0.85,
      shadowRadius: 12,
    },
    stageVisualizerRow: {
      position: 'absolute',
      bottom: 14,
      left: 16,
      right: 16,
      height: 28,
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'center',
      gap: 4,
    },
    stageVisualizerBar: {
      width: 4,
      borderRadius: 2,
      opacity: 0.9,
    },
    effectCard: {
      width: 82,
      paddingVertical: 8,
      paddingHorizontal: 6,
      borderRadius: RADII.md,
      borderWidth: 1.2,
      borderColor: t.border,
      backgroundColor: t.surfaceSubtle,
      alignItems: 'center',
      gap: 3,
    },
    effectCardActive: {
      borderColor: t.primary,
      backgroundColor: t.primarySoft,
    },
    effectIconHalo: {
      width: 30,
      height: 30,
      borderRadius: 15,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    effectBadge: { fontSize: 15 },
    effectTitle: { color: t.textPrimary, fontSize: 10, fontWeight: '800', textAlign: 'center' },
    effectDesc: { color: t.textMuted, fontSize: 8.5, fontWeight: '600', textAlign: 'center' },
    lockedBtnOpacity: { opacity: 0.65 },
    lockOverlayPill: {
      position: 'absolute',
      top: 4,
      right: 4,
      backgroundColor: 'rgba(2, 6, 23, 0.86)',
      paddingHorizontal: 4,
      paddingVertical: 1.5,
      borderRadius: 4,
      borderWidth: 1,
      borderColor: '#38bdf8',
    },
    lockOverlayText: { color: '#38bdf8', fontSize: 7, fontWeight: '900' },
    textSpecimenCard: {
      width: 80,
      padding: 5,
      borderRadius: RADII.md,
      borderWidth: 1.2,
      borderColor: t.border,
      backgroundColor: t.surfaceSubtle,
      alignItems: 'center',
      gap: 4,
    },
    textSpecimenCardActive: {
      borderColor: t.primary,
      backgroundColor: t.primarySoft,
    },
    textSpecimenBox: {
      width: '100%',
      height: 34,
      borderWidth: 1.2,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
    },
    textSpecimenName: {
      color: t.textSecondary,
      fontSize: 9.5,
      fontWeight: '800',
    },
    maskCircleOverlay: {
      borderWidth: 28,
      borderColor: 'rgba(2,6,23,0.88)',
      borderRadius: 180,
    },
    maskRoundedBoxOverlay: {
      borderWidth: 18,
      borderColor: 'rgba(2,6,23,0.86)',
      borderRadius: 28,
    },
    maskSplitLrOverlay: {
      borderLeftWidth: 72,
      borderColor: 'rgba(2,6,23,0.88)',
    },
    maskSplitTbOverlay: {
      borderBottomWidth: 110,
      borderColor: 'rgba(2,6,23,0.88)',
    },
    selectedStickerBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: t.border,
      backgroundColor: t.surfaceSubtle,
    },
    selectedStickerLabel: {
      color: t.primary,
      fontSize: 10,
      fontWeight: '800',
      maxWidth: 92,
    },
    patternGrid: {
      borderWidth: 2,
      borderColor: 'rgba(255,255,255,0.16)',
      borderStyle: 'dashed',
    },
    patternDots: {
      backgroundColor: 'rgba(148,163,184,0.12)',
      borderWidth: 6,
      borderColor: 'rgba(255,255,255,0.10)',
      borderStyle: 'dotted',
    },
    patternStripes: {
      borderTopWidth: 22,
      borderBottomWidth: 22,
      borderColor: 'rgba(56,189,248,0.14)',
    },
    patternGlow: {
      borderWidth: 18,
      borderColor: 'rgba(250,204,21,0.16)',
    },
    maskOvalOverlay: {
      borderWidth: 28,
      borderColor: 'rgba(2,6,23,0.88)',
      borderRadius: 120,
    },
    maskDiamondOverlay: {
      borderWidth: 26,
      borderColor: 'rgba(2,6,23,0.86)',
      transform: [{ rotate: '45deg' }, { scale: 0.92 }],
      borderRadius: 16,
    },
    maskArchOverlay: {
      borderWidth: 22,
      borderColor: 'rgba(2,6,23,0.88)',
      borderTopLeftRadius: 180,
      borderTopRightRadius: 180,
      borderBottomLeftRadius: 8,
      borderBottomRightRadius: 8,
    },
    stickerSearchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.sm,
      paddingHorizontal: 10,
      minHeight: 34,
    },
    stickerSearchInput: {
      flex: 1,
      color: t.textPrimary,
      fontSize: 12,
      paddingVertical: 4,
    },
    swatchChip: {
      minWidth: 26,
      height: 24,
      borderRadius: 12,
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 6,
    },
    swatchChipActive: {
      borderWidth: 2.5,
      borderColor: t.primary,
    },
    stickerEmptyBox: {
      paddingVertical: 14,
      alignItems: 'center',
      gap: 8,
      borderRadius: RADII.sm,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    stickerEmptyText: { color: t.textMuted, fontSize: 11.5, fontWeight: '700' },
    visualSpeedCard: {
      width: 78,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1.3,
      borderColor: t.border,
      borderRadius: RADII.md,
      paddingVertical: 7,
      paddingHorizontal: 6,
      alignItems: 'center',
      gap: 3,
    },
    visualSpeedCardActive: { borderColor: t.primary, backgroundColor: t.primarySoft },
    visualSpeedMult: { color: t.textPrimary, fontSize: 12, fontWeight: '900' },
    visualSpeedSub: { color: t.textMuted, fontSize: 9, fontWeight: '700' },
    visualTransitionCard: {
      width: 76,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1.2,
      borderColor: t.border,
      borderRadius: RADII.md,
      paddingVertical: 7,
      paddingHorizontal: 6,
      alignItems: 'center',
      gap: 4,
    },
    visualTransitionCardActive: { borderColor: t.primary, backgroundColor: t.primarySoft },
    quickCalloutCard: {
      borderRadius: RADII.md,
      borderWidth: 1.2,
      borderColor: t.primary,
      backgroundColor: t.surfaceSubtle,
      paddingHorizontal: 11,
      paddingVertical: 7,
      alignItems: 'center',
      gap: 2,
    },
    quickCalloutMain: { color: t.textPrimary, fontSize: 11, fontWeight: '900' },
    quickCalloutSub: { color: t.primary, fontSize: 8.5, fontWeight: '800' },
    bgVisualCard: {
      width: 66,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1.2,
      borderColor: t.border,
      borderRadius: RADII.md,
      paddingVertical: 7,
      paddingHorizontal: 5,
      alignItems: 'center',
      gap: 4,
    },
    bgVisualPreview: {
      width: 44,
      height: 22,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1.2,
    },
    bgVisualAa: { fontSize: 10.5, fontWeight: '900' },
    captionPhoneBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1.2,
      borderColor: t.border,
      borderRadius: RADII.md,
      paddingHorizontal: 9,
      paddingVertical: 5,
    },
    hiddenAudioPlayer: { position: 'absolute', width: 1, height: 1, opacity: 0 },
    tourPillBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      height: 25,
      borderRadius: RADII.pill,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primary,
    },
    tourBtnText: { color: t.primary, fontSize: 11, fontWeight: '900' },
    videoTrackLabelRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 3,
      gap: 3,
    },
    videoTrackSpeakerBtn: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    videoTrackAddBtn: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stageWatermarkBadge: {
      position: 'absolute',
      right: 8,
      bottom: 10,
      zIndex: 32,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(2, 6, 23, 0.72)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.28)',
      borderRadius: RADII.pill,
      paddingLeft: 8,
      paddingRight: 4,
      paddingVertical: 3,
    },
    stageWatermarkText: { color: '#f8fafc', fontSize: 10, fontWeight: '900', letterSpacing: 0.4 },
    stageWatermarkCloseDot: {
      width: 15,
      height: 15,
      borderRadius: 8,
      backgroundColor: 'rgba(255,255,255,0.2)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    stageWatermarkCloseX: { color: '#ffffff', fontSize: 10, fontWeight: '900', lineHeight: 12 },
    overlayModalBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(2, 6, 23, 0.42)',
      justifyContent: 'center',
      padding: 20,
    },
    tourBackdropBottom: {
      justifyContent: 'flex-end',
      paddingBottom: 96,
    },
    tourBackdropTop: {
      justifyContent: 'flex-start',
      paddingTop: 96,
    },
    tourHighlightRing: {
      borderWidth: 2,
      borderColor: '#3B82F6',
      shadowColor: '#3B82F6',
      shadowOpacity: 0.75,
      shadowRadius: 10,
      elevation: 10,
    },
    overlayModalCard: {
      backgroundColor: t.surface,
      borderRadius: RADII.xl,
      borderWidth: 1,
      borderColor: t.border,
      padding: 16,
      gap: 14,
      ...CARD_ELEVATION,
    },
    overlayModalTitle: { color: t.textPrimary, fontSize: 15, fontWeight: '900' },
    bottomSheetBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(2, 6, 23, 0.55)',
      justifyContent: 'flex-end',
    },
    bottomSheetCard: {
      backgroundColor: t.surface,
      borderTopLeftRadius: RADII.xl,
      borderTopRightRadius: RADII.xl,
      borderTopWidth: 1,
      borderLeftWidth: 1,
      borderRightWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 18,
      paddingTop: 10,
      paddingBottom: 24,
      gap: 14,
      ...CARD_ELEVATION,
    },
    bottomSheetHandle: {
      alignSelf: 'center',
      width: 40,
      height: 4,
      borderRadius: 2,
      backgroundColor: t.border,
      marginBottom: 2,
    },
    pipSplitLabelPill: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingHorizontal: 8,
      paddingVertical: 2,
    },
    pipSplitLabelPillText: { color: t.primary, fontSize: 10.5, fontWeight: '800' },
    pipPipelineShell: {
      gap: 4,
    },
    pipPipelineRuler: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      paddingHorizontal: 2,
    },
    pipPipelineTickText: {
      color: t.textMuted,
      fontSize: 9.5,
      fontWeight: '700',
    },
    pipPipelineStrip: {
      position: 'relative',
      height: 54,
      borderRadius: RADII.md,
      overflow: 'visible',
      borderWidth: 1.5,
      borderColor: t.primary,
      backgroundColor: '#0f172a',
    },
    pipPipelineFramesRow: {
      flex: 1,
      flexDirection: 'row',
      borderRadius: RADII.md - 1,
      overflow: 'hidden',
    },
    pipPipelineFrameCell: {
      flex: 1,
      height: '100%',
      borderRightWidth: 0.5,
      borderRightColor: 'rgba(15, 23, 42, 0.5)',
    },
    pipPipelineFrameImg: {
      width: '100%',
      height: '100%',
    },
    pipPipelineFramePlaceholder: {
      flex: 1,
      backgroundColor: '#1e293b',
    },
    pipPipelineLeftTint: {
      position: 'absolute',
      top: 0,
      bottom: 0,
      left: 0,
      backgroundColor: 'rgba(6, 182, 212, 0.16)',
      borderTopLeftRadius: RADII.md - 1,
      borderBottomLeftRadius: RADII.md - 1,
    },
    pipPipelineNeedle: {
      position: 'absolute',
      top: -10,
      bottom: -4,
      width: 2,
      marginLeft: -1,
      alignItems: 'center',
    },
    pipPipelineNeedleBadge: {
      backgroundColor: t.primary,
      paddingHorizontal: 5,
      paddingVertical: 1,
      borderRadius: 4,
      marginBottom: 1,
    },
    pipPipelineNeedleBadgeText: {
      color: t.onPrimary,
      fontSize: 8.5,
      fontWeight: '900',
    },
    pipPipelineNeedleLine: {
      flex: 1,
      width: 2.5,
      backgroundColor: '#ffffff',
      borderRadius: 2,
    },
    pipSplitSnapRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    pipSplitFooter: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
    pipCropWindowBackdrop: {
      flex: 1,
      backgroundColor: '#05070b',
      paddingTop: 42,
      paddingBottom: 24,
      paddingHorizontal: 14,
      gap: 12,
    },
    pipCropWindowHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    pipCropStageBox: {
      flex: 1,
      borderRadius: RADII.lg,
      overflow: 'hidden',
      backgroundColor: '#0b1120',
      borderWidth: 1,
      borderColor: t.border,
      position: 'relative',
    },
    pipCropRatioBar: {
      paddingVertical: 6,
    },
    addClipOptionsRow: { flexDirection: 'row', gap: 10 },
    addClipOptionTile: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: t.border,
      paddingVertical: 16,
      gap: 8,
    },
    addClipOptionLabel: { color: t.textPrimary, fontSize: 13, fontWeight: '800' },
    adPreviewBox: {
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.lg,
      paddingVertical: 22,
      gap: 6,
    },
    adBadgeText: { color: t.primary, fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
    adTimerText: { color: t.textPrimary, fontSize: 28, fontWeight: '900' },
    adSubText: { color: t.textSecondary, fontSize: 12, fontWeight: '600' },
    adActionStack: { gap: 8 },
    watchAdBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: t.primary,
      borderRadius: RADII.pill,
      paddingVertical: 11,
    },
    watchAdBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '900' },
    upgradeOutlineBtn: {
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.border,
      paddingVertical: 10,
    },
    upgradeOutlineBtnText: { color: t.textSecondary, fontSize: 12, fontWeight: '800' },
    tourStepPill: { color: t.primary, fontSize: 11, fontWeight: '900' },
    tourBodyBox: { alignItems: 'center', gap: 10, paddingVertical: 6 },
    tourDemoStage: {
      width: '100%',
      height: 68,
      borderRadius: RADII.lg,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      paddingHorizontal: 16,
    },
    tourDemoTrack: {
      width: '100%',
      height: 26,
      borderRadius: 6,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 6,
      gap: 6,
    },
    tourDemoClipBar: {
      width: 68,
      height: 16,
      borderRadius: 4,
      backgroundColor: t.primary,
    },
    tourDemoClipBarStatic: {
      width: 56,
      height: 16,
      borderRadius: 4,
      backgroundColor: t.primary,
    },
    tourDemoClipNew: {
      width: 44,
      height: 16,
      borderRadius: 4,
      backgroundColor: t.accent,
    },
    tourDemoZoomBar: {
      width: 96,
      height: 18,
      borderRadius: 5,
      backgroundColor: t.primary,
    },
    tourDemoStageBox: {
      width: 54,
      height: 44,
      borderRadius: 8,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tourDemoWatermark: {
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: RADII.pill,
      backgroundColor: 'rgba(2,6,23,0.78)',
      borderWidth: 1,
      borderColor: t.primary,
    },
    tourDemoWmText: { color: '#ffffff', fontSize: 11, fontWeight: '900' },
    tourIconCircle: {
      width: 46,
      height: 46,
      borderRadius: 23,
      backgroundColor: t.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    tourTitle: { color: t.textPrimary, fontSize: 15, fontWeight: '900', textAlign: 'center' },
    tourDesc: { color: t.textSecondary, fontSize: 12, textAlign: 'center', lineHeight: 18 },
    tourFooterRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
    tourNavBtn: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 10,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.border,
    },
    tourNavBtnText: { color: t.textPrimary, fontSize: 12, fontWeight: '800' },
    tourPrimaryBtn: {
      flex: 1,
      alignItems: 'center',
      paddingVertical: 10,
      borderRadius: RADII.pill,
      backgroundColor: t.primary,
    },
    tourPrimaryBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '900' },
  });
