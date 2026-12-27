const PITCHES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

export const noteName = (key: number) => `${PITCHES[key % 12]}${Math.floor(key / 12) - 1}`;
