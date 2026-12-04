# CutClip — End-to-End System Architecture & Technical Stack

CutClip is an all-in-one AI content creation platform for solo creators. A creator uploads raw, unedited clips (Cooking, Mini Vlogs, Daily Routine, GRWM/GURWM, Travel, Fashion, Dancing, Corporate, Long-form) and receives 4K crystal-clear, voice-preserved, algorithm-optimized exports tailored for **YouTube**, **Instagram**, and **Facebook**, along with full manual control via the **Director's Deck**.

---

## 1. End-to-End System Architecture Diagram

```mermaid
flowchart TB
    subgraph Clients["Client Layer (Hybrid Mobile + Web)"]
        RN["React Native App (iOS / Android)\nCamera Upload, Quick Review, 1-Tap Publish"]
        WEB["Next.js Web App (Director's Deck)\nText-Based Timeline Editor, Safe-Zone Preview"]
    end

    subgraph Gateway["API & Auth Gateway"]
        API["FastAPI / Next.js BFF\nJWT Auth, Presigned S3 URLs, Webhooks"]
        DB[("PostgreSQL + pgvector\nProjects, Blueprints, Schedules")]
        REDIS[("Redis + BullMQ / Celery\nJob Queues, Realtime Progress Pub/Sub")]
        S3[("Object Storage (S3 / R2)\nRaw 4K Clips, 1080p Proxies, Final Renders")]
    end

    subgraph AI_Pipeline["Python Multi-Modal AI & Media Pipeline (GPU Workers)"]
        PRE["1. Ingestion & Proxy Engine (FFmpeg)\n16kHz Mono WAV Extraction + 1080p Proxy"]
        ASR["2. Speech & Audio Analysis\nWhisper / Deepgram (Word Timestamps)\nSilero VAD / FFmpeg Silence (>350ms)"]
        AUDIO["3. Studio Voice & Audio Chain\nDeepFilterNet (De-Noise/De-Reverb)\nWarmth EQ + -14 LUFS EBU R128\nXTTS-v2 (Optional Word Patching)"]
        CV["4. Computer Vision Engine\nMediaPipe / YOLOv8 Face Tracking\nPySceneDetect + EMA Camera Smoothing"]
        DIR["5. AI Director Brain (Gemini / Claude)\nNiche Classifier, 3s Hook Selector,\nPattern Interrupts (2.5s), Platform Copy"]
    end

    subgraph Render["Distributed Rendering & Distribution"]
        BP["Composition Blueprint (JSON EDL)"]
        REM["Remotion Lambda Cluster + FFmpeg\nParallel 4K60 H.265/H.264 Render\nKinetic Captions, Transitions, Audio Ducking"]
        PUB["Social Distribution Scheduler\nYouTube Data API v3 | Meta Graph API (IG & FB)"]
    end

    RN -->|Presigned Multipart Upload| S3
    WEB -->|Edit Blueprint JSON| API
    RN --> API
    API <--> DB
    API <--> REDIS
    REDIS -->|Dispatch Job| PRE
    PRE --> ASR --> DIR
    PRE --> AUDIO
    PRE --> CV --> DIR
    DIR --> BP
    BP --> DB
    BP --> REM
    S3 <--> REM
    REM -->|4K Master + Platform Variants| S3
    S3 --> PUB
    API -->|SSE / WebSockets| RN
    API -->|SSE / WebSockets| WEB
```

---

## 2. Technical Stack Breakdown

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| **Mobile App** | **React Native (TypeScript)** | Raw clip capture/multi-upload, background upload queue, push notifications on render completion, quick preview, and 1-click social scheduling. |
| **Web Studio ("Director's Deck")** | **Next.js 15 (App Router) + Tailwind CSS + Remotion Player** | In-browser live playback of the Composition Blueprint JSON without re-rendering; transcript-driven editing (delete words to cut video); caption & B-roll swapping. |
| **API & Orchestration** | **Python (FastAPI) + Celery / Redis** | Presigned S3 uploads, job state machine, WebSocket/SSE progress streaming, social OAuth token vault. |
| **Database & Storage** | **PostgreSQL 16 + S3 / Cloudflare R2** | Relational persistence for `cutclip_projects` and JSONB `composition_blueprints`; object storage for raw 4K sources, 1080p proxies, and 4K exports. |
| **Transcription & VAD** | **OpenAI Whisper (`large-v3` / `faster-whisper`) or Deepgram Nova-2 + Silero VAD** | Word-level timestamps (`start`, `end`, `confidence`), filler detection (`um`, `uh`), and pause segmentation (`> 350ms`). |
| **Audio Engineering** | **DeepFilterNet + FFmpeg (`equalizer`, `compand`, `sidechaincompress`, `loudnorm`)** | Removes room echo/traffic while preserving original vocal timbre; ducks background music by -12dB during speech; normalizes to `-14 LUFS / -1.0 dBTP`. |
| **Computer Vision** | **MediaPipe Face Mesh / YOLOv8 + PySceneDetect** | Tracks active speaker for smooth 16:9-to-9:16 panning (EMA smoothed); detects shot boundaries; enforces Instagram/YouTube/Facebook UI safe zones. |
| **AI Director Brain** | **Gemini 1.5/2.5 Pro or Claude (Structured JSON Mode)** | Classifies creator category (Cooking, GRWM, Vlog, Dance, Corporate, etc.), extracts the 3-second viral hook, schedules 2.5s pattern interrupts, and writes platform-specific SEO metadata. |
| **Video Rendering** | **Remotion Lambda (React + WebGL) + FFmpeg** | Renders animated kinetic captions, transitions, overlays, and LUT color grades in parallel chunks; FFmpeg muxes 4K60 (`CRF 17`, `yuv420p`) crystal-clear output. |
| **Social Publishing** | **YouTube Data API v3, Meta Graph API (IG Reels & FB Watch/Reels)** | Direct OAuth publishing and algorithm-aligned optimal time scheduling. |

---

## 3. Platform Bifurcation Rules

| Platform | Aspect Ratio & Safe Zones | Algorithmic Optimization | Metadata Output |
| :--- | :--- | :--- | :--- |
| **YouTube (Shorts & Long)** | `9:16` (Shorts <=60s) or `16:9` (Long-form with chapters) | High Average Percentage Viewed (APV >85%) & CTR; seamless loop ending for Shorts | 3 A/B Title variants, timestamped chapters, search-dense description, tags |
| **Instagram (Reels)** | `9:16` with strict Safe Zones (top 14%, bottom 22%, right 18% clear of text) | Sends/Shares per impression & Saves | 1-line curiosity hook caption, Save/Share CTA, 3–5 semantic niche tags |
| **Facebook (Watch & Reels)** | `9:16` or `4:5` feed-optimized | Silent-first viewing (85% muted) & Comment discussions | High-contrast backed captions, storytelling/debate-provoking copy |
