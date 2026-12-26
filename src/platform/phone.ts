import { requireNativeModule } from 'expo';

/** Our own small native module, in modules/running-phone. */
type Native = {
  hasStepSensor(): boolean;
  isStepsAllowed(): boolean;
  requestStepPermission(): Promise<boolean>;
  startDailySteps(): Promise<boolean>;
  readHourlySteps(from: number, to: number): Promise<[number, number][]>;
  startLiveSteps(): boolean;
  stopLiveSteps(): void;
  speak(text: string, pan: number): Promise<void>;
  stopSpeaking(): void;
  addListener(name: 'onSteps', listener: (e: { total: number }) => void): { remove(): void };
};

export const phone = requireNativeModule<Native>('RunningPhone');
