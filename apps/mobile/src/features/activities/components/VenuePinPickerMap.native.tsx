import React from 'react';
import { VenuePinPickerMapFallback } from './VenuePinPickerMapFallback';

// Mapbox native module requires a Development Build with expo-dev-client
// In Expo Go, we use the fallback component instead
export function VenuePinPickerMap({
  latitude,
  longitude,
  onChange,
}: {
  latitude: number;
  longitude: number;
  onChange: (latitude: number, longitude: number) => void;
}): React.JSX.Element {
  return (
    <VenuePinPickerMapFallback latitude={latitude} longitude={longitude} onChange={onChange} />
  );
}
