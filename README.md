# CutClip

All-in-one AI Content Creator Platform: from raw, unedited clips to 4K crystal-clear, voice-preserved, platform-bifurcated videos for **YouTube**, **Instagram**, and **Facebook**.

## Project Structure

- `CutClipApp/` — Unified React Native `0.88.1` mobile app (**CutFit**) for both **Android** and **iOS** (iPhone), including native `CutFitAudio` modules for Android (Kotlin) and iOS (Swift/Obj-C).
- `server/` — Node.js + TypeScript (**Fastify** + **Zod** + **FFmpeg** + **Sharp**) media & AI processing server:
  - `src/app.ts` — REST API for project ingestion, proxy streaming (`Accept-Ranges`), frame thumbnails, blueprint editing, audio library/SFX synthesis, and multi-platform MP4 rendering.
  - `src/mediaPipeline.ts` — FFmpeg/FFprobe probing, 16kHz WAV extraction, 720p proxy generation, silence detection (`>350ms`), and Whisper/Deepgram transcription.
  - `src/director.ts` — Niche classification, 3s viral hook selection, 2.5s zoom pattern interrupts, and platform metadata packages.
  - `src/renderer.ts` — Multi-track FFmpeg composition renderer with Sharp SVG masks/PIP cutouts, `-14 LUFS` audio normalization, music ducking, and ASS kinetic captions.
  - `src/promptVideo.ts` — AI Storyteller prompt-to-video motion-graphics MP4 generator.
  - `src/audioSynth.ts` — Pure TypeScript stereo/mono WAV loop & SFX synthesizer.
- `web/` — Next.js + Remotion web studio ("Director's Deck").
- `schemas/` — Data models & contracts (`database_schema.sql`, `cutclip_project.schema.json`, `composition_blueprint.schema.json`).
- `docs/` — Architecture & roadmap.

## Quick Start

### 1. Node.js / TypeScript Server (`server`)
```bash
cd server
npm install
npm run dev      # starts Fastify server on http://0.0.0.0:8000
npm test         # runs end-to-end TypeScript + FFmpeg tests
```

### 2. Mobile App — CutFit (`CutClipApp`)
```bash
cd CutClipApp
npm install
npx react-native run-android   # Android
cd ios && pod install && cd .. && npx react-native run-ios   # iOS
```
