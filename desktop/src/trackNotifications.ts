import { BrowserWindow, nativeImage, net, Notification } from 'electron';
import type { DesktopSettings } from './tray';

let lastKey = '';
let shown: Notification | null = null;

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

async function cover(url: string): Promise<Electron.NativeImage | undefined> {
  if (!url.startsWith('https:')) return undefined;
  try {
    const response = await net.fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) return undefined;
    const image = nativeImage.createFromBuffer(Buffer.from(await response.arrayBuffer()));
    return image.isEmpty() ? undefined : image.resize({ width: 128 });
  } catch {
    return undefined;
  }
}

/** A desktop notification when a new track starts playing. Fed with the same state as the tray. */
export async function notifyTrackChange(
  raw: unknown,
  settings: DesktopSettings,
  window: BrowserWindow | null,
): Promise<void> {
  if (!raw || typeof raw !== 'object') return;
  const state = raw as Record<string, unknown>;
  const title = text(state.title);
  if (!state.playing || !title) return;
  const key = `${title}\n${text(state.artist)}`;
  if (key === lastKey) return;
  lastKey = key;

  if (!settings.notifyTrackChange || !Notification.isSupported()) return;
  if (settings.notifyOnlyUnfocused && window && !window.isDestroyed() && window.isFocused()) return;

  const icon = settings.notifyCover ? await cover(text(state.artworkUrl)) : undefined;
  if (key !== lastKey) return; // Skipped on while the cover was loading.

  const body = [settings.notifyArtist && text(state.artist), settings.notifyAlbum && text(state.album)]
    .filter(Boolean)
    .join('\n');
  shown?.close();
  shown = new Notification({ title, body, icon, silent: true });
  shown.show();
}
