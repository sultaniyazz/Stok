-- ===== Tables =====
create table public.shops (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'DO‘KON B2',
  phone text not null default '',
  address text not null default '',
  dark boolean not null default false,
  auto_dark boolean not null default false,
  sms_reminders boolean not null default true,
  sms_connected boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.shop_members (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  user_id uuid unique,
  email text not null,
  name text not null default '',
  role text not null default 'admin' check (role in ('superadmin','admin')),
  created_at timestamptz not null default now(),
  unique (shop_id, email)
);
create index shop_members_shop_idx on public.shop_members (shop_id);
create index shop_members_email_idx on public.shop_members (email) where user_id is null;

create table public.products (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  sku text not null,
  category text not null default '',
  price bigint not null check (price > 0),
  stock integer not null default 0 check (stock >= 0),
  created_at timestamptz not null default now(),
  unique (shop_id, sku)
);
create index products_shop_created_idx on public.products (shop_id, created_at desc);

create table public.product_costs (
  product_id uuid primary key references public.products(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  cost bigint not null default 0 check (cost >= 0)
);
create index product_costs_shop_idx on public.product_costs (shop_id);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  name text not null,
  phone text not null,
  address text not null default '',
  created_at timestamptz not null default now()
);
create index customers_shop_phone_idx on public.customers (shop_id, phone);

create table public.sales (
  id uuid primary key,
  shop_id uuid not null references public.shops(id) on delete cascade,
  customer_id uuid not null references public.customers(id),
  product_name text not null default '',
  quantity integer not null default 0,
  total bigint not null default 0,
  paid bigint not null default 0,
  initial_paid bigint not null default 0,
  months integer not null default 1,
  sale_type text not null check (sale_type in ('cash','installment')),
  due_date date not null,
  cancelled_at timestamptz,
  refunded bigint not null default 0,
  sold_by uuid,
  sold_by_name text not null default '',
  created_at timestamptz not null default now()
);
create index sales_shop_created_idx on public.sales (shop_id, created_at desc);
create index sales_shop_due_idx on public.sales (shop_id, due_date);
create index sales_customer_idx on public.sales (customer_id);

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  product_id uuid not null references public.products(id),
  product_name text not null,
  quantity integer not null check (quantity > 0),
  list_price bigint not null,
  unit_price bigint not null check (unit_price >= 0),
  position integer not null default 0
);
create index sale_items_sale_idx on public.sale_items (sale_id, position);
create index sale_items_product_idx on public.sale_items (product_id);
create index sale_items_shop_idx on public.sale_items (shop_id);

create table public.sale_installments (
  id uuid primary key default gen_random_uuid(),
  sale_id uuid not null references public.sales(id) on delete cascade,
  shop_id uuid not null references public.shops(id) on delete cascade,
  sequence integer not null,
  due_date date not null,
  amount bigint not null check (amount > 0),
  paid bigint not null default 0 check (paid >= 0),
  unique (sale_id, sequence)
);
create index sale_installments_shop_due_idx on public.sale_installments (shop_id, due_date);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  sale_id uuid not null references public.sales(id) on delete cascade,
  amount bigint not null check (amount > 0),
  method text not null default 'Naqd',
  note text not null default '',
  day date not null,
  received_by_name text not null default '',
  created_at timestamptz not null default now()
);
create index payments_shop_day_idx on public.payments (shop_id, day);
create index payments_sale_idx on public.payments (sale_id);

create table public.sms_settings (
  shop_id uuid primary key references public.shops(id) on delete cascade,
  eskiz_email text not null default '',
  eskiz_password_enc text not null default '',
  sender text not null default '4546',
  token_enc text,
  token_at timestamptz,
  automation jsonb not null default '{"enabled":false,"daysBefore":[1],"sendTime":"09:00","overdueEvery":0,"minBalance":0,"template":"Hurmatli {mijoz}, {mahsulot} uchun {summa} so''m to''lov muddati {sana}. - {dokon}"}'::jsonb,
  updated_at timestamptz not null default now()
);

