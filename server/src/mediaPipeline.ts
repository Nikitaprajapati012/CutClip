import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { FaceTrackSample } from './director.js';
import type { CaptionWord } from './models.js';

const require = createRequire(import.meta.url);

export interface FfmpegBinaries {
  ffmpegBin: string;
  ffprobeBin: string | null;
}

export interface VideoProbeMeta {
  duration_sec: number;
  width: number;
  height: number;
  fps: number;
  has_audio: boolean;
}

function whichBinary(name: string): string | null {
  const cmd = process.platform === 'win32' ? 'where' : 'which';
  const res = spawnSync(cmd, [name], { encoding: 'utf-8' });
  if (res.status === 0 && res.stdout) {
    const first = res.stdout.trim().split(/\r?\n/)[0]?.trim();
    if (first && fs.existsSync(first)) return first;
  }
  return null;
}

let cachedFfmpegBinaries: FfmpegBinaries | null = null;
let cachedFfmpegEnvKey = '';

export function resolveFfmpegBinaries(): FfmpegBinaries {
  const envKey = `${process.env.CUTCLIP_FFMPEG_BIN || ''}|${process.env.CUTCLIP_FFPROBE_BIN || ''}`;
  if (cachedFfmpegBinaries && cachedFfmpegEnvKey === envKey) {
    return cachedFfmpegBinaries;
  }

  let ffmpegBin: string | null = process.env.CUTCLIP_FFMPEG_BIN || whichBinary('ffmpeg');
  let ffprobeBin: string | null = process.env.CUTCLIP_FFPROBE_BIN || whichBinary('ffprobe');

  if (!ffmpegBin) {
    try {
      const staticPath = require('ffmpeg-static') as string | null;
      if (staticPath && fs.existsSync(staticPath)) {
        ffmpegBin = staticPath;
      }
    } catch {
      // Ignore if ffmpeg-static unavailable
    }
  }

  if (!ffmpegBin) {
    const fallback = '/Users/nikita/.gemini/antigravity/scratch/bin/ffmpeg';
    if (fs.existsSync(fallback)) {
      ffmpegBin = fallback;
    }
  }

  if (!ffmpegBin) {
    throw new Error(
      'ffmpeg binary not found. Install ffmpeg or ensure ffmpeg-static is installed.',
    );
  }

  if (!ffprobeBin) {
    try {
      const ffprobeMod = require('ffprobe-static') as { path?: string } | null;
      if (ffprobeMod?.path && fs.existsSync(ffprobeMod.path)) {
        ffprobeBin = ffprobeMod.path;
      }
    } catch {
      // Ignore if ffprobe-static unavailable
    }
  }

  if (!ffprobeBin && ffmpegBin) {
    const sibling = path.join(
      path.dirname(ffmpegBin),
      process.platform === 'win32' ? 'ffprobe.exe' : 'ffprobe',
    );
    if (fs.existsSync(sibling)) {
      ffprobeBin = sibling;
    }
  }

  const resolved = { ffmpegBin, ffprobeBin };
  cachedFfmpegBinaries = resolved;
  cachedFfmpegEnvKey = envKey;
  return resolved;
}

export interface CmdResult {
  stdout: string;
  stderr: string;
  stdoutBuffer: Buffer;
}

export function runCmd(
  bin: string,
  args: string[],
  options?: { cwd?: string; allowNonZero?: boolean },
): Promise<CmdResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, {
      cwd: options?.cwd,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const outChunks: Buffer[] = [];
    const errChunks: Buffer[] = [];

    child.stdout.on('data', (chunk: Buffer) => outChunks.push(chunk));
    child.stderr.on('data', (chunk: Buffer) => errChunks.push(chunk));
    child.on('error', err => reject(err));
    child.on('close', code => {
      const stdoutBuffer = Buffer.concat(outChunks);
      const stdout = stdoutBuffer.toString('utf-8');
      const stderr = Buffer.concat(errChunks).toString('utf-8');
      if (code !== 0 && !options?.allowNonZero) {
        reject(
          new Error(`Command failed (${code}): ${bin} ${args.join(' ')}\n${stderr.trim()}`),
        );
        return;
      }
      resolve({ stdout, stderr, stdoutBuffer });
    });
  });
}

