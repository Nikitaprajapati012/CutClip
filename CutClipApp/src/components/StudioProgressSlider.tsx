import React, { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, Text, View } from 'react-native';
import type { ThemePalette } from '../theme/tokens';

export interface StudioSliderStyles {
  sliderRow: object;
  sliderLabel: object;
  stepMiniBtn: object;
  stepMiniText: object;
  sliderTrackHit: object;
  sliderTrackShell: object;
  sliderTrackBg: object;
  sliderTrackFill: object;
  sliderDefaultTick: object;
  sliderThumb: object;
  sliderVal: object;
}

export interface StudioProgressSliderProps {
  sliderTestID?: string;
  decTestID?: string;
  incTestID?: string;
  label?: string;
  valueText: string;
  fraction: number;
  defaultFraction?: number;
  onChangeFraction: (frac: number) => void;
  onDec?: () => void;
  onInc?: () => void;
  styles?: StudioSliderStyles;
  theme?: ThemePalette;
}

function buildFallbackStyles(theme?: ThemePalette): StudioSliderStyles {
  const textPrimary = theme?.textPrimary ?? '#f8fafc';
  const textSecondary = theme?.textSecondary ?? '#94a3b8';
  const primary = theme?.primary ?? '#3b82f6';
  const surfaceSubtle = theme?.surfaceSubtle ?? '#1e293b';
  const border = theme?.border ?? '#334155';
  return StyleSheet.create({
    sliderRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    sliderLabel: { width: 72, color: textSecondary, fontSize: 11, fontWeight: '700' },
    stepMiniBtn: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: surfaceSubtle,
      borderWidth: 1,
      borderColor: border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepMiniText: { color: textPrimary, fontSize: 14, fontWeight: '900' },
    sliderTrackHit: { flex: 1, paddingVertical: 6 },
    sliderTrackShell: { position: 'relative', justifyContent: 'center', height: 16 },
    sliderTrackBg: { height: 6, borderRadius: 3, backgroundColor: surfaceSubtle, overflow: 'hidden' },
    sliderTrackFill: { height: '100%', backgroundColor: primary, borderRadius: 3 },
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
      borderColor: primary,
      shadowColor: '#000',
      shadowOpacity: 0.35,
      shadowRadius: 3,
      elevation: 3,
    },
    sliderVal: { width: 46, textAlign: 'right', color: primary, fontSize: 11, fontWeight: '800' },
  });
}

/**
 * Shared horizontal scrubbable slider with optional `-` / `+` steppers and default-value notch.
 */
export const StudioProgressSlider = React.memo(function StudioProgressSlider({
  sliderTestID,
  decTestID,
  incTestID,
  label,
  valueText,
  fraction,
  defaultFraction,
  onChangeFraction,
  onDec,
  onInc,
  styles: providedStyles,
  theme,
}: StudioProgressSliderProps): React.JSX.Element {
  const [trackWidth, setTrackWidth] = useState(200);
  const [liveFrac, setLiveFrac] = useState<number | null>(null);
  const startFracRef = useRef(0);
  const latestRef = useRef({ fraction, trackWidth, onChangeFraction });
  latestRef.current = { fraction, trackWidth, onChangeFraction };

  const fallbackStyles = useMemo(
    () => (providedStyles ? null : buildFallbackStyles(theme)),
    [providedStyles, theme],
  );
  const s = providedStyles ?? fallbackStyles!;

  const pan = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 1.5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: e => {
        const cur = latestRef.current;
        const w = Math.max(40, cur.trackWidth);
        const locX = e.nativeEvent.locationX;
        const f = typeof locX === 'number' ? Math.max(0, Math.min(1, locX / w)) : cur.fraction;
        startFracRef.current = f;
        setLiveFrac(f);
      },
      onPanResponderMove: (_, g) => {
        const cur = latestRef.current;
        const w = Math.max(40, cur.trackWidth);
        const f = Math.max(0, Math.min(1, startFracRef.current + g.dx / w));
        setLiveFrac(f);
      },
      onPanResponderRelease: (_, g) => {
        const cur = latestRef.current;
        const w = Math.max(40, cur.trackWidth);
        const f = Math.max(0, Math.min(1, startFracRef.current + g.dx / w));
        setLiveFrac(null);
        cur.onChangeFraction(f);
      },
      onPanResponderTerminate: () => setLiveFrac(null),
    }),
  ).current;

  const activeFrac = Math.max(0, Math.min(1, liveFrac ?? fraction));
  const pct = activeFrac * 100;

  return (
    <View style={s.sliderRow}>
      {label ? <Text style={s.sliderLabel}>{label}</Text> : null}
      {onDec ? (
        <Pressable testID={decTestID} onPress={onDec} style={s.stepMiniBtn}>
          <Text style={s.stepMiniText}>-</Text>
        </Pressable>
      ) : null}
      <View
        {...pan.panHandlers}
        onLayout={e => {
          const w = e.nativeEvent.layout.width;
          if (w > 40) setTrackWidth(w);
        }}
        style={s.sliderTrackHit}
      >
        <Pressable
          testID={sliderTestID}
          onPress={e => {
            const locX = e.nativeEvent?.locationX;
            const frac =
              typeof locX === 'number'
                ? Math.max(0, Math.min(1, locX / Math.max(40, trackWidth)))
                : activeFrac;
            onChangeFraction(frac);
          }}
          style={s.sliderTrackShell}
        >
          <View style={s.sliderTrackBg}>
            <View style={[s.sliderTrackFill, { width: `${Math.max(2, pct)}%` }]} />
          </View>
          {typeof defaultFraction === 'number' && (
            <View
              pointerEvents="none"
              style={[s.sliderDefaultTick, { left: `${Math.max(2, Math.min(98, defaultFraction * 100))}%` }]}
            />
          )}
          <View
            pointerEvents="none"
            style={[s.sliderThumb, { left: `${Math.max(0, Math.min(100, pct))}%` }]}
          />
        </Pressable>
      </View>
      {onInc ? (
        <Pressable testID={incTestID} onPress={onInc} style={s.stepMiniBtn}>
          <Text style={s.stepMiniText}>+</Text>
        </Pressable>
      ) : null}
      <Text style={s.sliderVal}>{valueText}</Text>
    </View>
  );
});
