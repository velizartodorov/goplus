import { useMemo, useRef, useState } from 'react';
import { Keyboard, Unconfirmed, identify, isTaken } from '../device/keyboard';
import { BUTTON_CHANNEL, listenForPicks, selectSound, type Pick } from '../device/picks';
import { loadKept, saveKept, type Kept } from '../slots/kept';
import type { Transport } from '../midi/transport';
import type { PartChanges, PartState, Patch } from '../protocol/blocks';
import { browserStorage, type Setup } from '../setups/setups';
import { loadSwaps, replacementFor, saveSwaps, type Swaps } from '../swaps/swaps';

export type Status = 'off' | 'reading' | 'on' | 'error';

interface Undo {
  part: number;
  patch: Patch;
}

const BUTTON_CHANNELS = Object.values(BUTTON_CHANNEL).sort((a, b) => a - b);
const PRESS_FIRST =
  'Press any sound button on the keyboard once, then tap again. Sending before that could overwrite the sounds you put on your buttons.';

const NOT_SENT = "The change didn't reach the keyboard.";
const NOT_TAKEN = 'The keyboard did not take the change.';
const NO_DEMO = "The demo didn't start.";

const isSamePatch = (a: Patch, b: Patch) => a.msb === b.msb && a.lsb === b.lsb && a.pc === b.pc;

