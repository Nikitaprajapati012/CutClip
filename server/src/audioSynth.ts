import fs from 'node:fs';
import path from 'node:path';

export const SAMPLE_RATE = 44100;

export const SONG_PROFILES: Record<string, [number, string, number]> = {
  lofi_indie_01: [104, 'lofi', 220.0],
  lofi_rain_06: [84, 'lofi', 196.0],
  lofi_vinyl_08: [90, 'lofi', 246.94],
  lofi_tokyo_09: [96, 'lofi', 261.63],
  trap_hype_02: [128, 'hype', 110.0],
  club_hype_07: [134, 'hype', 130.81],
  drill_pulse_10: [140, 'hype', 98.0],
  phonk_drive_11: [138, 'hype', 123.47],
  synth_neon_04: [118, 'cinema', 164.81],
  hans_rise_12: [88, 'cinema', 146.83],
  noir_piano_13: [74, 'cinema', 174.61],
  atlas_pulse_14: [110, 'cinema', 196.0],
  pop_ukulele_05: [112, 'pop', 293.66],
  disco_funk_15: [120, 'pop', 220.0],
  summer_house_16: [122, 'pop', 246.94],
  retro_pop_17: [116, 'pop', 261.63],
  acoustic_sun_03: [92, 'acoustic', 196.0],
  fingerstyle_18: [86, 'acoustic', 220.0],
  bossa_cafe_19: [108, 'acoustic', 246.94],
  marimba_fresh_20: [114, 'acoustic', 329.63],
  ambient_pad_21: [70, 'ambient', 146.83],
  glass_bells_22: [80, 'ambient', 293.66],
  space_horizon_23: [76, 'ambient', 130.81],
  afro_lagos_24: [106, 'afro', 220.0],
  afro_ama_25: [113, 'afro', 196.0],
  afro_palm_26: [100, 'afro', 246.94],
  game_boss_27: [144, 'gaming', 164.81],
  game_cyber_28: [132, 'gaming', 146.83],
  game_retro_29: [126, 'gaming', 261.63],
};

export const SFX_DURATIONS: Record<string, number> = {
  whoosh: 0.7,
  pop: 0.35,
  ding: 0.6,
  bass_drop: 1.4,
  shutter: 0.3,
  glitch_zap: 0.5,
  magic_chime: 0.9,
  riser_build: 1.6,
  applause: 1.8,
  whip_swoosh: 0.55,
  vinyl_spin: 0.85,
  notify_ping: 0.45,
  impact_hit: 1.1,
  keyboard_clk: 0.4,
  tick_tock: 1.0,
};

function createSeededRng(seedStr: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = (h >>> 0) || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return ((state >>> 0) % 1000000) / 1000000;
  };
}

export function writeStereoWav(
  outPath: string,
  left: Float64Array,
  right: Float64Array,
  sampleRate = SAMPLE_RATE,
): string {
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  let peak = 0.1;
  for (let i = 0; i < left.length; i += 1) {
    const al = Math.abs(left[i]);
    const ar = Math.abs(right[i]);
    if (al > peak) peak = al;
    if (ar > peak) peak = ar;
  }
  const scale = 27500.0 / Math.max(1.0, peak);
  const numSamples = left.length;
  const dataBytes = numSamples * 4; // 2 channels * 2 bytes
  const buf = Buffer.alloc(44 + dataBytes);

  buf.write('RIFF', 0, 'ascii');
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8, 'ascii');
  buf.write('fmt ', 12, 'ascii');
  buf.writeUInt32LE(16, 16); // PCM fmt chunk size
  buf.writeUInt16LE(1, 20); // PCM format
  buf.writeUInt16LE(2, 22); // stereo
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 4, 28); // byte rate
  buf.writeUInt16LE(4, 32); // block align
  buf.writeUInt16LE(16, 34); // bits per sample
  buf.write('data', 36, 'ascii');
  buf.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < numSamples; i += 1) {
    const cl = Math.max(-32767, Math.min(32767, Math.trunc(left[i] * scale)));
    const cr = Math.max(-32767, Math.min(32767, Math.trunc(right[i] * scale)));
    const offset = 44 + i * 4;
    buf.writeInt16LE(cl, offset);
    buf.writeInt16LE(cr, offset + 2);
  }

  fs.writeFileSync(outPath, buf);
  return outPath;
}

export function writeMonoWav(outPath: string, samples: Float64Array, sampleRate = SAMPLE_RATE): string {
  return writeStereoWav(outPath, samples, samples, sampleRate);
}

