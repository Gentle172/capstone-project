// Sample events across the categories, for a first run or a demo.
import { createEventService } from '../services/eventService.js';

const SAMPLES = [
  ['Lagos Tech Meetup', 'Lagos', 'Yaba Hub', 14, [['General', 500000, 100], ['VIP', 1500000, 10]]],
  ['Abuja Jazz Night', 'Abuja', 'Transcorp Gardens', 21, [['General', 1000000, 60]]],
  ['Founders Breakfast', 'Lagos', 'Victoria Island', 5, [['Seat', 750000, 2]]],
  ['Design Systems Workshop', 'Ibadan', 'Cocoa House', 40, [['Early bird', 250000, 25]]],
  ['Afrobeats on the Beach', 'Lagos', 'Landmark Beach', 30, [['General', 800000, 300], ['Table', 4000000, 12]]],
  ['AI and Data Summit', 'Abuja', 'International Conference Centre', 52, [['General', 1200000, 150]]],
  ['Calabar Food Festival', 'Calabar', 'Marina Resort', 26, [['Day pass', 300000, 200]]],
  ['Enugu City Marathon', 'Enugu', 'Okpara Square', 34, [['Runner', 200000, 500]]],
  ['Ibadan Film and Photo Exhibition', 'Ibadan', 'Alliance Hall', 18, [['General', 150000, 80]]],
  ['Neighbourhood Clean-up Day', 'Port Harcourt', 'Garrison', 9, [['Volunteer', 0, 100]]],
  ['Startup Career Fair', 'Lagos', 'Eko Convention Centre', 45, [['General', 0, 400]]],
  ['Sunday Chess Open', 'Abuja', 'Wuse Library', 12, [['Player', 100000, 32]]],
  ['Port Harcourt Hackathon', 'Port Harcourt', 'Innovation Hub', 23, [['Builder', 0, 120]]],
  ['Highlife Live Band Night', 'Enugu', 'Nike Lake Resort', 16, [['General', 600000, 90]]],
  ['Women in Business Conference', 'Abuja', 'Musa Yar\'Adua Centre', 38, [['General', 900000, 250]]],
  ['Lagos Fashion Showcase', 'Lagos', 'Federal Palace', 27, [['Front row', 2500000, 40], ['General', 700000, 200]]],
  ['Coffee Tasting Morning', 'Lagos', 'Ikoyi Roastery', 8, [['Seat', 450000, 18]]],
  ['Abuja Street Food and Wine Night', 'Abuja', 'Jabi Lake', 19, [['Entry', 350000, 150]]],
  ['Beach Yoga and Fitness Morning', 'Lagos', 'Elegushi Beach', 6, [['Mat', 250000, 40]]],
  ['Book Swap and Reading Circle', 'Ibadan', 'Booksellers Yard', 11, [['Reader', 0, 60]]],
  ['Tree Planting Saturday', 'Calabar', 'Botanical Garden', 31, [['Volunteer', 0, 80]]],
];

// Adds only the samples that are not there yet and returns how many.
export async function addSampleEvents(repo) {
  const events = createEventService(repo);
  const existing = new Set((await repo.listEvents()).map((event) => event.title));
  const missing = SAMPLES.filter(([title]) => !existing.has(title));
  for (const [title, city, venue, daysAhead, tiers] of missing) {
    const startsAt = new Date(Date.now() + daysAhead * 86_400_000).toISOString();
    const event = await events.create('seed-organizer', { title, city, venue, startsAt });
    for (const [name, priceCents, capacity] of tiers) {
      await events.addTier('seed-organizer', event.id, { name, priceCents, capacity });
    }
    await events.publish('seed-organizer', event.id);
  }
  return missing.length;
}
