// Tidies up what time has run out on. Safe to run as often as you like.
export async function runMaintenance({ bookings, waitlist }) {
  const holds = await bookings.expireHolds();
  const offers = await waitlist.expireOffers();
  return { holds, offers };
}
