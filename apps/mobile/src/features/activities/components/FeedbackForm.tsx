import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '../../../shared/components/Button';
import { TextInputField } from '../../../shared/components/TextInputField';
import { getTextStyle, useTheme } from '../../../shared/theme';

export type DidHappen = 'YES' | 'HOST_NO_SHOW' | 'CANCELLED_LATE';
export type DescriptionMatch = 'YES' | 'SOMEWHAT' | 'NO';
export type GroupWelcoming = 'YES' | 'NEUTRAL' | 'UNCOMFORTABLE';

export interface ActivityFeedbackInput {
  didHappen: DidHappen;
  matchedDescription?: DescriptionMatch;
  groupWelcoming?: GroupWelcoming;
  privateComment?: string;
}

export interface FeedbackFormProps {
  submitting?: boolean;
  offline?: boolean;
  errorMessage?: string | null;
  onSubmit: (input: ActivityFeedbackInput) => void;
  onReport: () => void;
}

function ChoiceGroup<T extends string>({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: ReadonlyArray<{ value: T; label: string }>;
  value: T | null;
  onChange: (value: T) => void;
}): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  return (
    <View style={styles.choiceGroup}>
      <Text style={[getTextStyle('title-sm', fontsLoaded), { color: colors.onSurface }]}>
        {title}
      </Text>
      <View style={styles.choiceRow}>
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <Button
              key={option.value}
              label={option.label}
              compact
              variant={selected ? 'primary' : 'secondary'}
              style={{ flex: 1, borderRadius: radii.full }}
              onPress={() => onChange(option.value)}
            />
          );
        })}
      </View>
    </View>
  );
}

export function FeedbackForm({
  submitting = false,
  offline = false,
  errorMessage,
  onSubmit,
  onReport,
}: FeedbackFormProps): React.JSX.Element {
  const { colors, fontsLoaded, radii } = useTheme();
  const [didHappen, setDidHappen] = useState<DidHappen | null>(null);
  const [matchedDescription, setMatchedDescription] = useState<DescriptionMatch | null>(null);
  const [groupWelcoming, setGroupWelcoming] = useState<GroupWelcoming | null>(null);
  const [privateComment, setPrivateComment] = useState('');

  return (
    <View style={styles.form} testID="activity-feedback-form">
      <View
        style={[
          styles.privacyNote,
          { backgroundColor: colors.successContainer, borderRadius: radii.lg },
        ]}
      >
        <Text style={[getTextStyle('body-sm', fontsLoaded), { color: colors.onSuccessContainer }]}>
          Your feedback is private and never appears as a public rating.
        </Text>
      </View>
      <ChoiceGroup
        title="Did it happen?"
        options={[
          { value: 'YES', label: 'Yes' },
          { value: 'HOST_NO_SHOW', label: 'Host no-show' },
          { value: 'CANCELLED_LATE', label: 'Cancelled late' },
        ]}
        value={didHappen}
        onChange={setDidHappen}
      />
      <ChoiceGroup
        title="Did it match the description?"
        options={[
          { value: 'YES', label: 'Yes' },
          { value: 'SOMEWHAT', label: 'Somewhat' },
          { value: 'NO', label: 'No' },
        ]}
        value={matchedDescription}
        onChange={setMatchedDescription}
      />
      <ChoiceGroup
        title="How welcoming was the group?"
        options={[
          { value: 'YES', label: 'Welcoming' },
          { value: 'NEUTRAL', label: 'Neutral' },
          { value: 'UNCOMFORTABLE', label: 'Uncomfortable' },
        ]}
        value={groupWelcoming}
        onChange={setGroupWelcoming}
      />
      <TextInputField
        label="Private note (optional)"
        value={privateComment}
        onChangeText={setPrivateComment}
        placeholder="Anything else you’d like us to know?"
        multiline
        maxLength={250}
        showCharCount
        testID="activity-feedback-comment"
      />
      {errorMessage ? (
        <Text
          accessibilityRole="alert"
          style={[getTextStyle('body-sm', fontsLoaded), { color: colors.error }]}
        >
          {errorMessage} Your answers are still here; retry when you’re ready.
        </Text>
      ) : null}
      <Button
        label={offline ? 'Connect to send feedback' : 'Submit private feedback'}
        loading={submitting}
        disabled={!didHappen || offline}
        fullWidth
        onPress={() => {
          if (!didHappen) return;
          onSubmit({
            didHappen,
            matchedDescription: matchedDescription ?? undefined,
            groupWelcoming: groupWelcoming ?? undefined,
            privateComment: privateComment.trim() || undefined,
          });
        }}
        testID="activity-feedback-submit"
      />
      <Button
        label="Report a safety issue"
        variant="tertiary"
        compact
        iconName="flag"
        onPress={onReport}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: 16 },
  privacyNote: { padding: 12 },
  choiceGroup: { gap: 9 },
  choiceRow: { flexDirection: 'row', gap: 8 },
});