create table public.sms_logs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references public.shops(id) on delete cascade,
  key text not null,
  sale_id uuid references public.sales(id) on delete cascade,
  installment_id uuid,
  phone text not null,
  status text not null default 'sending' check (status in ('sending','accepted','failed')),
  message text not null,
  error text,
  at timestamptz not null default now(),
  unique (shop_id, key)
);
create index sms_logs_shop_at_idx on public.sms_logs (shop_id, at desc);
create index sms_logs_sale_idx on public.sms_logs (sale_id, at desc);

create table public.app_private (
  key text primary key,
  value text not null
);
insert into public.app_private (key, value)
values ('cron_token', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));

-- ===== Grants =====
grant select on public.shops to authenticated;
grant update (name, phone, address, dark, auto_dark, sms_reminders) on public.shops to authenticated;
grant select, delete on public.shop_members to authenticated;
grant insert (shop_id, email, name) on public.shop_members to authenticated;
grant update (role, name) on public.shop_members to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert, update, delete on public.product_costs to authenticated;
grant select, insert, update, delete on public.customers to authenticated;
grant select on public.sales, public.sale_items, public.sale_installments, public.payments, public.sms_logs to authenticated;
grant all on public.shops, public.shop_members, public.products, public.product_costs, public.customers, public.sales,
  public.sale_items, public.sale_installments, public.payments, public.sms_settings, public.sms_logs, public.app_private to service_role;

-- ===== Membership helpers =====
create function public.current_shop_id() returns uuid
language sql stable security definer set search_path = public as $$
  select shop_id from public.shop_members where user_id = auth.uid() limit 1
$$;
create function public.is_shop_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.shop_members where user_id = auth.uid() and role = 'superadmin')
$$;
revoke execute on function public.current_shop_id() from public, anon;
revoke execute on function public.is_shop_owner() from public, anon;
grant execute on function public.current_shop_id() to authenticated, service_role;
grant execute on function public.is_shop_owner() to authenticated, service_role;

-- ===== Row level security =====
alter table public.shops enable row level security;
alter table public.shop_members enable row level security;
alter table public.products enable row level security;
alter table public.product_costs enable row level security;
alter table public.customers enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.sale_installments enable row level security;
alter table public.payments enable row level security;
alter table public.sms_settings enable row level security;
alter table public.sms_logs enable row level security;
alter table public.app_private enable row level security;

create policy shops_select on public.shops for select to authenticated using (id = (select public.current_shop_id()));
create policy shops_update on public.shops for update to authenticated
  using (id = (select public.current_shop_id()) and (select public.is_shop_owner()))
  with check (id = (select public.current_shop_id()) and (select public.is_shop_owner()));

create policy members_select on public.shop_members for select to authenticated using (shop_id = (select public.current_shop_id()));
create policy members_insert on public.shop_members for insert to authenticated
  with check (shop_id = (select public.current_shop_id()) and (select public.is_shop_owner()));
create policy members_update on public.shop_members for update to authenticated
  using (shop_id = (select public.current_shop_id()) and (select public.is_shop_owner()))
  with check (shop_id = (select public.current_shop_id()) and (select public.is_shop_owner()));
create policy members_delete on public.shop_members for delete to authenticated
  using (shop_id = (select public.current_shop_id()) and (select public.is_shop_owner()) and user_id is distinct from (select auth.uid()));

create policy products_select on public.products for select to authenticated using (shop_id = (select public.current_shop_id()));
create policy products_insert on public.products for insert to authenticated
  with check (shop_id = (select public.current_shop_id()) and (select public.is_shop_owner()));
create policy products_update on public.products for update to authenticated
  using (shop_id = (select public.current_shop_id()) and (select public.is_shop_owner()))
  with check (shop_id = (select public.current_shop_id()) and (select public.is_shop_owner()));
create policy products_delete on public.products for delete to authenticated
  using (shop_id = (select public.current_shop_id()) and (select public.is_shop_owner()));

create policy costs_select on public.product_costs for select to authenticated
  using (shop_id = (select public.current_shop_id()) and (select public.is_shop_owner()));
