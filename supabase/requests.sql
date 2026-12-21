alter table public.ride_requests enable row level security;

-- Passengers and drivers can read and insert; updates are limited to the status column
grant select, insert on public.ride_requests to authenticated;
grant update (status) on public.ride_requests to authenticated;

-- Helper: "am I a passenger on this ride?" (avoids policy recursion)
create or replace function public.is_ride_passenger(p_ride_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1 from public.ride_requests
    where ride_id = p_ride_id
      and passenger_id = (select auth.uid())
  );
$$;

-- Rides: open rides, your own rides, and rides you have requested
drop policy if exists "View open rides and own rides" on public.rides;
create policy "View open, own and requested rides"
on public.rides for select
to authenticated
using (
  status = 'open'
  or driver_id = (select auth.uid())
  or public.is_ride_passenger(id)
);

-- Requests: you see your own requests, and drivers see requests on their rides
create policy "View own requests and requests on own rides"
on public.ride_requests for select
to authenticated
using (
  passenger_id = (select auth.uid())
  or exists (
    select 1 from public.rides r
    where r.id = ride_id and r.driver_id = (select auth.uid())
  )
);

-- Passengers can request a seat on an open ride that is not their own
create policy "Passengers can request a seat"
on public.ride_requests for insert
to authenticated
with check (
  passenger_id = (select auth.uid())
  and status = 'pending'
  and exists (
    select 1 from public.rides r
    where r.id = ride_id
      and r.status = 'open'
      and r.seats_available > 0
      and r.driver_id <> (select auth.uid())
  )
);

-- Drivers can accept or decline pending requests on their own rides (final decision)
create policy "Drivers can respond to requests"
on public.ride_requests for update
to authenticated
using (
  status = 'pending'
  and exists (
    select 1 from public.rides r
    where r.id = ride_id and r.driver_id = (select auth.uid())
  )
)
with check (
  status in ('accepted', 'declined')
  and exists (
    select 1 from public.rides r
    where r.id = ride_id and r.driver_id = (select auth.uid())
  )
);

-- Passengers can cancel their own pending requests
create policy "Passengers can cancel pending requests"
on public.ride_requests for update
to authenticated
using (passenger_id = (select auth.uid()) and status = 'pending')
with check (passenger_id = (select auth.uid()) and status = 'cancelled');

-- When a request is accepted, take one seat off the ride (and mark it full at zero)
create or replace function public.handle_request_accepted()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
declare
  remaining int;
begin
  if new.status = 'accepted' and old.status is distinct from 'accepted' then
    update public.rides
    set seats_available = seats_available - 1
    where id = new.ride_id and seats_available > 0
    returning seats_available into remaining;

    if remaining is null then
      raise exception 'No seats left on this ride';
    end if;

    if remaining = 0 then
      update public.rides set status = 'full' where id = new.ride_id;
    end if;
  end if;
  return new;
end;
$$;

create trigger on_request_accepted
after update on public.ride_requests
for each row execute function public.handle_request_accepted();

-- Contact details: drivers see passengers who requested their rides,
-- and passengers see a driver only after being accepted
create policy "View profiles linked by a ride request"
on public.profiles for select
to authenticated
using (
  exists (
    select 1
    from public.ride_requests rr
    join public.rides r on r.id = rr.ride_id
    where (rr.passenger_id = profiles.id and r.driver_id = (select auth.uid()))
       or (r.driver_id = profiles.id and rr.passenger_id = (select auth.uid()) and rr.status = 'accepted')
  )
);