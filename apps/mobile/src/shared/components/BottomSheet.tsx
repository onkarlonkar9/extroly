import React, { useCallback, useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  Animated,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getTextStyle, useTheme } from '../theme';
import { IconButton } from './IconButton';

export interface BottomSheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  headerAction?: ReactNode;
  children: ReactNode;
  maxHeightRatio?: number;
  testID?: string;
}

const SHEET_DISMISS_DRAG_Y = 72;
const SHEET_DISMISS_VEL_Y = 0.65;

/**
 * Accessible opaque bottom sheet (28dp top radius, drag handle with swipe-to-dismiss,
 * 20dp header margin, scrimModal backdrop, hardware-back support, zero blur per UI_UX_BRIEF §11.5).
 */
export function BottomSheet({
  visible,
  onClose,
  title,
  headerAction,
  children,
  maxHeightRatio = 0.85,
  testID = 'bottom-sheet',
}: BottomSheetProps): React.JSX.Element | null {
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useWindowDimensions();
  const { colors, elevation, fontsLoaded, motion, radii, spacing } = useTheme();
  const translateY = useRef(new Animated.Value(visible ? 0 : 40)).current;
  const maxHeight = Math.round(windowHeight * maxHeightRatio);
  const useNativeDriver = Platform.OS !== 'web';
  const closingRef = useRef(false);

  const animateSwipeClose = useCallback(() => {
    if (closingRef.current) return;
    closingRef.current = true;
    Animated.timing(translateY, {
      toValue: 360,
      duration: 180,
      useNativeDriver,
    }).start(() => {
      closingRef.current = false;
      onClose();
    });
  }, [onClose, translateY, useNativeDriver]);

  useEffect(() => {
    if (!visible) {
      closingRef.current = false;
      return;
    }

    const duration = motion.getDuration('surfaceEnter');
    if (duration === 0) {
      translateY.setValue(0);
      return;
    }

    translateY.setValue(48);
    Animated.timing(translateY, {
      toValue: 0,
      duration,
      easing: motion.easing.surfaceEnter,
      useNativeDriver,
    }).start();
  }, [visible, motion, translateY, useNativeDriver]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gesture) =>
          gesture.dy > 6 && Math.abs(gesture.dy) > Math.abs(gesture.dx),
        onPanResponderMove: (_, gesture) => {
          translateY.setValue(Math.max(0, gesture.dy));
        },
        onPanResponderRelease: (_, gesture) => {
          if (gesture.dy > SHEET_DISMISS_DRAG_Y || gesture.vy > SHEET_DISMISS_VEL_Y) {
            animateSwipeClose();
          } else {
            Animated.spring(translateY, {
              toValue: 0,
              bounciness: 5,
              useNativeDriver,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.spring(translateY, {
            toValue: 0,
            bounciness: 5,
            useNativeDriver,
          }).start();
        },
      }),
    [animateSwipeClose, translateY, useNativeDriver],
  );

  if (!visible) {
    return null;
  }

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlayRoot}
      >
        <Pressable
          accessible
          accessibilityRole="button"
          accessibilityLabel={`Dismiss ${title}`}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrimModal }]}
          testID={`${testID}-backdrop`}
        />

        <Animated.View
          accessibilityViewIsModal
          style={[
            styles.sheet,
            elevation.level3,
            {
              maxHeight,
              borderTopLeftRadius: radii['2xl'],
              borderTopRightRadius: radii['2xl'],
              backgroundColor: colors.surfaceContainerLowest,
              borderTopColor: colors.outlineVariant,
              paddingBottom: Math.max(insets.bottom, 16),
              transform: [{ translateY }],
            },
          ]}
          testID={testID}
        >
          <View {...panResponder.panHandlers} style={styles.dragZone}>
            <View
              style={[
                styles.dragHandle,
                { backgroundColor: colors.outlineVariant, borderRadius: radii.full },
              ]}
            />

            <View style={[styles.header, { paddingHorizontal: spacing.sheetHeaderHorizontal }]}>
              <Text
                allowFontScaling
                maxFontSizeMultiplier={1.3}
                accessibilityRole="header"
                style={[
                  getTextStyle('headline-md', fontsLoaded),
                  styles.title,
                  { color: colors.onSurface },
                ]}
              >
                {title}
              </Text>

              <View style={styles.headerRight}>
                {headerAction}
                <IconButton
                  iconName="close"
                  accessibilityLabel={`Close ${title}`}
                  size="compact"
                  surface="neutral"
                  onPress={onClose}
                  testID={`${testID}-close`}
                />
              </View>
            </View>
          </View>

          <View style={[styles.body, { paddingHorizontal: spacing.sheetHeaderHorizontal }]}>
            {children}
          </View>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlayRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    width: '100%',
    borderTopWidth: 1,
    paddingTop: 12,
    gap: 16,
  },
  dragZone: {
    gap: 14,
  },
  dragHandle: {
    width: 40,
    height: 4,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    flex: 1,
    flexShrink: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  body: {
    flexShrink: 1,
    gap: 12,
  },
});
