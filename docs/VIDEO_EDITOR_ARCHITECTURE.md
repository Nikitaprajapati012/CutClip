# Content Creation & Video Editing App — Full Standard Architecture (InShot-Class + AI Hybrid)

This document defines the complete, latest-standard technical, feature, UI/UX, media-engine, and compliance architecture for a mobile-first content creation and video editing application (InShot-class manual NLE + Photo/Collage Studio + AI Creator Pipeline), along with its concrete evolution map from the existing **CutClip** codebase.

---

## 1. Product Pillars & Dual-Engine Philosophy

Modern creator apps succeed by combining **two complementary execution models** behind one cohesive interface:

1. **Local-First Real-Time NLE Engine (Zero-Latency Manual Editing)**
   - Works 100% offline for trimming, splitting, speed ramping, PIP, keyframes, filters, audio mixing, stickers, text, photo editing, and collages.
   - Frame-accurate scrubbing (`< 16 ms` seek-to-frame) and hardware-accelerated on-device export.
2. **Cloud / Hybrid AI Studio (Automation & Cross-Platform Distribution)**
   - Speech-to-text, silence removal, AI reframing, studio voice denoise, generative B-roll/captions, 4K cloud batch rendering, and multi-platform publishing (YouTube, Instagram, Facebook).

### Core Product Modes

| Mode | Target User / Workflow | Primary Capabilities |
| :--- | :--- | :--- |
| **Quick / Classic Editor (InShot Flow)** | Fast mobile edits (< 3 min) | Single-rail timeline, Trim/Split/Canvas/Filter/Music/Text/Sticker, 1-tap export |
| **Pro Multi-Track NLE** | Detailed creators & vlogs | Multi-layer Video/PIP, Keyframes, Speed Curves, Chroma Key, Masks, Audio Ducking |
| **AI Director (CutClip Flow)** | Raw clips → finished reel | Auto-hook, silence cut, kinetic captions, face tracking, platform SEO packages |
| **Photo & Collage Studio** | Thumbnails, carousels, IG stories | Background cutout, borders, grid collages, HSL/Curves, batch templates |

---

## 2. End-to-End System Architecture

```mermaid
flowchart TB
    subgraph Client["Mobile Client (iOS & Android) — Offline-First"]
        UI["UI Layer (React Native / Compose / SwiftUI)\n4-Zone Editor, Gestures, Safe-Zone Overlays"]
        STATE["Project Store & Command Stack\nUndo/Redo Command Pattern + Auto-Save (WAL)"]
        BRIDGE["Native JSI / FFI Bridge\nZero-copy Texture & Timeline Sync"]

        subgraph NativeEngine["On-Device C++/Rust Media Engine"]
            EDL["Timeline Graph & EDL Evaluator"]
            DECODE["HW Decode & Frame Cache\nVideoToolbox (iOS) / MediaCodec (Android)"]
            GPU["GPU Compositor & Shader Graph\nMetal (iOS) / Vulkan-GLES3 (Android)"]
            AUDIO_ENG["Real-Time Audio Mixer\nAVAudioEngine / Oboe-AAudio (-14 LUFS)"]
            ENCODE["Background HW Exporter\nHEVC / H.264 + HDR Tone Mapping"]
        end

        LOCAL_DB[("Local SQLite + Project Bundle\nDrafts, Waveforms, Seek Thumbnails")]
    end

    subgraph Cloud["Cloud Platform & AI Services"]
        GW["API Gateway (FastAPI)\nAuth, Entitlements, Presigned Uploads"]
        ORCH["Job Queue (Redis + Celery/BullMQ)"]
        AI["AI Media Workers (GPU)\nASR (Whisper), VAD, DeepFilterNet,\nFace/Object Matting, LLM Director"]
        ASSETS["Asset & Template CDN\nLUTs, Fonts, Lottie Stickers, Licensed Music/SFX"]
        PUB["Social Publishing & Analytics\nYouTube Data API, Meta Graph API"]
        CLOUD_DB[("PostgreSQL + Object Storage (S3/R2)\nCloud Projects, Proxies, 4K Masters")]
    end

    UI <--> STATE
    STATE <--> LOCAL_DB
    STATE <--> BRIDGE
    BRIDGE <--> EDL
    EDL --> DECODE --> GPU --> ENCODE
    EDL --> AUDIO_ENG --> ENCODE
    STATE <-->|Sync Drafts / Fetch Assets| GW
    UI -->|Download Fonts/LUTs/Music| ASSETS
    GW <--> CLOUD_DB
    GW --> ORCH --> AI --> CLOUD_DB
    CLOUD_DB --> PUB
```

