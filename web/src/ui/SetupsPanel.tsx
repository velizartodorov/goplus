import { useState } from 'react';
import {
  addSetup, browserStorage, deleteSetup, loadSetups, readSetups, renameSetup, saveSetups,
  type Setup,
} from '../setups/setups';
import type { PartState } from '../protocol/blocks';
import { exportData, importData, type Swaps } from '../swaps/swaps';

const NOT_SAVED = 'Could not save in this browser. Export your setups to keep them.';
const DAMAGED = 'Some saved setups could not be read. A copy of the old data is kept when you next save.';
const EXPORT_NAME = 'goplus-setups.json';

interface Props {
  connected: boolean;
  snapshot(): Promise<PartState[] | null>;
  onApply(setup: Setup): void;
  swaps: Swaps;
  onSwaps(swaps: Swaps): void;
}

function download(setups: Setup[], swaps: Swaps) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([exportData(setups, swaps)], { type: 'application/json' }));
  link.download = EXPORT_NAME;
  link.click();
  URL.revokeObjectURL(link.href);
}

export function SetupsPanel({ connected, snapshot, onApply, swaps, onSwaps }: Props) {
  const [setups, setSetups] = useState(() => loadSetups(browserStorage));
  const [damaged] = useState(() => readSetups(browserStorage).damaged !== null);
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  const keep = (change: (current: Setup[]) => Setup[]) => {
    const next = change(loadOr(setups));
    setSetups(next);
    setProblem(saveSetups(browserStorage, next) ? null : NOT_SAVED);
  };

  const loadOr = (fallback: Setup[]) => {
    const stored = loadSetups(browserStorage);
    return stored.length ? stored : fallback;
  };

  async function save() {
    const parts = await snapshot();
    if (!parts) return;
    keep((current) => addSetup(current, { name: name.trim() || 'Setup', parts }));
    setName('');
  }

  async function read(file: File) {
    try {
      const text = await file.text();
      const imported = importData(loadOr(setups), swaps, text);
      keep(() => imported.setups);
      onSwaps(imported.swaps);
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
    }
  }

  return (
    <>
      <div className="row">
        <input type="text" aria-label="Setup name" placeholder="Setup name" value={name} onChange={(e) => setName(e.target.value)} />
        <button disabled={!connected} onClick={() => void save()}>Save setup</button>
      </div>
      <ul className="list">
        {setups.map((setup) => (
          <li className="sound" key={setup.name}>
            <button disabled={!connected} onClick={() => onApply(setup)}>{setup.name}</button>
            <button
              aria-label={`Rename ${setup.name}`}
              onClick={() => {
                const next = window.prompt('New name', setup.name)?.trim();
                if (next) keep((current) => renameSetup(current, setup.name, next));
              }}
            >
              Rename
            </button>
            <button
              aria-label={`Delete ${setup.name}`}
              onClick={() => {
                if (window.confirm(`Delete "${setup.name}"?`)) keep((current) => deleteSetup(current, setup.name));
              }}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
      {setups.length === 0 && <p>No saved setups yet. They stay in this browser on this device.</p>}
      <div className="row">
        <button
          disabled={setups.length === 0 && [swaps.replaced, swaps.links].every((map) => Object.keys(map).length === 0)}
          onClick={() => download(setups, swaps)}
        >Export</button>
        <label>
          Import{' '}
          <input
            type="file"
            accept=".json,application/json"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void read(file);
              event.target.value = '';
            }}
          />
        </label>
      </div>
      {damaged && <p role="alert">{DAMAGED}</p>}
      {problem && <p role="alert">{problem}</p>}
    </>
  );
}
