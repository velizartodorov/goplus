import type { Transport } from '../midi/transport';
import {
  ALWAYS_ON_PART, DEMO_ADDRESS, PART_COUNT, PART_SIZE, ZONE_SIZE, decodePart, encodePart, partAddress, zoneAddress,
  type PartChanges, type PartState,
} from '../protocol/blocks';
import { IDENTITY_REQUEST, buildDt1, buildRq1, parseDt1, parseIdentity, type Model } from '../protocol/sysex';

export class NoReply extends Error {
  constructor() {
    super('The keyboard did not answer.');
  }
}

export const REPLY_TIMEOUT_MS = 2000;

function exchange<T>(transport: Transport, request: number[], match: (reply: number[]) => T | null, timeoutMs: number) {
  return new Promise<T>((resolve, reject) => {
    const stop = transport.subscribe((reply) => {
      const result = match(reply);
      if (result === null) return;
      finish();
      resolve(result);
    });
    const timer = setTimeout(() => {
      finish();
      reject(new NoReply());
    }, timeoutMs);
    const finish = () => {
      clearTimeout(timer);
      stop();
    };
    try {
      transport.send(request);
    } catch (error) {
      finish();
      reject(error);
    }
  });
}

function isTaken(wanted: PartState, answered: PartState) {
  const expected = { ...wanted, on: wanted.part === ALWAYS_ON_PART || wanted.on };
  return (
    (['volume', 'on', 'octave', 'lowKey', 'highKey'] as const).every((key) => answered[key] === expected[key]) &&
    (['msb', 'lsb', 'pc'] as const).every((key) => answered.patch[key] === expected.patch[key])
  );
}

export const identify = (transport: Transport, timeoutMs = REPLY_TIMEOUT_MS): Promise<Model> =>
  exchange(transport, IDENTITY_REQUEST, parseIdentity, timeoutMs);

export class Keyboard {
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly transport: Transport,
    private readonly model: Model,
    private readonly timeoutMs = REPLY_TIMEOUT_MS,
  ) {}

  readPart(part: number): Promise<PartState> {
    return this.enqueue(async () => {
      const { partBytes, zoneBytes } = await this.readBlocks(part);
      return decodePart(part, partBytes, zoneBytes);
    });
  }

  async readParts(): Promise<PartState[]> {
    const parts: PartState[] = [];
    for (let part = 1; part <= PART_COUNT; part++) parts.push(await this.readPart(part));
    return parts;
  }

  changePart(part: number, changes: PartChanges): Promise<PartState> {
    return this.enqueue(async () => {
      const current = await this.readBlocks(part);
      const next = encodePart(part, current.partBytes, current.zoneBytes, changes);
      this.write(partAddress(part), next.partBytes);
      this.write(zoneAddress(part), next.zoneBytes);
      const answered = await this.readBlocks(part);
      return decodePart(part, answered.partBytes, answered.zoneBytes);
    });
  }

  playDemo(part: number): Promise<void> {
    return this.enqueue(async () => this.write(DEMO_ADDRESS, [part]));
  }

  stopDemo(): Promise<void> {
    return this.playDemo(0);
  }

  async applySetup(parts: PartState[]): Promise<{ failed: number[] }> {
    const failed: number[] = [];
    for (const wanted of parts) {
      const { part, ...changes } = wanted;
      try {
        if (!isTaken(wanted, await this.changePart(part, changes))) failed.push(part);
      } catch {
        failed.push(part);
      }
    }
    return { failed };
  }

  private enqueue<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.queue.then(operation);
    this.queue = result.catch(() => undefined);
    return result;
  }

  private write(address: number, data: number[]) {
    this.transport.send(buildDt1(this.model, address, data));
  }

  private read(address: number, size: number): Promise<number[]> {
    const match = (reply: number[]) => {
      const answer = parseDt1(reply, this.model);
      return answer?.address === address && answer.data.length === size ? answer.data : null;
    };
    return exchange(this.transport, buildRq1(this.model, address, size), match, this.timeoutMs);
  }

  private async readBlocks(part: number) {
    const partBytes = await this.read(partAddress(part), PART_SIZE);
    const zoneBytes = await this.read(zoneAddress(part), ZONE_SIZE);
    return { partBytes, zoneBytes };
  }
}
