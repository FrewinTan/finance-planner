import { useState } from 'react';
import { ChevronDownIcon } from './Icons.jsx';

// On phones a row shows its main figures, and tapping it opens the rest. Wider
// screens show everything, so there the button is hidden (see tr.fold in styles.css).
export function useFold() {
  const [open, setOpen] = useState(() => new Set()); // row ids
  const toggle = (id) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  return { isOpen: (id) => open.has(id), toggle };
}

export default function RowToggle({ open, onClick, label }) {
  return (
    <button type="button" className="row-toggle" onClick={onClick} aria-expanded={open} aria-label={`Details of ${label}`}>
      <ChevronDownIcon />
    </button>
  );
}
