// Small helpers for all pages of the window.
const $ = (id) => document.getElementById(id);
const player = new Player();

// el('button', { class: 'on', onclick }, 'text', child)
function el(tag, props = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k.startsWith('on')) n[k] = v; else if (k === 'class') n.className = v; else if (v === true) n.setAttribute(k, ''); else if (v !== false && v != null) n.setAttribute(k, v);
  }
  n.append(...kids.filter((k) => k != null && k !== false));
  return n;
}

// Icons on a 12 x 12 grid, like everything else here.
const ICONS = {
  hand: 'M2 1h1v9H2zM3 2h1v7H3zM4 3h1v6H4zM5 4h1v5H5zM6 5h1v6H6zM7 6h1v2H7zM7 9h1v2H7zM8 7h1v1H8z',
  mic: 'M4 1h4v6H4zM2 5h1v3H2zM9 5h1v3H9zM3 8h6v1H3zM5 9h2v2H5z', send: 'M2 5h5v2H2zM6 2h1v8H6zM7 3h1v6H7zM8 4h1v4H8zM9 5h1v2H9z', stop: 'M3 3h6v6H3z',
  picture: 'M1 2h10v8H1zM2 3v6h8V3zM3 7h1v-1h1v-1h1v1h1v1h2v1H3zM8 4h1v1H8z', loud: 'M1 4h2v4H1zM3 3h1v6H3zM4 2h1v8H4zM7 4h1v4H7zM9 3h1v6H9z', quiet: 'M1 4h2v4H1zM3 3h1v6H3zM4 2h1v8H4zM7 4h1v1H7zM10 4h1v1h-1zM8 5h2v2H8zM7 7h1v1H7zM10 7h1v1h-1z',
  chat: 'M1 2h10v6H5v1H4v1H3V8H1zM2 3v4h8V3z', notes: 'M2 1h8v10H2zM3 2v8h6V2zM4 3h4v1H4zM4 5h4v1H4zM4 7h3v1H4z', commands: 'M2 3h1v1H2zM3 4h1v1H3zM4 5h1v2H4zM3 7h1v1H3zM2 8h1v1H2zM6 8h5v1H6z', gear: 'M5 1h2v2H5zM5 9h2v2H5zM1 5h2v2H1zM9 5h2v2H9zM3 3h6v6H3zM5 5v2h2V5zM2 2h1v1H2zM9 2h1v1H9zM2 9h1v1H2zM9 9h1v1H9z',
  info: 'M4 0h4v1H4zM2 1h2v1H2zM8 1h2v1H8zM1 2h1v2H1zM10 2h1v2h-1zM0 4h1v4H0zM11 4h1v4h-1zM1 8h1v2H1zM10 8h1v2h-1zM2 10h2v1H2zM8 10h2v1H8zM4 11h4v1H4zM5 3h2v1H5zM5 5h2v4H5z', bad: 'M5 1h2v6H5zM5 9h2v2H5z', x: 'M1 1h2v2H1zM9 1h2v2H9zM3 3h2v2H3zM7 3h2v2H7zM5 5h2v2H5zM3 7h2v2H3zM7 7h2v2H7zM1 9h2v2H1zM9 9h2v2H9z',
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('viewBox', '0 0 12 12'); svg.setAttribute('shape-rendering', 'crispEdges'); svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('d', ICONS[name]); path.setAttribute('fill-rule', 'evenodd'); svg.append(path); return svg;
}
function button(node, name, label) { node.replaceChildren(icon(name)); node.title = label; node.ariaLabel = label; }
const plainError = (err) => err.message.replace(/^.*Error: /, '');
