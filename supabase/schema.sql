-- Click’airouan Interactive Café & Loyalty Schema for Supabase (PostgreSQL)
-- Run this SQL once in Supabase SQL Editor if migrating backend storage from Vercel Blob to Supabase.

create extension if not exists "pgcrypto";

-- 1. Single-row or keyed JSON/state store + relational tables
create table if not exists public.store_config (
  id text primary key default 'main',
  name text not null default 'Click’airouan',
  tagline text not null default 'Café & Artisanat • Kairouan',
  hero_title text not null default 'Saveurs d’ici',
  hero_subtitle text not null default 'Commandez depuis votre table',
  hours text not null default '08H00 - 23H00',
  weekly_hours jsonb not null default '[]'::jsonb,
  phone text not null default '+216 77 251 433',
  address text not null default 'Rue De La Kasbah, Kairouan',
  currency text not null default 'DT',
  table_count integer not null default 20,
  receipt_greeting text not null default 'merci & sahha!',
  receipt_footer_note text not null default 'Paiement au comptoir ou au serveur • Sur place',
  logo_url text not null default '/images/brand/clickairouan-logo-horizontal.png',
  icon_url text not null default '/images/brand/clickairouan-icon.png',
  admin_pin text not null default '1234',
  facebook_url text,
  instagram_url text,
  website_url text,
  email text,
  wifi_ssid text default 'Click''airouan_Guest',
  wifi_password text default 'Kairouan2025',
  developer_name text default 'Aziz Tounsi',
  developer_url text default 'https://aziz-tounsi.github.io/',
  loyalty_config jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id text primary key,
  name text not null,
  sort_order integer not null default 0,
  image text not null default '',
  visible boolean not null default true
);

create table if not exists public.menu_items (
  id text primary key,
  category_id text not null references public.categories(id) on delete cascade,
  name text not null,
  description text not null default '',
  ingredient text not null default '',
  price numeric(10, 3) not null default 0,
  image text not null default '',
  sort_order integer not null default 0,
  available boolean not null default true,
  is_bestseller boolean not null default false,
  is_new boolean not null default false,
  rating numeric(3, 1) not null default 4.8,
  variants jsonb not null default '[]'::jsonb
);

create table if not exists public.loyalty_members (
  id text primary key,
  name text not null,
  email text not null unique,
  password_hash text,
  phone text,
  birthday date,
  card_number text not null unique,
  points integer not null default 50,
  stamps integer not null default 0,
  free_rewards_available integer not null default 0,
  week_check_ins jsonb not null default '[false,false,false,false,false,false,false]'::jsonb,
  week_key text,
  week_streak integer not null default 0,
  total_visits integer not null default 0,
  favorites jsonb not null default '[]'::jsonb,
  provider text not null default 'email',
  avatar_url text,
  notifications_enabled boolean not null default true,
  push_subscription jsonb,
  last_visit_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.orders (
  id text primary key,
  order_number integer not null,
  table_number text not null,
  service_mode text not null default 'table',
  items jsonb not null default '[]'::jsonb,
  note text not null default '',
  subtotal numeric(10, 3) not null default 0,
  total numeric(10, 3) not null default 0,
  status text not null default 'pending',
  member_id text references public.loyalty_members(id) on delete set null,
  loyalty_awarded boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.waiter_calls (
  id text primary key,
  table_number text not null,
  reason text not null,
  note text not null default '',
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

create table if not exists public.loyalty_notifications (
  id text primary key,
  member_id text not null,
  type text not null default 'offer',
  title text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- Single-document mirror snapshot table for atomic multi-project Vercel <-> Supabase sync
create table if not exists public.app_snapshots (
  key text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

-- Enable Row Level Security (Service Role bypasses cleanly; anon reads public menu safely)
alter table public.store_config enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.loyalty_members enable row level security;
alter table public.orders enable row level security;
alter table public.waiter_calls enable row level security;
alter table public.loyalty_notifications enable row level security;
alter table public.app_snapshots enable row level security;

create policy "Public read categories" on public.categories for select using (true);
create policy "Public read menu_items" on public.menu_items for select using (true);

-- Storage bucket for uploaded menu item & category images
insert into storage.buckets (id, name, public)
values ('clickairouan-media', 'clickairouan-media', true)
on conflict (id) do nothing;

create policy "Public read clickairouan media"
  on storage.objects for select
  using (bucket_id = 'clickairouan-media');
