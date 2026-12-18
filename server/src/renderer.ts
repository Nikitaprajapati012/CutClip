import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BUNDLED_LUTS_DIR = path.resolve(__dirname, '..', 'assets', 'luts');

function resolveBundledCubeLutPath(lutName: string | null | undefined): string | null {
  const safeName = path.basename((lutName || '').trim());
  if (!safeName.endsWith('.cube')) return null;
  const candidate = path.join(BUNDLED_LUTS_DIR, safeName);
  return fs.existsSync(candidate) ? candidate : null;
}
import { ensureMusicPreviewWav, ensureSfxPreviewWav } from './audioSynth.js';
import { canvasDimensions } from './director.js';
import { probeVideo, resolveFfmpegBinaries, runCmd } from './mediaPipeline.js';
import type {
  BitrateTier,
  CaptionWord,
  CompositionBlueprint,
  QualityPreset,
  ResolutionTier,
  TargetPlatform,
  TimelineSegment,
  VideoCodec,
} from './models.js';

export function platformAspectRatio(platform: TargetPlatform): string {
  if (platform === 'youtube_long') return '16:9';
  if (platform === 'facebook_watch') return '4:5';
  return '9:16';
}

function buildAtempoFilters(speed: number): string[] {
  let remaining = Math.max(0.25, Math.min(20.0, Number(speed) || 1.0));
  const stages: string[] = [];
  while (remaining > 2.0) {
    stages.push('atempo=2.0');
    remaining /= 2.0;
  }
  while (remaining < 0.5) {
    stages.push('atempo=0.5');
    remaining /= 0.5;
  }
  if (Math.abs(remaining - 1.0) > 0.01) {
    stages.push(`atempo=${remaining.toFixed(4)}`);
  }
  return stages;
}

function hexToRgb(
  hexStr: string,
  fallback: [number, number, number] = [7, 9, 13],
): [number, number, number] {
  const cleaned = (hexStr || '').trim().replace(/^#/, '');
  if (cleaned.length === 6) {
    const r = Number.parseInt(cleaned.slice(0, 2), 16);
    const g = Number.parseInt(cleaned.slice(2, 4), 16);
    const b = Number.parseInt(cleaned.slice(4, 6), 16);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      return [r, g, b];
    }
  }
  return fallback;
}

function buildShapeSvg(
  sw: number,
  sh: number,
  shape: string,
  scale = 1.0,
  xPct = 50.0,
  yPct = 50.0,
): string {
  const s = Math.max(0.2, Math.min(1.0, Number(scale) || 1.0));
  const cx = (sw * Math.max(10.0, Math.min(90.0, Number(xPct)))) / 100.0;
  const cy = (sh * Math.max(10.0, Math.min(90.0, Number(yPct)))) / 100.0;

  let shapeElem = `<rect x="0" y="0" width="${sw}" height="${sh}" fill="#ffffff"/>`;

  if (shape === 'circle') {
    const r = Math.min(sw, sh) * 0.44 * s;
    shapeElem = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#ffffff"/>`;
  } else if (shape === 'oval' || shape === 'pill') {
    const rx = sw * (shape === 'pill' ? 0.47 : 0.44) * s;
    const ry = sh * (shape === 'pill' ? 0.45 : 0.42) * s;
    if (shape === 'pill') {
      const rad = Math.min(rx, ry);
      shapeElem = `<rect x="${cx - rx}" y="${cy - ry}" width="${rx * 2}" height="${ry * 2}" rx="${rad}" ry="${rad}" fill="#ffffff"/>`;
    } else {
      shapeElem = `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#ffffff"/>`;
    }
  } else if (shape === 'rounded_box' || shape === 'rounded') {
    const rx = sw * 0.44 * s;
    const ry = sh * 0.44 * s;
    const rad = Math.max(8, Math.trunc(Math.min(rx, ry) * 0.28));
    shapeElem = `<rect x="${cx - rx}" y="${cy - ry}" width="${rx * 2}" height="${ry * 2}" rx="${rad}" ry="${rad}" fill="#ffffff"/>`;
  } else if (shape === 'rect') {
    const rx = sw * 0.48 * s;
    const ry = sh * 0.48 * s;
    shapeElem = `<rect x="${cx - rx}" y="${cy - ry}" width="${rx * 2}" height="${ry * 2}" fill="#ffffff"/>`;
  } else if (shape === 'diamond') {
    const rx = sw * 0.46 * s;
    const ry = sh * 0.44 * s;
    const pts = `${cx},${cy - ry} ${cx + rx},${cy} ${cx},${cy + ry} ${cx - rx},${cy}`;
    shapeElem = `<polygon points="${pts}" fill="#ffffff"/>`;
  } else if (shape === 'star_vignette') {
    const rx = sw * 0.42 * s;
    const ry = sh * 0.44 * s;
    const topY = cy - ry;
    const botY = cy + ry;
    const archH = Math.max(ry * 2, rx * 2);
    shapeElem = `<path d="M ${cx - rx} ${botY} L ${cx - rx} ${topY + rx} A ${rx} ${rx} 0 0 1 ${cx + rx} ${topY + rx} L ${cx + rx} ${botY} Z" fill="#ffffff"/>`;
    void archH;
  } else if (shape === 'star') {
    const outerR = Math.min(sw, sh) * 0.46 * s;
    const innerR = outerR * 0.42;
    const pts: string[] = [];
    for (let idx = 0; idx < 10; idx += 1) {
      const ang = -Math.PI / 2 + (idx * Math.PI) / 5;
      const rad = idx % 2 === 0 ? outerR : innerR;
      pts.push(`${(cx + Math.cos(ang) * rad).toFixed(2)},${(cy + Math.sin(ang) * rad).toFixed(2)}`);
    }
    shapeElem = `<polygon points="${pts.join(' ')}" fill="#ffffff"/>`;
  } else if (shape === 'heart') {
    const rad = Math.min(sw, sh) * 0.026 * s;
    const pts: string[] = [];
    for (let deg = 0; deg < 360; deg += 4) {
      const t = (deg * Math.PI) / 180;
      const hx = 16 * Math.sin(t) ** 3;
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      pts.push(`${(cx + hx * rad).toFixed(2)},${(cy + hy * rad).toFixed(2)}`);
    }
    shapeElem = `<polygon points="${pts.join(' ')}" fill="#ffffff"/>`;
  } else if (shape === 'split_lr') {
    const splitX = Math.trunc(Math.max(4, Math.min(sw - 4, sw * 0.5 * s)));
    shapeElem = `<rect x="0" y="0" width="${splitX}" height="${sh}" fill="#ffffff"/>`;
  } else if (shape === 'split_tb') {
    const splitY = Math.trunc(Math.max(4, Math.min(sh - 4, sh * 0.5 * s)));
    shapeElem = `<rect x="0" y="0" width="${sw}" height="${splitY}" fill="#ffffff"/>`;
  } else if (shape === 'filmstrip') {
    const stripH = Math.trunc(Math.max(12, sh * 0.56 * s));
    shapeElem = `<rect x="0" y="${Math.trunc(cy - stripH * 0.5)}" width="${sw}" height="${stripH}" fill="#ffffff"/>`;
  } else if (shape === 'linear') {
    const cutY = Math.trunc(Math.max(10, Math.min(sh - 10, cy)));
    shapeElem = `<rect x="0" y="0" width="${sw}" height="${cutY}" fill="#ffffff"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sw}" height="${sh}" viewBox="0 0 ${sw} ${sh}"><rect width="${sw}" height="${sh}" fill="#000000"/>${shapeElem}</svg>`;
}

async function renderShapeLumaBuffer(
  width: number,
  height: number,
  shape: string,
  scale = 1.0,
  xPct = 50.0,
  yPct = 50.0,
  feather = 0.0,
): Promise<Buffer> {
  const svg = buildShapeSvg(width, height, shape, scale, xPct, yPct);
  let img = sharp(Buffer.from(svg)).greyscale();
  let fPx = Math.max(0.0, Math.min(40.0, Number(feather) || 0.0));
  if (shape === 'linear' && fPx < 12.0) fPx = 14.0;
  if (fPx > 0.5) {
    img = img.blur(Math.max(0.3, fPx));
  }
  return img.raw().toBuffer();
}

async function writeSegmentMaskMatte(
  outPath: string,
  width: number,
  height: number,
  shape: string,
  scale: number,
  invert: boolean,
  feather: number,
  xPct: number,
  yPct: number,
  bgHex: string,
  rotationDeg = 0.0,
): Promise<void> {
  let lumaBuf = await renderShapeLumaBuffer(width, height, shape, scale, xPct, yPct, feather);

  if (Math.abs(Number(rotationDeg) || 0.0) > 0.5) {
    const rotated = await sharp(lumaBuf, { raw: { width, height, channels: 1 } })
      .rotate(Number(rotationDeg), { background: { r: 0, g: 0, b: 0 } })
      .extract({ left: 0, top: 0, width, height })
      .raw()
      .toBuffer()
      .catch(async () =>
        sharp(lumaBuf, { raw: { width, height, channels: 1 } })
          .rotate(Number(rotationDeg), { background: { r: 0, g: 0, b: 0 } })
          .resize(width, height, { fit: 'cover' })
          .raw()
          .toBuffer(),
      );
    lumaBuf = rotated;
  }

  const [r, g, b] = hexToRgb(bgHex);
  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    const v = lumaBuf[i] ?? 0;
    const alpha = invert ? v : 255 - v;
    const o = i * 4;
    rgba[o] = r;
    rgba[o + 1] = g;
    rgba[o + 2] = b;
    rgba[o + 3] = alpha;
  }

  await sharp(rgba, { raw: { width, height, channels: 4 } }).png().toFile(outPath);
}

