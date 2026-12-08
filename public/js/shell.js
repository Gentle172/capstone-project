// The parts every page shares: header, role banner, footer and cursor.
// The pages only hide links. The server is what enforces each role.
import { el, flash, showFlash } from './ui.js';
import { icon, logoMark } from './icons.js';
import { getSession, clearSession } from './session.js';
import { startProgress, endProgress, watchNavigation } from './progress.js';

const LINKS = {
  guest: [['/', 'Discover', 'compass']],
  attendee: [['/', 'Discover', 'compass'], ['/tickets.html', 'My tickets', 'ticket']],
  organizer: [['/', 'Discover', 'compass'], ['/organizer.html', 'Dashboard', 'chart']],
  staff: [['/', 'Discover', 'compass'], ['/checkin.html', 'Check in', 'scan']],
};

const ROLES = {
  attendee: ['ticket', 'Attendee', 'Book, pay and carry your tickets.', '/tickets.html', 'My tickets'],
  organizer: ['chart', 'Organizer', 'Create events and watch them fill.', '/organizer.html', 'Open dashboard'],
  staff: ['shield', 'Door staff', 'Check guests in at your assigned events.', '/checkin.html', 'Start checking in'],
};

// The ticket mark, then the name with its double i picked out in the accent.
const brand = (label) =>
  el('a', { class: 'brand', href: '/', 'aria-label': label }, [
    logoMark(),
    el('span', { class: 'wordmark' }, ['Tiket', el('em', { text: 'ii' })]),
  ]);

function themeSwitch() {
  const root = document.documentElement;
  const control = el('button', { type: 'button', class: 'theme-switch', role: 'switch', 'aria-label': 'Dark mode' }, [
    el('span', { class: 'knob' }),
    icon('sun', 14),
    icon('moon', 14),
  ]);
  const sync = () => control.setAttribute('aria-checked', String(root.dataset.theme === 'dark'));
  control.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('tiketii-theme', root.dataset.theme);
    sync();
  });
  sync();
  return control;
}

function signOut() {
  clearSession();
  flash('You have signed out.', 'info');
  location.href = '/';
}

function header(session, role) {
  const here = location.pathname === '/index.html' ? '/' : location.pathname;
  return el('div', { class: 'header-inner' }, [
    brand('Tiketii home'),
    el('nav', { class: 'nav', 'aria-label': 'Main' }, LINKS[role].map(([href, text, name]) =>
      el('a', { href, 'aria-current': href === here ? 'page' : false, title: text }, [icon(name, 18), el('span', { text })]))),
    el('div', { class: 'header-end' }, [
      themeSwitch(),
      session
        ? el('button', { type: 'button', class: 'icon-btn', 'aria-label': 'Sign out', title: 'Sign out', onclick: signOut }, [icon('logout', 20)])
        : el('a', { class: 'btn primary small', href: '/login.html' }, [icon('user', 16), el('span', { text: 'Sign in' })]),
    ]),
  ]);
}

function roleBanner(session) {
  const [name, title, text, href, action] = ROLES[session.user.role];
  return el('div', { class: 'role-banner' }, [
    el('div', { class: 'role-inner' }, [
      el('span', { class: 'role-icon' }, [icon(name, 24)]),
      el('div', { class: 'role-text' }, [
        el('strong', { text: `${title} signed in` }),
        el('span', { text: `${session.user.email}. ${text}` }),
      ]),
      location.pathname !== href && el('a', { class: 'btn ghost small', href, text: action }),
    ]),
  ]);
}

function footer() {
  const column = (title, links) =>
    el('div', {}, [el('h2', { text: title }), el('ul', {}, links.map(([href, text]) => el('li', {}, [el('a', { href, text })])))]);
  return el('div', { class: 'footer-inner' }, [
    el('div', { class: 'footer-brand' }, [
      brand('Tiketii home'),
      el('p', { text: 'Tickets for the things worth leaving the house for.' }),
    ]),
    column('Explore', [['/', 'Discover events'], ['/tickets.html', 'My tickets'], ['/organizer.html', 'Host an event'], ['/checkin.html', 'Door check-in']]),
    column('Help', [['/help.html#booking', 'Booking and payment'], ['/help.html#refunds', 'Refunds'], ['/help.html#waitlist', 'Waitlists'], ['/help.html#privacy', 'Privacy']]),
    column('Account', [['/login.html', 'Sign in'], ['/login.html#create', 'Create account'], ['/login.html#forgot', 'Forgot password']]),
    el('p', { class: 'copyright', text: `© ${new Date().getFullYear()} Tiketii. A course project: no real money moves.` }),
  ]);
}

// A dot that follows the pointer, with a ring trailing behind it.
function startCursor() {
  const fine = matchMedia('(pointer: fine)').matches;
  if (!fine || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const dot = el('div', { class: 'cursor cursor-dot', 'aria-hidden': 'true' });
  const ring = el('div', { class: 'cursor cursor-ring', 'aria-hidden': 'true' });
  document.body.append(ring, dot);
  let x = -100;
  let y = -100;
  let rx = x;
  let ry = y;
  let moving = false;
  const follow = () => {
    rx += (x - rx) * 0.18;
    ry += (y - ry) * 0.18;
    ring.style.transform = `translate(${rx}px, ${ry}px)`;
    moving = Math.abs(x - rx) + Math.abs(y - ry) > 0.3;
    if (moving) requestAnimationFrame(follow);
  };
  document.addEventListener('mousemove', (event) => {
    ({ clientX: x, clientY: y } = event);
    dot.style.transform = `translate(${x}px, ${y}px)`;
    ring.classList.toggle('grow', Boolean(event.target.closest('a, button, summary, [role="option"], .clickable')));
    dot.classList.add('on');
    ring.classList.add('on');
    if (!moving) {
      moving = true;
      requestAnimationFrame(follow);
    }
  });
  document.documentElement.addEventListener('mouseleave', () => {
    dot.classList.remove('on');
    ring.classList.remove('on');
  });
}

let started = false;

export function renderShell() {
  const session = getSession();
  const role = session?.user.role ?? 'guest';
  document.documentElement.dataset.role = role;
  document.querySelector('#header').replaceChildren(header(session, role));
  document.querySelector('.role-banner')?.remove();
  if (session) document.querySelector('#header').after(roleBanner(session));
  document.querySelector('#footer').replaceChildren(footer());
  if (!started) {
    started = true;
    watchNavigation();
    startProgress();
    setTimeout(endProgress, 0);
    startCursor();
    showFlash();
  }
}

export function requireSignIn() {
  if (getSession()) return true;
  flash('Please sign in first.', 'info');
  location.href = '/login.html';
  return false;
}
