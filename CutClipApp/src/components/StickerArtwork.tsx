import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import type { GifVectorStyle, StudioStickerPreset } from '../data/presets';

export function GifVectorArtwork({
  gifStyle,
  accent,
  size = 24,
}: {
  gifStyle?: GifVectorStyle | string;
  accent: string;
  size?: number;
}): React.JSX.Element {
  switch (gifStyle) {
    case 'vinyl_spin':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="10" stroke={accent} strokeWidth="2" />
          <Circle cx="12" cy="12" r="6.5" stroke={accent} strokeWidth="1.2" strokeOpacity="0.55" />
          <Circle cx="12" cy="12" r="3" fill={accent} />
          <Path d="M12 2a10 10 0 0 1 8.5 4.8" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
        </Svg>
      );
    case 'sparkle_burst':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 2L14.2 9.8L22 12L14.2 14.2L12 22L9.8 14.2L2 12L9.8 9.8L12 2Z"
            fill={accent}
          />
          <Path d="M19 3L19.7 5.3L22 6L19.7 6.7L19 9L18.3 6.7L16 6L18.3 5.3L19 3Z" fill="#ffffff" />
          <Circle cx="5" cy="19" r="1.4" fill={accent} />
        </Svg>
      );
    case 'neon_arrow':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M4 19C6 11 11 7 20 7M20 7L15 3.5M20 7L15.5 11.5"
            stroke={accent}
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    case 'rec_reticle':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M3 8V4H7M17 4H21V8M21 16V20H17M7 20H3V16"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <Circle cx="12" cy="12" r="4.5" fill={accent} />
        </Svg>
      );
    case 'eq_bars':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="3" y="10" width="2.8" height="10" rx="1.4" fill={accent} />
          <Rect x="8" y="5" width="2.8" height="15" rx="1.4" fill="#ffffff" />
          <Rect x="13" y="8" width="2.8" height="12" rx="1.4" fill={accent} />
          <Rect x="18" y="3" width="2.8" height="17" rx="1.4" fill={accent} />
        </Svg>
      );
    case 'heart_aura':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12 20.5C12 20.5 4 15.2 4 9.2C4 6.5 6.1 4.5 8.6 4.5C10.2 4.5 11.4 5.3 12 6.4C12.6 5.3 13.8 4.5 15.4 4.5C17.9 4.5 20 6.5 20 9.2C20 15.2 12 20.5 12 20.5Z"
            fill={accent}
          />
          <Path d="M7.5 8.2C7.8 7.3 8.6 6.8 9.5 6.8" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
        </Svg>
      );
    case 'fire_flame':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M12.5 2C12.5 2 18 6.5 18 12.2C18 16.5 15.3 20.2 12 21C8.7 20.2 6 16.5 6 12.4C6 9.8 7.5 7.4 8.8 6.2C8.6 8.3 9.8 9.8 11 10.2C10.5 7.4 11.4 4.4 12.5 2Z"
            fill={accent}
          />
          <Path d="M12 13.2C13.5 14.5 14 16.2 12 18.8C10 16.6 10.5 14.6 12 13.2Z" fill="#ffffff" />
        </Svg>
      );
    case 'confetti_pop':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M4 20L9 9L15 15L4 20Z" fill={accent} />
          <Path d="M13 5L15 3M18 9L21 8M16 14L19 16" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
          <Circle cx="18" cy="5" r="1.5" fill={accent} />
          <Circle cx="20" cy="12" r="1.4" fill="#fde047" />
        </Svg>
      );
    case 'glitch_scan':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="4" y="5" width="14" height="3.5" rx="1.5" fill="#22d3ee" />
          <Rect x="7" y="10.2" width="14" height="3.5" rx="1.5" fill="#ec4899" />
          <Rect x="3" y="15.5" width="15" height="3.5" rx="1.5" fill={accent} />
        </Svg>
      );
    case 'bell_shake':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M18 15V10C18 6.7 15.3 4 12 4C8.7 4 6 6.7 6 10V15L4 17.5H20L18 15Z"
            fill={accent}
          />
          <Circle cx="12" cy="19.5" r="1.8" fill="#ffffff" />
          <Path d="M3 8C3 6.2 3.8 4.8 5 4M21 8C21 6.2 20.2 4.8 19 4" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
        </Svg>
      );
    case 'crown_glow':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M3 17L5 7L10 12L12 5L14 12L19 7L21 17H3Z" fill={accent} />
          <Rect x="4" y="18.5" width="16" height="2.2" rx="1.1" fill="#ffffff" />
        </Svg>
      );
    case 'bolt_flash':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M13 2L4 14H12L11 22L20 10H12L13 2Z" fill={accent} stroke="#ffffff" strokeWidth="1.2" strokeLinejoin="round" />
        </Svg>
      );
    case 'star_chrome':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M12 2.5L14.9 8.6L21.5 9.5L16.7 14.1L17.9 20.7L12 17.5L6.1 20.7L7.3 14.1L2.5 9.5L9.1 8.6L12 2.5Z" fill={accent} stroke="#ffffff" strokeWidth="1.2" strokeLinejoin="round" />
        </Svg>
      );
    case 'diamond_gem':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M6 4H18L22 9.5L12 21L2 9.5L6 4Z" fill={accent} stroke="#ffffff" strokeWidth="1.3" strokeLinejoin="round" />
          <Path d="M2 9.5H22M6 4L9 9.5L12 21L15 9.5L18 4" stroke="#ffffff" strokeWidth="1.1" strokeOpacity="0.65" />
        </Svg>
      );
    case 'trophy_gold':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M7 4H17V10C17 13 14.8 15 12 15C9.2 15 7 13 7 10V4Z" fill={accent} />
          <Path d="M7 6H4C4 9.5 5.3 11 7 11M17 6H20C20 9.5 18.7 11 17 11" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
          <Rect x="10.5" y="15" width="3" height="3.5" fill={accent} />
          <Rect x="7.5" y="18.5" width="9" height="2.2" rx="1.1" fill="#ffffff" />
        </Svg>
      );
    case 'speech_bubble':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M4 5H20V16H10L5.5 20V16H4V5Z" fill={accent} stroke="#ffffff" strokeWidth="1.3" strokeLinejoin="round" />
          <Circle cx="9" cy="10.5" r="1.3" fill="#090d16" />
          <Circle cx="12.5" cy="10.5" r="1.3" fill="#090d16" />
          <Circle cx="16" cy="10.5" r="1.3" fill="#090d16" />
        </Svg>
      );
    case 'play_badge':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="9.5" fill={accent} stroke="#ffffff" strokeWidth="1.4" />
          <Path d="M10 8.2L16.5 12L10 15.8V8.2Z" fill="#090d16" />
        </Svg>
      );
    case 'verified_tick':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="9.5" fill={accent} />
          <Path d="M7.8 12.2L10.6 15L16.4 9" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      );
    case 'sun_burst':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="5" fill={accent} />
          <Path d="M12 2V5M12 19V22M2 12H5M19 12H22M4.9 4.9L7 7M17 17L19.1 19.1M19.1 4.9L17 7M7 17L4.9 19.1" stroke="#ffffff" strokeWidth="1.8" strokeLinecap="round" />
        </Svg>
      );
    case 'crescent_moon':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M19.5 14.5A8 8 0 0 1 9.5 4.5A8 8 0 1 0 19.5 14.5Z" fill={accent} stroke="#ffffff" strokeWidth="1.2" strokeLinejoin="round" />
          <Circle cx="17.5" cy="6.5" r="1.4" fill="#fde047" />
        </Svg>
      );
    case 'target_ring':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="9.5" stroke={accent} strokeWidth="2.2" />
          <Circle cx="12" cy="12" r="5.5" stroke="#ffffff" strokeWidth="1.8" />
          <Circle cx="12" cy="12" r="2.2" fill={accent} />
        </Svg>
      );
    case 'y2k_butterfly':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M12 12C9 6 3 5 3 9.5C3 12 6 13.5 9.5 13C6.5 14 4.5 16.5 6 18.5C7.8 20.5 10.8 18 12 15C13.2 18 16.2 20.5 18 18.5C19.5 16.5 17.5 14 14.5 13C18 13.5 21 12 21 9.5C21 5 15 6 12 12Z" fill={accent} stroke="#ffffff" strokeWidth="1.2" strokeLinejoin="round" />
          <Line x1="12" y1="6.5" x2="12" y2="18.5" stroke="#ffffff" strokeWidth="1.6" strokeLinecap="round" />
        </Svg>
      );
    case 'neon_smile':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="9.5" fill={accent} stroke="#ffffff" strokeWidth="1.4" />
          <Path d="M7.8 9.2L9.4 10.6L11 9.2M13 9.2L14.6 10.6L16.2 9.2" stroke="#090d16" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          <Path d="M7.5 14C8.8 17 15.2 17 16.5 14" stroke="#090d16" strokeWidth="2" strokeLinecap="round" />
        </Svg>
      );
    case 'retro_cassette':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="2.5" y="5.5" width="19" height="13" rx="2.5" fill={accent} stroke="#ffffff" strokeWidth="1.3" />
          <Rect x="6" y="8.5" width="12" height="5" rx="1.5" fill="#090d16" />
          <Circle cx="9" cy="11" r="1.4" fill="#ffffff" />
          <Circle cx="15" cy="11" r="1.4" fill="#ffffff" />
          <Path d="M7 18.5L8.5 15.5H15.5L17 18.5" stroke="#090d16" strokeWidth="1.4" strokeLinejoin="round" />
        </Svg>
      );
    case 'film_frame':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Rect x="3" y="4" width="18" height="16" rx="2" stroke={accent} strokeWidth="2" />
          <Line x1="7" y1="4" x2="7" y2="20" stroke={accent} strokeWidth="1.5" />
          <Line x1="17" y1="4" x2="17" y2="20" stroke={accent} strokeWidth="1.5" />
          <Rect x="9.5" y="7.5" width="5" height="9" rx="1" fill="#ffffff" fillOpacity="0.85" />
        </Svg>
      );
    case 'flower_pop':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="6.2" r="3.2" fill={accent} />
          <Circle cx="17.5" cy="10.2" r="3.2" fill={accent} />
          <Circle cx="15.4" cy="16.8" r="3.2" fill={accent} />
          <Circle cx="8.6" cy="16.8" r="3.2" fill={accent} />
          <Circle cx="6.5" cy="10.2" r="3.2" fill={accent} />
          <Circle cx="12" cy="12" r="3.4" fill="#fde047" stroke="#ffffff" strokeWidth="1.2" />
        </Svg>
      );
    case 'rainbow_arc':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M3 17A9 9 0 0 1 21 17" stroke="#f472b6" strokeWidth="2.4" strokeLinecap="round" />
          <Path d="M6 17A6 6 0 0 1 18 17" stroke="#fde047" strokeWidth="2.4" strokeLinecap="round" />
          <Path d="M9 17A3 3 0 0 1 15 17" stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
        </Svg>
      );
    case 'camera_lens':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="9.5" stroke={accent} strokeWidth="2" />
          <Circle cx="12" cy="12" r="5.5" stroke="#ffffff" strokeWidth="1.6" />
          <Circle cx="12" cy="12" r="2.3" fill={accent} />
          <Circle cx="14.5" cy="9.5" r="1.1" fill="#ffffff" />
        </Svg>
      );
    case 'cyber_eye':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path d="M2.5 12C5 7.2 8.2 5.2 12 5.2C15.8 5.2 19 7.2 21.5 12C19 16.8 15.8 18.8 12 18.8C8.2 18.8 5 16.8 2.5 12Z" stroke={accent} strokeWidth="2" strokeLinejoin="round" />
          <Circle cx="12" cy="12" r="3.5" fill={accent} />
          <Circle cx="13.2" cy="10.8" r="1.1" fill="#ffffff" />
        </Svg>
      );
    case 'aura_rings':
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Circle cx="12" cy="12" r="9.5" stroke={accent} strokeWidth="1.6" strokeDasharray="3 3" />
          <Circle cx="12" cy="12" r="6" stroke="#f472b6" strokeWidth="2" />
          <Path d="M12 8.5L13 11L15.5 12L13 13L12 15.5L11 13L8.5 12L11 11L12 8.5Z" fill="#ffffff" />
        </Svg>
      );
    case 'swipe_hand':
    default:
      return (
        <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
          <Path
            d="M7 15L12 9L17 15M7 20L12 14L17 20"
            stroke={accent}
            strokeWidth="2.3"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Line x1="12" y1="4" x2="12" y2="8" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
        </Svg>
      );
  }
}

