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
import { withPaystack } from './lib/paystackGateway.js';
import { systemClock } from './lib/clock.js';
import { runMaintenance } from './jobs/maintenance.js';
import { createCheckinService } from './services/checkinService.js';
import { createRateLimiter } from './lib/rateLimit.js';

export function createTicketingApp({
  repo,
  authSecret,
  ticketSecret,
  gateway = createMockPaymentGateway(),
  paystack = null,
  clock = systemClock,
  limits = {},
  appUrl = '',
  // There is no email service, so the link is printed where the server runs.
  sendMail = ({ to, link }) => console.log(`Password reset for ${to}: ${link}`),
}) {
  const { login = 10, checkin = 60, reset = 5 } = limits;
  if (!authSecret || !ticketSecret) {
    throw new Error('AUTH_SECRET and TICKET_SECRET are required. Copy .env.example to .env and fill it in.');
  }
  if (authSecret === ticketSecret) throw new Error('AUTH_SECRET and TICKET_SECRET must be different');
  const seats = createSeatService(repo, clock);
  const bookings = createBookingService(repo, withPaystack(gateway, paystack), clock, seats);
  const services = {
    paystack,
    // The token goes after #, which browsers never send back to a server.
    sendResetLink: ({ email, token }) => sendMail({ to: email, link: `${appUrl}/reset.html#${token}` }),
    auth: createAuthService(repo, authSecret),
    events: createEventService(repo, seats),
    bookings,
    waitlist: createWaitlistService(repo, bookings, seats, clock),
    checkin: createCheckinService(repo, ticketSecret, clock),
  };
  const guards = {
    ...createGuards(services.auth),
    limitLogin: createRateLimiter({ max: login }),
    limitCheckin: createRateLimiter({ max: checkin }),
    limitReset: createRateLimiter({ max: reset }),
  };
  const server = createApp({ register: (router) => registerRoutes(router, services, guards) });
  server.runMaintenance = () => runMaintenance(services);
  return server;
}
