import type { Patch } from '../protocol/blocks';
import { browserStorage } from '../setups/setups';

/** The sound you put on each tone button, by button name. */
export type Kept = Record<string, Patch>;

const STORAGE_KEY = 'goplus.kept';

export function loadKept(): Kept {
  try {
    return (JSON.parse(browserStorage.getItem(STORAGE_KEY) ?? 'null') as Kept | null) ?? {};
  } catch {
    return {};
  }
}

export function saveKept(kept: Kept) {
  try {
    browserStorage.setItem(STORAGE_KEY, JSON.stringify(kept));
  } catch {
    // The keyboard keeps the sound either way; only the reminder is lost.
  }
}
