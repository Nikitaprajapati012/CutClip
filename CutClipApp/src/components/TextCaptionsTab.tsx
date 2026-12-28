import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  CAPTION_STYLES,
  CAPTION_STYLE_CATEGORIES,
  OVERLAY_COLOR_SWATCHES,
  type CaptionStyleCategory,
} from '../data/presets';
import type { ThemePalette } from '../theme/tokens';
import type { CompositionBlueprint } from '../types/cutclip';
import { StudioIcon } from './StudioIcon';
import { CaptionPositionPhone, CaptionStyleVisualCard } from './StudioMotionVisuals';
import { StudioProgressSlider, type StudioSliderStyles } from './StudioProgressSlider';

type CaptionsSubSection = 'templates' | 'style' | 'words';

interface TextCaptionsTabProps {
  theme: ThemePalette;
  sliderStyles: StudioSliderStyles;
  captions: CompositionBlueprint['captions'];
  captionHighlightHex: string;
  onChangeHighlightHex: (hex: string) => void;
  onPatchCaptions: (patch: Partial<CompositionBlueprint['captions']>) => void;
  onToggleWord: (wordId: string) => void;
  onRestoreAllWords: () => void;
  renderColorBoard?: (opts: {
    testID: string;
    selectedHex?: string;
    onPickColor: (hex: string) => void;
    onClose: () => void;
  }) => React.JSX.Element;
}

const HIGHLIGHT_SWATCHES = ['#fde047', '#38bdf8', '#f472b6', '#34d399', '#fb923c', '#a78bfa', '#ffffff'];

