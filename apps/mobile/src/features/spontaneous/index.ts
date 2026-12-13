/**
 * Spontaneous Feature - "Go Live" for instant connections
 * 
 * Allows users to broadcast their availability for spontaneous meetups
 * and connect with nearby users who are also free.
 */

export { spontaneousApi } from './api/spontaneousApi';
export type { ActivateSpontaneousInput, ConnectResponse, ListResponse } from './api/spontaneousApi';

export {
  useActivateSpontaneous,
  useDeactivateSpontaneous,
  useConnectSpontaneous,
  useMySpontaneous,
  useSpontaneousList,
  spontaneousQueryKeys,
} from './hooks/useSpontaneousMutations';

export { GoLiveModal } from './components/GoLiveModal';
export type { GoLiveModalProps } from './components/GoLiveModal';

export { GoLiveButton } from './components/GoLiveButton';
export type { GoLiveButtonProps } from './components/GoLiveButton';

export { ActiveAvailabilityBanner } from './components/ActiveAvailabilityBanner';
export type { ActiveAvailabilityBannerProps } from './components/ActiveAvailabilityBanner';

export { SpontaneousUserSheet } from './components/SpontaneousUserSheet';
export type { SpontaneousUserSheetProps } from './components/SpontaneousUserSheet';
