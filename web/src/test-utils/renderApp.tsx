import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { createSimulator } from '../midi/simulator';
import { App } from '../ui/App';
import { fakeAccess } from './fakeAccess';

export const partButton = (part: number) => screen.getByRole('button', { name: new RegExp(`^Part ${part}:`) });

export const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

export async function renderConnected(simulator = createSimulator()) {
  cleanup();
  const midi = fakeAccess({ 'GO:KEYS': simulator });
  render(<App requestAccess={() => Promise.resolve(midi.access)} timeoutMs={20} />);
  click('Connect');
  await screen.findByText('Connected');
  return { simulator, ...midi };
}
