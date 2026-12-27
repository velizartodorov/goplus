import { useMemo, useRef, useState } from 'react';
import { Keyboard, identify } from '../device/keyboard';
import type { Transport } from '../midi/transport';
import type { PartChanges, PartState, Patch } from '../protocol/blocks';
import type { Setup } from '../setups/setups';

export type Status = 'off' | 'reading' | 'on' | 'error';

interface Undo {
  part: number;
  patch: Patch;
}

const NOT_SENT = "The change didn't reach the keyboard.";

export function useKeyboard(timeoutMs?: number) {
  const [status, setStatus] = useState<Status>('off');
  const [parts, setParts] = useState<PartState[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [undoable, setUndoable] = useState<Undo | null>(null);
  const [playing, setPlaying] = useState<Patch | null>(null);
  const lastUndo = useRef<Undo | null>(null);
  const demo = useRef(false);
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
        if (undoStep && changes.patch && before) remember({ part, patch: before.patch });
        show(latest.current.map((old) => (old.part === part ? answered : old)));
        setMessage(null);
        return true;
      } catch {
        setMessage(NOT_SENT);
        return false;
      }
    }

    function stopPreview() {
      if (!demo.current) return;
      demo.current = false;
      setPlaying(null);
      void keyboard.current?.stopDemo();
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
        if (!(await change(part, { patch }))) return;
        demo.current = true;
        setPlaying(patch);
        await keyboard.current?.playDemo(part);
      },
      async undo() {
        const step = lastUndo.current;
        if (!step) return;
        if (await change(step.part, { patch: step.patch }, false)) remember(null);
      },
      async connect(next: Transport) {
        demo.current = false;
        setPlaying(null);
        remember(null);
        transport.current = next;
        keyboard.current = null;
        await readAll(next);
      },
      disconnect() {
        session.current++;
        demo.current = false;
        setPlaying(null);
        remember(null);
        transport.current = null;
        keyboard.current = null;
        setStatus('off');
      },
    };
  }, [timeoutMs]);

  return { status, parts, message, notice, playing, canUndo: undoable !== null, ...actions };
}
