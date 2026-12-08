import { resetPassword } from '../api.js';
import { clearSession } from '../session.js';
import { renderShell } from '../shell.js';
import { flash } from '../ui.js';

const form = document.querySelector('#form');
const message = document.querySelector('#message');
const token = location.hash.slice(1);

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const password = document.querySelector('#password').value;
  message.textContent = '';
  if (password !== document.querySelector('#again').value) {
    message.textContent = 'The two passwords are not the same.';
    return;
  }
  try {
    await resetPassword({ token, password });
    clearSession();
    flash('Password changed. Sign in with the new one.');
    location.href = '/login.html';
  } catch (error) {
    message.textContent = error.message;
  }
});

renderShell();
if (!token) message.textContent = 'Open this page from the link in your reset message.';
