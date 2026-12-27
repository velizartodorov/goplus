import { useState, type ReactNode } from 'react';
import { GROUPS, SOUNDS, searchSounds, type Sound } from '../catalog/sounds';
import type { Patch } from '../protocol/blocks';

const MOST_SHOWN = 150;

const isSame = (a: Patch, b: Patch) => a.msb === b.msb && a.lsb === b.lsb && a.pc === b.pc;

interface Props {
  current: Patch;
  playing: Patch | null;
  onPick(patch: Patch): void;
  onPlay(patch: Patch): void;
  onStop(): void;
  /** Replaces the demo button on each row. */
  action?(sound: Sound): ReactNode;
}

export function SoundPicker({ current, playing, onPick, onPlay, onStop, action }: Props) {
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<string | null>(null);
  const found = searchSounds(SOUNDS, query, group);
  const shown = group === null ? found.slice(0, MOST_SHOWN) : found;

  const row = (sound: Sound) => {
    const isPlaying = playing !== null && isSame(playing, sound.patch);
    return (
      <li className="sound" key={`${sound.name}-${Object.values(sound.patch).join()}`}>
        <button className={isSame(current, sound.patch) ? 'selected' : ''} onClick={() => onPick(sound.patch)}>
          {sound.name}
        </button>
        {action ? (
          action(sound)
        ) : (
          <button
            aria-label={`${isPlaying ? 'Stop' : 'Play'} ${sound.name}`}
            onClick={() => (isPlaying ? onStop() : onPlay(sound.patch))}
          >
            {isPlaying ? '■' : '▶'}
          </button>
        )}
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
        {Object.keys(GROUPS).map((name) => (
          <button key={name} aria-pressed={group === name} onClick={() => setGroup(group === name ? null : name)}>
            {name}
          </button>
        ))}
      </div>
      <ul className="list">{shown.map(row)}</ul>
      {found.length > shown.length && (
        <p>Showing {shown.length} of {found.length}. Search or pick a group to narrow them down.</p>
      )}
    </>
  );
}
