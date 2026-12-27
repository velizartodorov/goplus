import { PART_COUNT, type PartState } from '../protocol/blocks';

export interface Setup {
  name: string;
  parts: PartState[];
}

const STORAGE_KEY = 'goplus.setups';
const VERSION = 1;
const BAD_FILE = 'That is not a GO:Plus setup file.';

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

const isInRange = (value: unknown, min: number, max: number) =>
  Number.isInteger(value) && (value as number) >= min && (value as number) <= max;

function isPart(value: unknown): value is PartState {
  if (!isObject(value) || !isObject(value.patch)) return false;
  const { patch } = value;
  return (
    isInRange(value.part, 1, PART_COUNT) && isInRange(patch.msb, 0, 127) && isInRange(patch.lsb, 0, 127) &&
    isInRange(patch.pc, 1, 128) && isInRange(value.volume, 0, 127) && typeof value.on === 'boolean' &&
    isInRange(value.octave, -3, 3) && isInRange(value.lowKey, 0, 127) && isInRange(value.highKey, 0, 127)
  );
}

function isSetup(value: unknown): value is Setup {
  if (!isObject(value) || typeof value.name !== 'string' || !Array.isArray(value.parts)) return false;
  const parts: unknown[] = value.parts;
  return parts.length === PART_COUNT && parts.every(isPart) && new Set(parts.map((p) => p.part)).size === PART_COUNT;
}

function parseSetups(text: string): Setup[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(BAD_FILE);
  }
  if (!isObject(data) || data.version !== VERSION || !Array.isArray(data.setups) || !data.setups.every(isSetup)) {
    throw new Error(BAD_FILE);
  }
  return data.setups;
}

export const exportSetups = (setups: Setup[]) => JSON.stringify({ version: VERSION, setups }, null, 2);

export function loadSetups(storage: Storage): Setup[] {
  try {
    const text = storage.getItem(STORAGE_KEY);
    return text === null ? [] : parseSetups(text);
  } catch {
    return [];
  }
}

export function saveSetups(storage: Storage, setups: Setup[]): boolean {
  try {
    storage.setItem(STORAGE_KEY, exportSetups(setups));
    return true;
  } catch {
    return false;
  }
}

function freeName(setups: Setup[], wanted: string): string {
  const taken = new Set(setups.map((setup) => setup.name));
  let name = wanted;
  for (let n = 2; taken.has(name); n++) name = `${wanted} (${n})`;
  return name;
}

export const addSetup = (setups: Setup[], setup: Setup) => [...setups, { ...setup, name: freeName(setups, setup.name) }];

export function renameSetup(setups: Setup[], from: string, to: string): Setup[] {
  const others = setups.filter((setup) => setup.name !== from);
  const name = freeName(others, to);
  return setups.map((setup) => (setup.name === from ? { ...setup, name } : setup));
}

export const deleteSetup = (setups: Setup[], name: string) => setups.filter((setup) => setup.name !== name);

export const importSetups = (setups: Setup[], text: string) => parseSetups(text).reduce(addSetup, setups);
