# CutClip

All-in-one AI Content Creator Platform: from raw, unedited clips to 4K crystal-clear, voice-preserved, platform-bifurcated videos for **YouTube**, **Instagram**, and **Facebook**.

## Project Structure

- `CutClipApp/` — Unified React Native `0.88.1` mobile app (**CutFit**) for both **Android** and **iOS** (iPhone).
- `backend/` — Python AI & media pipeline prototype:
  - `cutclip_prototype.py` — Extracts 16kHz mono WAV via FFmpeg, runs Whisper (local `faster-whisper` / `openai-whisper` or OpenAI Whisper API), detects silences (`>350ms`), injects 2.5s zoom pattern interrupts and a 3s viral hook, and outputs a Composition Blueprint JSON.
  - `demo_blueprint_output.json` — Sample EDL output generated via `--demo` mode.
  - `requirements.txt` — Python dependencies.
- `schemas/` — Data models & contracts:
  - `database_schema.sql` — PostgreSQL DDL (`users`, `social_accounts`, `cutclip_projects`, `raw_media_assets`, `composition_blueprints`, `render_jobs`, `platform_distributions`).
  - `cutclip_project.schema.json` — JSON Schema for a CutClip Project.
  - `composition_blueprint.schema.json` — JSON Schema for the Composition Blueprint (EDL).
- `docs/` — Architecture & roadmap:
  - `ARCHITECTURE.md` — End-to-end system architecture diagram and stack breakdown.
  - `ROADMAP.md` — 16-week MVP-to-Production roadmap.

## Quick Start

### 1. Mobile App — CutFit (`CutClipApp`)
```bash
cd CutClipApp
npm install
npx react-native run-android   # or run-ios
```

### 2. Python Pipeline Prototype (`backend`)
```bash
pip install -r backend/requirements.txt
python3 backend/cutclip_prototype.py --demo -o backend/demo_blueprint_output.json
# Or with your own video:
python3 backend/cutclip_prototype.py /path/to/raw_clip.mp4 --category cooking_food -o my_blueprint.json
```
