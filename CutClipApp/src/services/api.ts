import { NativeModules, Platform, TurboModuleRegistry } from 'react-native';
import type {
  AspectRatioOption,
  BitrateTier,
  CompositionBlueprint,
  ContentCategory,
  CutClipProject,
  ExportFps,
  PickedClip,
  PlanTierId,
  ProjectCreationProgress,
  QualityPreset,
  RenderJob,
  ResolutionTier,
  TargetPlatform,
  VideoCodec,
} from '../types/cutclip';

export function getDefaultApiBase(): string {
  return Platform.OS === 'android'
    ? 'http://10.0.2.2:8000'
    : 'http://127.0.0.1:8000';
}

export function getMetroOrigin(): string | null {
  try {
    const sc =
      NativeModules?.SourceCode ??
      (typeof TurboModuleRegistry?.get === 'function'
        ? (TurboModuleRegistry.get('SourceCode') as {
            scriptURL?: string;
            getConstants?: () => { scriptURL?: string };
          } | null)
        : null);
    const scriptUrl: string | undefined =
      sc?.getConstants?.()?.scriptURL ?? sc?.scriptURL;
    if (scriptUrl) {
      const m = /^(https?:\/\/[^/:]+(?::\d+)?)/i.exec(scriptUrl);
      if (m && m[1]) {
        return m[1].replace(/\/+$/, '');
      }
    }
  } catch {
    // Ignore when SourceCode is unavailable
  }
  return null;
}

export function getCandidateApiBases(preferred?: string): string[] {
  const seen = new Set<string>();
  const add = (url?: string | null) => {
    if (url && /^https?:\/\//i.test(url)) {
      seen.add(url.replace(/\/+$/, ''));
    }
  };
  add(preferred);
  const metroOrigin = getMetroOrigin();
  if (metroOrigin) {
    const hostMatch = /^https?:\/\/([^/:]+)/i.exec(metroOrigin);
    if (hostMatch && hostMatch[1]) {
      add(`http://${hostMatch[1]}:8000`);
    }
  }
  add('http://127.0.0.1:8000');
  add('http://10.0.2.2:8000');
  add('http://localhost:8000');
  if (metroOrigin) {
    add(`${metroOrigin}/__cutfit_api`);
  } else {
    const gProcess = (globalThis as { process?: { env?: Record<string, string> } }).process;
    if (Platform.OS === 'android' && !gProcess?.env?.JEST_WORKER_ID) {
      add('http://localhost:8081/__cutfit_api');
      add('http://127.0.0.1:8081/__cutfit_api');
    }
  }
  return Array.from(seen);
}

const VIDEO_EXT_TO_MIME: Record<string, string> = {
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.mov': 'video/quicktime',
  '.webm': 'video/webm',
  '.mkv': 'video/x-matroska',
  '.3gp': 'video/3gpp',
  '.avi': 'video/x-msvideo',
};

const MIME_TO_VIDEO_EXT: Record<string, string> = {
  'video/mp4': '.mp4',
  'video/quicktime': '.mov',
  'video/webm': '.webm',
  'video/x-matroska': '.mkv',
  'video/3gpp': '.3gp',
  'video/x-msvideo': '.avi',
};

