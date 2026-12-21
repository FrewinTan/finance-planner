import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

// A dropdown with a rounded menu (native <select> menus can't be styled).
// options: [{ value, label }] or groups [{ group: 'Expense', options: [...] }].
// trigger: optional content for the button in place of the chosen label (e.g. a ⋯ menu).
export default function Select({ value, onChange, options, className = '', trigger, ...rest }) {
  const id = useId();
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState(null);

  const groups = options.some((o) => o.group) ? options : [{ options }];
  const flat = groups.flatMap((g) => g.options);
  const selectedIndex = flat.findIndex((o) => o.value === value);
  const selected = flat[selectedIndex];

  const openMenu = () => {
    setActive(Math.max(0, selectedIndex));
    setOpen(true);
  };
  const choose = (i) => {
    setOpen(false);
    buttonRef.current?.focus();
    if (flat[i] && flat[i].value !== value) onChange(flat[i].value);
  };

  // Place the menu under the button, or above it when there's no room below.
  useLayoutEffect(() => {
    if (!open) return;
    const b = buttonRef.current.getBoundingClientRect();
    const h = menuRef.current?.offsetHeight || 0;
    const w = Math.max(menuRef.current?.offsetWidth || 0, b.width);
    const left = Math.max(8, Math.min(b.left, window.innerWidth - w - 8));
    const below = window.innerHeight - b.bottom;
    const up = below < h + 12 && b.top > below;
    setPos({ left, minWidth: b.width, ...(up ? { bottom: window.innerHeight - b.top + 6 } : { top: b.bottom + 6 }) });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (!menuRef.current?.contains(e.target) && !buttonRef.current?.contains(e.target)) setOpen(false);
    };
    const dismiss = (e) => {
      // A resize comes from the window, which isn't in the page.
      if (e.type === 'resize' || !menuRef.current?.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    return () => {
      document.removeEventListener('mousedown', close);
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
    };
  }, [open]);

  // Keep the highlighted option visible by scrolling the menu itself (never the page,
  // which would close the menu).
  useEffect(() => {
    const menu = menuRef.current;
    const el = open && menu?.querySelector(`[data-index="${active}"]`);
    if (!el) return;
    if (el.offsetTop < menu.scrollTop) menu.scrollTop = el.offsetTop - 6;
    else if (el.offsetTop + el.offsetHeight > menu.scrollTop + menu.clientHeight)
      menu.scrollTop = el.offsetTop + el.offsetHeight - menu.clientHeight + 6;
  }, [open, active, pos]);

  const onKeyDown = (e) => {
    const last = flat.length - 1;
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault();
        openMenu();
      }
      return;
    }
    const keys = {
      ArrowDown: () => setActive((a) => Math.min(last, a + 1)),
      ArrowUp: () => setActive((a) => Math.max(0, a - 1)),
      Home: () => setActive(0),
      End: () => setActive(last),
      Enter: () => choose(active),
      ' ': () => choose(active),
      Escape: () => setOpen(false),
      Tab: () => setOpen(false),
    };
    if (keys[e.key]) {
      if (e.key !== 'Tab') e.preventDefault();
      keys[e.key]();
    } else if (e.key.length === 1) {
      // Jump to the next option starting with the typed letter.
      const k = e.key.toLowerCase();
      const order = flat.map((_, i) => (active + 1 + i) % flat.length);
      const hit = order.find((i) => String(flat[i].label).toLowerCase().startsWith(k));
      if (hit !== undefined) setActive(hit);
    }
  };

  let index = -1;
  return (
    <>
      <button
        type="button"
        ref={buttonRef}
        className={`select ${className}`}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-menu`}
        aria-activedescendant={open ? `${id}-${active}` : undefined}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKeyDown}
        {...rest}
      >
        {trigger ?? <span className="select-value">{selected?.label ?? ''}</span>}
        {!trigger && <svg className="select-chevron" width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
          <path d="M3 4.5 6 7.5 9 4.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>}
      </button>
      {open &&
        createPortal(
          <div
            ref={menuRef}
            id={`${id}-menu`}
            className="select-menu"
            role="listbox"
            style={pos ? { position: 'fixed', ...pos } : { position: 'fixed', top: 0, left: 0, visibility: 'hidden' }}
          >
            {groups.map((g, gi) => (
              <div key={gi} role={g.group ? 'group' : undefined} aria-label={g.group}>
                {g.group && <div className="select-group">{g.group}</div>}
                {g.options.map((o) => {
                  const i = ++index;
                  return (
                    <div
                      key={o.value}
                      id={`${id}-${i}`}
                      data-index={i}
                      role="option"
                      aria-selected={o.value === value}
                      className={`select-option${i === active ? ' active' : ''}${o.value === value ? ' selected' : ''}`}
                      onMouseEnter={() => setActive(i)}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => choose(i)}
                    >
                      {o.label}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>,
          document.body,
        )}
    </>
  );
}
