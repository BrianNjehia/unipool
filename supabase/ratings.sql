alter table public.ratings enable row level security;

grant select, insert on public.ratings to authenticated;

-- Helper: can the current user rate this person for this ride?
-- Only on a completed ride, between the driver and an accepted passenger.
create or replace function public.can_rate(p_ride_id uuid, p_ratee_id uuid)
returns boolean
language sql
stable
security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.rides r
    where r.id = p_ride_id
      and r.status = 'completed'
      and (
        (
          r.driver_id = (select auth.uid())
          and exists (
            select 1 from public.ride_requests rr
            where rr.ride_id = r.id
              and rr.passenger_id = p_ratee_id
              and rr.status = 'accepted'
          )
        )
        or
        (
          r.driver_id = p_ratee_id
          and exists (
            select 1 from public.ride_requests rr
            where rr.ride_id = r.id
              and rr.passenger_id = (select auth.uid())
              and rr.status = 'accepted'
          )
        )
      )
  );
$$;

-- You can see ratings you gave or received
create policy "View ratings you gave or received"
on public.ratings for select
to authenticated
using (
  rater_id = (select auth.uid())
  or ratee_id = (select auth.uid())
);

-- You can rate someone only for a completed ride you shared, and only as yourself
create policy "Rate people from a completed ride"
on public.ratings for insert
to authenticated
with check (
  rater_id = (select auth.uid())
  and ratee_id <> (select auth.uid())
  and public.can_rate(ride_id, ratee_id)
);