import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import Fastify, { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ensureMusicPreviewWav, ensureSfxPreviewWav } from './audioSynth.js';
import {
  buildBlueprint,
  canvasDimensions,
  NICHE_PROFILES,
  recalculateTimelineFromWords,
} from './director.js';
import {
  analyzeFaceFocalPoints,
  convertImageToVideoClip,
  detectSilencesFfmpeg,
  extractAudioWav,
  extractThumbnailJpeg,
  generateDemoVideo,
  generateProxyVideo,
  isImageFilePath,
  probeVideo,
  resolveFfmpegBinaries,
  transcribeAudio,
} from './mediaPipeline.js';
import {
  BitrateTier,
  CaptionWord,
  CompositionBlueprint,
  CompositionBlueprintSchema,
  ContentCategory,
  ContentCategorySchema,
  CreateDemoProjectRequestSchema,
  CutClipProject,
  PlanUpdateRequestSchema,
  PromptVideoRequestSchema,
  QualityPreset,
  QualityPresetSchema,
  RawClipAsset,
  RenderJob,
  RenderRequestSchema,
  ResolutionTier,
  TargetPlatform,
  TargetPlatformSchema,
  TimelineSegmentSchema,
  VideoCodec,
} from './models.js';
import {
  detectNicheFromPrompt,
  getTemplatePreset,
  synthesizePromptVideoMp4,
} from './promptVideo.js';
import { platformAspectRatio, renderBlueprintToMp4 } from './renderer.js';
import { ProjectStore } from './store.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const DEFAULT_DATA_DIR = path.resolve(__dirname, '..', 'data');

export const PLAN_ENTITLEMENTS: Record<string, Record<string, unknown>> = {
  free: {
    id: 'free',
    name: 'Starter Free',
    price_label: '$0 / mo',
    max_resolution: '1080p',
    max_fps: 30,
    max_speed: 4.0,
    allow_hevc: false,
    allow_master_bitrate: false,
    unlocked_features: [
      'export_1080p_30',
      'basic_filters',
      'edit_trim_split',
      'speed_4x',
      'starter_text_emojis',
    ],
  },
  creator: {
    id: 'creator',
    name: 'Creator Plus',
    price_label: '$9 / mo',
    max_resolution: '2k',
    max_fps: 60,
    max_speed: 10.0,
    allow_hevc: false,
    allow_master_bitrate: false,
    unlocked_features: [
      'export_2k',
      'export_60fps',
      'visual_fx',
      'all_filters',
      'pro_adjust',
      'clip_animations',
      'mask_pip',
      'speed_10x',
      'stickers_gif',
      'text_styles_pro',
      'audio_studio_pro',
      'pro_templates',
    ],
  },
  pro_studio: {
    id: 'pro_studio',
    name: 'Studio Pro',
    price_label: '$19 / mo',
    max_resolution: '4k',
    max_fps: 60,
    max_speed: 20.0,
    allow_hevc: true,
    allow_master_bitrate: true,
    unlocked_features: [
      'export_4k',
      'export_hevc',
      'export_master_bitrate',
      'ai_auto_master',
      'camera_keyframes',
      'speed_20x',
      'audio_duck_master',
      'ai_story_video',
    ],
  },
};

function checkRenderPlanEntitlements(
  planId: string,
  resTier: ResolutionTier | null | undefined,
  fpsVal: number | null | undefined,
  codec: VideoCodec,
  bitrateTier: BitrateTier,
): string | null {
  const ent = PLAN_ENTITLEMENTS[planId] ?? PLAN_ENTITLEMENTS.free;
  const maxRes = String(ent.max_resolution);
  if (resTier === '4k' && maxRes !== '4k') {
    return '4K Ultra HD export requires the Studio Pro plan.';
  }
  if (resTier === '2k' && maxRes === '1080p') {
    return '2K QHD export requires the Creator Plus or Studio Pro plan.';
  }
  if (fpsVal != null && fpsVal > Number(ent.max_fps)) {
    return `${fpsVal} FPS export requires Creator Plus or Studio Pro plan.`;
  }
  if (codec === 'h265' && !ent.allow_hevc) {
    return 'H.265 HEVC codec requires the Studio Pro plan.';
  }
  if (bitrateTier === 'master' && !ent.allow_master_bitrate) {
    return 'Master bitrate (CRF 15) requires the Studio Pro plan.';
  }
  return null;
}

function demoSampleWords(): CaptionWord[] {
  return [
    { word_id: 'w_0001', text: 'Stop', start_sec: 0.15, end_sec: 0.5, emphasis: false, color_hex: '#FFFFFF', deleted: false },
    { word_id: 'w_0002', text: 'wasting', start_sec: 0.52, end_sec: 0.95, emphasis: false, color_hex: '#FFFFFF', deleted: false },
    { word_id: 'w_0003', text: 'hours', start_sec: 0.98, end_sec: 1.4, emphasis: false, color_hex: '#FFFFFF', deleted: false },
    { word_id: 'w_0004', text: 'cutting', start_sec: 1.45, end_sec: 1.95, emphasis: false, color_hex: '#FFFFFF', deleted: false },
    { word_id: 'w_0005', text: 'silences.', start_sec: 1.98, end_sec: 2.45, emphasis: false, color_hex: '#FFFFFF', deleted: false },
    { word_id: 'w_0006', text: 'Here', start_sec: 3.65, end_sec: 4.0, emphasis: false, color_hex: '#FFFFFF', deleted: false },
    { word_id: 'w_0007', text: 'is', start_sec: 4.02, end_sec: 4.22, emphasis: false, color_hex: '#FFFFFF', deleted: false },
    { word_id: 'w_0008', text: 'the', start_sec: 4.25, end_sec: 4.45, emphasis: false, color_hex: '#FFFFFF', deleted: false },
    { word_id: 'w_0009', text: 'fastest', start_sec: 4.48, end_sec: 5.05, emphasis: false, color_hex: '#FFFFFF', deleted: false },
    { word_id: 'w_0010', text: 'creator', start_sec: 5.08, end_sec: 5.6, emphasis: false, color_hex: '#FFFFFF', deleted: false },
    { word_id: 'w_0011', text: 'workflow!', start_sec: 5.62, end_sec: 6.15, emphasis: false, color_hex: '#FFFFFF', deleted: false },
    { word_id: 'w_0012', text: 'Save', start_sec: 7.15, end_sec: 7.6, emphasis: false, color_hex: '#FFFFFF', deleted: false },
    { word_id: 'w_0013', text: 'this', start_sec: 7.65, end_sec: 8.05, emphasis: false, color_hex: '#FFFFFF', deleted: false },
    { word_id: 'w_0014', text: 'today.', start_sec: 8.1, end_sec: 8.85, emphasis: false, color_hex: '#FFFFFF', deleted: false },
  ];
}

function sendFileWithRange(
  req: FastifyRequest,
  reply: FastifyReply,
  filePath: string,
  contentType: string,
  filename?: string,
) {
  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const rangeHeader = req.headers.range;

  reply.header('Accept-Ranges', 'bytes');
  reply.header('Content-Type', contentType);
  if (filename) {
    reply.header('Content-Disposition', `inline; filename="${filename.replace(/"/g, '')}"`);
  }

  if (rangeHeader && /^bytes=\d*-\d*$/i.test(rangeHeader.trim())) {
    const [startStr, endStr] = rangeHeader.replace(/^bytes=/i, '').split('-');
    let start = startStr ? Number.parseInt(startStr, 10) : 0;
    let end = endStr ? Number.parseInt(endStr, 10) : fileSize - 1;
    if (!startStr && endStr) {
      start = Math.max(0, fileSize - Number.parseInt(endStr, 10));
      end = fileSize - 1;
    }
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= fileSize || end < start) {
      reply.code(416);
      reply.header('Content-Range', `bytes */${fileSize}`);
      return reply.send();
    }
    end = Math.min(end, fileSize - 1);
    const chunkSize = end - start + 1;
    reply.code(206);
    reply.header('Content-Range', `bytes ${start}-${end}/${fileSize}`);
    reply.header('Content-Length', chunkSize);
    return reply.send(fs.createReadStream(filePath, { start, end }));
  }

  reply.code(200);
  reply.header('Content-Length', fileSize);
  return reply.send(fs.createReadStream(filePath));
}

function parseBooleanForm(val: unknown, fallback: boolean): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const low = val.trim().toLowerCase();
    if (low === 'true' || low === '1' || low === 'yes') return true;
    if (low === 'false' || low === '0' || low === 'no') return false;
  }
  return fallback;
}

