# Architecture

## Layers

```mermaid
flowchart TD
  B[Browser] --> R[Routes and HTTP]
  R --> S[Services]
  S --> D[Domain rules]
  S --> P[Repositories]
  P --> DB[(Database)]
```

- **Routes** may read requests and write responses; they may not decide business rules.
- **Services** may combine rules and data access; they may not know about HTTP.
- **Domain rules** may calculate and validate; they may not read files, networks or databases.
- **Repositories** may store and fetch data; they may not call services.

Nothing calls upwards.

## Data model

```mermaid
erDiagram
  USERS ||--o{ EVENTS : organizes
  USERS ||--o{ BOOKINGS : makes
  EVENTS ||--o{ TICKET_TIERS : has
  TICKET_TIERS ||--o{ BOOKINGS : sells
```

## Booking life cycle

```mermaid
stateDiagram-v2
  [*] --> pending
  pending --> paid
  pending --> cancelled
  paid --> checked_in
  paid --> refunded
  paid --> cancelled
  cancelled --> [*]
  refunded --> [*]
  checked_in --> [*]
```
