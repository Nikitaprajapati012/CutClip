"use client";

import React from "react";
import {
  AbsoluteFill,
  Sequence,
  Video,
  interpolate,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import type { CompositionBlueprint, TimelineSegment } from "../lib/types";

export interface CutClipCompositionProps {
  blueprint: CompositionBlueprint;
  proxyVideoUrl: string;
  showSafeZones: boolean;
}

const SegmentView: React.FC<{
  segment: TimelineSegment;
  proxyVideoUrl: string;
  fps: number;
}> = ({ segment, proxyVideoUrl, fps }) => {
  const frame = useCurrentFrame();
  const localSec = frame / fps;
  const targetScale =
    segment.zoom_keyframes.length > 0 ? segment.zoom_keyframes[0].scale : 1.0;

  const zoom = interpolate(localSec, [0, 0.25], [1.0, targetScale], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  const startFrom = Math.max(0, Math.round(segment.source_start_sec * fps));
  const endAt = Math.max(startFrom + 1, Math.round(segment.source_end_sec * fps));
  const originX = `${Math.round(segment.crop_focal_point.x * 100)}%`;
  const originY = `${Math.round(segment.crop_focal_point.y * 100)}%`;

  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#0b1120" }}>
      <Video
        src={proxyVideoUrl}
        startFrom={startFrom}
        endAt={endAt}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          transform: `scale(${zoom})`,
          transformOrigin: `${originX} ${originY}`,
        }}
      />
      {segment.is_hook && (
        <div
          style={{
            position: "absolute",
            top: "6%",
            left: "6%",
            backgroundColor: "rgba(56, 189, 248, 0.9)",
            color: "#020617",
            padding: "6px 14px",
            borderRadius: 999,
            fontWeight: 800,
            fontSize: 20,
            letterSpacing: "0.04em",
          }}
        >
          3S VIRAL HOOK
        </div>
      )}
    </AbsoluteFill>
  );
};

export const CutClipComposition: React.FC<CutClipCompositionProps> = ({
  blueprint,
  proxyVideoUrl,
  showSafeZones,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const currentSec = frame / fps;

  const activeSegments = blueprint.timeline_segments.filter(
    (s) => !s.excluded_by_user
  );

  // Project active caption words onto the active timeline
  const activeWordMatches: Array<{
    text: string;
    emphasis: boolean;
    tlStart: number;
    tlEnd: number;
  }> = [];

  for (const seg of activeSegments) {
    for (const w of blueprint.captions.words) {
      if (w.deleted) continue;
      if (w.end_sec <= seg.source_start_sec || w.start_sec >= seg.source_end_sec) {
        continue;
      }
      const cStart = Math.max(w.start_sec, seg.source_start_sec);
      const cEnd = Math.min(w.end_sec, seg.source_end_sec);
      const tlStart =
        seg.timeline_start_sec + (cStart - seg.source_start_sec) / seg.speed;
      const tlEnd =
        seg.timeline_start_sec + (cEnd - seg.source_start_sec) / seg.speed;
      activeWordMatches.push({
        text: w.text,
        emphasis: w.emphasis,
        tlStart,
        tlEnd,
      });
    }
  }

  // Find current 3-word caption chunk
  let currentPhrase: typeof activeWordMatches = [];
  for (let i = 0; i < activeWordMatches.length; i += 3) {
    const chunk = activeWordMatches.slice(i, i + 3);
    if (
      chunk.length > 0 &&
      currentSec >= chunk[0].tlStart &&
      currentSec <= chunk[chunk.length - 1].tlEnd + 0.12
    ) {
      currentPhrase = chunk;
      break;
    }
  }

  const templateId = blueprint.captions.template_id;
  const isHighContrastBox = templateId === "high_contrast_fb";

  return (
    <AbsoluteFill style={{ backgroundColor: "#020617", fontFamily: "system-ui, sans-serif" }}>
      {activeSegments.map((seg) => {
        const fromFrame = Math.round(seg.timeline_start_sec * fps);
        const durFrames = Math.max(
          1,
          Math.round((seg.timeline_end_sec - seg.timeline_start_sec) * fps)
        );
        return (
          <Sequence key={seg.segment_id} from={fromFrame} durationInFrames={durFrames}>
            <SegmentView segment={seg} proxyVideoUrl={proxyVideoUrl} fps={fps} />
          </Sequence>
        );
      })}

      {/* Kinetic Captions */}
      {currentPhrase.length > 0 && (
        <div
          style={{
            position: "absolute",
            left: "8%",
            right: `${Math.max(8, blueprint.canvas.safe_zone.right_pct)}%`,
            bottom: `${Math.max(10, blueprint.canvas.safe_zone.bottom_pct + 2)}%`,
            display: "flex",
            justifyContent: "center",
            flexWrap: "wrap",
            gap: 10,
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              backgroundColor: isHighContrastBox
                ? "rgba(15, 23, 42, 0.92)"
                : "transparent",
              padding: isHighContrastBox ? "10px 18px" : "4px 8px",
              borderRadius: 12,
              textAlign: "center",
              textShadow: isHighContrastBox
                ? "none"
                : "0 3px 10px rgba(0, 0, 0, 0.95)",
            }}
          >
            {currentPhrase.map((item, idx) => (
              <span
                key={`${item.text}-${idx}`}
                style={{
                  color: item.emphasis ? "#fde047" : "#ffffff",
                  fontWeight: 900,
                  fontSize: templateId === "aesthetic_minimal" ? 34 : 44,
                  textTransform: item.emphasis ? "uppercase" : "none",
                  marginInline: 5,
                }}
              >
                {item.text}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Instagram / YouTube UI Safe-Zone Guide */}
      {showSafeZones && (
        <AbsoluteFill style={{ pointerEvents: "none" }}>
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              height: `${blueprint.canvas.safe_zone.top_pct}%`,
              backgroundColor: "rgba(244, 63, 94, 0.22)",
              borderBottom: "2px dashed rgba(244, 63, 94, 0.85)",
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: 0,
              left: 0,
              right: 0,
              height: `${blueprint.canvas.safe_zone.bottom_pct}%`,
              backgroundColor: "rgba(244, 63, 94, 0.22)",
              borderTop: "2px dashed rgba(244, 63, 94, 0.85)",
            }}
          />
          <div
            style={{
              position: "absolute",
              top: `${blueprint.canvas.safe_zone.top_pct}%`,
              bottom: `${blueprint.canvas.safe_zone.bottom_pct}%`,
              right: 0,
              width: `${blueprint.canvas.safe_zone.right_pct}%`,
              backgroundColor: "rgba(244, 63, 94, 0.16)",
              borderLeft: "2px dashed rgba(244, 63, 94, 0.85)",
            }}
          />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