create policy costs_insert on public.product_costs for insert to authenticated
  with check (shop_id = (select public.current_shop_id()) and (select public.is_shop_owner()));
create policy costs_update on public.product_costs for update to authenticated
  using (shop_id = (select public.current_shop_id()) and (select public.is_shop_owner()))
  with check (shop_id = (select public.current_shop_id()) and (select public.is_shop_owner()));
create policy costs_delete on public.product_costs for delete to authenticated
  using (shop_id = (select public.current_shop_id()) and (select public.is_shop_owner()));

create policy customers_select on public.customers for select to authenticated using (shop_id = (select public.current_shop_id()));
create policy customers_insert on public.customers for insert to authenticated with check (shop_id = (select public.current_shop_id()));
create policy customers_update on public.customers for update to authenticated
  using (shop_id = (select public.current_shop_id())) with check (shop_id = (select public.current_shop_id()));
create policy customers_delete on public.customers for delete to authenticated
  using (shop_id = (select public.current_shop_id()) and (select public.is_shop_owner()));

create policy sales_select on public.sales for select to authenticated using (shop_id = (select public.current_shop_id()));
create policy sale_items_select on public.sale_items for select to authenticated using (shop_id = (select public.current_shop_id()));
create policy sale_installments_select on public.sale_installments for select to authenticated using (shop_id = (select public.current_shop_id()));
create policy payments_select on public.payments for select to authenticated using (shop_id = (select public.current_shop_id()));
create policy sms_logs_select on public.sms_logs for select to authenticated using (shop_id = (select public.current_shop_id()));

-- ===== First sign-in: join an invited shop or open a new one =====
create function public.ensure_shop() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_email text; v_confirmed boolean; v_name text; v_shop_name text;
  m public.shop_members; inv public.shop_members; v_shop uuid;
begin
  if v_uid is null then raise exception 'Unauthorized'; end if;
  select lower(u.email), u.email_confirmed_at is not null,
         coalesce(nullif(trim(u.raw_user_meta_data->>'display_name'), ''), nullif(trim(u.raw_user_meta_data->>'full_name'), ''),
                  nullif(trim(u.raw_user_meta_data->>'name'), ''), split_part(u.email, '@', 1)),
         nullif(trim(u.raw_user_meta_data->>'shop_name'), '')
    into v_email, v_confirmed, v_name, v_shop_name
    from auth.users u where u.id = v_uid;
  if v_email is null then raise exception 'Unauthorized'; end if;

  select * into m from public.shop_members where user_id = v_uid;
  if v_confirmed then
    select * into inv from public.shop_members where user_id is null and email = v_email order by created_at limit 1;
  end if;

  if m.id is not null then
    if inv.id is not null and m.role = 'superadmin'
       and not exists (select 1 from public.shop_members where shop_id = m.shop_id and id <> m.id)
       and not exists (select 1 from public.products where shop_id = m.shop_id)
       and not exists (select 1 from public.customers where shop_id = m.shop_id)
       and not exists (select 1 from public.sales where shop_id = m.shop_id) then
      delete from public.shops where id = m.shop_id;
      update public.shop_members set user_id = v_uid where id = inv.id returning * into m;
    end if;
  elsif inv.id is not null then
    update public.shop_members set user_id = v_uid where id = inv.id returning * into m;
  else
    begin
      insert into public.shops (name) values (left(coalesce(v_shop_name, 'DO‘KON B2'), 100)) returning id into v_shop;
      insert into public.shop_members (shop_id, user_id, email, name, role)
        values (v_shop, v_uid, v_email, left(v_name, 100), 'superadmin') returning * into m;
    exception when unique_violation then
      select * into m from public.shop_members where user_id = v_uid;
    end;
  end if;
  return jsonb_build_object('shop_id', m.shop_id, 'role', m.role, 'name', m.name, 'email', m.email);
end $$;
revoke execute on function public.ensure_shop() from public, anon;
grant execute on function public.ensure_shop() to authenticated;

