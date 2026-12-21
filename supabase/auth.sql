-- 1. Reject any sign-up that is not a Strathmore email
create or replace function public.enforce_strathmore_email()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  if lower(new.email) not like '%@strathmore.edu' then
    raise exception 'Only @strathmore.edu emails are allowed';
  end if;
  return new;
end;
$$;

create trigger enforce_strathmore_email_trigger
before insert on auth.users
for each row execute function public.enforce_strathmore_email();

-- 2. Create a profile row for every new user
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email
  );
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- 3. Row level security: users can only see and edit their own profile
create policy "Users can view their own profile"
on public.profiles for select
to authenticated
using ((select auth.uid()) = id);

create policy "Users can update their own profile"
on public.profiles for update
to authenticated
using ((select auth.uid()) = id)
with check ((select auth.uid()) = id);



-- 4. Let logged-in users use the profiles table (RLS still limits them to their own row)
grant usage on schema public to authenticated;
grant select, update on public.profiles to authenticated;