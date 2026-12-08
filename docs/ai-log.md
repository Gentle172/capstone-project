# AI log

For each important prompt: what I asked, what came back, and what was wrong.

## Build 1

### Prompt 1: review the starter against the Build 1 brief (docs/build-1.md)
- **What I asked:** Claude Code to run the demo and benchmark on the course starter and check the code against the rules in the Build 1 prompt.
- **What came back:** Both scripts ran. It found gaps between the starter and the brief, then fixed them.
- **What was wrong (or "nothing"):** The brief asks for `newReference()` but the code had `referenceCode()`. A `null` date was saved as 1 January 1970, a `null` venue was saved as the text "null", and events, bookings and waitlist entries were accepted with no user id.

## Build 2

### Prompt 1: search, sorting and first tests (docs/build-2.md)
- **What I asked:** Claude Code to complete Build 2 from the prompt in its brief, including writing the three S04 acceptance criteria.
- **What came back:** Claude wrote the merge sort, filtering and sorting, publish and unpublish, the S04 criteria and `test/domain.test.js`.
- **What was wrong (or "nothing"):** The Build 1 date check accepted 30 February, because JavaScript rolls it over to March, so the calendar day is now checked separately.

## Build 3

### Prompt 1: architecture, state machine and server (docs/build-3.md)
- **What I asked:** Claude Code to complete Build 3 from the prompt in its brief.
- **What came back:** Claude wrote the three diagrams, the booking state machine, the router, the server and `test/server.test.js`.
- **What was wrong (or "nothing"):** Nothing found by the tests. One choice to know: the path check needs a test that sends `..` without the browser tidying it, so the test uses `node:http` rather than `fetch`.

## Build 4

### Prompt 1: REST API in memory (docs/build-4.md)
- **What I asked:** Claude Code to complete Build 4 from the prompt in its brief.
- **What came back:** Claude wrote the memory repository, event and booking services, mock gateway, routes, `docs/api-examples.md` and `test/api.test.js`.
- **What was wrong (or "nothing"):** Left on purpose, as the brief asks: booking reads the seat count and saves later, so two people can both take the last seat. Fixed in Build 5.

## Build 5

### Prompt 1: move to SQLite and reproduce the problem (docs/build-5.md)
- **What I asked:** Claude Code to follow the first Build 5 prompt: SQLite schema and repository, seed script and the race demo, with no fix yet.
- **What came back:** Claude wrote them. The demo showed 50 of 50 requests succeeding for the last seat, 59 seats booked for a capacity of 10.
- **What was wrong (or "nothing"):** The `CHECK (sold <= capacity)` rule did not catch it. Every request saved the same `sold = 10`, so the column looked correct while the bookings were wrong (a lost update). The demo therefore counts the bookings themselves.

### Prompt 2: fix it
- **What I asked:** Claude Code to follow the second prompt: one atomic UPDATE and a test that fails without it.
- **What came back:** `reserveSeats` and `releaseSeats`, and `test/oversell.test.js`. After the fix: 1 success, 49 `SOLD_OUT`. With the old booking code put back on a copy, both race tests failed.
- **Why a lock variable or a second check does not work:** a second check reads the same stale number, because every request can read before any of them writes. A lock variable lives in one process, so a second server writing to the same database never sees it.

## Build 6

### Prompt 1: website on mock data (docs/build-6.md)
- **What I asked:** Claude Code to complete Build 6 from the prompt in its brief, using luma.com as the reference for mobile layout and visual style.
- **What came back:** Claude wrote the browse and event pages, checkout with countdown, `ui.js`, `api.js` and mock data, in plain HTML, CSS and JavaScript.
- **What was wrong (or "nothing"):** In screenshots, the quantity box stacked above the Book button on desktop. Fixed the row layout. The checkout is a separate `checkout.js`, because later builds reuse it on the tickets page.

## Review of merged pull requests 1 to 6

