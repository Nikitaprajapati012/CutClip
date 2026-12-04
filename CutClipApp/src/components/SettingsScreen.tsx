import React, { useMemo } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { APP_THEME_LIST, CARD_ELEVATION, RADII, SPACING, type ThemePalette } from '../theme/tokens';
import type {
  AppMode,
  AppThemeId,
  AspectRatioOption,
  ExportFps,
  ResolutionTier,
} from '../types/cutclip';
import { StudioIcon, type StudioIconName } from './StudioIcon';

interface Props {
  theme: ThemePalette;
  themeId: AppThemeId;
  onChangeThemeId: (id: AppThemeId) => void;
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

export function SettingsScreen({
  theme,
  themeId,
  onChangeThemeId,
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
              return (
                <Pressable
                  key={m.id}
                  testID={`settings-mode-${m.id}`}
                  onPress={() => onChangeAppMode(m.id)}
                  style={[styles.modeCard, active && styles.modeCardActive]}
                >
                  <StudioIcon
                    name={m.icon}
                    size={18}
                    color={active ? theme.primary : theme.textMuted}
                  />
                  <Text style={[styles.modeTitle, active && styles.modeTitleActive]}>
                    {m.title}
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
            {(['1080p', '2k', '4k'] as ResolutionTier[]).map(resTier => (
              <Pressable
                key={resTier}
                onPress={() => onChangeResolution(resTier)}
                style={[styles.chip, resolution === resTier && styles.chipActive]}
              >
                <Text style={[styles.chipText, resolution === resTier && styles.chipTextActive]}>
                  {resTier.toUpperCase()}
                </Text>
              </Pressable>
            ))}
            {([24, 30, 60] as ExportFps[]).map(f => (
              <Pressable
                key={f}
                onPress={() => onChangeFps(f)}
                style={[styles.chip, fps === f && styles.chipActive]}
              >
                <Text style={[styles.chipText, fps === f && styles.chipTextActive]}>
                  {f} FPS
                </Text>
              </Pressable>
            ))}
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
      </ScrollView>
    </View>
  );
}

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
    themeGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    themeCardGrid: {
      width: '48.3%',
      padding: 11,
      borderRadius: RADII.md,
      borderWidth: 1.5,
      gap: 4,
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
    pressed: { opacity: 0.78 },
  });