---

## 3. Complete Feature Matrix (Latest Industry Standards)

### A. Video & Multi-Track Timeline Engine
- **Non-Destructive Editing:** Source media is never mutated; edits emit operations onto a versioned Timeline Graph.
- **Timeline Operations:** Trim, Split, Delete, Ripple Delete (auto-close gaps), Duplicate, Replace Clip, Reorder (drag-and-drop), Reverse, Freeze Frame (extract still + insert), Slip/Slide.
- **Multi-Layer Compositing:**
  - Main Track (`V0`) + Unlimited Overlay / PIP Tracks (`V1..Vn`) with **Blend Modes** (`Normal`, `Screen`, `Multiply`, `Overlay`, `Soft Light`, `Lighten`).
  - **Transitions:** Dissolve, Slide, Whip Pan, Glitch, Flash, Zoom, Luma Fade, Custom Shader/GL-Transitions with adjustable duration (`0.1s–2.0s`).
  - **Animations:** Separate `In`, `Out`, and `Combo/Loop` motion curves per clip, overlay, text, and sticker.
- **Keyframing:** Keyframe `Position (X, Y)`, `Scale`, `Rotation`, `Opacity`, `Color Intensity`, `Mask Bounds`, and `Audio Volume` with easing curves (`Linear`, `Ease In/Out`, `Cubic Bezier`, `Spring`).
- **Speed & Retiming:**
  - Constant speed (`0.1x` to `100x` with audio pitch lock).
  - **Bezier Speed Ramps** (Hero, Montage, Jump Cut, Bullet, Custom 5-point curve) + **Optical Flow / Frame Blending** for smooth slow-motion.
- **Cutout, Masking & Tracking:**
  - **Chroma Key** (color picker + tolerance + edge feather + spill suppression).
  - **AI Smart Cutout / Background Removal** (on-device segmentation via CoreML / MediaPipe / TFLite GPU delegate for person & salient object matting).
  - **Shapes & Masks:** Linear, Mirror, Radial, Rectangle, Heart/Star, Inverted Mask, Feathering.
  - **2D Motion Tracking:** Pin text, stickers, mosaic/blur, or face-censor patches to moving objects.
- **Stabilization & Lens Correction:** Optical/gyro metadata or homography-based crop stabilization.

### B. Canvas, Framing & Color Science
- **Aspect Ratios & Multi-Platform Presets:** `9:16` (Reels/Shorts/TikTok), `16:9` (YouTube), `4:5` (IG Feed), `1:1`, `4:3`, `21:9` (Cinema), plus Fit/Fill/Zoom crop modes.
- **Canvas Backgrounds:** Gaussian Blur of source video, Solid/Gradient colors, Pattern textures, Custom Image upload.
- **Auto-Reframe:** Active-speaker / subject tracking (`16:9` → `9:16`) with EMA camera smoothing so speakers stay centered without jitter.
- **Color Grading & Effects:**
  - **Adjustments:** Exposure, Contrast, Highlights, Shadows, Whites/Blacks, Saturation, Vibrance, Temperature, Tint, Sharpen (CAS), Clarity, Vignette, Fade, Chromatic Aberration, Film Grain.
  - **HSL & Tone Curves:** Per-color Hue/Saturation/Luminance wheels + RGB curves.
  - **3D LUTs (`.cube`):** Category-matched LUT packs with adjustable intensity (`0–100%`) and **Hold-to-Compare (Before/After)**.
  - **Glitch / Retro / Blur / Mosaic Effects:** Keyframed timeline effect tracks (VHS, Halation, Bloom, Shake, Motion Blur).