-- ===== Sales =====
create function public.create_sale(p_id uuid, p_name text, p_phone text, p_address text, p_items jsonb, p_type text, p_down bigint, p_months integer, p_due date)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_shop uuid := public.current_shop_id();
  v_today date := (now() at time zone 'Asia/Tashkent')::date;
  v_seller text; v_item jsonb; v_prod public.products; v_qty integer; v_price bigint;
  v_total bigint := 0; v_units integer := 0; v_paid bigint; v_customer uuid;
  v_first text; v_count integer := 0; v_n integer; v_base bigint; v_extra bigint; v_rest bigint; v_due date;
begin
  if v_shop is null then raise exception 'Do‘kon topilmadi'; end if;
  if p_id is null then raise exception 'Sotuv raqami yo‘q'; end if;
  if exists (select 1 from public.sales where id = p_id) then
    if not exists (select 1 from public.sales where id = p_id and shop_id = v_shop) then raise exception 'Sotuv topilmadi'; end if;
    return p_id;
  end if;
  if p_type is null or p_type not in ('cash', 'installment') then raise exception 'Sotuv turini tekshiring'; end if;
  if length(trim(coalesce(p_name, ''))) not between 1 and 160 then raise exception 'Mijoz ismini kiriting'; end if;
  if coalesce(p_phone, '') !~ '^\+[1-9][0-9]{8,14}$' then raise exception 'Telefon raqamini tekshiring'; end if;
  if length(trim(coalesce(p_address, ''))) not between 1 and 240 then raise exception 'Manzilni kiriting'; end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 50 then
    raise exception 'Savatga kamida bitta mahsulot qo‘shing';
  end if;
  if (select count(distinct e->>'productId') from jsonb_array_elements(p_items) e) <> jsonb_array_length(p_items) then
    raise exception 'Bir mahsulot savatda ikki marta turibdi';
  end if;

  select name into v_seller from public.shop_members where user_id = auth.uid();
  select id into v_customer from public.customers where shop_id = v_shop and phone = p_phone order by created_at limit 1;
  if v_customer is null then
    insert into public.customers (shop_id, name, phone, address) values (v_shop, trim(p_name), p_phone, trim(p_address)) returning id into v_customer;
  end if;

  insert into public.sales (id, shop_id, customer_id, sale_type, due_date, sold_by, sold_by_name)
    values (p_id, v_shop, v_customer, p_type, v_today, auth.uid(), coalesce(v_seller, ''));

  for v_item in select e from jsonb_array_elements(p_items) e loop
    v_qty := (v_item->>'quantity')::integer;
    select * into v_prod from public.products where id = (v_item->>'productId')::uuid and shop_id = v_shop for update;
    if not found then raise exception 'Mahsulot topilmadi'; end if;
    if v_qty is null or v_qty < 1 or v_qty > v_prod.stock then raise exception 'Omborda yetarli mahsulot yo‘q'; end if;
    v_price := coalesce((v_item->>'price')::bigint, v_prod.price);
    if v_price < 0 or v_price > 1000000000000 then raise exception 'Narxni tekshiring'; end if;
    insert into public.sale_items (sale_id, shop_id, product_id, product_name, quantity, list_price, unit_price, position)
      values (p_id, v_shop, v_prod.id, v_prod.name, v_qty, v_prod.price, v_price, v_count);
    update public.products set stock = stock - v_qty where id = v_prod.id;
    if v_count = 0 then v_first := v_prod.name; end if;
    v_count := v_count + 1; v_units := v_units + v_qty; v_total := v_total + v_price * v_qty;
  end loop;

  if p_type = 'cash' then
    v_paid := v_total; v_due := v_today;
  else
    v_paid := coalesce(p_down, 0);
    if v_paid < 0 or v_paid >= v_total then raise exception 'Boshlang‘ich to‘lovni tekshiring'; end if;
    if p_months is null or p_months not between 1 and 60 then raise exception 'Muddatni tekshiring'; end if;
    if p_due is null or p_due <= v_today then raise exception 'Kelajakdagi to‘lov sanasini tanlang'; end if;
    v_due := p_due;
    v_rest := v_total - v_paid;
    v_n := least(p_months::bigint, v_rest)::integer;
    v_base := v_rest / v_n; v_extra := v_rest % v_n;
    for i in 0 .. v_n - 1 loop
      insert into public.sale_installments (sale_id, shop_id, sequence, due_date, amount)
        values (p_id, v_shop, i + 1, (p_due + make_interval(months => i))::date, v_base + case when i < v_extra then 1 else 0 end);
    end loop;
  end if;

  update public.sales set
    product_name = v_first || case when v_count > 1 then ' +' || (v_count - 1) || ' ta' else '' end,
    quantity = v_units, total = v_total, paid = v_paid, initial_paid = v_paid,
    months = case when p_type = 'cash' then 1 else p_months end, due_date = v_due
  where id = p_id;

  if v_paid > 0 then
    insert into public.payments (shop_id, sale_id, amount, method, note, day, received_by_name)
      values (v_shop, p_id, v_paid, 'Naqd', case when p_type = 'cash' then 'Naqd sotuv' else 'Boshlang‘ich to‘lov' end, v_today, coalesce(v_seller, ''));
  end if;
  return p_id;
