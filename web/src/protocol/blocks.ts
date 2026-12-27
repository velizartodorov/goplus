export interface Patch {
  msb: number;
  lsb: number;
  pc: number;
}

export interface PartState {
  part: number;
  patch: Patch;
  volume: number;
  on: boolean;
  octave: number;
  lowKey: number;
  highKey: number;
}

export type PartChanges = Partial<Omit<PartState, 'part'>>;

export const PART_COUNT = 16;
export const PART_SIZE = 49;
export const ZONE_SIZE = 27;
export const DEMO_ADDRESS = 0x0f002000;
export const ALWAYS_ON_PART = 1;
export const SETUP_ADDRESS = 0x01000000;
export const SETUP_SIZE = 7;
export const KEYS_PATCH_ADDRESS = 0x01000004;

const PART_BASE = 0x10002000;
const ZONE_BASE = 0x10005000;
const BLOCK_STRIDE = 0x100;
const PART_OFFSET = { msb: 4, lsb: 5, program: 6, volume: 7 };
const ZONE_OFFSET = { octave: 0, on: 1, lowKey: 12, highKey: 13 };
const OCTAVE_CENTRE = 64;

export const partAddress = (part: number) => PART_BASE + (part - 1) * BLOCK_STRIDE;
export const zoneAddress = (part: number) => ZONE_BASE + (part - 1) * BLOCK_STRIDE;

const SINGLE_SOUND_MODE = 1;
const SETUP_OFFSET = { mode: 0, msb: 4, lsb: 5, program: 6 };

export const isSingleSound = (setup: number[]) => setup[SETUP_OFFSET.mode] === SINGLE_SOUND_MODE;

export const decodeKeysPatch = (setup: number[]): Patch => ({
  msb: setup[SETUP_OFFSET.msb],
  lsb: setup[SETUP_OFFSET.lsb],
  pc: setup[SETUP_OFFSET.program] + 1,
});

export const encodeKeysPatch = ({ msb, lsb, pc }: Patch) => [msb, lsb, pc - 1];

export function decodePart(part: number, partBytes: number[], zoneBytes: number[]): PartState {
  return {
    part,
    patch: {
      msb: partBytes[PART_OFFSET.msb],
      lsb: partBytes[PART_OFFSET.lsb],
      pc: partBytes[PART_OFFSET.program] + 1,
    },
    volume: partBytes[PART_OFFSET.volume],
    on: part === ALWAYS_ON_PART || zoneBytes[ZONE_OFFSET.on] === 1,
    octave: zoneBytes[ZONE_OFFSET.octave] - OCTAVE_CENTRE,
    lowKey: zoneBytes[ZONE_OFFSET.lowKey],
    highKey: zoneBytes[ZONE_OFFSET.highKey],
  };
}

export function encodePart(part: number, partBytes: number[], zoneBytes: number[], changes: PartChanges) {
  const nextPart = [...partBytes];
  const nextZone = [...zoneBytes];
  const { patch, volume, on, octave, lowKey, highKey } = changes;
  if (patch) {
    nextPart[PART_OFFSET.msb] = patch.msb;
    nextPart[PART_OFFSET.lsb] = patch.lsb;
    nextPart[PART_OFFSET.program] = patch.pc - 1;
  }
  if (volume !== undefined) nextPart[PART_OFFSET.volume] = volume;
  if (on !== undefined) nextZone[ZONE_OFFSET.on] = Number(part === ALWAYS_ON_PART || on);
  if (octave !== undefined) nextZone[ZONE_OFFSET.octave] = octave + OCTAVE_CENTRE;
  if (lowKey !== undefined) nextZone[ZONE_OFFSET.lowKey] = lowKey;
  if (highKey !== undefined) nextZone[ZONE_OFFSET.highKey] = highKey;
  return { partBytes: nextPart, zoneBytes: nextZone };
}
