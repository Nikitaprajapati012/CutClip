import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Polyline, Rect } from 'react-native-svg';

export interface SpeedRampPreset {
  id: string;
  label: string;
  speed: number;
  desc: string;
  accent: string;
  points: string;
  zoomScale?: number;
}

export const SPEED_RAMP_PRESETS: SpeedRampPreset[] = [
  {
    id: 'ramp_montage',
    label: 'Montage',
    speed: 2.0,
    desc: 'Fast Rise',
    accent: '#38bdf8',
    points: '4,26 14,22 26,8 38,8 48,22 56,26',
    zoomScale: 1.12,
  },
  {
    id: 'ramp_hero',
    label: 'Hero Drop',
    speed: 0.5,
    desc: 'Whip to Slow',
    accent: '#f472b6',
    points: '4,8 16,10 26,28 38,28 48,12 56,8',
    zoomScale: 1.18,
  },
  {
    id: 'ramp_bullet',
    label: 'Bullet Time',
    speed: 0.75,
    desc: 'Ease Slow',
    accent: '#a78bfa',
    points: '4,10 18,27 42,27 56,10',
    zoomScale: 1.15,
  },
  {
    id: 'ramp_jump',
    label: 'Beat Punch',
    speed: 1.5,
    desc: 'Cut Peaks',
    accent: '#fb923c',
    points: '4,24 14,6 22,24 34,6 44,24 56,8',
    zoomScale: 1.14,
  },
  {
    id: 'ramp_flash_in',
    label: 'Flash Entry',
    speed: 3.0,
    desc: '3x Snap In',
    accent: '#facc15',
    points: '4,6 18,6 28,22 44,22 56,18',
    zoomScale: 1.2,
  },
  {
    id: 'ramp_hyper',
    label: 'Hyper Warp',
    speed: 5.0,
    desc: '5x Surge',
    accent: '#34d399',
    points: '4,26 20,24 36,6 56,5',
    zoomScale: 1.08,
  },
];

/** Visual SVG velocity arc gauge (for standard speeds) or Bezier polyline (for ramps). */
export function VelocityCurveGraphic({
  speed,
  points,
  accent = '#38bdf8',
  width = 58,
  height = 30,
}: {
  speed?: number;
  points?: string;
  accent?: string;
  width?: number;
  height?: number;
}): React.JSX.Element {
  if (points) {
    return (
      <Svg width={width} height={height} viewBox="0 0 60 32" fill="none">
        <Line x1="4" y1="16" x2="56" y2="16" stroke="rgba(148,163,184,0.28)" strokeWidth="1" strokeDasharray="3 2" />
        <Polyline
          points={points}
          fill="none"
          stroke={accent}
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx="14" cy="18" r="2.2" fill="#ffffff" />
        <Circle cx="46" cy="16" r="2.2" fill={accent} />
      </Svg>
    );
  }

  const sp = Math.max(0.25, Math.min(20, speed ?? 1));
  const pct = Math.min(1, Math.log2(sp * 4) / Math.log2(80));
  const needleX = Math.round(10 + pct * 40);
  const barCount = 5;
  const activeBars = Math.max(1, Math.ceil(pct * barCount));

  return (
    <Svg width={width} height={height} viewBox="0 0 60 32" fill="none">
      {Array.from({ length: barCount }).map((_, idx) => {
        const bx = 8 + idx * 10;
        const bh = 7 + idx * 4;
        const on = idx < activeBars;
        return (
          <Rect
            key={bx}
            x={bx}
            y={28 - bh}
            width="6"
            height={bh}
            rx="2"
            fill={on ? accent : 'rgba(148,163,184,0.22)'}
          />
        );
      })}
      <Circle cx={needleX} cy="5" r="2.3" fill="#ffffff" />
    </Svg>
  );
}