async function writePipCutoutAssets(
  maskPath: string,
  borderPath: string,
  width: number,
  height: number,
  shape: string,
  opacity: number,
  borderWidth: number,
  borderHex: string,
): Promise<void> {
  const baseLuma = await renderShapeLumaBuffer(width, height, shape, 1.0, 50.0, 50.0, 0.0);
  const op = Math.max(0.2, Math.min(1.0, Number(opacity) || 1.0));
  const scaledMask = Buffer.alloc(width * height);
  for (let i = 0; i < width * height; i += 1) {
    scaledMask[i] = op < 0.995 ? Math.round((baseLuma[i] ?? 0) * op) : baseLuma[i] ?? 0;
  }
  await sharp(scaledMask, { raw: { width, height, channels: 1 } }).png().toFile(maskPath);

  const bw = Math.max(0, Math.min(12, Math.round(Number(borderWidth) || 0)));
  const borderRgba = Buffer.alloc(width * height * 4);
  if (bw > 0 && (borderHex || '').toLowerCase() !== 'transparent') {
    const [br, bg, bb] = hexToRgb(borderHex, [255, 255, 255]);
    const innerScale = Math.max(0.5, 1.0 - (bw * 2.4) / Math.max(16.0, Math.min(width, height)));
    const innerLuma = await renderShapeLumaBuffer(width, height, shape, innerScale, 50.0, 50.0, 0.0);
    for (let i = 0; i < width * height; i += 1) {
      const ring = Math.max(0, (baseLuma[i] ?? 0) - (innerLuma[i] ?? 0));
      const a = op < 0.995 ? Math.round(ring * op) : ring;
      const o = i * 4;
      borderRgba[o] = br;
      borderRgba[o + 1] = bg;
      borderRgba[o + 2] = bb;
      borderRgba[o + 3] = a;
    }
  }
  await sharp(borderRgba, { raw: { width, height, channels: 4 } }).png().toFile(borderPath);
}

