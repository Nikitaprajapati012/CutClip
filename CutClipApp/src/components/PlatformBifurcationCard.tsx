import React, { useMemo, useState } from 'react';
import {
  Pressable,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PLATFORM_ALGO_RULES } from '../data/presets';
import {
  CARD_ELEVATION,
  RADII,
  SPACING,
  type ThemePalette,
} from '../theme/tokens';
import type { CompositionBlueprint, PlatformKey } from '../types/cutclip';

interface Props {
  theme: ThemePalette;
  blueprint: CompositionBlueprint;
  onUpdateBlueprint: (updated: CompositionBlueprint) => void;
}

export function PlatformBifurcationCard({
  theme,
  blueprint,
  onUpdateBlueprint,
}: Props): React.JSX.Element {
  const styles = useMemo(() => createStyles(theme), [theme]);

  const [activePlatform, setActivePlatform] = useState<PlatformKey>('youtube');
  const [selectedTitleIdx, setSelectedTitleIdx] = useState(0);
  const [showTips, setShowTips] = useState(false);

  const rules = PLATFORM_ALGO_RULES[activePlatform];
  const yt = blueprint.platform_packages.youtube;
  const ig = blueprint.platform_packages.instagram;
  const fb = blueprint.platform_packages.facebook;

  const postTime =
    activePlatform === 'youtube'
      ? yt?.recommended_post_time
      : activePlatform === 'instagram'
      ? ig?.recommended_post_time
      : fb?.recommended_post_time;

  async function handleSharePackage() {
    let message = '';
    if (activePlatform === 'youtube' && yt) {
      const chosenTitle =
        yt.title_variants?.[selectedTitleIdx] ?? yt.title_variants?.[0] ?? '';
      message = `${chosenTitle}\n\n${yt.description ?? ''}\n\nTags: ${(yt.tags ?? []).join(', ')}`;
    } else if (activePlatform === 'instagram' && ig) {
      message = `${ig.caption ?? ''}\n\n${(ig.hashtags ?? []).join(' ')}`;
    } else if (activePlatform === 'facebook' && fb) {
      message = fb.caption ?? '';
    }
    if (!message) return;
    await Share.share({ message });
  }

  function updateYoutubeDescription(text: string) {
    onUpdateBlueprint({
      ...blueprint,
      platform_packages: {
        ...blueprint.platform_packages,
        youtube: {
          title_variants: yt?.title_variants ?? [],
          tags: yt?.tags ?? [],
          recommended_post_time: yt?.recommended_post_time ?? '',
          chapters: yt?.chapters,
          description: text,
        },
      },
    });
  }

  function updateInstagramCaption(text: string) {
    onUpdateBlueprint({
      ...blueprint,
      platform_packages: {
        ...blueprint.platform_packages,
        instagram: {
          hashtags: ig?.hashtags ?? [],
          cover_frame_sec: ig?.cover_frame_sec,
          recommended_post_time: ig?.recommended_post_time ?? '',
          caption: text,
        },
      },
    });
  }

  function updateFacebookCaption(text: string) {
    onUpdateBlueprint({
      ...blueprint,
      platform_packages: {
        ...blueprint.platform_packages,
        facebook: {
          silent_first_captions: fb?.silent_first_captions ?? true,
          recommended_post_time: fb?.recommended_post_time ?? '',
          caption: text,
        },
      },
    });
  }

  return (
    <View style={styles.card}>
      {/* Material 3 Segmented Button Track */}
      <View
        accessibilityRole="tablist"
        accessibilityLabel="Target social platform"
        style={styles.segmentedTrack}
      >
        {(['youtube', 'instagram', 'facebook'] as PlatformKey[]).map(key => {
          const selected = activePlatform === key;
          const accent = PLATFORM_ALGO_RULES[key].accentColor;
          const tabLabel = key === 'instagram' ? 'REELS' : key.toUpperCase();
          return (
            <Pressable
              key={key}
              testID={`platform-tab-${key}`}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={`${tabLabel} platform package`}
              android_ripple={{ color: theme.ripple }}
              onPress={() => setActivePlatform(key)}
              style={({ pressed }) => [
                styles.segmentedBtn,
                selected && {
                  backgroundColor: theme.surfaceElevated,
                  borderColor: accent,
                },
                pressed && styles.pressed,
              ]}
            >
              <View style={[styles.tabDot, { backgroundColor: accent }]} />
              <Text style={[styles.tabText, selected && styles.tabTextActive]}>
                {tabLabel}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {/* Optimal Post Time + Share Action */}
      <View style={styles.metaStrip}>
        <Text style={styles.postTime}>
          🕒 Best Time: {postTime || 'Peak Window'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Share ${activePlatform} copy`}
          android_ripple={{ color: theme.ripple }}
          onPress={handleSharePackage}
          style={({ pressed }) => [styles.shareBtn, pressed && styles.pressed]}
        >
          <Text style={styles.shareBtnText}>Share</Text>
        </Pressable>
      </View>

      {activePlatform === 'youtube' && (
        <View style={styles.section}>
          <Text style={styles.label}>Title (Tap to pick winner)</Text>
          {(yt?.title_variants ?? []).map((t, idx) => {
            const isPicked = idx === selectedTitleIdx;
            return (
              <Pressable
                key={`${idx}-${t}`}
                accessibilityRole="radio"
                accessibilityState={{ checked: isPicked }}
                android_ripple={{ color: theme.ripple }}
                onPress={() => setSelectedTitleIdx(idx)}
                style={({ pressed }) => [
                  styles.titlePill,
                  isPicked && styles.titlePillPicked,
                  pressed && styles.pressed,
                ]}
              >
                <Text style={styles.titlePillIndex}>
                  {isPicked ? '★' : `#${idx + 1}`}
                </Text>
                <Text style={styles.titlePillText}>{t}</Text>
              </Pressable>
            );
          })}

          <View style={styles.fieldHeaderRow}>
            <Text style={styles.label}>Description &amp; Chapters</Text>
            <Text style={styles.charCount}>{(yt?.description ?? '').length} chars</Text>
          </View>
          <TextInput
            multiline
            accessibilityLabel="YouTube description and chapters"
            value={yt?.description ?? ''}
            onChangeText={updateYoutubeDescription}
            style={[styles.textArea, styles.tallArea]}
          />

          <View style={styles.tagWrap}>
            {(yt?.tags ?? []).map(tag => (
              <View key={tag} style={styles.tagChip}>
                <Text style={styles.tagText}>#{tag}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {activePlatform === 'instagram' && (
        <View style={styles.section}>
          <View style={styles.igBadgePill}>
            <Text style={styles.igBadgeText}>✓ 9:16 Safe-Zone Protected</Text>
          </View>

          <View style={styles.fieldHeaderRow}>
            <Text style={styles.label}>Hook Caption + Save CTA</Text>
            <View style={styles.inlineRowSmall}>
              <Text style={styles.charCount}>{(ig?.caption ?? '').length}/2200</Text>
              <Pressable
                testID="ig-append-cta-btn"
                onPress={() =>
                  updateInstagramCaption(
                    `${(ig?.caption ?? '').trim()}\n\nSave this post for later & send to a friend!`.trim(),
                  )
                }
                style={styles.miniCtaBtn}
              >
                <Text style={styles.miniCtaText}>+ Save CTA</Text>
              </Pressable>
            </View>
          </View>
          <TextInput
            multiline
            accessibilityLabel="Vertical Reels caption"
            value={ig?.caption ?? ''}
            onChangeText={updateInstagramCaption}
            style={styles.textArea}
          />

          <View style={styles.tagWrap}>
            {(ig?.hashtags ?? []).map(tag => (
              <View key={tag} style={styles.igTagChip}>
                <Text style={styles.igTagText}>{tag}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {activePlatform === 'facebook' && (
        <View style={styles.section}>
          <View style={styles.fbSilentBadge}>
            <Text style={styles.fbSilentText}>
              Silent-First Mode: High-Contrast Captions ON
            </Text>
          </View>

          <View style={styles.fieldHeaderRow}>
            <Text style={styles.label}>Storytelling Caption</Text>
            <Text style={styles.charCount}>{(fb?.caption ?? '').length} chars</Text>
          </View>
          <TextInput
            multiline
            accessibilityLabel="Facebook storytelling caption"
            value={fb?.caption ?? ''}
            onChangeText={updateFacebookCaption}
            style={[styles.textArea, styles.tallArea]}
          />
        </View>
      )}

      {/* Collapsible Algorithm Details */}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: showTips }}
        android_ripple={{ color: theme.ripple }}
        onPress={() => setShowTips(v => !v)}
        style={({ pressed }) => [styles.collapseToggle, pressed && styles.pressed]}
      >
        <Text style={styles.collapseText}>
          {showTips
            ? 'Hide algorithm details ▲'
            : 'View algorithm & safe-zone details ▼'}
        </Text>
      </Pressable>

      {showTips && (
        <View style={styles.checklistBox}>
          <Text style={styles.specLine}>📐 {rules.aspectSpec}</Text>
          <Text style={styles.specLine}>🛡️ {rules.safeZoneSpec}</Text>
          <Text style={styles.signalLine}>🚀 {rules.primarySignal}</Text>
          {rules.checklist.map(item => (
            <Text key={item} style={styles.checklistItem}>
              ✓ {item}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

const createStyles = (t: ThemePalette) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.surface,
      borderRadius: RADII.lg,
      padding: SPACING.lg,
      borderWidth: 1,
      borderColor: t.border,
      gap: SPACING.md,
      ...CARD_ELEVATION,
    },
    segmentedTrack: {
      flexDirection: 'row',
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      padding: SPACING.xs,
      gap: SPACING.xs,
    },
    segmentedBtn: {
      flex: 1,
      minHeight: 44,
      flexDirection: 'row',
      justifyContent: 'center',
      alignItems: 'center',
      gap: 6,
      borderRadius: RADII.sm,
      borderWidth: 1.5,
      borderColor: 'transparent',
    },
    tabDot: { width: 7, height: 7, borderRadius: 4 },
    tabText: { color: t.textMuted, fontSize: 11, fontWeight: '800' },
    tabTextActive: { color: t.textPrimary },
    metaStrip: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
    },
    postTime: { color: t.primary, fontSize: 12, fontWeight: '700', flex: 1 },
    shareBtn: {
      minHeight: 36,
      minWidth: 68,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: t.primary,
      paddingHorizontal: SPACING.md,
      borderRadius: RADII.sm,
    },
    shareBtnText: { color: t.onPrimary, fontSize: 12, fontWeight: '800' },
    section: { gap: SPACING.md },
    label: { color: t.textSecondary, fontSize: 12, fontWeight: '700' },
    fieldHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    charCount: { color: t.textMuted, fontSize: 11, fontWeight: '700' },
    inlineRowSmall: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    miniCtaBtn: {
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primary,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADII.pill,
    },
    miniCtaText: { color: t.primary, fontSize: 10.5, fontWeight: '800' },
    titlePill: {
      minHeight: 44,
      flexDirection: 'row',
      alignItems: 'center',
      gap: SPACING.sm,
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      paddingHorizontal: SPACING.md,
      paddingVertical: SPACING.sm,
      borderWidth: 1,
      borderColor: t.border,
    },
    titlePillPicked: {
      borderColor: t.warningBorder,
      backgroundColor: t.warningBg,
    },
    titlePillIndex: { color: t.warningBorder, fontSize: 12, fontWeight: '900' },
    titlePillText: {
      color: t.textPrimary,
      fontSize: 13,
      flex: 1,
      fontWeight: '600',
    },
    textArea: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.md,
      color: t.textPrimary,
      padding: SPACING.md,
      fontSize: 13,
      textAlignVertical: 'top',
      minHeight: 76,
    },
    tallArea: { minHeight: 112 },
    tagWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    tagChip: {
      backgroundColor: t.surfaceElevated,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: RADII.pill,
    },
    tagText: { color: t.textSecondary, fontSize: 11, fontWeight: '600' },
    igTagChip: {
      backgroundColor: t.accentSoft,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: RADII.pill,
    },
    igTagText: { color: t.accent, fontSize: 11, fontWeight: '700' },
    igBadgePill: {
      alignSelf: 'flex-start',
      backgroundColor: t.accentSoft,
      borderRadius: RADII.pill,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    igBadgeText: { color: t.accent, fontSize: 11, fontWeight: '700' },
    fbSilentBadge: {
      alignSelf: 'flex-start',
      backgroundColor: t.successBg,
      borderRadius: RADII.pill,
      paddingHorizontal: 12,
      paddingVertical: 6,
    },
    fbSilentText: { color: t.successText, fontSize: 11, fontWeight: '700' },
    collapseToggle: {
      minHeight: 40,
      justifyContent: 'center',
      alignItems: 'center',
    },
    collapseText: { color: t.textMuted, fontSize: 12, fontWeight: '600' },
    checklistBox: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      padding: SPACING.md,
      gap: 5,
      borderWidth: 1,
      borderColor: t.border,
    },
    specLine: { color: t.textSecondary, fontSize: 11 },
    signalLine: {
      color: t.successText,
      fontSize: 11,
      fontWeight: '700',
      marginVertical: 2,
    },
    checklistItem: { color: t.textMuted, fontSize: 11 },
    pressed: { opacity: 0.78 },
  });