export async function probeVideo(
  videoPath: string,
  ffmpegBin: string,
  ffprobeBin: string | null,
): Promise<VideoProbeMeta> {
  if (ffprobeBin) {
    const { stdout } = await runCmd(ffprobeBin, [
      '-v',
      'quiet',
      '-probesize',
      '500000',
      '-analyzeduration',
      '500000',
      '-print_format',
      'json',
      '-show_format',
      '-show_streams',
      videoPath,
    ]);
    const data = JSON.parse(stdout) as {
      streams?: Array<{
        codec_type?: string;
        avg_frame_rate?: string;
        r_frame_rate?: string;
        duration?: string;
        width?: number;
        height?: number;
      }>;
      format?: { duration?: string };
    };
    const streams = data.streams ?? [];
    const vStream = streams.find(s => s.codec_type === 'video') ?? {};
    const hasAudio = streams.some(s => s.codec_type === 'audio');
    const fpsRaw = vStream.avg_frame_rate || vStream.r_frame_rate || '30/1';
    let fps = 30.0;
    if (fpsRaw.includes('/')) {
      const [nStr, dStr] = fpsRaw.split('/');
      const num = Number.parseInt(nStr, 10);
      const den = Number.parseInt(dStr, 10);
      if (Number.isFinite(num) && num > 0) {
        fps = Math.round((num / Math.max(den || 1, 1)) * 100) / 100;
      }
    } else {
      const parsed = Number.parseFloat(fpsRaw);
      if (Number.isFinite(parsed) && parsed > 0) fps = Math.round(parsed * 100) / 100;
    }
    if (fps <= 0 || fps > 240) fps = 30.0;

    const durVal = Number.parseFloat(String(data.format?.duration ?? vStream.duration ?? 0));
    const durationSec = Number.isFinite(durVal) ? Math.round(durVal * 1000) / 1000 : 0.0;

    return {
      duration_sec: durationSec,
      width: Number(vStream.width ?? 1080),
      height: Number(vStream.height ?? 1920),
      fps,
      has_audio: hasAudio,
    };
  }

  const { stderr } = await runCmd(ffmpegBin, ['-i', videoPath], { allowNonZero: true });
  const durMatch = /Duration:\s*(\d+):(\d+):(\d+\.\d+)/.exec(stderr);
  let duration = 0.0;
  if (durMatch) {
    duration =
      Number.parseInt(durMatch[1], 10) * 3600 +
      Number.parseInt(durMatch[2], 10) * 60 +
      Number.parseFloat(durMatch[3]);
  }
  const resMatch = /Video:.*?(\d{3,5})x(\d{3,5})/.exec(stderr);
  const width = resMatch ? Number.parseInt(resMatch[1], 10) : 1080;
  const height = resMatch ? Number.parseInt(resMatch[2], 10) : 1920;
  const fpsMatch = /(\d+(?:\.\d+)?)\s*fps/.exec(stderr);
  const fps = fpsMatch ? Number.parseFloat(fpsMatch[1]) : 30.0;
  const hasAudio = stderr.includes('Audio:');

  return {
    duration_sec: Math.round(duration * 1000) / 1000,
    width,
    height,
    fps,
    has_audio: hasAudio,
  };
}

export async function extractAudioWav(
  videoPath: string,
  wavPath: string,
  ffmpegBin: string,
): Promise<void> {
  await runCmd(ffmpegBin, [
    '-y',
    '-i',
    videoPath,
    '-vn',
    '-acodec',
    'pcm_s16le',
    '-ar',
    '16000',
    '-ac',
    '1',
    wavPath,
  ]);
}

export async function generateProxyVideo(
  videoPath: string,
  proxyPath: string,
  ffmpegBin: string,
): Promise<void> {
  await runCmd(ffmpegBin, [
    '-y',
    '-i',
    videoPath,
    '-vf',
    "scale='min(720,iw)':'min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-crf',
    '25',
    '-g',
    '30',
    '-threads',
    '2',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-movflags',
    '+faststart',
    proxyPath,
  ]);
}

