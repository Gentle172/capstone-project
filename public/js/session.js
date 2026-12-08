// Who is logged in, and the navigation that depends on it.
import { el } from './ui.js';

const KEY = 'gather-session';

export function getSession() {
  try {
    return JSON.parse(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export const saveSession = (session) => localStorage.setItem(KEY, JSON.stringify(session));
export const clearSession = () => localStorage.removeItem(KEY);

const LINKS = {
  attendee: [['/tickets.html', 'My tickets']],
  organizer: [['/organizer.html', 'Dashboard']],
  staff: [['/checkin.html', 'Check in']],
};

// The pages only hide links. The server is what enforces each role.
export function renderNav() {
  const nav = document.querySelector('#nav');
  const session = getSession();
  const link = ([href, text]) => el('a', { href, text });
  if (!session) {
    nav.replaceChildren(link(['/', 'Discover']), link(['/login.html', 'Sign in']));
    return;
  }
  nav.replaceChildren(
    link(['/', 'Discover']),
    ...(LINKS[session.user.role] ?? []).map(link),
    el('a', {
      href: '/',
      text: 'Sign out',
      onclick: () => clearSession(),
    }),
  );
}
