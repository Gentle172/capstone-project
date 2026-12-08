// The only file that talks to the server. Pages never call fetch themselves.
import { getSession, clearSession } from './session.js';
import { startProgress, endProgress } from './progress.js';

async function request(method, path, body) {
  startProgress();
  try {
    return await send(method, path, body);
  } finally {
    endProgress();
  }
}

async function send(method, path, body) {
  const session = getSession();
  let res;
  try {
    res = await fetch(path, {
      method,
      headers: {
        ...(body && { 'content-type': 'application/json' }),
        ...(session && { authorization: `Bearer ${session.token}` }),
      },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (data.error?.code === 'UNAUTHENTICATED') clearSession();
    throw Object.assign(new Error(data.error?.message ?? 'Request failed'), { code: data.error?.code });
  }
  return data;
}

const get = (path) => request('GET', path);
const post = (path, body = {}) => request('POST', path, body);
const id = encodeURIComponent;

export const signup = (details) => post('/api/auth/signup', details);
export const login = (details) => post('/api/auth/login', details);
export const forgotPassword = (details) => post('/api/auth/forgot', details);
export const resetPassword = (details) => post('/api/auth/reset', details);

export function listEvents(criteria = {}) {
  const query = new URLSearchParams(
    Object.entries(criteria).filter(([, value]) => value !== undefined && value !== ''),
  );
  return get(`/api/events?${query}`);
}
export const getEvent = (eventId) => get(`/api/events/${id(eventId)}`);

export const createBooking = (details) => post('/api/bookings', details);
export const listBookings = () => get('/api/bookings');
export const pay = (reference, details) => post(`/api/bookings/${id(reference)}/pay`, details);
export const getConfig = () => get('/api/config');
export const startPaystack = (reference) => post(`/api/bookings/${id(reference)}/paystack`);
export const cancelBooking =(reference) => post(`/api/bookings/${id(reference)}/cancel`);

export const refundQuote = (reference) => get(`/api/bookings/${id(reference)}/refund-quote`);

export const listWaitlist = () => get('/api/waitlist');
export const joinWaitlist = (details) => post('/api/waitlist', details);
export const acceptOffer = (entryId) => post(`/api/waitlist/${id(entryId)}/accept`);

export const assignStaff = (eventId, email) => post(`/api/events/${id(eventId)}/staff`, { email });
export const listStaffEvents = () => get('/api/staff/events');
export const checkIn = (details) => post('/api/checkin', details);

export const listOwnEvents = () => get('/api/organizer/events');
export const createEvent = (details) => post('/api/events', details);
export const addTier = (eventId, details) => post(`/api/events/${id(eventId)}/tiers`, details);
export const updateEvent = (eventId, changes) => request('PATCH', `/api/events/${id(eventId)}`, changes);
export const setPublished = (eventId, published) =>
  post(`/api/events/${id(eventId)}/${published ? 'publish' : 'unpublish'}`);
export const listEventBookings = (eventId) => get(`/api/events/${id(eventId)}/bookings`);
