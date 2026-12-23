import React from 'react';
import { CommunitiesDirectoryView } from '../../src/features/communities/components/CommunitiesDirectoryView';
import { TabScreenTransition } from '../../src/shared/components/TabScreenTransition';

export default function CommunitiesTab(): React.JSX.Element {
  return (
    <TabScreenTransition>
      <CommunitiesDirectoryView asTab />
    </TabScreenTransition>
  );
}