"""FastAPI service for CutClip ingestion, AI directing, Director's Deck editing, and 4K rendering."""

from __future__ import annotations

import os
import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import BackgroundTasks, FastAPI, File, Form, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
import cv2  # type: ignore

from .director import (
    NICHE_PROFILES,
    build_blueprint,
    canvas_dimensions,
    recalculate_timeline_from_words,
)
from .media_pipeline import (
    analyze_face_focal_points,
    detect_silences_ffmpeg,
    extract_audio_wav,
    generate_demo_video,
    generate_proxy_video,
    probe_video,
    resolve_ffmpeg_binaries,
    transcribe_audio,
)
from .models import (
    BitrateTier,
    CaptionWord,
    CompositionBlueprint,
    ContentCategory,
    CreateDemoProjectRequest,
    CutClipProject,
    ProjectStatus,
    PromptVideoRequest,
    QualityPreset,
    RawClipAsset,
    RenderJob,
    RenderRequest,
    ResolutionTier,
    TargetPlatform,
    TimelineSegment,
    VideoCodec,
    ZoomKeyframe,
)
from .prompt_video import detect_niche_from_prompt, synthesize_prompt_video_mp4
from .renderer import platform_aspect_ratio, render_blueprint_to_mp4
from .store import ProjectStore

DEFAULT_DATA_DIR = Path(__file__).resolve().parent.parent / "data"


def _demo_sample_words() -> List[CaptionWord]:
    """Sample timestamped words aligned with the 9s synthetic demo video's active audio blocks."""
    return [
        CaptionWord(word_id="w_0001", text="Stop", start_sec=0.15, end_sec=0.50),
        CaptionWord(word_id="w_0002", text="wasting", start_sec=0.52, end_sec=0.95),
        CaptionWord(word_id="w_0003", text="hours", start_sec=0.98, end_sec=1.40),
        CaptionWord(word_id="w_0004", text="cutting", start_sec=1.45, end_sec=1.95),
        CaptionWord(word_id="w_0005", text="silences.", start_sec=1.98, end_sec=2.45),
        CaptionWord(word_id="w_0006", text="Here", start_sec=3.65, end_sec=4.00),
        CaptionWord(word_id="w_0007", text="is", start_sec=4.02, end_sec=4.22),
        CaptionWord(word_id="w_0008", text="the", start_sec=4.25, end_sec=4.45),
        CaptionWord(word_id="w_0009", text="fastest", start_sec=4.48, end_sec=5.05),
        CaptionWord(word_id="w_0010", text="creator", start_sec=5.08, end_sec=5.60),
        CaptionWord(word_id="w_0011", text="workflow!", start_sec=5.62, end_sec=6.15),
        CaptionWord(word_id="w_0012", text="Save", start_sec=7.15, end_sec=7.60),
        CaptionWord(word_id="w_0013", text="this", start_sec=7.65, end_sec=8.05),
        CaptionWord(word_id="w_0014", text="today.", start_sec=8.10, end_sec=8.85),
    ]


