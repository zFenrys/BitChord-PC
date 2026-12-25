import { describe, expect, it, vi } from 'vitest';

vi.mock('electron', () => ({ app: {} }));
const { parseKdeAccent } = await import('./kdeAccent');

describe('parseKdeAccent', () => {
  it('prefers the picked accent over the selection colour', () => {
    expect(parseKdeAccent('[Colors:Selection]\nBackgroundNormal=1,2,3\n[General]\nAccentColor=61,174,233\n')).toEqual([61, 174, 233]);
  });
  it('falls back to the selection colour, then to nothing', () => {
    expect(parseKdeAccent('[Colors:Selection]\nBackgroundNormal=1,2,3\n')).toEqual([1, 2, 3]);
    expect(parseKdeAccent('[General]\nName=x\n')).toBeNull();
  });
});