export function ensureMusicPreviewWav(cacheDir: string, trackId: string, durationSec = 12.0): string {
  const safeId = path.basename(trackId);
  const outPath = path.join(cacheDir, 'music_v2', `${safeId}.wav`);
  if (fs.existsSync(outPath)) {
    return outPath;
  }

  const [bpm, style, rootHz] = SONG_PROFILES[safeId] ?? [104, 'lofi', 220.0];
  const totalSamples = Math.trunc(SAMPLE_RATE * Math.max(2.0, Math.min(20.0, durationSec)));
  const beatSec = 60.0 / Math.max(60, bpm);
  const rng = createSeededRng(safeId);

  const chordRatios = [
    [1.0, 1.25, 1.5, 1.875],
    [1.125, 1.333, 1.681, 2.0],
    [0.89, 1.125, 1.333, 1.667],
    [0.75, 1.0, 1.25, 1.5],
  ];
  const melodySteps = [1.0, 1.25, 1.5, 1.875, 1.5, 1.333, 1.25, 1.125];

  const left = new Float64Array(totalSamples);
  const right = new Float64Array(totalSamples);
  const fadeSamples = Math.trunc(0.05 * SAMPLE_RATE);

  for (let i = 0; i < totalSamples; i += 1) {
    const t = i / SAMPLE_RATE;
    const beatIdx = Math.trunc(t / beatSec);
    const beatPos = (t % beatSec) / beatSec;
    const eighthIdx = Math.trunc(t / (beatSec * 0.5));
    const eighthPos = (t % (beatSec * 0.5)) / (beatSec * 0.5);
    const chord = chordRatios[Math.trunc(beatIdx / 2) % chordRatios.length];
    const bassF = rootHz * 0.5 * chord[0];

    let bass =
      0.24 * Math.sin(2.0 * Math.PI * bassF * t) * (0.65 + 0.35 * Math.exp(-beatPos * 4.5));

    let drum = 0.0;
    if (beatIdx % 2 === 0 && beatPos < 0.22) {
      const kEnv = Math.exp(-beatPos * 19.0);
      const kFreq = 128.0 * Math.exp(-beatPos * 14.0) + 44.0;
      drum += 0.44 * kEnv * Math.sin(2.0 * Math.PI * kFreq * beatPos);
    }
    if (beatIdx % 2 === 1 && beatPos < 0.16) {
      const sEnv = Math.exp(-beatPos * 24.0);
      drum +=
        sEnv *
        (0.18 * (rng() * 2.0 - 1.0) + 0.14 * Math.sin(2.0 * Math.PI * 195.0 * beatPos));
    }
    if (eighthPos < 0.08) {
      drum += 0.08 * Math.exp(-eighthPos * 38.0) * (rng() * 2.0 - 1.0);
    }

    const chordEnv =
      0.52 + 0.48 * Math.exp(-((t % (beatSec * 2.0)) / (beatSec * 2.0)) * 3.5);
    let padL = 0.0;
    let padR = 0.0;
    for (let ci = 0; ci < chord.length; ci += 1) {
      const freq = rootHz * chord[ci];
      const det = 1.0 + (ci % 2 === 0 ? 0.0025 : -0.0025);
      padL += 0.11 * chordEnv * Math.sin(2.0 * Math.PI * freq * t);
      padR += 0.11 * chordEnv * Math.sin(2.0 * Math.PI * (freq * det) * t);
    }

    const melRatio = melodySteps[eighthIdx % melodySteps.length];
    const melMult = style === 'pop' || style === 'gaming' || style === 'hype' ? 2.0 : 1.5;
    const melF = rootHz * chord[0] * melRatio * melMult;
    const melEnv = Math.exp(-eighthPos * (style !== 'ambient' ? 6.5 : 3.2));
    let mel =
      0.18 *
      melEnv *
      (Math.sin(2.0 * Math.PI * melF * t) + 0.32 * Math.sin(4.0 * Math.PI * melF * t));

    if (style === 'hype') {
      drum *= 1.25;
      bass += 0.14 * Math.sin(2.0 * Math.PI * (bassF * 2.0) * t) * Math.exp(-beatPos * 6.0);
    } else if (style === 'afro') {
      const syncStep = Math.trunc(t / (beatSec * 0.25)) % 4;
      if (syncStep === 0 || syncStep === 2 || syncStep === 3) {
        const logP = (t % (beatSec * 0.25)) / (beatSec * 0.25);
        drum +=
          0.28 * Math.exp(-logP * 9.0) * Math.sin(2.0 * Math.PI * (bassF * 1.5) * t);
      }
    } else if (style === 'gaming') {
      const sq = Math.sin(2.0 * Math.PI * melF * t) >= 0 ? 1.0 : -1.0;
      mel = 0.13 * melEnv * sq + 0.09 * mel;
    } else if (style === 'lofi') {
      padL += 0.009 * (rng() * 2.0 - 1.0);
      padR += 0.009 * (rng() * 2.0 - 1.0);
    }

    let fade = 1.0;
    if (i < fadeSamples) {
      fade = i / Math.max(1, fadeSamples);
    } else if (i > totalSamples - fadeSamples) {
      fade = (totalSamples - i) / Math.max(1, fadeSamples);
    }

    left[i] = Math.max(-0.98, Math.min(0.98, (bass + drum + padL + mel * 0.85) * fade));
    right[i] = Math.max(-0.98, Math.min(0.98, (bass + drum + padR + mel * 1.05) * fade));
  }

  return writeStereoWav(outPath, left, right);
}