function formatAssTime(sec: number): string {
  const totalCs = Math.max(0, Math.round(sec * 100));
  const cs = totalCs % 100;
  const totalS = Math.trunc(totalCs / 100);
  const s = totalS % 60;
  const totalM = Math.trunc(totalS / 60);
  const m = totalM % 60;
  const h = Math.trunc(totalM / 60);
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(cs).padStart(2, '0')}`;
}

function remapWordsToTimeline(
  words: CaptionWord[],
  activeSegments: TimelineSegment[],
): Array<[number, number, CaptionWord]> {
  const remapped: Array<[number, number, CaptionWord]> = [];
  for (const seg of activeSegments) {
    for (const w of words) {
      if (w.deleted) continue;
      if (w.end_sec <= seg.source_start_sec || w.start_sec >= seg.source_end_sec) continue;
      const clippedStart = Math.max(w.start_sec, seg.source_start_sec);
      const clippedEnd = Math.min(w.end_sec, seg.source_end_sec);
      const spd = Math.max(seg.speed, 0.25);
      const tlStart = seg.timeline_start_sec + (clippedStart - seg.source_start_sec) / spd;
      const tlEnd = seg.timeline_start_sec + (clippedEnd - seg.source_start_sec) / spd;
      if (tlEnd - tlStart >= 0.05) {
        remapped.push([Math.round(tlStart * 1000) / 1000, Math.round(tlEnd * 1000) / 1000, w]);
      }
    }
  }
  return remapped;
}

export function buildAssSubtitles(
  blueprint: CompositionBlueprint,
  platform: TargetPlatform,
  targetW: number,
  targetH: number,
): string {
  const activeSegments = blueprint.timeline_segments.filter(s => !s.excluded_by_user);
  const remapped = remapWordsToTimeline(blueprint.captions.words, activeSegments);

  let template = blueprint.captions.template_id;
  if (platform === 'facebook_reels' || platform === 'facebook_watch') {
    template = 'high_contrast_fb';
  }

  const fontSize = Math.max(36, Math.trunc(targetH * 0.036));
  const marginV = Math.trunc(targetH * (blueprint.canvas.safe_zone.bottom_pct / 100.0));
  const marginL = Math.trunc(targetW * 0.07);
  const marginR = Math.trunc(targetW * (blueprint.canvas.safe_zone.right_pct / 100.0));

  let borderStyle = 1;
  let outline = 5;
  let shadow = 2;
  let backCol = '&H80000000';
  let primaryCol = '&H00FFFFFF';

  if (template === 'high_contrast_fb') {
    borderStyle = 3;
    outline = 12;
    shadow = 0;
    backCol = '&H20000000';
    primaryCol = '&H00FFFFFF';
  } else if (template === 'aesthetic_minimal') {
    borderStyle = 1;
    outline = 3;
    shadow = 1;
    backCol = '&H64000000';
    primaryCol = '&H00F8FAFC';
  }

  const header =
    '[Script Info]\n' +
    'ScriptType: v4.00+\n' +
    `PlayResX: ${targetW}\n` +
    `PlayResY: ${targetH}\n` +
    'WrapStyle: 2\n' +
    'ScaledBorderAndShadow: yes\n\n' +
    '[V4+ Styles]\n' +
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, ' +
    'Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, ' +
    'Alignment, MarginL, MarginR, MarginV, Encoding\n' +
    `Style: Default,Arial,${fontSize},${primaryCol},&H000000FF,&H00000000,${backCol},` +
    `-1,0,0,0,100,100,0,0,${borderStyle},${outline},${shadow},2,${marginL},${marginR},${marginV},1\n\n` +
    '[Events]\n' +
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n';

  const lines: string[] = [];
  const chunkSize = 3;
  for (let i = 0; i < remapped.length; i += chunkSize) {
    const chunk = remapped.slice(i, i + chunkSize);
    if (!chunk.length) continue;
    const startStr = formatAssTime(chunk[0][0]);
    const endStr = formatAssTime(chunk[chunk.length - 1][1]);
    const styledTokens: string[] = [];
    for (const [, , w] of chunk) {
      const txt = w.text.replace(/[{}]/g, '');
      if (w.emphasis) {
        styledTokens.push(`{\\c&H0000E6FF&\\b1}${txt.toUpperCase()}{\\r}`);
      } else {
        styledTokens.push(txt);
      }
    }
    lines.push(`Dialogue: 0,${startStr},${endStr},Default,,0,0,0,,${styledTokens.join(' ')}`);
  }

  for (const ov of blueprint.overlays ?? []) {
    const sT = formatAssTime(ov.start_sec);
    const eT = formatAssTime(Math.max(ov.start_sec + 0.3, ov.end_sec));
    const px = Math.trunc((targetW * Math.min(Math.max(ov.x_pct, 10.0), 90.0)) / 100.0);
    const py = Math.trunc((targetH * Math.min(Math.max(ov.y_pct, 10.0), 88.0)) / 100.0);
    const txt = ov.text.replace(/[{}]/g, '');
    const ovFs = Math.max(28, Math.trunc(fontSize * ((ov.font_size ?? 16) / 15.0) * ov.scale));
    const hexRaw = (ov.color_hex || '').replace(/^#/, '');
    const assCol =
      hexRaw.length === 6
        ? `&H00${hexRaw.slice(4, 6)}${hexRaw.slice(2, 4)}${hexRaw.slice(0, 2)}&`
        : '&H00FFFFFF&';
    lines.push(
      `Dialogue: 1,${sT},${eT},Default,,0,0,0,,{\\an5\\pos(${px},${py})\\b1\\c${assCol}\\fs${ovFs}}${txt}`,
    );
  }

  for (const st of blueprint.stickers ?? []) {
    const sT = formatAssTime(st.start_sec);
    const eT = formatAssTime(Math.max(st.start_sec + 0.3, st.end_sec));
    const px = Math.trunc((targetW * Math.min(Math.max(st.x_pct, 10.0), 90.0)) / 100.0);
    const py = Math.trunc((targetH * Math.min(Math.max(st.y_pct, 10.0), 88.0)) / 100.0);
    const stSize = Math.trunc(fontSize * 0.95 * Math.max(0.6, Math.min(st.scale, 1.8)));
    const stText = (st.label || st.emoji).replace(/[{}]/g, '');
    lines.push(
      `Dialogue: 2,${sT},${eT},Default,,0,0,0,,{\\an5\\pos(${px},${py})\\b1\\fs${stSize}}${stText}`,
    );
  }

  return `${header}${lines.join('\n')}\n`;
}

export interface RenderBlueprintOptions {
  blueprint: CompositionBlueprint;
  clipPaths: Record<string, string>;
  outputPath: string;
  platform: TargetPlatform;
  qualityPreset: QualityPreset;
  resolutionTier?: ResolutionTier | null;
  fpsOverride?: number | null;
  codec?: VideoCodec;
  bitrateTier?: BitrateTier;
  aspectOverride?: string | null;
  projectAudioDir?: string | null;
  audioCacheDir?: string | null;
}

export interface RenderStats {
  duration_sec: number;
  file_size_bytes: number;
  width: number;
  height: number;
}

export async function renderBlueprintToMp4(
  opts: RenderBlueprintOptions,
): Promise<RenderStats> {
  const {
    blueprint,
    clipPaths,
    outputPath,
    platform,
    qualityPreset,
    resolutionTier = null,
    fpsOverride = null,
    codec = 'h264',
    bitrateTier = 'high',
    aspectOverride = null,
    projectAudioDir = null,
    audioCacheDir = null,
  } = opts;

  const { ffmpegBin, ffprobeBin } = resolveFfmpegBinaries();
  const activeSegments = blueprint.timeline_segments.filter(s => !s.excluded_by_user);
  if (!activeSegments.length) {
    throw new Error('Cannot render blueprint with zero active timeline segments.');
  }

  const aspectRatio = aspectOverride || platformAspectRatio(platform);
  const [targetW, targetH, targetFps] = canvasDimensions(
    qualityPreset,
    aspectRatio,
    resolutionTier,
    fpsOverride,
  );

  const orderedClipIds: string[] = [];
  const clipHasAudio: Record<string, boolean> = {};
  for (const seg of activeSegments) {
    if (!orderedClipIds.includes(seg.clip_id)) {
      const p = clipPaths[seg.clip_id];
      if (!p) {
        throw new Error(`Missing media asset for clip_id=${seg.clip_id}`);
      }
      orderedClipIds.push(seg.clip_id);
      const meta = await probeVideo(p, ffmpegBin, ffprobeBin);
      clipHasAudio[seg.clip_id] = Boolean(meta.has_audio);
    }
  }

  const pipItems = (blueprint.pip_overlays ?? []).slice(0, 4);
  for (const pip of pipItems) {
    const pCid = pip.source_clip_id;
    if (pCid && clipPaths[pCid] && !orderedClipIds.includes(pCid)) {
      orderedClipIds.push(pCid);
      clipHasAudio[pCid] = false;
    }
  }

  const inputIdx: Record<string, number> = {};
  orderedClipIds.forEach((cid, i) => {
    inputIdx[cid] = i;
  });

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cutclip_render_'));

  try {
    const extraImageInputs: Array<[string, number]> = [];
    const extraAudioInputs: string[] = [];
    let nextInIdx = orderedClipIds.length;

    const filterParts: string[] = [];
    const concatInputs: string[] = [];
    let totalDur = 0.0;

    for (let idx = 0; idx < activeSegments.length; idx += 1) {
      const seg = activeSegments[idx];
      const inI = inputIdx[seg.clip_id];
      const segSrcDur = Math.max(0.05, Math.round((seg.source_end_sec - seg.source_start_sec) * 1000) / 1000);
      const clampedSpeed = Math.max(0.25, Math.min(20.0, Number(seg.speed ?? 1.0) || 1.0));
      const segOutDur = Math.max(0.05, Math.round((segSrcDur / clampedSpeed) * 1000) / 1000);
      totalDur += segOutDur;

      const kfs = seg.zoom_keyframes ?? [];
      let k0 = kfs.length ? Number(kfs[0].scale) : 1.0;
      let k1 = kfs.length >= 2 ? Number(kfs[kfs.length - 1].scale) : k0;
      k0 = Math.min(Math.max(k0, 1.0), 2.5);
      k1 = Math.min(Math.max(k1, 1.0), 2.5);
      const hasDynamicZoom = kfs.length >= 2 && Math.abs(k1 - k0) >= 0.04;
      const zoom = Math.max(k0, k1);
      const preW = Math.max(2, Math.trunc(Math.round(targetW * (hasDynamicZoom ? 1.0 : zoom)) / 2) * 2);
      const preH = Math.max(2, Math.trunc(Math.round(targetH * (hasDynamicZoom ? 1.0 : zoom)) / 2) * 2);
      const fx = seg.crop_focal_point.x;
      const fy = seg.crop_focal_point.y;

      const vLabel = `v${idx}`;
      const aLabel = `a${idx}`;
      const ptsFactor = Math.round((1.0 / clampedSpeed) * 100000) / 100000;

      const cropMode = seg.crop_mode || 'fill';
      const bgHex = (blueprint.canvas.background_hex || '#07090D').replace(/^#/, '');
      const padColor = bgHex.length === 6 ? `0x${bgHex}` : 'black';

      const vSteps: string[] = [];
      if (seg.is_blank) {
        vSteps.push(
          `color=c=${padColor}:s=${targetW}x${targetH}:r=${targetFps}:d=${segOutDur.toFixed(3)}`,
          'format=yuv420p',
        );
      } else {
        vSteps.push(
          `[${inI}:v]trim=start=${seg.source_start_sec.toFixed(3)}:end=${seg.source_end_sec.toFixed(3)}`,
          `setpts=${ptsFactor}*(PTS-STARTPTS)`,
        );
        if (seg.reversed) vSteps.push('reverse');

        const rot = (((Number(seg.rotation_deg ?? 0) || 0) % 360) + 360) % 360;
        if (rot === 90) vSteps.push('transpose=1');
        else if (rot === 180) vSteps.push('hflip,vflip');
        else if (rot === 270) vSteps.push('transpose=2');

        if (seg.flip_h) vSteps.push('hflip');
        if (seg.flip_v) vSteps.push('vflip');

        const fineRot = Number(seg.fine_rotate_deg ?? 0.0) || 0.0;
        if (Math.abs(fineRot) > 0.5) {
          const rad = (fineRot * Math.PI) / 180.0;
          vSteps.push(`rotate=${rad.toFixed(4)}:fillcolor=black`);
        }

        if (cropMode === 'fit') {
          vSteps.push(
            `scale=${targetW}:${targetH}:force_original_aspect_ratio=decrease:force_divisible_by=2`,
          );
          vSteps.push(`pad=${targetW}:${targetH}:(ow-iw)/2:(oh-ih)/2:${padColor}`);
        } else if (hasDynamicZoom) {
          const nFrames = Math.max(2, Math.round(segOutDur * targetFps));
          vSteps.push(
            `scale=${targetW}:${targetH}:force_original_aspect_ratio=increase:force_divisible_by=2`,
          );
          vSteps.push(
            `crop=${targetW}:${targetH}:(iw-ow)*${fx.toFixed(3)}:(ih-oh)*${fy.toFixed(3)},fps=${targetFps}`,
          );
          vSteps.push(
            `zoompan=z='${k0.toFixed(3)}+(${(k1 - k0).toFixed(3)})*min(1\\,on/${nFrames})'` +
              `:d=1:x='min(max(0\\,iw*${fx.toFixed(3)}-(iw/zoom)*${fx.toFixed(3)})\\,iw-iw/zoom)'` +
              `:y='min(max(0\\,ih*${fy.toFixed(3)}-(ih/zoom)*${fy.toFixed(3)})\\,ih-ih/zoom)'` +
              `:s=${targetW}x${targetH}:fps=${targetFps}`,
          );
        } else {
          vSteps.push(
            `scale=${preW}:${preH}:force_original_aspect_ratio=increase:force_divisible_by=2`,
          );
          vSteps.push(
            `crop=${targetW}:${targetH}:(iw-ow)*${fx.toFixed(3)}:(ih-oh)*${fy.toFixed(3)}`,
          );
        }
      }

      vSteps.push(`fps=${targetFps},setsar=1`);

      let bri = Math.max(-0.4, Math.min(0.4, Number(blueprint.profile.brightness ?? 0.0) || 0.0));
      let con = Math.max(0.5, Math.min(1.8, Number(blueprint.profile.contrast ?? 1.0) || 1.0));
      let sat = Math.max(0.0, Math.min(2.0, Number(blueprint.profile.saturation ?? 1.0) || 1.0));
      let warm = Math.max(-0.5, Math.min(0.5, Number(blueprint.profile.warmth ?? 0.0) || 0.0));
      const vig = Math.max(0.0, Math.min(1.0, Number(blueprint.profile.vignette ?? 0.0) || 0.0));
      const fadeMatte = Math.max(0.0, Math.min(0.5, Number(blueprint.profile.fade_matte ?? 0.0) || 0.0));
      const highlights = Math.max(-0.4, Math.min(0.4, Number(blueprint.profile.highlights ?? 0.0) || 0.0));
      const segOpacity = Math.max(0.1, Math.min(1.0, Number(seg.opacity ?? 1.0) || 1.0));

      if (fadeMatte > 0.01) {
        bri = Math.max(-0.4, Math.min(0.4, bri + fadeMatte * 0.25));
        con = Math.max(0.5, con * (1.0 - fadeMatte * 0.35));
      }
      if (Math.abs(highlights) > 0.01) {
        bri = Math.max(-0.4, Math.min(0.4, bri + highlights * 0.35));
      }

      const lut = seg.clip_filter || blueprint.profile.color_lut;
      const bundledCubePath = resolveBundledCubeLutPath(lut);
      let autoClarity = false;
      if (bundledCubePath) {
        const escLut = bundledCubePath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
        vSteps.push(`lut3d=file='${escLut}':interp=trilinear`);
        if (lut === 'crystal_clear.cube' || lut === 'clean_studio.cube' || lut === 'vivo_clarity.cube') {
          autoClarity = true;
        }
      } else if (lut === 'crystal_clear.cube') {
        bri = Math.min(0.4, bri + 0.04);
        con = Math.max(con, 1.1);
        sat = Math.max(sat, 1.1);
        autoClarity = true;
      } else if (lut === 'bright_fresh.cube') {
        bri = Math.min(0.4, bri + 0.07);
        con = Math.max(con, 1.06);
        sat = Math.max(sat, 1.12);
      } else if (lut === 'clean_studio.cube') {
        bri = Math.min(0.4, bri + 0.03);
        con = Math.max(con, 1.08);
        sat = Math.max(sat, 1.05);
        autoClarity = true;
      } else if (lut === 'warm_sunlight.cube') {
        bri = Math.min(0.4, bri + 0.04);
        con = Math.max(con, 1.06);
        sat = Math.max(sat, 1.14);
        warm = Math.max(warm, 0.24);
      } else if (lut === 'vivo_clarity.cube') {
        bri = Math.min(0.4, bri + 0.03);
        con = Math.max(con, 1.12);
        sat = Math.max(sat, 1.24);
        autoClarity = true;
      } else if (lut === 'natural_glow.cube') {
        bri = Math.min(0.4, bri + 0.05);
        con = Math.max(con, 1.04);
        sat = Math.max(sat, 1.08);
        warm = Math.max(warm, 0.14);
      } else if (
        lut === 'noir_bw.cube' ||
        lut === 'leica_mono.cube' ||
        lut === 'silver_halide.cube' ||
        lut === 'soft_gray.cube' ||
        lut === 'newsprint_bw.cube' ||
        lut === 'carbon_noir.cube'
      ) {
        sat = 0.0;
        if (lut === 'newsprint_bw.cube' || lut === 'carbon_noir.cube' || lut === 'noir_bw.cube') {
          con = Math.max(con, 1.15);
        }
      } else if (
        lut === 'sepia_classic.cube' ||
        lut === 'polaroid_70s.cube' ||
        lut === 'faded_archive.cube'
      ) {
        sat = lut === 'sepia_classic.cube' ? Math.min(sat, 0.55) : Math.max(0.75, sat * 0.9);
        warm = Math.max(warm, 0.28);
      } else if (
        lut === 'vivid_stage_pop.cube' ||
        lut === 'crisp_truecolor_food.cube' ||
        lut === 'tropical_boost.cube'
      ) {
        sat = Math.max(sat, 1.2);
        con = Math.max(con, 1.07);
      } else if (
        lut === 'golden_hour.cube' ||
        lut === 'desert_dune.cube' ||
        lut === 'golden_silk.cube' ||
        lut === 'pastel_peach.cube'
      ) {
        warm = Math.max(warm, 0.22);
      } else if (
        lut === 'teal_orange_travel.cube' ||
        lut === 'tokyo_midnight.cube' ||
        lut === 'cyber_neon.cube' ||
        lut === 'imax_steel.cube' ||
        lut === 'nordic_cool.cube'
      ) {
        con = Math.max(con, 1.08);
        if (lut === 'imax_steel.cube' || lut === 'nordic_cool.cube') {
          warm = Math.min(warm, -0.18);
        }
      }

      if (Math.abs(bri) > 0.01 || Math.abs(con - 1.0) > 0.01 || Math.abs(sat - 1.0) > 0.01) {
        vSteps.push(`eq=brightness=${bri.toFixed(2)}:contrast=${con.toFixed(2)}:saturation=${sat.toFixed(2)}`);
      }
      if (Math.abs(warm) > 0.01) {
        vSteps.push(`colorbalance=rs=${(warm * 0.45).toFixed(2)}:bs=${(-warm * 0.45).toFixed(2)}`);
      }
      if (vig > 0.02) {
        vSteps.push(`vignette=angle=${(vig * 0.65).toFixed(3)}`);
      }
      const cc = blueprint.profile.color_curve;
      if (
        !seg.is_blank &&
        cc &&
        (Math.abs((cc.shadows ?? 0.25) - 0.25) > 0.02 ||
          Math.abs((cc.midtones ?? 0.5) - 0.5) > 0.02 ||
          Math.abs((cc.highlights ?? 0.75) - 0.75) > 0.02)
      ) {
        const chName =
          cc.channel === 'r' ? 'red' : cc.channel === 'g' ? 'green' : cc.channel === 'b' ? 'blue' : 'master';
        const cSh = Math.max(0.05, Math.min(0.65, Number(cc.shadows ?? 0.25))).toFixed(2);
        const cMid = Math.max(0.15, Math.min(0.85, Number(cc.midtones ?? 0.5))).toFixed(2);
        const cHi = Math.max(0.35, Math.min(0.95, Number(cc.highlights ?? 0.75))).toFixed(2);
        vSteps.push(`curves=${chName}='0/0 0.25/${cSh} 0.5/${cMid} 0.75/${cHi} 1/1'`);
      }
      const fhsl = blueprint.profile.filter_hsl;
      if (
        !seg.is_blank &&
        fhsl &&
        (Math.abs(Number(fhsl.hue_deg ?? 0)) > 0.5 ||
          Math.abs(Number(fhsl.sat_boost ?? 1.0) - 1.0) > 0.02 ||
          Math.abs(Number(fhsl.luma_shift ?? 0)) > 0.01)
      ) {
        const hDeg = Math.max(-45, Math.min(45, Number(fhsl.hue_deg ?? 0)));
        const sMul = Math.max(0.4, Math.min(2.0, Number(fhsl.sat_boost ?? 1.0)));
        const lAdd = Math.max(-0.3, Math.min(0.3, Number(fhsl.luma_shift ?? 0)));
        vSteps.push(`hue=h=${hDeg.toFixed(1)}:s=${sMul.toFixed(2)}:b=${lAdd.toFixed(2)}`);
      }

      const vfxMode = seg.clip_video_fx || blueprint.profile.video_fx || 'none';
      const fi = Math.max(0.1, Math.min(1.0, Number(blueprint.profile.fx_intensity ?? 0.8) || 0.8));
      if (vfxMode === 'vhs_98') {
        vSteps.push(`noise=alls=${Math.max(4, Math.trunc(14 * fi))}:allf=t+u,eq=saturation=0.82:contrast=1.08`);
      } else if (vfxMode === 'glitch') {
        const shift = Math.max(2, Math.trunc(5 * fi));
        vSteps.push(`rgbashift=rh=${shift}:bh=-${shift}`);
      } else if (vfxMode === 'sunbeam') {
        vSteps.push(`colorbalance=rs=${(0.14 * fi).toFixed(2)}:gs=${(0.06 * fi).toFixed(2)}:bs=${(-0.1 * fi).toFixed(2)}`);
      } else if (vfxMode === 'light_leak') {
        vSteps.push(
          `colorbalance=rs=${(0.18 * fi).toFixed(2)}:gs=${(0.04 * fi).toFixed(2)}:bs=${(-0.06 * fi).toFixed(2)},eq=brightness=${(0.04 * fi).toFixed(2)}`,
        );
      } else if (vfxMode === 'halation') {
        vSteps.push(`gblur=sigma=${(0.5 * fi).toFixed(2)},eq=brightness=${(0.05 * fi).toFixed(2)}:contrast=0.96`);
      } else if (vfxMode === 'strobe_flash') {
        vSteps.push(`eq=contrast=${(1.0 + 0.18 * fi).toFixed(2)}:brightness=${(0.04 * fi).toFixed(2)}`);
      } else if (vfxMode === 'cinema_grain') {
        vSteps.push(`noise=alls=${Math.max(3, Math.trunc(9 * fi))}:allf=t`);
      } else if (vfxMode === 'super8_frame') {
        const bPad = Math.max(14, Math.trunc(Math.min(targetW, targetH) * 0.035 * fi));
        vSteps.push(`drawbox=x=0:y=0:w=iw:h=${bPad}:color=black@0.85:t=fill`);
        vSteps.push(`drawbox=x=0:y=ih-${bPad}:w=iw:h=${bPad}:color=black@0.85:t=fill`);
        vSteps.push(`colorbalance=rs=${(0.1 * fi).toFixed(2)}:bs=${(-0.1 * fi).toFixed(2)}`);
      } else if (vfxMode === 'sepia_dust') {
        vSteps.push(
          `colorbalance=rs=${(0.22 * fi).toFixed(2)}:gs=${(0.08 * fi).toFixed(2)}:bs=${(-0.16 * fi).toFixed(2)},noise=alls=7:allf=t`,
        );
      } else if (vfxMode === 'velocity_blur') {
        vSteps.push("tmix=frames=3:weights='1 2 1'");
      } else if (vfxMode === 'cam_shake') {
        vSteps.push(`eq=contrast=${(1.0 + 0.1 * fi).toFixed(2)}:saturation=${(1.0 + 0.08 * fi).toFixed(2)}`);
      } else if (vfxMode === 'neon_edge') {
        vSteps.push(`eq=saturation=${(1.0 + 0.35 * fi).toFixed(2)}:contrast=1.14`);
      } else if (vfxMode === 'sparkle_bokeh') {
        vSteps.push(`eq=brightness=${(0.05 * fi).toFixed(2)}:saturation=${(1.0 + 0.18 * fi).toFixed(2)}`);
      } else if (vfxMode === 'cinema_bars') {
        const barH = Math.max(24, Math.trunc(targetH * 0.11));
        vSteps.push(`drawbox=x=0:y=0:w=iw:h=${barH}:color=black:t=fill`);
        vSteps.push(`drawbox=x=0:y=ih-${barH}:w=iw:h=${barH}:color=black:t=fill`);
      } else if (vfxMode === 'rec_hud') {
        vSteps.push('eq=contrast=1.06:saturation=0.95');
      } else if (vfxMode === 'crt_scan') {
        vSteps.push(`colorbalance=gs=${(0.08 * fi).toFixed(2)}:bs=${(0.06 * fi).toFixed(2)},eq=contrast=1.10`);
      } else if (vfxMode === 'blur_halo') {
        vSteps.push(`vignette=angle=${(0.58 * fi).toFixed(3)}`);
      } else if (vfxMode === 'golden_flare') {
        vSteps.push(`colorbalance=rs=${(0.22 * fi).toFixed(2)}:gs=${(0.1 * fi).toFixed(2)}:bs=${(-0.14 * fi).toFixed(2)},eq=brightness=${(0.05 * fi).toFixed(2)}`);
      } else if (vfxMode === 'dream_mist') {
        vSteps.push(`gblur=sigma=${(0.8 * fi).toFixed(2)},eq=brightness=${(0.04 * fi).toFixed(2)}:contrast=${(1.0 - 0.06 * fi).toFixed(2)}`);
      } else if (vfxMode === 'polaroid_fade') {
        vSteps.push(`eq=contrast=${(0.94).toFixed(2)}:saturation=${(0.85).toFixed(2)}:brightness=${(0.04 * fi).toFixed(2)}`);
      } else if (vfxMode === 'camcorder_90s') {
        vSteps.push(`noise=alls=${Math.max(3, Math.trunc(10 * fi))}:allf=t,colorbalance=bs=${(0.08 * fi).toFixed(2)}`);
      } else if (vfxMode === 'prism_split') {
        const shift = Math.max(2, Math.trunc(6 * fi));
        vSteps.push(`rgbashift=rh=${shift}:gh=${-Math.max(1, Math.trunc(shift / 2))}:bh=-${shift}`);
      } else if (vfxMode === 'zoom_pulse') {
        vSteps.push(`eq=contrast=${(1.0 + 0.14 * fi).toFixed(2)}:saturation=${(1.0 + 0.16 * fi).toFixed(2)}`);
      } else if (vfxMode === 'thermal_heat') {
        vSteps.push(`colorbalance=rs=${(0.28 * fi).toFixed(2)}:gs=${(-0.08 * fi).toFixed(2)}:bs=${(-0.22 * fi).toFixed(2)},eq=contrast=1.22:saturation=1.45`);
      } else if (vfxMode === 'vignette_noir') {
        vSteps.push(`eq=saturation=${(1.0 - 0.65 * fi).toFixed(2)}:contrast=1.18,vignette=angle=${(0.72 * fi).toFixed(3)}`);
      } else if (vfxMode === 'halo_bloom') {
        vSteps.push(`eq=brightness=${(0.06 * fi).toFixed(2)}:contrast=1.04:saturation=${(1.0 + 0.1 * fi).toFixed(2)}`);
      } else if (vfxMode === 'crimson_leak') {
        vSteps.push(`colorbalance=rs=${(0.24 * fi).toFixed(2)}:bs=${(-0.08 * fi).toFixed(2)},eq=brightness=${(0.03 * fi).toFixed(2)}`);
      } else if (vfxMode === 'rgb_split') {
        const shift = Math.max(2, Math.trunc(5 * fi));
        vSteps.push(`rgbashift=rh=${shift}:bh=-${shift}`);
      } else if (vfxMode === 'motion_echo') {
        vSteps.push("tmix=frames=3:weights='1 2 1'");
      }

      if (blueprint.profile.ai_sharpen || autoClarity) {
        vSteps.push(autoClarity ? 'cas=strength=0.35' : 'cas=strength=0.25');
      }
      if (segOpacity < 0.99) {
        vSteps.push(
          `colorlevels=romax=${segOpacity.toFixed(2)}:gomax=${segOpacity.toFixed(2)}:bomax=${segOpacity.toFixed(2)}`,
        );
      }

      const segFadeIn = Number(seg.fade_in_sec ?? 0.0) || 0.0;
      const segFadeOut = Number(seg.fade_out_sec ?? 0.0) || 0.0;
      const trIn = seg.transition_in || 'hard_cut';
      const animIn = seg.animation_in || 'none';
      const animDur = Math.min(0.55, Math.max(0.25, segOutDur * 0.42));

      if (animIn !== 'none' && segOutDur >= 0.4) {
        if (
          animIn === 'zoom_pop' ||
          animIn === 'whip_zoom' ||
          animIn === 'blur_zoom_in' ||
          animIn === 'spin_zoom' ||
          animIn === 'bounce' ||
          animIn === 'rubber_snap' ||
          animIn === 'halo_zoom' ||
          animIn === 'ken_burns' ||
          animIn === 'dolly_push'
        ) {
          vSteps.push(
            `scale=w='iw*(1+0.16*max(0,1-t/${animDur.toFixed(2)}))':h='ih*(1+0.16*max(0,1-t/${animDur.toFixed(2)}))':eval=frame`,
            `crop=${targetW}:${targetH}:(iw-ow)/2:(ih-oh)/2`,
            'setsar=1',
          );
        } else if (animIn === 'flash_in') {
          vSteps.push(`fade=t=in:st=0:d=${Math.min(0.35, animDur).toFixed(2)}:color=white`);
        } else if (animIn === 'glitch_in' || animIn === 'rgb_jitter' || animIn === 'glitch_snap') {
          vSteps.push(`rgbashift=rh=6:bh=-6:enable='lt(t,${animDur.toFixed(2)})'`);
        } else if (animIn !== 'fade_in' && !animIn.includes('out') && !animIn.includes('exit')) {
          vSteps.push(`fade=t=in:st=0:d=${Math.min(0.32, animDur).toFixed(2)}`);
        }
      }

      if ((animIn === 'fade_in' || segFadeIn > 0.05) && segOutDur >= 0.4) {
        const dIn = Math.min(Math.max(segFadeIn, 0.35), segOutDur * 0.45);
        vSteps.push(`fade=t=in:st=0:d=${dIn.toFixed(2)}`);
      } else if (idx > 0 && segOutDur >= 0.6 && (trIn === 'crossfade_100ms' || trIn === 'luma_fade' || trIn === 'flash_beat')) {
        const col = trIn === 'flash_beat' ? 'white' : 'black';
        vSteps.push(`fade=t=in:st=0:d=0.22:color=${col}`);
      }
      if ((segFadeOut > 0.05 || animIn === 'fade_out' || animIn === 'flash_cut_out') && segOutDur >= 0.4) {
        const dOut = Math.min(Math.max(segFadeOut, 0.38), segOutDur * 0.45);
        const stOut = Math.max(0.0, segOutDur - dOut);
        vSteps.push(
          `fade=t=out:st=${stOut.toFixed(2)}:d=${dOut.toFixed(2)}${animIn === 'flash_cut_out' ? ':color=white' : ''}`,
        );
      }

      const maskShape = seg.mask_shape || 'none';
      if (maskShape !== 'none') {
        const mScale = Math.max(0.2, Math.min(1.0, Number(seg.mask_scale ?? 1.0) || 1.0));
        const mInv = Boolean(seg.mask_invert);
        const mFeather = Number(seg.mask_feather ?? 0.0) || 0.0;
        const mXp = Number(seg.mask_x_pct ?? 50.0) || 50.0;
        const mYp = Number(seg.mask_y_pct ?? 50.0) || 50.0;
        const mRot = Number(seg.mask_rotation_deg ?? 0.0) || 0.0;
        const maskPng = path.join(tmpDir, `mask_seg_${idx}.png`);
        await writeSegmentMaskMatte(
          maskPng,
          targetW,
          targetH,
          maskShape,
          mScale,
          mInv,
          mFeather,
          mXp,
          mYp,
          blueprint.canvas.background_hex || '#07090D',
          mRot,
        );
        const maskInIdx = nextInIdx;
        nextInIdx += 1;
        extraImageInputs.push([maskPng, segOutDur + 0.1]);
        const vBaseLabel = `v${idx}_pre`;
        filterParts.push(`${vSteps.join(',')}[${vBaseLabel}]`);
        filterParts.push(`[${vBaseLabel}][${maskInIdx}:v]overlay=0:0:shortest=1[${vLabel}]`);
      } else {
        filterParts.push(`${vSteps.join(',')}[${vLabel}]`);
      }

      const vSolo = Boolean(blueprint.audio_mix.vocal_chain.solo);
      const mSolo = Boolean(blueprint.audio_mix.bg_music.solo);
      const voiceMuted = Boolean(blueprint.audio_mix.vocal_chain.mute || (mSolo && !vSolo));
      const rawSegVol =
        (Number(seg.volume ?? 1.0) || 1.0) * (Number(blueprint.audio_mix.vocal_chain.volume ?? 1.0) || 1.0);
      const segVol = voiceMuted ? 0.0 : Math.max(0.0, Math.min(2.0, rawSegVol));

      if (!seg.is_blank && clipHasAudio[seg.clip_id]) {
        const fadeD = Math.min(0.025, segOutDur / 4.0);
        const fadeOutSt = Math.max(0.0, segOutDur - fadeD);
        const vfxAudio = blueprint.audio_mix.vocal_chain.voice_fx || 'original';
        const voiceFxSteps: string[] = [];
        if (vfxAudio === 'chipmunk') {
          voiceFxSteps.push('asetrate=48000*1.28', 'aresample=48000', 'atempo=0.78125');
        } else if (vfxAudio === 'deep') {
          voiceFxSteps.push('asetrate=48000*0.78', 'aresample=48000', 'atempo=1.28205');
        } else if (vfxAudio === 'echo') {
          voiceFxSteps.push('aecho=0.8:0.88:120:0.45');
        } else if (vfxAudio === 'radio') {
          voiceFxSteps.push('highpass=f=350', 'lowpass=f=3200');
        } else if (vfxAudio === 'robot') {
          voiceFxSteps.push('aecho=0.8:0.88:14:0.55', 'highpass=f=220');
        }
        const pitchSt = Number(blueprint.audio_mix.vocal_chain.pitch_semitones ?? 0.0) || 0.0;
        if (Math.abs(pitchSt) >= 0.2 && vfxAudio !== 'chipmunk' && vfxAudio !== 'deep') {
          const pitchRatio = 2.0 ** (pitchSt / 12.0);
          voiceFxSteps.push(
            `asetrate=48000*${pitchRatio.toFixed(4)}`,
            'aresample=48000',
            `atempo=${(1.0 / pitchRatio).toFixed(4)}`,
          );
        }
        const aSteps = [
          `[${inI}:a]atrim=start=${seg.source_start_sec.toFixed(3)}:end=${seg.source_end_sec.toFixed(3)}`,
          'asetpts=PTS-STARTPTS',
          ...(seg.reversed ? ['areverse'] : []),
          ...buildAtempoFilters(clampedSpeed),
          ...voiceFxSteps,
          `volume=${segVol.toFixed(2)}`,
          `afade=t=in:st=0:d=${fadeD.toFixed(3)}`,
          `afade=t=out:st=${fadeOutSt.toFixed(3)}:d=${fadeD.toFixed(3)}`,
          `aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[${aLabel}]`,
        ];
        filterParts.push(aSteps.join(','));
      } else {
        filterParts.push(`anullsrc=r=48000:cl=stereo:d=${segOutDur.toFixed(3)}[${aLabel}]`);
      }

      concatInputs.push(`[${vLabel}][${aLabel}]`);
    }

    const nSegs = activeSegments.length;
    filterParts.push(`${concatInputs.join('')}concat=n=${nSegs}:v=1:a=1[v_cat][a_cat]`);
    let curV = 'v_cat';

    const bgBlurEnabled = Boolean(blueprint.canvas.background_blur);
    const rawBgPad = Math.max(0, Math.min(24, Math.trunc(Number(blueprint.canvas.background_padding ?? 0) || 0)));
    const bgPad = bgBlurEnabled && rawBgPad === 0 ? 10 : rawBgPad;
    if (bgPad > 0) {
      const scalePad = bgPad * 2;
      const innerW = Math.max(64, Math.trunc((targetW - scalePad * 2) / 2) * 2);
      const innerH = Math.max(64, Math.trunc((targetH - scalePad * 2) / 2) * 2);
      const nextV = 'v_pad';
      if (bgBlurEnabled) {
        const blurAmt = Math.max(4, Math.min(40, Number(blueprint.canvas.background_blur_amount ?? 20) || 20));
        const sigma = Math.max(4, Math.min(26, Math.round(blurAmt * 0.65)));
        filterParts.push(`[${curV}]split[v_bg_raw][v_fg_raw]`);
        filterParts.push(
          `[v_bg_raw]scale=${targetW}:${targetH}:force_original_aspect_ratio=increase:force_divisible_by=2,` +
            `crop=${targetW}:${targetH},gblur=sigma=${sigma},eq=brightness=-0.05:saturation=1.06,setsar=1[v_bg_blur]`,
        );
        filterParts.push(
          `[v_fg_raw]scale=${innerW}:${innerH}:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1[v_fg_fit]`,
        );
        filterParts.push(`[v_bg_blur][v_fg_fit]overlay=(W-w)/2:(H-h)/2:shortest=1[${nextV}]`);
      } else {
        const padHex = (
          blueprint.canvas.background_gradient?.[0] ||
          blueprint.canvas.background_hex ||
          '#07090D'
        ).replace(/^#/, '');
        const padC = padHex.length === 6 ? `0x${padHex}` : 'black';
        filterParts.push(
          `[${curV}]scale=${innerW}:${innerH}:force_original_aspect_ratio=decrease:force_divisible_by=2,` +
            `pad=${targetW}:${targetH}:(ow-iw)/2:(oh-ih)/2:${padC},setsar=1[${nextV}]`,
        );
      }
      curV = nextV;
    }

    const frameStyle = blueprint.canvas.frame_style || 'none';
    if (frameStyle === 'neon') {
      const nextV = 'v_frm';
      filterParts.push(`[${curV}]drawbox=x=0:y=0:w=iw:h=ih:color=0x22d3ee:t=10[${nextV}]`);
      curV = nextV;
    } else if (frameStyle === 'polaroid') {
      const nextV = 'v_frm';
      filterParts.push(
        `[${curV}]drawbox=x=0:y=0:w=iw:h=ih:color=0xfafaf9:t=18,` +
          `drawbox=x=0:y=ih-48:w=iw:h=48:color=0xfafaf9:t=fill[${nextV}]`,
      );
      curV = nextV;
    } else if (frameStyle === 'cinema') {
      const nextV = 'v_frm';
      const barF = Math.max(24, Math.trunc(targetH * 0.08));
      filterParts.push(
        `[${curV}]drawbox=x=0:y=0:w=iw:h=${barF}:color=black:t=fill,` +
          `drawbox=x=0:y=ih-${barF}:w=iw:h=${barF}:color=black:t=fill[${nextV}]`,
      );
      curV = nextV;
    }

    for (let pIdx = 0; pIdx < pipItems.length; pIdx += 1) {
      const pip = pipItems[pIdx];
      const pw = Math.max(
        64,
        Math.trunc((targetW * 0.28 * Math.max(0.5, Math.min(2.4, Number(pip.scale ?? 1.0) || 1.0))) / 2) * 2,
      );
      const pShape = pip.shape || 'rounded';
      const ph =
        pShape === 'circle' || pShape === 'diamond' || pShape === 'heart'
          ? pw
          : Math.max(48, Math.trunc((pw * (pShape === 'pill' ? 0.68 : 1.25)) / 2) * 2);
      const cxPx = Math.round((targetW * Number(pip.x_pct)) / 100.0);
      const cyPx = Math.round((targetH * Number(pip.y_pct)) / 100.0);
      const pSt = Math.max(0.0, Number(pip.start_sec ?? 0.0) || 0.0);
      const pEn = Math.max(pSt + 0.2, Number(pip.end_sec ?? (totalDur || 5.0)) || 5.0);
      const pOp = Math.max(0.2, Math.min(1.0, Number(pip.opacity ?? 1.0) || 1.0));
      const pBw = Number(pip.border_width ?? 2.0) || 0.0;
      const pBcol = pip.border_color || '#ffffff';
      const pRot = Number(pip.rotation_deg ?? 0.0) || 0.0;

      const alphaPng = path.join(tmpDir, `pip_alpha_${pIdx}.png`);
      const borderPng = path.join(tmpDir, `pip_border_${pIdx}.png`);
      await writePipCutoutAssets(alphaPng, borderPng, pw, ph, pShape, pOp, pBw, pBcol);

      const alphaInIdx = nextInIdx;
      const borderInIdx = nextInIdx + 1;
      nextInIdx += 2;
      const pipDur = Math.max(0.5, totalDur + 0.2);
      extraImageInputs.push([alphaPng, pipDur]);
      extraImageInputs.push([borderPng, pipDur]);

      const mainBranch = `v_pm_${pIdx}`;
      const pipSrc = `v_ps_${pIdx}`;
      const pipScaled = `v_psc_${pIdx}`;
      const pipRgba = `v_prgba_${pIdx}`;
      const pipMasked = `v_pmsk_${pIdx}`;
      const pipBordered = `v_pbrd_${pIdx}`;
      const pipOut = `v_pip_${pIdx}`;

      const pCid = pip.source_clip_id;
      let pipScaleSteps: string[];
      if (pCid && pCid in inputIdx) {
        const pClipIn = inputIdx[pCid];
        filterParts.push(`[${curV}]null[${mainBranch}]`);
        pipScaleSteps = [
          `[${pClipIn}:v]trim=duration=${pipDur.toFixed(3)},setpts=PTS-STARTPTS,fps=${targetFps},setsar=1`,
        ];
      } else {
        filterParts.push(`[${curV}]split=2[${mainBranch}][${pipSrc}]`);
        pipScaleSteps = [`[${pipSrc}]null`];
      }

      if (pip.flip_h) pipScaleSteps.push('hflip');
      if (pip.flip_v) pipScaleSteps.push('vflip');
      pipScaleSteps.push(`scale=${pw}:${ph}:force_original_aspect_ratio=increase:force_divisible_by=2`);
      pipScaleSteps.push(`crop=${pw}:${ph},format=rgba`);
      filterParts.push(`${pipScaleSteps.join(',')}[${pipScaled}]`);
      filterParts.push(`[${alphaInIdx}:v]format=gray[${pipRgba}]`);
      filterParts.push(`[${pipScaled}][${pipRgba}]alphamerge[${pipMasked}]`);

      if (pBw > 0 && pBcol.toLowerCase() !== 'transparent') {
        filterParts.push(`[${pipMasked}][${borderInIdx}:v]overlay=0:0:shortest=1[${pipBordered}]`);
      } else {
        filterParts.push(`[${pipMasked}]null[${pipBordered}]`);
      }

      let pipFinalSrc = pipBordered;
      if (pip.chroma_key_hex) {
        const keyHex = pip.chroma_key_hex.replace(/^#/, '');
        if (/^[0-9a-fA-F]{6}$/.test(keyHex)) {
          const pipKeyLbl = `v_pkey_${pIdx}`;
          filterParts.push(`[${pipFinalSrc}]colorkey=0x${keyHex}:0.28:0.12[${pipKeyLbl}]`);
          pipFinalSrc = pipKeyLbl;
        }
      }
      if (Math.abs(pRot % 360.0) > 0.5) {
        const rad = (pRot * Math.PI) / 180.0;
        const pipRotLbl = `v_prot_${pIdx}`;
        filterParts.push(
          `[${pipFinalSrc}]rotate=${rad.toFixed(4)}:c=none:ow=rotw(${rad.toFixed(4)}):oh=roth(${rad.toFixed(4)})[${pipRotLbl}]`,
        );
        pipFinalSrc = pipRotLbl;
      }

      filterParts.push(
        `[${mainBranch}][${pipFinalSrc}]` +
          `overlay=x='max(0,min(W-w,${cxPx}-w/2))':y='max(0,min(H-h,${cyPx}-h/2))':` +
          `enable='between(t,${pSt.toFixed(2)},${pEn.toFixed(2)})':shortest=1[${pipOut}]`,
      );
      curV = pipOut;
    }

    const vocalChain = blueprint.audio_mix.vocal_chain;
    const enhanceOn = Boolean(vocalChain.voice_enhance_enabled);
    const enhanceMode = String(vocalChain.voice_enhance_mode || 'studio_crisp');
    const nrStrength = Math.max(0, Math.min(1, Number(vocalChain.noise_reduction_strength ?? 0.75)));
    const voiceSteps = ['highpass=f=85'];
    if (enhanceOn) {
      const nfDb = Math.round(-18 - nrStrength * 14); // -18dB to -32dB noise floor
      voiceSteps.push(`afftdn=nf=${nfDb}:nt=w`);
      if (enhanceMode === 'podcast_warm') {
        voiceSteps.push('equalizer=f=180:t=q:w=1.2:g=3.2', 'equalizer=f=3200:t=q:w=1.1:g=2.4');
      } else if (enhanceMode === 'broadcast') {
        voiceSteps.push('equalizer=f=140:t=q:w=1.0:g=2.8', 'equalizer=f=4500:t=q:w=1.3:g=3.8');
      } else if (enhanceMode === 'de_noise') {
        voiceSteps.push('equalizer=f=240:t=q:w=1.1:g=1.4', 'equalizer=f=3800:t=q:w=1.2:g=2.2');
      } else {
        voiceSteps.push('equalizer=f=220:t=q:w=1.2:g=2.2', 'equalizer=f=3600:t=q:w=1.2:g=3.4');
      }
      voiceSteps.push('acompressor=threshold=-20dB:ratio=4:attack=8:release=100');
    } else {
      voiceSteps.push(
        'equalizer=f=220:t=q:w=1.2:g=2.0',
        'equalizer=f=4000:t=q:w=1.2:g=2.5',
        'acompressor=threshold=-18dB:ratio=3:attack=10:release=120',
      );
    }
    voiceSteps.push('loudnorm=I=-14:TP=-1.0:LRA=11');
    filterParts.push(`[a_cat]${voiceSteps.join(',')}[a_voice_norm]`);

    const mixInputs: string[] = ['[a_voice_norm]'];

    const bgMusic = blueprint.audio_mix.bg_music;
    const vSoloEff = Boolean(blueprint.audio_mix.vocal_chain.solo);
    const mSoloEff = Boolean(bgMusic.solo);
    const musicMutedEff = Boolean(bgMusic.mute || (vSoloEff && !mSoloEff));
    const bgVol = Number(bgMusic.base_volume ?? 0.32) || 0.0;

    if ((bgMusic.genre || 'None') !== 'None' && bgVol > 0.01 && !musicMutedEff) {
      let musicFile: string | null = null;
      const rawMusicUrl = bgMusic.audio_url || '';
      if (projectAudioDir && rawMusicUrl.includes('/audio/')) {
        const cand = path.join(projectAudioDir, path.basename(rawMusicUrl.split('?')[0]));
        if (fs.existsSync(cand)) musicFile = cand;
      }
      if (!musicFile && audioCacheDir && bgMusic.track_id) {
        musicFile = ensureMusicPreviewWav(audioCacheDir, String(bgMusic.track_id));
      }
      if (musicFile && fs.existsSync(musicFile)) {
        const musicInIdx = nextInIdx;
        nextInIdx += 1;
        extraAudioInputs.push(musicFile);
        const mSt = Math.max(0.0, Number(bgMusic.start_sec ?? 0.0) || 0.0);
        const mEn = Number(bgMusic.end_sec ?? (totalDur || 8.0)) || 8.0;
        const mDur = Math.max(0.3, mEn - mSt);
        const effVol =
          bgMusic.duck_enabled && !blueprint.audio_mix.vocal_chain.mute
            ? Number(bgMusic.ducked_volume ?? bgVol) || bgVol
            : bgVol;
        const fadeLen = Math.min(1.5, mDur * 0.3, Number(bgMusic.fade_duration_sec ?? 0.8) || 0.8);
        const mOff = Math.max(0.0, Number(bgMusic.track_offset_sec ?? 0.0) || 0.0);
        const mLoop = bgMusic.loop_song !== false;
        const srcChain = mLoop ? `[${musicInIdx}:a]aloop=loop=-1:size=2e+09,` : `[${musicInIdx}:a]`;
        const mSteps = [
          `${srcChain}atrim=start=${mOff.toFixed(3)}:end=${(mOff + mDur).toFixed(3)}`,
          'asetpts=PTS-STARTPTS',
          `volume=${Math.max(0.0, Math.min(1.5, effVol)).toFixed(2)}`,
        ];
        if (bgMusic.fade_in !== false && fadeLen >= 0.1) {
          mSteps.push(`afade=t=in:st=0:d=${fadeLen.toFixed(2)}`);
        }
        if (bgMusic.fade_out !== false && fadeLen >= 0.1) {
          mSteps.push(`afade=t=out:st=${Math.max(0.0, mDur - fadeLen).toFixed(2)}:d=${fadeLen.toFixed(2)}`);
        }
        if (mSt > 0.02) {
          const delayMs = Math.round(mSt * 1000);
          mSteps.push(`adelay=${delayMs}|${delayMs}`);
        }
        mSteps.push('aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a_music]');
        filterParts.push(mSteps.join(','));
        mixInputs.push('[a_music]');
      }
    }

    const sfxEvents = (blueprint.sfx_events ?? []).slice(0, 6);
    for (let sIdx = 0; sIdx < sfxEvents.length; sIdx += 1) {
      const ev = sfxEvents[sIdx];
      let evFile: string | null = null;
      const rawEvUrl = ev.audio_url || '';
      if (projectAudioDir && rawEvUrl.includes('/audio/')) {
        const cand = path.join(projectAudioDir, path.basename(rawEvUrl.split('?')[0]));
        if (fs.existsSync(cand)) evFile = cand;
      }
      if (!evFile && audioCacheDir && ev.sfx_id && ev.sfx_id !== 'voiceover_rec') {
        evFile = ensureSfxPreviewWav(audioCacheDir, ev.sfx_id);
      }
      if (evFile && fs.existsSync(evFile)) {
        const evIdx = nextInIdx;
        nextInIdx += 1;
        extraAudioInputs.push(evFile);
        const evDelay = Math.max(0, Math.round((Number(ev.at_sec ?? 0.0) || 0.0) * 1000));
        const evVol = Math.max(0.05, Math.min(1.5, Number(ev.volume ?? 0.85) || 0.85));
        const lbl = `a_ev_${sIdx}`;
        const evChain =
          `[${evIdx}:a]asetpts=PTS-STARTPTS,volume=${evVol.toFixed(2)},` +
          (evDelay > 0 ? `adelay=${evDelay}|${evDelay},` : '') +
          `aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[${lbl}]`;
        filterParts.push(evChain);
        mixInputs.push(`[${lbl}]`);
      }
    }

    if (mixInputs.length === 1) {
      filterParts.push('[a_voice_norm]anull[a_master]');
    } else {
      filterParts.push(
        `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:normalize=0[a_master]`,
      );
    }

    const assContent = buildAssSubtitles(blueprint, platform, targetW, targetH);
    const hasDialogues = blueprint.captions.enabled !== false && assContent.includes('Dialogue:');
    let vMap = `[${curV}]`;
    if (hasDialogues) {
      fs.writeFileSync(path.join(tmpDir, 'captions.ass'), assContent, 'utf-8');
      filterParts.push(`[${curV}]ass=captions.ass[v_master]`);
      vMap = '[v_master]';
    }

    const vcodec = codec === 'h265' ? 'libx265' : 'libx264';
    const crfVal = bitrateTier === 'master' ? '15' : bitrateTier === 'standard' ? '22' : '18';

    const args: string[] = ['-y'];
    for (const cid of orderedClipIds) {
      args.push('-i', clipPaths[cid]);
    }
    for (const [imgPath, imgDur] of extraImageInputs) {
      args.push('-loop', '1', '-framerate', String(targetFps), '-t', imgDur.toFixed(3), '-i', imgPath);
    }
    for (const audPath of extraAudioInputs) {
      args.push('-i', audPath);
    }

    args.push(
      '-filter_complex',
      filterParts.join(';'),
      '-map',
      vMap,
      '-map',
      '[a_master]',
      '-c:v',
      vcodec,
      '-preset',
      'fast',
      '-crf',
      crfVal,
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-b:a',
      '256k',
      '-movflags',
      '+faststart',
      outputPath,
    );

    await runCmd(ffmpegBin, args, { cwd: tmpDir });
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }

  const outMeta = await probeVideo(outputPath, ffmpegBin, ffprobeBin);
  const stat = fs.statSync(outputPath);
  return {
    duration_sec: outMeta.duration_sec,
    file_size_bytes: stat.size,
    width: outMeta.width,
    height: outMeta.height,
  };
}
