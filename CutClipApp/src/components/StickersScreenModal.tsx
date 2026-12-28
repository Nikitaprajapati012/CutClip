import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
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
import { launchImageLibrary } from 'react-native-image-picker';
import { StudioIcon, type StudioIconName } from './StudioIcon';
import { SafeLottieView, SafeSvgUri } from './SafeGuards';
import { GifVectorArtwork, StickerPresetPreview } from './StickerArtwork';
import { OFFLINE_LOTTIE_PACK } from '../data/offlineLottiePack';
import { OFFLINE_VECTOR_STICKERS, type OfflineVectorSticker } from '../data/offlineVectors';
import {
  EMOJI_SUBGROUPS,
  SOUND_STICKER_PACK,
  STICKER_PACK,
  TEXT_STICKER_PRESETS,
  type EmojiSubGroup,
  type StickerCategory,
  type StickerRenderStyle,
  type StudioStickerPreset,
} from '../data/presets';
import { RADII, type ThemePalette } from '../theme/tokens';
import type { StickerOverlay } from '../types/cutclip';
import { hasPlanAccess, type PlanFeatureKey, type PlanTierId } from '../data/plans';

export type StickerStudioTab =
  | 'import'
  | 'gif'
  | 'stickers'
  | 'text'
  | 'emojis'
  | 'sound'
  | 'oss'
  | 'custom';

const SOUND_SUB_CATEGORIES = ['All', 'Pop & UI', 'Transitions', 'Impacts'] as const;

const PHOTO_SHAPES: Array<{
  id: 'rect' | 'circle' | 'pill' | 'polaroid';
  label: string;
}> = [
  { id: 'rect', label: 'Rounded' },
  { id: 'circle', label: 'Circle' },
  { id: 'pill', label: 'Pill' },
  { id: 'polaroid', label: 'Polaroid' },
];

const PHOTO_BORDERS: Array<{ id: string; hex: string | undefined; label: string }> = [
  { id: 'none', hex: undefined, label: 'None' },
  { id: 'white', hex: '#ffffff', label: 'White' },
  { id: 'cyan', hex: '#38bdf8', label: 'Cyan' },
  { id: 'gold', hex: '#facc15', label: 'Gold' },
  { id: 'pink', hex: '#f472b6', label: 'Rose' },
];

