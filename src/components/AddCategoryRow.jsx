import { useState } from 'react';
import { CATEGORIES } from '../lib/categorize.js';
import { hiddenOptions, toggleOption } from '../lib/menus.js';

const KEYS = { expense: 'customCategories', income: 'customIncome' };

// The last row of the budget and income tables: adds a category of your own.
// list: 'expense' or 'income'.
export default function AddCategoryRow({ state, update, list, label, placeholder }) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const cancel = () => {
    setAdding(false);
    setName('');
    setError('');
  };
  // Runs on Enter or when you click away: an empty name cancels, anything else is added.
  const commit = () => {
    const clean = name.trim().replace(/\s+/g, ' ');
    if (!clean) return cancel();
    const same = (c) => c.toLowerCase() === clean.toLowerCase();
    // One you hid or deleted comes back; anything else is new.
    const wasHidden = hiddenOptions(state, list).find(same);
    // Names are shared: income and expenses can't both have a "Gifts".
    const taken = [...CATEGORIES, ...(state.customCategories || []), ...(state.customIncome || [])].find(same);
    if (taken && !wasHidden) return setError(`There's already a category called ${taken}.`);
    update((s) => (wasHidden ? toggleOption(s, list, wasHidden) : { [KEYS[list]]: [...(s[KEYS[list]] || []), clean] }));
    cancel();
  };

  return (
    <tr className="add-category-row">
      <td colSpan={5}>
        {adding ? (
          <>
            <input
              autoFocus
              className="add-category-input"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              onBlur={commit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commit();
                if (e.key === 'Escape') cancel();
              }}
              placeholder={placeholder}
              aria-label={`New ${list === 'income' ? 'income source' : 'category'} name`}
              maxLength={30}
            />
            {error && <span className="bad add-category-error">{error}</span>}
          </>
        ) : (
          <button className="add-row-link" onClick={() => setAdding(true)}>{label}</button>
        )}
      </td>
    </tr>
  );
}
