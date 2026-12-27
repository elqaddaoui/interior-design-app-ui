import { Platform } from 'react-native';
import { useWizard } from '@/store/useWizard';
import { BACK, router, useBackCheckpoint, useFlowHistoryGuard, useLeaveGuard } from './useLeaveGuard';

/**
 * Moving between the creation steps (back and forward) is free and keeps every choice; only leaving the flow asks.
 * `step` is the index of the step page (the name form passes 1, it follows the steps); without it (the render page) Back asks too.
 */
export function useWizardGuard(step?: number) {
  const dirty = useWizard(s => s.dirty);
  const isStep = step !== undefined;
  useLeaveGuard(dirty, async () => false, () => useWizard.getState().clear(), undefined, destination => {
    if (!useWizard.getState().dirty) return true;
    if (destination === BACK) return isStep && step > 0 && router.canGoBack();
    if (!destination) return false;
    return destination === '/lead' || destination === '/render' || destination === '/pro?generation=1' || destination.startsWith(`/tool/${useWizard.getState().toolId}?forward=1`);
  });
  useFlowHistoryGuard(dirty && isStep, path => path === `/tool/${useWizard.getState().toolId}` || path === '/lead' || path === '/render' || path === '/pro');
  // Android's hardware Back (and, on the render page, the browser's) goes through the same rules.
  useBackCheckpoint(dirty && (Platform.OS !== 'web' || !isStep), () => router.back());
}
