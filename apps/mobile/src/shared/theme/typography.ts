import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
  InstrumentSans_700Bold,
} from '@expo-google-fonts/instrument-sans';
import { Sora_600SemiBold, Sora_700Bold } from '@expo-google-fonts/sora';
import { SpaceMono_400Regular, SpaceMono_700Bold } from '@expo-google-fonts/space-mono';
import { Platform, type TextStyle } from 'react-native';

/**
 * SIL OFL Google Fonts bundled via @expo-google-fonts/* and loaded before splash dismissal.
 */
export const EXTROLY_FONTS = {
  Sora_600SemiBold,
  Sora_700Bold,
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
  InstrumentSans_700Bold,
  SpaceMono_400Regular,
  SpaceMono_700Bold,
} as const;

export type ExtrolyFontKey = keyof typeof EXTROLY_FONTS;

export const FALLBACK_FONT_FAMILIES = {
  sans: Platform.select({ ios: 'System', android: 'sans-serif', default: 'System' }),
  mono: Platform.select({ ios: 'Menlo', android: 'monospace', default: 'monospace' }),
} as const;

export type TextTokenName =
  | 'display-lg'
  | 'display-lg-mobile'
  | 'headline-lg'
  | 'headline-md'
  | 'headline-sm'
  | 'title-md'
  | 'title-sm'
  | 'body-md'
  | 'body-sm'
  | 'label-lg'
  | 'label-md'
  | 'label-sm'
  | 'mono-sm';

export interface TypographyStyleSpec extends TextStyle {
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  letterSpacing: number;
  includeFontPadding?: boolean;
}

const androidBaseStyle: Pick<TextStyle, 'includeFontPadding'> =
  Platform.OS === 'android' ? { includeFontPadding: false } : {};

export const TABULAR_NUMS_STYLE: Pick<TextStyle, 'fontVariant'> = {
  fontVariant: ['tabular-nums'],
};

/**
 * Complete 13-token EXTROLY typographic scale matching UI_UX_BRIEF §8.2 & extroly_design_system.md.
 */
export const typography: Record<TextTokenName, TypographyStyleSpec> = {
  'display-lg': {
    fontFamily: 'Sora_700Bold',
    fontSize: 36,
    lineHeight: 42,
    letterSpacing: -0.75,
    ...androidBaseStyle,
  },
  'display-lg-mobile': {
    fontFamily: 'Sora_700Bold',
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.5,
    ...androidBaseStyle,
  },
  'headline-lg': {
    fontFamily: 'Sora_700Bold',
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.4,
    ...androidBaseStyle,
  },
  'headline-md': {
    fontFamily: 'Sora_700Bold',
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.3,
    ...androidBaseStyle,
  },
  'headline-sm': {
    fontFamily: 'Sora_600SemiBold',
    fontSize: 17,
    lineHeight: 22,
    letterSpacing: -0.2,
    ...androidBaseStyle,
  },
  'title-md': {
    fontFamily: 'InstrumentSans_600SemiBold',
    fontSize: 16,
    lineHeight: 22,
    letterSpacing: 0,
    ...androidBaseStyle,
  },
  'title-sm': {
    fontFamily: 'InstrumentSans_600SemiBold',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0,
    ...androidBaseStyle,
  },
  'body-md': {
    fontFamily: 'InstrumentSans_400Regular',
    fontSize: 14,
    lineHeight: 20,
    letterSpacing: 0,
    ...androidBaseStyle,
  },
  'body-sm': {
    fontFamily: 'InstrumentSans_400Regular',
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0,
    ...androidBaseStyle,
  },
  'label-lg': {
    fontFamily: 'InstrumentSans_600SemiBold',
    fontSize: 14,
    lineHeight: 18,
    letterSpacing: 0.1,
    ...androidBaseStyle,
  },
  'label-md': {
    fontFamily: 'InstrumentSans_600SemiBold',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.2,
    ...androidBaseStyle,
  },
  'label-sm': {
    fontFamily: 'InstrumentSans_500Medium',
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.3,
    ...androidBaseStyle,
  },
  'mono-sm': {
    fontFamily: 'SpaceMono_400Regular',
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0,
    fontVariant: ['tabular-nums'],
    ...androidBaseStyle,
  },
};

/** Resolve typography preset with graceful fallback when bundled fonts have not loaded. */
export function getTextStyle(token: TextTokenName, fontsLoaded = true): TypographyStyleSpec {
  const base = typography[token];
  if (fontsLoaded) {
    return base;
  }

  return {
    ...base,
    fontFamily: token === 'mono-sm' ? FALLBACK_FONT_FAMILIES.mono : FALLBACK_FONT_FAMILIES.sans,
  };
}

export interface InrCurrencyParts {
  symbol: string;
  amount: string;
  symbolFontFamily: string;
  amountFontFamily: string;
}

/**
 * Split Indian Rupee (`₹`) glyph from numeric digits so UI components can render `₹` in
 * Instrument Sans while keeping tabular digits in Space Mono (UI_UX_BRIEF §8.1 / §22 #6).
 */
export function formatInrParts(amountInr: number, fontsLoaded = true): InrCurrencyParts {
  const formattedDigits = Math.max(0, Math.round(amountInr)).toLocaleString('en-IN');
  return {
    symbol: '₹',
    amount: formattedDigits,
    symbolFontFamily: fontsLoaded ? 'InstrumentSans_600SemiBold' : FALLBACK_FONT_FAMILIES.sans,
    amountFontFamily: fontsLoaded ? 'SpaceMono_700Bold' : FALLBACK_FONT_FAMILIES.mono,
  };
}
