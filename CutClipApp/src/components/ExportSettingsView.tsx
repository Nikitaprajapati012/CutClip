import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  getPlanDefinition,
  getRequiredPlanBadge,
  hasPlanAccess,
  type PlanFeatureKey,
  type PlanTierId,
} from '../data/plans';
import {
  ASPECT_OPTIONS,
  BITRATE_OPTIONS,
  CODEC_OPTIONS,
  FPS_OPTIONS,
  RESOLUTION_OPTIONS,
  TARGET_PLATFORM_OPTIONS,
} from '../data/presets';
import { CARD_ELEVATION, RADII, SPACING, type ThemePalette } from '../theme/tokens';
import type {
  AspectRatioOption,
  BitrateTier,
  ExportFps,
  RenderJob,
  ResolutionTier,
  TargetPlatform,
  VideoCodec,
} from '../types/cutclip';
import { GradientButton } from './GradientButton';
import { StudioIcon } from './StudioIcon';

interface Props {
  theme: ThemePalette;
  apiBase: string;
  hasProject: boolean;
  planId?: PlanTierId;
  onRequestUpgrade?: (featureKey?: PlanFeatureKey, label?: string) => void;
  resolution: ResolutionTier;
  onChangeResolution: (r: ResolutionTier) => void;
  fps: ExportFps;
  onChangeFps: (f: ExportFps) => void;
  aspectRatio: AspectRatioOption;
  onChangeAspectRatio: (a: AspectRatioOption) => void;
  codec: VideoCodec;
  onChangeCodec: (c: VideoCodec) => void;
  bitrateTier: BitrateTier;
  onChangeBitrateTier: (b: BitrateTier) => void;
  selectedPlatforms: TargetPlatform[];
  onTogglePlatform: (p: TargetPlatform) => void;
  autoSaveGallery: boolean;
  onToggleAutoSaveGallery: () => void;
  savingJobId: string | null;
  savedPaths: Record<string, string>;
  rendering: boolean;
  jobs: RenderJob[];
  onRender: () => void;
  onRefreshJobs: () => void;
  onSaveJobToGallery: (job: RenderJob) => void;
}

