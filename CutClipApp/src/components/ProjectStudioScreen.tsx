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
import { launchImageLibrary } from 'react-native-image-picker';
import cutfitLogo from '../assets/cutfit_logo.png';
import {
  clampExportSettingsForPlan,
  getPlanDefinition,
  hasPlanAccess,
} from '../data/plans';
import type { ReadyVideoTemplate } from '../data/presets';
import {
  createDemoProject,
  createPromptProject,
  deleteProject,
  fetchActivePlan,
  getCandidateApiBases,
  getDefaultApiBase,
  getProject,
  getProxyVideoUrl,
  initFastProject,
  invalidateApiBaseCache,
  isApiBaseRecentlyVerified,
  listJobs,
  listProjects,
  normalizePickedClipForUpload,
  probeReachableApiBase,
  sortPickedClipsBySelectionOrder,
  triggerRender,
  updateActivePlan,
  updateBlueprint,
  uploadProjectClipsInParallel,
  uploadRawClipsProject,
  uploadSingleProjectClip,
} from '../services/api';
import {
  hasNativeOrderedVideoPicker,
  pickOrderedVideos,
} from '../services/audioBridge';
import {
  ensureMediaReadWritePermissions,
  getGalleryFolderLabel,
  saveVideoToCutFitGallery,
} from '../services/storage';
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
  PlanFeatureKey,
  PlanTierId,
  ProjectCreationProgress,
  QualityPreset,
  RenderJob,
  ResolutionTier,
  TargetPlatform,
  VideoCodec,
} from '../types/cutclip';
import { CreateHubView } from './CreateHubView';
import { ExportSettingsView } from './ExportSettingsView';
import { GradientCanvas } from './GradientCanvas';
import { PlanUpgradeModal } from './PlanUpgradeModal';
import { PlatformBifurcationCard } from './PlatformBifurcationCard';
import { applyReadyTemplateToBlueprint } from './ReadyTemplatesView';
import { StudioErrorBoundary } from './SafeGuards';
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
  { id: 'ai', label: 'AI', desc: 'AI story reels & viral scripts' },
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
  const [textScreenActive, setTextScreenActive] = useState(false);
  const [planId, setPlanId] = useState<PlanTierId>('free');
  const [upgradeModal, setUpgradeModal] = useState<{
    visible: boolean;
    featureKey?: PlanFeatureKey | null;
    label?: string;
  }>({ visible: false });
  const [apiBase, setApiBase] = useState(getDefaultApiBase());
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
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);

  // Export state (initially matched to active plan ceiling; auto-upgrades on plan unlock)
  const [resolution, setResolution] = useState<ResolutionTier>('1080p');
  const [fps, setFps] = useState<ExportFps>(30);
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
  const blueprintSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blueprintSaveSeqRef = useRef(0);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openReqSeqRef = useRef(0);
  const activeProjectIdRef = useRef<string | null>(null);
  activeProjectIdRef.current = project?.project_id ?? null;
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (blueprintSaveTimerRef.current) {
        clearTimeout(blueprintSaveTimerRef.current);
        blueprintSaveTimerRef.current = null;
      }
      if (pollTimerRef.current) {
        clearTimeout(pollTimerRef.current);
        pollTimerRef.current = null;
      }
    };
  }, []);
  const [busy, setBusy] = useState(false);
  const [creationProgress, setCreationProgress] = useState<ProjectCreationProgress | null>(null);
  const [rendering, setRendering] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [localClipUris, setLocalClipUris] = useState<Record<string, string>>({});
  const [uploadedClipIds, setUploadedClipIds] = useState<Record<string, boolean>>({});
  const [clipSyncState, setClipSyncState] = useState<{
    active: boolean;
    percent: number;
    uploadedCount: number;
    totalCount: number;
  } | null>(null);
  const activeUploadPromiseRef = useRef<Promise<void> | null>(null);

  const refreshRecentProjects = useCallback(async () => {
    if (typeof fetch !== 'function' || !isMountedRef.current) return;
    setLoadingProjects(true);
    try {
      const res = await listProjects(apiBase);
      if (!isMountedRef.current) return;
      setRecentProjects(res.projects || []);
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
    void ensureMediaReadWritePermissions('all');
  }, [refreshRecentProjects]);

  const selectPlanRef = useRef<
    (nextPlanId: PlanTierId, options?: { skipRemoteSync?: boolean }) => void
  >(() => {});

  useEffect(() => {
    const gProcess = (globalThis as { process?: { env?: Record<string, string> } }).process;
    if (gProcess?.env?.JEST_WORKER_ID || typeof fetch !== 'function') return;
    let active = true;
    void (async () => {
      try {
        const res = await fetchActivePlan(apiBase);
        if (active && res?.active_plan && isMountedRef.current) {
          selectPlanRef.current(res.active_plan, { skipRemoteSync: true });
        }
      } catch {
        // Offline / local fallback keeps active plan
      }
    })();
    return () => {
      active = false;
    };
  }, [apiBase]);

  function openUpgradeFor(featureKey?: PlanFeatureKey, label?: string) {
    setUpgradeModal({ visible: true, featureKey: featureKey ?? null, label });
  }

  function handleSelectPlan(
    nextPlanId: PlanTierId,
    options?: { skipRemoteSync?: boolean },
  ) {
    setPlanId(nextPlanId);
    const planDef = getPlanDefinition(nextPlanId);
    const clamped = clampExportSettingsForPlan(nextPlanId, {
      resolution,
      fps,
      codec,
      bitrateTier,
      aspectRatio,
    });
    if (nextPlanId === 'creator' && resolution === '1080p' && fps === 30) {
      setResolution('2k');
      setFps(60);
    } else if (nextPlanId === 'pro_studio') {
      setResolution('4k');
      setFps(60);
    } else {
      setResolution(clamped.resolution);
      setFps(clamped.fps);
      setCodec(clamped.codec);
      setBitrateTier(clamped.bitrateTier);
    }
    if (appMode === 'ai' && !hasPlanAccess(nextPlanId, 'ai_story_video')) {
      setAppMode('pro');
    }
    if (!options?.skipRemoteSync) {
      setStatusMsg(`${planDef.name} plan activated — ${planDef.tagline}`);
    }
    const gProcess = (globalThis as { process?: { env?: Record<string, string> } }).process;
    if (!options?.skipRemoteSync && !gProcess?.env?.JEST_WORKER_ID && typeof fetch === 'function') {
      void updateActivePlan(apiBase, nextPlanId).catch(() => {});
    }
  }
  selectPlanRef.current = handleSelectPlan;

  useEffect(() => {
    const gProcess = (globalThis as { process?: { env?: Record<string, string> } }).process;
    if (gProcess?.env?.JEST_WORKER_ID) return;
    let active = true;
    void (async () => {
      const reachable = await probeReachableApiBase(apiBase);
      if (active && reachable && reachable !== apiBase && isMountedRef.current) {
        setApiBase(reachable);
      }
    })();
    return () => {
      active = false;
    };
  }, [apiBase]);

  async function runWithApiFallback<T>(
    fn: (base: string) => Promise<T>,
    options?: { preflightProbe?: boolean },
  ): Promise<T> {
    let candidates = getCandidateApiBases(apiBase);
    const gProcess = (globalThis as { process?: { env?: Record<string, string> } }).process;
    if (options?.preflightProbe && !gProcess?.env?.JEST_WORKER_ID && !isApiBaseRecentlyVerified(apiBase)) {
      const reachable = await probeReachableApiBase(apiBase);
      if (reachable) {
        if (reachable !== apiBase && isMountedRef.current) {
          setApiBase(reachable);
        }
        candidates = [reachable, ...candidates.filter(c => c !== reachable)];
      }
    }
    let lastErr: unknown = null;
    for (const candidate of candidates) {
      try {
        const res = await fn(candidate);
        if (candidate !== apiBase && isMountedRef.current) {
          setApiBase(candidate);
        }
        return res;
      } catch (err) {
        lastErr = err;
        const msg = err instanceof Error ? err.message : String(err);
        if (/^API (4\d\d|500|501):/i.test(msg)) {
          throw err;
        }
        invalidateApiBaseCache();
      }
    }
    throw lastErr instanceof Error ? lastErr : new Error('Network request failed');
  }

  async function handleOpenProject(projectId: string) {
    const reqId = ++openReqSeqRef.current;
    setBusy(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const data = await getProject(apiBase, projectId);
      if (!isMountedRef.current || openReqSeqRef.current !== reqId) return;
      setProject(data.project);
      setBlueprint(data.blueprint);
      setLocalClipUris({});
      setUploadedClipIds({});
      setClipSyncState(null);
      const bpAspect = data.blueprint?.canvas?.aspect_ratio;
      if (bpAspect) {
        setAspectRatio(bpAspect as AspectRatioOption);
      }
      setJobs(data.jobs || []);
      setStatusMsg(`Resumed "${data.project.title}" — ready to edit.`);
      goToTab('editor');
    } catch (err) {
      if (!isMountedRef.current || openReqSeqRef.current !== reqId) return;
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not open saved project.',
      );
    } finally {
      if (isMountedRef.current && openReqSeqRef.current === reqId) {
        setBusy(false);
      }
    }
  }

  const handleStartNewProject = useCallback(() => {
    setPickedClips([]);
    setPromptText('');
    setTitle('My New CutFit Reel');
    setErrorMsg('');
    setStatusMsg('Ready to create a new project — pick a video file.');
  }, []);

  const handleDeleteProject = useCallback(async (projectId: string) => {
    setErrorMsg('');
    try {
      await deleteProject(apiBase, projectId);
      setRecentProjects(curr => curr.filter(p => p.project_id !== projectId));
      setProject(currProj => {
        if (currProj?.project_id === projectId) {
          setBlueprint(null);
          setLocalClipUris({});
          setUploadedClipIds({});
          setClipSyncState(null);
          setJobs([]);
          setScreenTab('create');
          return null;
        }
        return currProj;
      });
      setStatusMsg('Project deleted.');
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Could not delete project.',
      );
    }
  }, [apiBase]);

  const goToTab = useCallback((tab: ScreenTab) => {
    setScreenTab(tab);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
    if (tab === 'create') {
      void refreshRecentProjects();
    }
  }, [refreshRecentProjects]);

  function deriveQualityPreset(): QualityPreset {
    if (resolution === '4k') return fps === 60 ? '4k_60fps' : '4k_30fps';
    if (resolution === '2k') return '2k_60fps';
    if (resolution === '720p') return '720p_30fps';
    return fps === 60 ? '1080p_60fps' : '1080p_30fps';
  }

  const togglePlatform = useCallback((p: TargetPlatform) => {
    setSelectedPlatforms(curr => {
      if (curr.includes(p)) {
        return curr.length > 1 ? curr.filter(item => item !== p) : curr;
      }
      return [...curr, p];
    });
  }, []);

  const handleNextSocial = useCallback(() => {
    setPublishSubTab('render');
    goToTab('export');
  }, [goToTab]);

  const handleToggleAutoSaveGallery = useCallback(() => {
    setAutoSaveGallery(v => !v);
  }, []);

  const handleReplaceClip = useCallback(
    async (clipId: string, newClip: PickedClip) => {
      if (!project || !clipId) return;
      const norm = normalizePickedClipForUpload(newClip, 0);
      setLocalClipUris(prev => ({ ...prev, [clipId]: norm.uri }));
      setUploadedClipIds(prev => ({ ...prev, [clipId]: false }));
      setStatusMsg(`Replacing clip with "${norm.name}"...`);
      try {
        const res = await runWithApiFallback(base =>
          uploadSingleProjectClip(base, project.project_id, clipId, newClip, 0),
        );
        if (!isMountedRef.current) return;
        setUploadedClipIds(prev => ({ ...prev, [clipId]: true }));
        if (res.blueprint) {
          setBlueprint(res.blueprint);
        }
        setStatusMsg(`Replaced clip with "${norm.name}" and synced.`);
      } catch (err) {
        if (!isMountedRef.current) return;
        setErrorMsg(
          `Clip replace sync failed: ${err instanceof Error ? err.message : 'network error'}`,
        );
      }
    },
    [project, apiBase],
  );

  const handleAppendClips = useCallback(
    async (newClips: PickedClip[]) => {
      if (!project || newClips.length === 0) return;
      setStatusMsg(`Adding ${newClips.length} clip(s) to timeline...`);
      for (let idx = 0; idx < newClips.length; idx += 1) {
        const clipItem = newClips[idx];
        const cid = `add_${Date.now()}_${idx}`;
        const norm = normalizePickedClipForUpload(clipItem, idx);
        setLocalClipUris(prev => ({ ...prev, [cid]: norm.uri }));
        try {
          const res = await runWithApiFallback(base =>
            uploadSingleProjectClip(base, project.project_id, cid, clipItem, idx),
          );
          if (!isMountedRef.current) return;
          setUploadedClipIds(prev => ({ ...prev, [cid]: true }));
          if (res.blueprint) {
            setBlueprint(res.blueprint);
          }
          setProject(curr =>
            curr
              ? { ...curr, raw_clips: [...curr.raw_clips, res.clip] }
              : curr,
          );
        } catch (err) {
          if (!isMountedRef.current) return;
          setErrorMsg(
            `Add clip failed: ${err instanceof Error ? err.message : 'network error'}`,
          );
          return;
        }
      }
      if (isMountedRef.current) {
        setStatusMsg(`Added ${newClips.length} clip(s) to timeline.`);
      }
    },
    [project, apiBase],
  );

  async function launchFastProjectWithParallelUpload(params: {
    clips: PickedClip[];
    projectTitle: string;
    projectCategory: ContentCategory;
    blueprintTransform?: (bp: CompositionBlueprint) => CompositionBlueprint;
  }) {
    const orderedClips = sortPickedClipsBySelectionOrder(params.clips);
    let resolvedBase = apiBase;
    const baseData = await runWithApiFallback(
      async base => {
        resolvedBase = base;
        try {
          return await initFastProject(base, {
            clips: orderedClips,
            title: params.projectTitle,
            category: params.projectCategory,
            quality_preset: deriveQualityPreset(),
            target_platforms: selectedPlatforms,
            auto_hook: autoHookPref,
            auto_captions: autoCaptionsPref,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : '';
          if (/^API 404:/i.test(msg)) {
            return await uploadRawClipsProject(base, {
              clips: orderedClips,
              title: params.projectTitle,
              category: params.projectCategory,
              quality_preset: deriveQualityPreset(),
              target_platforms: selectedPlatforms,
              auto_hook: autoHookPref,
              auto_captions: autoCaptionsPref,
              onProgress: p => {
                if (isMountedRef.current) setCreationProgress(p);
              },
            });
          }
          throw err;
        }
      },
      { preflightProbe: true },
    );
    if (resolvedBase && resolvedBase !== apiBase && isMountedRef.current) {
      setApiBase(resolvedBase);
    }

    const resolvedBp = params.blueprintTransform
      ? params.blueprintTransform(baseData.blueprint)
      : baseData.blueprint;
    const clipIds = baseData.project.raw_clips.map(c => c.clip_id);
    const localUriMap: Record<string, string> = {};
    orderedClips.forEach((clip, idx) => {
      const cid = clipIds[idx] ?? `clip_${String(idx + 1).padStart(3, '0')}`;
      const norm = normalizePickedClipForUpload(clip, idx);
      localUriMap[cid] = norm.uri;
    });

    const alreadyUploaded = baseData.project.raw_clips.every(c => {
      const legacyClip = c as { duration_sec: number };
      return baseData.project.status !== 'uploading' && legacyClip.duration_sec > 0;
    });

    setLocalClipUris(localUriMap);
    setProject(baseData.project);
    setBlueprint(resolvedBp);
    setJobs([]);

    if (params.blueprintTransform) {
      void updateBlueprint(resolvedBase, baseData.project.project_id, resolvedBp).catch(() => {});
    }

    if (alreadyUploaded) {
      const doneMap: Record<string, boolean> = {};
      clipIds.forEach(id => {
        doneMap[id] = true;
      });
      setUploadedClipIds(doneMap);
      setClipSyncState(null);
      activeUploadPromiseRef.current = null;
      void refreshRecentProjects();
      goToTab('editor');
      return;
    }

    setUploadedClipIds({});
    setClipSyncState({
      active: true,
      percent: 4,
      uploadedCount: 0,
      totalCount: orderedClips.length,
    });
    goToTab('editor');

    const uploadPromise = uploadProjectClipsInParallel(
      resolvedBase,
      baseData.project.project_id,
      orderedClips,
      clipIds,
      {
        concurrency: 4,
        onProgress: info => {
          if (!isMountedRef.current) return;
          setClipSyncState({
            active: true,
            percent: info.percent,
            uploadedCount: info.uploadedCount,
            totalCount: info.totalCount,
          });
        },
        onClipUploaded: (cid, res) => {
          if (!isMountedRef.current) return;
          if (activeProjectIdRef.current !== baseData.project.project_id) return;
          setUploadedClipIds(prev => ({ ...prev, [cid]: true }));
          if (res.blueprint) {
            setBlueprint(prev => {
              if (!prev || prev.project_id !== res.blueprint?.project_id) return prev;
              const serverSegMap = new Map(
                res.blueprint.timeline_segments.map(s => [s.segment_id, s]),
              );
              let cursor = 0;
              const mergedSegs = prev.timeline_segments.map(seg => {
                const srv = serverSegMap.get(seg.segment_id);
                const nextEnd =
                  srv && seg.clip_id === cid
                    ? params.blueprintTransform
                      ? Math.min(seg.source_end_sec, srv.source_end_sec)
                      : seg.source_start_sec === 0
                        ? srv.source_end_sec
                        : seg.source_end_sec
                    : seg.source_end_sec;
                const dur = Math.max(
                  0.1,
                  (nextEnd - seg.source_start_sec) / Math.max(seg.speed || 1, 0.25),
                );
                const updatedSeg = {
                  ...seg,
                  source_end_sec: nextEnd,
                  timeline_start_sec: Number(cursor.toFixed(3)),
                  timeline_end_sec: Number((cursor + dur).toFixed(3)),
                };
                if (!seg.excluded_by_user) cursor += dur;
                return updatedSeg;
              });
              return {
                ...prev,
                timeline_segments: mergedSegs,
                analysis_metadata: {
                  ...prev.analysis_metadata,
                  edited_duration_sec: Number(cursor.toFixed(3)),
                },
              };
            });
          }
        },
      },
    )
      .then(() => {
        if (!isMountedRef.current) return;
        setClipSyncState(null);
        setStatusMsg(`Synced ${orderedClips.length} clip(s) — ready to export.`);
        void refreshRecentProjects();
      })
      .catch(err => {
        if (!isMountedRef.current) return;
        setClipSyncState(null);
        const detail = err instanceof Error ? err.message : 'sync error';
        setErrorMsg(`Background clip sync issue: ${detail}`);
      })
      .finally(() => {
        if (activeUploadPromiseRef.current === uploadPromise) {
          activeUploadPromiseRef.current = null;
        }
      });

    activeUploadPromiseRef.current = uploadPromise;
  }

  function buildOfflineProjectSession(
    clips: PickedClip[],
    projectTitle: string,
    projectCategory: ContentCategory,
  ): {
    offlineProject: CutClipProject;
    offlineBlueprint: CompositionBlueprint;
    localUriMap: Record<string, string>;
  } {
    const ordered = sortPickedClipsBySelectionOrder(clips);
    const projectId = `local_${Date.now().toString(36)}`;
    const nowIso = new Date().toISOString();
    const localUriMap: Record<string, string> = {};
    const rawClips = ordered.map((clip, idx) => {
      const cid = `clip_${String(idx + 1).padStart(3, '0')}`;
      const norm = normalizePickedClipForUpload(clip, idx);
      localUriMap[cid] = norm.uri;
      const dur = Math.max(1, Number((clip.duration ?? 5).toFixed(2)));
      return {
        clip_id: cid,
        filename: norm.name,
        duration_sec: dur,
        width: 1080,
        height: 1920,
        fps: 30,
      };
    });

    let cursor = 0;
    const timelineSegments = rawClips.map((rc, idx) => {
      const start = Number(cursor.toFixed(3));
      const end = Number((cursor + rc.duration_sec).toFixed(3));
      cursor = end;
      return {
        segment_id: `seg_${String(idx + 1).padStart(3, '0')}`,
        clip_id: rc.clip_id,
        source_start_sec: 0,
        source_end_sec: rc.duration_sec,
        timeline_start_sec: start,
        timeline_end_sec: end,
        speed: 1,
        is_hook: false,
        crop_focal_point: { x: 0.5, y: 0.5 },
        zoom_keyframes: [],
        transition_in: 'cut',
        transition_duration_sec: 0,
        sfx_cue: null,
        excluded_by_user: false,
      };
    });

    const totalDur = Number(Math.max(1, cursor).toFixed(2));
    const offlineProject: CutClipProject = {
      project_id: projectId,
      title: projectTitle || 'New CutFit Edit',
      category: projectCategory,
      status: 'local_offline',
      quality_preset: deriveQualityPreset(),
      target_platforms: selectedPlatforms,
      raw_clips: rawClips,
      total_duration_sec: totalDur,
      created_at: nowIso,
      updated_at: nowIso,
    };

    const offlineBlueprint: CompositionBlueprint = {
      blueprint_id: `bp_${projectId}`,
      project_id: projectId,
      version: 1,
      analysis_metadata: {
        source_duration_sec: totalDur,
        edited_duration_sec: totalDur,
      },
      profile: {
        category: projectCategory,
        pacing_style: 'dynamic',
        loop_enabled: false,
        color_lut: 'cutclip_crystal_rec709.cube',
        ai_sharpen: false,
      },
      canvas: {
        aspect_ratio: '9:16',
        width: 1080,
        height: 1920,
        fps: 30,
        safe_zone: {
          top_pct: 10,
          bottom_pct: 20,
          right_pct: 12,
        },
      },
      timeline_segments: timelineSegments,
      captions: {
        enabled: autoCaptionsPref,
        template_id: 'hormozi_pop',
        font_family: 'Montserrat-ExtraBold',
        position_y_pct: 72,
        words: [],
      },
      audio_mix: {
        vocal_chain: {
          denoise_model: 'rnnoise',
          eq_preset: 'voice_presence',
          target_lufs: -14,
          volume: 1,
        },
        bg_music: {
          genre: 'none',
          base_volume: 0.28,
          ducked_volume: 0.1,
          duck_enabled: true,
        },
      },
      stickers: [],
      overlays: [],
      pip_overlays: [],
      sfx_events: [],
      platform_packages: {},
    };

    return { offlineProject, offlineBlueprint, localUriMap };
  }

  async function handleUploadRawClips(clipsOverride?: PickedClip[]) {
    const targetClips = clipsOverride ?? pickedClips;
    if (targetClips.length === 0) return;
    setPickedClips(targetClips);
    const firstNorm = normalizePickedClipForUpload(targetClips[0], 0);
    const autoTitle = firstNorm.cleanTitle || title || 'New CutFit Edit';
    setTitle(autoTitle);
    setBusy(true);
    setCreationProgress({
      percent: 12,
      stage: `Opening ${targetClips.length} clip${targetClips.length > 1 ? 's' : ''}...`,
      detail: 'Preparing instant studio',
    });
    setErrorMsg('');
    setStatusMsg('');
    try {
      await launchFastProjectWithParallelUpload({
        clips: targetClips,
        projectTitle: autoTitle,
        projectCategory: category,
      });
    } catch (err) {
      const detail = err instanceof Error ? err.message : 'network error';
      const isOfflineBackendErr =
        /ECONNREFUSED|API 50[234]|network|timed out|timeout|abort|fetch|reachable/i.test(detail);
      if (isOfflineBackendErr) {
        const { offlineProject, offlineBlueprint, localUriMap } = buildOfflineProjectSession(
          targetClips,
          autoTitle,
          category,
        );
        setLocalClipUris(localUriMap);
        setProject(offlineProject);
        setBlueprint(offlineBlueprint);
        setJobs([]);
        setUploadedClipIds({});
        setClipSyncState(null);
        setStatusMsg('Opened in local studio (backend offline — start server on port 8000 to export).');
        goToTab('editor');
      } else {
        const tried = getCandidateApiBases(apiBase).slice(0, 2).join(', ');
        setErrorMsg(
          `Upload failed (${tried}). Check backend on port 8000 / adb reverse or Settings URL (${detail}).`,
        );
      }
    } finally {
      setBusy(false);
      setCreationProgress(null);
    }
  }

  async function handleGenerateFromPrompt(templateOverride?: {
    template_id?: string;
    prompt: string;
    title: string;
    category: ContentCategory;
    duration_sec: number;
    aspect_ratio: AspectRatioOption;
  }) {
    const effPrompt = (templateOverride?.prompt ?? promptText).trim();
    if (effPrompt.length < 3) return;
    const effTitle = templateOverride?.title ?? title;
    const effCat = templateOverride?.category ?? category;
    const effDur = templateOverride?.duration_sec ?? promptDuration;
    const effAspect = templateOverride?.aspect_ratio ?? promptAspect;
    const effTplId = templateOverride?.template_id ?? selectedTemplateId ?? undefined;

    if (templateOverride) {
      setTitle(effTitle);
      setCategory(effCat);
      setPromptText(effPrompt);
      setPromptDuration(effDur);
      setPromptAspect(effAspect);
      if (effTplId) setSelectedTemplateId(effTplId);
    }

    setBusy(true);
    setCreationProgress({
      percent: 10,
      stage: 'Scripting AI story...',
      detail: 'Connecting to AI Director',
    });
    setErrorMsg('');
    setStatusMsg('');
    try {
      const data = await runWithApiFallback(base =>
        createPromptProject(base, {
          prompt: effPrompt,
          title: effTitle || undefined,
          template_id: effTplId,
          category: effCat,
          duration_sec: effDur,
          aspect_ratio: effAspect,
          quality_preset: deriveQualityPreset(),
          target_platforms: selectedPlatforms,
          auto_hook: false,
          auto_captions: false,
          onProgress: p => {
            if (isMountedRef.current) setCreationProgress(p);
          },
        }),
      );
      setProject(data.project);
      setBlueprint(data.blueprint);
      setAspectRatio(effAspect);
      setJobs([]);
      void refreshRecentProjects();
      setStatusMsg(
        effTplId
          ? `Generated AI Video from "${effTitle}" template — ready to edit.`
          : 'AI Prompt Video generated — preview & refine in Editor.',
      );
      goToTab('editor');
    } catch (err) {
      setErrorMsg(
        `Prompt generation failed (${apiBase}): ${
          err instanceof Error ? err.message : 'network error'
        }`,
      );
    } finally {
      setBusy(false);
      setCreationProgress(null);
    }
  }

  async function handleRunSampleDemo() {
    setBusy(true);
    setCreationProgress({
      percent: 12,
      stage: 'Preparing sample clip...',
      detail: 'Connecting to studio backend',
    });
    setErrorMsg('');
    setStatusMsg('');
    try {
      const data = await runWithApiFallback(base =>
        createDemoProject(base, {
          title: title || 'CutClip Sample Edit',
          category,
          quality_preset: deriveQualityPreset(),
          target_platforms: selectedPlatforms,
          auto_hook: autoHookPref,
          auto_captions: autoCaptionsPref,
          onProgress: p => {
            if (isMountedRef.current) setCreationProgress(p);
          },
        }),
      );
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
      setCreationProgress(null);
    }
  }

  async function handleCreateFromReadyTemplate(
    tpl: ReadyVideoTemplate,
    clips?: PickedClip[],
  ) {
    setBusy(true);
    setCreationProgress({
      percent: 5,
      stage: clips && clips.length > 0 ? 'Uploading template clips...' : 'Building template story...',
      detail: tpl.title,
    });
    setErrorMsg('');
    setStatusMsg('');
    setTitle(tpl.title);
    setCategory(tpl.contentCategory);
    setAspectRatio(tpl.aspect);
    setSelectedTemplateId(tpl.id);
    try {
      if (clips && clips.length > 0) {
        await launchFastProjectWithParallelUpload({
          clips,
          projectTitle: tpl.title,
          projectCategory: tpl.contentCategory,
          blueprintTransform: bp => applyReadyTemplateToBlueprint(bp, tpl),
        });
        return;
      }

      const data = await runWithApiFallback(base =>
        createPromptProject(base, {
          prompt: tpl.prompt,
          title: tpl.title,
          category: tpl.contentCategory,
          duration_sec: tpl.durationSec,
          aspect_ratio: tpl.aspect,
          quality_preset: deriveQualityPreset(),
          target_platforms: selectedPlatforms,
          auto_hook: false,
          auto_captions: false,
          onProgress: p => {
            if (isMountedRef.current) setCreationProgress(p);
          },
        }),
      );

      const styledBp = applyReadyTemplateToBlueprint(data.blueprint, tpl);
      let finalBp = styledBp;
      try {
        const saved = await runWithApiFallback(base =>
          updateBlueprint(base, data.project.project_id, styledBp),
        );
        if (saved?.blueprint) finalBp = saved.blueprint;
      } catch {
        // Retain styledBp in-memory if persistence call fails
      }

      setLocalClipUris({});
      setUploadedClipIds({});
      setProject(data.project);
      setBlueprint(finalBp);
      setJobs([]);
      void refreshRecentProjects();
      setStatusMsg(`Created "${tpl.title}" video from template — ready to edit!`);
      goToTab('editor');
    } catch (err) {
      setErrorMsg(
        `Ready template failed (${apiBase}): ${
          err instanceof Error ? err.message : 'network error'
        }`,
      );
    } finally {
      setBusy(false);
      setCreationProgress(null);
    }
  }

  async function handleBlueprintChange(updated: CompositionBlueprint) {
    setBlueprint(updated);
    const bpAspect = updated.canvas?.aspect_ratio;
    if (bpAspect) {
      setAspectRatio(bpAspect as AspectRatioOption);
    }
    if (!project) return;
    const seq = ++blueprintSaveSeqRef.current;
    const gProcess = (globalThis as { process?: { env?: Record<string, string> } }).process;
    if (gProcess?.env?.JEST_WORKER_ID) {
      try {
        const res = await updateBlueprint(apiBase, project.project_id, updated);
        if (blueprintSaveSeqRef.current === seq && isMountedRef.current) {
          setBlueprint(res.blueprint);
        }
      } catch {
        // Keep responsive local state
      }
      return;
    }

    if (blueprintSaveTimerRef.current) {
      clearTimeout(blueprintSaveTimerRef.current);
    }
    const targetProjectId = project.project_id;
    const targetApiBase = apiBase;
    blueprintSaveTimerRef.current = setTimeout(() => {
      blueprintSaveTimerRef.current = null;
      void updateBlueprint(targetApiBase, targetProjectId, updated)
        .then(res => {
          if (blueprintSaveSeqRef.current === seq && isMountedRef.current) {
            const nextEditedDur = res.blueprint.analysis_metadata?.edited_duration_sec;
            if (typeof nextEditedDur === 'number' && nextEditedDur > 0) {
              setRecentProjects(curr =>
                curr.map(p =>
                  p.project_id === targetProjectId
                    ? { ...p, total_duration_sec: nextEditedDur }
                    : p,
                ),
              );
            }
            setBlueprint(prev =>
              prev && prev.blueprint_id === res.blueprint.blueprint_id
                ? {
                    ...prev,
                    version: res.blueprint.version,
                    analysis_metadata: res.blueprint.analysis_metadata,
                  }
                : res.blueprint,
            );
          }
        })
        .catch(() => {
          // Keep responsive local state
        });
    }, 280);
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
    if (!isMountedRef.current || activeProjectIdRef.current !== projectId) return;
    try {
      const res = await listJobs(apiBase, projectId);
      if (!isMountedRef.current || activeProjectIdRef.current !== projectId) return;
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
      if (!isMountedRef.current) return;
      if (stillRunning) {
        if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
        pollTimerRef.current = setTimeout(() => void pollRenderJobs(projectId), 1500);
      } else {
        setRendering(false);
      }
    } catch {
      if (isMountedRef.current) setRendering(false);
    }
  }

  async function handleRenderExports() {
    if (!project) return;
    setRendering(true);
    setErrorMsg('');
    try {
      if (activeUploadPromiseRef.current) {
        setStatusMsg('Finishing clip sync before export...');
        await activeUploadPromiseRef.current;
      }
      const safeExport = clampExportSettingsForPlan(planId, {
        resolution,
        fps,
        codec,
        bitrateTier,
        aspectRatio,
      });
      const res = await triggerRender(apiBase, project.project_id, {
        platforms: selectedPlatforms,
        quality_preset: deriveQualityPreset(),
        resolution_tier: safeExport.resolution,
        fps: safeExport.fps,
        codec: safeExport.codec,
        bitrate_tier: safeExport.bitrateTier,
        aspect_ratio: safeExport.aspectRatio,
        plan_id: planId,
        enforce_plan: true,
      });
      setJobs(res.jobs);
      setStatusMsg(
        `Rendering ${safeExport.resolution.toUpperCase()} @ ${safeExport.fps}fps (${safeExport.codec.toUpperCase()})...`,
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

  const activePlan = getPlanDefinition(planId);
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
          planId={planId}
          onChangePlanId={handleSelectPlan}
          onRequestUpgrade={openUpgradeFor}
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
        <PlanUpgradeModal
          visible={upgradeModal.visible}
          theme={theme}
          currentPlan={planId}
          lockedFeatureKey={upgradeModal.featureKey}
          lockedFeatureLabel={upgradeModal.label}
          onSelectPlan={handleSelectPlan}
          onClose={() => setUpgradeModal({ visible: false })}
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <GradientCanvas themeId={themeId} />

      {/* Top Studio Header with Contextual Navigation & Settings (hidden in dedicated Text screen) */}
      {!(effectiveTab === 'editor' && textScreenActive) && (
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
            <View style={styles.brandTitleLine}>
              <Text numberOfLines={1} accessibilityRole="header" style={styles.brand}>
                {effectiveTab === 'export' ? 'EXPORT STUDIO' : 'CUTFIT'}
              </Text>
            </View>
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
          ) : null}

          {effectiveTab === 'editor' && (
            <Pressable
              testID="editor-next-export-btn"
              onPress={handleNextSocial}
              style={styles.headerExportPill}
            >
              <Text style={styles.headerExportText}>Export →</Text>
            </Pressable>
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
      )}

      <KeyboardAvoidingView
        style={styles.flexOne}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {blueprint ? (
          <View
            testID="editor-fixed-workspace"
            style={[
              styles.editorWorkspaceHost,
              effectiveTab !== 'editor' && styles.hiddenTabHost,
            ]}
          >
            {clipSyncState?.active ? (
              <View testID="clip-sync-pill" style={styles.clipSyncBanner}>
                <Text numberOfLines={1} style={styles.clipSyncText}>
                  Syncing clips to server ({clipSyncState.uploadedCount}/{clipSyncState.totalCount}) · {clipSyncState.percent}%
                </Text>
              </View>
            ) : null}
            {errorMsg ? (
              <Pressable onPress={() => setErrorMsg('')} style={styles.floatingErrBanner}>
                <Text numberOfLines={1} style={styles.statusErrText}>
                  {errorMsg}
                </Text>
              </Pressable>
            ) : null}
            <StudioErrorBoundary
              title="Editor paused to prevent a crash"
              onReset={() => goToTab('create')}
            >
              <TimelineEditorView
                theme={theme}
                appMode={appMode}
                planId={planId}
                onRequestUpgrade={openUpgradeFor}
                apiBase={apiBase}
                projectId={project?.project_id ?? blueprint.project_id}
                firstClipId={project?.raw_clips?.[0]?.clip_id ?? blueprint.timeline_segments[0]?.clip_id ?? ''}
                blueprint={blueprint}
                proxyVideoUrl={proxyUrl}
                localClipUris={localClipUris}
                uploadedClipIds={uploadedClipIds}
                initialShowSafeZone={defaultSafeGuides}
                isScreenActive={effectiveTab === 'editor'}
                onUpdateBlueprint={handleBlueprintChange}
                onReplaceClip={handleReplaceClip}
                onAppendClips={handleAppendClips}
                onTextScreenActiveChange={setTextScreenActive}
                onNextSocial={handleNextSocial}
              />
            </StudioErrorBoundary>
          </View>
        ) : null}
        {effectiveTab !== 'editor' || !blueprint ? (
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
            {errorMsg && effectiveTab !== 'create' ? (
              <View accessibilityLiveRegion="polite" style={styles.statusErrBox}>
                <Text style={styles.statusErrText}>{errorMsg}</Text>
              </View>
            ) : null}

            {effectiveTab === 'create' && (
              <CreateHubView
                theme={theme}
                appMode={appMode}
                planId={planId}
                onRequestUpgrade={openUpgradeFor}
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
                selectedTemplateId={selectedTemplateId}
                onChangeSelectedTemplateId={setSelectedTemplateId}
                recentProjects={recentProjects}
                loadingProjects={loadingProjects}
                onOpenProject={handleOpenProject}
                onDeleteProject={handleDeleteProject}
                onRefreshProjects={refreshRecentProjects}
                onStartNewProject={handleStartNewProject}
                busy={busy}
                creationProgress={creationProgress}
                inlineError={errorMsg}
                onUploadAndEdit={handleUploadRawClips}
                onGenerateFromPrompt={handleGenerateFromPrompt}
                onRunSampleDemo={handleRunSampleDemo}
                onCreateFromReadyTemplate={handleCreateFromReadyTemplate}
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
                    planId={planId}
                    onRequestUpgrade={openUpgradeFor}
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
                    onToggleAutoSaveGallery={handleToggleAutoSaveGallery}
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
        ) : null}
      </KeyboardAvoidingView>
      <PlanUpgradeModal
        visible={upgradeModal.visible}
        theme={theme}
        currentPlan={planId}
        lockedFeatureKey={upgradeModal.featureKey}
        lockedFeatureLabel={upgradeModal.label}
        onSelectPlan={handleSelectPlan}
        onClose={() => setUpgradeModal({ visible: false })}
      />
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
    headerExportPill: {
      paddingHorizontal: 10,
      height: 30,
      borderRadius: RADII.pill,
      backgroundColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerExportText: { color: t.onPrimary, fontSize: 11, fontWeight: '900' },
    headerLogo: { width: 34, height: 34, borderRadius: 10 },
    brandTitleLine: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    planHeaderPill: {
      paddingHorizontal: 6,
      paddingVertical: 1.5,
      borderRadius: RADII.pill,
      borderWidth: 1,
    },
    planHeaderPillText: { fontSize: 8.5, fontWeight: '900', letterSpacing: 0.5 },
    brand: { color: t.textPrimary, fontSize: 17, fontWeight: '900', letterSpacing: 1.2 },
    clipSyncBanner: {
      marginHorizontal: SPACING.md,
      marginTop: 6,
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: RADII.pill,
      backgroundColor: t.primarySoft,
      borderWidth: 1,
      borderColor: t.primary,
      alignSelf: 'center',
    },
    clipSyncText: {
      color: t.primary,
      fontSize: 11,
      fontWeight: '800',
    },
    brandSub: { color: t.textMuted, fontSize: 10, fontWeight: '700', letterSpacing: 0.2 },
    topRight: { flexDirection: 'row', alignItems: 'center', gap: 7 },
    modeTrack: {
      flexDirection: 'row',
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.pill,
      borderWidth: 1,
      borderColor: t.border,
      padding: 3.5,
      gap: 2,
    },
    modePill: {
      paddingHorizontal: 10.5,
      paddingVertical: 5,
      borderRadius: RADII.pill,
    },
    modePillActive: {
      backgroundColor: t.primary,
      shadowColor: t.primary,
      shadowOffset: { width: 0, height: 1 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
      elevation: 2,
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
    hiddenTabHost: {
      display: 'none',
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
      borderRadius: RADII.xl,
      padding: SPACING.xl,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      gap: 12,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.22,
      shadowRadius: 10,
      elevation: 3,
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
      borderRadius: 14,
      paddingHorizontal: 22,
      justifyContent: 'center',
      shadowColor: t.primary,
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: 0.28,
      shadowRadius: 8,
      elevation: 3,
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
      paddingTop: 7,
      paddingBottom: 5,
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
      paddingHorizontal: 18,
      paddingVertical: 5,
      borderRadius: RADII.pill,
      overflow: 'hidden',
    },
    navIndicatorActive: { backgroundColor: t.primarySoft },
    bottomIcon: { fontSize: 17 },
    bottomLabel: { color: t.textMuted, fontSize: 11, fontWeight: '700' },
    bottomLabelActive: { color: t.primary, fontWeight: '900' },
    pressed: { opacity: 0.78 },
  });