end $$;

create function public.receive_payment(p_sale uuid, p_amount bigint, p_method text, p_note text)
returns bigint language plpgsql security definer set search_path = public as $$
declare
  v_shop uuid := public.current_shop_id();
  v_sale public.sales; v_inst public.sale_installments; v_rest bigint; v_pay bigint; v_seller text;
begin
  if v_shop is null then raise exception 'Do‘kon topilmadi'; end if;
  select * into v_sale from public.sales where id = p_sale and shop_id = v_shop for update;
  if not found or v_sale.cancelled_at is not null then raise exception 'Sotuv topilmadi'; end if;
  if p_amount is null or p_amount <= 0 or p_amount > v_sale.total - v_sale.paid then
    raise exception 'To‘lov qolgan qarzdan oshmasligi kerak';
  end if;
  if p_method is null or p_method not in ('Naqd', 'Karta', 'Bank o‘tkazmasi') then raise exception 'To‘lov turini tekshiring'; end if;
  v_rest := p_amount;
  for v_inst in select * from public.sale_installments where sale_id = p_sale order by sequence for update loop
    exit when v_rest <= 0;
    v_pay := least(v_rest, v_inst.amount - v_inst.paid);
    if v_pay > 0 then
      update public.sale_installments set paid = paid + v_pay where id = v_inst.id;
      v_rest := v_rest - v_pay;
    end if;
  end loop;
  update public.sales set paid = paid + p_amount,
    due_date = coalesce((select due_date from public.sale_installments where sale_id = p_sale and paid < amount order by sequence limit 1), due_date)
  where id = p_sale;
  select name into v_seller from public.shop_members where user_id = auth.uid();
  insert into public.payments (shop_id, sale_id, amount, method, note, day, received_by_name)
    values (v_shop, p_sale, p_amount, p_method, left(coalesce(p_note, ''), 500), (now() at time zone 'Asia/Tashkent')::date, coalesce(v_seller, ''));
  return v_sale.total - v_sale.paid - p_amount;
end $$;

create function public.cancel_sale(p_sale uuid)
returns bigint language plpgsql security definer set search_path = public as $$
declare v_shop uuid := public.current_shop_id(); v_sale public.sales;
begin
  if v_shop is null or not public.is_shop_owner() then raise exception 'Bu amalni faqat do‘kon egasi bajara oladi'; end if;
  select * into v_sale from public.sales where id = p_sale and shop_id = v_shop for update;
  if not found then raise exception 'Sotuv topilmadi'; end if;
  if v_sale.cancelled_at is not null then raise exception 'Sotuv allaqachon bekor qilingan'; end if;
  update public.sales set cancelled_at = now(), refunded = paid where id = p_sale;
  update public.products p set stock = p.stock + i.quantity from public.sale_items i where i.sale_id = p_sale and i.product_id = p.id;
  return v_sale.paid;
end $$;

