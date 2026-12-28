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
import Svg, { Defs, LinearGradient, Stop, Text as SvgText } from 'react-native-svg';
import { hasPlanAccess, type PlanTierId } from '../data/plans';
import type { ThemePalette } from '../theme/tokens';
import type { CompositionBlueprint, TextOverlayItem } from '../types/cutclip';
import { StudioIcon, type StudioIconName } from './StudioIcon';
import type { StudioSliderStyles } from './StudioProgressSlider';
import { TextCaptionsTab } from './TextCaptionsTab';
import { TextMotionTab } from './TextMotionTab';
import { TextSettingsTab } from './TextSettingsTab';
import { TextStyleStudio } from './TextStyleStudio';

export type TextStudioTabId = 'style' | 'settings' | 'animate' | 'captions';
type PreviewBackdropId = 'dark' | 'sunset' | 'cyber' | 'light';

const PREVIEW_BACKDROPS: Array<{ id: PreviewBackdropId; bg: string; swatch: string }> = [
  { id: 'dark', bg: '#070b14', swatch: '#0f172a' },
  { id: 'sunset', bg: '#431407', swatch: '#f97316' },
  { id: 'cyber', bg: '#1e1b4b', swatch: '#6366f1' },
  { id: 'light', bg: '#e2e8f0', swatch: '#f8fafc' },
];

interface TextStudioModalProps {
  visible: boolean;
  initialTab: TextStudioTabId;
  onChangeTab: (tab: TextStudioTabId) => void;
  onClose: () => void;
  theme: ThemePalette;
  sliderStyles: StudioSliderStyles;
  planId: PlanTierId;
  onRequestUpgrade?: (feature: 'text_styles_pro', title: string) => void;
  activeOv?: TextOverlayItem;
  totalDuration: number;
  overlayFontStyle: string;
  overlayFontSize: number;
  overlayColor: string;
  overlayBgStyle: string;
  overlayPosY: number;
  overlayRotationDeg: number;
  overlayShadow: boolean;
  onSelectFontStyle: (fontStyle: string) => void;
  onSelectFontSize: (size: number) => void;
  onSelectColor: (hex: string) => void;
  onSelectBgStyle: (bgStyle: string) => void;
  onSelectPosY: (yPct: number) => void;
  onSelectRotationDeg: (deg: number) => void;
  onSelectShadow: (enabled: boolean) => void;
  onApplyPatch: (patch: Partial<TextOverlayItem>) => void;
  onUpdateOverlay: (overlayId: string, patch: Partial<TextOverlayItem>) => void;
  onDuplicateOverlay: (ov: TextOverlayItem) => void;
  captions: CompositionBlueprint['captions'];
  captionHighlightHex: string;
  onChangeHighlightHex: (hex: string) => void;
  onPatchCaptions: (patch: Partial<CompositionBlueprint['captions']>) => void;
  onToggleWord: (wordId: string) => void;
  onRestoreAllWords: () => void;
  renderColorBoard?: (opts: {
    testID: string;
    selectedHex?: string;
    onPickColor: (hex: string) => void;
    onClose: () => void;
  }) => React.JSX.Element;
}

