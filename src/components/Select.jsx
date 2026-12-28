import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { TrashIcon } from './Icons.jsx';

const MAX_HEIGHT = 460; // of the menu; less when the window has no room

// A dropdown with a rounded menu (native <select> menus can't be styled).
// options: [{ value, label }] or groups [{ group: 'Expense', options: [...] }].
// edit: optional sections [{ title, names, hidden, onToggle, own, onDelete }] (see useMenu) add an "Edit list" item, which
// turns the menu into a checklist of what to show. With editOnly, that's all it is.
// trigger: optional content for the button in place of the chosen label (e.g. a ⋯ menu).
export default function Select({ value, onChange, options, className = '', trigger, edit, editOnly = false, ...rest }) {
  const id = useId();
  const buttonRef = useRef(null);
  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState(null);

  const groups = options.some((o) => o.group) ? options : [{ options }];
  const flat = groups.flatMap((g) => g.options);
  const selectedIndex = flat.findIndex((o) => o.value === value);
  const selected = flat[selectedIndex];
  // What the arrow keys move through: the options, or the checklist, plus the last button.
  const items = !edit
    ? flat
    : editing
      ? [...edit.flatMap((s) => s.names.map((n) => ({ label: n, toggle: () => s.onToggle(n), remove: s.own?.includes(n) ? () => s.onDelete(n) : null }))), { label: 'Done' }]
      : [...flat, { label: 'Edit list…' }];

  const openMenu = () => {
    setEditing(editOnly);
    setActive(editOnly ? 0 : Math.max(0, selectedIndex));
    setPos(null); // unplaced first, so the menu animates in from its button
    setOpen(true);
  };
  const choose = (i) => {
    const last = i === items.length - 1;
    if (editing && !last) return items[i].toggle();
    if (edit && last && !editOnly) {
      setEditing(!editing);
      setActive(editing ? Math.max(0, selectedIndex) : 0);
      return;
    }
    setOpen(false);
    buttonRef.current?.focus();
    if (!editing && flat[i] && flat[i].value !== value) onChange(flat[i].value);
  };

  // Place the menu under the button, or above it when there's no room below.
  const place = () => {
    const b = buttonRef.current.getBoundingClientRect();
    const h = Math.min(MAX_HEIGHT, (menuRef.current?.scrollHeight || 0) + 2);
    const w = Math.max(menuRef.current?.offsetWidth || 0, b.width);
    const left = Math.max(8, Math.min(b.left, window.innerWidth - w - 8));
    const below = window.innerHeight - b.bottom;
    const up = below < h + 12 && b.top > below;
    const maxHeight = Math.min(MAX_HEIGHT, (up ? b.top : below) - 14);
    setPos({ up, left, minWidth: b.width, maxHeight, ...(up ? { bottom: window.innerHeight - b.top + 6 } : { top: b.bottom + 6 }) });
  };
  useLayoutEffect(() => {
    if (open) place();
  }, [open, editing]);

  useEffect(() => {
    if (!open) return;
    const close = (e) => {
      if (!menuRef.current?.contains(e.target) && !buttonRef.current?.contains(e.target)) setOpen(false);
    };
    const dismiss = (e) => {
      // Hiding table rows can shorten the page and so scroll it: the checklist
      // follows its button instead of closing.
      if (editing && e.type === 'scroll') return menuRef.current?.contains(e.target) ? undefined : place();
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
  }, [open, editing]);

  // Keep the highlighted option visible by scrolling the menu itself (never the page,
  // which would close the menu).
  useEffect(() => {
    const menu = menuRef.current;
    const el = open && menu?.querySelector(`[data-index="${active}"]`);
    if (!el) return;
    if (el.closest('.select-foot')) return; // always in view
    const foot = menu.querySelector('.select-foot')?.offsetHeight || 0;
    if (el.offsetTop < menu.scrollTop) menu.scrollTop = el.offsetTop - 6;
    else if (el.offsetTop + el.offsetHeight > menu.scrollTop + menu.clientHeight - foot)
      menu.scrollTop = el.offsetTop + el.offsetHeight - menu.clientHeight + foot + 6;
  }, [open, editing, active, pos]);

  const onKeyDown = (e) => {
    const last = items.length - 1;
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
      ...(items[active]?.remove && { Delete: items[active].remove, Backspace: items[active].remove }),
      Escape: () => setOpen(false),
      Tab: () => setOpen(false),
    };
    if (keys[e.key]) {
      if (e.key !== 'Tab') e.preventDefault();
      keys[e.key]();
    } else if (e.key.length === 1) {
      // Jump to the next option starting with the typed letter.
      const k = e.key.toLowerCase();
      const order = items.map((_, i) => (active + 1 + i) % items.length);
      const hit = order.find((i) => String(items[i].label).toLowerCase().startsWith(k));
      if (hit !== undefined) setActive(hit);
    }
  };

  let index = -1;
  const itemProps = (i) => ({
    id: `${id}-${i}`,
    'data-index': i,
    role: 'option',
    onMouseEnter: () => setActive(i),
    onMouseDown: (e) => e.preventDefault(),
    onClick: () => choose(i),
  });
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
            aria-multiselectable={editing || undefined}
            data-side={pos ? (pos.up ? 'up' : 'down') : undefined}
            style={pos ? { position: 'fixed', ...pos, up: undefined } : { position: 'fixed', top: 0, left: 0, visibility: 'hidden' }}
          >
            {editing ? (
              edit.map((section) => (
                  <div key={section.title} role="group" aria-label={section.title}>
                    <div className="select-group">{section.title}</div>
                    {section.names.map((name) => {
                      const i = ++index;
                      const on = !section.hidden.includes(name);
                      return (
                        <div key={name} {...itemProps(i)} aria-selected={on} className={`select-option select-check${on ? ' on' : ''}${i === active ? ' active' : ''}`}>
                          <span className="select-box" aria-hidden="true">
                            {on && <svg width="10" height="10" viewBox="0 0 12 12"><path d="m2.5 6.5 2.5 2.5 4.5-5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
                          </span>
                          {name}
                          {section.own?.includes(name) && (
                            <button
                              type="button"
                              className="select-delete"
                              tabIndex={-1}
                              onClick={(e) => {
                                e.stopPropagation();
                                section.onDelete(name);
                              }}
                              aria-label={`Delete ${name}`}
                              title={`Delete ${name}`}
                            >
                              <TrashIcon />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
              ))
            ) : (
              groups.map((g, gi) => (
                <div key={gi} role={g.group ? 'group' : undefined} aria-label={g.group}>
                  {g.group && <div className="select-group">{g.group}</div>}
                  {g.options.map((o) => {
                    const i = ++index;
                    return (
                      <div
                        key={o.value}
                        {...itemProps(i)}
                        aria-selected={o.value === value}
                        className={`select-option${i === active ? ' active' : ''}${o.value === value ? ' selected' : ''}`}
                      >
                        {o.label}
                      </div>
                    );
                  })}
                </div>
              ))
            )}
            {edit && (
              <div className="select-foot">
                {editing && <p className="select-note">Anything already using a hidden name keeps it.</p>}
                <div {...itemProps(items.length - 1)} aria-selected={false} className={`select-option select-edit${active === items.length - 1 ? ' active' : ''}`}>
                  {items.at(-1).label}
                </div>
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
