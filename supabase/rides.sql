-- Coordinates come later with map matching, so allow them to be empty for now
alter table public.rides alter column origin_lat drop not null;
alter table public.rides alter column origin_lng drop not null;
alter table public.rides alter column destination_lat drop not null;
alter table public.rides alter column destination_lng drop not null;

alter table public.rides enable row level security;

grant select, insert, update on public.rides to authenticated;

-- Logged-in users can see open rides, and drivers can always see their own
create policy "View open rides and own rides"
on public.rides for select
to authenticated
using (status = 'open' or driver_id = (select auth.uid()));

-- Only users whose role is driver or both can post a ride, and only as themselves
create policy "Drivers can post rides"
on public.rides for insert
to authenticated
with check (
  driver_id = (select auth.uid())
  and seats_available <= seats_total
  and exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role in ('driver', 'both')
  )
);

-- Drivers can edit or cancel only their own rides
create policy "Drivers can update own rides"
on public.rides for update
to authenticated
using (driver_id = (select auth.uid()))
with check (driver_id = (select auth.uid()));