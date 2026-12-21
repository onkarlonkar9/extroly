import React, { useCallback, useEffect, useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Image } from 'expo-image';
import * as ImageManipulator from 'expo-image-manipulator';
import {
  GestureDetector,
  GestureHandlerRootView,
  usePanGesture,
  usePinchGesture,
  useSimultaneousGestures,
} from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { getTextStyle, useTheme } from '../theme';
import { Button } from './Button';
import { FilterChip } from './FilterChip';
import { IconButton } from './IconButton';

export interface ImageCropResult {
  uri: string;
  width: number;
  height: number;
}

export interface ImageCropModalProps {
  visible: boolean;
  sourceUri: string | null;
  sourceWidth?: number;
  sourceHeight?: number;
  defaultAspect?: '1:1' | '16:9';
  circularPreview?: boolean;
  allowAspectSwitch?: boolean;
  title?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  onCancel: () => void;
  onConfirm: (result: ImageCropResult) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

function clampWorklet(val: number, min: number, max: number): number {
  'worklet';
  return Math.min(max, Math.max(min, val));
}

/**
 * Interactive profile & cover cropper supporting pinch-to-zoom, drag-to-position,
 * adjustable crop framing, circular preview mask, and explicit Cancel / Set actions
 * (no Flip or Rotate controls, no auto-save before Set).
 */
export function ImageCropModal(props: ImageCropModalProps): React.JSX.Element | null {
  if (!props.visible || !props.sourceUri) {
    return null;
  }
  return <ImageCropModalContent {...props} sourceUri={props.sourceUri} />;
}

function ImageCropModalContent({
  visible,
  sourceUri,
  sourceWidth = 1200,
  sourceHeight = 1200,
  defaultAspect = '1:1',
  circularPreview,
  allowAspectSwitch = false,
  title,
  confirmLabel = 'Set',
  cancelLabel = 'Cancel',
  onCancel,
  onConfirm,
}: ImageCropModalProps & { sourceUri: string }): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const { width: windowWidth } = useWindowDimensions();
  const [aspect, setAspect] = useState<'1:1' | '16:9'>(defaultAspect);
  const [processing, setProcessing] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [displayZoom, setDisplayZoom] = useState(1);

  const safeImgW = Math.max(1, sourceWidth);
  const safeImgH = Math.max(1, sourceHeight);
  const isCircular = circularPreview ?? aspect === '1:1';
  const frameW =
    aspect === '16:9' ? Math.min(windowWidth - 40, 360) : Math.min(windowWidth - 56, 308);
  const frameH = aspect === '16:9' ? Math.round((frameW * 9) / 16) : frameW;

  // Base image display dimensions at zoom=1 ("aspect fill" inside crop frame)
  const coverScale = Math.max(frameW / safeImgW, frameH / safeImgH);
  const baseDisplayW = safeImgW * coverScale;
  const baseDisplayH = safeImgH * coverScale;

  const scaleSv = useSharedValue(1);
  const savedScaleSv = useSharedValue(1);
  const txSv = useSharedValue(0);
  const savedTxSv = useSharedValue(0);
  const tySv = useSharedValue(0);
  const savedTySv = useSharedValue(0);

  const baseDisplayWSv = useSharedValue(baseDisplayW);
  const baseDisplayHSv = useSharedValue(baseDisplayH);
  const frameWSv = useSharedValue(frameW);
  const frameHSv = useSharedValue(frameH);

  useEffect(() => {
    baseDisplayWSv.value = baseDisplayW;
    baseDisplayHSv.value = baseDisplayH;
    frameWSv.value = frameW;
    frameHSv.value = frameH;
  }, [baseDisplayH, baseDisplayHSv, baseDisplayW, baseDisplayWSv, frameH, frameHSv, frameW, frameWSv]);

  const resetTransforms = useCallback(() => {
    scaleSv.value = 1;
    savedScaleSv.value = 1;
    txSv.value = 0;
    savedTxSv.value = 0;
    tySv.value = 0;
    savedTySv.value = 0;
    setDisplayZoom(1);
  }, [savedScaleSv, savedTxSv, savedTySv, scaleSv, txSv, tySv]);

  useEffect(() => {
    if (visible) {
      setAspect(defaultAspect);
      setErrorText(null);
      resetTransforms();
    }
  }, [defaultAspect, resetTransforms, sourceUri, visible]);