export function createApp(options?: { dataDir?: string }): FastifyInstance {
  const resolvedDir =
    options?.dataDir || process.env.CUTCLIP_DATA_DIR || DEFAULT_DATA_DIR;
  const store = new ProjectStore(resolvedDir);

  const app = Fastify({
    logger: false,
    bodyLimit: 16 * 1024 * 1024 * 1024, // Support large multi-clip raw 4K project uploads
  });

  const projectLocks = new Map<string, Promise<void>>();
  async function withProjectLock<T>(projectId: string, fn: () => Promise<T> | T): Promise<T> {
    const prev = projectLocks.get(projectId) ?? Promise.resolve();
    let release!: () => void;
    const next = new Promise<void>(resolve => {
      release = resolve;
    });
    projectLocks.set(projectId, prev.then(() => next));
    await prev;
    try {
      return await fn();
    } finally {
      release();
      if (projectLocks.get(projectId) === next) {
        projectLocks.delete(projectId);
      }
    }
  }

  let isClosing = false;
  const activeBgTasks = new Set<Promise<void>>();
  let proxyQueueChain: Promise<void> = Promise.resolve();
  const scheduleBgTask = (fn: () => Promise<void>) => {
    if (isClosing) return;
    setImmediate(() => {
      if (isClosing) return;
      const p = fn()
        .catch(() => {})
        .finally(() => {
          activeBgTasks.delete(p);
        });
      activeBgTasks.add(p);
    });
  };
  const scheduleSerializedProxyTask = (fn: () => Promise<void>) => {
    if (isClosing) return;
    const queued = proxyQueueChain.then(
      () =>
        new Promise<void>(resolve => {
          setTimeout(() => {
            if (isClosing) {
              resolve();
              return;
            }
            Promise.resolve(fn()).catch(() => {}).finally(resolve);
          }, 600);
        }),
    );
    proxyQueueChain = queued;
    activeBgTasks.add(queued);
    queued.finally(() => {
      activeBgTasks.delete(queued);
    });
  };
  app.addHook('onClose', async () => {
    isClosing = true;
    await Promise.allSettled(Array.from(activeBgTasks));
  });

  async function mapWithConcurrency<T, R>(
    items: T[],
    concurrency: number,
    fn: (item: T, index: number) => Promise<R>,
  ): Promise<R[]> {
    const results = new Array<R>(items.length);
    let cursor = 0;
    const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (cursor < items.length) {
        const idx = cursor;
        cursor += 1;
        results[idx] = await fn(items[idx], idx);
      }
    });
    await Promise.all(workers);
    return results;
  }

  app.register(cors, {
    origin: true,
    credentials: true,
  });

  app.register(multipart, {
    limits: {
      fileSize: 8 * 1024 * 1024 * 1024, // Unlimited clip count per project
    },
  });

  // Allow fast zero-overhead binary stream uploads alongside multipart/form-data
  const passthroughBinaryStream = (
    _req: FastifyRequest,
    payload: NodeJS.ReadableStream,
    done: (err: Error | null, body?: unknown) => void,
  ) => {
    done(null, payload);
  };
  app.addContentTypeParser('application/octet-stream', passthroughBinaryStream);
  app.addContentTypeParser(/^video\/.*/, passthroughBinaryStream);

  async function runAnalysis(params: {
    project: CutClipProject;
    isDemo?: boolean;
    presetWords?: CaptionWord[] | null;
    aspectOverride?: string | null;
    autoHook?: boolean;
    autoCaptions?: boolean;
    syncAudioAnalysis?: boolean;
  }): Promise<CompositionBlueprint> {
    const {
      project,
      isDemo = false,
      presetWords = null,
      aspectOverride = null,
      autoHook = true,
      autoCaptions = true,
      syncAudioAnalysis = isDemo || presetWords !== null,
    } = params;

    if (!project.raw_clips.length) {
      throw Object.assign(new Error('Project has no raw clips to analyze.'), { statusCode: 400 });
    }

    project.status = 'analyzing';
    project.updated_at = new Date().toISOString();
    store.saveProject(project);

    const { ffmpegBin, ffprobeBin } = resolveFfmpegBinaries();
    const clip = project.raw_clips[0];
    const rawPath = clip.uri;
    const pdir = store.projectDir(project.project_id);

    const wavPath = path.join(pdir, `${clip.clip_id}_16k.wav`);

    const clipMeta =
      clip.duration_sec > 0 && clip.width > 0
        ? {
            duration_sec: clip.duration_sec,
            width: clip.width,
            height: clip.height,
            fps: clip.fps,
            has_audio: true,
          }
        : await probeVideo(rawPath, ffmpegBin, ffprobeBin);
    clip.duration_sec = clipMeta.duration_sec;
    clip.width = clipMeta.width;
    clip.height = clipMeta.height;
    clip.fps = clipMeta.fps;

    let silences: Array<[number, number]> = [];
    let words: CaptionWord[] = [];
    let backendUsed = 'none';

    if (presetWords !== null) {
      silences = [];
      words = presetWords;
      backendUsed = 'ai-prompt-storyboard';
    } else if (syncAudioAnalysis && clipMeta.has_audio) {
      try {
        await extractAudioWav(rawPath, wavPath, ffmpegBin);
        clip.audio_wav_uri = wavPath;
        silences = await detectSilencesFfmpeg(wavPath, ffmpegBin, -35.0, 0.35);
        [words, backendUsed] = await transcribeAudio(wavPath);
      } catch {
        silences = [];
        words = [];
        backendUsed = 'audio-fallback';
      }
    }

    if (isDemo && words.length === 0) {
      words = demoSampleWords();
      backendUsed = 'demo-transcript';
    }

    // Serve uploaded MP4/MOV immediately for zero-wait editor startup; optimize oversized 4K/non-MP4 proxies in background
    if (!clip.proxy_uri) {
      clip.proxy_uri = rawPath;
    }
    const faceTracks = [{ t: 0.0, x: 0.5, y: 0.35 }];

    const prevBp = store.getActiveBlueprint(project.project_id);
    const nextVer = prevBp ? prevBp.version + 1 : 1;
    const aspect =
      aspectOverride || (project.category === 'long_form' ? '16:9' : '9:16');

    const blueprint = buildBlueprint({
      projectId: project.project_id,
      clip,
      silences,
      words,
      faceTracks,
      whisperBackend: backendUsed,
      requestedCategory: project.category,
      qualityPreset: project.quality_preset,
      aspectRatio: aspect,
      version: nextVer,
      autoHook,
      autoCaptions,
    });

    const extraClips = project.raw_clips.slice(1);
    if (extraClips.length > 0) {
      await mapWithConcurrency(extraClips, 4, async extraClip => {
        if (extraClip.duration_sec <= 0 || extraClip.width <= 0) {
          const extraMeta = await probeVideo(extraClip.uri, ffmpegBin, ffprobeBin);
          extraClip.duration_sec = extraMeta.duration_sec;
          extraClip.width = extraMeta.width;
          extraClip.height = extraMeta.height;
          extraClip.fps = extraMeta.fps;
        }
        if (!extraClip.proxy_uri) {
          extraClip.proxy_uri = extraClip.uri;
        }
      });
    }

    let tlCursor = Number(blueprint.analysis_metadata.edited_duration_sec ?? 0.0);
    for (let i = 1; i < project.raw_clips.length; i += 1) {
      const extraIdx = i + 1;
      const extraClip = project.raw_clips[i];
      const dur = Math.max(0.2, extraClip.duration_sec);
      blueprint.timeline_segments.push({
        segment_id: `seg_clip_${String(extraIdx).padStart(3, '0')}`,
        clip_id: extraClip.clip_id,
        is_hook: false,
        source_start_sec: 0.0,
        source_end_sec: dur,
        timeline_start_sec: Math.round(tlCursor * 1000) / 1000,
        timeline_end_sec: Math.round((tlCursor + dur) * 1000) / 1000,
        speed: 1.0,
        rotation_deg: 0,
        fine_rotate_deg: 0.0,
        flip_h: false,
        flip_v: false,
        reversed: false,
        crop_mode: 'fill',
        animation_in: 'none',
        volume: 1.0,
        clip_filter: null,
        clip_video_fx: null,
        mask_shape: 'none',
        mask_scale: 1.0,
        mask_invert: false,
        mask_feather: 0.0,
        mask_x_pct: 50.0,
        mask_y_pct: 50.0,
        mask_rotation_deg: 0.0,
        opacity: 1.0,
        fade_in_sec: 0.0,
        fade_out_sec: 0.0,
        crop_focal_point: { x: 0.5, y: 0.35 },
        zoom_keyframes: [{ at_sec: 0.0, scale: 1.15, easing: 'punch' }],
        transition_in: 'crossfade_100ms',
        sfx_cue: null,
        b_roll_overlay: null,
        excluded_by_user: false,
      });
      tlCursor = Math.round((tlCursor + dur) * 1000) / 1000;
    }

    blueprint.analysis_metadata.edited_duration_sec = Math.round(tlCursor * 1000) / 1000;
    store.saveBlueprint(blueprint);

    project.detected_category = blueprint.profile.category;
    project.active_blueprint_id = blueprint.blueprint_id;
    project.status = 'ready_for_review';
    project.updated_at = new Date().toISOString();
    store.saveProject(project);

    // Background audio extraction + proxy optimization for large (>1280px) or non-MP4 clips
    const needsBgAudio = !syncAudioAnalysis && presetWords === null && !isDemo && clipMeta.has_audio;
    const clipsNeedingProxy = project.raw_clips.filter(
      c =>
        Math.max(c.width, c.height) > 1280 ||
        path.extname(c.uri).toLowerCase() !== '.mp4',
    );
    if ((needsBgAudio || clipsNeedingProxy.length > 0) && presetWords === null) {
      const targetProjectId = project.project_id;
      scheduleBgTask(async () => {
        if (needsBgAudio && !isClosing && fs.existsSync(rawPath)) {
          try {
            await extractAudioWav(rawPath, wavPath, ffmpegBin);
            await detectSilencesFfmpeg(wavPath, ffmpegBin, -35.0, 0.35);
            await withProjectLock(targetProjectId, () => {
              const latestProj = store.getProject(targetProjectId);
              if (!latestProj || isClosing) return;
              const first = latestProj.raw_clips[0];
              if (first) {
                first.audio_wav_uri = wavPath;
                store.saveProject(latestProj);
              }
            });
          } catch {
            // Non-fatal background audio extraction
          }
        }
        for (const c of clipsNeedingProxy) {
          if (isClosing || !fs.existsSync(c.uri)) return;
          const finalProxy = path.join(pdir, `${c.clip_id}_proxy.mp4`);
          const tmpProxy = path.join(pdir, `${c.clip_id}_proxy.tmp.mp4`);
          if (!fs.existsSync(finalProxy)) {
            await generateProxyVideo(c.uri, tmpProxy, ffmpegBin);
            if (!isClosing && fs.existsSync(tmpProxy)) {
              fs.renameSync(tmpProxy, finalProxy);
            } else {
              fs.rmSync(tmpProxy, { force: true });
              return;
            }
          }
          await withProjectLock(targetProjectId, () => {
            const latest = store.getProject(targetProjectId);
            if (!latest || isClosing) return;
            const match = latest.raw_clips.find(rc => rc.clip_id === c.clip_id);
            if (match) {
              match.proxy_uri = finalProxy;
              store.saveProject(latest);
            }
          });
        }
      });
    }

    return blueprint;
  }

  async function executeRenderJobs(params: {
    projectId: string;
    jobIds: string[];
    qualityPreset: QualityPreset;
    resolutionTier?: ResolutionTier | null;
    fpsOverride?: number | null;
    codec?: VideoCodec;
    bitrateTier?: BitrateTier;
    aspectOverride?: string | null;
  }): Promise<void> {
    const {
      projectId,
      jobIds,
      qualityPreset,
      resolutionTier = null,
      fpsOverride = null,
      codec = 'h264',
      bitrateTier = 'high',
      aspectOverride = null,
    } = params;

    const project = store.getProject(projectId);
    const blueprint = store.getActiveBlueprint(projectId);
    if (!project || !blueprint) return;

    const clipPaths: Record<string, string> = {};
    for (const c of project.raw_clips) {
      clipPaths[c.clip_id] = c.uri;
    }
    const jobsById = new Map<string, RenderJob>(
      store.listJobs(projectId).map(j => [j.job_id, j]),
    );

    let anyFailed = false;
    for (const jid of jobIds) {
      const job = jobsById.get(jid);
      if (!job) continue;
      job.status = 'rendering';
      job.progress_pct = 20;
      store.saveJob(job);

      const outFilename = `${projectId}_${job.platform}_${job.job_id.slice(0, 8)}.mp4`;
      const outPath = path.join(store.rendersDir(projectId), outFilename);
      try {
        const stats = await renderBlueprintToMp4({
          blueprint,
          clipPaths,
          outputPath: outPath,
          platform: job.platform,
          qualityPreset,
          resolutionTier,
          fpsOverride,
          codec,
          bitrateTier,
          aspectOverride,
          projectAudioDir: store.audioDir(projectId),
          audioCacheDir: store.audioCacheDir(),
        });
        job.status = 'completed';
        job.progress_pct = 100;
        job.output_filename = outFilename;
        job.download_url = `/api/projects/${projectId}/media/render/${outFilename}`;
        job.file_size_bytes = stats.file_size_bytes;
        job.duration_sec = stats.duration_sec;
        job.completed_at = new Date().toISOString();
      } catch (err) {
        anyFailed = true;
        job.status = 'failed';
        job.error_message = err instanceof Error ? err.message : String(err);
      }
      store.saveJob(job);
    }

    project.status = anyFailed ? 'failed' : 'completed';
    project.updated_at = new Date().toISOString();
    store.saveProject(project);
  }

  app.get('/health', async () => {
    const { ffmpegBin } = resolveFfmpegBinaries();
    return {
      status: 'ok',
      runtime: 'nodejs',
      ffmpeg: ffmpegBin,
      categories: Object.keys(NICHE_PROFILES),
    };
  });

  app.get('/api/plans', async () => {
    const activePlan = store.getActivePlan();
    return {
      active_plan: activePlan,
      plans: Object.values(PLAN_ENTITLEMENTS),
      entitlements: PLAN_ENTITLEMENTS[activePlan],
    };
  });

  app.put('/api/plan', async (req, reply) => {
    const parsed = PlanUpdateRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(422).send({ detail: parsed.error.message });
    }
    const saved = store.setActivePlan(parsed.data.plan_id);
    return {
      active_plan: saved,
      entitlements: PLAN_ENTITLEMENTS[saved],
    };
  });

  const CustomTemplateSlotSchema = z.object({
    label: z.string().min(1).max(60),
    sec: z.number().min(0.4).max(30),
    speed: z.number().min(0.25).max(4.0),
    transition: z.string().min(1).max(40),
    animationIn: z.string().optional(),
    zoomScale: z.number().min(0.8).max(2.0).optional(),
    sfxCue: z.string().optional(),
  });

  const CustomTemplateSchema = z.object({
    id: z.string().min(2).max(80).optional(),
    title: z.string().min(2).max(80),
    emoji: z.string().max(16).default('⭐'),
    requiredPlan: z.enum(['free', 'creator', 'pro_studio']).default('free'),
    visualArchetype: z
      .enum([
        'festive_bokeh',
        'midnight_neon',
        'editorial_magazine',
        'split_glowup',
        'film_polaroid',
        'velocity_rush',
      ])
      .default('velocity_rush'),
    lottiePresetId: z.string().max(50).optional(),
    styleBadge: z.string().max(40).default('CUSTOM REEL'),
    typographyStyle: z.string().max(40).default('BOLD KINETIC'),
    cutPacing: z.string().max(60).optional(),
    contextPillText: z.string().max(80).optional(),
    backdropHex: z.tuple([z.string(), z.string()]).default(['#111827', '#1e1b4b']),
    category: z.string().default('My Templates'),
    contentCategory: ContentCategorySchema.default('mini_vlog'),
    aspect: z.enum(['9:16', '4:5', '16:9', '1:1', '4:3', '2.35:1']).default('9:16'),
    bpm: z.number().min(50).max(220).default(120),
    songId: z.string().default('trap_hype_02'),
    songTitle: z.string().default('Creator Bounce'),
    songGenre: z.string().default('Hip-Hop Trap'),
    filterId: z.string().default('golden_hour.cube'),
    filterLabel: z.string().default('Golden Hour'),
    videoFx: z.string().default('sparkle_bokeh'),
    captionStyle: z.string().default('hormozi_punch'),
    visualizer: z.enum(['bars', 'none']).default('bars'),
    hookText: z.string().min(1).max(90),
    subOverlayText: z.string().max(90).optional(),
    ctaOverlayText: z.string().max(90).optional(),
    subtitle: z.string().max(160).default('Creator-built custom Studio Reel recipe'),
    accent: z.string().default('#38bdf8'),
    prompt: z.string().max(300).optional(),
    fontPreset: z.enum(['bold_sans', 'serif', 'neon', 'minimal']).default('bold_sans'),
    slots: z.array(CustomTemplateSlotSchema).min(1).max(8),
  });

  app.get('/api/templates/catalog', async () => {
    let iconifyTags: string[] = [];
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 1800);
      const resp = await fetch(
        'https://api.iconify.design/search?query=sparkles&limit=6',
        { signal: ctrl.signal },
      );
      clearTimeout(t);
      if (resp.ok) {
        const json = (await resp.json()) as { icons?: string[] };
        iconifyTags = Array.isArray(json.icons) ? json.icons.slice(0, 6) : [];
      }
    } catch {
      // Offline / sandboxed test environments gracefully use curated MIT feed
    }

    const communityFeed = [
      {
        id: 'oss_ugc_problem_hook',
        title: 'UGC Brand Hook & Proof',
        emoji: '🛍️',
        requiredPlan: 'free',
        visualArchetype: 'split_glowup',
        lottiePresetId: 'lottie_sparkle_burst',
        trendRankLabel: 'CREATOR ECONOMY',
        contextPillText: 'UGC AD // 3-SEC HOOK',
        styleBadge: 'OPEN SOURCE',
        typographyStyle: 'PRO CAPS',
        cutPacing: '2.5s Hook -> 1.25x Demo -> Proof',
        gradeSwatches: ['#0f172a', '#2563eb', '#38bdf8'],
        fontPreset: 'bold_sans',
        useGuide: 'Drop 1-3 product or talking-head clips — built for high-converting brand Reels & Shorts.',
        featured: true,
        trending: true,
        sourceType: 'opensource_feed',
        sourceLicense: 'MIT / Apache-2.0 Lottie',
        backdropHex: ['#0b132b', '#1e293b'],
        category: 'Product & Ad',
        contentCategory: 'corporate_explainer',
        clipCount: 3,
        durationSec: 10,
        aspect: '9:16',
        bpm: 120,
        songId: 'disco_funk_15',
        songTitle: 'Golden Disco',
        songGenre: 'Nu-Disco Funk',
        filterId: 'ultra_hdr_clean.cube',
        filterLabel: 'Studio HDR',
        videoFx: 'sunbeam',
        captionStyle: 'hormozi_punch',
        visualizer: 'bars',
        hookText: 'STOP BUYING THE WRONG ONE',
        subOverlayText: 'Real test · Side-by-side results',
        ctaOverlayText: 'SAVE BEFORE YOU SHOP 🔖',
        stickerBadge: {
          emoji: '★',
          label: '★ RATED 9.8/10',
          subStyle: 'glass',
          bgHex: '#0f172a',
          accentHex: '#38bdf8',
        },
        subtitle: 'Open-source MIT UGC script template: 2.5s scroll-stopper hook + fast demo + CTA',
        accent: '#38bdf8',
        prompt: 'High-converting UGC product review Reel opening on problem hook into crisp demo and honest verdict.',
        slots: [
          { label: '3s Pain Hook', sec: 2.5, speed: 1.0, transition: 'hard_cut', animationIn: 'zoom_pop', zoomScale: 1.1, sfxCue: 'pop' },
          { label: 'Fast Demo', sec: 4.5, speed: 1.25, transition: 'whip_pan', animationIn: 'slide_left', zoomScale: 1.14, sfxCue: 'whoosh' },
          { label: 'Result CTA', sec: 3.0, speed: 1.0, transition: 'zoom_in_pop', animationIn: 'fade_in', zoomScale: 1.05 },
        ],
      },
      {
        id: 'oss_faceless_loop',
        title: 'Faceless Seamless Loop',
        emoji: '♾️',
        requiredPlan: 'free',
        visualArchetype: 'film_polaroid',
        lottiePresetId: 'lottie_pulse_ring',
        trendRankLabel: '2027 LOOP TREND',
        contextPillText: 'SEAMLESS LOOP · QUOTE',
        styleBadge: 'OPEN SOURCE',
        typographyStyle: 'EDITORIAL SERIF',
        cutPacing: '0.85x Atmospheric Loop',
        gradeSwatches: ['#18181b', '#78350f', '#fde68a'],
        fontPreset: 'serif',
        useGuide: 'Pick any 1-2 moody city, coffee, or desk B-roll clips for a viral seamless loop.',
        featured: true,
        trending: true,
        sourceType: 'opensource_feed',
        sourceLicense: 'MIT / Apache-2.0 Lottie',
        backdropHex: ['#181512', '#292524'],
        category: 'Aesthetic',
        contentCategory: 'mini_vlog',
        clipCount: 2,
        durationSec: 9,
        aspect: '9:16',
        bpm: 84,
        songId: 'lofi_rain_06',
        songTitle: 'Rainy Studio',
        songGenre: 'Chillhop',
        filterId: 'editorial_clean.cube',
        filterLabel: 'Film Matte',
        videoFx: 'cinema_grain',
        captionStyle: 'aesthetic_minimal',
        visualizer: 'bars',
        hookText: 'READ THIS BEFORE 2027 ✨',
        subOverlayText: 'Quiet consistency beats loud sprints',
        ctaOverlayText: 'WATCH AGAIN TO CATCH IT ♾️',
        stickerBadge: {
          emoji: '♫',
          label: '♫ Rainy Studio · Lo-Fi',
          subStyle: 'ig_music',
          bgHex: '#18181b',
          accentHex: '#fde68a',
        },
        subtitle: 'Viral faceless Reel loop: B-roll grain + centered serif wisdom + auto-replay hook',
        accent: '#fde68a',
        prompt: 'Seamless faceless motivational Reel with film matte aesthetic, serif headline, and chillhop groove.',
        slots: [
          { label: 'Moody Opener', sec: 4.5, speed: 0.85, transition: 'crossfade_100ms', animationIn: 'fade_in', zoomScale: 1.08 },
          { label: 'Loop Connect', sec: 4.5, speed: 0.9, transition: 'crossfade_100ms', animationIn: 'ken_burns', zoomScale: 1.14, sfxCue: 'whoosh' },
        ],
      },
      {
        id: 'oss_podcast_split_hook',
        title: 'Podcast Retention Punch',
        emoji: '🎙️',
        requiredPlan: 'free',
        visualArchetype: 'midnight_neon',
        lottiePresetId: 'lottie_eq_wave',
        trendRankLabel: 'CREATOR CLIPS',
        contextPillText: '🎙️ PODCAST CLIP · -14 LUFS',
        styleBadge: 'OPEN SOURCE',
        typographyStyle: 'PRO CAPS',
        cutPacing: 'Zoom-In Every 3s',
        gradeSwatches: ['#090d16', '#4f46e5', '#a5b4fc'],
        fontPreset: 'bold_sans',
        useGuide: 'Drop any talking video — adds dynamic camera punch-ins + bold retention captions.',
        featured: true,
        trending: true,
        sourceType: 'opensource_feed',
        sourceLicense: 'MIT / Apache-2.0 Lottie',
        backdropHex: ['#090d16', '#1e1b4b'],
        category: 'Tutorial',
        contentCategory: 'corporate_explainer',
        clipCount: 3,
        durationSec: 12,
        aspect: '9:16',
        bpm: 96,
        songId: 'lofi_tokyo_09',
        songTitle: 'Shibuya Drift',
        songGenre: 'Jazzhop',
        filterId: 'cutclip_crystal_rec709.cube',
        filterLabel: 'Studio Crisp',
        videoFx: 'none',
        captionStyle: 'high_contrast_fb',
        visualizer: 'bars',
        hookText: 'MOST CREATORS MISS THIS RULE',
        subOverlayText: 'Dynamic 1.18x punch zoom · Vocal clear',
        ctaOverlayText: 'FOLLOW FOR PART 2 🎙️',
        stickerBadge: {
          emoji: '@',
          label: '@PODCAST.CLIPS',
          subStyle: 'ig_mention',
          bgHex: '#0f172a',
          accentHex: '#a5b4fc',
        },
        subtitle: 'Multi-punch zoom cuts every 3-4s engineered for Shorts, Reels & LinkedIn retention',
        accent: '#a5b4fc',
        prompt: 'High-retention talking-head podcast clip with alternating punch zooms and bold highlighted captions.',
        slots: [
          { label: 'Hook Statement', sec: 3.5, speed: 1.0, transition: 'hard_cut', animationIn: 'fade_in', zoomScale: 1.04 },
          { label: 'Tight Punch', sec: 4.5, speed: 1.0, transition: 'zoom_in_pop', animationIn: 'zoom_pop', zoomScale: 1.2, sfxCue: 'pop' },
          { label: 'Takeaway', sec: 4.0, speed: 1.0, transition: 'hard_cut', animationIn: 'ken_burns', zoomScale: 1.08 },
        ],
      },
    ];

    return {
      source: 'cutfit-opensource-catalog',
      library: 'lottie-react-native (Apache-2.0) + Iconify MIT',
      synced_at: new Date().toISOString(),
      iconify_badges: iconifyTags,
      community_templates: communityFeed,
      custom_templates: store.listCustomTemplates(),
    };
  });

  app.post('/api/templates/custom', async (req, reply) => {
    const parsed = CustomTemplateSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return reply.code(422).send({ detail: parsed.error.message });
    }
    const payload = parsed.data;
    const totalSec = Number(
      payload.slots.reduce((acc, s) => acc + s.sec, 0).toFixed(1),
    );
    const tplId =
      payload.id ||
      `custom_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    const record: Record<string, unknown> = {
      ...payload,
      id: tplId,
      category: 'My Templates',
      clipCount: payload.slots.length,
      durationSec: Math.max(2, Math.round(totalSec)),
      isCustom: true,
      sourceType: 'user_custom',
      createdAt: new Date().toISOString(),
      prompt:
        payload.prompt ||
        `Custom creator template "${payload.title}" with ${payload.slots.length} beat slots.`,
    };
    const saved = store.saveCustomTemplate(record);
    return reply.code(201).send({ template: saved });
  });

  app.delete('/api/templates/custom/:templateId', async (req, reply) => {
    const { templateId } = req.params as { templateId: string };
    const deleted = store.deleteCustomTemplate(templateId);
    if (!deleted) {
      return reply.code(404).send({ detail: 'Custom template not found' });
    }
    return { status: 'deleted', template_id: templateId };
  });

  app.get('/api/projects', async () => {
    return { projects: store.listProjects() };
  });

  app.post('/api/projects/demo', async (req, reply) => {
    const parsed = CreateDemoProjectRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return reply.code(422).send({ detail: parsed.error.message });
    }
    const payload = parsed.data;
    const projectId = crypto.randomUUID();
    const clipId = 'clip_demo_001';
    const rawPath = path.join(store.rawDir(projectId), 'demo_raw_vlog.mp4');

    const { ffmpegBin, ffprobeBin } = resolveFfmpegBinaries();
    await generateDemoVideo(rawPath, ffmpegBin);
    const meta = await probeVideo(rawPath, ffmpegBin, ffprobeBin);

    const clip: RawClipAsset = {
      clip_id: clipId,
      filename: 'demo_raw_vlog.mp4',
      uri: rawPath,
      duration_sec: meta.duration_sec,
      width: meta.width,
      height: meta.height,
      fps: meta.fps,
    };
    const project: CutClipProject = {
      project_id: projectId,
      user_id: '00000000-0000-0000-0000-000000000001',
      title: payload.title,
      category: payload.category,
      status: 'draft',
      edit_mode: 'hybrid_auto',
      quality_preset: payload.quality_preset,
      voice_settings: {
        preserve_original_voice: true,
        noise_reduction_strength: 0.75,
        de_reverb: true,
        target_lufs: -14.0,
        voiceover_language: 'en',
      },
      target_platforms: payload.target_platforms,
      raw_clips: [clip],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    store.saveProject(project);
    const blueprint = await runAnalysis({
      project,
      isDemo: true,
      autoHook: payload.auto_hook,
      autoCaptions: payload.auto_captions,
    });
    return {
      project: store.getProject(projectId, true),
      blueprint,
    };
  });

  app.post('/api/projects/prompt', async (req, reply) => {
    const parsed = PromptVideoRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return reply.code(422).send({ detail: parsed.error.message });
    }
    const payload = parsed.data;
    const projectId = crypto.randomUUID();
    const clipId = 'clip_prompt_001';
    const rawPath = path.join(store.rawDir(projectId), 'ai_prompt_generated.mp4');

    const niche = detectNicheFromPrompt(payload.prompt, payload.category);
    const tplPreset = getTemplatePreset(payload.template_id);
    const { ffmpegBin, ffprobeBin } = resolveFfmpegBinaries();
    const [words, scenes] = await synthesizePromptVideoMp4({
      prompt: payload.prompt,
      niche,
      durationSec: payload.duration_sec,
      aspectRatio: payload.aspect_ratio,
      outputPath: rawPath,
      ffmpegBin,
      audioCacheDir: store.audioCacheDir(),
      templateId: payload.template_id,
    });
    const meta = await probeVideo(rawPath, ffmpegBin, ffprobeBin);

    const clip: RawClipAsset = {
      clip_id: clipId,
      filename: 'ai_prompt_generated.mp4',
      uri: rawPath,
      duration_sec: meta.duration_sec,
      width: meta.width,
      height: meta.height,
      fps: meta.fps,
    };
    const project: CutClipProject = {
      project_id: projectId,
      user_id: '00000000-0000-0000-0000-000000000001',
      title: payload.title || payload.prompt.slice(0, 48).trim(),
      category: ContentCategorySchema.parse(niche),
      status: 'draft',
      edit_mode: 'hybrid_auto',
      quality_preset: payload.quality_preset,
      voice_settings: {
        preserve_original_voice: true,
        noise_reduction_strength: 0.75,
        de_reverb: true,
        target_lufs: -14.0,
        voiceover_language: 'en',
      },
      target_platforms: payload.target_platforms,
      raw_clips: [clip],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    store.saveProject(project);

    const blueprint = await runAnalysis({
      project,
      isDemo: false,
      presetWords: words,
      aspectOverride: payload.aspect_ratio,
      autoHook: false,
      autoCaptions: payload.auto_captions,
    });

    if (scenes.length >= 2 && meta.duration_sec >= 3.0) {
      const maxDur = Math.round(meta.duration_sec * 1000) / 1000;
      const sceneSegments = scenes.map((sc, idx) => {
        const sSt = Math.round(Math.max(0.0, Math.min(maxDur - 0.3, sc.start)) * 1000) / 1000;
        let sEn = Math.round(Math.max(sSt + 0.3, Math.min(maxDur, sc.end)) * 1000) / 1000;
        if (idx === scenes.length - 1) sEn = maxDur;
        return {
          segment_id: `seg_scn_${String(idx + 1).padStart(3, '0')}`,
          clip_id: clipId,
          is_hook: idx === 0,
          source_start_sec: sSt,
          source_end_sec: sEn,
          timeline_start_sec: sSt,
          timeline_end_sec: sEn,
          speed: 1.0,
          rotation_deg: 0,
          fine_rotate_deg: 0.0,
          flip_h: false,
          flip_v: false,
          reversed: false,
          crop_mode: 'fill',
          animation_in: 'none',
          volume: 1.0,
          clip_filter: null,
          clip_video_fx: null,
          mask_shape: 'none',
          mask_scale: 1.0,
          mask_invert: false,
          mask_feather: 0.0,
          mask_x_pct: 50.0,
          mask_y_pct: 50.0,
          mask_rotation_deg: 0.0,
          opacity: 1.0,
          fade_in_sec: 0.0,
          fade_out_sec: 0.0,
          crop_focal_point: { x: 0.5, y: 0.35 },
          zoom_keyframes: [{ at_sec: 0.0, scale: idx === 0 ? 1.08 : 1.0, easing: 'punch' }],
          transition_in: idx > 0 ? 'crossfade_100ms' : 'hard_cut',
          sfx_cue: idx === 0 ? 'whoosh' : idx === 1 ? 'pop' : null,
          b_roll_overlay: null,
          excluded_by_user: false,
        };
      });
      if (sceneSegments.length) {
        blueprint.timeline_segments = sceneSegments;
        blueprint.analysis_metadata.edited_duration_sec = maxDur;
      }
    }

    if (tplPreset) {
      blueprint.profile.color_lut = tplPreset.color_lut;
      blueprint.profile.video_fx = tplPreset.video_fx;
      blueprint.profile.visualizer_style = tplPreset.visualizer_style;
      blueprint.profile.ai_sharpen = true;
      blueprint.canvas.frame_style = tplPreset.frame_style;
      blueprint.captions.template_id = tplPreset.caption_template;
      blueprint.audio_mix.bg_music.track_title = tplPreset.music_title;
      blueprint.audio_mix.bg_music.genre = tplPreset.music_genre;
      blueprint.audio_mix.bg_music.bpm = tplPreset.bpm;
      blueprint.audio_mix.bg_music.start_sec = 0.0;
      blueprint.audio_mix.bg_music.end_sec = Math.round(meta.duration_sec * 100) / 100;
      const hookTitle = (payload.title || tplPreset.role_badge).slice(0, 36);
      blueprint.overlays.push({
        overlay_id: 'ovl_tpl_01',
        text: hookTitle,
        style: tplPreset.banner_bg,
        bg_style: tplPreset.banner_bg,
        font_style: 'bold_sans',
        font_size: 14,
        color_hex: tplPreset.banner_color,
        opacity: 1.0,
        letter_spacing: 0.0,
        word_spacing: 0.0,
        rotation_deg: 0.0,
        shadow: true,
        stroke_color: null,
        pill_radius: null,
        align: 'center',
        animation: 'none',
        start_sec: 0.0,
        end_sec: Math.round(Math.min(2.8, meta.duration_sec * 0.35) * 100) / 100,
        x_pct: 50.0,
        y_pct: 8.0,
        scale: 1.0,
      });
      blueprint.analysis_metadata.template_id = payload.template_id;
    }

    store.saveBlueprint(blueprint);
    return {
      project: store.getProject(projectId, true),
      blueprint,
    };
  });

  app.post('/api/projects/init', async (req, reply) => {
    const body = (req.body ?? {}) as {
      title?: string;
      category?: string;
      quality_preset?: string;
      target_platforms?: string[];
      auto_hook?: boolean;
      auto_captions?: boolean;
      clips?: Array<{
        filename?: string;
        duration_sec?: number;
        width?: number;
        height?: number;
        fps?: number;
      }>;
    };
    const clipsInput = Array.isArray(body.clips) ? body.clips : [];
    if (!clipsInput.length) {
      return reply.code(422).send({ detail: 'At least one clip descriptor is required.' });
    }

    const projectId = crypto.randomUUID();
    const title = String(body.title || 'Untitled CutClip Project').slice(0, 200);
    const category = ContentCategorySchema.catch('auto_detect').parse(body.category);
    const qualityPreset = QualityPresetSchema.catch('1080p_60fps').parse(body.quality_preset);
    const parsedPlatforms = (body.target_platforms ?? [])
      .map(p => TargetPlatformSchema.safeParse(p))
      .filter((r): r is { success: true; data: TargetPlatform } => r.success)
      .map(r => r.data);
    const targetPlatforms: TargetPlatform[] = parsedPlatforms.length
      ? parsedPlatforms
      : ['youtube_shorts', 'instagram_reels', 'facebook_reels'];
    const autoHook = body.auto_hook !== false;
    const autoCaptions = body.auto_captions !== false;

    const rawClips: RawClipAsset[] = clipsInput.map((c, idx) => {
      const clipId = `clip_${String(idx + 1).padStart(3, '0')}`;
      let rawName = path.basename(c.filename || `clip_${idx + 1}.mp4`);
      const ext = path.extname(rawName).toLowerCase();
      if (!ext || ext === '.null') {
        rawName = `${path.basename(rawName, ext) || `clip_${idx + 1}`}.mp4`;
      }
      const dur = c.duration_sec && c.duration_sec > 0 ? Number(c.duration_sec) : 6.0;
      return {
        clip_id: clipId,
        filename: `${String(idx + 1).padStart(3, '0')}_${rawName}`,
        uri: '',
        proxy_uri: '',
        duration_sec: Math.round(dur * 1000) / 1000,
        width: c.width && c.width > 0 ? Math.trunc(c.width) : 1080,
        height: c.height && c.height > 0 ? Math.trunc(c.height) : 1920,
        fps: c.fps && c.fps > 0 ? Number(c.fps) : 30.0,
      };
    });

    const project: CutClipProject = {
      project_id: projectId,
      user_id: '00000000-0000-0000-0000-000000000001',
      title,
      category,
      status: 'uploading',
      edit_mode: 'hybrid_auto',
      quality_preset: qualityPreset,
      voice_settings: {
        preserve_original_voice: true,
        noise_reduction_strength: 0.75,
        de_reverb: true,
        target_lufs: -14.0,
        voiceover_language: 'en',
      },
      target_platforms: targetPlatforms,
      raw_clips: rawClips,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const aspect = category === 'long_form' ? '16:9' : '9:16';
    const blueprint = buildBlueprint({
      projectId,
      clip: rawClips[0],
      silences: [],
      words: [],
      faceTracks: [{ t: 0.0, x: 0.5, y: 0.35 }],
      whisperBackend: 'pending-upload',
      requestedCategory: category,
      qualityPreset,
      aspectRatio: aspect,
      version: 1,
      autoHook,
      autoCaptions,
    });

    let tlCursor = Number(blueprint.analysis_metadata.edited_duration_sec ?? 0.0);
    for (let i = 1; i < rawClips.length; i += 1) {
      const extraClip = rawClips[i];
      const dur = Math.max(0.2, extraClip.duration_sec);
      blueprint.timeline_segments.push({
        segment_id: `seg_clip_${String(i + 1).padStart(3, '0')}`,
        clip_id: extraClip.clip_id,
        is_hook: false,
        source_start_sec: 0.0,
        source_end_sec: dur,
        timeline_start_sec: Math.round(tlCursor * 1000) / 1000,
        timeline_end_sec: Math.round((tlCursor + dur) * 1000) / 1000,
        speed: 1.0,
        rotation_deg: 0,
        fine_rotate_deg: 0.0,
        flip_h: false,
        flip_v: false,
        reversed: false,
        crop_mode: 'fill',
        animation_in: 'none',
        volume: 1.0,
        clip_filter: null,
        clip_video_fx: null,
        mask_shape: 'none',
        mask_scale: 1.0,
        mask_invert: false,
        mask_feather: 0.0,
        mask_x_pct: 50.0,
        mask_y_pct: 50.0,
        mask_rotation_deg: 0.0,
        opacity: 1.0,
        fade_in_sec: 0.0,
        fade_out_sec: 0.0,
        crop_focal_point: { x: 0.5, y: 0.35 },
        zoom_keyframes: [{ at_sec: 0.0, scale: 1.15, easing: 'punch' }],
        transition_in: 'crossfade_100ms',
        sfx_cue: null,
        b_roll_overlay: null,
        excluded_by_user: false,
      });
      tlCursor = Math.round((tlCursor + dur) * 1000) / 1000;
    }

    blueprint.analysis_metadata.edited_duration_sec = Math.round(tlCursor * 1000) / 1000;
    project.detected_category = blueprint.profile.category;
    project.active_blueprint_id = blueprint.blueprint_id;
    store.saveProject(project);
    store.saveBlueprint(blueprint);

    return {
      project: store.withComputedDuration(project, blueprint),
      blueprint,
    };
  });

  app.post('/api/projects/:projectId/clips/:clipId', async (req, reply) => {
    const { projectId, clipId } = req.params as { projectId: string; clipId: string };
    const existingProject = store.getProject(projectId);
    if (!existingProject) {
      return reply.code(404).send({ detail: 'Project not found.' });
    }
    const targetClipDef = existingProject.raw_clips.find(c => c.clip_id === clipId);
    if (!targetClipDef) {
      return reply.code(404).send({ detail: 'Clip slot not found in project.' });
    }

    const safeName = path.basename(targetClipDef.filename || `${clipId}.mp4`);
    const rawPath = path.join(store.rawDir(projectId), safeName);
    let received = false;

    if (typeof req.isMultipart === 'function' && req.isMultipart()) {
      const parts = req.parts();
      for await (const part of parts) {
        if (part.type === 'file') {
          await pipeline(
            part.file,
            fs.createWriteStream(rawPath, { highWaterMark: 4 * 1024 * 1024 }),
          );
          received = true;
        }
      }
    } else {
      const bodyStream =
        (req.body as NodeJS.ReadableStream | undefined) ?? req.raw;
      if (bodyStream && typeof (bodyStream as NodeJS.ReadableStream).pipe === 'function') {
        await pipeline(
          bodyStream,
          fs.createWriteStream(rawPath, { highWaterMark: 4 * 1024 * 1024 }),
        );
        received = true;
      }
    }

    if (!received || !fs.existsSync(rawPath) || fs.statSync(rawPath).size === 0) {
      return reply.code(422).send({ detail: 'Video clip file is required.' });
    }

    const { ffmpegBin, ffprobeBin } = resolveFfmpegBinaries();
    let mediaPath = rawPath;
    if (isImageFilePath(rawPath)) {
      const convertedPath = path.join(store.projectDir(projectId), `${clipId}_photo.mp4`);
      await convertImageToVideoClip(rawPath, convertedPath, ffmpegBin, 3.0);
      mediaPath = convertedPath;
    }
    const meta = await probeVideo(mediaPath, ffmpegBin, ffprobeBin);

    const updatedResult = await withProjectLock(projectId, () => {
      const proj = store.getProject(projectId);
      const bp = store.getActiveBlueprint(projectId);
      if (!proj) return null;

      let clip = proj.raw_clips.find(c => c.clip_id === clipId);
      let isNewAppend = false;
      if (!clip) {
        if (!clipId.startsWith('add_')) return null;
        isNewAppend = true;
        clip = {
          clip_id: clipId,
          filename: safeName,
          uri: mediaPath,
          proxy_uri: mediaPath,
          duration_sec: meta.duration_sec,
          width: meta.width,
          height: meta.height,
          fps: meta.fps,
        };
        proj.raw_clips.push(clip);
      } else {
        clip.uri = mediaPath;
        clip.proxy_uri = mediaPath;
        clip.duration_sec = meta.duration_sec;
        clip.width = meta.width;
        clip.height = meta.height;
        clip.fps = meta.fps;
      }

      if (bp) {
        if (isNewAppend) {
          const lastSeg = bp.timeline_segments[bp.timeline_segments.length - 1];
          const tStart = lastSeg ? lastSeg.timeline_end_sec : 0;
          const dur = Math.max(0.2, meta.duration_sec);
          bp.timeline_segments.push(
            TimelineSegmentSchema.parse({
              segment_id: `seg_${clipId}`,
              clip_id: clipId,
              source_start_sec: 0,
              source_end_sec: dur,
              timeline_start_sec: Number(tStart.toFixed(3)),
              timeline_end_sec: Number((tStart + dur).toFixed(3)),
            }),
          );
        } else {
          const segsForClip = bp.timeline_segments.filter(s => s.clip_id === clipId && !s.is_hook);
          if (segsForClip.length === 1 && segsForClip[0].source_start_sec === 0) {
            segsForClip[0].source_end_sec = Math.max(0.2, meta.duration_sec);
          }
          const hookSeg = bp.timeline_segments.find(s => s.clip_id === clipId && s.is_hook);
          if (hookSeg && hookSeg.source_end_sec > meta.duration_sec) {
            hookSeg.source_end_sec = Math.max(0.2, Math.min(3.0, meta.duration_sec));
          }
        }
        const recalc = recalculateTimelineFromWords(bp);
        store.saveBlueprint(recalc);
      }

      const allUploaded = proj.raw_clips.every(c => Boolean(c.uri));
      if (allUploaded) {
        proj.status = 'ready_for_review';
      }
      proj.updated_at = new Date().toISOString();
      store.saveProject(proj);

      return {
        clip,
        project_status: proj.status,
        blueprint: store.getActiveBlueprint(projectId),
        allUploaded,
      };
    });

    if (!updatedResult) {
      return reply.code(404).send({ detail: 'Project or clip not found.' });
    }

    // Serialized low-priority proxy generation only for >1080p/4K or non-MP4 clips
    if (Math.max(meta.width, meta.height) > 1920 || path.extname(mediaPath).toLowerCase() !== '.mp4') {
      const pdir = store.projectDir(projectId);
      scheduleSerializedProxyTask(async () => {
        if (isClosing || !fs.existsSync(mediaPath)) return;
        const finalProxy = path.join(pdir, `${clipId}_proxy.mp4`);
        const tmpProxy = path.join(pdir, `${clipId}_proxy.tmp.mp4`);
        if (!fs.existsSync(finalProxy)) {
          await generateProxyVideo(mediaPath, tmpProxy, ffmpegBin);
          if (!isClosing && fs.existsSync(tmpProxy)) {
            fs.renameSync(tmpProxy, finalProxy);
          } else {
            fs.rmSync(tmpProxy, { force: true });
            return;
          }
        }
        await withProjectLock(projectId, () => {
          const latest = store.getProject(projectId);
          if (!latest || isClosing) return;
          const match = latest.raw_clips.find(rc => rc.clip_id === clipId);
          if (match) {
            match.proxy_uri = finalProxy;
            store.saveProject(latest);
          }
        });
      });
    }

    return {
      clip: updatedResult.clip,
      project_status: updatedResult.project_status,
      blueprint: updatedResult.blueprint,
    };
  });

  app.post('/api/projects', async (req, reply) => {
    const projectId = crypto.randomUUID();
    const { ffmpegBin, ffprobeBin } = resolveFfmpegBinaries();
    const fields: Record<string, string> = {};

    const parts = req.parts();
    const pendingFiles: Array<{ clipId: string; safeName: string; rawPath: string }> = [];
    let idx = 0;
    for await (const part of parts) {
      if (part.type === 'file') {
        idx += 1;
        const clipId = `clip_${String(idx).padStart(3, '0')}`;
        let rawName = path.basename(part.filename || 'upload.mp4');
        const ext = path.extname(rawName).toLowerCase();
        if (!ext || ext === '.null') {
          const stem = path.basename(rawName, ext) || 'upload';
          rawName = `${stem}.mp4`;
        }
        const safeName = `${String(idx).padStart(3, '0')}_${rawName}`;
        const rawPath = path.join(store.rawDir(projectId), safeName);
        await pipeline(part.file, fs.createWriteStream(rawPath, { highWaterMark: 1024 * 1024 }));
        pendingFiles.push({ clipId, safeName, rawPath });
      } else {
        fields[part.fieldname] = String(part.value ?? '');
      }
    }

    if (!pendingFiles.length) {
      store.deleteProject(projectId);
      return reply.code(422).send({ detail: 'At least one video file is required.' });
    }

    const savedClips = await mapWithConcurrency(pendingFiles, 4, async item => {
      let mediaPath = item.rawPath;
      if (isImageFilePath(item.rawPath)) {
        const convertedPath = path.join(path.dirname(item.rawPath), `${item.clipId}_photo.mp4`);
        await convertImageToVideoClip(item.rawPath, convertedPath, ffmpegBin, 3.0);
        mediaPath = convertedPath;
      }
      const meta = await probeVideo(mediaPath, ffmpegBin, ffprobeBin);
      return {
        clip_id: item.clipId,
        filename: item.safeName,
        uri: mediaPath,
        proxy_uri: mediaPath,
        duration_sec: meta.duration_sec,
        width: meta.width,
        height: meta.height,
        fps: meta.fps,
      };
    });

    const title = (fields.title || 'Untitled CutClip Project').slice(0, 200);
    const category = ContentCategorySchema.catch('auto_detect').parse(fields.category);
    const qualityPreset = QualityPresetSchema.catch('1080p_60fps').parse(fields.quality_preset);
    const targetPlatformsRaw =
      fields.target_platforms || 'youtube_shorts,instagram_reels,facebook_reels';
    const parsedPlatforms = targetPlatformsRaw
      .split(',')
      .map(p => p.trim())
      .filter(Boolean)
      .map(p => TargetPlatformSchema.safeParse(p))
      .filter((r): r is { success: true; data: TargetPlatform } => r.success)
      .map(r => r.data);
    const targetPlatforms: TargetPlatform[] = parsedPlatforms.length
      ? parsedPlatforms
      : ['youtube_shorts'];
    const autoHook = parseBooleanForm(fields.auto_hook, true);
    const autoCaptions = parseBooleanForm(fields.auto_captions, true);

    const project: CutClipProject = {
      project_id: projectId,
      user_id: '00000000-0000-0000-0000-000000000001',
      title,
      category,
      status: 'draft',
      edit_mode: 'hybrid_auto',
      quality_preset: qualityPreset,
      voice_settings: {
        preserve_original_voice: true,
        noise_reduction_strength: 0.75,
        de_reverb: true,
        target_lufs: -14.0,
        voiceover_language: 'en',
      },
      target_platforms: targetPlatforms,
      raw_clips: savedClips,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    store.saveProject(project);
    const blueprint = await runAnalysis({
      project,
      isDemo: false,
      autoHook,
      autoCaptions,
    });

    return {
      project: store.getProject(projectId, true),
      blueprint,
    };
  });

  app.get('/api/projects/:projectId', async (req, reply) => {
    const { projectId } = req.params as { projectId: string };
    const project = store.getProject(projectId, true);
    if (!project) {
      return reply.code(404).send({ detail: 'Project not found.' });
    }
    const blueprint = store.getActiveBlueprint(projectId);
    const jobs = store.listJobs(projectId);
    return { project, blueprint, jobs };
  });

  app.delete('/api/projects/:projectId', async (req, reply) => {
    const { projectId } = req.params as { projectId: string };
    const deleted = store.deleteProject(projectId);
    if (!deleted) {
      return reply.code(404).send({ detail: 'Project not found.' });
    }
    return { deleted: true, project_id: projectId };
  });

  app.post('/api/projects/:projectId/analyze', async (req, reply) => {
    const { projectId } = req.params as { projectId: string };
    const project = store.getProject(projectId);
    if (!project) {
      return reply.code(404).send({ detail: 'Project not found.' });
    }
    const blueprint = await runAnalysis({
      project,
      isDemo: false,
      syncAudioAnalysis: true,
    });
    return {
      project: store.getProject(projectId),
      blueprint,
    };
  });

  app.put('/api/projects/:projectId/blueprint', async (req, reply) => {
    const { projectId } = req.params as { projectId: string };
    const project = store.getProject(projectId);
    if (!project) {
      return reply.code(404).send({ detail: 'Project not found.' });
    }
    const parsed = CompositionBlueprintSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(422).send({ detail: parsed.error.message });
    }
    const existing = store.getActiveBlueprint(projectId);
    const nextBp: CompositionBlueprint = {
      ...parsed.data,
      project_id: projectId,
      version: existing ? existing.version + 1 : 1,
    };
    const recalculated = recalculateTimelineFromWords(nextBp);
    store.saveBlueprint(recalculated);

    project.active_blueprint_id = recalculated.blueprint_id;
    project.updated_at = new Date().toISOString();
    store.saveProject(project);
    return { blueprint: recalculated };
  });

  app.post('/api/projects/:projectId/render', async (req, reply) => {
    const { projectId } = req.params as { projectId: string };
    const { sync } = req.query as { sync?: string };
    const isSync = parseBooleanForm(sync, false);

    const project = store.getProject(projectId);
    const blueprint = store.getActiveBlueprint(projectId);
    if (!project || !blueprint) {
      return reply.code(404).send({ detail: 'Project or active blueprint not found.' });
    }

    const parsed = RenderRequestSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      return reply.code(422).send({ detail: parsed.error.message });
    }
    const payload = parsed.data;
    const platforms = payload.platforms?.length ? payload.platforms : project.target_platforms;
    const quality = payload.quality_preset ?? project.quality_preset;
    const codec = payload.codec ?? 'h264';
    const bitrateTier = payload.bitrate_tier ?? 'high';

    if (payload.enforce_plan) {
      const effectivePlan = payload.plan_id ?? store.getActivePlan();
      const errMsg = checkRenderPlanEntitlements(
        effectivePlan,
        payload.resolution_tier,
        payload.fps,
        codec,
        bitrateTier,
      );
      if (errMsg) {
        return reply.code(403).send({ detail: errMsg });
      }
    }

    const createdJobs: RenderJob[] = [];
    for (const platform of platforms) {
      const aspect = payload.aspect_ratio || platformAspectRatio(platform);
      const [w, h, fps] = canvasDimensions(
        quality,
        aspect,
        payload.resolution_tier,
        payload.fps,
      );
      const job: RenderJob = {
        job_id: crypto.randomUUID(),
        project_id: projectId,
        blueprint_id: blueprint.blueprint_id,
        platform,
        aspect_ratio: aspect,
        resolution: `${w}x${h}`,
        fps,
        codec,
        bitrate_tier: bitrateTier,
        status: 'queued',
        progress_pct: 0,
        created_at: new Date().toISOString(),
      };
      store.saveJob(job);
      createdJobs.push(job);
    }

    project.status = 'rendering';
    project.updated_at = new Date().toISOString();
    store.saveProject(project);

    const jobIds = createdJobs.map(j => j.job_id);
    if (isSync) {
      await executeRenderJobs({
        projectId,
        jobIds,
        qualityPreset: quality,
        resolutionTier: payload.resolution_tier,
        fpsOverride: payload.fps,
        codec,
        bitrateTier,
        aspectOverride: payload.aspect_ratio,
      });
      const idSet = new Set(jobIds);
      return {
        jobs: store.listJobs(projectId).filter(j => idSet.has(j.job_id)),
      };
    }

    setImmediate(() => {
      void executeRenderJobs({
        projectId,
        jobIds,
        qualityPreset: quality,
        resolutionTier: payload.resolution_tier,
        fpsOverride: payload.fps,
        codec,
        bitrateTier,
        aspectOverride: payload.aspect_ratio,
      });
    });

    return { jobs: createdJobs };
  });

  app.get('/api/projects/:projectId/jobs', async req => {
    const { projectId } = req.params as { projectId: string };
    return { jobs: store.listJobs(projectId) };
  });

  app.get('/api/projects/:projectId/media/proxy/:clipId', async (req, reply) => {
    const { projectId, clipId } = req.params as { projectId: string; clipId: string };
    const project = store.getProject(projectId);
    if (!project) return reply.code(404).send({ detail: 'Project not found.' });
    const clip = project.raw_clips.find(c => c.clip_id === clipId);
    const target = clip?.proxy_uri || clip?.uri;
    if (!clip || !target) return reply.code(404).send({ detail: 'Clip media not found.' });
    if (!fs.existsSync(target)) {
      return reply.code(404).send({ detail: 'Media file missing on disk.' });
    }
    return sendFileWithRange(req, reply, target, 'video/mp4', path.basename(target));
  });

  app.get('/api/projects/:projectId/media/frame/:clipId', async (req, reply) => {
    const { projectId, clipId } = req.params as { projectId: string; clipId: string };
    const { t } = req.query as { t?: string };
    const sec = Math.max(0.0, Number.parseFloat(t ?? '0.5') || 0.5);
    const project = store.getProject(projectId);
    if (!project) return reply.code(404).send({ detail: 'Project not found.' });
    const clip = project.raw_clips.find(c => c.clip_id === clipId);
    const target = clip?.proxy_uri || clip?.uri;
    if (!clip || !target || !fs.existsSync(target)) {
      return reply.code(404).send({ detail: 'Clip media not found.' });
    }

    const thumbsDir = store.thumbsDir(projectId);
    const bucket = Math.round(sec * 10);
    const cachePath = path.join(thumbsDir, `${path.basename(clipId)}_${bucket}.jpg`);
    if (fs.existsSync(cachePath)) {
      reply.header('Content-Type', 'image/jpeg');
      reply.header('Cache-Control', 'public, max-age=3600');
      return reply.send(await fs.promises.readFile(cachePath));
    }

    const { ffmpegBin } = resolveFfmpegBinaries();
    try {
      const jpgBuf = await extractThumbnailJpeg(target, sec, ffmpegBin);
      await fs.promises.writeFile(cachePath, jpgBuf);
      reply.header('Content-Type', 'image/jpeg');
      reply.header('Cache-Control', 'public, max-age=3600');
      return reply.send(jpgBuf);
    } catch {
      return reply.code(422).send({ detail: 'Unable to extract video frame yet.' });
    }
  });

  app.get('/api/audio/library/:trackId', async (req, reply) => {
    const { trackId } = req.params as { trackId: string };
    const cleanId = path.basename(trackId, path.extname(trackId));
    const wavPath = ensureMusicPreviewWav(store.audioCacheDir(), cleanId);
    reply.header('Cache-Control', 'public, max-age=3600');
    return sendFileWithRange(req, reply, wavPath, 'audio/wav', `${cleanId}.wav`);
  });

  app.get('/api/audio/sfx/:sfxId', async (req, reply) => {
    const { sfxId } = req.params as { sfxId: string };
    const cleanId = path.basename(sfxId, path.extname(sfxId));
    const wavPath = ensureSfxPreviewWav(store.audioCacheDir(), cleanId);
    reply.header('Cache-Control', 'public, max-age=3600');
    return sendFileWithRange(req, reply, wavPath, 'audio/wav', `${cleanId}.wav`);
  });

  app.post('/api/projects/:projectId/audio', async (req, reply) => {
    const { projectId } = req.params as { projectId: string };
    const project = store.getProject(projectId);
    if (!project) return reply.code(404).send({ detail: 'Project not found.' });

    let kind = 'music';
    let origName = 'audio.m4a';
    let savedPath = '';

    const parts = req.parts();
    for await (const part of parts) {
      if (part.type === 'file') {
        origName = path.basename(part.filename || 'audio.m4a');
        let ext = path.extname(origName).toLowerCase();
        if (!['.mp3', '.m4a', '.aac', '.wav', '.ogg', '.flac', '.mp4'].includes(ext)) {
          ext = '.m4a';
        }
        const assetId = `aud_${kind}_${crypto.randomUUID().replace(/-/g, '').slice(0, 8)}`;
        const storedName = `${assetId}${ext}`;
        const dest = path.join(store.audioDir(projectId), storedName);
        await pipeline(part.file, fs.createWriteStream(dest));
        savedPath = dest;
      } else if (part.fieldname === 'kind') {
        kind = String(part.value || 'music').replace(/[^a-zA-Z0-9_-]/g, '') || 'music';
      }
    }

    if (!savedPath) {
      return reply.code(422).send({ detail: 'Audio file is required.' });
    }

    // Rename if kind arrived after file in multipart stream
    const currentBase = path.basename(savedPath);
    let storedName = currentBase;
    let assetId = path.basename(currentBase, path.extname(currentBase));
    if (!currentBase.startsWith(`aud_${kind}_`)) {
      const ext = path.extname(currentBase);
      assetId = `aud_${kind}_${crypto.randomUUID().replace(/-/g, '').slice(0, 8)}`;
      storedName = `${assetId}${ext}`;
      const renamedPath = path.join(store.audioDir(projectId), storedName);
      fs.renameSync(savedPath, renamedPath);
      savedPath = renamedPath;
    }

    const { ffmpegBin, ffprobeBin } = resolveFfmpegBinaries();
    let dur = 0.0;
    try {
      const meta = await probeVideo(savedPath, ffmpegBin, ffprobeBin);
      dur = Math.round(meta.duration_sec * 100) / 100;
    } catch {
      dur = 0.0;
    }

    return {
      asset_id: assetId,
      filename: origName,
      stored_name: storedName,
      audio_url: `/api/projects/${projectId}/audio/${storedName}`,
      duration_sec: dur,
    };
  });

  app.post('/api/projects/:projectId/audio/tts', async (req, reply) => {
    const { projectId } = req.params as { projectId: string };
    const project = store.getProject(projectId);
    if (!project) return reply.code(404).send({ detail: 'Project not found.' });

    const body = (req.body || {}) as { text?: string; voice_id?: string; rate?: number };
    const cleanText = (body.text || 'Check this out in sixty frames per second').trim().slice(0, 260);
    const voiceMap: Record<string, string> = {
      nova: 'Samantha',
      atlas: 'Daniel',
      aria: 'Karen',
      echo: 'Alex',
      orion: 'Ralph',
    };
    const voiceName = voiceMap[(body.voice_id || 'nova').toLowerCase()] || 'Samantha';
    const wpm = Math.max(130, Math.min(240, Math.round(175 * Math.max(0.75, Math.min(1.4, Number(body.rate ?? 1.0) || 1.0)))));
    const assetId = `aud_tts_${crypto.randomUUID().replace(/-/g, '').slice(0, 8)}`;
    const storedName = `${assetId}.wav`;
    const outPath = path.join(store.audioDir(projectId), storedName);

    let generated = false;
    if (process.platform === 'darwin' && fs.existsSync('/usr/bin/say')) {
      try {
        const execFileAsync = promisify(execFile);
        await execFileAsync(
          '/usr/bin/say',
          ['-v', voiceName, '-r', String(wpm), '-o', outPath, '--data-format=LEI16@22050', cleanText],
          { timeout: 12000 },
        );
        generated = fs.existsSync(outPath) && fs.statSync(outPath).size > 256;
      } catch {
        generated = false;
      }
    }
    if (!generated) {
      const fallbackWav = ensureSfxPreviewWav(store.audioCacheDir(), 'magic_chime');
      fs.copyFileSync(fallbackWav, outPath);
    }

    const { ffmpegBin, ffprobeBin } = resolveFfmpegBinaries();
    let dur = Math.max(1.2, Math.min(25, cleanText.split(/\s+/).length * 0.45));
    try {
      const meta = await probeVideo(outPath, ffmpegBin, ffprobeBin);
      if (meta.duration_sec > 0.2) dur = Math.round(meta.duration_sec * 100) / 100;
    } catch {
      // Keep estimated duration
    }

    return {
      asset_id: assetId,
      stored_name: storedName,
      audio_url: `/api/projects/${projectId}/audio/${storedName}`,
      duration_sec: dur,
      voice: voiceName,
      text: cleanText,
    };
  });

  app.get('/api/projects/:projectId/audio/:filename', async (req, reply) => {
    const { projectId, filename } = req.params as { projectId: string; filename: string };
    const safeName = path.basename(filename);
    const target = path.join(store.audioDir(projectId), safeName);
    if (!fs.existsSync(target)) {
      return reply.code(404).send({ detail: 'Audio file not found.' });
    }
    const ext = path.extname(target).toLowerCase();
    const mime =
      ext === '.wav' ? 'audio/wav' : ext === '.mp3' ? 'audio/mpeg' : 'audio/mp4';
    return sendFileWithRange(req, reply, target, mime, safeName);
  });

  app.get('/api/projects/:projectId/media/render/:filename', async (req, reply) => {
    const { projectId, filename } = req.params as { projectId: string; filename: string };
    const safeName = path.basename(filename);
    const target = path.join(store.rendersDir(projectId), safeName);
    if (!fs.existsSync(target)) {
      return reply.code(404).send({ detail: 'Rendered file not found.' });
    }
    return sendFileWithRange(req, reply, target, 'video/mp4', safeName);
  });

  return app;
}
