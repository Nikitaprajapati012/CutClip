# CutClip — Step-by-Step Development Roadmap (MVP to Production)

## Phase 1: Core Engine & Solo-Creator MVP (Weeks 1–4)
**Goal:** A creator uploads 1–5 raw clips from mobile or web, gets an auto-edited 9:16 vertical video with studio audio, kinetic captions, and multi-platform SEO metadata.

1. **Media & Silence Pipeline (Python + FFmpeg):**
   - Extract 16kHz mono WAV and generate 1080p scrubbing proxies.
   - Integrate `faster-whisper` / Deepgram Nova-2 for word-level timestamps.
   - Implement `>350ms` silence trimmer with 30ms audio micro-crossfades and `-14 LUFS` loudness normalization.
2. **AI Director v1 (LLM Structured JSON):**
   - Build niche classifier (Cooking, Mini Vlog, GRWM, Dance, Travel, Corporate).
   - Extract 3-second viral hook + generate YouTube/Instagram/Facebook copy & tags.
3. **Remotion + FFmpeg Renderer v1:**
   - Implement 3 kinetic caption templates (`hormozi_punch`, `aesthetic_minimal`, `high_contrast_fb`).
   - Add automated 2.5s punch-in zoom pattern interrupts (`1.0x -> 1.15x`) and 4K (`2160x3840`, `CRF 17`) export.
4. **React Native Mobile App v1 (`CutClipApp` / CutFit — Android & iOS):**
   - Multi-clip picker, background upload to S3/R2, real-time pipeline progress bar, preview player, and one-tap download/copy metadata.

---

## Phase 2: "Director's Deck" Hybrid Control & Studio Voice (Weeks 5–8)
**Goal:** Give creators full manual override without sacrificing 1-click speed.

1. **Next.js Director's Deck (Text-Based Editing):**
   - Embed `@remotion/player` driven directly by `composition_blueprint.json`.
   - Clicking a word seeks the player; deleting words marks `deleted: true` and updates `timeline_segments` in real time.
   - Toggleable Instagram/YouTube/Facebook UI Safe Zone overlays.
2. **Computer Vision Auto-Reframing:**
   - MediaPipe / YOLOv8 active speaker tracking with Exponential Moving Average (EMA) camera smoothing for 16:9-to-9:16 framing.
   - PySceneDetect shot boundary detection for non-talking vlogs, cooking, and travel montages.
3. **Studio Voice & Audio Ducking:**
   - Integrate DeepFilterNet / Demucs v4 to remove kitchen/street/room echo while keeping the creator's exact natural voice timbre.
   - Add FFmpeg `sidechaincompress` music ducking and royalty-free BPM-matched music library.
   - Add optional XTTS-v2 / ElevenLabs voice-match patching for single misspoken words.

---

## Phase 3: Category Mastery, Templates & Long-Form (Weeks 9–12)
**Goal:** Support every creator niche seamlessly—from 15s dance reels to 20-minute YouTube videos.

1. **Dance & Music BPM Engine:**
   - Beat-detection pipeline (Librosa) that disables silence cutting and aligns cuts/speed-ramps (`0.5x -> 1.5x`) strictly to musical downbeats.
2. **Cooking, GRWM & Travel Smart Overlays:**
   - Auto-extract recipe steps / product names / locations from speech and render clean lower-thirds & badges.
3. **Long-Form YouTube 16:9 Mode:**
   - Automatic chapter generation, B-roll insertion, and split-export (1 long 16:9 YouTube video + 3 auto-extracted Shorts/Reels).
4. **4K Upscaling & Color LUT Pipeline:**
   - Apply category-matched Rec.709 LUTs (Warm Aesthetic for GRWM, Teal/Orange for Travel, Crisp True-Color for Food) + Contrast Adaptive Sharpening (CAS).

---

## Phase 4: Platform Bifurcation, Auto-Scheduling & Scale (Weeks 13–16)
**Goal:** Close the loop from raw clip to published post driven by live engagement data.

1. **OAuth & Direct Publishing:**
   - Integrate YouTube Data API v3, Meta Graph API (Instagram Reels + Facebook Watch/Reels).
2. **Algorithm-Driven Optimal Posting Engine:**
   - Analyze each connected channel's historical audience active hours + niche engagement windows to recommend and auto-schedule peak posting times.
3. **Serverless Render Scaling:**
   - Migrate rendering to **Remotion Lambda** + GPU spot workers (AWS `g5.xlarge` / Modal) to render 60-second 4K60 videos in under 45 seconds.
4. **Creator Feedback Loop:**
   - Track post retention & shares back into the AI Director prompt so CutClip learns which hooks and pacing styles perform best for that specific creator.
