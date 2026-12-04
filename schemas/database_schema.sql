-- CutClip PostgreSQL Database Schema (v1.0)
-- Supports: Multi-clip projects, AI Director Blueprints, Manual Edits,
-- 4K Render Jobs, and Platform-Bifurcated Social Distributions.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE project_status AS ENUM (
    'draft',
    'uploading',
    'analyzing',
    'ready_for_review',
    'rendering',
    'completed',
    'failed'
);

CREATE TYPE content_category AS ENUM (
    'auto_detect',
    'cooking_food',
    'mini_vlog',
    'daily_routine',
    'grwm_gurwm',
    'travel',
    'fashion',
    'dancing',
    'corporate_explainer',
    'long_form'
);

CREATE TYPE target_platform AS ENUM (
    'youtube_shorts',
    'youtube_long',
    'instagram_reels',
    'facebook_reels',
    'facebook_watch'
);

CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           TEXT UNIQUE NOT NULL,
    full_name       TEXT NOT NULL,
    creator_niche   content_category DEFAULT 'auto_detect',
    default_timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    voice_profile_id TEXT, -- Optional reference for word-level voice patching
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE social_accounts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    platform        target_platform NOT NULL,
    account_handle  TEXT NOT NULL,
    external_id     TEXT NOT NULL,
    oauth_token_enc BYTEA NOT NULL, -- KMS-encrypted OAuth access/refresh tokens
    token_expires_at TIMESTAMPTZ,
    audience_peak_hours JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, platform, external_id)
);

CREATE TABLE cutclip_projects (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title               TEXT NOT NULL,
    category            content_category NOT NULL DEFAULT 'auto_detect',
    detected_category   content_category,
    status              project_status NOT NULL DEFAULT 'draft',
    edit_mode           TEXT NOT NULL DEFAULT 'hybrid_auto' CHECK (edit_mode IN ('full_auto', 'hybrid_auto', 'manual')),
    target_platforms    target_platform[] NOT NULL DEFAULT ARRAY['youtube_shorts', 'instagram_reels', 'facebook_reels']::target_platform[],
    quality_preset      TEXT NOT NULL DEFAULT '4k_60fps' CHECK (quality_preset IN ('1080p_30fps', '1080p_60fps', '4k_30fps', '4k_60fps')),
    preserve_original_voice BOOLEAN NOT NULL DEFAULT TRUE,
    active_blueprint_id UUID,
    error_message       TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE raw_media_assets (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id      UUID NOT NULL REFERENCES cutclip_projects(id) ON DELETE CASCADE,
    clip_order      INTEGER NOT NULL DEFAULT 0,
    original_filename TEXT NOT NULL,
    s3_raw_key      TEXT NOT NULL,
    s3_proxy_key    TEXT, -- 1080p low-latency proxy for browser/mobile scrubbing
    s3_audio_wav_key TEXT, -- 16kHz mono WAV for Whisper & silence analysis
    duration_sec    DOUBLE PRECISION NOT NULL,
    width           INTEGER NOT NULL,
    height          INTEGER NOT NULL,
    fps             DOUBLE PRECISION NOT NULL,
    has_audio       BOOLEAN NOT NULL DEFAULT TRUE,
    transcript_json JSONB, -- Word-level timestamps from Whisper/Deepgram
    face_tracks_json JSONB, -- Smoothed focal-point coordinates per timestamp
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE composition_blueprints (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id      UUID NOT NULL REFERENCES cutclip_projects(id) ON DELETE CASCADE,
    version         INTEGER NOT NULL DEFAULT 1,
    source          TEXT NOT NULL DEFAULT 'ai_director' CHECK (source IN ('ai_director', 'user_manual_edit')),
    blueprint_json  JSONB NOT NULL, -- Conforms to composition_blueprint.schema.json
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (project_id, version)
);

ALTER TABLE cutclip_projects
    ADD CONSTRAINT fk_active_blueprint
    FOREIGN KEY (active_blueprint_id) REFERENCES composition_blueprints(id) ON DELETE SET NULL;

CREATE TABLE render_jobs (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id      UUID NOT NULL REFERENCES cutclip_projects(id) ON DELETE CASCADE,
    blueprint_id    UUID NOT NULL REFERENCES composition_blueprints(id) ON DELETE CASCADE,
    platform        target_platform NOT NULL,
    aspect_ratio    TEXT NOT NULL CHECK (aspect_ratio IN ('9:16', '16:9', '4:5', '1:1')),
    resolution      TEXT NOT NULL DEFAULT '2160x3840',
    status          TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'rendering', 'encoding_4k', 'completed', 'failed')),
    progress_pct    INTEGER NOT NULL DEFAULT 0 CHECK (progress_pct BETWEEN 0 AND 100),
    s3_output_key   TEXT,
    file_size_bytes BIGINT,
    duration_sec    DOUBLE PRECISION,
    lufs_measured   DOUBLE PRECISION,
    render_time_ms  INTEGER,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at    TIMESTAMPTZ
);

CREATE TABLE platform_distributions (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id          UUID NOT NULL REFERENCES cutclip_projects(id) ON DELETE CASCADE,
    render_job_id       UUID REFERENCES render_jobs(id) ON DELETE SET NULL,
    social_account_id   UUID REFERENCES social_accounts(id) ON DELETE SET NULL,
    platform            target_platform NOT NULL,
    title               TEXT,
    caption_or_desc     TEXT NOT NULL,
    hashtags            TEXT[] NOT NULL DEFAULT '{}',
    seo_tags            TEXT[] NOT NULL DEFAULT '{}',
    chapters_json       JSONB DEFAULT '[]'::jsonb,
    recommended_post_at TIMESTAMPTZ,
    scheduled_post_at   TIMESTAMPTZ,
    published_at        TIMESTAMPTZ,
    external_post_url   TEXT,
    publish_status      TEXT NOT NULL DEFAULT 'draft' CHECK (publish_status IN ('draft', 'scheduled', 'publishing', 'published', 'failed')),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_projects_user_status ON cutclip_projects(user_id, status);
CREATE INDEX idx_raw_assets_project ON raw_media_assets(project_id, clip_order);
CREATE INDEX idx_blueprints_project_ver ON composition_blueprints(project_id, version DESC);
CREATE INDEX idx_render_jobs_project ON render_jobs(project_id, platform);
CREATE INDEX idx_distributions_schedule ON platform_distributions(publish_status, scheduled_post_at);
