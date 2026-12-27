import { describe, expect, it } from 'vitest';
import { createSimulator } from '../midi/simulator';
import { buildDt1 } from '../protocol/sysex';
import { Keyboard } from './keyboard';

const HARPSICHORD = { msb: 121, lsb: 0, pc: 7 };
const STRINGS = { msb: 87, lsb: 67, pc: 27 };
const SETUP = 0x01000000;
const KEYS_PATCH = 0x01000004;

// What a real GO:KEYS reported in single-sound mode: the keys play the setup's keyboard patch, not part 1.
const singleSound = () => {
  const simulator = createSimulator();
  simulator.send(buildDt1('GK', SETUP, [1, 85, 64, 0, 121, 0, 6]));
  simulator.sent.length = 0;
  return { simulator, keyboard: new Keyboard(simulator, 'GK', 100) };
};

const writtenTo = (sent: number[][], address: number) =>
  sent.filter((m) => m[7] === 0x12 && m.slice(8, 12).join() === buildDt1('GK', address, []).slice(8, 12).join());

describe('single-sound mode', () => {
  it('shows what the keys play as part 1', async () => {
    const { keyboard } = singleSound();
    expect((await keyboard.readPart(1)).patch).toEqual(HARPSICHORD);
    expect(keyboard.singleSound).toBe(true);
  });

  it('changes what the keys play when part 1 changes', async () => {
    const { simulator, keyboard } = singleSound();
    expect((await keyboard.changePart(1, { patch: STRINGS })).patch).toEqual(STRINGS);
    expect(writtenTo(simulator.sent, KEYS_PATCH).map((m) => m.slice(12, -2))).toEqual([[87, 67, 26]]);
  });

  it('leaves the keys sound alone for other parts and other modes', async () => {
    const single = singleSound();
    await single.keyboard.changePart(2, { patch: STRINGS });
    expect(writtenTo(single.simulator.sent, KEYS_PATCH)).toEqual([]);

    const simulator = createSimulator();
    const performing = new Keyboard(simulator, 'GK', 100);
    await performing.changePart(1, { patch: STRINGS });
    expect(performing.singleSound).toBe(false);
    expect(writtenTo(simulator.sent, KEYS_PATCH)).toEqual([]);
  });
});
