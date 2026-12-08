// Our own two-tone icons: a soft filled shape under a crisp outline.
const NS = 'http://www.w3.org/2000/svg';
const circle = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;
const box = (x, y, w, h, r = 2) =>
  `M${x + r} ${y}h${w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 ${-r} ${r}h${-(w - 2 * r)}a${r} ${r} 0 0 1 ${-r} ${-r}v${-(h - 2 * r)}a${r} ${r} 0 0 1 ${r} ${-r}z`;
const TICKET = 'M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4z';
const SHIELD = 'M12 3l7 3v5c0 5-3 8.500-7 10-4-1.500-7-5-7-10V6z';

// name: [soft shape, outline]
const ICONS = {
  ticket: [TICKET, `${TICKET}M14 8.500v1.500M14 12v0M14 14v1.500`],
  calendar: [box(4, 5, 16, 5), `${box(4, 5, 16, 15, 3)}M4 10h16M8 3v4M16 3v4M8 14h2M14 14h2`],
  pin: [circle(12, 10, 3), `M12 21c-4-4-7-7.500-7-11a7 7 0 0 1 14 0c0 3.500-3 7-7 11z${circle(12, 10, 3)}`],
  search: [circle(11, 11, 6), `${circle(11, 11, 6)}M20 20l-4.500-4.500`],
  user: [circle(12, 8, 4), `${circle(12, 8, 4)}M4 20c1-4 4.500-6 8-6s7 2 8 6`],
  users: [circle(9, 8, 3.5), `${circle(9, 8, 3.5)}M3 20c.5-3.500 3-5.500 6-5.500s5.500 2 6 5.500M16 5a3.500 3.500 0 0 1 0 6.500M18 15c2 1 3 2.500 3 5`],
  shield: [SHIELD, `${SHIELD}M9 12l2 2 4-4`],
  scan: [box(8, 8, 8, 8, 1), 'M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M4 12h16'],
  chart: [box(10, 5, 4, 15, 1), `${box(4, 11, 4, 9, 1)}${box(10, 5, 4, 15, 1)}${box(16, 14, 4, 6, 1)}`],
  plus: [circle(12, 12, 9), `${circle(12, 12, 9)}M12 8v8M8 12h8`],
  sun: [circle(12, 12, 4), `${circle(12, 12, 4)}M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.500 1.500M17.500 17.500L19 19M19 5l-1.500 1.500M6.500 17.500L5 19`],
  moon: ['M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z', 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z'],
  logout: [box(4, 4, 9, 16), 'M13 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h7M10 12h11M17 8l4 4-4 4'],
  check: [circle(12, 12, 9), `${circle(12, 12, 9)}M8 12.500l2.500 2.500L16 9.500`],
  x: [circle(12, 12, 9), `${circle(12, 12, 9)}M9 9l6 6M15 9l-6 6`],
  alert: ['M12 3l10 17H2z', 'M12 3l10 17H2zM12 10v4M12 17v.1'],
  info: [circle(12, 12, 9), `${circle(12, 12, 9)}M12 11v6M12 7.500v.1`],
  clock: [circle(12, 12, 9), `${circle(12, 12, 9)}M12 7v5l3 2`],
  money: [circle(12, 12, 3), `${box(3, 6, 18, 12)}${circle(12, 12, 3)}M6 9v.1M18 15v.1`],
  edit: ['M4 16L15 5l4 4L8 20H4z', 'M4 16L15 5l4 4L8 20H4zM13 7l4 4'],
  eye: [circle(12, 12, 3), `M2 12s3.500-7 10-7 10 7 10 7-3.500 7-10 7S2 12 2 12z${circle(12, 12, 3)}`],
  copy: [box(9, 9, 11, 11), `${box(9, 9, 11, 11)}M5 15a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1`],
  download: [box(4, 15, 16, 5), 'M12 4v11M8 11l4 4 4-4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2'],
  back: [circle(12, 12, 9), `${circle(12, 12, 9)}M13 8l-4 4 4 4M9 12h7`],
  left: ['', 'M14 6l-6 6 6 6'],
  right: ['', 'M10 6l6 6-6 6'],
  down: ['', 'M6 9l6 6 6-6'],
  mail: [box(3, 5, 18, 14), `${box(3, 5, 18, 14)}M4 7l8 6 8-6`],
  lock: [box(5, 11, 14, 9), `${box(5, 11, 14, 9)}M8 11V8a4 4 0 0 1 8 0v3M12 14v3`],
  compass: ['M16 8l-2.500 5.500L8 16l2.500-5.500z', `${circle(12, 12, 9)}M16 8l-2.500 5.500L8 16l2.500-5.500z`],
  grid: [box(4, 4, 7, 7), `${box(4, 4, 7, 7)}${box(13, 4, 7, 7)}${box(4, 13, 7, 7)}${box(13, 13, 7, 7)}`],
  list: [box(3, 4, 18, 5), 'M8 7h12M8 12h12M8 17h12M4 7v.1M4 12v.1M4 17v.1'],
  music: [`${circle(7, 17, 3)}${circle(17, 15, 3)}`, `${circle(7, 17, 3)}${circle(17, 15, 3)}M10 17V6l10-2v11`],
  tech: [box(7, 7, 10, 10), `${box(6, 6, 12, 12)}M10 3v3M14 3v3M10 18v3M14 18v3M3 10h3M3 14h3M18 10h3M18 14h3`],
  business: [box(3, 8, 18, 5), `${box(3, 8, 18, 12)}M9 8V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3M3 13h18`],
  palette: ['M12 3a9 9 0 1 0 0 18c2 0 2-2 1-3s0-3 2-3h3c2 0 3-1 3-3 0-5-4-9-9-9z', `M12 3a9 9 0 1 0 0 18c2 0 2-2 1-3s0-3 2-3h3c2 0 3-1 3-3 0-5-4-9-9-9zM7.500 11v.1M10 7.500v.1M15 7.500v.1`],
  food: ['M5 4h6v5a3 3 0 0 1-6 0z', 'M5 4v5a3 3 0 0 0 6 0V4M8 4v16M19 4c-2 1-3 3.500-3 7h3zM19 11v9'],
  run: [circle(14, 5, 2), `${circle(14, 5, 2)}M13 9l-4 3M13 9l2 4 4 1M13 9l-2 6 3 2-1 4M11 15l-5 3`],
  heart: ['M12 20S4 15 4 9.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.500C20 15 12 20 12 20z', 'M12 20S4 15 4 9.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.500C20 15 12 20 12 20z'],
};

export const CATEGORY_ICONS = {
  Tech: 'tech', Music: 'music', Business: 'business', 'Arts & design': 'palette',
  'Food & drink': 'food', Sports: 'run', Community: 'heart',
};

export function svg(tag, attributes = {}, children = []) {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

export function icon(name, size = 20) {
  const [tone, line] = ICONS[name] ?? ICONS.info;
  return svg('svg', { class: 'icon', viewBox: '0 0 24 24', width: size, height: size, 'aria-hidden': 'true' }, [
    svg('path', { class: 'tone', d: tone }),
    svg('path', { class: 'line', d: line }),
  ]);
}

export function logoMark(size = 28) {
  return svg('svg', { viewBox: '0 0 32 32', width: size, height: size, 'aria-hidden': 'true', class: 'mark' }, [
    svg('path', { class: 'mark-ticket', d: 'M3 8a3 3 0 0 1 3-3h20a3 3 0 0 1 3 3v4.500a3.500 3.500 0 0 0 0 7V24a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-4.500a3.500 3.500 0 0 0 0-7z' }),
    svg('path', { class: 'mark-spark', d: 'M16 9l1.900 5.100L23 16l-5.100 1.900L16 23l-1.900-5.100L9 16l5.100-1.900z' }),
  ]);
}
