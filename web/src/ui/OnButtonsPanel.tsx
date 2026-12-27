import { useEffect, useState } from 'react';
import { SOUNDS, findSound } from '../catalog/sounds';
import { BUTTON_CHANNEL } from '../device/picks';
import type { Patch } from '../protocol/blocks';
import type { Kept } from '../slots/kept';
import { patchKey } from '../swaps/swaps';
import { SoundPicker } from './SoundPicker';

interface Props {
  connected: boolean;
  slots: Record<string, Patch> | null;
  kept: Kept;
  onRead(): void;
  onPut(button: string, patch: Patch): void;
}

const nameOf = (patch: Patch) => findSound(SOUNDS, patch)?.name ?? patchKey(patch);

export function OnButtonsPanel({ connected, slots, kept, onRead, onPut }: Props) {
  const [changing, setChanging] = useState<string | null>(null);

  useEffect(() => {
    if (connected) onRead();
    // Read once per connection; onRead is stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected]);

  if (!connected) return <p>Connect the keyboard to see what its buttons hold.</p>;

  if (changing) {
    return (
      <div className="picker">
        <div className="row">
          <h2>Put on the {changing} button</h2>
          <button onClick={() => setChanging(null)}>Cancel</button>
        </div>
        <SoundPicker
          current={slots?.[changing] ?? { msb: -1, lsb: -1, pc: -1 }}
          playing={null}
          onPick={(patch) => {
            onPut(changing, patch);
            setChanging(null);
          }}
          onPlay={() => undefined}
          onStop={() => undefined}
          action={() => null}
        />
      </div>
    );
  }

  return (
    <>
      <p>
        Each button holds one sound, and keeps it with the computer unplugged. Pressing − or + on that button
        replaces it. Only Organ has been tested through switching off.
      </p>
      {!slots && <p>Reading the buttons…</p>}
      {slots && (
        <ul className="list">
          {Object.keys(BUTTON_CHANNEL).map((button) => {
            const held = slots[button];
            const wanted = kept[button];
            if (!held) return null;
            return (
              <li className="row" key={button} aria-label={`${button} button`}>
                <strong>{button}</strong>
                <span>{nameOf(held)}</span>
                <button onClick={() => setChanging(button)}>Change</button>
                {wanted && patchKey(wanted) !== patchKey(held) && (
                  <>
                    <span>You put {nameOf(wanted)} here.</span>
                    <button onClick={() => onPut(button, wanted)}>Send again</button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <button onClick={onRead}>Read the buttons again</button>
    </>
  );
}
