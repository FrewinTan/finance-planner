import { useLayoutEffect, useRef, useState } from 'react';
import { PlusIcon, SlidersIcon } from './Icons.jsx';
import CardStack from './CardStack.jsx';

// The widths a card can take, narrowest first: small cards and big ones.
const WIDTHS = { tile: ['tile', 'third', 'half'], card: ['third', 'half', 'two-thirds', 'full'] };
const WIDTH_LABEL = { tile: 'quarter', third: 'third', half: 'half', 'two-thirds': 'two thirds', full: 'full' };
const widthsFor = (size) => (size === 'tile' ? WIDTHS.tile : WIDTHS.card);
// Roughly how wide each size is on a laptop screen. Previews in the tray are
// drawn at that width and all shrunk by the same amount, so they keep their
// real proportions.
const NATURAL_WIDTH = { tile: 340, third: 460, half: 700, 'two-thirds': 900, full: 1100 };
const PREVIEW_SCALE = 0.55;
const onPhone = () => window.matchMedia('(max-width: 760px)').matches;
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const SLIDE = { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' }; // --ease-out in styles.css

// The dashboard's cards in your order, minus the ones you've hidden, grouped
// into sections (each widget names its section), each a 12-column grid. Press
// Customize to drag cards into a new order within their section, change their
// width, hide them, or add hidden ones back from the tray (click + Add, or drag
// a card in), or group cards into a carousel you swipe through. The layout is
// saved in settings[layoutKey]: { order, hidden, sizes, stacks }. A stack is a
// list of card ids; it shows where its first card sits and takes that card's width.
// sections: [{ id, title }], in the order they appear. A widget with hidden: true
// starts in the tray until you change the layout. where names the page in the tray's hints.
export default function DashboardGrid({ widgets, sections, state, update, layoutKey = 'dashboard', where = 'dashboard' }) {
  const saved = state.settings?.[layoutKey] || {};
  const ids = widgets.map((w) => w.id);
  // Your saved order. A card added to the app since then goes after the one it
  // follows by default.
  const order = (saved.order || []).filter((id) => ids.includes(id));
  ids.forEach((id, i) => {
    if (!order.includes(id)) order.splice(i ? order.indexOf(ids[i - 1]) + 1 : 0, 0, id);
  });
  const hidden = new Set((saved.hidden || widgets.filter((w) => w.hidden).map((w) => w.id)).filter((id) => ids.includes(id)));
  const byId = Object.fromEntries(widgets.map((w) => [w.id, w]));
  const shown = order.filter((id) => !hidden.has(id));
  const sizes = saved.sizes || {};
  const sizeOf = (w) => sizes[w.id] || w.size;
  // A card moves only among the cards of its own section.
  const groupOf = (id) => byId[id].section;
  // Grouped cards. A hidden card leaves its group; a group of one is no group.
  const stacks = (saved.stacks || [])
    .map((st) => st.filter((id) => ids.includes(id) && !hidden.has(id)))
    .filter((st) => st.length > 1);
  const stackOf = (id) => stacks.find((st) => st.includes(id));
  // What the grid shows: single cards, and each group at its first card.
  const isTucked = (id) => { const st = stackOf(id); return st && st[0] !== id; };
  const membersOf = (id) => stackOf(id) || [id];

  const [editing, setEditing] = useState(false);
  const [drag, setDrag] = useState(null); // { id, x, y }

  // The latest layout, for the drag handlers (they outlive a render).
  const live = useRef({});
  live.current = { order, hidden };

  // Cards slide to their new places instead of jumping (FLIP): before a change
  // we note where each card is on screen, mid-slide included, and after it we
  // animate each one from there to where it now sits.
  const root = useRef(null);
  const before = useRef(null);
  const cards = () => [...(root.current?.querySelectorAll('.widget[data-id]') || [])];
  const noteBefore = () => {
    if (!root.current || reduceMotion()) return;
    before.current = new Map(cards().map((c) => [c.dataset.id, c.getBoundingClientRect()]));
  };
  useLayoutEffect(() => {
    const from = before.current;
    before.current = null;
    if (!from || !root.current) return;
    for (const card of cards()) {
      const a = from.get(card.dataset.id);
      card.getAnimations().forEach((x) => x.cancel());
      // A card that wasn't on the dashboard a moment ago (added from the tray,
      // or shown again by Reset) fades in where it lands.
      if (!a) {
        card.animate([{ opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1 }], SLIDE);
        continue;
      }
      const b = card.getBoundingClientRect();
      const dx = a.left - b.left;
      const dy = a.top - b.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      card.animate([{ translate: `${dx}px ${dy}px` }, { translate: '0 0' }], SLIDE);
    }
  });

  const save = (patch) => {
    noteBefore();
    update((s) => ({
      settings: { ...s.settings, [layoutKey]: { order: live.current.order, hidden: [...live.current.hidden], sizes, ...(s.settings?.[layoutKey] || {}), ...patch } },
    }));
  };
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
    const group = shown.filter((x) => groupOf(x) === groupOf(id) && !isTucked(x));
    const target = group[group.indexOf(id) + dir];
    if (target) place(id, target, dir > 0);
  };
  const resize = (w) => {
    const options = widthsFor(w.size);
    const next = options[(options.indexOf(sizeOf(w)) + 1) % options.length];
    save({ sizes: { ...sizes, [w.id]: next } });
  };
  // Group a card (or its group) with the next card (or group) in its section.
  const groupWithNext = (id) => {
    const group = shown.filter((x) => groupOf(x) === groupOf(id) && !isTucked(x));
    const next = group[group.indexOf(id) + 1];
    if (!next) return;
    const joined = [...membersOf(id), ...membersOf(next)];
    save({ stacks: [...stacks.filter((st) => !st.includes(id) && !st.includes(next)), joined] });
  };
  // Back to single cards, side by side where the group was.
  const ungroup = (id) => {
    const members = membersOf(id);
    const rest = order.filter((x) => !members.includes(x));
    rest.splice(order.filter((x) => !members.includes(x) || x === id).indexOf(id), 0, ...members);
    live.current = { order: rest, hidden };
    save({ order: rest, stacks: stacks.filter((st) => !st.includes(id)) });
  };
  const reset = () => {
    noteBefore();
    update((s) => ({ settings: { ...s.settings, [layoutKey]: undefined } }));
  };

  // Drag a card (on the dashboard or from the tray): the cards move aside as
  // you go, and a label follows the pointer.
  const startDrag = (e, id) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    if (e.pointerType === 'touch' && onPhone()) return; // a swipe scrolls; the arrows move cards
    e.preventDefault();
    setDrag({ id, x: e.clientX, y: e.clientY });
    const move = (ev) => {
      setDrag({ id, x: ev.clientX, y: ev.clientY });
      const over = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.dash-sections .widget[data-id]');
      // A card still sliding is passing under the pointer, not being aimed at;
      // and a card only moves among the cards of its own group.
      if (!over || over.dataset.id === id || over.dataset.group !== groupOf(id) || over.getAnimations().length) return;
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

  const customize = (
    <button className="with-icon customize" onClick={() => setEditing(true)}>
      <SlidersIcon /> Customize
    </button>
  );

  const card = (id, group) => {
    const w = byId[id];
    const i = group.indexOf(id);
    const stack = stackOf(id);
    return (
      <div
        key={id}
        data-id={id}
        data-group={groupOf(id)}
        className={`widget w-${sizeOf(w)} ${stack ? 'widget-stack' : ''} ${drag?.id === id ? 'dragging' : ''}`}
        onPointerDown={editing ? (e) => startDrag(e, id) : undefined}
      >
        {stack ? <CardStack ids={stack} byId={byId} label={stack.map((x) => byId[x].title).join(', ')} /> : w.render()}
        {editing && (
          <div className="widget-controls">
            <button onClick={() => step(id, -1)} disabled={i === 0} aria-label={`Move ${w.title} earlier`} title="Move earlier">←</button>
            <button onClick={() => step(id, 1)} disabled={i === group.length - 1} aria-label={`Move ${w.title} later`} title="Move later">→</button>
            <button onClick={() => resize(w)} aria-label={`Change width of ${w.title}`} title={`Width: ${WIDTH_LABEL[sizeOf(w)]} (click to change)`}>
              ⇔
            </button>
            <button onClick={() => groupWithNext(id)} disabled={i === group.length - 1} aria-label={`Group ${w.title} with the next card`} title="Group with the next card, as a carousel">
              ⧉
            </button>
            {stack ? (
              <button onClick={() => ungroup(id)} aria-label={`Ungroup ${stack.map((x) => byId[x].title).join(', ')}`} title="Ungroup">⊟</button>
            ) : (
              <button onClick={() => hide(id)} aria-label={`Hide ${w.title}`} title="Hide">×</button>
            )}
          </div>
        )}
      </div>
    );
  };
  const visibleSections = sections
    .map((s) => ({ ...s, ids: shown.filter((id) => byId[id].section === s.id && !isTucked(id)) }))
    .filter((s) => s.ids.length);

  return (
    <div className={`stack ${drag ? 'dash-dragging' : ''}`}>
      {editing && (
        <div className="dash-bar editing">
          <span className="muted">{onPhone() ? '← → move' : 'Drag cards to rearrange'} · ⇔ width · ⧉ group · ⊟ ungroup · × hide</span>
          <span className="spacer" />
          <button onClick={reset}>Reset</button>
          <button className="primary" onClick={() => setEditing(false)}>Done</button>
        </div>
      )}

      {editing && (
        <section className="dash-tray">
          <div className="dash-tray-head">
            <h2>Add cards</h2>
            <span className="muted">{hiddenCards.length ? onPhone() ? 'Press + on a card to add it.' : `Press + on a card, or drag it onto the ${where}.` : `Every card is on the ${where}. Hide one with × to keep it here.`}</span>
          </div>
          {hiddenCards.length > 0 && (
            <div className="tray-list">
              {hiddenCards.map((id) => {
                const w = byId[id];
                const zoom = PREVIEW_SCALE;
                return (
                  <div key={id} className={`tray-item ${drag?.id === id ? 'dragging' : ''}`} onPointerDown={(e) => startDrag(e, id)} title={`${w.title}: drag onto the ${where} or press +`}>
                    <div className="tray-preview" aria-hidden="true">
                      <div style={{ width: NATURAL_WIDTH[w.size], zoom }}>{w.render()}</div>
                    </div>
                    <div className="widget-controls">
                      <button onClick={() => show(id)} aria-label={`Add ${w.title}`} title={`Add to the ${where}`}>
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

      {shown.length === 0 && (
        <div className="dash-empty">
          <p className="empty">All cards are hidden. Press Customize to add some back.</p>
          {!editing && customize}
        </div>
      )}

      <div ref={root} className={`dash-sections ${editing ? 'editing' : ''}`}>
        {visibleSections.map((s, n) => {
          return (
            <section key={s.id} className="dash-section" aria-labelledby={`dash-${s.id}`}>
              <div className="dash-section-head">
                <h2 id={`dash-${s.id}`}>{s.title}</h2>
                {n === 0 && !editing && customize}
              </div>
              <div className="dash-grid">{s.ids.map((id) => card(id, s.ids))}</div>
            </section>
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
