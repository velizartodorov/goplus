import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { createSimulator } from '../midi/simulator';
import { buildDt1 } from '../protocol/sysex';
import { click, partButton, renderConnected } from '../test-utils/renderApp';

afterEach(cleanup);

const partLabel = (part: number) => partButton(part).getAttribute('aria-label')!;

async function openStrings(part = 2) {
  const app = await renderConnected();
  fireEvent.click(partButton(part));
  click('Strings');
  return app;
}

const holds = (part: number, sound: string) => waitFor(() => expect(partLabel(part)).toContain(`: ${sound},`));

describe('swapping sounds', () => {
  it('tapping a sound puts it on the part', async () => {
    await openStrings();
    click('JUNO Strings');
    await holds(2, 'JUNO Strings');
  });

  it('searches by name', async () => {
    await openStrings();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search sounds' }), { target: { value: 'chamber' } });
    screen.getByRole('button', { name: 'Chamber Str1' });
    expect(screen.queryByRole('button', { name: 'JUNO Strings' })).toBeNull();
  });

  it('Undo restores the previous sound', async () => {
    await openStrings();
    click('JUNO Strings');
    await holds(2, 'JUNO Strings');
    click('Undo');
    await holds(2, 'Ac Bass 1');
  });

  it('after three quick taps the last wins and Undo gives the second', async () => {
    await openStrings();
    click('String Ens');
    click('JUNO Strings');
    click('Chamber Str1');
    await holds(2, 'Chamber Str1');
    click('Undo');
    await holds(2, 'JUNO Strings');
  });

  it('Play assigns and starts the demo, closing stops it', async () => {
    const { simulator } = await openStrings();
    click('Play JUNO Strings');
    await waitFor(() => expect(simulator.demo).toBe(2));
    await holds(2, 'JUNO Strings');
    screen.getByRole('button', { name: 'Stop JUNO Strings' });
    click('Back to parts');
    await waitFor(() => expect(simulator.demo).toBe(0));
  });

  it('part 1 cannot be switched off', async () => {
    await renderConnected();
    fireEvent.click(partButton(1));
    expect((screen.getByRole('checkbox', { name: 'On' }) as HTMLInputElement).disabled).toBe(true);
  });

  it('changes on/off, volume, octave and key range', async () => {
    await renderConnected();
    fireEvent.click(partButton(2));
    fireEvent.click(screen.getByRole('checkbox', { name: 'On' }));
    await waitFor(() => expect(partLabel(2)).toContain(', Off,'));
    const volume = screen.getByRole('slider', { name: 'Volume' });
    fireEvent.change(volume, { target: { value: '80' } });
    fireEvent.pointerUp(volume);
    fireEvent.change(screen.getByRole('combobox', { name: 'Octave' }), { target: { value: '-1' } });
    fireEvent.change(screen.getByRole('combobox', { name: 'Highest key' }), { target: { value: '59' } });
    await waitFor(() => expect(partLabel(2)).toContain('C-1 – B3'));
    click('Refresh');
    await screen.findByText('Connected');
    fireEvent.click(partButton(2));
    expect((screen.getByRole('slider', { name: 'Volume' }) as HTMLInputElement).value).toBe('80');
    expect((screen.getByRole('combobox', { name: 'Octave' }) as HTMLSelectElement).value).toBe('-1');
  });

  it('choosing the sound the part already has keeps Undo', async () => {
    await openStrings();
    click('Play JUNO Strings');
    await screen.findByRole('button', { name: 'Stop JUNO Strings' });
    click('JUNO Strings');
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Stop JUNO Strings' })).toBeNull());
    click('Refresh');
    await screen.findByText('Connected');
    fireEvent.click(partButton(2));
    click('Undo');
    await holds(2, 'Ac Bass 1');
  });

  it('Undo is only offered on the part that was changed', async () => {
    await openStrings();
    click('JUNO Strings');
    await holds(2, 'JUNO Strings');
    fireEvent.click(partButton(1));
    expect((screen.getByRole('button', { name: 'Undo' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('says when the keyboard does not take a change', async () => {
    const { simulator } = await openStrings();
    const send = simulator.send;
    simulator.send = (message) => {
      if (message[7] !== 0x12) send(message);
    };
    click('JUNO Strings');
    await screen.findByText('The keyboard did not take the change.');
    expect(partLabel(2)).toContain('Ac Bass 1');
    expect((screen.getByRole('button', { name: 'Undo' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('says the result is unknown when the answer after a change is lost', async () => {
    const { simulator } = await openStrings();
    const send = simulator.send;
    simulator.send = (message) => {
      send(message);
      if (message[7] === 0x12) simulator.silent = true;
    };
    click('JUNO Strings');
    await screen.findByText(/may or may not have been made/, {}, { timeout: 2000 });
  });

  it.each([
    { name: 'closing the picker', next: () => click('Back to parts') },
    { name: 'choosing another sound', next: () => click('Chamber Str1') },
  ])('does not start a demo after $name', async ({ next }) => {
    const { simulator } = await openStrings();
    click('Play JUNO Strings');
    next();
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(simulator.demo).toBe(0);
  });

  it('says when the keyboard plays one sound, and part 1 is that sound', async () => {
    const simulator = createSimulator();
    simulator.send(buildDt1('GK', 0x01000000, [1, 85, 64, 0, 121, 0, 6]));
    await renderConnected(simulator);
    screen.getByText(/playing one sound/);
    expect(partLabel(1)).toContain(': Harpsichord');
  });

  it('shows every sound of a chosen group', async () => {
    await openStrings();
    expect(screen.queryByText(/Showing 150 of/)).toBeNull();
    click('Synths');
    expect(screen.queryByText(/Showing 150 of/)).toBeNull();
    expect(screen.getAllByRole('button', { name: /^Play / }).length).toBeGreaterThan(150);
  });

  it('a failed change keeps the old sound and says so', async () => {
    const { simulator } = await openStrings();
    simulator.silent = true;
    click('JUNO Strings');
    await screen.findByText("The change didn't reach the keyboard.");
    expect(partLabel(2)).toContain('Ac Bass 1');
  });
});
