import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import cutfitLogo from '../assets/cutfit_logo.png';
import {
  createDemoProject,
  createPromptProject,
  deleteProject,
  getDefaultApiBase,
  getProject,
  getProxyVideoUrl,
  listJobs,
  listProjects,
  triggerRender,
  updateBlueprint,
  uploadRawClipsProject,
} from '../services/api';
import { getGalleryFolderLabel, saveVideoToCutFitGallery } from '../services/storage';
import { RADII, SPACING, resolveTheme, type ThemePalette } from '../theme/tokens';
import type {
  AppMode,
  AppThemeId,
  AspectRatioOption,
  BitrateTier,
  CompositionBlueprint,
  ContentCategory,
  CutClipProject,
  ExportFps,
  PickedClip,
  QualityPreset,
  RenderJob,
  ResolutionTier,
  TargetPlatform,
  VideoCodec,
} from '../types/cutclip';
import { CreateHubView } from './CreateHubView';
import { ExportSettingsView } from './ExportSettingsView';
import { GradientCanvas } from './GradientCanvas';
import { PlatformBifurcationCard } from './PlatformBifurcationCard';
import { SettingsScreen } from './SettingsScreen';
import { StudioIcon } from './StudioIcon';
import { TimelineEditorView } from './TimelineEditorView';

type ScreenTab = 'create' | 'editor' | 'export';

interface Props {
  appMode?: AppMode;
  onChangeAppMode?: (mode: AppMode) => void;
  themeId?: AppThemeId;
  onChangeThemeId?: (id: AppThemeId) => void;
}

const APP_MODES: Array<{ id: AppMode; label: string; desc: string }> = [
  { id: 'quick', label: 'Quick', desc: 'Fast 1-tap edits & export' },
  { id: 'pro', label: 'Pro', desc: 'Full multi-track & color grade' },
  { id: 'ai', label: 'AI', desc: '3D characters & viral scripts' },
];