function hexWithAlpha(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return hex;
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha)).toFixed(2)})`;
}

function buildStrokeOffsets(w: number) {
  if (w <= 0) return [];
  if (w <= 2) {
    return [
      [-w, 0],
      [w, 0],
      [0, -w],
      [0, w],
    ];
  }
  return [
    [-w, 0],
    [w, 0],
    [0, -w],
    [0, w],
    [-w * 0.72, -w * 0.72],
    [w * 0.72, -w * 0.72],
    [-w * 0.72, w * 0.72],
    [w * 0.72, w * 0.72],
  ];
}

export function TextStudioModal({
  visible,
  initialTab,
  onChangeTab,
  onClose,
  theme,
  sliderStyles,
  planId,
  onRequestUpgrade,
  activeOv,
  totalDuration,
  overlayFontStyle,
  overlayFontSize,
  overlayColor,
  overlayBgStyle,
  overlayPosY,
  overlayRotationDeg,
  overlayShadow,
  onSelectFontStyle,
  onSelectFontSize,
  onSelectColor,
  onSelectBgStyle,
  onSelectPosY,
  onSelectRotationDeg,
  onSelectShadow,
  onApplyPatch,
  onUpdateOverlay,
  onDuplicateOverlay,
  captions,
  captionHighlightHex,
  onChangeHighlightHex,
  onPatchCaptions,
  onToggleWord,
  onRestoreAllWords,
  renderColorBoard,
}: TextStudioModalProps): React.JSX.Element {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [previewTextSize, setPreviewTextSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [backdrop, setBackdrop] = useState<PreviewBackdropId>('dark');
  const [replayNonce, setReplayNonce] = useState(0);
  const [activeCaptionIdx, setActiveCaptionIdx] = useState(1);

  // Live animation values for Motion preview
  const animScale = useRef(new Animated.Value(1)).current;
  const animScaleX = useRef(new Animated.Value(1)).current;
  const animScaleY = useRef(new Animated.Value(1)).current;
  const animOpacity = useRef(new Animated.Value(1)).current;
  const animTX = useRef(new Animated.Value(0)).current;
  const animTY = useRef(new Animated.Value(0)).current;
  const animRot = useRef(new Animated.Value(0)).current;
  const [typewriterCount, setTypewriterCount] = useState<number | null>(null);

  const animIn = activeOv?.animation ?? 'none';
  const animOut = activeOv?.animation_out ?? 'none';
  const animLoop = activeOv?.animation_loop ?? 'none';
  const animDurMs = Math.max(180, Math.round((activeOv?.animation_duration_sec ?? 0.45) * 1000));

  useEffect(() => {
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    if (!visible || proc?.env?.JEST_WORKER_ID !== undefined) return;

    animScale.setValue(1);
    animScaleX.setValue(1);
    animScaleY.setValue(1);
    animOpacity.setValue(1);
    animTX.setValue(0);
    animTY.setValue(0);
    animRot.setValue(0);
    setTypewriterCount(null);

    let typeTimer: ReturnType<typeof setInterval> | undefined;
    let outTimer: ReturnType<typeof setTimeout> | undefined;
    let activeLoop: Animated.CompositeAnimation | undefined;

    // 1. IN ANIMATION
    if (animIn === 'typewriter') {
      const fullLen = (activeOv?.text || 'CutClip Studio').length;
      let idx = 1;
      setTypewriterCount(1);
      const stepMs = Math.max(28, Math.round(animDurMs / Math.max(1, fullLen)));
      typeTimer = setInterval(() => {
        idx += 1;
        if (idx >= fullLen) {
          setTypewriterCount(null);
          if (typeTimer) clearInterval(typeTimer);
        } else {
          setTypewriterCount(idx);
        }
      }, stepMs);
    } else if (animIn === 'pop' || animIn === 'elastic_zoom' || animIn === 'expand_in') {
      animScale.setValue(0.35);
      animOpacity.setValue(0);
      Animated.parallel([
        Animated.spring(animScale, { toValue: 1, friction: 4.5, tension: 140, useNativeDriver: true }),
        Animated.timing(animOpacity, { toValue: 1, duration: Math.min(220, animDurMs), useNativeDriver: true }),
      ]).start();
    } else if (animIn === 'fade' || animIn === 'blur_in') {
      animOpacity.setValue(0);
      animScale.setValue(0.94);
      Animated.parallel([
        Animated.timing(animOpacity, { toValue: 1, duration: animDurMs, useNativeDriver: true }),
        Animated.timing(animScale, { toValue: 1, duration: animDurMs, useNativeDriver: true }),
      ]).start();
    } else if (animIn === 'kinetic_drop' || animIn === 'drop_bounce') {
      animTY.setValue(-34);
      animScale.setValue(1.25);
      Animated.parallel([
        Animated.spring(animTY, { toValue: 0, friction: animIn === 'drop_bounce' ? 3.5 : 5, tension: 130, useNativeDriver: true }),
        Animated.spring(animScale, { toValue: 1, friction: 5, tension: 130, useNativeDriver: true }),
      ]).start();
    } else if (animIn === 'slide_up') {
      animTY.setValue(28);
      animOpacity.setValue(0);
      Animated.parallel([
        Animated.timing(animTY, { toValue: 0, duration: animDurMs, useNativeDriver: true }),
        Animated.timing(animOpacity, { toValue: 1, duration: Math.min(260, animDurMs), useNativeDriver: true }),
      ]).start();
    } else if (animIn === 'slide_down') {
      animTY.setValue(-28);
      animOpacity.setValue(0);
      Animated.parallel([
        Animated.timing(animTY, { toValue: 0, duration: animDurMs, useNativeDriver: true }),
        Animated.timing(animOpacity, { toValue: 1, duration: Math.min(260, animDurMs), useNativeDriver: true }),
      ]).start();
    } else if (animIn === 'slide_left') {
      animTX.setValue(44);
      animOpacity.setValue(0);
      Animated.parallel([
        Animated.timing(animTX, { toValue: 0, duration: animDurMs, useNativeDriver: true }),
        Animated.timing(animOpacity, { toValue: 1, duration: Math.min(260, animDurMs), useNativeDriver: true }),
      ]).start();
    } else if (animIn === 'slide_right') {
      animTX.setValue(-44);
      animOpacity.setValue(0);
      Animated.parallel([
        Animated.timing(animTX, { toValue: 0, duration: animDurMs, useNativeDriver: true }),
        Animated.timing(animOpacity, { toValue: 1, duration: Math.min(260, animDurMs), useNativeDriver: true }),
      ]).start();
    } else if (animIn === 'roll_in' || animIn === 'swing_in') {
      animTX.setValue(animIn === 'swing_in' ? 0 : -34);
      animRot.setValue(-18);
      animScale.setValue(0.72);
      Animated.parallel([
        Animated.spring(animTX, { toValue: 0, friction: 6, tension: 110, useNativeDriver: true }),
        Animated.spring(animRot, { toValue: 0, friction: 6, tension: 110, useNativeDriver: true }),
        Animated.spring(animScale, { toValue: 1, friction: 6, tension: 110, useNativeDriver: true }),
      ]).start();
    } else if (animIn === 'bounce') {
      animTY.setValue(-24);
      Animated.spring(animTY, { toValue: 0, friction: 3.5, tension: 150, useNativeDriver: true }).start();
    } else if (animIn === 'tracking' || animIn === 'glitch_in') {
      animScaleX.setValue(0.8);
      animOpacity.setValue(0);
      Animated.parallel([
        Animated.timing(animScaleX, { toValue: 1, duration: animDurMs, useNativeDriver: true }),
        Animated.timing(animOpacity, { toValue: 1, duration: animDurMs, useNativeDriver: true }),
      ]).start();
    }

    // 2. OUT ANIMATION PREVIEW (plays exit then resets cleanly)
    if (animOut !== 'none') {
      outTimer = setTimeout(() => {
        const exitAnims: Animated.CompositeAnimation[] = [];
        if (animOut === 'fade_out' || animOut === 'dissolve_out') {
          exitAnims.push(Animated.timing(animOpacity, { toValue: 0, duration: animDurMs, useNativeDriver: true }));
        } else if (animOut === 'pop_out' || animOut === 'zoom_out' || animOut === 'shrink_out') {
          exitAnims.push(
            Animated.timing(animScale, { toValue: 0.25, duration: animDurMs, useNativeDriver: true }),
            Animated.timing(animOpacity, { toValue: 0, duration: animDurMs, useNativeDriver: true }),
          );
        } else if (animOut === 'slide_down_out' || animOut === 'slide_bounce_out') {
          exitAnims.push(
            Animated.timing(animTY, { toValue: 28, duration: animDurMs, useNativeDriver: true }),
            Animated.timing(animOpacity, { toValue: 0, duration: animDurMs, useNativeDriver: true }),
          );
        } else if (animOut === 'slide_up_out') {
          exitAnims.push(
            Animated.timing(animTY, { toValue: -28, duration: animDurMs, useNativeDriver: true }),
            Animated.timing(animOpacity, { toValue: 0, duration: animDurMs, useNativeDriver: true }),
          );
        } else if (animOut === 'wipe_out' || animOut === 'glitch_out') {
          exitAnims.push(
            Animated.timing(animTX, { toValue: 48, duration: animDurMs, useNativeDriver: true }),
            Animated.timing(animOpacity, { toValue: 0, duration: animDurMs, useNativeDriver: true }),
          );
        } else if (animOut === 'flip_out' || animOut === 'swing_out') {
          exitAnims.push(
            Animated.timing(animRot, { toValue: 18, duration: animDurMs, useNativeDriver: true }),
            Animated.timing(animScale, { toValue: 0.5, duration: animDurMs, useNativeDriver: true }),
            Animated.timing(animOpacity, { toValue: 0, duration: animDurMs, useNativeDriver: true }),
          );
        }
        if (exitAnims.length > 0) {
          Animated.parallel(exitAnims).start(() => {
            animScale.setValue(1);
            animOpacity.setValue(1);
            animTX.setValue(0);
            animTY.setValue(0);
            animRot.setValue(0);
          });
        }
      }, 280);
    }

    // 3. LOOP ANIMATION
    if (animLoop === 'pulse' || animLoop === 'zoom_pulse') {
      activeLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(animScale, { toValue: animLoop === 'zoom_pulse' ? 1.15 : 1.09, duration: 360, useNativeDriver: true }),
          Animated.timing(animScale, { toValue: 1.0, duration: 360, useNativeDriver: true }),
        ]),
      );
    } else if (animLoop === 'heartbeat') {
      activeLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(animScale, { toValue: 1.13, duration: 150, useNativeDriver: true }),
          Animated.timing(animScale, { toValue: 1.0, duration: 150, useNativeDriver: true }),
          Animated.timing(animScale, { toValue: 1.08, duration: 150, useNativeDriver: true }),
          Animated.timing(animScale, { toValue: 1.0, duration: 450, useNativeDriver: true }),
        ]),
      );
    } else if (animLoop === 'wave_float') {
      activeLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(animTY, { toValue: -6, duration: 550, useNativeDriver: true }),
          Animated.timing(animTY, { toValue: 6, duration: 550, useNativeDriver: true }),
        ]),
      );
    } else if (animLoop === 'bounce_loop') {
      activeLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(animTY, { toValue: -10, duration: 240, useNativeDriver: true }),
          Animated.timing(animTY, { toValue: 0, duration: 260, useNativeDriver: true }),
        ]),
      );
    } else if (animLoop === 'rubber_band') {
      activeLoop = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(animScaleX, { toValue: 1.14, duration: 220, useNativeDriver: true }),
            Animated.timing(animScaleY, { toValue: 0.9, duration: 220, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(animScaleX, { toValue: 0.94, duration: 220, useNativeDriver: true }),
            Animated.timing(animScaleY, { toValue: 1.08, duration: 220, useNativeDriver: true }),
          ]),
          Animated.parallel([
            Animated.timing(animScaleX, { toValue: 1, duration: 220, useNativeDriver: true }),
            Animated.timing(animScaleY, { toValue: 1, duration: 220, useNativeDriver: true }),
          ]),
        ]),
      );
    } else if (animLoop === 'tilt_swing') {
      activeLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(animRot, { toValue: -6, duration: 420, useNativeDriver: true }),
          Animated.timing(animRot, { toValue: 6, duration: 420, useNativeDriver: true }),
        ]),
      );
    } else if (animLoop === 'vibrate' || animLoop === 'glitch_flicker') {
      activeLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(animTX, { toValue: -2.5, duration: 55, useNativeDriver: true }),
          Animated.timing(animTX, { toValue: 2.5, duration: 55, useNativeDriver: true }),
          Animated.timing(animTX, { toValue: 0, duration: 120, useNativeDriver: true }),
        ]),
      );
    } else if (animLoop === 'neon_flash' || animLoop === 'shimmer' || animLoop === 'flicker') {
      activeLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(animOpacity, { toValue: 0.45, duration: animLoop === 'flicker' ? 120 : 350, useNativeDriver: true }),
          Animated.timing(animOpacity, { toValue: 1.0, duration: animLoop === 'flicker' ? 120 : 350, useNativeDriver: true }),
        ]),
      );
    }

    activeLoop?.start();

    return () => {
      if (typeTimer) clearInterval(typeTimer);
      if (outTimer) clearTimeout(outTimer);
      activeLoop?.stop();
    };
  }, [
    visible,
    animIn,
    animOut,
    animLoop,
    animDurMs,
    replayNonce,
    activeOv?.text,
    animScale,
    animScaleX,
    animScaleY,
    animOpacity,
    animTX,
    animTY,
    animRot,
  ]);

  // Cycle active word in Caption live preview
  useEffect(() => {
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    if (!visible || initialTab !== 'captions' || proc?.env?.JEST_WORKER_ID !== undefined) return;
    const timer = setInterval(() => {
      setActiveCaptionIdx(prev => (prev + 1) % 4);
    }, 650);
    return () => clearInterval(timer);
  }, [visible, initialTab]);

  const tabs: Array<{ id: TextStudioTabId; label: string; icon: StudioIconName }> = [
    { id: 'style', label: 'Styles', icon: 'sparkles' },
    { id: 'animate', label: 'Motion', icon: 'animate' },
    { id: 'captions', label: 'Captions', icon: 'film' },
    { id: 'settings', label: 'Settings', icon: 'settings' },
  ];

  const handleHeaderReset = () => {
    if (initialTab === 'style') {
      onSelectFontStyle('bold_sans');
      onSelectBgStyle('none');
      onSelectColor('#ffffff');
      onSelectShadow(false);
      onApplyPatch({
        style_preset_id: undefined,
        font_style: 'bold_sans',
        bg_style: 'none',
        style: 'none',
        color_hex: '#ffffff',
        gradient_colors: undefined,
        gradient_angle: 0,
        stroke_width: 0,
        stroke_color: undefined,
        outer_stroke_width: 0,
        outer_stroke_color: undefined,
        glow_intensity: 0,
        glow_color: undefined,
        extrude_depth: 0,
        extrude_color: undefined,
        glitch_offset: 0,
        shadow: false,
        shadow_blur: 0,
        shadow_opacity: 0,
        shadow_offset_x: 0,
        shadow_offset_y: 0,
        label_color: undefined,
        label_opacity: undefined,
        label_border_color: undefined,
        label_border_width: 0,
        pill_radius: undefined,
        label_padding_x: undefined,
      });
    } else if (initialTab === 'animate' && activeOv) {
      onUpdateOverlay(activeOv.overlay_id, {
        animation: 'none',
        animation_out: 'none',
        animation_loop: 'none',
        animation_duration_sec: 0.5,
      });
    } else if (initialTab === 'settings') {
      onSelectFontSize(15);
      onSelectPosY(16);
      onSelectRotationDeg(0);
      onApplyPatch({
        opacity: 1.0,
        font_size: 15,
        align: 'center',
        text_case: 'none',
        letter_spacing: 0,
        line_height_mult: 1.25,
        rotation_deg: 0,
        x_pct: 50,
      });
    } else if (initialTab === 'captions') {
      onChangeHighlightHex('#fde047');
      onPatchCaptions({
        template_id: 'hormozi_punch',
        highlight_color: '#fde047',
        text_color: '#ffffff',
        font_size: 14,
        uppercase: false,
        words_per_line: 6,
      });
    }
  };

  // Live preview styling for Text Overlay
  const rawText = activeOv?.text || 'CutClip Studio';
  const textCase = activeOv?.text_case ?? 'none';
  const casedText =
    textCase === 'uppercase'
      ? rawText.toUpperCase()
      : textCase === 'lowercase'
        ? rawText.toLowerCase()
        : rawText;
  const displayText =
    typewriterCount !== null ? `${casedText.slice(0, typewriterCount)}▏` : casedText;
  const fontStyle = activeOv?.font_style ?? overlayFontStyle;
  const fontSize = Math.min(28, activeOv?.font_size ?? overlayFontSize);
  const bgStyle = activeOv?.bg_style ?? overlayBgStyle;
  const colorHex = activeOv?.color_hex ?? overlayColor;
  const gradColors = activeOv?.gradient_colors;
  const gradAngle = activeOv?.gradient_angle ?? 0;
  const strokeW = activeOv?.stroke_width ?? 0;
  const strokeCol = activeOv?.stroke_color ?? '#020617';
  const outerStrokeW = activeOv?.outer_stroke_width ?? 0;
  const outerStrokeCol = activeOv?.outer_stroke_color ?? '#ffffff';
  const extrudeDepth = activeOv?.extrude_depth ?? 0;
  const extrudeCol = activeOv?.extrude_color ?? '#dc2626';
  const glitchOff = activeOv?.glitch_offset ?? 0;
  const glowInt = activeOv?.glow_intensity ?? 0;
  const glowCol = activeOv?.glow_color ?? colorHex;
  const shadowOn = activeOv?.shadow ?? overlayShadow;
  const shadowCol = activeOv?.shadow_color
    ? hexWithAlpha(activeOv.shadow_color, activeOv.shadow_opacity ?? 0.85)
    : 'rgba(0,0,0,0.85)';
  const shadowBlur = activeOv?.shadow_blur ?? 5;
  const shadowOx = activeOv?.shadow_offset_x ?? 0;
  const shadowOy = activeOv?.shadow_offset_y ?? 2;
  const letterSpacing = activeOv?.letter_spacing ?? 0;
  const lineHeight = activeOv?.line_height_mult
    ? Math.round(fontSize * activeOv.line_height_mult)
    : undefined;
  const align = activeOv?.align ?? 'center';
  const opacity = activeOv?.opacity ?? 1.0;
  const rotDeg = activeOv?.rotation_deg ?? overlayRotationDeg;
  const labelBg =
    bgStyle === 'none'
      ? 'transparent'
      : activeOv?.label_color
        ? hexWithAlpha(activeOv.label_color, activeOv.label_opacity ?? 0.88)
        : bgStyle === 'glass'
          ? 'rgba(255,255,255,0.18)'
          : bgStyle === 'highlight_pop'
            ? '#facc15'
            : 'rgba(2,6,23,0.82)';

  const textStyleObj = {
    color: !activeOv?.label_color && bgStyle === 'highlight_pop' ? '#090d16' : colorHex,
    fontSize,
    lineHeight,
    textAlign: align,
    letterSpacing,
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
  };

  const strokeOffsets = buildStrokeOffsets(strokeW);
  const outerOffsets = buildStrokeOffsets(outerStrokeW);
  const extrudeSteps =
    extrudeDepth > 0
      ? Array.from({ length: Math.min(6, Math.round(extrudeDepth)) }, (_, i) => Math.min(6, Math.round(extrudeDepth)) - i)
      : [];
  const gradCoords =
    gradAngle === 45
      ? { x1: '0', y1: '1', x2: '1', y2: '0' }
      : gradAngle === 90
        ? { x1: '0', y1: '0', x2: '0', y2: '1' }
        : gradAngle === 135
          ? { x1: '0', y1: '0', x2: '1', y2: '1' }
          : { x1: '0', y1: '0', x2: '1', y2: '0' };

  const activeBackdropBg = PREVIEW_BACKDROPS.find(b => b.id === backdrop)?.bg ?? '#070b14';
  const activeTitle =
    initialTab === 'style'
      ? 'Text Styles'
      : initialTab === 'settings'
        ? 'Text Settings'
        : initialTab === 'animate'
          ? 'Text Motion'
          : 'Auto Captions';

  const capTpl = captions.template_id;
  const capHl = captions.highlight_color ?? captionHighlightHex;
  const capBaseCol = captions.text_color ?? '#ffffff';
  const capWords = (
    captions.words.slice(0, 4).length > 0
      ? captions.words.slice(0, 4).map(w => w.text)
      : ['WATCH', 'THIS', 'VIRAL', 'CLIP']
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        {/* Top Navigation Header */}
        <View style={styles.header}>
          <Pressable testID="text-studio-back-btn" onPress={onClose} style={styles.backBtn}>
            <StudioIcon name="prev" size={16} color={theme.textPrimary} />
            <Text style={styles.backText}>Back</Text>
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle}>{activeTitle}</Text>
            <Text style={styles.headerSub}>
              {initialTab === 'captions'
                ? `${capTpl.replace(/_/g, ' ')} · ${Math.round(captions.position_y_pct)}% Y`
                : `${Math.round(fontSize)}px · ${Math.round(opacity * 100)}%`}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              testID="text-studio-reset-btn"
              onPress={handleHeaderReset}
              style={styles.headerResetBtn}
              accessibilityLabel="Reset current tab"
            >
              <StudioIcon name="refresh" size={14} color={theme.textSecondary} />
            </Pressable>
            <Pressable testID="text-studio-done-btn" onPress={onClose} style={styles.doneBtn}>
              <Text style={styles.doneText}>Done</Text>
            </Pressable>
          </View>
        </View>

        {/* Live Video-Style Preview Canvas */}
        <View style={[styles.previewStage, { backgroundColor: activeBackdropBg }]}>
          {/* Top Stage Overlay Controls: Telemetry + Backdrop Swatches */}
          <View style={styles.stageTopHud}>
            <View style={styles.stageBadge}>
              <Text style={styles.stageBadgeText}>
                {initialTab === 'animate'
                  ? `In: ${animIn} · Loop: ${animLoop}`
                  : initialTab === 'captions'
                    ? 'LIVE CAPTIONS'
                    : 'LIVE PREVIEW'}
              </Text>
            </View>
            <View style={styles.backdropRow}>
              {initialTab === 'animate' && (
                <Pressable
                  testID="text-studio-replay-motion"
                  onPress={() => setReplayNonce(n => n + 1)}
                  style={styles.replayBtn}
                >
                  <Text style={styles.replayText}>↻ Replay</Text>
                </Pressable>
              )}
              {PREVIEW_BACKDROPS.map(b => (
                <Pressable
                  key={b.id}
                  testID={`preview-backdrop-${b.id}`}
                  onPress={() => setBackdrop(b.id)}
                  style={[
                    styles.backdropDot,
                    { backgroundColor: b.swatch },
                    backdrop === b.id && styles.backdropDotActive,
                  ]}
                />
              ))}
            </View>
          </View>

          {initialTab === 'captions' ? (
            <View
              style={[
                styles.captionPreviewBox,
                (capTpl === 'high_contrast_fb' || capTpl === 'karaoke_pill' || capTpl === 'box_highlight') && {
                  backgroundColor: 'rgba(2,6,23,0.88)',
                  borderRadius: 10,
                },
                capTpl === 'tape_callout' && {
                  backgroundColor: '#facc15',
                  borderColor: '#020617',
                  borderWidth: 1.5,
                  transform: [{ rotate: '-2deg' }],
                },
                capTpl === 'glass_sub' && {
                  backgroundColor: 'rgba(255,255,255,0.16)',
                  borderColor: 'rgba(255,255,255,0.38)',
                  borderWidth: 1,
                  borderRadius: 99,
                },
                capTpl === 'corporate_clean' && {
                  borderLeftWidth: 3,
                  borderLeftColor: capHl,
                  backgroundColor: 'rgba(2,6,23,0.75)',
                },
              ]}
            >
              <Text style={[styles.captionPreviewLine, { textAlign: captions.align ?? 'center' }]}>
                {capWords.map((word, idx) => {
                  const isActive = idx === activeCaptionIdx;
                  const str = captions.uppercase ? word.toUpperCase() : word;
                  return (
                    <Text
                      key={`${word}_${idx}`}
                      style={{
                        color: isActive
                          ? capTpl === 'karaoke_pill' || capTpl === 'box_highlight'
                            ? '#090d16'
                            : capTpl === 'tape_callout'
                              ? '#dc2626'
                              : capHl
                          : capTpl === 'tape_callout'
                            ? '#090d16'
                            : capBaseCol,
                        backgroundColor:
                          isActive && (capTpl === 'karaoke_pill' || capTpl === 'box_highlight')
                            ? capHl
                            : 'transparent',
                        fontSize: Math.min(22, captions.font_size ?? 15),
                        fontWeight: '900',
                        fontFamily:
                          capTpl === 'cream_serif'
                            ? 'serif'
                            : capTpl === 'mono_type'
                              ? 'monospace'
                              : undefined,
                        textDecorationLine:
                          isActive && capTpl === 'underline_sweep' ? 'underline' : 'none',
                      }}
                    >
                      {str}{' '}
                    </Text>
                  );
                })}
              </Text>
            </View>
          ) : (
            <Animated.View
              style={[
                styles.livePill,
                {
                  opacity: Animated.multiply(animOpacity, opacity),
                  backgroundColor: labelBg,
                  borderRadius: activeOv?.pill_radius ?? 8,
                  borderColor: activeOv?.label_border_color ?? 'rgba(255,255,255,0.14)',
                  borderWidth: activeOv?.label_border_width ?? (bgStyle !== 'none' ? 1 : 0),
                  paddingHorizontal: activeOv?.label_padding_x ?? 14,
                  paddingVertical: activeOv?.label_padding_y ?? 7,
                  transform: [
                    { translateX: animTX },
                    { translateY: animTY },
                    { scale: animScale },
                    { scaleX: animScaleX },
                    { scaleY: animScaleY },
                    {
                      rotate: animRot.interpolate({
                        inputRange: [-45, 45],
                        outputRange: [`${rotDeg - 45}deg`, `${rotDeg + 45}deg`],
                      }),
                    },
                  ],
                },
              ]}
            >
              <View
                style={{ position: 'relative', alignItems: 'center' }}
                onLayout={e => {
                  const { width, height } = e.nativeEvent.layout;
                  if (Math.abs(width - previewTextSize.w) > 1 || Math.abs(height - previewTextSize.h) > 1) {
                    setPreviewTextSize({ w: width, h: height });
                  }
                }}
              >
                {extrudeSteps.map(step => (
                  <Text
                    key={`p_ext_${step}`}
                    style={[
                      textStyleObj,
                      {
                        position: 'absolute',
                        color: extrudeCol,
                        transform: [{ translateX: step * 1.1 }, { translateY: step * 1.1 }],
                      },
                    ]}
                  >
                    {displayText}
                  </Text>
                ))}
                {glitchOff > 0 && (
                  <>
                    <Text
                      style={[
                        textStyleObj,
                        {
                          position: 'absolute',
                          color: '#22d3ee',
                          opacity: 0.85,
                          transform: [{ translateX: -glitchOff }, { translateY: -glitchOff * 0.35 }],
                        },
                      ]}
                    >
                      {displayText}
                    </Text>
                    <Text
                      style={[
                        textStyleObj,
                        {
                          position: 'absolute',
                          color: '#f43f5e',
                          opacity: 0.85,
                          transform: [{ translateX: glitchOff }, { translateY: glitchOff * 0.35 }],
                        },
                      ]}
                    >
                      {displayText}
                    </Text>
                  </>
                )}
                {outerOffsets.map(([dx, dy], idx) => (
                  <Text
                    key={`p_out_${idx}`}
                    style={[
                      textStyleObj,
                      {
                        position: 'absolute',
                        color: outerStrokeCol,
                        transform: [{ translateX: dx }, { translateY: dy }],
                      },
                    ]}
                  >
                    {displayText}
                  </Text>
                ))}
                {strokeOffsets.map(([dx, dy], idx) => (
                  <Text
                    key={`p_st_${idx}`}
                    style={[
                      textStyleObj,
                      {
                        position: 'absolute',
                        color: strokeCol,
                        transform: [{ translateX: dx }, { translateY: dy }],
                      },
                    ]}
                  >
                    {displayText}
                  </Text>
                ))}
                <Text
                  style={[
                    textStyleObj,
                    gradColors && previewTextSize.w > 0 ? { opacity: 0 } : undefined,
                    glowInt > 0
                      ? { textShadowColor: glowCol, textShadowRadius: glowInt, textShadowOffset: { width: 0, height: 0 } }
                      : shadowOn
                        ? { textShadowColor: shadowCol, textShadowRadius: shadowBlur, textShadowOffset: { width: shadowOx, height: shadowOy } }
                        : undefined,
                  ]}
                >
                  {displayText}
                </Text>
                {gradColors && previewTextSize.w > 0 && previewTextSize.h > 0 && (
                  <Svg
                    pointerEvents="none"
                    width={Math.ceil(previewTextSize.w)}
                    height={Math.ceil(previewTextSize.h)}
                    style={StyleSheet.absoluteFill}
                  >
                    <Defs>
                      <LinearGradient
                        id="modal_preview_grad"
                        x1={gradCoords.x1}
                        y1={gradCoords.y1}
                        x2={gradCoords.x2}
                        y2={gradCoords.y2}
                      >
                        <Stop offset="0" stopColor={gradColors[0]} />
                        <Stop offset="1" stopColor={gradColors[1]} />
                      </LinearGradient>
                    </Defs>
                    <SvgText
                      x={previewTextSize.w / 2}
                      y={previewTextSize.h * 0.78}
                      textAnchor="middle"
                      fontSize={fontSize}
                      fontWeight={textStyleObj.fontWeight}
                      fontStyle={textStyleObj.fontStyle}
                      letterSpacing={letterSpacing}
                      fill="url(#modal_preview_grad)"
                    >
                      {displayText}
                    </SvgText>
                  </Svg>
                )}
              </View>
            </Animated.View>
          )}

          {activeOv && initialTab !== 'captions' && (
            <TextInput
              testID="text-studio-inline-input"
              value={activeOv.text}
              onChangeText={txt => onUpdateOverlay(activeOv.overlay_id, { text: txt })}
              placeholder="Edit text..."
              placeholderTextColor={theme.textMuted}
              style={styles.inlineTextInput}
            />
          )}
        </View>

        {/* Clean Tab Switcher */}
        <View style={styles.tabBar}>
          {tabs.map(t => {
            const active = initialTab === t.id;
            const locked =
              (t.id === 'style' || t.id === 'animate') && !hasPlanAccess(planId, 'text_styles_pro');
            return (
              <Pressable
                key={t.id}
                testID={`text-subtab-${t.id}`}
                onPress={() => {
                  if (locked) {
                    onRequestUpgrade?.('text_styles_pro', `Creative Text ${t.label}`);
                    return;
                  }
                  onChangeTab(t.id);
                }}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <StudioIcon name={t.icon} size={13} color={active ? '#ffffff' : theme.textSecondary} />
                <Text style={[styles.tabText, active && styles.tabTextActive]}>
                  {t.label}{locked ? ' 🔒' : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Full-Height Vertical Scroll Body */}
        <ScrollView
          testID="text-studio-vertical-scroll"
          style={styles.scrollPane}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator
          keyboardShouldPersistTaps="handled"
        >
          {initialTab === 'style' && (
            <TextStyleStudio
              theme={theme}
              sliderStyles={sliderStyles}
              activeOv={activeOv}
              overlayFontStyle={overlayFontStyle}
              overlayColor={overlayColor}
              overlayBgStyle={overlayBgStyle}
              overlayShadow={overlayShadow}
              onSelectFontStyle={onSelectFontStyle}
              onSelectColor={onSelectColor}
              onSelectBgStyle={onSelectBgStyle}
              onSelectShadow={onSelectShadow}
              onApplyPatch={onApplyPatch}
              renderColorBoard={renderColorBoard}
            />
          )}

          {initialTab === 'settings' && (
            <TextSettingsTab
              theme={theme}
              sliderStyles={sliderStyles}
              activeOv={activeOv}
              totalDuration={totalDuration}
              overlayFontSize={overlayFontSize}
              overlayPosY={overlayPosY}
              overlayRotationDeg={overlayRotationDeg}
              onSelectFontSize={onSelectFontSize}
              onSelectPosY={onSelectPosY}
              onSelectRotationDeg={onSelectRotationDeg}
              onApplyPatch={onApplyPatch}
            />
          )}

          {initialTab === 'animate' && (
            <TextMotionTab
              theme={theme}
              sliderStyles={sliderStyles}
              activeOv={activeOv}
              totalDuration={totalDuration}
              onUpdateOverlay={(id, patch) => {
                if (id === '__new__') {
                  onApplyPatch(patch);
                } else {
                  onUpdateOverlay(id, patch);
                }
              }}
              onDuplicateOverlay={onDuplicateOverlay}
            />
          )}

          {initialTab === 'captions' && (
            <TextCaptionsTab
              theme={theme}
              sliderStyles={sliderStyles}
              captions={captions}
              captionHighlightHex={captionHighlightHex}
              onChangeHighlightHex={onChangeHighlightHex}
              onPatchCaptions={onPatchCaptions}
              onToggleWord={onToggleWord}
              onRestoreAllWords={onRestoreAllWords}
              renderColorBoard={renderColorBoard}
            />
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

function createStyles(t: ThemePalette) {
  const topPad = Platform.OS === 'ios' ? 52 : (StatusBar.currentHeight ?? 24) + 10;
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: t.bg,
      paddingTop: topPad,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    backBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: t.surfaceSubtle,
    },
    backText: {
      color: t.textPrimary,
      fontSize: 12,
      fontWeight: '700',
    },
    headerCenter: {
      alignItems: 'center',
    },
    headerTitle: {
      color: t.textPrimary,
      fontSize: 15,
      fontWeight: '800',
    },
    headerSub: {
      color: t.textMuted,
      fontSize: 10,
      fontWeight: '600',
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    headerResetBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    doneBtn: {
      paddingHorizontal: 13,
      paddingVertical: 6,
      borderRadius: 99,
      backgroundColor: t.primary,
    },
    doneText: {
      color: '#ffffff',
      fontSize: 12,
      fontWeight: '800',
    },
    previewStage: {
      marginHorizontal: 14,
      marginTop: 10,
      marginBottom: 10,
      minHeight: 142,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: 12,
      gap: 10,
    },
    stageTopHud: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    stageBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 99,
      backgroundColor: 'rgba(2,6,23,0.65)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.14)',
    },
    stageBadgeText: {
      color: '#cbd5e1',
      fontSize: 9,
      fontWeight: '800',
      letterSpacing: 0.4,
    },
    backdropRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    replayBtn: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 99,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primary,
    },
    replayText: {
      color: t.primary,
      fontSize: 9,
      fontWeight: '800',
    },
    backdropDot: {
      width: 14,
      height: 14,
      borderRadius: 7,
      borderWidth: 1.5,
      borderColor: 'rgba(255,255,255,0.3)',
    },
    backdropDotActive: {
      borderColor: '#ffffff',
      transform: [{ scale: 1.2 }],
    },
    livePill: {
      alignItems: 'center',
      justifyContent: 'center',
    },
    captionPreviewBox: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 10,
      backgroundColor: 'rgba(15,23,42,0.72)',
    },
    captionPreviewLine: {
      fontSize: 16,
      fontWeight: '900',
    },
    inlineTextInput: {
      width: '100%',
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 9,
      backgroundColor: 'rgba(15,23,42,0.75)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.16)',
      color: '#f8fafc',
      fontSize: 13,
      fontWeight: '600',
      textAlign: 'center',
    },
    tabBar: {
      flexDirection: 'row',
      marginHorizontal: 14,
      marginBottom: 10,
      padding: 4,
      borderRadius: 11,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      gap: 4,
    },
    tabPill: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
      paddingVertical: 8,
      borderRadius: 8,
    },
    tabPillActive: {
      backgroundColor: t.primary,
    },
    tabText: {
      color: t.textSecondary,
      fontSize: 11,
      fontWeight: '800',
    },
    tabTextActive: {
      color: '#ffffff',
    },
    scrollPane: {
      flex: 1,
    },
    scrollContent: {
      paddingHorizontal: 14,
      paddingTop: 4,
      paddingBottom: 40,
      gap: 14,
    },
  });
}
