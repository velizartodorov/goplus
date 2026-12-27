import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { partAddress } from '../protocol/blocks';
import { buildDt1 } from '../protocol/sysex';
import { click, partButton, renderConnected } from '../test-utils/renderApp';

const partLabel = (part: number) => partButton(part).getAttribute('aria-label')!;

async function save(name: string) {
  click('Setups');
  fireEvent.change(screen.getByRole('textbox', { name: 'Setup name' }), { target: { value: name } });
  click('Save setup');
  await screen.findByRole('button', { name });
}

async function changePartTwo() {
  click('Parts');
  fireEvent.click(partButton(2));
  click('Strings');
  click('JUNO Strings');
  await waitFor(() => expect(partLabel(2)).toContain('JUNO Strings'));
}

const importFile = (text: string) =>
  fireEvent.change(screen.getByLabelText('Import'), { target: { files: [new File([text], 'setups.json')] } });

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('setups', () => {
  it('saves all 16 parts and they survive a reload', async () => {
    await renderConnected();
    await save('Jazz');
    expect(JSON.parse(localStorage.getItem('goplus.setups')!).setups[0].parts).toHaveLength(16);
    await renderConnected();
    click('Setups');
    screen.getByRole('button', { name: 'Jazz' });
  });

  it('applying a setup changes the keyboard and the screen', async () => {
    await renderConnected();
    await save('Bass split');
    await changePartTwo();
    click('Setups');
    click('Bass split');
    await screen.findByText('Sent "Bass split" to the keyboard.');
    click('Parts');
    expect(partLabel(2)).toContain('Ac Bass 1');
  });

  it('names the parts that failed', async () => {
    const { simulator } = await renderConnected();
    await save('Jazz');
    await changePartTwo();
    const send = simulator.send;
    const second = buildDt1('GK', partAddress(2), []).slice(8, 12).join();
    simulator.send = (message) => {
      if (message[7] !== 0x12 || message.slice(8, 12).join() !== second) send(message);
    };
    click('Setups');
    click('Jazz');
    await screen.findByText('"Jazz" did not apply to part 2.');
  });

  it('a bad import shows a message and keeps the list', async () => {
    await renderConnected();
    await save('Jazz');
    importFile('nonsense');
    await screen.findByText('That is not a GO:Plus setup file.');
    screen.getByRole('button', { name: 'Jazz' });
  });

  it('imports a setup file next to the existing ones', async () => {
    await renderConnected();
    await save('Jazz');
    importFile(localStorage.getItem('goplus.setups')!);
    await screen.findByRole('button', { name: 'Jazz (2)' });
  });

  it('says when the setup could not be saved', async () => {
    await renderConnected();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    await save('Jazz');
    screen.getByText(/Could not save in this browser/);
  });

  it('opens when the browser blocks storage', async () => {
    await renderConnected();
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('blocked');
    });
    click('Setups');
    screen.getByRole('button', { name: 'Save setup' });
  });

  it('says when saved setups could not be read', async () => {
    localStorage.setItem('goplus.setups', '{broken');
    await renderConnected();
    click('Setups');
    screen.getByText(/Some saved setups could not be read/);
  });

  it('renames, and asks before deleting', async () => {
    await renderConnected();
    await save('Jazz');
    vi.spyOn(window, 'prompt').mockReturnValue('Blues');
    click('Rename Jazz');
    screen.getByRole('button', { name: 'Blues' });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    click('Delete Blues');
    screen.getByRole('button', { name: 'Blues' });
    confirm.mockReturnValue(true);
    click('Delete Blues');
    expect(screen.queryByRole('button', { name: 'Blues' })).toBeNull();
  });
});
