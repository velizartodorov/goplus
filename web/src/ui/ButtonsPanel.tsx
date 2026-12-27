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
const NOTHING: Patch = { msb: -1, lsb: -1, pc: -1 };

interface Props {
  swaps: Swaps;
  lastPick: Pick | null;
  onSwaps(swaps: Swaps): void;
  onSend(patch: Patch): void;
}

export function ButtonsPanel({ swaps, lastPick, onSwaps, onSend }: Props) {
  const [group, setGroup] = useState(Object.keys(BUTTONS)[0]);
  const [selected, setSelected] = useState<ButtonSound | null>(null);
  // Set when the last pick, not the entry on the left, is what you are replacing.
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
  const linkable = selected && newPick && (!chosen || patchKey(newPick) !== patchKey(chosen)) ? newPick : null;
  const target = replacing ?? chosen ?? null;
  const replacement = target ? replacementFor(swaps, target) : undefined;
  const anyReplaced = Object.keys(swaps.replaced).length > 0;

  const title = replacing
    ? `Replace ${nameOf(replacing)} with…`
    : selected
      ? `Replace ${selected.name} with…`
      : 'Choose a sound on the left';

  return (
    <>
      {lastPick && (
        <div className="row">
          <span>Picked on the keyboard: {nameOf(lastPick.patch)}</span>
          <button onClick={() => setReplacing(lastPick.patch)}>Replace the picked sound</button>
        </div>
      )}
      <div className="columns">
        <section aria-label="On the keyboard">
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
        </section>
        <section aria-label="Swap with" className="picker">
          <div className="row">
            <h2>{title}</h2>
            {target && (
              <button
                disabled={!replacement}
                onClick={() => {
                  onSwaps(withoutReplacement(swaps, target));
                  onSend(target);
                }}
              >
                Restore
              </button>
            )}
          </div>
          {selected && !replacing && (
            <div className="row">
              {!chosen && !linkable && <span>Pick this sound on the keyboard, then confirm it here.</span>}
              {linkable && (
                <button onClick={() => onSwaps(withLink(swaps, selected.id, linkable))}>This is {selected.name}</button>
              )}
              {swaps.links[selected.id] && (
                <button onClick={() => onSwaps(withoutLink(swaps, selected.id))}>Unlink</button>
              )}
            </div>
          )}
          <SoundPicker
            current={replacement ?? target ?? NOTHING}
            playing={null}
            onPick={onSend}
            onPlay={onSend}
            onStop={() => undefined}
            action={(sound) => (
              <button
                aria-label={`Swap in ${sound.name}`}
                disabled={!target}
                onClick={() => {
                  if (!target) return;
                  onSwaps(withReplacement(swaps, target, sound.patch));
                  onSend(sound.patch);
                }}
              >
                Swap
              </button>
            )}
          />
        </section>
      </div>
    </>
  );
}
