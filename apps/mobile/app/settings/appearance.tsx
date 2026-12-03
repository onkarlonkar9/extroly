import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon, Button, TopAppHeader, type AppIconName } from '../../src/shared/components';
import { useToastStore } from '../../src/shared/store/toastStore';
import { getTextStyle, useTheme, type AppearancePreference } from '../../src/shared/theme';

const OPTIONS: ReadonlyArray<{
  key: AppearancePreference;
  title: string;
  subtitle: string;
  icon: AppIconName;
}> = [
  {
    key: 'light',
    title: 'Light',
    subtitle: 'Crisp ice-blue surfaces',
    icon: 'light_mode',
  },
  {
    key: 'dark',
    title: 'Dark',
    subtitle: 'Low-glare night theme',
    icon: 'dark_mode',
  },
  {
    key: 'system',
    title: 'Match system',
    subtitle: 'Follows your device settings',
    icon: 'contrast',
  },
];

export default function AppearanceSettingsScreen(): React.JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, fontsLoaded, preference, setPreference, radii } = useTheme();
  const showToast = useToastStore((state) => state.showToast);
  const [draft, setDraft] = useState<AppearancePreference>(preference);
  const [saving, setSaving] = useState(false);

  const saveAppearance = async () => {
    setSaving(true);
    try {
      await setPreference(draft);
      showToast({ message: `Appearance updated to ${draft === 'system' ? 'Match system' : draft}.` });
      if (router.canGoBack()) router.back();
      else router.replace('/settings' as Href);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View
      style={[styles.root, { backgroundColor: colors.surfaceContainerLowest }]}
      testID="screen-appearance-settings"
    >
      <TopAppHeader
        variant="stickyBar"
        title="Appearance"
        onBackPress={() => (router.canGoBack() ? router.back() : router.replace('/settings' as Href))}
      />

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {OPTIONS.map((option) => {
          const selected = draft === option.key;
          return (
            <Pressable
              key={option.key}
              accessible
              accessibilityRole="radio"
              accessibilityLabel={option.title}
              accessibilityState={{ selected }}
              onPress={() => {
                setDraft(option.key);
                void setPreference(option.key);
              }}
              style={({ pressed }) => [
                styles.optionCard,
                {
                  borderRadius: radii.xl,
                  backgroundColor: pressed ? colors.surfaceVariant : colors.surfaceContainerLow,
                  borderColor: selected ? colors.primary : colors.outlineVariant,
                },
              ]}
              testID={`appearance-option-${option.key}`}
            >
              <View style={styles.optionCopy}>
                <AppIcon
                  name={option.icon}
                  size={22}
                  color={selected ? colors.primary : colors.onSurfaceVariant}
                />
                <View style={styles.optionText}>
                  <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
                    {option.title}
                  </Text>
                  <Text
                    style={[
                      getTextStyle('body-sm', fontsLoaded),
                      { color: colors.onSurfaceVariant },
                    ]}
                  >
                    {option.subtitle}
                  </Text>
                </View>
              </View>
              <View
                style={[
                  styles.radioOuter,
                  {
                    borderColor: selected ? colors.primary : colors.outline,
                    borderWidth: selected ? 5 : 2,
                    backgroundColor: colors.surfaceContainerLowest,
                  },
                ]}
              />
            </Pressable>
          );
        })}
      </ScrollView>

      <View
        style={[
          styles.footer,
          {
            paddingBottom: Math.max(insets.bottom, 16),
            borderTopColor: colors.outlineVariant,
            backgroundColor: colors.surfaceContainerLowest,
          },
        ]}
      >
        <Button
          label="Save appearance"
          fullWidth
          loading={saving}
          onPress={() => void saveAppearance()}
          testID="appearance-save-button"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 16, gap: 12 },
  optionCard: {
    borderWidth: 1,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  optionCopy: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  optionText: { flex: 1, gap: 2 },
  radioOuter: { width: 20, height: 20, borderRadius: 10 },
  footer: { paddingHorizontal: 16, paddingTop: 12, borderTopWidth: 1 },
});
