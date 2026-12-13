import React from 'react';
import { Stack } from 'expo-router';

export const unstable_settings = {
  anchor: 'step-1',
};

export default function CreateActivityModalLayout(): React.JSX.Element {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="step-1" />
      <Stack.Screen name="step-2" />
      <Stack.Screen name="step-3" />
      <Stack.Screen name="preview" />
    </Stack>
  );
}
