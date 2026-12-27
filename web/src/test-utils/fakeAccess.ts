import type { Simulator } from '../midi/simulator';

export function fakeAccess(devices: Record<string, Simulator>, extraInputs: string[] = []) {
  const inputs = new Map<string, unknown>();
  const outputs = new Map<string, unknown>();
  Object.entries(devices).forEach(([name, simulator], i) => {
    const input = {
      id: `in-${i}`,
      name,
      open: () => Promise.resolve(),
      addEventListener: (_: string, listener: (event: { data: Uint8Array }) => void) => {
        const unsubscribe = simulator.subscribe((message) => listener({ data: Uint8Array.from(message) }));
        input.close = unsubscribe;
      },
      removeEventListener: () => input.close(),
      close: () => {},
    };
    inputs.set(input.id, input);
    outputs.set(`out-${i}`, { id: `out-${i}`, name, send: (message: number[]) => simulator.send(message) });
  });
  extraInputs.forEach((name) => inputs.set(name, { id: name, name }));
  const access = { inputs, outputs, onstatechange: null as null | (() => void) };
  const unplug = () => {
    inputs.clear();
    outputs.clear();
    access.onstatechange?.();
  };
  return { access: access as unknown as MIDIAccess, unplug };
}
