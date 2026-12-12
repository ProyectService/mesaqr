-- MesaQR: esquema multi-restaurante
create extension if not exists pgcrypto with schema extensions;

-- ============ TABLAS ============
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  currency text not null default 'USD',
  timezone text not null default 'America/El_Salvador',
  phone text,
  address text,
  logo_url text,
  plan text not null default 'basico',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.super_admins (
  user_id uuid primary key references auth.users on delete cascade
);

create type public.staff_role as enum ('owner', 'kitchen', 'waiter');

create table public.staff (
  user_id uuid primary key references auth.users on delete cascade,
  restaurant_id uuid not null references public.restaurants on delete cascade,
  role public.staff_role not null,
  name text not null default '',
  email text,
  created_at timestamptz not null default now()
);
create index on public.staff (restaurant_id);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants on delete cascade,
  name text not null,
  position int not null default 0,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.categories (restaurant_id);

create table public.menu_items (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants on delete cascade,
  category_id uuid references public.categories on delete set null,
  name text not null,
  description text not null default '',
  price numeric(10,2) not null check (price >= 0),
  image_url text,
  available boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index on public.menu_items (restaurant_id);

create table public.tables (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants on delete cascade,
  name text not null,
  token text not null unique default encode(extensions.gen_random_bytes(8), 'hex'),
  active boolean not null default true,
  created_at timestamptz not null default now()
);
create index on public.tables (restaurant_id);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants on delete cascade,
  table_id uuid references public.tables on delete set null,
  table_name text not null default '',
  number int not null,
  status text not null default 'nuevo'
    check (status in ('nuevo', 'preparando', 'listo', 'entregado', 'cancelado')),
  source text not null default 'cliente' check (source in ('cliente', 'mesero')),
  customer_name text not null default '',
  notes text not null default '',
  total numeric(10,2) not null default 0,
  paid boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.orders (restaurant_id, created_at desc);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders on delete cascade,
  restaurant_id uuid not null references public.restaurants on delete cascade,
  menu_item_id uuid references public.menu_items on delete set null,
  name text not null,
  unit_price numeric(10,2) not null,
  quantity int not null check (quantity between 1 and 50),
  notes text not null default ''
);
create index on public.order_items (order_id);
create index on public.order_items (restaurant_id);

create table public.waiter_calls (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants on delete cascade,
  table_id uuid references public.tables on delete set null,
  table_name text not null default '',
  type text not null check (type in ('mesero', 'cuenta', 'tomar_pedido')),
  status text not null default 'pendiente' check (status in ('pendiente', 'atendida')),
  created_at timestamptz not null default now(),
  attended_at timestamptz
);
create index on public.waiter_calls (restaurant_id, status);

-- ============ FUNCIONES DE APOYO ============
create function public.my_restaurant() returns uuid
language sql stable security definer set search_path = public as $$
  select restaurant_id from staff where user_id = auth.uid()
$$;

create function public.my_role() returns public.staff_role
language sql stable security definer set search_path = public as $$
  select role from staff where user_id = auth.uid()
$$;

create function public.is_super() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from super_admins where user_id = auth.uid())
$$;

create function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger orders_touch before update on public.orders
  for each row execute function public.touch_updated_at();

-- ============ RLS ============
alter table public.restaurants enable row level security;
alter table public.super_admins enable row level security;
alter table public.staff enable row level security;
alter table public.categories enable row level security;
alter table public.menu_items enable row level security;
alter table public.tables enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.waiter_calls enable row level security;

-- restaurantes
create policy "ver mi restaurante" on public.restaurants for select to authenticated
  using (id = my_restaurant() or is_super());
create policy "dueño edita su restaurante" on public.restaurants for update to authenticated
  using ((id = my_restaurant() and my_role() = 'owner') or is_super());
create policy "super crea restaurantes" on public.restaurants for insert to authenticated
  with check (is_super());
create policy "super borra restaurantes" on public.restaurants for delete to authenticated
  using (is_super());