/** Rich miniature sticker graphic rendered inside Creator & Custom sticker picker cards. */
export function StickerPresetPreview({ preset }: { preset: StudioStickerPreset }): React.JSX.Element {
  const { subStyle, bgHex, accentHex, badgeText, subText, emoji, variant, gifStyle } = preset;

  if (subStyle === 'graphic' && gifStyle) {
    return (
      <View style={artStyles.graphicBox}>
        <View style={[artStyles.graphicGlow, { backgroundColor: `${accentHex}1c`, borderColor: `${accentHex}55` }]}>
          <GifVectorArtwork gifStyle={gifStyle} accent={accentHex} size={38} />
        </View>
      </View>
    );
  }

  if (subStyle === 'ig_music') {
    return (
      <View style={[artStyles.musicCard, { backgroundColor: bgHex, borderColor: accentHex }]}>
        <View style={[artStyles.musicArt, { backgroundColor: `${accentHex}2a`, borderColor: accentHex }]}>
          <Text style={[artStyles.musicNote, { color: accentHex }]}>♫</Text>
        </View>
        <View style={artStyles.flexOne}>
          <Text numberOfLines={1} style={artStyles.musicTitle}>{badgeText}</Text>
          <Text numberOfLines={1} style={[artStyles.musicSub, { color: accentHex }]}>
            {subText || 'REELS AUDIO'}
          </Text>
        </View>
      </View>
    );
  }

  if (subStyle === 'ig_poll') {
    return (
      <View style={[artStyles.pollCard, { backgroundColor: bgHex, borderColor: accentHex }]}>
        <Text numberOfLines={1} style={artStyles.pollTitle}>{badgeText}</Text>
        <View style={artStyles.pollBar}>
          <View style={[artStyles.pollFill, { backgroundColor: accentHex }]} />
        </View>
        {subText ? (
          <Text numberOfLines={1} style={artStyles.pollSub}>{subText}</Text>
        ) : null}
      </View>
    );
  }

  if (subStyle === 'polaroid') {
    return (
      <View style={artStyles.polaroidWrap}>
        <View style={artStyles.polaroidPhoto}>
          <Text style={artStyles.polaroidEmoji}>{emoji || '📷'}</Text>
        </View>
        <Text numberOfLines={1} style={artStyles.polaroidCaption}>{badgeText}</Text>
      </View>
    );
  }

  if (subStyle === 'studio') {
    return (
      <View style={[artStyles.studioHud, { backgroundColor: bgHex, borderColor: `${accentHex}88` }]}>
        <View style={artStyles.hudRow}>
          <View style={[artStyles.hudDot, { backgroundColor: accentHex }]} />
          <Text numberOfLines={1} style={[artStyles.hudText, { color: accentHex }]}>{badgeText}</Text>
        </View>
        {subText ? <Text numberOfLines={1} style={artStyles.hudSub}>{subText}</Text> : null}
      </View>
    );
  }

  const isComic = variant === 'comic' || subStyle === 'comic';
  const isGlass = subStyle === 'glass';
  const isPill = subStyle === 'ig_location' || subStyle === 'ig_mention' || variant === 'cta';
  const isLightBg = !isGlass && /^#(f|e[89a-f]|d[89a-f])/i.test(bgHex.trim());

  return (
    <View
      style={[
        artStyles.badgePill,
        {
          backgroundColor: isGlass ? 'rgba(15, 23, 42, 0.72)' : bgHex,
          borderColor: isGlass ? 'rgba(255,255,255,0.45)' : accentHex,
          borderRadius: isComic ? 8 : isPill ? 999 : 11,
          borderWidth: isComic ? 2 : 1.4,
          transform: isComic ? [{ rotate: '-2.5deg' }] : undefined,
        },
      ]}
    >
      <Text numberOfLines={1} style={[artStyles.badgeText, { color: accentHex }]}>
        {badgeText}
      </Text>
      {subText ? (
        <Text
          numberOfLines={1}
          style={[
            artStyles.badgeSub,
            { color: isComic ? accentHex : isLightBg ? '#334155' : 'rgba(248,250,252,0.78)' },
          ]}
        >
          {subText}
        </Text>
      ) : null}
    </View>
  );
}

