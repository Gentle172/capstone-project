# Security checklist

| We protect | How |
|---|---|
| Passwords | scrypt with a random salt; never stored, logged or returned |
| Logins | Signed HS256 tokens that expire; any other algorithm is refused |
| Roles and ownership | Checked on the server from the database, not from the page |
| Tickets | Signed with a separate secret; only reference and issue time inside |
| Double entry | One conditional UPDATE, so two scans admit one person |
| Overselling | One conditional UPDATE takes the seats |
| Money | Whole cents; claim before charge, compare-and-set before refund |
| The database | `?` placeholders only, plus CHECK, UNIQUE and FOREIGN KEY |
| The browser | `textContent` only; Content-Security-Policy with no inline scripts |
| Guessing | Login, reset and check-in attempts limited per IP address |
| Password reset | Signed link, 15 minutes, works once; the reply is the same whether or not the account exists |
| Secrets | In `.env`, which Git ignores; no default values in the code |
| Errors | One shape; stack traces stay on the server |

## Known limits

- Rate limits are kept in memory, so they reset on restart and are per server.
- The login token is kept in `localStorage`, so a script injection could read it. The CSP is the defence.
- Signup lets anyone choose a role. Staff can do nothing until an organizer assigns them.
- Paystack test mode has no webhook. If a buyer pays there after the 10 minute hold ends, or never returns to the site, the booking is not marked paid and nothing is refunded. A real launch needs a signed webhook.
- Use HTTPS in any real deployment.
- There is no email service, so reset links are written to the server log. Anyone who can read the log could use one.
- Changing a password does not sign out sessions that are already open.
- On Vercel the data is temporary, and rate limits see the proxy's address, so all visitors share them.
