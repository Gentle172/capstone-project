# Debugging write-up: a cancel that freed twice the seats

The brief mentions a debugging exercise handed out by the instructor. It was not
provided, so this write-up uses a real bug found in this project.

**Symptom.** Two cancel requests for one 2-seat booking, sent together, lowered
`sold` by 4.

**Reproduce.** Book 2 seats, book 3 more as someone else, then call
`cancel` twice with `Promise.allSettled`. `sold` ended at 1 instead of 3.

**Hypothesis.** Both requests read the status before either wrote it.

**Cause.** `cancel` read the booking, checked "is it pending?" in JavaScript,
and saved later. Every `await` lets another request run, so both passed the
check and both released the seats.

**Fix.** Make the check and the change one step:
`UPDATE bookings SET status = ? WHERE reference = ? AND status = ?`.
Only the request that changed a row releases seats and refunds money.

**Proof.** "two cancels at once release the seats only once" in
`test/api.test.js`, and the paid version in `test/refunds-waitlist.test.js`.

**Lesson.** A check followed by a save is not safe when requests can overlap.
It is the same mistake as overselling in Build 5, in a different place.
