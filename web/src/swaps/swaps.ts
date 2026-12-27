import type { ButtonSound } from '../catalog/buttons';
import type { Patch } from '../protocol/blocks';
import { browserStorage, exportSetups, importSetups, type Setup } from '../setups/setups';

export interface Swaps {
  replaced: Record<string, Patch>;
  links: Record<string, Patch>;
}

export const NO_SWAPS: Swaps = { replaced: {}, links: {} };

const STORAGE_KEY = 'goplus.swaps';

type SwapStorage = typeof browserStorage;

export const patchKey = ({ msb, lsb, pc }: Patch) => `${msb},${lsb},${pc}`;

export const replacementFor = (swaps: Swaps, patch: Patch): Patch | undefined => swaps.replaced[patchKey(patch)];

export const soundOf = (swaps: Swaps, button: ButtonSound): Patch | undefined =>
  swaps.links[button.id] ?? button.sound?.patch;

export const withReplacement = (swaps: Swaps, from: Patch, to: Patch): Swaps => ({
  ...swaps,
  replaced: { ...swaps.replaced, [patchKey(from)]: to },
});

export function withoutReplacement(swaps: Swaps, from: Patch): Swaps {
  const replaced = { ...swaps.replaced };
  delete replaced[patchKey(from)];
  return { ...swaps, replaced };
}

export const withLink = (swaps: Swaps, id: string, patch: Patch): Swaps => ({
  ...swaps,
  links: { ...swaps.links, [id]: patch },
});

export function withoutLink(swaps: Swaps, id: string): Swaps {
  const links = { ...swaps.links };
  delete links[id];
  return { ...swaps, links };
}

const isByte = (value: unknown, min: number, max: number) =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

const isPatch = (value: unknown) => {
  const patch = value as Patch | null;
  return !!patch && isByte(patch.msb, 0, 127) && isByte(patch.lsb, 0, 127) && isByte(patch.pc, 1, 128);
};

const validEntries = (value: unknown): Record<string, Patch> =>
  Object.fromEntries(Object.entries((value ?? {}) as Record<string, Patch>).filter(([, patch]) => isPatch(patch)));

const readSwaps = (value: unknown): Swaps => {
  const data = value as Partial<Swaps> | null | undefined;
  return { replaced: validEntries(data?.replaced), links: validEntries(data?.links) };
};

export function loadSwaps(storage: SwapStorage = browserStorage): Swaps {
  try {
    return readSwaps(JSON.parse(storage.getItem(STORAGE_KEY) ?? 'null'));
  } catch {
    return NO_SWAPS;
  }
}

export function saveSwaps(storage: SwapStorage, swaps: Swaps): boolean {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(swaps));
    return true;
  } catch {
    return false;
  }
}

export const exportData = (setups: Setup[], swaps: Swaps) =>
  JSON.stringify({ ...JSON.parse(exportSetups(setups)), swaps }, null, 2);

export function importData(setups: Setup[], swaps: Swaps, text: string): { setups: Setup[]; swaps: Swaps } {
  const next = importSetups(setups, text);
  const added = readSwaps((JSON.parse(text) as { swaps?: unknown }).swaps);
  return {
    setups: next,
    swaps: { replaced: { ...swaps.replaced, ...added.replaced }, links: { ...swaps.links, ...added.links } },
  };
}
