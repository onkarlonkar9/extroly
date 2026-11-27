import React from 'react';
import { View } from 'react-native';

/**
 * Empty placeholder required by Expo Router for Tab 3.
 * Navigation is intercepted in app/(tabs)/_layout.tsx to open /activities/create/step-1 cleanly.
 */
export default function CreateTriggerPlaceholder(): React.JSX.Element {
  return <View testID="create-trigger-placeholder" />;
}
