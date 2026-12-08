import { signup, login } from '../api.js';
import { saveSession, renderNav } from '../session.js';

const form = document.querySelector('#form');
const message = document.querySelector('#message');
const submit = document.querySelector('#submit');
const toggle = document.querySelector('#switch');
let creating = false;

const HOME = { attendee: '/', organizer: '/organizer.html', staff: '/checkin.html' };

toggle.addEventListener('click', () => {
  creating = !creating;
  document.querySelector('#role-field').hidden = !creating;
  document.querySelector('#heading').textContent = creating ? 'Create an account' : 'Sign in';
  submit.textContent = creating ? 'Create account' : 'Sign in';
  toggle.textContent = creating ? 'I already have an account' : 'Create an account';
  message.textContent = '';
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const details = Object.fromEntries(new FormData(form));
  submit.disabled = true;
  message.textContent = '';
  try {
    const session = await (creating ? signup(details) : login(details));
    saveSession(session);
    location.href = HOME[session.user.role];
  } catch (error) {
    message.textContent = error.message;
    submit.disabled = false;
  }
});

renderNav();
