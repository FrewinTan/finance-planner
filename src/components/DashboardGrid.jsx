import { useRef, useState } from 'react';
import { PlusIcon, SlidersIcon } from './Icons.jsx';

// The widths a card can take, narrowest first: small cards and big ones.
const WIDTHS = { tile: ['tile', 'third', 'half'], card: ['third', 'half', 'full'] };
const WIDTH_LABEL = { tile: 'quarter', third: 'third', half: 'half', full: 'full' };
const widthsFor = (size) => (size === 'tile' ? WIDTHS.tile : WIDTHS.card);
// Roughly how wide each size is on a laptop screen. Previews in the tray are
// drawn at that width and all shrunk by the same amount, so they keep their
// real proportions.
const NATURAL_WIDTH = { tile: 340, third: 460, half: 700, full: 1100 };
const PREVIEW_SCALE = 0.55;
const onPhone = () => window.matchMedia('(max-width: 760px)').matches;

// The dashboard's cards in your order, minus the ones you've hidden. Press
// Customize to drag cards into a new order, change their width, hide them, or
// add hidden ones back from the tray (click + Add, or drag a card in).
// The layout is saved in settings.dashboard: { order, hidden, sizes }.
export default function DashboardGrid({ widgets, state, update }) {
  const saved = state.settings?.dashboard || {};
  const ids = widgets.map((w) => w.id);
  // Your saved order. A card added to the app since then goes after the one it
  // follows by default.
  const order = (saved.order || []).filter((id) => ids.includes(id));
  ids.forEach((id, i) => {
    if (!order.includes(id)) order.splice(i ? order.indexOf(ids[i - 1]) + 1 : 0, 0, id);
  });
  const hidden = new Set((saved.hidden || []).filter((id) => ids.includes(id)));
  const byId = Object.fromEntries(widgets.map((w) => [w.id, w]));
  const shown = order.filter((id) => !hidden.has(id));
  const sizes = saved.sizes || {};
  const sizeOf = (w) => sizes[w.id] || w.size;

  const [editing, setEditing] = useState(false);
  const [drag, setDrag] = useState(null); // { id, x, y }

  // The latest layout, for the drag handlers (they outlive a render).
  const live = useRef({});
  live.current = { order, hidden };

  const save = (patch) =>
    update((s) => ({
      settings: { ...s.settings, dashboard: { order: live.current.order, hidden: [...live.current.hidden], sizes, ...(s.settings?.dashboard || {}), ...patch } },
    }));
  const hide = (id) => save({ hidden: [...hidden, id] });
  // A card added with + Add goes at the end of the shown cards.
  const show = (id) => save({ hidden: [...hidden].filter((h) => h !== id), order: [...order.filter((o) => o !== id), id] });

  // Puts a card just before or after another one, showing it if it was hidden.
  const place = (id, next, after) => {
    const { order: o, hidden: h } = live.current;
    const rest = o.filter((x) => x !== id);
    rest.splice(rest.indexOf(next) + (after ? 1 : 0), 0, id);
    const wasHidden = h.has(id);
    if (rest.join() === o.join() && !wasHidden) return;
    const nextHidden = [...h].filter((x) => x !== id);
    live.current = { order: rest, hidden: new Set(nextHidden) };
    save({ order: rest, hidden: nextHidden });
  };
  const step = (id, dir) => {
    const target = shown[shown.indexOf(id) + dir];
    if (target) place(id, target, dir > 0);
  };
  const resize = (w) => {
    const options = widthsFor(w.size);
    const next = options[(options.indexOf(sizeOf(w)) + 1) % options.length];
    save({ sizes: { ...sizes, [w.id]: next } });
  };
  const reset = () => update((s) => ({ settings: { ...s.settings, dashboard: undefined } }));

  // Drag a card (on the dashboard or from the tray): the cards move aside as
  // you go, and a label follows the pointer.
  const startDrag = (e, id) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    if (e.pointerType === 'touch' && onPhone()) return; // a swipe scrolls; the arrows move cards
    e.preventDefault();
    setDrag({ id, x: e.clientX, y: e.clientY });
    const move = (ev) => {
      setDrag({ id, x: ev.clientX, y: ev.clientY });
      const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.dash-grid .widget[data-id]');
      if (!over || over.dataset.id === id) return;
      const r = over.getBoundingClientRect();
      const wide = over.classList.contains('w-full');
      const after = wide ? ev.clientY > r.top + r.height / 2 : ev.clientX > r.left + r.width / 2;
      place(id, over.dataset.id, after);
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      setDrag(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  const hiddenCards = order.filter((id) => hidden.has(id));

  return (
    <div className={`stack ${drag ? 'dash-dragging' : ''}`}>
      <div className={`dash-bar ${editing ? 'editing' : ''}`}>
        {editing ? (
          <>
            <span className="muted">{onPhone() ? '← → move' : 'Drag cards to rearrange'} · ⇔ width · × hide</span>
            <span className="spacer" />
            <button onClick={reset}>Reset</button>
            <button className="primary" onClick={() => setEditing(false)}>Done</button>
          </>
        ) : (
          <button className="with-icon customize" onClick={() => setEditing(true)}>
            <SlidersIcon /> Customize
          </button>
        )}
      </div>

      {editing && (
        <section className="dash-tray">
          <div className="dash-tray-head">
            <h2>Add cards</h2>
            <span className="muted">{hiddenCards.length ? onPhone() ? 'Press + on a card to add it.' : 'Press + on a card, or drag it onto the dashboard.' : 'Every card is on your dashboard. Hide one with × to keep it here.'}</span>
          </div>
          {hiddenCards.length > 0 && (
            <div className="tray-list">
              {hiddenCards.map((id) => {
                const w = byId[id];
                const zoom = PREVIEW_SCALE;
                return (
                  <div key={id} className={`tray-item ${drag?.id === id ? 'dragging' : ''}`} onPointerDown={(e) => startDrag(e, id)} title={`${w.title}: drag onto the dashboard or press +`}>
                    <div className="tray-preview" aria-hidden="true">
                      <div style={{ width: NATURAL_WIDTH[w.size], zoom }}>{w.render()}</div>
                    </div>
                    <div className="widget-controls">
                      <button onClick={() => show(id)} aria-label={`Add ${w.title}`} title="Add to dashboard">
                        <PlusIcon />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {shown.length === 0 && <p className="empty">All cards are hidden. Press Customize to add some back.</p>}

      <div className={`dash-grid ${editing ? 'editing' : ''}`}>
        {shown.map((id, i) => {
          const w = byId[id];
          return (
            <div
              key={id}
              data-id={id}
              className={`widget w-${sizeOf(w)} ${drag?.id === id ? 'dragging' : ''}`}
              onPointerDown={editing ? (e) => startDrag(e, id) : undefined}
            >
              {w.render()}
              {editing && (
                <div className="widget-controls">
                  <button onClick={() => step(id, -1)} disabled={i === 0} aria-label={`Move ${w.title} earlier`} title="Move earlier">←</button>
                  <button onClick={() => step(id, 1)} disabled={i === shown.length - 1} aria-label={`Move ${w.title} later`} title="Move later">→</button>
                  <button
                    onClick={() => resize(w)}
                    aria-label={`Change width of ${w.title}`}
                    title={`Width: ${WIDTH_LABEL[sizeOf(w)]} (click to change)`}
                  >
                    ⇔
                  </button>
                  <button onClick={() => hide(id)} aria-label={`Hide ${w.title}`} title="Hide">×</button>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {drag && (
        <div className="drag-ghost" style={{ left: drag.x + 14, top: drag.y + 14 }}>
          {byId[drag.id].title}
        </div>
      )}
    </div>
  );
}