export function normalizePickedClipForUpload(
  clip: PickedClip,
  index = 0,
): { uri: string; name: string; type: string; cleanTitle: string } {
  const rawUri = String(clip.uri || '').trim();
  const uri = rawUri.startsWith('/') ? `file://${rawUri}` : rawUri;
  const rawType = String(clip.type || '').trim().toLowerCase();
  const baseFileName =
    String(clip.fileName || '')
      .split(/[\\/]/)
      .pop()
      ?.trim() || '';

  const extFromNameMatch = /(\.[a-z0-9]{2,5})$/i.exec(baseFileName);
  const extFromUriMatch = /(\.[a-z0-9]{2,5})(?:[?#].*)?$/i.exec(uri);
  const rawExt = (extFromNameMatch?.[1] || extFromUriMatch?.[1] || '').toLowerCase();
  const validExt =
    rawExt && rawExt in VIDEO_EXT_TO_MIME
      ? rawExt
      : MIME_TO_VIDEO_EXT[rawType] || '.mp4';

  const usableName =
    baseFileName && !/^(null|undefined)$/i.test(baseFileName)
      ? baseFileName
      : `clip_${index + 1}${validExt}`;
  const cleanFileName = usableName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const finalName = extFromNameMatch
    ? /\.null$/i.test(cleanFileName)
      ? cleanFileName.replace(/\.null$/i, validExt)
      : cleanFileName
    : `${cleanFileName}${validExt}`;

  const safeType =
    rawType.startsWith('video/') && rawType !== 'video/*'
      ? rawType
      : VIDEO_EXT_TO_MIME[validExt] || 'video/mp4';

  const stem = finalName.replace(/\.[^.]+$/, '');
  const looksAutoTemp =
    !stem ||
    /^(rn_image_picker_lib_temp_|clip_\d+|video$|temp$|\d+$)/i.test(stem);
  const cleanTitle = looksAutoTemp
    ? 'My New CutFit Reel'
    : stem.replace(/[_-]+/g, ' ').trim();

  return { uri, name: finalName, type: safeType, cleanTitle };
}

function firstFulfilled<T>(promises: Array<Promise<T>>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    if (promises.length === 0) {
      reject(new Error('No candidates'));
      return;
    }
    let settled = false;
    let remaining = promises.length;
    for (const p of promises) {
      p.then(
        val => {
          if (!settled) {
            settled = true;
            resolve(val);
          }
        },
        () => {
          remaining -= 1;
          if (remaining === 0 && !settled) {
            reject(new Error('All probes failed'));
          }
        },
      );
    }
  });
}

async function fetchWithTimeout(url: string, timeoutMs: number): Promise<Response> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      fetch(url),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

async function probeFirstOk(bases: string[], timeoutMs: number): Promise<string | null> {
  if (bases.length === 0) return null;
  try {
    return await firstFulfilled(
      bases.map(async base => {
        const res = await fetchWithTimeout(`${base}/api/projects`, timeoutMs);
        if (res && res.ok) {
          return base;
        }
        throw new Error(`HTTP ${res?.status ?? 'error'}`);
      }),
    );
  } catch {
    return null;
  }
}

let lastVerifiedBase: string | null = null;
let lastVerifiedAtMs = 0;
const API_BASE_CACHE_TTL_MS = 30000;

export function isApiBaseRecentlyVerified(base?: string): boolean {
  if (!base || isJestEnv()) return false;
  return (
    lastVerifiedBase === base.replace(/\/+$/, '') &&
    Date.now() - lastVerifiedAtMs < API_BASE_CACHE_TTL_MS
  );
}

export function invalidateApiBaseCache(): void {
  lastVerifiedBase = null;
  lastVerifiedAtMs = 0;
}

export async function probeReachableApiBase(preferred?: string): Promise<string | null> {
  if (typeof fetch !== 'function') return null;
  if (preferred && isApiBaseRecentlyVerified(preferred)) {
    return preferred.replace(/\/+$/, '');
  }
  const allCandidates = getCandidateApiBases(preferred);
  const directCandidates = allCandidates.filter(c => !c.endsWith('/__cutfit_api'));
  const proxyCandidates = allCandidates.filter(c => c.endsWith('/__cutfit_api'));

  const directHit = await probeFirstOk(directCandidates, 1000);
  if (directHit) {
    if (!isJestEnv()) {
      lastVerifiedBase = directHit;
      lastVerifiedAtMs = Date.now();
    }
    return directHit;
  }

  const metroOrigin = getMetroOrigin();
  const stage2Candidates = new Set<string>(proxyCandidates);
  if (metroOrigin) {
    try {
      const hostRes = await fetchWithTimeout(`${metroOrigin}/__cutfit_host`, 800);
      if (hostRes && hostRes.ok) {
        const info = (await hostRes.json()) as { candidates?: string[] };
        for (const u of info?.candidates || []) {
          if (typeof u === 'string' && !directCandidates.includes(u)) {
            stage2Candidates.add(u);
          }
        }
      }
    } catch {
      // Fall back to Metro API proxy over port 8081
    }
  }

  const stage2Hit = await probeFirstOk(Array.from(stage2Candidates), 1500);
  if (stage2Hit && !isJestEnv()) {
    lastVerifiedBase = stage2Hit;
    lastVerifiedAtMs = Date.now();
  }
  return stage2Hit;
}

