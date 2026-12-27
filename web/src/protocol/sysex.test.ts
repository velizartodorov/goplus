import { describe, expect, it } from 'vitest';
import { DEMO_ADDRESS, partAddress, zoneAddress } from './blocks';
import { IDENTITY_REQUEST, buildDt1, buildRq1, parseDt1, parseIdentity } from './sysex';

const hex = (s: string) => s.split(' ').map((b) => parseInt(b, 16));

describe('sysex', () => {
  it('builds the same read requests as goplus.py', () => {
    expect(buildRq1('GK', partAddress(1), 49)).toEqual(hex('F0 41 10 00 00 00 3C 11 10 00 20 00 00 00 00 31 1F F7'));
    expect(buildRq1('GK', zoneAddress(16), 27)).toEqual(hex('F0 41 10 00 00 00 3C 11 10 00 5F 00 00 00 00 1B 76 F7'));
  });

  it('builds the same demo write as goplus.py', () => {
    expect(buildDt1('GK', DEMO_ADDRESS, [1])).toEqual(hex('F0 41 10 00 00 00 3C 12 0F 00 20 00 01 50 F7'));
  });

  it('rejects a damaged reply', () => {
    const good = buildDt1('GK', partAddress(1), [1, 2, 3]);
    expect(parseDt1(good, 'GK')).toEqual({ address: partAddress(1), data: [1, 2, 3] });
    const bad = [...good];
    bad[bad.length - 2] ^= 1;
    expect(parseDt1(bad, 'GK')).toBeNull();
    expect(parseDt1(good.slice(0, 10), 'GK')).toBeNull();
    expect(parseDt1(good, 'GP')).toBeNull();
  });

  it('identifies the two keyboards', () => {
    expect(IDENTITY_REQUEST).toEqual(hex('F0 7E 10 06 01 F7'));
    expect(parseIdentity(hex('F0 7E 10 06 02 41 3C 00 F7'))).toBe('GK');
    expect(parseIdentity(hex('F0 7E 10 06 02 41 3D 00 F7'))).toBe('GP');
    expect(parseIdentity(hex('F0 7E 10 06 02 41 55 00 F7'))).toBeNull();
  });
});
