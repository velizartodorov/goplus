import type { Transport } from '../midi/transport';
import type { Patch } from '../protocol/blocks';

export interface Pick {
  channel: number;
  patch: Patch;
}

export const SWAP_DELAY_MS = 150;

const CONTROL_CHANGE = 0xb0;
const PROGRAM_CHANGE = 0xc0;
const BANK_MSB = 0;
const BANK_LSB = 32;

export function selectSound(transport: Transport, channel: number, { msb, lsb, pc }: Patch) {
  transport.send([CONTROL_CHANGE | channel, BANK_MSB, msb]);
  transport.send([CONTROL_CHANGE | channel, BANK_LSB, lsb]);
  transport.send([PROGRAM_CHANGE | channel, pc - 1]);
}

// The keyboard announces a sound picked on its buttons as bank MSB, bank LSB and program change.
export function listenForPicks(
  transport: Transport,
  replacementFor: (patch: Patch) => Patch | undefined,
  onPick: (pick: Pick) => void,
): () => void {
  const banks = new Map<number, { msb?: number; lsb?: number }>();
  const pending = new Map<number, ReturnType<typeof setTimeout>>();

  const stop = transport.subscribe(([status, data1, data2]) => {
    const kind = status & 0xf0;
    const channel = status & 0x0f;
    const bank = banks.get(channel) ?? {};
    if (kind === CONTROL_CHANGE && (data1 === BANK_MSB || data1 === BANK_LSB)) {
      banks.set(channel, { ...bank, [data1 === BANK_MSB ? 'msb' : 'lsb']: data2 });
    }
    if (kind !== PROGRAM_CHANGE || bank.msb === undefined || bank.lsb === undefined) return;

    const patch = { msb: bank.msb, lsb: bank.lsb, pc: data1 + 1 };
    clearTimeout(pending.get(channel));
    const replacement = replacementFor(patch);
    if (replacement) {
      const send = () => {
        try {
          selectSound(transport, channel, replacement);
        } catch {
          // The keyboard was unplugged; the screen already says so.
        }
      };
      pending.set(channel, setTimeout(send, SWAP_DELAY_MS));
    }
    onPick({ channel, patch });
  });

  return () => {
    stop();
    pending.forEach(clearTimeout);
  };
}
