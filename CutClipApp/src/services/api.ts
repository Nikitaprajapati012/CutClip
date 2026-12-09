import { Platform } from 'react-native';
import type {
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

export function getDefaultApiBase(): string {
  return Platform.OS === 'android'
    ? 'http://10.0.2.2:8000'
    : 'http://127.0.0.1:8000';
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
  },
): Promise<{ project: CutClipProject; blueprint: CompositionBlueprint }> {
  const form = new FormData();
  for (const clip of params.clips) {
    form.append('files', {
      uri: clip.uri,
      name: clip.fileName,
      type: clip.type || 'video/mp4',
    } as unknown as Blob);
  }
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

  const res = await fetch(`${apiBase}/api/projects`, {
    method: 'POST',
    body: form,
  });
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${await res.text()}`);
  }
  return res.json();
}

export async function createPromptProject(
  apiBase: string,
  params: {
    prompt: string;
    title?: string;
    category: ContentCategory;
    duration_sec: number;
    aspect_ratio: AspectRatioOption;
    quality_preset: QualityPreset;
    target_platforms: TargetPlatform[];
    auto_hook?: boolean;
    auto_captions?: boolean;
  },
): Promise<{ project: CutClipProject; blueprint: CompositionBlueprint }> {
  const res = await fetch(`${apiBase}/api/projects/prompt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${await res.text()}`);
  }
  return res.json();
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
  },
): Promise<{ project: CutClipProject; blueprint: CompositionBlueprint }> {
  const res = await fetch(`${apiBase}/api/projects/demo`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    throw new Error(`API ${res.status}: ${await res.text()}`);
  }
  return res.json();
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

export async function listProjects(
  apiBase: string,
): Promise<{ projects: CutClipProject[] }> {
  const res = await fetch(`${apiBase}/api/projects`);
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
