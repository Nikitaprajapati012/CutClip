import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop, Text as SvgText } from 'react-native-svg';
import {
  OVERLAY_COLOR_SWATCHES,
  OVERLAY_FONT_OPTIONS,
  TEXT_GRADIENT_PRESETS,
  TEXT_LABEL_SHAPES,
  TEXT_STYLE_CATEGORIES,
  TEXT_STYLE_COMBOS,
  type TextStyleCategory,
  type TextStyleCombo,
} from '../data/presets';
import type { ThemePalette } from '../theme/tokens';
import type { TextOverlayItem } from '../types/cutclip';
import { StudioIcon, type StudioIconName } from './StudioIcon';
import { StudioProgressSlider, type StudioSliderStyles } from './StudioProgressSlider';

export type TextStyleCategoryTab =
  | 'presets'
  | 'fill'
  | 'border'
  | 'effects'
  | 'shadow'
  | 'label'
  | 'font';

interface TextStyleStudioProps {
  theme: ThemePalette;
  sliderStyles: StudioSliderStyles;
  activeOv?: TextOverlayItem;
  overlayFontStyle: string;
  overlayColor: string;
  overlayBgStyle: string;
  overlayShadow: boolean;
  onSelectFontStyle: (fontStyle: string) => void;
  onSelectColor: (hex: string) => void;
  onSelectBgStyle: (bgStyle: string) => void;
  onSelectShadow: (enabled: boolean) => void;
  onApplyPatch: (patch: Partial<TextOverlayItem>) => void;
  renderColorBoard?: (opts: {
    testID: string;
    selectedHex?: string;
    onPickColor: (hex: string) => void;
    onClose: () => void;
  }) => React.JSX.Element;
}

const SHADOW_DIRECTION_PRESETS: Array<{
  id: string;
  label: string;
  blur: number;
  opacity: number;
  ox: number;
  oy: number;
}> = [
  { id: 'off', label: 'Off', blur: 0, opacity: 0, ox: 0, oy: 0 },
  { id: 'drop', label: 'Soft Drop', blur: 6, opacity: 0.78, ox: 0, oy: 3 },
  { id: 'glow', label: 'Glow', blur: 12, opacity: 0.9, ox: 0, oy: 0 },
  { id: 'offset_br', label: 'Offset ↘', blur: 4, opacity: 0.85, ox: 3, oy: 3 },
  { id: 'hard_3d', label: 'Hard 3D', blur: 0, opacity: 0.95, ox: 3, oy: 3 },
  { id: 'offset_tl', label: 'Top-Left ↖', blur: 5, opacity: 0.8, ox: -2, oy: -2 },
];

const GRADIENT_ANGLES: Array<{ id: number; label: string; x1: string; y1: string; x2: string; y2: string }> = [
  { id: 0, label: '→ 0°', x1: '0', y1: '0', x2: '1', y2: '0' },
  { id: 45, label: '↗ 45°', x1: '0', y1: '1', x2: '1', y2: '0' },
  { id: 90, label: '↓ 90°', x1: '0', y1: '0', x2: '0', y2: '1' },
  { id: 135, label: '↘ 135°', x1: '0', y1: '0', x2: '1', y2: '1' },
];

const STROKE_SWATCHES = ['#020617', '#ffffff', '#22d3ee', '#facc15', '#f472b6', '#ef4444', '#818cf8', '#34d399'];
const LABEL_SWATCHES = ['#090d16', '#ffffff', '#facc15', '#ef4444', '#3b82f6', '#7c3aed', '#10b981', '#f472b6'];
const EXTRUDE_SWATCHES = ['#dc2626', '#3b82f6', '#7c3aed', '#020617', '#ec4899', '#10b981', '#f59e0b'];

