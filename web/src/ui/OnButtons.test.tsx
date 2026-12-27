// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { createSimulator, type Simulator } from '../midi/simulator';
import { buildDt1 } from '../protocol/sysex';
import { click, renderConnected } from '../test-utils/renderApp';

const row = (button: string) => within(screen.getByRole('listitem', { name: `${button} button` }));
const channelMessages = (simulator: Simulator) => simulator.sent.filter((message) => message[0] !== 0xf0);

const open = async (simulator = createSimulator()) => {
  await renderConnected(simulator);
  click('On buttons');
  await screen.findByRole('listitem', { name: 'Organ button' });
  return simulator;
};
const putStringsOnOrgan = async () => {
  fireEvent.click(row('Organ').getByRole('button', { name: 'Change' }));
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'JUNO Strings' } });
  fireEvent.click(screen.getAllByRole('button', { name: 'JUNO Strings' })[0]);
  await waitFor(() => row('Organ').getByText('JUNO Strings'));
};

beforeEach(() => localStorage.clear());

describe('one sound per button', () => {
  it('sends the sound on that button channel and shows what the keyboard then holds', async () => {
    const simulator = await open();
    simulator.sent.length = 0;
    await putStringsOnOrgan();
    expect(channelMessages(simulator)).toEqual([[0xb1, 0, 87], [0xb1, 32, 67], [0xc1, 26]]);
  });

  it('says when the button no longer holds your sound, and sends it again', async () => {
    const simulator = await open();
    await putStringsOnOrgan();
    act(() => [[0xb1, 0, 87], [0xb1, 32, 64], [0xc1, 0]].forEach((message) => simulator.send(message)));
    click('Read the buttons again');
    await waitFor(() => row('Organ').getByText(/You put JUNO Strings here/));
    fireEvent.click(row('Organ').getByRole('button', { name: 'Send again' }));
    await waitFor(() => expect(row('Organ').queryByText(/You put/)).toBeNull());
  });

  it('does not overwrite your buttons when you tap sounds before pressing one', async () => {
    const simulator = createSimulator();
    simulator.send(buildDt1('GK', 0x01000000, [1, 85, 64, 0, 87, 64, 0]));
    await open(simulator);
    await putStringsOnOrgan();
    click('Buttons');
    simulator.sent.length = 0;
    click(/^1 StageGrand/);
    await screen.findByText(/Press any sound button on the keyboard once/);
    expect(channelMessages(simulator)).toEqual([]);
  });
});
