// Puts the layers together. The server and the tests both start here.
import { createApp } from './http/app.js';
import { createGuards } from './http/guards.js';
import { registerRoutes } from './routes/index.js';
import { createAuthService } from './services/authService.js';
import { createEventService } from './services/eventService.js';
import { createBookingService } from './services/bookingService.js';
import { createMockPaymentGateway } from './lib/mockPaymentGateway.js';

export function createTicketingApp({ repo, authSecret, gateway = createMockPaymentGateway() }) {
  if (!authSecret) throw new Error('AUTH_SECRET is not set. Copy .env.example to .env and fill it in.');
  const services = {
    auth: createAuthService(repo, authSecret),
    events: createEventService(repo),
    bookings: createBookingService(repo, gateway),
  };
  const guards = createGuards(services.auth);
  return createApp({ register: (router) => registerRoutes(router, services, guards) });
}
