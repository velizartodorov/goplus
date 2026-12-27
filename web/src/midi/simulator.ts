import {
  DEMO_ADDRESS, KEYS_PATCH_ADDRESS, PART_COUNT, PART_SIZE, SETUP_ADDRESS, ZONE_SIZE,
  encodeKeysPatch, encodePart, partAddress, zoneAddress, type Patch,
} from '../protocol/blocks';
import { IDENTITY_REQUEST, MODEL_IDS, buildDt1, parseDt1, type Model } from '../protocol/sysex';
import type { Transport } from './transport';

export interface Simulator extends Transport {
  emit(message: number[]): void;
  press(channel: number, patch: Patch): void;
  sent: number[][];
  silent: boolean;
  demo: number;
}

const RQ1_COMMAND = 0x11;
const COMMAND_INDEX = 7;
const FIRST_PATCH: Patch = { msb: 87, lsb: 64, pc: 1 };
const BASS_PATCH: Patch = { msb: 87, lsb: 66, pc: 26 };

function initialMemory(): Map<number, number[]> {
  const memory = new Map<number, number[]>();
  for (let part = 1; part <= PART_COUNT; part++) {
    const blankZone = new Array<number>(ZONE_SIZE).fill(0);
    const { partBytes, zoneBytes } = encodePart(part, new Array<number>(PART_SIZE).fill(0), blankZone, {
      patch: part === 2 ? BASS_PATCH : FIRST_PATCH,
      volume: 100,
      on: part <= 2,
      octave: 0,
      lowKey: 0,
      highKey: 127,
    });
    memory.set(partAddress(part), partBytes);
    memory.set(zoneAddress(part), zoneBytes);
  }
  memory.set(SETUP_ADDRESS, [0, 85, 64, 0, ...encodeKeysPatch(FIRST_PATCH)]);
  return memory;
}

export function createSimulator(model: Model = 'GK'): Simulator {
  const memory = initialMemory();
  const listeners = new Set<(message: number[]) => void>();

  const identityReply = [0xf0, 0x7e, 0x10, 0x06, 0x02, 0x41, MODEL_IDS[model][3], 0, 0, 0, 0, 0, 0, 0, 0xf7];

  const emit = (message: number[]) => listeners.forEach((listener) => listener(message));
  const reply = (message: number[]) => queueMicrotask(() => emit(message));

  function answerRead(message: number[]) {
    const address = message.slice(8, 12).reduce((value, byte) => value * 256 + byte, 0);
    const block = memory.get(address);
    if (block) reply(buildDt1(model, address, block));
  }

  const banks = new Map<number, { msb: number; lsb: number }>();

  // Bank and program messages change the sound of the part that listens on that channel.
  function takeChannelMessage([status, data1, data2]: number[]) {
    const channel = status & 0x0f;
    const bank = banks.get(channel) ?? { msb: FIRST_PATCH.msb, lsb: FIRST_PATCH.lsb };
    if ((status & 0xf0) === 0xb0) banks.set(channel, data1 === 0 ? { ...bank, msb: data2 } : { ...bank, lsb: data2 });
    if ((status & 0xf0) !== 0xc0) return;
    memory.get(partAddress(channel + 1))!.splice(4, 3, bank.msb, bank.lsb, data1);
  }

  const simulator: Simulator = {
    sent: [],
    silent: false,
    demo: 0,
    emit,
    press(channel, { msb, lsb, pc }) {
      emit([0xb0 | channel, 0, msb]);
      emit([0xb0 | channel, 32, lsb]);
      emit([0xc0 | channel, pc - 1]);
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    send(message) {
      simulator.sent.push(message);
      if (simulator.silent) return;
      if (message[0] !== 0xf0) return takeChannelMessage(message);
      if (message.join() === IDENTITY_REQUEST.join()) return reply(identityReply);
      if (message[COMMAND_INDEX] === RQ1_COMMAND) return answerRead(message);
      const write = parseDt1(message, model);
      if (!write) return;
      if (write.address === DEMO_ADDRESS) simulator.demo = write.data[0];
      else if (write.address === KEYS_PATCH_ADDRESS) {
        memory.get(SETUP_ADDRESS)!.splice(KEYS_PATCH_ADDRESS - SETUP_ADDRESS, write.data.length, ...write.data);
      } else memory.set(write.address, write.data);
    },
  };
  return simulator;
}