### C. Audio Engineering Suite
- **Multi-Track Audio:** Original Clip Audio (with **Extract Audio** to separate track), Music Tracks, SFX Track, Voiceover Track.
- **Visual Waveforms & Beat Sync:** High-res waveform peak rendering + **Automatic Beat Detection** (downbeat markers on timeline with magnetic clip snapping).
- **Mixing & Mastering:**
  - Keyframed volume envelopes + Fade In / Fade Out.
  - **Auto-Ducking:** Sidechain compression that ducks music (`-12 dB`) during dialogue.
  - **Voice Enhancement:** On-device/cloud AI De-noise & De-reverb, Warmth EQ presets, Voice Changers (pitch/formant).
  - **Loudness Normalization:** Export normalized to **`-14 LUFS` / `-1.0 dBTP`** (streaming standard).
- **Live Voiceover:** In-editor mic recording with 3-2-1 countdown, muted/ducked playback monitor, and echo cancellation.

### D. Typography, Auto-Captions & Graphics
- **Text Tool:** Rich styling (Font library + custom `.ttf/.otf` import, Fill/Gradient, Stroke/Outline, Drop Shadow, Glow, Curved/Path text, Background pills/tags, Letter/Line spacing, Keyframed text motion).
- **Auto-Captions & Subtitles:**
  - Word-level timestamps (`Whisper` / `Deepgram` / Apple Speech / Android ML Kit).
  - Kinetic styles (word-by-word highlight, pop-in, karaoke fill, high-contrast social cards).
  - **Text-Based Editing:** Delete or reorder words in the transcript to cut the underlying video timeline.
  - Multi-language translation & optional AI voice dubbing.
- **Stickers, GIFs & Doodles:** Vector/Lottie animated stickers, GIPHY/Tenor integration, custom photo-cutout stickers, animated brush/highlighter doodles.

### E. Photo Editor & Collage Maker
- **Photo Editor:** Non-destructive edit stack sharing the same GPU shader pipeline (Filters, HSL, AI Cutout, Stickers, Text, Frames, Blur/Mosaic privacy brush, Perspective/Straighten).
- **Collage & Carousel Maker:**
  - 1–9+ photo grid layouts, Freestyle scrapbook canvas, Seamless multi-slide Instagram Carousel splitter.
  - Adjustable inner/outer spacing, corner radius, aspect ratio, and per-cell pan/zoom/swap.

### F. AI Creator Suite & Export/Publishing
- **AI Tools:** 3-second viral hook extraction, silence/filler removal (`> 350 ms`), auto-B-roll insertion, script/teleprompter camera mode, AI upscaling (`1080p` → `4K`), auto-chapters & platform metadata (titles, hooks, tags).
- **Templates:** Parameterized project blueprints where users swap clips/photos into pre-timed beat-synced edits.

---

## 4. UI/UX Architecture & Ergonomics (Mobile-First Standards)

### A. App Navigation & Hub
1. **Home Hub:**
   - Top hero cards: **Create Video**, **Edit Photo**, **Collage**, plus **AI Auto-Edit** and **Templates**.
   - **Drafts Grid:** Auto-saved local projects showing thumbnail, duration, aspect ratio badge, last edited timestamp, and quick actions (Duplicate, Rename, Delete, Cloud Sync status).
   - **Pro / Account / Settings:** Theme, Default Export Preset, Cache Manager (clear proxy/render cache), Connected Social Channels.

### B. The 4-Zone Editor Workspace

```text
┌──────────────────────────────────────────────────────────┐
│ [← Drafts]  [Undo ↶] [Redo ↷]  [1080p▾]     [EXPORT ↑]   │  1. Top Action Bar
├──────────────────────────────────────────────────────────┤
│                                                          │
│                  LIVE STAGE / CANVAS                     │  2. Interactive Preview
│       (Pinch/Drag/Rotate overlays, Snap guides,          │     (Safe-Zone toggle,
│        Hold-to-compare, Safe-zone boundary overlay)      │      Full-screen toggle)
│                                                          │
├──────────────────────────────────────────────────────────┤
│  ▶  00:08.4 / 00:32.0        [16:9▾]  [Compare] [⛶]      │  3. Transport & Context Bar
├──────────────────────────────────────────────────────────┤
│  00:00       00:05       00:10       00:15               │
│  ├───────────┼───────────┼───────────┤                   │  4. Multi-Track Timeline
│  [V0: Clip 1 ▓▓▓▓▓][+][Clip 2 ▓▓▓▓▓]  ← Playhead (|)     │     (Pinch-to-zoom scale,
│  [T1: "Hook..."     ]                                    │      Snap haptics)
│  [A1: ▂▄▆█▅▃▂▄▆█ Beat Markers ▼     ]                    │
├──────────────────────────────────────────────────────────┤
│ [Canvas] [Music] [Sticker] [Text] [Filter] [PIP] [Trim]  │  5. Context Tool Rail
└──────────────────────────────────────────────────────────┘
```

