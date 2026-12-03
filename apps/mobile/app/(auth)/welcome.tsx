import React, { useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ScrollViewInstance,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, EditorialIllustration, ExtrolyBrandMark } from '../../src/shared/components';
import type { IllustrationKey } from '../../src/shared/assets/illustrations';
import { getTextStyle, useTheme } from '../../src/shared/theme';

const FIRST_SLIDE = {
  title: "Pune's curated way to meet up.",
  description: 'Join small, curated local plans & communities across Pune — friendships first, public venues only.',
  illustration: 'welcome_activity_first',
} satisfies { title: string; description: string; illustration: IllustrationKey };

const SLIDES: { title: string; description: string; illustration: IllustrationKey }[] = [
  FIRST_SLIDE,
  {
    title: 'Find your people nearby',
    description:
      'Meet locals through shared hobbies and good plans. Extroly is for friendships, not dating.',
    illustration: 'welcome_local_circle',
  },
  {
    title: 'Keep meetups safe and public',
    description: 'Plans happen at public venues, with clear details and control over your profile.',
    illustration: 'welcome_safe_public',
  },
];

export default function WelcomeScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const { colors, fontsLoaded, radii } = useTheme();
  const [activeIndex, setActiveIndex] = useState(0);
  const pagerRef = useRef<ScrollViewInstance>(null);
  const visualHeight = Math.min(Math.max(height * 0.43, 270), 370);
  const activeSlide = SLIDES[activeIndex] ?? FIRST_SLIDE;

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    setActiveIndex(
      Math.max(
        0,
        Math.min(SLIDES.length - 1, Math.round(event.nativeEvent.contentOffset.x / width)),
      ),
    );
  };

  const skipToLastSlide = () => {
    pagerRef.current?.scrollTo({ x: width * (SLIDES.length - 1), animated: true });
    setActiveIndex(SLIDES.length - 1);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]} testID="screen-SCR-AUTH-02">
      <View style={[styles.visual, { height: visualHeight, paddingTop: insets.top + 12 }]}>
        <View style={styles.topBar}>
          <View
            style={[
              styles.brandPill,
              { backgroundColor: colors.surfaceContainerLowest, borderRadius: radii.full },
            ]}
          >
            <ExtrolyBrandMark size={28} />
            <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.onSurface }]}>
              EXTROLY
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Skip to the last welcome slide"
            hitSlop={{ top: 2, bottom: 2 }}
            onPress={skipToLastSlide}
            style={styles.skip}
          >
            <Text style={[getTextStyle('label-lg', fontsLoaded), { color: colors.primary }]}>
              Skip
            </Text>
          </Pressable>
        </View>

        <ScrollView
          ref={pagerRef}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onMomentumScrollEnd={handleScroll}
          accessibilityLabel="Welcome slides"
          testID="welcome-carousel"
        >
          {SLIDES.map((slide, index) => (
            <View key={slide.illustration} style={[styles.slide, { width, paddingHorizontal: 16 }]}>
              <EditorialIllustration
                name={slide.illustration}
                width={Math.min(width - 32, 520)}
                height={Math.max(180, visualHeight - 100)}
                borderRadius={22}
                style={styles.slideArt}
              />
              <Text
                accessibilityLabel={`Slide ${index + 1} of ${SLIDES.length}: ${slide.title}`}
                style={styles.slideAccessibilityLabel}
              />
            </View>
          ))}
        </ScrollView>

        <View style={styles.pagination} accessibilityLabel={`Slide ${activeIndex + 1} of 3`}>
          {SLIDES.map((slide, index) => (
            <Pressable
              key={slide.illustration}
              accessible
              accessibilityRole="button"
              accessibilityLabel={`Go to slide ${index + 1}: ${['Activity-First', 'Find Your People', 'Safe & Public'][index]}`}
              accessibilityState={{ selected: activeIndex === index }}
              onPress={() => {
                pagerRef.current?.scrollTo({ x: width * index, animated: true });
                setActiveIndex(index);
              }}
              style={styles.dotHit}
            >
              <View
                style={[
                  styles.dot,
                  {
                    width: activeIndex === index ? 20 : 6,
                    backgroundColor:
                      activeIndex === index ? colors.primaryContainer : colors.outlineVariant,
                    borderRadius: radii.full,
                  },
                ]}
              />
            </Pressable>
          ))}
        </View>
      </View>

      <View
        style={[
          styles.footer,
          {
            backgroundColor: colors.surfaceContainerLowest,
            borderTopLeftRadius: radii['2xl'],
            borderTopRightRadius: radii['2xl'],
          },
        ]}
      >
        <Text
          accessibilityRole="header"
          style={[getTextStyle('headline-lg', fontsLoaded), { color: colors.onSurface }]}
        >
          {activeSlide.title}
        </Text>
        <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          {activeSlide.description}
        </Text>
        <View style={styles.actions}>
          <Button
            label="Get started"
            fullWidth
            onPress={() => router.push('/(auth)/sign-up')}
            testID="welcome-get-started"
          />
          <Button
            label="I already have an account"
            variant="secondary"
            fullWidth
            onPress={() => router.push('/(auth)/sign-in')}
            testID="welcome-sign-in"
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  visual: { overflow: 'hidden', gap: 14 },
  topBar: {
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandPill: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  skip: { minWidth: 48, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  slide: { gap: 8, alignItems: 'center' },
  slideArt: { maxWidth: '100%' },
  slideAccessibilityLabel: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  pagination: {
    height: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  dotHit: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  dot: { height: 6 },
  footer: {
    flex: 1,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    marginTop: -20,
    paddingTop: 28,
    paddingHorizontal: 16,
    paddingBottom: 24,
    gap: 10,
  },
  actions: { marginTop: 'auto', gap: 12 },
});