export const ExportSettingsView = React.memo(function ExportSettingsView({
  theme,
  apiBase,
  hasProject,
  planId = 'pro_studio',
  onRequestUpgrade,
  resolution,
  onChangeResolution,
  fps,
  onChangeFps,
  aspectRatio,
  onChangeAspectRatio,
  codec,
  onChangeCodec,
  bitrateTier,
  onChangeBitrateTier,
  selectedPlatforms,
  onTogglePlatform,
  autoSaveGallery,
  onToggleAutoSaveGallery,
  savingJobId,
  savedPaths,
  rendering,
  jobs,
  onRender,
  onRefreshJobs,
  onSaveJobToGallery,
}: Props): React.JSX.Element {
  const styles = useMemo(() => createStyles(theme), [theme]);

  const activePlan = getPlanDefinition(planId);
  const estMbps =
    (resolution === '4k' ? 42 : resolution === '2k' ? 24 : resolution === '1080p' ? 14 : 7) *
    (fps === 60 ? 1.35 : fps === 24 ? 0.85 : 1.0) *
    (bitrateTier === 'master' ? 1.25 : bitrateTier === 'standard' ? 0.7 : 1.0) *
    (codec === 'h265' ? 0.72 : 1.0);
  const estMbFor15s = Math.max(4, Math.round((estMbps * 15) / 8));

  return (
    <View style={styles.container}>
      {/* Plan Entitlement Ceiling Banner */}
      <Pressable
        testID="export-plan-banner"
        onPress={() => onRequestUpgrade?.(undefined, 'Export Quality & Codecs')}
        style={[styles.planCeilingBanner, { borderColor: activePlan.accentHex }]}
      >
        <View style={styles.planCeilingLeft}>
          <Text style={[styles.planCeilingBadge, { color: activePlan.accentHex }]}>
            {activePlan.shortBadge}
          </Text>
          <Text style={styles.planCeilingText}>
            Max {activePlan.maxResolution.toUpperCase()} · {activePlan.maxFps} FPS
            {activePlan.allowHevc ? ' · HEVC Master' : ' · Tap to unlock 2K/4K'}
          </Text>
        </View>
        {planId !== 'pro_studio' && (
          <Text style={[styles.planUpgradeCta, { color: activePlan.accentHex }]}>Upgrade →</Text>
        )}
      </Pressable>

      {/* Live Export Spec Summary Banner */}
      <View style={styles.specSummaryBar}>
        <View style={styles.specMetric}>
          <Text style={styles.specMetricVal}>{resolution.toUpperCase()}</Text>
          <Text style={styles.specMetricKey}>Resolution</Text>
        </View>
        <View style={styles.specDivider} />
        <View style={styles.specMetric}>
          <Text style={styles.specMetricVal}>{fps} FPS</Text>
          <Text style={styles.specMetricKey}>{codec.toUpperCase()}</Text>
        </View>
        <View style={styles.specDivider} />
        <View style={styles.specMetric}>
          <Text style={styles.specMetricVal}>~{Math.round(estMbps)} Mbps</Text>
          <Text style={styles.specMetricKey}>Est. ~{estMbFor15s} MB/15s</Text>
        </View>
      </View>

      {/* 1-Tap Quick Platform Export Presets */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.quickPresetsRow}>
        {(
          [
            { id: 'reels', label: 'IG Reels 1080p60', res: '1080p', fps: 60, ratio: '9:16', codec: 'h264', tier: 'high' },
            { id: 'shorts4k', label: 'YT Shorts 4K60', res: '4k', fps: 60, ratio: '9:16', codec: 'h265', tier: 'master' },
            { id: 'ytlong', label: 'YouTube 16:9 4K', res: '4k', fps: 30, ratio: '16:9', codec: 'h264', tier: 'high' },
            { id: 'fbfeed', label: 'FB Feed 4:5 HD', res: '1080p', fps: 30, ratio: '4:5', codec: 'h264', tier: 'standard' },
          ] as Array<{
            id: string;
            label: string;
            res: ResolutionTier;
            fps: ExportFps;
            ratio: AspectRatioOption;
            codec: VideoCodec;
            tier: BitrateTier;
          }>
        ).map(preset => {
          const presetLocked =
            (preset.res === '4k' && !hasPlanAccess(planId, 'export_4k')) ||
            (preset.res === '2k' && !hasPlanAccess(planId, 'export_2k')) ||
            (preset.fps === 60 && !hasPlanAccess(planId, 'export_60fps'));
          const reqKey: PlanFeatureKey =
            preset.res === '4k' ? 'export_4k' : preset.fps === 60 ? 'export_60fps' : 'export_2k';
          return (
            <Pressable
              key={preset.id}
              testID={`export-preset-${preset.id}`}
              onPress={() => {
                if (presetLocked && onRequestUpgrade) {
                  onRequestUpgrade(reqKey, preset.label);
                  return;
                }
                onChangeResolution(preset.res);
                onChangeFps(preset.fps);
                onChangeAspectRatio(preset.ratio);
                onChangeCodec(preset.codec);
                onChangeBitrateTier(preset.tier);
              }}
              style={[styles.quickPresetChip, presetLocked && styles.lockedCard]}
            >
              <Text style={styles.quickPresetText}>
                {preset.label}{presetLocked ? ' 🔒' : ''}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {/* Video Export Parameters */}
      <View style={styles.card}>
        <View style={styles.rowBetween}>
          <Text style={styles.cardTitle}>Video Export Settings</Text>
          <Text style={styles.estBadge}>{aspectRatio}</Text>
        </View>

        <Text style={styles.label}>Resolution</Text>
        <View style={styles.optionRow}>
          {RESOLUTION_OPTIONS.map(opt => {
            const active = resolution === opt.id;
            const reqKey: PlanFeatureKey | null =
              opt.id === '4k' ? 'export_4k' : opt.id === '2k' ? 'export_2k' : null;
            const locked = Boolean(reqKey && !hasPlanAccess(planId, reqKey));
            return (
              <Pressable
                key={opt.id}
                testID={`export-res-${opt.id}`}
                onPress={() => {
                  if (locked && reqKey && onRequestUpgrade) {
                    onRequestUpgrade(reqKey);
                    return;
                  }
                  onChangeResolution(opt.id);
                }}
                style={[styles.optionCard, active && styles.optionCardActive, locked && styles.lockedCard]}
              >
                <Text style={[styles.optTitle, active && styles.optTitleActive]}>
                  {opt.label}{locked ? ' 🔒' : ''}
                </Text>
                <Text style={styles.optSub}>{locked && reqKey ? getRequiredPlanBadge(reqKey) : opt.sub}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Frame Rate (FPS)</Text>
        <View style={styles.optionRow}>
          {FPS_OPTIONS.map(opt => {
            const active = fps === opt.id;
            const locked = opt.id === 60 && !hasPlanAccess(planId, 'export_60fps');
            return (
              <Pressable
                key={opt.id}
                testID={`export-fps-${opt.id}`}
                onPress={() => {
                  if (locked && onRequestUpgrade) {
                    onRequestUpgrade('export_60fps');
                    return;
                  }
                  onChangeFps(opt.id);
                }}
                style={[styles.optionCard, active && styles.optionCardActive, locked && styles.lockedCard]}
              >
                <Text style={[styles.optTitle, active && styles.optTitleActive]}>
                  {opt.label}{locked ? ' 🔒' : ''}
                </Text>
                <Text style={styles.optSub}>{locked ? 'CREATOR' : opt.sub}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Aspect Ratio</Text>
        <View style={styles.optionRow}>
          {ASPECT_OPTIONS.map(opt => {
            const active = aspectRatio === opt.id;
            return (
              <Pressable
                key={opt.id}
                onPress={() => onChangeAspectRatio(opt.id)}
                style={[styles.optionCard, active && styles.optionCardActive]}
              >
                <Text style={[styles.optTitle, active && styles.optTitleActive]}>
                  {opt.label}
                </Text>
                <Text style={styles.optSub}>{opt.sub}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Quality &amp; Bitrate</Text>
        <View style={styles.optionRow}>
          {BITRATE_OPTIONS.map(opt => {
            const active = bitrateTier === opt.id;
            const locked = opt.id === 'master' && !hasPlanAccess(planId, 'export_master_bitrate');
            return (
              <Pressable
                key={opt.id}
                testID={`export-bitrate-${opt.id}`}
                onPress={() => {
                  if (locked && onRequestUpgrade) {
                    onRequestUpgrade('export_master_bitrate');
                    return;
                  }
                  onChangeBitrateTier(opt.id);
                }}
                style={[styles.optionCard, active && styles.optionCardActive, locked && styles.lockedCard]}
              >
                <Text style={[styles.optTitle, active && styles.optTitleActive]}>
                  {opt.label}{locked ? ' 🔒' : ''}
                </Text>
                <Text style={styles.optSub}>{locked ? 'PRO' : opt.sub}</Text>
              </Pressable>
            );
          })}
        </View>

        <Text style={styles.label}>Codec</Text>
        <View style={styles.optionRow}>
          {CODEC_OPTIONS.map(opt => {
            const active = codec === opt.id;
            const locked = opt.id === 'h265' && !hasPlanAccess(planId, 'export_hevc');
            return (
              <Pressable
                key={opt.id}
                testID={`export-codec-${opt.id}`}
                onPress={() => {
                  if (locked && onRequestUpgrade) {
                    onRequestUpgrade('export_hevc');
                    return;
                  }
                  onChangeCodec(opt.id);
                }}
                style={[styles.optionCard, active && styles.optionCardActive, locked && styles.lockedCard]}
              >
                <Text style={[styles.optTitle, active && styles.optTitleActive]}>
                  {opt.label}{locked ? ' 🔒 PRO' : ''}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Platforms & Export CTA */}
      <View style={styles.card}>
        <Text style={styles.cardTitle}>Target Platforms</Text>
        <View style={styles.chipWrap}>
          {TARGET_PLATFORM_OPTIONS.map(opt => {
            const selected = selectedPlatforms.includes(opt.id);
            return (
              <Pressable
                key={opt.id}
                onPress={() => onTogglePlatform(opt.id)}
                style={[styles.platformChip, selected && styles.platformChipActive]}
              >
                <Text style={styles.platformEmoji}>{opt.emoji}</Text>
                <Text
                  style={[
                    styles.platformLabel,
                    selected && styles.platformLabelActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          testID="export-autosave-toggle"
          onPress={onToggleAutoSaveGallery}
          style={styles.rowBetween}
        >
          <View style={styles.storageInfo}>
            <Text style={styles.storageTitle}>Auto-Save to CutFit Gallery</Text>
            <Text style={styles.storageSub}>Save finished renders straight to your device album</Text>
          </View>
          <View style={[styles.autoSavePill, autoSaveGallery && styles.autoSavePillOn]}>
            <Text style={[styles.autoSaveText, !autoSaveGallery && styles.autoSaveTextOff]}>
              {autoSaveGallery ? 'ON' : 'OFF'}
            </Text>
          </View>
        </Pressable>

        <GradientButton
          testID="render-exports-btn"
          theme={theme}
          variant="export"
          disabled={!hasProject}
          loading={rendering}
          onPress={onRender}
          label={
            rendering
              ? 'Rendering Master...'
              : `Export ${resolution.toUpperCase()} · ${fps}fps`
          }
        />
      </View>

      {/* Export Queue & Saved Gallery Items */}
      {jobs.length > 0 && (
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Saved &amp; Active Exports</Text>
            <Pressable
              accessibilityLabel="Refresh jobs"
              onPress={onRefreshJobs}
              style={styles.iconActionBtn}
            >
              <StudioIcon name="refresh" size={14} color={theme.primary} />
            </Pressable>
          </View>
          {jobs.map(job => {
            const savedPath = savedPaths[job.job_id];
            const isSaving = savingJobId === job.job_id;
            return (
              <View key={job.job_id} style={styles.jobItem}>
                <View style={styles.jobInfo}>
                  <Text style={styles.jobTitle}>
                    {job.platform.replace('_', ' ').toUpperCase()}
                  </Text>
                  <Text style={styles.jobMeta}>
                    {job.resolution} · {job.fps}fps · {job.codec.toUpperCase()} ·{' '}
                    {job.file_size_bytes ? `${(job.file_size_bytes / (1024 * 1024)).toFixed(1)} MB · ` : ''}
                    {job.status.toUpperCase()}
                  </Text>
                  {(job.status === 'queued' || job.status === 'rendering') && (
                    <View style={styles.jobProgressTrack}>
                      <View
                        style={[
                          styles.jobProgressFill,
                          { width: `${Math.max(8, Math.min(100, job.progress_pct || 10))}%` },
                        ]}
                      />
                    </View>
                  )}
                  {savedPath ? (
                    <Text style={styles.savedPathText}>✓ Gallery: {savedPath}</Text>
                  ) : null}
                </View>

                {job.status === 'completed' && job.download_url ? (
                  <View style={styles.jobActions}>
                    <Pressable
                      testID={`save-gallery-${job.platform}`}
                      accessibilityLabel={savedPath ? 'Saved to CutFit' : 'Save to CutFit'}
                      disabled={isSaving}
                      onPress={() => onSaveJobToGallery(job)}
                      style={styles.saveBtn}
                    >
                      {isSaving ? (
                        <ActivityIndicator size="small" color={theme.onPrimary} />
                      ) : (
                        <View style={styles.inlineIconRow}>
                          <StudioIcon
                            name={savedPath ? 'check' : 'save'}
                            size={14}
                            color={theme.onPrimary}
                          />
                          <Text style={styles.saveBtnText}>
                            {savedPath ? 'Saved' : 'Save'}
                          </Text>
                        </View>
                      )}
                    </Pressable>

                    <Pressable
                      accessibilityLabel="Share video"
                      onPress={() =>
                        Share.share({
                          message: `${apiBase}${job.download_url}`,
                        })
                      }
                      style={styles.shareLinkBtn}
                    >
                      <StudioIcon name="share" size={15} color={theme.textPrimary} />
                    </Pressable>
                  </View>
                ) : (
                  <Text style={styles.jobStatus}>{job.status.toUpperCase()}</Text>
                )}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
});

const createStyles = (t: ThemePalette) =>
  StyleSheet.create({
    container: { gap: SPACING.md },
    planCeilingBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      backgroundColor: t.surface,
      borderRadius: RADII.md,
      borderWidth: 1,
      paddingHorizontal: 12,
      paddingVertical: 8,
    },
    planCeilingLeft: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
    planCeilingBadge: { fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
    planCeilingText: { color: t.textSecondary, fontSize: 11.5, fontWeight: '700', flex: 1 },
    planUpgradeCta: { fontSize: 11, fontWeight: '900' },
    lockedCard: { opacity: 0.65 },
    specSummaryBar: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.surface,
      borderRadius: RADII.lg,
      paddingVertical: 12,
      paddingHorizontal: SPACING.md,
      borderWidth: 1,
      borderColor: t.border,
      ...CARD_ELEVATION,
    },
    specMetric: { flex: 1, alignItems: 'center', gap: 2 },
    specMetricVal: { color: t.primary, fontSize: 13, fontWeight: '900' },
    specMetricKey: { color: t.textMuted, fontSize: 10, fontWeight: '700' },
    specDivider: { width: 1, height: 26, backgroundColor: t.border },
    storageCard: {
      backgroundColor: t.surface,
      borderRadius: RADII.lg,
      padding: SPACING.md,
      borderWidth: 1,
      borderColor: t.primary,
      gap: 6,
      ...CARD_ELEVATION,
    },
    storageInfo: { flex: 1, marginRight: 8 },
    storageTitle: { color: t.textPrimary, fontSize: 14, fontWeight: '800' },
    storagePath: { color: t.primary, fontSize: 12, fontWeight: '700', marginTop: 2 },
    storageSub: { color: t.textMuted, fontSize: 11, lineHeight: 16 },
    autoSavePill: {
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: RADII.pill,
    },
    autoSavePillOn: { backgroundColor: t.successBg, borderColor: t.successText },
    autoSaveText: { color: t.successText, fontSize: 11, fontWeight: '800' },
    autoSaveTextOff: { color: t.textMuted },
    quickPresetsRow: { gap: 8 },
    quickPresetChip: {
      backgroundColor: t.surface,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 11,
      paddingVertical: 7,
      borderRadius: RADII.pill,
    },
    quickPresetText: { color: t.primary, fontSize: 11, fontWeight: '800' },
    jobProgressTrack: {
      marginTop: 5,
      height: 4,
      borderRadius: 2,
      backgroundColor: t.surface,
      overflow: 'hidden',
    },
    jobProgressFill: {
      height: '100%',
      backgroundColor: t.primary,
      borderRadius: 2,
    },
    card: {
      backgroundColor: t.surface,
      borderRadius: RADII.lg,
      padding: SPACING.lg,
      borderWidth: 1,
      borderColor: t.border,
      gap: SPACING.md,
      ...CARD_ELEVATION,
    },
    rowBetween: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    cardTitle: { color: t.textPrimary, fontSize: 16, fontWeight: '800' },
    estBadge: {
      color: t.primary,
      backgroundColor: t.primarySoft,
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: RADII.pill,
      fontSize: 11,
      fontWeight: '800',
      overflow: 'hidden',
    },
    label: { color: t.textSecondary, fontSize: 12, fontWeight: '700' },
    optionRow: { flexDirection: 'row', gap: 8 },
    optionCard: {
      flex: 1,
      minHeight: 46,
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      paddingVertical: 8,
      paddingHorizontal: 6,
      borderWidth: 1.5,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    optionCardActive: {
      backgroundColor: t.primarySoft,
      borderColor: t.primary,
    },
    optTitle: { color: t.textPrimary, fontSize: 12, fontWeight: '800', textAlign: 'center' },
    optTitleActive: { color: t.primary },
    optSub: { color: t.textMuted, fontSize: 10, marginTop: 1 },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    platformChip: {
      minHeight: 40,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 12,
      borderRadius: RADII.md,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    platformChipActive: { backgroundColor: t.accentSoft, borderColor: t.accent },
    platformEmoji: { fontSize: 14 },
    platformLabel: { color: t.textSecondary, fontSize: 12, fontWeight: '700' },
    platformLabelActive: { color: t.textPrimary },
    inlineIconRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    iconActionBtn: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    refreshText: { color: t.primary, fontSize: 12, fontWeight: '700' },
    jobItem: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: t.surfaceSubtle,
      padding: SPACING.md,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      gap: 8,
    },
    jobInfo: { flex: 1 },
    jobTitle: { color: t.textPrimary, fontSize: 13, fontWeight: '800' },
    jobMeta: { color: t.textMuted, fontSize: 11, marginTop: 2 },
    savedPathText: { color: t.successText, fontSize: 11, fontWeight: '700', marginTop: 3 },
    jobActions: { flexDirection: 'row', gap: 6 },
    saveBtn: {
      backgroundColor: t.primary,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: RADII.sm,
      minWidth: 64,
      alignItems: 'center',
    },
    saveBtnText: { color: t.onPrimary, fontSize: 11, fontWeight: '800' },
    jobStatus: { color: t.successText, fontSize: 11, fontWeight: '900' },
    shareLinkBtn: {
      backgroundColor: t.surfaceElevated,
      borderWidth: 1,
      borderColor: t.border,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: RADII.sm,
    },
    shareLinkText: { color: t.textPrimary, fontSize: 11, fontWeight: '700' },
  });