export function getProxyVideoUrl(
  apiBase: string,
  projectId: string,
  clipId: string,
): string {
  return `${apiBase}/api/projects/${projectId}/media/proxy/${clipId}`;
}

export function getClipFrameUrl(
  apiBase: string,
  projectId: string,
  clipId: string,
  sec: number,
): string {
  return `${apiBase}/api/projects/${projectId}/media/frame/${clipId}?t=${sec.toFixed(2)}`;
}

export function getLibraryAudioUrl(apiBase: string, trackId: string): string {
  return `${apiBase}/api/audio/library/${encodeURIComponent(trackId)}.wav`;
}

export function getSfxAudioUrl(apiBase: string, sfxId: string): string {
  return `${apiBase}/api/audio/sfx/${encodeURIComponent(sfxId)}.wav`;
}

export function resolveAudioMediaUrl(apiBase: string, relOrAbsUrl?: string): string {
  if (!relOrAbsUrl) return '';
  if (
    relOrAbsUrl.startsWith('http://') ||
    relOrAbsUrl.startsWith('https://') ||
    relOrAbsUrl.startsWith('file://') ||
    relOrAbsUrl.startsWith('content://')
  ) {
    return relOrAbsUrl;
  }
  if (!apiBase) return '';
  return `${apiBase}${relOrAbsUrl.startsWith('/') ? '' : '/'}${relOrAbsUrl}`;
}

export async function uploadProjectAudio(
  apiBase: string,
  projectId: string,
  params: { uri: string; name: string; kind?: 'music' | 'voiceover' | 'sfx' },
): Promise<{
  asset_id: string;
  filename: string;
  stored_name: string;
  audio_url: string;
  duration_sec: number;
}> {
  const form = new FormData();
  const ext = params.name.split('.').pop()?.toLowerCase() ?? 'm4a';
  const mime =
    ext === 'wav' ? 'audio/wav' : ext === 'mp3' ? 'audio/mpeg' : 'audio/mp4';
  form.append('file', {
    uri: params.uri,
    name: params.name,
    type: mime,
  } as unknown as Blob);
  form.append('kind', params.kind ?? 'music');

  const res = await fetch(`${apiBase}/api/projects/${projectId}/audio`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

function formatMb(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isJestEnv(): boolean {
  const proc = (globalThis as { process?: { env?: Record<string, string | undefined> } }).process;
  return Boolean(proc?.env?.JEST_WORKER_ID);
}

interface PhasedMilestone {
  percent: number;
  stage: string;
  detail?: string;
}

function startPhasedProgressDriver(
  onProgress: ((p: ProjectCreationProgress) => void) | undefined,
  milestones: PhasedMilestone[],
  intervalMs = 900,
): () => void {
  if (!onProgress || milestones.length === 0) return () => {};
  let idx = 0;
  onProgress(milestones[0]);
  if (isJestEnv() || milestones.length === 1) {
    return () => {};
  }
  const timer = setInterval(() => {
    idx = Math.min(milestones.length - 1, idx + 1);
    onProgress(milestones[idx]);
    if (idx >= milestones.length - 1) {
      clearInterval(timer);
    }
  }, intervalMs);
  return () => clearInterval(timer);
}

async function postFormDataWithProgress<T>(
  url: string,
  form: FormData,
  clipCount: number,
  onProgress?: (p: ProjectCreationProgress) => void,
): Promise<T> {
  const canUseXhr = !isJestEnv() && typeof XMLHttpRequest !== 'undefined';
  if (!canUseXhr) {
    onProgress?.({
      percent: 25,
      stage: `Uploading ${clipCount} clip${clipCount > 1 ? 's' : ''}...`,
      detail: 'Preparing project & timeline',
    });
    const res = await fetch(url, {
      method: 'POST',
      body: form,
    });
    if (!res.ok) {
      throw new Error(`API ${res.status}: ${await res.text()}`);
    }
    onProgress?.({
      percent: 100,
      stage: 'Project ready',
      detail: 'Opening Studio Editor...',
    });
    return res.json();
  }

  return new Promise<T>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    let stopProcessingTimer: (() => void) | null = null;
    const cleanup = () => {
      stopProcessingTimer?.();
      stopProcessingTimer = null;
    };

    onProgress?.({
      percent: 4,
      stage: `Uploading ${clipCount} clip${clipCount > 1 ? 's' : ''}...`,
      detail: 'Connecting to studio engine',
    });

    xhr.open('POST', url);

    if (xhr.upload) {
      xhr.upload.onprogress = evt => {
        if (!evt.lengthComputable || evt.total <= 0) return;
        const ratio = Math.max(0, Math.min(1, evt.loaded / evt.total));
        // Map real byte upload to 4%..78% so 82%..100% reflects fast server probe + timeline creation
        const pct = Math.max(4, Math.min(78, Math.round(4 + ratio * 74)));
        onProgress?.({
          percent: pct,
          stage: `Uploading ${clipCount} clip${clipCount > 1 ? 's' : ''}...`,
          detail: `${formatMb(evt.loaded)} / ${formatMb(evt.total)}`,
        });
      };

      xhr.upload.onload = () => {
        cleanup();
        stopProcessingTimer = startPhasedProgressDriver(
          onProgress,
          [
            { percent: 82, stage: 'Analyzing audio & metadata...', detail: 'Preparing clip streams' },
            { percent: 90, stage: 'Building smart timeline...', detail: 'Framing & caption sync' },
            { percent: 96, stage: 'Opening Studio Editor...', detail: 'Almost ready' },
          ],
          450,
        );
      };
    }

    xhr.onload = () => {
      cleanup();
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const parsed = JSON.parse(xhr.responseText) as T;
          onProgress?.({
            percent: 100,
            stage: 'Project ready',
            detail: 'Opening Studio Editor...',
          });
          resolve(parsed);
        } catch {
          reject(new Error('Invalid server JSON response'));
        }
      } else {
        reject(new Error(`API ${xhr.status}: ${xhr.responseText || 'Upload failed'}`));
      }
    };

    xhr.onerror = () => {
      cleanup();
      reject(new Error('Network error while uploading clips'));
    };

    xhr.ontimeout = () => {
      cleanup();
      reject(new Error('Upload timed out'));
    };

    xhr.send(form as unknown as Document);
  });
}

