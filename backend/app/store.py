"""Thread-safe local JSON persistence for CutClip projects, blueprints, and render jobs."""

from __future__ import annotations

import json
import shutil
import threading
from pathlib import Path
from typing import Dict, List, Optional

from .models import CompositionBlueprint, CutClipProject, RenderJob


class ProjectStore:
    def __init__(self, base_dir: Path) -> None:
        self.base_dir = base_dir
        self.projects_dir = base_dir / "projects"
        self.projects_dir.mkdir(parents=True, exist_ok=True)
        self._lock = threading.RLock()

    def project_dir(self, project_id: str) -> Path:
        p = self.projects_dir / project_id
        p.mkdir(parents=True, exist_ok=True)
        return p

    def raw_dir(self, project_id: str) -> Path:
        p = self.project_dir(project_id) / "raw"
        p.mkdir(parents=True, exist_ok=True)
        return p

    def renders_dir(self, project_id: str) -> Path:
        p = self.project_dir(project_id) / "renders"
        p.mkdir(parents=True, exist_ok=True)
        return p

    def audio_dir(self, project_id: str) -> Path:
        p = self.project_dir(project_id) / "audio"
        p.mkdir(parents=True, exist_ok=True)
        return p

    def audio_cache_dir(self) -> Path:
        p = self.base_dir / "audio_cache"
        p.mkdir(parents=True, exist_ok=True)
        return p

    def save_project(self, project: CutClipProject) -> CutClipProject:
        with self._lock:
            path = self.project_dir(project.project_id) / "project.json"
            path.write_text(project.model_dump_json(indent=2), encoding="utf-8")
            return project

    def get_project(self, project_id: str) -> Optional[CutClipProject]:
        with self._lock:
            path = self.projects_dir / project_id / "project.json"
            if not path.exists():
                return None
            return CutClipProject.model_validate_json(path.read_text(encoding="utf-8"))

    def list_projects(self) -> List[CutClipProject]:
        with self._lock:
            items: List[CutClipProject] = []
            for pdir in sorted(self.projects_dir.iterdir(), reverse=True):
                pj = pdir / "project.json"
                if pdir.is_dir() and pj.exists():
                    items.append(CutClipProject.model_validate_json(pj.read_text(encoding="utf-8")))
            return sorted(items, key=lambda x: x.created_at, reverse=True)

    def delete_project(self, project_id: str) -> bool:
        safe_id = Path(project_id).name
        if safe_id != project_id or not safe_id:
            return False
        with self._lock:
            target = self.projects_dir / safe_id
            if not target.exists():
                return False
            shutil.rmtree(target)
            return True

    def save_blueprint(self, blueprint: CompositionBlueprint) -> CompositionBlueprint:
        with self._lock:
            bdir = self.project_dir(blueprint.project_id) / "blueprints"
            bdir.mkdir(parents=True, exist_ok=True)
            (bdir / f"v{blueprint.version}.json").write_text(
                blueprint.model_dump_json(indent=2), encoding="utf-8"
            )
            (self.project_dir(blueprint.project_id) / "active_blueprint.json").write_text(
                blueprint.model_dump_json(indent=2), encoding="utf-8"
            )
            return blueprint

    def get_active_blueprint(self, project_id: str) -> Optional[CompositionBlueprint]:
        with self._lock:
            path = self.projects_dir / project_id / "active_blueprint.json"
            if not path.exists():
                return None
            return CompositionBlueprint.model_validate_json(path.read_text(encoding="utf-8"))

    def save_job(self, job: RenderJob) -> RenderJob:
        with self._lock:
            jpath = self.project_dir(job.project_id) / "jobs.json"
            jobs: Dict[str, dict] = {}
            if jpath.exists():
                jobs = json.loads(jpath.read_text(encoding="utf-8"))
            jobs[job.job_id] = job.model_dump()
            jpath.write_text(json.dumps(jobs, indent=2), encoding="utf-8")
            return job

    def list_jobs(self, project_id: str) -> List[RenderJob]:
        with self._lock:
            jpath = self.projects_dir / project_id / "jobs.json"
            if not jpath.exists():
                return []
            raw = json.loads(jpath.read_text(encoding="utf-8"))
            jobs = [RenderJob.model_validate(v) for v in raw.values()]
            return sorted(jobs, key=lambda j: j.created_at, reverse=True)

    def get_active_plan(self) -> str:
        with self._lock:
            ppath = self.base_dir / "active_plan.json"
            if not ppath.exists():
                return "free"
            try:
                data = json.loads(ppath.read_text(encoding="utf-8"))
                pid = str(data.get("plan_id") or "free")
                return pid if pid in ("free", "creator", "pro_studio") else "free"
            except Exception:
                return "free"

    def set_active_plan(self, plan_id: str) -> str:
        clean = plan_id if plan_id in ("free", "creator", "pro_studio") else "free"
        with self._lock:
            ppath = self.base_dir / "active_plan.json"
            ppath.write_text(json.dumps({"plan_id": clean}, indent=2), encoding="utf-8")
            return clean