create function public.receive_stock(p_product uuid, p_quantity integer)
returns integer language plpgsql security definer set search_path = public as $$
declare v_shop uuid := public.current_shop_id(); v_stock integer;
begin
  if v_shop is null or not public.is_shop_owner() then raise exception 'Bu amalni faqat do‘kon egasi bajara oladi'; end if;
  if p_quantity is null or p_quantity < 1 or p_quantity > 1000000 then raise exception 'Kirim miqdorini tekshiring'; end if;
  update public.products set stock = stock + p_quantity where id = p_product and shop_id = v_shop returning stock into v_stock;
  if not found then raise exception 'Kirim miqdorini tekshiring'; end if;
  return v_stock;
end $$;

-- ===== Lists and totals =====
create function public.shop_summary() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s uuid := public.current_shop_id(); o boolean := public.is_shop_owner();
  d date := (now() at time zone 'Asia/Tashkent')::date; r jsonb;
begin
  if s is null then raise exception 'Do‘kon topilmadi'; end if;
  select jsonb_build_object(
    'products', (select count(*) from public.products where shop_id = s),
    'units', (select coalesce(sum(stock), 0) from public.products where shop_id = s),
    'inventory_value', case when o then (select coalesce(sum(p.stock * c.cost), 0) from public.products p join public.product_costs c on c.product_id = p.id where p.shop_id = s) else 0 end,
    'customers', (select count(*) from public.customers where shop_id = s),
    'debt', (select coalesce(sum(total - paid), 0) from public.sales where shop_id = s and cancelled_at is null and paid < total),
    'active', (select count(*) from public.sales where shop_id = s and cancelled_at is null and paid < total),
    'overdue', (select count(*) from public.sales where shop_id = s and cancelled_at is null and paid < total and due_date < d),
    'overdue_amount', (select coalesce(sum(total - paid), 0) from public.sales where shop_id = s and cancelled_at is null and paid < total and due_date < d),
    'today_total', (select coalesce(sum(amount), 0) from public.payments where shop_id = s and day = d),
    'today_count', (select count(*) from public.payments where shop_id = s and day = d),
    'low_stock', (select count(*) from public.products where shop_id = s and stock between 1 and 3),
    'daily', (select jsonb_agg(jsonb_build_object('payment_day', to_char(g, 'YYYY-MM-DD'),
                'amount', coalesce((select sum(amount) from public.payments where shop_id = s and day = g::date), 0)) order by g)
              from generate_series(d - 6, d, interval '1 day') g),
    'profit_today', case when o then (select coalesce(sum((i.unit_price - coalesce(c.cost, 0)) * i.quantity), 0)
        from public.sales l join public.sale_items i on i.sale_id = l.id left join public.product_costs c on c.product_id = i.product_id
        where l.shop_id = s and l.cancelled_at is null and (l.created_at at time zone 'Asia/Tashkent')::date = d) end,
    'profit_month', case when o then (select coalesce(sum((i.unit_price - coalesce(c.cost, 0)) * i.quantity), 0)
        from public.sales l join public.sale_items i on i.sale_id = l.id left join public.product_costs c on c.product_id = i.product_id
        where l.shop_id = s and l.cancelled_at is null
          and date_trunc('month', l.created_at at time zone 'Asia/Tashkent') = date_trunc('month', d::timestamp)) end
  ) into r;
  return r;
end $$;

