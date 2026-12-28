---
name: Finance Planner
description: A private budgeting dashboard for one person, quiet enough to read every number at a glance.
colors:
  ink: "#111113"
  ink-muted: "#6e6e76"
  paper: "#ffffff"
  desk: "#f5f5f6"
  hairline: "#e7e7ea"
  wash: "#f0f0f2"
  quiet-border: "#c4c4cc"
  gain-ink: "#0f7a35"
  loss-ink: "#c81e1e"
  gain-wash: "#dcf3e6"
  loss-wash: "#fde3df"
  gain-fill: "#a9dfb9"
  loss-fill: "#f4a9a0"
  cashflow-in: "#b5e3a1"
  gain-mid: "#2f8a5b"
  loss-mid: "#c2554b"
  budget-marker: "#2b2d42"
  swipe-delete: "#d92d20"
  category-sky: "#9dbff0"
  category-apricot: "#f7b48c"
  category-mint: "#8fd9b9"
  category-lilac: "#d0b3ef"
  category-blush: "#f5b8cf"
  category-butter: "#f3d27a"
  category-pistachio: "#b9e3a0"
  category-rose: "#f2a7b0"
  category-aqua: "#a3dbe8"
  category-sand: "#e3c7a1"
  category-periwinkle: "#c3bdf0"
typography:
  display:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "32px"
    fontWeight: 700
    lineHeight: 1.2
    fontFeature: "'tnum'"
  headline:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "26px"
    fontWeight: 650
    lineHeight: 1.2
    fontFeature: "'tnum'"
  section:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "20px"
    fontWeight: 700
    letterSpacing: "-0.015em"
  brand:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "16px"
    fontWeight: 700
    letterSpacing: "-0.01em"
  title:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "15px"
    fontWeight: 650
    letterSpacing: "-0.01em"
  body:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.45
    fontFeature: "'tnum'"
  label:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "13px"
    fontWeight: 500
  caption:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "12px"
    fontWeight: 400
  overline:
    fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "0.04em"
rounded:
  pill: "999px"
  card: "20px"
  row: "16px"
  option: "14px"
  icon-tile: "10px"
  check: "6px"
spacing:
  hair: "2px"
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  card-x: "22px"
  card-y: "20px"
components:
  button:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "6px 12px"
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.card}"
    padding: "6px 12px"
  input:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "5px 8px"
  card:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.card}"
    padding: "20px 22px"
  tile:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.card}"
    padding: "18px 20px"
  tabs:
    backgroundColor: "{colors.wash}"
    rounded: "{rounded.pill}"
    padding: "4px"
  tab-active:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "6px 16px"
  select-menu:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.card}"
    padding: "6px"
  select-option-selected:
    backgroundColor: "{colors.wash}"
    textColor: "{colors.ink}"
    rounded: "{rounded.option}"
    padding: "7px 12px"
  bulk-bar:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "8px 8px 8px 18px"
  saved-note:
    backgroundColor: "{colors.gain-wash}"
    textColor: "{colors.ink}"
    rounded: "{rounded.option}"
    padding: "10px 14px"
  saved-note-warn:
    backgroundColor: "{colors.loss-wash}"
    textColor: "{colors.ink}"
    rounded: "{rounded.option}"
    padding: "10px 14px"
  side-pill-buy:
    backgroundColor: "{colors.gain-wash}"
    textColor: "{colors.gain-ink}"
    rounded: "{rounded.pill}"
    padding: "2px 12px"
  side-pill-sell:
    backgroundColor: "{colors.loss-wash}"
    textColor: "{colors.loss-ink}"
    rounded: "{rounded.pill}"
    padding: "2px 12px"
---

# Design System: Finance Planner

## Overview

**Creative North Star: "The Quiet Ledger"**

Finance Planner is a ledger that speaks only when money moves. The interface is near-monochrome: near-black ink on white paper, laid on a pale grey desk, so that the figures themselves carry the page. Colour is spent sparingly and always means something. Strong green and red belong to gains and losses, soft pastel fills belong to categories and progress, and everything else stays ink, grey and white.

