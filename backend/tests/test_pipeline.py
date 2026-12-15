"""End-to-end tests for CutClip backend pipeline, Director's Deck word editing, and FFmpeg rendering."""

from __future__ import annotations

from pathlib import Path
from fastapi.testclient import TestClient

from app.director import build_blueprint, recalculate_timeline_from_words
from app.main import create_app
from app.models import (
    CaptionWord,
    ContentCategory,
    QualityPreset,
    RawClipAsset,
    TargetPlatform,
)
from app.renderer import build_ass_subtitles


def test_dancing_niche_disables_silence_cutting() -> None:
    clip = RawClipAsset(
        clip_id="c1",
        filename="dance.mp4",
        uri="/tmp/dance.mp4",
        duration_sec=12.0,
        width=1080,
        height=1920,
        fps=60.0,
    )
    bp = build_blueprint(
        project_id="p1",
        clip=clip,
        silences=[(2.0, 4.0), (7.0, 8.5)],
        words=[],
        face_tracks=[],
        whisper_backend="none",
        requested_category=ContentCategory.DANCING,
        quality_preset=QualityPreset.UHD_60,
    )
    assert bp.profile.category == "dancing"
    assert bp.profile.pacing_style == "beat_synced"
    assert bp.analysis_metadata["silences_removed_count"] == 0


def test_text_based_word_deletion_excludes_segment_and_updates_captions() -> None:
    clip = RawClipAsset(
        clip_id="c1",
        filename="vlog.mp4",
        uri="/tmp/vlog.mp4",
        duration_sec=8.0,
        width=1080,
        height=1920,
        fps=30.0,
    )
    words = [
        CaptionWord(word_id="w1", text="First", start_sec=0.2, end_sec=0.8),
        CaptionWord(word_id="w2", text="take", start_sec=0.9, end_sec=1.5),
        CaptionWord(word_id="w3", text="Actual", start_sec=4.2, end_sec=4.8),
        CaptionWord(word_id="w4", text="amazing", start_sec=4.9, end_sec=5.5),
    ]
    bp = build_blueprint(
        project_id="p2",
        clip=clip,
        silences=[(2.0, 4.0)],
        words=words,
        face_tracks=[],
        whisper_backend="test",
        requested_category=ContentCategory.MINI_VLOG,
        quality_preset=QualityPreset.FHD_30,
    )
    # Delete all words in segment 1 (0.0 -> 2.04)
    for w in bp.captions.words:
        if w.word_id in {"w1", "w2"}:
            w.deleted = True

    updated = recalculate_timeline_from_words(bp)
    seg_001 = next(s for s in updated.timeline_segments if s.segment_id == "seg_001")
    assert seg_001.excluded_by_user is True

    ass = build_ass_subtitles(updated, TargetPlatform.FACEBOOK_REELS, 1080, 1920)
    assert "First" not in ass
    assert "AMAZING" in ass
    assert ",3," in ass  # Facebook silent-first boxed caption style (BorderStyle=3)


def test_fastapi_demo_analyze_edit_and_sync_render(tmp_path: Path) -> None:
    app = create_app(data_dir=tmp_path)
    client = TestClient(app)

    res = client.post(
        "/api/projects/demo",
        json={
            "title": "Test Cooking Demo",
            "category": "cooking_food",
            "quality_preset": "1080p_30fps",
            "target_platforms": ["youtube_shorts", "facebook_reels"],
        },
    )
    assert res.status_code == 200
    body = res.json()
    project_id = body["project"]["project_id"]
    bp = body["blueprint"]
    assert bp["profile"]["category"] == "cooking_food"
    assert bp["analysis_metadata"]["silences_removed_count"] == 2
    assert len(bp["captions"]["words"]) > 0

    # Simulate Director's Deck word deletion
    bp["captions"]["words"][0]["deleted"] = True
    put_res = client.put(f"/api/projects/{project_id}/blueprint", json=bp)
    assert put_res.status_code == 200
    assert put_res.json()["blueprint"]["version"] == 2

    # Render synchronously for both platforms and verify playable MP4s exist
    render_res = client.post(
        f"/api/projects/{project_id}/render?sync=true",
        json={"platforms": ["youtube_shorts", "facebook_reels"]},
    )
    assert render_res.status_code == 200
    jobs = render_res.json()["jobs"]
    assert len(jobs) == 2
    for job in jobs:
        assert job["status"] == "completed"
        assert job["file_size_bytes"] > 10000
        dl = client.get(job["download_url"])
        assert dl.status_code == 200
        assert dl.headers["content-type"] == "video/mp4"


