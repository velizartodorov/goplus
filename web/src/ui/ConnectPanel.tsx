import { useEffect, useRef, useState } from 'react';
import { createSimulator } from '../midi/simulator';
import type { Transport } from '../midi/transport';
import { listPorts, openPort, type Port } from '../midi/webmidi';

export type RequestAccess = () => Promise<MIDIAccess>;

const UNSUPPORTED =
  "This browser can't talk to MIDI devices. Use Chrome or Edge on a laptop, or Chrome on Android.";
const REFUSED = "MIDI access was refused. Allow it in the browser's site settings, then try again.";
const NO_DEVICE = 'No MIDI device found. Plug the keyboard in with a USB cable and switch it on.';

interface Props {
  requestAccess?: RequestAccess;
  onConnect(transport: Transport, isPretend: boolean): void;
  onUnplug(): void;
}

export function ConnectPanel({ requestAccess, onConnect, onUnplug }: Props) {
  const [ports, setPorts] = useState<Port[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const access = useRef<MIDIAccess | null>(null);
  const connectedId = useRef<string | null>(null);

  useEffect(() => () => {
    if (access.current) access.current.onstatechange = null;
  }, []);

  function open(id: string) {
    if (!access.current) return;
    connectedId.current = id;
    setPorts([]);
    onConnect(openPort(access.current, id), false);
  }

  function watchForUnplug(midi: MIDIAccess) {
    midi.onstatechange = () => {
      const available = listPorts(midi);
      setPorts((shown) => (shown.length ? available : shown));
      if (connectedId.current && !available.some((port) => port.id === connectedId.current)) {
        connectedId.current = null;
        onUnplug();
      }
    };
  }

  async function connect() {
    setProblem(null);
    if (!requestAccess) return setProblem(UNSUPPORTED);
    try {
      access.current = await requestAccess();
    } catch {
      return setProblem(REFUSED);
    }
    watchForUnplug(access.current);
    const found = listPorts(access.current);
    if (found.length === 0) setProblem(NO_DEVICE);
    else if (found.length === 1) open(found[0].id);
    else setPorts(found);
  }

  function tryWithoutKeyboard() {
    setProblem(null);
    setPorts([]);
    connectedId.current = null;
    onConnect(createSimulator(), true);
  }

  return (
    <div className="connect">
      <button onClick={() => void connect()}>Connect</button>
      <button onClick={tryWithoutKeyboard}>Try without keyboard</button>
      {ports.length > 0 && (
        <p>
          Which one is your keyboard?{' '}
          {ports.map((port) => (
            <button key={port.id} onClick={() => open(port.id)}>{port.name}</button>
          ))}
        </p>
      )}
      {problem && <p role="alert">{problem}</p>}
    </div>
  );
}
