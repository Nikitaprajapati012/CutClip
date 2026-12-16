import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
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
import { SvgUri } from 'react-native-svg';
import { hasPlanAccess, type PlanFeatureKey, type PlanTierId } from '../data/plans';
import {
  EMOJI_SUBGROUPS,
  STICKER_PACK,
  type EmojiSubGroup,
  type StickerCategory,
  type StudioStickerPreset,
} from '../data/presets';

const STICKER_BADGE_CATEGORIES: Array<'All' | Exclude<StickerCategory, 'Emojis' | 'GIF'>> = [
  'All',
  'IG Stories',
  'Seasonal',
  'CTA',
  'Social',
  'Comic FX',
  'Studio',
  'Aesthetic',
  'Shapes',
];

const GIF_SUB_CATEGORIES = [
  'All',
  'Motion Loops',
  'Reactions',
  'CTAs',
  'Creator HUD',
  'Aesthetic FX',
] as const;
import { RADII, type ThemePalette } from '../theme/tokens';
import type { StickerOverlay } from '../types/cutclip';
import { StudioIcon } from './StudioIcon';

export type StickerStudioTab = 'emojis' | 'stickers' | 'gif' | 'oss';

interface OpenSourceVectorSticker {
  id: string;
  title: string;
  pack: string;
  svgUrl: string;
  accentHex: string;
}

