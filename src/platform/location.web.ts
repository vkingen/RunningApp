import { listen, setSimulator, simulator } from './simulator.web';

/** PC version only: stands in for the phone's GPS and permissions. */
export type Position = {
  timestamp: number;
  coordinates: { latitude: number; longitude: number };
  horizontalAccuracy?: number;
  altitude?: number;
  mslAltitude?: number;
  speed?: number;
  heading?: number;
};
export type PositionWatchHandle = { withInterval(s: number): PositionWatchHandle; restart(): boolean; dispose(): void };

export enum LocationProfile {
  FITNESS = 'fitness',
}
export enum LocationAccuracy {
  FULL = 'full',
  REDUCED = 'reduced',
}

const permission = () => ({ granted: simulator.permission, accuracy: LocationAccuracy.FULL, canAskAgain: true });
const allow = async () => {
  setSimulator({ permission: true });
  return permission();
};

export const Location = {
  getForegroundPermissions: async () => permission(),
  requestForegroundPermissions: allow,
  getNotificationPermissions: async () => permission(),
  requestNotificationPermissions: allow,
  hasLocationServicesEnabled: () => true,
  enableLocationServices: async () => true,
  ensureBackgroundSessionStarted: async (_options: object) => {},
  stopBackgroundSession: async () => {},
  watchPosition({ onPosition }: { profile: LocationProfile; onPosition: (p: Position) => void; onError: (e: Error) => void }) {
    const handle: PositionWatchHandle = {
      withInterval: () => handle,
      restart: () => {
        listen(onPosition);
        return true;
      },
      dispose: () => listen(null),
    };
    listen(onPosition);
    return handle;
  },
};
