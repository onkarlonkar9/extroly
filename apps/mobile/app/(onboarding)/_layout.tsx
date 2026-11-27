import React from 'react';
import { Stack } from 'expo-router';

export default function OnboardingLayout(): React.JSX.Element {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="about-you" />
      <Stack.Screen name="interests" />
      <Stack.Screen name="neighborhood" />
      <Stack.Screen name="preview" />
    </Stack>
  );
}