const STICKER_BADGE_CATEGORIES: Array<'All' | Exclude<StickerCategory, 'Emojis' | 'GIF'>> = [
  'All',
  'Graphics',
  'IG Stories',
  'Social',
  'CTA',
  'Seasonal',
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

const TRENDING_COLLECTIONS: Array<{
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  cat: Exclude<StickerCategory, 'Emojis' | 'GIF'>;
  accent: string;
}> = [
  {
    id: 'col_ig',
    title: 'Reels Interactive',
    subtitle: 'Music cards, polls & pins',
    badge: 'HOT',
    cat: 'IG Stories',
    accent: '#f472b6',
  },
  {
    id: 'col_hud',
    title: 'Cinema HUD 4K',
    subtitle: 'REC reticles & timecode',
    badge: 'PRO',
    cat: 'Studio',
    accent: '#34d399',
  },
  {
    id: 'col_aesthetic',
    title: 'Y2K & Glass',
    subtitle: 'Chrome stars & receipts',
    badge: '2027',
    cat: 'Aesthetic',
    accent: '#a78bfa',
  },
  {
    id: 'col_comic',
    title: 'Pop Reactions',
    subtitle: 'Hook bursts & callouts',
    badge: 'NEW',
    cat: 'Comic FX',
    accent: '#facc15',
  },
];

const QUICK_SEARCH_TAGS = ['fire', 'music', '4k', 'location', 'sparkle', 'follow', 'tokyo'];

const VECTOR_PACK_FILTERS = [
  { id: 'all', label: 'All Packs', prefix: '' },
  { id: 'fluent', label: '3D Color', prefix: 'fluent-emoji-flat' },
  { id: 'solar', label: 'Duotone', prefix: 'solar' },
  { id: 'lucide', label: 'Sharp', prefix: 'lucide' },
  { id: 'tabler', label: 'Minimal', prefix: 'tabler' },
] as const;

const VECTOR_TINT_SWATCHES = [
  { id: 'white', hex: '#f8fafc', param: '%23f8fafc', label: 'Ice' },
  { id: 'cyan', hex: '#38bdf8', param: '%2338bdf8', label: 'Cyan' },
  { id: 'gold', hex: '#facc15', param: '%23facc15', label: 'Gold' },
  { id: 'pink', hex: '#f472b6', param: '%23f472b6', label: 'Rose' },
  { id: 'emerald', hex: '#34d399', param: '%2334d399', label: 'Mint' },
  { id: 'violet', hex: '#a78bfa', param: '%23a78bfa', label: 'Violet' },
] as const;

const CUSTOM_FINISHES: Array<{
  id: StickerRenderStyle;
  label: string;
  bgHex: string;
  variant: StudioStickerPreset['variant'];
}> = [
  { id: 'glass', label: 'Frosted Glass', bgHex: '#0f172a', variant: 'badge' },
  { id: 'neon', label: 'Neon Glow', bgHex: '#090d16', variant: 'neon' },
  { id: 'studio', label: 'Cinema HUD', bgHex: '#020617', variant: 'badge' },
  { id: 'comic', label: 'Pop Stamp', bgHex: '#18181b', variant: 'comic' },
  { id: 'ig_location', label: 'Story Pill', bgHex: '#1e1b4b', variant: 'badge' },
  { id: 'polaroid', label: 'Polaroid', bgHex: '#f8fafc', variant: 'badge' },
];

const CUSTOM_EMOJIS = ['✨', '🔥', '📍', '🎬', '⚡', '♥', '♫', '★', '🚀', '💎'];

type OpenSourceVectorSticker = Pick<
  OfflineVectorSticker,
  'id' | 'title' | 'pack' | 'prefix' | 'svgUrl' | 'accentHex'
>;

const CURATED_OSS_VECTORS: OpenSourceVectorSticker[] = OFFLINE_VECTOR_STICKERS;

const MOTION_LOTTIE_LINKS: Array<{
  lottieKey: string;
  presetId: string;
}> = [
  { lottieKey: 'heart', presetId: 'gif_heart_pop' },
  { lottieKey: 'star', presetId: 'gif_star_aura' },
  { lottieKey: 'activity', presetId: 'gif_sound_eq' },
  { lottieKey: 'notification2', presetId: 'gif_bell_ring' },
  { lottieKey: 'checkmark', presetId: 'gif_verified' },
  { lottieKey: 'video', presetId: 'gif_rec_blink' },
  { lottieKey: 'explore', presetId: 'gif_halo_spin' },
  { lottieKey: 'infinity', presetId: 'gif_spectrum' },
];

function applyVectorTint(vec: OpenSourceVectorSticker, tint: (typeof VECTOR_TINT_SWATCHES)[number]) {
  if (vec.prefix === 'fluent-emoji-flat') {
    return { svgUrl: vec.svgUrl, accentHex: vec.accentHex };
  }
  const base = vec.svgUrl.split('?')[0];
  return {
    svgUrl: `${base}?color=${tint.param}`,
    accentHex: tint.hex,
  };
}

interface Props {
  visible: boolean;
  initialTab?: StickerStudioTab;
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
  onAddPhotoSticker?: (opts: {
    uri: string;
    label: string;
    shape: 'rect' | 'circle' | 'pill' | 'polaroid';
    borderHex?: string;
    borderWidth?: number;
  }) => void;
  onUpdateSticker: (id: string, patch: Partial<StickerOverlay>) => void;
  onDuplicateSticker: (stk: StickerOverlay) => void;
  onRemoveSticker: (id: string) => void;
  onRequestUpgrade?: (featureKey?: PlanFeatureKey, label?: string) => void;
}

export const StickersScreenModal = React.memo(function StickersScreenModal({
  visible,
  initialTab,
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
  onAddPhotoSticker,
  onUpdateSticker,
  onDuplicateSticker,
  onRemoveSticker,
  onRequestUpgrade,
}: Props): React.JSX.Element | null {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [subTab, setSubTab] = useState<StickerStudioTab>(initialTab ?? 'stickers');
  useEffect(() => {
    if (visible && initialTab) {
      setSubTab(initialTab);
      setSearchQuery('');
    }
  }, [visible, initialTab]);
  const [searchQuery, setSearchQuery] = useState('');
  const [emojiGroup, setEmojiGroup] = useState<EmojiSubGroup>('All');
  const [badgeCat, setBadgeCat] = useState<'All' | Exclude<StickerCategory, 'Emojis' | 'GIF'>>('All');
  const [gifCat, setGifCat] = useState<(typeof GIF_SUB_CATEGORIES)[number]>('All');
  const [soundCat, setSoundCat] = useState<(typeof SOUND_SUB_CATEGORIES)[number]>('All');
  const [emojiMotion, setEmojiMotion] = useState<'pulse' | 'bounce' | 'float' | 'swing'>('bounce');
  const [importedPhotoUri, setImportedPhotoUri] = useState<string | null>(null);
  const [importedPhotoLabel, setImportedPhotoLabel] = useState<string>('PHOTO STICKER');
  const [importedPhotoHistory, setImportedPhotoHistory] = useState<Array<{ uri: string; label: string }>>([]);
  const [photoShape, setPhotoShape] = useState<'rect' | 'circle' | 'pill' | 'polaroid'>('rect');
  const [photoBorderHex, setPhotoBorderHex] = useState<string | undefined>('#ffffff');
  const [photoPickHint, setPhotoPickHint] = useState<string | null>(null);
  const [textStickerInput, setTextStickerInput] = useState('WAIT FOR IT...');
  const [textFinishIdx, setTextFinishIdx] = useState(1);
  const [textAccentHex, setTextAccentHex] = useState('#38bdf8');
  const [vectorPackFilter, setVectorPackFilter] = useState<string>('');
  const [vectorTintIdx, setVectorTintIdx] = useState<number>(0);
  const [ossResults, setOssResults] = useState<OpenSourceVectorSticker[]>(CURATED_OSS_VECTORS);
  const [ossLoading, setOssLoading] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<string[]>(['ig_music_widget', 'y2k_chrome_star', 'gif_sparkle']);

  // Custom DIY Sticker Maker state
  const [customText, setCustomText] = useState('DAY 01 · TOKYO');
  const [customSub, setCustomSub] = useState('CREATOR CUT');
  const [customEmoji, setCustomEmoji] = useState('✨');
  const [customFinishIdx, setCustomFinishIdx] = useState(0);
  const [customAccent, setCustomAccent] = useState('#38bdf8');

  // Lightweight shared native-driver animation for Motion (GIF) grid preview cards
  const motionPreviewAnim = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
    if (!visible || (subTab !== 'gif' && subTab !== 'sound' && !searchQuery.trim()) || proc?.env?.JEST_WORKER_ID) {
      motionPreviewAnim.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(motionPreviewAnim, { toValue: 1, duration: 950, useNativeDriver: true }),
        Animated.timing(motionPreviewAnim, { toValue: 0, duration: 950, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [visible, subTab, searchQuery, motionPreviewAnim]);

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
        `https://api.iconify.design/search?query=${encodeURIComponent(queryTerm)}&limit=30&prefixes=fluent-emoji-flat,solar,lucide,tabler`,
      )
        .then(r => (r.ok ? r.json() : null))
        .then((data: { icons?: string[] } | null) => {
          if (cancelled || !data?.icons?.length) return;
          const mapped: OpenSourceVectorSticker[] = data.icons.map(full => {
            const [prefix = 'iconify', name = full] = full.split(':');
            const isColor = prefix === 'fluent-emoji-flat';
            const packName =
              prefix === 'fluent-emoji-flat'
                ? 'Fluent 3D'
                : prefix === 'solar'
                  ? 'Solar'
                  : prefix === 'lucide'
                    ? 'Lucide'
                    : 'Tabler';
            return {
              id: full,
              title: (name || full).replace(/-/g, ' '),
              pack: packName,
              prefix,
              svgUrl: isColor
                ? `https://api.iconify.design/${prefix}/${name}.svg`
                : `https://api.iconify.design/${prefix}/${name}.svg?color=%23f8fafc`,
              accentHex: theme.primary,
            };
          });
          setOssResults(mapped);
        })
        .catch(() => {
          // Keep curated offline open-source vectors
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
  const isSearching = q.length > 0;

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
      (isSearching || badgeCat === 'All' || s.category === badgeCat) &&
      matchesQuery(s),
  );
  const matchedGifs = STICKER_PACK.filter(
    s =>
      s.category === 'GIF' &&
      (isSearching || gifCat === 'All' || s.subGroup === gifCat) &&
      matchesQuery(s),
  );
  const matchedTextStickers = TEXT_STICKER_PRESETS.filter(matchesQuery);
  const matchedSoundStickers = SOUND_STICKER_PACK.filter(
    s => (isSearching || soundCat === 'All' || s.sfxCat === soundCat) && matchesQuery(s),
  );

  const handlePickPhotoSticker = async () => {
    setPhotoPickHint(null);
    try {
      const res = await launchImageLibrary({
        mediaType: 'photo',
        selectionLimit: 1,
        includeBase64: false,
      });
      if (res.didCancel) return;
      const asset = res.assets?.[0];
      if (!asset?.uri) {
        setPhotoPickHint('No photo selected. Try picking an image from your gallery.');
        return;
      }
      const label = (asset.fileName || 'PHOTO STICKER').replace(/\.[^/.]+$/, '').slice(0, 18).toUpperCase();
      setImportedPhotoUri(asset.uri);
      setImportedPhotoLabel(label);
      setImportedPhotoHistory(prev => [
        { uri: asset.uri!, label },
        ...prev.filter(p => p.uri !== asset.uri),
      ].slice(0, 12));
    } catch {
      setPhotoPickHint('Could not open photo library.');
    }
  };

  const handleCommitPhotoSticker = (uri: string, label: string) => {
    if (onAddPhotoSticker) {
      onAddPhotoSticker({
        uri,
        label,
        shape: photoShape,
        borderHex: photoBorderHex,
        borderWidth: photoBorderHex ? 3 : 0,
      });
      return;
    }
    onAddSticker({
      id: `photo_${Date.now()}`,
      emoji: '🖼️',
      label,
      badgeText: label,
      category: 'Aesthetic',
      variant: 'photo',
      bgHex: '#0f172a',
      accentHex: photoBorderHex || '#ffffff',
    });
  };

  const textFinish = CUSTOM_FINISHES[textFinishIdx] ?? CUSTOM_FINISHES[1];
  const textPreviewPreset: StudioStickerPreset = {
    id: `txt_custom_${textStickerInput.trim().toLowerCase().replace(/[^a-z0-9]/g, '_').slice(0, 16) || 'tag'}`,
    emoji: 'Aa',
    label: (textStickerInput.trim() || 'TEXT STICKER').toUpperCase(),
    badgeText: (textStickerInput.trim() || 'WAIT FOR IT...').toUpperCase(),
    category: 'CTA',
    subStyle: textFinish.id,
    variant: 'text',
    bgHex: textFinish.bgHex,
    accentHex: textFinish.id === 'polaroid' ? '#18181b' : textAccentHex,
  };

  const activeTint = VECTOR_TINT_SWATCHES[vectorTintIdx] ?? VECTOR_TINT_SWATCHES[0];
  const filteredVectors = ossResults.filter(v => !vectorPackFilter || v.prefix === vectorPackFilter);

  const toggleFavorite = (id: string) => {
    setFavoriteIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [id, ...prev].slice(0, 14)));
  };

  const quickStripIds = Array.from(new Set([...recentStickerIds, ...favoriteIds])).slice(0, 12);
  const showInspectorDock = Boolean(selectedSticker) || inspectorOpen;

  const customFinish = CUSTOM_FINISHES[customFinishIdx] ?? CUSTOM_FINISHES[0];
  const customPreset: StudioStickerPreset = {
    id: 'custom_maker_preview',
    emoji: customEmoji,
    label: (customText.trim() || 'CUSTOM TAG').toUpperCase(),
    badgeText:
      customFinish.id === 'polaroid'
        ? (customText.trim() || 'MEMORIES').toUpperCase()
        : `${customEmoji} ${(customText.trim() || 'DAY 01').toUpperCase()}`,
    subText: customSub.trim().toUpperCase() || undefined,
    category: 'Aesthetic',
    subStyle: customFinish.id,
    variant: customFinish.variant,
    bgHex: customFinish.bgHex,
    accentHex: customFinish.id === 'polaroid' ? '#18181b' : customAccent,
  };

  const motionScale = motionPreviewAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] });
  const motionFloatY = motionPreviewAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -3] });

  const renderMotionCard = (g: StudioStickerPreset) => (
    <Pressable
      key={g.id}
      testID={`sticker-${g.id}`}
      onPress={() => onAddSticker(g)}
      style={[
        styles.motionCard,
        { backgroundColor: g.bgHex, borderColor: `${g.accentHex}88` },
      ]}
    >
      <Animated.View
        style={[
          styles.motionIconBadge,
          {
            backgroundColor: `${g.accentHex}22`,
            borderColor: `${g.accentHex}66`,
            transform: [{ scale: motionScale }, { translateY: motionFloatY }],
          },
        ]}
      >
        <GifVectorArtwork gifStyle={g.gifStyle} accent={g.accentHex} size={32} />
      </Animated.View>
    </Pressable>
  );

  const renderSoundCard = (snd: StudioStickerPreset) => (
    <Pressable
      key={snd.id}
      testID={`sticker-${snd.id}`}
      onPress={() => onAddSticker(snd)}
      style={[
        styles.soundCard,
        { backgroundColor: snd.bgHex, borderColor: `${snd.accentHex}88` },
      ]}
    >
      <View style={styles.soundCardTop}>
        <Animated.View
          style={[
            styles.motionIconBadge,
            {
              backgroundColor: `${snd.accentHex}22`,
              borderColor: `${snd.accentHex}66`,
              transform: [{ scale: motionScale }, { translateY: motionFloatY }],
            },
          ]}
        >
          <GifVectorArtwork gifStyle={snd.gifStyle} accent={snd.accentHex} size={28} />
        </Animated.View>
        <View style={[styles.sfxBadgePill, { backgroundColor: `${snd.accentHex}28`, borderColor: `${snd.accentHex}66` }]}>
          <StudioIcon name="sound" size={10} color={snd.accentHex} />
          <Text style={[styles.sfxBadgeText, { color: snd.accentHex }]}>
            {snd.sfxDurationSec ?? 0.5}s
          </Text>
        </View>
      </View>
    </Pressable>
  );

  const renderCreatorCard = (st: StudioStickerPreset) => {
    const isFav = favoriteIds.includes(st.id);
    return (
      <View key={st.id} style={styles.creatorCardOuter}>
        <Pressable
          testID={`sticker-${st.id}`}
          onPress={() => onAddSticker(st)}
          style={styles.creatorCardPress}
        >
          <View style={styles.creatorPreviewStage}>
            <StickerPresetPreview preset={st} />
          </View>
        </Pressable>
        <Pressable
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={() => toggleFavorite(st.id)}
          style={styles.favStarCorner}
        >
          <Text style={[styles.favStar, isFav && { color: theme.primary }]}>
            {isFav ? '★' : '☆'}
          </Text>
        </Pressable>
      </View>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      <View testID="stickers-studio-screen-modal" style={styles.screen}>
        {/* Modern Studio Top Header */}
        <View style={styles.topBar}>
        <Pressable testID="close-stickers-screen-btn" onPress={onClose} style={styles.doneBtn}>
          <Text style={styles.doneBtnText}>Done</Text>
        </Pressable>
        <View style={styles.flexOne}>
          <Text numberOfLines={1} style={styles.title}>Stickers</Text>
        </View>
        <Pressable
          testID="sticker-inspector-toggle-btn"
          onPress={() => setInspectorOpen(prev => !prev)}
          style={[styles.tuneBtn, showInspectorDock && styles.tuneBtnActive]}
        >
          <StudioIcon name="sliders" size={13} color={showInspectorDock ? theme.primary : theme.textSecondary} />
          <Text style={[styles.tuneBtnText, showInspectorDock && { color: theme.primary }]}>
            {stickers.length > 0 ? `${stickers.length} Active` : 'Tune'}
          </Text>
        </Pressable>
      </View>

        {/* Sleek Search Bar */}
        <View style={styles.searchWrap}>
          <StudioIcon name="sparkles" size={14} color={theme.primary} />
          <TextInput
            testID="sticker-search-input"
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search stickers, GIFs, text, sound FX & emojis..."
            placeholderTextColor={theme.textMuted}
            style={styles.searchInput}
          />
          {isSearching && (
            <Pressable
              testID="sticker-search-clear-btn"
              onPress={() => setSearchQuery('')}
              style={styles.clearBtn}
            >
              <StudioIcon name="close" size={13} color={theme.textSecondary} />
            </Pressable>
          )}
        </View>

        {/* Recent / Starred Quick Strip */}
        {quickStripIds.length > 0 && !isSearching && (
          <ScrollView
            testID="sticker-recent-strip"
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.recentScroll}
            contentContainerStyle={styles.rowStrip}
          >
            {quickStripIds.map(rid => {
              const preset = STICKER_PACK.find(s => s.id === rid);
              if (!preset) return null;
              return (
                <Pressable
                  key={`rec_${rid}`}
                  testID={`sticker-recent-${rid}`}
                  onPress={() => onAddSticker(preset)}
                  style={[styles.quickChip, { backgroundColor: preset.bgHex, borderColor: `${preset.accentHex}88` }]}
                >
                  {preset.gifStyle ? (
                    <GifVectorArtwork gifStyle={preset.gifStyle} accent={preset.accentHex} size={18} />
                  ) : (
                    <Text style={styles.quickChipEmoji}>{preset.emoji}</Text>
                  )}
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        {/* Icon + Label Navigation Tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.tabsScroll}
          contentContainerStyle={styles.tabsRow}
        >
          {(
            [
              { id: 'import', label: 'Import', icon: 'image' },
              { id: 'gif', label: 'GIF', icon: 'animate' },
              { id: 'stickers', label: 'Sticker', icon: 'sticker' },
              { id: 'text', label: 'Text', icon: 'text' },
              { id: 'emojis', label: 'Emoji', icon: 'smile' },
              { id: 'sound', label: 'Sound', icon: 'sound' },
              { id: 'oss', label: 'Vectors', icon: 'sparkles' },
              { id: 'custom', label: 'Custom', icon: 'plus' },
            ] as Array<{ id: StickerStudioTab; label: string; icon: StudioIconName }>
          ).map(tab => {
            const active = !isSearching && subTab === tab.id;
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
                  if (isSearching) setSearchQuery('');
                  setSubTab(tab.id);
                }}
                style={[styles.tabPill, active && styles.tabPillActive]}
              >
                <StudioIcon
                  name={tab.icon}
                  size={14}
                  color={active ? '#ffffff' : theme.textSecondary}
                />
                <Text numberOfLines={1} style={[styles.tabText, active && styles.tabTextActive]}>
                  {tab.label}
                  {locked ? ' 🔒' : ''}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {/* Main Scrollable Content Area */}
        <ScrollView
          style={styles.bodyScroll}
          contentContainerStyle={styles.bodyContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Unified Smart Search View across all packs */}
          {isSearching ? (
            matchedStickers.length === 0 &&
            matchedGifs.length === 0 &&
            matchedTextStickers.length === 0 &&
            matchedSoundStickers.length === 0 &&
            matchedEmojis.length === 0 ? (
              <View testID="sticker-search-empty" style={styles.emptyBox}>
                <StudioIcon name="sparkles" size={24} color={theme.textMuted} />
                <Text style={styles.emptyTitle}>No stickers match "{searchQuery.trim()}"</Text>
                <Text style={styles.emptyText}>Try "fire", "4k", "music", "pov", or "ding".</Text>
                <Pressable
                  testID="sticker-search-empty-clear-btn"
                  onPress={() => setSearchQuery('')}
                  style={styles.doneBtn}
                >
                  <Text style={styles.doneBtnText}>Clear Search</Text>
                </Pressable>
              </View>
            ) : (
              <>
                {matchedStickers.length > 0 && (
                  <View style={styles.sectionBlock}>
                    <Text style={styles.sectionHeading}>
                      Creator Stickers ({matchedStickers.length})
                    </Text>
                    <View style={styles.creatorGrid}>{matchedStickers.map(renderCreatorCard)}</View>
                  </View>
                )}
                {matchedGifs.length > 0 && (
                  <View style={styles.sectionBlock}>
                    <Text style={styles.sectionHeading}>
                      Motion Stickers ({matchedGifs.length})
                    </Text>
                    <View style={styles.creatorGrid}>{matchedGifs.map(renderMotionCard)}</View>
                  </View>
                )}
                {matchedTextStickers.length > 0 && (
                  <View style={styles.sectionBlock}>
                    <Text style={styles.sectionHeading}>
                      Text Stickers ({matchedTextStickers.length})
                    </Text>
                    <View style={styles.creatorGrid}>{matchedTextStickers.map(renderCreatorCard)}</View>
                  </View>
                )}
                {matchedSoundStickers.length > 0 && (
                  <View style={styles.sectionBlock}>
                    <Text style={styles.sectionHeading}>
                      Sound-Synced Stickers ({matchedSoundStickers.length})
                    </Text>
                    <View style={styles.creatorGrid}>{matchedSoundStickers.map(renderSoundCard)}</View>
                  </View>
                )}
                {(matchedEmojis.length > 0 || subTab === 'emojis') && (
                  <View style={styles.sectionBlock}>
                    <Text style={styles.sectionHeading}>
                      Reactions & Emojis ({matchedEmojis.length})
                    </Text>
                    {subTab === 'emojis' && (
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
                    )}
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
                  </View>
                )}
              </>
            )
          ) : (
            <>
              {/* TAB 0: IMPORT PHOTO AS STICKER */}
              {subTab === 'import' && (
                <View testID="import-photo-sticker-panel" style={styles.customBuilderCard}>
                  <View style={styles.ossHeaderRow}>
                    <View>
                      <Text style={styles.sectionHeading}>Import Photo as Sticker</Text>
                      <Text style={styles.emptyText}>Cutout shapes & die-cut sticker borders</Text>
                    </View>
                    <Pressable
                      testID="import-photo-sticker-btn"
                      onPress={handlePickPhotoSticker}
                      style={styles.doneBtn}
                    >
                      <StudioIcon name="image" size={14} color="#ffffff" />
                      <Text style={styles.doneBtnText}>Pick Photo</Text>
                    </Pressable>
                  </View>

                  {photoPickHint && (
                    <Text style={styles.photoHintText}>{photoPickHint}</Text>
                  )}

                  {importedPhotoUri ? (
                    <View style={styles.photoPreviewStage}>
                      <View
                        style={[
                          styles.photoCutoutFrame,
                          photoShape === 'circle' && styles.photoCutoutCircle,
                          photoShape === 'pill' && styles.photoCutoutPill,
                          photoShape === 'polaroid' && styles.photoCutoutPolaroid,
                          photoBorderHex
                            ? { borderColor: photoBorderHex, borderWidth: 3 }
                            : { borderWidth: 0 },
                        ]}
                      >
                        <Image
                          source={{ uri: importedPhotoUri }}
                          style={[
                            styles.photoCutoutImg,
                            photoShape === 'circle' && styles.photoCutoutCircle,
                            photoShape === 'pill' && styles.photoCutoutPill,
                          ]}
                          resizeMode="cover"
                        />
                        {photoShape === 'polaroid' && (
                          <Text numberOfLines={1} style={styles.polaroidCaptionText}>
                            {importedPhotoLabel}
                          </Text>
                        )}
                      </View>
                    </View>
                  ) : (
                    <Pressable
                      onPress={handlePickPhotoSticker}
                      style={styles.photoDropEmpty}
                    >
                      <StudioIcon name="image" size={28} color={theme.primary} />
                      <Text style={styles.emptyTitle}>Tap to import any photo or PNG</Text>
                      <Text style={styles.emptyText}>
                        Turn selfies, logos, or cutouts into die-cut timeline stickers
                      </Text>
                    </Pressable>
                  )}

                  <Text style={styles.fieldLabel}>Cutout Shape</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowStrip}>
                    {PHOTO_SHAPES.map(sh => (
                      <Pressable
                        key={sh.id}
                        testID={`photo-shape-${sh.id}`}
                        onPress={() => setPhotoShape(sh.id)}
                        style={[styles.miniPill, photoShape === sh.id && styles.miniPillActive]}
                      >
                        <Text style={[styles.miniPillText, photoShape === sh.id && styles.miniPillTextActive]}>
                          {sh.label}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>

                  <View style={styles.tintRow}>
                    <Text style={styles.fieldLabel}>Border:</Text>
                    {PHOTO_BORDERS.map(bd => {
                      const active = photoBorderHex === bd.hex;
                      return (
                        <Pressable
                          key={bd.id}
                          testID={`photo-border-${bd.id}`}
                          onPress={() => setPhotoBorderHex(bd.hex)}
                          style={[
                            styles.swatchDot,
                            bd.hex
                              ? { backgroundColor: bd.hex }
                              : { backgroundColor: theme.surfaceSubtle, borderColor: theme.border, borderWidth: 1.5 },
                            active && styles.swatchDotActive,
                          ]}
                        >
                          {!bd.hex && (
                            <StudioIcon name="close" size={11} color={theme.textMuted} />
                          )}
                        </Pressable>
                      );
                    })}
                  </View>

                  {importedPhotoUri && (
                    <Pressable
                      testID="add-photo-sticker-btn"
                      onPress={() => handleCommitPhotoSticker(importedPhotoUri, importedPhotoLabel)}
                      style={styles.customAddBtn}
                    >
                      <StudioIcon name="plus" size={15} color="#ffffff" />
                      <Text style={styles.customAddBtnText}>Add Photo Sticker to Timeline</Text>
                    </Pressable>
                  )}

                  {importedPhotoHistory.length > 0 && (
                    <View style={styles.sectionBlock}>
                      <Text style={styles.fieldLabel}>Recent Imported Photos</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowStrip}>
                        {importedPhotoHistory.map(item => (
                          <Pressable
                            key={item.uri}
                            onPress={() => {
                              setImportedPhotoUri(item.uri);
                              setImportedPhotoLabel(item.label);
                              handleCommitPhotoSticker(item.uri, item.label);
                            }}
                            style={styles.recentPhotoThumbWrap}
                          >
                            <Image source={{ uri: item.uri }} style={styles.recentPhotoThumb} resizeMode="cover" />
                          </Pressable>
                        ))}
                      </ScrollView>
                    </View>
                  )}
                </View>
              )}

              {/* TAB 1: CREATOR STICKER DROPS */}
              {subTab === 'stickers' && (
                <>
                  {/* Trending Collections Quick-Jump Strip */}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.collectionsRow}>
                    {TRENDING_COLLECTIONS.map(col => (
                      <Pressable
                        key={col.id}
                        testID={`sticker-collection-${col.id}`}
                        onPress={() => setBadgeCat(col.cat)}
                        style={[
                          styles.collectionCard,
                          { borderColor: badgeCat === col.cat ? col.accent : theme.border },
                        ]}
                      >
                        <View style={[styles.collectionBadge, { backgroundColor: `${col.accent}24` }]}>
                          <Text style={[styles.collectionBadgeText, { color: col.accent }]}>{col.badge}</Text>
                        </View>
                        <Text numberOfLines={1} style={styles.collectionTitle}>{col.title}</Text>
                        <Text numberOfLines={1} style={styles.collectionSub}>{col.subtitle}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>

                  {/* Category Filter Pills */}
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowStrip}>
                    {STICKER_BADGE_CATEGORIES.map(cat => (
                      <Pressable
                        key={cat}
                        testID={`sticker-cat-${cat.toLowerCase().replace(/[^a-z]/g, '')}`}
                        onPress={() => setBadgeCat(cat)}
                        style={[styles.miniPill, badgeCat === cat && styles.miniPillActive]}
                      >
                        <Text style={[styles.miniPillText, badgeCat === cat && styles.miniPillTextActive]}>
                          {cat === 'IG Stories' ? 'Story' : cat}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>

                  <View style={styles.creatorGrid}>{matchedStickers.map(renderCreatorCard)}</View>
                </>
              )}

              {/* TAB 2: ANIMATED MOTION LOOPS + OFFLINE LOTTIE PACK */}
              {subTab === 'gif' && (
                <>
                  <Text style={styles.ossInfoText}>Lottie Motion Badges (MIT Offline)</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowStrip}>
                    {MOTION_LOTTIE_LINKS.map(item => {
                      const lottieObj = OFFLINE_LOTTIE_PACK[item.lottieKey];
                      const preset = STICKER_PACK.find(s => s.id === item.presetId);
                      if (!lottieObj || !preset) return null;
                      return (
                        <Pressable
                          key={`lot_${item.lottieKey}`}
                          testID={`lottie-motion-${item.lottieKey}`}
                          onPress={() => onAddSticker(preset)}
                          style={[styles.lottieChipCard, { borderColor: `${lottieObj.accent}55` }]}
                        >
                          <View style={[styles.lottieBox, { backgroundColor: '#f8fafc' }]}>
                            <SafeLottieView
                              source={lottieObj.animationData as unknown as string}
                              style={styles.lottieAnimView}
                              fallbackColor={lottieObj.accent}
                              fallbackSize={20}
                            />
                          </View>
                          <Text numberOfLines={1} style={styles.lottieChipLabel}>{lottieObj.label}</Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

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
                  <View style={styles.creatorGrid}>{matchedGifs.map(renderMotionCard)}</View>
                </>
              )}

              {/* TAB 3: OPEN-SOURCE VECTOR LIBRARY WITH PACK & TINT CONTROLS */}
              {subTab === 'oss' && (
                <>
                  <View style={styles.ossHeaderRow}>
                    <Text style={styles.ossInfoText}>Iconify Vector Studio · MIT / CC0</Text>
                    {ossLoading && <ActivityIndicator size="small" color={theme.primary} />}
                  </View>

                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowStrip}>
                    {VECTOR_PACK_FILTERS.map(pf => {
                      const active = vectorPackFilter === pf.prefix;
                      return (
                        <Pressable
                          key={pf.id}
                          onPress={() => setVectorPackFilter(pf.prefix)}
                          style={[styles.miniPill, active && styles.miniPillActive]}
                        >
                          <Text style={[styles.miniPillText, active && styles.miniPillTextActive]}>
                            {pf.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>

                  <View style={styles.tintRow}>
                    <Text style={styles.tintLabel}>Tint:</Text>
                    {VECTOR_TINT_SWATCHES.map((sw, idx) => {
                      const selectedTint = vectorTintIdx === idx;
                      return (
                        <Pressable
                          key={sw.id}
                          onPress={() => setVectorTintIdx(idx)}
                          style={[
                            styles.swatchDot,
                            { backgroundColor: sw.hex },
                            selectedTint && styles.swatchDotActive,
                          ]}
                        />
                      );
                    })}
                  </View>

                  <View style={styles.vectorGrid}>
                    {filteredVectors.map(vec => {
                      const tinted = applyVectorTint(vec, activeTint);
                      return (
                        <Pressable
                          key={vec.id}
                          testID={`oss-vector-${vec.id}`}
                          onPress={() =>
                            onAddOpenVector({
                              id: vec.id,
                              title: vec.title,
                              svgUrl: tinted.svgUrl,
                              accentHex: tinted.accentHex,
                            })
                          }
                          style={styles.vectorCard}
                        >
                          <View style={styles.vectorPreviewBox}>
                            <SafeSvgUri
                              uri={tinted.svgUrl}
                              width={36}
                              height={36}
                              fallbackColor={tinted.accentHex}
                              fallbackSize={26}
                            />
                          </View>
                          <Text numberOfLines={1} style={styles.vectorTitle}>{vec.title}</Text>
                          <Text numberOfLines={1} style={styles.vectorPack}>{vec.pack}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}

              {/* TAB 3B: TEXT STICKERS & CREATOR CALLOUTS */}
              {subTab === 'text' && (
                <View testID="text-stickers-panel" style={styles.sectionBlock}>
                  <View style={styles.customBuilderCard}>
                    <Text style={styles.sectionHeading}>Quick Text Sticker</Text>
                    <View style={styles.customStageBox}>
                      <StickerPresetPreview preset={textPreviewPreset} />
                    </View>
                    <TextInput
                      testID="text-sticker-input"
                      value={textStickerInput}
                      onChangeText={setTextStickerInput}
                      placeholder="Type callout, hook, or label..."
                      placeholderTextColor={theme.textMuted}
                      style={styles.customInput}
                      maxLength={32}
                    />
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowStrip}>
                      {CUSTOM_FINISHES.map((fin, idx) => (
                        <Pressable
                          key={fin.id}
                          onPress={() => setTextFinishIdx(idx)}
                          style={[styles.miniPill, textFinishIdx === idx && styles.miniPillActive]}
                        >
                          <Text style={[styles.miniPillText, textFinishIdx === idx && styles.miniPillTextActive]}>
                            {fin.label}
                          </Text>
                        </Pressable>
                      ))}
                    </ScrollView>
                    <View style={styles.tintRow}>
                      <Text style={styles.tintLabel}>Color:</Text>
                      {VECTOR_TINT_SWATCHES.map(sw => (
                        <Pressable
                          key={sw.id}
                          onPress={() => setTextAccentHex(sw.hex)}
                          style={[
                            styles.swatchDot,
                            { backgroundColor: sw.hex },
                            textAccentHex === sw.hex && styles.swatchDotActive,
                          ]}
                        />
                      ))}
                    </View>
                    <Pressable
                      testID="add-text-sticker-btn"
                      onPress={() => onAddSticker(textPreviewPreset)}
                      style={styles.customAddBtn}
                    >
                      <StudioIcon name="plus" size={15} color="#ffffff" />
                      <Text style={styles.customAddBtnText}>Add Text Sticker</Text>
                    </Pressable>
                  </View>

                  <Text style={styles.sectionHeading}>Viral Callouts ({matchedTextStickers.length})</Text>
                  <View style={styles.creatorGrid}>{matchedTextStickers.map(renderCreatorCard)}</View>
                </View>
              )}

              {/* TAB 4: REACTIONS & EMOJIS */}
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
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowStrip}>
                    <Text style={styles.tintLabel}>Motion:</Text>
                    {(['pulse', 'bounce', 'float', 'swing'] as const).map(mot => (
                      <Pressable
                        key={mot}
                        testID={`emoji-motion-${mot}`}
                        onPress={() => setEmojiMotion(mot)}
                        style={[styles.miniPill, emojiMotion === mot && styles.miniPillActive]}
                      >
                        <Text style={[styles.miniPillText, emojiMotion === mot && styles.miniPillTextActive]}>
                          {mot}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                  <View style={styles.emojiGrid}>
                    {matchedEmojis.map(em => (
                      <Pressable
                        key={em.id}
                        testID={`sticker-${em.id}`}
                        onPress={() => onAddSticker({ ...em, loopMotion: emojiMotion })}
                        style={styles.emojiCell}
                      >
                        <Text style={styles.emojiChar}>{em.emoji}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              )}

              {/* TAB 5: STICKERS WITH SOUND (SFX-SYNCED) */}
              {subTab === 'sound' && (
                <View testID="sound-stickers-panel" style={styles.sectionBlock}>
                  <View style={styles.ossHeaderRow}>
                    <Text style={styles.ossInfoText}>Sound-Synced Stickers · Auto SFX on Timeline</Text>
                  </View>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowStrip}>
                    {SOUND_SUB_CATEGORIES.map(cat => (
                      <Pressable
                        key={cat}
                        testID={`sound-cat-${cat.toLowerCase().replace(/[^a-z]/g, '')}`}
                        onPress={() => setSoundCat(cat)}
                        style={[styles.miniPill, soundCat === cat && styles.miniPillActive]}
                      >
                        <Text style={[styles.miniPillText, soundCat === cat && styles.miniPillTextActive]}>
                          {cat}
                        </Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                  <View style={styles.creatorGrid}>{matchedSoundStickers.map(renderSoundCard)}</View>
                </View>
              )}

              {/* TAB 5: CUSTOM DIY STICKER STUDIO */}
              {subTab === 'custom' && (
                <View testID="custom-sticker-builder" style={styles.customBuilderCard}>
                  <Text style={styles.sectionHeading}>Custom Sticker Maker</Text>
                  <View style={styles.customStageBox}>
                    <StickerPresetPreview preset={customPreset} />
                  </View>

                  <Text style={styles.fieldLabel}>Headline Badge</Text>
                  <TextInput
                    testID="custom-sticker-text-input"
                    value={customText}
                    onChangeText={setCustomText}
                    placeholder="e.g. DAY 01 · TOKYO"
                    placeholderTextColor={theme.textMuted}
                    style={styles.customInput}
                    maxLength={28}
                  />

                  <Text style={styles.fieldLabel}>Subtitle Tag (Optional)</Text>
                  <TextInput
                    value={customSub}
                    onChangeText={setCustomSub}
                    placeholder="e.g. CREATOR CUT"
                    placeholderTextColor={theme.textMuted}
                    style={styles.customInput}
                    maxLength={24}
                  />

                  <Text style={styles.fieldLabel}>Lead Icon</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowStrip}>
                    {CUSTOM_EMOJIS.map(em => (
                      <Pressable
                        key={em}
                        onPress={() => setCustomEmoji(em)}
                        style={[styles.emojiChipSmall, customEmoji === em && styles.miniPillActive]}
                      >
                        <Text style={styles.emojiChipChar}>{em}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>

                  <Text style={styles.fieldLabel}>Finish Style</Text>
                  <View style={styles.rowStripWrap}>
                    {CUSTOM_FINISHES.map((fin, idx) => (
                      <Pressable
                        key={fin.id}
                        onPress={() => setCustomFinishIdx(idx)}
                        style={[styles.miniPill, customFinishIdx === idx && styles.miniPillActive]}
                      >
                        <Text style={[styles.miniPillText, customFinishIdx === idx && styles.miniPillTextActive]}>
                          {fin.label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>

                  <View style={styles.tintRow}>
                    <Text style={styles.tintLabel}>Accent:</Text>
                    {VECTOR_TINT_SWATCHES.map(sw => (
                      <Pressable
                        key={sw.id}
                        onPress={() => setCustomAccent(sw.hex)}
                        style={[
                          styles.swatchDot,
                          { backgroundColor: sw.hex },
                          customAccent === sw.hex && styles.swatchDotActive,
                        ]}
                      />
                    ))}
                  </View>

                  <Pressable
                    testID="add-custom-sticker-btn"
                    onPress={() => onAddSticker(customPreset)}
                    style={styles.customAddBtn}
                  >
                    <StudioIcon name="plus" size={15} color="#ffffff" />
                    <Text style={styles.customAddBtnText}>Add Custom Sticker to Timeline</Text>
                  </Pressable>
                </View>
              )}
            </>
          )}

          {/* Active Stickers Strip */}
          {stickers.length > 0 && (
            <View style={styles.activeSection}>
              <Text style={styles.ossInfoText}>
                On Timeline ({stickers.length}) — Tap to Remove
              </Text>
              <View style={styles.rowStripWrap}>
                {stickers.map(st => (
                  <Pressable
                    key={st.sticker_id}
                    onPress={() => onRemoveSticker(st.sticker_id)}
                    style={styles.removeChip}
                  >
                    <Text style={styles.removeChipText}>
                      {st.emoji || st.label}
                      {st.sfx_label ? ` 🔊 ${st.sfx_label}` : ''} ({(Number(st.start_sec) || 0).toFixed(1)}s–{(Number(st.end_sec) || 0).toFixed(1)}s) ✕
                    </Text>
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </ScrollView>

        {/* Collapsible Bottom Inspector & Placement Dock */}
        {showInspectorDock && (
          <View style={styles.bottomInspectorDock}>
            <View style={styles.inspectorHeaderRow}>
              <Text style={styles.inspectorTitle}>
                {selectedSticker
                  ? `Editing: ${selectedSticker.label}`
                  : 'Default Placement'}
              </Text>
              <Pressable onPress={() => setInspectorOpen(false)}>
                <StudioIcon name="chevronDown" size={16} color={theme.textSecondary} />
              </Pressable>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rowStrip}>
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
              {[0.8, 1.0, 1.35, 1.6].map(sc => (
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
            </ScrollView>

            {selectedSticker && (
              <ScrollView
                testID="selected-sticker-inspector"
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.rowStrip}
                style={styles.inspectorSecondRow}
              >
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
                  onPress={() => {
                    const nextOp = (selectedSticker.opacity ?? 1) <= 0.3 ? 1.0 : Number(((selectedSticker.opacity ?? 1) - 0.2).toFixed(2));
                    onUpdateSticker(selectedSticker.sticker_id, { opacity: nextOp });
                  }}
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
                <Pressable
                  onPress={() => onRemoveSticker(selectedSticker.sticker_id)}
                  style={styles.removeChip}
                >
                  <Text style={styles.removeChipText}>Delete</Text>
                </Pressable>
              </ScrollView>
            )}
          </View>
        )}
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
    inlineScreen: {
      backgroundColor: t.bg,
      paddingTop: 4,
      paddingBottom: 12,
    },
    topBarInline: {
      paddingHorizontal: 10,
      paddingBottom: 8,
    },
    flexOne: { flex: 1 },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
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
    title: { color: t.textPrimary, fontSize: 15.5, fontWeight: '900' },
    sub: { color: t.textMuted, fontSize: 10, fontWeight: '600', marginTop: 1 },
    tuneBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    tuneBtnActive: {
      backgroundColor: t.primarySoft,
      borderColor: t.primary,
    },
    tuneBtnText: { color: t.textSecondary, fontSize: 11, fontWeight: '800' },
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
      gap: 8,
      marginHorizontal: 14,
      marginTop: 10,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingHorizontal: 12,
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
    rowStrip: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    rowStripWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
    stripLeadLabel: { color: t.textMuted, fontSize: 9.5, fontWeight: '900', letterSpacing: 0.7 },
    quickChip: {
      width: 34,
      height: 34,
      borderWidth: 1,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    quickChipEmoji: { fontSize: 16 },
    quickChipText: { color: t.textPrimary, fontSize: 10.5, fontWeight: '800' },
    tabsScroll: { maxHeight: 40, marginTop: 10 },
    tabsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      paddingHorizontal: 14,
    },
    tabPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingVertical: 7,
      paddingHorizontal: 12,
    },
    tabPillActive: { backgroundColor: t.primary, borderColor: t.primary },
    tabText: { color: t.textSecondary, fontSize: 11, fontWeight: '800' },
    tabTextActive: { color: '#ffffff', fontWeight: '900' },
    miniPill: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingHorizontal: 11,
      paddingVertical: 6,
    },
    miniPillActive: { backgroundColor: t.primarySoft, borderColor: t.primary },
    miniPillText: { color: t.textSecondary, fontSize: 11, fontWeight: '800' },
    miniPillTextActive: { color: t.primary },
    hotTagPill: {
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 4,
    },
    hotTagText: { color: t.primary, fontSize: 10.5, fontWeight: '800' },
    collectionsRow: { flexDirection: 'row', gap: 9 },
    collectionCard: {
      width: 144,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderRadius: RADII.lg,
      padding: 10,
      gap: 4,
    },
    collectionBadge: {
      alignSelf: 'flex-start',
      borderRadius: RADII.pill,
      paddingHorizontal: 7,
      paddingVertical: 2,
    },
    collectionBadgeText: { fontSize: 8.5, fontWeight: '900', letterSpacing: 0.6 },
    collectionTitle: { color: t.textPrimary, fontSize: 12, fontWeight: '900', marginTop: 2 },
    collectionSub: { color: t.textMuted, fontSize: 9.5, fontWeight: '600' },
    bodyScroll: { flex: 1, marginTop: 10 },
    bodyContent: { paddingHorizontal: 14, paddingBottom: 28, gap: 12 },
    sectionBlock: { gap: 8 },
    sectionHeading: { color: t.textPrimary, fontSize: 13, fontWeight: '900' },
    creatorGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    creatorCardOuter: {
      width: '31.5%',
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.lg,
      overflow: 'hidden',
      position: 'relative',
    },
    creatorCardPress: { padding: 8 },
    creatorPreviewStage: {
      minHeight: 74,
      backgroundColor: t.bg,
      borderRadius: RADII.md,
      padding: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    favStarCorner: {
      position: 'absolute',
      top: 5,
      right: 6,
      zIndex: 4,
    },
    creatorMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 6,
    },
    creatorCardLabel: { color: t.textPrimary, fontSize: 11, fontWeight: '800', flex: 1 },
    creatorMetaRight: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    creatorCardCat: { color: t.textMuted, fontSize: 9, fontWeight: '700' },
    favStar: { color: t.textMuted, fontSize: 13, fontWeight: '900' },
    motionCard: {
      width: '31.5%',
      aspectRatio: 1,
      borderRadius: RADII.lg,
      borderWidth: 1.3,
      padding: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    motionTopRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    motionIconBadge: {
      width: 50,
      height: 50,
      borderRadius: 15,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    motionPill: { borderRadius: RADII.pill, paddingHorizontal: 7, paddingVertical: 3 },
    motionPillText: { fontSize: 8.5, fontWeight: '900', letterSpacing: 0.5 },
    motionCardTitle: { fontSize: 12, fontWeight: '900' },
    motionCardSub: { color: 'rgba(248,250,252,0.75)', fontSize: 9.5, fontWeight: '700' },
    lottieChipCard: {
      width: 78,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderRadius: RADII.md,
      padding: 7,
      alignItems: 'center',
      gap: 4,
    },
    lottieBox: {
      width: 36,
      height: 36,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    lottieAnimView: { width: 28, height: 28 },
    lottieChipLabel: { color: t.textPrimary, fontSize: 9.5, fontWeight: '800' },
    ossHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    ossInfoText: { color: t.textSecondary, fontSize: 11, fontWeight: '800' },
    tintRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },
    tintLabel: { color: t.textMuted, fontSize: 11, fontWeight: '800' },
    swatchDot: {
      width: 22,
      height: 22,
      borderRadius: 11,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    swatchDotActive: {
      borderColor: '#ffffff',
      transform: [{ scale: 1.12 }],
    },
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
    emojiGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
    emojiCell: {
      width: '17.8%',
      aspectRatio: 1,
      borderRadius: RADII.md,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emojiChar: { fontSize: 25, color: t.textPrimary },
    customBuilderCard: {
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.lg,
      padding: 13,
      gap: 10,
    },
    customStageBox: {
      minHeight: 74,
      backgroundColor: t.bg,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 12,
    },
    fieldLabel: { color: t.textSecondary, fontSize: 11, fontWeight: '800' },
    customInput: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.md,
      paddingHorizontal: 11,
      paddingVertical: 8,
      color: t.textPrimary,
      fontSize: 12.5,
      fontWeight: '700',
    },
    emojiChipSmall: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.md,
      paddingHorizontal: 10,
      paddingVertical: 6,
    },
    emojiChipChar: { fontSize: 17, color: t.textPrimary },
    customAddBtn: {
      marginTop: 4,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: t.primary,
      borderRadius: RADII.pill,
      paddingVertical: 11,
    },
    customAddBtnText: { color: '#ffffff', fontSize: 12.5, fontWeight: '900' },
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
      borderRadius: RADII.lg,
      padding: 22,
      alignItems: 'center',
      gap: 8,
    },
    emptyTitle: { color: t.textPrimary, fontSize: 13.5, fontWeight: '900' },
    emptyText: { color: t.textMuted, fontSize: 11.5, fontWeight: '600' },
    bottomInspectorDock: {
      backgroundColor: t.surface,
      borderTopWidth: 1,
      borderTopColor: t.border,
      paddingHorizontal: 14,
      paddingTop: 9,
      paddingBottom: Platform.OS === 'android' ? 14 : 24,
      gap: 8,
    },
    inspectorHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    inspectorTitle: { color: t.textPrimary, fontSize: 11.5, fontWeight: '900' },
    inspectorSecondRow: { maxHeight: 36 },
    soundCard: {
      width: '31.5%',
      aspectRatio: 1,
      borderRadius: RADII.lg,
      borderWidth: 1.3,
      padding: 10,
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    soundCardTop: {
      flex: 1,
      width: '100%',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    sfxBadgePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      borderWidth: 1,
      borderRadius: RADII.pill,
      paddingHorizontal: 7,
      paddingVertical: 3,
    },
    sfxBadgeText: { fontSize: 9, fontWeight: '900', letterSpacing: 0.4 },
    soundCardSub: { color: 'rgba(248,250,252,0.75)', fontSize: 9.5, fontWeight: '700' },
    photoHintText: { color: t.dangerText, fontSize: 11, fontWeight: '700' },
    photoDropEmpty: {
      minHeight: 118,
      borderRadius: RADII.lg,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: t.border,
      backgroundColor: t.bg,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 16,
      gap: 6,
    },
    photoPreviewStage: {
      minHeight: 128,
      borderRadius: RADII.lg,
      backgroundColor: t.bg,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 14,
    },
    photoCutoutFrame: {
      borderRadius: 14,
      overflow: 'hidden',
      backgroundColor: '#0f172a',
      alignItems: 'center',
    },
    photoCutoutImg: { width: 88, height: 88, borderRadius: 11 },
    photoCutoutCircle: { borderRadius: 999 },
    photoCutoutPill: { width: 112, height: 74, borderRadius: 999 },
    photoCutoutPolaroid: {
      backgroundColor: '#f8fafc',
      padding: 6,
      paddingBottom: 10,
      borderRadius: 8,
    },
    polaroidCaptionText: {
      color: '#18181b',
      fontSize: 9,
      fontWeight: '900',
      marginTop: 5,
      maxWidth: 84,
      letterSpacing: 0.6,
    },
    recentPhotoThumbWrap: {
      width: 48,
      height: 48,
      borderRadius: 10,
      overflow: 'hidden',
      borderWidth: 1,
      borderColor: t.border,
    },
    recentPhotoThumb: { width: '100%', height: '100%' },
  });
}
