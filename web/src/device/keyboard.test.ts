import { describe, expect, it } from 'vitest';
import { createSimulator } from '../midi/simulator';
import type { Transport } from '../midi/transport';
import { partAddress } from '../protocol/blocks';
import { buildDt1 } from '../protocol/sysex';
import { Keyboard, NoReply, identify } from './keyboard';

const STRINGS = { msb: 87, lsb: 67, pc: 27 };
const BASS = { msb: 87, lsb: 66, pc: 26 };

const setup = () => {
  const simulator = createSimulator();
  return { simulator, keyboard: new Keyboard(simulator, 'GK', 20) };
};

describe('keyboard', () => {
  it('identifies the model and gives up when there is no answer', async () => {
    const simulator = createSimulator('GP');
    expect(await identify(simulator, 20)).toBe('GP');
    simulator.silent = true;
    await expect(identify(simulator, 20)).rejects.toThrow(NoReply);
  });

  it('reads 16 parts', async () => {
    const parts = await setup().keyboard.readParts();
    expect(parts.map((p) => p.part)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
  });

  it('returns what the keyboard answers after a change', async () => {
    const { keyboard } = setup();
    expect(await keyboard.changePart(2, { patch: STRINGS })).toMatchObject({ part: 2, patch: STRINGS });
  });

  it('ignores unrelated messages', async () => {
    const { simulator, keyboard } = setup();
    const pending = keyboard.readPart(2);
    await Promise.resolve();
    simulator.emit([0xfe]);
    simulator.emit([0x90, 60, 100]);
    simulator.emit(buildDt1('GK', partAddress(5), new Array(49).fill(1)));
    expect((await pending).patch).toEqual(BASS);
  });

  it('gives up with NoReply when silent, then recovers', async () => {
    const { simulator, keyboard } = setup();
    simulator.silent = true;
    await expect(keyboard.readPart(1)).rejects.toThrow(NoReply);
    simulator.silent = false;
    expect((await keyboard.readPart(1)).part).toBe(1);
  });

  it('applies changes in the order asked', async () => {
    const { keyboard } = setup();
    const first = keyboard.changePart(1, { patch: STRINGS });
    const second = keyboard.changePart(1, { patch: BASS });
    await Promise.all([first, second]);
    expect((await keyboard.readPart(1)).patch).toEqual(BASS);
  });

  const writes = (sent: number[][]) => sent.filter((message) => message[7] === 0x12);

  it('writes only the block that changed', async () => {
    const { simulator, keyboard } = setup();
    await keyboard.changePart(2, { patch: STRINGS });
    expect(writes(simulator.sent).map((m) => m[10])).toEqual([0x21]);
    simulator.sent.length = 0;
    await keyboard.changePart(2, { octave: 1 });
    expect(writes(simulator.sent).map((m) => m[10])).toEqual([0x51]);
  });

  it('leaves the keyboard time to take a write before the next message', async () => {
    const simulator = createSimulator();
    const times: number[] = [];
    const timed: Transport = {
      send: (message) => {
        times.push(performance.now());
        simulator.send(message);
      },
      subscribe: (listener) => simulator.subscribe(listener),
    };
    await new Keyboard(timed, 'GK', 200).changePart(2, { patch: STRINGS });
    const write = simulator.sent.findIndex((message) => message[7] === 0x12);
    expect(times[write + 1] - times[write]).toBeGreaterThanOrEqual(15);
  });

  it('plays and stops the demo', async () => {
    const { simulator, keyboard } = setup();
    await keyboard.playDemo(3);
    expect(simulator.demo).toBe(3);
    await keyboard.stopDemo();
    expect(simulator.demo).toBe(0);
  });

  it('reports a part the keyboard did not take', async () => {
    const simulator = createSimulator();
    const second = buildDt1('GK', partAddress(2), []).slice(8, 12).join();
    const lossy: Transport = {
      send: (message) => {
        if (message[7] !== 0x12 || message.slice(8, 12).join() !== second) simulator.send(message);
      },
      subscribe: (listener) => simulator.subscribe(listener),
    };
    const keyboard = new Keyboard(lossy, 'GK', 20);
    const wanted = (await keyboard.readParts()).map((p) => ({ ...p, volume: 55, on: p.part !== 1 && p.on }));
    expect(await keyboard.applySetup(wanted)).toEqual({ failed: [2] });
  });

  it('reports the parts that failed to apply and carries on', async () => {
    const simulator = createSimulator();
    const thirdPart = buildDt1('GK', partAddress(3), []).slice(8, 12).join();
    const deaf: Transport = {
      send: (message) => {
        if (message.slice(8, 12).join() !== thirdPart) simulator.send(message);
      },
      subscribe: (listener) => simulator.subscribe(listener),
    };
    const keyboard = new Keyboard(deaf, 'GK', 20);
    const wanted = (await new Keyboard(simulator, 'GK', 20).readParts()).map((p) => ({ ...p, volume: 55 }));
    expect(await keyboard.applySetup(wanted)).toEqual({ failed: [3] });
    expect((await keyboard.readPart(4)).volume).toBe(55);
  });
});