export function useKeyboard(timeoutMs?: number) {
  const [status, setStatus] = useState<Status>('off');
  const [parts, setParts] = useState<PartState[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [singleSound, setSingleSound] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [undoable, setUndoable] = useState<Undo | null>(null);
  const [playing, setPlaying] = useState<Patch | null>(null);
  const [swaps, setSwaps] = useState(() => loadSwaps());
  const [swapsUnsaved, setSwapsUnsaved] = useState(false);
  const [lastPick, setLastPick] = useState<Pick | null>(null);
  const picked = useRef<Pick | null>(null);
  const currentSwaps = useRef(swaps);
  const stopListening = useRef<(() => void) | null>(null);
  const [kept, setKept] = useState(loadKept);
  const currentKept = useRef<Kept>(kept);
  const [slots, setSlots] = useState<Record<string, Patch> | null>(null);
  const lastUndo = useRef<Undo | null>(null);
  const demo = useRef(false);
  const previewRequest = useRef(0);
  const transport = useRef<Transport | null>(null);
  const keyboard = useRef<Keyboard | null>(null);
  const latest = useRef<PartState[]>([]);
  const session = useRef(0);

  const show = (next: PartState[]) => {
    latest.current = next;
    setParts(next);
  };

  const actions = useMemo(() => {
    const remember = (undo: Undo | null) => {
      lastUndo.current = undo;
      setUndoable(undo);
    };

    const fail = (error: unknown) => {
      setStatus('error');
      setMessage(error instanceof Error ? error.message : String(error));
    };

    async function readAll(target: Transport): Promise<PartState[] | null> {
      const current = ++session.current;
      setStatus('reading');
      setMessage(null);
      setNotice(null);
      try {
        const board = keyboard.current ?? new Keyboard(target, await identify(target, timeoutMs), timeoutMs);
        const read = await board.readParts();
        if (current !== session.current) return null;
        keyboard.current = board;
        setSingleSound(board.singleSound);
        show(read);
        setStatus('on');
        return read;
      } catch (error) {
        if (current === session.current) fail(error);
        return null;
      }
    }

    async function refresh() {
      return transport.current ? readAll(transport.current) : null;
    }

    const notePick = (pick: Pick | null) => {
      picked.current = pick;
      setLastPick(pick);
    };

    // The keys play the part of the last button pressed. Until the keyboard says which, say it on all of them.
    function sayOnPickedChannel(patch: Patch) {
      const target = transport.current;
      if (!target) return;
      if (!picked.current && Object.keys(currentKept.current).length) return setNotice(PRESS_FIRST);
      const channels = picked.current ? [picked.current.channel] : BUTTON_CHANNELS;
      channels.forEach((channel) => selectSound(target, channel, patch));
    }

    function stopPicks() {
      stopListening.current?.();
      stopListening.current = null;
      notePick(null);
    }

    async function change(part: number, changes: PartChanges, undoStep = true): Promise<boolean> {
      const board = keyboard.current;
      if (!board) return false;
      try {
        const answered = await board.changePart(part, changes);
        if (board !== keyboard.current) return false;
        if (changes.patch && part === 1 && board.singleSound) sayOnPickedChannel(changes.patch);
        const before = latest.current.find((old) => old.part === part);
        show(latest.current.map((old) => (old.part === part ? answered : old)));
        const taken = isTaken(part, changes, answered);
        setMessage(taken ? null : NOT_TAKEN);
        if (taken && undoStep && changes.patch && before && !isSamePatch(before.patch, changes.patch)) {
          remember({ part, patch: before.patch });
        }
        return taken;
      } catch (error) {
        setMessage(error instanceof Unconfirmed ? error.message : NOT_SENT);
        return false;
      }
    }

    function resetPreview() {
      previewRequest.current++;
      demo.current = false;
      setPlaying(null);
    }

    function stopPreview() {
      const wasPlaying = demo.current;
      resetPreview();
      if (wasPlaying) void keyboard.current?.stopDemo();
    }

    async function readSlots() {
      const board = keyboard.current;
      if (!board) return;
      try {
        const read: Record<string, Patch> = {};
        for (const [button, channel] of Object.entries(BUTTON_CHANNEL)) read[button] = await board.readSlot(channel + 1);
        setSlots(read);
      } catch (error) {
        setMessage(error instanceof Error ? error.message : String(error));
      }
    }

    return {
      refresh,
      readSlots,
      async putOnButton(button: string, patch: Patch) {
        const board = keyboard.current;
        if (!board) return;
        try {
          const held = await board.putSlot(BUTTON_CHANNEL[button] + 1, patch);
          setSlots((old) => ({ ...old, [button]: held }));
          if (!isSamePatch(held, patch)) return setMessage(NOT_TAKEN);
          currentKept.current = { ...currentKept.current, [button]: patch };
          setKept(currentKept.current);
          saveKept(currentKept.current);
          setMessage(null);
        } catch (error) {
          setMessage(error instanceof Error ? error.message : NOT_SENT);
        }
      },
      changeSwaps(next: Swaps) {
        currentSwaps.current = next;
        setSwaps(next);
        setSwapsUnsaved(!saveSwaps(browserStorage, next));
      },
      async sendToKeys(patch: Patch) {
        if (!keyboard.current) return;
        if (picked.current || Object.keys(currentKept.current).length) sayOnPickedChannel(patch);
        else await change(1, { patch }, false);
      },
      change,
      stopPreview,
      async apply(setup: Setup) {
        const board = keyboard.current;
        if (!board || !transport.current) return;
        stopPreview();
        remember(null);
        setStatus('reading');
        const { failed } = await board.applySetup(setup.parts);
        if (board !== keyboard.current || !(await readAll(transport.current))) return;
        const keysPart = setup.parts.find((part) => part.part === 1);
        if (keysPart && board.singleSound && !failed.includes(1)) sayOnPickedChannel(keysPart.patch);
        if (failed.length) setMessage(`"${setup.name}" did not apply to part ${failed.join(', ')}.`);
        else setNotice(`Sent "${setup.name}" to the keyboard.`);
      },
      async preview(part: number, patch: Patch) {
        const request = ++previewRequest.current;
        if (!(await change(part, { patch })) || request !== previewRequest.current) return;
        demo.current = true;
        setPlaying(patch);
        try {
          await keyboard.current?.playDemo(part);
        } catch {
          resetPreview();
          setMessage(NO_DEMO);
        }
      },
      async undo() {
        const step = lastUndo.current;
        if (!step) return;
        if (await change(step.part, { patch: step.patch }, false)) remember(null);
      },
      async connect(next: Transport) {
        resetPreview();
        remember(null);
        transport.current = next;
        keyboard.current = null;
        stopPicks();
        stopListening.current = listenForPicks(next, (patch) => replacementFor(currentSwaps.current, patch), notePick);
        await readAll(next);
      },
      disconnect() {
        session.current++;
        stopPicks();
        resetPreview();
        remember(null);
        transport.current = null;
        keyboard.current = null;
        setStatus('off');
      },
    };
  }, [timeoutMs]);

  return { status, parts, message, notice, singleSound, swaps, swapsUnsaved, lastPick, kept, slots, playing, undoPart: undoable?.part ?? null, ...actions };
}