const artStyles = StyleSheet.create({
  graphicBox: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  graphicGlow: {
    width: 56,
    height: 56,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: { flex: 1 },
  musicCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1.3,
    borderRadius: 11,
    paddingHorizontal: 8,
    paddingVertical: 7,
  },
  musicArt: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  musicNote: { fontSize: 13, fontWeight: '900' },
  musicTitle: { color: '#ffffff', fontSize: 10.5, fontWeight: '900' },
  musicSub: { fontSize: 8.5, fontWeight: '800', marginTop: 1 },
  pollCard: {
    borderWidth: 1.3,
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 7,
    gap: 5,
  },
  pollTitle: { color: '#ffffff', fontSize: 10, fontWeight: '900', textAlign: 'center' },
  pollBar: {
    height: 6,
    borderRadius: 999,
    backgroundColor: 'rgba(255,255,255,0.16)',
    overflow: 'hidden',
  },
  pollFill: { width: '68%', height: '100%', borderRadius: 999 },
  pollSub: { color: 'rgba(248,250,252,0.8)', fontSize: 8.5, fontWeight: '700', textAlign: 'center' },
  polaroidWrap: {
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    padding: 5,
    paddingBottom: 6,
    alignItems: 'center',
    gap: 4,
    alignSelf: 'center',
    minWidth: 118,
  },
  polaroidPhoto: {
    width: '100%',
    height: 28,
    backgroundColor: '#18181b',
    borderRadius: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  polaroidEmoji: { fontSize: 16 },
  polaroidCaption: { color: '#18181b', fontSize: 8.5, fontWeight: '900', letterSpacing: 0.5 },
  studioHud: {
    borderWidth: 1.2,
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 7,
    gap: 2,
  },
  hudRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  hudDot: { width: 6, height: 6, borderRadius: 3 },
  hudText: { fontSize: 10.5, fontWeight: '900', fontFamily: 'monospace', flexShrink: 1 },
  hudSub: { color: 'rgba(226,232,240,0.72)', fontSize: 8.5, fontWeight: '700' },
  badgePill: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  badgeText: { fontSize: 11, fontWeight: '900', letterSpacing: 0.3 },
  badgeSub: { fontSize: 8.5, fontWeight: '700' },
});
