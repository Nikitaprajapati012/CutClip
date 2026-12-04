"use client";

import React, { useId, useRef, useState } from "react";
import { Player, type PlayerRef } from "@remotion/player";
import { CutClipComposition } from "../remotion/CutClipComposition";
import type {
  CompositionBlueprint,
  CutClipProject,
  RenderJob,
} from "../lib/types";

const API_BASE =
  process.env.NEXT_PUBLIC_CUTCLIP_API_URL || "http://127.0.0.1:8000";

const CATEGORIES = [
  { id: "auto_detect", label: "Auto-Detect Niche" },
  { id: "cooking_food", label: "Cooking & Food" },
  { id: "mini_vlog", label: "Mini Vlog" },
  { id: "daily_routine", label: "Daily Routine" },
  { id: "grwm_gurwm", label: "GRWM / GURWM" },
  { id: "travel", label: "Travel" },
  { id: "fashion", label: "Fashion" },
  { id: "dancing", label: "Dancing (BPM Beat-Sync)" },
  { id: "corporate_explainer", label: "Corporate / Explainer" },
  { id: "long_form", label: "Long-Form (16:9)" },
];

const CAPTION_TEMPLATES = [
  { id: "hormozi_punch", label: "Hormozi Punch (Bold + Yellow)" },
  { id: "aesthetic_minimal", label: "Aesthetic Minimal" },
  { id: "high_contrast_fb", label: "Facebook Silent-First Box" },
  { id: "corporate_clean", label: "Corporate Clean" },
];

type PlatformTab = "youtube" | "instagram" | "facebook";