export async function uploadRawClipsProject(
  apiBase: string,
  params: {
    clips: PickedClip[];
    title: string;
    category: ContentCategory;
    quality_preset: QualityPreset;
    target_platforms: TargetPlatform[];
    auto_hook?: boolean;
    auto_captions?: boolean;
    onProgress?: (progress: ProjectCreationProgress) => void;
  },
): Promise<{ project: CutClipProject; blueprint: CompositionBlueprint }> {
  const orderedClips = params.clips
    .map((clip, idx) => ({ clip, idx }))
    .sort((a, b) => (a.clip.selectionOrder ?? a.idx) - (b.clip.selectionOrder ?? b.idx))
    .map(item => item.clip);

  const form = new FormData();
  orderedClips.forEach((clip, idx) => {
    const norm = normalizePickedClipForUpload(clip, idx);
    form.append('files', {
      uri: norm.uri,
      name: norm.name,
      type: norm.type,
    } as unknown as Blob);
  });
  form.append(
    'clip_order',
    JSON.stringify(orderedClips.map((c, idx) => c.selectionOrder ?? idx)),
  );
  form.append('title', params.title);
  form.append('category', params.category);
  form.append('quality_preset', params.quality_preset);
  form.append('target_platforms', params.target_platforms.join(','));
  if (typeof params.auto_hook === 'boolean') {
    form.append('auto_hook', String(params.auto_hook));
  }
  if (typeof params.auto_captions === 'boolean') {
    form.append('auto_captions', String(params.auto_captions));
  }

  return postFormDataWithProgress<{ project: CutClipProject; blueprint: CompositionBlueprint }>(
    `${apiBase}/api/projects`,
    form,
    params.clips.length,
    params.onProgress,
  );
}

