import React, { useMemo } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { PLAN_CATALOG, getPlanDefinition, hasPlanAccess } from '../data/plans';
import { APP_THEME_LIST, CARD_ELEVATION, RADII, SPACING, type ThemePalette } from '../theme/tokens';
import type {
  AppMode,
  AppThemeId,
  AspectRatioOption,
  ExportFps,
  PlanFeatureKey,
  PlanTierId,
  ResolutionTier,
} from '../types/cutclip';
import { StudioIcon, type StudioIconName } from './StudioIcon';

interface Props {
  theme: ThemePalette;
  themeId: AppThemeId;
  onChangeThemeId: (id: AppThemeId) => void;
  planId?: PlanTierId;
  onChangePlanId?: (id: PlanTierId) => void;
  onRequestUpgrade?: (featureKey?: PlanFeatureKey, label?: string) => void;
  appMode: AppMode;
  onChangeAppMode: (mode: AppMode) => void;
  resolution: ResolutionTier;
  onChangeResolution: (r: ResolutionTier) => void;
  fps: ExportFps;
  onChangeFps: (f: ExportFps) => void;
  aspectRatio: AspectRatioOption;
  onChangeAspectRatio: (a: AspectRatioOption) => void;
  autoSaveGallery: boolean;
  onToggleAutoSaveGallery: () => void;
  autoHookPref: boolean;
  onToggleAutoHook: () => void;
  autoCaptionsPref: boolean;
  onToggleAutoCaptions: () => void;
  defaultSafeGuides: boolean;
  onToggleSafeGuides: () => void;
  galleryFolderLabel: string;
  onBack: () => void;
}

const MODE_CARDS: Array<{ id: AppMode; icon: StudioIconName; title: string; desc: string }> = [
  { id: 'quick', icon: 'speed', title: 'Quick', desc: 'Fast 1-tap cuts' },
  { id: 'pro', icon: 'editor', title: 'Pro', desc: 'Full tracks & color' },
  { id: 'ai', icon: 'sparkles', title: 'AI', desc: '3D video & copy' },
];

