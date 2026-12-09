import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import {
  AI_CHARACTER_TEMPLATES,
  ASPECT_OPTIONS,
  NICHE_CARDS,
  PROMPT_STARTERS,
  STUDIO_TEMPLATES,
} from '../data/presets';
import { getClipFrameUrl } from '../services/api';
import { CARD_ELEVATION, RADII, SPACING, type ThemePalette } from '../theme/tokens';
import type {
  AppMode,
  AspectRatioOption,
  ContentCategory,
  CutClipProject,
  PickedClip,
} from '../types/cutclip';
import { GradientButton } from './GradientButton';
import { StudioIcon, type StudioIconName } from './StudioIcon';

interface Props {
  theme: ThemePalette;
  appMode?: AppMode;
  apiBase?: string;
  title: string;
  onChangeTitle: (v: string) => void;
  category: ContentCategory;
  onChangeCategory: (c: ContentCategory) => void;
  pickedClips: PickedClip[];
  onChangeClips: (clips: PickedClip[]) => void;
  promptText: string;
  onChangePrompt: (p: string) => void;
  promptDuration: number;
  onChangePromptDuration: (d: number) => void;
  promptAspect: AspectRatioOption;
  onChangePromptAspect: (a: AspectRatioOption) => void;
  recentProjects: CutClipProject[];
  loadingProjects: boolean;
  onOpenProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onRefreshProjects: () => void;
  onStartNewProject: () => void;
  busy: boolean;
  onUploadAndEdit: (clips?: PickedClip[]) => void;
  onGenerateFromPrompt: () => void;
  onRunSampleDemo: () => void;
  onError: (msg: string) => void;
}