export async function createPromptProject(
  apiBase: string,
  params: {
    prompt: string;
    title?: string;
    template_id?: string;
    category: ContentCategory;
    duration_sec: number;
    aspect_ratio: AspectRatioOption;
    quality_preset: QualityPreset;
    target_platforms: TargetPlatform[];
    auto_hook?: boolean;
    auto_captions?: boolean;
    onProgress?: (progress: ProjectCreationProgress) => void;
  },
): Promise<{ project: CutClipProject; blueprint: CompositionBlueprint }> {
  const { onProgress, ...payload } = params;
  const stopTimer = startPhasedProgressDriver(
    onProgress,
    [
      { percent: 18, stage: 'Scripting AI story...', detail: 'Generating scene sequence' },
      { percent: 45, stage: 'Rendering animated visuals...', detail: 'Composing 60fps scenes' },
      { percent: 72, stage: 'Syncing captions & music...', detail: 'Applying studio mix' },
      { percent: 92, stage: 'Finalizing studio project...', detail: 'Preparing editor' },
    ],
    950,
  );
  try {
    const res = await fetch(`${apiBase}/api/projects/prompt`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new Error(`API ${res.status}: ${await res.text()}`);
    }
    const data = await res.json();
    onProgress?.({ percent: 100, stage: 'Project ready', detail: 'Opening Studio Editor...' });
    return data;
  } finally {
    stopTimer();
  }
}

export async function createDemoProject(
  apiBase: string,
  params: {
    title: string;
    category: ContentCategory;
    quality_preset: QualityPreset;
    target_platforms: TargetPlatform[];
    auto_hook?: boolean;
    auto_captions?: boolean;
    onProgress?: (progress: ProjectCreationProgress) => void;
  },
): Promise<{ project: CutClipProject; blueprint: CompositionBlueprint }> {
  const { onProgress, ...payload } = params;
  const stopTimer = startPhasedProgressDriver(
    onProgress,
    [
      { percent: 22, stage: 'Preparing sample clip...', detail: 'Generating studio media' },
      { percent: 58, stage: 'Analyzing voice & hook...', detail: 'Detecting cuts & captions' },
      { percent: 88, stage: 'Building sample timeline...', detail: 'Finalizing presets' },
    ],
    750,
  );
  try {
    const res = await fetch(`${apiBase}/api/projects/demo`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      throw new Error(`API ${res.status}: ${await res.text()}`);
    }
    const data = await res.json();
    onProgress?.({ percent: 100, stage: 'Project ready', detail: 'Opening Studio Editor...' });
    return data;
  } finally {
    stopTimer();
  }
}

export async function updateBlueprint(
  apiBase: string,
  projectId: string,
  blueprint: CompositionBlueprint,
): Promise<{ blueprint: CompositionBlueprint }> {
  const res = await fetch(`${apiBase}/api/projects/${projectId}/blueprint`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(blueprint),
  });
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

export async function triggerRender(
  apiBase: string,
  projectId: string,
  params: {
    platforms: TargetPlatform[];
    quality_preset: QualityPreset;
    resolution_tier: ResolutionTier;
    fps: ExportFps;
    codec: VideoCodec;
    bitrate_tier: BitrateTier;
    aspect_ratio: AspectRatioOption;
    plan_id?: PlanTierId;
    enforce_plan?: boolean;
  },
): Promise<{ jobs: RenderJob[] }> {
  const res = await fetch(`${apiBase}/api/projects/${projectId}/render`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

export async function fetchActivePlan(
  apiBase: string,
): Promise<{ active_plan: PlanTierId }> {
  const res = await fetchWithTimeout(`${apiBase}/api/plans`, 3500);
  if (!res.ok) {
    throw new Error(`API ${res.status}`);
  }
  return res.json();
}

export async function updateActivePlan(
  apiBase: string,
  planId: PlanTierId,
): Promise<{ active_plan: PlanTierId }> {
  const res = await fetch(`${apiBase}/api/plan`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ plan_id: planId }),
  });
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

export async function listProjects(
  apiBase: string,
): Promise<{ projects: CutClipProject[] }> {
  const res = await fetchWithTimeout(`${apiBase}/api/projects`, 4000);
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

export async function getProject(
  apiBase: string,
  projectId: string,
): Promise<{
  project: CutClipProject;
  blueprint: CompositionBlueprint | null;
  jobs: RenderJob[];
}> {
  const res = await fetch(`${apiBase}/api/projects/${projectId}`);
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

export async function deleteProject(
  apiBase: string,
  projectId: string,
): Promise<{ deleted: boolean; project_id: string }> {
  const res = await fetch(`${apiBase}/api/projects/${projectId}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

export async function listJobs(
  apiBase: string,
  projectId: string,
): Promise<{ jobs: RenderJob[] }> {
  const res = await fetch(`${apiBase}/api/projects/${projectId}/jobs`);
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${await res.text()}`);
  }
  return res.json();
}