create function public.shop_sales(p_q text, p_overdue boolean, p_sort text, p_offset integer) returns jsonb
language sql stable security invoker set search_path = public as $$
  with d as (select (now() at time zone 'Asia/Tashkent')::date as today, (select public.current_shop_id()) as shop),
  base as (
    select l.*, c.name as c_name, c.phone as c_phone, c.address as c_address
    from public.sales l join public.customers c on c.id = l.customer_id cross join d
    where l.shop_id = d.shop
      and (coalesce(p_q, '') = '' or c.name ilike '%' || p_q || '%' or l.product_name ilike '%' || p_q || '%')
      and (not coalesce(p_overdue, false) or (l.cancelled_at is null and l.paid < l.total and l.due_date < d.today))
  ),
  ranked as (
    select b.*, row_number() over (order by
      case when p_sort = 'new' then extract(epoch from b.created_at) end desc nulls last,
      case when p_sort = 'total' then b.total end desc nulls last,
      case when p_sort = 'debt' then b.total - b.paid end desc nulls last,
      case when coalesce(p_sort, 'due') not in ('new', 'total', 'debt') then (b.cancelled_at is not null or b.paid >= b.total)::integer end asc nulls last,
      case when coalesce(p_sort, 'due') not in ('new', 'total', 'debt') then b.due_date end asc nulls last,
      b.created_at desc, b.id) as ord
    from base b
  ),
  page as (select * from ranked order by ord limit 12 offset greatest(coalesce(p_offset, 0), 0))
  select jsonb_build_object(
    'count', (select count(*) from base),
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'customer_id', p.customer_id, 'product_name', p.product_name, 'quantity', p.quantity,
      'total', p.total, 'paid', p.paid, 'initial_paid', p.initial_paid,
      'remaining', case when p.cancelled_at is null then p.total - p.paid else 0 end,
      'months', p.months, 'payment_plan', 'monthly', 'sale_type', p.sale_type,
      'cancelled_at', p.cancelled_at, 'refunded', p.refunded, 'sold_by_name', p.sold_by_name,
      'created_at', p.created_at, 'due_date', p.due_date,
      'product_id', (select i.product_id from public.sale_items i where i.sale_id = p.id order by i.position limit 1),
      'list_price', (select i.list_price from public.sale_items i where i.sale_id = p.id order by i.position limit 1),
      'unit_price', (select i.unit_price from public.sale_items i where i.sale_id = p.id order by i.position limit 1),
      'customers', jsonb_build_object('name', p.c_name, 'phone', p.c_phone, 'address', p.c_address),
      'sale_items', coalesce((select jsonb_agg(jsonb_build_object('product_id', i.product_id, 'product_name', i.product_name,
          'quantity', i.quantity, 'list_price', i.list_price, 'unit_price', i.unit_price) order by i.position)
        from public.sale_items i where i.sale_id = p.id), '[]'::jsonb),
      'sale_installments', coalesce((select jsonb_agg(jsonb_build_object('id', n.id, 'loan_id', n.sale_id, 'sequence', n.sequence,
          'due_date', n.due_date, 'amount', n.amount, 'paid', n.paid) order by n.sequence)
        from public.sale_installments n where n.sale_id = p.id), '[]'::jsonb),
      'sms_log', (select jsonb_build_object('status', g.status, 'error', g.error, 'at', g.at)
        from public.sms_logs g where g.sale_id = p.id
          and g.installment_id is not distinct from (select n.id from public.sale_installments n where n.sale_id = p.id and n.paid < n.amount order by n.sequence limit 1)
        order by g.at desc limit 1)
    ) order by p.ord) from page p), '[]'::jsonb))
$$;

create function public.shop_report(p_from date, p_to date) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s uuid := public.current_shop_id(); r jsonb;
begin
  if s is null or not public.is_shop_owner() then raise exception 'Bu bo‘lim faqat do‘kon egasi uchun'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then raise exception 'Davrni tekshiring: ko‘pi bilan bir yil'; end if;
  with rs as (
    select l.total, l.paid, l.refunded, l.sold_by_name, (l.cancelled_at is not null) as cancelled,
      (select coalesce(sum(coalesce(c.cost, 0) * i.quantity), 0) from public.sale_items i
         left join public.product_costs c on c.product_id = i.product_id where i.sale_id = l.id) as cost
    from public.sales l
    where l.shop_id = s and (l.created_at at time zone 'Asia/Tashkent')::date between p_from and p_to
  ), act as (select * from rs where not cancelled)
  select jsonb_build_object(
    'sales_count', (select count(*) from act),
    'sales_total', (select coalesce(sum(total), 0) from act),
    'cost_total', (select coalesce(sum(cost), 0) from act),
    'profit', (select coalesce(sum(total - cost), 0) from act),
    'debt', (select coalesce(sum(total - paid), 0) from act),
    'cancelled_count', (select count(*) from rs where cancelled),
    'refunded', (select coalesce(sum(refunded), 0) from rs),
    'collected', (select coalesce(sum(amount), 0) from public.payments where shop_id = s and day between p_from and p_to),
    'sellers', coalesce((select jsonb_agg(jsonb_build_object('name', x.name, 'count', x.cnt, 'total', x.tot, 'profit', x.prof) order by x.tot desc)
      from (select sold_by_name as name, count(*) as cnt, sum(total) as tot, sum(total - cost) as prof from act group by sold_by_name) x), '[]'::jsonb)
  ) into r;
  return r;
