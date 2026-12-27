import soundTable from '../../../GO-sounds.md?raw';
import type { Patch } from '../protocol/blocks';

export interface Sound {
  name: string;
  category: string;
  patch: Patch;
}

export const CATEGORY_NAMES: Record<string, string> = {
  DRM: 'Drums', PNO: 'Piano', EP: 'Electric piano', KEY: 'Keyboards', BEL: 'Bell', MLT: 'Mallet', ORG: 'Organ',
  ACD: 'Accordion', HRM: 'Harmonica', AGT: 'Acoustic guitar', EGT: 'Electric guitar', DGT: 'Distortion guitar',
  BS: 'Bass', SBS: 'Synth bass', STR: 'Strings', ORC: 'Orchestra', HIT: 'Hits', WND: 'Wind', FLT: 'Flute',
  BRS: 'Brass', SBR: 'Synth brass', SAX: 'Sax', HLD: 'Hard lead', SLD: 'Soft lead', TEK: 'Techno synth',
  PLS: 'Pulsating', FX: 'Synth FX', SYN: 'Other synth', BPD: 'Bright pad', SPD: 'Soft pad', VOX: 'Vox',
  PLK: 'Plucked', ETH: 'Ethnic', FRT: 'Fretted', PRC: 'Percussion', SFX: 'Sound FX', BTS: 'Beats',
  CMB: 'Combination', SMP: 'Samples',
};

const isNumber = (cell: string) => /^\d+$/.test(cell);

export function parseSounds(markdown: string): Sound[] {
  return markdown.split('\n').flatMap((line) => {
    const [, name, category, msb, lsb, pc] = line.split('|').map((cell) => cell.trim());
    if (![msb, lsb, pc].every((cell) => cell !== undefined && isNumber(cell))) return [];
    return [{ name, category, patch: { msb: Number(msb), lsb: Number(lsb), pc: Number(pc) } }];
  });
}

export const SOUNDS = parseSounds(soundTable);

export function searchSounds(sounds: Sound[], query: string, category: string | null): Sound[] {
  const needle = query.trim().toLowerCase();
  return sounds.filter(
    (sound) => (category === null || sound.category === category) && sound.name.toLowerCase().includes(needle),
  );
}

export const findSound = (sounds: Sound[], patch: Patch) =>
  sounds.find((sound) => sound.patch.msb === patch.msb && sound.patch.lsb === patch.lsb && sound.patch.pc === patch.pc);