export function ensureSfxPreviewWav(cacheDir: string, sfxId: string): string {
  const safeId = path.basename(sfxId);
  const outPath = path.join(cacheDir, 'sfx_v2', `${safeId}.wav`);
  if (fs.existsSync(outPath)) {
    return outPath;
  }

  const dur = SFX_DURATIONS[safeId] ?? 0.7;
  const n = Math.trunc(SAMPLE_RATE * dur);
  const rng = createSeededRng(safeId);
  const samples = new Float64Array(n);

  for (let i = 0; i < n; i += 1) {
    const t = i / SAMPLE_RATE;
    const p = t / Math.max(0.01, dur);
    let sig = 0.0;
    if (safeId === 'whoosh' || safeId === 'whip_swoosh') {
      const env = Math.pow(Math.sin(Math.PI * p), 1.3);
      const sweep = Math.sin(2.0 * Math.PI * (240.0 + 780.0 * p) * t);
      sig = env * (0.45 * (rng() * 2.0 - 1.0) + 0.35 * sweep);
    } else if (safeId === 'pop') {
      const env = Math.exp(-p * 14.0);
      const freq = 680.0 - 460.0 * p;
      sig = 0.75 * env * Math.sin(2.0 * Math.PI * freq * t);
    } else if (safeId === 'ding' || safeId === 'notify_ping' || safeId === 'magic_chime') {
      const env = Math.exp(-p * 6.0);
      const f0 = safeId === 'ding' ? 880.0 : safeId === 'notify_ping' ? 1174.66 : 1318.51;
      sig =
        0.45 *
        env *
        (Math.sin(2.0 * Math.PI * f0 * t) +
          0.45 * Math.sin(2.0 * Math.PI * f0 * 1.5 * t) +
          0.25 * Math.sin(2.0 * Math.PI * f0 * 2.0 * t));
    } else if (safeId === 'bass_drop' || safeId === 'impact_hit') {
      const env = Math.exp(-p * 4.2);
      const freq = 150.0 * Math.exp(-p * 5.0) + 38.0;
      sig = 0.85 * env * Math.sin(2.0 * Math.PI * freq * t);
    } else if (safeId === 'shutter' || safeId === 'keyboard_clk' || safeId === 'tick_tock') {
      const burst = p < 0.14 || (safeId === 'tick_tock' && p > 0.48 && p < 0.62);
      if (burst) {
        sig = 0.65 * (rng() * 2.0 - 1.0) + 0.3 * Math.sin(2.0 * Math.PI * 1400.0 * t);
      }
    } else if (safeId === 'riser_build') {
      const env = Math.pow(p, 1.2);
      const freq = 180.0 + 1100.0 * Math.pow(p, 1.8);
      sig = 0.65 * env * Math.sin(2.0 * Math.PI * freq * t);
    } else if (safeId === 'glitch_zap') {
      const env = Math.exp(-p * 6.5);
      const freq = 440.0 + (Math.trunc(p * 14) % 2 === 0 ? 420.0 : -180.0);
      sig = 0.6 * env * Math.sin(2.0 * Math.PI * freq * t);
    } else if (safeId === 'vinyl_spin') {
      const env = 1.0 - p * 0.85;
      const freq = 420.0 * (1.0 - 0.72 * p);
      sig = 0.6 * env * Math.sin(2.0 * Math.PI * freq * t);
    } else {
      const env = Math.pow(Math.sin(Math.PI * p), 0.7);
      sig = 0.55 * env * (rng() * 2.0 - 1.0);
    }

    samples[i] = Math.max(-0.98, Math.min(0.98, sig));
  }

  return writeMonoWav(outPath, samples);
}
