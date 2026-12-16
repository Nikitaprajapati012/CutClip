import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  FEATURE_MIN_PLAN,
  PLAN_CATALOG,
  type PlanFeatureKey,
  type PlanTierId,
} from '../data/plans';
import { CARD_ELEVATION, RADII, SPACING, type ThemePalette } from '../theme/tokens';
import { StudioIcon } from './StudioIcon';

interface Props {
  visible: boolean;
  theme: ThemePalette;
  currentPlan: PlanTierId;
  lockedFeatureKey?: PlanFeatureKey | null;
  lockedFeatureLabel?: string;
  onSelectPlan: (planId: PlanTierId) => void;
  onClose: () => void;
}

export function PlanUpgradeModal({
  visible,
  theme,
  currentPlan,
  lockedFeatureKey,
  lockedFeatureLabel,
  onSelectPlan,
  onClose,
}: Props): React.JSX.Element | null {
  const styles = useMemo(() => createStyles(theme), [theme]);
  if (!visible) return null;

  const featureMeta = lockedFeatureKey ? FEATURE_MIN_PLAN[lockedFeatureKey] : undefined;
  const recommendedPlanId: PlanTierId = featureMeta?.minPlan ?? 'pro_studio';
  const featureTitle = lockedFeatureLabel || featureMeta?.title || '';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View testID="plan-upgrade-modal" style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.headerRow}>
            <View style={styles.headerTextWrap}>
              <Text style={styles.eyebrow}>CUTFIT STUDIO PLANS</Text>
              <Text style={styles.title}>
                {featureTitle ? `Unlock ${featureTitle}` : 'Choose Your CutFit Plan'}
              </Text>
            </View>
            <Pressable
              testID="plan-modal-close-btn"
              accessibilityRole="button"
              accessibilityLabel="Close plans modal"
              onPress={onClose}
              style={styles.closeBtn}
            >
              <StudioIcon name="close" size={16} color={theme.textPrimary} />
            </Pressable>
          </View>

          {featureTitle ? (
            <View testID="plan-locked-banner" style={styles.lockedBanner}>
              <StudioIcon name="sparkles" size={14} color="#f59e0b" />
              <Text style={styles.lockedBannerText}>
                Included in{' '}
                <Text style={styles.lockedPlanHighlight}>
                  {recommendedPlanId === 'pro_studio' ? 'Studio Pro' : 'Creator Plus'}
                </Text>
                {' '}— tap below to activate immediately.
              </Text>
            </View>
          ) : (
            <Text style={styles.subtitle}>
              Switch plans anytime to unlock higher export resolution, effects, AI story reels, and pro audio mastering.
            </Text>
          )}

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.cardsList}>
            {/* Clean Feature Matrix Differentiating Plans (InShot-Style) */}
            <View testID="plan-feature-matrix" style={styles.matrixCard}>
              <Text style={styles.matrixTitle}>Feature Comparison by Plan</Text>
              <View style={styles.matrixHeaderRow}>
                <Text style={[styles.matrixColLabel, styles.flexFeature]}>Feature</Text>
                <Text style={styles.matrixColTier}>FREE</Text>
                <Text style={[styles.matrixColTier, { color: '#38bdf8' }]}>CREATOR</Text>
                <Text style={[styles.matrixColTier, { color: '#f59e0b' }]}>PRO</Text>
              </View>
              {[
                { label: 'Animations', f: 'Fade/Slide', c: '32 Motion', p: 'All + 3D' },
                { label: 'Filters & FX', f: '12 LUTs', c: '36 + 18 FX', p: 'All + AI' },
                { label: 'Noise Cancel', f: 'Mute/Vol', c: 'AI Denoise', p: '+5-Band EQ' },
                { label: 'Templates', f: 'Starter', c: 'Seasonal', p: 'All Pro' },
                { label: 'Export', f: '1080p 30', c: '2K 60fps', p: '4K60 HEVC' },
              ].map(row => (
                <View key={row.label} style={styles.matrixRow}>
                  <Text style={[styles.matrixCellLabel, styles.flexFeature]}>{row.label}</Text>
                  <Text style={styles.matrixCellVal}>{row.f}</Text>
                  <Text style={styles.matrixCellVal}>{row.c}</Text>
                  <Text style={[styles.matrixCellVal, { color: '#f59e0b', fontWeight: '800' }]}>{row.p}</Text>
                </View>
              ))}
            </View>

            {PLAN_CATALOG.map(plan => {
              const isCurrent = currentPlan === plan.id;
              const isRecommended = Boolean(lockedFeatureKey) && recommendedPlanId === plan.id;
              return (
                <View
                  key={plan.id}
                  testID={`plan-card-${plan.id}`}
                  style={[
                    styles.planCard,
                    { borderColor: isCurrent || isRecommended ? plan.accentHex : theme.border },
                    isCurrent && { backgroundColor: `${plan.accentHex}16` },
                  ]}
                >
                  <View style={styles.planTopRow}>
                    <View style={styles.planTitleRow}>
                      <View style={[styles.planBadge, { backgroundColor: `${plan.accentHex}24`, borderColor: plan.accentHex }]}>
                        <Text style={[styles.planBadgeText, { color: plan.accentHex }]}>
                          {plan.shortBadge}
                        </Text>
                      </View>
                      <Text style={styles.planName}>{plan.name}</Text>
                      {isRecommended && !isCurrent && (
                        <View style={styles.recPill}>
                          <Text style={styles.recPillText}>RECOMMENDED</Text>
                        </View>
                      )}
                    </View>
                    <Text style={[styles.planPrice, { color: plan.accentHex }]}>{plan.priceLabel}</Text>
                  </View>

                  <Text style={styles.planTagline}>{plan.tagline}</Text>

                  <View style={styles.highlightsWrap}>
                    {plan.highlights.map(item => (
                      <View key={item} style={styles.highlightRow}>
                        <StudioIcon name="check" size={12} color={plan.accentHex} />
                        <Text style={styles.highlightText}>{item}</Text>
                      </View>
                    ))}
                  </View>

                  <Pressable
                    testID={`activate-plan-${plan.id}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Select ${plan.name}`}
                    onPress={() => {
                      onSelectPlan(plan.id);
                      onClose();
                    }}
                    style={[
                      styles.ctaBtn,
                      {
                        backgroundColor: isCurrent ? theme.surfaceSubtle : plan.accentHex,
                        borderColor: plan.accentHex,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.ctaText,
                        { color: isCurrent ? plan.accentHex : '#07090D' },
                      ]}
                    >
                      {isCurrent ? '✓ Active Plan' : `Activate ${plan.name}`}
                    </Text>
                  </Pressable>
                </View>
              );
            })}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function createStyles(t: ThemePalette) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: 'rgba(2, 6, 23, 0.78)',
      justifyContent: 'center',
      padding: SPACING.md,
    },
    sheet: {
      maxHeight: '88%',
      backgroundColor: t.surface,
      borderRadius: RADII.lg,
      borderWidth: 1,
      borderColor: t.border,
      padding: SPACING.md,
      gap: 10,
      ...CARD_ELEVATION,
    },
    headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    headerTextWrap: { flex: 1, gap: 2 },
    eyebrow: { color: t.primary, fontSize: 10, fontWeight: '900', letterSpacing: 1.2 },
    title: { color: t.textPrimary, fontSize: 18, fontWeight: '900' },
    closeBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
      alignItems: 'center',
      justifyContent: 'center',
    },
    lockedBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: 'rgba(245, 158, 11, 0.14)',
      borderWidth: 1,
      borderColor: 'rgba(245, 158, 11, 0.45)',
      borderRadius: RADII.md,
      paddingHorizontal: 10,
      paddingVertical: 8,
    },
    lockedBannerText: { flex: 1, color: t.textPrimary, fontSize: 12, lineHeight: 17 },
    lockedPlanHighlight: { color: '#f59e0b', fontWeight: '900' },
    subtitle: { color: t.textSecondary, fontSize: 12, lineHeight: 17 },
    cardsList: { gap: 10, paddingBottom: 4 },
    matrixCard: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1,
      borderColor: t.border,
      padding: 10,
      gap: 6,
    },
    matrixTitle: { color: t.textPrimary, fontSize: 12, fontWeight: '900' },
    matrixHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      borderBottomWidth: 1,
      borderBottomColor: t.border,
      paddingBottom: 4,
    },
    matrixRow: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 2,
    },
    flexFeature: { flex: 1.3 },
    matrixColLabel: { color: t.textMuted, fontSize: 9.5, fontWeight: '900' },
    matrixColTier: { flex: 1, color: t.textMuted, fontSize: 9.5, fontWeight: '900', textAlign: 'center' },
    matrixCellLabel: { color: t.textPrimary, fontSize: 10.5, fontWeight: '700' },
    matrixCellVal: { flex: 1, color: t.textSecondary, fontSize: 10, fontWeight: '600', textAlign: 'center' },
    planCard: {
      backgroundColor: t.surfaceSubtle,
      borderRadius: RADII.md,
      borderWidth: 1.5,
      padding: 12,
      gap: 8,
    },
    planTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    planTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7, flex: 1, flexWrap: 'wrap' },
    planBadge: {
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: RADII.pill,
      borderWidth: 1,
    },
    planBadgeText: { fontSize: 9.5, fontWeight: '900', letterSpacing: 0.6 },
    planName: { color: t.textPrimary, fontSize: 14, fontWeight: '900' },
    recPill: {
      backgroundColor: 'rgba(245, 158, 11, 0.22)',
      paddingHorizontal: 6,
      paddingVertical: 2,
      borderRadius: RADII.pill,
    },
    recPillText: { color: '#f59e0b', fontSize: 8.5, fontWeight: '900' },
    planPrice: { fontSize: 13, fontWeight: '900' },
    planTagline: { color: t.textSecondary, fontSize: 11.5, fontWeight: '600' },
    highlightsWrap: { gap: 4 },
    highlightRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    highlightText: { color: t.textPrimary, fontSize: 11.5, flex: 1 },
    ctaBtn: {
      marginTop: 4,
      paddingVertical: 10,
      borderRadius: RADII.md,
      borderWidth: 1,
      alignItems: 'center',
      justifyContent: 'center',
    },
    ctaText: { fontSize: 12.5, fontWeight: '900' },
  });
}
