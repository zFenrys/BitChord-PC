import { app } from 'electron';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * The accent colour from KDE's kdeglobals as [r, g, b]: General/AccentColor
 * when one is picked, else the colour scheme's selection colour. Null elsewhere.
 */
export function parseKdeAccent(ini: string): [number, number, number] | null {
  const found: Record<string, string> = {};
  let section = '';
  for (const line of ini.split('\n')) {
    const header = /^\[(.*)\]\s*$/.exec(line);
    if (header) section = header[1] ?? '';
    const [name = '', value] = line.split('=', 2);
    if (value !== undefined) found[`${section}/${name.trim()}`] = value.trim();
  }
  const raw = found['General/AccentColor'] ?? found['Colors:Selection/BackgroundNormal'];
  const rgb = raw?.split(',').slice(0, 3).map(Number);
  return rgb?.length === 3 && rgb.every((n) => Number.isInteger(n) && n >= 0 && n <= 255)
    ? (rgb as [number, number, number])
    : null;
}

export async function kdeAccent(): Promise<[number, number, number] | null> {
  if (process.platform !== 'linux') return null;
  const config = process.env.XDG_CONFIG_HOME || join(app.getPath('home'), '.config');
  try {
    return parseKdeAccent(await readFile(join(config, 'kdeglobals'), 'utf8'));
  } catch {
    return null;
  }
}
