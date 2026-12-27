import { useState } from 'react';
import { BUTTONS, type ButtonSound } from '../catalog/buttons';
import { SOUNDS, findSound } from '../catalog/sounds';
import type { Pick } from '../device/picks';
import type { Patch } from '../protocol/blocks';
import {
  patchKey, replacementFor, soundOf, withLink, withReplacement, withoutLink, withoutReplacement, type Swaps,
} from '../swaps/swaps';
import { SoundPicker } from './SoundPicker';

const ALL_BUTTONS = Object.values(BUTTONS).flat();

interface Props {
  swaps: Swaps;
  lastPick: Pick | null;
  onSwaps(swaps: Swaps): void;
  onSend(patch: Patch): void;
}

export function ButtonsPanel({ swaps, lastPick, onSwaps, onSend }: Props) {
  const [group, setGroup] = useState(Object.keys(BUTTONS)[0]);
  const [selected, setSelected] = useState<ButtonSound | null>(null);
  const [replacing, setReplacing] = useState<Patch | null>(null);
  // Only a pick made after the entry was opened may be linked to it.
  const [pickAtOpen, setPickAtOpen] = useState<Pick | null>(null);

  const nameOf = (patch: Patch) => {
    const button = ALL_BUTTONS.find((entry) => {
      const known = soundOf(swaps, entry);
      return known && patchKey(known) === patchKey(patch);
    });
    return button?.name ?? findSound(SOUNDS, patch)?.name ?? patchKey(patch);
  };

  const open = (entry: ButtonSound) => {
    setSelected(entry);
    setReplacing(null);
    setPickAtOpen(lastPick);
    const patch = soundOf(swaps, entry);
    if (patch) onSend(replacementFor(swaps, patch) ?? patch);
  };

  const label = (entry: ButtonSound, index: number) => {
    const patch = soundOf(swaps, entry);
    const replacement = patch && replacementFor(swaps, patch);
    const note = !patch ? ' (not linked)' : replacement ? ` → ${nameOf(replacement)}` : '';
    return `${index + 1} ${entry.name}${note}`;
  };

  const chosen = selected && soundOf(swaps, selected);
  const newPick = lastPick && lastPick !== pickAtOpen ? lastPick.patch : null;
  const linkable = newPick && (!chosen || patchKey(newPick) !== patchKey(chosen)) ? newPick : null;
  const anyReplaced = Object.keys(swaps.replaced).length > 0;

  return (
    <>
      {lastPick && (
        <div className="row">
          <span>Picked on the keyboard: {nameOf(lastPick.patch)}</span>
          <button onClick={() => setReplacing(lastPick.patch)}>Replace the picked sound</button>
        </div>
      )}
      <div className="chips">
        {Object.keys(BUTTONS).map((name) => (
          <button
            key={name}
            aria-pressed={group === name}
            onClick={() => {
              setGroup(name);
              setSelected(null);
              setReplacing(null);
            }}
          >
            {name}
          </button>
        ))}
      </div>
      {selected && (
        <div className="row chosen">
          <h2>{selected.name}</h2>
          {chosen ? (
            <>
              <button onClick={() => setReplacing(chosen)}>Replace</button>
              <button
                disabled={!replacementFor(swaps, chosen)}
                onClick={() => {
                  onSwaps(withoutReplacement(swaps, chosen));
                  onSend(chosen);
                }}
              >
                Restore
              </button>
            </>
          ) : (
            !linkable && <span>Pick this sound on the keyboard, then confirm it here.</span>
          )}
          {linkable && (
            <button onClick={() => onSwaps(withLink(swaps, selected.id, linkable))}>This is {selected.name}</button>
          )}
          {swaps.links[selected.id] && <button onClick={() => onSwaps(withoutLink(swaps, selected.id))}>Unlink</button>}
        </div>
      )}
      {replacing ? (
        <div className="picker">
          <div className="row">
            <h2>Replace {nameOf(replacing)} with…</h2>
            <button onClick={() => setReplacing(null)}>Cancel</button>
          </div>
          <SoundPicker
            current={replacementFor(swaps, replacing) ?? replacing}
            playing={null}
            onPick={(patch) => {
              onSwaps(withReplacement(swaps, replacing, patch));
              onSend(patch);
              setReplacing(null);
            }}
            onPlay={onSend}
            onStop={() => undefined}
          />
        </div>
      ) : (
        <>
          <ul className="list">
            {BUTTONS[group].map((entry, index) => (
              <li className="sound" key={entry.id}>
                <button className={selected?.id === entry.id ? 'selected' : ''} onClick={() => open(entry)}>
                  {label(entry, index)}
                </button>
              </li>
            ))}
          </ul>
          <button
            disabled={!anyReplaced}
            onClick={() => {
              if (!window.confirm('Restore every replaced sound?')) return;
              onSwaps({ ...swaps, replaced: {} });
              if (lastPick && replacementFor(swaps, lastPick.patch)) onSend(lastPick.patch);
            }}
          >
            Restore all
          </button>
        </>
      )}
    </>
  );
}