const CURATED_OSS_VECTORS: OpenSourceVectorSticker[] = [
  { id: 'fluent-emoji-flat:fire', title: 'Fire Burst', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/fire.svg', accentHex: '#fb923c' },
  { id: 'fluent-emoji-flat:sparkles', title: 'Sparkles', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/sparkles.svg', accentHex: '#facc15' },
  { id: 'fluent-emoji-flat:clapper-board', title: 'Clapper', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/clapper-board.svg', accentHex: '#38bdf8' },
  { id: 'fluent-emoji-flat:camera-with-flash', title: 'Flash Cam', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/camera-with-flash.svg', accentHex: '#f472b6' },
  { id: 'fluent-emoji-flat:rocket', title: 'Rocket', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/rocket.svg', accentHex: '#c084fc' },
  { id: 'fluent-emoji-flat:1st-place-medal', title: '1st Place', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/1st-place-medal.svg', accentHex: '#fbbf24' },
  { id: 'fluent-emoji-flat:crown', title: 'Crown', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/crown.svg', accentHex: '#eab308' },
  { id: 'fluent-emoji-flat:lightning', title: 'High Voltage', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/high-voltage.svg', accentHex: '#fde047' },
  { id: 'fluent-emoji-flat:glowing-star', title: 'Glow Star', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/glowing-star.svg', accentHex: '#38bdf8' },
  { id: 'fluent-emoji-flat:party-popper', title: 'Popper', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/party-popper.svg', accentHex: '#f43f5e' },
  { id: 'fluent-emoji-flat:musical-notes', title: 'Music Notes', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/musical-notes.svg', accentHex: '#34d399' },
  { id: 'fluent-emoji-flat:heart-on-fire', title: 'Heart Fire', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/heart-on-fire.svg', accentHex: '#fb7185' },
  { id: 'solar:bolt-circle-bold-duotone', title: 'Bolt Circle', pack: 'Solar (CC BY)', svgUrl: 'https://api.iconify.design/solar/bolt-circle-bold-duotone.svg?color=%2322d3ee', accentHex: '#22d3ee' },
  { id: 'solar:star-shine-bold-duotone', title: 'Star Shine', pack: 'Solar (CC BY)', svgUrl: 'https://api.iconify.design/solar/star-shine-bold-duotone.svg?color=%23facc15', accentHex: '#facc15' },
  { id: 'solar:videocamera-record-bold-duotone', title: 'Rec Cam', pack: 'Solar (CC BY)', svgUrl: 'https://api.iconify.design/solar/videocamera-record-bold-duotone.svg?color=%23ef4444', accentHex: '#ef4444' },
  { id: 'solar:verified-check-bold-duotone', title: 'Verified', pack: 'Solar (CC BY)', svgUrl: 'https://api.iconify.design/solar/verified-check-bold-duotone.svg?color=%2334d399', accentHex: '#34d399' },
  { id: 'fluent-emoji-flat:gem-stone', title: 'Gem', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/gem-stone.svg', accentHex: '#38bdf8' },
  { id: 'fluent-emoji-flat:direct-hit', title: 'Target', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/direct-hit.svg', accentHex: '#f43f5e' },
  { id: 'fluent-emoji-flat:trophy', title: 'Trophy', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/trophy.svg', accentHex: '#facc15' },
  { id: 'fluent-emoji-flat:studio-microphone', title: 'Mic', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/studio-microphone.svg', accentHex: '#94a3b8' },
  { id: 'fluent-emoji-flat:hundred-points', title: '100', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/hundred-points.svg', accentHex: '#ef4444' },
  { id: 'fluent-emoji-flat:collision', title: 'Boom', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/collision.svg', accentHex: '#fb923c' },
  { id: 'fluent-emoji-flat:rainbow', title: 'Rainbow', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/rainbow.svg', accentHex: '#f472b6' },
  { id: 'fluent-emoji-flat:film-frames', title: 'Film', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/film-frames.svg', accentHex: '#cbd5e1' },
  { id: 'fluent-emoji-flat:bell', title: 'Bell', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/bell.svg', accentHex: '#fbbf24' },
  { id: 'fluent-emoji-flat:headphone', title: 'Headphones', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/headphone.svg', accentHex: '#60a5fa' },
  { id: 'fluent-emoji-flat:magic-wand', title: 'Magic', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/magic-wand.svg', accentHex: '#c084fc' },
  { id: 'fluent-emoji-flat:butterfly', title: 'Butterfly', pack: 'Fluent Emoji (MIT)', svgUrl: 'https://api.iconify.design/fluent-emoji-flat/butterfly.svg', accentHex: '#38bdf8' },
  { id: 'solar:fire-bold-duotone', title: 'Flame', pack: 'Solar (CC BY)', svgUrl: 'https://api.iconify.design/solar/fire-bold-duotone.svg?color=%23fb923c', accentHex: '#fb923c' },
  { id: 'solar:music-note-2-bold-duotone', title: 'Beat Note', pack: 'Solar (CC BY)', svgUrl: 'https://api.iconify.design/solar/music-note-2-bold-duotone.svg?color=%23a78bfa', accentHex: '#a78bfa' },
];

interface Props {
  visible: boolean;
  theme: ThemePalette;
  planId: PlanTierId;
  currentTime: number;
  stickers: StickerOverlay[];
  selectedSticker: StickerOverlay | null;
  recentStickerIds: string[];
  stickerPosY: number;
  stickerScale: number;
  stickerDuration: number;
  onClose: () => void;
  onSelectPosY: (y: number) => void;
  onSelectScale: (s: number) => void;
  onSelectDuration: (d: number) => void;
  onAddSticker: (item: StudioStickerPreset) => void;
  onAddOpenVector: (vec: { id: string; title: string; svgUrl: string; accentHex: string }) => void;
  onUpdateSticker: (id: string, patch: Partial<StickerOverlay>) => void;
  onDuplicateSticker: (stk: StickerOverlay) => void;
  onRemoveSticker: (id: string) => void;
  onRequestUpgrade?: (featureKey?: PlanFeatureKey, label?: string) => void;
}

export const StickersScreenModal = React.memo(function StickersScreenModal({
  visible,
  theme,
  planId,
  currentTime,
  stickers,
  selectedSticker,
  recentStickerIds,
  stickerPosY,
  stickerScale,
  stickerDuration,
  onClose,
  onSelectPosY,
  onSelectScale,
  onSelectDuration,
  onAddSticker,
  onAddOpenVector,
  onUpdateSticker,
  onDuplicateSticker,
  onRemoveSticker,
  onRequestUpgrade,
}: Props): React.JSX.Element | null {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [subTab, setSubTab] = useState<StickerStudioTab>('emojis');
  const [searchQuery, setSearchQuery] = useState('');
  const [emojiGroup, setEmojiGroup] = useState<EmojiSubGroup>('All');
  const [badgeCat, setBadgeCat] = useState<'All' | Exclude<StickerCategory, 'Emojis' | 'GIF'>>('All');
  const [gifCat, setGifCat] = useState<(typeof GIF_SUB_CATEGORIES)[number]>('All');
  const [ossResults, setOssResults] = useState<OpenSourceVectorSticker[]>(CURATED_OSS_VECTORS);
  const [ossLoading, setOssLoading] = useState(false);

  useEffect(() => {
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    if (!visible || proc?.env?.JEST_WORKER_ID || typeof fetch !== 'function') return;
    const q = searchQuery.trim();
    if (!q && subTab !== 'oss') return;
    const queryTerm = q || 'sparkle';
    let cancelled = false;
    const timer = setTimeout(() => {
      setOssLoading(true);
      void fetch(
        `https://api.iconify.design/search?query=${encodeURIComponent(queryTerm)}&limit=28&prefixes=fluent-emoji-flat,solar,lucide,tabler`,
      )
        .then(r => (r.ok ? r.json() : null))
        .then((data: { icons?: string[] } | null) => {
          if (cancelled || !data?.icons?.length) return;
          const mapped: OpenSourceVectorSticker[] = data.icons.map(full => {
            const [prefix, name] = full.split(':');
            const isColor = prefix === 'fluent-emoji-flat';
            return {
              id: full,
              title: (name || full).replace(/-/g, ' '),
              pack: prefix || 'iconify',
              svgUrl: isColor
                ? `https://api.iconify.design/${prefix}/${name}.svg`
                : `https://api.iconify.design/${prefix}/${name}.svg?color=%23f8fafc`,
              accentHex: theme.primary,
            };
          });
          setOssResults(mapped);
        })
        .catch(() => {
          // Keep curated fallback open-source vectors offline
        })
        .finally(() => {
          if (!cancelled) setOssLoading(false);
        });
    }, 280);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [visible, searchQuery, subTab, theme.primary]);

  if (!visible) return null;

  const q = searchQuery.trim().toLowerCase();
  const matchesQuery = (s: StudioStickerPreset) =>
    !q ||
    s.id.toLowerCase().includes(q) ||
    s.label.toLowerCase().includes(q) ||
    s.badgeText.toLowerCase().includes(q) ||
    (s.subText ?? '').toLowerCase().includes(q) ||
    s.category.toLowerCase().includes(q) ||
    (s.keywords ?? []).some(k => k.toLowerCase().includes(q));

  const matchedEmojis = STICKER_PACK.filter(
    s => s.category === 'Emojis' && (emojiGroup === 'All' || s.emojiGroup === emojiGroup) && matchesQuery(s),
  );
  const matchedStickers = STICKER_PACK.filter(
    s =>
      s.category !== 'Emojis' &&
      s.category !== 'GIF' &&
      (badgeCat === 'All' || s.category === badgeCat) &&
      matchesQuery(s),
  );
  const matchedGifs = STICKER_PACK.filter(
    s =>
      s.category === 'GIF' &&
      (gifCat === 'All' || s.subGroup === gifCat) &&
      matchesQuery(s),
  );

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <View testID="stickers-studio-screen-modal" style={styles.screen}>
        {/* Header */}
        <View style={styles.topBar}>
          <Pressable testID="close-stickers-screen-btn" onPress={onClose} style={styles.doneBtn}>
            <StudioIcon name="check" size={14} color="#ffffff" />
            <Text style={styles.doneBtnText}>Done</Text>
          </Pressable>
          <View style={styles.flexOne}>
            <Text numberOfLines={1} style={styles.title}>Stickers</Text>
          </View>
          <View style={styles.countBadge}>
            <Text style={styles.countBadgeText}>{stickers.length}</Text>
          </View>
        </View>

        {/* Search Input */}
        <View style={styles.searchWrap}>
          <TextInput
            testID="sticker-search-input"
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search creator stickers, GIFs & open-source vectors..."
            placeholderTextColor={theme.textMuted}
            style={styles.searchInput}
          />
          {searchQuery.trim().length > 0 && (
            <Pressable
              testID="sticker-search-clear-btn"
              onPress={() => setSearchQuery('')}
              style={styles.clearBtn}
            >
              <StudioIcon name="close" size={13} color={theme.textSecondary} />
            </Pressable>
          )}
        </View>

        {/* Recent Quick-Pick Strip */}
        {recentStickerIds.length > 0 && searchQuery.trim().length === 0 && (
          <ScrollView
            testID="sticker-recent-strip"
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.recentScroll}
            contentContainerStyle={styles.rowStrip}
          >
            {recentStickerIds.map(rid => {
              const preset = STICKER_PACK.find(s => s.id === rid);
              if (!preset) return null;
              return (
                <Pressable
                  key={`rec_${rid}`}
                  testID={`sticker-recent-${rid}`}
                  onPress={() => onAddSticker(preset)}
                  style={[styles.miniPill, { borderColor: preset.accentHex }]}
                >
                  <Text style={styles.miniPillText}>
                    {preset.variant === 'emoji' ? preset.emoji : preset.badgeText}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* 4 Tabs */}
        <View style={styles.tabsRow}>
          {(
            [
              { id: 'stickers', label: `Creator (${STICKER_PACK.filter(s => s.category !== 'Emojis' && s.category !== 'GIF').length})` },
              { id: 'oss', label: `Vectors (${ossResults.length})` },
              { id: 'gif', label: `Motion (${STICKER_PACK.filter(s => s.category === 'GIF').length})` },
              { id: 'emojis', label: `Emojis (${STICKER_PACK.filter(s => s.category === 'Emojis').length})` },
            ] as Array<{ id: StickerStudioTab; label: string }>
          ).map(tab => {
            const active = subTab === tab.id;
            const locked =
              (tab.id === 'stickers' || tab.id === 'gif') &&
              !hasPlanAccess(planId, 'stickers_gif');
            return (
              <Pressable
                key={tab.id}
                testID={`sticker-tab-${tab.id}`}
                onPress={() => {
                  if (locked) {
                    onRequestUpgrade?.('stickers_gif', tab.id === 'gif' ? 'Animated GIFs' : 'Designer Stickers');
                    return;
                  }
                  setSubTab(tab.id);
                }}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <Text numberOfLines={1} style={[styles.tabText, active && styles.tabTextActive]}>
                  {tab.label}{locked ? ' 🔒' : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {/* Placement & Selected Sticker Controls */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.controlsScroll}
          contentContainerStyle={styles.rowStrip}
        >
          {[
            { label: 'Top', y: 14 },
            { label: 'Mid', y: 44 },
            { label: 'Low', y: 66 },
          ].map(p => (
            <Pressable
              key={p.label}
              onPress={() => {
                onSelectPosY(p.y);
                if (selectedSticker) onUpdateSticker(selectedSticker.sticker_id, { y_pct: p.y });
              }}
              style={[styles.miniPill, stickerPosY === p.y && styles.miniPillActive]}
            >
              <Text style={[styles.miniPillText, stickerPosY === p.y && styles.miniPillTextActive]}>
                {p.label}
              </Text>
            </Pressable>
          ))}
          {[0.8, 1.0, 1.35].map(sc => (
            <Pressable
              key={`sc_${sc}`}
              onPress={() => {
                onSelectScale(sc);
                if (selectedSticker) onUpdateSticker(selectedSticker.sticker_id, { scale: sc });
              }}
              style={[styles.miniPill, Math.abs(stickerScale - sc) < 0.05 && styles.miniPillActive]}
            >
              <Text style={[styles.miniPillText, Math.abs(stickerScale - sc) < 0.05 && styles.miniPillTextActive]}>
                {sc}x
              </Text>
            </Pressable>
          ))}
          {[2.0, 3.5, 5.0].map(dur => (
            <Pressable
              key={`dur_${dur}`}
              onPress={() => {
                onSelectDuration(dur);
                if (selectedSticker) {
                  onUpdateSticker(selectedSticker.sticker_id, {
                    end_sec: Number((selectedSticker.start_sec + dur).toFixed(2)),
                  });
                }
              }}
              style={[styles.miniPill, Math.abs(stickerDuration - dur) < 0.1 && styles.miniPillActive]}
            >
              <Text style={[styles.miniPillText, Math.abs(stickerDuration - dur) < 0.1 && styles.miniPillTextActive]}>
                {dur}s
              </Text>
            </Pressable>
          ))}
          {selectedSticker && (
            <View testID="selected-sticker-inspector" style={styles.rowStrip}>
              {selectedSticker.variant === 'gif' &&
                (['pulse', 'bounce', 'float', 'swing', 'flash'] as const).map(mot => (
                  <Pressable
                    key={mot}
                    testID={`sticker-motion-${mot}`}
                    onPress={() => onUpdateSticker(selectedSticker.sticker_id, { animation: mot })}
                    style={[styles.miniPill, selectedSticker.animation === mot && styles.miniPillActive]}
                  >
                    <Text style={[styles.miniPillText, selectedSticker.animation === mot && styles.miniPillTextActive]}>
                      {mot}
                    </Text>
                  </Pressable>
                ))}
              <Pressable
                testID="sticker-flip-btn"
                onPress={() => onUpdateSticker(selectedSticker.sticker_id, { flip_h: !selectedSticker.flip_h })}
                style={[styles.miniPill, selectedSticker.flip_h && styles.miniPillActive]}
              >
                <Text style={[styles.miniPillText, selectedSticker.flip_h && styles.miniPillTextActive]}>
                  Flip H
                </Text>
              </Pressable>
              <Pressable
                testID="sticker-opacity-dec"
                onPress={() =>
                  onUpdateSticker(selectedSticker.sticker_id, {
                    opacity: Number(Math.max(0.2, (selectedSticker.opacity ?? 1) - 0.2).toFixed(2)),
                  })
                }
                style={styles.miniPill}
              >
                <Text style={styles.miniPillText}>
                  Op {Math.round((selectedSticker.opacity ?? 1) * 100)}%
                </Text>
              </Pressable>
              <Pressable
                testID="sticker-duplicate-btn"
                onPress={() => onDuplicateSticker(selectedSticker)}
                style={styles.miniPill}
              >
                <Text style={styles.miniPillText}>Duplicate</Text>
              </Pressable>
            </View>
          )}
        </ScrollView>

        {/* Main Scrollable Sticker Grid */}
        <ScrollView style={styles.bodyScroll} contentContainerStyle={styles.bodyContent} showsVerticalScrollIndicator={false}>
          {subTab === 'stickers' && (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowStrip}>
                {STICKER_BADGE_CATEGORIES.map(cat => (
                  <Pressable
                    key={cat}
                    testID={`sticker-cat-${cat.toLowerCase().replace(/[^a-z]/g, '')}`}
                    onPress={() => setBadgeCat(cat)}
                    style={[styles.miniPill, badgeCat === cat && styles.miniPillActive]}
                  >
                    <Text style={[styles.miniPillText, badgeCat === cat && styles.miniPillTextActive]}>
                      {cat === 'IG Stories' ? 'Creator Story' : cat}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              {matchedStickers.length > 0 ? (
                <View style={styles.badgeGrid}>
                  {matchedStickers.map(st => (
                    <Pressable
                      key={st.id}
                      testID={`sticker-${st.id}`}
                      onPress={() => onAddSticker(st)}
                      style={[
                        styles.badgeCard,
                        {
                          backgroundColor: st.bgHex,
                          borderColor: st.accentHex,
                        },
                      ]}
                    >
                      <Text numberOfLines={1} style={[styles.badgeMainText, { color: st.accentHex }]}>
                        {st.badgeText}
                      </Text>
                      {st.subText ? (
                        <Text numberOfLines={1} style={styles.badgeSubText}>
                          {st.subText}
                        </Text>
                      ) : null}
                    </Pressable>
                  ))}
                </View>
              ) : (
                <View testID="sticker-search-empty" style={styles.emptyBox}>
                  <Text style={styles.emptyText}>No matching stickers found</Text>
                  <Pressable
                    testID="sticker-search-empty-clear-btn"
                    onPress={() => setSearchQuery('')}
                    style={styles.miniPill}
                  >
                    <Text style={styles.miniPillText}>Clear Search</Text>
                  </Pressable>
                </View>
              )}
            </>
          )}

          {subTab === 'oss' && (
            <>
              <View style={styles.ossHeaderRow}>
                <Text style={styles.ossInfoText}>
                  Open-Source Vector Stickers (Iconify · MIT / CC0)
                </Text>
                {ossLoading && <ActivityIndicator size="small" color={theme.primary} />}
              </View>
              <View style={styles.vectorGrid}>
                {ossResults.map(vec => (
                  <Pressable
                    key={vec.id}
                    testID={`oss-vector-${vec.id}`}
                    onPress={() => onAddOpenVector(vec)}
                    style={styles.vectorCard}
                  >
                    <View style={styles.vectorPreviewBox}>
                      {typeof SvgUri === 'function' ? (
                        <SvgUri uri={vec.svgUrl} width={38} height={38} />
                      ) : (
                        <StudioIcon name="sparkles" size={28} color={vec.accentHex} />
                      )}
                    </View>
                    <Text numberOfLines={1} style={styles.vectorTitle}>{vec.title}</Text>
                    <Text numberOfLines={1} style={styles.vectorPack}>{vec.pack}</Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}

          {subTab === 'gif' && (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowStrip}>
                {GIF_SUB_CATEGORIES.map(cat => (
                  <Pressable
                    key={cat}
                    testID={`gif-cat-${cat.toLowerCase().replace(/[^a-z]/g, '')}`}
                    onPress={() => setGifCat(cat)}
                    style={[styles.miniPill, gifCat === cat && styles.miniPillActive]}
                  >
                    <Text style={[styles.miniPillText, gifCat === cat && styles.miniPillTextActive]}>
                      {cat}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={styles.badgeGrid}>
                {matchedGifs.map(g => (
                  <Pressable
                    key={g.id}
                    testID={`sticker-${g.id}`}
                    onPress={() => onAddSticker(g)}
                    style={[styles.badgeCard, { backgroundColor: g.bgHex, borderColor: g.accentHex }]}
                  >
                    <Text style={[styles.badgeMainText, { color: g.accentHex }]}>
                      {g.emoji} {g.label}
                    </Text>
                    <Text numberOfLines={1} style={styles.badgeSubText}>
                      {g.subText || 'Motion Loop'}
                    </Text>
                  </Pressable>
                ))}
              </View>
            </>
          )}

          {subTab === 'emojis' && (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowStrip}>
                {EMOJI_SUBGROUPS.map(g => (
                  <Pressable
                    key={g}
                    testID={`emoji-cat-${g.toLowerCase()}`}
                    onPress={() => setEmojiGroup(g)}
                    style={[styles.miniPill, emojiGroup === g && styles.miniPillActive]}
                  >
                    <Text style={[styles.miniPillText, emojiGroup === g && styles.miniPillTextActive]}>
                      {g}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              {matchedEmojis.length > 0 ? (
                <View style={styles.emojiGrid}>
                  {matchedEmojis.map(em => (
                    <Pressable
                      key={em.id}
                      testID={`sticker-${em.id}`}
                      onPress={() => onAddSticker(em)}
                      style={styles.emojiCell}
                    >
                      <Text style={styles.emojiChar}>{em.emoji}</Text>
                    </Pressable>
                  ))}
                </View>
              ) : (
                <View testID="sticker-search-empty" style={styles.emptyBox}>
                  <Text style={styles.emptyText}>No matching emojis found</Text>
                  <Pressable
                    testID="sticker-search-empty-clear-btn"
                    onPress={() => setSearchQuery('')}
                    style={styles.miniPill}
                  >
                    <Text style={styles.miniPillText}>Clear Search</Text>
                  </Pressable>
                </View>
              )}
            </>
          )}

          {stickers.length > 0 && (
            <View style={styles.activeSection}>
              <Text style={styles.ossInfoText}>On Timeline ({stickers.length}) — Tap to Remove</Text>
              <View style={styles.rowStripWrap}>
                {stickers.map(st => (
                  <Pressable
                    key={st.sticker_id}
                    onPress={() => onRemoveSticker(st.sticker_id)}
                    style={styles.removeChip}
                  >
                    <Text style={styles.removeChipText}>
                      {st.emoji || st.label} ({st.start_sec.toFixed(1)}s–{st.end_sec.toFixed(1)}s) ✕
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
});

function createStyles(t: ThemePalette) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: t.bg,
      paddingTop: Platform.OS === 'android' ? Math.max(24, (StatusBar.currentHeight ?? 28) + 8) : 52,
    },
    flexOne: { flex: 1 },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 14,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    doneBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: t.primary,
      borderRadius: RADII.pill,
      paddingHorizontal: 12,
      paddingVertical: 7,
    },
    doneBtnText: { color: '#ffffff', fontSize: 12, fontWeight: '900' },
    title: { color: t.textPrimary, fontSize: 16, fontWeight: '900' },
    sub: { color: t.textMuted, fontSize: 10.5, fontWeight: '600' },
    countBadge: {
      backgroundColor: t.primarySoft,
      borderRadius: RADII.pill,
      paddingHorizontal: 9,
      paddingVertical: 4,
    },
    countBadgeText: { color: t.primary, fontSize: 11, fontWeight: '900' },
    searchWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      marginHorizontal: 14,
      marginTop: 10,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.md,
      paddingHorizontal: 10,
    },
    searchInput: {
      flex: 1,
      color: t.textPrimary,
      fontSize: 12.5,
      paddingVertical: 9,
    },
    clearBtn: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: t.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    recentScroll: { maxHeight: 40, marginTop: 8, paddingHorizontal: 14 },
    controlsScroll: { maxHeight: 40, marginTop: 8, paddingHorizontal: 14 },
    rowStrip: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    rowStripWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
    tabsRow: {
      flexDirection: 'row',
      gap: 6,
      paddingHorizontal: 14,
      marginTop: 10,
    },
    tabPill: {
      flex: 1,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingVertical: 7,
      paddingHorizontal: 6,
      alignItems: 'center',
    },
    tabPillActive: { backgroundColor: t.primary, borderColor: t.primary },
    tabText: { color: t.textSecondary, fontSize: 10.5, fontWeight: '800' },
    tabTextActive: { color: '#ffffff', fontWeight: '900' },
    miniPill: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    miniPillActive: { backgroundColor: t.primarySoft, borderColor: t.primary },
    miniPillText: { color: t.textSecondary, fontSize: 11, fontWeight: '800' },
    miniPillTextActive: { color: t.primary },
    bodyScroll: { flex: 1, marginTop: 10 },
    bodyContent: { paddingHorizontal: 14, paddingBottom: 32, gap: 12 },
    badgeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
    badgeCard: {
      width: '48.2%',
      borderRadius: RADII.md,
      borderWidth: 1.4,
      paddingHorizontal: 11,
      paddingVertical: 11,
      gap: 3,
    },
    badgeMainText: { fontSize: 12, fontWeight: '900' },
    badgeSubText: { color: 'rgba(248,250,252,0.75)', fontSize: 9.5, fontWeight: '700' },
    ossHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    ossInfoText: { color: t.textSecondary, fontSize: 11, fontWeight: '800' },
    vectorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
    vectorCard: {
      width: '31.2%',
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.md,
      padding: 10,
      alignItems: 'center',
      gap: 5,
    },
    vectorPreviewBox: {
      width: 46,
      height: 46,
      borderRadius: 12,
      backgroundColor: t.surfaceSubtle,
      alignItems: 'center',
      justifyContent: 'center',
    },
    vectorTitle: { color: t.textPrimary, fontSize: 10.5, fontWeight: '800', textTransform: 'capitalize' },
    vectorPack: { color: t.textMuted, fontSize: 8.5, fontWeight: '700' },
    emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    emojiCell: {
      width: 48,
      height: 48,
      borderRadius: RADII.md,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emojiChar: { fontSize: 24 },
    activeSection: { marginTop: 6, gap: 8 },
    removeChip: {
      backgroundColor: t.dangerBg,
      borderWidth: 1,
      borderColor: t.dangerText,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    removeChipText: { color: t.dangerText, fontSize: 11, fontWeight: '800' },
    emptyBox: {
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.md,
      padding: 18,
      alignItems: 'center',
      gap: 8,
    },
    emptyText: { color: t.textMuted, fontSize: 12, fontWeight: '700' },
  });
}
