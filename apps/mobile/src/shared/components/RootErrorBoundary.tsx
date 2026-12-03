import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { lightColors } from '../theme/tokens';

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
      console.error('[RootErrorBoundary]', error, info.componentStack);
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
      <View style={styles.container} testID="root-error-boundary">
        <Text style={styles.title}>Something went wrong</Text>
        <Text style={styles.subtitle}>
          {this.state.errorMessage ?? 'Please reload the screen and try again.'}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retry loading EXTROLY"
          onPress={this.handleReset}
          style={styles.button}
        >
          <Text style={styles.buttonLabel}>Try again</Text>
        </Pressable>
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: lightColors.background,
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: lightColors.onSurface,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: lightColors.onSurfaceVariant,
    textAlign: 'center',
    marginBottom: 20,
  },
  button: {
    minHeight: 48,
    paddingHorizontal: 24,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: lightColors.primaryContainer,
  },
  buttonLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: lightColors.onPrimary,
  },
});
