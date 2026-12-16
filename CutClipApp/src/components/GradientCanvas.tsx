import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { resolveTheme } from '../theme/tokens';
import type { AppThemeId } from '../types/cutclip';

export const GradientCanvas = React.memo(function GradientCanvas({
  themeId = 'obsidian_cyan',
}: {
  themeId?: AppThemeId;
}): React.JSX.Element {
  const pal = resolveTheme(themeId);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: pal.bg }]}>
      <Svg width="100%" height="100%" preserveAspectRatio="none" viewBox="0 0 100 100">
        <Defs>
          <LinearGradient id={`baseGrad_${themeId}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={pal.gradStart} />
            <Stop offset="55%" stopColor={pal.gradMid} />
            <Stop offset="100%" stopColor={pal.gradEnd} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100" height="100" fill={`url(#baseGrad_${themeId})`} />
      </Svg>
    </View>
  );
});
