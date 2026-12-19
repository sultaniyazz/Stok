-- 1) The shop can never be left without a superadmin: the last one cannot be demoted or removed.
-- The check runs in a security definer helper: a policy that reads its own table would recurse forever.
create function public.has_other_superadmin(p_shop uuid, p_member uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.shop_members where shop_id = p_shop and role = 'superadmin' and id <> p_member)
$$;
revoke execute on function public.has_other_superadmin(uuid, uuid) from public, anon;
grant execute on function public.has_other_superadmin(uuid, uuid) to authenticated;

drop policy members_update on public.shop_members;
create policy members_update on public.shop_members for update to authenticated
  using (shop_id = (select public.current_shop_id()) and (select public.is_shop_owner()))
  with check (
    shop_id = (select public.current_shop_id()) and (select public.is_shop_owner())
    and (role = 'superadmin' or public.has_other_superadmin(shop_id, id))
  );
drop policy members_delete on public.shop_members;
create policy members_delete on public.shop_members for delete to authenticated
  using (
    shop_id = (select public.current_shop_id()) and (select public.is_shop_owner())
    and user_id is distinct from (select auth.uid())
    and (role <> 'superadmin' or public.has_other_superadmin(shop_id, id))
  );

-- 2) The per-shop "sms_reminders" switch was never read; reminders are controlled by sms_settings.automation.
alter table public.shops drop column sms_reminders;

-- 3) Number of open payments the reminder sender could text, counted in the database (valid Uzbek numbers only).
create function public.sms_open_count(p_shop uuid) returns bigint
language sql stable security definer set search_path = public as $$
  select count(*)
  from public.sale_installments n
  join public.sales l on l.id = n.sale_id
  join public.customers c on c.id = l.customer_id
  where n.shop_id = p_shop and l.cancelled_at is null and n.paid < n.amount
    and regexp_replace(c.phone, '\D', '', 'g') ~ '^(998)?[0-9]{9}$'
$$;
revoke execute on function public.sms_open_count(uuid) from public, anon, authenticated;
grant execute on function public.sms_open_count(uuid) to service_role;

-- 4) One sale in the shape the screens read (same shape as the rows of shop_sales).
create function public.sale_json(p public.sales) returns jsonb
language sql stable security invoker set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'customer_id', p.customer_id, 'product_name', p.product_name, 'quantity', p.quantity,
    'total', p.total, 'paid', p.paid, 'initial_paid', p.initial_paid,
    'remaining', case when p.cancelled_at is null then p.total - p.paid else 0 end,
    'months', p.months, 'payment_plan', 'monthly', 'sale_type', p.sale_type,
    'cancelled_at', p.cancelled_at, 'refunded', p.refunded, 'sold_by_name', p.sold_by_name,
    'created_at', p.created_at, 'due_date', p.due_date,
    'product_id', (select i.product_id from public.sale_items i where i.sale_id = p.id order by i.position limit 1),
    'list_price', (select i.list_price from public.sale_items i where i.sale_id = p.id order by i.position limit 1),
    'unit_price', (select i.unit_price from public.sale_items i where i.sale_id = p.id order by i.position limit 1),
    'customers', (select jsonb_build_object('name', c.name, 'phone', c.phone, 'address', c.address) from public.customers c where c.id = p.customer_id),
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
  )
$$;

-- 5) The customers list: every customer once, with what they bought, what they owe and their latest purchases.
create function public.shop_customers(p_q text, p_overdue boolean, p_sort text, p_offset integer) returns jsonb
language sql stable security invoker set search_path = public as $$
  with d as (select (now() at time zone 'Asia/Tashkent')::date as today, (select public.current_shop_id()) as shop),
  agg as (
    select c.id, c.name, c.phone, c.address, c.created_at,
      count(l.id) filter (where l.cancelled_at is null) as sales_count,
      coalesce(sum(l.total) filter (where l.cancelled_at is null), 0)::bigint as total,
      coalesce(sum(l.paid) filter (where l.cancelled_at is null), 0)::bigint as paid,
      coalesce(sum(l.total - l.paid) filter (where l.cancelled_at is null and l.paid < l.total), 0)::bigint as debt,
      coalesce(sum(l.total - l.paid) filter (where l.cancelled_at is null and l.paid < l.total and l.due_date < d.today), 0)::bigint as overdue_amount,
      min(l.due_date) filter (where l.cancelled_at is null and l.paid < l.total) as next_due,
      max(l.created_at) as last_sale_at
    from public.customers c
    cross join d
    left join public.sales l on l.customer_id = c.id
    where c.shop_id = d.shop
    group by c.id
  ),
  base as (
    select a.* from agg a
    where (coalesce(p_q, '') = '' or a.name ilike '%' || p_q || '%' or a.phone ilike '%' || p_q || '%')
      and (not coalesce(p_overdue, false) or a.overdue_amount > 0)
  ),
  ranked as (
    select b.*, row_number() over (order by
      case when p_sort = 'new' then extract(epoch from coalesce(b.last_sale_at, b.created_at)) end desc nulls last,
      case when p_sort = 'total' then b.total end desc nulls last,
      case when p_sort = 'debt' then b.debt end desc nulls last,
      case when coalesce(p_sort, 'due') not in ('new', 'total', 'debt') then (b.debt <= 0)::integer end asc nulls last,
      case when coalesce(p_sort, 'due') not in ('new', 'total', 'debt') then b.next_due end asc nulls last,
      b.name, b.id) as ord
    from base b
  ),
  page as (select * from ranked order by ord limit 12 offset greatest(coalesce(p_offset, 0), 0))
  select jsonb_build_object(
    'count', (select count(*) from base),
    'overdue', (select count(*) from agg where overdue_amount > 0),
    'rows', coalesce((select jsonb_agg(jsonb_build_object(
      'id', p.id, 'name', p.name, 'phone', p.phone, 'address', p.address, 'created_at', p.created_at,
      'sales_count', p.sales_count, 'total', p.total, 'paid', p.paid, 'debt', p.debt,
      'overdue_amount', p.overdue_amount, 'next_due', p.next_due,
      'sales', coalesce((select jsonb_agg(public.sale_json(l) order by k.n)
        from (select s.id, row_number() over (order by (s.cancelled_at is not null or s.paid >= s.total)::integer, s.due_date, s.created_at desc) as n
              from public.sales s where s.customer_id = p.id order by n limit 20) k
        join public.sales l on l.id = k.id), '[]'::jsonb)
    ) order by p.ord) from page p), '[]'::jsonb))
$$;
revoke execute on function public.sale_json(public.sales) from public, anon;
revoke execute on function public.shop_customers(text, boolean, text, integer) from public, anon;
grant execute on function public.sale_json(public.sales) to authenticated;
grant execute on function public.shop_customers(text, boolean, text, integer) to authenticated;
