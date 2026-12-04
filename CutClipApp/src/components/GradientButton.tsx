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
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  variant?: 'primary' | 'export';
  theme?: ThemePalette;
  testID?: string;
}

export function GradientButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  variant = 'primary',
  theme,
  testID,
}: Props): React.JSX.Element {
  const pal = theme ?? resolveTheme('obsidian_cyan');
  const bg = variant === 'export' ? pal.primary : pal.surfaceElevated;
  const fg = variant === 'export' ? pal.onPrimary : pal.textPrimary;
  const borderColor = variant === 'export' ? pal.primary : pal.border;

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
        (disabled || loading) && styles.disabled,
        pressed && styles.pressed,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <Text style={[styles.label, { color: fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    minHeight: 46,
    borderRadius: RADII.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  label: {
    fontSize: 13.5,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  disabled: { opacity: 0.45 },
  pressed: { opacity: 0.84, transform: [{ scale: 0.99 }] },
});
