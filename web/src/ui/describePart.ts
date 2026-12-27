import { CATEGORY_NAMES, SOUNDS, findSound } from '../catalog/sounds';
import type { PartState } from '../protocol/blocks';
import { noteName } from './noteNames';

export function describePart(part: PartState) {
  const sound = findSound(SOUNDS, part.patch);
  const { msb, lsb, pc } = part.patch;
  return {
    name: sound?.name ?? `${msb},${lsb},${pc}`,
    details: [
      ...(sound ? [CATEGORY_NAMES[sound.category]] : []),
      part.on ? 'On' : 'Off',
      `${noteName(part.lowKey)} – ${noteName(part.highKey)}`,
    ],
  };
}
