import { useState } from 'react';
import { ButtonsPanel } from './ButtonsPanel';
import { OnButtonsPanel } from './OnButtonsPanel';
import { ConnectPanel, type RequestAccess } from './ConnectPanel';
import { PartControls } from './PartControls';
import { PartsList } from './PartsList';
import { SetupsPanel } from './SetupsPanel';
import { SoundPicker } from './SoundPicker';
import { describePart } from './describePart';
import { useKeyboard } from './useKeyboard';
import { useWakeLock } from './useWakeLock';

const browserAccess: RequestAccess | undefined =
  typeof navigator.requestMIDIAccess === 'function'
    ? () => navigator.requestMIDIAccess({ sysex: true })
    : undefined;

const TABS = ['Parts', 'Buttons', 'On buttons', 'Setups'] as const;
type Tab = (typeof TABS)[number];

interface Props {
  requestAccess?: RequestAccess;
  timeoutMs?: number;
}

export function App({ requestAccess = browserAccess, timeoutMs }: Props) {
  const keyboard = useKeyboard(timeoutMs);
  const [selected, setSelected] = useState<number | null>(null);
  const { status, parts, message, notice, playing } = keyboard;
  const [tab, setTab] = useState<Tab>('Parts');
  const [pretend, setPretend] = useState(false);
  const editing = status === 'on' && tab === 'Parts' ? parts.find((part) => part.part === selected) : undefined;

  useWakeLock(status === 'on');

  const select = (part: number | null) => {
    keyboard.stopPreview();
    setSelected(part);
  };

  return (
    <main>
      <header>
        <h1>GO:Plus</h1>
        <span className={status}>{status !== 'on' ? 'Not connected' : pretend ? 'Pretend keyboard' : 'Connected'}</span>
      </header>
      <ConnectPanel requestAccess={requestAccess} onConnect={(transport, isPretend) => {
          setPretend(isPretend);
          void keyboard.connect(transport);
        }} onUnplug={keyboard.disconnect} />
      {status === 'reading' && <p>Reading the keyboard…</p>}
      {message && <p role="alert">{message}</p>}
      {notice && <p>{notice}</p>}
      {status === 'on' && keyboard.singleSound && (
        <p>
          The keyboard is playing one sound, so part 1 is what your keys play. Parts 2–16, and the volume, octave and
          key range of a split, aren't heard in this mode.
        </p>
      )}
      {status === 'error' && <button onClick={() => void keyboard.refresh()}>Retry</button>}
      {status === 'on' && <button onClick={() => void keyboard.refresh()}>Refresh</button>}
      <nav className="row">
        {TABS.map((name) => (
          <button
            key={name}
            aria-pressed={tab === name}
            onClick={() => {
              select(null);
              setTab(name);
            }}
          >
            {name}
          </button>
        ))}
      </nav>
      {keyboard.swapsUnsaved && <p role="alert">Could not save your replacements in this browser.</p>}
      {tab === 'Buttons' && (
        <section>
          <ButtonsPanel
            swaps={keyboard.swaps}
            lastPick={keyboard.lastPick}
            onSwaps={keyboard.changeSwaps}
            onSend={(patch) => void keyboard.sendToKeys(patch)}
          />
        </section>
      )}
      {tab === 'On buttons' && (
        <section>
          <OnButtonsPanel
            connected={status === 'on'}
            slots={keyboard.slots}
            kept={keyboard.kept}
            onRead={() => void keyboard.readSlots()}
            onPut={(button, patch) => void keyboard.putOnButton(button, patch)}
          />
        </section>
      )}
      <div className={editing ? 'layout picking' : 'layout'} hidden={tab === 'Buttons' || tab === 'On buttons'}>
        <section className={status === 'on' || status === 'reading' || tab !== 'Parts' ? 'parts' : 'parts stale'}>
          {tab === 'Setups' ? (
            <SetupsPanel
              connected={status === 'on'}
              snapshot={keyboard.refresh}
              onApply={(setup) => void keyboard.apply(setup)}
              swaps={keyboard.swaps}
              onSwaps={keyboard.changeSwaps}
            />
          ) : (
            parts.length > 0 && (
              <>
                {(status === 'off' || status === 'error') && <p>Last seen</p>}
                <PartsList parts={parts} selected={selected} onSelect={select} />
              </>
            )
          )}
        </section>
          {editing && (
            <section className="picker">
              <div className="row">
                <button className="back" onClick={() => select(null)}>Back to parts</button>
                <h2>Part {editing.part}: {describePart(editing).name}</h2>
                <button disabled={keyboard.undoPart !== editing.part} onClick={() => void keyboard.undo()}>Undo</button>
              </div>
              <PartControls
                key={editing.part}
                part={editing}
                onChange={(changes) => void keyboard.change(editing.part, changes)}
              />
              <SoundPicker
                current={editing.patch}
                playing={playing}
                onPick={(patch) => {
                  keyboard.stopPreview();
                  void keyboard.change(editing.part, { patch });
                }}
                onPlay={(patch) => {
                  keyboard.stopPreview();
                  void keyboard.preview(editing.part, patch);
                }}
                onStop={keyboard.stopPreview}
              />
            </section>
          )}
      </div>
    </main>
  );
}
