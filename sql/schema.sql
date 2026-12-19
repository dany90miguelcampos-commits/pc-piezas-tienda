-- Esquema para Supabase (PostgreSQL)
-- Ejecuta esto en el SQL Editor de Supabase.

create extension if not exists pgcrypto;

-- Categorías de productos
create table if not exists public.categories (
  id text primary key, -- ej: ram, motherboard, cpu
  name text not null,
  icon text default '📦',
  sort_order int default 0
);

insert into public.categories (id, name, icon, sort_order) values
  ('motherboard', 'Motherboards', '🧩', 1),
  ('cpu', 'Microprocesadores', '🧠', 2),
  ('ram', 'Memorias RAM', '💾', 3),
  ('cooler', 'Disipadores / Coolers', '❄️', 4),
  ('storage', 'Almacenamiento', '💿', 5),
  ('gpu', 'Tarjetas de Video', '🎮', 6),
  ('psu', 'Fuentes de Poder', '⚡', 7),
  ('case', 'Chasis / Gabinetes', '🖥️', 8),
  ('other', 'Otros', '🔧', 99)
on conflict (id) do nothing;

-- Productos
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  category_id text not null references public.categories(id) on delete restrict,
  name text not null,
  brand text default '',
  price numeric(10,2) not null default 0,
  stock int not null default 0,
  image_url text default '',
  description text default '',
  -- Campos de compatibilidad
  generation text default '',        -- ej: "Intel 8va", "Intel 10ma", "Ryzen 5000"
  socket text default '',            -- ej: "LGA1151", "LGA1700", "AM4", "AM5"
  ram_type text default '',          -- ej: "DDR4", "DDR5", "DDR3"
  supported_ram_types text[] default '{}', -- para motherboards: {"DDR4"} o {"DDR4","DDR5"}
  supported_sockets text[] default '{}',   -- para coolers: sockets compatibles
  specs jsonb default '{}'::jsonb,
  active boolean default true,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create index if not exists products_category_idx on public.products(category_id);
create index if not exists products_active_idx on public.products(active);
create index if not exists products_generation_idx on public.products(generation);
create index if not exists products_ram_type_idx on public.products(ram_type);

-- Configuración general (costo de envío, etc.)
create table if not exists public.settings (
  key text primary key,
  value jsonb not null
);

insert into public.settings (key, value) values
  ('delivery_fee', '5.00'::jsonb),
  ('store_name', '"PC Parts Store"'::jsonb),
  ('whatsapp', '""'::jsonb),
  ('admin_phone', '""'::jsonb),
  ('notification_method', '"whatsapp"'::jsonb),
  ('currency', '"USD"'::jsonb)
on conflict (key) do nothing;

-- Pedidos
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_phone text default '',
  customer_address text default '',
  delivery_method text not null check (delivery_method in ('pickup','delivery')),
  delivery_fee numeric(10,2) default 0,
  subtotal numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  items jsonb not null default '[]'::jsonb,
  status text default 'pendiente', -- pendiente | aceptado | rechazado
  notes text default '',
  created_at timestamptz default now()
);

-- Trigger updated_at
create or replace function public.set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
before update on public.products
for each row execute function public.set_updated_at();

-- RLS (seguridad a nivel de fila)
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.settings enable row level security;
alter table public.orders enable row level security;

-- Lectura pública (tienda)
create policy "Public read categories" on public.categories for select using (true);
create policy "Public read active products" on public.products for select using (true);
create policy "Public read settings" on public.settings for select using (true);
create policy "Public create orders" on public.orders for insert with check (true);

-- Escritura solo para administradores autenticados
-- Crea un usuario admin en Supabase Auth (email/password) y usa ese usuario.
create policy "Admin manage categories" on public.categories for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "Admin manage products" on public.products for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "Admin manage settings" on public.settings for all
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');
create policy "Admin read orders" on public.orders for select
  using (auth.role() = 'authenticated');
create policy "Admin update orders" on public.orders for update
  using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

-- STORAGE: crea un bucket llamado "product-images" desde el panel de Supabase
-- (Storage > New bucket > name: product-images > Public bucket: ON)
-- Luego agrega políticas:
--   SELECT: público
--   INSERT/UPDATE/DELETE: authenticated
--
-- Ejemplo de políticas de storage (ejecutar si usas SQL para storage):
-- insert into storage.buckets (id, name, public) values ('product-images', 'product-images', true)
-- on conflict (id) do nothing;
-- create policy "Public read product images" on storage.objects for select using (bucket_id = 'product-images');
-- create policy "Admin upload product images" on storage.objects for insert with check (bucket_id = 'product-images' and auth.role() = 'authenticated');
-- create policy "Admin update product images" on storage.objects for update using (bucket_id = 'product-images' and auth.role() = 'authenticated');
-- create policy "Admin delete product images" on storage.objects for delete using (bucket_id = 'product-images' and auth.role() = 'authenticated');
