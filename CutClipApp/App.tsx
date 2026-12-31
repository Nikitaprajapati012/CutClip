import React, { useState } from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProjectStudioScreen } from './src/components/ProjectStudioScreen';
import { StudioErrorBoundary } from './src/components/SafeGuards';
import { resolveTheme } from './src/theme/tokens';
import type { AppMode, AppThemeId } from './src/types/cutclip';

export default function App(): React.JSX.Element {
  const [appMode, setAppMode] = useState<AppMode>('pro');
  const [themeId, setThemeId] = useState<AppThemeId>('obsidian_cyan');
  const [recoveryKey, setRecoveryKey] = useState(0);
  const palette = resolveTheme(themeId);

  return (
    <SafeAreaProvider>
      <View style={[styles.root, { backgroundColor: palette.bg }]}>
        <StatusBar barStyle={palette.isLight ? 'dark-content' : 'light-content'} />
        <StudioErrorBoundary
          key={recoveryKey}
          onReset={() => setRecoveryKey(k => k + 1)}
        >
          <ProjectStudioScreen
            appMode={appMode}
            onChangeAppMode={setAppMode}
            themeId={themeId}
            onChangeThemeId={setThemeId}
          />
        </StudioErrorBoundary>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});


