import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { createApp } from '../src/app.js';
import { ensureSfxPreviewWav } from '../src/audioSynth.js';
import {
  buildBlueprint,
  canvasDimensions,
  recalculateTimelineFromWords,
} from '../src/director.js';
import {
  generateDemoVideo,
  resolveFfmpegBinaries,
  runCmd,
} from '../src/mediaPipeline.js';
import type { RawClipAsset } from '../src/models.js';
import { buildAssSubtitles } from '../src/renderer.js';

function makeTempDir(prefix: string): string {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function buildMultipartBody(
  parts: Array<
    | { name: string; value: string }
    | { name: string; filename: string; contentType: string; content: Buffer }
  >,
): { body: Buffer; contentType: string } {
  const boundary = `----CutClipBoundary${Date.now().toString(16)}`;
  const chunks: Buffer[] = [];
  for (const part of parts) {
    chunks.push(Buffer.from(`--${boundary}\r\n`));
    if ('filename' in part) {
      chunks.push(
        Buffer.from(
          `Content-Disposition: form-data; name="${part.name}"; filename="${part.filename}"\r\n` +
            `Content-Type: ${part.contentType}\r\n\r\n`,
        ),
      );
      chunks.push(part.content);
      chunks.push(Buffer.from('\r\n'));
    } else {
      chunks.push(
        Buffer.from(`Content-Disposition: form-data; name="${part.name}"\r\n\r\n${part.value}\r\n`),
      );
    }
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));
  return {
    body: Buffer.concat(chunks),
    contentType: `multipart/form-data; boundary=${boundary}`,
  };
}

test('dancing niche disables silence cutting', () => {
  const clip: RawClipAsset = {
    clip_id: 'c1',
    filename: 'dance.mp4',
    uri: '/tmp/dance.mp4',
    duration_sec: 12.0,
    width: 1080,
    height: 1920,
    fps: 60.0,
  };
  const bp = buildBlueprint({
    projectId: 'p1',
    clip,
    silences: [
      [2.0, 4.0],
      [7.0, 8.5],
    ],
    words: [],
    faceTracks: [],
    whisperBackend: 'none',
    requestedCategory: 'dancing',
    qualityPreset: '4k_60fps',
  });
  assert.equal(bp.profile.category, 'dancing');
  assert.equal(bp.profile.pacing_style, 'beat_synced');
  assert.equal(bp.analysis_metadata.silences_removed_count, 0);
});

test('text-based word deletion excludes segment and updates Facebook ASS captions', () => {
  const clip: RawClipAsset = {
    clip_id: 'c1',
    filename: 'vlog.mp4',
    uri: '/tmp/vlog.mp4',
    duration_sec: 8.0,
    width: 1080,
    height: 1920,
    fps: 30.0,
  };
  const bp = buildBlueprint({
    projectId: 'p2',
    clip,
    silences: [[2.0, 4.0]],
    words: [
      { word_id: 'w1', text: 'First', start_sec: 0.2, end_sec: 0.8, emphasis: false, color_hex: '#FFFFFF', deleted: false },
      { word_id: 'w2', text: 'take', start_sec: 0.9, end_sec: 1.5, emphasis: false, color_hex: '#FFFFFF', deleted: false },
      { word_id: 'w3', text: 'Actual', start_sec: 4.2, end_sec: 4.8, emphasis: false, color_hex: '#FFFFFF', deleted: false },
      { word_id: 'w4', text: 'amazing', start_sec: 4.9, end_sec: 5.5, emphasis: false, color_hex: '#FFFFFF', deleted: false },
    ],
    faceTracks: [],
    whisperBackend: 'test',
    requestedCategory: 'mini_vlog',
    qualityPreset: '1080p_30fps',
  });

  for (const w of bp.captions.words) {
    if (w.word_id === 'w1' || w.word_id === 'w2') w.deleted = true;
  }

  const updated = recalculateTimelineFromWords(bp);
  const seg001 = updated.timeline_segments.find(s => s.segment_id === 'seg_001');
  assert.equal(seg001?.excluded_by_user, true);

  const ass = buildAssSubtitles(updated, 'facebook_reels', 1080, 1920);
  assert.equal(ass.includes('First'), false);
  assert.equal(ass.includes('AMAZING'), true);
  assert.equal(ass.includes(',3,'), true);
});