export function TextCaptionsTab({
  theme,
  sliderStyles,
  captions,
  captionHighlightHex,
  onChangeHighlightHex,
  onPatchCaptions,
  onToggleWord,
  onRestoreAllWords,
  renderColorBoard,
}: TextCaptionsTabProps): React.JSX.Element {
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [section, setSection] = useState<CaptionsSubSection>('templates');
  const [templateCat, setTemplateCat] = useState<CaptionStyleCategory>('All');
  const [showHighlightPicker, setShowHighlightPicker] = useState(false);

  const enabled = captions.enabled ?? true;
  const activeHighlight = captions.highlight_color ?? captionHighlightHex;
  const activeTextColor = captions.text_color ?? '#ffffff';
  const fontSize = captions.font_size ?? 14;
  const uppercase = captions.uppercase ?? false;
  const wordsPerLine = captions.words_per_line ?? 6;
  const boxStyle = captions.box_style ?? 'none';
  const strokeStyle = captions.stroke_style ?? 'none';
  const deletedCount = captions.words.filter(w => w.deleted).length;

  const filteredTemplates = useMemo(() => {
    if (templateCat === 'All') return CAPTION_STYLES;
    return CAPTION_STYLES.filter(c => c.category === templateCat);
  }, [templateCat]);

  return (
    <View style={styles.container}>
      {/* Top Bar: Visibility Toggle + Section Tabs */}
      <View style={styles.topRow}>
        <Pressable
          testID="captions-visibility-btn"
          onPress={() => onPatchCaptions({ enabled: !enabled })}
          style={[styles.visBtn, enabled && styles.visBtnActive]}
        >
          <StudioIcon name={enabled ? 'eye' : 'eyeOff'} size={13} color={enabled ? '#ffffff' : theme.primary} />
          <Text style={[styles.visBtnText, enabled && styles.visBtnTextActive]}>
            {enabled ? 'Captions ON' : 'Captions OFF'}
          </Text>
        </Pressable>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.sectionTabsRow}>
          {(
            [
              { id: 'templates', label: 'Templates' },
              { id: 'style', label: 'Style' },
              { id: 'words', label: `Words (${captions.words.length})` },
            ] as Array<{ id: CaptionsSubSection; label: string }>
          ).map(tab => {
            const active = section === tab.id;
            return (
              <Pressable
                key={tab.id}
                testID={`captions-sec-${tab.id}`}
                onPress={() => setSection(tab.id)}
                style={[styles.secTabBtn, active && styles.secTabBtnActive]}
              >
                <Text style={[styles.secTabText, active && styles.secTabTextActive]}>{tab.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* 1. TEMPLATES */}
      {section === 'templates' && (
        <View style={styles.body}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {CAPTION_STYLE_CATEGORIES.map(cat => {
              const active = templateCat === cat;
              return (
                <Pressable
                  key={cat}
                  testID={`captions-cat-${cat.toLowerCase()}`}
                  onPress={() => setTemplateCat(cat)}
                  style={[styles.filterChip, active && styles.filterChipActive]}
                >
                  <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>{cat}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <View style={styles.tplGrid}>
            {filteredTemplates.map(st => {
              const active = captions.template_id === st.id;
              return (
                <Pressable
                  key={st.id}
                  testID={`caption-style-${st.id}`}
                  onPress={() => onPatchCaptions({ template_id: st.id, enabled: true })}
                  style={[styles.tplCard, active && styles.tplCardActive]}
                >
                  <CaptionStyleVisualCard styleId={st.id} accentHex={activeHighlight} />
                  <Text numberOfLines={1} style={[styles.tplTitle, active && styles.tplTitleActive]}>
                    {st.label}
                  </Text>
                  <Text numberOfLines={1} style={styles.tplDesc}>
                    {st.desc}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {/* 2. STYLE & COLOR */}
      {section === 'style' && (
        <View style={styles.body}>
          <Text style={styles.subLabel}>Active Word Highlight</Text>
          <View style={styles.swatchRow}>
            <Pressable
              testID="captions-highlight-custom-btn"
              onPress={() => setShowHighlightPicker(v => !v)}
              style={[
                styles.customSwatchBtn,
                { backgroundColor: activeHighlight },
                showHighlightPicker && styles.swatchActive,
              ]}
            >
              <Text style={styles.customPlusText}>+</Text>
            </Pressable>
            {HIGHLIGHT_SWATCHES.map(hex => {
              const active = activeHighlight.toLowerCase() === hex.toLowerCase();
              return (
                <Pressable
                  key={`hl_${hex}`}
                  onPress={() => {
                    onChangeHighlightHex(hex);
                    onPatchCaptions({ highlight_color: hex });
                  }}
                  style={[styles.swatchBtn, { backgroundColor: hex }, active && styles.swatchActive]}
                />
              );
            })}
          </View>

          {showHighlightPicker &&
            renderColorBoard?.({
              testID: 'captions-highlight-board',
              selectedHex: activeHighlight,
              onPickColor: hex => {
                onChangeHighlightHex(hex);
                onPatchCaptions({ highlight_color: hex });
              },
              onClose: () => setShowHighlightPicker(false),
            })}

          <Text style={styles.subLabel}>Base Text Color</Text>
          <View style={styles.swatchRow}>
            {OVERLAY_COLOR_SWATCHES.slice(0, 7).map(hex => {
              const active = activeTextColor.toLowerCase() === hex.toLowerCase();
              return (
                <Pressable
                  key={`base_${hex}`}
                  onPress={() => onPatchCaptions({ text_color: hex })}
                  style={[styles.swatchBtn, { backgroundColor: hex }, active && styles.swatchActive]}
                />
              );
            })}
          </View>

          <View style={styles.inlineControlsRow}>
            <View style={styles.segmentedGroup}>
              {[
                { label: '1 Word', val: 1 },
                { label: '3 Words', val: 3 },
                { label: 'Full Line', val: 6 },
              ].map(opt => (
                <Pressable
                  key={opt.val}
                  testID={`captions-wpl-${opt.val}`}
                  onPress={() => onPatchCaptions({ words_per_line: opt.val })}
                  style={[styles.segPill, wordsPerLine === opt.val && styles.segPillActive]}
                >
                  <Text style={[styles.segPillText, wordsPerLine === opt.val && styles.segPillTextActive]}>
                    {opt.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Pressable
              testID="captions-uppercase-toggle"
              onPress={() => onPatchCaptions({ uppercase: !uppercase })}
              style={[styles.caseToggleBtn, uppercase && styles.caseToggleBtnActive]}
            >
              <Text style={[styles.caseToggleText, uppercase && styles.caseToggleTextActive]}>
                {uppercase ? 'AA Caps' : 'Aa Normal'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.inlineControlsRow}>
            <View style={styles.segmentedGroup}>
              {[
                { id: 'none', label: 'No Box' },
                { id: 'dark', label: 'Dark' },
                { id: 'glass', label: 'Glass' },
                { id: 'accent', label: 'Pop' },
              ].map(bx => (
                <Pressable
                  key={bx.id}
                  testID={`captions-box-${bx.id}`}
                  onPress={() => onPatchCaptions({ box_style: bx.id as 'none' | 'dark' | 'glass' | 'accent' })}
                  style={[styles.segPill, boxStyle === bx.id && styles.segPillActive]}
                >
                  <Text style={[styles.segPillText, boxStyle === bx.id && styles.segPillTextActive]}>
                    {bx.label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={styles.segmentedGroup}>
              {[
                { id: 'none', label: 'No Edge' },
                { id: 'thin', label: 'Edge' },
                { id: 'bold', label: 'Bold' },
              ].map(st => (
                <Pressable
                  key={st.id}
                  testID={`captions-stroke-${st.id}`}
                  onPress={() => onPatchCaptions({ stroke_style: st.id as 'none' | 'thin' | 'bold' })}
                  style={[styles.segPill, strokeStyle === st.id && styles.segPillActive]}
                >
                  <Text style={[styles.segPillText, strokeStyle === st.id && styles.segPillTextActive]}>
                    {st.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.inlineControlsRow}>
            <View style={styles.segmentedGroup}>
              {[
                { label: 'Top', y: 22 },
                { label: 'Mid', y: 48 },
                { label: 'Bottom', y: 74 },
              ].map(pos => {
                const activePos = Math.abs(captions.position_y_pct - pos.y) < 8;
                return (
                  <Pressable
                    key={pos.label}
                    testID={`captions-pos-${pos.label.toLowerCase()}`}
                    onPress={() => onPatchCaptions({ position_y_pct: pos.y })}
                    style={[styles.segPill, activePos && styles.segPillActive]}
                  >
                    <Text style={[styles.segPillText, activePos && styles.segPillTextActive]}>
                      {pos.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <StudioProgressSlider
            sliderTestID="captions-size-slider"
            label="Size"
            valueText={`${Math.round(fontSize)}px`}
            fraction={(fontSize - 11) / 21}
            defaultFraction={3 / 21}
            styles={sliderStyles}
            onChangeFraction={f => onPatchCaptions({ font_size: Math.round(11 + f * 21) })}
            onDec={() => onPatchCaptions({ font_size: Math.max(11, fontSize - 1) })}
            onInc={() => onPatchCaptions({ font_size: Math.min(32, fontSize + 1) })}
          />
        </View>
      )}

      {/* 3. TRANSCRIPT WORDS */}
      {section === 'words' && (
        <View style={styles.body}>
          <View style={styles.wordsHeader}>
            <Text style={styles.subLabel}>Tap word to hide/restore</Text>
            {deletedCount > 0 && (
              <Pressable testID="captions-restore-words" onPress={onRestoreAllWords} style={styles.restoreBtn}>
                <Text style={styles.restoreBtnText}>Restore ({deletedCount})</Text>
              </Pressable>
            )}
          </View>
          <View style={styles.chipWrap}>
            {captions.words.map(w => (
              <Pressable
                key={w.word_id}
                onPress={() => onToggleWord(w.word_id)}
                style={[styles.wordChip, w.deleted && styles.wordChipDeleted]}
              >
                <Text
                  style={[
                    styles.wordText,
                    w.emphasis && styles.wordEmphasis,
                    w.deleted && styles.wordDeleted,
                  ]}
                >
                  {w.text}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

function createStyles(t: ThemePalette) {
  return StyleSheet.create({
    container: {
      gap: 10,
    },
    topRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    },
    visBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 9,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    visBtnActive: {
      backgroundColor: t.primary,
      borderColor: t.primary,
    },
    visBtnText: {
      color: t.primary,
      fontSize: 11,
      fontWeight: '800',
    },
    visBtnTextActive: {
      color: '#ffffff',
    },
    sectionTabsRow: {
      gap: 6,
    },
    secTabBtn: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    secTabBtnActive: {
      backgroundColor: t.primarySoft,
      borderColor: t.primary,
    },
    secTabText: {
      color: t.textSecondary,
      fontSize: 11,
      fontWeight: '700',
    },
    secTabTextActive: {
      color: t.primary,
    },
    body: {
      gap: 9,
    },
    filterRow: {
      gap: 6,
    },
    filterChip: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 99,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    filterChipActive: {
      backgroundColor: t.primarySoft,
      borderColor: t.primary,
    },
    filterChipText: {
      color: t.textSecondary,
      fontSize: 10,
      fontWeight: '700',
    },
    filterChipTextActive: {
      color: t.primary,
    },
    tplGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 9,
    },
    tplCard: {
      width: '48.2%',
      padding: 8,
      borderRadius: 11,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1.2,
      borderColor: t.border,
      gap: 5,
    },
    tplCardActive: {
      borderColor: t.primary,
      backgroundColor: t.primarySoft,
    },
    tplTitle: {
      color: t.textPrimary,
      fontSize: 11,
      fontWeight: '800',
    },
    tplTitleActive: {
      color: t.primary,
    },
    tplDesc: {
      color: t.textMuted,
      fontSize: 9,
      fontWeight: '600',
    },
    subLabel: {
      color: t.textMuted,
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.6,
      textTransform: 'uppercase',
    },
    swatchRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 8,
    },
    swatchBtn: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1.5,
      borderColor: 'rgba(255,255,255,0.22)',
    },
    customSwatchBtn: {
      width: 24,
      height: 24,
      borderRadius: 12,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: t.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    customPlusText: {
      color: '#ffffff',
      fontSize: 12,
      fontWeight: '900',
      lineHeight: 14,
    },
    swatchActive: {
      borderColor: '#ffffff',
      borderWidth: 2.5,
      transform: [{ scale: 1.1 }],
    },
    inlineControlsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },
    segmentedGroup: {
      flexDirection: 'row',
      backgroundColor: t.surfaceSubtle,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: t.border,
      padding: 2,
      gap: 2,
    },
    segPill: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 6,
    },
    segPillActive: {
      backgroundColor: t.primary,
    },
    segPillText: {
      color: t.textSecondary,
      fontSize: 10,
      fontWeight: '700',
    },
    segPillTextActive: {
      color: '#ffffff',
    },
    caseToggleBtn: {
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    caseToggleBtnActive: {
      backgroundColor: t.primarySoft,
      borderColor: t.primary,
    },
    caseToggleText: {
      color: t.textSecondary,
      fontSize: 10,
      fontWeight: '700',
    },
    caseToggleTextActive: {
      color: t.primary,
    },
    posRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 6,
    },
    posPhoneBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      paddingHorizontal: 9,
      paddingVertical: 5,
      borderRadius: 8,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    posPhoneBtnActive: {
      backgroundColor: t.primarySoft,
      borderColor: t.primary,
    },
    posPhoneText: {
      color: t.textSecondary,
      fontSize: 10,
      fontWeight: '700',
    },
    posPhoneTextActive: {
      color: t.primary,
    },
    wordsHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    restoreBtn: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
      backgroundColor: t.primarySoft,
    },
    restoreBtnText: {
      color: t.primary,
      fontSize: 10,
      fontWeight: '700',
    },
    chipWrap: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 6,
    },
    wordChip: {
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: 7,
      backgroundColor: t.surfaceSubtle,
      borderWidth: 1,
      borderColor: t.border,
    },
    wordChipDeleted: {
      opacity: 0.45,
      borderStyle: 'dashed',
    },
    wordText: {
      color: t.textPrimary,
      fontSize: 11,
      fontWeight: '600',
    },
    wordEmphasis: {
      color: t.primary,
      fontWeight: '800',
    },
    wordDeleted: {
      textDecorationLine: 'line-through',
      color: t.textMuted,
    },
  });
}
