import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import LottieView from 'lottie-react-native';
import { SvgUri, SvgXml } from 'react-native-svg';
import { resolveOfflineVectorSvgXml } from '../data/offlineVectors';
import { StudioIcon } from './StudioIcon';

interface BoundaryProps {
  children: React.ReactNode;
  fallback?: React.ReactNode;
  onReset?: () => void;
  title?: string;
}

interface BoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class StudioErrorBoundary extends React.Component<
  BoundaryProps,
  BoundaryState
> {
  state: BoundaryState = { hasError: false, errorMessage: '' };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    const msg = error instanceof Error ? error.message : 'Unexpected studio error';
    return { hasError: true, errorMessage: msg };
  }

  componentDidCatch(_error: unknown) {
    // Error captured cleanly by StudioErrorBoundary to prevent app crashes
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback !== undefined) {
        return this.props.fallback;
      }
      return (
        <View testID="studio-error-boundary" style={styles.boundaryCard}>
          <StudioIcon name="shield" size={28} color="#38bdf8" />
          <Text style={styles.boundaryTitle}>
            {this.props.title || 'CutFit recovered from a display glitch'}
          </Text>
          <Text numberOfLines={3} style={styles.boundarySub}>
            {this.state.errorMessage || 'Your project data is safe. Tap below to continue.'}
          </Text>
          <Pressable
            testID="error-boundary-recover-btn"
            onPress={this.handleReset}
            style={styles.recoverBtn}
          >
            <Text style={styles.recoverBtnText}>Recover Studio</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

export function SafeSvgUri({
  uri,
  width,
  height,
  fallbackColor = '#38bdf8',
  fallbackSize = 24,
}: {
  uri?: string | null;
  width: number;
  height: number;
  fallbackColor?: string;
  fallbackSize?: number;
}): React.JSX.Element {
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    setFailed(false);
  }, [uri]);

  const iconFallback = <StudioIcon name="sparkles" size={fallbackSize} color={fallbackColor} />;
  const cleanUri = typeof uri === 'string' ? uri.trim() : '';
  const offlineXml = cleanUri ? resolveOfflineVectorSvgXml(cleanUri) : null;
  if (offlineXml && !failed && typeof SvgXml === 'function') {
    return (
      <StudioErrorBoundary fallback={iconFallback}>
        <SvgXml xml={offlineXml} width={width} height={height} />
      </StudioErrorBoundary>
    );
  }

  const validUri = /^https?:\/\//i.test(cleanUri);

  if (!validUri || failed || typeof SvgUri !== 'function') {
    return iconFallback;
  }

  return (
    <StudioErrorBoundary fallback={iconFallback}>
      <SvgUri
        uri={cleanUri}
        width={width}
        height={height}
        fallback={iconFallback}
        onError={() => setFailed(true)}
      />
    </StudioErrorBoundary>
  );
}

export function SafeLottieView({
  source,
  style,
  fallbackColor = '#38bdf8',
  fallbackSize = 24,
}: {
  source: React.ComponentProps<typeof LottieView>['source'];
  style?: StyleProp<ViewStyle>;
  fallbackColor?: string;
  fallbackSize?: number;
}): React.JSX.Element {
  const [failed, setFailed] = React.useState(false);
  const fallback = <StudioIcon name="sparkles" size={fallbackSize} color={fallbackColor} />;

  if (failed || typeof LottieView !== 'function') {
    return fallback;
  }

  return (
    <StudioErrorBoundary fallback={fallback}>
      <LottieView
        source={source}
        autoPlay
        loop
        style={style}
        onAnimationFailure={() => setFailed(true)}
      />
    </StudioErrorBoundary>
  );
}

const styles = StyleSheet.create({
  boundaryCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#07090D',
    gap: 10,
  },
  boundaryTitle: {
    color: '#f8fafc',
    fontSize: 16,
    fontWeight: '800',
    textAlign: 'center',
  },
  boundarySub: {
    color: '#94a3b8',
    fontSize: 12,
    textAlign: 'center',
    maxWidth: 280,
  },
  recoverBtn: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: '#22d3ee',
  },
  recoverBtnText: {
    color: '#020617',
    fontSize: 13,
    fontWeight: '900',
  },
});