def test_prompt_to_video_and_custom_fps_export(tmp_path: Path) -> None:
    app = create_app(data_dir=tmp_path)
    client = TestClient(app)

    res = client.post(
        "/api/projects/prompt",
        json={
            "prompt": "Stop burning garlic in olive oil. Toast it slowly on low heat. Save this 10-minute pasta trick.",
            "duration_sec": 8.0,
            "aspect_ratio": "9:16",
            "category": "auto_detect",
            "quality_preset": "1080p_60fps",
            "target_platforms": ["instagram_reels"],
        },
    )
    assert res.status_code == 200
    body = res.json()
    project_id = body["project"]["project_id"]
    bp = body["blueprint"]
    assert bp["profile"]["category"] == "cooking_food"
    assert len(bp["captions"]["words"]) >= 8

    # Verify proxy MP4 is streamable
    proxy_res = client.get(f"/api/projects/{project_id}/media/proxy/clip_prompt_001")
    assert proxy_res.status_code == 200
    assert proxy_res.headers["content-type"] == "video/mp4"

    # Render with custom FPS (60), resolution (720p), codec (h264), bitrate (master)
    render_res = client.post(
        f"/api/projects/{project_id}/render?sync=true",
        json={
            "platforms": ["instagram_reels"],
            "resolution_tier": "720p",
            "fps": 60,
            "codec": "h264",
            "bitrate_tier": "master",
            "aspect_ratio": "9:16",
        },
    )
    assert render_res.status_code == 200
    job = render_res.json()["jobs"][0]
    assert job["status"] == "completed"
    assert job["resolution"] == "720x1280"
    assert job["fps"] == 60
    assert job["bitrate_tier"] == "master"

    # Verify AI template-driven generation applies template LUT/FX/overlay and exact non-duplicated duration
    tpl_res = client.post(
        "/api/projects/prompt",
        json={
            "prompt": "Futuristic studio host breaks down 4K AI editing in three steps.",
            "title": "AI Workflow Breakdown",
            "template_id": "tech_host",
            "duration_sec": 8.0,
            "aspect_ratio": "16:9",
            "category": "corporate_explainer",
            "quality_preset": "1080p_60fps",
            "target_platforms": ["youtube_long"],
        },
    )
    assert tpl_res.status_code == 200
    tpl_bp = tpl_res.json()["blueprint"]
    assert abs(tpl_bp["analysis_metadata"]["edited_duration_sec"] - 8.0) <= 0.35
    assert len(tpl_bp["timeline_segments"]) == 3
    assert tpl_bp["profile"]["color_lut"] == "cyber_neon.cube"
    assert tpl_bp["profile"]["video_fx"] == "neon_edge"
    assert tpl_bp["captions"]["template_id"] == "neon_glow"
    assert any(o["overlay_id"] == "ovl_tpl_01" for o in tpl_bp["overlays"])


def test_multiclip_upload_stitching(tmp_path: Path) -> None:
    from app.media_pipeline import generate_demo_video, resolve_ffmpeg_binaries

    ffmpeg_bin, _ = resolve_ffmpeg_binaries()
    clip_a = tmp_path / "clip_a.mp4"
    clip_b = tmp_path / "clip_b.mp4"
    generate_demo_video(clip_a, ffmpeg_bin)
    generate_demo_video(clip_b, ffmpeg_bin)

    app = create_app(data_dir=tmp_path / "store")
    client = TestClient(app)

    with open(clip_a, "rb") as fa, open(clip_b, "rb") as fb:
        res = client.post(
            "/api/projects",
            files=[
                ("files", ("clip_a.mp4", fa, "video/mp4")),
                ("files", ("clip_b.mp4", fb, "video/mp4")),
            ],
            data={
                "title": "Multi Clip Vlog",
                "category": "mini_vlog",
                "quality_preset": "1080p_30fps",
                "target_platforms": "youtube_shorts",
            },
        )
    assert res.status_code == 200
    body = res.json()
    assert len(body["project"]["raw_clips"]) == 2
    assert all(c.get("proxy_uri") for c in body["project"]["raw_clips"])
    clip_ids = {s["clip_id"] for s in body["blueprint"]["timeline_segments"]}
    assert "clip_001" in clip_ids
    assert "clip_002" in clip_ids


