# Safety Components Integration Guide

## Overview
This guide shows how to integrate the safety action menu (Report & Block) into Activity Detail, Profile, and Chat screens.

## Components Created (Phase 1) ✅

### 1. ReportReasonBottomSheet
- **Path**: `src/features/safety/components/ReportReasonBottomSheet.tsx`
- **Purpose**: Two-step bottom sheet for selecting report reason and adding optional details
- **Features**:
  - 9 report reasons with descriptions
  - Emergency banner for offline incidents
  - Character-limited details input (500 chars)
  - Loading states and validation

### 2. BlockUserDialog
- **Path**: `src/features/safety/components/BlockUserDialog.tsx`
- **Purpose**: Confirmation dialog for blocking a user
- **Features**:
  - Shows consequences of blocking
  - Destructive confirmation (non-dismissible)
  - Loading states

### 3. SafetyActionMenu
- **Path**: `src/features/safety/components/SafetyActionMenu.tsx`
- **Purpose**: 3-dot menu triggering Report/Block flows
- **Features**:
  - Native action sheet (iOS/Android)
  - Options: Report, Block, Report & Block
  - Coordinates report + block mutations

## Integration Examples

### Activity Detail Screen

```tsx
import { SafetyActionMenu } from '../../src/features/safety/components';
import { useCreateSafetyReportMutation } from '../../src/features/safety/hooks/useSafetyMutations';

export default function ActivityDetailScreen() {
  const { id } = useLocalSearchParams();
  const { data: activity } = useActivity(id as string);
  const createReport = useCreateSafetyReportMutation();
  
  const handleSubmitReport = async (params) => {
    const result = await createReport.mutateAsync(params);
    return result.reportId;
  };

  return (
    <View>
      {/* Add to header or floating action area */}
      <SafetyActionMenu
        targetType="ACTIVITY"
        targetId={activity.id}
        targetLabel={activity.title}
        reportedUserId={activity.hostId}
        reportedUsername={activity.hostDisplayName}
        onSubmitReport={handleSubmitReport}
        onReportSuccess={(reportId) => {
          Alert.alert('Report submitted', 'Our team will review this activity.');
        }}
        onBlockSuccess={(blockedUserId) => {
          Alert.alert('User blocked', 'You won't see their content anymore.');
          // Optionally navigate away or refresh
        }}
      />
    </View>
  );
}
```

### Profile Screen

```tsx
import { SafetyActionMenu } from '../../src/features/safety/components';
import { useCreateSafetyReportMutation } from '../../src/features/safety/hooks/useSafetyMutations';

export default function ProfileScreen() {
  const { userId } = useLocalSearchParams();
  const { data: profile } = useProfile(userId as string);
  const createReport = useCreateSafetyReportMutation();
  
  const handleSubmitReport = async (params) => {
    const result = await createReport.mutateAsync(params);
    return result.reportId;
  };

  return (
    <View>
      {/* Add to header right */}
      <SafetyActionMenu
        targetType="USER"
        targetId={profile.userId}
        targetLabel={`${profile.displayName}'s profile`}
        reportedUserId={profile.userId}
        reportedUsername={profile.displayName}
        onSubmitReport={handleSubmitReport}
        onReportSuccess={() => {
          router.back();
          Alert.alert('Report submitted', 'Thank you for keeping EXTROLY safe.');
        }}
        onBlockSuccess={() => {
          router.back();
          Alert.alert('User blocked', `You won't see ${profile.displayName} anymore.`);
        }}
      />
    </View>
  );
}
```

### Chat Screen

```tsx
import { SafetyActionMenu } from '../../src/features/safety/components';
import { useCreateSafetyReportMutation } from '../../src/features/safety/hooks/useSafetyMutations';