export function DirectorsDeck() {
  const uid = useId();
  const playerRef = useRef<PlayerRef>(null);

  const [title, setTitle] = useState("My Viral CutClip Edit");
  const [category, setCategory] = useState("auto_detect");
  const [qualityPreset, setQualityPreset] = useState("1080p_60fps");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [project, setProject] = useState<CutClipProject | null>(null);
  const [blueprint, setBlueprint] = useState<CompositionBlueprint | null>(null);
  const [jobs, setJobs] = useState<RenderJob[]>([]);
  const [showSafeZones, setShowSafeZones] = useState(true);
  const [activeTab, setActiveTab] = useState<PlatformTab>("youtube");

  const [busy, setBusy] = useState(false);
  const [rendering, setRendering] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  async function handleCreateDemo() {
    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      const res = await fetch(`${API_BASE}/api/projects/demo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title || "CutClip Demo",
          category,
          quality_preset: qualityPreset,
          target_platforms: ["youtube_shorts", "instagram_reels", "facebook_reels"],
        }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setProject(data.project);
      setBlueprint(data.blueprint);
      setJobs([]);
      setStatusMessage("Demo project analyzed and ready in Director's Deck.");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Failed to create demo project");
    } finally {
      setBusy(false);
    }
  }

  async function handleUploadClip(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedFile) {
      setErrorMessage("Select a video file first or launch the 1-click Demo.");
      return;
    }
    setBusy(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      const form = new FormData();
      form.append("file", selectedFile);
      form.append("title", title || selectedFile.name);
      form.append("category", category);
      form.append("quality_preset", qualityPreset);
      form.append(
        "target_platforms",
        category === "long_form"
          ? "youtube_long,youtube_shorts,instagram_reels"
          : "youtube_shorts,instagram_reels,facebook_reels"
      );

      const res = await fetch(`${API_BASE}/api/projects`, {
        method: "POST",
        body: form,
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setProject(data.project);
      setBlueprint(data.blueprint);
      setJobs([]);
      setStatusMessage("Clip uploaded, silences removed, and blueprint generated.");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function persistBlueprint(updated: CompositionBlueprint) {
    setBlueprint(updated);
    if (!project) return;
    try {
      const res = await fetch(`${API_BASE}/api/projects/${project.project_id}/blueprint`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updated),
      });
      if (res.ok) {
        const data = await res.json();
        setBlueprint(data.blueprint);
      }
    } catch {
      // Keep local preview responsive even if background sync fails
    }
  }

  function handleToggleWordDeleted(wordId: string) {
    if (!blueprint) return;
    const updated: CompositionBlueprint = {
      ...blueprint,
      captions: {
        ...blueprint.captions,
        words: blueprint.captions.words.map((w) =>
          w.word_id === wordId ? { ...w, deleted: !w.deleted } : w
        ),
      },
    };
    void persistBlueprint(updated);
  }

  function handleSeekToSourceTime(sourceSec: number) {
    if (!blueprint || !playerRef.current) return;
    const active = blueprint.timeline_segments.filter((s) => !s.excluded_by_user);
    const seg = active.find(
      (s) => sourceSec >= s.source_start_sec && sourceSec <= s.source_end_sec
    );
    if (!seg) return;
    const tlSec = seg.timeline_start_sec + (sourceSec - seg.source_start_sec) / seg.speed;
    playerRef.current.seekTo(Math.max(0, Math.round(tlSec * blueprint.canvas.fps)));
  }

  function handleCaptionTemplateChange(templateId: string) {
    if (!blueprint) return;
    void persistBlueprint({
      ...blueprint,
      captions: { ...blueprint.captions, template_id: templateId },
    });
  }

  async function handleRenderAll() {
    if (!project) return;
    setRendering(true);
    setErrorMessage("");
    setStatusMessage("");
    try {
      const res = await fetch(`${API_BASE}/api/projects/${project.project_id}/render`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quality_preset: qualityPreset }),
      });
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setJobs(data.jobs);

      // Poll until all jobs finish
      const poll = async () => {
        const jRes = await fetch(`${API_BASE}/api/projects/${project.project_id}/jobs`);
        if (!jRes.ok) return;
        const jData = await jRes.json();
        setJobs(jData.jobs);
        const stillRunning = jData.jobs.some(
          (j: RenderJob) => j.status === "queued" || j.status === "rendering"
        );
        if (stillRunning) {
          setTimeout(poll, 1200);
        } else {
          setRendering(false);
          setStatusMessage("All platform renders finished.");
        }
      };
      setTimeout(poll, 1200);
    } catch (err) {
      setRendering(false);
      setErrorMessage(err instanceof Error ? err.message : "Render failed");
    }
  }

  function handleTabKeyDown(e: React.KeyboardEvent, idx: number) {
    const order: PlatformTab[] = ["youtube", "instagram", "facebook"];
    if (e.key === "ArrowRight") {
      setActiveTab(order[(idx + 1) % order.length]);
    } else if (e.key === "ArrowLeft") {
      setActiveTab(order[(idx - 1 + order.length) % order.length]);
    }
  }

  const proxyUrl =
    project && project.raw_clips.length > 0
      ? `${API_BASE}/api/projects/${project.project_id}/media/proxy/${project.raw_clips[0].clip_id}`
      : "";

  const editedDuration =
    blueprint?.analysis_metadata.edited_duration_sec ||
    blueprint?.timeline_segments
      .filter((s) => !s.excluded_by_user)
      .reduce((acc, s) => acc + (s.timeline_end_sec - s.timeline_start_sec), 0) ||
    5;

  const compFps = blueprint?.canvas.fps || 30;
  const durationInFrames = Math.max(30, Math.round(editedDuration * compFps));

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            CutClip Director&apos;s Deck
          </h1>
          <p className="text-sm text-slate-400">
            Raw footage to 4K voice-preserved, platform-bifurcated exports in minutes.
          </p>
        </div>
        <button
          type="button"
          onClick={handleCreateDemo}
          disabled={busy}
          className="min-h-[40px] rounded-lg bg-sky-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-400 disabled:opacity-50"
        >
          {busy ? "Analyzing..." : "Launch 1-Click Demo"}
        </button>
      </header>

      <div aria-live="polite" className="mb-4">
        {statusMessage && (
          <p className="rounded-lg border border-emerald-500/40 bg-emerald-950/50 px-3 py-2 text-sm text-emerald-200">
            {statusMessage}
          </p>
        )}
        {errorMessage && (
          <p role="alert" className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-sm text-rose-200">
            {errorMessage}
          </p>
        )}
      </div>

      <main className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Upload & Transcript Editor */}
        <section className="space-y-6 lg:col-span-5">
          <form
            onSubmit={handleUploadClip}
            className="space-y-4 rounded-xl border border-slate-800 bg-slate-900/70 p-4"
          >
            <h2 className="text-base font-semibold text-white">1. Raw Footage Ingestion</h2>

            <div>
              <label htmlFor={`${uid}-title`} className="mb-1 block text-xs font-medium text-slate-300">
                Project Title
              </label>
              <input
                id={`${uid}-title`}
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={`${uid}-cat`} className="mb-1 block text-xs font-medium text-slate-300">
                  Category / Niche
                </label>
                <select
                  id={`${uid}-cat`}
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor={`${uid}-quality`} className="mb-1 block text-xs font-medium text-slate-300">
                  Export Quality
                </label>
                <select
                  id={`${uid}-quality`}
                  value={qualityPreset}
                  onChange={(e) => setQualityPreset(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white"
                >
                  <option value="4k_60fps">4K 60fps (Crystal Master)</option>
                  <option value="4k_30fps">4K 30fps</option>
                  <option value="1080p_60fps">1080p 60fps (Fast)</option>
                  <option value="1080p_30fps">1080p 30fps (Fastest)</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor={`${uid}-file`} className="mb-1 block text-xs font-medium text-slate-300">
                Raw Video Clip (.mp4 / .mov)
              </label>
              <input
                id={`${uid}-file`}
                type="file"
                accept="video/*"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-300"
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              className="min-h-[40px] w-full rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:opacity-50"
            >
              {busy ? "Processing Clip..." : "Upload & AI Direct"}
            </button>
          </form>

          {/* Text-Based Video Editor */}
          <section className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                2. Text-Based Timeline Editor
              </h2>
              {blueprint && (
                <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-xs text-sky-300">
                  v{blueprint.version} · {blueprint.analysis_metadata.silences_removed_count ?? 0} silences cut
                </span>
              )}
            </div>

            {!blueprint ? (
              <p className="text-sm text-slate-400">
                Upload a clip or click &ldquo;Launch 1-Click Demo&rdquo; to inspect and edit word slices.
              </p>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-400">
                  Click a word to seek preview. Toggle the &times; button to delete words and slice video segments.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {blueprint.captions.words.map((w) => (
                    <div
                      key={w.word_id}
                      className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs ${
                        w.deleted
                          ? "border-rose-800/60 bg-rose-950/30 text-slate-500 line-through"
                          : w.emphasis
                          ? "border-amber-500/40 bg-amber-500/10 text-amber-200"
                          : "border-slate-700 bg-slate-800/80 text-slate-100"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => handleSeekToSourceTime(w.start_sec)}
                        className="hover:text-sky-300"
                      >
                        {w.text}
                      </button>
                      <button
                        type="button"
                        aria-label={w.deleted ? `Restore word ${w.text}` : `Delete word ${w.text}`}
                        aria-pressed={w.deleted}
                        onClick={() => handleToggleWordDeleted(w.word_id)}
                        className="ml-1 min-h-[24px] min-w-[24px] rounded text-slate-400 hover:bg-slate-700 hover:text-white"
                      >
                        {w.deleted ? "+" : "×"}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>
        </section>

        {/* Center Column: Remotion Live Preview */}
        <section className="space-y-4 lg:col-span-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-white">3. Live Remotion Preview</h2>
              <button
                type="button"
                aria-pressed={showSafeZones}
                onClick={() => setShowSafeZones((v) => !v)}
                className={`min-h-[32px] rounded-md border px-2.5 py-1 text-xs font-medium ${
                  showSafeZones
                    ? "border-rose-500/60 bg-rose-950/40 text-rose-200"
                    : "border-slate-700 bg-slate-800 text-slate-300"
                }`}
              >
                Safe Zones: {showSafeZones ? "ON" : "OFF"}
              </button>
            </div>

            {blueprint && proxyUrl ? (
              <div className="mx-auto w-full max-w-[300px] overflow-hidden rounded-xl border border-slate-700 bg-black">
                <Player
                  ref={playerRef}
                  component={CutClipComposition}
                  inputProps={{
                    blueprint,
                    proxyVideoUrl: proxyUrl,
                    showSafeZones,
                  }}
                  durationInFrames={durationInFrames}
                  compositionWidth={blueprint.canvas.width >= blueprint.canvas.height ? 1280 : 720}
                  compositionHeight={blueprint.canvas.width >= blueprint.canvas.height ? 720 : 1280}
                  fps={compFps}
                  controls
                  style={{ width: "100%" }}
                />
              </div>
            ) : (
              <div className="flex aspect-[9/16] max-h-[440px] items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-950 text-center text-xs text-slate-500">
                Preview player appears once a clip is analyzed
              </div>
            )}

            {blueprint && (
              <div className="mt-4 space-y-3">
                <div>
                  <label htmlFor={`${uid}-tpl`} className="mb-1 block text-xs font-medium text-slate-300">
                    Kinetic Caption Style
                  </label>
                  <select
                    id={`${uid}-tpl`}
                    value={blueprint.captions.template_id}
                    onChange={(e) => handleCaptionTemplateChange(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {CAPTION_TEMPLATES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Voice Chain: -14 LUFS EQ</span>
                  <span>Niche: {blueprint.profile.category}</span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Platform Bifurcation & Export */}
        <section className="space-y-6 lg:col-span-3">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <h2 className="mb-3 text-base font-semibold text-white">
              4. Platform Bifurcation
            </h2>

            <div
              role="tablist"
              aria-label="Social publishing platforms"
              className="tablist-scroll mb-3 border-b border-slate-800"
            >
              {(["youtube", "instagram", "facebook"] as PlatformTab[]).map((tab, idx) => (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  id={`tab-${tab}`}
                  aria-selected={activeTab === tab}
                  onClick={() => setActiveTab(tab)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`min-h-[36px] px-3 py-2 text-xs font-semibold capitalize ${
                    activeTab === tab ? "text-sky-300" : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {!blueprint ? (
              <p className="text-xs text-slate-400">
                Platform-tailored titles, captions, and posting times appear after analysis.
              </p>
            ) : (
              <div>
                <div role="tabpanel" aria-labelledby="tab-youtube" hidden={activeTab !== "youtube"}>
                  <div className="space-y-2 text-xs">
                    <h3 className="font-semibold text-slate-200">A/B Titles</h3>
                    <ul className="list-disc space-y-1 pl-4 text-slate-300">
                      {(blueprint.platform_packages.youtube?.title_variants || []).map((t) => (
                        <li key={t}>{t}</li>
                      ))}
                    </ul>
                    <h3 className="pt-2 font-semibold text-slate-200">SEO Description</h3>
                    <p className="whitespace-pre-line rounded bg-slate-950 p-2 text-slate-300">
                      {blueprint.platform_packages.youtube?.description}
                    </p>
                    <p className="text-sky-300">
                      Best time: {blueprint.platform_packages.youtube?.recommended_post_time}
                    </p>
                  </div>
                </div>

                <div role="tabpanel" aria-labelledby="tab-instagram" hidden={activeTab !== "instagram"}>
                  <div className="space-y-2 text-xs">
                    <h3 className="font-semibold text-slate-200">Reels Hook Caption</h3>
                    <p className="rounded bg-slate-950 p-2 text-slate-300">
                      {blueprint.platform_packages.instagram?.caption}
                    </p>
                    <h3 className="pt-1 font-semibold text-slate-200">High-Signal Tags</h3>
                    <p className="text-indigo-300">
                      {(blueprint.platform_packages.instagram?.hashtags || []).join(" ")}
                    </p>
                    <p className="text-sky-300">
                      Best time: {blueprint.platform_packages.instagram?.recommended_post_time}
                    </p>
                  </div>
                </div>

                <div role="tabpanel" aria-labelledby="tab-facebook" hidden={activeTab !== "facebook"}>
                  <div className="space-y-2 text-xs">
                    <h3 className="font-semibold text-slate-200">Silent-First Storytelling Copy</h3>
                    <p className="whitespace-pre-line rounded bg-slate-950 p-2 text-slate-300">
                      {blueprint.platform_packages.facebook?.caption}
                    </p>
                    <p className="text-emerald-300">
                      High-contrast boxed captions enabled automatically.
                    </p>
                    <p className="text-sky-300">
                      Best time: {blueprint.platform_packages.facebook?.recommended_post_time}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <h2 className="mb-3 text-base font-semibold text-white">5. Export & Render</h2>
            <button
              type="button"
              disabled={!project || rendering}
              onClick={handleRenderAll}
              className="min-h-[40px] w-full rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {rendering ? "Rendering MP4s..." : "Render All Platform Variants"}
            </button>

            {jobs.length > 0 && (
              <ul className="mt-3 space-y-2">
                {jobs.map((job) => (
                  <li
                    key={job.job_id}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-slate-200">{job.platform}</p>
                      <p className="text-slate-400">
                        {job.resolution} · {job.status}
                      </p>
                    </div>
                    {job.status === "completed" && job.download_url && (
                      <a
                        href={`${API_BASE}${job.download_url}`}
                        download
                        className="rounded bg-sky-500/20 px-2.5 py-1 font-medium text-sky-300 hover:bg-sky-500/30"
                      >
                        Download
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