end $$;

create function public.shop_report_rows(p_from date, p_to date, p_offset integer) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare s uuid := public.current_shop_id(); r jsonb;
begin
  if s is null or not public.is_shop_owner() then raise exception 'Bu bo‘lim faqat do‘kon egasi uchun'; end if;
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 366 then raise exception 'Davrni tekshiring: ko‘pi bilan bir yil'; end if;
  select coalesce(jsonb_agg(to_jsonb(x) - 'ord' order by x.ord), '[]'::jsonb) into r from (
    select l.id, l.created_at, c.name as customer, c.phone,
      coalesce((select string_agg(i.product_name || ' × ' || i.quantity, ', ' order by i.position) from public.sale_items i where i.sale_id = l.id), '') as items,
      l.sale_type, l.total, l.paid,
      (select coalesce(sum(coalesce(k.cost, 0) * i.quantity), 0) from public.sale_items i
         left join public.product_costs k on k.product_id = i.product_id where i.sale_id = l.id) as cost,
      l.sold_by_name as seller, (l.cancelled_at is not null) as cancelled, l.refunded,
      row_number() over (order by l.created_at desc, l.id) as ord
    from public.sales l join public.customers c on c.id = l.customer_id
    where l.shop_id = s and (l.created_at at time zone 'Asia/Tashkent')::date between p_from and p_to
    order by l.created_at desc, l.id
    limit 500 offset greatest(coalesce(p_offset, 0), 0)
  ) x;
  return r;
end $$;

-- ===== SMS: open payments for the server-side sender only =====
create function public.sms_open_installments(p_shop uuid, p_sale uuid default null)
returns table (id uuid, sale_id uuid, customer text, phone text, product text, shop text, amount bigint, due date)
language sql stable security definer set search_path = public as $$
  select n.id, n.sale_id, c.name, c.phone, l.product_name, h.name, n.amount - n.paid, n.due_date
  from public.sale_installments n
  join public.sales l on l.id = n.sale_id
  join public.customers c on c.id = l.customer_id
  join public.shops h on h.id = l.shop_id
  where n.shop_id = p_shop and l.cancelled_at is null and n.paid < n.amount
    and (p_sale is null or n.sale_id = p_sale)
  order by n.due_date, n.sequence
$$;

revoke execute on function public.create_sale(uuid, text, text, text, jsonb, text, bigint, integer, date) from public, anon;
revoke execute on function public.receive_payment(uuid, bigint, text, text) from public, anon;
revoke execute on function public.cancel_sale(uuid) from public, anon;
revoke execute on function public.receive_stock(uuid, integer) from public, anon;
revoke execute on function public.shop_summary() from public, anon;
revoke execute on function public.shop_sales(text, boolean, text, integer) from public, anon;
revoke execute on function public.shop_report(date, date) from public, anon;
revoke execute on function public.shop_report_rows(date, date, integer) from public, anon;
revoke execute on function public.sms_open_installments(uuid, uuid) from public, anon, authenticated;
grant execute on function public.create_sale(uuid, text, text, text, jsonb, text, bigint, integer, date) to authenticated;
grant execute on function public.receive_payment(uuid, bigint, text, text) to authenticated;
grant execute on function public.cancel_sale(uuid) to authenticated;
grant execute on function public.receive_stock(uuid, integer) to authenticated;
grant execute on function public.shop_summary() to authenticated;
grant execute on function public.shop_sales(text, boolean, text, integer) to authenticated;
grant execute on function public.shop_report(date, date) to authenticated;
grant execute on function public.shop_report_rows(date, date, integer) to authenticated;
grant execute on function public.sms_open_installments(uuid, uuid) to service_role;