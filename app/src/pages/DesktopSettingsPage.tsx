import { Bell, Monitor, Palette } from 'lucide-react';
import { PageHeader } from '@/components/PageHeader';
import { desktop, useDesktopSettings, useSetDesktopSettings } from '@/desktop';
import { Toggle } from './IntegrationSettings';
import { settingsUi } from './settingsStyles';

const NOTIFICATION_OPTIONS = [
  ['notifyTrackChange', 'Notify on Track Change'],
  ['notifyOnlyUnfocused', 'Only When BitChord Is Unfocused'],
  ['notifyArtist', 'Show Artist'],
  ['notifyAlbum', 'Show Album'],
  ['notifyCover', 'Show Cover'],
] as const;

/** Desktop app window and tray/menu bar behaviour. */
export default function DesktopSettingsPage() {
  const settings = useDesktopSettings();
  const set = useSetDesktopSettings();
  const mac = desktop?.platform === 'darwin';

  return (
    <div className={settingsUi.centered}>
      <PageHeader title="Desktop" back fallback="/settings" />
      <div className={settingsUi.body}>
        <section className={settingsUi.group}>
          <Toggle
            label={mac ? 'Keep in Menu Bar When Closed' : 'Keep in System Tray When Closed'}
            detail={
              mac
                ? 'Closing the window keeps the music playing. Quit from the menu bar icon or with ⌘Q.'
                : 'Closing the window keeps the music playing. Quit from the tray icon.'
            }
            icon={<Monitor size={18} />}
            checked={settings.data?.closeToTray ?? true}
            onChange={(on) => set.mutate({ closeToTray: on })}
          />
        </section>
        <section className={settingsUi.group}>
          {NOTIFICATION_OPTIONS.map(([key, label]) => (
            <Toggle
              key={key}
              label={label}
              icon={<Bell size={18} />}
              checked={settings.data?.[key] ?? true}
              onChange={(on) => set.mutate({ [key]: on })}
            />
          ))}
        </section>
        {desktop?.platform === 'linux' && (
          <section className={settingsUi.group}>
            <Toggle
              label="Follow KDE Accent Colour"
              icon={<Palette size={18} />}
              checked={settings.data?.followKdeAccent ?? false}
              onChange={(on) => set.mutate({ followKdeAccent: on })}
            />
          </section>
        )}
        <section className={settingsUi.group}>
          <label className={settingsUi.controlRow}>
            <span className={settingsUi.rowText}>
              <span>Mouse Wheel Volume Step</span>
            </span>
            <select
              value={settings.data?.volumeWheelStep ?? 5}
              onChange={(e) => set.mutate({ volumeWheelStep: Number(e.currentTarget.value) })}
            >
              {[1, 2, 5, 10].map((step) => (
                <option key={step} value={step}>
                  {step}%
                </option>
              ))}
            </select>
          </label>
        </section>
      </div>
    </div>
  );
}
