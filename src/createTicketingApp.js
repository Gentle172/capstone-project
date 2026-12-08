// Puts the layers together. The server and the tests both start here.
import { createApp } from './http/app.js';
import { registerRoutes } from './routes/index.js';
import { createEventService } from './services/eventService.js';
import { createBookingService } from './services/bookingService.js';
import { createMockPaymentGateway } from './lib/mockPaymentGateway.js';

export function createTicketingApp({ repo, gateway = createMockPaymentGateway() }) {
  const services = {
    events: createEventService(repo),
    bookings: createBookingService(repo, gateway),
  };
  return createApp({ register: (router) => registerRoutes(router, services) });
}
