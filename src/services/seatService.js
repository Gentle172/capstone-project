// Every freed seat goes through here, so the waitlist is never skipped.
export const OFFER_MINUTES = 30;

export function createSeatService(repo, clock) {
  const offerUntil = () => new Date(clock.now().getTime() + OFFER_MINUTES * 60_000).toISOString();

  return {
    // Releases the seats and holds them for the next in line in one step.
    free(tierId, quantity) {
      return repo.releaseAndOffer(tierId, quantity, offerUntil());
    },
    // For when seats may be free without anyone having cancelled.
    offerSpare(tierId) {
      return repo.releaseAndOffer(tierId, 0, offerUntil());
    },
  };
}
