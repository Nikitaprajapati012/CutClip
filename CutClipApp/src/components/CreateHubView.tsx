import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Keyboard,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { launchImageLibrary } from 'react-native-image-picker';
import {
  hasNativeOrderedVideoPicker,
  pickOrderedVideos,
  type DeviceMediaItem,
  type MediaFilterType,
} from '../services/audioBridge';
import { ensureMediaReadWritePermissions } from '../services/storage';
import { DeviceMediaBrowserModal } from './DeviceMediaBrowserModal';
import { hasPlanAccess } from '../data/plans';
import {
  AI_CHARACTER_TEMPLATES,
  ASPECT_OPTIONS,
  NICHE_CARDS,
  PROMPT_STARTERS,
  STUDIO_TEMPLATES,
  type ReadyVideoTemplate,
} from '../data/presets';
import { getClipFrameUrl, normalizePickedClipForUpload } from '../services/api';
import { CARD_ELEVATION, RADII, SPACING, type ThemePalette } from '../theme/tokens';
import type {
  AppMode,
  AspectRatioOption,
  ContentCategory,
  CutClipProject,
  PickedClip,
  PlanFeatureKey,
  PlanTierId,
  ProjectCreationProgress,
} from '../types/cutclip';
import { GradientButton } from './GradientButton';
import { ReadyTemplatesModal } from './ReadyTemplatesView';
import { StudioIcon, type StudioIconName } from './StudioIcon';

interface Props {
  theme: ThemePalette;
  appMode?: AppMode;
  planId?: PlanTierId;
  onRequestUpgrade?: (featureKey?: PlanFeatureKey, label?: string) => void;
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
  selectedTemplateId?: string | null;
  onChangeSelectedTemplateId?: (id: string | null) => void;
  recentProjects: CutClipProject[];
  loadingProjects: boolean;
  onOpenProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onRefreshProjects: () => void;
  onStartNewProject: () => void;
  busy: boolean;
  creationProgress?: ProjectCreationProgress | null;
  inlineError?: string;
  onUploadAndEdit: (clips?: PickedClip[]) => void;
  onGenerateFromPrompt: (templateOverride?: {
    template_id?: string;
    prompt: string;
    title: string;
    category: ContentCategory;
    duration_sec: number;
    aspect_ratio: AspectRatioOption;
  }) => void;
  onRunSampleDemo: () => void;
  onCreateFromReadyTemplate?: (tpl: ReadyVideoTemplate, clips?: PickedClip[]) => void;
  onError: (msg: string) => void;
}

function resolveProjectDurationSec(proj: CutClipProject): number {
  const explicitTotal = Number(proj.total_duration_sec);
  if (Number.isFinite(explicitTotal) && explicitTotal > 0) {
    return explicitTotal;
  }
  const clips = Array.isArray(proj.raw_clips) ? proj.raw_clips : [];
  const rawTotal = clips.reduce((sum, item) => {
    const dur = Number(item?.duration_sec);
    return sum + (Number.isFinite(dur) && dur > 0 ? dur : 0);
  }, 0);
  return rawTotal;
}

function formatProjectDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'Draft';
  if (seconds < 60) {
    return `${seconds.toFixed(1)}s`;
  }
  const whole = Math.round(seconds);
  const mins = Math.floor(whole / 60);
  const secs = whole % 60;
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export const CreateHubView = React.memo(function CreateHubView({
  theme,
  appMode = 'pro',
  planId = 'pro_studio',
  onRequestUpgrade,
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
  selectedTemplateId = null,
  onChangeSelectedTemplateId,
  recentProjects,
  loadingProjects,
  onOpenProject,
  onDeleteProject,
  onRefreshProjects,
  onStartNewProject,
  busy,
  creationProgress = null,
  inlineError = '',
  onUploadAndEdit,
  onGenerateFromPrompt,
  onRunSampleDemo,
  onCreateFromReadyTemplate,
  onError,
}: Props): React.JSX.Element {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [showAiPromptDrawer, setShowAiPromptDrawer] = useState(appMode === 'ai');
  const [showReadyTemplatesModal, setShowReadyTemplatesModal] = useState(false);
  const [projectSearch, setProjectSearch] = useState('');
  const [projectFilterCat, setProjectFilterCat] = useState<'all' | ContentCategory>('all');
  const [mediaBrowserOpen, setMediaBrowserOpen] = useState(false);

  const progressPct = Math.max(0, Math.min(100, Math.round(creationProgress?.percent ?? 0)));
  const progressStage = creationProgress?.stage || 'Loading project...';
  const progressDetail = creationProgress?.detail;

  useEffect(() => {
    if (appMode === 'ai' && hasPlanAccess(planId, 'ai_story_video')) {
      setShowAiPromptDrawer(true);
    }
  }, [appMode, planId]);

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

  function handleMediaBrowserConfirm(items: DeviceMediaItem[]) {
    setMediaBrowserOpen(false);
    const next: PickedClip[] = items
      .filter(a => Boolean(a.uri))
      .map((a, i) => {
        const isImg = a.mediaKind === 'photo' || String(a.type || '').toLowerCase().startsWith('image/');
        const baseClip: PickedClip = {
          id: `${Date.now()}_${i}`,
          uri: a.uri,
          fileName: a.fileName || (isImg ? `photo_${i + 1}.jpg` : `clip_${i + 1}.mp4`),
          type: a.type || (isImg ? 'image/jpeg' : 'video/mp4'),
          duration: a.duration ?? (isImg ? 3.0 : undefined),
          width: a.width,
          height: a.height,
          selectionOrder: i,
        };
        const norm = normalizePickedClipForUpload(baseClip, i);
        return {
          ...baseClip,
          uri: norm.uri,
          fileName: norm.name,
          type: norm.type,
        };
      });
    if (next.length === 0) {
      onError('No readable photo or video file was selected.');
      return;
    }
    onStartNewProject();
    onChangeClips(next);
    onUploadAndEdit(next);
  }

  async function handleDirectFileExplorer(
    source: 'library' | 'folder' = 'library',
    selectedFilter: MediaFilterType = 'all',
  ) {
    onError('');
    try {
      const hasPerms = await ensureMediaReadWritePermissions(selectedFilter);
      if (!hasPerms) {
        onError('Storage read & write permission is required to select media.');
        return;
      }

      let rawAssets: Array<{
        uri?: string;
        fileName?: string;
        type?: string;
        duration?: number;
        width?: number;
        height?: number;
        fileSize?: number;
        selectionOrder?: number;
      }> = [];

      if (hasNativeOrderedVideoPicker()) {
        try {
          rawAssets = await pickOrderedVideos(source, selectedFilter);
        } catch (nativeErr) {
          const msg = nativeErr instanceof Error ? nativeErr.message : String(nativeErr);
          if (msg.toLowerCase().includes('cancel')) return;
          throw nativeErr;
        }
      } else {
        const res = await launchImageLibrary({
          mediaType:
            selectedFilter === 'photo'
              ? 'photo'
              : selectedFilter === 'video'
                ? 'video'
                : 'mixed',
          selectionLimit: 0,
          videoQuality: 'high',
        });
        if (res.didCancel) return;
        if (res.errorCode || res.errorMessage) {
          onError(
            res.errorMessage || `Could not open media library (${res.errorCode}).`,
          );
          return;
        }
        rawAssets = res.assets || [];
      }

      const next: PickedClip[] = rawAssets
        .filter(a => Boolean(a.uri))
        .sort((a, b) => (a.selectionOrder ?? 0) - (b.selectionOrder ?? 0))
        .map((a, i) => {
          const isImg = String(a.type || '').toLowerCase().startsWith('image/');
          const baseClip: PickedClip = {
            id: `${Date.now()}_${i}`,
            uri: a.uri!,
            fileName: a.fileName || (isImg ? `photo_${i + 1}.jpg` : `clip_${i + 1}.mp4`),
            type: a.type || (isImg ? 'image/jpeg' : 'video/mp4'),
            duration: a.duration ?? (isImg ? 3.0 : undefined),
            width: a.width,
            height: a.height,
            fileSize: a.fileSize,
            selectionOrder: a.selectionOrder ?? i,
          };
          const norm = normalizePickedClipForUpload(baseClip, i);
          return {
            ...baseClip,
            uri: norm.uri,
            fileName: norm.name,
            type: norm.type,
          };
        });
      if (next.length === 0) {
        onError('No readable photo or video file was selected.');
        return;
      }
      onStartNewProject();
      onChangeClips(next);
      onUploadAndEdit(next);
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
            setMediaBrowserOpen(true);
          }}
          style={({ pressed }) => [
            styles.newProjectHeroBtn,
            pressed && styles.pressed,
            busy && styles.disabled,
          ]}
        >
          <View style={styles.heroPlusCircle}>
            {busy ? (
              <Text testID="new-project-circle-pct" style={styles.heroProgressPct}>
                {progressPct}%
              </Text>
            ) : (
              <StudioIcon name="plus" size={24} color={theme.onPrimary} />
            )}
          </View>
          <View style={styles.flexOne}>
            <Text style={styles.heroBtnTitle}>
              {busy ? 'Creating Project...' : 'New Project'}
            </Text>
            {busy ? (
              <Text style={styles.heroBtnSub}>
                {`${progressStage} (${progressPct}%)`}
              </Text>
            ) : null}
          </View>
          <Pressable
            testID="new-project-folder-btn"
            accessibilityRole="button"
            accessibilityLabel="Select unlimited clips in order from source folder"
            disabled={busy}
            onPress={() => {
              void handleDirectFileExplorer('folder', 'all');
            }}
            style={styles.heroFolderPill}
          >
            <StudioIcon name="folder" size={18} color={theme.primary} />
          </Pressable>
        </Pressable>

        {busy ? (
          <View
            testID="new-project-progress-card"
            accessibilityRole="progressbar"
            accessibilityLabel={progressStage}
            accessibilityValue={{ min: 0, max: 100, now: progressPct }}
            style={styles.progressPanel}
          >
            <View style={styles.progressHeaderRow}>
              <Text numberOfLines={1} style={styles.progressStageText}>
                {progressStage}
              </Text>
              <Text testID="new-project-progress-pct" style={styles.progressPctBadge}>
                {progressPct}%
              </Text>
            </View>
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  { width: `${Math.max(4, progressPct)}%` },
                ]}
              />
            </View>
            {progressDetail ? (
              <Text numberOfLines={1} style={styles.progressDetailText}>
                {progressDetail}
              </Text>
            ) : null}
          </View>
        ) : null}

        {!showAiPromptDrawer && inlineError ? (
          <View testID="new-project-inline-error" style={styles.inlineErrBox}>
            <Text style={styles.inlineErrText}>{inlineError}</Text>
          </View>
        ) : null}

        {/* Compact 3-Tile Quick Tools (Templates + AI Character + Try Sample) */}
        <View style={styles.quickActionRow}>
          {(
            [
              {
                testID: 'open-ready-templates-btn',
                icon: 'film',
                label: 'Templates',
                onPress: () => setShowReadyTemplatesModal(true),
                active: showReadyTemplatesModal,
              },
              {
                testID: 'create-mode-prompt',
                icon: 'sparkles',
                label: 'AI Character',
                onPress: () => {
                  if (!hasPlanAccess(planId, 'ai_story_video')) {
                    onRequestUpgrade?.('ai_story_video', 'AI Storyteller Video');
                    return;
                  }
                  setShowAiPromptDrawer(v => !v);
                },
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
            </Pressable>
          ))}
        </View>
      </View>

      <DeviceMediaBrowserModal
        visible={mediaBrowserOpen}
        theme={theme}
        initialTab="all"
        onClose={() => setMediaBrowserOpen(false)}
        onConfirmSelection={handleMediaBrowserConfirm}
        onOpenSystemPicker={filter => {
          setMediaBrowserOpen(false);
          void handleDirectFileExplorer('library', filter);
        }}
        onError={onError}
      />

      <ReadyTemplatesModal
        visible={showReadyTemplatesModal}
        theme={theme}
        apiBase={apiBase}
        busy={busy}
        creationProgress={creationProgress}
        planId={planId}
        onRequestUpgrade={(featureKey, label) => {
          setShowReadyTemplatesModal(false);
          onRequestUpgrade?.(featureKey, label);
        }}
        onClose={() => setShowReadyTemplatesModal(false)}
        onUseWithClips={(tpl, clips) => {
          setShowReadyTemplatesModal(false);
          if (onCreateFromReadyTemplate) {
            onCreateFromReadyTemplate(tpl, clips);
          } else {
            onUploadAndEdit(clips);
          }
        }}
        onInstantCreate={tpl => {
          setShowReadyTemplatesModal(false);
          if (onCreateFromReadyTemplate) {
            onCreateFromReadyTemplate(tpl);
          } else {
            onGenerateFromPrompt({
              template_id: tpl.id,
              prompt: tpl.prompt,
              title: tpl.title,
              category: tpl.contentCategory,
              duration_sec: tpl.durationSec,
              aspect_ratio: tpl.aspect,
            });
          }
        }}
        onError={onError}
      />

      {/* AI CHARACTER VIDEO GENERATOR DRAWER (Visual-First) */}
      {showAiPromptDrawer && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View style={styles.inlineIconText}>
              <StudioIcon name="sparkles" size={16} color={theme.accent} />
              <Text style={styles.cardTitle}>AI Storyteller Video (Motion Graphics)</Text>
            </View>
            <View style={styles.inlineIconMeta}>
              <View testID="free-ai-engine-badge" style={styles.freeBadgePill}>
                <StudioIcon name="sparkles" size={11} color={theme.successText} />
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

          <ScrollView
            testID="ai-character-templates-strip"
            horizontal
            removeClippedSubviews={Platform.OS === 'android'}
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.templateRow}
          >
            {AI_CHARACTER_TEMPLATES.map(tpl => {
              const selected =
                selectedTemplateId === tpl.id ||
                (title === tpl.title && promptText === tpl.prompt);
              return (
                <Pressable
                  key={tpl.id}
                  testID={`ai-char-tpl-${tpl.id}`}
                  onPress={() => {
                    onChangeSelectedTemplateId?.(tpl.id);
                    onChangeTitle(tpl.title);
                    onChangeCategory(tpl.category);
                    onChangePrompt(tpl.prompt);
                    onChangePromptDuration(tpl.duration);
                    onChangePromptAspect(tpl.aspect);
                  }}
                  style={[
                    styles.charTplCard,
                    { borderColor: selected ? tpl.accent : theme.border, backgroundColor: selected ? theme.primarySoft : `${tpl.accent}14` },
                    selected && { borderWidth: 2 },
                  ]}
                >
                  <Text style={styles.charTplAvatar}>{tpl.avatar}</Text>
                  <Text numberOfLines={1} style={styles.tplTitle}>{tpl.title}</Text>
                </Pressable>
              );
            })}
            {STUDIO_TEMPLATES.map(tpl => {
              const selected =
                selectedTemplateId === tpl.id ||
                (title === tpl.title && promptText === tpl.prompt);
              return (
                <Pressable
                  key={tpl.id}
                  testID={`studio-tpl-${tpl.id}`}
                  onPress={() => {
                    onChangeSelectedTemplateId?.(tpl.id);
                    onChangeTitle(tpl.title);
                    onChangeCategory(tpl.category);
                    onChangePrompt(tpl.prompt);
                    onChangePromptDuration(tpl.duration);
                    onChangePromptAspect(tpl.aspect);
                  }}
                  style={[
                    styles.tplCard,
                    { borderColor: selected ? tpl.accent : theme.border, backgroundColor: selected ? theme.primarySoft : `${tpl.accent}14` },
                    selected && { borderWidth: 2 },
                  ]}
                >
                  <View style={[styles.tplDot, { backgroundColor: tpl.accent }]} />
                  <Text numberOfLines={1} style={styles.tplTitle}>{tpl.title}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {(() => {
            const activeTpl =
              AI_CHARACTER_TEMPLATES.find(
                t => t.id === selectedTemplateId || (title === t.title && promptText === t.prompt),
              ) ??
              STUDIO_TEMPLATES.find(
                t => t.id === selectedTemplateId || (title === t.title && promptText === t.prompt),
              );
            if (!activeTpl) return null;
            return (
              <View testID="active-template-bar" style={[styles.activeTemplateBar, { borderColor: activeTpl.accent }]}>
                <View style={[styles.tplDot, { backgroundColor: activeTpl.accent }]} />
                <Text numberOfLines={1} style={[styles.activeTemplateTitle, styles.flexOne]}>
                  {activeTpl.title}
                </Text>
                <Pressable
                  testID="generate-template-video-btn"
                  disabled={busy}
                  onPress={() => {
                    Keyboard.dismiss();
                    onGenerateFromPrompt({
                      template_id: activeTpl.id,
                      prompt: activeTpl.prompt,
                      title: activeTpl.title,
                      category: activeTpl.category,
                      duration_sec: activeTpl.duration,
                      aspect_ratio: activeTpl.aspect,
                    });
                  }}
                  style={[styles.tplGoBtn, { backgroundColor: activeTpl.accent }, busy && styles.disabled]}
                >
                  {busy ? (
                    <Text style={styles.tplGoBtnText}>{progressPct}%</Text>
                  ) : (
                    <Text style={styles.tplGoBtnText}>▶</Text>
                  )}
                </Pressable>
              </View>
            );
          })()}

          <TextInput
            testID="prompt-video-input"
            multiline
            accessibilityLabel="Video generation prompt"
            value={promptText}
            onChangeText={val => {
              if (selectedTemplateId) onChangeSelectedTemplateId?.(null);
              onChangePrompt(val);
            }}
            placeholder="Describe your animated scene..."
            placeholderTextColor={theme.textMuted}
            style={styles.promptBox}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.starterRow}
          >
            {[
              { emoji: '🌅', label: 'Sunset', prompt: 'Golden sunset over ocean waves with flying birds' },
              { emoji: '⚡', label: 'Cyber', prompt: 'Futuristic neon cyber city night with glowing rings' },
              { emoji: '🚀', label: 'Space', prompt: 'Deep space galaxy with orbiting planet and rocket' },
              { emoji: '🍳', label: 'Kitchen', prompt: 'Warm kitchen steam rising over glowing embers' },
              { emoji: '✨', label: 'Glow', prompt: 'Soft pastel silk ribbons and floating bokeh lights' },
            ].map(sc => (
              <Pressable
                key={sc.label}
                testID={`prompt-scene-${sc.label.toLowerCase()}`}
                onPress={() => appendPromptBlock(sc.prompt)}
                style={styles.starterChip}
              >
                <Text style={styles.starterText}>{sc.emoji} {sc.label}</Text>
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
                  onPress={() =>
                    onChangeCategory(
                      selected && card.id !== 'auto_detect' ? 'auto_detect' : card.id,
                    )
                  }
                  style={[
                    styles.nicheCard,
                    selected && {
                      borderColor: card.color,
                      backgroundColor: `${card.color}22`,
                    },
                  ]}
                >
                  <Text style={styles.nicheEmoji}>{card.emoji}</Text>
                  <Text numberOfLines={1} style={styles.nicheLabel}>
                    {card.id === 'auto_detect' ? 'Auto' : card.label}
                  </Text>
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

          {inlineError ? (
            <View style={styles.inlineErrBox}>
              <Text style={styles.inlineErrText}>{inlineError}</Text>
            </View>
          ) : null}

          <GradientButton
            testID="generate-prompt-video-btn"
            theme={theme}
            variant="export"
            disabled={promptText.trim().length < 3}
            loading={busy}
            loadingLabel={`${progressStage} (${progressPct}%)`}
            onPress={() => {
              Keyboard.dismiss();
              onGenerateFromPrompt();
            }}
            label="Create AI Video"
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
                placeholder="Search projects..."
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
                ? 'No projects yet'
                : `No matches for "${projectSearch}"`}
            </Text>
          </View>
        ) : (
          <View style={styles.projectsGrid}>
            {filteredProjects.map(proj => {
              const niche =
                NICHE_CARDS.find(n => n.id === proj.category) ?? NICHE_CARDS[0];
              const clip = proj.raw_clips?.[0];
              const totalDurSec = resolveProjectDurationSec(proj);
              const durText = formatProjectDuration(totalDurSec);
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
                      <Image
                        fadeDuration={0}
                        source={{ uri: thumbUri }}
                        style={styles.projThumbImg}
                        resizeMode="cover"
                      />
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
                    <Text numberOfLines={1} style={styles.projTitle}>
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
});

const createStyles = (t: ThemePalette) =>
  StyleSheet.create({
    container: { gap: SPACING.md },
    flexOne: { flex: 1 },
    heroLaunchCard: {
      backgroundColor: t.surface,
      borderRadius: RADII.xl,
      padding: 14,
      borderWidth: 1,
      borderColor: t.border,
      gap: 12,
      ...CARD_ELEVATION,
    },
    newProjectHeroBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 13,
      backgroundColor: t.surfaceElevated,
      borderWidth: 1.2,
      borderColor: t.primarySoft,
      borderRadius: RADII.lg,
      padding: 15,
    },
    heroPlusCircle: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
      shadowColor: t.primary,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.34,
      shadowRadius: 8,
      elevation: 4,
    },
    heroProgressPct: {
      color: t.onPrimary,
      fontSize: 12,
      fontWeight: '900',
      fontVariant: ['tabular-nums'],
    },
    progressPanel: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 12,
      paddingVertical: 10,
      gap: 6,
    },
    progressHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    progressStageText: {
      flex: 1,
      color: t.textPrimary,
      fontSize: 12,
      fontWeight: '800',
    },
    progressPctBadge: {
      color: t.primary,
      fontSize: 12,
      fontWeight: '900',
      fontVariant: ['tabular-nums'],
    },
    progressTrack: {
      height: 6,
      borderRadius: 999,
      backgroundColor: t.surfaceElevated,
      overflow: 'hidden',
    },
    progressFill: {
      height: '100%',
      borderRadius: 999,
      backgroundColor: t.primary,
    },
    progressDetailText: {
      color: t.textMuted,
      fontSize: 11,
      fontWeight: '600',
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
    quickActionRow: { flexDirection: 'row', gap: 9 },
    mediaSheetBackdrop: {
      flex: 1,
      backgroundColor: 'rgba(2, 6, 23, 0.72)',
      justifyContent: 'flex-end',
      padding: 14,
      paddingBottom: 24,
    },
    mediaSheetCard: {
      backgroundColor: t.surface,
      borderRadius: RADII.xl,
      borderWidth: 1,
      borderColor: t.border,
      padding: 16,
      gap: 14,
      ...CARD_ELEVATION,
    },
    mediaChooserGrid: {
      flexDirection: 'row',
      gap: 10,
    },
    mediaChooserTile: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: t.border,
      paddingVertical: 16,
      gap: 8,
    },
    mediaChooserIconCircle: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: t.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    mediaChooserLabel: {
      color: t.textPrimary,
      fontSize: 13,
      fontWeight: '900',
    },
    quickTile: {
      flex: 1,
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      paddingVertical: 11,
      paddingHorizontal: 6,
      alignItems: 'center',
      gap: 5,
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
    projectsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 11 },
    projGridCard: {
      width: '48.4%',
      backgroundColor: t.surfaceElevated,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: t.border,
      overflow: 'hidden',
    },
    projThumbBox: {
      height: 98,
      width: '100%',
      backgroundColor: t.surfaceSubtle,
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
      backgroundColor: 'rgba(9, 12, 20, 0.84)',
      paddingHorizontal: 7,
      paddingVertical: 2.5,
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
      backgroundColor: 'rgba(9, 12, 20, 0.84)',
      paddingHorizontal: 6,
      paddingVertical: 2.5,
      borderRadius: 6,
    },
    projDurOverlayText: { color: '#f8fafc', fontSize: 9, fontWeight: '800' },
    projBody: { padding: 11, gap: 7 },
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
    activeTemplateBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1.5,
      borderRadius: RADII.md,
      paddingHorizontal: 11,
      paddingVertical: 8,
    },
    activeTemplateTitle: { color: t.textPrimary, fontSize: 12, fontWeight: '900' },
    activeTemplateSub: { color: t.textMuted, fontSize: 10, fontWeight: '700', marginTop: 1 },
    tplGoBtn: {
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: RADII.pill,
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 96,
    },
    tplGoBtnText: { color: '#020617', fontSize: 11.5, fontWeight: '900' },
    inlineErrBox: {
      backgroundColor: t.dangerBg,
      borderRadius: RADII.sm,
      borderWidth: 1,
      borderColor: t.dangerText,
      paddingHorizontal: 10,
      paddingVertical: 7,
    },
    inlineErrText: { color: t.dangerText, fontSize: 11.5, fontWeight: '700' },
    disabled: { opacity: 0.48 },
    pressed: { opacity: 0.78 },
  });
