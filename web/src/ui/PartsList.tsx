import { useState } from 'react';
import type { PartState } from '../protocol/blocks';
import { describePart } from './describePart';

const FIRST_PARTS = 4;

interface Props {
  parts: PartState[];
  selected: number | null;
  onSelect(part: number): void;
}

export function PartsList({ parts, selected, onSelect }: Props) {
  const [showAll, setShowAll] = useState(false);
  return (
    <>
      <ul className="list">
        {(showAll ? parts : parts.slice(0, FIRST_PARTS)).map((part) => {
          const { name, details } = describePart(part);
          return (
            <li key={part.part}>
              <button
                className={`part${part.on ? '' : ' off'}${selected === part.part ? ' selected' : ''}`}
                aria-label={`Part ${part.part}: ${name}, ${details.join(', ')}`}
                onClick={() => onSelect(part.part)}
              >
                <b>{part.part}</b> {name}
                <small>{details.join(' · ')}</small>
              </button>
            </li>
          );
        })}
      </ul>
      {parts.length > FIRST_PARTS && (
        <button onClick={() => setShowAll(!showAll)}>{showAll ? 'Show fewer' : 'Show more'}</button>
      )}
    </>
  );
}
