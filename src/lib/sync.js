// Keeping the app's state in step with the database (see server/).
//
// The server stores each top-level part of the state (transactions, budgets,
// plan, …) separately, so a save sends only the parts that changed. A part
// counts as changed when it is no longer the same object as the one last
// saved; the app always replaces a part when it changes it, never edits it.

export const changedKeys = (saved, state) => Object.keys(state).filter((k) => !saved || saved[k] !== state[k]);

// Combines what the server has with what this browser has.
// - Parts this browser changed but couldn't save (pendingKeys) win.
// - Everything else comes from the server.
// - When the server has nothing yet (first run), this browser's data is used.
// Returns the state to show and `saved`: the parts the server already holds as
// they are, so they aren't sent again.
export function combine({ server, local, pendingKeys = [], prepare }) {
  if (!server) return { state: local, saved: {} };
  const mine = Object.fromEntries(pendingKeys.filter((k) => k in local).map((k) => [k, local[k]]));
  const state = prepare({ ...server, ...mine });
  const saved = {};
  for (const k of Object.keys(state)) {
    if (k in server && !(k in mine) && JSON.stringify(state[k]) === JSON.stringify(server[k])) saved[k] = state[k];
  }
  return { state, saved };
}
