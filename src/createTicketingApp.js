// Puts the layers together. The server and the tests both start here.
import { createApp } from './http/app.js';
import { createGuards } from './http/guards.js';
import { registerRoutes } from './routes/index.js';
import { createAuthService } from './services/authService.js';
import { createEventService } from './services/eventService.js';
import { createBookingService } from './services/bookingService.js';
import { createSeatService } from './services/seatService.js';
import { createWaitlistService } from './services/waitlistService.js';
import { createMockPaymentGateway } from './lib/mockPaymentGateway.js';
import { systemClock } from './lib/clock.js';
import { runMaintenance } from './jobs/maintenance.js';

export function createTicketingApp({
  repo,
  authSecret,
  gateway = createMockPaymentGateway(),
  clock = systemClock,
}) {
  if (!authSecret) throw new Error('AUTH_SECRET is not set. Copy .env.example to .env and fill it in.');
  const seats = createSeatService(repo, clock);
  const bookings = createBookingService(repo, gateway, clock, seats);
  const services = {
    auth: createAuthService(repo, authSecret),
    events: createEventService(repo, seats),
    bookings,
    waitlist: createWaitlistService(repo, bookings, seats, clock),
  };
  const guards = createGuards(services.auth);
  const server = createApp({ register: (router) => registerRoutes(router, services, guards) });
  server.runMaintenance = () => runMaintenance(services);
  return server;
}