### C. Essential UX Standards & Micro-Interactions
- **Context-Sensitive Tool Rail:**
  - *Nothing selected:* Global tools (`Canvas`, `Music`, `Stickers`, `Text`, `Effects`, `PIP`, `Background`).
  - *Clip selected:* Clip tools (`Trim`, `Split`, `Speed`, `Volume`, `Animate`, `Crop`, `Filter`, `Adjust`, `Replace`, `Reverse`, `Freeze`, `Mask`, `Chroma`, `Delete`).
  - *Text/Sticker/PIP selected:* Layer tools (`Edit`, `Style`, `Animate`, `Keyframe`, `Opacity`, `Blend`, `Duplicate`, `Split`, `Delete`).
- **Gesture Grammar:**
  - **Pinch on Timeline:** Smoothly zooms time scale centered on the playhead.
  - **Pinch/Drag/Rotate on Canvas:** Direct manipulation of PIP, text, and stickers with **center-snap & 45°/90° angle-snap haptic ticks**.
  - **Trim Handle Scrubbing:** Dragging a clip edge shows live frame preview at the trim point + millisecond delta tooltip.
  - **Long-Press Clip:** Collapses timeline to compact thumbnail blocks for drag-and-drop clip reordering.
  - **Two-Finger Tap / Three-Finger Tap (Optional Pro):** Undo / Redo.
- **Safe-Zone Overlays:** Toggleable overlays showing **Instagram Reels**, **YouTube Shorts**, **TikTok**, and **Facebook** UI chrome (top `14%`, bottom `22%`, right `18%` action buttons).
- **Color & Contrast:** Neutral dark-room studio surface (`#0D0F14`–`#161922`) so video colors are judged accurately without surrounding glare; minimum `44×44 pt` hit targets on all timeline handles and tool buttons.

---

## 5. On-Device Media Engine Architecture (Performance Core)

> **Critical Architectural Rule:** Standard UI video players (`react-native-video`, `<video>`, basic single-source `ExoPlayer`) cannot power an InShot-class editor. They fail on sub-frame scrubbing, multi-layer PIP, real-time shaders, transitions, and seamless multi-clip playback.

### Recommended Native Engine Design (Shared C++20 Core + Platform GPU Backends)
1. **Timeline Evaluator (`C++20`):**
   - Given timestamp `t` (in microseconds / rational ticks `int64_t` at `90000 Hz` or `600000` timebase to prevent floating-point drift), resolves active clips, active transitions, interpolated keyframes, mask shapes, and audio gain levels into a **Render Frame Graph**.
2. **Hardware Decode & Smart Seek Cache:**
   - **iOS:** `AVAssetReader` / `VTDecompressionSession` (`CVPixelBuffer` zero-copy to Metal textures).
   - **Android:** `MediaCodec` configured to output directly to `SurfaceTexture` / `HardwareBuffer` (zero-copy to OpenGL ES / Vulkan textures).
   - **Scrubbing Optimization:**
     - Maintain a lightweight **I-frame / GOP proxy** or low-res scrub cache for 4K/10-bit H.265 clips.
     - Keep an **LRU Frame Ring Buffer** around the playhead (`±15 frames`) and generate timeline thumbnail strips asynchronously on background threads.
3. **GPU Compositor & Shader Pipeline:**
   - **iOS:** `Metal` (`MTLCommandBuffer` + custom MSL shaders / `CoreImage` bridge).
   - **Android:** `OpenGL ES 3.0+` or `Vulkan` (`EGLImage` / `AHardwareBuffer` texture import).
   - Single-pass / DAG render graph: `Decode Texture → Color Space Normalize (HLG/PQ → Rec.709/DisplayP3) → Crop/Transform → 3D LUT + Color Adjust → Mask/Chroma/Matting → Transition/Blend → Text/Sticker/Caption Overlay → Preview Surface / Encoder Input Surface`.
