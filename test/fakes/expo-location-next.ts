export const LocationProfile = { FITNESS: 'fitness' };
export const phone = { listener: null as null | ((p: any) => void), sessionOn: false, failStarts: 0 };

function watchPosition({ onPosition }: any) {
  phone.listener = onPosition;
  const handle: any = {
    withInterval: () => handle,
    restart: () => true,
    dispose: () => {
      phone.listener = null;
    },
  };
  return handle;
}
const hasLocationServicesEnabled = () => true;
const enableLocationServices = async () => true;
async function ensureBackgroundSessionStarted() {
  if (phone.failStarts-- > 0) throw new Error('still stopping');
  phone.sessionOn = true;
}
async function stopBackgroundSession() {
  phone.sessionOn = false;
}

export const Location = {
  watchPosition,
  hasLocationServicesEnabled,
  enableLocationServices,
  ensureBackgroundSessionStarted,
  stopBackgroundSession,
};
