import { useState } from 'react';
import { CATEGORY_NAMES, SOUNDS, searchSounds, type Sound } from '../catalog/sounds';
import type { Patch } from '../protocol/blocks';

const MOST_SHOWN = 150;
const CATEGORIES = Object.keys(CATEGORY_NAMES).filter((code) => SOUNDS.some((sound) => sound.category === code));

const isSame = (a: Patch, b: Patch) => a.msb === b.msb && a.lsb === b.lsb && a.pc === b.pc;

interface Props {
  current: Patch;
  playing: Patch | null;
  onPick(patch: Patch): void;
  onPlay(patch: Patch): void;
  onStop(): void;
}

export function SoundPicker({ current, playing, onPick, onPlay, onStop }: Props) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string | null>(null);
  const found = searchSounds(SOUNDS, query, category);

  const row = (sound: Sound) => {
    const isPlaying = playing !== null && isSame(playing, sound.patch);
    return (
      <li className="sound" key={`${sound.name}-${Object.values(sound.patch).join()}`}>
        <button className={isSame(current, sound.patch) ? 'selected' : ''} onClick={() => onPick(sound.patch)}>
          {sound.name}
        </button>
        <button
          aria-label={`${isPlaying ? 'Stop' : 'Play'} ${sound.name}`}
          onClick={() => (isPlaying ? onStop() : onPlay(sound.patch))}
        >
          {isPlaying ? '■' : '▶'}
        </button>
      </li>
    );
  };

  return (
    <>
      <input
        type="search"
        aria-label="Search sounds"
        placeholder="Search sounds…"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="chips">
        {CATEGORIES.map((code) => (
          <button
            key={code}
            aria-pressed={category === code}
            onClick={() => setCategory(category === code ? null : code)}
          >
            {CATEGORY_NAMES[code]}
          </button>
        ))}
      </div>
      <ul className="list">{found.slice(0, MOST_SHOWN).map(row)}</ul>
      {found.length > MOST_SHOWN && (
        <p>Showing {MOST_SHOWN} of {found.length}. Search or pick a category to narrow them down.</p>
      )}
    </>
  );
}
