import React from 'react';
import { Redirect } from 'expo-router';

/** Keep existing notification and external inbox links on the canonical tab. */
export default function InboxRouteRedirect(): React.JSX.Element {
  return <Redirect href="/(tabs)/inbox" />;
}
