import React from 'react';
import { AccessibilityInfo, Animated, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ThemeProvider } from '../../theme';
import { Avatar, extractInitials } from '../Avatar';
import { AvatarStack } from '../AvatarStack';
import { BottomSheet } from '../BottomSheet';
import { BottomTabBar } from '../BottomTabBar';
import { Button } from '../Button';
import { ConfirmDialog } from '../ConfirmDialog';
import { EmptyState } from '../EmptyState';
import { FilterChip } from '../FilterChip';
import { IconButton, computeMinimumTouchHitSlop } from '../IconButton';
import { OfflineStatusBanner } from '../OfflineStatusBanner';
import { PickerField } from '../PickerField';
import { PillBadge } from '../PillBadge';
import { SearchBar } from '../SearchBar';
import { SectionHeader } from '../SectionHeader';
import { SegmentedTabPills } from '../SegmentedTabPills';
import { SkeletonLoader } from '../SkeletonLoader';
import { StateWrapper } from '../StateWrapper';
import { TextInputField } from '../TextInputField';
import { ToastBanner } from '../ToastBanner';
import { TopAppHeader } from '../TopAppHeader';

function TestHost({ children }: { children: React.ReactNode }): React.JSX.Element {
  return (
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 44, left: 0, right: 0, bottom: 34 },
      }}
    >
      <ThemeProvider fontsLoaded>{children}</ThemeProvider>
    </SafeAreaProvider>
  );
}

