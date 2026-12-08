# API examples

Copy `.env.example` to `.env`, fill in the secrets, run `npm start`, then run these in order.

```bash
# 1. Accounts (save each "token" as ORG and ADA)
curl -X POST localhost:3000/api/auth/signup -d '{"email":"org@example.com","password":"password123","role":"organizer"}'
curl -X POST localhost:3000/api/auth/signup -d '{"email":"ada@example.com","password":"password123"}'
curl -X POST localhost:3000/api/auth/login -d '{"email":"ada@example.com","password":"password123"}'
curl localhost:3000/api/auth/me -H "authorization: Bearer $ADA"

# 2. Create an event (save the id as EVENT)
curl -X POST localhost:3000/api/events -H "authorization: Bearer $ORG" \
  -d '{"title":"Lagos Tech Meetup","city":"Lagos","venue":"Yaba Hub","startsAt":"2027-03-05T17:00:00Z"}'

# 3. Add a tier (save the id as TIER), edit, publish
curl -X POST localhost:3000/api/events/$EVENT/tiers -H "authorization: Bearer $ORG" \
  -d '{"name":"General","priceCents":500000,"capacity":100}'
curl -X PATCH localhost:3000/api/events/$EVENT -H "authorization: Bearer $ORG" -d '{"venue":"Yaba Hub, Floor 2"}'
curl -X PATCH localhost:3000/api/tiers/$TIER -H "authorization: Bearer $ORG" -d '{"capacity":120}'
curl -X POST localhost:3000/api/events/$EVENT/publish -H "authorization: Bearer $ORG"

# 4. Browse
curl 'localhost:3000/api/events?q=tech&city=lagos&maxPriceCents=600000&sort=price'
curl localhost:3000/api/events/$EVENT

# 5. Book (save the reference as REF), then pay (tok_decline shows a decline)
curl -X POST localhost:3000/api/bookings -H "authorization: Bearer $ADA" -d '{"tierId":"'$TIER'","quantity":2}'
curl -X POST localhost:3000/api/bookings/$REF/pay -H "authorization: Bearer $ADA" -d '{"paymentToken":"tok_ok"}'

# 6. Read and cancel
curl localhost:3000/api/bookings -H "authorization: Bearer $ADA"
curl localhost:3000/api/bookings/$REF -H "authorization: Bearer $ADA"
curl -X POST localhost:3000/api/bookings/$REF/cancel -H "authorization: Bearer $ADA"

# 7. Organizer views
curl localhost:3000/api/organizer/events -H "authorization: Bearer $ORG"
curl localhost:3000/api/events/$EVENT/bookings -H "authorization: Bearer $ORG"
curl -X POST localhost:3000/api/events/$EVENT/unpublish -H "authorization: Bearer $ORG"

# 8. Refund quote and waitlist (join only works on a sold-out tier)
curl localhost:3000/api/bookings/$REF/refund-quote -H "authorization: Bearer $ADA"
curl -X POST localhost:3000/api/waitlist -H "authorization: Bearer $ADA" -d '{"tierId":"'$TIER'","quantity":1}'
curl localhost:3000/api/waitlist -H "authorization: Bearer $ADA"
curl -X POST localhost:3000/api/waitlist/$ENTRY/accept -H "authorization: Bearer $ADA"

# 9. Door check-in (save the staff token as DOOR; CODE is a paid booking's "ticketCode")
curl -X POST localhost:3000/api/auth/signup -d '{"email":"door@example.com","password":"password123","role":"staff"}'
curl -X POST localhost:3000/api/events/$EVENT/staff -H "authorization: Bearer $ORG" -d '{"email":"door@example.com"}'
curl localhost:3000/api/staff/events -H "authorization: Bearer $DOOR"
curl -X POST localhost:3000/api/checkin -H "authorization: Bearer $DOOR" \
  -d '{"eventId":"'$EVENT'","code":"'$CODE'"}'

# 10. Forgot password (the link is printed by the server; RESET is the part after #)
curl -X POST localhost:3000/api/auth/forgot -d '{"email":"ada@example.com"}'
curl -X POST localhost:3000/api/auth/reset -d '{"token":"'$RESET'","password":"newpassword123"}'

# 11. Categories (an event takes an optional "category"; otherwise its title decides)
curl localhost:3000/api/config
curl 'localhost:3000/api/events?category=Music'
```

Errors always look like `{"error":{"code":"SOLD_OUT","message":"..."}}`.
