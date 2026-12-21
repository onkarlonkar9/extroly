import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../theme';
import { ImageCropModal } from '../ImageCropModal';

jest.mock('expo-image-manipulator', () => ({
  SaveFormat: { WEBP: 'webp' },
  manipulateAsync: jest.fn(async () => ({
    uri: 'file:///cropped-avatar.webp',
    width: 600,
    height: 600,
  })),
}));

jest.mock('react-native-worklets', () => ({
  scheduleOnRN: (fn: (...args: unknown[]) => unknown, ...args: unknown[]) => fn(...args),
}));

jest.mock('react-native-gesture-handler', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  return {
    GestureHandlerRootView: ({ children }: { children: React.ReactNode }) =>
      ReactActual.createElement(ReactActual.Fragment, null, children),
    usePanGesture: () => ({}),
    usePinchGesture: () => ({}),
    useSimultaneousGestures: () => ({}),
    GestureDetector: ({ children }: { children: React.ReactNode }) =>
      ReactActual.createElement(ReactActual.Fragment, null, children),
  };
});

jest.mock('react-native-reanimated', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: {
      View,
      createAnimatedComponent: (Comp: unknown) => Comp,
    },
    useSharedValue: (init: unknown) => ({ value: init }),
    useAnimatedStyle: () => ({}),
    withTiming: (v: number) => v,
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

describe('ImageCropModal upgrade', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('shows Cancel and Set with circular preview and no Flip or Rotate controls', async () => {
    const onCancel = jest.fn();
    const onConfirm = jest.fn();

    await render(
      <TestHost>
        <ImageCropModal
          visible
          sourceUri="file:///picked-photo.jpg"
          sourceWidth={1200}
          sourceHeight={900}
          defaultAspect="1:1"
          circularPreview
          onCancel={onCancel}
          onConfirm={onConfirm}
        />
      </TestHost>,
    );

    expect(screen.getByTestId('image-crop-cancel')).toBeTruthy();
    expect(screen.getByTestId('image-crop-confirm')).toBeTruthy();
    expect(screen.getByText('Cancel')).toBeTruthy();
    expect(screen.getByText('Set')).toBeTruthy();
    expect(screen.queryByText(/flip/i)).toBeNull();
    expect(screen.queryByText(/rotate/i)).toBeNull();
    expect(screen.queryByTestId('image-crop-flip')).toBeNull();
    expect(screen.queryByTestId('image-crop-rotate')).toBeNull();

    // Cancel discards without calling onConfirm
    await act(async () => {
      fireEvent.press(screen.getByTestId('image-crop-cancel'));
    });
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();

    // Set explicitly crops and confirms
    await act(async () => {
      fireEvent.press(screen.getByTestId('image-crop-confirm'));
    });
    await waitFor(() => expect(onConfirm).toHaveBeenCalledTimes(1));
    expect(onConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        uri: 'file:///cropped-avatar.webp',
        width: 600,
        height: 600,
      }),
    );
  });
});
