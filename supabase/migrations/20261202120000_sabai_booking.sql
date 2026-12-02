-- Sabai Retreat: wellness packages and bookings.
-- Same rule as the rest of the site: RLS on, no policies, reached only
-- through the sabai-api edge function with the service role.

create table if not exists public.sabai_packages (
  id          uuid primary key default gen_random_uuid(),
  dest        text not null,                 -- destination name as shown on sabai-retreat.html
  title       text not null,
  nights      int,
  price_thb   int not null check (price_thb > 0),   -- per person
  includes    text[] not null default '{}',
  active      boolean not null default true,
  sort        int not null default 0,
  created_at  timestamptz not null default now()
);
comment on table public.sabai_packages is
  'Sabai Retreat fixed-price packages, priced per person in THB. No RLS policy on purpose: reachable only through the sabai-api edge function.';

create table if not exists public.sabai_bookings (
  id               uuid primary key default gen_random_uuid(),
  ref              text not null unique,
  user_id          uuid references auth.users(id) on delete set null,
  email            text not null,
  name             text not null,
  phone            text,
  dest             text,
  goal             text,
  package_id       uuid references public.sabai_packages(id) on delete set null,
  package_title    text,
  guests           int not null default 1 check (guests between 1 and 20),
  check_in         date,
  check_out        date,
  notes            text,
  kind             text not null check (kind in ('package','request','private')),
  custom           jsonb,                     -- private retreat brief from /sabai-private
  status           text not null default 'requested'
                   check (status in ('requested','awaiting_payment','paid','cancelled')),
  amount_thb       int check (amount_thb is null or amount_thb > 0),
  pay_token        text not null unique,
  omise_charge_id  text,
  payment_method   text,
  paid_at          timestamptz,
  confirm_sent_at  timestamptz,
  admin_note       text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
comment on table public.sabai_bookings is
  'Sabai Retreat bookings. A package booking starts awaiting_payment; a custom request starts requested until admin sets amount_thb. No RLS policy on purpose: reachable only through the sabai-api edge function.';

create index if not exists sabai_bookings_email_idx on public.sabai_bookings (lower(email));
create index if not exists sabai_bookings_user_idx  on public.sabai_bookings (user_id);
create index if not exists sabai_bookings_charge_idx on public.sabai_bookings (omise_charge_id);

alter table public.sabai_packages enable row level security;
alter table public.sabai_bookings enable row level security;
