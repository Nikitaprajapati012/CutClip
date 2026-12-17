import fs from 'node:fs';
import path from 'node:path';
import {
  CompositionBlueprint,
  CompositionBlueprintSchema,
  CutClipProject,
  CutClipProjectSchema,
  PlanTierId,
  RenderJob,
  RenderJobSchema,
} from './models.js';

export class ProjectStore {
  readonly baseDir: string;
  readonly projectsDir: string;

  constructor(baseDir: string) {
    this.baseDir = path.resolve(baseDir);
    this.projectsDir = path.join(this.baseDir, 'projects');
    fs.mkdirSync(this.projectsDir, { recursive: true });
  }

  private assertSafeId(id: string): string {
    const clean = path.basename(id);
    if (!clean || clean !== id || clean === '.' || clean === '..') {
      throw new Error(`Invalid identifier: ${id}`);
    }
    return clean;
  }

  projectDir(projectId: string): string {
    const dir = path.join(this.projectsDir, this.assertSafeId(projectId));
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  rawDir(projectId: string): string {
    const dir = path.join(this.projectDir(projectId), 'raw');
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  rendersDir(projectId: string): string {
    const dir = path.join(this.projectDir(projectId), 'renders');
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  audioDir(projectId: string): string {
    const dir = path.join(this.projectDir(projectId), 'audio');
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  thumbsDir(projectId: string): string {
    const dir = path.join(this.projectDir(projectId), 'thumbs');
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  audioCacheDir(): string {
    const dir = path.join(this.baseDir, 'audio_cache');
    fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  saveProject(project: CutClipProject): CutClipProject {
    const validated = CutClipProjectSchema.parse(project);
    const p = path.join(this.projectDir(validated.project_id), 'project.json');
    fs.writeFileSync(p, JSON.stringify(validated, null, 2), 'utf-8');
    return validated;
  }

  getProject(projectId: string, includeDuration = false): CutClipProject | null {
    const safeId = path.basename(projectId);
    if (!safeId || safeId !== projectId) return null;
    const p = path.join(this.projectsDir, safeId, 'project.json');
    if (!fs.existsSync(p)) return null;
    const raw = JSON.parse(fs.readFileSync(p, 'utf-8')) as unknown;
    const project = CutClipProjectSchema.parse(raw);
    return includeDuration ? this.withComputedDuration(project) : project;
  }

  computeProjectTotalDurationSec(
    project: CutClipProject,
    blueprint?: CompositionBlueprint | null,
  ): number {
    const bp = blueprint !== undefined ? blueprint : this.safeGetActiveBlueprint(project.project_id);
    if (bp?.timeline_segments?.length) {
      let segTotal = 0;
      for (const seg of bp.timeline_segments) {
        if (seg.excluded_by_user) continue;
        const rawSpan = Number(seg.source_end_sec) - Number(seg.source_start_sec);
        const speed = Math.max(0.25, Number(seg.speed) || 1);
        if (Number.isFinite(rawSpan) && rawSpan > 0) {
          segTotal += rawSpan / speed;
        } else {
          const tlSpan = Number(seg.timeline_end_sec) - Number(seg.timeline_start_sec);
          if (Number.isFinite(tlSpan) && tlSpan > 0) {
            segTotal += tlSpan;
          }
        }
      }
      if (segTotal > 0) {
        return Math.round(segTotal * 100) / 100;
      }
      const metaEdited = Number(bp.analysis_metadata?.edited_duration_sec ?? 0);
      if (Number.isFinite(metaEdited) && metaEdited > 0) {
        return Math.round(metaEdited * 100) / 100;
      }
    }
    const rawTotal = (project.raw_clips ?? []).reduce((sum, clip) => {
      const dur = Number(clip.duration_sec);
      return sum + (Number.isFinite(dur) && dur > 0 ? dur : 0);
    }, 0);
    return Math.round(rawTotal * 100) / 100;
  }

  withComputedDuration(
    project: CutClipProject,
    blueprint?: CompositionBlueprint | null,
  ): CutClipProject {
    return {
      ...project,
      total_duration_sec: this.computeProjectTotalDurationSec(project, blueprint),
    };
  }

  private safeGetActiveBlueprint(projectId: string): CompositionBlueprint | null {
    try {
      return this.getActiveBlueprint(projectId);
    } catch {
      return null;
    }
  }

  listProjects(): CutClipProject[] {
    if (!fs.existsSync(this.projectsDir)) return [];
    const entries = fs.readdirSync(this.projectsDir, { withFileTypes: true });
    const items: CutClipProject[] = [];
    for (const entry of entries) {
      if (!entry.isDirectory()) continue;
      const pj = path.join(this.projectsDir, entry.name, 'project.json');
      if (!fs.existsSync(pj)) continue;
      try {
        const raw = JSON.parse(fs.readFileSync(pj, 'utf-8')) as unknown;
        const parsed = CutClipProjectSchema.parse(raw);
        items.push(this.withComputedDuration(parsed));
      } catch {
        // Skip malformed project entry
      }
    }
    return items.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  deleteProject(projectId: string): boolean {
    const safeId = path.basename(projectId);
    if (!safeId || safeId !== projectId) return false;
    const target = path.join(this.projectsDir, safeId);
    if (!fs.existsSync(target)) return false;
    fs.rmSync(target, { recursive: true, force: true });
    return true;
  }

  saveBlueprint(blueprint: CompositionBlueprint): CompositionBlueprint {
    const validated = CompositionBlueprintSchema.parse(blueprint);
    const pdir = this.projectDir(validated.project_id);
    const bdir = path.join(pdir, 'blueprints');
    fs.mkdirSync(bdir, { recursive: true });
    const serialized = JSON.stringify(validated, null, 2);
    fs.writeFileSync(path.join(bdir, `v${validated.version}.json`), serialized, 'utf-8');
    fs.writeFileSync(path.join(pdir, 'active_blueprint.json'), serialized, 'utf-8');
    return validated;
  }

  getActiveBlueprint(projectId: string): CompositionBlueprint | null {
    const safeId = path.basename(projectId);
    if (!safeId || safeId !== projectId) return null;
    const p = path.join(this.projectsDir, safeId, 'active_blueprint.json');
    if (!fs.existsSync(p)) return null;
    const raw = JSON.parse(fs.readFileSync(p, 'utf-8')) as unknown;
    return CompositionBlueprintSchema.parse(raw);
  }

  saveJob(job: RenderJob): RenderJob {
    const validated = RenderJobSchema.parse(job);
    const jpath = path.join(this.projectDir(validated.project_id), 'jobs.json');
    let jobs: Record<string, RenderJob> = {};
    if (fs.existsSync(jpath)) {
      try {
        jobs = JSON.parse(fs.readFileSync(jpath, 'utf-8')) as Record<string, RenderJob>;
      } catch {
        jobs = {};
      }
    }
    jobs[validated.job_id] = validated;
    fs.writeFileSync(jpath, JSON.stringify(jobs, null, 2), 'utf-8');
    return validated;
  }

  listJobs(projectId: string): RenderJob[] {
    const safeId = path.basename(projectId);
    if (!safeId || safeId !== projectId) return [];
    const jpath = path.join(this.projectsDir, safeId, 'jobs.json');
    if (!fs.existsSync(jpath)) return [];
    const raw = JSON.parse(fs.readFileSync(jpath, 'utf-8')) as Record<string, unknown>;
    return Object.values(raw)
      .map(v => RenderJobSchema.parse(v))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  }

  getActivePlan(): PlanTierId {
    const ppath = path.join(this.baseDir, 'active_plan.json');
    if (!fs.existsSync(ppath)) return 'free';
    try {
      const data = JSON.parse(fs.readFileSync(ppath, 'utf-8')) as { plan_id?: string };
      const pid = data?.plan_id ?? 'free';
      if (pid === 'free' || pid === 'creator' || pid === 'pro_studio') {
        return pid;
      }
      return 'free';
    } catch {
      return 'free';
    }
  }

  setActivePlan(planId: string): PlanTierId {
    const clean: PlanTierId =
      planId === 'creator' || planId === 'pro_studio' ? planId : 'free';
    const ppath = path.join(this.baseDir, 'active_plan.json');
    fs.writeFileSync(ppath, JSON.stringify({ plan_id: clean }, null, 2), 'utf-8');
    return clean;
  }

  private customTemplatesPath(): string {
    return path.join(this.baseDir, 'custom_templates.json');
  }

  listCustomTemplates(): Array<Record<string, unknown>> {
    const tpath = this.customTemplatesPath();
    if (!fs.existsSync(tpath)) return [];
    try {
      const parsed = JSON.parse(fs.readFileSync(tpath, 'utf-8')) as unknown;
      return Array.isArray(parsed)
        ? (parsed.filter(item => item && typeof item === 'object') as Array<Record<string, unknown>>)
        : [];
    } catch {
      return [];
    }
  }

  saveCustomTemplate(template: Record<string, unknown>): Record<string, unknown> {
    const existing = this.listCustomTemplates();
    const id = String(template.id || '');
    const updated = [
      template,
      ...existing.filter(item => String(item.id || '') !== id),
    ];
    fs.writeFileSync(
      this.customTemplatesPath(),
      JSON.stringify(updated, null, 2),
      'utf-8',
    );
    return template;
  }

  deleteCustomTemplate(templateId: string): boolean {
    const existing = this.listCustomTemplates();
    const filtered = existing.filter(item => String(item.id || '') !== templateId);
    if (filtered.length === existing.length) return false;
    fs.writeFileSync(
      this.customTemplatesPath(),
      JSON.stringify(filtered, null, 2),
      'utf-8',
    );
    return true;
  }
}