const IMAGE_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.bmp',
  '.heic',
  '.heif',
]);

export function isImageFilePath(filePath: string): boolean {
  return IMAGE_EXTENSIONS.has(path.extname(filePath).toLowerCase());
}

export async function convertImageToVideoClip(
  imagePath: string,
  outMp4Path: string,
  ffmpegBin: string,
  durationSec = 3.0,
): Promise<void> {
  await runCmd(ffmpegBin, [
    '-y',
    '-loop',
    '1',
    '-i',
    imagePath,
    '-f',
    'lavfi',
    '-i',
    'anullsrc=channel_layout=stereo:sample_rate=44100',
    '-t',
    String(durationSec),
    '-vf',
    "scale='min(1920,iw)':'min(1920,ih)':force_original_aspect_ratio=decrease,pad=ceil(iw/2)*2:ceil(ih/2)*2",
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-crf',
    '22',
    '-pix_fmt',
    'yuv420p',
    '-r',
    '30',
    '-c:a',
    'aac',
    '-b:a',
    '128k',
    '-shortest',
    '-movflags',
    '+faststart',
    outMp4Path,
  ]);
}

export async function detectSilencesFfmpeg(
  wavPath: string,
  ffmpegBin: string,
  noiseDb = -35.0,
  minSilenceSec = 0.35,
): Promise<Array<[number, number]>> {
  const { stderr } = await runCmd(
    ffmpegBin,
    [
      '-i',
      wavPath,
      '-af',
      `silencedetect=noise=${noiseDb}dB:d=${minSilenceSec}`,
      '-f',
      'null',
      '-',
    ],
    { allowNonZero: true },
  );

  const silences: Array<[number, number]> = [];
  let currentStart: number | null = null;
  for (const line of stderr.split(/\r?\n/)) {
    const startM = /silence_start:\s*([\d.]+)/.exec(line);
    if (startM) {
      currentStart = Number.parseFloat(startM[1]);
    }
    const endM = /silence_end:\s*([\d.]+)/.exec(line);
    if (endM && currentStart !== null) {
      silences.push([
        Math.round(currentStart * 1000) / 1000,
        Math.round(Number.parseFloat(endM[1]) * 1000) / 1000,
      ]);
      currentStart = null;
    }
  }
  return silences;
}

export async function analyzeFaceFocalPoints(
  videoPath: string,
  ffmpegBin: string,
  ffprobeBin: string | null,
): Promise<FaceTrackSample[]> {
  // Lightweight FFmpeg cropdetect focal sampling (no native OpenCV dependency)
  try {
    const meta = await probeVideo(videoPath, ffmpegBin, ffprobeBin);
    const { stderr } = await runCmd(
      ffmpegBin,
      [
        '-i',
        videoPath,
        '-vf',
        'fps=2,cropdetect=24:16:0',
        '-t',
        '10',
        '-f',
        'null',
        '-',
      ],
      { allowNonZero: true },
    );
    const tracks: FaceTrackSample[] = [];
    let emaX = 0.5;
    let emaY = 0.35;
    const alpha = 0.25;
    let idx = 0;
    for (const line of stderr.split(/\r?\n/)) {
      const m = /crop=(\d+):(\d+):(\d+):(\d+)/.exec(line);
      if (!m) continue;
      const cw = Number.parseInt(m[1], 10);
      const ch = Number.parseInt(m[2], 10);
      const cx = Number.parseInt(m[3], 10);
      const cy = Number.parseInt(m[4], 10);
      if (meta.width > 0 && meta.height > 0 && cw > 0 && ch > 0) {
        const rawX = Math.min(Math.max((cx + cw / 2) / meta.width, 0.25), 0.75);
        const rawY = Math.min(Math.max((cy + ch * 0.35) / meta.height, 0.2), 0.65);
        emaX = alpha * rawX + (1 - alpha) * emaX;
        emaY = alpha * rawY + (1 - alpha) * emaY;
        tracks.push({
          t: Math.round(idx * 0.5 * 1000) / 1000,
          x: Math.round(emaX * 1000) / 1000,
          y: Math.round(emaY * 1000) / 1000,
        });
        idx += 1;
      }
    }
    return tracks.length ? tracks : [{ t: 0.0, x: 0.5, y: 0.35 }];
  } catch {
    return [{ t: 0.0, x: 0.5, y: 0.35 }];
  }
}

