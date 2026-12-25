import { getCachedDesktopSettings } from '@/desktop';

/** The wheel step from the desktop settings, as a fraction of full volume. */
export const wheelStep = () => (getCachedDesktopSettings()?.volumeWheelStep ?? 5) / 100;
