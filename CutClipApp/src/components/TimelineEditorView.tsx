import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Image,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import Video, { type VideoRef } from 'react-native-video';
import {
  ANIMATION_PRESETS,
  CAPTION_STYLES,
  COLOR_FILTERS,
  CROP_MODES,
  OVERLAY_BG_OPTIONS,
  OVERLAY_COLOR_SWATCHES,
  OVERLAY_FONT_OPTIONS,
  OVERLAY_SIZE_OPTIONS,
  SFX_OPTIONS,
  SONG_LIBRARY,
  STICKER_PACK,
  TRANSITION_OPTIONS,
  VOICE_EQ_PRESETS,
  type AnimCategory,
  type FilterCategory,
  type SongCategory,
  type StickerCategory,
  type StickerTab,
  type StudioStickerPreset,
} from '../data/presets';
import { getClipFrameUrl } from '../services/api';
import { CARD_ELEVATION, RADII, SPACING, type ThemePalette } from '../theme/tokens';
import type {
  AppMode,
  CompositionBlueprint,
  SfxEvent,
  StickerOverlay,
  TextOverlayItem,
  TimelineSegment,
} from '../types/cutclip';
import { StudioIcon, type StudioIconName } from './StudioIcon';

interface Props {
  theme: ThemePalette;
  appMode?: AppMode;
  apiBase?: string;
  projectId?: string;
  firstClipId?: string;
  blueprint: CompositionBlueprint;
  proxyVideoUrl: string;
  onUpdateBlueprint: (updated: CompositionBlueprint) => void;
  onNextSocial: () => void;
}

type EditorTool =
  | 'trim'
  | 'speed'
  | 'animate'
  | 'filter'
  | 'adjust'
  | 'transform'
  | 'text'
  | 'stickers'
  | 'audio';

type TextSubTab = 'add' | 'style' | 'captions';

const WAVEFORM_BARS = [9, 17, 12, 21, 15, 24, 13, 19, 25, 14, 18, 22, 11, 20, 16, 23, 13, 18, 12, 16];
const SPEED_OPTIONS = [0.25, 0.5, 1.0, 1.5, 2.0, 2.5, 3.0, 4.0, 5.0, 6.0, 8.0, 10.0, 12.0, 16.0, 20.0];

function DraggableTextOverlay({
  ov,
  stageWidth,
  stageHeight,
  selected,
  primaryColor,
  pillStyle,
  onSelect,
  onCommitPosition,
  onDelete,
}: {
  ov: TextOverlayItem;
  stageWidth: number;
  stageHeight: number;
  selected: boolean;
  primaryColor: string;
  pillStyle: StyleProp<ViewStyle>;
  onSelect: (ov: TextOverlayItem) => void;
  onCommitPosition: (overlayId: string, xPct: number, yPct: number) => void;
  onDelete?: (overlayId: string) => void;
}): React.JSX.Element {
  const [pillWidth, setPillWidth] = useState(0);
  const dragXY = useRef(new Animated.ValueXY()).current;
  const latestRef = useRef({ ov, stageWidth, stageHeight, onSelect, onCommitPosition });
  latestRef.current = { ov, stageWidth, stageHeight, onSelect, onCommitPosition };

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
      },
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
        dragXY.setValue({ x: 0, y: 0 });
        if (Math.abs(g.dx) < 5 && Math.abs(g.dy) < 5) {
          cur.onSelect(cur.ov);
          return;
        }
        const sw = Math.max(120, cur.stageWidth);
        const sh = Math.max(160, cur.stageHeight);
        const nextX = Number(Math.max(12, Math.min(88, cur.ov.x_pct + (g.dx / sw) * 100)).toFixed(1));
        const nextY = Number(Math.max(6, Math.min(84, cur.ov.y_pct + (g.dy / sh) * 100)).toFixed(1));
        cur.onCommitPosition(cur.ov.overlay_id, nextX, nextY);
      },
      onPanResponderTerminate: () => {
        dragXY.setValue({ x: 0, y: 0 });
      },
    }),
  ).current;

  const bgStyle = ov.bg_style || ov.style || 'pill_dark';
  const fontStyle = ov.font_style || 'bold_sans';
  const bgColor =
    bgStyle === 'none'
      ? 'transparent'
      : bgStyle === 'glass'
        ? 'rgba(255,255,255,0.18)'
        : bgStyle === 'solid_neon'
          ? ov.color_hex
          : 'rgba(2,6,23,0.82)';
  const txtColor = bgStyle === 'solid_neon' ? '#020617' : ov.color_hex;
  const computedLeft =
    pillWidth > 0 && stageWidth > 0
      ? Math.max(10, Math.min(stageWidth - pillWidth - 10, (stageWidth * ov.x_pct) / 100 - pillWidth / 2))
      : undefined;

  return (
    <Animated.View
      testID={`stage-ovl-${ov.overlay_id}`}
      {...panResponder.panHandlers}
      onLayout={e => setPillWidth(e.nativeEvent.layout.width)}
      style={[
        pillStyle,
        {
          top: `${ov.y_pct}%`,
          ...(computedLeft !== undefined ? { left: computedLeft, alignSelf: 'auto' as const } : { alignSelf: 'center' as const }),
          backgroundColor: bgColor,
          borderColor: selected ? primaryColor : bgStyle === 'none' ? 'transparent' : ov.color_hex,
          borderWidth: selected ? 1.8 : 1,
          transform: [{ translateX: dragXY.x }, { translateY: dragXY.y }],
        },
      ]}
    >
      <Text
        style={{
          color: txtColor,
          fontSize: ov.font_size ?? 15,
          fontWeight: fontStyle === 'serif_classic' ? '700' : '900',
          fontStyle: fontStyle === 'handwritten' ? 'italic' : 'normal',
          fontFamily:
            fontStyle === 'mono_code'
              ? 'monospace'
              : fontStyle === 'serif_classic'
                ? 'serif'
                : undefined,
        }}
      >
        {ov.text}
      </Text>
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

function InteractiveCropFrame({
  focalX,
  focalY,
  zoomScale,
  stageWidth,
  stageHeight,
  cropLabel,
  primaryColor,
  styles,
  onCommitFocal,
  onCommitZoom,
}: {
  focalX: number;
  focalY: number;
  zoomScale: number;
  stageWidth: number;
  stageHeight: number;
  cropLabel: string;
  primaryColor: string;
  styles: ReturnType<typeof createStyles>;
  onCommitFocal: (x: number, y: number) => void;
  onCommitZoom: (scale: number) => void;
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
  });
  latestRef.current = {
    focalX,
    focalY,
    zoomScale,
    stageWidth,
    stageHeight,
    onCommitFocal,
    onCommitZoom,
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
  const boxRatio = Math.max(0.28, Math.min(0.96, 1 / z));
  const boxW = Math.round(sw * boxRatio);
  const boxH = Math.round(sh * boxRatio);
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
          {cropLabel} · {z.toFixed(2).replace(/\.00$/, '')}x
        </Text>
      </View>
    </View>
  );
}

function DraggableResizableSpanBar({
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
}: {
  startSec: number;
  endSec: number;
  totalDuration: number;
  trackWidth: number;
  minSpanSec?: number;
  active: boolean;
  variant: 'text' | 'sticker' | 'music';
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
}): React.JSX.Element {
  const [previewRange, setPreviewRange] = useState<{ start: number; end: number } | null>(null);
  const [previewDy, setPreviewDy] = useState(0);
  const latestRef = useRef({
    startSec,
    endSec,
    totalDuration,
    trackWidth,
    minSpanSec,
    onSelect,
    onCommitTiming,
    onVerticalDragCommit,
  });
  latestRef.current = {
    startSec,
    endSec,
    totalDuration,
    trackWidth,
    minSpanSec,
    onSelect,
    onCommitTiming,
    onVerticalDragCommit,
  };

  const calcSecPerPx = (cur: typeof latestRef.current) =>
    Math.max(0.5, cur.totalDuration) / Math.max(120, cur.trackWidth);

  const movePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 2 || Math.abs(g.dy) > 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        const cur = latestRef.current;
        if (cur.onVerticalDragCommit && Math.abs(g.dy) > Math.abs(g.dx) && Math.abs(g.dy) > 6) {
          setPreviewRange(null);
          setPreviewDy(Math.max(-28, Math.min(28, g.dy)));
          return;
        }
        setPreviewDy(0);
        const span = Math.max(cur.minSpanSec, cur.endSec - cur.startSec);
        const maxStart = Math.max(0, cur.totalDuration - span);
        const deltaSec = g.dx * calcSecPerPx(cur);
        const nextStart = Number(Math.max(0, Math.min(maxStart, cur.startSec + deltaSec)).toFixed(2));
        setPreviewRange({ start: nextStart, end: Number((nextStart + span).toFixed(2)) });
      },
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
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
        const span = Math.max(cur.minSpanSec, cur.endSec - cur.startSec);
        const maxStart = Math.max(0, cur.totalDuration - span);
        const deltaSec = g.dx * calcSecPerPx(cur);
        const nextStart = Number(Math.max(0, Math.min(maxStart, cur.startSec + deltaSec)).toFixed(2));
        const nextEnd = Number((nextStart + span).toFixed(2));
        cur.onCommitTiming(nextStart, nextEnd);
      },
      onPanResponderTerminate: () => {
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
      onPanResponderMove: (_, g) => {
        const cur = latestRef.current;
        const deltaSec = g.dx * calcSecPerPx(cur);
        const maxStart = Math.max(0, cur.endSec - cur.minSpanSec);
        const nextStart = Number(Math.max(0, Math.min(maxStart, cur.startSec + deltaSec)).toFixed(2));
        setPreviewRange({ start: nextStart, end: cur.endSec });
      },
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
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
      onPanResponderTerminate: () => setPreviewRange(null),
    }),
  ).current;

  const rightPan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => {
        const cur = latestRef.current;
        const deltaSec = g.dx * calcSecPerPx(cur);
        const minEnd = Math.min(cur.totalDuration, cur.startSec + cur.minSpanSec);
        const nextEnd = Number(Math.max(minEnd, Math.min(cur.totalDuration, cur.endSec + deltaSec)).toFixed(2));
        setPreviewRange({ start: cur.startSec, end: nextEnd });
      },
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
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
      onPanResponderTerminate: () => setPreviewRange(null),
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
      : variant === 'sticker'
        ? accentColor || theme.primary
        : theme.primary;
  const bgCol =
    variant === 'music'
      ? theme.accentSoft
      : variant === 'sticker'
        ? theme.surfaceSubtle
        : active
          ? theme.primary
          : theme.primarySoft;
  const handleBg = active || previewRange !== null ? borderCol : theme.surfaceElevated;
  const textCol = variant === 'text' && active ? theme.onPrimary : theme.textPrimary;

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
}

function DraggableResizableVideoClip({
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

  const movePan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderMove: (_, g) => setLiveState({ mode: 'move', deltaPx: g.dx }),
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
        setLiveState(null);
        if (Math.abs(g.dx) < 5) {
          cur.onSelect();
          return;
        }
        if (cur.canReorder) {
          const deltaIdx = Math.round(g.dx / Math.max(56, cur.baseWidthPx * 0.65));
          if (deltaIdx !== 0) {
            cur.onReorder(cur.seg.segment_id, deltaIdx);
          }
        } else {
          const deltaSource = toSourceDelta(g.dx, cur);
          cur.onSlipSource(cur.seg.segment_id, deltaSource, cur.maxSourceDur);
        }
      },
      onPanResponderTerminate: () => setLiveState(null),
    }),
  ).current;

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

      <View
        {...movePan.panHandlers}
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
            {seg.is_hook ? 'HOOK' : `C${clipIndex + 1}`}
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
      </View>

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
}

