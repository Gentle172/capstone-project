# API examples

Start the server with `npm start`, then run these in order.

```bash
# 1. Create an event (save the id it returns as EVENT)
curl -X POST localhost:3000/api/events -H 'x-user-id: org1' \
  -d '{"title":"Lagos Tech Meetup","city":"Lagos","venue":"Yaba Hub","startsAt":"2027-03-05T17:00:00Z"}'

# 2. Add a ticket tier (save the id as TIER)
curl -X POST localhost:3000/api/events/$EVENT/tiers -H 'x-user-id: org1' \
  -d '{"name":"General","priceCents":500000,"capacity":100}'

# 3. Publish
curl -X POST localhost:3000/api/events/$EVENT/publish -H 'x-user-id: org1'

# 4. Search, filter and sort
curl 'localhost:3000/api/events?q=tech&city=lagos&maxPriceCents=600000&sort=price'
curl localhost:3000/api/events/$EVENT

# 5. Book (save the reference as REF)
curl -X POST localhost:3000/api/bookings -H 'x-user-id: ada' -d '{"tierId":"'$TIER'","quantity":2}'

# 6. Pay (use tok_decline to see a decline)
curl -X POST localhost:3000/api/bookings/$REF/pay -H 'x-user-id: ada' -d '{"paymentToken":"tok_ok"}'

# 7. Read, or cancel an unpaid booking
curl localhost:3000/api/bookings/$REF -H 'x-user-id: ada'
curl -X POST localhost:3000/api/bookings/$REF/cancel -H 'x-user-id: ada'

# 8. Unpublish
curl -X POST localhost:3000/api/events/$EVENT/unpublish -H 'x-user-id: org1'
```

Errors always look like `{"error":{"code":"SOLD_OUT","message":"..."}}`.
