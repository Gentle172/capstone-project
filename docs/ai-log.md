# AI log

For each important prompt: what I asked, what came back, and what was wrong.

## Build 1

### Prompt 1: check the starter against the brief (docs/build-1.md)

What I asked: I asked the AI to run the demo and benchmark on the course starter, then check the code against the rules in the Build 1 prompt.

What came back: Both scripts ran. It found a few gaps between the starter and the brief and fixed them.

What was wrong: The brief asks for `newReference()` but the code had `referenceCode()`. A `null` date was being saved as 1 January 1970 and a `null` venue as the text "null". Events, bookings and waitlist entries were also accepted with no user id.

## Build 2

### Prompt 1: search, sorting and first tests (docs/build-2.md)

What I asked: Build 2 from the prompt in its brief, including the three S04 acceptance criteria.

What came back: The merge sort, filtering and sorting, publish and unpublish, the S04 criteria and `test/domain.test.js`.

What was wrong: The Build 1 date check let 30 February through, because JavaScript quietly rolls it over to March. The calendar day is now checked on its own.

## Build 3

### Prompt 1: architecture, state machine and server (docs/build-3.md)

What I asked: Build 3 from the prompt in its brief.

What came back: The three diagrams, the booking state machine, the router, the server and `test/server.test.js`.

What was wrong: The tests found nothing. One thing worth knowing: to test the path check, `..` has to be sent without being tidied up first, so that test uses `node:http` instead of `fetch`.

## Build 4

### Prompt 1: REST API in memory (docs/build-4.md)

What I asked: Build 4 from the prompt in its brief.

What came back: The memory repository, event and booking services, mock gateway, routes, `docs/api-examples.md` and `test/api.test.js`.

What was wrong: One problem was left in on purpose, as the brief asks. Booking reads the seat count and saves later, so two people can both take the last seat. That gets fixed in Build 5.

## Build 5

### Prompt 1: move to SQLite and reproduce the problem (docs/build-5.md)

What I asked: The first Build 5 prompt: SQLite schema and repository, seed script and the race demo, with no fix yet.

What came back: All of them. The demo showed 50 out of 50 requests getting the last seat, which meant 59 seats booked for a capacity of 10.

What was wrong: The `CHECK (sold <= capacity)` rule did not catch it. Every request saved the same `sold = 10`, so the column looked right while the bookings were wrong (a lost update). That is why the demo counts the bookings themselves.

### Prompt 2: fix it

What I asked: The second prompt: one atomic UPDATE, and a test that fails without it.

What came back: `reserveSeats` and `releaseSeats`, plus `test/oversell.test.js`. After the fix there was 1 success and 49 `SOLD_OUT`. With the old booking code put back on a copy, both race tests failed.

Why a lock variable or a second check does not work: a second check reads the same old number, because every request can read before any of them writes. A lock variable only lives in one process, so another server writing to the same database never sees it.

## Build 6

### Prompt 1: website on mock data (docs/build-6.md)

What I asked: Build 6 from the prompt in its brief, using luma.com as my reference for the mobile layout and the look.

What came back: The browse and event pages, checkout with a countdown, `ui.js`, `api.js` and mock data, all in plain HTML, CSS and JavaScript.

What was wrong: On desktop the quantity box sat on top of the Book button. The row layout was fixed. Checkout is its own `checkout.js` so the tickets page can reuse it later.

## Review of pull requests 1 to 6

### Prompt: review everything merged so far

What I asked: A review of pull requests 1 to 6, with the findings written down and fixed.

What came back: Each problem below was reproduced first, then fixed in Build 7.

What was wrong:

- Two pay requests at the same moment charged the card twice, which breaks S07 ("charged only once"). Payment now claims the booking before charging.

- Two cancels at the same moment released 4 seats for a 2-seat booking. Now only the request that actually changes the status releases seats.

- Anything after a second `?` in a web address was dropped, so some searches were cut short.

- `HEAD /health` answered 404.

- Build 6 was merged after looking at screenshots, without clicking through a booking. That was left for the Build 9 check.

## Build 7

### Prompt 1: login, roles and a connected app (docs/build-7.md)

What I asked: Build 7 from the prompt in its brief.

What came back: Password hashing, signed tokens, signup and login, role and ownership checks, edit routes for events and tiers, and the website running on the real API with login, tickets and organizer pages.

