import { app, globalShortcut } from 'electron';
import { sendTrayAction } from './tray';

/** Ctrl+Alt+PageUp/PageDown change BitChord's own volume, even when unfocused. */
export function registerVolumeShortcuts(): void {
  globalShortcut.register('Control+Alt+PageUp', () => sendTrayAction('volumeUp'));
  globalShortcut.register('Control+Alt+PageDown', () => sendTrayAction('volumeDown'));
  app.on('will-quit', () => globalShortcut.unregisterAll());
}
