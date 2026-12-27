import type { Transport } from './transport';

export interface Port {
  id: string;
  name: string;
}

export function listPorts(access: MIDIAccess): Port[] {
  const outputNames = new Set([...access.outputs.values()].map((output) => output.name));
  return [...access.inputs.values()].flatMap(({ id, name }) =>
    name && outputNames.has(name) ? [{ id, name }] : [],
  );
}

export function openPort(access: MIDIAccess, id: string): Transport {
  const input = access.inputs.get(id);
  const output = [...access.outputs.values()].find((candidate) => candidate.name === input?.name);
  if (!input || !output) throw new Error('That MIDI device is no longer connected.');
  return {
    send: (message) => output.send(message),
    subscribe(listener) {
      const onMessage = (event: Event) => {
        const { data } = event as MIDIMessageEvent;
        if (data) listener([...data]);
      };
      void input.open();
      input.addEventListener('midimessage', onMessage);
      return () => input.removeEventListener('midimessage', onMessage);
    },
  };
}
