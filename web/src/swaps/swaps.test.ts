import { describe, expect, it } from 'vitest';
import { BUTTONS } from '../catalog/buttons';
import {
  NO_SWAPS, exportData, importData, loadSwaps, patchKey, replacementFor, saveSwaps, soundOf, withLink, withReplacement,
  withoutReplacement,
} from './swaps';

const ORGAN = { msb: 87, lsb: 65, pc: 22 };
const STRINGS = { msb: 87, lsb: 67, pc: 27 };

const memory = () => {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value) };
};

describe('replacements', () => {
  it('are found by the sound they replace, and can be restored', () => {
    const swaps = withReplacement(NO_SWAPS, ORGAN, STRINGS);
    expect(replacementFor(swaps, ORGAN)).toEqual(STRINGS);
    expect(replacementFor(withoutReplacement(swaps, ORGAN), ORGAN)).toBeUndefined();
  });

  it('survive a reload', () => {
    const storage = memory();
    const swaps = withReplacement(NO_SWAPS, ORGAN, STRINGS);
    expect(saveSwaps(storage, swaps)).toBe(true);
    expect(loadSwaps(storage)).toEqual(swaps);
  });

  it('start empty when the stored data is damaged', () => {
    const storage = memory();
    storage.setItem('goplus.swaps', '{"replaced": {"x": 1}}');
    expect(loadSwaps(storage)).toEqual(NO_SWAPS);
  });

  it('use a linked number for a name the list does not have', () => {
    const unmatched = BUTTONS.Drum[0];
    expect(soundOf(NO_SWAPS, unmatched)).toBeUndefined();
    expect(soundOf(withLink(NO_SWAPS, unmatched.id, ORGAN), unmatched)).toEqual(ORGAN);
  });

  it('travel in the export file, and an older file without them still imports', () => {
    const swaps = withReplacement(NO_SWAPS, ORGAN, STRINGS);
    const file = exportData([], swaps);
    expect(importData([], NO_SWAPS, file)).toEqual({ setups: [], swaps });
    expect(importData([], swaps, '{"version":1,"setups":[]}')).toEqual({ setups: [], swaps });
    expect(patchKey(ORGAN)).toBe('87,65,22');
  });
});
