import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSimulator } from '../midi/simulator';
import type { Patch } from '../protocol/blocks';
import { SWAP_DELAY_MS, listenForPicks, selectSound, type Pick } from './picks';

const ORGAN = { msb: 87, lsb: 65, pc: 22 };
const STRINGS = { msb: 87, lsb: 67, pc: 27 };
const PIANO = { msb: 87, lsb: 64, pc: 1 };

const setup = (swap: (patch: Patch) => Patch | undefined) => {
  const simulator = createSimulator();
  const picks: Pick[] = [];
  const stop = listenForPicks(simulator, swap, (pick) => picks.push(pick));
  return { simulator, picks, stop };
};
const toStrings = (patch: Patch) => (patch.pc === ORGAN.pc ? STRINGS : undefined);

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('button picks', () => {
  it('reports the sound and channel the keyboard announces', () => {
    const { simulator, picks } = setup(() => undefined);
    simulator.press(1, ORGAN);
    expect(picks).toEqual([{ channel: 1, patch: ORGAN }]);
  });

  it('sends the replacement on the same channel after a moment', () => {
    const { simulator } = setup(toStrings);
    simulator.press(1, ORGAN);
    vi.advanceTimersByTime(SWAP_DELAY_MS - 1);
    expect(simulator.sent).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(simulator.sent).toEqual([[0xb1, 0, 87], [0xb1, 32, 67], [0xc1, 26]]);
  });

  it('drops a replacement when something else is picked first, or on stop', () => {
    const newer = setup(toStrings);
    newer.simulator.press(1, ORGAN);
    newer.simulator.press(1, PIANO);
    vi.advanceTimersByTime(SWAP_DELAY_MS);
    expect(newer.simulator.sent).toEqual([]);

    const stopped = setup(toStrings);
    stopped.simulator.press(1, ORGAN);
    stopped.stop();
    vi.advanceTimersByTime(SWAP_DELAY_MS);
    expect(stopped.simulator.sent).toEqual([]);
  });

  it('ignores a program change whose bank was never announced', () => {
    const { simulator, picks } = setup(() => undefined);
    simulator.emit([0xc0, 5]);
    expect(picks).toEqual([]);
  });

  it('selects a sound with bank and program messages', () => {
    const simulator = createSimulator();
    selectSound(simulator, 0, STRINGS);
    expect(simulator.sent).toEqual([[0xb0, 0, 87], [0xb0, 32, 67], [0xc0, 26]]);
  });
});
