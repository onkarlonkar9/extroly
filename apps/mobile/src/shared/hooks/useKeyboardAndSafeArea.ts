import { Platform } from 'react-native';
import { useSafeAreaInsets, type EdgeInsets } from 'react-native-safe-area-context';

export interface KeyboardAndSafeAreaOptions {
  /** Extra vertical offset added on iOS when rendered below a native header. */
  headerOffset?: number;
}

export interface KeyboardAndSafeAreaResult {
  insets: EdgeInsets;
  keyboardAvoidingBehavior: 'padding' | 'height';
  keyboardVerticalOffset: number;
  /** Minimum bottom padding clearing the 64dp bottom tab bar + protruding Create button. */
  tabScrollPaddingBottom: number;
  /** Bottom padding for sticky bottom CTA bars on pushed child screens. */
  stickyFooterPaddingBottom: number;
  /** ScrollView bottom clearance when a 72dp sticky CTA footer sits above insets.bottom. */
  stickyScrollPaddingBottom: number;
  topHeaderPaddingTop: number;
}

/**
 * Standardize iOS/Android safe-area insets, bottom clearances (UI_UX_BRIEF §9.2),
 * and KeyboardAvoidingView configuration across screens.
 */
export function useKeyboardAndSafeArea(
  options: KeyboardAndSafeAreaOptions = {},
): KeyboardAndSafeAreaResult {
  const insets = useSafeAreaInsets();
  const { headerOffset = 0 } = options;
  const safeBottom = Math.max(insets.bottom, 12);

  return {
    insets,
    keyboardAvoidingBehavior: Platform.OS === 'ios' ? 'padding' : 'height',
    keyboardVerticalOffset: Platform.OS === 'ios' ? insets.top + headerOffset : 0,
    tabScrollPaddingBottom: safeBottom + 84,
    stickyFooterPaddingBottom: safeBottom,
    stickyScrollPaddingBottom: safeBottom + 88,
    topHeaderPaddingTop: insets.top + 12,
  };
}
