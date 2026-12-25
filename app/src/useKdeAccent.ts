import { useEffect } from 'react';
import { desktop, useDesktopSettings } from '@/desktop';

const PROPERTIES = [
  '--keyColor',
  '--keyColor-rgb',
  '--keyColor-rollover',
  '--keyColor-pressed',
  '--keyColorBG',
  '--selectionColor',
];

/** Paints the key colour with KDE's accent when the setting asks; re-read on focus. */
export function useKdeAccent() {
  const enabled = useDesktopSettings().data?.followKdeAccent ?? false;

  useEffect(() => {
    if (!enabled || !desktop?.kdeAccent) return;
    const style = document.documentElement.style;
    const clear = () => PROPERTIES.forEach((name) => style.removeProperty(name));
    let stopped = false;
    const apply = async () => {
      const rgb = await desktop?.kdeAccent?.();
      if (stopped) return;
      if (!rgb) return clear();
      const color = (scale: number) => `rgb(${rgb.map((n) => Math.round(n * scale)).join(', ')})`;
      const values = [color(1), rgb.join(', '), color(0.9), color(0.82), color(1), color(1)];
      PROPERTIES.forEach((name, i) => style.setProperty(name, values[i] ?? ''));
    };
    void apply();
    window.addEventListener('focus', apply);
    return () => {
      stopped = true;
      window.removeEventListener('focus', apply);
      clear();
    };
  }, [enabled]);
}
