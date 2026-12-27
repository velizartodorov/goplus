import { describe, expect, it } from 'vitest';
import { decodePart, encodePart } from './blocks';

const hex = (s: string) => s.split(' ').map((b) => parseInt(b, 16));
// goplus.py's params_to_bytes(PART_MODEL) and params_to_bytes(ZONE_MODEL)
const PART = hex('00 01 01 01 57 40 00 64 40 40 40 02 02 19 02 08 00 40 40 40 40 40 40 00 00 00 00 00 7F 00 00 01 00 40 40 40 40 40 40 40 40 40 40 40 40 40 40 40 40');
const ZONE = hex('40 00 00 08 00 00 08 00 08 00 08 00 00 7F 01 00 01 01 01 00 01 00 00 00 00 00 00');

describe('blocks', () => {
  it('decodes a part', () => {
    expect(decodePart(2, PART, ZONE)).toEqual({
      part: 2, patch: { msb: 87, lsb: 64, pc: 1 }, volume: 100, on: false, octave: 0, lowKey: 0, highKey: 127,
    });
  });

  it('changes only the bytes asked for', () => {
    const out = encodePart(2, PART, ZONE, { patch: { msb: 87, lsb: 67, pc: 27 } });
    expect(out.partBytes.slice(4, 7)).toEqual([87, 67, 26]);
    expect(out.partBytes.filter((b, i) => b !== PART[i])).toHaveLength(2);
    expect(out.zoneBytes).toEqual(ZONE);
  });

  it('writes volume, on, octave and key range', () => {
    const out = encodePart(2, PART, ZONE, { volume: 90, on: true, octave: -2, lowKey: 36, highKey: 59 });
    expect(decodePart(2, out.partBytes, out.zoneBytes)).toMatchObject({ volume: 90, on: true, octave: -2, lowKey: 36, highKey: 59 });
  });

  it('keeps part 1 on', () => {
    expect(decodePart(1, PART, ZONE).on).toBe(true);
    expect(encodePart(1, PART, ZONE, { on: false }).zoneBytes[1]).toBe(1);
  });
});