const thumbInFlight = new Map<string, Promise<Buffer>>();
let activeThumbCount = 0;
const thumbQueue: Array<() => void> = [];

function acquireThumbSlot(): Promise<void> {
  if (activeThumbCount < 3) {
    activeThumbCount += 1;
    return Promise.resolve();
  }
  return new Promise(resolve => {
    thumbQueue.push(() => {
      activeThumbCount += 1;
      resolve();
    });
  });
}

function releaseThumbSlot(): void {
  activeThumbCount = Math.max(0, activeThumbCount - 1);
  const next = thumbQueue.shift();
  if (next) next();
}

export async function extractThumbnailJpeg(
  videoPath: string,
  sec: number,
  ffmpegBin: string,
): Promise<Buffer> {
  const bucketKey = `${videoPath}|${Math.round(sec * 10)}`;
  const existing = thumbInFlight.get(bucketKey);
  if (existing) return existing;

  const job = (async () => {
    await acquireThumbSlot();
    try {
      const tryAt = async (ts: number): Promise<Buffer> => {
        const res = await runCmd(
          ffmpegBin,
          [
            '-y',
            '-ss',
            Math.max(0, ts).toFixed(2),
            '-i',
            videoPath,
            '-vframes',
            '1',
            '-vf',
            'scale=180:-2',
            '-q:v',
            '4',
            '-f',
            'image2pipe',
            '-vcodec',
            'mjpeg',
            'pipe:1',
          ],
          { allowNonZero: true },
        );
        return res.stdoutBuffer;
      };

      let buf = await tryAt(sec);
      if (buf.length < 100 && sec > 0) {
        buf = await tryAt(0);
      }
      if (buf.length < 100) {
        throw new Error('Failed to extract clip frame thumbnail');
      }
      return buf;
    } finally {
      releaseThumbSlot();
      thumbInFlight.delete(bucketKey);
    }
  })();

  thumbInFlight.set(bucketKey, job);
  return job;
}

