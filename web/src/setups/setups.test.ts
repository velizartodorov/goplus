import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PartState } from '../protocol/blocks';
import { addSetup, deleteSetup, exportSetups, importSetups, loadSetups, renameSetup, saveSetups, type Setup } from './setups';

const part = (n: number): PartState => ({
  part: n, patch: { msb: 87, lsb: 64, pc: 1 }, volume: 100, on: true, octave: 0, lowKey: 0, highKey: 127,
});
const setup = (name: string): Setup => ({ name, parts: Array.from({ length: 16 }, (_, i) => part(i + 1)) });
const file = (parts: PartState[]) => JSON.stringify({ version: 1, setups: [{ name: 'x', parts }] });

describe('setups', () => {
  beforeEach(() => localStorage.clear());

  it('suffixes a taken name, on add and on rename', () => {
    const two = addSetup(addSetup([], setup('Jazz')), setup('Jazz'));
    expect(two.map((s) => s.name)).toEqual(['Jazz', 'Jazz (2)']);
    expect(renameSetup(two, 'Jazz (2)', 'Jazz').map((s) => s.name)).toEqual(['Jazz', 'Jazz (2)']);
    expect(deleteSetup(two, 'Jazz').map((s) => s.name)).toEqual(['Jazz (2)']);
  });

  it('round-trips export and import', () => {
    const list = [setup('Jazz')];
    expect(importSetups([], exportSetups(list))).toEqual(list);
    expect(importSetups(list, exportSetups(list)).map((s) => s.name)).toEqual(['Jazz', 'Jazz (2)']);
  });

  it.each([
    { name: 'not JSON', text: 'hello' },
    { name: 'an empty object', text: '{}' },
    { name: 'a newer version', text: '{"version":2,"setups":[]}' },
    { name: 'too few parts', text: file(setup('x').parts.slice(1)) },
    { name: 'volume out of range', text: file(setup('x').parts.map((p) => ({ ...p, volume: 200 }))) },
    { name: 'a repeated part', text: file(setup('x').parts.map((p) => ({ ...p, part: 1 }))) },
  ])('rejects $name', ({ text }) => {
    expect(() => importSetups([], text)).toThrow('not a GO:Plus setup file');
  });

  it('saves and loads', () => {
    expect(saveSetups(localStorage, [setup('Jazz')])).toBe(true);
    expect(loadSetups(localStorage)).toEqual([setup('Jazz')]);
  });

  it('loads nothing from damaged storage', () => {
    localStorage.setItem('goplus.setups', '{broken');
    expect(loadSetups(localStorage)).toEqual([]);
  });

  it('keeps the readable setups when one is damaged, and copies the old data before saving', () => {
    const stored = JSON.stringify({ version: 1, setups: [setup('Good'), { name: 'Bad', parts: [] }] });
    localStorage.setItem('goplus.setups', stored);
    expect(loadSetups(localStorage).map((s) => s.name)).toEqual(['Good']);
    expect(saveSetups(localStorage, loadSetups(localStorage))).toBe(true);
    expect(localStorage.getItem('goplus.setups.backup')).toBe(stored);
  });

  it('loads back whatever octave the keyboard reported', () => {
    const odd = { name: 'Odd', parts: setup('x').parts.map((p) => ({ ...p, octave: -64 })) };
    saveSetups(localStorage, [odd]);
    expect(loadSetups(localStorage)).toEqual([odd]);
  });

  it('says when saving fails', () => {
    const full = { getItem: () => null, setItem: vi.fn(() => { throw new Error('full'); }) } as unknown as Storage;
    expect(saveSetups(full, [])).toBe(false);
  });
});
