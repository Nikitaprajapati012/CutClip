import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
} from 'react-native';
import { RADII, resolveTheme, type ThemePalette } from '../theme/tokens';

interface Props {
  label: string;
  loadingLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'export';
  theme?: ThemePalette;
  testID?: string;
}

export const GradientButton = React.memo(function GradientButton({
  label,
  loadingLabel,
  onPress,
  disabled = false,
  loading = false,
  variant = 'primary',
  theme,
  testID,
}: Props): React.JSX.Element {
  const pal = theme ?? resolveTheme('obsidian_cyan');
  const isExport = variant === 'export';
  const bg = isExport ? pal.primary : pal.surfaceElevated;
  const fg = isExport ? pal.onPrimary : pal.textPrimary;
  const borderColor = isExport ? pal.primary : pal.border;

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.wrapper,
        { backgroundColor: bg, borderColor },
        isExport && { shadowColor: bg, shadowOpacity: 0.28, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 3 },
        (disabled || loading) && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {loading ? (
        <>
          <ActivityIndicator size="small" color={fg} />
          {loadingLabel ? (
            <Text style={[styles.label, { color: fg, marginLeft: 8 }]}>{loadingLabel}</Text>
          ) : null}
        </>
      ) : (
        <Text style={[styles.label, { color: fg }]}>{label}</Text>
      )}
    </Pressable>
  );
});

const styles = StyleSheet.create({
  wrapper: {
    minHeight: 46,
    borderRadius: 14,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  label: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.86, transform: [{ scale: 0.985 }] },
});