/** Live Velocity Envelope telemetry card inside Speed studio. */
export function SpeedEnvelopeGraph({
  speed,
  rawSec,
  accent,
}: {
  speed: number;
  rawSec: number;
  accent: string;
}): React.JSX.Element {
  const safeSp = Math.max(0.25, Math.min(20, speed || 1));
  const outSec = Math.max(0.1, rawSec / safeSp);
  const normY = Math.round(28 - Math.min(1, Math.log2(safeSp * 4) / Math.log2(80)) * 22);
  const midY = Math.max(6, Math.min(28, normY));

  return (
    <View style={visStyles.envWrap}>
      <Svg width={132} height={36} viewBox="0 0 132 36" fill="none">
        <Line x1="4" y1="18" x2="128" y2="18" stroke="rgba(148,163,184,0.25)" strokeWidth="1" strokeDasharray="3 3" />
        <Path
          d={`M 6 ${midY} C 38 ${midY}, 52 ${midY}, 66 ${midY} C 80 ${midY}, 94 ${midY}, 126 ${midY}`}
          stroke={accent}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        <Circle cx="6" cy={midY} r="3" fill="#ffffff" />
        <Circle cx="66" cy={midY} r="3.5" fill={accent} />
        <Circle cx="126" cy={midY} r="3" fill="#ffffff" />
      </Svg>
      <View style={visStyles.envMeta}>
        <Text style={visStyles.envMetaTop}>
          {rawSec.toFixed(1)}s {'->'} {outSec.toFixed(1)}s
        </Text>
        <Text style={[visStyles.envMetaSub, { color: accent }]}>
          {safeSp < 0.9 ? 'Smooth Slow-Mo' : safeSp > 1.2 ? 'High Velocity' : 'Real-Time 1x'}
        </Text>
      </View>
    </View>
  );
}