export const SettingsScreen = React.memo(function SettingsScreen({
  theme,
  themeId,
  onChangeThemeId,
  planId = 'pro_studio',
  onChangePlanId,
  onRequestUpgrade,
  appMode,
  onChangeAppMode,
  resolution,
  onChangeResolution,
  fps,
  onChangeFps,
  aspectRatio,
  onChangeAspectRatio,
  autoSaveGallery,
  onToggleAutoSaveGallery,
  autoHookPref,
  onToggleAutoHook,
  autoCaptionsPref,
  onToggleAutoCaptions,
  defaultSafeGuides,
  onToggleSafeGuides,
  galleryFolderLabel,
  onBack,
}: Props): React.JSX.Element {
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <View testID="settings-screen" style={styles.screenWrap}>
      {/* Dedicated Separate Screen Header */}
      <View style={styles.navHeader}>
        <Pressable
          testID="settings-back-btn"
          accessibilityRole="button"
          accessibilityLabel="Back to studio"
          onPress={onBack}
          style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
        >
          <StudioIcon name="arrowLeft" size={18} color={theme.textPrimary} />
        </Pressable>
        <View style={styles.headerTitleBox}>
          <Text accessibilityRole="header" style={styles.headerTitle}>
            Studio Settings
          </Text>
          <Text style={styles.headerSub}>Themes, Mode &amp; Export Defaults</Text>
        </View>
        <View style={styles.versionBadge}>
          <Text style={styles.versionText}>CutFit v1.0</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollBody}
        showsVerticalScrollIndicator={false}
      >
        {/* SECTION 0: CUTFIT SUBSCRIPTION PLANS & FEATURE UNLOCKS */}
        <View testID="settings-plans-card" style={styles.sectionCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Studio Plans &amp; Unlocks</Text>
            <Text style={styles.activeBadge}>{getPlanDefinition(planId).shortBadge}</Text>
          </View>
          <Text style={styles.sectionSub}>
            Select a plan tier to unlock 2K/4K export, Visual FX, Masks, PIP, Speed 20x &amp; AI Story Reels
          </Text>
          <View style={styles.planTierList}>
            {PLAN_CATALOG.map(pl => {
              const selected = planId === pl.id;
              return (
                <Pressable
                  key={pl.id}
                  testID={`settings-plan-${pl.id}`}
                  onPress={() => onChangePlanId?.(pl.id)}
                  style={[
                    styles.planTierCard,
                    { borderColor: selected ? pl.accentHex : theme.border },
                    selected && { backgroundColor: `${pl.accentHex}16` },
                  ]}
                >
                  <View style={styles.rowBetween}>
                    <View style={styles.planTierTitleRow}>
                      <Text style={[styles.planTierBadge, { color: pl.accentHex }]}>
                        {pl.shortBadge}
                      </Text>
                      <Text style={styles.planTierName}>{pl.name}</Text>
                    </View>
                    <Text style={[styles.planTierPrice, { color: pl.accentHex }]}>
                      {selected ? '✓ Active' : pl.priceLabel}
                    </Text>
                  </View>
                  <Text style={styles.planTierTagline}>{pl.tagline}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* SECTION 1: APP UI / UX THEMES (10 LUXURY STUDIO SKINS) */}
        <View style={styles.sectionCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>App UI &amp; UX Themes ({APP_THEME_LIST.length})</Text>
            <Text style={styles.activeBadge}>{theme.name}</Text>
          </View>
          <Text style={styles.sectionSub}>
            Instantly skin every studio surface, gradient orb &amp; accent
          </Text>

          <View style={styles.themeGrid}>
            {APP_THEME_LIST.map(item => {
              const selected = item.id === themeId;
              return (
                <Pressable
                  key={item.id}
                  testID={`theme-card-${item.id}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${item.name} theme`}
                  onPress={() => onChangeThemeId(item.id)}
                  style={[
                    styles.themeCardGrid,
                    { backgroundColor: item.gradMid, borderColor: selected ? item.primary : item.border },
                    selected && styles.themeCardActive,
                  ]}
                >
                  <View style={styles.themePreviewStrip}>
                    <View style={styles.swatchPair}>
                      <View style={[styles.swatchDot, { backgroundColor: item.primary }]} />
                      <View style={[styles.swatchDotAccent, { backgroundColor: item.accent }]} />
                    </View>
                    {selected && (
                      <View style={[styles.themeCheckInline, { backgroundColor: item.primary }]}>
                        <StudioIcon name="check" size={10} color={item.onPrimary} />
                      </View>
                    )}
                  </View>
                  <Text numberOfLines={1} style={[styles.themeName, { color: item.textPrimary }]}>
                    {item.name}
                  </Text>
                  <Text numberOfLines={1} style={[styles.themeTagline, { color: item.textMuted }]}>
                    {item.tagline}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* SECTION 2: APPLICATION MODE */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Application Mode</Text>
          <View style={styles.modeGrid}>
            {MODE_CARDS.map(m => {
              const active = appMode === m.id;
              const aiLocked = m.id === 'ai' && !hasPlanAccess(planId, 'ai_story_video');
              return (
                <Pressable
                  key={m.id}
                  testID={`settings-mode-${m.id}`}
                  onPress={() => {
                    if (aiLocked && onRequestUpgrade) {
                      onRequestUpgrade('ai_story_video', 'AI Storyteller Mode');
                      return;
                    }
                    onChangeAppMode(m.id);
                  }}
                  style={[styles.modeCard, active && styles.modeCardActive, aiLocked && styles.lockedOpacity]}
                >
                  <StudioIcon
                    name={m.icon}
                    size={18}
                    color={active ? theme.primary : theme.textMuted}
                  />
                  <Text style={[styles.modeTitle, active && styles.modeTitleActive]}>
                    {m.title}{aiLocked ? ' 🔒' : ''}
                  </Text>
                  <Text style={styles.modeDesc}>{m.desc}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* SECTION 3: DEFAULT EXPORT QUALITY & CANVAS */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>Default Export Quality</Text>
          <View style={styles.pillsRow}>
            {(['1080p', '2k', '4k'] as ResolutionTier[]).map(resTier => {
              const reqKey: PlanFeatureKey | null =
                resTier === '4k' ? 'export_4k' : resTier === '2k' ? 'export_2k' : null;
              const locked = Boolean(reqKey && !hasPlanAccess(planId, reqKey));
              return (
                <Pressable
                  key={resTier}
                  onPress={() => {
                    if (locked && reqKey && onRequestUpgrade) {
                      onRequestUpgrade(reqKey);
                      return;
                    }
                    onChangeResolution(resTier);
                  }}
                  style={[styles.chip, resolution === resTier && styles.chipActive, locked && styles.lockedOpacity]}
                >
                  <Text style={[styles.chipText, resolution === resTier && styles.chipTextActive]}>
                    {resTier.toUpperCase()}{locked ? ' 🔒' : ''}
                  </Text>
                </Pressable>
              );
            })}
            {([24, 30, 60] as ExportFps[]).map(f => {
              const locked = f === 60 && !hasPlanAccess(planId, 'export_60fps');
              return (
                <Pressable
                  key={f}
                  onPress={() => {
                    if (locked && onRequestUpgrade) {
                      onRequestUpgrade('export_60fps');
                      return;
                    }
                    onChangeFps(f);
                  }}
                  style={[styles.chip, fps === f && styles.chipActive, locked && styles.lockedOpacity]}
                >
                  <Text style={[styles.chipText, fps === f && styles.chipTextActive]}>
                    {f} FPS{locked ? ' 🔒' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={styles.subLabel}>Default Canvas Aspect Ratio</Text>
          <View style={styles.pillsRow}>
            {(['9:16', '4:5', '16:9'] as AspectRatioOption[]).map(ratioOpt => (
              <Pressable
                key={ratioOpt}
                onPress={() => onChangeAspectRatio(ratioOpt)}
                style={[styles.chip, aspectRatio === ratioOpt && styles.chipActive]}
              >
                <Text style={[styles.chipText, aspectRatio === ratioOpt && styles.chipTextActive]}>
                  {ratioOpt}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* SECTION 4: AI DIRECTOR & GALLERY STORAGE */}
        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>AI Director &amp; Preferences</Text>

          {[
            {
              testID: 'settings-autosave-btn',
              title: 'Auto-Save Exports to CutFit Album',
              sub: `Save rendered videos to ${galleryFolderLabel}`,
              on: autoSaveGallery,
              onPress: onToggleAutoSaveGallery,
            },
            {
              testID: 'settings-autohook-btn',
              title: 'Auto Viral 3s Hook Detection',
              sub: 'Place highest-energy moment first on import',
              on: autoHookPref,
              onPress: onToggleAutoHook,
            },
            {
              testID: 'settings-captions-btn',
              title: 'Auto Kinetic Captions',
              sub: 'Generate word-timed subtitles automatically',
              on: autoCaptionsPref,
              onPress: onToggleAutoCaptions,
            },
            {
              testID: 'settings-safezone-btn',
              title: 'Default Platform Safe-Zone Guides',
              sub: 'Overlay Reels & Shorts UI clear areas in Editor',
              on: defaultSafeGuides,
              onPress: onToggleSafeGuides,
            },
          ].map(pref => (
            <Pressable
              key={pref.testID}
              testID={pref.testID}
              onPress={pref.onPress}
              style={styles.toggleRow}
            >
              <View style={styles.flexOne}>
                <Text style={styles.toggleTitle}>{pref.title}</Text>
                <Text style={styles.toggleSub}>{pref.sub}</Text>
              </View>
              <View style={[styles.switchPill, pref.on && styles.switchPillOn]}>
                <Text style={[styles.switchText, pref.on && styles.switchTextOn]}>
                  {pref.on ? 'ON' : 'OFF'}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>

        {/* SECTION 4: ORIGINAL ASSETS & PLATFORM COMPLIANCE */}
        <View testID="settings-compliance-card" style={styles.sectionCard}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionTitle}>Copyright-Free Studio Assets</Text>
            <Text style={styles.activeBadge}>Original</Text>
          </View>
          <Text style={styles.sectionSub}>
            • All built-in CutFit music loops, SFX cues, vector icons &amp; color LUT grades are 100% original and royalty-free for commercial creator publishing.
          </Text>
          <Text style={styles.sectionSub}>
            • System Photo Picker &amp; Scoped MediaStore protect private gallery files without broad media storage permissions; supports Android 15/16 16 KB memory page devices.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
});

const createStyles = (t: ThemePalette) =>
  StyleSheet.create({
    screenWrap: { flex: 1 },
    flexOne: { flex: 1 },
    navHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: SPACING.lg,
      paddingVertical: 12,
      backgroundColor: t.surface,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
    },
    backBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: t.surfaceElevated,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerTitleBox: { flex: 1 },
    headerTitle: { color: t.textPrimary, fontSize: 17, fontWeight: '900' },
    headerSub: { color: t.textMuted, fontSize: 11, fontWeight: '600' },
    versionBadge: {
      backgroundColor: t.primarySoft,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.primary,
    },
    versionText: { color: t.primary, fontSize: 10, fontWeight: '900' },
    scrollBody: { padding: SPACING.lg, paddingBottom: 36, gap: SPACING.md },
    sectionCard: {
      backgroundColor: t.surface,
      borderRadius: RADII.lg,
      padding: SPACING.lg,
      borderWidth: 1,
      borderColor: t.border,
      gap: 10,
      ...CARD_ELEVATION,
    },
    rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    sectionTitle: { color: t.textPrimary, fontSize: 15, fontWeight: '900' },
    sectionSub: { color: t.textMuted, fontSize: 11 },
    activeBadge: {
      color: t.primary,
      backgroundColor: t.primarySoft,
      paddingHorizontal: 9,
      paddingVertical: 3,
      borderRadius: RADII.pill,
      fontSize: 10,
      fontWeight: '900',
      overflow: 'hidden',
    },
    themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
    themeCardGrid: {
      width: '48.3%',
      padding: 12,
      borderRadius: RADII.lg,
      borderWidth: 1.5,
      gap: 5,
    },
    themePreviewStrip: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    themeCardActive: { borderWidth: 2 },
    swatchPair: { flexDirection: 'row', alignItems: 'center', marginBottom: 2 },
    swatchDot: { width: 18, height: 18, borderRadius: 9 },
    swatchDotAccent: { width: 15, height: 15, borderRadius: 8, marginLeft: -5 },
    themeName: { fontSize: 12, fontWeight: '900' },
    themeTagline: { fontSize: 10, fontWeight: '700' },
    themeCheckInline: {
      width: 18,
      height: 18,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modeGrid: { flexDirection: 'row', gap: 8 },
    modeCard: {
      flex: 1,
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1.5,
      borderColor: t.border,
      padding: 10,
      alignItems: 'center',
      gap: 4,
    },
    modeCardActive: { borderColor: t.primary, backgroundColor: t.primarySoft },
    modeTitle: { color: t.textPrimary, fontSize: 12, fontWeight: '900' },
    modeTitleActive: { color: t.primary },
    modeDesc: { color: t.textMuted, fontSize: 10, textAlign: 'center' },
    pillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
    subLabel: { color: t.textSecondary, fontSize: 12, fontWeight: '700', marginTop: 4 },
    chip: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: RADII.pill,
    },
    chipActive: { borderColor: t.primary, backgroundColor: t.primarySoft },
    chipText: { color: t.textSecondary, fontSize: 11, fontWeight: '800' },
    chipTextActive: { color: t.primary, fontWeight: '900' },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: t.surfaceSubtle,
      padding: 12,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
    },
    toggleTitle: { color: t.textPrimary, fontSize: 12, fontWeight: '800' },
    toggleSub: { color: t.textMuted, fontSize: 10, marginTop: 2 },
    switchPill: {
      minWidth: 46,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: RADII.pill,
      backgroundColor: t.surfaceElevated,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
    },
    switchPillOn: { backgroundColor: t.primarySoft, borderColor: t.primary },
    switchText: { color: t.textMuted, fontSize: 10, fontWeight: '900' },
    switchTextOn: { color: t.primary },
    lockedOpacity: { opacity: 0.68 },
    planTierList: { gap: 8 },
    planTierCard: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1.5,
      padding: 10,
      gap: 3,
    },
    planTierTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    planTierBadge: { fontSize: 10, fontWeight: '900', letterSpacing: 0.7 },
    planTierName: { color: t.textPrimary, fontSize: 13, fontWeight: '900' },
    planTierPrice: { fontSize: 11.5, fontWeight: '900' },
    planTierTagline: { color: t.textMuted, fontSize: 11 },
    pressed: { opacity: 0.78 },
  });