export default function ChatScreen() {
  const { chatId } = useLocalSearchParams();
  const { data: conversation } = useConversation(chatId as string);
  const createReport = useCreateSafetyReportMutation();
  
  // For direct conversations
  const otherUser = conversation.members.find(m => m.userId !== currentUser.id);
  
  const handleSubmitReport = async (params) => {
    const result = await createReport.mutateAsync(params);
    return result.reportId;
  };

  return (
    <View>
      {/* Add to header right */}
      {conversation.type === 'DIRECT' && (
        <SafetyActionMenu
          targetType="USER"
          targetId={otherUser.userId}
          targetLabel={`${otherUser.displayName}`}
          reportedUserId={otherUser.userId}
          reportedUsername={otherUser.displayName}
          onSubmitReport={handleSubmitReport}
          onReportSuccess={() => {
            Alert.alert('Report submitted', 'Our team will review this conversation.');
          }}
          onBlockSuccess={() => {
            router.back();
            Alert.alert('User blocked', 'This conversation is now hidden.');
          }}
        />
      )}
    </View>
  );
}
```

## Next Steps (Phase 2)

1. **Find/Create Integration Points**
   - Locate Activity Detail screen: `app/activities/[id].tsx`
   - Locate Profile screen: `app/profile/[userId].tsx` or create
   - Locate Chat screen: `app/chat/[chatId].tsx`

2. **Add SafetyActionMenu to Headers**
   - Use Expo Router's `Stack.Screen` options
   - Add as `headerRight` component
   - Pass correct targetType, targetId, reportedUserId

3. **Connect Report Mutation**
   - Import `useCreateSafetyReportMutation`
   - Create `handleSubmitReport` callback
   - Return reportId from mutation result

4. **Handle Success Callbacks**
   - Show success alerts/toasts
   - Navigate away if needed
   - Refresh data/evict cache

5. **Test Full Flows**
   - Report → Success → Moderation Status
   - Block → Success → Blocked Users List
   - Report & Block → Both succeed

## API Reference

### SafetyActionMenu Props

| Prop | Type | Required | Description |
|------|------|----------|-------------|
| `targetType` | `ReportTargetType` | ✅ | Type of content: 'USER', 'ACTIVITY', 'MESSAGE', 'COMMUNITY' |
| `targetId` | `string` | ✅ | ID of the content being reported |
| `targetLabel` | `string` | ✅ | Display label for sheets (e.g., "John's profile") |
| `reportedUserId` | `string` | ❌ | User ID for block functionality |
| `reportedUsername` | `string` | ❌ | Display name for block dialog |
| `onSubmitReport` | `function` | ✅ | Async function returning reportId |
| `onReportSuccess` | `function` | ❌ | Callback with reportId after success |
| `onBlockSuccess` | `function` | ❌ | Callback with blockedUserId after success |
| `testID` | `string` | ❌ | Test identifier |

### Report Reasons

```typescript
export const REPORT_REASONS = [
  'HARASSMENT_FLIRTING',      // Harassment or unwanted flirting
  'PRIVATE_RESIDENCE',        // Unsafe or misleading location
  'FAKE_SCAM',                // Fake profile or scam
  'COMMERCIAL_SPAM',          // Commercial spam
  'INAPPROPRIATE_MESSAGE',    // Inappropriate message
  'NO_SHOW_MISLEADING',       // No-show or misleading plan
  'SUSPECTED_UNDERAGE',       // Person may be under 18
  'OFFLINE_INCIDENT',         // Offline incident (shows emergency banner)
  'OTHER',                    // Something else
] as const;
```

## Testing Checklist

- [ ] Report flow from Activity Detail
- [ ] Report flow from Profile
- [ ] Report flow from Chat
- [ ] Block flow shows consequences correctly
- [ ] Report & Block combines both actions
- [ ] Success callbacks fire correctly
- [ ] Error handling shows user-friendly messages
- [ ] Loading states disable interactions
- [ ] Native action sheet works on iOS/Android
- [ ] Web fallback works
- [ ] Blocked user appears in Blocked Users list
- [ ] Report appears in Moderation Status list
- [ ] Offline incident shows emergency banner
- [ ] Character counter works for details field
- [ ] Can't submit without selecting reason
- [ ] Back button in report sheet clears state

## Notes

- **Backend Ready**: 5 safety endpoints already implemented (block, unblock, listBlocks, createReport, listMyReports)
- **API Integration**: Uses existing `safetyApi` and mutation hooks from `useSafetyMutations`
- **DPDP Act Compliance**: Report system required for MVP launch (March 15, 2027)
- **User Privacy**: All reports are private, users aren't notified when blocked
- **Emergency**: Offline incidents show banner directing to emergency services