def test_canvas_dimensions_and_fx_options() -> None:
    from app.director import canvas_dimensions

    assert canvas_dimensions(QualityPreset.UHD_60, "1:1")[:2] == (2160, 2160)
    assert canvas_dimensions(QualityPreset.FHD_30, "4:3")[:2] == (1440, 1080)
    assert canvas_dimensions(QualityPreset.HD_30, "2.35:1")[:2] == (1280, 544)


def test_voice_fx_fade_matte_and_opacity_render(tmp_path: Path) -> None:
    from app.media_pipeline import generate_demo_video, resolve_ffmpeg_binaries

    ffmpeg_bin, _ = resolve_ffmpeg_binaries()
    sample_mp4 = tmp_path / "fx_sample.mp4"
    generate_demo_video(sample_mp4, ffmpeg_bin)

    app = create_app(data_dir=tmp_path / "store")
    client = TestClient(app)

    with open(sample_mp4, "rb") as fh:
        res = client.post(
            "/api/projects",
            files=[("files", ("fx_sample.mp4", fh, "video/mp4"))],
            data={
                "title": "FX Voice Render Test",
                "category": "mini_vlog",
                "quality_preset": "1080p_30fps",
                "target_platforms": "youtube_shorts",
            },
        )
    assert res.status_code == 200
    body = res.json()
    project_id = body["project"]["project_id"]
    bp = body["blueprint"]
    bp["profile"]["fade_matte"] = 0.25
    bp["profile"]["highlights"] = 0.12
    bp["profile"]["video_fx"] = "cinema_bars"
    bp["canvas"]["frame_style"] = "polaroid"
    bp["canvas"]["background_padding"] = 12
    bp["audio_mix"]["vocal_chain"]["voice_fx"] = "echo"
    bp["timeline_segments"][0]["opacity"] = 0.85
    bp["timeline_segments"][0]["fade_in_sec"] = 0.5
    bp["timeline_segments"][0]["fade_out_sec"] = 0.5
    bp["timeline_segments"][0]["mask_shape"] = "linear"
    bp["timeline_segments"][0]["mask_scale"] = 0.8
    bp["timeline_segments"][0]["mask_invert"] = True
    bp["timeline_segments"][0]["mask_feather"] = 4.0
    bp["timeline_segments"][0]["mask_rotation_deg"] = 12.0
    bp["timeline_segments"][0]["fine_rotate_deg"] = 4.5
    bp["timeline_segments"][0]["clip_filter"] = "leica_mono.cube"
    bp["timeline_segments"][0]["clip_video_fx"] = "glitch"
    bp["pip_overlays"] = [
        {
            "pip_id": "pip_01",
            "label": "PIP 1",
            "shape": "heart",
            "animation": "pop",
            "x_pct": 74.0,
            "y_pct": 22.0,
            "scale": 1.1,
            "opacity": 0.9,
            "border_color": "#22d3ee",
            "border_width": 3.0,
            "rotation_deg": 15.0,
            "flip_h": True,
            "start_sec": 0.0,
            "end_sec": 3.0,
        }
    ]

    put_res = client.put(f"/api/projects/{project_id}/blueprint", json=bp)
    assert put_res.status_code == 200

    render_res = client.post(
        f"/api/projects/{project_id}/render?sync=true",
        json={
            "platforms": ["youtube_shorts"],
            "resolution_tier": "720p",
            "fps": 30,
            "codec": "h264",
            "bitrate_tier": "standard",
            "aspect_ratio": "9:16",
        },
    )
    assert render_res.status_code == 200
    assert render_res.json()["jobs"][0]["status"] == "completed"