  const adjustZoom = useCallback(
    (delta: number) => {
      const nextZoom = Math.min(
        MAX_ZOOM,
        Math.max(MIN_ZOOM, Number((scaleSv.value + delta).toFixed(2))),
      );
      const maxX = Math.max(0, (baseDisplayW * nextZoom - frameW) / 2);
      const maxY = Math.max(0, (baseDisplayH * nextZoom - frameH) / 2);
      const clampedX = Math.min(maxX, Math.max(-maxX, txSv.value));
      const clampedY = Math.min(maxY, Math.max(-maxY, tySv.value));
      scaleSv.value = withSpring(nextZoom, { damping: 18, stiffness: 220 });
      savedScaleSv.value = nextZoom;
      txSv.value = withSpring(clampedX, { damping: 18, stiffness: 220 });
      savedTxSv.value = clampedX;
      tySv.value = withSpring(clampedY, { damping: 18, stiffness: 220 });
      savedTySv.value = clampedY;
      setDisplayZoom(nextZoom);
    },
    [
      baseDisplayH,
      baseDisplayW,
      frameH,
      frameW,
      savedScaleSv,
      savedTxSv,
      savedTySv,
      scaleSv,
      txSv,
      tySv,
    ],
  );

  const panGesture = usePanGesture({
    onUpdate: (event) => {
      'worklet';
      const maxX = Math.max(0, (baseDisplayWSv.value * scaleSv.value - frameWSv.value) / 2);
      const maxY = Math.max(0, (baseDisplayHSv.value * scaleSv.value - frameHSv.value) / 2);
      txSv.value = clampWorklet(savedTxSv.value + event.translationX, -maxX, maxX);
      tySv.value = clampWorklet(savedTySv.value + event.translationY, -maxY, maxY);
    },
    onDeactivate: () => {
      'worklet';
      savedTxSv.value = txSv.value;
      savedTySv.value = tySv.value;
    },
  });

  const pinchGesture = usePinchGesture({
    onUpdate: (event) => {
      'worklet';
      const nextZoom = clampWorklet(savedScaleSv.value * event.scale, MIN_ZOOM, MAX_ZOOM);
      scaleSv.value = nextZoom;
      const maxX = Math.max(0, (baseDisplayWSv.value * nextZoom - frameWSv.value) / 2);
      const maxY = Math.max(0, (baseDisplayHSv.value * nextZoom - frameHSv.value) / 2);
      txSv.value = clampWorklet(txSv.value, -maxX, maxX);
      tySv.value = clampWorklet(tySv.value, -maxY, maxY);
    },
    onDeactivate: () => {
      'worklet';
      savedScaleSv.value = scaleSv.value;
      savedTxSv.value = txSv.value;
      savedTySv.value = tySv.value;
      scheduleOnRN(setDisplayZoom, Number(scaleSv.value.toFixed(2)));
    },
  });

  const composedGesture = useSimultaneousGestures(panGesture, pinchGesture);

