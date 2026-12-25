import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { usePlayer } from '@/state/player';
import { wheelStep } from './wheelStep';
import { nextVolumeFromWheel } from './wheelVolume';

/** Wheel distance for one step: a mouse notch passes it at once, a touchpad adds up to it. */
const NOTCH = 50;

/**
 * The wheel over anything marked `data-wheel-volume` changes the volume. The
 * player bar shows it on its own slider (`onBarStep`); elsewhere, such as the
 * cover, a small badge shows the level over what was scrolled.
 */
export function WheelVolume({ onBarStep }: { onBarStep: () => void }) {
  const [shown, setShown] = useState<{ level: number; x: number; y: number } | null>(null);

  useEffect(() => {
    let travelled = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onWheel = (e: WheelEvent) => {
      // defaultPrevented: the speaker's own control has already taken it.
      if (e.defaultPrevented || e.ctrlKey || !(e.target instanceof Element)) return;
      const area = e.target.closest('[data-wheel-volume]');
      if (!area) return;
      e.preventDefault();
      travelled += e.deltaMode === 0 ? e.deltaY : e.deltaY * NOTCH;
      if (Math.abs(travelled) < NOTCH) return;
      const { volume, muted, setVolume } = usePlayer.getState();
      const next = nextVolumeFromWheel(muted ? 0 : volume, travelled, wheelStep());
      travelled = 0;
      setVolume(next);
      if (area.hasAttribute('data-player-pill')) return onBarStep();
      const box = area.getBoundingClientRect();
      setShown({ level: next, x: box.left + box.width / 2, y: box.bottom - 40 });
      clearTimeout(timer);
      timer = setTimeout(() => setShown(null), 1000);
    };
    window.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      window.removeEventListener('wheel', onWheel);
      clearTimeout(timer);
    };
  }, [onBarStep]);

  if (shown === null) return null;
  return createPortal(
    <div
      role="status"
      className="pointer-events-none fixed z-[2147483647] -translate-x-1/2 -translate-y-1/2 rounded-[6px] bg-black/70 px-3 py-1.5 text-[15px] font-semibold text-white tabular-nums"
      style={{ left: shown.x, top: shown.y }}
    >
      {Math.round(shown.level * 100)}%
    </div>,
    document.body,
  );
}
