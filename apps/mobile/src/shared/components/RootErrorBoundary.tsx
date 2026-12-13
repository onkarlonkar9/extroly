import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

export interface RootErrorBoundaryProps {
  children: ReactNode;
  onReset?: () => void;
}

interface RootErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

/**
 * Top-level fallback catching unhandled React render errors before terminating the root tree.
 */
function RootErrorFallback({
  errorMessage,
  onReset,
}: {
  errorMessage: string | null;
  onReset: () => void;
}): React.JSX.Element {
  const { colors } = useTheme();

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]} testID="root-error-boundary">
      <Text style={[styles.title, { color: colors.onSurface }]}>Something went wrong</Text>
      <Text style={[styles.subtitle, { color: colors.onSurfaceVariant }]}>
        {errorMessage ?? 'Please reload the screen and try again.'}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Retry loading EXTROLY"
        onPress={onReset}
        style={[styles.button, { backgroundColor: colors.primaryContainer }]}
      >
        <Text style={[styles.buttonLabel, { color: colors.onPrimary }]}>Try again</Text>
      </Pressable>
    </View>
  );
}

export class RootErrorBoundary extends Component<RootErrorBoundaryProps, RootErrorBoundaryState> {
  public state: RootErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  public static getDerivedStateFromError(error: Error): RootErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Unexpected rendering error.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    if (typeof __DEV__ !== 'undefined' && __DEV__) {
      const message = error?.message || 'Unexpected rendering error.';
      const componentStack =
        typeof info?.componentStack === 'string'
          ? info.componentStack
          : 'Component stack unavailable.';
      console.error(`[RootErrorBoundary] ${message}\n${componentStack}`);
    }
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: null });
    this.props.onReset?.();
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <RootErrorFallback errorMessage={this.state.errorMessage} onReset={this.handleReset} />
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: 24,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
});
