import React, { useMemo } from 'react';
import { ActivityIndicator, Text, View, StyleSheet } from 'react-native';
import { Button } from '../../src/shared/components/Button';
import { EmptyState } from '../../src/shared/components/EmptyState';
import {
  SafetyCard,
  SafetyScreenFrame,
} from '../../src/features/safety/components/SafetyScreenFrame';
import { useSafetyReportsQuery } from '../../src/features/safety/hooks/useSafetyQueries';
import { getTextStyle, useTheme } from '../../src/shared/theme';
import type { SafetyReportStatusItem } from '../../src/features/safety/api/safetyApi';

const STATUS_LABELS: Record<SafetyReportStatusItem['status'], string> = {
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under Review',
  ACTION_TAKEN: 'Action Taken',
  CLOSED_NO_VIOLATION: 'Closed',
};

export default function ModerationStatusScreen(): React.JSX.Element {
  const query = useSafetyReportsQuery();
  const { colors, fontsLoaded } = useTheme();
  const reports = useMemo(
    () => query.data?.pages.flatMap((page) => page.items) ?? [],
    [query.data],
  );
  return (
    <SafetyScreenFrame title="Moderation status">
      {query.isPending ? (
        <ActivityIndicator accessibilityLabel="Loading report status" color={colors.primary} />
      ) : null}
      {query.isError && reports.length === 0 ? (
        <EmptyState
          title="Couldn’t load report status"
          message="Check your connection and try again."
          iconName="wifi_off"
          primaryActionLabel="Retry"
          onPrimaryAction={() => void query.refetch()}
        />
      ) : null}
      {!query.isPending && !query.isError && reports.length === 0 ? (
        <EmptyState
          title="No reports yet"
          message="Reports you send from a member, plan, community, or message will appear here."
          iconName="flag"
        />
      ) : null}
      {reports.map((report) => (
        <SafetyCard key={report.reportId}>
          <View style={styles.header}>
            <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
              {STATUS_LABELS[report.status]}
            </Text>
            <Text style={[getTextStyle('label-sm', fontsLoaded), { color: colors.secondary }]}>
              {report.targetType.toLowerCase()}
            </Text>
          </View>
          <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSurfaceVariant }]}>
            {new Date(report.createdAt).toLocaleString()}
          </Text>
          {report.reporterResolutionNote ? (
            <Text style={[getTextStyle('body-md', fontsLoaded), { color: colors.onSurface }]}>
              {report.reporterResolutionNote}
            </Text>
          ) : null}
        </SafetyCard>
      ))}
      {query.hasNextPage ? (
        <Button
          label="Load more"
          variant="secondary"
          loading={query.isFetchingNextPage}
          onPress={() => void query.fetchNextPage()}
        />
      ) : null}
    </SafetyScreenFrame>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
});