/** Visual motion diagram overlaid inside Clip Animation thumbnail cards. */
export function ClipAnimationGraphic({
  animId,
  accent = '#f8fafc',
  size = 26,
}: {
  animId: string;
  accent?: string;
  size?: number;
}): React.JSX.Element {
  const s = size;
  if (animId === 'none') {
    return (
      <Svg width={s} height={s} viewBox="0 0 28 28" fill="none">
        <Rect x="6" y="6" width="16" height="16" rx="4" stroke={accent} strokeWidth="2" strokeDasharray="3 2" />
      </Svg>
    );
  }
  if (animId.includes('fade')) {
    return (
      <Svg width={s} height={s} viewBox="0 0 28 28" fill="none">
        <Rect x="4" y="6" width="9" height="16" rx="2" fill={accent} fillOpacity="0.25" stroke={accent} strokeWidth="1.5" />
        <Rect x="15" y="6" width="9" height="16" rx="2" fill={accent} fillOpacity="0.9" />
      </Svg>
    );
  }
  if (animId.includes('zoom') || animId.includes('dolly') || animId.includes('ken') || animId.includes('halo')) {
    return (
      <Svg width={s} height={s} viewBox="0 0 28 28" fill="none">
        <Rect x="4" y="4" width="20" height="20" rx="3" stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" />
        <Rect x="8" y="8" width="12" height="12" rx="2" stroke={accent} strokeWidth="2" />
        <Path d="M5 5L9 9M23 5L19 9M5 23L9 19M23 23L19 19" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
      </Svg>
    );
  }
  if (animId.includes('up') || animId === 'drop_exit') {
    const down = animId.includes('down') || animId.includes('drop');
    return (
      <Svg width={s} height={s} viewBox="0 0 28 28" fill="none">
        <Rect x="7" y="6" width="14" height="16" rx="3" stroke="rgba(255,255,255,0.4)" strokeWidth="1.4" />
        <Path
          d={down ? 'M14 8V20M10 16L14 20L18 16' : 'M14 20V8M10 12L14 8L18 12'}
          stroke={accent}
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  if (animId.includes('left') || animId.includes('right') || animId.includes('away') || animId.includes('wipe')) {
    const left = animId.includes('left');
    return (
      <Svg width={s} height={s} viewBox="0 0 28 28" fill="none">
        <Rect x="6" y="7" width="16" height="14" rx="3" stroke="rgba(255,255,255,0.4)" strokeWidth="1.4" />
        <Path
          d={left ? 'M20 14H8M12 10L8 14L12 18' : 'M8 14H20M16 10L20 14L16 18'}
          stroke={accent}
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  if (animId.includes('spin') || animId.includes('flip') || animId.includes('roll') || animId.includes('pendulum') || animId.includes('swing') || animId.includes('tilt')) {
    return (
      <Svg width={s} height={s} viewBox="0 0 28 28" fill="none">
        <Path
          d="M21 13A7.5 7.5 0 1 0 19.5 18.5"
          stroke={accent}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
        <Path d="M18 9L21.5 13L24 9.5" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    );
  }
  if (animId.includes('glitch') || animId.includes('shake') || animId.includes('rgb')) {
    return (
      <Svg width={s} height={s} viewBox="0 0 28 28" fill="none">
        <Rect x="5" y="7" width="13" height="3.5" rx="1.5" fill="#22d3ee" />
        <Rect x="10" y="12.5" width="13" height="3.5" rx="1.5" fill="#ec4899" />
        <Rect x="6" y="18" width="14" height="3.5" rx="1.5" fill={accent} />
      </Svg>
    );
  }
  return (
    <Svg width={s} height={s} viewBox="0 0 28 28" fill="none">
      <Path d="M5 20C9 9 13 9 16 18C18.5 12 21 12 24 17" stroke={accent} strokeWidth="2.3" strokeLinecap="round" />
      <Circle cx="16" cy="9" r="2.2" fill="#ffffff" />
    </Svg>
  );
}

/** Dual-frame visual diagram for clip Transitions. */
export function TransitionDiagramGraphic({
  transId,
  accent = '#38bdf8',
}: {
  transId: string;
  accent?: string;
}): React.JSX.Element {
  return (
    <Svg width={36} height={24} viewBox="0 0 36 24" fill="none">
      <Rect x="2" y="3" width="13" height="18" rx="2.5" stroke="rgba(255,255,255,0.55)" strokeWidth="1.5" fill="rgba(255,255,255,0.08)" />
      <Rect x="21" y="3" width="13" height="18" rx="2.5" stroke={accent} strokeWidth="1.6" fill={`${accent}26`} />
      {transId === 'hard_cut' ? (
        <Line x1="18" y1="3" x2="18" y2="21" stroke="#ffffff" strokeWidth="2" />
      ) : transId.includes('zoom') ? (
        <Path d="M14 12H22M19 9L22 12L19 15" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
      ) : transId.includes('whoosh') || transId.includes('slide') ? (
        <Path d="M12 9L19 9M15 15L23 15" stroke={accent} strokeWidth="2" strokeLinecap="round" />
      ) : (
        <Circle cx="18" cy="12" r="4.5" fill={accent} fillOpacity="0.85" />
      )}
    </Svg>
  );
}

/** Visual kinetic diagram for Text Motion options. */
export function TextMotionGraphic({
  motionId,
  accent = '#38bdf8',
}: {
  motionId: string;
  accent?: string;
}): React.JSX.Element {
  if (motionId === 'typewriter') {
    return (
      <Svg width={28} height={22} viewBox="0 0 28 22" fill="none">
        <Rect x="3" y="6" width="17" height="10" rx="2.5" stroke="rgba(255,255,255,0.35)" strokeWidth="1.4" />
        <Line x1="7" y1="11" x2="16" y2="11" stroke={accent} strokeWidth="2.2" strokeLinecap="round" />
        <Line x1="22" y1="5" x2="22" y2="17" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
      </Svg>
    );
  }
  if (motionId === 'slide_up' || motionId === 'bounce' || motionId === 'elastic_zoom') {
    return (
      <Svg width={28} height={22} viewBox="0 0 28 22" fill="none">
        <Path d="M14 18V5M9.5 9.5L14 5L18.5 9.5" stroke={accent} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
        <Line x1="7" y1="19" x2="21" y2="19" stroke="rgba(255,255,255,0.4)" strokeWidth="1.5" strokeLinecap="round" />
      </Svg>
    );
  }
  if (motionId === 'glitch_flicker') {
    return (
      <Svg width={28} height={22} viewBox="0 0 28 22" fill="none">
        <Rect x="4" y="5" width="15" height="3" rx="1.5" fill="#22d3ee" />
        <Rect x="9" y="10" width="15" height="3" rx="1.5" fill="#f472b6" />
        <Rect x="5" y="15" width="16" height="3" rx="1.5" fill="#ffffff" />
      </Svg>
    );
  }
  if (motionId === 'tracking') {
    return (
      <Svg width={28} height={22} viewBox="0 0 28 22" fill="none">
        <Path d="M9 11H4M4 11L6.5 8.5M4 11L6.5 13.5" stroke={accent} strokeWidth="2" strokeLinecap="round" />
        <Path d="M19 11H24M24 11L21.5 8.5M24 11L21.5 13.5" stroke={accent} strokeWidth="2" strokeLinecap="round" />
        <Circle cx="14" cy="11" r="2.2" fill="#ffffff" />
      </Svg>
    );
  }
  if (motionId === 'wave_float' || motionId === 'pulse') {
    return (
      <Svg width={28} height={22} viewBox="0 0 28 22" fill="none">
        <Path d="M3 12C6.5 5 10.5 5 14 12C17.5 19 21.5 19 25 12" stroke={accent} strokeWidth="2.3" strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={28} height={22} viewBox="0 0 28 22" fill="none">
      <Circle cx="14" cy="11" r="7" stroke={accent} strokeWidth="2" strokeDasharray={motionId === 'none' ? '3 2' : undefined} />
      {motionId !== 'none' && <Circle cx="14" cy="11" r="2.6" fill="#ffffff" />}
    </Svg>
  );
}

/** Mini 2-word live caption visual preview card. */
export function CaptionStyleVisualCard({
  styleId,
  accentHex = '#facc15',
}: {
  styleId: string;
  accentHex?: string;
}): React.JSX.Element {
  const isBoxed = styleId === 'high_contrast_fb' || styleId === 'karaoke_pill';
  const isNeon = styleId === 'neon_glow';
  const isSerif = styleId === 'cream_serif';
  const isCinema = styleId === 'cinema_sub' || styleId === 'corporate_clean';

  return (
    <View
      style={[
        visStyles.capStageMini,
        isBoxed && { backgroundColor: '#020617', borderColor: accentHex },
        isNeon && { backgroundColor: '#090d16', borderColor: '#22d3ee' },
        isSerif && { backgroundColor: '#1c1917', borderColor: '#fde68a' },
      ]}
    >
      <Text style={visStyles.capMiniRow}>
        <Text
          style={[
            visStyles.capMiniBase,
            isSerif && { fontFamily: 'serif', fontStyle: 'italic' },
            isCinema && { fontWeight: '500', letterSpacing: 1.1 },
          ]}
        >
          WATCH{' '}
        </Text>
        <Text
          style={[
            visStyles.capMiniHighlight,
            {
              color: isBoxed ? '#020617' : isNeon ? '#22d3ee' : accentHex,
              backgroundColor: isBoxed ? accentHex : 'transparent',
            },
            isSerif && { fontFamily: 'serif', fontWeight: '700' },
          ]}
        >
          {isBoxed ? ' THIS ' : 'THIS'}
        </Text>
      </Text>
    </View>
  );
}

/** Mini 9:16 Phone Diagram illustrating Top / Mid / Bottom caption placement. */
export function CaptionPositionPhone({
  pos,
  active,
  accent,
}: {
  pos: 'top' | 'mid' | 'bottom';
  active: boolean;
  accent: string;
}): React.JSX.Element {
  const yPos = pos === 'top' ? 6 : pos === 'mid' ? 14 : 21;
  return (
    <Svg width={20} height={28} viewBox="0 0 20 28" fill="none">
      <Rect
        x="2"
        y="1.5"
        width="16"
        height="25"
        rx="3"
        stroke={active ? accent : 'rgba(148,163,184,0.5)'}
        strokeWidth="1.6"
        fill={active ? `${accent}1e` : 'transparent'}
      />
      <Rect x="4.5" y={yPos} width="11" height="3.2" rx="1.5" fill={active ? accent : '#94a3b8'} />
    </Svg>
  );
}

/** Stylized vector layer overlay drawn inside Visual FX thumbnail cards. */
export function VisualFxThumbArtwork({ fxId, accent }: { fxId: string; accent: string }): React.JSX.Element | null {
  if (fxId === 'none') return null;
  if (fxId === 'glitch' || fxId === 'prism_split' || fxId === 'rgb_split') {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={[visStyles.fxBar, { top: '26%', backgroundColor: 'rgba(34, 211, 238, 0.55)' }]} />
        <View style={[visStyles.fxBar, { top: '62%', backgroundColor: 'rgba(236, 72, 153, 0.55)' }]} />
      </View>
    );
  }
  if (fxId === 'cinema_bars' || fxId === 'super8_frame') {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={visStyles.fxCinemaTop} />
        <View style={visStyles.fxCinemaBottom} />
      </View>
    );
  }
  if (fxId === 'rec_hud') {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={visStyles.fxRecCornerTL} />
        <View style={visStyles.fxRecCornerBR} />
        <View style={[visStyles.fxRecDot, { backgroundColor: '#ef4444' }]} />
      </View>
    );
  }
  if (fxId === 'vhs_98' || fxId === 'crt_scan' || fxId === 'camcorder_90s') {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={[visStyles.fxScan, { top: '24%' }]} />
        <View style={[visStyles.fxScan, { top: '52%' }]} />
        <View style={[visStyles.fxScan, { top: '78%' }]} />
      </View>
    );
  }
  if (fxId === 'sunbeam' || fxId === 'golden_flare' || fxId === 'light_leak' || fxId === 'sparkle_bokeh' || fxId === 'halo_bloom') {
    return (
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <View style={[visStyles.fxSunCorner, { backgroundColor: `${accent}55` }]} />
      </View>
    );
  }
  return (
    <View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { borderWidth: 3, borderColor: `${accent}66`, borderRadius: 8 },
      ]}
    />
  );
}

