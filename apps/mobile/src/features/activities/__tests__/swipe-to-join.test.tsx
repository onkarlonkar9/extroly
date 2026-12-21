import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { ThemeProvider } from '../../../shared/theme';
import { SwipeToJoinButton } from '../components/SwipeToJoinButton';

let latestPanConfig: {
  onUpdate?: (event: { translationX: number }) => void;
  onDeactivate?: (event: {
    translationX: number;
    velocityX: number;
    canceled: boolean;
  }) => void;
} = {};

jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => unknown, ...args: unknown[]) => fn(...args),
}));

jest.mock('react-native-gesture-handler', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  return {
    usePanGesture: (config: typeof latestPanConfig) => {
      latestPanConfig = config;
      return { config };
    },
    GestureDetector: ({ children }: { children: React.ReactNode }) =>
      ReactActual.createElement(ReactActual.Fragment, null, children),
  };
});

jest.mock('react-native-reanimated', () => {
  const { View, Text } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    Extrapolation: { CLAMP: 'clamp' },
    interpolate: (_v: number, _input: number[], output: number[]) => output[0] ?? 0,
    default: {
      View,
      Text,
      createAnimatedComponent: (Comp: unknown) => Comp,
    },
    useSharedValue: (init: unknown) => ({ value: init }),
    useAnimatedStyle: () => ({}),
    withSpring: (v: number, _cfg?: unknown, cb?: (finished: boolean) => void) => {
      cb?.(true);
      return v;
    },
    withTiming: (v: number, _cfg?: unknown, cb?: (finished: boolean) => void) => {
      cb?.(true);
      return v;
    },
  };
});

function TestHost({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 44, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider fontsLoaded>{children}</ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('SwipeToJoinButton', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it('triggers onTrigger when swiped across threshold, when tapped, and suppresses when disabled', async () => {
    const onTrigger = jest.fn();

    const rendered = await render(
      <TestHost>
        <SwipeToJoinButton label="Swipe to join · Free" onTrigger={onTrigger} testID="activity-join" />
      </TestHost>,
    );

    // Partial swipe should spring back without joining
    latestPanConfig.onUpdate?.({ translationX: 60 });
    latestPanConfig.onDeactivate?.({ translationX: 60, velocityX: 100, canceled: false });
    expect(onTrigger).not.toHaveBeenCalled();

    // Full swipe past threshold completes join
    latestPanConfig.onUpdate?.({ translationX: 170 });
    latestPanConfig.onDeactivate?.({ translationX: 170, velocityX: 520, canceled: false });
    expect(onTrigger).toHaveBeenCalledTimes(1);

    // Re-render cleanly to verify tap accessibility/Maestro support
    await rendered.rerender(
      <TestHost>
        <SwipeToJoinButton label="Swipe to join · Free" onTrigger={onTrigger} testID="activity-join" />
      </TestHost>,
    );

    await fireEvent.press(screen.getByTestId('activity-join'));
    expect(onTrigger).toHaveBeenCalledTimes(2);

    // Disabled state blocks tap
    await rendered.rerender(
      <TestHost>
        <SwipeToJoinButton
          label="Swipe to join · Free"
          disabled
          onTrigger={onTrigger}
          testID="activity-join"
        />
      </TestHost>,
    );

    await fireEvent.press(screen.getByTestId('activity-join'));
    expect(onTrigger).toHaveBeenCalledTimes(2);
  });
});
