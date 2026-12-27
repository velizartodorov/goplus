import { describe, expect, it } from 'vitest';
import { CATEGORY_NAMES, SOUNDS, findSound, searchSounds } from './sounds';

describe('sounds', () => {
  it('reads every row', () => expect(SOUNDS).toHaveLength(1384));

  it('names every category', () => expect(SOUNDS.filter((s) => !CATEGORY_NAMES[s.category])).toEqual([]));

  it('parses numbers with leading zeros', () =>
    expect(findSound(SOUNDS, { msb: 87, lsb: 64, pc: 1 })?.name).toBe('88StageGrand'));

  it('searches by name ignoring case, within a category', () => {
    expect(searchSounds(SOUNDS, 'juno str', 'Strings').map((s) => s.name)).toContain('JUNO Strings');
    expect(searchSounds(SOUNDS, 'juno str', 'Bass')).toEqual([]);
  });

  it('keeps both rows that share 121,3,40', () =>
    expect(SOUNDS.filter((s) => s.patch.msb === 121 && s.patch.lsb === 3 && s.patch.pc === 40)).toHaveLength(2));
});
