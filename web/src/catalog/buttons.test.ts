import { describe, expect, it } from 'vitest';
import { BUTTONS } from './buttons';
import { GROUPS } from './sounds';

describe('button lists', () => {
  it('cover the eight buttons with the manual counts', () => {
    expect(Object.keys(BUTTONS)).toEqual(Object.keys(GROUPS));
    expect(Object.values(BUTTONS).map((list) => list.length)).toEqual([78, 49, 55, 64, 32, 66, 84, 126]);
  });

  it('prefer the sound with exactly that name', () => {
    expect(BUTTONS.Organ[2].sound?.patch).toEqual({ msb: 87, lsb: 73, pc: 21 });
    expect(BUTTONS.Piano[70].sound?.patch).toEqual({ msb: 121, lsb: 0, pc: 15 });
    expect(BUTTONS.Strings[41].sound?.patch).toEqual({ msb: 121, lsb: 0, pc: 51 });
    expect(BUTTONS.Strings[43].sound?.patch).toEqual({ msb: 121, lsb: 0, pc: 52 });
  });

  it('use the numbers a GO:KEYS announced for the first Synth sounds', () =>
    expect(BUTTONS.Synths.slice(0, 7).map((entry) => Object.values(entry.sound!.patch))).toEqual([
      [87, 68, 55], [87, 68, 59], [87, 69, 71], [87, 68, 80], [87, 68, 125], [87, 68, 47], [87, 70, 9],
    ]));

  it('match the numbers the keyboard announced', () => {
    expect(BUTTONS.Organ[15].sound?.patch).toEqual({ msb: 87, lsb: 65, pc: 17 });
    expect(BUTTONS.Piano[0].sound?.patch).toEqual({ msb: 87, lsb: 64, pc: 1 });
  });
});