The calm is deliberate. Monthly imports and planning sessions are long, careful work at a desk, and phone check-ins are seconds long; both are served by a page with nothing competing with the numbers. Rounded cards, generous padding and a single system font keep it personal rather than institutional. Motion is brief and functional, never decorative.

This is not fintech flash: no neon gradients, glowing charts or crypto-dashboard drama. It is not a corporate bank portal: no navy-and-grey chrome, dense toolbars or enterprise forms. And it is not a generic SaaS admin template: no sidebar of stock icons and identical KPI cards for their own sake.

**Key Characteristics:**
- Near-monochrome ink, paper and desk, with colour reserved for meaning.
- Numbers first: tabular figures everywhere, big values in strong weights.
- Soft, consistently rounded forms (20px cards and controls, full pills for navigation).
- Flat at rest; shadows only for layers that float above the page.
- One system font, set at small, precise sizes.
- Full light and dark themes, following the device.

## Colors

A monochrome ledger with two strong signal inks for money and a pastel set for categories.

### Primary
- **Ledger Ink** (#111113): text, the primary button, the active tab, the bulk selection bar and focus outlines. In dark mode it inverts to #f4f4f5 on #18181b paper.
- **Muted Ink** (#6e6e76): labels, notes, table headers, inactive tabs and secondary text. Dark: #a1a1aa.

### Neutral
- **Paper** (#ffffff): cards, tiles, controls and menus. Dark: #18181b.
- **Desk** (#f5f5f6): the page background behind the cards. Dark: #0e0e10.
- **Hairline** (#e7e7ea): card and control borders, table rules and progress tracks. Dark: #2a2a2f.
- **Wash** (#f0f0f2): the tab track, icon tiles, hovered rows and selected menu options. Dark: #26262b.
- **Quiet Border** (#c4c4cc): unticked selection dots and checkboxes, and the dashed edge of the Customize tray.

### Signal
- **Gain Ink** (#0f7a35) and **Loss Ink** (#c81e1e): every figure that is a gain or loss, income or overspend. Dark: #4ade80 and #f87171.
- **Gain Wash** (#dcf3e6) and **Loss Wash** (#fde3df): success and warning notes, and the Buy and Sell pills.
- **Gain Fill** (#a9dfb9), **Cashflow In** (#b5e3a1) and **Loss Fill** (#f4a9a0): bars and progress fills: goal progress, spending bars, cashflow income and expense columns.
- **Gain Mid** (#2f8a5b) and **Loss Mid** (#c2554b): mid-strength signal for small marks such as the hover colour of a delete icon.
- **Budget Marker** (#2b2d42): the thin budget line on each spending bar. Dark: #ecebf3.
- **Swipe Delete** (#d92d20): the full-strength red revealed behind a row swiped left on a phone.

### Categories
Eleven pastel fills give each spending category a fixed colour, in order: Sky (#9dbff0), Apricot (#f7b48c), Mint (#8fd9b9), Lilac (#d0b3ef), Blush (#f5b8cf), Butter (#f3d27a), Pistachio (#b9e3a0), Rose (#f2a7b0), Aqua (#a3dbe8), Sand (#e3c7a1) and Periwinkle (#c3bdf0). Each has a slightly deeper dark-mode twin.

### Named Rules
**The Strong Numbers Rule.** Pastels fill shapes; figures are never set in a pastel. A number that is a gain or loss uses Gain Ink or Loss Ink, everything else is Ledger Ink or Muted Ink.

**The Colour Means Money Rule.** Green and red appear only where money is gained, lost, over or under. Decoration, branding and interactive emphasis use ink, never a signal colour.

**The Fixed Category Rule.** A category keeps the same pastel everywhere it appears (donut, legend, summary bar), assigned by its slot, never re-sorted by size.

## Typography

**Body Font:** the device's own system font (system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif). It feels native on every platform and keeps the app light, with no web fonts to load.

Tabular figures are switched on for the whole app, so amounts line up in columns and do not shift width as they change.

### Hierarchy
- **Display** (700, 32px, 1.2): a section's lead figure, such as the investment total; at most one per section.
- **Headline** (650, 26px, 1.2): the big value on each stat tile, and a card's own figure such as net cashflow. On phones stat values scale down fluidly (16px to 22px).
- **Section** (700, 20px, -0.015em): dashboard section headings (h2), the one heading level above cards.
- **Brand** (700, 16px, -0.01em): the Finance Planner wordmark in the top bar.
- **Title** (650, 15px, -0.01em): card headings (h3 on the dashboard, h2 on other tabs). The modal heading is 17px.
- **Body** (400, 14px, 1.45): all running text, table cells, controls and buttons.
- **Label** (500, 13px): tile labels, small form labels and secondary controls; the most common size after body.
- **Caption** (400, 12px): notes under values, table headers (600), hints and the footer.
- **Overline** (600, 11px, 0.04em, uppercase): group headings in menus and modal lists.

### Named Rules
**The Weight Not Size Rule.** Hierarchy comes from weight (500, 600, 650, 700) at close sizes, not from large jumps. Only figures get big.

## Layout

Full width: the page uses the whole window, with side padding of clamp(16px, 3vw, 40px). A sticky top bar holds the wordmark, the pill tabs, the save status and the month picker.

The dashboard is grouped into sections, each led by a Section heading: **This month** (named after the month when viewing another one) holds the month's figures, spending breakdown, spending vs budget and biggest expenses; **Savings and investments** holds the investment total, the cashflow card and savings goals. Sections are 40px apart (32px on phones); inside one, items are 16px apart (12px on phones), and the heading sits 12px above its first item. Each section is a 12-column grid: stat tiles take a quarter, other cards a third, a half, two thirds or the full width (below 1250px thirds and two-thirds become halves). Customize rearranges cards within their own section; the Customize button sits beside the first section heading. Other tabs stack full-width cards with 16px between them.

Spacing follows a small, tight scale: 2px and 4px inside controls, 8px and 12px between related items, 16px between cards, 24px below the top bar. Cards are padded 20px by 22px; stat tiles 18px by 20px.

The main breakpoint is 760px. Below it the tabs move to a bar along the bottom of the screen, tables become cards or compact rows (tap to expand, swipe left to delete), the bulk bar sits above the tab bar, and modals become bottom sheets. Smaller adjustments happen at 1250px, 1000px, 900px, 860px, 520px and 420px.

## Elevation & Depth

Flat at rest. Cards and tiles sit on the desk with a hairline border and a whisper of shadow, and depth comes from the paper-on-desk tone difference rather than from lift. Real shadows are reserved for layers that float above the page.

**Shadow Vocabulary:**
- **Rest** (`0 1px 2px rgb(0 0 0 / 0.03)`): cards and tiles.
- **Control chip** (`0 1px 4px rgb(0 0 0 / 0.12)`): the small round controls on a card in Customize.
- **Tray lift** (`0 6px 18px rgb(0 0 0 / 0.08)`): a card preview in the Customize tray, on hover.
- **Tooltip** (`0 8px 24px rgb(0 0 0 / 0.12)`): the cashflow column tooltip.
- **Menu** (`0 8px 28px rgb(0 0 0 / 0.14), 0 2px 6px rgb(0 0 0 / 0.08)`): dropdown menus.
- **Drag** (`0 6px 20px rgb(0 0 0 / 0.2)`): the label following the pointer while dragging a card.
- **Bar** (`0 10px 30px rgb(0 0 0 / 0.22)`): the floating bulk selection bar.
- **Modal** (`0 20px 60px rgb(0 0 0 / 0.2)`): dialogs and bottom sheets.

The top bar is the one translucent surface: paper at 88% with a 10px backdrop blur.

### Named Rules
**The Float Earns Shadow Rule.** A shadow stronger than Rest means the element floats above the page and will go away (a menu, tooltip, modal, bar or drag). Anything that lives in the page stays flat.

## Shapes

Soft and consistent. Cards, tiles, buttons, inputs and menus all share a 20px radius, so controls read as part of the same family as the cards that hold them. Navigation and status shapes are full pills (999px): the tab track and active tab, the month picker, the bulk bar, Buy and Sell pills and progress tracks. Inside a menu, options are rounded at 14px, notes at 14px, goal rows at 16px and icon tiles at 10px. Checkboxes use 6px to 7px; selection dots and small icon buttons are circles.

Borders are 1px hairlines; selection dots and checkboxes use 1.5px. Dashed borders mean "drop or arrange here": the statement dropzone, the Customize tray and card outlines while customizing.

## Components

### Buttons
Quiet by default, ink when it matters.
- **Default:** paper fill, 1px hairline border, 20px radius, 6px by 12px padding, body text. Hover darkens the border to Muted Ink.
- **Primary:** Ledger Ink fill with paper text at weight 600; hover drops to 85% opacity. One per area at most (Save, Done).
- **Link:** no border or fill, underlined ink text, for inline actions inside sentences.
- **Icon:** borderless Muted Ink glyph; destructive ones turn Loss Mid on hover.
- **States:** pressing scales a button to 0.97 over 160ms; disabled is 50% opacity; focus is a 2px ink outline offset by 1px.

### Inputs and dropdowns
- **Inputs:** paper fill, hairline border, 20px radius, 5px by 8px padding; focus shows the 2px ink outline. Money inputs are right-aligned.
- **Dropdown (Select):** a rounded button with a chevron that turns over when open. The menu is a paper sheet with a 20px radius, 6px padding and the Menu shadow; options are 14px-rounded rows, the highlighted one on Wash, the chosen one bold on Wash. Group headings are overlines. Menus can switch into an "Edit list" checklist with a sticky footer.

### Cards and tiles
- **Card:** paper, hairline border, 20px radius, Rest shadow, 20px by 22px padding, with a Title heading.
- **Stat tile:** the same shell at 18px by 20px; a 32px Wash icon tile with a label beside it, a Headline value below, and a Caption note. Used on the Budget and Investments tabs.
- **Dashboard stat tiles:** on the dashboard, each of the month's figures is its own tile, with the same Wash icon tile as elsewhere.
- **Section lead:** a section's lead card carries its figure at Display size, with a header row (Label on the left, its one action on the right) and supporting figures beside or below the figure (the investment total). Each section has at most one.

### Navigation
- **Tabs:** a Wash pill track with 4px padding; the active tab is a Ledger Ink pill with paper text, the others Muted Ink, darkening on hover. On phones they become a bottom bar with an icon above each label.
- **Month picker:** a bordered pill with round ‹ and › buttons around the month name.
- **Save status:** a small dot and word (Saved, Saving…, Not saved: server offline); the dot pulses while saving.

### Notes and pills
- **Saved note:** a Gain Wash panel with a 14px radius and a ✓; the warning version uses Loss Wash and ⚠.
- **Change pill:** Gain Wash with Gain Ink (Loss Wash with Loss Ink when down), 12px weight 600, with a small arrow where it stands for a direction. Used for a figure's change over a period.
- **Buy and Sell pills:** Gain Wash with Gain Ink, or Loss Wash with Loss Ink, at 12px weight 600.

### Signature components
- **Bulk bar:** a Ledger Ink pill floating at the bottom centre, with outlined white buttons and a white primary; on phones it spans the width above the tab bar.
- **Goal list:** a ledger inside its card: rows split by inset hairlines rather than boxed, each with a Wash icon tile, name, percentage, a pill progress track in Gain Fill, amounts and a Wash chevron. The open goal is the only tinted row (Wash, 16px radius), with deposit and edit controls below.
- **Spending bars:** Gain Fill bars (Loss Fill when over budget) on a track, with a thin Budget Marker line.
- **Cashflow chart:** income columns above a zero line and expense columns below, in Cashflow In and Loss Fill, with a tooltip on hover and a "Show as table" fallback. The card leads with the period's net cashflow (Headline) beside the legend; the period menu is remembered.

- **Chart tip:** a paper float with the hairline border, 14px radius and the Menu shadow: a Muted Ink date over the value in bold.
- **Hatching:** the empty part of a chart (the area under the portfolio line, the gauge track, the allocation tracks) is drawn as fine 45° Hairline hatching on paper, never a grey fill.
- **Portfolio value:** a Headline figure with a change pill, text range tabs (the active one in Ledger Ink with a 2px underline), and a line in Gain Mid or Loss Mid over hatching. Hover shows one day; dragging across selects a span, tinted Gain Wash beneath the line, with both dates and the change in a chart tip.
- **Risk score:** a half-circle gauge on a hatched track, filled in Gain Fill (low), Category Butter (moderate) or Loss Fill (high), with a paper knob at the score and a level chip.
- **Allocation performance:** one column per holding or brokerage, a hatched track with a Gain Fill (or Loss Fill) block rising to the gain, its percentage inside at Title size.
- **Accounts:** a stack of account cards on top: the chosen account in front (name, kind, balance at 22px bold, masked number, an updated-date chip, and a small notch cut into its right edge), the others peeking 84px out on the left in their own colour (Wash first, then Periwinkle, Sky, Mint, Apricot, Butter) with an initial and the last digits. Clicking one slides it forward. Below: a Net worth row, then folding groups (bank accounts with balances you type in, investments by brokerage), each with a caret and its total.
- **Customizable pages:** the Dashboard and the Investments tab are both sectioned 12-column grids with Customize (move, resize, hide, add back), each with its own saved layout.
- **Income over time:** the period's income at Display size with a change pill, beside a smooth running-total line in Gain Mid over a fading Gain Wash.

## Do's and Don'ts

### Do:
- **Do** keep the palette monochrome (Ledger Ink #111113, Paper #ffffff, Desk #f5f5f6) and spend colour only on money and categories.
- **Do** set every gain or loss figure in Gain Ink (#0f7a35) or Loss Ink (#c81e1e), and keep tabular figures on.
- **Do** use the 20px radius for cards, buttons, inputs and menus, and full pills (999px) for navigation and status.
- **Do** keep cards flat with the Rest shadow (`0 1px 2px rgb(0 0 0 / 0.03)`) and reserve stronger shadows for floating layers.
- **Do** give every new colour a dark-mode value, following the device's colour scheme.
- **Do** build hierarchy with weight (500 to 700) at close sizes; only figures go large.
- **Do** group dashboard cards into headed sections.
- **Do** keep motion brief and functional, using --ease-out (cubic-bezier(0.23, 1, 0.32, 1)), and soften it for reduced motion.

### Don't:
- **Don't** use fintech flash: neon gradients, glowing charts or crypto-dashboard drama.
- **Don't** drift toward a corporate bank portal: navy-and-grey chrome, dense toolbars or enterprise forms.
- **Don't** fall back on a generic SaaS admin template: icon sidebars, stock illustrations or identical KPI cards for their own sake.
- **Don't** set a figure in a pastel, or use green or red for anything that isn't money.
- **Don't** add a second typeface or web fonts; the system font is part of the quiet.
- **Don't** lift cards with ambient shadows or add a shadow to anything that lives in the page.
- **Don't** lay a page out as a flat grid of same-size cards; every card should belong to a section with a heading.
- **Don't** nest boxes inside cards; separate rows inside a card with hairlines, and tint only the row that is open or selected.
- **Don't** animate figures, charts or tab changes for style; the numbers should simply be there.
