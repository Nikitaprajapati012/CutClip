import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Circle, Line, Path, Polygon, Rect } from 'react-native-svg';

interface Props {
  onFinish: () => void;
  durationMs?: number;
}

const SYNC_BARS = [10, 18, 28, 16, 24, 14, 22, 12];

export function CutFitSplashScreen({
  onFinish,
  durationMs = 1750,
}: Props): React.JSX.Element {
  const containerOpacity = useRef(new Animated.Value(1)).current;
  const markScale = useRef(new Animated.Value(0.84)).current;
  const ringRotate = useRef(new Animated.Value(0)).current;
  const bladeLeft = useRef(new Animated.Value(-22)).current;
  const bladeRight = useRef(new Animated.Value(22)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleShift = useRef(new Animated.Value(10)).current;
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    let finished = false;
    const finishNow = () => {
      if (finished) return;
      finished = true;
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 280,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start(() => onFinish());
    };

    Animated.parallel([
      Animated.spring(markScale, {
        toValue: 1,
        friction: 7,
        tension: 64,
        useNativeDriver: true,
      }),
      Animated.timing(ringRotate, {
        toValue: 1,
        duration: 1100,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(bladeLeft, {
        toValue: 0,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(bladeRight, {
        toValue: 0,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(220),
        Animated.parallel([
          Animated.timing(titleOpacity, {
            toValue: 1,
            duration: 420,
            useNativeDriver: true,
          }),
          Animated.timing(titleShift, {
            toValue: 0,
            duration: 420,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
      Animated.timing(progress, {
        toValue: 1,
        duration: Math.max(400, durationMs - 250),
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: false,
      }),
    ]).start();

    const timer = setTimeout(finishNow, durationMs);
    return () => {
      clearTimeout(timer);
    };
  }, [
    bladeLeft,
    bladeRight,
    containerOpacity,
    durationMs,
    markScale,
    onFinish,
    progress,
    ringRotate,
    titleOpacity,
    titleShift,
  ]);

  const spin = ringRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['-35deg', '0deg'],
  });
  const barWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  });

  return (
    <Animated.View
      testID="cutfit-splash-screen"
      style={[styles.overlay, { opacity: containerOpacity }]}
    >
      {/* Architectural Viewfinder Calibration Reticle */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
          <Line x1="50" y1="8" x2="50" y2="92" stroke="rgba(255,255,255,0.035)" strokeWidth="0.2" />
          <Line x1="8" y1="50" x2="92" y2="50" stroke="rgba(255,255,255,0.035)" strokeWidth="0.2" />
          {/* Safe-frame corners */}
          <Path d="M 8 13 L 8 8 L 13 8" stroke="rgba(255,255,255,0.16)" strokeWidth="0.4" fill="none" />
          <Path d="M 87 8 L 92 8 L 92 13" stroke="rgba(255,255,255,0.16)" strokeWidth="0.4" fill="none" />
          <Path d="M 8 87 L 8 92 L 13 92" stroke="rgba(255,255,255,0.16)" strokeWidth="0.4" fill="none" />
          <Path d="M 87 92 L 92 92 L 92 87" stroke="rgba(255,255,255,0.16)" strokeWidth="0.4" fill="none" />
          <Rect
            x="16"
            y="18"
            width="68"
            height="64"
            rx="2"
            stroke="rgba(255,255,255,0.04)"
            strokeWidth="0.25"
            fill="none"
          />
        </Svg>
      </View>

      <Pressable onPress={onFinish} style={styles.centerStage}>
        {/* Animated Shutter Ring + Calipers + Cut-Blade Emblem */}
        <Animated.View style={[styles.emblemBox, { transform: [{ scale: markScale }] }]}>
          <Animated.View style={[styles.ringLayer, { transform: [{ rotate: spin }] }]}>
            <Svg width={104} height={104} viewBox="0 0 104 104">
              <Circle
                cx="52"
                cy="52"
                r="46"
                stroke="rgba(91,141,239,0.28)"
                strokeWidth="1.5"
                strokeDasharray="10 6"
                fill="none"
              />
              <Circle
                cx="52"
                cy="52"
                r="38"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="1"
                fill="rgba(20,23,32,0.92)"
              />
            </Svg>
          </Animated.View>

          <View style={styles.caliperRow}>
            <Animated.View style={{ transform: [{ translateX: bladeLeft }] }}>
              <Svg width={20} height={44} viewBox="0 0 20 44">
                <Path d="M16 4 H8 V40 H16" stroke="#7E8696" strokeWidth="2.4" fill="none" />
              </Svg>
            </Animated.View>
            <Svg width={36} height={36} viewBox="0 0 36 36">
              <Polygon points="11,7 28,18 11,29" fill="#5B8DEF" />
              <Rect x="7" y="7" width="3" height="22" rx="1.5" fill="#F3F4F6" />
            </Svg>
            <Animated.View style={{ transform: [{ translateX: bladeRight }] }}>
              <Svg width={20} height={44} viewBox="0 0 20 44">
                <Path d="M4 4 H12 V40 H4" stroke="#7E8696" strokeWidth="2.4" fill="none" />
              </Svg>
            </Animated.View>
          </View>
        </Animated.View>

        <Animated.View
          style={[
            styles.brandBlock,
            { opacity: titleOpacity, transform: [{ translateY: titleShift }] },
          ]}
        >
          <Text style={styles.brandWordmark}>CUTFIT</Text>
          <Text style={styles.brandSub}>PRECISION NLE VIDEO STUDIO</Text>

          {/* Subtle Precision Timecode & Audio Telemetry */}
          <View style={styles.telemetryStrip}>
            <View style={styles.waveGroup}>
              {SYNC_BARS.map((h, i) => (
                <View
                  key={i}
                  style={[
                    styles.waveBar,
                    { height: Math.max(4, Math.round(h * 0.45)), opacity: 0.4 + (i % 3) * 0.2 },
                  ]}
                />
              ))}
            </View>
            <Text style={styles.telemetryText}>00:00:00:00 · REC.709</Text>
          </View>
        </Animated.View>
      </Pressable>

      {/* Bottom Calibration Rail */}
      <View style={styles.footer}>
        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, { width: barWidth }]} />
        </View>
        <Text style={styles.footerLabel}>Initializing Timeline &amp; Color Pipeline</Text>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#0D0F14',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 56,
    zIndex: 99,
  },
  centerStage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 22,
  },
  emblemBox: {
    width: 108,
    height: 108,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringLayer: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  caliperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandBlock: {
    alignItems: 'center',
    gap: 6,
  },
  brandWordmark: {
    color: '#F3F4F6',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 7,
  },
  brandSub: {
    color: '#7E8696',
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 2.6,
  },
  telemetryStrip: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#141720',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  waveGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  waveBar: {
    width: 2,
    borderRadius: 1,
    backgroundColor: '#5B8DEF',
  },
  telemetryText: {
    color: '#94A3B8',
    fontSize: 10,
    fontFamily: 'monospace',
    fontWeight: '700',
    letterSpacing: 0.8,
  },
  footer: {
    width: '68%',
    alignItems: 'center',
    gap: 8,
  },
  progressTrack: {
    width: '100%',
    height: 2,
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderRadius: 1,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#5B8DEF',
  },
  footerLabel: {
    color: '#64748B',
    fontSize: 10.5,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
});
