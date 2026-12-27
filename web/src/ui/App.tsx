import { useState } from 'react';
import { ConnectPanel, type RequestAccess } from './ConnectPanel';
import { PartsList } from './PartsList';
import { useKeyboard } from './useKeyboard';

const browserAccess: RequestAccess | undefined =
  typeof navigator.requestMIDIAccess === 'function'
    ? () => navigator.requestMIDIAccess({ sysex: true })
    : undefined;

interface Props {
  requestAccess?: RequestAccess;
  timeoutMs?: number;
}

export function App({ requestAccess = browserAccess, timeoutMs }: Props) {
  const keyboard = useKeyboard(timeoutMs);
  const [selected, setSelected] = useState<number | null>(null);
  const { status, parts, message } = keyboard;

  return (
    <main>
      <header>
        <h1>GO:Plus</h1>
        <span className={status}>{status === 'on' ? 'Connected' : 'Not connected'}</span>
      </header>
      <ConnectPanel requestAccess={requestAccess} onConnect={keyboard.connect} onUnplug={keyboard.disconnect} />
      {status === 'reading' && <p>Reading the keyboard…</p>}
      {message && <p role="alert">{message}</p>}
      {status === 'error' && <button onClick={() => void keyboard.refresh()}>Retry</button>}
      {status === 'on' && <button onClick={() => void keyboard.refresh()}>Refresh</button>}
      {parts.length > 0 && (
        <section className={status === 'on' || status === 'reading' ? 'parts' : 'parts stale'}>
          {(status === 'off' || status === 'error') && <p>Last seen</p>}
          <PartsList parts={parts} selected={selected} onSelect={setSelected} />
        </section>
      )}
    </main>
  );
}