4. **Audio Engine:**
   - **iOS:** `AVAudioEngine` + `AVAudioPlayerNode` / `AudioUnit` DSP graph.
   - **Android:** `Oboe` (`AAudio` low-latency) + C++ DSP (`resampler`, `biquad EQ`, `sidechain compressor`, `EBU R128 loudness meter`).
   - Support **Audio Scrubbing** (short 30–50ms audio grain feedback when dragging the playhead).
5. **Memory & Thermal Guardrails:**
   - Cap concurrent hardware decoder instances via a **Decoder Pool Manager** (Android devices typically limit active `MediaCodec` decoders to 3–6 instances).
   - Render preview canvas at viewport resolution (max `1080p`), allocating `4K` buffers only during final export.
   - Monitor thermal state (`ProcessInfo.thermalState` / `PowerManager.getCurrentThermalStatus`) to gracefully throttle background proxy work under heat.

---

## 6. Unified Data Model & Non-Destructive Project Schema

Use a **rational-time, layered EDL** stored locally in SQLite + a portable `.cutclip` bundle directory (containing `project.json`, local proxy refs, voiceover `.m4a`, custom cutouts `.png`, waveform peaks `.wf`, and undo journal).

```text
Project (id, title, schema_version, updated_at, canvas, profile)
 ├── MediaPool[] (asset_id, local_uri, remote_uri, sha256, width, height, fps, color_space, has_audio, proxy_uri, waveform_uri)
 ├── Tracks[] (track_id, type: video|overlay|audio|text|sticker|effect, z_index, locked, muted, visible)
 │    └── TrackItems[] (item_id, asset_id?, timeline_start_us, duration_us, source_in_us, source_out_us)
 │         ├── Transform & Crop (x, y, scale, rotation, anchor, flip, crop_rect)
 │         ├── SpeedCurve (constant_rate | bezier_points[], pitch_lock, optical_flow)
 │         ├── Keyframes[] (property, time_offset_us, value, easing_bezier)
 │         ├── ColorGrade (lut_id, lut_intensity, exposure, contrast, hsl{}, curves{})
 │         ├── Mask & Cutout (mask_type, feather, invert, chroma_key{}, ai_matting)
 │         ├── TransitionIn / Out (type, duration_us, params{})
 │         └── AudioParams (volume, muted, fade_in_us, fade_out_us, ducking_role, eq_preset)
 ├── Captions (asr_words[], style_template_id, custom_style, safe_zone_locked)
 ├── PlatformPackages (youtube{}, instagram{}, facebook{})
 └── ExportHistory[] (preset, codec, file_uri, rendered_at)
```

### Key Data Engineering Rules
- **Microsecond Integer Timing (`int64_t _us`):** Avoid floating-point seconds inside the core engine to prevent 1-frame A/V desync or black flash frames between cuts.
- **Command-Pattern Undo/Redo:** Store inverse deltas (e.g., `SplitClipCmd`, `MoveKeyframeCmd`) instead of cloning the full project JSON on every drag tick; coalesce rapid gestures on `onGestureEnd`.
- **Relink Missing Media:** Store `sha256` + file size + OS asset identifier (`PHAsset.localIdentifier` / Android `MediaStore` URI) so drafts survive app restarts.

---

## 7. Latest Technical, Quality & Store Compliance Standards

