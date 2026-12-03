import React from 'react';
import { AccessibilityInfo, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { render, screen, waitFor } from '@testing-library/react-native';
import {
  BottomTabBar,
  CANONICAL_TABS,
  Button,
  FilterChip,
  IconButton,
  SkeletonLoader,
  computeMinimumTouchHitSlop,
} from '../shared/components';
import { ThemeProvider, formatInrParts, lightColors, useTheme } from '../shared/theme';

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

describe('TASK-046 Mobile Accessibility, Theme Tokens, INR Formatting & Reduced Motion', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('keeps Tab 4 as Groups (matching Stitch community HTMLs) and reserves #747686 strictly for non-text outline/onDisabled tokens', () => {
    expect(CANONICAL_TABS.map((tab) => tab.label)).toEqual([
      'Home',
      'Explore',
      'Create',
      'Groups',
      'Profile',
    ]);
    expect(CANONICAL_TABS[3]?.key).toBe('groups');

    expect(lightColors.onSurfaceVariant).not.toBe('#747686');
    expect(lightColors.onSurface).not.toBe('#747686');
    expect(lightColors.outline).toBe('#747686');
  });

  it('guarantees >= 48dp touch hit targets, clean INR currency glyph separation, and dynamic font scaling bounds', async () => {
    expect(computeMinimumTouchHitSlop(32, 48)).toEqual({ top: 8, bottom: 8, left: 8, right: 8 });
    expect(computeMinimumTouchHitSlop(36, 48)).toEqual({ top: 6, bottom: 6, left: 6, right: 6 });
    expect(computeMinimumTouchHitSlop(40, 48)).toEqual({ top: 4, bottom: 4, left: 4, right: 4 });

    const inr = formatInrParts(1250, true);
    expect(inr.symbol).toBe('₹');
    expect(inr.amount).toBe('1,250');
    expect(inr.symbolFontFamily).toBe('InstrumentSans_600SemiBold');
    expect(inr.amountFontFamily).toBe('SpaceMono_700Bold');

    await render(
      <TestHost>
        <IconButton
          iconName="tune"
          size="compact"
          accessibilityLabel="Compact action"
          onPress={jest.fn()}
          testID="audit-compact-icon"
        />
        <Button label="Continue plan" onPress={jest.fn()} testID="audit-button" />
        <FilterChip label="Wellness" selected onPress={jest.fn()} testID="audit-chip" />
        <BottomTabBar activeTab="index" onSelectTab={jest.fn()} groupsBadgeCount={3} />
      </TestHost>,
    );

    const icon = screen.getByTestId('audit-compact-icon');
    expect(icon.props.hitSlop).toEqual({ top: 8, bottom: 8, left: 8, right: 8 });

    const chip = screen.getByTestId('audit-chip');
    expect(chip.props.hitSlop).toEqual({ top: 6, bottom: 6, left: 6, right: 6 });

    const buttonLabel = screen.getByText('Continue plan');
    expect(buttonLabel.props.maxFontSizeMultiplier).toBeLessThanOrEqual(1.35);
    expect(screen.getByText('Groups').props.maxFontSizeMultiplier).toBeLessThanOrEqual(1.35);
  });

  it('respects OS Reduce Motion by collapsing all theme motion durations to 0ms', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);

    function MotionProbe(): React.JSX.Element {
      const { motion } = useTheme();
      return (
        <>
          <Text testID="motion-reduced">{String(motion.reducedMotion)}</Text>
          <Text testID="motion-durations">
            {`${motion.getDuration('stateChange')},${motion.getDuration('surfaceEnter')},${motion.getDuration('surfaceExit')}`}
          </Text>
          <SkeletonLoader count={2} testID="audit-skeleton" />
        </>
      );
    }

    await render(
      <TestHost>
        <MotionProbe />
      </TestHost>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('motion-reduced').props.children).toBe('true');
    });
    expect(screen.getByTestId('motion-durations').props.children).toBe('0,0,0');
    expect(screen.getByTestId('audit-skeleton')).toBeTruthy();
  });
});
