import { signup, login, forgotPassword } from '../api.js';
import { saveSession } from '../session.js';
import { renderShell } from '../shell.js';
import { chips, flash, toast } from '../ui.js';
import { icon } from '../icons.js';

const form = document.querySelector('#form');
const message = document.querySelector('#message');
const submit = document.querySelector('#submit');
const password = document.querySelector('#password');
const peek = document.querySelector('#peek');

const HOME = { attendee: '/', organizer: '/organizer.html', staff: '/checkin.html' };
const MODES = {
  signin: ['Sign in', 'Welcome back.', 'Sign in'],
  create: ['Create an account', 'It takes under a minute.', 'Create account'],
  forgot: ['Reset your password', 'Enter your email and we will send a reset link.', 'Send reset link'],
};
let mode = 'signin';

function setMode(next) {
  mode = next;
  const [heading, intro, action] = MODES[mode];
  document.querySelector('#heading').textContent = heading;
  document.querySelector('#intro').textContent = intro;
  submit.textContent = action;
  message.textContent = '';
  document.querySelector('#role-field').hidden = mode !== 'create';
  document.querySelector('#password-field').hidden = mode === 'forgot';
  document.querySelector('#forgot').hidden = mode !== 'signin';
  password.autocomplete = mode === 'create' ? 'new-password' : 'current-password';
  document.querySelector('#tabs').replaceChildren(chips(
    [['signin', 'Sign in', 'user'], ['create', 'Create account', 'plus']],
    mode,
    setMode,
    'Account',
  ));
}

function showEye() {
  const shown = password.type === 'text';
  peek.setAttribute('aria-pressed', String(shown));
  peek.setAttribute('aria-label', shown ? 'Hide password' : 'Show password');
  peek.replaceChildren(icon(shown ? 'x' : 'eye', 20));
}

peek.addEventListener('click', () => {
  password.type = password.type === 'password' ? 'text' : 'password';
  showEye();
});
document.querySelector('#forgot').addEventListener('click', () => setMode('forgot'));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const details = Object.fromEntries(new FormData(form));
  message.textContent = '';
  if (!/^\S+@\S+\.\S+$/.test(details.email)) message.textContent = 'Enter a valid email address.';
  else if (mode !== 'forgot' && details.password.length < 8) message.textContent = 'The password needs at least 8 characters.';
  if (message.textContent) return;

  submit.disabled = true;
  try {
    if (mode === 'forgot') {
      await forgotPassword({ email: details.email });
      toast('If that account exists, a reset link is on its way.', 'info');
      message.className = 'success';
      message.textContent = 'No email service is connected in this demo, so the link is printed in the server terminal.';
      return;
    }
    const session = await (mode === 'create' ? signup(details) : login(details));
    saveSession(session);
    flash(mode === 'create' ? 'Account created. Welcome to Tiketii.' : 'Signed in.');
    location.href = HOME[session.user.role];
  } catch (error) {
    message.className = 'error';
    message.textContent = error.message;
    toast(error.message, 'error');
  } finally {
    submit.disabled = false;
  }
});

const fromHash = () => setMode(MODES[location.hash.slice(1)] ? location.hash.slice(1) : 'signin');
window.addEventListener('hashchange', fromHash);
renderShell();
showEye();
fromHash();