What was wrong: The brief contradicts itself. S13 says opening another attendee's booking gives `FORBIDDEN`, but the prompt says `NOT_FOUND`. I went with the acceptance criterion, `FORBIDDEN`. `NOT_FOUND` would hide that the booking exists, so it is worth asking the instructor about.

## Build 8

### Prompt 1: refunds, waitlist, expiry and tests (docs/build-8.md)

What I asked: Build 8 from the prompt in its brief, and then a review of it.

What came back: A clock, the refund policy, seat and waitlist services, the maintenance job, new screens, `test/refunds-waitlist.test.js` (run against both memory and SQLite) and `docs/debugging-writeup.md`.

What was wrong:

- Releasing a seat and offering it in two separate steps would let a new buyer grab it in between, so both now happen in one transaction.

- A payment that finished just after the booking was cancelled would have kept the money. It is now refunded straight away.

- The instructor's debugging exercise was not provided, so the write-up uses a real bug from this project.

Rules I was not sure about: the waitlist is strictly first come, first served, so if the first person wants 2 seats and only 1 is free, that seat goes back on public sale. Offers last 30 minutes and holds last 10. The brief gives no numbers.

## Build 9

### Prompt 1: QR check-in, CI and security (docs/build-9.md)

What I asked: Build 9 from the prompt in its brief, and then a review of it.

What came back: Signed ticket codes, the check-in service and page, staff assignment, security headers, rate limiting, the GitHub Actions workflow, the security checklist and `test/checkin.test.js`.

What was different from the brief: The prompt expects a ready-made `public/js/qr.js`, but none came with the starter. The AI wrote a small encoder instead (one QR size, up to 106 bytes) and checked it by decoding its output with the macOS barcode reader.

How it was checked: `npm test`, plus a scripted click-through in a headless browser: publish, book, declined card, pay, QR shown, first scan admitted, then a second scan and an edited code both refused. This also covers the booking click-through Build 6 was missing. It was not a visual check of every screen.

## Extra: Paystack test mode

### Prompt: let checkout use my Paystack test keys

What I asked: Paystack test payments, with the key kept in `.env`. The course only asks for mock payment, so that stays the default.

What came back: A second payment gateway, a checkout button and `test/paystack.test.js`.

What had to be guarded: The browser saying a payment worked is not enough. The server asks Paystack, checks the status, amount and currency, and makes sure the payment reference belongs to that booking.

What was wrong: All the tests passed, but the first real test charge was refused. My Paystack account adds its fee on top for the buyer (₦5,000 became ₦5,177.67) and the code expected the charge to equal the price. The fake Paystack in the tests had no fees, so it made the same wrong assumption. The server now checks the price that was asked for, and that at least that much was taken.

Checked against the real test service: starting a payment, a test charge through Paystack's API, verification and a refund. Not checked: paying on Paystack's own page and being sent back, because that page blocks automated browsers.

Still true: a refund returns the ticket price, not Paystack's fee. There is no webhook yet (see the security checklist).

## Extra: a better interface

### Prompt: make the whole app nicer to use

What I asked: toast messages, icons, new fonts, event banners, a different look for each role, dark mode, a custom calendar and dropdowns, tables with filters and pages, a forgotten password flow, a footer and a custom cursor. Later I asked for the name Tiketii, a table as the default on My tickets, loading placeholders, stock photos, and one simple search bar.

What came back: All of the above, still in plain HTML, CSS and JavaScript with no packages. The fonts and photos are stored in the project because the security policy blocks other sites.

What was wrong: The category icon was drawn on top of its own label. "Street Food Festival" was filed under Music because of the word festival. The calendar was cut off inside pop-up windows. The first filter area was two rows of boxes and looked complicated, so I asked for one bar. The tests did not catch any of the visual problems.

### Prompt: why does my Vercel deploy not work

What I asked: help deploying to Vercel. The build log said it had completed.

What was wrong: A finished build only means the files were uploaded. The app tries to create its database inside its own folder, which Vercel does not allow. It now uses temporary storage there and fills it with sample events, so it is only a demo: data does not last.

How it was checked: `npm test`, a scripted click-through in a headless browser, and screenshots at phone and desktop widths in light and dark. Not checked on a real phone.

## My "the AI got this wrong" story

The first version of payment passed all its tests and was merged, but it charged the card twice when two pay requests arrived together. Both requests saw the booking as unpaid before either one saved. The tests missed it because none of them sent two requests at once. The fix is to claim the booking in one conditional update before charging, and there is now a test that sends both requests together.