export function ProjectStudioScreen({
  appMode: controlledMode,
  onChangeAppMode,
  themeId: controlledThemeId,
  onChangeThemeId,
}: Props): React.JSX.Element {
  const [internalMode, setInternalMode] = useState<AppMode>('pro');
  const appMode = controlledMode ?? internalMode;
  const setAppMode = onChangeAppMode ?? setInternalMode;

  const [internalThemeId, setInternalThemeId] = useState<AppThemeId>('obsidian_cyan');
  const themeId = controlledThemeId ?? internalThemeId;
  const setThemeId = onChangeThemeId ?? setInternalThemeId;

  const theme = useMemo(() => resolveTheme(themeId), [themeId]);
  const styles = useMemo(() => createStyles(theme), [theme]);

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [screenTab, setScreenTab] = useState<ScreenTab>('create');
  const [publishSubTab, setPublishSubTab] = useState<'render' | 'social'>('render');
  const [showSettings, setShowSettings] = useState(false);
  const [apiBase] = useState(getDefaultApiBase());
  const [autoHookPref, setAutoHookPref] = useState(true);
  const [autoCaptionsPref, setAutoCaptionsPref] = useState(true);
  const [defaultSafeGuides, setDefaultSafeGuides] = useState(false);

  // Create state
  const [title, setTitle] = useState('4K Kitchen Pasta Hack');
  const [category, setCategory] = useState<ContentCategory>('cooking_food');
  const [pickedClips, setPickedClips] = useState<PickedClip[]>([]);
  const [promptText, setPromptText] = useState('');
  const [promptDuration, setPromptDuration] = useState(12);
  const [promptAspect, setPromptAspect] = useState<AspectRatioOption>('9:16');

  // Export state
  const [resolution, setResolution] = useState<ResolutionTier>('4k');
  const [fps, setFps] = useState<ExportFps>(60);
  const [aspectRatio, setAspectRatio] = useState<AspectRatioOption>('9:16');
  const [codec, setCodec] = useState<VideoCodec>('h264');
  const [bitrateTier, setBitrateTier] = useState<BitrateTier>('high');
  const [selectedPlatforms, setSelectedPlatforms] = useState<TargetPlatform[]>([
    'youtube_shorts',
    'instagram_reels',
    'facebook_reels',
  ]);

  // Project / Blueprint / Jobs state
  const [recentProjects, setRecentProjects] = useState<CutClipProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [project, setProject] = useState<CutClipProject | null>(null);
  const [blueprint, setBlueprint] = useState<CompositionBlueprint | null>(null);
  const [jobs, setJobs] = useState<RenderJob[]>([]);
  const [autoSaveGallery, setAutoSaveGallery] = useState(true);
  const [savingJobId, setSavingJobId] = useState<string | null>(null);
  const [savedPaths, setSavedPaths] = useState<Record<string, string>>({});
  const savedJobIdsRef = useRef<Set<string>>(new Set());
  const isMountedRef = useRef(true);
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);
  const [busy, setBusy] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const refreshRecentProjects = useCallback(async () => {
    if (typeof fetch !== 'function' || !isMountedRef.current) return;
    setLoadingProjects(true);
    try {
      const res = await listProjects(apiBase);
      if (!isMountedRef.current) return;
      const sorted = [...(res.projects || [])].reverse();
      setRecentProjects(sorted);
    } catch {
      // Server may be offline during unit tests or cold boot
    } finally {
      if (isMountedRef.current) {
        setLoadingProjects(false);
      }
    }
  }, [apiBase]);

  useEffect(() => {
    void refreshRecentProjects();
  }, [refreshRecentProjects]);

  async function handleOpenProject(projectId: string) {
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const data = await getProject(apiBase, projectId);
      setProject(data.project);
      setBlueprint(data.blueprint);
      const bpAspect = data.blueprint?.canvas?.aspect_ratio;
      if (bpAspect === '9:16' || bpAspect === '16:9' || bpAspect === '4:5') {
        setAspectRatio(bpAspect);
      }
      setJobs(data.jobs || []);
      setStatusMsg(`Resumed "${data.project.title}" — ready to edit.`);
      goToTab('editor');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not open saved project.',
      );
    } finally {
      setBusy(false);
    }
  }

  function handleStartNewProject() {
    setPickedClips([]);
    setPromptText('');
    setTitle('My New CutFit Reel');
    setStatusMsg('Ready to create a new project — pick a video file.');
  }

  async function handleDeleteProject(projectId: string) {
    setErrorMsg('');
    try {
      await deleteProject(apiBase, projectId);
      setRecentProjects(curr => curr.filter(p => p.project_id !== projectId));
      if (project?.project_id === projectId) {
        setProject(null);
        setBlueprint(null);
        setJobs([]);
        setScreenTab('create');
      }
      setStatusMsg('Project deleted.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not delete project.',
      );
    }
  }

  function goToTab(tab: ScreenTab) {
    setScreenTab(tab);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }

  function deriveQualityPreset(): QualityPreset {
    if (resolution === '4k') return fps === 60 ? '4k_60fps' : '4k_30fps';
    if (resolution === '2k') return '2k_60fps';
    if (resolution === '720p') return '720p_30fps';
    return fps === 60 ? '1080p_60fps' : '1080p_30fps';
  }

  function togglePlatform(p: TargetPlatform) {
    setSelectedPlatforms(curr => {
      if (curr.includes(p)) {
        return curr.length > 1 ? curr.filter(item => item !== p) : curr;
      }
      return [...curr, p];
    });
  }

  async function handleUploadRawClips(clipsOverride?: PickedClip[]) {
    const targetClips = clipsOverride ?? pickedClips;
    if (targetClips.length === 0) return;
    setPickedClips(targetClips);
    const autoTitle =
      targetClips[0]?.fileName?.replace(/\.[^.]+$/, '') || title || 'New CutFit Edit';
    setTitle(autoTitle);
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const data = await uploadRawClipsProject(apiBase, {
        clips: targetClips,
        title: autoTitle,
        category,
        quality_preset: deriveQualityPreset(),
        target_platforms: selectedPlatforms,
        auto_hook: autoHookPref,
        auto_captions: autoCaptionsPref,
      });
      setProject(data.project);
      setBlueprint(data.blueprint);
      setJobs([]);
      void refreshRecentProjects();
      setStatusMsg(
        `Loaded ${targetClips.length} clip(s) — ready to edit.`,
      );
      goToTab('editor');
    } catch (err) {
      setErrorMsg(
        `Upload failed (${apiBase}). Check server (${
          err instanceof Error ? err.message : 'network error'
        }).`,
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleGenerateFromPrompt() {
    if (promptText.trim().length < 3) return;
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const data = await createPromptProject(apiBase, {
        prompt: promptText.trim(),
        title: title || undefined,
        category,
        duration_sec: promptDuration,
        aspect_ratio: promptAspect,
        quality_preset: deriveQualityPreset(),
        target_platforms: selectedPlatforms,
        auto_hook: autoHookPref,
        auto_captions: autoCaptionsPref,
      });
      setProject(data.project);
      setBlueprint(data.blueprint);
      setAspectRatio(promptAspect);
      setJobs([]);
      void refreshRecentProjects();
      setStatusMsg('AI Prompt Video generated — preview & refine in Editor.');
      goToTab('editor');
    } catch (err) {
      setErrorMsg(
        `Prompt generation failed (${apiBase}): ${
          err instanceof Error ? err.message : 'network error'
        }`,
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleRunSampleDemo() {
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const data = await createDemoProject(apiBase, {
        title: title || 'CutClip Sample Edit',
        category,
        quality_preset: deriveQualityPreset(),
        target_platforms: selectedPlatforms,
        auto_hook: autoHookPref,
        auto_captions: autoCaptionsPref,
      });
      setProject(data.project);
      setBlueprint(data.blueprint);
      setJobs([]);
      void refreshRecentProjects();
      setStatusMsg('Sample clip analyzed — edit timeline manually or export.');
      goToTab('editor');
    } catch {
      setErrorMsg(`Cannot reach server (${apiBase}). Tap ⚙️ to check URL.`);
    } finally {
      setBusy(false);
    }
  }

  async function handleBlueprintChange(updated: CompositionBlueprint) {
    setBlueprint(updated);
    const bpAspect = updated.canvas?.aspect_ratio;
    if (bpAspect === '9:16' || bpAspect === '16:9' || bpAspect === '4:5') {
      setAspectRatio(bpAspect);
    }
    if (!project) return;
    try {
      const res = await updateBlueprint(apiBase, project.project_id, updated);
      setBlueprint(res.blueprint);
    } catch {
      // Keep responsive local state
    }
  }

  async function handleSaveJobToGallery(job: RenderJob) {
    if (!job.download_url) return;
    savedJobIdsRef.current.add(job.job_id);
    setSavingJobId(job.job_id);
    setErrorMsg('');
    try {
      const filename = `CutFit_${job.platform}_${job.resolution}.mp4`;
      const result = await saveVideoToCutFitGallery(
        `${apiBase}${job.download_url}`,
        filename,
      );
      setSavedPaths(prev => ({ ...prev, [job.job_id]: result.displayPath }));
      setStatusMsg(`Saved to Gallery: ${result.displayPath}`);
    } catch (err) {
      savedJobIdsRef.current.delete(job.job_id);
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save video to CutFit folder.',
      );
    } finally {
      setSavingJobId(null);
    }
  }

  async function pollRenderJobs(projectId: string) {
    try {
      const res = await listJobs(apiBase, projectId);
      setJobs(res.jobs);
      const stillRunning = res.jobs.some(
        j => j.status === 'queued' || j.status === 'rendering',
      );
      if (autoSaveGallery) {
        for (const j of res.jobs) {
          if (
            j.status === 'completed' &&
            j.download_url &&
            !savedJobIdsRef.current.has(j.job_id)
          ) {
            await handleSaveJobToGallery(j);
          }
        }
      }
      if (stillRunning) {
        setTimeout(() => void pollRenderJobs(projectId), 1500);
      } else {
        setRendering(false);
      }
    } catch {
      setRendering(false);
    }
  }

  async function handleRenderExports() {
    if (!project) return;
    setRendering(true);
    setErrorMsg('');
    try {
      const res = await triggerRender(apiBase, project.project_id, {
        platforms: selectedPlatforms,
        quality_preset: deriveQualityPreset(),
        resolution_tier: resolution,
        fps,
        codec,
        bitrate_tier: bitrateTier,
        aspect_ratio: aspectRatio,
      });
      setJobs(res.jobs);
      setStatusMsg(
        `Rendering ${resolution.toUpperCase()} @ ${fps}fps (${codec.toUpperCase()})...`,
      );
      setTimeout(() => void pollRenderJobs(project.project_id), 1500);
    } catch (err) {
      setRendering(false);
      setErrorMsg(err instanceof Error ? err.message : 'Failed to queue render');
    }
  }

  async function handleRefreshJobs() {
    if (!project) return;
    setRefreshing(true);
    try {
      const res = await listJobs(apiBase, project.project_id);
      setJobs(res.jobs);
    } catch {
      // Ignore transient poll errors
    } finally {
      setRefreshing(false);
    }
  }

  const proxyUrl =
    project && project.raw_clips?.[0]?.clip_id
      ? getProxyVideoUrl(apiBase, project.project_id, project.raw_clips[0].clip_id)
      : '';
  const hasActiveProject = Boolean(blueprint && project);
  const effectiveTab: ScreenTab = hasActiveProject ? screenTab : 'create';

  if (showSettings) {
    return (
      <SafeAreaView style={styles.safe}>
        <GradientCanvas themeId={themeId} />
        <SettingsScreen
          theme={theme}
          themeId={themeId}
          onChangeThemeId={setThemeId}
          appMode={appMode}
          onChangeAppMode={setAppMode}
          resolution={resolution}
          onChangeResolution={setResolution}
          fps={fps}
          onChangeFps={setFps}
          aspectRatio={aspectRatio}
          onChangeAspectRatio={setAspectRatio}
          autoSaveGallery={autoSaveGallery}
          onToggleAutoSaveGallery={() => setAutoSaveGallery(v => !v)}
          autoHookPref={autoHookPref}
          onToggleAutoHook={() => setAutoHookPref(v => !v)}
          autoCaptionsPref={autoCaptionsPref}
          onToggleAutoCaptions={() => setAutoCaptionsPref(v => !v)}
          defaultSafeGuides={defaultSafeGuides}
          onToggleSafeGuides={() => setDefaultSafeGuides(v => !v)}
          galleryFolderLabel={getGalleryFolderLabel()}
          onBack={() => setShowSettings(false)}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <GradientCanvas themeId={themeId} />

      {/* Top Studio Header with Contextual Navigation, Mode Switcher & Settings */}
      <View style={styles.topBar}>
        <View style={styles.brandRow}>
          {effectiveTab !== 'create' ? (
            <Pressable
              testID={effectiveTab === 'export' ? 'nav-back-editor-btn' : 'nav-back-home-btn'}
              accessibilityRole="button"
              accessibilityLabel={effectiveTab === 'export' ? 'Back to Editor' : 'Back to Home'}
              onPress={() => goToTab(effectiveTab === 'export' ? 'editor' : 'create')}
              style={({ pressed }) => [styles.topBackBtn, pressed && styles.pressed]}
            >
              <StudioIcon name="arrowLeft" size={16} color={theme.textPrimary} />
            </Pressable>
          ) : (
            <Image
              source={cutfitLogo}
              style={styles.headerLogo}
              accessibilityLabel="CutFit logo"
            />
          )}
          <View style={styles.brandTextWrap}>
            <Text numberOfLines={1} accessibilityRole="header" style={styles.brand}>
              {effectiveTab === 'export' ? 'EXPORT STUDIO' : 'CUTFIT'}
            </Text>
            <Text numberOfLines={1} style={styles.brandSub}>
              {effectiveTab === 'editor'
                ? project?.title || 'Project Editor'
                : effectiveTab === 'export'
                  ? 'Master Render & Social Pack'
                  : appMode === 'quick'
                    ? 'Quick Cut Studio'
                    : appMode === 'ai'
                      ? 'AI Director Studio'
                      : 'Pro Video Studio'}
            </Text>
          </View>
        </View>

        <View style={styles.topRight}>
          {effectiveTab === 'export' ? (
            <Pressable
              testID="nav-back-home-btn"
              onPress={() => goToTab('create')}
              style={styles.homeChipBtn}
            >
              <Text style={styles.homeChipText}>Home</Text>
            </Pressable>
          ) : (
            <View
              accessibilityRole="tablist"
              accessibilityLabel="Application modes"
              style={styles.modeTrack}
            >
              {APP_MODES.map(m => {
                const active = appMode === m.id;
                return (
                  <Pressable
                    key={m.id}
                    testID={`app-mode-${m.id}`}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={`${m.label} mode`}
                    onPress={() => setAppMode(m.id)}
                    style={[styles.modePill, active && styles.modePillActive]}
                  >
                    <Text style={[styles.modePillText, active && styles.modePillTextActive]}>
                      {m.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          <Pressable
            testID="settings-open-btn"
            accessibilityRole="button"
            accessibilityLabel="Studio settings"
            android_ripple={{ color: theme.ripple }}
            onPress={() => setShowSettings(true)}
            style={({ pressed }) => [styles.gearBtn, pressed && styles.pressed]}
          >
            <StudioIcon
              name="settings"
              size={17}
              color={theme.textSecondary}
            />
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {effectiveTab === 'editor' && blueprint ? (
          <View testID="editor-fixed-workspace" style={styles.editorWorkspaceHost}>
            {errorMsg ? (
              <Pressable onPress={() => setErrorMsg('')} style={styles.floatingErrBanner}>
                <Text numberOfLines={1} style={styles.statusErrText}>
                  {errorMsg}
                </Text>
              </Pressable>
            ) : null}
            <TimelineEditorView
              theme={theme}
              appMode={appMode}
              apiBase={apiBase}
              projectId={project?.project_id ?? blueprint.project_id}
              firstClipId={project?.raw_clips?.[0]?.clip_id ?? blueprint.timeline_segments[0]?.clip_id ?? ''}
              blueprint={blueprint}
              proxyVideoUrl={proxyUrl}
              initialShowSafeZone={defaultSafeGuides}
              onUpdateBlueprint={handleBlueprintChange}
              onNextSocial={() => {
                setPublishSubTab('render');
                goToTab('export');
              }}
            />
          </View>
        ) : (
          <ScrollView
            ref={scrollRef}
            contentContainerStyle={styles.scrollBody}
            keyboardShouldPersistTaps="handled"
            refreshControl={
              effectiveTab === 'export' && project ? (
                <RefreshControl
                  refreshing={refreshing}
                  onRefresh={handleRefreshJobs}
                  tintColor={theme.primary}
                />
              ) : undefined
            }
          >
            {statusMsg ? (
              <View accessibilityLiveRegion="polite" style={styles.statusOkBox}>
                <Text style={styles.statusOkText}>{statusMsg}</Text>
              </View>
            ) : null}
            {errorMsg ? (
              <View accessibilityLiveRegion="polite" style={styles.statusErrBox}>
                <Text style={styles.statusErrText}>{errorMsg}</Text>
              </View>
            ) : null}

            {effectiveTab === 'create' && (
              <CreateHubView
                theme={theme}
                appMode={appMode}
                apiBase={apiBase}
                title={title}
                onChangeTitle={setTitle}
                category={category}
                onChangeCategory={setCategory}
                pickedClips={pickedClips}
                onChangeClips={setPickedClips}
                promptText={promptText}
                onChangePrompt={setPromptText}
                promptDuration={promptDuration}
                onChangePromptDuration={setPromptDuration}
                promptAspect={promptAspect}
                onChangePromptAspect={setPromptAspect}
                recentProjects={recentProjects}
                loadingProjects={loadingProjects}
                onOpenProject={handleOpenProject}
                onDeleteProject={id => void handleDeleteProject(id)}
                onRefreshProjects={() => void refreshRecentProjects()}
                onStartNewProject={handleStartNewProject}
                busy={busy}
                onUploadAndEdit={handleUploadRawClips}
                onGenerateFromPrompt={handleGenerateFromPrompt}
                onRunSampleDemo={handleRunSampleDemo}
                onError={setErrorMsg}
              />
            )}

            {effectiveTab === 'export' && blueprint && (
              <View style={styles.screenGap}>
                <View style={styles.publishSubTabTrack}>
                  <Pressable
                    testID="publish-subtab-render"
                    onPress={() => setPublishSubTab('render')}
                    style={[
                      styles.publishSubTabBtn,
                      publishSubTab === 'render' && styles.publishSubTabBtnActive,
                    ]}
                  >
                    <StudioIcon
                      name="export"
                      size={13}
                      color={publishSubTab === 'render' ? theme.onPrimary : theme.textMuted}
                    />
                    <Text
                      style={[
                        styles.publishSubTabText,
                        publishSubTab === 'render' && styles.publishSubTabTextActive,
                      ]}
                    >
                      Video Export
                    </Text>
                  </Pressable>
                  <Pressable
                    testID="publish-subtab-social"
                    onPress={() => setPublishSubTab('social')}
                    style={[
                      styles.publishSubTabBtn,
                      publishSubTab === 'social' && styles.publishSubTabBtnActive,
                    ]}
                  >
                    <StudioIcon
                      name="social"
                      size={13}
                      color={publishSubTab === 'social' ? theme.onPrimary : theme.textMuted}
                    />
                    <Text
                      style={[
                        styles.publishSubTabText,
                        publishSubTab === 'social' && styles.publishSubTabTextActive,
                      ]}
                    >
                      Social Copy (YT / IG / FB)
                    </Text>
                  </Pressable>
                </View>

                {publishSubTab === 'social' ? (
                  <View style={styles.screenGap}>
                    <PlatformBifurcationCard
                      theme={theme}
                      blueprint={blueprint}
                      onUpdateBlueprint={handleBlueprintChange}
                    />
                    <Pressable
                      onPress={() => setPublishSubTab('render')}
                      style={styles.secondaryActionBtn}
                    >
                      <Text style={styles.secondaryActionText}>
                        Next: Render &amp; Export Settings →
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <ExportSettingsView
                    theme={theme}
                    apiBase={apiBase}
                    hasProject={Boolean(project)}
                    resolution={resolution}
                    onChangeResolution={setResolution}
                    fps={fps}
                    onChangeFps={setFps}
                    aspectRatio={aspectRatio}
                    onChangeAspectRatio={setAspectRatio}
                    codec={codec}
                    onChangeCodec={setCodec}
                    bitrateTier={bitrateTier}
                    onChangeBitrateTier={setBitrateTier}
                    selectedPlatforms={selectedPlatforms}
                    onTogglePlatform={togglePlatform}
                    autoSaveGallery={autoSaveGallery}
                    onToggleAutoSaveGallery={() => setAutoSaveGallery(v => !v)}
                    savingJobId={savingJobId}
                    savedPaths={savedPaths}
                    rendering={rendering}
                    jobs={jobs}
                    onRender={handleRenderExports}
                    onRefreshJobs={handleRefreshJobs}
                    onSaveJobToGallery={handleSaveJobToGallery}
                  />
                )}
              </View>
            )}
          </ScrollView>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (t: ThemePalette) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.bg },
    flexOne: { flex: 1 },
    topBar: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: SPACING.lg,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      backgroundColor: t.surface,
    },
    brandRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0, marginRight: 8 },
    brandTextWrap: { flex: 1, minWidth: 0 },
    topBackBtn: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: t.surfaceElevated,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    homeChipBtn: {
      paddingHorizontal: 11,
      height: 32,
      borderRadius: RADII.pill,
      backgroundColor: t.surfaceElevated,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    homeChipText: { color: t.textPrimary, fontSize: 11, fontWeight: '800' },
    headerLogo: { width: 34, height: 34, borderRadius: 10 },
    brand: { color: t.textPrimary, fontSize: 17, fontWeight: '900', letterSpacing: 1.2 },
    brandSub: { color: t.textMuted, fontSize: 10, fontWeight: '700', letterSpacing: 0.2 },
    topRight: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    modeTrack: {
      flexDirection: 'row',
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.border,
      padding: 3,
      gap: 2,
    },
    modePill: {
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: RADII.pill,
    },
    modePillActive: {
      backgroundColor: t.primary,
    },
    modePillText: { color: t.textMuted, fontSize: 10, fontWeight: '800' },
    modePillTextActive: { color: t.onPrimary, fontWeight: '900' },
    themeBtn: {
      minHeight: 36,
      backgroundColor: t.surface,
      paddingHorizontal: 12,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.border,
      justifyContent: 'center',
    },
    themeInner: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    themeBtnText: { color: t.textPrimary, fontSize: 12, fontWeight: '800' },
    gearBtn: {
      width: 38,
      height: 38,
      borderRadius: 19,
      backgroundColor: t.surfaceElevated,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: t.border,
    },
    gearBtnActive: { borderColor: t.primary, backgroundColor: t.primarySoft },
    gearText: { fontSize: 15 },
    settingsDrawer: {
      marginHorizontal: SPACING.lg,
      marginTop: SPACING.sm,
      padding: SPACING.md,
      borderRadius: RADII.lg,
      backgroundColor: t.surfaceElevated,
      borderWidth: 1,
      borderColor: t.border,
      gap: 9,
    },
    settingsHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    settingsTitle: { color: t.textPrimary, fontSize: 14, fontWeight: '900' },
    versionTag: {
      color: t.primary,
      backgroundColor: t.primarySoft,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: RADII.pill,
      fontSize: 10,
      fontWeight: '800',
      overflow: 'hidden',
    },
    settingPillsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    settingChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: RADII.pill,
    },
    settingChipActive: { borderColor: t.primary, backgroundColor: t.primarySoft },
    settingChipText: { color: t.textSecondary, fontSize: 11, fontWeight: '700' },
    settingChipTextActive: { color: t.primary, fontWeight: '900' },
    settingHint: { color: t.textMuted, fontSize: 11, fontWeight: '600' },
    label: { color: t.textSecondary, fontSize: 12, fontWeight: '700' },
    input: {
      minHeight: 46,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      borderRadius: RADII.md,
      color: t.textPrimary,
      paddingHorizontal: SPACING.md,
      fontSize: 14,
      fontWeight: '600',
    },
    editorWorkspaceHost: {
      flex: 1,
      paddingHorizontal: SPACING.sm,
      paddingTop: SPACING.xs,
    },
    floatingErrBanner: {
      backgroundColor: t.dangerBg,
      paddingHorizontal: SPACING.md,
      paddingVertical: 6,
      borderRadius: RADII.sm,
      marginBottom: 4,
    },
    scrollBody: { padding: SPACING.lg, paddingBottom: 28, gap: SPACING.md },
    screenGap: { gap: SPACING.md },
    statusOkBox: {
      backgroundColor: t.successBg,
      padding: SPACING.md,
      borderRadius: RADII.md,
    },
    statusOkText: { color: t.successText, fontSize: 12, fontWeight: '600' },
    statusErrBox: {
      backgroundColor: t.dangerBg,
      padding: SPACING.md,
      borderRadius: RADII.md,
    },
    statusErrText: { color: t.dangerText, fontSize: 12 },
    secondaryActionBtn: {
      minHeight: 48,
      backgroundColor: t.surfaceElevated,
      borderRadius: RADII.md,
      justifyContent: 'center',
      alignItems: 'center',
      borderWidth: 1,
      borderColor: t.border,
    },
    secondaryActionText: { color: t.textPrimary, fontSize: 14, fontWeight: '800' },
    emptyCard: {
      backgroundColor: t.surface,
      borderRadius: RADII.lg,
      padding: SPACING.xl,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      gap: 12,
    },
    emptyMockStage: {
      width: 72,
      height: 92,
      borderRadius: RADII.md,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyEmoji: { fontSize: 34 },
    emptyTitle: { color: t.textPrimary, fontSize: 17, fontWeight: '900', textAlign: 'center' },
    hintCenter: {
      color: t.textMuted,
      fontSize: 13,
      textAlign: 'center',
      lineHeight: 19,
    },
    emptyHighlightRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6 },
    emptyHighlightPill: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADII.pill,
    },
    emptyHighlightText: { color: t.textSecondary, fontSize: 11, fontWeight: '700' },
    emptyPrimaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      minHeight: 46,
      backgroundColor: t.primary,
      borderRadius: RADII.md,
      paddingHorizontal: 22,
      justifyContent: 'center',
    },
    emptyPrimaryBtnText: { color: t.onPrimary, fontSize: 14, fontWeight: '900' },
    secondaryBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 40,
      justifyContent: 'center',
      backgroundColor: t.surfaceElevated,
      borderRadius: RADII.md,
      paddingHorizontal: 16,
      borderWidth: 1,
      borderColor: t.border,
    },
    secondaryBtnText: { color: t.primary, fontSize: 12, fontWeight: '800' },
    emptyRecentBox: { width: '100%', paddingTop: 6, alignItems: 'center', gap: 6 },
    emptyRecentTitle: { color: t.textMuted, fontSize: 11, fontWeight: '700' },
    emptyRecentPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      maxWidth: 150,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primary,
      borderRadius: RADII.pill,
      paddingHorizontal: 10,
      paddingVertical: 5,
    },
    emptyRecentText: { color: t.textPrimary, fontSize: 11, fontWeight: '700' },
    publishSubTabTrack: {
      flexDirection: 'row',
      backgroundColor: t.surface,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      padding: 4,
      gap: 4,
    },
    publishSubTabBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingVertical: 9,
      borderRadius: RADII.sm,
    },
    publishSubTabBtnActive: { backgroundColor: t.primary },
    publishSubTabText: { color: t.textMuted, fontSize: 12, fontWeight: '800' },
    publishSubTabTextActive: { color: t.onPrimary, fontWeight: '900' },
    bottomBar: {
      flexDirection: 'row',
      backgroundColor: t.surface,
      borderTopWidth: 1,
      borderTopColor: t.border,
      paddingVertical: 6,
      paddingHorizontal: SPACING.sm,
    },
    bottomTab: {
      flex: 1,
      minHeight: 54,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
    },
    navIndicator: {
      paddingHorizontal: 16,
      paddingVertical: 4,
      borderRadius: RADII.pill,
      overflow: 'hidden',
    },
    navIndicatorActive: { backgroundColor: t.primarySoft },
    bottomIcon: { fontSize: 17 },
    bottomLabel: { color: t.textMuted, fontSize: 11, fontWeight: '700' },
    bottomLabelActive: { color: t.primary, fontWeight: '900' },
    pressed: { opacity: 0.78 },
  });
