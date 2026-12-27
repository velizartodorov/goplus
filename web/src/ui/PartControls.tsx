import { useState } from 'react';
import { ALWAYS_ON_PART, type PartChanges, type PartState } from '../protocol/blocks';
import { noteName } from './noteNames';

const OCTAVES = [-3, -2, -1, 0, 1, 2, 3];
const KEYS = Array.from({ length: 128 }, (_, key) => key);

interface Props {
  part: PartState;
  onChange(changes: PartChanges): void;
}

export function PartControls({ part, onChange }: Props) {
  const [dragged, setDragged] = useState<number | null>(null);

  const sendVolume = () => {
    if (dragged !== null && dragged !== part.volume) onChange({ volume: dragged });
    setDragged(null);
  };

  const keySelect = (label: string, field: 'lowKey' | 'highKey', allowed: (key: number) => boolean) => (
    <label>
      {label}{' '}
      <select value={part[field]} onChange={(event) => onChange({ [field]: Number(event.target.value) })}>
        {KEYS.filter(allowed).map((key) => (
          <option key={key} value={key}>{noteName(key)}</option>
        ))}
      </select>
    </label>
  );

  return (
    <div className="row">
      <label>
        <input
          type="checkbox"
          checked={part.on}
          disabled={part.part === ALWAYS_ON_PART}
          onChange={(event) => onChange({ on: event.target.checked })}
        />{' '}
        On
      </label>
      <label>
        Volume{' '}
        <input
          type="range"
          min={0}
          max={127}
          value={dragged ?? part.volume}
          onChange={(event) => setDragged(Number(event.target.value))}
          onPointerUp={sendVolume}
          onKeyUp={sendVolume}
          onBlur={sendVolume}
        />
      </label>
      <label>
        Octave{' '}
        <select value={part.octave} onChange={(event) => onChange({ octave: Number(event.target.value) })}>
          {OCTAVES.map((octave) => (
            <option key={octave} value={octave}>{octave > 0 ? `+${octave}` : octave}</option>
          ))}
        </select>
      </label>
      {keySelect('Lowest key', 'lowKey', (key) => key <= part.highKey || key === part.lowKey)}
      {keySelect('Highest key', 'highKey', (key) => key >= part.lowKey || key === part.highKey)}
    </div>
  );
}