export async function transcribeAudio(
  wavPath: string,
  language?: string,
): Promise<[CaptionWord[], string]> {
  // 1) Optional local whisper.cpp CLI (zero Python)
  const whisperCli = process.env.WHISPER_CLI_BIN || whichBinary('whisper-cli');
  const whisperModel = process.env.WHISPER_MODEL_PATH;
  if (whisperCli && whisperModel && fs.existsSync(whisperModel)) {
    try {
      const tmpOut = `${wavPath}.whisper`;
      const args = ['-m', whisperModel, '-f', wavPath, '-oj', '-of', tmpOut];
      if (language) args.push('-l', language);
      await runCmd(whisperCli, args);
      const jsonPath = `${tmpOut}.json`;
      if (fs.existsSync(jsonPath)) {
        const parsed = JSON.parse(fs.readFileSync(jsonPath, 'utf-8')) as {
          transcription?: Array<{
            offsets?: { from?: number; to?: number };
            text?: string;
            tokens?: Array<{ text?: string; offsets?: { from?: number; to?: number } }>;
          }>;
        };
        const words: CaptionWord[] = [];
        let idx = 1;
        for (const seg of parsed.transcription ?? []) {
          const text = (seg.text ?? '').trim();
          const fromSec = (seg.offsets?.from ?? 0) / 1000;
          const toSec = (seg.offsets?.to ?? 0) / 1000;
          const tokens = text.split(/\s+/).filter(Boolean);
          if (!tokens.length) continue;
          const step = Math.max(0.08, (toSec - fromSec) / tokens.length);
          for (let i = 0; i < tokens.length; i += 1) {
            const st = Math.round((fromSec + i * step) * 1000) / 1000;
            const en = Math.round((fromSec + (i + 1) * step) * 1000) / 1000;
            words.push({
              word_id: `w_${String(idx).padStart(4, '0')}`,
              text: tokens[i],
              start_sec: st,
              end_sec: Math.max(st + 0.05, en),
              emphasis: false,
              color_hex: '#FFFFFF',
              deleted: false,
            });
            idx += 1;
          }
        }
        fs.rmSync(jsonPath, { force: true });
        return [words, 'whisper.cpp'];
      }
    } catch {
      // Fall through to cloud APIs / none
    }
  }

  // 2) Deepgram Nova-2 REST API
  const deepgramKey = process.env.DEEPGRAM_API_KEY;
  if (deepgramKey) {
    const wavBytes = fs.readFileSync(wavPath);
    const resp = await fetch(
      'https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true&punctuate=true',
      {
        method: 'POST',
        headers: {
          Authorization: `Token ${deepgramKey}`,
          'Content-Type': 'audio/wav',
        },
        body: wavBytes,
        signal: AbortSignal.timeout(15000),
      },
    );
    if (!resp.ok) {
      throw new Error(`Deepgram API error ${resp.status}`);
    }
    const payload = (await resp.json()) as {
      results?: {
        channels?: Array<{
          alternatives?: Array<{
            words?: Array<{ word?: string; punctuated_word?: string; start: number; end: number }>;
          }>;
        }>;
      };
    };
    const dgWords = payload.results?.channels?.[0]?.alternatives?.[0]?.words ?? [];
    const words: CaptionWord[] = dgWords.map((w, i) => ({
      word_id: `w_${String(i + 1).padStart(4, '0')}`,
      text: String(w.punctuated_word || w.word || '').trim(),
      start_sec: Math.round(Number(w.start) * 1000) / 1000,
      end_sec: Math.round(Number(w.end) * 1000) / 1000,
      emphasis: false,
      color_hex: '#FFFFFF',
      deleted: false,
    }));
    return [words, 'deepgram:nova-2'];
  }

  // 3) OpenAI Whisper REST API
  const openaiKey = process.env.OPENAI_API_KEY;
  if (openaiKey) {
    const form = new FormData();
    const wavBytes = fs.readFileSync(wavPath);
    form.append('file', new Blob([wavBytes], { type: 'audio/wav' }), path.basename(wavPath));
    form.append('model', 'whisper-1');
    form.append('response_format', 'verbose_json');
    form.append('timestamp_granularities[]', 'word');
    if (language) form.append('language', language);

    const resp = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${openaiKey}` },
      body: form,
      signal: AbortSignal.timeout(15000),
    });
    if (!resp.ok) {
      throw new Error(`OpenAI Whisper API error ${resp.status}`);
    }
    const payload = (await resp.json()) as {
      words?: Array<{ word: string; start: number; end: number }>;
    };
    const words: CaptionWord[] = (payload.words ?? []).map((w, i) => ({
      word_id: `w_${String(i + 1).padStart(4, '0')}`,
      text: String(w.word).trim(),
      start_sec: Math.round(Number(w.start) * 1000) / 1000,
      end_sec: Math.round(Number(w.end) * 1000) / 1000,
      emphasis: false,
      color_hex: '#FFFFFF',
      deleted: false,
    }));
    return [words, 'openai-api:whisper-1'];
  }

  return [[], 'none'];
}

export async function generateDemoVideo(
  outputPath: string,
  ffmpegBin: string,
): Promise<void> {
  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const filterComplex =
    'sine=frequency=440:duration=2.5[a1];' +
    'anullsrc=r=16000:cl=mono:d=1.1[s1];' +
    'sine=frequency=523:duration=2.6[a2];' +
    'anullsrc=r=16000:cl=mono:d=0.9[s2];' +
    'sine=frequency=659:duration=1.9[a3];' +
    '[a1][s1][a2][s2][a3]concat=n=5:v=0:a=1[aout]';

  await runCmd(ffmpegBin, [
    '-y',
    '-f',
    'lavfi',
    '-i',
    'color=c=#141824:s=1080x1920:r=30:d=9.0',
    '-f',
    'lavfi',
    '-i',
    'anullsrc=r=16000:cl=mono:d=9.0',
    '-filter_complex',
    filterComplex,
    '-map',
    '0:v',
    '-map',
    '[aout]',
    '-c:v',
    'libx264',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-shortest',
    outputPath,
  ]);
}
