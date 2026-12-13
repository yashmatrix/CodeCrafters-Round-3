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

/** Standalone page for download or print. A brand name adds a header band; print rules keep tables from splitting. */
export const toHtml = (md: string, brand?: string) =>
  `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(brand ? `Proposal from ${brand}` : 'Proposal')}</title><style>`
  + 'body{font:15px/1.55 Inter,system-ui,sans-serif;max-width:760px;margin:0 auto;padding:0 16px 48px;color:#1a1a1a}'
  + 'header{margin:0 -16px 24px;padding:20px 16px;background:#f6f5f4;border-bottom:1px solid #e6e6e6;font-weight:700;font-size:18px;letter-spacing:-.25px}'
  + 'h1{font-size:28px;letter-spacing:-1px;margin:24px 0 8px}h2{font-size:18px;letter-spacing:-.25px;margin:28px 0 8px}'
  + 'table{width:100%;border-collapse:collapse;margin:8px 0}th,td{border-bottom:1px solid #ddd;padding:8px;text-align:left}td:last-child,th:last-child{text-align:right}'
  + '@media print{header{background:none}h2{break-after:avoid}table,li{break-inside:avoid}}'
  + `</style>${brand ? `<header>${esc(brand)}</header>` : ''}${mdToHtml(md)}`;
