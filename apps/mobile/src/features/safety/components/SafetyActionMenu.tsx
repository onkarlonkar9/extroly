import React, { useState } from 'react';
import { Alert, Platform } from 'react-native';
import type { ReportReason, ReportTargetType } from '@extroly/contracts';
import { IconButton } from '../../../shared/components/IconButton';
import { useBlockUserMutation } from '../hooks/useSafetyMutations';
import { BlockUserDialog } from './BlockUserDialog';
import { ReportReasonBottomSheet } from './ReportReasonBottomSheet';

export interface SafetyActionMenuProps {
  /** Type of content being reported (USER, ACTIVITY, MESSAGE, COMMUNITY) */
  targetType: ReportTargetType;
  /** ID of the content (userId, activityId, messageId, communityId) */
  targetId: string;
  /** Display label for the report sheet (e.g., "John's profile", "Yoga Meetup") */
  targetLabel: string;
  /** User ID of the person being reported/blocked (required for block functionality) */
  reportedUserId?: string;
  /** Display name of the user being blocked (required for block dialog) */
  reportedUsername?: string;
  /** Callback when report is successfully submitted */
  onReportSuccess?: (reportId: string) => void;
  /** Callback when user is successfully blocked */
  onBlockSuccess?: (blockedUserId: string) => void;
  /** Callback to submit the report (must handle API call and return reportId) */
  onSubmitReport: (params: {
    targetType: ReportTargetType;
    targetId: string;
    reason: ReportReason;
    details?: string;
    alsoBlockUser: boolean;
    reportedUserId?: string;
  }) => Promise<string>;
  /** Test ID for the menu button */
  testID?: string;
}

type MenuAction = 'report' | 'block' | 'both' | null;

/**
 * Reusable 3-dot safety menu for Activity Detail, Profile, and Chat screens.
 * Opens platform-native action sheet (iOS/Android) or React Native modal (Web).
 * Triggers ReportReasonBottomSheet and BlockUserDialog as needed.
 */
export function SafetyActionMenu({
  targetType,
  targetId,
  targetLabel,
  reportedUserId,
  reportedUsername,
  onReportSuccess,
  onBlockSuccess,
  onSubmitReport,
  testID = 'safety-action-menu',
}: SafetyActionMenuProps): React.JSX.Element {
  const [activeAction, setActiveAction] = useState<MenuAction>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const blockMutation = useBlockUserMutation();

  const canBlock = Boolean(reportedUserId && reportedUsername);

  const showMenu = () => {
    if (Platform.OS === 'ios' || Platform.OS === 'android') {
      // Native action sheet
      const options = canBlock
        ? ['Report', 'Block User', 'Report and Block', 'Cancel']
        : ['Report', 'Cancel'];
      const cancelButtonIndex = options.length - 1;
      const destructiveButtonIndex = canBlock ? 1 : undefined;

      Alert.alert('Safety Actions', undefined, [
        {
          text: 'Report',
          onPress: () => setActiveAction('report'),
        },
        ...(canBlock
          ? [
              {
                text: 'Block User',
                style: 'destructive' as const,
                onPress: () => setActiveAction('block'),
              },
              {
                text: 'Report and Block',
                onPress: () => setActiveAction('both'),
              },
            ]
          : []),
        {
          text: 'Cancel',
          style: 'cancel' as const,
        },
      ]);
    } else {
      // Web fallback - show report sheet directly
      setActiveAction('report');
    }
  };

  const handleReport = async (reason: ReportReason, details?: string) => {
    setReportLoading(true);
    try {
      const shouldAlsoBlock = activeAction === 'both';
      const reportId = await onSubmitReport({
        targetType,
        targetId,
        reason,
        details,
        alsoBlockUser: shouldAlsoBlock,
        reportedUserId,
      });

      if (shouldAlsoBlock && reportedUserId) {
        // Report mutation already blocked the user via alsoBlockUser flag
        onBlockSuccess?.(reportedUserId);
      }

      onReportSuccess?.(reportId);
      setActiveAction(null);
    } catch (error) {
      // Error handling is done in the parent component or bottom sheet
      throw error;
    } finally {
      setReportLoading(false);
    }
  };

  const handleBlock = async () => {
    if (!reportedUserId) return;

    try {
      await blockMutation.mutateAsync(reportedUserId);
      onBlockSuccess?.(reportedUserId);
      setActiveAction(null);
    } catch (error) {
      // Error is shown by the mutation hook
      setActiveAction(null);
    }
  };

  return (
    <>
      <IconButton
        iconName="more_vert"
        accessibilityLabel="Safety actions"
        size="compact"
        surface="neutral"
        onPress={showMenu}
        testID={testID}
      />

      <ReportReasonBottomSheet
        visible={activeAction === 'report' || activeAction === 'both'}
        onClose={() => setActiveAction(null)}
        targetLabel={targetLabel}
        onSubmit={handleReport}
        loading={reportLoading}
        testID={`${testID}-report-sheet`}
      />

      {canBlock && (
        <BlockUserDialog
          visible={activeAction === 'block'}
          targetUsername={reportedUsername!}
          onConfirm={handleBlock}
          onCancel={() => setActiveAction(null)}
          loading={blockMutation.isPending}
          testID={`${testID}-block-dialog`}
        />
      )}
    </>
  );
}
