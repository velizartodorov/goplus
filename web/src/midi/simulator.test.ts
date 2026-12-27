import { describe, expect, it } from 'vitest';
import { PART_SIZE, partAddress } from '../protocol/blocks';
import { IDENTITY_REQUEST, buildDt1, buildRq1, parseDt1, parseIdentity } from '../protocol/sysex';
import { createSimulator, type Simulator } from './simulator';

const nextReply = (simulator: Simulator, message: number[]) =>
  new Promise<number[]>((resolve) => {
    const stop = simulator.subscribe((reply) => {
      stop();
      resolve(reply);
    });
    simulator.send(message);
  });

describe('simulator', () => {
  it('answers identity as GO:KEYS', async () => {
    expect(parseIdentity(await nextReply(createSimulator(), IDENTITY_REQUEST))).toBe('GK');
  });

  it('returns what was written', async () => {
    const simulator = createSimulator();
    const block = Array.from({ length: PART_SIZE }, (_, i) => i);
    simulator.send(buildDt1('GK', partAddress(3), block));
    const reply = await nextReply(simulator, buildRq1('GK', partAddress(3), PART_SIZE));
    expect(parseDt1(reply, 'GK')?.data).toEqual(block);
  });

  it('says nothing when silent', async () => {
    const simulator = createSimulator();
    simulator.silent = true;
    let replies = 0;
    simulator.subscribe(() => replies++);
    simulator.send(IDENTITY_REQUEST);
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(replies).toBe(0);
  });
});
