import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Rect } from 'react-native-svg';
import { useTheme } from '../../../shared/theme';

const GRID = 21;

function hashPayload(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function isFinderCell(row: number, col: number): 'outer' | 'inner' | 'gap' | null {
  const inBox = (r0: number, c0: number) => {
    const dr = row - r0;
    const dc = col - c0;
    if (dr < 0 || dr > 6 || dc < 0 || dc > 6) return null;
    if (dr === 0 || dr === 6 || dc === 0 || dc === 6) return 'outer' as const;
    if (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4) return 'inner' as const;
    return 'gap' as const;
  };
  return inBox(0, 0) ?? inBox(0, GRID - 7) ?? inBox(GRID - 7, 0);
}

/**
 * Deterministic crisp vector QR-style matrix badge rendered cleanly with theme tokens.
 */
export function QrMatrixCard({
  payload,
  size = 168,
}: {
  payload: string;
  size?: number;
}): React.JSX.Element {
  const { colors, radii } = useTheme();
  const cellSize = size / GRID;

  const filledCells = useMemo(() => {
    const cells: { row: number; col: number }[] = [];
    let seed = hashPayload(payload);
    for (let row = 0; row < GRID; row += 1) {
      for (let col = 0; col < GRID; col += 1) {
        const finder = isFinderCell(row, col);
        if (finder === 'outer' || finder === 'inner') {
          cells.push({ row, col });
        } else if (finder === null) {
          seed = Math.imul(seed ^ (row * 31 + col * 17), 1664525) + 1013904223;
          if ((seed >>> 28) % 2 === 0) {
            cells.push({ row, col });
          }
        }
      }
    }
    return cells;
  }, [payload]);

  return (
    <View
      style={[
        styles.frame,
        {
          backgroundColor: colors.surfaceContainerLowest,
          borderColor: colors.outlineVariant,
          borderRadius: radii.xl,
        },
      ]}
      accessibilityLabel="QR code pass"
    >
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {filledCells.map((cell) => (
          <Rect
            key={`${cell.row}-${cell.col}`}
            x={cell.col * cellSize}
            y={cell.row * cellSize}
            width={cellSize - 0.35}
            height={cellSize - 0.35}
            rx={1.5}
            fill={colors.onSurface}
          />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    padding: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
});