test('canvas dimensions support all aspect ratios', () => {
  assert.deepEqual(canvasDimensions('4k_60fps', '1:1').slice(0, 2), [2160, 2160]);
  assert.deepEqual(canvasDimensions('1080p_30fps', '4:3').slice(0, 2), [1440, 1080]);
  assert.deepEqual(canvasDimensions('1080p_30fps', '3:4').slice(0, 2), [1080, 1440]);
  assert.deepEqual(canvasDimensions('1080p_30fps', '21:9').slice(0, 2), [1920, 822]);
  assert.deepEqual(canvasDimensions('720p_30fps', '2.35:1').slice(0, 2), [1280, 544]);
});

test('demo analyze, edit, and sync render with HTTP Range support', async () => {
  const tmpDir = makeTempDir('cutclip_ts_demo_');
  const app = createApp({ dataDir: tmpDir });
  try {
    const res = await app.inject({
      method: 'POST',
      url: '/api/projects/demo',
      payload: {
        title: 'Test Cooking Demo',
        category: 'cooking_food',
        quality_preset: '1080p_30fps',
        target_platforms: ['youtube_shorts', 'facebook_reels'],
      },
    });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    const projectId = body.project.project_id as string;
    const bp = body.blueprint;
    assert.equal(bp.profile.category, 'cooking_food');
    assert.equal(bp.analysis_metadata.silences_removed_count, 2);
    assert.ok(bp.captions.words.length > 0);

    bp.captions.words[0].deleted = true;
    const putRes = await app.inject({
      method: 'PUT',
      url: `/api/projects/${projectId}/blueprint`,
      payload: bp,
    });
    assert.equal(putRes.statusCode, 200);
    assert.equal(putRes.json().blueprint.version, 2);

    const renderRes = await app.inject({
      method: 'POST',
      url: `/api/projects/${projectId}/render?sync=true`,
      payload: { platforms: ['youtube_shorts', 'facebook_reels'] },
    });
    assert.equal(renderRes.statusCode, 200);
    const jobs = renderRes.json().jobs as Array<{
      status: string;
      file_size_bytes: number;
      download_url: string;
    }>;
    assert.equal(jobs.length, 2);
    for (const job of jobs) {
      assert.equal(job.status, 'completed');
      assert.ok(job.file_size_bytes > 10000);
      const dl = await app.inject({ method: 'GET', url: job.download_url });
      assert.equal(dl.statusCode, 200);
      assert.equal(dl.headers['content-type'], 'video/mp4');
      assert.equal(dl.headers['accept-ranges'], 'bytes');

      // Verify byte-range request (required by iOS AVPlayer)
      const rangeRes = await app.inject({
        method: 'GET',
        url: job.download_url,
        headers: { range: 'bytes=0-1023' },
      });
      assert.equal(rangeRes.statusCode, 206);
      assert.equal(rangeRes.rawPayload.length, 1024);
    }
  } finally {
    await app.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('prompt-to-video, template preset, and custom FPS export', async () => {
  const tmpDir = makeTempDir('cutclip_ts_prompt_');
  const app = createApp({ dataDir: tmpDir });
  try {
    const res = await app.inject({
      method: 'POST',
      url: '/api/projects/prompt',
      payload: {
        prompt:
          'Stop burning garlic in olive oil. Toast it slowly on low heat. Save this 10-minute pasta trick.',
        duration_sec: 8.0,
        aspect_ratio: '9:16',
        category: 'auto_detect',
        quality_preset: '1080p_60fps',
        target_platforms: ['instagram_reels'],
      },
    });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    const projectId = body.project.project_id as string;
    assert.equal(body.blueprint.profile.category, 'cooking_food');
    assert.ok(body.blueprint.captions.words.length >= 8);

    const proxyRes = await app.inject({
      method: 'GET',
      url: `/api/projects/${projectId}/media/proxy/clip_prompt_001`,
    });
    assert.equal(proxyRes.statusCode, 200);
    assert.equal(proxyRes.headers['content-type'], 'video/mp4');

    const thumbRes = await app.inject({
      method: 'GET',
      url: `/api/projects/${projectId}/media/frame/clip_prompt_001?t=0.5`,
    });
    assert.equal(thumbRes.statusCode, 200);
    assert.equal(thumbRes.headers['content-type'], 'image/jpeg');

    const renderRes = await app.inject({
      method: 'POST',
      url: `/api/projects/${projectId}/render?sync=true`,
      payload: {
        platforms: ['instagram_reels'],
        resolution_tier: '720p',
        fps: 60,
        codec: 'h264',
        bitrate_tier: 'master',
        aspect_ratio: '9:16',
      },
    });
    assert.equal(renderRes.statusCode, 200);
    const job = renderRes.json().jobs[0];
    assert.equal(job.status, 'completed');
    assert.equal(job.resolution, '720x1280');
    assert.equal(job.fps, 60);
    assert.equal(job.bitrate_tier, 'master');

    const tplRes = await app.inject({
      method: 'POST',
      url: '/api/projects/prompt',
      payload: {
        prompt: 'Futuristic studio host breaks down 4K AI editing in three steps.',
        title: 'AI Workflow Breakdown',
        template_id: 'tech_host',
        duration_sec: 8.0,
        aspect_ratio: '16:9',
        category: 'corporate_explainer',
        quality_preset: '1080p_60fps',
        target_platforms: ['youtube_long'],
      },
    });
    assert.equal(tplRes.statusCode, 200);
    const tplBp = tplRes.json().blueprint;
    assert.ok(Math.abs(tplBp.analysis_metadata.edited_duration_sec - 8.0) <= 0.35);
    assert.equal(tplBp.timeline_segments.length, 3);
    assert.equal(tplBp.profile.color_lut, 'cyber_neon.cube');
    assert.equal(tplBp.profile.video_fx, 'neon_edge');
    assert.equal(tplBp.captions.template_id, 'neon_glow');
    assert.ok(tplBp.overlays.some((o: { overlay_id: string }) => o.overlay_id === 'ovl_tpl_01'));
  } finally {
    await app.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('multiclip upload stitching and silent extensionless upload', async () => {
  const tmpDir = makeTempDir('cutclip_ts_multi_');
  const app = createApp({ dataDir: path.join(tmpDir, 'store') });
  try {
    const { ffmpegBin } = resolveFfmpegBinaries();
    const clipA = path.join(tmpDir, 'clip_a.mp4');
    const clipB = path.join(tmpDir, 'clip_b.mp4');
    await generateDemoVideo(clipA, ffmpegBin);
    await generateDemoVideo(clipB, ffmpegBin);

    const mp = buildMultipartBody([
      { name: 'files', filename: 'clip_a.mp4', contentType: 'video/mp4', content: fs.readFileSync(clipA) },
      { name: 'files', filename: 'clip_b.mp4', contentType: 'video/mp4', content: fs.readFileSync(clipB) },
      { name: 'title', value: 'Multi Clip Vlog' },
      { name: 'category', value: 'mini_vlog' },
      { name: 'quality_preset', value: '1080p_30fps' },
      { name: 'target_platforms', value: 'youtube_shorts' },
    ]);

    const res = await app.inject({
      method: 'POST',
      url: '/api/projects',
      headers: { 'content-type': mp.contentType },
      payload: mp.body,
    });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.project.raw_clips.length, 2);
    assert.ok(body.project.raw_clips.every((c: { proxy_uri?: string }) => Boolean(c.proxy_uri)));
    const clipIds = new Set(
      body.blueprint.timeline_segments.map((s: { clip_id: string }) => s.clip_id),
    );
    assert.equal(clipIds.has('clip_001'), true);
    assert.equal(clipIds.has('clip_002'), true);

    const silentMp4 = path.join(tmpDir, 'silent_screen.mp4');
    await runCmd(ffmpegBin, [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=navy:s=720x1280:r=30:d=2.0',
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-pix_fmt',
      'yuv420p',
      silentMp4,
    ]);

    const mpSilent = buildMultipartBody([
      {
        name: 'files',
        filename: 'rn_image_picker_lib_temp_9981.null',
        contentType: 'video/mp4',
        content: fs.readFileSync(silentMp4),
      },
      { name: 'title', value: 'Silent Screen Clip' },
      { name: 'category', value: 'mini_vlog' },
      { name: 'quality_preset', value: '1080p_30fps' },
      { name: 'target_platforms', value: 'youtube_shorts' },
    ]);
    const silentRes = await app.inject({
      method: 'POST',
      url: '/api/projects',
      headers: { 'content-type': mpSilent.contentType },
      payload: mpSilent.body,
    });
    assert.equal(silentRes.statusCode, 200);
    const silentClip = silentRes.json().project.raw_clips[0];
    assert.equal(silentClip.filename.endsWith('.mp4'), true);
    assert.ok(silentClip.duration_sec >= 1.5);
  } finally {
    await app.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('audio synth streams, local audio upload, masks, PIP, and plan gating', async () => {
  const tmpDir = makeTempDir('cutclip_ts_audio_');
  const app = createApp({ dataDir: path.join(tmpDir, 'store') });
  try {
    const libRes = await app.inject({ method: 'GET', url: '/api/audio/library/lofi_indie_01.wav' });
    assert.equal(libRes.statusCode, 200);
    assert.equal(libRes.rawPayload.subarray(0, 4).toString('ascii'), 'RIFF');

    const sfxRes = await app.inject({ method: 'GET', url: '/api/audio/sfx/whoosh.wav' });
    assert.equal(sfxRes.statusCode, 200);
    assert.equal(sfxRes.rawPayload.subarray(0, 4).toString('ascii'), 'RIFF');

    const demo = (
      await app.inject({
        method: 'POST',
        url: '/api/projects/demo',
        payload: { title: 'Audio & FX Test' },
      })
    ).json();
    const projectId = demo.project.project_id as string;
    const bp = demo.blueprint;

    const localWav = ensureSfxPreviewWav(path.join(tmpDir, 'local_gen'), 'bass_drop');
    const mpAud = buildMultipartBody([
      { name: 'kind', value: 'music' },
      {
        name: 'file',
        filename: 'my_local_beat.wav',
        contentType: 'audio/wav',
        content: fs.readFileSync(localWav),
      },
    ]);
    const upRes = await app.inject({
      method: 'POST',
      url: `/api/projects/${projectId}/audio`,
      headers: { 'content-type': mpAud.contentType },
      payload: mpAud.body,
    });
    assert.equal(upRes.statusCode, 200);
    const upBody = upRes.json();
    assert.ok((upBody.audio_url as string).startsWith(`/api/projects/${projectId}/audio/`));

    bp.audio_mix.bg_music.audio_url = upBody.audio_url;
    bp.audio_mix.bg_music.is_local = true;
    bp.audio_mix.bg_music.track_title = 'my_local_beat';
    bp.audio_mix.bg_music.genre = 'Local Audio';
    bp.profile.fade_matte = 0.25;
    bp.profile.video_fx = 'cinema_bars';
    bp.canvas.frame_style = 'polaroid';
    bp.timeline_segments[0].mask_shape = 'linear';
    bp.timeline_segments[0].mask_invert = true;
    bp.timeline_segments[0].mask_feather = 4.0;
    bp.pip_overlays = [
      {
        pip_id: 'pip_01',
        label: 'PIP 1',
        shape: 'heart',
        animation: 'pop',
        x_pct: 74.0,
        y_pct: 22.0,
        scale: 1.1,
        opacity: 0.9,
        border_color: '#22d3ee',
        border_width: 3.0,
        rotation_deg: 15.0,
        flip_h: true,
        start_sec: 0.0,
        end_sec: 3.0,
      },
    ];
    bp.sfx_events = [
      { event_id: 'sfx_t1', sfx_id: 'whoosh', label: 'Whoosh', at_sec: 0.4, volume: 0.9 },
    ];

    const putRes = await app.inject({
      method: 'PUT',
      url: `/api/projects/${projectId}/blueprint`,
      payload: bp,
    });
    assert.equal(putRes.statusCode, 200);

    // Plan gating checks
    const plansRes = await app.inject({ method: 'GET', url: '/api/plans' });
    assert.equal(plansRes.statusCode, 200);
    assert.equal(plansRes.json().active_plan, 'free');

    const blockedRes = await app.inject({
      method: 'POST',
      url: `/api/projects/${projectId}/render?sync=true`,
      payload: {
        platforms: ['youtube_shorts'],
        resolution_tier: '4k',
        fps: 60,
        codec: 'h265',
        bitrate_tier: 'master',
        enforce_plan: true,
      },
    });
    assert.equal(blockedRes.statusCode, 403);

    const upPro = await app.inject({
      method: 'PUT',
      url: '/api/plan',
      payload: { plan_id: 'pro_studio' },
    });
    assert.equal(upPro.statusCode, 200);
    assert.equal(upPro.json().active_plan, 'pro_studio');

    const okRes = await app.inject({
      method: 'POST',
      url: `/api/projects/${projectId}/render?sync=true`,
      payload: {
        platforms: ['youtube_shorts'],
        resolution_tier: '720p',
        fps: 30,
        codec: 'h264',
        bitrate_tier: 'standard',
        enforce_plan: true,
      },
    });
    assert.equal(okRes.statusCode, 200);
    assert.equal(okRes.json().jobs[0].status, 'completed');
  } finally {
    await app.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('unlimited clip uploads (>12 clips) succeed and preserve exact selection order', async () => {
  const tmpDir = makeTempDir('cutclip_ts_unlimited_');
  const app = createApp({ dataDir: path.join(tmpDir, 'store') });
  try {
    const { ffmpegBin } = resolveFfmpegBinaries();
    const sampleMp4 = path.join(tmpDir, 'short.mp4');
    await runCmd(ffmpegBin, [
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=teal:s=360x640:r=24:d=0.6',
      '-c:v',
      'libx264',
      '-preset',
      'ultrafast',
      '-pix_fmt',
      'yuv420p',
      sampleMp4,
    ]);
    const clipBytes = fs.readFileSync(sampleMp4);

    // Upload 14 clips (previously capped at 12) with intentional reverse-alphabetical names
    // to verify exact selection/upload order is preserved rather than filename sorting.
    const parts: Array<
      | { name: string; value: string }
      | { name: string; filename: string; contentType: string; content: Buffer }
    > = [];
    const expectedOrder: string[] = [];
    for (let i = 14; i >= 1; i -= 1) {
      const fname = `clip_${String(i).padStart(2, '0')}.mp4`;
      expectedOrder.push(fname);
      parts.push({
        name: 'files',
        filename: fname,
        contentType: 'video/mp4',
        content: clipBytes,
      });
    }
    parts.push({ name: 'title', value: '14 Clip Ordered Project' });
    parts.push({ name: 'category', value: 'mini_vlog' });
    parts.push({ name: 'quality_preset', value: '720p_30fps' });
    parts.push({ name: 'target_platforms', value: 'youtube_shorts' });
    parts.push({ name: 'auto_hook', value: 'false' });

    const mp = buildMultipartBody(parts);
    const res = await app.inject({
      method: 'POST',
      url: '/api/projects',
      headers: { 'content-type': mp.contentType },
      payload: mp.body,
    });
    assert.equal(res.statusCode, 200);
    const body = res.json();
    assert.equal(body.project.raw_clips.length, 14);
    const uploadedNames = body.project.raw_clips.map((c: { filename: string }) =>
      c.filename.replace(/^\d+_/, ''),
    );
    assert.deepEqual(uploadedNames, expectedOrder);
    const segClipOrder = body.blueprint.timeline_segments.map(
      (s: { clip_id: string }) => s.clip_id,
    );
    assert.deepEqual(
      segClipOrder,
      Array.from({ length: 14 }, (_, idx) => `clip_${String(idx + 1).padStart(3, '0')}`),
    );
  } finally {
    await app.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('fast project init + parallel per-clip upload updates durations and renders cleanly', async () => {
  const tmpDir = makeTempDir('cutclip_ts_fast_init_');
  const app = createApp({ dataDir: path.join(tmpDir, 'store') });
  try {
    const { ffmpegBin } = resolveFfmpegBinaries();
    const clip1Path = path.join(tmpDir, 'clip_one.mp4');
    const clip2Path = path.join(tmpDir, 'clip_two.mp4');
    await generateDemoVideo(clip1Path, ffmpegBin);
    await generateDemoVideo(clip2Path, ffmpegBin);

    const initRes = await app.inject({
      method: 'POST',
      url: '/api/projects/init',
      payload: {
        title: 'Fast Parallel Sync Project',
        category: 'mini_vlog',
        quality_preset: '720p_30fps',
        target_platforms: ['youtube_shorts'],
        auto_hook: false,
        clips: [
          { filename: 'clip_one.mp4' },
          { filename: 'clip_two.mp4' },
        ],
      },
    });
    assert.equal(initRes.statusCode, 200);
    const initBody = initRes.json();
    assert.equal(initBody.project.status, 'uploading');
    assert.equal(initBody.project.raw_clips.length, 2);
    const projectId = initBody.project.project_id as string;

    const uploadClipMultipart = async (clipId: string, fname: string, filePath: string) => {
      const mp = buildMultipartBody([
        { name: 'file', filename: fname, contentType: 'video/mp4', content: fs.readFileSync(filePath) },
      ]);
      const upRes = await app.inject({
        method: 'POST',
        url: `/api/projects/${projectId}/clips/${clipId}`,
        headers: { 'content-type': mp.contentType },
        payload: mp.body,
      });
      assert.equal(upRes.statusCode, 200);
      return upRes.json();
    };

    const uploadClipBinary = async (clipId: string, fname: string, filePath: string) => {
      const upRes = await app.inject({
        method: 'POST',
        url: `/api/projects/${projectId}/clips/${clipId}`,
        headers: {
          'content-type': 'application/octet-stream',
          'x-cutclip-filename': fname,
        },
        payload: fs.readFileSync(filePath),
      });
      assert.equal(upRes.statusCode, 200);
      return upRes.json();
    };

    const [r1, r2] = await Promise.all([
      uploadClipMultipart('clip_001', 'clip_one.mp4', clip1Path),
      uploadClipBinary('clip_002', 'clip_two.mp4', clip2Path),
    ]);
    assert.ok(r1.clip.duration_sec > 8.5);
    assert.ok(r2.clip.duration_sec > 8.5);

    const fetched = (await app.inject({ method: 'GET', url: `/api/projects/${projectId}` })).json();
    assert.equal(fetched.project.status, 'ready_for_review');
    assert.ok(fetched.blueprint.analysis_metadata.edited_duration_sec > 17.0);

    const renderRes = await app.inject({
      method: 'POST',
      url: `/api/projects/${projectId}/render?sync=true`,
      payload: {
        platforms: ['youtube_shorts'],
        resolution_tier: '720p',
        fps: 30,
        codec: 'h264',
        bitrate_tier: 'standard',
      },
    });
    assert.equal(renderRes.statusCode, 200);
    assert.equal(renderRes.json().jobs[0].status, 'completed');
  } finally {
    await app.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});

test('GET /api/projects returns accurate total_duration_sec across multiple and speed-edited segments and handles broken frame requests cleanly', async () => {
  const tmpDir = makeTempDir('cutclip_ts_dur_');
  const app = createApp({ dataDir: path.join(tmpDir, 'store') });
  try {
    const { ffmpegBin } = resolveFfmpegBinaries();
    const c1 = path.join(tmpDir, 'c1.mp4');
    const c2 = path.join(tmpDir, 'c2.mp4');
    await Promise.all([
      runCmd(ffmpegBin, ['-y', '-f', 'lavfi', '-i', 'testsrc=size=320x568:rate=30:d=3.0', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', c1]),
      runCmd(ffmpegBin, ['-y', '-f', 'lavfi', '-i', 'testsrc=size=320x568:rate=30:d=4.0', '-c:v', 'libx264', '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', c2]),
    ]);
    const mp = buildMultipartBody([
      { name: 'files', filename: 'c1.mp4', contentType: 'video/mp4', content: fs.readFileSync(c1) },
      { name: 'files', filename: 'c2.mp4', contentType: 'video/mp4', content: fs.readFileSync(c2) },
      { name: 'title', value: 'Duration Check' },
      { name: 'category', value: 'mini_vlog' },
      { name: 'auto_hook', value: 'false' },
      { name: 'auto_captions', value: 'false' },
    ]);
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/projects',
      headers: { 'content-type': mp.contentType },
      payload: mp.body,
    });
    assert.equal(createRes.statusCode, 200);
    const created = createRes.json();
    assert.ok(created.project.total_duration_sec >= 6.5);

    // Double speed on second segment -> total_duration_sec must reflect edited speed duration (~5.0s, not c1's 3.0s)
    const bp = created.blueprint;
    bp.timeline_segments[1].speed = 2.0;
    const putRes = await app.inject({
      method: 'PUT',
      url: `/api/projects/${created.project.project_id}/blueprint`,
      payload: bp,
    });
    assert.equal(putRes.statusCode, 200);

    const listRes = await app.inject({ method: 'GET', url: '/api/projects' });
    assert.equal(listRes.statusCode, 200);
    const listed = listRes.json().projects.find(
      (p: { project_id: string }) => p.project_id === created.project.project_id,
    );
    assert.ok(listed);
    assert.ok(listed.total_duration_sec >= 4.7 && listed.total_duration_sec <= 5.4);

    // Generate AI Speech TTS WAV & render with clip-start animation_in (zoom_pop), bundled 3D .cube LUT & halo_bloom VFX
    const ttsRes = await app.inject({
      method: 'POST',
      url: `/api/projects/${created.project.project_id}/audio/tts`,
      payload: { text: 'Crystal clear studio edit', voice_id: 'nova', rate: 1.0 },
    });
    assert.equal(ttsRes.statusCode, 200);
    const ttsJson = ttsRes.json();
    assert.ok(ttsJson.audio_url.includes('/audio/aud_tts_'));

    bp.profile.color_lut = 'crystal_clear.cube';
    bp.profile.video_fx = 'halo_bloom';
    bp.profile.color_curve = { channel: 'r', shadows: 0.3, midtones: 0.55, highlights: 0.8 };
    bp.profile.filter_hsl = { hue_deg: 12, sat_boost: 1.15, luma_shift: 0.04 };
    bp.pip_overlays = [
      {
        pip_id: 'pip_key_test',
        label: 'Keyed Cam',
        shape: 'rounded',
        x_pct: 72,
        y_pct: 25,
        scale: 1.0,
        opacity: 1.0,
        chroma_key_hex: '#22c55e',
        blend_mode: 'normal',
        border_color: '#ffffff',
        border_width: 2,
        rotation_deg: 0,
        flip_h: false,
        flip_v: false,
        muted: true,
        shadow: true,
        start_sec: 0,
        end_sec: 2.5,
      },
    ];
    bp.canvas.background_blur = true;
    bp.canvas.background_blur_amount = 18;
    bp.canvas.background_padding = 10;
    bp.timeline_segments[0].animation_in = 'zoom_pop';
    bp.timeline_segments[1].animation_in = 'flash_in';
    bp.timeline_segments[1].transition_in = 'flash_beat';
    bp.timeline_segments.push({
      ...bp.timeline_segments[0],
      segment_id: 'seg_blank_test',
      is_hook: false,
      is_blank: true,
      source_start_sec: 0,
      source_end_sec: 1.0,
      timeline_start_sec: 5.0,
      timeline_end_sec: 6.0,
      speed: 1.0,
      volume: 0,
      animation_in: 'none',
      transition_in: 'hard_cut',
    });
    bp.sfx_events = [
      {
        event_id: 'tts_ev_1',
        sfx_id: 'ai_speech_tts',
        label: 'AI Speech #1',
        at_sec: 0.4,
        volume: 1.0,
        audio_url: ttsJson.audio_url,
        duration_sec: ttsJson.duration_sec,
      },
    ];
    const putLutRes = await app.inject({
      method: 'PUT',
      url: `/api/projects/${created.project.project_id}/blueprint`,
      payload: bp,
    });
    assert.equal(putLutRes.statusCode, 200);

    const renderRes = await app.inject({
      method: 'POST',
      url: `/api/projects/${created.project.project_id}/render?sync=true`,
      payload: {
        platforms: ['youtube_shorts'],
        resolution_tier: '720p',
        fps: 30,
        codec: 'h264',
        bitrate_tier: 'standard',
      },
    });
    assert.equal(renderRes.statusCode, 200);
    assert.equal(renderRes.json().jobs[0].status, 'completed');

    // Missing project frame must not crash or 500
    const badFrame = await app.inject({
      method: 'GET',
      url: `/api/projects/${created.project.project_id}/media/frame/nonexistent_clip`,
    });
    assert.equal(badFrame.statusCode, 404);
  } finally {
    await app.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
