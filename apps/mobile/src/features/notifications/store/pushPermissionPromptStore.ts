import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { Platform } from 'react-native';

const PROMPT_SHOWN_KEY = 'extroly.push.permission.prompt-shown.v1';
let promptClaimedThisRun = false;

interface PushPermissionPromptState {
  visible: boolean;
  showOnceAfterFirstSuccess: () => void;
  dismiss: () => void;
}

export const usePushPermissionPromptStore = create<PushPermissionPromptState>()((set) => ({
  visible: false,
  showOnceAfterFirstSuccess: () => {
    if (Platform.OS === 'web' || promptClaimedThisRun) return;
    promptClaimedThisRun = true;
    void (async () => {
      if ((await AsyncStorage.getItem(PROMPT_SHOWN_KEY)) === 'true') return;
      await AsyncStorage.setItem(PROMPT_SHOWN_KEY, 'true');
      set({ visible: true });
    })().catch(() => {
      // A storage failure must not trigger repeated permission prompts.
    });
  },
  dismiss: () => set({ visible: false }),
}));
