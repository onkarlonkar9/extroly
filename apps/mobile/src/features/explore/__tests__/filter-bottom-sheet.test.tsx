import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { FilterBottomSheet } from '../../../shared/components/FilterBottomSheet';
import { SortBottomSheet } from '../../../shared/components/SortBottomSheet';
import { DEFAULT_EXPLORE_FILTERS } from '../../../shared/models/explore';
import { ThemeProvider } from '../../../shared/theme';

function TestHost({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 360, height: 640 },
        insets: { top: 24, left: 0, right: 0, bottom: 16 },
      }}
    >
      <ThemeProvider fontsLoaded>{children}</ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('FilterBottomSheet', () => {
  it('renders all filter categories, presets, distances, cost, and vibe options', async () => {
    await render(
      <TestHost>
        <FilterBottomSheet
          visible
          filters={DEFAULT_EXPLORE_FILTERS}
          matchingCount={5}
          onClose={jest.fn()}
          onApply={jest.fn()}
        />
      </TestHost>,
    );

    const expectedTestIds = [
      'filter-category-all',
      'filter-category-wellness',
      'filter-category-cafes',
      'filter-category-sports',
      'filter-category-outdoors',
      'filter-category-board-games',
      'filter-category-creative',
      'filter-category-books-film',
      'filter-category-tech-social',
      'filter-date-any',
      'filter-date-today',
      'filter-date-tonight',
      'filter-date-tomorrow',
      'filter-date-weekend',
      'filter-date-custom',
      'filter-distance-2',
      'filter-distance-5',
      'filter-distance-10',
      'filter-distance-15',
      'filter-distance-city',
      'filter-match-interests',
      'filter-cost-all',
      'filter-cost-free',
      'filter-cost-shared',
      'filter-vibe-beginner_friendly',
      'filter-vibe-alcohol_free',
      'filter-vibe-pet_friendly',
      'filter-vibe-women_only',
    ];

    for (const id of expectedTestIds) {
      expect(screen.getByTestId(id)).toBeTruthy();
    }

    expect(screen.getByText('Show 5 matching plans')).toBeTruthy();
  });

  it('stages changes, resets to defaults, and applies updated filters', async () => {
    const onApply = jest.fn();
    const onClose = jest.fn();

    await render(
      <TestHost>
        <FilterBottomSheet
          visible
          filters={DEFAULT_EXPLORE_FILTERS}
          matchingCount={5}
          onClose={onClose}
          onApply={onApply}
        />
      </TestHost>,
    );

    await fireEvent.press(screen.getByTestId('filter-category-board-games'));
    await fireEvent.press(screen.getByTestId('filter-distance-15'));
    await fireEvent.press(screen.getByTestId('filter-vibe-beginner_friendly'));
    await fireEvent.press(screen.getByTestId('filter-match-interests'));
    await fireEvent.press(screen.getByTestId('filter-cost-free'));

    expect(screen.getByText('Apply filters')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('explore-filter-apply'));
    expect(onApply).toHaveBeenCalledWith({
      ...DEFAULT_EXPLORE_FILTERS,
      categorySlug: 'board-games',
      dateWindow: 'any',
      fromDate: undefined,
      toDate: undefined,
      radiusKm: '15',
      matchInterests: true,
      costType: 'free',
      vibe: ['beginner_friendly'],
    });
    expect(onClose).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByTestId('explore-filter-reset'));
    expect(screen.getByText('Show 5 matching plans')).toBeTruthy();
  });

  it('validates custom date range ordering before enabling apply', async () => {
    const onApply = jest.fn();

    await render(
      <TestHost>
        <FilterBottomSheet
          visible
          filters={DEFAULT_EXPLORE_FILTERS}
          matchingCount={3}
          onClose={jest.fn()}
          onApply={onApply}
        />
      </TestHost>,
    );

    await fireEvent.press(screen.getByTestId('filter-date-custom'));

    const fromInput = screen.getByTestId('explore-filter-from-date');
    const toInput = screen.getByTestId('explore-filter-to-date');

    await fireEvent.changeText(fromInput, '2026-12-25');
    await fireEvent.changeText(toInput, '2026-12-20');

    const applyButton = screen.getByTestId('explore-filter-apply');
    expect(applyButton.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(applyButton);
    expect(onApply).not.toHaveBeenCalled();

    await fireEvent.changeText(fromInput, '2026-12-19');
    await fireEvent.changeText(toInput, '2026-12-25');
    await fireEvent.press(screen.getByTestId('explore-filter-apply'));

    expect(onApply).toHaveBeenCalledWith(
      expect.objectContaining({
        dateWindow: 'custom',
        fromDate: '2026-12-19',
        toDate: '2026-12-25',
      }),
    );
  });
});

describe('SortBottomSheet', () => {
  it('renders all 6 sort options and selects one on press', async () => {
    const onSelect = jest.fn();
    const onClose = jest.fn();

    await render(
      <TestHost>
        <SortBottomSheet
          visible
          selectedSort="recommended"
          onSelect={onSelect}
          onClose={onClose}
        />
      </TestHost>,
    );

    const sortTestIds = [
      'explore-sort-recommended',
      'explore-sort-nearest',
      'explore-sort-soonest',
      'explore-sort-newest',
      'explore-sort-popular',
      'explore-sort-filling_fast',
    ];

    for (const id of sortTestIds) {
      expect(screen.getByTestId(id)).toBeTruthy();
    }

    await fireEvent.press(screen.getByTestId('explore-sort-nearest'));
    expect(onSelect).toHaveBeenCalledWith('nearest');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
