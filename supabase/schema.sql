create extension if not exists "pgcrypto";

do $$ begin
  create type public.user_role as enum ('admin', 'vendedor');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.transaction_type as enum ('income', 'expense', 'sale', 'purchase');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.payment_method as enum ('cash', 'transfer', 'card');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.cash_register_status as enum ('open', 'closed');
exception when duplicate_object then null;
end $$;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  role public.user_role not null default 'vendedor',
  email text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  sku text unique not null,
  name text not null,
  category text not null,
  purchase_price numeric(12,2) not null default 0 check (purchase_price >= 0),
  sale_price numeric(12,2) not null default 0 check (sale_price >= 0),
  stock integer not null default 0 check (stock >= 0),
  min_stock integer not null default 0 check (min_stock >= 0),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cash_registers (
  id uuid primary key default gen_random_uuid(),
  opened_by uuid not null references public.profiles(id),
  opening_balance numeric(12,2) not null default 0 check (opening_balance >= 0),
  closing_balance numeric(12,2),
  status public.cash_register_status not null default 'open',
  opened_at timestamptz not null default now(),
  closed_at timestamptz
);

create table if not exists public.transactions (
  id uuid primary key default gen_random_uuid(),
  type public.transaction_type not null,
  category text not null,
  description text not null default '',
  amount numeric(12,2) not null check (amount >= 0),
  payment_method public.payment_method not null,
  cash_register_id uuid references public.cash_registers(id),
  user_id uuid not null references public.profiles(id),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.sale_items (
  id uuid primary key default gen_random_uuid(),
  transaction_id uuid not null references public.transactions(id) on delete cascade,
  product_id uuid not null references public.products(id),
  quantity integer not null check (quantity > 0),
  unit_price numeric(12,2) not null check (unit_price >= 0),
  purchase_price numeric(12,2) not null check (purchase_price >= 0)
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, full_name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', ''),
    new.email,
    'vendedor'
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case when excluded.full_name <> '' then excluded.full_name else public.profiles.full_name end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and active = true
  );
$$;

create or replace function public.process_sale(
  p_items jsonb,
  p_payment_method public.payment_method,
  p_cash_register_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_transaction uuid;
  v_item jsonb;
  v_product public.products%rowtype;
  v_quantity integer;
  v_total numeric(12,2) := 0;
begin
  if v_user is null then
    raise exception 'Autenticación requerida';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'El carrito está vacío';
  end if;
  if exists (
    select 1
    from (
      select item ->> 'product_id' as product_id
      from jsonb_array_elements(p_items) as items(item)
      group by item ->> 'product_id'
      having count(*) > 1
    ) duplicates
  ) then
    raise exception 'El carrito contiene productos duplicados';
  end if;
  if not exists (
    select 1
    from public.cash_registers
    where id = p_cash_register_id
      and opened_by = v_user
      and status = 'open'
  ) then
    raise exception 'La caja no está abierta para este usuario';
  end if;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_quantity := (v_item ->> 'quantity')::integer;
    select * into v_product from public.products where id = (v_item ->> 'product_id')::uuid for update;
    if not found then
      raise exception 'Producto no encontrado';
    end if;
    if v_quantity <= 0 then
      raise exception 'Cantidad inválida';
    end if;
    if v_product.stock < v_quantity then
      raise exception 'Stock insuficiente para %', v_product.name;
    end if;
    v_total := v_total + (v_product.sale_price * v_quantity);
  end loop;

  insert into public.transactions (type, category, description, amount, payment_method, cash_register_id, user_id)
  values ('sale', 'Venta', 'Venta registrada en POS', v_total, p_payment_method, p_cash_register_id, v_user)
  returning id into v_transaction;

  for v_item in select * from jsonb_array_elements(p_items)
  loop
    v_quantity := (v_item ->> 'quantity')::integer;
    select * into v_product from public.products where id = (v_item ->> 'product_id')::uuid for update;
    update public.products set stock = stock - v_quantity, updated_at = now()
    where id = v_product.id;
    insert into public.sale_items (transaction_id, product_id, quantity, unit_price, purchase_price)
    values (v_transaction, v_product.id, v_quantity, v_product.sale_price, v_product.purchase_price);
  end loop;
  return v_transaction;
end;
$$;

create or replace function public.restock_product(
  p_product_id uuid,
  p_quantity integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_quantity <= 0 then
    raise exception 'Cantidad inválida';
  end if;
  if not public.is_admin() then
    raise exception 'Solo administradores pueden registrar reposiciones';
  end if;
  update public.products
  set stock = stock + p_quantity, updated_at = now()
  where id = p_product_id;
  if not found then
    raise exception 'Producto no encontrado';
  end if;
end;
$$;

alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.cash_registers enable row level security;
alter table public.transactions enable row level security;
alter table public.sale_items enable row level security;

drop policy if exists "Profiles are visible to authenticated users" on public.profiles;
create policy "Profiles are visible to authenticated users"
  on public.profiles for select to authenticated
  using (auth.uid() = id or public.is_admin());
drop policy if exists "Admins manage profiles" on public.profiles;
create policy "Admins manage profiles"
  on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Authenticated users view products" on public.products;
create policy "Authenticated users view products"
  on public.products for select to authenticated using (true);
drop policy if exists "Admins manage products" on public.products;
create policy "Admins manage products"
  on public.products for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Users view own register or admins all" on public.cash_registers;
create policy "Users view own register or admins all"
  on public.cash_registers for select to authenticated
  using (opened_by = auth.uid() or public.is_admin());
drop policy if exists "Users open registers" on public.cash_registers;
create policy "Users open registers"
  on public.cash_registers for insert to authenticated
  with check (opened_by = auth.uid());
drop policy if exists "Users close own register or admins all" on public.cash_registers;
create policy "Users close own register or admins all"
  on public.cash_registers for update to authenticated
  using (opened_by = auth.uid() or public.is_admin())
  with check (opened_by = auth.uid() or public.is_admin());

drop policy if exists "Users view own transactions or admins all" on public.transactions;
create policy "Users view own transactions or admins all"
  on public.transactions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
drop policy if exists "Users insert transactions" on public.transactions;
create policy "Users insert transactions"
  on public.transactions for insert to authenticated
  with check (
    user_id = auth.uid()
    and (
      type in ('income', 'expense', 'sale')
      or public.is_admin()
    )
  );
drop policy if exists "Admins update transactions" on public.transactions;
create policy "Admins update transactions"
  on public.transactions for update to authenticated
  using (public.is_admin()) with check (public.is_admin());

drop policy if exists "Users view sale items for own transactions or admins all" on public.sale_items;
create policy "Users view sale items for own transactions or admins all"
  on public.sale_items for select to authenticated
  using (
    exists (
      select 1 from public.transactions t
      where t.id = transaction_id and (t.user_id = auth.uid() or public.is_admin())
    )
  );

grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update on public.cash_registers to authenticated;
grant select, insert, update on public.transactions to authenticated;
grant select, insert on public.sale_items to authenticated;
grant execute on function public.process_sale(jsonb, public.payment_method, uuid) to authenticated;
grant execute on function public.restock_product(uuid, integer) to authenticated;

create index if not exists idx_products_sku on public.products(sku);
create index if not exists idx_products_stock on public.products(stock);
create index if not exists idx_transactions_created_at on public.transactions(created_at desc);
create index if not exists idx_transactions_user on public.transactions(user_id);
create index if not exists idx_transactions_type on public.transactions(type);
create index if not exists idx_cash_registers_opened_by on public.cash_registers(opened_by);
create index if not exists idx_sale_items_transaction on public.sale_items(transaction_id);

notify pgrst, 'reload schema';
