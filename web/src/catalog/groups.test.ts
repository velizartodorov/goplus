import { describe, expect, it } from 'vitest';
import { CATEGORY_NAMES, GROUPS, SOUNDS, searchSounds } from './sounds';

describe('keyboard groups', () => {
  it('are the buttons on the keyboard, in order', () =>
    expect(Object.keys(GROUPS)).toEqual(['Piano', 'Organ', 'Strings', 'Brass', 'Drum', 'Bass', 'Synths', 'FX/Guitar']));

  it('hold every category exactly once', () =>
    expect(Object.values(GROUPS).flat().sort()).toEqual(Object.keys(CATEGORY_NAMES).sort()));

  it('filter the sound list', () => {
    const found = searchSounds(SOUNDS, '', 'Bass');
    expect(new Set(found.map((s) => s.category))).toEqual(new Set(['BS', 'SBS']));
  });
});
