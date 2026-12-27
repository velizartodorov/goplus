import type { Transport } from '../midi/transport';
import { selectSound } from './picks';
import {
  ALWAYS_ON_PART, DEMO_ADDRESS, KEYS_PATCH_ADDRESS, PART_COUNT, PART_SIZE, SETUP_ADDRESS, SETUP_SIZE, ZONE_SIZE,
  decodeKeysPatch, decodePart, encodeKeysPatch, encodePart, isSingleSound, partAddress, zoneAddress,
  type PartChanges, type PartState, type Patch,
} from '../protocol/blocks';
import { IDENTITY_REQUEST, buildDt1, buildRq1, parseDt1, parseIdentity, type Model } from '../protocol/sysex';

export class NoReply extends Error {
  constructor() {
    super('The keyboard did not answer.');
  }
}

export class Unconfirmed extends Error {
  constructor() {
    super('The keyboard did not answer, so the change may or may not have been made. Press Refresh.');
  }
}

export const REPLY_TIMEOUT_MS = 2000;
const WRITE_GAP_MS = 20;
const SETTLE_MS = 200;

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

export function isTaken(part: number, changes: PartChanges, answered: PartState) {
  const expected = { ...changes, ...(changes.on !== undefined && { on: part === ALWAYS_ON_PART || changes.on }) };
  const { patch, ...rest } = expected;
  return (
    (Object.keys(rest) as (keyof typeof rest)[]).every((key) => answered[key] === rest[key]) &&
    (!patch || (['msb', 'lsb', 'pc'] as const).every((key) => answered.patch[key] === patch[key]))
  );
}

const isSameBlock = (a: number[], b: number[]) => a.every((byte, i) => byte === b[i]);

export const identify = (transport: Transport, timeoutMs = REPLY_TIMEOUT_MS): Promise<Model> =>
  exchange(transport, IDENTITY_REQUEST, parseIdentity, timeoutMs);

const KEYS_PART = 1;

export class Keyboard {
  singleSound = false;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly transport: Transport,
    private readonly model: Model,
    private readonly timeoutMs = REPLY_TIMEOUT_MS,
  ) {}

  readPart(part: number): Promise<PartState> {
    return this.enqueue(() => this.readState(part));
  }

  async readParts(): Promise<PartState[]> {
    const parts: PartState[] = [];
    for (let part = 1; part <= PART_COUNT; part++) parts.push(await this.readPart(part));
    return parts;
  }

  changePart(part: number, changes: PartChanges): Promise<PartState> {
    return this.enqueue(async () => {
      if (part === KEYS_PART) await this.readMode();
      const current = await this.readBlocks(part);
      const next = encodePart(part, current.partBytes, current.zoneBytes, changes);
      if (!isSameBlock(current.partBytes, next.partBytes)) await this.write(partAddress(part), next.partBytes);
      if (!isSameBlock(current.zoneBytes, next.zoneBytes)) await this.write(zoneAddress(part), next.zoneBytes);
      if (changes.patch && part === KEYS_PART && this.singleSound) {
        await this.write(KEYS_PATCH_ADDRESS, encodeKeysPatch(changes.patch));
      }
      try {
        return await this.readState(part).catch(() => this.readState(part));
      } catch {
        throw new Unconfirmed();
      }
    });
  }

  /** The sound a part holds, which in single-sound mode is what its tone button plays. */
  readSlot(part: number): Promise<Patch> {
    return this.enqueue(async () => {
      const { partBytes, zoneBytes } = await this.readBlocks(part);
      return decodePart(part, partBytes, zoneBytes).patch;
    });
  }

  async putSlot(part: number, patch: Patch): Promise<Patch> {
    await this.enqueue(async () => {
      selectSound(this.transport, part - 1, patch);
      await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    });
    return this.readSlot(part);
  }

  playDemo(part: number): Promise<void> {
    return this.enqueue(() => this.write(DEMO_ADDRESS, [part]));
  }

  stopDemo(): Promise<void> {
    return this.playDemo(0);
  }

  async applySetup(parts: PartState[]): Promise<{ failed: number[] }> {
    const failed: number[] = [];
    for (const wanted of parts) {
      const { part, ...changes } = wanted;
      try {
        if (!isTaken(part, changes, await this.changePart(part, changes))) failed.push(part);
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

  private async write(address: number, data: number[]) {
    this.transport.send(buildDt1(this.model, address, data));
    await new Promise((resolve) => setTimeout(resolve, WRITE_GAP_MS));
  }

  private read(address: number, size: number): Promise<number[]> {
    const match = (reply: number[]) => {
      const answer = parseDt1(reply, this.model);
      return answer?.address === address && answer.data.length === size ? answer.data : null;
    };
    return exchange(this.transport, buildRq1(this.model, address, size), match, this.timeoutMs);
  }

  private async readMode(): Promise<number[]> {
    const setup = await this.read(SETUP_ADDRESS, SETUP_SIZE);
    this.singleSound = isSingleSound(setup);
    return setup;
  }

  private async readState(part: number): Promise<PartState> {
    const setup = part === KEYS_PART ? await this.readMode() : null;
    const { partBytes, zoneBytes } = await this.readBlocks(part);
    const state = decodePart(part, partBytes, zoneBytes);
    return setup && this.singleSound ? { ...state, patch: decodeKeysPatch(setup) } : state;
  }

  private async readBlocks(part: number) {
    const partBytes = await this.read(partAddress(part), PART_SIZE);
    const zoneBytes = await this.read(zoneAddress(part), ZONE_SIZE);
    return { partBytes, zoneBytes };
  }
}
