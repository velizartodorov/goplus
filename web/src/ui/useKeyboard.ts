import { useMemo, useRef, useState } from 'react';
import { Keyboard, Unconfirmed, identify, isTaken } from '../device/keyboard';
import type { Transport } from '../midi/transport';
import type { PartChanges, PartState, Patch } from '../protocol/blocks';
import type { Setup } from '../setups/setups';

export type Status = 'off' | 'reading' | 'on' | 'error';

interface Undo {
  part: number;
  patch: Patch;
}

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

    async function change(part: number, changes: PartChanges, undoStep = true): Promise<boolean> {
      const board = keyboard.current;
      if (!board) return false;
      try {
        const answered = await board.changePart(part, changes);
        if (board !== keyboard.current) return false;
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

    return {
      refresh,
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
        await readAll(next);
      },
      disconnect() {
        session.current++;
        resetPreview();
        remember(null);
        transport.current = null;
        keyboard.current = null;
        setStatus('off');
      },
    };
  }, [timeoutMs]);

  return { status, parts, message, notice, singleSound, playing, undoPart: undoable?.part ?? null, ...actions };
}