  const animatedImageStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: txSv.value },
      { translateY: tySv.value },
      { scale: scaleSv.value },
    ],
  }));

  const handleSetCrop = async () => {
    setProcessing(true);
    setErrorText(null);
    try {
      const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, scaleSv.value));
      const totalScale = coverScale * zoom;
      const dispW = baseDisplayW * zoom;
      const dispH = baseDisplayH * zoom;
      const maxX = Math.max(0, (dispW - frameW) / 2);
      const maxY = Math.max(0, (dispH - frameH) / 2);
      const clampedTx = Math.min(maxX, Math.max(-maxX, txSv.value));
      const clampedTy = Math.min(maxY, Math.max(-maxY, tySv.value));

      const rawCropW = Math.round(frameW / totalScale);
      const rawCropH = Math.round(frameH / totalScale);
      const cropW = Math.max(64, Math.min(safeImgW, rawCropW));
      const cropH = Math.max(64, Math.min(safeImgH, rawCropH));

      const rawOriginX = Math.round((dispW / 2 - frameW / 2 - clampedTx) / totalScale);
      const rawOriginY = Math.round((dispH / 2 - frameH / 2 - clampedTy) / totalScale);
      const originX = Math.max(0, Math.min(safeImgW - cropW, rawOriginX));
      const originY = Math.max(0, Math.min(safeImgH - cropH, rawOriginY));

      const manipulated = await ImageManipulator.manipulateAsync(
        sourceUri,
        [
          { crop: { originX, originY, width: cropW, height: cropH } },
          { resize: aspect === '16:9' ? { width: 1280 } : { width: 1024, height: 1024 } },
        ],
        {
          compress: 0.84,
          format: ImageManipulator.SaveFormat.WEBP,
        },
      );
      onConfirm({
        uri: manipulated.uri,
        width: manipulated.width,
        height: manipulated.height,
      });
    } catch (error) {
      setErrorText(
        error instanceof Error ? error.message : 'Could not crop this photo. Please try again.',
      );
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={onCancel}>
      <GestureHandlerRootView style={styles.gestureRoot}>
        <SafeAreaView style={[styles.safe, { backgroundColor: colors.scrimModal }]}>
          <View style={styles.header}>
            <Text
              accessibilityRole="header"
              style={[getTextStyle('headline-sm', fontsLoaded), { color: colors.onPrimary }]}
            >
              {title ?? (isCircular ? 'Adjust profile photo' : 'Adjust cover photo')}
            </Text>
            <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onPrimary }]}>
              Pinch to zoom · Drag to position
            </Text>
          </View>

          <View style={styles.canvas}>
            <View
              style={[
                styles.frame,
                {
                  width: frameW,
                  height: frameH,
                  borderRadius: radii.xl,
                  borderColor: colors.primaryContainer,
                  backgroundColor: colors.surfaceContainerLowest,
                },
              ]}
              testID="image-crop-frame"
            >
              <GestureDetector gesture={composedGesture}>
                <Animated.View style={[styles.stage, animatedImageStyle]}>
                  <Image
                    source={{ uri: sourceUri }}
                    style={{ width: baseDisplayW, height: baseDisplayH }}
                    contentFit="fill"
                  />
                </Animated.View>
              </GestureDetector>

              {isCircular ? (
                <View pointerEvents="none" style={styles.circleMaskOverlay}>
                  <View
                    style={[
                      styles.circleScrimCutout,
                      {
                        width: frameW * 3,
                        height: frameW * 3,
                        borderRadius: (frameW * 3) / 2,
                        borderWidth: frameW,
                        borderColor: colors.scrimModal,
                      },
                    ]}
                  />
                  <View
                    style={[
                      styles.circleGuideRing,
                      {
                        width: frameW - 4,
                        height: frameW - 4,
                        borderRadius: (frameW - 4) / 2,
                        borderColor: colors.onPrimary,
                      },
                    ]}
                  />
                </View>
              ) : null}
            </View>
          </View>

          <View
            style={[
              styles.controls,
              {
                backgroundColor: colors.surfaceContainerLowest,
                borderColor: colors.outlineVariant,
              },
            ]}
          >
            <View style={styles.zoomBar}>
              <IconButton
                iconName="remove"
                size="compact"
                surface="neutral"
                accessibilityLabel="Zoom out"
                disabled={displayZoom <= MIN_ZOOM || processing}
                onPress={() => adjustZoom(-0.35)}
                testID="image-crop-zoom-out"
              />
              <View style={styles.zoomCenter}>
                <Text style={[getTextStyle('label-md', fontsLoaded), { color: colors.onSurface }]}>
                  Crop zoom · {displayZoom.toFixed(1)}×
                </Text>
                {displayZoom > 1.05 ? (
                  <FilterChip
                    label="Reset"
                    compact
                    onPress={resetTransforms}
                    testID="image-crop-reset"
                  />
                ) : null}
              </View>
              <IconButton
                iconName="add"
                size="compact"
                surface="neutral"
                accessibilityLabel="Zoom in"
                disabled={displayZoom >= MAX_ZOOM || processing}
                onPress={() => adjustZoom(0.35)}
                testID="image-crop-zoom-in"
              />
            </View>

            {allowAspectSwitch ? (
              <View style={styles.chips}>
                <FilterChip
                  label="1:1 Square"
                  selected={aspect === '1:1'}
                  onPress={() => {
                    setAspect('1:1');
                    resetTransforms();
                  }}
                />
                <FilterChip
                  label="16:9 Cover"
                  selected={aspect === '16:9'}
                  onPress={() => {
                    setAspect('16:9');
                    resetTransforms();
                  }}
                />
              </View>
            ) : null}

            {errorText ? (
              <Text
                accessibilityRole="alert"
                style={[
                  getTextStyle('body-sm', fontsLoaded),
                  { color: colors.error, textAlign: 'center' },
                ]}
              >
                {errorText}
              </Text>
            ) : null}

            <View style={styles.actionRow}>
              <Button
                label={cancelLabel}
                variant="secondary"
                disabled={processing}
                onPress={onCancel}
                style={styles.actionBtn}
                testID="image-crop-cancel"
              />
              <Button
                label={confirmLabel}
                variant="primary"
                iconName="check"
                loading={processing}
                disabled={processing}
                onPress={() => void handleSetCrop()}
                style={styles.actionBtn}
                testID="image-crop-confirm"
              />
            </View>
          </View>
        </SafeAreaView>
      </GestureHandlerRootView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  gestureRoot: { flex: 1 },
  safe: { flex: 1 },
  header: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 6,
    gap: 4,
  },
  canvas: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  frame: {
    overflow: 'hidden',
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleMaskOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleScrimCutout: {
    position: 'absolute',
    opacity: 0.62,
  },
  circleGuideRing: {
    borderWidth: 2,
  },
  controls: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 14,
    borderTopWidth: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  zoomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  zoomCenter: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  actionBtn: {
    flex: 1,
  },
});
