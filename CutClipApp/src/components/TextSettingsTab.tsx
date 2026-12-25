import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { OVERLAY_SIZE_OPTIONS } from '../data/presets';
import type { ThemePalette } from '../theme/tokens';
import type { TextOverlayItem } from '../types/cutclip';
import { StudioIcon } from './StudioIcon';
import { StudioProgressSlider, type StudioSliderStyles } from './StudioProgressSlider';

interface TextSettingsTabProps {
  theme: ThemePalette;
  sliderStyles: StudioSliderStyles;
  activeOv?: TextOverlayItem;
  totalDuration: number;
  overlayFontSize: number;
  overlayPosY: number;
  overlayRotationDeg: number;
  onSelectFontSize: (size: number) => void;
  onSelectPosY: (yPct: number) => void;
  onSelectRotationDeg: (deg: number) => void;
  onApplyPatch: (patch: Partial<TextOverlayItem>) => void;
}

const OPACITY_PRESETS: Array<{ label: string; value: number }> = [
  { label: '100%', value: 1.0 },
  { label: '80%', value: 0.8 },
  { label: '55%', value: 0.55 },
  { label: '30%', value: 0.3 },
];

export function TextSettingsTab({
  theme,
  sliderStyles,
  activeOv,
  totalDuration,
  overlayFontSize,
  overlayPosY,
  overlayRotationDeg,
  onSelectFontSize,
  onSelectPosY,
  onSelectRotationDeg,
  onApplyPatch,
}: TextSettingsTabProps): React.JSX.Element {
  const styles = useMemo(() => createStyles(theme), [theme]);

  const curOpacity = activeOv?.opacity ?? 1.0;
  const curFontSize = activeOv?.font_size ?? overlayFontSize;
  const curAlign = activeOv?.align ?? 'center';
  const curCase = activeOv?.text_case ?? 'none';
  const curSpacing = activeOv?.letter_spacing ?? 0;
  const curLineHeight = activeOv?.line_height_mult ?? 1.25;
  const curTilt = activeOv?.rotation_deg ?? overlayRotationDeg;
  const curPosY = activeOv?.y_pct ?? overlayPosY;
  const curPosX = activeOv?.x_pct ?? 50;

  const handleResetSettings = () => {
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
  };

  return (
    <View style={styles.container}>
      {/* Opacity & Quick Blend */}
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Opacity &amp; Transparency</Text>
        <View style={styles.presetChipRow}>
          {OPACITY_PRESETS.map(p => {
            const active = Math.abs(curOpacity - p.value) < 0.04;
            return (
              <Pressable
                key={p.label}
                testID={`text-opacity-preset-${p.label.replace('%', '')}`}
                onPress={() => onApplyPatch({ opacity: p.value })}
                style={[styles.miniChip, active && styles.miniChipActive]}
              >
                <Text style={[styles.miniChipText, active && styles.miniChipTextActive]}>{p.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <StudioProgressSlider
        sliderTestID="text-opacity-slider"
        decTestID="text-opacity-dec"
        incTestID="text-opacity-inc"
        label="Opacity"
        valueText={`${Math.round(curOpacity * 100)}%`}
        fraction={(curOpacity - 0.1) / 0.9}
        defaultFraction={1.0}
        styles={sliderStyles}
        onChangeFraction={f =>
          onApplyPatch({
            opacity: Number(Math.max(0.1, Math.min(1.0, 0.1 + f * 0.9)).toFixed(2)),
          })
        }
        onDec={() =>
          onApplyPatch({ opacity: Number(Math.max(0.1, curOpacity - 0.1).toFixed(2)) })
        }
        onInc={() =>
          onApplyPatch({ opacity: Number(Math.min(1.0, curOpacity + 0.1).toFixed(2)) })
        }
      />

      {/* Typography Format: Size, Align, Case */}
      <Text style={styles.sectionTitle}>Typography &amp; Layout</Text>
      <View style={styles.inlineControlsRow}>
        <View style={styles.segmentedGroup}>
          {(['left', 'center', 'right'] as const).map(al => (
            <Pressable
              key={al}
              testID={`text-align-${al}`}
              onPress={() => onApplyPatch({ align: al })}
              style={[styles.segPill, curAlign === al && styles.segPillActive]}
            >
              <Text style={[styles.segPillText, curAlign === al && styles.segPillTextActive]}>
                {al === 'left' ? 'Left' : al === 'center' ? 'Center' : 'Right'}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.segmentedGroup}>
          {(
            [
              { id: 'none', label: 'Aa' },
              { id: 'uppercase', label: 'AA' },
              { id: 'lowercase', label: 'aa' },
            ] as const
          ).map(cs => (
            <Pressable
              key={cs.id}
              testID={`text-case-${cs.id}`}
              onPress={() => onApplyPatch({ text_case: cs.id })}
              style={[styles.segPill, curCase === cs.id && styles.segPillActive]}
            >
              <Text style={[styles.segPillText, curCase === cs.id && styles.segPillTextActive]}>
                {cs.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.inlineControlsRow}>
        <View style={styles.segmentedGroup}>
          {OVERLAY_SIZE_OPTIONS.map(sz => (
            <Pressable
              key={sz.id}
              onPress={() => {
                onSelectFontSize(sz.size);
                onApplyPatch({ font_size: sz.size });
              }}
              style={[styles.segPill, curFontSize === sz.size && styles.segPillActive]}
            >
              <Text style={[styles.segPillText, curFontSize === sz.size && styles.segPillTextActive]}>
                {sz.label}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={styles.segmentedGroup}>
          {[
            { label: 'Top', y: 14 },
            { label: 'Mid', y: 48 },
            { label: 'Low', y: 72 },
          ].map(pos => (
            <Pressable
              key={pos.label}
              onPress={() => {
                onSelectPosY(pos.y);
                onApplyPatch({ y_pct: pos.y });
              }}
              style={[styles.segPill, curPosY === pos.y && styles.segPillActive]}
            >
              <Text style={[styles.segPillText, curPosY === pos.y && styles.segPillTextActive]}>
                {pos.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      <StudioProgressSlider
        sliderTestID="text-size-slider"
        label="Size"
        valueText={`${Math.round(curFontSize)}px`}
        fraction={(curFontSize - 11) / 31}
        defaultFraction={4 / 31}
        styles={sliderStyles}
        onChangeFraction={f => {
          const s = Math.round(11 + f * 31);
          onSelectFontSize(s);
          onApplyPatch({ font_size: s });
        }}
        onDec={() => {
          const s = Math.max(11, curFontSize - 2);
          onSelectFontSize(s);
          onApplyPatch({ font_size: s });
        }}
        onInc={() => {
          const s = Math.min(42, curFontSize + 2);
          onSelectFontSize(s);
          onApplyPatch({ font_size: s });
        }}
      />

      <StudioProgressSlider
        sliderTestID="text-spacing-slider"
        decTestID="text-spacing-dec"
        incTestID="text-spacing-inc"
        label="Letter"
        valueText={`${curSpacing.toFixed(1)}`}
        fraction={(curSpacing + 2) / 10}
        defaultFraction={0.2}
        styles={sliderStyles}
        onChangeFraction={f =>
          onApplyPatch({
            letter_spacing: Number(Math.max(-2.0, Math.min(8.0, -2 + f * 10)).toFixed(1)),
          })
        }
        onDec={() =>
          onApplyPatch({ letter_spacing: Number(Math.max(-2.0, curSpacing - 0.5).toFixed(1)) })
        }
        onInc={() =>
          onApplyPatch({ letter_spacing: Number(Math.min(8.0, curSpacing + 0.5).toFixed(1)) })
        }
      />

      <StudioProgressSlider
        sliderTestID="text-line-height-slider"
        label="Line Gap"
        valueText={`${curLineHeight.toFixed(2)}x`}
        fraction={(curLineHeight - 0.85) / 1.15}
        defaultFraction={0.35}
        styles={sliderStyles}
        onChangeFraction={f =>
          onApplyPatch({
            line_height_mult: Number(Math.max(0.85, Math.min(2.0, 0.85 + f * 1.15)).toFixed(2)),
          })
        }
        onDec={() =>
          onApplyPatch({
            line_height_mult: Number(Math.max(0.85, curLineHeight - 0.1).toFixed(2)),
          })
        }
        onInc={() =>
          onApplyPatch({
            line_height_mult: Number(Math.min(2.0, curLineHeight + 0.1).toFixed(2)),
          })
        }
      />

      <StudioProgressSlider
        sliderTestID="text-tilt-slider"
        decTestID="text-tilt-dec"
        incTestID="text-tilt-inc"
        label="Tilt"
        valueText={`${curTilt > 0 ? `+${curTilt}` : curTilt}°`}
        fraction={(curTilt + 45) / 90}
        defaultFraction={0.5}
        styles={sliderStyles}
        onChangeFraction={f => {
          const deg = Math.round(Math.max(-45, Math.min(45, -45 + f * 90)));
          onSelectRotationDeg(deg);
          onApplyPatch({ rotation_deg: deg });
        }}
        onDec={() => {
          const deg = Math.max(-45, curTilt - 3);
          onSelectRotationDeg(deg);
          onApplyPatch({ rotation_deg: deg });
        }}
        onInc={() => {
          const deg = Math.min(45, curTilt + 3);
          onSelectRotationDeg(deg);
          onApplyPatch({ rotation_deg: deg });
        }}
      />

      {/* Quick Transform & Timing Actions */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.actionsRow}>
        <Pressable
          testID="text-settings-center-x"
          onPress={() => onApplyPatch({ x_pct: 50 })}
          style={[styles.actionChip, Math.abs(curPosX - 50) < 0.5 && styles.actionChipActive]}
        >
          <Text style={[styles.actionChipText, Math.abs(curPosX - 50) < 0.5 && styles.actionChipTextActive]}>
            Center H
          </Text>
        </Pressable>
        <Pressable
          testID="text-settings-zero-tilt"
          onPress={() => {
            onSelectRotationDeg(0);
            onApplyPatch({ rotation_deg: 0 });
          }}
          style={[styles.actionChip, curTilt === 0 && styles.actionChipActive]}
        >
          <Text style={[styles.actionChipText, curTilt === 0 && styles.actionChipTextActive]}>
            0° Straight
          </Text>
        </Pressable>
        {activeOv && (
          <Pressable
            testID="text-settings-full-dur"
            onPress={() => onApplyPatch({ start_sec: 0, end_sec: totalDuration })}
            style={styles.actionChip}
          >
            <Text style={styles.actionChipText}>Full Duration</Text>
          </Pressable>
        )}
      </ScrollView>
    </View>
  );
}

function createStyles(t: ThemePalette) {
  return StyleSheet.create({
    container: {
      gap: 9,
    },
    headerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    sectionTitle: {
      color: t.textMuted,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    presetChipRow: {
      flexDirection: 'row',
      gap: 5,
    },
    miniChip: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 99,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    miniChipActive: {
      backgroundColor: t.primarySoft,
      borderColor: t.primary,
    },
    miniChipText: {
      color: t.textSecondary,
      fontSize: 10,
      fontWeight: '700',
    },
    miniChipTextActive: {
      color: t.primary,
    },
    inlineControlsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    segmentedGroup: {
      flexDirection: 'row',
      backgroundColor: t.surfaceSubtle,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: t.border,
      padding: 2,
      gap: 2,
    },
    segPill: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
    },
    segPillActive: {
      backgroundColor: t.primary,
    },
    segPillText: {
      color: t.textSecondary,
      fontSize: 10,
      fontWeight: '700',
    },
    segPillTextActive: {
      color: '#ffffff',
    },
    actionsRow: {
      gap: 6,
      paddingTop: 2,
    },
    actionChip: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    actionChipActive: {
      backgroundColor: t.primarySoft,
      borderColor: t.primary,
    },
    actionChipText: {
      color: t.textSecondary,
      fontSize: 10,
      fontWeight: '700',
    },
    actionChipTextActive: {
      color: t.primary,
    },
  });
}
