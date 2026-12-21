// Groups pdf.js text items that share a baseline into lines, keeping the x
// position of each piece so the parser can tell table columns apart.
export function itemsToLines(items, page) {
  const rows = [];
  for (const item of items) {
    if (!item.str || !item.str.trim()) continue;
    const x = item.transform[4];
    const y = item.transform[5];
    const h = Math.abs(item.transform[3]) || 8;
    let row = rows.find((r) => Math.abs(r.y - y) <= Math.max(2, h * 0.35));
    if (!row) rows.push((row = { y, items: [] }));
    row.items.push({ x, width: item.width, str: item.str });
  }
  rows.sort((a, b) => b.y - a.y);
  return rows.map((row) => {
    row.items.sort((a, b) => a.x - b.x);
    let text = '';
    const cells = [];
    let prevEnd = null;
    for (const it of row.items) {
      if (prevEnd !== null) {
        const gap = it.x - prevEnd;
        text += gap > 12 ? '   ' : gap > 1.5 ? ' ' : '';
      }
      cells.push({ start: text.length, end: text.length + it.str.length, x: it.x, xCenter: it.x + it.width / 2 });
      text += it.str;
      prevEnd = it.x + it.width;
    }
    return { text, cells, page, y: row.y };
  });
}
