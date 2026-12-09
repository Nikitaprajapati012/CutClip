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
    bp["timeline_segments"][0]["mask_shape"] = "diamond"
    bp["timeline_segments"][0]["mask_scale"] = 0.8
    bp["timeline_segments"][0]["mask_invert"] = True
    bp["timeline_segments"][0]["mask_feather"] = 4.0
    bp["timeline_segments"][0]["fine_rotate_deg"] = 4.5
    bp["timeline_segments"][0]["clip_filter"] = "leica_mono.cube"
    bp["timeline_segments"][0]["clip_video_fx"] = "glitch"
    bp["pip_overlays"] = [
        {
            "pip_id": "pip_01",
            "label": "PIP 1",
            "shape": "heart",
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