const visStyles = StyleSheet.create({
  envWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.22)',
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  envMeta: { alignItems: 'flex-end', gap: 2 },
  envMetaTop: { color: '#f8fafc', fontSize: 11.5, fontWeight: '900' },
  envMetaSub: { fontSize: 10, fontWeight: '800' },
  capStageMini: {
    width: '100%',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    paddingHorizontal: 8,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
  },
  capMiniRow: { textAlign: 'center' },
  capMiniBase: { color: '#e2e8f0', fontSize: 10.5, fontWeight: '900' },
  capMiniHighlight: { fontSize: 11, fontWeight: '900', borderRadius: 4 },
  fxBar: { position: 'absolute', left: 0, right: 0, height: 3 },
  fxCinemaTop: { position: 'absolute', top: 0, left: 0, right: 0, height: 8, backgroundColor: '#020617' },
  fxCinemaBottom: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 8, backgroundColor: '#020617' },
  fxRecCornerTL: {
    position: 'absolute',
    top: 5,
    left: 5,
    width: 10,
    height: 10,
    borderTopWidth: 2,
    borderLeftWidth: 2,
    borderColor: '#ffffff',
  },
  fxRecCornerBR: {
    position: 'absolute',
    bottom: 5,
    right: 5,
    width: 10,
    height: 10,
    borderBottomWidth: 2,
    borderRightWidth: 2,
    borderColor: '#ffffff',
  },
  fxRecDot: { position: 'absolute', top: 6, right: 6, width: 6, height: 6, borderRadius: 3 },
  fxScan: { position: 'absolute', left: 0, right: 0, height: 1.5, backgroundColor: 'rgba(255,255,255,0.28)' },
  fxSunCorner: {
    position: 'absolute',
    top: -12,
    right: -12,
    width: 44,
    height: 44,
    borderRadius: 22,
  },
});
