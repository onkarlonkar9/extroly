import React from 'react';
import { AccessibilityInfo, StyleSheet, Text } from 'react-native';
import { render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { AppIcon, APP_ICON_NAMES } from '../../components/AppIcon';
import { EditorialIllustration } from '../../components/EditorialIllustration';
import { ExtrolyBrandMark } from '../../components/ExtrolyBrandMark';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import {
  EDITORIAL_ILLUSTRATIONS,
  resolveCategoryCoverIllustration,
  type CategoryIllustrationSlug,
} from '../../assets/illustrations';
import {
  EXTROLY_FONTS,
  ThemeProvider,
  calculateContrastRatio,
  darkColors,
  formatInrParts,
  getMotionDuration,
  getTextStyle,
  lightColors,
  motionDurations,
  radii,
  spacing,
  typography,
  useTheme,
  type TextTokenName,
} from '../index';

describe('TASK-004 EXTROLY Design System, WCAG Contrast, Typography & SVG Assets', () => {
  it('exports UI_UX_BRIEF-corrected Light & Dark color tokens without invalid text defaults', () => {
    // Audited token corrections from UI_UX_BRIEF §7.1
    expect(lightColors.surface).toBe('#F6FAFE');
    expect(lightColors.surfaceContainerLowest).toBe('#FFFFFF');
    expect(lightColors.surfaceContainer).toBe('#EAEEF2');
    expect(lightColors.surfaceVariant).toBe('#E0E1F4');
    expect(lightColors.primary).toBe('#0037B0');
    expect(lightColors.primaryContainer).toBe('#1D4ED8');
    expect(lightColors.secondary).toBe('#00677F');
    expect(lightColors.outline).toBe('#747686');

    expect(darkColors.surface).toBe('#0F1417');
    expect(darkColors.surfaceContainerLowest).toBe('#0A0F12');
    expect(darkColors.primary).toBe('#B7C4FF');
    expect(darkColors.secondary).toBe('#80D2EE');
  });

  it('verifies WCAG 2.1 AA contrast (>= 4.5:1) across all foreground/background token pairs', () => {
    const aaTextPairs: Array<[string, string, string]> = [
      [
        'onSurface on surfaceContainerLowest',
        lightColors.onSurface,
        lightColors.surfaceContainerLowest,
      ],
      ['onSurface on surface', lightColors.onSurface, lightColors.surface],
      ['onSurfaceVariant on surface', lightColors.onSurfaceVariant, lightColors.surface],
      [
        'onSurfaceVariant on surfaceContainerLow',
        lightColors.onSurfaceVariant,
        lightColors.surfaceContainerLow,
      ],
      [
        'primary on surfaceContainerLowest',
        lightColors.primary,
        lightColors.surfaceContainerLowest,
      ],
      ['primary on surfaceContainerLow', lightColors.primary, lightColors.surfaceContainerLow],
      ['onPrimary on primaryContainer', lightColors.onPrimary, lightColors.primaryContainer],
      [
        'secondary on surfaceContainerLowest',
        lightColors.secondary,
        lightColors.surfaceContainerLowest,
      ],
      [
        'onSecondaryContainer on secondaryContainer',
        lightColors.onSecondaryContainer,
        lightColors.secondaryContainer,
      ],
      [
        'tertiary on surfaceContainerLowest',
        lightColors.tertiary,
        lightColors.surfaceContainerLowest,
      ],
      ['error on surfaceContainerLowest', lightColors.error, lightColors.surfaceContainerLowest],
      [
        'onErrorContainer on errorContainer',
        lightColors.onErrorContainer,
        lightColors.errorContainer,
      ],
      [
        'success on surfaceContainerLowest',
        lightColors.success,
        lightColors.surfaceContainerLowest,
      ],
      [
        'onSuccessContainer on successContainer',
        lightColors.onSuccessContainer,
        lightColors.successContainer,
      ],
      [
        'warning on surfaceContainerLowest',
        lightColors.warning,
        lightColors.surfaceContainerLowest,
      ],
      [
        'onWarningContainer on warningContainer',
        lightColors.onWarningContainer,
        lightColors.warningContainer,
      ],
      [
        'inverseOnSurface on inverseSurface',
        lightColors.inverseOnSurface,
        lightColors.inverseSurface,
      ],
      ['dark onSurface on dark surface', darkColors.onSurface, darkColors.surface],
      ['dark onSurfaceVariant on dark surface', darkColors.onSurfaceVariant, darkColors.surface],
      [
        'dark primary on dark surfaceContainerLow',
        darkColors.primary,
        darkColors.surfaceContainerLow,
      ],
    ];

    for (const [, fg, bg] of aaTextPairs) {
      expect(calculateContrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5);
    }

    // Confirm why UI_UX_BRIEF §18.1 restricts `outline` (#747686) to borders/disabled UI only:
    expect(calculateContrastRatio(lightColors.outline, lightColors.surface)).toBeLessThan(4.5);
    expect(calculateContrastRatio(lightColors.outline, lightColors.surface)).toBeGreaterThanOrEqual(
      3.0,
    );
  });

  it('defines all 13 typography presets, Google Font bindings, fallbacks, and INR Rupee split', () => {
    const expectedTokens: TextTokenName[] = [
      'display-lg',
      'display-lg-mobile',
      'headline-lg',
      'headline-md',
      'headline-sm',
      'title-md',
      'title-sm',
      'body-md',
      'body-sm',
      'label-lg',
      'label-md',
      'label-sm',
      'mono-sm',
    ];

    expect(Object.keys(typography)).toHaveLength(13);
    for (const key of expectedTokens) {
      expect(typography[key]).toBeDefined();
    }

    expect(typography['display-lg'].fontSize).toBe(36);
    expect(typography['display-lg-mobile'].fontSize).toBe(28);
    expect(typography['headline-sm'].fontSize).toBe(17);
    expect(typography['mono-sm'].fontVariant).toEqual(['tabular-nums']);
    expect(Object.keys(EXTROLY_FONTS)).toHaveLength(8);

    const fallbackMono = getTextStyle('mono-sm', false);
    const fallbackBody = getTextStyle('body-md', false);
    expect(fallbackMono.fontFamily).not.toBe('SpaceMono_400Regular');
    expect(fallbackBody.fontFamily).not.toBe('InstrumentSans_400Regular');

    const rupee = formatInrParts(1250, true);
    expect(rupee.symbol).toBe('₹');
    expect(rupee.amount).toBe('1,250');
    expect(rupee.symbolFontFamily).toBe('InstrumentSans_600SemiBold');
    expect(rupee.amountFontFamily).toBe('SpaceMono_700Bold');
  });

  it('exports exact spacing, 7 radii tokens, motion timings, and respects OS reduced motion', async () => {
    expect(spacing.gutterXs).toBe(4);
    expect(spacing.pageMargin).toBe(16);
    expect(spacing.tabScrollBottomClearance).toBe(96);
    expect(spacing.stickyScrollBottomClearance).toBe(100);

    expect(radii).toEqual({
      sm: 8,
      default: 12,
      md: 14,
      lg: 16,
      xl: 20,
      '2xl': 28,
      full: 9999,
    });

    expect(motionDurations).toEqual({
      stateChange: 100,
      surfaceEnter: 220,
      surfaceExit: 150,
    });
    expect(getMotionDuration('surfaceEnter', false)).toBe(220);
    expect(getMotionDuration('surfaceEnter', true)).toBe(0);

    const reduceSpy = jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(true);
    const addListenerSpy = jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockReturnValue({ remove: jest.fn() } as never);

    const { result } = await renderHook(() => useReducedMotion());
    await waitFor(() => {
      expect(result.current).toBe(true);
    });

    function ThemeConsumer(): React.JSX.Element {
      const theme = useTheme();
      return (
        <Text testID="theme-mode">{`${theme.mode}:${theme.motion.getDuration('surfaceEnter')}`}</Text>
      );
    }

    await render(
      <ThemeProvider fontsLoaded>
        <ThemeConsumer />
      </ThemeProvider>,
    );
    await waitFor(() => {
      expect(screen.getByTestId('theme-mode').props.children).toBe('light:0');
    });

    reduceSpy.mockRestore();
    addListenerSpy.mockRestore();
  });

  it('renders both Stitch-verified ExtrolyBrandMark variants and AppIcon glyphs cleanly', async () => {
    const view = await render(
      <>
        <ExtrolyBrandMark variant="container" size={24} />
        <ExtrolyBrandMark variant="splash" size={46} />
        <AppIcon name="home" size={22} filled color={lightColors.primary} />
        <AppIcon
          name="home"
          size={18}
          filled={false}
          color={lightColors.onSurface}
          testID="app-icon-home-outlined"
        />
        <AppIcon
          name="verified"
          size={18}
          filled
          color={lightColors.secondary}
          accessibilityLabel="Verified Email"
        />
      </>,
    );

    const containerMark = view.getByTestId('extroly-brand-mark-container');
    const splashMark = view.getByTestId('extroly-brand-mark-splash');
    expect(containerMark.props.vbWidth).toBe(32);
    expect(containerMark.props.vbHeight).toBe(32);
    expect(splashMark.props.vbWidth).toBe(32);
    expect(splashMark.props.vbHeight).toBe(32);

    const homeFilled = view.getByTestId('app-icon-home', { includeHiddenElements: true });
    const homeOutlined = view.getByTestId('app-icon-home-outlined', {
      includeHiddenElements: true,
    });
    expect(StyleSheet.flatten(homeFilled.props.style)).toMatchObject({ width: 22, height: 22 });
    expect(StyleSheet.flatten(homeOutlined.props.style)).toMatchObject({ width: 18, height: 18 });
    expect(JSON.stringify(homeFilled.children)).not.toBe(JSON.stringify(homeOutlined.children));

    expect(view.getByLabelText('Verified Email')).toBeTruthy();
    expect(APP_ICON_NAMES).toContain('verified');
    expect(APP_ICON_NAMES).toContain('shield');
    expect(APP_ICON_NAMES).toContain('wifi_off');
  });

  it('covers all 21 local bundled WebP illustrations and BACKEND_SCHEMA_API category cover keys', async () => {
    expect(Object.keys(EDITORIAL_ILLUSTRATIONS)).toHaveLength(21);

    const categorySlugs: CategoryIllustrationSlug[] = [
      'wellness',
      'cafes',
      'sports',
      'outdoors',
      'board-games',
      'creative',
      'books-film',
      'tech-social',
      'sound-bath',
    ];

    for (const slug of categorySlugs) {
      const bySlug = resolveCategoryCoverIllustration(slug);
      const byDbKey = resolveCategoryCoverIllustration(`cover_${slug.replace(/-/g, '_')}`);
      expect(bySlug.key).toBe(byDbKey.key);
      expect(bySlug.assetFile.startsWith('cover-')).toBe(true);
      expect(bySlug.assetFile.endsWith('.webp')).toBe(true);
    }

    const rendered = await render(<EditorialIllustration name="hero_home_pune" height={180} />);
    expect(rendered.getByTestId('illustration-hero_home_pune')).toBeTruthy();
  });
});
