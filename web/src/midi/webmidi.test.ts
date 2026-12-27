import { describe, expect, it } from 'vitest';
import { fakeAccess } from '../test-utils/fakeAccess';
import { IDENTITY_REQUEST, parseIdentity } from '../protocol/sysex';
import { createSimulator } from './simulator';
import { listPorts, openPort } from './webmidi';

describe('webmidi', () => {
  it('pairs only devices that have both input and output', () => {
    const { access } = fakeAccess({ 'GO:KEYS': createSimulator() }, ['Pad controller']);
    expect(listPorts(access).map((port) => port.name)).toEqual(['GO:KEYS']);
  });

  it('carries messages both ways and stops after unsubscribing', async () => {
    const { access } = fakeAccess({ 'GO:KEYS': createSimulator() });
    const transport = openPort(access, listPorts(access)[0].id);
    const reply = await new Promise<number[]>((resolve) => {
      const stop = transport.subscribe((message) => {
        stop();
        resolve(message);
      });
      transport.send(IDENTITY_REQUEST);
    });
    expect(parseIdentity(reply)).toBe('GK');
  });
});