export function TimelineEditorView({
  theme,
  appMode = 'pro',
  apiBase = '',
  projectId = '',
  firstClipId = '',
  blueprint,
  proxyVideoUrl,
  onUpdateBlueprint,
  onNextSocial,
}: Props): React.JSX.Element {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const videoRef = useRef<VideoRef>(null);

  const [paused, setPaused] = useState(!proxyVideoUrl);
  const [tapFeedback, setTapFeedback] = useState<'play' | 'pause' | null>(null);
  const tapTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [previewMuted, setPreviewMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [cropSliderWidth, setCropSliderWidth] = useState(200);
  const [stageSize, setStageSize] = useState({ width: 200, height: 300 });
  const [timelineViewportWidth, setTimelineViewportWidth] = useState(280);
  const [timelineZoom, setTimelineZoom] = useState<1 | 2>(1);
  const [comparingOriginal, setComparingOriginal] = useState(false);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [selectedSegId, setSelectedSegId] = useState<string>(
    blueprint.timeline_segments[0]?.segment_id ?? '',
  );

  // Active editing tool dock drawer state
  const [activeTool, setActiveTool] = useState<EditorTool | null>(null);
  const [textSubTab, setTextSubTab] = useState<TextSubTab>('add');

  const [copiedSegment, setCopiedSegment] = useState<TimelineSegment | null>(null);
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
  const [gifSubCat, setGifSubCat] = useState<'All' | 'Motion Loops' | 'Reactions' | 'CTAs' | 'Creator HUD'>('All');
  const [stickerPosY, setStickerPosY] = useState<number>(22);
  const [stickerScale, setStickerScale] = useState<number>(1.0);
  const [stickerDuration, setStickerDuration] = useState<number>(3.5);
  const [animCat, setAnimCat] = useState<'All' | AnimCategory>('All');
  const [animDurationMs, setAnimDurationMs] = useState<number>(500);
  const [filterCat, setFilterCat] = useState<'All' | FilterCategory>('All');
  const [filterIntensity, setFilterIntensity] = useState<number>(1.0);
  const [songCat, setSongCat] = useState<SongCategory>('All');

  // Looping GIF motion driver for Animated GIF stickers (skipped in Jest to avoid timer handle leaks)
  const gifLoopVal = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    if (proc?.env?.JEST_WORKER_ID) return;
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
  }, [gifLoopVal]);

  // Live Animated entrance values applied directly to real Video view
  const animOpacity = useRef(new Animated.Value(1)).current;
  const animScale = useRef(new Animated.Value(1)).current;
  const animTranslateX = useRef(new Animated.Value(0)).current;
  const animTranslateY = useRef(new Animated.Value(0)).current;
  const animRotateDeg = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (proxyVideoUrl) {
      setPaused(false);
    }
  }, [proxyVideoUrl]);

  useEffect(() => {
    return () => {
      if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    };
  }, []);

  function handleVideoStageTap() {
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    const nextPaused = !paused;
    if (!nextPaused && currentTime >= computedTotalDuration - 0.15) {
      seekTo(0);
    }
    setPaused(nextPaused);
    setTapFeedback(nextPaused ? 'play' : 'pause');
    if (tapTimerRef.current) clearTimeout(tapTimerRef.current);
    if (!proc?.env?.JEST_WORKER_ID && !nextPaused) {
      tapTimerRef.current = setTimeout(() => setTapFeedback(null), 550);
    }
  }

  const selectedSegment: TimelineSegment | undefined =
    blueprint.timeline_segments.find(s => s.segment_id === selectedSegId) ??
    blueprint.timeline_segments[0];

  const activePlaybackSeg: TimelineSegment | undefined =
    blueprint.timeline_segments.find(
      s => !s.excluded_by_user && currentTime >= s.timeline_start_sec && currentTime <= s.timeline_end_sec,
    ) ?? selectedSegment;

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
    } else if (animType === 'fade_out') {
      animOpacity.setValue(1);
      Animated.sequence([
        Animated.timing(animOpacity, { toValue: 0.12, duration: d, useNativeDriver: true }),
        Animated.timing(animOpacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      ]).start();
    } else if (animType === 'shrink_out' || animType === 'zoom_out_exit') {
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
    } else if (animType === 'zoom_pop' || animType === 'halo_zoom' || animType === 'curtain_wipe') {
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
    } else if (animType === 'glitch_in' || animType === 'shake_hit' || animType === 'rgb_jitter') {
      const amp = animType === 'shake_hit' ? 16 : 11;
      Animated.sequence([
        Animated.timing(animTranslateX, { toValue: amp, duration: 55, useNativeDriver: true }),
        Animated.timing(animTranslateX, { toValue: -amp, duration: 55, useNativeDriver: true }),
        Animated.timing(animTranslateX, { toValue: amp * 0.6, duration: 55, useNativeDriver: true }),
        Animated.timing(animTranslateX, { toValue: 0, duration: 55, useNativeDriver: true }),
      ]).start();
    } else if (animType === 'spin_pop' || animType === 'swing_drop' || animType === 'flip_3d' || animType === 'pendulum' || animType === 'horizon_tilt' || animType === 'barrel_roll') {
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

  const lastAnimSegRef = useRef<string>('');
  useEffect(() => {
    const segKey = `${activePlaybackSeg?.segment_id ?? ''}_${activePlaybackSeg?.animation_in ?? 'none'}`;
    if (activePlaybackSeg?.animation_in && activePlaybackSeg.animation_in !== 'none' && lastAnimSegRef.current !== segKey) {
      lastAnimSegRef.current = segKey;
      triggerLiveAnimation(activePlaybackSeg.animation_in);
    }
  }, [activePlaybackSeg?.segment_id, activePlaybackSeg?.animation_in]);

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

  const activeFilter =
    COLOR_FILTERS.find(f => f.id === blueprint.profile.color_lut) ?? COLOR_FILTERS[0];

  const activeWords = blueprint.captions.words.filter(w => !w.deleted);
  const currentChunk = activeWords
    .filter(w => currentTime >= w.start_sec - 0.15 && currentTime <= w.end_sec + 0.65)
    .slice(0, 3);
  const previewWords =
    currentChunk.length > 0 ? currentChunk : activeWords.slice(0, 3);

  const stickers = blueprint.stickers ?? [];
  const overlays = blueprint.overlays ?? [];
  const sfxEvents = blueprint.sfx_events ?? [];

  const visibleStickers = stickers.filter(
    st => currentTime >= st.start_sec - 0.1 && currentTime <= st.end_sec + 0.1,
  );
  const visibleOverlays = overlays.filter(
    ov => currentTime >= ov.start_sec - 0.1 && currentTime <= ov.end_sec + 0.1,
  );

  function thumbUrl(sec: number, clipIdOverride?: string): string {
    const cid = clipIdOverride || firstClipId;
    if (!apiBase || !projectId || !cid) return '';
    return getClipFrameUrl(apiBase, projectId, cid, sec);
  }

  function toggleTool(tool: EditorTool) {
    setActiveTool(prev => (prev === tool ? null : tool));
  }

  function commitBlueprint(next: CompositionBlueprint) {
    setUndoStack(prev => [...prev.slice(-14), blueprint]);
    setRedoStack([]);
    onUpdateBlueprint(next);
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
    setCurrentTime(clamped);
    videoRef.current?.seek(clamped);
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
    const mapped = blueprint.timeline_segments.map(s =>
      s.segment_id === segId ? { ...s, ...patch } : s,
    );
    commitBlueprint({
      ...blueprint,
      timeline_segments: recomputeTimelinePositions(mapped),
    });
  }

  function trimSegmentEdge(segId: string, edge: 'start' | 'end', deltaSec: number) {
    const seg = blueprint.timeline_segments.find(s => s.segment_id === segId);
    if (!seg) return;
    const maxSourceEnd = Math.max(blueprint.analysis_metadata.source_duration_sec ?? 60, seg.source_end_sec + 10);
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

  function trimSelectedSegment(edge: 'start' | 'end', deltaSec: number) {
    if (!selectedSegment) return;
    trimSegmentEdge(selectedSegment.segment_id, edge, deltaSec);
  }

  function reorderSegmentByDelta(segId: string, deltaIdx: number) {
    const idx = blueprint.timeline_segments.findIndex(s => s.segment_id === segId);
    if (idx < 0) return;
    const targetIdx = Math.max(0, Math.min(blueprint.timeline_segments.length - 1, idx + deltaIdx));
    if (targetIdx === idx) return;
    const list = [...blueprint.timeline_segments];
    const [moved] = list.splice(idx, 1);
    list.splice(targetIdx, 0, moved);
    commitBlueprint({
      ...blueprint,
      timeline_segments: recomputeTimelinePositions(list),
    });
    setSelectedSegId(segId);
  }

  function slipSegmentWindow(segId: string, deltaSec: number, maxDur: number) {
    const seg = blueprint.timeline_segments.find(s => s.segment_id === segId);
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
    setSelectedSegId(secondHalf.segment_id);
  }

  function copySelectedSegment() {
    if (!selectedSegment) return;
    setCopiedSegment({ ...selectedSegment });
  }

  function pasteCopiedSegment() {
    const source = copiedSegment ?? selectedSegment;
    if (!source) return;
    const pasted: TimelineSegment = {
      ...source,
      segment_id: `seg_paste_${Date.now().toString().slice(-4)}`,
      is_hook: false,
    };
    const insertIdx = blueprint.timeline_segments.findIndex(s => s.segment_id === selectedSegId);
    const list = [...blueprint.timeline_segments];
    list.splice(insertIdx >= 0 ? insertIdx + 1 : list.length, 0, pasted);
    commitBlueprint({
      ...blueprint,
      timeline_segments: recomputeTimelinePositions(list),
    });
    setSelectedSegId(pasted.segment_id);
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
  }

  function handleAddSticker(item: StudioStickerPreset) {
    const start = Number(Math.max(0, currentTime).toFixed(2));
    const end = Number(Math.min(computedTotalDuration, start + stickerDuration).toFixed(2));
    const nextSticker: StickerOverlay = {
      sticker_id: `stk_${Date.now().toString().slice(-4)}`,
      emoji: item.emoji,
      label: item.badgeText,
      variant: item.variant,
      bg_hex: item.bgHex,
      accent_hex: item.accentHex,
      start_sec: start,
      end_sec: Math.max(start + 0.8, end),
      x_pct: 50,
      y_pct: stickerPosY,
      scale: stickerScale,
      animation: item.loopMotion || 'pop',
    };
    commitBlueprint({
      ...blueprint,
      stickers: [...stickers, nextSticker],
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

  function handleRemoveSticker(id: string) {
    commitBlueprint({
      ...blueprint,
      stickers: stickers.filter(s => s.sticker_id !== id),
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
  const cropMode = activePlaybackSeg?.crop_mode ?? 'fill';
  const stageAspect =
    cropMode === '1:1'
      ? 1
      : cropMode === '16:9'
        ? 16 / 9
        : cropMode === '4:5'
          ? 4 / 5
          : cropMode === '4:3'
            ? 4 / 3
            : cropMode === '2.35:1'
              ? 2.35
              : aspect === '16:9'
                ? 16 / 9
                : aspect === '4:5'
                  ? 4 / 5
                  : 9 / 16;

  const segRot = activePlaybackSeg?.rotation_deg ?? 0;
  const segFlipX = activePlaybackSeg?.flip_h ? -1 : 1;
  const segFlipY = activePlaybackSeg?.flip_v ? -1 : 1;
  const segZoom = activePlaybackSeg?.zoom_keyframes?.[0]?.scale ?? 1.0;
  const cropPanX = ((activePlaybackSeg?.crop_focal_point?.x ?? 0.5) - 0.5) * -90 * (segZoom - 1);
  const cropPanY = ((activePlaybackSeg?.crop_focal_point?.y ?? 0.35) - 0.5) * -90 * (segZoom - 1);
  const animRotInterp = animRotateDeg.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-22deg', '0deg', '22deg'],
  });

  const activeSongTitle =
    blueprint.audio_mix.bg_music.track_title || blueprint.audio_mix.bg_music.genre || 'Midnight Coffee';
  const activePlaybackSpeed = activePlaybackSeg?.speed ?? 1.0;
  const brightnessVal = blueprint.profile.brightness ?? 0;
  const contrastVal = blueprint.profile.contrast ?? 1.0;
  const saturationVal = blueprint.profile.saturation ?? 1.0;
  const warmthVal = blueprint.profile.warmth ?? 0;
  const vignetteVal = blueprint.profile.vignette ?? 0;
  const songVol = blueprint.audio_mix.bg_music.base_volume ?? 0.32;
  const voiceVol = blueprint.audio_mix.vocal_chain.volume ?? 1.0;
  const rawMusicStart = blueprint.audio_mix.bg_music.start_sec ?? 0;
  const rawMusicEnd = blueprint.audio_mix.bg_music.end_sec ?? computedTotalDuration;
  const musicStartSec = Number(Math.max(0, Math.min(computedTotalDuration - 0.5, rawMusicStart)).toFixed(2));
  const musicEndSec = Number(Math.max(musicStartSec + 0.5, Math.min(computedTotalDuration, rawMusicEnd)).toFixed(2));
  const maxSourceDuration = Math.max(
    blueprint.analysis_metadata.source_duration_sec ?? 0,
    ...blueprint.timeline_segments.map(s => s.source_end_sec),
    15,
  );
  const parallelContentWidth = Math.max(180, timelineViewportWidth * timelineZoom);
  const playheadX = Math.max(
    0,
    Math.min(parallelContentWidth - 2, (currentTime / Math.max(0.5, computedTotalDuration)) * parallelContentWidth),
  );
  const rulerTicks = useMemo(
    () => [0, 0.25, 0.5, 0.75, 1].map(f => Number((computedTotalDuration * f).toFixed(1))),
    [computedTotalDuration],
  );
  const isAiPromptProject = blueprint.analysis_metadata.whisper_backend === 'ai-prompt-storyboard';

  // Proportional filmstrip thumbnails per active video segment
  const activeVideoSegments = useMemo(
    () => blueprint.timeline_segments.filter(s => !s.excluded_by_user),
    [blueprint.timeline_segments],
  );
  const segmentThumbMap = useMemo(() => {
    const map: Record<string, string[]> = {};
    blueprint.timeline_segments.forEach(seg => {
      const srcDur = Math.max(0.5, seg.source_end_sec - seg.source_start_sec);
      const count = Math.min(5, Math.max(2, Math.ceil(srcDur / 2.6)));
      const uris: string[] = [];
      for (let i = 0; i < count; i++) {
        const sampleT = Number((seg.source_start_sec + (srcDur * (i + 0.5)) / count).toFixed(2));
        uris.push(thumbUrl(sampleT, seg.clip_id));
      }
      map[seg.segment_id] = uris;
    });
    return map;
  }, [blueprint.timeline_segments, apiBase, projectId, firstClipId]);

  const sampleThumbUrl = thumbUrl(Math.max(0.4, (selectedSegment?.source_start_sec ?? 0) + 0.5), selectedSegment?.clip_id);

  return (
    <View style={styles.container}>
      {/* BIG HERO VIDEO REVIEW STAGE */}
      <View style={[styles.stageCard, activeTool === null && appMode !== 'ai' && styles.flexOne]}>
        <View style={styles.stageHeader}>
          <View style={styles.stageBadgeRow}>
            <Text numberOfLines={1} style={styles.stageBadge}>
              {aspect}
            </Text>
            {isAiPromptProject && (
              <View style={styles.aiLiveBadge}>
                <Text style={styles.aiLiveText}>3D</Text>
              </View>
            )}
            <View style={[styles.lutMiniBadge, { borderColor: activeFilter.swatch }]}>
              <Text numberOfLines={1} style={styles.lutMiniText}>{activeFilter.label}</Text>
            </View>
            <Text style={styles.timecode}>
              {currentTime.toFixed(1)}s/{computedTotalDuration.toFixed(1)}s
            </Text>
            <Pressable onPress={() => setActiveTool('speed')} style={styles.speedPillMini}>
              <Text style={styles.speedPillMiniText}>
                {activePlaybackSpeed.toFixed(2).replace(/\.00$/, '')}x
              </Text>
            </Pressable>
          </View>

          <View style={styles.stageActions}>
            <Pressable
              testID="compare-original-btn"
              accessibilityRole="button"
              accessibilityLabel="Hold or tap to compare original"
              onPress={() => setComparingOriginal(v => !v)}
              onPressIn={() => setComparingOriginal(true)}
              onPressOut={() => setComparingOriginal(false)}
              style={[styles.comparePillBtn, comparingOriginal && styles.comparePillActive]}
            >
              <Text style={[styles.comparePillText, comparingOriginal && styles.comparePillTextActive]}>
                {comparingOriginal ? 'RAW' : 'Before'}
              </Text>
            </Pressable>
            <Pressable
              onPress={handleUndo}
              disabled={undoStack.length === 0}
              style={[styles.miniIconBtn, undoStack.length === 0 && styles.disabledBtn]}
            >
              <StudioIcon name="undo" size={14} color={theme.textPrimary} />
            </Pressable>
            <Pressable
              onPress={handleRedo}
              disabled={redoStack.length === 0}
              style={[styles.miniIconBtn, redoStack.length === 0 && styles.disabledBtn]}
            >
              <StudioIcon name="redo" size={14} color={theme.textPrimary} />
            </Pressable>
            <Pressable onPress={() => setPreviewMuted(m => !m)} style={styles.miniIconBtn}>
              <StudioIcon
                name={previewMuted ? 'mute' : 'sound'}
                size={14}
                color={previewMuted ? theme.dangerText : theme.primary}
              />
            </Pressable>
            <Pressable
              onPress={() => setShowSafeZone(v => !v)}
              style={[styles.miniIconBtn, showSafeZone && styles.safeToggleActive]}
            >
              <StudioIcon
                name="shield"
                size={14}
                color={showSafeZone ? '#f43f5e' : theme.textMuted}
              />
            </Pressable>
            <Pressable
              testID="editor-next-export-btn"
              onPress={onNextSocial}
              style={styles.stageExportPill}
            >
              <Text style={styles.stageExportText}>Export →</Text>
            </Pressable>
          </View>
        </View>

        <View style={[styles.stageViewportWrap, activeTool === null && appMode !== 'ai' && styles.flexOne]}>
          <View
            onLayout={e => {
              const { width, height } = e.nativeEvent.layout;
              if (width > 20 && height > 20) {
                setStageSize({ width, height });
              }
            }}
            style={[
              styles.videoFrame,
              activeTool === null && appMode !== 'ai' ? styles.videoFrameAutoFill : styles.videoFrameCompact,
              { aspectRatio: stageAspect },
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
                        { rotate: `${segRot}deg` },
                        { rotateZ: animRotInterp },
                        { scaleX: segFlipX * segZoom },
                        { scaleY: segFlipY * segZoom },
                        { scale: animScale },
                      ],
                },
              ]}
            >
              {proxyVideoUrl ? (
                <Video
                  ref={videoRef}
                  pointerEvents="none"
                  source={{ uri: proxyVideoUrl }}
                  style={StyleSheet.absoluteFill}
                  resizeMode={!comparingOriginal && cropMode === 'fit' ? 'contain' : 'cover'}
                  paused={paused}
                  muted={previewMuted || blueprint.audio_mix.vocal_chain.mute}
                  rate={comparingOriginal ? 1.0 : Math.min(16, Math.max(0.25, activePlaybackSpeed))}
                  repeat
                  onProgress={e => setCurrentTime(e.currentTime)}
                />
              ) : null}
            </Animated.View>

            {/* Full-Frame YouTube-Style Tap Catcher Over Video (Above Video, Below Interactive Crop/Text) */}
            <Pressable
              testID="video-stage-pressable"
              accessibilityLabel={paused ? 'Tap video to play' : 'Tap video to pause'}
              onPress={handleVideoStageTap}
              style={styles.videoTapCatcher}
            />

            {/* Live LUT Color Tint & Exposure Overlay (scaled by filterIntensity) */}
            {!comparingOriginal && activeFilter.tint !== 'transparent' && (
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  { backgroundColor: activeFilter.tint, opacity: filterIntensity },
                ]}
              />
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

            {/* Interactive Visual Crop Frame Directly Manageable in Video View */}
            {!comparingOriginal && activeTool === 'transform' && selectedSegment && (
              <InteractiveCropFrame
                focalX={selectedSegment.crop_focal_point.x}
                focalY={selectedSegment.crop_focal_point.y}
                zoomScale={segZoom}
                stageWidth={stageSize.width}
                stageHeight={stageSize.height}
                cropLabel={(selectedSegment.crop_mode ?? 'fill').toUpperCase()}
                primaryColor={theme.primary}
                styles={styles}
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
            )}

            {/* Safe-Zone Guides */}
            {showSafeZone && (
              <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                <View style={styles.safeTop} />
                <View style={styles.safeBottom} />
                <View style={styles.safeRight} />
              </View>
            )}

            {/* Live Stylized Badge Stickers, GIFs & Emojis */}
            {!comparingOriginal && visibleStickers.map(st => {
              if (st.variant === 'emoji') {
                return (
                  <View
                    key={st.sticker_id}
                    pointerEvents="none"
                    style={[
                      styles.emojiStageWrap,
                      { top: `${st.y_pct}%`, transform: [{ scale: st.scale }] },
                    ]}
                  >
                    <Text style={styles.emojiStageText}>{st.emoji || st.label}</Text>
                  </View>
                );
              }
              if (st.variant === 'gif') {
                const gifPulseScale = gifLoopVal.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1 * st.scale, 1.14 * st.scale],
                });
                const gifFloatY = gifLoopVal.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, st.animation === 'float' || st.animation === 'bounce' ? -6 : 0],
                });
                const bg = st.bg_hex || '#141720';
                const accent = st.accent_hex || '#60a5fa';
                return (
                  <Animated.View
                    key={st.sticker_id}
                    pointerEvents="none"
                    style={[
                      styles.gifStageCard,
                      {
                        top: `${st.y_pct}%`,
                        backgroundColor: bg,
                        borderColor: accent,
                        transform: [{ scale: gifPulseScale }, { translateY: gifFloatY }],
                      },
                    ]}
                  >
                    <Text style={styles.gifStageEmoji}>{st.emoji}</Text>
                    <Text style={[styles.gifStageText, { color: accent }]}>{st.label}</Text>
                  </Animated.View>
                );
              }
              const bg = st.bg_hex || '#0f172a';
              const accent = st.accent_hex || '#38bdf8';
              const isComic = st.variant === 'comic';
              const isNeon = st.variant === 'neon';
              return (
                <View
                  key={st.sticker_id}
                  pointerEvents="none"
                  style={[
                    styles.stickerStageBadge,
                    {
                      top: `${st.y_pct}%`,
                      backgroundColor: bg,
                      borderColor: accent,
                      borderRadius: isComic ? 6 : 999,
                      borderWidth: isNeon || isComic ? 2 : 1.5,
                      transform: [
                        { scale: st.scale },
                        ...(isComic ? [{ rotate: '-4deg' }] : []),
                      ],
                    },
                  ]}
                >
                  <Text style={[styles.stickerStageText, { color: accent }]}>
                    {st.label}
                  </Text>
                </View>
              );
            })}

            {/* Draggable Live Custom Overlays (2D Drag on Stage + Persisted x_pct / y_pct) */}
            {visibleOverlays.map(ov => (
              <DraggableTextOverlay
                key={ov.overlay_id}
                ov={ov}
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
                onDelete={handleRemoveOverlay}
              />
            ))}

            {/* Kinetic Word-by-Word Karaoke Captions */}
            {!comparingOriginal && previewWords.length > 0 && (
              <View
                pointerEvents="none"
                style={[
                  styles.captionOverlay,
                  { bottom: `${Math.max(15, 100 - blueprint.captions.position_y_pct)}%` },
                  blueprint.captions.template_id === 'high_contrast_fb' && styles.captionBoxed,
                  blueprint.captions.template_id === 'neon_glow' && styles.captionNeon,
                ]}
              >
                <Text style={styles.captionOverlayText}>
                  {previewWords.map((w, wIdx) => {
                    const isSpeaking = currentTime >= w.start_sec - 0.12 && currentTime <= w.end_sec + 0.12;
                    return (
                      <Text
                        key={w.word_id}
                        style={[
                          styles.captionWordBase,
                          isSpeaking && styles.captionWordActive,
                          w.emphasis && styles.captionWordEmph,
                        ]}
                      >
                        {w.emphasis ? w.text.toUpperCase() : w.text}
                        {wIdx < previewWords.length - 1 ? ' ' : ''}
                      </Text>
                    );
                  })}
                </Text>
              </View>
            )}

            {(paused || tapFeedback !== null) && (
              <View pointerEvents="none" style={styles.playOverlayPill}>
                <StudioIcon name={paused ? 'play' : 'pause'} size={18} color="#ffffff" />
              </View>
            )}
          </View>
        </View>
      </View>

      {/* ZONE 4: INSHOT-STANDARD SYNCHRONIZED PARALLEL MULTI-STREAM TIMELINE (VIDEO | TEXT | MUSIC) */}
      <View testID="parallel-timeline-studio" style={styles.timelineWindow}>
        <View style={styles.parallelTimelineGrid}>
          {/* Fixed Left Stream Labels Column */}
          <View style={styles.parallelLabelCol}>
            <Pressable
              testID="timeline-zoom-toggle"
              onPress={() => setTimelineZoom(z => (z === 1 ? 2 : 1))}
              style={styles.zoomToggleBtn}
            >
              <Text style={styles.zoomToggleText}>{timelineZoom}x</Text>
            </Pressable>
            <Pressable
              onPress={() => setActiveTool('trim')}
              style={[styles.parallelRowLabelBox, { height: 46 }, activeTool === 'trim' && styles.parallelRowLabelActive]}
            >
              <Text style={[styles.trackLabel, activeTool === 'trim' && styles.miniPillTextActive]}>VIDEO</Text>
            </Pressable>
            <Pressable
              onPress={() => setActiveTool('text')}
              style={[
                styles.parallelRowLabelBox,
                { height: Math.min(54, Math.max(26, (overlays.length + stickers.length) * 24)) },
                (activeTool === 'text' || activeTool === 'stickers') && styles.parallelRowLabelActive,
              ]}
            >
              <Text style={[styles.trackLabel, activeTool === 'text' && styles.miniPillTextActive]}>TEXT</Text>
            </Pressable>
            <Pressable
              onPress={() => setActiveTool('audio')}
              style={[styles.parallelRowLabelBox, { height: 28 }, activeTool === 'audio' && styles.parallelRowLabelActive]}
            >
              <Text style={[styles.trackLabel, activeTool === 'audio' && styles.miniPillTextActive]}>MUSIC</Text>
            </Pressable>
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
              horizontal
              scrollEnabled={timelineZoom > 1}
              showsHorizontalScrollIndicator={timelineZoom > 1}
            >
              <View style={{ width: parallelContentWidth, position: 'relative', gap: 4 }}>
                {/* Shared Time Ruler */}
                <Pressable
                  testID="parallel-time-ruler"
                  onPress={e => {
                    const frac = Math.max(0, Math.min(1, e.nativeEvent.locationX / Math.max(1, parallelContentWidth)));
                    seekTo(frac * computedTotalDuration);
                  }}
                  style={styles.parallelRulerRow}
                >
                  {rulerTicks.map((tick, tIdx) => (
                    <Text key={`tick_${tIdx}`} style={styles.rulerTickText}>
                      {tick.toFixed(1)}s
                    </Text>
                  ))}
                </Pressable>

                {/* Stream 1: VIDEO CLIP STREAM (Parallel, Draggable & Left/Right Resizable) */}
                <View testID="horizontal-video-stream" style={styles.parallelVideoRow}>
                  {activeVideoSegments.map((seg, idx) => (
                    <DraggableResizableVideoClip
                      key={seg.segment_id}
                      seg={seg}
                      clipIndex={idx}
                      thumbs={segmentThumbMap[seg.segment_id] ?? []}
                      totalDuration={computedTotalDuration}
                      trackWidth={parallelContentWidth}
                      selected={seg.segment_id === selectedSegment?.segment_id}
                      canReorder={activeVideoSegments.length > 1}
                      maxSourceDur={maxSourceDuration}
                      theme={theme}
                      onSelect={() => {
                        setSelectedSegId(seg.segment_id);
                        seekTo(seg.timeline_start_sec);
                        if (activeTool === null || activeTool === 'text' || activeTool === 'stickers' || activeTool === 'audio') {
                          setActiveTool('trim');
                        }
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

                {/* Stream 2: TEXT & STICKER OVERLAY STREAM (Parallel, Draggable & Left/Right Resizable) */}
                <View
                  testID="overlay-timeline-track"
                  style={[
                    styles.parallelOverlayRow,
                    { height: Math.min(54, Math.max(26, (overlays.length + stickers.length) * 24)) },
                  ]}
                >
                  {overlays.length === 0 && stickers.length === 0 ? (
                    <Pressable onPress={() => setActiveTool('text')} style={styles.emptyLaneTap}>
                      <Text style={styles.emptyLaneText}>+ Tap to add Text / Stickers (Drag &amp; Resize)</Text>
                    </Pressable>
                  ) : (
                    <ScrollView nestedScrollEnabled showsVerticalScrollIndicator={overlays.length + stickers.length > 2}>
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
                              active={activeTool === 'stickers'}
                              variant="sticker"
                              accentColor={st.accent_hex || theme.primary}
                              theme={theme}
                              label={`${st.emoji ? `${st.emoji} ` : ''}${st.label} (${st.start_sec.toFixed(1)}s–${st.end_sec.toFixed(1)}s)`}
                              onSelect={() => {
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

                {/* Stream 3: MUSIC STREAM (Parallel, Draggable & Left/Right Resizable) */}
                <View testID="music-timeline-track" style={styles.parallelMusicRow}>
                  {blueprint.audio_mix.bg_music.genre === 'None' ? (
                    <Pressable onPress={() => setActiveTool('audio')} style={styles.emptyLaneTap}>
                      <Text style={styles.emptyLaneText}>+ Tap to add Music track (Drag &amp; Resize)</Text>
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
                      onSelect={() => setActiveTool('audio')}
                      onCommitTiming={handleUpdateMusicTiming}
                    />
                  )}
                </View>

                {/* Continuous Vertical Playhead Across All 3 Parallel Streams */}
                <View pointerEvents="none" style={[styles.parallelPlayheadLine, { left: playheadX }]}>
                  <View style={styles.parallelPlayheadCap} />
                </View>
              </View>
            </ScrollView>
          </View>
        </View>
      </View>

      {/* ACTIVE CONTEXT EDITING DRAWER (OPENED BELOW PARALLEL TIMELINE WHEN A TOOL IS SELECTED) */}
      {(activeTool !== null || appMode === 'ai') && (
      <ScrollView
        style={styles.workspacePane}
        contentContainerStyle={styles.workspaceBody}
        showsVerticalScrollIndicator={false}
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
              <Text style={styles.aiPolishText}>AI Hormozi Captions</Text>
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
          </ScrollView>
        )}

      {/* TOOL 1: INSHOT-STANDARD ICON-FIRST CLIP EDIT BAR (NO LABEL CLUTTER) */}
      {activeTool === 'trim' && selectedSegment && (
        <View testID="clip-edit-icon-bar" style={styles.card}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.iconActionStrip}>
            <Pressable
              testID="split-segment-btn"
              accessibilityLabel="Split"
              onPress={splitSelectedSegment}
              style={styles.iconActionBtn}
            >
              <StudioIcon name="split" size={16} color={theme.primary} />
            </Pressable>
            <Pressable
              testID="copy-segment-btn"
              accessibilityLabel="Copy"
              onPress={copySelectedSegment}
              style={styles.iconActionBtn}
            >
              <StudioIcon name="copy" size={16} color={theme.primary} />
            </Pressable>
            <Pressable
              testID="paste-segment-btn"
              accessibilityLabel="Paste"
              onPress={pasteCopiedSegment}
              style={styles.iconActionBtn}
            >
              <StudioIcon name="paste" size={16} color={theme.primary} />
            </Pressable>
            <Pressable
              accessibilityLabel="Move clip left"
              onPress={() => moveSelectedSegment(-1)}
              style={styles.iconActionBtn}
            >
              <StudioIcon name="arrowLeft" size={16} color={theme.primary} />
            </Pressable>
            <Pressable
              accessibilityLabel="Move clip right"
              onPress={() => moveSelectedSegment(1)}
              style={styles.iconActionBtn}
            >
              <StudioIcon name="arrowRight" size={16} color={theme.primary} />
            </Pressable>
            <Pressable
              testID="toggle-clip-mute-btn"
              accessibilityLabel="Toggle clip sound"
              onPress={() =>
                updateSegment(selectedSegment.segment_id, {
                  volume: (selectedSegment.volume ?? 1) === 0 ? 1.0 : 0.0,
                })
              }
              style={[
                styles.iconActionBtn,
                (selectedSegment.volume ?? 1) === 0 && styles.iconActionBtnWarn,
              ]}
            >
              <StudioIcon
                name={(selectedSegment.volume ?? 1) === 0 ? 'mute' : 'sound'}
                size={16}
                color={(selectedSegment.volume ?? 1) === 0 ? theme.dangerText : theme.primary}
              />
            </Pressable>
            <Pressable
              testID="toggle-clip-active-btn"
              accessibilityLabel="Toggle clip visibility"
              onPress={() =>
                updateSegment(selectedSegment.segment_id, {
                  excluded_by_user: !selectedSegment.excluded_by_user,
                })
              }
              style={[
                styles.iconActionBtn,
                selectedSegment.excluded_by_user && styles.iconActionBtnWarn,
              ]}
            >
              <StudioIcon
                name={selectedSegment.excluded_by_user ? 'eyeOff' : 'eye'}
                size={16}
                color={selectedSegment.excluded_by_user ? theme.dangerText : theme.successText}
              />
            </Pressable>
            {blueprint.timeline_segments.length > 1 && (
              <Pressable
                testID="delete-segment-btn"
                accessibilityLabel="Delete clip"
                onPress={removeSelectedSegment}
                style={[styles.iconActionBtn, styles.dangerPill]}
              >
                <StudioIcon name="trash" size={16} color={theme.dangerText} />
              </Pressable>
            )}
            <Pressable
              accessibilityLabel="Close clip edit"
              onPress={() => setActiveTool(null)}
              style={styles.closeDrawerBtn}
            >
              <StudioIcon name="close" size={14} color={theme.textSecondary} />
            </Pressable>
          </ScrollView>
        </View>
      )}

      {/* TOOL 2: CLEAN NUMERIC SPEED TAGS UP TO 20x (NO TEXT BUTTONS) */}
      {activeTool === 'speed' && selectedSegment && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Speed (0.25x – 20x)</Text>
            <View style={styles.stageActions}>
              <View style={styles.speedBadge}>
                <Text style={styles.speedBadgeText}>{selectedSegment.speed.toFixed(2).replace(/\.00$/, '')}x</Text>
              </View>
              <Pressable
                onPress={() => setActiveTool(null)}
                style={styles.closeDrawerBtn}
              >
                <StudioIcon name="close" size={14} color={theme.textSecondary} />
              </Pressable>
            </View>
          </View>

          <View style={styles.inspectorRow}>
            {SPEED_OPTIONS.map(sp => {
              const active = Math.abs(selectedSegment.speed - sp) < 0.05;
              return (
                <Pressable
                  key={sp}
                  testID={`speed-opt-${sp}`}
                  onPress={() => updateSegment(selectedSegment.segment_id, { speed: sp })}
                  style={[styles.miniPill, active && styles.miniPillActive]}
                >
                  <Text style={[styles.miniPillText, active && styles.miniPillTextActive]}>
                    {sp}x
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {/* TOOL 3: ANIMATE (32 FX + 5 CATEGORIES + DURATION + 16 TRANSITIONS) */}
      {activeTool === 'animate' && selectedSegment && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Animation ({ANIMATION_PRESETS.length}) &amp; Transitions ({TRANSITION_OPTIONS.length})</Text>
            <Pressable
              onPress={() => setActiveTool(null)}
              style={styles.closeDrawerBtn}
            >
              <StudioIcon name="close" size={14} color={theme.textSecondary} />
            </Pressable>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
            {(['All', 'In', 'Out', 'Combo', 'Camera', 'FX'] as const).map(cat => (
              <Pressable
                key={cat}
                onPress={() => setAnimCat(cat)}
                style={[styles.miniPill, animCat === cat && styles.miniPillActive]}
              >
                <Text style={[styles.miniPillText, animCat === cat && styles.miniPillTextActive]}>{cat}</Text>
              </Pressable>
            ))}
            {[
              { label: '0.3s', ms: 300 },
              { label: '0.5s', ms: 500 },
              { label: '0.9s', ms: 900 },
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

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbStrip}>
            {ANIMATION_PRESETS.filter(a => animCat === 'All' || a.cat === animCat).map(an => {
              const active = (selectedSegment.animation_in ?? 'none') === an.id;
              return (
                <Pressable
                  key={an.id}
                  testID={`anim-opt-${an.id}`}
                  onPress={() => {
                    updateSegment(selectedSegment.segment_id, { animation_in: an.id });
                    triggerLiveAnimation(an.id);
                  }}
                  style={[styles.visualThumbCard, active && styles.visualThumbCardActive]}
                >
                  <View style={styles.visualThumbBox}>
                    {sampleThumbUrl ? (
                      <Image source={{ uri: sampleThumbUrl }} style={styles.visualThumbImg} />
                    ) : null}
                    <View style={styles.thumbOverlayBadge}>
                      <Text style={styles.thumbBadgeEmoji}>{an.badge}</Text>
                    </View>
                  </View>
                  <Text numberOfLines={1} style={[styles.thumbCardLabel, active && styles.thumbCardLabelActive]}>
                    {an.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={styles.label}>Transitions ({TRANSITION_OPTIONS.length})</Text>
          <View style={styles.inspectorRow}>
            {TRANSITION_OPTIONS.map(tr => {
              const active = selectedSegment.transition_in === tr.id;
              return (
                <Pressable
                  key={tr.id}
                  onPress={() => updateSegment(selectedSegment.segment_id, { transition_in: tr.id })}
                  style={[styles.miniPill, active && styles.miniPillActive]}
                >
                  <Text style={[styles.miniPillText, active && styles.miniPillTextActive]}>
                    {tr.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {/* TOOL 4: 18 PRO LUT COLOR GRADES + CATEGORY TABS + INTENSITY */}
      {activeTool === 'filter' && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Color Grade Filters ({COLOR_FILTERS.length})</Text>
            <View style={styles.stageActions}>
              <Pressable
                onPress={() =>
                  commitBlueprint({
                    ...blueprint,
                    profile: { ...blueprint.profile, ai_sharpen: !blueprint.profile.ai_sharpen },
                  })
                }
                style={[styles.actionPill, !blueprint.profile.ai_sharpen && styles.mutedPill]}
              >
                <Text style={styles.actionPillText}>
                  {blueprint.profile.ai_sharpen ? 'Sharpen ON' : 'Sharpen OFF'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setActiveTool(null)}
                style={styles.closeDrawerBtn}
              >
                <StudioIcon name="close" size={14} color={theme.textSecondary} />
              </Pressable>
            </View>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
            {(['All', 'Cinema', 'Portrait', 'Vibrant', 'Moody', 'Retro', 'B&W'] as const).map(cat => (
              <Pressable
                key={cat}
                onPress={() => setFilterCat(cat)}
                style={[styles.miniPill, filterCat === cat && styles.miniPillActive]}
              >
                <Text style={[styles.miniPillText, filterCat === cat && styles.miniPillTextActive]}>{cat}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbStrip}>
            {COLOR_FILTERS.filter(f => filterCat === 'All' || f.cat === filterCat).map(flt => {
              const active = blueprint.profile.color_lut === flt.id;
              return (
                <Pressable
                  key={flt.id}
                  testID={`filter-thumb-${flt.id}`}
                  onPress={() =>
                    commitBlueprint({
                      ...blueprint,
                      profile: { ...blueprint.profile, color_lut: flt.id },
                    })
                  }
                  style={[styles.visualThumbCard, active && styles.visualThumbCardActive]}
                >
                  <View style={[styles.visualThumbBox, { borderColor: flt.swatch }]}>
                    {sampleThumbUrl ? (
                      <Image source={{ uri: sampleThumbUrl }} style={styles.visualThumbImg} />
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
                  </View>
                  <Text numberOfLines={1} style={[styles.thumbCardLabel, active && styles.thumbCardLabelActive]}>
                    {flt.label}
                  </Text>
                  <Text numberOfLines={1} style={styles.thumbCardSub}>
                    {flt.desc}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.inspectorRow}>
            <Text style={styles.label}>Strength:</Text>
            {[0.25, 0.5, 0.75, 1.0].map(val => (
              <Pressable
                key={val}
                onPress={() => setFilterIntensity(val)}
                style={[styles.miniPill, Math.abs(filterIntensity - val) < 0.05 && styles.miniPillActive]}
              >
                <Text style={[styles.miniPillText, Math.abs(filterIntensity - val) < 0.05 && styles.miniPillTextActive]}>
                  {Math.round(val * 100)}%
                </Text>
              </Pressable>
            ))}
            <Pressable onPress={() => setActiveTool('adjust')} style={styles.actionPill}>
              <StudioIcon name="sliders" size={13} color={theme.primary} />
              <Text style={styles.actionPillText}>Adjust</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* TOOL 4B: PRO COLOR ADJUSTMENTS (BRIGHTNESS, CONTRAST, SATURATION, WARMTH, VIGNETTE) */}
      {activeTool === 'adjust' && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Pro Color Adjust</Text>
            <View style={styles.stageActions}>
              <Pressable
                onPress={() =>
                  commitBlueprint({
                    ...blueprint,
                    profile: { ...blueprint.profile, brightness: 0, contrast: 1.0, saturation: 1.0, warmth: 0, vignette: 0 },
                  })
                }
                style={styles.actionPill}
              >
                <Text style={styles.actionPillText}>Reset</Text>
              </Pressable>
              <Pressable
                onPress={() => setActiveTool(null)}
                style={styles.closeDrawerBtn}
              >
                <StudioIcon name="close" size={14} color={theme.textSecondary} />
              </Pressable>
            </View>
          </View>

          {[
            {
              key: 'brightness',
              label: 'Brightness',
              display: `${brightnessVal >= 0 ? '+' : ''}${Math.round(brightnessVal * 100)}%`,
              pct: ((brightnessVal + 0.4) / 0.8) * 100,
              onDec: () =>
                commitBlueprint({
                  ...blueprint,
                  profile: { ...blueprint.profile, brightness: Number(Math.max(-0.4, brightnessVal - 0.08).toFixed(2)) },
                }),
              onInc: () =>
                commitBlueprint({
                  ...blueprint,
                  profile: { ...blueprint.profile, brightness: Number(Math.min(0.4, brightnessVal + 0.08).toFixed(2)) },
                }),
            },
            {
              key: 'contrast',
              label: 'Contrast',
              display: `${Math.round(contrastVal * 100)}%`,
              pct: ((contrastVal - 0.5) / 1.3) * 100,
              onDec: () =>
                commitBlueprint({
                  ...blueprint,
                  profile: { ...blueprint.profile, contrast: Number(Math.max(0.5, contrastVal - 0.1).toFixed(2)) },
                }),
              onInc: () =>
                commitBlueprint({
                  ...blueprint,
                  profile: { ...blueprint.profile, contrast: Number(Math.min(1.8, contrastVal + 0.1).toFixed(2)) },
                }),
            },
            {
              key: 'saturation',
              label: 'Saturation',
              display: `${Math.round(saturationVal * 100)}%`,
              pct: (saturationVal / 2.0) * 100,
              onDec: () =>
                commitBlueprint({
                  ...blueprint,
                  profile: { ...blueprint.profile, saturation: Number(Math.max(0.0, saturationVal - 0.15).toFixed(2)) },
                }),
              onInc: () =>
                commitBlueprint({
                  ...blueprint,
                  profile: { ...blueprint.profile, saturation: Number(Math.min(2.0, saturationVal + 0.15).toFixed(2)) },
                }),
            },
            {
              key: 'warmth',
              label: 'Warmth',
              display: `${warmthVal >= 0 ? '+' : ''}${Math.round(warmthVal * 100)}%`,
              pct: ((warmthVal + 0.5) / 1.0) * 100,
              onDec: () =>
                commitBlueprint({
                  ...blueprint,
                  profile: { ...blueprint.profile, warmth: Number(Math.max(-0.5, warmthVal - 0.1).toFixed(2)) },
                }),
              onInc: () =>
                commitBlueprint({
                  ...blueprint,
                  profile: { ...blueprint.profile, warmth: Number(Math.min(0.5, warmthVal + 0.1).toFixed(2)) },
                }),
            },
            {
              key: 'vignette',
              label: 'Vignette',
              display: `${Math.round(vignetteVal * 100)}%`,
              pct: vignetteVal * 100,
              onDec: () =>
                commitBlueprint({
                  ...blueprint,
                  profile: { ...blueprint.profile, vignette: Number(Math.max(0.0, vignetteVal - 0.15).toFixed(2)) },
                }),
              onInc: () =>
                commitBlueprint({
                  ...blueprint,
                  profile: { ...blueprint.profile, vignette: Number(Math.min(1.0, vignetteVal + 0.15).toFixed(2)) },
                }),
            },
          ].map(row => (
            <View key={row.key} style={styles.sliderRow}>
              <Text style={styles.sliderLabel}>{row.label}</Text>
              <Pressable testID={`adj-${row.key}-dec`} onPress={row.onDec} style={styles.stepMiniBtn}>
                <Text style={styles.stepMiniText}>-</Text>
              </Pressable>
              <View style={styles.sliderTrackBg}>
                <View style={[styles.sliderTrackFill, { width: `${Math.min(100, Math.max(4, row.pct))}%` }]} />
              </View>
              <Pressable testID={`adj-${row.key}-inc`} onPress={row.onInc} style={styles.stepMiniBtn}>
                <Text style={styles.stepMiniText}>+</Text>
              </Pressable>
              <Text style={styles.sliderVal}>{row.display}</Text>
            </View>
          ))}
        </View>
      )}

      {/* TOOL 5: INSHOT CROP FRAME RATIO, ZOOM PROGRESS BAR & ICON TRANSFORM */}
      {activeTool === 'transform' && selectedSegment && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
              {CROP_MODES.map(cm => {
                const active = (selectedSegment.crop_mode ?? 'fill') === cm.id;
                return (
                  <Pressable
                    key={cm.id}
                    testID={`crop-mode-${cm.id}`}
                    onPress={() => updateSegment(selectedSegment.segment_id, { crop_mode: cm.id })}
                    style={[styles.miniPill, active && styles.miniPillActive]}
                  >
                    <Text style={[styles.miniPillText, active && styles.miniPillTextActive]}>
                      {cm.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
            <Pressable
              onPress={() => setActiveTool(null)}
              style={styles.closeDrawerBtn}
            >
              <StudioIcon name="close" size={14} color={theme.textSecondary} />
            </Pressable>
          </View>

          {/* Zoom Progress Bar Slider (1.0x – 3.0x) */}
          <View style={styles.sliderRow}>
            <Pressable
              testID="crop-zoom-dec"
              onPress={() =>
                updateSegment(selectedSegment.segment_id, {
                  zoom_keyframes: [{ at_sec: 0, scale: Number(Math.max(1.0, segZoom - 0.15).toFixed(2)), easing: 'punch' }],
                })
              }
              style={styles.stepMiniBtn}
            >
              <Text style={styles.stepMiniText}>-</Text>
            </Pressable>
            <Pressable
              testID="crop-zoom-slider"
              onLayout={e => {
                const w = e.nativeEvent.layout.width;
                if (w > 40) setCropSliderWidth(w);
              }}
              onPress={e => {
                const frac = Math.max(0, Math.min(1, e.nativeEvent.locationX / Math.max(1, cropSliderWidth)));
                const nextScale = Number((1.0 + frac * 2.0).toFixed(2));
                updateSegment(selectedSegment.segment_id, {
                  zoom_keyframes: [{ at_sec: 0, scale: nextScale, easing: 'punch' }],
                });
              }}
              style={styles.sliderTrackHit}
            >
              <View style={styles.sliderTrackBg}>
                <View
                  style={[
                    styles.sliderTrackFill,
                    { width: `${Math.min(100, Math.max(2, ((segZoom - 1.0) / 2.0) * 100))}%` },
                  ]}
                />
              </View>
            </Pressable>
            <Pressable
              testID="crop-zoom-inc"
              onPress={() =>
                updateSegment(selectedSegment.segment_id, {
                  zoom_keyframes: [{ at_sec: 0, scale: Number(Math.min(3.0, segZoom + 0.15).toFixed(2)), easing: 'punch' }],
                })
              }
              style={styles.stepMiniBtn}
            >
              <Text style={styles.stepMiniText}>+</Text>
            </Pressable>
            <Text style={styles.sliderVal}>{segZoom.toFixed(1)}x</Text>
          </View>

          {/* Pure Standard Transform Icons (No Label Clutter) */}
          <View style={styles.iconActionStrip}>
            <Pressable
              testID="rotate-ccw-btn"
              accessibilityLabel="Rotate counter-clockwise"
              onPress={() =>
                updateSegment(selectedSegment.segment_id, {
                  rotation_deg: ((selectedSegment.rotation_deg ?? 0) + 270) % 360,
                })
              }
              style={styles.iconActionBtn}
            >
              <StudioIcon name="rotateCcw" size={16} color={theme.primary} />
            </Pressable>
            <Pressable
              testID="rotate-cw-btn"
              accessibilityLabel="Rotate clockwise"
              onPress={() =>
                updateSegment(selectedSegment.segment_id, {
                  rotation_deg: ((selectedSegment.rotation_deg ?? 0) + 90) % 360,
                })
              }
              style={styles.iconActionBtn}
            >
              <StudioIcon name="rotateCw" size={16} color={theme.primary} />
            </Pressable>
            <Pressable
              accessibilityLabel="Flip horizontal"
              onPress={() => updateSegment(selectedSegment.segment_id, { flip_h: !selectedSegment.flip_h })}
              style={[styles.iconActionBtn, selectedSegment.flip_h && styles.iconActionBtnActive]}
            >
              <StudioIcon
                name="flipH"
                size={16}
                color={selectedSegment.flip_h ? theme.onPrimary : theme.primary}
              />
            </Pressable>
            <Pressable
              accessibilityLabel="Flip vertical"
              onPress={() => updateSegment(selectedSegment.segment_id, { flip_v: !selectedSegment.flip_v })}
              style={[styles.iconActionBtn, selectedSegment.flip_v && styles.iconActionBtnActive]}
            >
              <StudioIcon
                name="flipV"
                size={16}
                color={selectedSegment.flip_v ? theme.onPrimary : theme.primary}
              />
            </Pressable>
            <Pressable
              testID="crop-minimize-btn"
              accessibilityLabel="Minimize crop frame"
              onPress={() =>
                updateSegment(selectedSegment.segment_id, {
                  zoom_keyframes: [{ at_sec: 0, scale: Number(Math.min(3.0, segZoom + 0.35).toFixed(2)), easing: 'punch' }],
                })
              }
              style={styles.iconActionBtn}
            >
              <StudioIcon name="minimize" size={16} color={theme.primary} />
            </Pressable>
            <Pressable
              testID="crop-maximize-btn"
              accessibilityLabel="Maximize crop frame"
              onPress={() =>
                updateSegment(selectedSegment.segment_id, {
                  crop_focal_point: { x: 0.5, y: 0.5 },
                  zoom_keyframes: [{ at_sec: 0, scale: 1.0, easing: 'punch' }],
                })
              }
              style={[styles.iconActionBtn, segZoom <= 1.02 && styles.iconActionBtnActive]}
            >
              <StudioIcon
                name="maximize"
                size={16}
                color={segZoom <= 1.02 ? theme.onPrimary : theme.primary}
              />
            </Pressable>
          </View>
        </View>
      )}

      {/* TOOL 6: STANDARD CLEAN TEXT SELECTION STUDIO */}
      {activeTool === 'text' && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Text &amp; Captions Studio</Text>
            <Pressable
              onPress={() => setActiveTool(null)}
              style={styles.closeDrawerBtn}
            >
              <StudioIcon name="close" size={14} color={theme.textSecondary} />
            </Pressable>
          </View>

          {/* Clean Standard 3-Tab Sub-Switcher */}
          <View style={styles.textSubTabTrack}>
            {(
              [
                { id: 'add', label: 'Add Text' },
                { id: 'style', label: 'Text Styles' },
                { id: 'captions', label: 'Captions' },
              ] as Array<{ id: TextSubTab; label: string }>
            ).map(st => {
              const active = textSubTab === st.id;
              return (
                <Pressable
                  key={st.id}
                  testID={`text-subtab-${st.id}`}
                  onPress={() => setTextSubTab(st.id)}
                  style={[styles.textSubTabBtn, active && styles.textSubTabBtnActive]}
                >
                  <Text style={[styles.textSubTabText, active && styles.textSubTabTextActive]}>
                    {st.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {textSubTab === 'add' && (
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
                            seekTo(ov.start_sec);
                          }}
                        >
                          <Text style={styles.ovlChipText}>{ov.text}</Text>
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
          )}

          {textSubTab === 'style' && (
            <View style={styles.subTabBody}>
              <Text style={styles.label}>Font Family Preview</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbStrip}>
                {OVERLAY_FONT_OPTIONS.map(fn => {
                  const active = overlayFontStyle === fn.id;
                  return (
                    <Pressable
                      key={fn.id}
                      onPress={() => setOverlayFontStyle(fn.id)}
                      style={[styles.aaFontCard, active && styles.aaFontCardActive]}
                    >
                      <Text
                        style={[
                          styles.aaGlyph,
                          {
                            fontStyle: fn.id === 'handwritten' ? 'italic' : 'normal',
                            fontFamily: fn.id === 'mono_code' ? 'monospace' : fn.id === 'serif_classic' ? 'serif' : undefined,
                          },
                        ]}
                      >
                        Aa
                      </Text>
                      <Text style={[styles.aaFontName, active && styles.miniPillTextActive]}>
                        {fn.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              <Text style={styles.label}>Color &amp; Size</Text>
              <View style={styles.inspectorRow}>
                {OVERLAY_COLOR_SWATCHES.map(hex => (
                  <Pressable
                    key={hex}
                    onPress={() => setOverlayColor(hex)}
                    style={[
                      styles.colorSwatchBtn,
                      { backgroundColor: hex },
                      overlayColor === hex && styles.colorSwatchActive,
                    ]}
                  />
                ))}
                {OVERLAY_SIZE_OPTIONS.map(sz => (
                  <Pressable
                    key={sz.id}
                    onPress={() => setOverlayFontSize(sz.size)}
                    style={[styles.miniPill, overlayFontSize === sz.size && styles.miniPillActive]}
                  >
                    <Text style={[styles.miniPillText, overlayFontSize === sz.size && styles.miniPillTextActive]}>
                      {sz.label}
                    </Text>
                  </Pressable>
                ))}
              </View>

              <Text style={styles.label}>Box Style &amp; Position</Text>
              <View style={styles.inspectorRow}>
                {OVERLAY_BG_OPTIONS.map(bg => (
                  <Pressable
                    key={bg.id}
                    onPress={() => setOverlayBgStyle(bg.id)}
                    style={[styles.miniPill, overlayBgStyle === bg.id && styles.miniPillActive]}
                  >
                    <Text style={[styles.miniPillText, overlayBgStyle === bg.id && styles.miniPillTextActive]}>
                      {bg.label}
                    </Text>
                  </Pressable>
                ))}
                {[
                  { label: 'Top', y: 14 },
                  { label: 'Center', y: 48 },
                  { label: 'Lower', y: 72 },
                ].map(pos => (
                  <Pressable
                    key={pos.label}
                    onPress={() => setOverlayPosY(pos.y)}
                    style={[styles.miniPill, overlayPosY === pos.y && styles.miniPillActive]}
                  >
                    <Text style={[styles.miniPillText, overlayPosY === pos.y && styles.miniPillTextActive]}>
                      {pos.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {textSubTab === 'captions' && (
            <View style={styles.subTabBody}>
              <View style={styles.styleGrid}>
                {CAPTION_STYLES.map(st => {
                  const active = blueprint.captions.template_id === st.id;
                  return (
                    <Pressable
                      key={st.id}
                      onPress={() =>
                        commitBlueprint({
                          ...blueprint,
                          captions: { ...blueprint.captions, template_id: st.id },
                        })
                      }
                      style={[styles.styleChip, active && styles.styleChipActive]}
                    >
                      <Text style={styles.styleChipTitle}>{st.label}</Text>
                      <Text style={styles.styleChipSub}>{st.desc}</Text>
                    </Pressable>
                  );
                })}
              </View>

              <View style={styles.chipWrap}>
                {blueprint.captions.words.map(w => (
                  <Pressable
                    key={w.word_id}
                    onPress={() => handleToggleWord(w.word_id)}
                    style={[styles.wordChip, w.deleted && styles.wordChipDeleted]}
                  >
                    <Text
                      style={[
                        styles.wordText,
                        w.emphasis && styles.wordEmphasis,
                        w.deleted && styles.wordDeleted,
                      ]}
                    >
                      {w.text}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </View>
      )}

      {/* TOOL 7: 3-TAB STICKERS STUDIO (EMOJIS | STICKERS | GIF) */}
      {activeTool === 'stickers' && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Stickers Studio (@ {currentTime.toFixed(1)}s)</Text>
            <Pressable
              onPress={() => setActiveTool(null)}
              style={styles.closeDrawerBtn}
            >
              <StudioIcon name="close" size={14} color={theme.textSecondary} />
            </Pressable>
          </View>

          {/* 3-Tab Switcher: Emojis | Stickers | GIF */}
          <View style={styles.textSubTabTrack}>
            {(
              [
                { id: 'emojis', label: 'Emojis' },
                { id: 'stickers', label: 'Stickers' },
                { id: 'gif', label: 'GIF' },
              ] as Array<{ id: StickerTab; label: string }>
            ).map(tab => {
              const active = stickerSubTab === tab.id;
              return (
                <Pressable
                  key={tab.id}
                  testID={`sticker-tab-${tab.id}`}
                  onPress={() => setStickerSubTab(tab.id)}
                  style={[styles.textSubTabBtn, active && styles.textSubTabBtnActive]}
                >
                  <Text style={[styles.textSubTabText, active && styles.textSubTabTextActive]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Shared Position, Scale & Duration Bar */}
          <View style={styles.inspectorRow}>
            {[
              { label: 'Top', y: 14 },
              { label: 'Mid', y: 44 },
              { label: 'Low', y: 66 },
            ].map(p => (
              <Pressable
                key={p.label}
                onPress={() => setStickerPosY(p.y)}
                style={[styles.miniPill, stickerPosY === p.y && styles.miniPillActive]}
              >
                <Text style={[styles.miniPillText, stickerPosY === p.y && styles.miniPillTextActive]}>
                  {p.label}
                </Text>
              </Pressable>
            ))}
            {[0.7, 1.0, 1.4, 1.8].map(sc => (
              <Pressable
                key={sc}
                onPress={() => setStickerScale(sc)}
                style={[styles.miniPill, stickerScale === sc && styles.miniPillActive]}
              >
                <Text style={[styles.miniPillText, stickerScale === sc && styles.miniPillTextActive]}>
                  {sc}x
                </Text>
              </Pressable>
            ))}
            {[2.0, 3.5, 6.0].map(dur => (
              <Pressable
                key={dur}
                onPress={() => setStickerDuration(dur)}
                style={[styles.miniPill, stickerDuration === dur && styles.miniPillActive]}
              >
                <Text style={[styles.miniPillText, stickerDuration === dur && styles.miniPillTextActive]}>
                  {dur}s
                </Text>
              </Pressable>
            ))}
          </View>

          {/* TAB 1: EMOJIS */}
          {stickerSubTab === 'emojis' && (
            <View style={styles.stickerGrid}>
              {STICKER_PACK.filter(s => s.category === 'Emojis').map(st => (
                <Pressable
                  key={st.id}
                  testID={`sticker-${st.id}`}
                  onPress={() => handleAddSticker(st)}
                  style={styles.emojiTileCard}
                >
                  <Text style={styles.emojiTileText}>{st.emoji}</Text>
                </Pressable>
              ))}
            </View>
          )}

          {/* TAB 2: STYLED GRAPHIC STICKERS */}
          {stickerSubTab === 'stickers' && (
            <View style={styles.subTabBody}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
                {(['All', 'CTA', 'Social', 'Comic FX', 'Studio'] as const).map(cat => (
                  <Pressable
                    key={cat}
                    onPress={() => setStickerBadgeCat(cat)}
                    style={[styles.miniPill, stickerBadgeCat === cat && styles.miniPillActive]}
                  >
                    <Text style={[styles.miniPillText, stickerBadgeCat === cat && styles.miniPillTextActive]}>
                      {cat}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={styles.stickerGrid}>
                {STICKER_PACK.filter(
                  s =>
                    s.category !== 'Emojis' &&
                    s.category !== 'GIF' &&
                    (stickerBadgeCat === 'All' || s.category === stickerBadgeCat),
                ).map(st => {
                  const isComic = st.variant === 'comic';
                  return (
                    <Pressable
                      key={st.id}
                      testID={`sticker-${st.id}`}
                      onPress={() => handleAddSticker(st)}
                      style={[
                        styles.stickerBadgeCard,
                        {
                          backgroundColor: st.bgHex,
                          borderColor: st.accentHex,
                          borderRadius: isComic ? 6 : RADII.md,
                        },
                      ]}
                    >
                      <Text numberOfLines={1} style={[styles.stickerBadgeText, { color: st.accentHex }]}>
                        {st.badgeText}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {/* TAB 3: ANIMATED MOTION GIF LOOPS */}
          {stickerSubTab === 'gif' && (
            <View style={styles.subTabBody}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
                {(['All', 'Motion Loops', 'Reactions', 'CTAs', 'Creator HUD'] as const).map(sub => (
                  <Pressable
                    key={sub}
                    onPress={() => setGifSubCat(sub)}
                    style={[styles.miniPill, gifSubCat === sub && styles.miniPillActive]}
                  >
                    <Text style={[styles.miniPillText, gifSubCat === sub && styles.miniPillTextActive]}>
                      {sub}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={styles.gifGrid}>
                {STICKER_PACK.filter(
                  s => s.category === 'GIF' && (gifSubCat === 'All' || s.subGroup === gifSubCat),
                ).map(st => (
                  <Pressable
                    key={st.id}
                    testID={`sticker-${st.id}`}
                    onPress={() => handleAddSticker(st)}
                    style={[styles.gifPickerCard, { backgroundColor: st.bgHex, borderColor: st.accentHex }]}
                  >
                    <View style={styles.gifPickerTop}>
                      <Text style={styles.gifPickerEmoji}>{st.emoji}</Text>
                      <View style={styles.gifLoopPill}>
                        <Text style={styles.gifLoopText}>GIF</Text>
                      </View>
                    </View>
                    <Text numberOfLines={1} style={[styles.gifPickerTitle, { color: st.accentHex }]}>
                      {st.badgeText}
                    </Text>
                    <Text numberOfLines={1} style={styles.gifPickerSub}>
                      {st.loopMotion ? st.loopMotion.toUpperCase() : 'LOOP'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}

          {stickers.length > 0 && (
            <View style={styles.inspectorRow}>
              {stickers.map(st => (
                <Pressable
                  key={st.sticker_id}
                  onPress={() => handleRemoveSticker(st.sticker_id)}
                  style={styles.removeChip}
                >
                  <Text style={styles.removeChipText}>
                    {st.emoji || st.label} ({st.start_sec.toFixed(1)}s–{st.end_sec.toFixed(1)}s) ✕
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      )}

      {/* TOOL 8: AUDIO, SONGS & SFX */}
      {activeTool === 'audio' && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Audio Mixer, Songs &amp; SFX</Text>
            <Pressable
              onPress={() => setActiveTool(null)}
              style={styles.closeDrawerBtn}
              testID="close-tool-panel-btn"
            >
              <StudioIcon name="close" size={14} color={theme.textSecondary} />
            </Pressable>
          </View>

          <View style={styles.audioRow}>
            <View style={styles.flexOne}>
              <Text style={styles.audioTitle}>Voice Mastering &amp; Denoise</Text>
              <Text style={styles.audioVal}>
                {blueprint.audio_mix.vocal_chain.target_lufs} LUFS · {blueprint.audio_mix.vocal_chain.eq_preset}
              </Text>
            </View>
            <Pressable
              onPress={() =>
                commitBlueprint({
                  ...blueprint,
                  audio_mix: {
                    ...blueprint.audio_mix,
                    vocal_chain: {
                      ...blueprint.audio_mix.vocal_chain,
                      mute: !blueprint.audio_mix.vocal_chain.mute,
                    },
                  },
                })
              }
              style={styles.actionPill}
            >
              <Text style={styles.actionPillText}>
                {blueprint.audio_mix.vocal_chain.mute ? 'Muted' : `${Math.round(voiceVol * 100)}%`}
              </Text>
            </Pressable>
          </View>

          <View style={styles.trimControlsRow}>
            <Pressable
              onPress={() =>
                commitBlueprint({
                  ...blueprint,
                  audio_mix: {
                    ...blueprint.audio_mix,
                    vocal_chain: {
                      ...blueprint.audio_mix.vocal_chain,
                      volume: Number(Math.max(0.0, voiceVol - 0.2).toFixed(2)),
                    },
                  },
                })
              }
              style={styles.trimBtn}
            >
              <Text style={styles.trimBtnText}>Voice -20%</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                commitBlueprint({
                  ...blueprint,
                  audio_mix: {
                    ...blueprint.audio_mix,
                    vocal_chain: {
                      ...blueprint.audio_mix.vocal_chain,
                      volume: Number(Math.min(2.0, voiceVol + 0.2).toFixed(2)),
                    },
                  },
                })
              }
              style={styles.trimBtn}
            >
              <Text style={styles.trimBtnText}>Voice +20%</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                commitBlueprint({
                  ...blueprint,
                  audio_mix: {
                    ...blueprint.audio_mix,
                    bg_music: {
                      ...blueprint.audio_mix.bg_music,
                      base_volume: Number(Math.max(0.0, songVol - 0.1).toFixed(2)),
                    },
                  },
                })
              }
              style={styles.trimBtn}
            >
              <Text style={styles.trimBtnText}>Song -10%</Text>
            </Pressable>
            <Pressable
              onPress={() =>
                commitBlueprint({
                  ...blueprint,
                  audio_mix: {
                    ...blueprint.audio_mix,
                    bg_music: {
                      ...blueprint.audio_mix.bg_music,
                      base_volume: Number(Math.min(1.0, songVol + 0.1).toFixed(2)),
                    },
                  },
                })
              }
              style={styles.trimBtn}
            >
              <Text style={styles.trimBtnText}>Song +10%</Text>
            </Pressable>
          </View>

          <View style={styles.inspectorRow}>
            <Pressable
              onPress={() =>
                commitBlueprint({
                  ...blueprint,
                  audio_mix: {
                    ...blueprint.audio_mix,
                    bg_music: {
                      ...blueprint.audio_mix.bg_music,
                      fade_in: !(blueprint.audio_mix.bg_music.fade_in ?? true),
                    },
                  },
                })
              }
              style={[styles.miniPill, (blueprint.audio_mix.bg_music.fade_in ?? true) && styles.miniPillActive]}
            >
              <Text style={[styles.miniPillText, (blueprint.audio_mix.bg_music.fade_in ?? true) && styles.miniPillTextActive]}>
                Fade In {(blueprint.audio_mix.bg_music.fade_in ?? true) ? 'ON' : 'OFF'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() =>
                commitBlueprint({
                  ...blueprint,
                  audio_mix: {
                    ...blueprint.audio_mix,
                    bg_music: {
                      ...blueprint.audio_mix.bg_music,
                      fade_out: !(blueprint.audio_mix.bg_music.fade_out ?? true),
                    },
                  },
                })
              }
              style={[styles.miniPill, (blueprint.audio_mix.bg_music.fade_out ?? true) && styles.miniPillActive]}
            >
              <Text style={[styles.miniPillText, (blueprint.audio_mix.bg_music.fade_out ?? true) && styles.miniPillTextActive]}>
                Fade Out {(blueprint.audio_mix.bg_music.fade_out ?? true) ? 'ON' : 'OFF'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.inspectorRow}>
            {VOICE_EQ_PRESETS.map(eq => {
              const active = blueprint.audio_mix.vocal_chain.eq_preset === eq.id;
              return (
                <Pressable
                  key={eq.id}
                  onPress={() =>
                    commitBlueprint({
                      ...blueprint,
                      audio_mix: {
                        ...blueprint.audio_mix,
                        vocal_chain: { ...blueprint.audio_mix.vocal_chain, eq_preset: eq.id },
                      },
                    })
                  }
                  style={[styles.miniPill, active && styles.miniPillActive]}
                >
                  <Text style={[styles.miniPillText, active && styles.miniPillTextActive]}>
                    {eq.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {blueprint.audio_mix.bg_music.genre !== 'None' && (
            <View testID="music-timing-controls" style={styles.timingBox}>
              <Text style={styles.timingMeta}>
                &ldquo;{activeSongTitle}&rdquo; · Music {musicStartSec.toFixed(1)}s → {musicEndSec.toFixed(1)}s (or drag edges in MUSIC stream)
              </Text>
              <View style={styles.trimControlsRow}>
                <Pressable
                  testID="music-in-dec"
                  onPress={() => handleUpdateMusicTiming(musicStartSec - 0.5, musicEndSec)}
                  style={styles.trimBtn}
                >
                  <Text style={styles.trimBtnText}>In -0.5s</Text>
                </Pressable>
                <Pressable
                  onPress={() => handleUpdateMusicTiming(currentTime, musicEndSec)}
                  style={styles.trimBtn}
                >
                  <Text style={styles.trimBtnText}>In @ Play</Text>
                </Pressable>
                <Pressable
                  testID="music-out-dec"
                  onPress={() => handleUpdateMusicTiming(musicStartSec, musicEndSec - 0.5)}
                  style={styles.trimBtn}
                >
                  <Text style={styles.trimBtnText}>Out -0.5s</Text>
                </Pressable>
                <Pressable
                  testID="music-out-inc"
                  onPress={() => handleUpdateMusicTiming(musicStartSec, musicEndSec + 0.5)}
                  style={styles.trimBtn}
                >
                  <Text style={styles.trimBtnText}>Out +0.5s</Text>
                </Pressable>
              </View>
            </View>
          )}

          <Text style={styles.label}>Studio Music Library ({SONG_LIBRARY.length} Tracks)</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.trackStrip}>
            {(['All', 'Lo-Fi', 'Hype', 'Cinema', 'Pop', 'Acoustic', 'Ambient'] as const).map(cat => (
              <Pressable
                key={cat}
                onPress={() => setSongCat(cat)}
                style={[styles.miniPill, songCat === cat && styles.miniPillActive]}
              >
                <Text style={[styles.miniPillText, songCat === cat && styles.miniPillTextActive]}>{cat}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.songGrid}>
            {SONG_LIBRARY.filter(song => songCat === 'All' || song.cat === songCat).map(song => {
              const active =
                (blueprint.audio_mix.bg_music.track_title ?? blueprint.audio_mix.bg_music.genre) ===
                  song.title || blueprint.audio_mix.bg_music.genre === song.genre;
              return (
                <Pressable
                  key={song.id}
                  testID={`song-item-${song.id}`}
                  onPress={() =>
                    commitBlueprint({
                      ...blueprint,
                      audio_mix: {
                        ...blueprint.audio_mix,
                        bg_music: {
                          ...blueprint.audio_mix.bg_music,
                          track_title: song.title,
                          genre: song.genre,
                          bpm: song.bpm,
                        },
                      },
                    })
                  }
                  style={[styles.songCard, active && styles.styleChipActive]}
                >
                  <Text numberOfLines={1} style={styles.styleChipTitle}>{song.title}</Text>
                  <Text numberOfLines={1} style={styles.styleChipSub}>
                    {song.bpm > 0 ? `${song.bpm} BPM · ${song.duration} · ` : ''}
                    {song.tag}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.label}>Sound Effects ({SFX_OPTIONS.length})</Text>
          <View style={styles.inspectorRow}>
            {SFX_OPTIONS.map(sfx => {
              const active = (selectedSegment?.sfx_cue ?? null) === sfx.id;
              return (
                <Pressable
                  key={sfx.label}
                  onPress={() => handleSelectSfx(sfx)}
                  style={[styles.miniPill, active && styles.miniPillActive]}
                >
                  <Text style={[styles.miniPillText, active && styles.miniPillTextActive]}>
                    {sfx.icon} {sfx.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      </ScrollView>
      )}

      {/* ZONE 5: FIXED BOTTOM EDITING FEATURE PANEL (PURE EDIT TOOLS — NO TRACKS OPTION) */}
      <View style={styles.toolRailWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.toolDock}
        >
          {(
            (appMode === 'quick'
              ? [
                  { id: 'trim', icon: 'split', label: 'Edit' },
                  { id: 'speed', icon: 'speed', label: 'Speed' },
                  { id: 'filter', icon: 'filter', label: 'Filter' },
                  { id: 'text', icon: 'text', label: 'Text' },
                  { id: 'audio', icon: 'audio', label: 'Audio' },
                ]
              : appMode === 'ai'
                ? [
                    { id: 'text', icon: 'text', label: 'Captions' },
                    { id: 'filter', icon: 'filter', label: 'Grade' },
                    { id: 'adjust', icon: 'sliders', label: 'Adjust' },
                    { id: 'animate', icon: 'animate', label: 'Animate' },
                    { id: 'audio', icon: 'audio', label: 'Voice EQ' },
                    { id: 'trim', icon: 'split', label: 'Clips' },
                  ]
                : [
                    { id: 'trim', icon: 'split', label: 'Edit' },
                    { id: 'speed', icon: 'speed', label: 'Speed' },
                    { id: 'animate', icon: 'animate', label: 'Animate' },
                    { id: 'filter', icon: 'filter', label: 'Filter' },
                    { id: 'adjust', icon: 'sliders', label: 'Adjust' },
                    { id: 'transform', icon: 'crop', label: 'Crop' },
                    { id: 'text', icon: 'text', label: 'Text' },
                    { id: 'stickers', icon: 'sticker', label: 'Stickers' },
                    { id: 'audio', icon: 'audio', label: 'Audio' },
                  ]) as Array<{ id: EditorTool; icon: StudioIconName; label: string }>
          ).map(tool => {
            const active = activeTool === tool.id;
            return (
              <Pressable
                key={tool.id}
                testID={`editor-tool-${tool.id}`}
                onPress={() => toggleTool(tool.id)}
                style={[styles.dockItem, active && styles.dockItemActive]}
              >
                <StudioIcon
                  name={tool.icon}
                  size={18}
                  color={active ? theme.primary : theme.textSecondary}
                />
                <Text style={[styles.dockLabel, active && styles.dockLabelActive]}>
                  {tool.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

const createStyles = (t: ThemePalette) =>
  StyleSheet.create({
    container: { flex: 1, gap: 6 },
    flexOne: { flex: 1 },
    stageCard: {
      backgroundColor: t.surface,
      borderRadius: RADII.md,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderWidth: 1,
      borderColor: t.border,
      gap: 4,
      ...CARD_ELEVATION,
    },
    stageExportPill: {
      paddingHorizontal: 10,
      height: 28,
      borderRadius: RADII.pill,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stageExportText: { color: t.onPrimary, fontSize: 10.5, fontWeight: '800' },
    stageHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      gap: 6,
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
    lutMiniText: { color: t.textSecondary, fontSize: 9, fontWeight: '700' },
    stageActions: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    miniIconBtn: {
      backgroundColor: t.surfaceSubtle,
      width: 30,
      height: 30,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    comparePillBtn: {
      paddingHorizontal: 9,
      height: 28,
      borderRadius: RADII.pill,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    comparePillActive: { borderColor: '#f59e0b', backgroundColor: t.warningBg },
    comparePillText: { color: t.textSecondary, fontSize: 10, fontWeight: '800' },
    comparePillTextActive: { color: '#f59e0b' },
    disabledBtn: { opacity: 0.35 },
    safeToggleActive: {
      borderColor: '#f43f5e',
      backgroundColor: 'rgba(244,63,94,0.16)',
    },
    stageViewportWrap: { alignItems: 'center', justifyContent: 'center' },
    videoFrame: {
      maxWidth: '100%',
      backgroundColor: '#07090D',
      borderRadius: RADII.sm,
      overflow: 'hidden',
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: t.border,
    },
    videoFrameAutoFill: {
      flex: 1,
      maxHeight: '100%',
    },
    videoFrameCompact: {
      height: 244,
    },
    videoTapCatcher: {
      position: 'absolute',
      left: 0,
      right: 0,
      top: 0,
      bottom: 0,
      zIndex: 6,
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
      gap: 8,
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
    overlayBarsStack: { gap: 4 },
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
      paddingVertical: 10,
      paddingHorizontal: 6,
      borderWidth: 1.5,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stickerBadgeText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.4, textAlign: 'center' },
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
    timecode: { color: t.primary, fontSize: 11, fontWeight: '800' },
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
    workspacePane: { flex: 1 },
    workspaceBody: { paddingBottom: 6, gap: 8 },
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
      borderRadius: RADII.md,
      paddingHorizontal: 8,
      paddingVertical: 7,
      borderWidth: 1,
      borderColor: t.border,
      gap: 4,
      ...CARD_ELEVATION,
    },
    parallelTimelineGrid: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 6,
    },
    parallelLabelCol: {
      width: 44,
      gap: 4,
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
      paddingHorizontal: 2,
      borderRadius: 4,
    },
    parallelRowLabelActive: {
      backgroundColor: t.primarySoft,
    },
    parallelTracksViewport: { flex: 1, paddingRight: 8 },
    parallelRulerRow: {
      height: 18,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 2,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    rulerTickText: { color: t.textMuted, fontSize: 8.5, fontWeight: '700' },
    parallelVideoRow: {
      height: 46,
      position: 'relative',
      backgroundColor: t.surfaceSubtle,
      borderRadius: 6,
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
      minHeight: 26,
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
      borderRadius: RADII.sm,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    dockItemActive: { backgroundColor: t.primarySoft, borderColor: t.primary },
    dockLabel: { color: t.textSecondary, fontSize: 10, fontWeight: '800' },
    dockLabelActive: { color: t.primary },
    card: {
      backgroundColor: t.surface,
      borderRadius: RADII.lg,
      paddingHorizontal: 11,
      paddingVertical: 9,
      borderWidth: 1,
      borderColor: t.border,
      gap: 7,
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
    // Animate & Filter Visual Thumbnails
    thumbStrip: { flexDirection: 'row', gap: 8, paddingVertical: 2 },
    visualThumbCard: {
      width: 76,
      alignItems: 'center',
      gap: 4,
      padding: 4,
      borderRadius: RADII.md,
      borderWidth: 1.5,
      borderColor: t.border,
      backgroundColor: t.surfaceSubtle,
    },
    visualThumbCardActive: { borderColor: t.primary, backgroundColor: t.primarySoft },
    visualThumbBox: {
      width: 64,
      height: 82,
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
      width: 30,
      height: 30,
      borderRadius: 15,
      alignItems: 'center',
      justifyContent: 'center',
    },
    thumbBadgeEmoji: { fontSize: 15 },
    thumbCardLabel: { color: t.textPrimary, fontSize: 10, fontWeight: '800' },
    thumbCardLabelActive: { color: t.primary },
    thumbCardSub: { color: t.textMuted, fontSize: 9 },
    // Standard Text Studio Tabs
    textSubTabTrack: {
      flexDirection: 'row',
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      padding: 3,
      gap: 4,
      borderWidth: 1,
      borderColor: t.border,
    },
    textSubTabBtn: { flex: 1, paddingVertical: 7, borderRadius: RADII.sm, alignItems: 'center' },
    textSubTabBtnActive: { backgroundColor: t.primary },
    textSubTabText: { color: t.textMuted, fontSize: 11, fontWeight: '800' },
    textSubTabTextActive: { color: t.onPrimary },
    subTabBody: { gap: 9 },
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
    audioRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: t.surfaceSubtle,
      padding: 10,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
    },
    audioTitle: { color: t.textPrimary, fontSize: 12, fontWeight: '800' },
    audioVal: { color: t.successText, fontSize: 11, fontWeight: '800' },
    songGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    songCard: {
      width: '48%',
      backgroundColor: t.surfaceSubtle,
      padding: 9,
      borderRadius: RADII.md,
      borderWidth: 1.5,
      borderColor: t.border,
    },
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
    sliderTrackBg: {
      flex: 1,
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
    sliderVal: { width: 46, textAlign: 'right', color: t.primary, fontSize: 11, fontWeight: '800' },
  });