describe('TASK-005 Reusable Core UI Component Library', () => {
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('handles Button variants, loading/disabled press suppression, and IconButton >=48dp hitSlop', async () => {
    const onPrimary = jest.fn();
    const onDisabled = jest.fn();
    const onLoading = jest.fn();
    const onIcon = jest.fn();

    expect(computeMinimumTouchHitSlop(32, 48)).toEqual({ top: 8, bottom: 8, left: 8, right: 8 });
    expect(computeMinimumTouchHitSlop(36, 48)).toEqual({ top: 6, bottom: 6, left: 6, right: 6 });
    expect(computeMinimumTouchHitSlop(40, 48)).toEqual({ top: 4, bottom: 4, left: 4, right: 4 });

    await render(
      <TestHost>
        <Button
          label="Join plan · Free"
          variant="leadingIconAnchor"
          onPress={onPrimary}
          testID="btn-leading"
        />
        <Button label="Disabled CTA" disabled onPress={onDisabled} testID="btn-disabled" />
        <Button label="Saving..." loading onPress={onLoading} testID="btn-loading" />
        <Button label="Cancel" variant="destructiveOutline" onPress={jest.fn()} />
        <IconButton
          iconName="bookmark"
          accessibilityLabel="Save plan"
          size="standard"
          onPress={onIcon}
          testID="icon-save"
        />
      </TestHost>,
    );

    await fireEvent.press(screen.getByTestId('btn-leading'));
    expect(onPrimary).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByTestId('btn-disabled'));
    await fireEvent.press(screen.getByTestId('btn-loading'));
    expect(onDisabled).not.toHaveBeenCalled();
    expect(onLoading).not.toHaveBeenCalled();
    expect(screen.getByTestId('btn-disabled').props.accessibilityState).toMatchObject({
      disabled: true,
    });
    expect(screen.getByTestId('btn-loading').props.accessibilityState).toMatchObject({
      disabled: true,
      busy: true,
    });

    const iconBtn = screen.getByTestId('icon-save');
    expect(iconBtn.props.hitSlop).toEqual({ top: 6, bottom: 6, left: 6, right: 6 });
    await fireEvent.press(iconBtn);
    expect(onIcon).toHaveBeenCalledTimes(1);
  });

  it('supports TextInputField password toggle, error/warning announcements, SearchBar debounce, and PickerField', async () => {
    jest.useFakeTimers();
    const onPasswordChange = jest.fn();
    const onDebounced = jest.fn();
    const onSearchChange = jest.fn();
    const onPicker = jest.fn();

    const view = await render(
      <TestHost>
        <TextInputField
          label="Password"
          value="secret12"
          onChangeText={onPasswordChange}
          secureTextEntry
          errorMessage="Password must include a number"
          testID="password-input"
        />
        <TextInputField
          label="Venue Name"
          value="Flat No 402"
          onChangeText={jest.fn()}
          warningMessage="Public venues only"
          multiline
          maxLength={100}
          showCharCount
          testID="venue-input"
        />
        <SearchBar
          value="Baner"
          onChangeText={onSearchChange}
          onDebouncedChange={onDebounced}
          debounceMs={300}
          testID="explore-search"
        />
        <PickerField
          label="Pune Locality"
          value="Koregaon Park"
          placeholder="Choose locality"
          iconName="location_on"
          onPress={onPicker}
          testID="locality-picker"
        />
      </TestHost>,
    );

    const pwInput = screen.getByTestId('password-input');
    expect(pwInput.props.secureTextEntry).toBe(true);
    await fireEvent.press(screen.getByLabelText('Show password'));
    expect(screen.getByTestId('password-input').props.secureTextEntry).toBe(false);
    expect(screen.getByText('Password must include a number')).toBeTruthy();
    expect(screen.getByText('Public venues only')).toBeTruthy();
    expect(screen.getByText('11/100')).toBeTruthy();

    await fireEvent.press(screen.getByTestId('explore-search-clear'));
    expect(onSearchChange).toHaveBeenCalledWith('');

    await view.rerender(
      <TestHost>
        <TextInputField
          label="Password"
          value="secret12"
          onChangeText={onPasswordChange}
          secureTextEntry
          errorMessage="Password must include a number"
          testID="password-input"
        />
        <TextInputField
          label="Venue Name"
          value="Flat No 402"
          onChangeText={jest.fn()}
          warningMessage="Public venues only"
          multiline
          maxLength={100}
          showCharCount
          testID="venue-input"
        />
        <SearchBar
          value="Koregaon"
          onChangeText={onSearchChange}
          onDebouncedChange={onDebounced}
          debounceMs={300}
          testID="explore-search"
        />
        <PickerField
          label="Pune Locality"
          value="Koregaon Park"
          placeholder="Choose locality"
          iconName="location_on"
          onPress={onPicker}
          testID="locality-picker"
        />
      </TestHost>,
    );

    await act(async () => {
      jest.advanceTimersByTime(350);
    });
    expect(onDebounced).toHaveBeenCalledWith('Koregaon');

    await fireEvent.press(screen.getByTestId('locality-picker'));
    expect(onPicker).toHaveBeenCalledTimes(1);
  });

  it('renders Avatar initials, AvatarStack overflow, FilterChip, SegmentedTabPills, TopAppHeader & BottomTabBar', async () => {
    const onTabSelect = jest.fn();
    const onSegmentSelect = jest.fn();

    expect(extractInitials('Sneha Rao')).toBe('SR');
    expect(extractInitials('Aarav')).toBe('AA');

    await render(
      <TestHost>
        <TopAppHeader
          variant="wizardStepBar"
          title="Schedule & Venue"
          step={2}
          totalSteps={3}
          onBackPress={jest.fn()}
          onClosePress={jest.fn()}
        />
        <Avatar name="Aarav Joshi" size={80} editable onEditPress={jest.fn()} testID="avatar-aj" />
        <AvatarStack
          members={[
            { id: '1', name: 'Sneha Rao' },
            { id: '2', name: 'Kabir Sharma' },
            { id: '3', name: 'Riya Deshpande' },
          ]}
          totalCount={6}
          testID="stack"
        />
        <FilterChip label="Alcohol-free" selected iconName="check_circle" onPress={jest.fn()} />
        <PillBadge label="Open spots" tone="success" iconName="verified" />
        <SectionHeader title="Plans Near You" onActionPress={jest.fn()} />
        <SegmentedTabPills
          items={[
            { key: 'all', label: 'All' },
            { key: 'direct', label: 'Direct' },
          ]}
          selectedKey="all"
          onSelect={onSegmentSelect}
        />
        <BottomTabBar activeTab="groups" groupsBadgeCount={120} onSelectTab={onTabSelect} />
      </TestHost>,
    );

    expect(screen.getByText('Step 2 of 3')).toBeTruthy();
    expect(screen.getByText('AJ')).toBeTruthy();
    expect(screen.getByText('SR')).toBeTruthy();
    expect(screen.getByText('+3')).toBeTruthy();
    expect(screen.getByText('99+')).toBeTruthy();
    expect(screen.getByLabelText('Groups tab')).toBeTruthy();
    expect(screen.queryByText('Inbox')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Direct'));
    expect(onSegmentSelect).toHaveBeenCalledWith('direct');

    await fireEvent.press(screen.getByLabelText('Create plan'));
    expect(onTabSelect).toHaveBeenCalledWith('create-trigger');
  });

  it('enforces ConfirmDialog destructive backdrop lock, BottomSheet close, ToastBanner, OfflineStatusBanner, ReducedMotion Skeleton & StateWrapper', async () => {
    jest.useFakeTimers();
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    const onSheetClose = jest.fn();
    const onToastDismiss = jest.fn();
    const onRetry = jest.fn();
    const announceSpy = jest
      .spyOn(AccessibilityInfo, 'announceForAccessibility')
      .mockImplementation(() => undefined);
    const stopLoopSpy = jest.fn();
    const loopSpy = jest.spyOn(Animated, 'loop').mockReturnValue({
      start: jest.fn(),
      stop: stopLoopSpy,
      reset: jest.fn(),
    } as never);
    const reduceSpy = jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(true);
    jest
      .spyOn(AccessibilityInfo, 'addEventListener')
      .mockReturnValue({ remove: jest.fn() } as never);

    function DelayedSkeleton(): React.JSX.Element {
      const [ready, setReady] = React.useState(false);
      React.useEffect(() => {
        const id = setTimeout(() => setReady(true), 10);
        return () => clearTimeout(id);
      }, []);
      return ready ? <SkeletonLoader count={2} /> : <Text>Settling...</Text>;
    }

    await render(
      <TestHost>
        <OfflineStatusBanner visible />
        <ToastBanner
          visible
          message="Plan saved"
          actionLabel="Undo"
          onActionPress={jest.fn()}
          onDismiss={onToastDismiss}
        />
        <DelayedSkeleton />
        <EmptyState
          title="Saved empty"
          message="Bookmark Pune plans to revisit later"
          iconName="bookmark"
          testID="standalone-empty"
        />
        <StateWrapper
          isLoading={false}
          isError
          hasData
          errorMessage="Refresh failed"
          onRetry={onRetry}
        >
          <Text>Cached item kept visible</Text>
        </StateWrapper>
        <StateWrapper isLoading={false} isError errorMessage="Network failed" onRetry={onRetry}>
          <Text>Hidden</Text>
        </StateWrapper>
        <StateWrapper
          isLoading={false}
          isError={false}
          isEmpty
          emptyStateProps={{
            title: 'No plans nearby',
            message: 'Try expanding to 10 km',
            illustration: 'empty_search',
            primaryActionLabel: 'Expand radius',
            onPrimaryAction: jest.fn(),
          }}
        >
          <Text>Hidden</Text>
        </StateWrapper>
        <BottomSheet visible title="Filters" onClose={onSheetClose}>
          <Text>Sheet body</Text>
        </BottomSheet>
        <ConfirmDialog
          visible
          destructive
          title="Delete account?"
          message="Your account will be scheduled for erasure."
          confirmLabel="Delete"
          onConfirm={onConfirm}
          onCancel={onCancel}
        />
      </TestHost>,
    );

    await waitFor(() => {
      expect(reduceSpy).toHaveBeenCalled();
    });
    await act(async () => {
      jest.advanceTimersByTime(20);
    });
    expect(screen.getByTestId('skeleton-loader')).toBeTruthy();
    expect(loopSpy).not.toHaveBeenCalled();
    expect(stopLoopSpy).not.toHaveBeenCalled();

    expect(screen.getByText("You're offline — showing cached Pune plans")).toBeTruthy();
    expect(screen.getByTestId('standalone-empty')).toBeTruthy();
    expect(screen.getByText('Cached item kept visible')).toBeTruthy();
    expect(announceSpy).toHaveBeenCalledWith('Plan saved');

    const retryButtons = screen.getAllByText('Retry');
    await fireEvent.press(retryButtons[0] as never);
    expect(onRetry).toHaveBeenCalledTimes(1);

    // Destructive ConfirmDialog must NOT dismiss when pressing backdrop
    const backdrop = screen.getByTestId('confirm-dialog-backdrop', {
      includeHiddenElements: true,
    });
    expect(backdrop.props.accessibilityState).toMatchObject({ disabled: true });
    await fireEvent.press(backdrop);
    expect(onCancel).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('confirm-dialog-confirm'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByTestId('confirm-dialog-cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);

    await fireEvent.press(screen.getByTestId('bottom-sheet-close'));
    expect(onSheetClose).toHaveBeenCalledTimes(1);

    await act(async () => {
      jest.advanceTimersByTime(5100);
    });
    expect(onToastDismiss).toHaveBeenCalled();
  });
});
