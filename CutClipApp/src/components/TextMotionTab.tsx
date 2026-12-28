import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  TEXT_ANIM_IN_OPTIONS,
  TEXT_ANIM_LOOP_OPTIONS,
  TEXT_ANIM_OUT_OPTIONS,
} from '../data/presets';
import type { ThemePalette } from '../theme/tokens';
import type { TextOverlayItem } from '../types/cutclip';
import { StudioIcon } from './StudioIcon';
import { TextMotionGraphic } from './StudioMotionVisuals';
import { StudioProgressSlider, type StudioSliderStyles } from './StudioProgressSlider';

export type MotionDirectionTab = 'in' | 'out' | 'loop';

interface TextMotionTabProps {
  theme: ThemePalette;
  sliderStyles: StudioSliderStyles;
  activeOv?: TextOverlayItem;
  totalDuration: number;
  onUpdateOverlay: (overlayId: string, patch: Partial<TextOverlayItem>) => void;
  onDuplicateOverlay: (ov: TextOverlayItem) => void;
}

export function TextMotionTab({
  theme,
  sliderStyles,
  activeOv,
  totalDuration,
  onUpdateOverlay,
  onDuplicateOverlay,
}: TextMotionTabProps): React.JSX.Element {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [dirTab, setDirTab] = useState<MotionDirectionTab>('in');

  const curIn = activeOv?.animation ?? 'none';
  const curOut = activeOv?.animation_out ?? 'none';
  const curLoop = activeOv?.animation_loop ?? 'none';
  const curDur = activeOv?.animation_duration_sec ?? 0.5;

  const currentList =
    dirTab === 'in'
      ? TEXT_ANIM_IN_OPTIONS
      : dirTab === 'out'
        ? TEXT_ANIM_OUT_OPTIONS
        : TEXT_ANIM_LOOP_OPTIONS;

  const activeAnimId = dirTab === 'in' ? curIn : dirTab === 'out' ? curOut : curLoop;

  const handleSelectAnim = (id: string) => {
    const targetId = activeOv?.overlay_id ?? '__new__';
    if (dirTab === 'in') {
      onUpdateOverlay(targetId, { animation: id });
    } else if (dirTab === 'out') {
      onUpdateOverlay(targetId, { animation_out: id });
    } else {
      onUpdateOverlay(targetId, { animation_loop: id });
    }
  };

  const handleResetMotion = () => {
    if (!activeOv) return;
    onUpdateOverlay(activeOv.overlay_id, {
      animation: 'none',
      animation_out: 'none',
      animation_loop: 'none',
      animation_duration_sec: 0.5,
    });
  };

  return (
    <View style={styles.container}>
      {/* In / Out / Loop Category Bar */}
      <View style={styles.topRow}>
        <View style={styles.dirTabsGroup}>
          {(
            [
              { id: 'in', label: 'In', activeDot: curIn !== 'none' },
              { id: 'out', label: 'Out', activeDot: curOut !== 'none' },
              { id: 'loop', label: 'Loop', activeDot: curLoop !== 'none' },
            ] as Array<{ id: MotionDirectionTab; label: string; activeDot: boolean }>
          ).map(tab => {
            const active = dirTab === tab.id;
            return (
              <Pressable
                key={tab.id}
                testID={`motion-dir-${tab.id}`}
                onPress={() => setDirTab(tab.id)}
                style={[styles.dirTabBtn, active && styles.dirTabBtnActive]}
              >
                <Text style={[styles.dirTabText, active && styles.dirTabTextActive]}>{tab.label}</Text>
                {tab.activeDot && <View style={[styles.dot, active && styles.dotOnActive]} />}
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Motion Cards Grid (Vertical Scrollable) */}
      <View style={styles.motionGrid}>
        {currentList.map(an => {
          const active = activeAnimId === an.id;
          return (
            <Pressable
              key={an.id}
              testID={`text-anim-${an.id}`}
              onPress={() => handleSelectAnim(an.id)}
              style={[styles.motionCard, active && styles.motionCardActive]}
            >
              <TextMotionGraphic motionId={an.id} accent={active ? theme.primary : theme.textSecondary} />
              <Text numberOfLines={1} style={[styles.motionLabel, active && styles.motionLabelActive]}>
                {an.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Animation Speed Presets + Duration Slider */}
      <View style={styles.actionsRow}>
        {[
          { label: '0.3s Fast', val: 0.3 },
          { label: '0.5s Snappy', val: 0.5 },
          { label: '0.8s Smooth', val: 0.8 },
          { label: '1.2s Slow', val: 1.2 },
        ].map(sp => {
          const active = Math.abs(curDur - sp.val) < 0.05;
          return (
            <Pressable
              key={sp.val}
              testID={`text-motion-speed-${sp.val}`}
              onPress={() => {
                onUpdateOverlay(activeOv?.overlay_id ?? '__new__', { animation_duration_sec: sp.val });
              }}
              style={[styles.actionChip, active && styles.actionChipActive]}
            >
              <Text style={[styles.actionChipText, active && styles.actionChipTextActive]}>
                {sp.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <StudioProgressSlider
        sliderTestID="text-motion-dur-slider"
        decTestID="text-motion-dur-dec"
        incTestID="text-motion-dur-inc"
        label="Duration"
        valueText={`${curDur.toFixed(1)}s`}
        fraction={(curDur - 0.2) / 1.8}
        defaultFraction={0.3 / 1.8}
        styles={sliderStyles}
        onChangeFraction={f => {
          if (!activeOv) return;
          onUpdateOverlay(activeOv.overlay_id, {
            animation_duration_sec: Number(Math.max(0.2, Math.min(2.0, 0.2 + f * 1.8)).toFixed(1)),
          });
        }}
        onDec={() => {
          if (!activeOv) return;
          onUpdateOverlay(activeOv.overlay_id, {
            animation_duration_sec: Number(Math.max(0.2, curDur - 0.1).toFixed(1)),
          });
        }}
        onInc={() => {
          if (!activeOv) return;
          onUpdateOverlay(activeOv.overlay_id, {
            animation_duration_sec: Number(Math.min(2.0, curDur + 0.1).toFixed(1)),
          });
        }}
      />

      {/* Quick Overlay Actions */}
      {activeOv && (
        <View style={styles.actionsRow}>
          <Pressable
            testID="text-anim-full-btn"
            onPress={() =>
              onUpdateOverlay(activeOv.overlay_id, {
                start_sec: 0,
                end_sec: Number(totalDuration.toFixed(2)),
              })
            }
            style={styles.actionChip}
          >
            <Text style={styles.actionChipText}>Full Video</Text>
          </Pressable>
          <Pressable
            testID="text-anim-dup-btn"
            onPress={() => onDuplicateOverlay(activeOv)}
            style={styles.actionChip}
          >
            <Text style={styles.actionChipText}>Duplicate Text</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

function createStyles(t: ThemePalette) {
  return StyleSheet.create({
    container: {
      gap: 10,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    dirTabsGroup: {
      flexDirection: 'row',
      backgroundColor: t.surfaceSubtle,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: t.border,
      padding: 2,
      gap: 2,
    },
    dirTabBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 12,
      paddingVertical: 5,
      borderRadius: 7,
    },
    dirTabBtnActive: {
      backgroundColor: t.primary,
    },
    dirTabText: {
      color: t.textSecondary,
      fontSize: 11,
      fontWeight: '700',
    },
    dirTabTextActive: {
      color: '#ffffff',
    },
    dot: {
      width: 5,
      height: 5,
      borderRadius: 2.5,
      backgroundColor: t.primary,
    },
    dotOnActive: {
      backgroundColor: '#ffffff',
    },
    targetLabel: {
      flex: 1,
      color: t.textMuted,
      fontSize: 11,
      fontWeight: '600',
      textAlign: 'right',
    },
    resetBtn: {
      paddingHorizontal: 9,
      paddingVertical: 5,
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
    motionGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    motionCard: {
      width: '31.5%',
      paddingVertical: 10,
      paddingHorizontal: 6,
      borderRadius: 11,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1.2,
      borderColor: t.border,
      alignItems: 'center',
      gap: 6,
    },
    motionCardActive: {
      borderColor: t.primary,
      backgroundColor: t.primarySoft,
    },
    motionLabel: {
      color: t.textSecondary,
      fontSize: 10,
      fontWeight: '700',
    },
    motionLabelActive: {
      color: t.primary,
    },
    actionsRow: {
      flexDirection: 'row',
      gap: 8,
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