create policy "super se ve" on public.super_admins for select to authenticated
  using (user_id = auth.uid());

-- personal
create policy "ver personal" on public.staff for select to authenticated
  using (restaurant_id = my_restaurant() or is_super());
create policy "dueño borra personal" on public.staff for delete to authenticated
  using ((restaurant_id = my_restaurant() and my_role() = 'owner' and user_id <> auth.uid()) or is_super());

-- menú, categorías y mesas: lectura para todo el personal, escritura solo dueño
do $$
declare t text;
begin
  foreach t in array array['categories', 'menu_items', 'tables'] loop
    execute format('create policy "personal lee" on public.%I for select to authenticated
      using (restaurant_id = my_restaurant() or is_super())', t);
    execute format('create policy "dueño escribe" on public.%I for all to authenticated
      using ((restaurant_id = my_restaurant() and my_role() = ''owner'') or is_super())
      with check ((restaurant_id = my_restaurant() and my_role() = ''owner'') or is_super())', t);
  end loop;
end $$;

-- cocina/meseros pueden marcar platos como agotados (solo ese campo)
create function public.set_item_available(p_id uuid, p_available boolean) returns void
language sql volatile security definer set search_path = public as $$
  update menu_items set available = p_available where id = p_id and restaurant_id = my_restaurant()
$$;
revoke all on function public.set_item_available(uuid, boolean) from public, anon;
grant execute on function public.set_item_available(uuid, boolean) to authenticated;

-- pedidos y llamadas
create policy "personal lee pedidos" on public.orders for select to authenticated
  using (restaurant_id = my_restaurant() or is_super());
create policy "personal actualiza pedidos" on public.orders for update to authenticated
  using (restaurant_id = my_restaurant()) with check (restaurant_id = my_restaurant());
create policy "personal lee items" on public.order_items for select to authenticated
  using (restaurant_id = my_restaurant() or is_super());
create policy "personal lee llamadas" on public.waiter_calls for select to authenticated
  using (restaurant_id = my_restaurant() or is_super());
create policy "personal atiende llamadas" on public.waiter_calls for update to authenticated
  using (restaurant_id = my_restaurant()) with check (restaurant_id = my_restaurant());

-- ============ API PÚBLICA PARA CLIENTES (por token de mesa) ============
create function public.get_table_menu(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare t tables; r restaurants;
begin
  select * into t from tables where token = p_token and active;
  if not found then return null; end if;
  select * into r from restaurants where id = t.restaurant_id and active;
  if not found then return null; end if;
  return jsonb_build_object(
    'restaurant', jsonb_build_object('name', r.name, 'currency', r.currency, 'logo_url', r.logo_url),
    'table', jsonb_build_object('name', t.name),
    'categories', coalesce((select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name) order by c.position, c.name)
      from categories c where c.restaurant_id = r.id and c.active), '[]'::jsonb),
    'items', coalesce((select jsonb_agg(jsonb_build_object('id', m.id, 'category_id', m.category_id, 'name', m.name,
        'description', m.description, 'price', m.price, 'image_url', m.image_url, 'available', m.available)
        order by m.position, m.name)
      from menu_items m where m.restaurant_id = r.id), '[]'::jsonb)
  );
end $$;

-- p_items: [{"id": uuid, "qty": int, "notes": text}]
create function public.place_order(p_token text, p_items jsonb, p_notes text default '',
  p_customer_name text default '', p_source text default 'cliente') returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare t tables; r restaurants; v_order orders; v_num int; v_total numeric := 0;
  it jsonb; m menu_items; v_qty int; v_recent int;
begin
  select * into t from tables where token = p_token and active;
  if not found then raise exception 'Mesa no válida'; end if;
  select * into r from restaurants where id = t.restaurant_id and active;
  if not found then raise exception 'Restaurante no disponible'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido está vacío';
  end if;
  if jsonb_array_length(p_items) > 40 then raise exception 'Demasiados productos'; end if;
  if p_source not in ('cliente', 'mesero') then p_source := 'cliente'; end if;

  -- anti-spam: máximo 8 pedidos por mesa cada 10 minutos
  select count(*) into v_recent from orders where table_id = t.id and created_at > now() - interval '10 minutes';
  if v_recent >= 8 then raise exception 'Demasiados pedidos seguidos, espera un momento'; end if;

  perform pg_advisory_xact_lock(hashtext(r.id::text));
  select coalesce(max(number), 0) + 1 into v_num from orders
    where restaurant_id = r.id
      and (created_at at time zone r.timezone)::date = (now() at time zone r.timezone)::date;

  insert into orders (restaurant_id, table_id, table_name, number, notes, customer_name, source)
    values (r.id, t.id, t.name, v_num, left(coalesce(p_notes, ''), 500), left(coalesce(p_customer_name, ''), 80), p_source)
    returning * into v_order;

  for it in select * from jsonb_array_elements(p_items) loop
    select * into m from menu_items where id = (it->>'id')::uuid and restaurant_id = r.id and available;
    if not found then raise exception 'Un producto ya no está disponible'; end if;
    v_qty := greatest(1, least(50, coalesce((it->>'qty')::int, 1)));
    insert into order_items (order_id, restaurant_id, menu_item_id, name, unit_price, quantity, notes)
      values (v_order.id, r.id, m.id, m.name, m.price, v_qty, left(coalesce(it->>'notes', ''), 200));
    v_total := v_total + m.price * v_qty;
  end loop;

  update orders set total = v_total where id = v_order.id;
  return jsonb_build_object('id', v_order.id, 'number', v_num, 'total', v_total);
end $$;

create function public.call_waiter(p_token text, p_type text) returns jsonb
language plpgsql volatile security definer set search_path = public as $$
declare t tables; v_id uuid;
begin
  if p_type not in ('mesero', 'cuenta', 'tomar_pedido') then raise exception 'Tipo no válido'; end if;
  select * into t from tables where token = p_token and active;
  if not found then raise exception 'Mesa no válida'; end if;
  select id into v_id from waiter_calls where table_id = t.id and type = p_type and status = 'pendiente';
  if v_id is null then
    insert into waiter_calls (restaurant_id, table_id, table_name, type)
      values (t.restaurant_id, t.id, t.name, p_type) returning id into v_id;
  end if;
  return jsonb_build_object('id', v_id);
end $$;

-- estado de los pedidos recientes de la mesa (últimas 6 horas)
create function public.get_table_orders(p_token text) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', o.id, 'number', o.number, 'status', o.status,
    'total', o.total, 'created_at', o.created_at,
    'items', (select jsonb_agg(jsonb_build_object('name', oi.name, 'quantity', oi.quantity)) from order_items oi where oi.order_id = o.id))
    order by o.created_at desc), '[]'::jsonb)
  from orders o join tables t on t.id = o.table_id
  where t.token = p_token and o.created_at > now() - interval '6 hours'
$$;

revoke all on function public.place_order(text, jsonb, text, text, text) from public;
grant execute on function public.get_table_menu(text) to anon, authenticated;
grant execute on function public.place_order(text, jsonb, text, text, text) to anon, authenticated;
grant execute on function public.call_waiter(text, text) to anon, authenticated;
grant execute on function public.get_table_orders(text) to anon, authenticated;

-- ============ TIEMPO REAL ============
alter publication supabase_realtime add table public.orders, public.waiter_calls;

-- ============ FOTOS DEL MENÚ ============
insert into storage.buckets (id, name, public) values ('menu', 'menu', true)
  on conflict (id) do nothing;
create policy "dueño sube fotos" on storage.objects for insert to authenticated
  with check (bucket_id = 'menu' and (storage.foldername(name))[1] = my_restaurant()::text and my_role() = 'owner');
create policy "dueño borra fotos" on storage.objects for delete to authenticated
  using (bucket_id = 'menu' and (storage.foldername(name))[1] = my_restaurant()::text and my_role() = 'owner');
