import React from 'react';
import { ConfirmDialog } from '../../../shared/components/ConfirmDialog';

export interface BlockUserDialogProps {
  visible: boolean;
  targetUsername: string;
  onConfirm: () => void | Promise<void>;
  onCancel: () => void;
  loading?: boolean;
  testID?: string;
}

/**
 * Confirmation dialog for blocking a user. Shows consequences and requires
 * deliberate action (destructive, non-dismissible on backdrop tap).
 */
export function BlockUserDialog({
  visible,
  targetUsername,
  onConfirm,
  onCancel,
  loading = false,
  testID = 'block-user-dialog',
}: BlockUserDialogProps): React.JSX.Element {
  const message = `${targetUsername} won't be able to:

• See your profile or activities
• Send you messages or connection requests  
• Join activities you create

You can unblock them anytime from Safety → Blocked Users. They won't be notified.`;

  return (
    <ConfirmDialog
      visible={visible}
      title={`Block ${targetUsername}?`}
      message={message}
      confirmLabel="Block user"
      cancelLabel="Cancel"
      onConfirm={onConfirm}
      onCancel={onCancel}
      destructive
      loading={loading}
      dismissibleOnBackdrop={false}
      testID={testID}
    />
  );
}
