import React, { useState } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProjectStudioScreen } from './src/components/ProjectStudioScreen';
import { resolveTheme } from './src/theme/tokens';
import type { AppMode, AppThemeId } from './src/types/cutclip';

export default function App(): React.JSX.Element {
  const [appMode, setAppMode] = useState<AppMode>('pro');
  const [themeId, setThemeId] = useState<AppThemeId>('obsidian_cyan');
  const palette = resolveTheme(themeId);

  return (
    <SafeAreaProvider>
      <View style={[styles.root, { backgroundColor: palette.bg }]}>
        <StatusBar barStyle={palette.isLight ? 'dark-content' : 'light-content'} />
        <ProjectStudioScreen
          appMode={appMode}
          onChangeAppMode={setAppMode}
          themeId={themeId}
          onChangeThemeId={setThemeId}
        />
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
