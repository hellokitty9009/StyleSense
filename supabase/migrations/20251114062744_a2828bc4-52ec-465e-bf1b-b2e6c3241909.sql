-- Create user_profiles table for onboarding data
create table public.user_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  
  -- Screen 1: Quick Profile
  gender text not null check (gender in ('men', 'women', 'unisex')),
  height_value numeric not null,
  height_unit text not null check (height_unit in ('ft', 'cm')),
  weight numeric,
  body_type text not null check (body_type in ('slim', 'athletic', 'average', 'curvy', 'stocky')),
  preferred_fit text not null check (preferred_fit in ('slim', 'regular', 'relaxed', 'oversized')),
  usual_size text not null,
  
  -- Screen 2: Style & Brands
  brands text[] not null default '{}',
  budget_range text not null,
  style_preferences text[] default '{}',
  
  -- Metadata
  created_at timestamp with time zone default timezone('utc'::text, now()) not null,
  updated_at timestamp with time zone default timezone('utc'::text, now()) not null,
  
  -- One profile per user (nullable for anonymous users)
  unique(user_id)
);

-- Enable RLS
alter table public.user_profiles enable row level security;

-- RLS Policies
create policy "Users can view their own profile"
  on public.user_profiles for select
  using (auth.uid() = user_id);

create policy "Users can insert their own profile"
  on public.user_profiles for insert
  with check (auth.uid() = user_id);

create policy "Users can update their own profile"
  on public.user_profiles for update
  using (auth.uid() = user_id);

-- Create index for faster lookups
create index user_profiles_user_id_idx on public.user_profiles(user_id);

-- Create product_analyses table for storing product analysis results
create table public.product_analyses (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid references public.user_profiles(id) on delete set null,
  
  -- Product Details
  product_url text not null,
  product_name text,
  product_price numeric,
  product_image_url text,
  brand text,
  
  -- Analysis Results (structured JSON)
  size_analysis jsonb not null,
  material_quality jsonb not null,
  fit_analysis jsonb not null,
  authenticity jsonb not null,
  final_recommendation jsonb not null,
  
  -- Raw Data
  raw_product_data jsonb,
  
  -- Metadata
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable RLS
alter table public.product_analyses enable row level security;

-- RLS Policies
create policy "Users can view their own analyses"
  on public.product_analyses for select
  using (profile_id in (select id from user_profiles where user_id = auth.uid()));

create policy "Users can insert analyses"
  on public.product_analyses for insert
  with check (profile_id in (select id from user_profiles where user_id = auth.uid()));

-- Create indexes
create index product_analyses_profile_id_idx on public.product_analyses(profile_id);
create index product_analyses_created_at_idx on public.product_analyses(created_at desc);

-- Create update trigger for user_profiles updated_at
create or replace function public.update_updated_at_column()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger update_user_profiles_updated_at
  before update on public.user_profiles
  for each row
  execute function public.update_updated_at_column();