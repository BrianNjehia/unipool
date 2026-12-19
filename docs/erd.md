# UniPool database design

```mermaid
erDiagram
  PROFILES ||--o{ VEHICLES : owns
  PROFILES ||--o{ RIDES : drives
  RIDES ||--o{ RIDE_REQUESTS : receives
  PROFILES ||--o{ RIDE_REQUESTS : makes
  RIDES ||--o{ RATINGS : has
  PROFILES ||--o{ RATINGS : gives
  PROFILES ||--o{ HAIL_GROUPS : creates
  HAIL_GROUPS ||--o{ HAIL_GROUP_MEMBERS : includes
  PROFILES ||--o{ HAIL_GROUP_MEMBERS : joins
```

| Table | Purpose |
|-------|---------|
| profiles | Verified Strathmore users, with role (driver, passenger or both) and home area |
| vehicles | A driver's car and seat count |
| rides | Trips posted by drivers, with route, time, seats and cost per seat |
| ride_requests | Passenger requests to join a ride; the driver accepts or declines |
| ratings | Post-trip ratings between users |
| hail_groups | Groups of students sharing an Uber or Bolt, with an estimated fare |
| hail_group_members | Members of a hail group and each person's share of the fare |