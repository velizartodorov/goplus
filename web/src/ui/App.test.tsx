import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createSimulator } from '../midi/simulator';
import { partAddress } from '../protocol/blocks';
import { buildDt1, buildRq1, parseDt1 } from '../protocol/sysex';
import { fakeAccess } from '../test-utils/fakeAccess';
import { click, partButton, renderConnected } from '../test-utils/renderApp';
import { App } from './App';

afterEach(cleanup);

describe('connecting and parts', () => {
  it('shows parts 1-4 with sound names after Try without keyboard', async () => {
    render(<App />);
    click('Try without keyboard');
    await screen.findByText('Pretend keyboard');
    expect(screen.queryByText('Connected')).toBeNull();
    expect(partButton(1).getAttribute('aria-label')).toBe('Part 1: 88StageGrand, Piano, On, C-1 – G9');
    expect(partButton(2).getAttribute('aria-label')).toContain('Ac Bass 1');
    expect(screen.queryByRole('button', { name: /^Part 5:/ })).toBeNull();
  });

  it('Show more reveals all 16', async () => {
    await renderConnected();
    click('Show more');
    expect(screen.getAllByRole('button', { name: /^Part \d+:/ })).toHaveLength(16);
  });

  it('shows numbers for an unknown sound', async () => {
    const simulator = createSimulator();
    const block = await new Promise<number[]>((resolve) => {
      const stop = simulator.subscribe((reply) => {
        stop();
        resolve(parseDt1(reply, 'GK')!.data);
      });
      simulator.send(buildRq1('GK', partAddress(1), 49));
    });
    block.splice(4, 3, 10, 0, 0);
    simulator.send(buildDt1('GK', partAddress(1), block));
    await renderConnected(simulator);
    expect(partButton(1).getAttribute('aria-label')).toContain('10,0,1');
  });

  it('lets you choose between two devices', async () => {
    const midi = fakeAccess({ 'Other synth': createSimulator(), 'GO:KEYS': createSimulator() });
    render(<App requestAccess={() => Promise.resolve(midi.access)} timeoutMs={20} />);
    click('Connect');
    await screen.findByRole('button', { name: 'Other synth' });
    click('GO:KEYS');
    await screen.findByText('Connected');
  });

  it('explains an unsupported browser', async () => {
    render(<App />);
    click('Connect');
    await screen.findByText(/This browser can't talk to MIDI devices/);
  });

  it('explains a refusal', async () => {
    render(<App requestAccess={() => Promise.reject(new Error('denied'))} />);
    click('Connect');
    await screen.findByText(/MIDI access was refused/);
  });

  it('offers Retry when the keyboard does not answer', async () => {
    const simulator = createSimulator();
    simulator.silent = true;
    const midi = fakeAccess({ 'GO:KEYS': simulator });
    render(<App requestAccess={() => Promise.resolve(midi.access)} timeoutMs={20} />);
    click('Connect');
    await screen.findByRole('button', { name: 'Retry' });
    simulator.silent = false;
    click('Retry');
    await screen.findByText('Connected');
  });

  it('says Not connected when the device is unplugged', async () => {
    const { unplug } = await renderConnected();
    act(unplug);
    screen.getByText('Not connected');
    screen.getByText('Last seen');
  });
});
