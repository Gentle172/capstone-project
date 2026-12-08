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
