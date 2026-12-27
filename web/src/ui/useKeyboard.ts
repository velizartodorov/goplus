import { useMemo, useRef, useState } from 'react';
import { Keyboard, identify } from '../device/keyboard';
import type { Transport } from '../midi/transport';
import type { PartChanges, PartState } from '../protocol/blocks';

export type Status = 'off' | 'reading' | 'on' | 'error';

const NOT_SENT = "The change didn't reach the keyboard.";

export function useKeyboard(timeoutMs?: number) {
  const [status, setStatus] = useState<Status>('off');
  const [parts, setParts] = useState<PartState[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const transport = useRef<Transport | null>(null);
  const keyboard = useRef<Keyboard | null>(null);
  const latest = useRef<PartState[]>([]);
  const session = useRef(0);

  const show = (next: PartState[]) => {
    latest.current = next;
    setParts(next);
  };

  const actions = useMemo(() => {
    const fail = (error: unknown) => {
      setStatus('error');
      setMessage(error instanceof Error ? error.message : String(error));
    };

    async function readAll(target: Transport): Promise<PartState[] | null> {
      const current = ++session.current;
      setStatus('reading');
      setMessage(null);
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

    return {
      refresh,
      async connect(next: Transport) {
        transport.current = next;
        keyboard.current = null;
        await readAll(next);
      },
      disconnect() {
        session.current++;
        transport.current = null;
        keyboard.current = null;
        setStatus('off');
      },
      async change(part: number, changes: PartChanges): Promise<boolean> {
        const board = keyboard.current;
        if (!board) return false;
        try {
          const answered = await board.changePart(part, changes);
          if (board !== keyboard.current) return false;
          show(latest.current.map((old) => (old.part === part ? answered : old)));
          setMessage(null);
          return true;
        } catch {
          setMessage(NOT_SENT);
          return false;
        }
      },
    };
  }, [timeoutMs]);

  return { status, parts, message, ...actions };
}
