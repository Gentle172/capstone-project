// Event banners. A stock photo is chosen from the title or category, over
// drawn poster art that shows while it loads, or instead of it if it fails.
import { svg, icon, CATEGORY_ICONS } from './icons.js';

// Photos are in img/events. A word in the title wins over the category.
const BY_TITLE = [
  [/jazz|highlife|band/i, 'jazz'], [/coffee/i, 'coffee'], [/chess/i, 'chess'], [/yoga|fitness/i, 'yoga'],
  [/marathon|run|race/i, 'marathon'], [/book|reading/i, 'books'], [/tree|plant/i, 'trees'], [/clean/i, 'cleanup'],
  [/photo|film/i, 'arts2'], [/fashion/i, 'arts3'], [/design/i, 'arts1'], [/hackathon/i, 'tech3'],
  [/summit|conference/i, 'tech1'], [/meetup/i, 'tech2'], [/breakfast/i, 'business1'], [/career/i, 'business2'],
  [/women/i, 'business3'], [/wine|dinner/i, 'food2'], [/food/i, 'food1'], [/beach|afrobeat/i, 'music2'],
];
const BY_CATEGORY = {
  Tech: ['tech1', 'tech2', 'tech3'],
  Music: ['music1', 'music2', 'jazz'],
  Business: ['business1', 'business2', 'business3'],
  'Arts & design': ['arts1', 'arts2', 'arts3'],
  'Food & drink': ['food1', 'food2', 'coffee'],
  Sports: ['marathon', 'yoga', 'chess'],
  Community: ['cleanup', 'books', 'trees'],
};

function photo(title, category, random) {
  const name = BY_TITLE.find(([words]) => words.test(title))?.[1]
    ?? BY_CATEGORY[category][random(BY_CATEGORY[category].length)];
  const image = document.createElement('img');
  image.alt = '';
  image.loading = 'lazy';
  image.decoding = 'async';
  image.addEventListener('load', () => image.classList.add('ready'));
  image.addEventListener('error', () => image.remove());
  image.src = `/img/events/${name}.jpg`;
  return image;
}

const PALETTES = {
  Tech: ['#10245c', '#2f6bff', '#6ee7ff'],
  Music: ['#4a0f3d', '#e0367a', '#ffc15e'],
  Business: ['#0f3b36', '#1f9d7a', '#d8f36a'],
  'Arts & design': ['#3d1d6b', '#ff6a4d', '#ffd9f0'],
  'Food & drink': ['#5a1e0e', '#f0782c', '#ffe08a'],
  Sports: ['#07323f', '#00a6c8', '#c6ff4d'],
  Community: ['#2b2a6b', '#7a6cff', '#ff9ec4'],
};

function seeded(text) {
  let seed = [...text].reduce((sum, c) => (sum * 31 + c.charCodeAt(0)) % 2147483647, 7);
  return (max) => {
    seed = (seed * 48271) % 2147483647;
    return seed % max;
  };
}

const MOTIFS = {
  Tech: (r, [, mid, light]) =>
    Array.from({ length: 18 }, () => {
      const x = 20 + r(14) * 26;
      const y = 15 + r(6) * 26;
      return svg('path', { d: `M${x} ${y}h${26 * (1 + r(3))}v${26}`, stroke: r(2) ? mid : light, 'stroke-width': 3, fill: 'none', opacity: 0.7 });
    }),
  Music: (r, [, mid, light]) =>
    Array.from({ length: 26 }, (_, i) => {
      const h = 20 + r(100);
      return svg('rect', { x: 8 + i * 15, y: 180 - h, width: 8, height: h, rx: 4, fill: i % 3 ? mid : light, opacity: 0.8 });
    }),
  Business: (r, [, mid, light]) =>
    Array.from({ length: 8 }, (_, i) =>
      svg('rect', { x: 20 + i * 48, y: 150 - i * 14 - r(24), width: 36, height: 200, fill: i % 2 ? mid : light, opacity: 0.55 })),
  'Arts & design': (r, [, mid, light]) => [
    svg('circle', { cx: 60 + r(200), cy: 60 + r(60), r: 70, fill: mid, opacity: 0.85 }),
    svg('rect', { x: 150 + r(120), y: 20 + r(50), width: 110, height: 110, fill: light, opacity: 0.55, transform: `rotate(${r(60)} 230 90)` }),
    svg('path', { d: `M${r(120)} 180l80-${90 + r(60)} 80 ${90 + r(60)}z`, fill: mid, opacity: 0.6 }),
  ],
  'Food & drink': (r, [, mid, light]) =>
    Array.from({ length: 5 }, () => {
      const cx = 30 + r(340);
      const cy = 20 + r(140);
      const size = 22 + r(36);
      return svg('g', { opacity: 0.8 }, [
        svg('circle', { cx, cy, r: size, fill: mid }),
        svg('circle', { cx, cy, r: size * 0.55, fill: 'none', stroke: light, 'stroke-width': 4 }),
      ]);
    }),
  Sports: (r, [, mid, light]) =>
    Array.from({ length: 6 }, (_, i) =>
      svg('ellipse', { cx: 330 - r(30), cy: 190, rx: 60 + i * 42, ry: 30 + i * 26, fill: 'none', stroke: i % 2 ? mid : light, 'stroke-width': 9, opacity: 0.65 })),
  Community: (r, [, mid, light]) =>
    Array.from({ length: 34 }, () =>
      svg('circle', { cx: r(400), cy: r(180), r: 5 + r(18), fill: r(2) ? mid : light, opacity: 0.6 })),
};

export function banner(event) {
  const category = PALETTES[event.category] ? event.category : 'Community';
  const palette = PALETTES[category];
  const random = seeded(event.title);
  const art = svg('svg', { viewBox: '0 0 400 180', preserveAspectRatio: 'xMidYMid slice', 'aria-hidden': 'true' }, [
    svg('rect', { width: 400, height: 180, fill: palette[0] }),
    ...MOTIFS[category](random, palette),
  ]);
  const box = document.createElement('div');
  box.className = 'banner';
  const badge = document.createElement('span');
  badge.className = 'banner-tag';
  badge.append(icon(CATEGORY_ICONS[category], 16), category);
  box.append(art, photo(event.title, category, random), badge);
  return box;
}