export function CreateHubView({
  theme,
  appMode = 'pro',
  apiBase = '',
  title,
  onChangeTitle,
  category,
  onChangeCategory,
  onChangeClips,
  promptText,
  onChangePrompt,
  promptDuration,
  onChangePromptDuration,
  promptAspect,
  onChangePromptAspect,
  recentProjects,
  loadingProjects,
  onOpenProject,
  onDeleteProject,
  onRefreshProjects,
  onStartNewProject,
  busy,
  onUploadAndEdit,
  onGenerateFromPrompt,
  onRunSampleDemo,
  onError,
}: Props): React.JSX.Element {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [showAiPromptDrawer, setShowAiPromptDrawer] = useState(appMode === 'ai');
  const [projectSearch, setProjectSearch] = useState('');
  const [projectFilterCat, setProjectFilterCat] = useState<'all' | ContentCategory>('all');

  useEffect(() => {
    if (appMode === 'ai') {
      setShowAiPromptDrawer(true);
    }
  }, [appMode]);

  const filteredProjects = useMemo(() => {
    const q = projectSearch.trim().toLowerCase();
    return recentProjects.filter(p => {
      if (projectFilterCat !== 'all' && p.category !== projectFilterCat) return false;
      if (!q) return true;
      return (
        p.title.toLowerCase().includes(q) ||
        p.category.replace('_', ' ').toLowerCase().includes(q)
      );
    });
  }, [recentProjects, projectSearch, projectFilterCat]);

  const selectedNiche =
    NICHE_CARDS.find(n => n.id === category) ?? NICHE_CARDS[0];

  async function handleDirectFileExplorer() {
    onStartNewProject();
    try {
      const res = await launchImageLibrary({
        mediaType: 'video',
        selectionLimit: 5,
        videoQuality: 'high',
      });
      if (res.didCancel) return;
      if (res.errorMessage) {
        onError(res.errorMessage);
        return;
      }
      const next: PickedClip[] = (res.assets || [])
        .filter(a => Boolean(a.uri))
        .map((a, i) => ({
          id: `${Date.now()}_${i}`,
          uri: a.uri!,
          fileName: a.fileName || `clip_${i + 1}.mp4`,
          type: a.type || 'video/mp4',
          duration: a.duration,
          width: a.width,
          height: a.height,
          fileSize: a.fileSize,
        }));
      if (next.length > 0) {
        onChangeClips(next);
        onUploadAndEdit(next);
      }
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Could not open file explorer');
    }
  }

  function appendPromptBlock(addition: string) {
    const base = promptText.trim();
    if (!base) {
      onChangePrompt(addition);
      return;
    }
    const sep = /[.!?]$/.test(base) ? ' ' : '. ';
    onChangePrompt(`${base}${sep}${addition}`);
  }

  return (
    <View style={styles.container}>
      {/* PRIMARY NEW PROJECT LAUNCHER (Opens Device File Explorer Directly) */}
      <View style={styles.heroLaunchCard}>
        <Pressable
          testID="new-project-btn"
          accessibilityRole="button"
          accessibilityLabel="New Project - open file explorer"
          disabled={busy}
          onPress={() => {
            handleDirectFileExplorer();
          }}
          style={({ pressed }) => [
            styles.newProjectHeroBtn,
            pressed && styles.pressed,
            busy && styles.disabled,
          ]}
        >
          <View style={styles.heroPlusCircle}>
            {busy ? (
              <ActivityIndicator size="small" color={theme.onPrimary} />
            ) : (
              <StudioIcon name="plus" size={24} color={theme.onPrimary} />
            )}
          </View>
          <View style={styles.flexOne}>
            <Text style={styles.heroBtnTitle}>New Project</Text>
            <Text style={styles.heroBtnSub}>
              {appMode === 'quick'
                ? 'Quick Mode · Auto-cut & fast export'
                : appMode === 'ai'
                  ? 'AI Director · Auto hook, script & captions'
                  : 'Pro Mode · Multi-track timeline & grading'}
            </Text>
          </View>
          <View style={styles.heroFolderPill}>
            <StudioIcon name="folder" size={18} color={theme.primary} />
          </View>
        </Pressable>

        {/* Compact 2-Tile Quick Tools (AI Character + Try Sample) */}
        <View style={styles.quickActionRow}>
          {(
            [
              {
                testID: 'create-mode-prompt',
                icon: 'sparkles',
                label: 'AI Character',
                onPress: () => setShowAiPromptDrawer(v => !v),
                active: showAiPromptDrawer,
              },
              {
                testID: 'try-sample-btn',
                icon: 'play',
                label: 'Sample',
                onPress: onRunSampleDemo,
                active: false,
              },
            ] as Array<{
              testID: string;
              icon: StudioIconName;
              label: string;
              onPress: () => void;
              active: boolean;
            }>
          ).map(btn => (
            <Pressable
              key={btn.testID}
              testID={btn.testID}
              accessibilityRole="button"
              accessibilityLabel={btn.label}
              disabled={busy}
              onPress={btn.onPress}
              style={({ pressed }) => [
                styles.quickTile,
                btn.active && styles.quickTileActive,
                pressed && styles.pressed,
              ]}
            >
              <View style={styles.inlineIconMeta}>
                <StudioIcon
                  name={btn.icon}
                  size={18}
                  color={btn.active ? theme.primary : theme.textPrimary}
                />
                {btn.testID === 'create-mode-prompt' && (
                  <StudioIcon
                    name={btn.active ? 'chevronUp' : 'chevronDown'}
                    size={14}
                    color={btn.active ? theme.primary : theme.textMuted}
                  />
                )}
              </View>
              <Text style={[styles.quickTileLabel, btn.active && styles.quickTileLabelActive]}>
                {btn.label}
              </Text>
              {btn.testID === 'create-mode-prompt' && (
                <Text style={styles.quickTileSub}>Templates + 3D</Text>
              )}
            </Pressable>
          ))}
        </View>
      </View>

      {/* AI CHARACTER VIDEO GENERATOR DRAWER (Shown with Templates on click) */}
      {showAiPromptDrawer && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.inlineIconText}>
              <StudioIcon name="sparkles" size={16} color={theme.accent} />
              <Text style={styles.cardTitle}>AI Character Video (3D)</Text>
            </View>
            <View style={styles.inlineIconMeta}>
              <View testID="free-ai-engine-badge" style={styles.freeBadgePill}>
                <Text style={styles.freeBadgeText}>100% Free Open-Source</Text>
              </View>
              <Pressable
                testID="collapse-ai-prompt-btn"
                accessibilityLabel="Collapse AI character generator"
                onPress={() => setShowAiPromptDrawer(false)}
                style={styles.iconCircleBtn}
              >
                <StudioIcon name="chevronUp" size={15} color={theme.primary} />
              </Pressable>
            </View>
          </View>

          <Text style={styles.sectionMiniHeader}>Studio Pro &amp; Character Templates (Tap to Fill)</Text>
          <ScrollView
            testID="ai-character-templates-strip"
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.templateRow}
          >
            {AI_CHARACTER_TEMPLATES.map(tpl => {
              const selected = title === tpl.title && promptText === tpl.prompt;
              return (
                <Pressable
                  key={tpl.id}
                  testID={`ai-char-tpl-${tpl.id}`}
                  onPress={() => {
                    onChangeTitle(tpl.title);
                    onChangeCategory(tpl.category);
                    onChangePrompt(tpl.prompt);
                    onChangePromptDuration(tpl.duration);
                    onChangePromptAspect(tpl.aspect);
                  }}
                  style={[
                    styles.charTplCard,
                    selected && { borderColor: tpl.accent, backgroundColor: theme.primarySoft },
                  ]}
                >
                  <View style={styles.charTplTop}>
                    <Text style={styles.charTplAvatar}>{tpl.avatar}</Text>
                    <View style={[styles.charRoleBadge, { borderColor: tpl.accent }]}>
                      <Text numberOfLines={1} style={[styles.charRoleText, { color: tpl.accent }]}>
                        {tpl.role}
                      </Text>
                    </View>
                  </View>
                  <Text numberOfLines={1} style={styles.tplTitle}>{tpl.title}</Text>
                  <Text numberOfLines={1} style={styles.tplSub}>{tpl.subtitle}</Text>
                </Pressable>
              );
            })}
            {STUDIO_TEMPLATES.map(tpl => (
              <Pressable
                key={tpl.id}
                testID={`studio-tpl-${tpl.id}`}
                onPress={() => {
                  onChangeTitle(tpl.title);
                  onChangeCategory(tpl.category);
                  onChangePrompt(tpl.prompt);
                  onChangePromptDuration(tpl.duration);
                  onChangePromptAspect(tpl.aspect);
                }}
                style={styles.tplCard}
              >
                <View style={[styles.tplDot, { backgroundColor: tpl.accent }]} />
                <Text numberOfLines={1} style={styles.tplTitle}>{tpl.title}</Text>
                <Text numberOfLines={1} style={styles.tplSub}>{tpl.subtitle}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <TextInput
            accessibilityLabel="Project title"
            value={title}
            onChangeText={onChangeTitle}
            placeholder="Video Title"
            placeholderTextColor={theme.textMuted}
            style={styles.input}
          />

          <TextInput
            testID="prompt-video-input"
            multiline
            accessibilityLabel="Video generation prompt"
            value={promptText}
            onChangeText={onChangePrompt}
            placeholder="Describe scene, hook & character story..."
            placeholderTextColor={theme.textMuted}
            style={styles.promptBox}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.starterRow}
          >
            {[
              { label: '+ Viral Hook', text: 'Stop scrolling! Here is what nobody tells you' },
              { label: '+ 3 Steps', text: 'Follow these 3 quick steps for instant results' },
              { label: '+ Save CTA', text: 'Save this video and follow for part two' },
            ].map(enh => (
              <Pressable
                key={enh.label}
                testID={`prompt-enhance-${enh.label.replace(/[^a-zA-Z]/g, '').toLowerCase()}`}
                onPress={() => appendPromptBlock(enh.text)}
                style={styles.enhanceChip}
              >
                <Text style={styles.enhanceText}>{enh.label}</Text>
              </Pressable>
            ))}
            {PROMPT_STARTERS.map(s => (
              <Pressable
                key={s.label}
                onPress={() => {
                  onChangePrompt(s.prompt);
                  onChangeCategory(s.category);
                }}
                style={styles.starterChip}
              >
                <Text style={styles.starterText}>{s.label}</Text>
              </Pressable>
            ))}
          </ScrollView>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.nicheScroll}
          >
            {NICHE_CARDS.map(card => {
              const selected = category === card.id;
              return (
                <Pressable
                  key={card.id}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => onChangeCategory(card.id)}
                  style={[
                    styles.nicheCard,
                    selected && {
                      borderColor: card.color,
                      backgroundColor: `${card.color}22`,
                    },
                  ]}
                >
                  <Text style={styles.nicheEmoji}>{card.emoji}</Text>
                  <Text style={styles.nicheLabel}>{card.label}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.rowBetween}>
            <View style={styles.inlineGroup}>
              {[8, 12, 20].map(sec => (
                <Pressable
                  key={sec}
                  onPress={() => onChangePromptDuration(sec)}
                  style={[
                    styles.miniPill,
                    promptDuration === sec && styles.miniPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.miniPillText,
                      promptDuration === sec && styles.miniPillTextActive,
                    ]}
                  >
                    {sec}s
                  </Text>
                </Pressable>
              ))}
              {ASPECT_OPTIONS.map(opt => (
                <Pressable
                  key={opt.id}
                  onPress={() => onChangePromptAspect(opt.id)}
                  style={[
                    styles.miniPill,
                    promptAspect === opt.id && styles.miniPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.miniPillText,
                      promptAspect === opt.id && styles.miniPillTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <Text style={styles.nicheHint}>
            {selectedNiche.emoji} {selectedNiche.editHighlight}
          </Text>

          <GradientButton
            testID="generate-prompt-video-btn"
            theme={theme}
            variant="export"
            disabled={promptText.trim().length < 3}
            loading={busy}
            onPress={onGenerateFromPrompt}
            label="Generate AI Character Video"
          />
        </View>
      )}

      {/* EXISTING PROJECTS LIST / GRID */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <View style={styles.inlineIconText}>
            <StudioIcon name="film" size={16} color={theme.primary} />
            <Text style={styles.cardTitle}>Existing Projects</Text>
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{recentProjects.length}</Text>
            </View>
          </View>
          <Pressable
            testID="refresh-projects-btn"
            accessibilityLabel="Refresh projects"
            onPress={onRefreshProjects}
            style={styles.iconCircleBtn}
          >
            {loadingProjects ? (
              <ActivityIndicator size="small" color={theme.primary} />
            ) : (
              <StudioIcon name="refresh" size={14} color={theme.primary} />
            )}
          </Pressable>
        </View>

        {recentProjects.length > 0 && (
          <>
            <View style={styles.searchWrap}>
              <TextInput
                testID="project-search-input"
                accessibilityLabel="Search saved projects"
                value={projectSearch}
                onChangeText={setProjectSearch}
                placeholder="Search projects by title or niche..."
                placeholderTextColor={theme.textMuted}
                style={styles.searchInput}
              />
              {projectSearch.length > 0 && (
                <Pressable onPress={() => setProjectSearch('')} style={styles.clearSearchBtn}>
                  <StudioIcon name="close" size={12} color={theme.textMuted} />
                </Pressable>
              )}
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.starterRow}>
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'cooking_food', label: 'Cooking' },
                  { id: 'mini_vlog', label: 'Vlog' },
                  { id: 'travel', label: 'Travel' },
                  { id: 'grwm_gurwm', label: 'GRWM' },
                  { id: 'corporate_explainer', label: 'Corporate' },
                ] as Array<{ id: 'all' | ContentCategory; label: string }>
              ).map(f => {
                const active = projectFilterCat === f.id;
                return (
                  <Pressable
                    key={f.id}
                    onPress={() => setProjectFilterCat(f.id)}
                    style={[styles.miniPill, active && styles.miniPillActive]}
                  >
                    <Text style={[styles.miniPillText, active && styles.miniPillTextActive]}>
                      {f.label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </>
        )}

        {filteredProjects.length === 0 ? (
          <View style={styles.emptyProjectsBox}>
            <StudioIcon name="folder" size={24} color={theme.textMuted} />
            <Text style={styles.emptyProjectsText}>
              {recentProjects.length === 0
                ? 'No projects yet. Tap + New Project above to pick a video file.'
                : `No projects matching "${projectSearch}".`}
            </Text>
          </View>
        ) : (
          <View style={styles.projectsGrid}>
            {filteredProjects.map(proj => {
              const niche =
                NICHE_CARDS.find(n => n.id === proj.category) ?? NICHE_CARDS[0];
              const clip = proj.raw_clips?.[0];
              const durText = clip ? `${clip.duration_sec.toFixed(1)}s` : 'Draft';
              const thumbUri =
                apiBase && clip?.clip_id
                  ? getClipFrameUrl(apiBase, proj.project_id, clip.clip_id, 0.8)
                  : '';
              return (
                <Pressable
                  key={proj.project_id}
                  testID={`recent-project-${proj.project_id}`}
                  accessibilityRole="button"
                  accessibilityLabel={`Open ${proj.title}`}
                  onPress={() => onOpenProject(proj.project_id)}
                  style={({ pressed }) => [styles.projGridCard, pressed && styles.pressed]}
                >
                  {/* Video Frame Thumbnail Banner */}
                  <View style={styles.projThumbBox}>
                    {thumbUri ? (
                      <Image source={{ uri: thumbUri }} style={styles.projThumbImg} resizeMode="cover" />
                    ) : (
                      <StudioIcon name="film" size={24} color={theme.textMuted} />
                    )}
                    <View style={[styles.projCatBadgeOverlay, { borderColor: niche.color }]}>
                      <Text style={styles.projCatText}>{niche.label}</Text>
                    </View>
                    <View style={styles.projDurBadgeOverlay}>
                      <StudioIcon name="clock" size={9} color="#f8fafc" />
                      <Text style={styles.projDurOverlayText}>{durText}</Text>
                    </View>
                  </View>

                  <View style={styles.projBody}>
                    <Text numberOfLines={2} style={styles.projTitle}>
                      {proj.title}
                    </Text>

                    <View style={styles.projCardFooter}>
                      <View style={styles.inlineIconMeta}>
                        <StudioIcon name="film" size={11} color={theme.textMuted} />
                        <Text style={styles.projMeta}>
                          {proj.quality_preset.replace('_', ' ').toUpperCase()}
                        </Text>
                      </View>
                      <View style={styles.projActionIcons}>
                        <Pressable
                          testID={`delete-project-${proj.project_id}`}
                          accessibilityRole="button"
                          accessibilityLabel={`Delete ${proj.title}`}
                          onPress={e => {
                            e?.stopPropagation?.();
                            onDeleteProject(proj.project_id);
                          }}
                          style={styles.deleteIconCircle}
                        >
                          <StudioIcon name="trash" size={12} color={theme.dangerText} />
                        </Pressable>
                        <View style={styles.resumeIconCircle}>
                          <StudioIcon name="play" size={11} color={theme.onPrimary} />
                        </View>
                      </View>
                    </View>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>
    </View>
  );
}

const createStyles = (t: ThemePalette) =>
  StyleSheet.create({
    container: { gap: SPACING.md },
    flexOne: { flex: 1 },
    heroLaunchCard: {
      backgroundColor: t.surface,
      borderRadius: RADII.lg,
      padding: SPACING.md,
      borderWidth: 1,
      borderColor: t.border,
      gap: 12,
      ...CARD_ELEVATION,
    },
    newProjectHeroBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: t.surfaceElevated,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.lg,
      padding: 14,
    },
    heroPlusCircle: {
      width: 44,
      height: 44,
      borderRadius: 22,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroBtnTitle: { color: t.textPrimary, fontSize: 16, fontWeight: '900' },
    heroBtnSub: { color: t.textSecondary, fontSize: 12, fontWeight: '600', marginTop: 1 },
    heroFolderPill: {
      width: 36,
      height: 36,
      borderRadius: 10,
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    quickActionRow: { flexDirection: 'row', gap: 8 },
    quickTile: {
      flex: 1,
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      paddingVertical: 10,
      alignItems: 'center',
      gap: 4,
    },
    quickTileActive: {
      borderColor: t.primary,
      backgroundColor: t.primarySoft,
    },
    quickTileLabel: { color: t.textSecondary, fontSize: 10, fontWeight: '800' },
    quickTileLabelActive: { color: t.primary },
    quickTileSub: { color: t.textMuted, fontSize: 8.5, fontWeight: '700' },
    sectionMiniHeader: { color: t.textSecondary, fontSize: 12, fontWeight: '800', paddingHorizontal: 2 },
    templateRow: { gap: 9 },
    tplCard: {
      width: 158,
      backgroundColor: t.surface,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      padding: 11,
      gap: 4,
    },
    tplDot: { width: 22, height: 4, borderRadius: 2, marginBottom: 2 },
    tplTitle: { color: t.textPrimary, fontSize: 12, fontWeight: '900' },
    tplSub: { color: t.textMuted, fontSize: 10, fontWeight: '600' },
    card: {
      backgroundColor: t.surface,
      borderRadius: RADII.lg,
      padding: SPACING.md,
      borderWidth: 1,
      borderColor: t.border,
      gap: SPACING.md,
      ...CARD_ELEVATION,
    },
    rowBetween: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    inlineIconText: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    inlineIconMeta: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    cardTitle: { color: t.textPrimary, fontSize: 15, fontWeight: '900' },
    countBadge: {
      backgroundColor: t.primarySoft,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADII.pill,
    },
    countBadgeText: { color: t.primary, fontSize: 11, fontWeight: '900' },
    iconCircleBtn: {
      width: 32,
      height: 32,
      borderRadius: 16,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    searchWrap: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 10,
      minHeight: 38,
    },
    searchInput: {
      flex: 1,
      color: t.textPrimary,
      fontSize: 12,
      fontWeight: '600',
      paddingVertical: 6,
    },
    clearSearchBtn: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: t.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyProjectsBox: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      padding: SPACING.lg,
      borderWidth: 1,
      borderColor: t.border,
      borderStyle: 'dashed',
      alignItems: 'center',
      gap: 8,
    },
    emptyProjectsText: { color: t.textMuted, fontSize: 12, textAlign: 'center', lineHeight: 17 },
    projectsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
    projGridCard: {
      width: '48.2%',
      backgroundColor: t.surfaceElevated,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      overflow: 'hidden',
    },
    projThumbBox: {
      height: 92,
      width: '100%',
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      position: 'relative',
    },
    projThumbImg: { width: '100%', height: '100%' },
    projCatBadgeOverlay: {
      position: 'absolute',
      top: 7,
      left: 7,
      backgroundColor: 'rgba(2, 6, 23, 0.78)',
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: RADII.pill,
      borderWidth: 1,
    },
    projDurBadgeOverlay: {
      position: 'absolute',
      bottom: 6,
      right: 7,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: 'rgba(2, 6, 23, 0.78)',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: 6,
    },
    projDurOverlayText: { color: '#f8fafc', fontSize: 9, fontWeight: '800' },
    projBody: { padding: 10, gap: 7 },
    projCatText: { color: '#f8fafc', fontSize: 9, fontWeight: '800' },
    projTitle: { color: t.textPrimary, fontSize: 13, fontWeight: '800', minHeight: 34, lineHeight: 17 },
    projCardFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    projMeta: { color: t.textMuted, fontSize: 9.5, fontWeight: '700' },
    projActionIcons: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    deleteIconCircle: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: t.dangerBg,
      borderWidth: 1,
      borderColor: t.dangerText,
      alignItems: 'center',
      justifyContent: 'center',
    },
    resumeIconCircle: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    promptBox: {
      minHeight: 84,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.md,
      color: t.textPrimary,
      padding: SPACING.md,
      fontSize: 13,
      textAlignVertical: 'top',
    },
    starterRow: { gap: 8 },
    freeBadgePill: {
      backgroundColor: t.successBg,
      borderWidth: 1,
      borderColor: t.successText,
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: RADII.pill,
    },
    freeBadgeText: { color: t.successText, fontSize: 9.5, fontWeight: '900' },
    enhanceChip: {
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primary,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: RADII.pill,
    },
    enhanceText: { color: t.primary, fontSize: 11, fontWeight: '800' },
    starterChip: {
      backgroundColor: t.surfaceElevated,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: RADII.pill,
    },
    starterText: { color: t.textPrimary, fontSize: 11, fontWeight: '700' },
    inlineGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    miniPill: {
      paddingHorizontal: 11,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    miniPillActive: {
      backgroundColor: t.primarySoft,
      borderColor: t.primary,
    },
    miniPillText: { color: t.textMuted, fontSize: 11, fontWeight: '700' },
    miniPillTextActive: { color: t.primary },
    input: {
      minHeight: 42,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.md,
      color: t.textPrimary,
      paddingHorizontal: SPACING.md,
      fontSize: 13,
      fontWeight: '600',
    },
    nicheScroll: { gap: 8 },
    nicheCard: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1.5,
      borderColor: t.border,
      alignItems: 'center',
      gap: 3,
    },
    nicheEmoji: { fontSize: 18 },
    nicheLabel: { color: t.textPrimary, fontSize: 11, fontWeight: '800' },
    nicheHint: { color: t.primary, fontSize: 11, fontWeight: '600' },
    charTplCard: {
      width: 158,
      padding: 10,
      borderRadius: RADII.md,
      borderWidth: 1.2,
      borderColor: t.border,
      backgroundColor: t.surfaceSubtle,
      gap: 4,
    },
    charTplTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 6,
    },
    charTplAvatar: { fontSize: 20 },
    charRoleBadge: {
      borderWidth: 1,
      borderRadius: RADII.pill,
      paddingHorizontal: 6,
      paddingVertical: 2,
      maxWidth: 106,
    },
    charRoleText: { fontSize: 9, fontWeight: '800' },
    disabled: { opacity: 0.48 },
    pressed: { opacity: 0.78 },
  });
