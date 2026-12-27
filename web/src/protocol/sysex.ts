export type Model = 'GK' | 'GP';

export const MODEL_IDS: Record<Model, number[]> = { GK: [0, 0, 0, 0x3c], GP: [0, 0, 0, 0x3d] };
export const IDENTITY_REQUEST = [0xf0, 0x7e, 0x10, 0x06, 0x01, 0xf7];

const IDENTITY_REPLY_START = [0xf0, 0x7e, 0x10, 0x06, 0x02, 0x41];
const RQ1 = 0x11;
const DT1 = 0x12;
const HEADER_LENGTH = 12;

const startsWith = (message: number[], prefix: number[]) => prefix.every((byte, i) => message[i] === byte);
const addressBytes = (address: number) => [24, 16, 8, 0].map((shift) => (address >>> shift) & 0xff);
const sevenBitSize = (size: number) => [21, 14, 7, 0].map((shift) => (size >>> shift) & 0x7f);
const checksum = (bytes: number[]) => (128 - (bytes.reduce((sum, byte) => sum + byte, 0) % 128)) & 0x7f;

function frame(model: Model, command: number, address: number, body: number[]): number[] {
  const payload = [...addressBytes(address), ...body];
  return [0xf0, 0x41, 0x10, ...MODEL_IDS[model], command, ...payload, checksum(payload), 0xf7];
}

export const buildRq1 = (model: Model, address: number, size: number) => frame(model, RQ1, address, sevenBitSize(size));

export const buildDt1 = (model: Model, address: number, data: number[]) => frame(model, DT1, address, data);

export function parseIdentity(message: number[]): Model | null {
  if (!startsWith(message, IDENTITY_REPLY_START)) return null;
  const family = message[IDENTITY_REPLY_START.length];
  return (Object.keys(MODEL_IDS) as Model[]).find((model) => MODEL_IDS[model][3] === family) ?? null;
}

export function parseDt1(message: number[], model: Model): { address: number; data: number[] } | null {
  const header = [0xf0, 0x41, 0x10, ...MODEL_IDS[model], DT1];
  if (message.length < HEADER_LENGTH + 2 || !startsWith(message, header) || message.at(-1) !== 0xf7) return null;
  const payload = message.slice(header.length, -2);
  if (checksum(payload) !== message.at(-2)) return null;
  const address = payload.slice(0, 4).reduce((value, byte) => value * 256 + byte, 0);
  return { address, data: payload.slice(4) };
}