| Domain | Standard / Requirement | Implementation Detail |
| :--- | :--- | :--- |
| **Video Codecs & Containers** | MP4 / MOV; `H.264`, `H.265/HEVC`, optional `AV1` decode | Hardware-encoded (`VideoToolbox` / `MediaCodec`); `yuv420p` 8-bit compatibility + optional 10-bit HDR |
| **VFR Normalization** | Mobile cameras shoot Variable Frame Rate (VFR) | Interpret PTS strictly via rational timebase; export Constant Frame Rate (`24 / 30 / 60 fps`) |
| **Color Management** | **HDR (HLG / Dolby Vision / PQ)** footage | Automatically tone-map HDR input → SDR `Rec.709` (or preserve 10-bit HLG if HDR export is toggled) |
| **Audio Loudness** | **EBU R128 / ITU-R BS.1770-4** | `48 kHz`, Stereo, AAC-LC (`192–320 kbps`), normalized to `-14 LUFS`, True Peak `≤ -1.0 dBTP` |
| **Performance SLOs** | Responsive mobile NLE UX | Cold start `< 1.5s`; Timeline UI `60/120 fps`; Scrub latency `< 33 ms`; Background export (`BGProcessingTask` / Android `ForegroundService`) |
| **Crash Recovery** | Zero lost creator work | Write-ahead draft persistence every edit + recovery prompt on unexpected termination |
| **Privacy & Permissions** | **Scoped Storage & Photo Pickers** | Use iOS `PHPickerViewController` & Android Photo Picker; just-in-time mic permission; explicit consent before Cloud AI upload |
| **Music & Asset Licensing** | **ContentID / Copyright Safety** | Separate *"Personal Use / Local Audio"* vs *"Cleared Commercial Royalty-Free"* tracks with license metadata |
| **Accessibility** | **WCAG 2.1 AA / VoiceOver / TalkBack** | Labels on all controls, timeline scrub announcements, high-contrast captions, reduce-motion option |
| **Monetization & Store Rules** | Clean freemium & watermark policy | Clear Pro entitlement gating before export; StoreKit 2 / Google Play Billing v7+ with server receipt verification |

---

## 8. Evolution Map for the Existing `CutClip` Codebase

| Existing Module | Current Implementation | Target Upgrade for Full InShot-Grade Standard |
| :--- | :--- | :--- |
| `CutClipApp/src/components/TimelineEditorView.tsx` | React Native editor UI using single `react-native-video` (`VideoRef`) and `TimelineSegment[]` | Replace single-clip player with **Native JSI/TurboModule Compositor View**; move gestures/scrubbing to `react-native-gesture-handler` + `Reanimated` worklets; add true multi-track lanes |
| `CutClipApp/src/types/cutclip.ts` & `schemas/composition_blueprint.schema.json` | Single-video `timeline_segments`, `captions`, `audio_mix`, `text_overlays`, `stickers`, `sfx_events` | Evolve into **Multi-Track Rational-Time EDL** (`int64` microseconds, arbitrary `tracks[]`, generalized `keyframes[]`, `speed_curve`, `masks`, `blend_mode`, `color_adjustments`, `photo_collage`) |
| `CutClipApp/src/components/ProjectStudioScreen.tsx` | Hub for Quick / Pro / AI project creation & job polling | Add **Local Drafts SQLite Store** (offline-first projects) plus **Photo Editor** & **Collage** entry cards |
| `CutClipApp/src/services/storage.ts` | Saves rendered videos to CameraRoll | Add **Project Bundle Manager** (local `.cutclip` draft folders, proxy/thumbnail LRU eviction, missing-media relinker, background export bridge) |
| `backend/app/main.py` & `docs/ARCHITECTURE.md` | FastAPI ingestion, Whisper ASR, FFmpeg silence/proxy/render, AI Director, Social bifurcation | Keep as **Cloud AI & Asset Microservices** plus add an **Asset CDN Manifest API** (LUTs, fonts, animated stickers, beat-tagged music) |
| `web/src/components/DirectorsDeck.tsx` & `web/src/remotion/CutClipComposition.tsx` | Next.js + Remotion Player web studio | Keep synced against the evolved EDL schema so mobile drafts can optionally sync to cloud for desktop finishing |

---

## 9. Recommended Implementation Sequence

1. **Unify the EDL & Local Draft Storage:** Upgrade the project schema to rational microseconds + multi-track items and persist drafts locally in SQLite (full offline editing).
2. **Build the Native Media Bridge (`iOS` AVFoundation+Metal / `Android` Media3/MediaCodec+GLES3):** Expose a `CutClipPlayerView` native component + `exportProject()` TurboModule to replace single-file `react-native-video` playback.
3. **Add Gesture-Driven 60fps Timeline & Canvas Manipulation:** Integrate `react-native-reanimated` + `react-native-gesture-handler` for pinch-to-zoom timeline, magnetic snap lines, and drag/rotate/scale overlays.
4. **Layer Pro & AI Capabilities Incrementally:** Keyframes & Speed Curves → Audio Waveform + Beat Sync + Voiceover → Chroma Key & On-Device AI Cutout → Photo & Collage Studio → Cloud AI Director & Social Publishing sync.