def create_app(data_dir: Optional[Path] = None) -> FastAPI:
    resolved_dir = data_dir or Path(os.environ.get("CUTCLIP_DATA_DIR", str(DEFAULT_DATA_DIR)))
    store = ProjectStore(resolved_dir)

    app = FastAPI(title="CutClip AI Video Platform", version="1.0.0")
    app.state.store = store

    app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    def _run_analysis(
        project: CutClipProject,
        is_demo: bool = False,
        preset_words: Optional[List[CaptionWord]] = None,
        aspect_override: Optional[str] = None,
        auto_hook: bool = True,
        auto_captions: bool = True,
    ) -> CompositionBlueprint:
        if not project.raw_clips:
            raise HTTPException(status_code=400, detail="Project has no raw clips to analyze.")

        project.status = ProjectStatus.ANALYZING
        project.updated_at = datetime.now(timezone.utc).isoformat()
        store.save_project(project)

        ffmpeg_bin, ffprobe_bin = resolve_ffmpeg_binaries()
        clip = project.raw_clips[0]
        raw_path = Path(clip.uri)
        pdir = store.project_dir(project.project_id)

        wav_path = pdir / f"{clip.clip_id}_16k.wav"
        proxy_path = pdir / f"{clip.clip_id}_proxy.mp4"

        meta = probe_video(raw_path, ffmpeg_bin, ffprobe_bin)
        clip.duration_sec = meta["duration_sec"]
        clip.width = meta["width"]
        clip.height = meta["height"]
        clip.fps = meta["fps"]

        if preset_words is not None:
            silences = []
            words = preset_words
            backend_used = "ai-prompt-storyboard"
        elif meta.get("has_audio", True):
            extract_audio_wav(raw_path, wav_path, ffmpeg_bin)
            clip.audio_wav_uri = str(wav_path)
            silences = detect_silences_ffmpeg(wav_path, ffmpeg_bin, min_silence_sec=0.35)
            words, backend_used = transcribe_audio(wav_path)
        else:
            silences = []
            words, backend_used = [], "none"

        if is_demo and not words:
            words = _demo_sample_words()
            backend_used = "demo-transcript"

        if not proxy_path.exists():
            generate_proxy_video(raw_path, proxy_path, ffmpeg_bin)
        clip.proxy_uri = str(proxy_path)

        face_tracks = analyze_face_focal_points(raw_path)

        prev_bp = store.get_active_blueprint(project.project_id)
        next_ver = (prev_bp.version + 1) if prev_bp else 1
        aspect = aspect_override or ("16:9" if project.category == ContentCategory.LONG_FORM else "9:16")

        blueprint = build_blueprint(
            project_id=project.project_id,
            clip=clip,
            silences=silences,
            words=words,
            face_tracks=face_tracks,
            whisper_backend=backend_used,
            requested_category=project.category,
            quality_preset=project.quality_preset,
            aspect_ratio=aspect,
            version=next_ver,
            auto_hook=auto_hook,
            auto_captions=auto_captions,
        )

        # Append additional uploaded raw clips sequentially
        tl_cursor = blueprint.analysis_metadata.get("edited_duration_sec", 0.0)
        for extra_idx, extra_clip in enumerate(project.raw_clips[1:], start=2):
            extra_path = Path(extra_clip.uri)
            extra_meta = probe_video(extra_path, ffmpeg_bin, ffprobe_bin)
            extra_clip.duration_sec = extra_meta["duration_sec"]
            extra_clip.width = extra_meta["width"]
            extra_clip.height = extra_meta["height"]
            extra_clip.fps = extra_meta["fps"]
            dur = max(0.2, extra_clip.duration_sec)
            blueprint.timeline_segments.append(
                TimelineSegment(
                    segment_id=f"seg_clip_{extra_idx:03d}",
                    clip_id=extra_clip.clip_id,
                    is_hook=False,
                    source_start_sec=0.0,
                    source_end_sec=dur,
                    timeline_start_sec=round(tl_cursor, 3),
                    timeline_end_sec=round(tl_cursor + dur, 3),
                    zoom_keyframes=[ZoomKeyframe(at_sec=0.0, scale=1.15, easing="punch")],
                    transition_in="crossfade_100ms",
                )
            )
            tl_cursor = round(tl_cursor + dur, 3)

        blueprint.analysis_metadata["edited_duration_sec"] = round(tl_cursor, 3)
        store.save_blueprint(blueprint)

        project.detected_category = blueprint.profile.category
        project.active_blueprint_id = blueprint.blueprint_id
        project.status = ProjectStatus.READY_FOR_REVIEW
        project.updated_at = datetime.now(timezone.utc).isoformat()
        store.save_project(project)
        return blueprint

    def _execute_render_jobs(
        project_id: str,
        job_ids: List[str],
        quality_preset: QualityPreset,
        resolution_tier: Optional[ResolutionTier] = None,
        fps_override: Optional[int] = None,
        codec: VideoCodec = VideoCodec.H264,
        bitrate_tier: BitrateTier = BitrateTier.HIGH,
        aspect_override: Optional[str] = None,
    ) -> None:
        project = store.get_project(project_id)
        blueprint = store.get_active_blueprint(project_id)
        if not project or not blueprint:
            return

        clip_paths = {c.clip_id: Path(c.uri) for c in project.raw_clips}
        jobs_by_id = {j.job_id: j for j in store.list_jobs(project_id)}

        any_failed = False
        for jid in job_ids:
            job = jobs_by_id.get(jid)
            if not job:
                continue
            job.status = "rendering"
            job.progress_pct = 20
            store.save_job(job)

            out_filename = f"{project_id}_{job.platform.value}_{job.job_id[:8]}.mp4"
            out_path = store.renders_dir(project_id) / out_filename
            try:
                stats = render_blueprint_to_mp4(
                    blueprint=blueprint,
                    clip_paths=clip_paths,
                    output_path=out_path,
                    platform=job.platform,
                    quality_preset=quality_preset,
                    resolution_tier=resolution_tier,
                    fps_override=fps_override,
                    codec=codec,
                    bitrate_tier=bitrate_tier,
                    aspect_override=aspect_override,
                )
                job.status = "completed"
                job.progress_pct = 100
                job.output_filename = out_filename
                job.download_url = f"/api/projects/{project_id}/media/render/{out_filename}"
                job.file_size_bytes = int(stats["file_size_bytes"])
                job.duration_sec = float(stats["duration_sec"])
                job.completed_at = datetime.now(timezone.utc).isoformat()
            except Exception as exc:
                any_failed = True
                job.status = "failed"
                job.error_message = str(exc)
            store.save_job(job)

        project.status = ProjectStatus.FAILED if any_failed else ProjectStatus.COMPLETED
        project.updated_at = datetime.now(timezone.utc).isoformat()
        store.save_project(project)

    @app.get("/health")
    def health() -> Dict[str, Any]:
        ffmpeg_bin, _ = resolve_ffmpeg_binaries()
        return {
            "status": "ok",
            "ffmpeg": ffmpeg_bin,
            "categories": list(NICHE_PROFILES.keys()),
        }

    @app.get("/api/projects")
    def list_projects() -> Dict[str, Any]:
        return {"projects": [p.model_dump() for p in store.list_projects()]}

    @app.post("/api/projects/demo")
    def create_demo_project(payload: CreateDemoProjectRequest) -> Dict[str, Any]:
        project_id = str(uuid.uuid4())
        clip_id = "clip_demo_001"
        raw_path = store.raw_dir(project_id) / "demo_raw_vlog.mp4"

        ffmpeg_bin, ffprobe_bin = resolve_ffmpeg_binaries()
        generate_demo_video(raw_path, ffmpeg_bin)
        meta = probe_video(raw_path, ffmpeg_bin, ffprobe_bin)

        clip = RawClipAsset(
            clip_id=clip_id,
            filename="demo_raw_vlog.mp4",
            uri=str(raw_path),
            duration_sec=meta["duration_sec"],
            width=meta["width"],
            height=meta["height"],
            fps=meta["fps"],
        )
        project = CutClipProject(
            project_id=project_id,
            user_id="00000000-0000-0000-0000-000000000001",
            title=payload.title,
            category=payload.category,
            quality_preset=payload.quality_preset,
            target_platforms=payload.target_platforms,
            raw_clips=[clip],
        )
        store.save_project(project)
        blueprint = _run_analysis(
            project,
            is_demo=True,
            auto_hook=payload.auto_hook,
            auto_captions=payload.auto_captions,
        )
        return {
            "project": store.get_project(project_id).model_dump(),  # type: ignore[union-attr]
            "blueprint": blueprint.model_dump(),
        }

    @app.post("/api/projects/prompt")
    def create_prompt_project(payload: PromptVideoRequest) -> Dict[str, Any]:
        project_id = str(uuid.uuid4())
        clip_id = "clip_prompt_001"
        raw_path = store.raw_dir(project_id) / "ai_prompt_generated.mp4"

        niche = detect_niche_from_prompt(payload.prompt, payload.category)
        ffmpeg_bin, ffprobe_bin = resolve_ffmpeg_binaries()
        words, _ = synthesize_prompt_video_mp4(
            prompt=payload.prompt,
            niche=niche,
            duration_sec=payload.duration_sec,
            aspect_ratio=payload.aspect_ratio,
            output_path=raw_path,
            ffmpeg_bin=ffmpeg_bin,
        )
        meta = probe_video(raw_path, ffmpeg_bin, ffprobe_bin)

        clip = RawClipAsset(
            clip_id=clip_id,
            filename="ai_prompt_generated.mp4",
            uri=str(raw_path),
            duration_sec=meta["duration_sec"],
            width=meta["width"],
            height=meta["height"],
            fps=meta["fps"],
        )
        project = CutClipProject(
            project_id=project_id,
            user_id="00000000-0000-0000-0000-000000000001",
            title=payload.title or payload.prompt[:48].strip(),
            category=ContentCategory(niche),
            quality_preset=payload.quality_preset,
            target_platforms=payload.target_platforms,
            raw_clips=[clip],
        )
        store.save_project(project)
        blueprint = _run_analysis(
            project,
            is_demo=False,
            preset_words=words,
            aspect_override=payload.aspect_ratio,
            auto_hook=payload.auto_hook,
            auto_captions=payload.auto_captions,
        )
        return {
            "project": store.get_project(project_id).model_dump(),  # type: ignore[union-attr]
            "blueprint": blueprint.model_dump(),
        }

    @app.post("/api/projects")
    def create_project(
        file: Optional[UploadFile] = File(None),
        files: Optional[List[UploadFile]] = File(None),
        title: str = Form("Untitled CutClip Project"),
        category: ContentCategory = Form(ContentCategory.AUTO_DETECT),
        quality_preset: QualityPreset = Form(QualityPreset.FHD_60),
        target_platforms: str = Form("youtube_shorts,instagram_reels,facebook_reels"),
        auto_hook: bool = Form(True),
        auto_captions: bool = Form(True),
    ) -> Dict[str, Any]:
        uploaded_files: List[UploadFile] = []
        if files:
            uploaded_files.extend(files)
        if file:
            uploaded_files.append(file)
        if not uploaded_files:
            raise HTTPException(status_code=422, detail="At least one video file is required.")

        project_id = str(uuid.uuid4())
        ffmpeg_bin, ffprobe_bin = resolve_ffmpeg_binaries()
        parsed_platforms = [
            TargetPlatform(p.strip())
            for p in target_platforms.split(",")
            if p.strip()
        ] or [TargetPlatform.YOUTUBE_SHORTS]

        raw_clips: List[RawClipAsset] = []
        for idx, up in enumerate(uploaded_files, start=1):
            clip_id = f"clip_{idx:03d}"
            safe_name = f"{idx:02d}_{Path(up.filename or 'upload.mp4').name}"
            raw_path = store.raw_dir(project_id) / safe_name
            with open(raw_path, "wb") as out:
                shutil.copyfileobj(up.file, out)
            meta = probe_video(raw_path, ffmpeg_bin, ffprobe_bin)
            raw_clips.append(
                RawClipAsset(
                    clip_id=clip_id,
                    filename=safe_name,
                    uri=str(raw_path),
                    duration_sec=meta["duration_sec"],
                    width=meta["width"],
                    height=meta["height"],
                    fps=meta["fps"],
                )
            )

        project = CutClipProject(
            project_id=project_id,
            user_id="00000000-0000-0000-0000-000000000001",
            title=title,
            category=category,
            quality_preset=quality_preset,
            target_platforms=parsed_platforms,
            raw_clips=raw_clips,
        )
        store.save_project(project)
        blueprint = _run_analysis(
            project,
            is_demo=False,
            auto_hook=auto_hook,
            auto_captions=auto_captions,
        )
        return {
            "project": store.get_project(project_id).model_dump(),  # type: ignore[union-attr]
            "blueprint": blueprint.model_dump(),
        }

    @app.get("/api/projects/{project_id}")
    def get_project(project_id: str) -> Dict[str, Any]:
        project = store.get_project(project_id)
        if not project:
            raise HTTPException(status_code=404, detail="Project not found.")
        blueprint = store.get_active_blueprint(project_id)
        jobs = store.list_jobs(project_id)
        return {
            "project": project.model_dump(),
            "blueprint": blueprint.model_dump() if blueprint else None,
            "jobs": [j.model_dump() for j in jobs],
        }

    @app.delete("/api/projects/{project_id}")
    def delete_project(project_id: str) -> Dict[str, Any]:
        deleted = store.delete_project(project_id)
        if not deleted:
            raise HTTPException(status_code=404, detail="Project not found.")
        return {"deleted": True, "project_id": project_id}

    @app.post("/api/projects/{project_id}/analyze")
    def reanalyze_project(project_id: str) -> Dict[str, Any]:
        project = store.get_project(project_id)
        if not project:
            raise HTTPException(status_code=404, detail="Project not found.")
        blueprint = _run_analysis(project, is_demo=False)
        return {
            "project": store.get_project(project_id).model_dump(),  # type: ignore[union-attr]
            "blueprint": blueprint.model_dump(),
        }

    @app.put("/api/projects/{project_id}/blueprint")
    def update_blueprint(project_id: str, blueprint: CompositionBlueprint) -> Dict[str, Any]:
        project = store.get_project(project_id)
        if not project:
            raise HTTPException(status_code=404, detail="Project not found.")

        existing = store.get_active_blueprint(project_id)
        blueprint.project_id = project_id
        blueprint.version = (existing.version + 1) if existing else 1
        recalculated = recalculate_timeline_from_words(blueprint)
        store.save_blueprint(recalculated)

        project.active_blueprint_id = recalculated.blueprint_id
        project.updated_at = datetime.now(timezone.utc).isoformat()
        store.save_project(project)
        return {"blueprint": recalculated.model_dump()}

    @app.post("/api/projects/{project_id}/render")
    def trigger_render(
        project_id: str,
        payload: RenderRequest,
        background_tasks: BackgroundTasks,
        sync: bool = Query(False),
    ) -> Dict[str, Any]:
        project = store.get_project(project_id)
        blueprint = store.get_active_blueprint(project_id)
        if not project or not blueprint:
            raise HTTPException(status_code=404, detail="Project or active blueprint not found.")

        platforms = payload.platforms or project.target_platforms
        quality = payload.quality_preset or project.quality_preset
        codec = payload.codec or VideoCodec.H264
        bitrate_tier = payload.bitrate_tier or BitrateTier.HIGH

        created_jobs: List[RenderJob] = []
        for platform in platforms:
            aspect = payload.aspect_ratio or platform_aspect_ratio(platform)
            w, h, fps = canvas_dimensions(
                quality,
                aspect,
                resolution_tier=payload.resolution_tier,
                fps_override=payload.fps,
            )
            job = RenderJob(
                job_id=str(uuid.uuid4()),
                project_id=project_id,
                blueprint_id=blueprint.blueprint_id,
                platform=platform,
                aspect_ratio=aspect,
                resolution=f"{w}x{h}",
                fps=fps,
                codec=codec,
                bitrate_tier=bitrate_tier,
            )
            store.save_job(job)
            created_jobs.append(job)

        project.status = ProjectStatus.RENDERING
        project.updated_at = datetime.now(timezone.utc).isoformat()
        store.save_project(project)

        job_ids = [j.job_id for j in created_jobs]
        if sync:
            _execute_render_jobs(
                project_id,
                job_ids,
                quality,
                resolution_tier=payload.resolution_tier,
                fps_override=payload.fps,
                codec=codec,
                bitrate_tier=bitrate_tier,
                aspect_override=payload.aspect_ratio,
            )
            return {"jobs": [j.model_dump() for j in store.list_jobs(project_id) if j.job_id in job_ids]}

        background_tasks.add_task(
            _execute_render_jobs,
            project_id,
            job_ids,
            quality,
            payload.resolution_tier,
            payload.fps,
            codec,
            bitrate_tier,
            payload.aspect_ratio,
        )
        return {"jobs": [j.model_dump() for j in created_jobs]}

    @app.get("/api/projects/{project_id}/jobs")
    def get_jobs(project_id: str) -> Dict[str, Any]:
        return {"jobs": [j.model_dump() for j in store.list_jobs(project_id)]}

    @app.get("/api/projects/{project_id}/media/proxy/{clip_id}")
    def get_proxy_media(project_id: str, clip_id: str) -> FileResponse:
        project = store.get_project(project_id)
        if not project:
            raise HTTPException(status_code=404, detail="Project not found.")
        clip = next((c for c in project.raw_clips if c.clip_id == clip_id), None)
        if not clip or not (clip.proxy_uri or clip.uri):
            raise HTTPException(status_code=404, detail="Clip media not found.")
        target = Path(clip.proxy_uri or clip.uri)
        if not target.exists():
            raise HTTPException(status_code=404, detail="Media file missing on disk.")
        return FileResponse(target, media_type="video/mp4", filename=target.name)

    @app.get("/api/projects/{project_id}/media/frame/{clip_id}")
    def get_clip_frame_thumbnail(
        project_id: str,
        clip_id: str,
        t: float = Query(0.5, ge=0.0),
    ) -> Response:
        project = store.get_project(project_id)
        if not project:
            raise HTTPException(status_code=404, detail="Project not found.")
        clip = next((c for c in project.raw_clips if c.clip_id == clip_id), None)
        if not clip or not (clip.proxy_uri or clip.uri):
            raise HTTPException(status_code=404, detail="Clip media not found.")
        target = Path(clip.proxy_uri or clip.uri)
        if not target.exists():
            raise HTTPException(status_code=404, detail="Media file missing.")

        thumbs_dir = store.project_dir(project_id) / "thumbs"
        thumbs_dir.mkdir(parents=True, exist_ok=True)
        bucket = int(round(t * 10))
        cache_path = thumbs_dir / f"{clip_id}_{bucket}.jpg"
        if cache_path.exists():
            return Response(content=cache_path.read_bytes(), media_type="image/jpeg")

        cap = cv2.VideoCapture(str(target))
        if not cap.isOpened():
            raise HTTPException(status_code=500, detail="Could not read clip frame.")
        try:
            cap.set(cv2.CAP_PROP_POS_MSEC, t * 1000.0)
            ok, frame = cap.read()
            if not ok or frame is None:
                cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                ok, frame = cap.read()
            if not ok or frame is None:
                raise HTTPException(status_code=500, detail="Failed to decode clip frame.")
            h, w = frame.shape[:2]
            thumb_w = 180
            thumb_h = max(90, int(round(h * (thumb_w / max(w, 1)))))
            resized = cv2.resize(frame, (thumb_w, thumb_h), interpolation=cv2.INTER_AREA)
            ok_enc, buf = cv2.imencode(".jpg", resized, [int(cv2.IMWRITE_JPEG_QUALITY), 80])
            if not ok_enc:
                raise HTTPException(status_code=500, detail="Failed to encode frame thumbnail.")
            jpg_bytes = buf.tobytes()
            cache_path.write_bytes(jpg_bytes)
            return Response(content=jpg_bytes, media_type="image/jpeg")
        finally:
            cap.release()

    @app.get("/api/projects/{project_id}/media/render/{filename}")
    def get_rendered_media(project_id: str, filename: str) -> FileResponse:
        safe_name = Path(filename).name
        target = store.renders_dir(project_id) / safe_name
        if not target.exists():
            raise HTTPException(status_code=404, detail="Rendered file not found.")
        return FileResponse(target, media_type="video/mp4", filename=safe_name)

    return app


app = create_app()