### Prompt: review everything merged so far
- **What I asked:** Claude Code to review pull requests 1 to 6, record the findings and fix them.
- **What came back:** Claude probed the merged code. Each finding below was reproduced before it was fixed, in Build 7.
- **What was wrong:**
  - Two pay requests at the same moment charged the card **twice**, breaking S07 ("charged only once"). Payment now claims the booking before charging.
  - Two cancels at the same moment released **4 seats for a 2-seat booking**. Only the request that changes the status releases seats now.
  - Everything after a second `?` in a web address was dropped, so some searches were cut short.
  - `HEAD /health` answered 404.
  - Build 6 had been merged after screenshots only, without clicking through a booking. The click-through is part of the Build 9 check.

## Build 7

### Prompt 1: login, roles and a connected app (docs/build-7.md)
- **What I asked:** Claude Code to complete Build 7 from the prompt in its brief.
- **What came back:** Password hashing, signed tokens, signup and login, role and ownership checks, edit routes for events and tiers, and the website on the real API with login, tickets and organizer pages.
- **What was wrong (or "nothing"):** The brief contradicts itself. S13 says another attendee's booking gives `FORBIDDEN`; the prompt says `NOT_FOUND`. The acceptance criterion (`FORBIDDEN`) was followed. `NOT_FOUND` would hide that the booking exists, so this is worth asking the instructor.

## Build 8

### Prompt 1: refunds, waitlist, expiry and tests (docs/build-8.md)
- **What I asked:** Claude Code to complete Build 8 from the prompt in its brief, then review it.
- **What came back:** Clock, refund policy, seat and waitlist services, the maintenance job, new screens, `test/refunds-waitlist.test.js` (run against both memory and SQLite) and `docs/debugging-writeup.md`.
- **What was wrong (or "nothing"):**
  - Releasing a seat and then offering it in two steps would let a new buyer take it in between, so both happen in one transaction.
  - A payment finishing just after the booking was cancelled would have kept the money; it is now refunded at once.
  - The instructor's debugging exercise was not provided, so the write-up uses a real bug from this project.
- **Rules I was unsure about:** the waitlist is strictly first in line, so if the first person wants 2 seats and 1 is free, that seat goes on public sale. Offers last 30 minutes and holds 10; the brief gives no numbers.

## Build 9

### Prompt 1: QR check-in, CI and security (docs/build-9.md)
- **What I asked:** Claude Code to complete Build 9 from the prompt in its brief, then review it.
- **What came back:** Signed ticket codes, the check-in service and page, staff assignment, security headers, rate limiting, the GitHub Actions workflow, the security checklist and `test/checkin.test.js`.
- **What was different from the brief:** The prompt expects a vendored `public/js/qr.js`, but none came with the starter. Claude wrote a small encoder of its own (one QR size, up to 106 bytes) and checked it by decoding its output with the macOS barcode reader.
- **How it was checked:** `npm test`, plus a scripted click-through in a headless browser: publish, book, declined card, pay, QR drawn, first scan admitted, second scan and an edited code refused. This also covers the booking click-through that Build 6 was missing. It was not a visual check of every screen.

## Extra: Paystack test mode

### Prompt: let checkout use Paystack test keys
- **What I asked:** Claude Code to add Paystack test payments, with the key kept in `.env`. The course only asks for mock payment, which stays the default.
- **What came back:** A second payment gateway, a checkout button and `test/paystack.test.js`.
- **What had to be guarded:** The browser's word that a payment succeeded is not trusted. The server asks Paystack, checks status, amount and currency, and requires the payment reference to belong to that booking.
- **What was wrong:** All tests passed, but the first real test charge was refused. This Paystack account adds its fee on top for the buyer (₦5,000 became ₦5,177.67) and Claude's code required the charged amount to equal the price. The fake Paystack in the tests had no fees, so it repeated the same wrong assumption. The server now checks the requested price, and that at least that much was taken.
- **Checked against the real test service:** starting a payment, a test charge made through Paystack's API, verification, and a refund. Not checked: paying on Paystack's own page and being sent back, which blocks automated browsers.
- **Still true:** a refund returns the ticket price, not Paystack's fee. There is no webhook (see the security checklist).

## The "AI got this wrong" story

The first version of payment, written by Claude and merged with passing tests, charged the card **twice** when two pay requests arrived together. It read the booking as unpaid in both requests before either one saved. The tests passed because none of them sent two requests at once. The fix is to claim the booking in one conditional update before charging, and a test now sends both requests together.