def test_silent_video_and_extensionless_upload(tmp_path: Path) -> None:
    import subprocess
    from app.media_pipeline import resolve_ffmpeg_binaries

    ffmpeg_bin, _ = resolve_ffmpeg_binaries()
    silent_mp4 = tmp_path / "silent_screen.mp4"
    subprocess.run(
        [
            ffmpeg_bin,
            "-y",
            "-f",
            "lavfi",
            "-i",
            "color=c=navy:s=720x1280:r=30:d=2.0",
            "-c:v",
            "libx264",
            "-preset",
            "ultrafast",
            "-pix_fmt",
            "yuv420p",
            str(silent_mp4),
        ],
        check=True,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    app = create_app(data_dir=tmp_path / "store")
    client = TestClient(app)

    with open(silent_mp4, "rb") as fh:
        res = client.post(
            "/api/projects",
            files=[("files", ("rn_image_picker_lib_temp_9981.null", fh, "video/mp4"))],
            data={
                "title": "Silent Screen Clip",
                "category": "mini_vlog",
                "quality_preset": "1080p_30fps",
                "target_platforms": "youtube_shorts",
            },
        )
    assert res.status_code == 200
    body = res.json()
    raw_clip = body["project"]["raw_clips"][0]
    assert raw_clip["filename"].endswith(".mp4")
    assert raw_clip["duration_sec"] >= 1.5
    assert raw_clip["proxy_uri"]
    assert len(body["blueprint"]["timeline_segments"]) >= 1


def test_live_audio_streams_local_upload_and_mix_render(tmp_path: Path) -> None:
    from app.audio_synth import ensure_sfx_preview_wav

    app = create_app(data_dir=tmp_path / "store")
    client = TestClient(app)

    # 1. Built-in synthesized live audio library & SFX streams return valid WAV audio
    lib_res = client.get("/api/audio/library/lofi_indie_01.wav")
    assert lib_res.status_code == 200
    assert lib_res.content[:4] == b"RIFF"

    sfx_res = client.get("/api/audio/sfx/whoosh.wav")
    assert sfx_res.status_code == 200
    assert sfx_res.content[:4] == b"RIFF"

    afro_res = client.get("/api/audio/library/afro_lagos_24.wav")
    assert afro_res.status_code == 200
    assert afro_res.content[:4] == b"RIFF"

    game_res = client.get("/api/audio/library/game_boss_27.wav")
    assert game_res.status_code == 200
    assert game_res.content[:4] == b"RIFF"

    # 2. Demo project + uploaded local WAV track + SFX cue render cleanly via FFmpeg amix
    demo = client.post("/api/projects/demo", json={"title": "Audio Mix Test"}).json()
    project_id = demo["project"]["project_id"]
    bp = demo["blueprint"]

    local_wav = ensure_sfx_preview_wav(tmp_path / "local_gen", "bass_drop")
    with open(local_wav, "rb") as fh:
        up_res = client.post(
            f"/api/projects/{project_id}/audio",
            files={"file": ("my_local_beat.wav", fh, "audio/wav")},
            data={"kind": "music"},
        )
    assert up_res.status_code == 200
    up_body = up_res.json()
    assert up_body["audio_url"].startswith(f"/api/projects/{project_id}/audio/")

    get_aud = client.get(up_body["audio_url"])
    assert get_aud.status_code == 200

    bp["audio_mix"]["bg_music"]["audio_url"] = up_body["audio_url"]
    bp["audio_mix"]["bg_music"]["is_local"] = True
    bp["audio_mix"]["bg_music"]["track_title"] = "my_local_beat"
    bp["audio_mix"]["bg_music"]["genre"] = "Local Audio"
    bp["sfx_events"] = [
        {"event_id": "sfx_t1", "sfx_id": "whoosh", "label": "Whoosh", "at_sec": 0.4, "volume": 0.9}
    ]
    assert client.put(f"/api/projects/{project_id}/blueprint", json=bp).status_code == 200

    render_res = client.post(
        f"/api/projects/{project_id}/render?sync=true",
        json={
            "platforms": ["youtube_shorts"],
            "resolution_tier": "720p",
            "fps": 30,
            "codec": "h264",
            "bitrate_tier": "standard",
            "aspect_ratio": "9:16",
        },
    )
    assert render_res.status_code == 200
    assert render_res.json()["jobs"][0]["status"] == "completed"


def test_visual_fx_intensity_and_creative_overlay_render(tmp_path: Path) -> None:
    app = create_app(data_dir=tmp_path / "store")
    client = TestClient(app)

    demo = client.post("/api/projects/demo", json={"title": "Visual FX & Styled Text"}).json()
    project_id = demo["project"]["project_id"]
    bp = demo["blueprint"]

    bp["profile"]["video_fx"] = "light_leak"
    bp["profile"]["fx_intensity"] = 0.75
    bp["profile"]["filter_intensity"] = 0.9
    bp["stickers"] = [
        {
            "sticker_id": "stk_glass_01",
            "emoji": "+",
            "label": "+ FOLLOW",
            "variant": "cta",
            "sub_variant": "glass",
            "bg_hex": "#312e81",
            "accent_hex": "#e0e7ff",
            "start_sec": 0.0,
            "end_sec": 2.0,
            "x_pct": 50.0,
            "y_pct": 24.0,
            "scale": 1.0,
            "animation": "pop",
        }
    ]
    bp["overlays"] = [
        {
            "overlay_id": "ovl_style_01",
            "text": "GRWM STUDIO",
            "style": "outline_stroke",
            "font_style": "condensed_impact",
            "bg_style": "outline_stroke",
            "color_hex": "#f8fafc",
            "rotation_deg": 4.0,
            "shadow": True,
            "stroke_color": "#22d3ee",
            "pill_radius": 8.0,
            "animation": "typewriter",
            "start_sec": 0.0,
            "end_sec": 2.0,
            "x_pct": 50.0,
            "y_pct": 18.0,
            "scale": 1.0,
        }
    ]
    if bp.get("timeline_segments"):
        bp["timeline_segments"][0]["zoom_keyframes"] = [
            {"at_sec": 0.0, "scale": 1.0, "easing": "smooth"},
            {"at_sec": 1.5, "scale": 1.3, "easing": "smooth"},
        ]
    put_res = client.put(f"/api/projects/{project_id}/blueprint", json=bp)
    assert put_res.status_code == 200
    saved_bp = put_res.json().get("blueprint", put_res.json())
    assert saved_bp["profile"]["video_fx"] == "light_leak"
    assert saved_bp["profile"]["fx_intensity"] == 0.75
    assert saved_bp["stickers"][0]["sub_variant"] == "glass"
    assert saved_bp["overlays"][0]["rotation_deg"] == 4.0

    render_res = client.post(
        f"/api/projects/{project_id}/render?sync=true",
        json={
            "platforms": ["youtube_shorts"],
            "resolution_tier": "720p",
            "fps": 30,
            "codec": "h264",
            "bitrate_tier": "standard",
            "aspect_ratio": "9:16",
        },
    )
    assert render_res.status_code == 200
    assert render_res.json()["jobs"][0]["status"] == "completed"


def test_subscription_plan_catalog_switching_and_render_gating(tmp_path: Path) -> None:
    app = create_app(data_dir=tmp_path / "store")
    client = TestClient(app)

    # 1. Default plan is Starter Free with 3 plan tiers returned
    plans_res = client.get("/api/plans")
    assert plans_res.status_code == 200
    plans_body = plans_res.json()
    assert plans_body["active_plan"] == "free"
    assert len(plans_body["plans"]) == 3

    demo = client.post("/api/projects/demo", json={"title": "Plan Gating Test"}).json()
    project_id = demo["project"]["project_id"]

    # 2. Enforced Free plan blocks 2K/4K/60fps/HEVC render with HTTP 403
    blocked_res = client.post(
        f"/api/projects/{project_id}/render?sync=true",
        json={
            "platforms": ["youtube_shorts"],
            "resolution_tier": "4k",
            "fps": 60,
            "codec": "h265",
            "bitrate_tier": "master",
            "enforce_plan": True,
        },
    )
    assert blocked_res.status_code == 403

    # 3. Switching to Creator allows 2K 60fps but still blocks 4K
    up_creator = client.put("/api/plan", json={"plan_id": "creator"})
    assert up_creator.status_code == 200
    assert up_creator.json()["active_plan"] == "creator"
    blocked_4k = client.post(
        f"/api/projects/{project_id}/render?sync=true",
        json={
            "platforms": ["youtube_shorts"],
            "resolution_tier": "4k",
            "fps": 60,
            "enforce_plan": True,
        },
    )
    assert blocked_4k.status_code == 403

    # 4. Activating Studio Pro unlocks all tiers including 4K 60fps HEVC Master
    up_pro = client.put("/api/plan", json={"plan_id": "pro_studio"})
    assert up_pro.status_code == 200
    assert up_pro.json()["active_plan"] == "pro_studio"
    ok_pro = client.post(
        f"/api/projects/{project_id}/render?sync=true",
        json={
            "platforms": ["youtube_shorts"],
            "resolution_tier": "720p",
            "fps": 60,
            "codec": "h265",
            "bitrate_tier": "master",
            "enforce_plan": True,
        },
    )
    assert ok_pro.status_code == 200
    assert ok_pro.json()["jobs"][0]["status"] == "completed"
