import React, { useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImageManipulator from 'expo-image-manipulator';
import { SafeAreaView } from 'react-native-safe-area-context';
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
  onCancel: () => void;
  onConfirm: (result: ImageCropResult) => void;
}

/**
 * Stitch `image_crop` parity modal offering aspect frame presets (1:1 or 16:9),
 * 90-degree rotation, and deterministic client-side WebP manipulation.
 */
export function ImageCropModal({
  visible,
  sourceUri,
  sourceWidth = 1200,
  sourceHeight = 1200,
  defaultAspect = '1:1',
  onCancel,
  onConfirm,
}: ImageCropModalProps): React.JSX.Element | null {
  const { colors, fontsLoaded, radii } = useTheme();
  const [aspect, setAspect] = useState<'1:1' | '16:9'>(defaultAspect);
  const [rotation, setRotation] = useState<number>(0);
  const [processing, setProcessing] = useState(false);

  if (!visible || !sourceUri) return null;

  const applyCrop = async () => {
    setProcessing(true);
    try {
      const actions: ImageManipulator.Action[] = [];
      if (rotation !== 0) {
        actions.push({ rotate: rotation });
      }
      const rotatedSwapped = rotation === 90 || rotation === 270;
      const w = rotatedSwapped ? sourceHeight : sourceWidth;
      const h = rotatedSwapped ? sourceWidth : sourceHeight;
      const ratio = aspect === '16:9' ? 16 / 9 : 1;
      let cropW = w;
      let cropH = Math.round(w / ratio);
      if (cropH > h) {
        cropH = h;
        cropW = Math.round(h * ratio);
      }
      cropW = Math.max(100, Math.min(w, cropW));
      cropH = Math.max(100, Math.min(h, cropH));
      actions.push({
        crop: {
          originX: Math.max(0, Math.floor((w - cropW) / 2)),
          originY: Math.max(0, Math.floor((h - cropH) / 2)),
          width: cropW,
          height: cropH,
        },
      });
      actions.push({
        resize: aspect === '16:9' ? { width: 1280 } : { width: 1024, height: 1024 },
      });

      const manipulated = await ImageManipulator.manipulateAsync(sourceUri, actions, {
        compress: 0.84,
        format: ImageManipulator.SaveFormat.WEBP,
      });
      onConfirm({
        uri: manipulated.uri,
        width: manipulated.width,
        height: manipulated.height,
      });
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={onCancel}>
      <SafeAreaView style={[styles.safe, { backgroundColor: colors.scrimModal }]}>
        <View style={styles.header}>
          <IconButton
            iconName="close"
            accessibilityLabel="Cancel crop"
            surface="neutral"
            onPress={onCancel}
          />
          <Text style={[getTextStyle('title-md', fontsLoaded), { color: colors.onPrimary }]}>
            Crop photo
          </Text>
          <View style={styles.spacer} />
        </View>

        <View style={styles.canvas}>
          <View
            style={[
              styles.frame,
              aspect === '16:9' ? styles.frameWide : styles.frameSquare,
              {
                borderColor: colors.primaryContainer,
                borderRadius: radii.xl,
                backgroundColor: colors.surfaceContainerLowest,
              },
            ]}
          >
            <Image
              source={{ uri: sourceUri }}
              style={[
                styles.previewImage,
                rotation ? { transform: [{ rotate: `${rotation}deg` }] } : undefined,
              ]}
              contentFit="cover"
            />
          </View>
        </View>

        <View style={[styles.controls, { backgroundColor: colors.surfaceContainerLowest }]}>
          <View style={styles.chips}>
            <FilterChip
              label="1:1 Square"
              selected={aspect === '1:1'}
              onPress={() => setAspect('1:1')}
            />
            <FilterChip
              label="16:9 Cover"
              selected={aspect === '16:9'}
              onPress={() => setAspect('16:9')}
            />
            <FilterChip
              label={`Rotate (${rotation}°)`}
              iconName="rotate_90_degrees_ccw"
              selected={rotation !== 0}
              onPress={() => setRotation((prev) => (prev + 90) % 360)}
            />
          </View>
          <Button
            label="Use this crop"
            fullWidth
            iconName="crop"
            loading={processing}
            onPress={() => void applyCrop()}
            testID="image-crop-confirm"
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  spacer: { width: 48 },
  canvas: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  frame: {
    overflow: 'hidden',
    borderWidth: 2,
    width: '100%',
  },
  frameSquare: {
    aspectRatio: 1,
    maxWidth: 320,
  },
  frameWide: {
    aspectRatio: 16 / 9,
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  controls: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 14,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    justifyContent: 'center',
  },
});