function resolveFontProps(fontStyle: string) {
  return {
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
}

function PresetSpecimenPreview({ combo }: { combo: TextStyleCombo }): React.JSX.Element {
  const fp = resolveFontProps(combo.fontStyle);
  const strokeW = combo.strokeWidth ?? 0;
  const strokeCol = combo.strokeColor ?? '#020617';
  const outerW = combo.outerStrokeWidth ?? 0;
  const outerCol = combo.outerStrokeColor ?? '#ffffff';
  const extrudeD = combo.extrudeDepth ?? 0;
  const extrudeCol = combo.extrudeColor ?? '#dc2626';
  const glitchOff = combo.glitchOffset ?? 0;
  const hasLabel = combo.bgStyle !== 'none';
  const labelBg = hasLabel ? combo.labelColor ?? combo.previewBg : 'transparent';
  const displaySample = combo.textCase === 'uppercase' ? combo.sample.toUpperCase() : combo.sample;

  return (
    <View style={[specimenStyles.stage, { backgroundColor: combo.previewBg }]}>
      <View
        style={[
          specimenStyles.pill,
          hasLabel && {
            backgroundColor: labelBg,
            borderRadius: combo.pillRadius ?? 6,
            borderColor: combo.labelBorderColor ?? combo.strokeColor ?? 'rgba(255,255,255,0.22)',
            borderWidth: combo.labelBorderWidth ?? (combo.bgStyle === 'cyber_frame' || combo.bgStyle === 'brutalist_box' || combo.bgStyle === 'block_3d' ? 1.2 : 0.8),
            paddingHorizontal: 7,
            paddingVertical: 3,
          },
          combo.bgStyle === 'block_3d' && {
            shadowColor: '#020617',
            shadowOffset: { width: 2, height: 2 },
            shadowOpacity: 0.9,
            shadowRadius: 0,
          },
        ]}
      >
        {combo.gradientColors ? (
          <Svg width={74} height={24} viewBox="0 0 74 24">
            <Defs>
              <LinearGradient
                id={`grad_${combo.id}`}
                x1="0"
                y1="0"
                x2={combo.gradientAngle === 90 ? '0' : '1'}
                y2={combo.gradientAngle === 90 ? '1' : '0'}
              >
                <Stop offset="0" stopColor={combo.gradientColors[0]} />
                <Stop offset="1" stopColor={combo.gradientColors[1]} />
              </LinearGradient>
            </Defs>
            {outerW > 0 && (
              <SvgText
                x="37"
                y="16"
                textAnchor="middle"
                fontSize="11"
                fontWeight={fp.fontWeight}
                fill="none"
                stroke={outerCol}
                strokeWidth={Math.min(4.2, outerW)}
              >
                {displaySample}
              </SvgText>
            )}
            {strokeW > 0 && (
              <SvgText
                x="37"
                y="16"
                textAnchor="middle"
                fontSize="11"
                fontWeight={fp.fontWeight}
                fill="none"
                stroke={strokeCol}
                strokeWidth={Math.min(2.5, strokeW)}
              >
                {displaySample}
              </SvgText>
            )}
            <SvgText
              x="37"
              y="16"
              textAnchor="middle"
              fontSize="11"
              fontWeight={fp.fontWeight}
              fill={`url(#grad_${combo.id})`}
            >
              {displaySample}
            </SvgText>
          </Svg>
        ) : (
          <View style={specimenStyles.textWrap}>
            {extrudeD > 0 &&
              [3, 2, 1].map(step => (
                <Text
                  key={`ex_${step}`}
                  numberOfLines={1}
                  style={[
                    specimenStyles.sampleText,
                    fp,
                    {
                      position: 'absolute',
                      color: extrudeCol,
                      letterSpacing: Math.min(1.4, combo.letterSpacing),
                      transform: [{ translateX: step * 0.8 }, { translateY: step * 0.8 }],
                    },
                  ]}
                >
                  {displaySample}
                </Text>
              ))}
            {glitchOff > 0 && (
              <>
                <Text
                  numberOfLines={1}
                  style={[
                    specimenStyles.sampleText,
                    fp,
                    {
                      position: 'absolute',
                      color: '#22d3ee',
                      opacity: 0.85,
                      letterSpacing: Math.min(1.4, combo.letterSpacing),
                      transform: [{ translateX: -1.6 }, { translateY: -0.5 }],
                    },
                  ]}
                >
                  {displaySample}
                </Text>
                <Text
                  numberOfLines={1}
                  style={[
                    specimenStyles.sampleText,
                    fp,
                    {
                      position: 'absolute',
                      color: '#f43f5e',
                      opacity: 0.85,
                      letterSpacing: Math.min(1.4, combo.letterSpacing),
                      transform: [{ translateX: 1.6 }, { translateY: 0.5 }],
                    },
                  ]}
                >
                  {displaySample}
                </Text>
              </>
            )}
            {outerW > 0 && !hasLabel && (
              <>
                {[
                  [-2, 0],
                  [2, 0],
                  [0, -2],
                  [0, 2],
                ].map(([dx, dy], i) => (
                  <Text
                    key={`out_${i}`}
                    numberOfLines={1}
                    style={[
                      specimenStyles.sampleText,
                      fp,
                      {
                        position: 'absolute',
                        color: outerCol,
                        letterSpacing: Math.min(1.4, combo.letterSpacing),
                        transform: [{ translateX: dx }, { translateY: dy }],
                      },
                    ]}
                  >
                    {displaySample}
                  </Text>
                ))}
              </>
            )}
            {strokeW > 0 && !hasLabel && (
              <>
                {[
                  [-1, 0],
                  [1, 0],
                  [0, -1],
                  [0, 1],
                ].map(([dx, dy], i) => (
                  <Text
                    key={`st_${i}`}
                    numberOfLines={1}
                    style={[
                      specimenStyles.sampleText,
                      fp,
                      {
                        position: 'absolute',
                        color: strokeCol,
                        letterSpacing: Math.min(1.4, combo.letterSpacing),
                        transform: [{ translateX: dx }, { translateY: dy }],
                      },
                    ]}
                  >
                    {displaySample}
                  </Text>
                ))}
              </>
            )}
            <Text
              numberOfLines={1}
              style={[
                specimenStyles.sampleText,
                fp,
                {
                  color: combo.color,
                  letterSpacing: Math.min(1.4, combo.letterSpacing),
                  ...(combo.shadow || combo.glowIntensity
                    ? {
                        textShadowColor: combo.glowColor ?? combo.shadowColor ?? 'rgba(0,0,0,0.85)',
                        textShadowRadius: combo.glowIntensity ?? combo.shadowBlur ?? 5,
                        textShadowOffset: {
                          width: combo.shadowOffsetX ?? 0,
                          height: combo.shadowOffsetY ?? (combo.glowIntensity ? 0 : 1),
                        },
                      }
                    : {}),
                },
              ]}
            >
              {displaySample}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

export function TextStyleStudio({
  theme,
  sliderStyles,
  activeOv,
  overlayFontStyle,
  overlayColor,
  overlayBgStyle,
  overlayShadow,
  onSelectFontStyle,
  onSelectColor,
  onSelectBgStyle,
  onSelectShadow,
  onApplyPatch,
  renderColorBoard,
}: TextStyleStudioProps): React.JSX.Element {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [catTab, setCatTab] = useState<TextStyleCategoryTab>('presets');
  const [presetCategory, setPresetCategory] = useState<TextStyleCategory>('All');
  const [pickerTarget, setPickerTarget] = useState<
    'text' | 'border' | 'outer_border' | 'glow' | 'extrude' | 'shadow' | 'label' | null
  >(null);

  const curColor = activeOv?.color_hex ?? overlayColor;
  const curGradient = activeOv?.gradient_colors;
  const curGradAngle = activeOv?.gradient_angle ?? 0;
  const curStrokeW = activeOv?.stroke_width ?? 0;
  const curStrokeCol = activeOv?.stroke_color ?? '#020617';
  const curOuterStrokeW = activeOv?.outer_stroke_width ?? 0;
  const curOuterStrokeCol = activeOv?.outer_stroke_color ?? '#ffffff';
  const curGlowIntensity = activeOv?.glow_intensity ?? 0;
  const curGlowColor = activeOv?.glow_color ?? '#22d3ee';
  const curExtrudeDepth = activeOv?.extrude_depth ?? 0;
  const curExtrudeColor = activeOv?.extrude_color ?? '#dc2626';
  const curGlitchOffset = activeOv?.glitch_offset ?? 0;
  const curShadowOn = activeOv?.shadow ?? overlayShadow;
  const curShadowCol = activeOv?.shadow_color ?? '#000000';
  const curShadowBlur = activeOv?.shadow_blur ?? 6;
  const curShadowOpacity = activeOv?.shadow_opacity ?? 0.8;
  const curShadowOx = activeOv?.shadow_offset_x ?? 0;
  const curShadowOy = activeOv?.shadow_offset_y ?? 2;
  const curShadowDist = Math.round(Math.hypot(curShadowOx, curShadowOy));
  const curBgStyle = activeOv?.bg_style ?? overlayBgStyle;
  const curLabelCol = activeOv?.label_color ?? '#090d16';
  const curLabelOpacity = activeOv?.label_opacity ?? 0.86;
  const curLabelBorderCol = activeOv?.label_border_color ?? '#ffffff';
  const curLabelBorderW = activeOv?.label_border_width ?? 0;
  const curLabelRadius = activeOv?.pill_radius ?? 8;
  const curLabelPadX = activeOv?.label_padding_x ?? 10;
  const curFontStyle = activeOv?.font_style ?? overlayFontStyle;
  const curPresetId = activeOv?.style_preset_id;

  const filteredCombos = useMemo(() => {
    if (presetCategory === 'All') return TEXT_STYLE_COMBOS;
    return TEXT_STYLE_COMBOS.filter(c => c.category === presetCategory);
  }, [presetCategory]);

  const handleResetStyle = () => {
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
  };

  const categoryTabs: Array<{ id: TextStyleCategoryTab; label: string; icon: StudioIconName; dot?: boolean }> = [
    { id: 'presets', label: 'Styles', icon: 'sparkles', dot: Boolean(curPresetId) },
    { id: 'fill', label: 'Fill', icon: 'filter', dot: Boolean(curGradient) },
    { id: 'border', label: 'Border', icon: 'crop', dot: curStrokeW > 0 || curOuterStrokeW > 0 },
    { id: 'effects', label: 'Glow & 3D', icon: 'animate', dot: curGlowIntensity > 0 || curExtrudeDepth > 0 || curGlitchOffset > 0 },
    { id: 'shadow', label: 'Shadow', icon: 'moon', dot: curShadowOn && curShadowOpacity > 0 },
    { id: 'label', label: 'Label', icon: 'film', dot: curBgStyle !== 'none' },
    { id: 'font', label: 'Font', icon: 'text', dot: curFontStyle !== 'bold_sans' },
  ];

  const toggleColorBoard = (
    target: 'text' | 'border' | 'outer_border' | 'glow' | 'extrude' | 'shadow' | 'label',
  ) => {
    setPickerTarget(prev => (prev === target ? null : target));
  };

  return (
    <View style={styles.container}>
      {/* Pro Category Dock */}
      <View style={styles.catBarRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.catTabsScroll}>
          {categoryTabs.map(tab => {
            const active = catTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                testID={`style-cat-${tab.id}`}
                onPress={() => {
                  setCatTab(tab.id);
                  setPickerTarget(null);
                }}
                style={[styles.catTabBtn, active && styles.catTabBtnActive]}
              >
                <StudioIcon name={tab.icon} size={12} color={active ? '#ffffff' : theme.textSecondary} />
                <Text style={[styles.catTabLabel, active && styles.catTabLabelActive]}>{tab.label}</Text>
                {tab.dot && <View style={[styles.activeDot, active && styles.activeDotOnActive]} />}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* 1. PRESETS / WORDART */}
      {catTab === 'presets' && (
        <View style={styles.sectionBody}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChipsRow}>
            {TEXT_STYLE_CATEGORIES.map(cat => {
              const active = presetCategory === cat;
              return (
                <Pressable
                  key={cat}
                  testID={`style-preset-cat-${cat.toLowerCase().replace(/[^a-z0-9]/g, '')}`}
                  onPress={() => setPresetCategory(cat)}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{cat}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.gridWrap3}>
            {filteredCombos.map(combo => {
              const active =
                curPresetId === combo.id ||
                (!curPresetId &&
                  curFontStyle === combo.fontStyle &&
                  curBgStyle === combo.bgStyle &&
                  curColor === combo.color);
              return (
                <Pressable
                  key={combo.id}
                  testID={`text-combo-${combo.id}`}
                  onPress={() => {
                    onSelectFontStyle(combo.fontStyle);
                    onSelectBgStyle(combo.bgStyle);
                    onSelectColor(combo.color);
                    onSelectShadow(combo.shadow ?? false);
                    onApplyPatch({
                      style_preset_id: combo.id,
                      font_style: combo.fontStyle,
                      bg_style: combo.bgStyle,
                      style: combo.bgStyle,
                      color_hex: combo.color,
                      gradient_colors: combo.gradientColors,
                      gradient_angle: combo.gradientAngle ?? 0,
                      letter_spacing: combo.letterSpacing,
                      shadow: combo.shadow ?? false,
                      shadow_color: combo.shadowColor ?? '#000000',
                      shadow_blur: combo.shadowBlur ?? (combo.shadow ? 6 : 0),
                      shadow_opacity: combo.shadowOpacity ?? (combo.shadow ? 0.8 : 0),
                      shadow_offset_x: combo.shadowOffsetX ?? 0,
                      shadow_offset_y: combo.shadowOffsetY ?? (combo.shadow ? 2 : 0),
                      stroke_color: combo.strokeColor,
                      stroke_width: combo.strokeWidth ?? 0,
                      outer_stroke_color: combo.outerStrokeColor,
                      outer_stroke_width: combo.outerStrokeWidth ?? 0,
                      glow_color: combo.glowColor,
                      glow_intensity: combo.glowIntensity ?? 0,
                      extrude_depth: combo.extrudeDepth ?? 0,
                      extrude_color: combo.extrudeColor,
                      glitch_offset: combo.glitchOffset ?? 0,
                      label_color: combo.labelColor,
                      label_opacity: combo.labelOpacity,
                      label_border_color: combo.labelBorderColor,
                      label_border_width: combo.labelBorderWidth ?? 0,
                      pill_radius: combo.pillRadius,
                      text_case: combo.textCase ?? 'none',
                    });
                  }}
                  style={[styles.presetCard, active && styles.presetCardActive]}
                >
                  <PresetSpecimenPreview combo={combo} />
                  <Text numberOfLines={1} style={[styles.presetLabel, active && styles.presetLabelActive]}>
                    {combo.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {/* 2. FILL & GRADIENT */}
      {catTab === 'fill' && (
        <View style={styles.sectionBody}>
          <Text style={styles.subLabel}>Solid Fill</Text>
          <View style={styles.swatchRow}>
            <Pressable
              testID="text-custom-color-btn"
              onPress={() => toggleColorBoard('text')}
              style={[
                styles.customSwatchBtn,
                { backgroundColor: curColor },
                pickerTarget === 'text' && styles.swatchActive,
              ]}
            >
              <Text style={styles.customPlusText}>+</Text>
            </Pressable>
            {OVERLAY_COLOR_SWATCHES.map(hex => {
              const active = !curGradient && curColor.toLowerCase() === hex.toLowerCase();
              return (
                <Pressable
                  key={hex}
                  testID={`text-color-${hex.replace('#', '')}`}
                  onPress={() => {
                    onSelectColor(hex);
                    onApplyPatch({ color_hex: hex, gradient_colors: undefined, style_preset_id: undefined });
                  }}
                  style={[styles.swatchBtn, { backgroundColor: hex }, active && styles.swatchActive]}
                />
              );
            })}
          </View>

          {pickerTarget === 'text' &&
            renderColorBoard?.({
              testID: 'text-shade-board',
              selectedHex: curColor,
              onPickColor: hex => {
                onSelectColor(hex);
                onApplyPatch({ color_hex: hex, gradient_colors: undefined, style_preset_id: undefined });
              },
              onClose: () => setPickerTarget(null),
            })}

          <View style={styles.rowBetween}>
            <Text style={styles.subLabel}>Gradient Fill ({TEXT_GRADIENT_PRESETS.length})</Text>
            {curGradient && (
              <View style={styles.angleRow}>
                {GRADIENT_ANGLES.map(ang => (
                  <Pressable
                    key={ang.id}
                    testID={`text-grad-angle-${ang.id}`}
                    onPress={() => onApplyPatch({ gradient_angle: ang.id })}
                    style={[styles.angleChip, curGradAngle === ang.id && styles.angleChipActive]}
                  >
                    <Text style={[styles.angleChipText, curGradAngle === ang.id && styles.angleChipTextActive]}>
                      {ang.label}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          <View style={styles.gridWrap4}>
            <Pressable
              testID="text-grad-none"
              onPress={() => onApplyPatch({ gradient_colors: undefined })}
              style={[styles.gradCard, !curGradient && styles.gradCardActive]}
            >
              <View style={[styles.gradPreviewBox, { backgroundColor: curColor }]}>
                <Text style={styles.gradNoneText}>Solid</Text>
              </View>
              <Text style={[styles.gradLabel, !curGradient && styles.presetLabelActive]}>None</Text>
            </Pressable>
            {TEXT_GRADIENT_PRESETS.map(g => {
              const active =
                Boolean(curGradient) && curGradient?.[0] === g.colors[0] && curGradient?.[1] === g.colors[1];
              const angCfg = GRADIENT_ANGLES.find(a => a.id === curGradAngle) ?? GRADIENT_ANGLES[0];
              return (
                <Pressable
                  key={g.id}
                  testID={`text-grad-${g.id}`}
                  onPress={() => {
                    onSelectColor(g.colors[0]);
                    onApplyPatch({
                      color_hex: g.colors[0],
                      gradient_colors: g.colors,
                      gradient_angle: curGradAngle,
                      style_preset_id: undefined,
                    });
                  }}
                  style={[styles.gradCard, active && styles.gradCardActive]}
                >
                  <Svg width={56} height={26} viewBox="0 0 56 26">
                    <Defs>
                      <LinearGradient
                        id={`sw_${g.id}`}
                        x1={angCfg.x1}
                        y1={angCfg.y1}
                        x2={angCfg.x2}
                        y2={angCfg.y2}
                      >
                        <Stop offset="0" stopColor={g.colors[0]} />
                        <Stop offset="1" stopColor={g.colors[1]} />
                      </LinearGradient>
                    </Defs>
                    <Rect x="0" y="0" width="56" height="26" rx="6" fill={`url(#sw_${g.id})`} />
                  </Svg>
                  <Text style={[styles.gradLabel, active && styles.presetLabelActive]}>{g.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {/* 3. BORDER & DOUBLE STROKE */}
      {catTab === 'border' && (
        <View style={styles.sectionBody}>
          <Text style={styles.subLabel}>Primary Border</Text>
          <View style={styles.swatchRow}>
            <Pressable
              testID="text-border-off"
              onPress={() => onApplyPatch({ stroke_width: 0 })}
              style={[styles.offPillBtn, curStrokeW <= 0 && styles.offPillBtnActive]}
            >
              <Text style={[styles.offPillText, curStrokeW <= 0 && styles.offPillTextActive]}>Off</Text>
            </Pressable>
            <Pressable
              testID="text-border-custom-btn"
              onPress={() => toggleColorBoard('border')}
              style={[
                styles.customSwatchBtn,
                { backgroundColor: curStrokeCol },
                pickerTarget === 'border' && styles.swatchActive,
              ]}
            >
              <Text style={styles.customPlusText}>+</Text>
            </Pressable>
            {STROKE_SWATCHES.map(hex => {
              const active = curStrokeW > 0 && curStrokeCol.toLowerCase() === hex.toLowerCase();
              return (
                <Pressable
                  key={hex}
                  testID={`text-border-${hex.replace('#', '')}`}
                  onPress={() =>
                    onApplyPatch({
                      stroke_color: hex,
                      stroke_width: curStrokeW > 0 ? curStrokeW : 2.5,
                      style_preset_id: undefined,
                    })
                  }
                  style={[styles.swatchBtn, { backgroundColor: hex }, active && styles.swatchActive]}
                />
              );
            })}
          </View>

          {pickerTarget === 'border' &&
            renderColorBoard?.({
              testID: 'text-border-shade-board',
              selectedHex: curStrokeCol,
              onPickColor: hex =>
                onApplyPatch({
                  stroke_color: hex,
                  stroke_width: curStrokeW > 0 ? curStrokeW : 2.5,
                  style_preset_id: undefined,
                }),
              onClose: () => setPickerTarget(null),
            })}

          <StudioProgressSlider
            sliderTestID="text-border-width-slider"
            decTestID="text-border-width-dec"
            incTestID="text-border-width-inc"
            label="Width"
            valueText={curStrokeW <= 0 ? 'Off' : `${curStrokeW.toFixed(1)}px`}
            fraction={curStrokeW / 8.0}
            defaultFraction={0}
            styles={sliderStyles}
            onChangeFraction={f =>
              onApplyPatch({
                stroke_width: Number(Math.max(0, Math.min(8.0, f * 8.0)).toFixed(1)),
                stroke_color: curStrokeCol || '#020617',
                style_preset_id: undefined,
              })
            }
            onDec={() =>
              onApplyPatch({ stroke_width: Number(Math.max(0, curStrokeW - 0.5).toFixed(1)) })
            }
            onInc={() =>
              onApplyPatch({
                stroke_width: Number(Math.min(8.0, curStrokeW + 0.5).toFixed(1)),
                stroke_color: curStrokeCol || '#020617',
              })
            }
          />

          <Text style={styles.subLabel}>Outer Halo (Double Border)</Text>
          <View style={styles.swatchRow}>
            <Pressable
              testID="text-outer-border-off"
              onPress={() => onApplyPatch({ outer_stroke_width: 0 })}
              style={[styles.offPillBtn, curOuterStrokeW <= 0 && styles.offPillBtnActive]}
            >
              <Text style={[styles.offPillText, curOuterStrokeW <= 0 && styles.offPillTextActive]}>Off</Text>
            </Pressable>
            {STROKE_SWATCHES.slice(0, 6).map(hex => {
              const active = curOuterStrokeW > 0 && curOuterStrokeCol.toLowerCase() === hex.toLowerCase();
              return (
                <Pressable
                  key={`outer_${hex}`}
                  testID={`text-outer-border-${hex.replace('#', '')}`}
                  onPress={() =>
                    onApplyPatch({
                      outer_stroke_color: hex,
                      outer_stroke_width: curOuterStrokeW > 0 ? curOuterStrokeW : 5.0,
                      style_preset_id: undefined,
                    })
                  }
                  style={[styles.swatchBtn, { backgroundColor: hex }, active && styles.swatchActive]}
                />
              );
            })}
          </View>

          <StudioProgressSlider
            sliderTestID="text-outer-border-width-slider"
            label="Outer"
            valueText={curOuterStrokeW <= 0 ? 'Off' : `${curOuterStrokeW.toFixed(1)}px`}
            fraction={curOuterStrokeW / 8.0}
            defaultFraction={0}
            styles={sliderStyles}
            onChangeFraction={f =>
              onApplyPatch({
                outer_stroke_width: Number(Math.max(0, Math.min(8.0, f * 8.0)).toFixed(1)),
                outer_stroke_color: curOuterStrokeCol || '#ffffff',
              })
            }
            onDec={() =>
              onApplyPatch({ outer_stroke_width: Number(Math.max(0, curOuterStrokeW - 0.5).toFixed(1)) })
            }
            onInc={() =>
              onApplyPatch({
                outer_stroke_width: Number(Math.min(8.0, curOuterStrokeW + 0.5).toFixed(1)),
                outer_stroke_color: curOuterStrokeCol || '#ffffff',
              })
            }
          />
        </View>
      )}

      {/* 4. GLOW, 3D EXTRUDE & CHROMATIC SPLIT */}
      {catTab === 'effects' && (
        <View style={styles.sectionBody}>
          <Text style={styles.subLabel}>Neon Glow</Text>
          <View style={styles.swatchRow}>
            <Pressable
              testID="text-glow-off"
              onPress={() => onApplyPatch({ glow_intensity: 0 })}
              style={[styles.offPillBtn, curGlowIntensity <= 0 && styles.offPillBtnActive]}
            >
              <Text style={[styles.offPillText, curGlowIntensity <= 0 && styles.offPillTextActive]}>Off</Text>
            </Pressable>
            <Pressable
              testID="text-glow-custom-btn"
              onPress={() => toggleColorBoard('glow')}
              style={[
                styles.customSwatchBtn,
                { backgroundColor: curGlowColor },
                pickerTarget === 'glow' && styles.swatchActive,
              ]}
            >
              <Text style={styles.customPlusText}>+</Text>
            </Pressable>
            {['#22d3ee', '#f472b6', '#bef264', '#facc15', '#a855f7', '#fb7185'].map(hex => {
              const active = curGlowIntensity > 0 && curGlowColor.toLowerCase() === hex.toLowerCase();
              return (
                <Pressable
                  key={`glow_${hex}`}
                  testID={`text-glow-${hex.replace('#', '')}`}
                  onPress={() =>
                    onApplyPatch({
                      glow_color: hex,
                      glow_intensity: curGlowIntensity > 0 ? curGlowIntensity : 12,
                      style_preset_id: undefined,
                    })
                  }
                  style={[styles.swatchBtn, { backgroundColor: hex }, active && styles.swatchActive]}
                />
              );
            })}
          </View>

          {pickerTarget === 'glow' &&
            renderColorBoard?.({
              testID: 'text-glow-shade-board',
              selectedHex: curGlowColor,
              onPickColor: hex =>
                onApplyPatch({
                  glow_color: hex,
                  glow_intensity: curGlowIntensity > 0 ? curGlowIntensity : 12,
                }),
              onClose: () => setPickerTarget(null),
            })}

          <StudioProgressSlider
            sliderTestID="text-glow-intensity-slider"
            label="Glow"
            valueText={curGlowIntensity <= 0 ? 'Off' : `${Math.round(curGlowIntensity)}px`}
            fraction={curGlowIntensity / 18}
            defaultFraction={0}
            styles={sliderStyles}
            onChangeFraction={f =>
              onApplyPatch({
                glow_intensity: Math.round(f * 18),
                glow_color: curGlowColor || '#22d3ee',
              })
            }
            onDec={() => onApplyPatch({ glow_intensity: Math.max(0, curGlowIntensity - 2) })}
            onInc={() =>
              onApplyPatch({
                glow_intensity: Math.min(18, curGlowIntensity + 2),
                glow_color: curGlowColor || '#22d3ee',
              })
            }
          />

          <Text style={styles.subLabel}>3D Extrude Depth</Text>
          <View style={styles.swatchRow}>
            <Pressable
              testID="text-extrude-off"
              onPress={() => onApplyPatch({ extrude_depth: 0 })}
              style={[styles.offPillBtn, curExtrudeDepth <= 0 && styles.offPillBtnActive]}
            >
              <Text style={[styles.offPillText, curExtrudeDepth <= 0 && styles.offPillTextActive]}>Off</Text>
            </Pressable>
            {EXTRUDE_SWATCHES.map(hex => {
              const active = curExtrudeDepth > 0 && curExtrudeColor.toLowerCase() === hex.toLowerCase();
              return (
                <Pressable
                  key={`ext_${hex}`}
                  testID={`text-extrude-${hex.replace('#', '')}`}
                  onPress={() =>
                    onApplyPatch({
                      extrude_color: hex,
                      extrude_depth: curExtrudeDepth > 0 ? curExtrudeDepth : 4,
                      style_preset_id: undefined,
                    })
                  }
                  style={[styles.swatchBtn, { backgroundColor: hex }, active && styles.swatchActive]}
                />
              );
            })}
          </View>

          <StudioProgressSlider
            sliderTestID="text-extrude-depth-slider"
            label="3D Depth"
            valueText={curExtrudeDepth <= 0 ? 'Off' : `${Math.round(curExtrudeDepth)}`}
            fraction={curExtrudeDepth / 6}
            defaultFraction={0}
            styles={sliderStyles}
            onChangeFraction={f =>
              onApplyPatch({
                extrude_depth: Math.round(f * 6),
                extrude_color: curExtrudeColor || '#dc2626',
              })
            }
            onDec={() => onApplyPatch({ extrude_depth: Math.max(0, curExtrudeDepth - 1) })}
            onInc={() =>
              onApplyPatch({
                extrude_depth: Math.min(6, curExtrudeDepth + 1),
                extrude_color: curExtrudeColor || '#dc2626',
              })
            }
          />

          <View style={styles.rowBetween}>
            <Text style={styles.subLabel}>Chromatic VHS Split</Text>
            <View style={styles.angleRow}>
              {[
                { label: 'Off', val: 0 },
                { label: 'Subtle', val: 1.5 },
                { label: 'Strong', val: 3 },
              ].map(opt => (
                <Pressable
                  key={opt.label}
                  testID={`text-glitch-${opt.label.toLowerCase()}`}
                  onPress={() => onApplyPatch({ glitch_offset: opt.val })}
                  style={[styles.angleChip, curGlitchOffset === opt.val && styles.angleChipActive]}
                >
                  <Text style={[styles.angleChipText, curGlitchOffset === opt.val && styles.angleChipTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        </View>
      )}

      {/* 5. SHADOW */}
      {catTab === 'shadow' && (
        <View style={styles.sectionBody}>
          <Text style={styles.subLabel}>Shadow Preset &amp; Direction</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterChipsRow}>
            {SHADOW_DIRECTION_PRESETS.map(p => {
              const isOff = p.id === 'off';
              const active = isOff
                ? !curShadowOn || curShadowOpacity <= 0
                : curShadowOn &&
                  curShadowOx === p.ox &&
                  curShadowOy === p.oy &&
                  Math.abs(curShadowBlur - p.blur) <= 1;
              return (
                <Pressable
                  key={p.id}
                  testID={`text-shadow-preset-${p.id}`}
                  onPress={() => {
                    onSelectShadow(!isOff);
                    onApplyPatch({
                      shadow: !isOff,
                      shadow_color: curShadowCol || '#000000',
                      shadow_blur: p.blur,
                      shadow_opacity: p.opacity,
                      shadow_offset_x: p.ox,
                      shadow_offset_y: p.oy,
                      style_preset_id: undefined,
                    });
                  }}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{p.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={styles.subLabel}>Shadow Color</Text>
          <View style={styles.swatchRow}>
            <Pressable
              testID="text-shadow-custom-btn"
              onPress={() => toggleColorBoard('shadow')}
              style={[
                styles.customSwatchBtn,
                { backgroundColor: curShadowCol },
                pickerTarget === 'shadow' && styles.swatchActive,
              ]}
            >
              <Text style={styles.customPlusText}>+</Text>
            </Pressable>
            {STROKE_SWATCHES.map(hex => {
              const active = curShadowOn && curShadowCol.toLowerCase() === hex.toLowerCase();
              return (
                <Pressable
                  key={hex}
                  testID={`text-shadow-col-${hex.replace('#', '')}`}
                  onPress={() => {
                    onSelectShadow(true);
                    onApplyPatch({
                      shadow: true,
                      shadow_color: hex,
                      shadow_opacity: curShadowOpacity > 0 ? curShadowOpacity : 0.85,
                      shadow_blur: curShadowBlur > 0 ? curShadowBlur : 6,
                      style_preset_id: undefined,
                    });
                  }}
                  style={[styles.swatchBtn, { backgroundColor: hex }, active && styles.swatchActive]}
                />
              );
            })}
          </View>

          {pickerTarget === 'shadow' &&
            renderColorBoard?.({
              testID: 'text-shadow-shade-board',
              selectedHex: curShadowCol,
              onPickColor: hex => {
                onSelectShadow(true);
                onApplyPatch({
                  shadow: true,
                  shadow_color: hex,
                  shadow_opacity: curShadowOpacity > 0 ? curShadowOpacity : 0.85,
                });
              },
              onClose: () => setPickerTarget(null),
            })}

          <StudioProgressSlider
            sliderTestID="text-shadow-blur-slider"
            label="Blur"
            valueText={`${Math.round(curShadowBlur)}px`}
            fraction={curShadowBlur / 16}
            defaultFraction={0.375}
            styles={sliderStyles}
            onChangeFraction={f => {
              onSelectShadow(true);
              onApplyPatch({ shadow: true, shadow_blur: Math.round(f * 16) });
            }}
            onDec={() => onApplyPatch({ shadow: true, shadow_blur: Math.max(0, curShadowBlur - 2) })}
            onInc={() => onApplyPatch({ shadow: true, shadow_blur: Math.min(16, curShadowBlur + 2) })}
          />
          <StudioProgressSlider
            sliderTestID="text-shadow-opacity-slider"
            label="Opacity"
            valueText={`${Math.round(curShadowOpacity * 100)}%`}
            fraction={curShadowOpacity}
            defaultFraction={0.8}
            styles={sliderStyles}
            onChangeFraction={f => {
              const op = Number(Math.max(0, Math.min(1, f)).toFixed(2));
              onSelectShadow(op > 0);
              onApplyPatch({ shadow: op > 0, shadow_opacity: op });
            }}
            onDec={() => {
              const op = Number(Math.max(0, curShadowOpacity - 0.1).toFixed(2));
              onSelectShadow(op > 0);
              onApplyPatch({ shadow: op > 0, shadow_opacity: op });
            }}
            onInc={() => {
              const op = Number(Math.min(1, curShadowOpacity + 0.1).toFixed(2));
              onSelectShadow(true);
              onApplyPatch({ shadow: true, shadow_opacity: op });
            }}
          />
          <StudioProgressSlider
            sliderTestID="text-shadow-dist-slider"
            label="Distance"
            valueText={`${curShadowDist}px`}
            fraction={curShadowDist / 12}
            defaultFraction={0.25}
            styles={sliderStyles}
            onChangeFraction={f => {
              const d = Math.round(f * 12);
              onSelectShadow(true);
              onApplyPatch({
                shadow: true,
                shadow_offset_x: curShadowOx < 0 ? -d : curShadowOx === 0 && curShadowOy !== 0 ? 0 : d,
                shadow_offset_y: curShadowOy < 0 ? -d : d,
              });
            }}
            onDec={() => {
              const d = Math.max(0, curShadowDist - 1);
              onApplyPatch({ shadow: true, shadow_offset_x: d === 0 ? 0 : curShadowOx, shadow_offset_y: d });
            }}
            onInc={() => {
              const d = Math.min(12, curShadowDist + 1);
              onApplyPatch({ shadow: true, shadow_offset_y: d });
            }}
          />
        </View>
      )}

      {/* 6. LABEL (BACKGROUND BOX) */}
      {catTab === 'label' && (
        <View style={styles.sectionBody}>
          <Text style={styles.subLabel}>Label Shape</Text>
          <View style={styles.gridWrap4}>
            {TEXT_LABEL_SHAPES.map(sh => {
              const active =
                sh.id === 'none'
                  ? curBgStyle === 'none'
                  : curBgStyle === sh.bgStyle &&
                    (sh.id !== 'pill' && sh.id !== 'rounded'
                      ? true
                      : sh.id === 'pill'
                        ? curLabelRadius >= 24
                        : curLabelRadius < 24);
              return (
                <Pressable
                  key={sh.id}
                  testID={`text-label-shape-${sh.id}`}
                  onPress={() => {
                    onSelectBgStyle(sh.bgStyle);
                    onApplyPatch({
                      bg_style: sh.bgStyle,
                      style: sh.bgStyle,
                      label_color: sh.id === 'none' ? undefined : sh.defaultColor,
                      label_opacity: sh.defaultOpacity,
                      pill_radius: sh.defaultRadius,
                      style_preset_id: undefined,
                    });
                  }}
                  style={[styles.shapeCard, active && styles.presetCardActive]}
                >
                  <View
                    style={[
                      styles.shapePreview,
                      {
                        backgroundColor: sh.id === 'none' ? 'transparent' : sh.defaultColor,
                        borderRadius: Math.min(14, sh.defaultRadius),
                        borderColor:
                          sh.id === 'outline'
                            ? '#22d3ee'
                            : sh.id === 'glass'
                              ? 'rgba(255,255,255,0.45)'
                              : 'rgba(255,255,255,0.18)',
                        borderWidth: sh.id === 'outline' ? 1.5 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '800',
                        color: sh.id === 'sharp' || sh.id === 'marker' ? '#090d16' : '#f8fafc',
                      }}
                    >
                      {sh.id === 'none' ? '∅' : 'Ab'}
                    </Text>
                  </View>
                  <Text style={[styles.presetLabel, active && styles.presetLabelActive]}>{sh.label}</Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.subLabel}>Label Fill Color</Text>
          <View style={styles.swatchRow}>
            <Pressable
              testID="text-label-custom-btn"
              onPress={() => toggleColorBoard('label')}
              style={[
                styles.customSwatchBtn,
                { backgroundColor: curLabelCol },
                pickerTarget === 'label' && styles.swatchActive,
              ]}
            >
              <Text style={styles.customPlusText}>+</Text>
            </Pressable>
            {LABEL_SWATCHES.map(hex => {
              const active = curBgStyle !== 'none' && curLabelCol.toLowerCase() === hex.toLowerCase();
              return (
                <Pressable
                  key={hex}
                  testID={`text-label-col-${hex.replace('#', '')}`}
                  onPress={() => {
                    const nextBg = curBgStyle === 'none' ? 'pill_dark' : curBgStyle;
                    onSelectBgStyle(nextBg);
                    onApplyPatch({
                      bg_style: nextBg,
                      style: nextBg,
                      label_color: hex,
                      label_opacity: curLabelOpacity > 0 ? curLabelOpacity : 0.88,
                      style_preset_id: undefined,
                    });
                  }}
                  style={[styles.swatchBtn, { backgroundColor: hex }, active && styles.swatchActive]}
                />
              );
            })}
          </View>

          {pickerTarget === 'label' &&
            renderColorBoard?.({
              testID: 'text-label-shade-board',
              selectedHex: curLabelCol,
              onPickColor: hex => {
                const nextBg = curBgStyle === 'none' ? 'pill_dark' : curBgStyle;
                onSelectBgStyle(nextBg);
                onApplyPatch({
                  bg_style: nextBg,
                  style: nextBg,
                  label_color: hex,
                  label_opacity: curLabelOpacity > 0 ? curLabelOpacity : 0.88,
                });
              },
              onClose: () => setPickerTarget(null),
            })}

          <Text style={styles.subLabel}>Label Outline</Text>
          <View style={styles.swatchRow}>
            <Pressable
              testID="text-label-border-off"
              onPress={() => onApplyPatch({ label_border_width: 0 })}
              style={[styles.offPillBtn, curLabelBorderW <= 0 && styles.offPillBtnActive]}
            >
              <Text style={[styles.offPillText, curLabelBorderW <= 0 && styles.offPillTextActive]}>Off</Text>
            </Pressable>
            {['#ffffff', '#22d3ee', '#facc15', '#f472b6', '#020617'].map(hex => {
              const active = curLabelBorderW > 0 && curLabelBorderCol.toLowerCase() === hex.toLowerCase();
              return (
                <Pressable
                  key={`lb_${hex}`}
                  onPress={() => {
                    const nextBg = curBgStyle === 'none' ? 'pill_dark' : curBgStyle;
                    onSelectBgStyle(nextBg);
                    onApplyPatch({
                      bg_style: nextBg,
                      style: nextBg,
                      label_border_color: hex,
                      label_border_width: curLabelBorderW > 0 ? curLabelBorderW : 1.5,
                    });
                  }}
                  style={[styles.swatchBtn, { backgroundColor: hex }, active && styles.swatchActive]}
                />
              );
            })}
          </View>

          <StudioProgressSlider
            sliderTestID="text-label-opacity-slider"
            label="Opacity"
            valueText={`${Math.round(curLabelOpacity * 100)}%`}
            fraction={curLabelOpacity}
            defaultFraction={0.86}
            styles={sliderStyles}
            onChangeFraction={f => {
              const nextBg = curBgStyle === 'none' ? 'pill_dark' : curBgStyle;
              onSelectBgStyle(nextBg);
              onApplyPatch({
                bg_style: nextBg,
                style: nextBg,
                label_opacity: Number(Math.max(0.1, Math.min(1.0, f)).toFixed(2)),
              });
            }}
            onDec={() =>
              onApplyPatch({
                label_opacity: Number(Math.max(0.1, curLabelOpacity - 0.1).toFixed(2)),
              })
            }
            onInc={() =>
              onApplyPatch({
                label_opacity: Number(Math.min(1.0, curLabelOpacity + 0.1).toFixed(2)),
              })
            }
          />
          <StudioProgressSlider
            sliderTestID="text-label-radius-slider"
            label="Radius"
            valueText={`${Math.round(curLabelRadius)}px`}
            fraction={Math.min(1, curLabelRadius / 24)}
            defaultFraction={0.33}
            styles={sliderStyles}
            onChangeFraction={f => onApplyPatch({ pill_radius: Math.round(f * 24) })}
            onDec={() => onApplyPatch({ pill_radius: Math.max(0, curLabelRadius - 2) })}
            onInc={() => onApplyPatch({ pill_radius: Math.min(24, curLabelRadius + 2) })}
          />
          <StudioProgressSlider
            sliderTestID="text-label-pad-slider"
            label="Padding"
            valueText={`${Math.round(curLabelPadX)}px`}
            fraction={(curLabelPadX - 4) / 16}
            defaultFraction={0.375}
            styles={sliderStyles}
            onChangeFraction={f => {
              const px = Math.round(4 + f * 16);
              onApplyPatch({ label_padding_x: px, label_padding_y: Math.max(2, Math.round(px * 0.45)) });
            }}
            onDec={() => {
              const px = Math.max(4, curLabelPadX - 2);
              onApplyPatch({ label_padding_x: px, label_padding_y: Math.max(2, Math.round(px * 0.45)) });
            }}
            onInc={() => {
              const px = Math.min(20, curLabelPadX + 2);
              onApplyPatch({ label_padding_x: px, label_padding_y: Math.max(2, Math.round(px * 0.45)) });
            }}
          />
        </View>
      )}

      {/* 7. FONT FAMILY */}
      {catTab === 'font' && (
        <View style={styles.sectionBody}>
          <Text style={styles.subLabel}>Typeface ({OVERLAY_FONT_OPTIONS.length})</Text>
          <View style={styles.gridWrap3}>
            {OVERLAY_FONT_OPTIONS.map(fn => {
              const active = curFontStyle === fn.id;
              const fp = resolveFontProps(fn.id);
              return (
                <Pressable
                  key={fn.id}
                  testID={`text-font-${fn.id}`}
                  onPress={() => {
                    onSelectFontStyle(fn.id);
                    onApplyPatch({ font_style: fn.id, style_preset_id: undefined });
                  }}
                  style={[styles.aaCard, active && styles.aaCardActive]}
                >
                  <Text
                    style={[
                      styles.aaGlyph,
                      fp,
                      { letterSpacing: fn.id === 'neon_tech' ? 1.5 : 0 },
                    ]}
                  >
                    {fn.id === 'condensed_impact' ? 'AA' : 'Aa'}
                  </Text>
                  <Text numberOfLines={1} style={[styles.presetLabel, active && styles.presetLabelActive]}>
                    {fn.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
    </View>
  );
}

const specimenStyles = StyleSheet.create({
  stage: {
    width: '100%',
    height: 48,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  pill: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  sampleText: {
    fontSize: 13,
  },
});

function createStyles(t: ThemePalette) {
  return StyleSheet.create({
    container: {
      gap: 10,
    },
    catBarRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    catTabsScroll: {
      gap: 6,
      paddingRight: 4,
    },
    catTabBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 9,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    catTabBtnActive: {
      backgroundColor: t.primary,
      borderColor: t.primary,
    },
    catTabLabel: {
      color: t.textSecondary,
      fontSize: 11,
      fontWeight: '700',
    },
    catTabLabelActive: {
      color: '#ffffff',
    },
    activeDot: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
      backgroundColor: t.primary,
    },
    activeDotOnActive: {
      backgroundColor: '#ffffff',
    },
    resetBtn: {
      paddingHorizontal: 9,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    resetBtnText: {
      color: t.textMuted,
      fontSize: 10,
      fontWeight: '700',
    },
    sectionBody: {
      gap: 9,
    },
    rowBetween: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    angleRow: {
      flexDirection: 'row',
      gap: 4,
    },
    angleChip: {
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: 6,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    angleChipActive: {
      backgroundColor: t.primarySoft,
      borderColor: t.primary,
    },
    angleChipText: {
      color: t.textSecondary,
      fontSize: 9,
      fontWeight: '700',
    },
    angleChipTextActive: {
      color: t.primary,
    },
    subLabel: {
      color: t.textMuted,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    filterChipsRow: {
      gap: 6,
    },
    filterChip: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 99,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    filterChipActive: {
      backgroundColor: t.primarySoft,
      borderColor: t.primary,
    },
    filterChipText: {
      color: t.textSecondary,
      fontSize: 11,
      fontWeight: '700',
    },
    filterChipTextActive: {
      color: t.primary,
    },
    gridWrap3: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    gridWrap4: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    cardStrip: {
      gap: 8,
      paddingVertical: 2,
    },
    presetCard: {
      width: '31.5%',
      padding: 6,
      borderRadius: 12,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1.4,
      borderColor: t.border,
      alignItems: 'center',
      gap: 6,
    },
    presetCardActive: {
      borderColor: t.primary,
      backgroundColor: t.primarySoft,
    },
    presetLabel: {
      color: t.textSecondary,
      fontSize: 10,
      fontWeight: '700',
    },
    presetLabelActive: {
      color: t.primary,
    },
    swatchRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 8,
    },
    swatchBtn: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: 'rgba(255,255,255,0.22)',
    },
    customSwatchBtn: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    customPlusText: {
      color: '#ffffff',
      fontSize: 12,
      fontWeight: '900',
      lineHeight: 14,
    },
    swatchActive: {
      borderColor: '#ffffff',
      borderWidth: 2.5,
      transform: [{ scale: 1.1 }],
    },
    offPillBtn: {
      paddingHorizontal: 10,
      height: 24,
      borderRadius: 12,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    offPillBtnActive: {
      backgroundColor: t.primarySoft,
      borderColor: t.primary,
    },
    offPillText: {
      color: t.textSecondary,
      fontSize: 10,
      fontWeight: '700',
    },
    offPillTextActive: {
      color: t.primary,
    },
    gradCard: {
      width: '23%',
      padding: 5,
      borderRadius: 9,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1.2,
      borderColor: t.border,
      alignItems: 'center',
      gap: 4,
    },
    gradCardActive: {
      borderColor: t.primary,
      backgroundColor: t.primarySoft,
    },
    gradPreviewBox: {
      width: 50,
      height: 24,
      borderRadius: 6,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.2)',
    },
    gradNoneText: {
      color: '#0f172a',
      fontSize: 9,
      fontWeight: '900',
      backgroundColor: 'rgba(255,255,255,0.72)',
      paddingHorizontal: 4,
      borderRadius: 3,
    },
    gradLabel: {
      color: t.textSecondary,
      fontSize: 9,
      fontWeight: '700',
    },
    shapeCard: {
      width: '23%',
      padding: 6,
      borderRadius: 10,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1.2,
      borderColor: t.border,
      alignItems: 'center',
      gap: 4,
    },
    shapePreview: {
      width: 54,
      height: 30,
      alignItems: 'center',
      justifyContent: 'center',
    },
    aaCard: {
      width: '31.5%',
      paddingVertical: 10,
      paddingHorizontal: 6,
      borderRadius: 10,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1.2,
      borderColor: t.border,
      alignItems: 'center',
      gap: 4,
    },
    aaCardActive: {
      borderColor: t.primary,
      backgroundColor: t.primarySoft,
    },
    aaGlyph: {
      color: t.textPrimary,
      fontSize: 16,
    },
  });
}
