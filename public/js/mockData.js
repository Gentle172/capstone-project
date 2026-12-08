// Fake data for Build 6. Dates are relative so the events are always upcoming.
const inDays = (days) => new Date(Date.now() + days * 86_400_000).toISOString();

export const mockEvents = [
  {
    event: { id: 'e1', title: 'Lagos Tech Meetup', city: 'Lagos', venue: 'Yaba Hub', startsAt: inDays(14) },
    tiers: [
      { id: 't1', name: 'General', priceCents: 500000, capacity: 100, sold: 41 },
      { id: 't2', name: 'VIP', priceCents: 1500000, capacity: 10, sold: 10 },
    ],
  },
  {
    event: { id: 'e2', title: 'Abuja Jazz Night', city: 'Abuja', venue: 'Transcorp Gardens', startsAt: inDays(21) },
    tiers: [{ id: 't3', name: 'General', priceCents: 1000000, capacity: 60, sold: 12 }],
  },
  {
    event: { id: 'e3', title: 'Founders Breakfast', city: 'Lagos', venue: 'Victoria Island', startsAt: inDays(5) },
    tiers: [{ id: 't4', name: 'Seat', priceCents: 750000, capacity: 2, sold: 1 }],
  },
];
