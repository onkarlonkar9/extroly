import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BottomSheet, Button } from '../../../shared/components';
import { getTextStyle, useTheme } from '../../../shared/theme';
import { VenuePinPickerMap } from './VenuePinPickerMap';

export function VenuePinPickerModal({
  visible,
  latitude,
  longitude,
  initialLatitude,
  initialLongitude,
  onClose,
  onSelect,
}: {
  visible: boolean;
  latitude: number | null;
  longitude: number | null;
  initialLatitude: number;
  initialLongitude: number;
  onClose: () => void;
  onSelect: (latitude: number, longitude: number) => void;
}): React.JSX.Element | null {
  const { colors, fontsLoaded } = useTheme();
  const [point, setPoint] = useState({ latitude: initialLatitude, longitude: initialLongitude });
  useEffect(() => {
    if (visible) {
      setPoint({
        latitude: latitude ?? initialLatitude,
        longitude: longitude ?? initialLongitude,
      });
    }
  }, [visible, latitude, longitude, initialLatitude, initialLongitude]);

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Pin the public venue"
      maxHeightRatio={0.88}
    >
      <Text
        style={[
          getTextStyle('body-sm', fontsLoaded),
          { color: colors.onSurfaceVariant, marginBottom: 12 },
        ]}
      >
        Pin a cafe, park entrance, library, or other public meeting place. Never pin a home or
        private address.
      </Text>
      <VenuePinPickerMap
        latitude={point.latitude}
        longitude={point.longitude}
        onChange={(nextLatitude, nextLongitude) =>
          setPoint({ latitude: nextLatitude, longitude: nextLongitude })
        }
      />
      <View style={styles.coords}>
        <Text style={[getTextStyle('mono-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
          {point.latitude.toFixed(5)}, {point.longitude.toFixed(5)}
        </Text>
      </View>
      <Button
        label="Use this public venue pin"
        fullWidth
        onPress={() => {
          onSelect(point.latitude, point.longitude);
          onClose();
        }}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({ coords: { paddingVertical: 12, alignItems: 'center' } });
