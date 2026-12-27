// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSimulator, type Simulator } from '../midi/simulator';
import { buildDt1 } from '../protocol/sysex';
import { click, renderConnected } from '../test-utils/renderApp';

const SUPERDIST = { msb: 87, lsb: 65, pc: 17 };
const STRINGS_ON_CHANNEL_2 = [[0xb1, 0, 87], [0xb1, 32, 67], [0xc1, 26]];

const open = async () => {
  const connected = await renderConnected();
  click('Buttons');
  return connected;
};
const press = (simulator: Simulator, channel: number, patch = SUPERDIST) => act(() => simulator.press(channel, patch));
const channelMessages = (simulator: Simulator) => simulator.sent.filter((message) => message[0] !== 0xf0);
const left = () => within(screen.getByRole('region', { name: 'On the keyboard' }));
const right = () => within(screen.getByRole('region', { name: 'Swap with' }));
const group = (name: string) => fireEvent.click(left().getByRole('button', { name }));
const search = () => fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'JUNO Strings' } });
const pickStrings = () => {
  search();
  fireEvent.click(right().getAllByRole('button', { name: 'Swap in JUNO Strings' })[0]);
};
const replaceSuperDist = () => {
  group('Organ');
  click(/^16 SuperDist Ld/);
  pickStrings();
};

beforeEach(() => localStorage.clear());

describe('buttons screen', () => {
  it('plays your replacement when the sound is picked on the keyboard', async () => {
    const { simulator } = await open();
    replaceSuperDist();
    screen.getByRole('button', { name: /^16 SuperDist Ld → JUNO Strings/ });
    simulator.sent.length = 0;
    press(simulator, 1);
    await waitFor(() => expect(channelMessages(simulator)).toEqual(STRINGS_ON_CHANNEL_2));
  });

  it('shows the last pick and lets you replace it from there', async () => {
    const { simulator } = await open();
    press(simulator, 1);
    screen.getByText(/Picked on the keyboard: SuperDist Ld/);
    click('Replace the picked sound');
    pickStrings();
    group('Organ');
    screen.getByRole('button', { name: /^16 SuperDist Ld → JUNO Strings/ });
  });

  it('sends a tapped sound on the channel the keyboard last used', async () => {
    const { simulator } = await open();
    press(simulator, 1);
    group('Organ');
    simulator.sent.length = 0;
    click(/^17 Smoky Organ/);
    expect(channelMessages(simulator)).toEqual([[0xb1, 0, 87], [0xb1, 32, 65], [0xc1, 21]]);
  });

  it('links a name the sound list lacks to what you pick on the keyboard', async () => {
    const { simulator } = await open();
    group('Drum');
    click(/^1 HipHop Kit/);
    search();
    expect((right().getAllByRole('button', { name: 'Swap in JUNO Strings' })[0] as HTMLButtonElement).disabled).toBe(true);
    press(simulator, 1, { msb: 86, lsb: 64, pc: 4 });
    click('This is HipHop Kit');
    expect((right().getAllByRole('button', { name: 'Swap in JUNO Strings' })[0] as HTMLButtonElement).disabled).toBe(false);
  });

  it('restores one replacement or all of them', async () => {
    await open();
    replaceSuperDist();
    click('Restore');
    screen.getByRole('button', { name: /^16 SuperDist Ld$/ });
    pickStrings();
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    click('Restore all');
    screen.getByRole('button', { name: /^16 SuperDist Ld$/ });
  });

  it('links only to a sound picked after the entry was opened, and can unlink', async () => {
    const { simulator } = await open();
    press(simulator, 1);
    group('Drum');
    click(/^1 HipHop Kit/);
    expect(screen.queryByRole('button', { name: 'This is HipHop Kit' })).toBeNull();
    press(simulator, 1, { msb: 86, lsb: 64, pc: 4 });
    click('This is HipHop Kit');
    click('Unlink');
    screen.getByRole('button', { name: /^1 HipHop Kit \(not linked\)/ });
  });

  it('lets a pick correct a wrongly matched name', async () => {
    const { simulator } = await open();
    group('Organ');
    click(/^16 SuperDist Ld/);
    press(simulator, 1, { msb: 87, lsb: 65, pc: 30 });
    click('This is SuperDist Ld');
    pickStrings();
    simulator.sent.length = 0;
    press(simulator, 1, { msb: 87, lsb: 65, pc: 30 });
    await waitFor(() => expect(channelMessages(simulator)).toEqual(STRINGS_ON_CHANNEL_2));
  });

  it('is heard at once after Replace and after Restore', async () => {
    const { simulator } = await open();
    press(simulator, 1);
    group('Organ');
    click(/^16 SuperDist Ld/);
    simulator.sent.length = 0;
    pickStrings();
    expect(channelMessages(simulator)).toEqual(STRINGS_ON_CHANNEL_2);
    simulator.sent.length = 0;
    click('Restore');
    expect(channelMessages(simulator)).toEqual([[0xb1, 0, 87], [0xb1, 32, 65], [0xc1, 16]]);
  });

  it('says a setup on the channel last used too', async () => {
    const simulator = createSimulator();
    simulator.send(buildDt1('GK', 0x01000000, [1, 85, 64, 0, 87, 64, 0]));
    await renderConnected(simulator);
    press(simulator, 1);
    click('Setups');
    click('Save setup');
    const setup = await screen.findByRole('button', { name: 'Setup' });
    await waitFor(() => expect((setup as HTMLButtonElement).disabled).toBe(false));
    simulator.sent.length = 0;
    fireEvent.click(setup);
    await screen.findByText('Sent "Setup" to the keyboard.', undefined, { timeout: 4000 });
    expect(channelMessages(simulator).map((message) => message[0])).toEqual([0xb1, 0xb1, 0xc1]);
  }, 10000);

  it('only plays a sound tapped on the right, and leaves the screen and your swaps as they were', async () => {
    const { simulator } = await open();
    press(simulator, 1);
    group('Organ');
    click(/^16 SuperDist Ld/);
    search();
    simulator.sent.length = 0;
    fireEvent.click(right().getAllByRole('button', { name: 'JUNO Strings' })[0]);
    expect(channelMessages(simulator)).toEqual(STRINGS_ON_CHANNEL_2);
    screen.getByRole('button', { name: /^16 SuperDist Ld$/ });
    expect((screen.getByRole('searchbox') as HTMLInputElement).value).toBe('JUNO Strings');
    expect(localStorage.getItem('goplus.swaps')).toBeNull();
  });

  it('is heard before any button press, whichever button the keyboard is on', async () => {
    const simulator = createSimulator();
    simulator.send(buildDt1('GK', 0x01000000, [1, 85, 64, 0, 87, 64, 0]));
    await renderConnected(simulator);
    click('Buttons');
    group('Organ');
    simulator.sent.length = 0;
    click(/^17 Smoky Organ/);
    await waitFor(() =>
      expect(channelMessages(simulator).filter((m) => (m[0] & 0xf0) === 0xc0)).toEqual(
        [0, 1, 2, 3, 4, 5, 6, 9].map((channel) => [0xc0 | channel, 21]),
      ),
    );
  });

  it('keeps your replacements after a reload', async () => {
    await open();
    replaceSuperDist();
    await open();
    group('Organ');
    screen.getByRole('button', { name: /^16 SuperDist Ld → JUNO Strings/ });
  });
});
