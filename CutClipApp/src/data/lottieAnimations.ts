/**
 * Lifetime-Free Open-Source (MIT / Bodymovin 5.x) Lottie Vector Animation Presets.
 * Rendered natively via `lottie-react-native` (Apache-2.0) for 60fps Reels overlays,
 * template previews, and creator motion graphics with zero API key requirements.
 */
export type LottiePresetId =
  | 'lottie_sparkle_burst'
  | 'lottie_pulse_ring'
  | 'lottie_eq_wave'
  | 'lottie_confetti_drop'
  | 'lottie_rec_sweep';

export interface LottieAnimationJson {
  v: string;
  fr: number;
  ip: number;
  op: number;
  w: number;
  h: number;
  nm: string;
  ddd: number;
  assets: unknown[];
  layers: unknown[];
}

function makeSolidColor(hex: string): [number, number, number, number] {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2) || 'ff', 16) / 255;
  const g = parseInt(clean.slice(2, 4) || 'ff', 16) / 255;
  const b = parseInt(clean.slice(4, 6) || 'ff', 16) / 255;
  return [Number(r.toFixed(3)), Number(g.toFixed(3)), Number(b.toFixed(3)), 1];
}

function buildSparkleBurstLottie(accentHex = '#fbbf24'): LottieAnimationJson {
  const col = makeSolidColor(accentHex);
  const white: [number, number, number, number] = [1, 1, 1, 1];
  return {
    v: '5.7.4',
    fr: 30,
    ip: 0,
    op: 60,
    w: 120,
    h: 120,
    nm: 'SparkleBurst',
    ddd: 0,
    assets: [],
    layers: [
      {
        ddd: 0,
        ind: 1,
        ty: 4,
        nm: 'MainStar',
        sr: 1,
        ks: {
          o: {
            a: 1,
            k: [
              { t: 0, s: [35], e: [100] },
              { t: 30, s: [100], e: [35] },
              { t: 60, s: [35] },
            ],
          },
          r: {
            a: 1,
            k: [
              { t: 0, s: [0], e: [180] },
              { t: 60, s: [180] },
            ],
          },
          p: { a: 0, k: [60, 60, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: {
            a: 1,
            k: [
              { t: 0, s: [75, 75, 100], e: [112, 112, 100] },
              { t: 30, s: [112, 112, 100], e: [75, 75, 100] },
              { t: 60, s: [75, 75, 100] },
            ],
          },
        },
        shapes: [
          {
            ty: 'gr',
            nm: 'StarGroup',
            it: [
              {
                ty: 'sr',
                sy: 1,
                d: 1,
                pt: { a: 0, k: 4 },
                p: { a: 0, k: [0, 0] },
                r: { a: 0, k: 0 },
                ir: { a: 0, k: 11 },
                is: { a: 0, k: 0 },
                or: { a: 0, k: 34 },
                os: { a: 0, k: 0 },
              },
              { ty: 'fl', c: { a: 0, k: col }, o: { a: 0, k: 100 }, r: 1 },
              { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
          },
        ],
        ip: 0,
        op: 60,
        st: 0,
      },
      {
        ddd: 0,
        ind: 2,
        ty: 4,
        nm: 'SatelliteSpark',
        sr: 1,
        ks: {
          o: {
            a: 1,
            k: [
              { t: 0, s: [90], e: [20] },
              { t: 30, s: [20], e: [90] },
              { t: 60, s: [90] },
            ],
          },
          r: { a: 0, k: 22 },
          p: { a: 0, k: [92, 28, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [100, 100, 100] },
        },
        shapes: [
          {
            ty: 'gr',
            nm: 'SmallStar',
            it: [
              {
                ty: 'sr',
                sy: 1,
                d: 1,
                pt: { a: 0, k: 4 },
                p: { a: 0, k: [0, 0] },
                r: { a: 0, k: 0 },
                ir: { a: 0, k: 4 },
                is: { a: 0, k: 0 },
                or: { a: 0, k: 13 },
                os: { a: 0, k: 0 },
              },
              { ty: 'fl', c: { a: 0, k: white }, o: { a: 0, k: 95 }, r: 1 },
              { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
          },
        ],
        ip: 0,
        op: 60,
        st: 0,
      },
    ],
  };
}

function buildPulseRingLottie(accentHex = '#38bdf8'): LottieAnimationJson {
  const col = makeSolidColor(accentHex);
  return {
    v: '5.7.4',
    fr: 30,
    ip: 0,
    op: 60,
    w: 120,
    h: 120,
    nm: 'BeatPulseRing',
    ddd: 0,
    assets: [],
    layers: [
      {
        ddd: 0,
        ind: 1,
        ty: 4,
        nm: 'ExpandingRing',
        sr: 1,
        ks: {
          o: {
            a: 1,
            k: [
              { t: 0, s: [90], e: [0] },
              { t: 60, s: [0] },
            ],
          },
          r: { a: 0, k: 0 },
          p: { a: 0, k: [60, 60, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: {
            a: 1,
            k: [
              { t: 0, s: [35, 35, 100], e: [130, 130, 100] },
              { t: 60, s: [130, 130, 100] },
            ],
          },
        },
        shapes: [
          {
            ty: 'gr',
            nm: 'Ring',
            it: [
              { ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [76, 76] } },
              { ty: 'st', c: { a: 0, k: col }, o: { a: 0, k: 100 }, w: { a: 0, k: 5 }, lc: 2, lj: 2 },
              { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
          },
        ],
        ip: 0,
        op: 60,
        st: 0,
      },
      {
        ddd: 0,
        ind: 2,
        ty: 4,
        nm: 'InnerDot',
        sr: 1,
        ks: {
          o: { a: 0, k: 95 },
          r: { a: 0, k: 0 },
          p: { a: 0, k: [60, 60, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: {
            a: 1,
            k: [
              { t: 0, s: [85, 85, 100], e: [115, 115, 100] },
              { t: 25, s: [115, 115, 100], e: [85, 85, 100] },
              { t: 60, s: [85, 85, 100] },
            ],
          },
        },
        shapes: [
          {
            ty: 'gr',
            nm: 'Dot',
            it: [
              { ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [24, 24] } },
              { ty: 'fl', c: { a: 0, k: col }, o: { a: 0, k: 95 }, r: 1 },
              { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
          },
        ],
        ip: 0,
        op: 60,
        st: 0,
      },
    ],
  };
}

function buildEqWaveLottie(accentHex = '#22d3ee'): LottieAnimationJson {
  const col = makeSolidColor(accentHex);
  const bars = [
    { ind: 1, x: 24, maxH: 54, peakT: 15 },
    { ind: 2, x: 48, maxH: 80, peakT: 28 },
    { ind: 3, x: 72, maxH: 68, peakT: 10 },
    { ind: 4, x: 96, maxH: 48, peakT: 38 },
  ];
  return {
    v: '5.7.4',
    fr: 30,
    ip: 0,
    op: 45,
    w: 120,
    h: 120,
    nm: 'EqualizerWave',
    ddd: 0,
    assets: [],
    layers: bars.map(bar => ({
      ddd: 0,
      ind: bar.ind,
      ty: 4,
      nm: `Bar_${bar.ind}`,
      sr: 1,
      ks: {
        o: { a: 0, k: 95 },
        r: { a: 0, k: 0 },
        p: { a: 0, k: [bar.x, 96, 0] },
        a: { a: 0, k: [0, 30, 0] },
        s: {
          a: 1,
          k: [
            { t: 0, s: [100, 35, 100], e: [100, 105, 100] },
            { t: bar.peakT, s: [100, 105, 100], e: [100, 35, 100] },
            { t: 45, s: [100, 35, 100] },
          ],
        },
      },
      shapes: [
        {
          ty: 'gr',
          nm: 'BarRect',
          it: [
            { ty: 'rc', d: 1, s: { a: 0, k: [14, bar.maxH] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 7 } },
            { ty: 'fl', c: { a: 0, k: col }, o: { a: 0, k: 100 }, r: 1 },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
          ],
        },
      ],
      ip: 0,
      op: 45,
      st: 0,
    })),
  };
}

function buildConfettiDropLottie(accentHex = '#facc15'): LottieAnimationJson {
  const c1 = makeSolidColor(accentHex);
  const c2 = makeSolidColor('#ec4899');
  const c3 = makeSolidColor('#38bdf8');
  const pieces = [
    { ind: 1, x: 26, c: c1, s: 12 },
    { ind: 2, x: 60, c: c2, s: 14 },
    { ind: 3, x: 94, c: c3, s: 11 },
  ];
  return {
    v: '5.7.4',
    fr: 30,
    ip: 0,
    op: 60,
    w: 120,
    h: 120,
    nm: 'ConfettiFest',
    ddd: 0,
    assets: [],
    layers: pieces.map(p => ({
      ddd: 0,
      ind: p.ind,
      ty: 4,
      nm: `Confetti_${p.ind}`,
      sr: 1,
      ks: {
        o: {
          a: 1,
          k: [
            { t: 0, s: [0], e: [100] },
            { t: 15, s: [100], e: [95] },
            { t: 50, s: [95], e: [0] },
            { t: 60, s: [0] },
          ],
        },
        r: {
          a: 1,
          k: [
            { t: 0, s: [0], e: [360] },
            { t: 60, s: [360] },
          ],
        },
        p: {
          a: 1,
          k: [
            { t: 0, s: [p.x, 12, 0], e: [p.x, 108, 0] },
            { t: 60, s: [p.x, 108, 0] },
          ],
        },
        a: { a: 0, k: [0, 0, 0] },
        s: { a: 0, k: [100, 100, 100] },
      },
      shapes: [
        {
          ty: 'gr',
          nm: 'Tile',
          it: [
            { ty: 'rc', d: 1, s: { a: 0, k: [p.s, p.s * 0.65] }, p: { a: 0, k: [0, 0] }, r: { a: 0, k: 3 } },
            { ty: 'fl', c: { a: 0, k: p.c }, o: { a: 0, k: 100 }, r: 1 },
            { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
          ],
        },
      ],
      ip: 0,
      op: 60,
      st: 0,
    })),
  };
}

function buildRecSweepLottie(accentHex = '#22d3ee'): LottieAnimationJson {
  const col = makeSolidColor(accentHex);
  return {
    v: '5.7.4',
    fr: 30,
    ip: 0,
    op: 60,
    w: 120,
    h: 120,
    nm: 'CameraReticle',
    ddd: 0,
    assets: [],
    layers: [
      {
        ddd: 0,
        ind: 1,
        ty: 4,
        nm: 'SpinArc',
        sr: 1,
        ks: {
          o: { a: 0, k: 90 },
          r: {
            a: 1,
            k: [
              { t: 0, s: [0], e: [360] },
              { t: 60, s: [360] },
            ],
          },
          p: { a: 0, k: [60, 60, 0] },
          a: { a: 0, k: [0, 0, 0] },
          s: { a: 0, k: [100, 100, 100] },
        },
        shapes: [
          {
            ty: 'gr',
            nm: 'DashedRing',
            it: [
              { ty: 'el', p: { a: 0, k: [0, 0] }, s: { a: 0, k: [82, 82] } },
              { ty: 'st', c: { a: 0, k: col }, o: { a: 0, k: 100 }, w: { a: 0, k: 4 }, lc: 2, lj: 2 },
              { ty: 'tr', p: { a: 0, k: [0, 0] }, a: { a: 0, k: [0, 0] }, s: { a: 0, k: [100, 100] }, r: { a: 0, k: 0 }, o: { a: 0, k: 100 } },
            ],
          },
        ],
        ip: 0,
        op: 60,
        st: 0,
      },
    ],
  };
}

export function getLottieAnimationSource(
  presetId: LottiePresetId | string | undefined,
  accentHex = '#fbbf24',
): LottieAnimationJson {
  switch (presetId) {
    case 'lottie_confetti_drop':
      return buildConfettiDropLottie(accentHex);
    case 'lottie_pulse_ring':
      return buildPulseRingLottie(accentHex);
    case 'lottie_eq_wave':
      return buildEqWaveLottie(accentHex);
    case 'lottie_rec_sweep':
      return buildRecSweepLottie(accentHex);
    case 'lottie_sparkle_burst':
    default:
      return buildSparkleBurstLottie(accentHex);
  }
}

export const LOTTIE_PRESET_OPTIONS: Array<{
  id: LottiePresetId;
  label: string;
  desc: string;
}> = [
  { id: 'lottie_sparkle_burst', label: 'Sparkle Starburst', desc: 'MIT Lottie 60fps' },
  { id: 'lottie_confetti_drop', label: 'Festival Confetti', desc: 'Celebration Motion' },
  { id: 'lottie_eq_wave', label: 'Beat Visualizer Bars', desc: 'Audio Reactive Style' },
  { id: 'lottie_pulse_ring', label: 'Radar Beat Pulse', desc: 'Minimal Glow Loop' },
  { id: 'lottie_rec_sweep', label: 'Cinema Reticle', desc: 'Director HUD Sweep' },
];
