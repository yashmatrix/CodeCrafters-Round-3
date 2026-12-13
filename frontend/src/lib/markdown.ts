const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** Renders the subset of Markdown the proposal uses. All text is escaped first. */
export function mdToHtml(md: string): string {
  return esc(md).split(/\n{2,}/).map((block) => {
    const lines = block.split('\n');
    const heading = /^(#{1,3}) (.*)$/.exec(lines[0]);
    if (heading) return `<h${heading[1].length}>${heading[2]}</h${heading[1].length}>` + (lines.length > 1 ? mdToHtml(lines.slice(1).join('\n\n')) : '');
    if (lines[0].startsWith('|')) {
      const rows = lines.filter((l) => !/^\|[-:| ]+\|$/.test(l)).map((l) => l.slice(1, -1).split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|')));
      return `<table>${rows.map((r, i) => `<tr>${r.map((c) => (i ? `<td>${c}</td>` : `<th>${c}</th>`)).join('')}</tr>`).join('')}</table>`;
    }
    if (lines[0].startsWith('- ')) return `<ul>${lines.map((l) => `<li>${l.slice(2)}</li>`).join('')}</ul>`;
    return `<p>${lines.join('<br>')}</p>`;
  }).join('');
}

export const toHtml = (md: string) =>
  `<!doctype html><meta charset="utf-8"><title>Proposal</title><style>body{font:15px Inter,system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 16px}table{width:100%;border-collapse:collapse}th,td{border-bottom:1px solid #ddd;padding:8px;text-align:left}td:last-child,th:last-child{text-align:right}</style>${mdToHtml(md)}`;
