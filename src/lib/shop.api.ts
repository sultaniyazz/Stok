// The shop's data, read and written as the signed-in user: the database decides what each shop and role may touch.
import type { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { normalizePhone, saleSchema } from "./sales";
import {
  productSchema,
  customerSchema,
  paymentSchema,
  memberSchema,
  settingsSchema,
  periodSchema,
  emptySummary,
  todayISO,
  type Product,
  type Customer,
  type CustomerSummary,
  type Loan,
  type Summary,
  type ShopSettings,
  type Member,
  type MemberRole,
  type Report,
  type ReportRow,
  type View,
} from "./shop";

/** Kept so screens call data functions the same way everywhere. */
export const useShopFn = <T>(fn: T): T => fn;
type Membership = { shop_id: string; role: MemberRole; name: string; email: string };
type DbError = { message: string; code?: string } | null;
// Messages the database raises on purpose are already written for the shop's staff; anything else gets a plain fallback.
function check(error: DbError, fallback: string, codes: Record<string, string> = {}) {
  if (!error) return;
  throw new Error(
    error.code && codes[error.code]
      ? codes[error.code]!
      : error.code === "P0001"
        ? error.message
        : fallback,
  );
}
const OWNER = "Bu amalni faqat do‘kon egasi bajara oladi";
const clean = (q: string | undefined) =>
  (q ?? "")
    .replace(/[,()%*\\"]/g, " ")
    .trim()
    .slice(0, 80);

let member: Membership | null = null;
// The first call after sign-in opens the user's shop, or joins the one that added their email.
async function membership(fresh = false) {
  if (member && !fresh) return member;
  const { data, error } = await supabase.rpc("ensure_shop");
  if (error || !data) throw new Error("Do‘kon ochilmadi. Qayta kirib ko‘ring.");
  return (member = data as unknown as Membership);
}
export function forgetShop() {
  member = null;
}

type ProductRow = {
  id: string;
  name: string;
  sku: string;
  category: string;
  price: number;
  stock: number;
  created_at: string;
  product_costs?: { cost: number } | { cost: number }[] | null;
};
const toProduct = (p: ProductRow): Product => {
  const c = Array.isArray(p.product_costs) ? p.product_costs[0] : p.product_costs;
  return {
    id: p.id,
    name: p.name,
    sku: p.sku,
    category: p.category,
    price: Number(p.price),
    stock: p.stock,
    created_at: p.created_at,
    cost: Number(c?.cost ?? 0),
  };
};
const PRODUCT = "id,name,sku,category,price,stock,created_at,product_costs(cost)";

export async function getShop({
  data,
}: {
  data: { view: View; q?: string; filter?: string; page?: number; sort?: string };
}) {
  const m = await membership(),
    q = clean(data.q),
    start = (Math.max(1, Math.floor(data.page ?? 1)) - 1) * 12;
  const [sum, shop] = await Promise.all([
    supabase.rpc("shop_summary"),
    supabase
      .from("shops")
      .select("name,phone,address,dark,auto_dark,sms_connected")
      .eq("id", m.shop_id)
      .single(),
  ]);
  check(sum.error, "Ma’lumotlar yuklanmadi");
  check(shop.error, "Do‘kon yuklanmadi");
  let products: Product[] = [],
    loans: Loan[] = [],
    customers: CustomerSummary[] = [],
    count = 0,
    overdueCustomers = 0;
  if (data.view === "inventory") {
    let query = supabase.from("products").select(PRODUCT, { count: "exact" });
    if (q) query = query.or(`name.ilike.%${q}%,sku.ilike.%${q}%`);
    if (data.filter === "low") query = query.gte("stock", 1).lte("stock", 3);
    if (data.filter === "empty") query = query.eq("stock", 0);
    const list = await query
      .order("created_at", { ascending: false })
      .order("id")
      .range(start, start + 11);
    check(list.error, "Mahsulotlar yuklanmadi");
    products = ((list.data ?? []) as unknown as ProductRow[]).map(toProduct);
    count = list.count ?? 0;
  }
  if (data.view === "customers") {
    // One row per customer, read from the customers table with each one's purchases and debt added up.
    const list = await supabase.rpc("shop_customers", {
      p_q: q,
      p_overdue: data.filter === "overdue",
      p_sort: data.sort ?? "due",
      p_offset: start,
    });
    check(list.error, "Mijozlar yuklanmadi");
    const page = list.data as unknown as {
      count: number;
      overdue: number;
      rows: CustomerSummary[];
    };
    customers = page.rows;
    count = page.count;
    overdueCustomers = page.overdue;
  }
  if (data.view === "dashboard" || data.view === "loans") {
    const list = await supabase.rpc("shop_sales", {
      p_q: q,
      p_overdue: data.view === "dashboard" || data.filter === "overdue",
      p_sort: data.sort ?? "due",
      p_offset: start,
    });
    check(list.error, "Sotuvlar yuklanmadi");
    const page = list.data as unknown as { count: number; rows: Loan[] };
    loans = page.rows;
    count = page.count;
  }
  const s = shop.data!;
  const settings: ShopSettings = {
    name: s.name,
    phone: s.phone,
    address: s.address,
    currency: "UZS",
    dark: s.dark,
    autoDark: s.auto_dark,
  };
  return {
    summary: { ...emptySummary, ...(sum.data as unknown as Summary) },
    settings,
    products,
    customers,
    overdueCustomers,
    loans,
    count,
    email: m.email,
    role: m.role === "superadmin" ? ("owner" as const) : ("seller" as const),
    seller: m.name || m.email,
    accountRole: m.role,
    smsConnected: s.sms_connected,
  };
}
export async function saveProduct({ data }: { data: z.input<typeof productSchema> }) {
  const p = productSchema.parse(data),
    m = await membership();
  const fields = { name: p.name, sku: p.sku, category: p.category, price: p.price };
  const saved = p.id
    ? await supabase.from("products").update(fields).eq("id", p.id).select("id")
    : await supabase
        .from("products")
        .insert({ ...fields, stock: p.stock, shop_id: m.shop_id })
        .select("id");
  check(saved.error, "Mahsulot saqlanmadi", {
    "23505": "Bu artikul allaqachon mavjud",
    "42501": OWNER,
  });
  const id = saved.data?.[0]?.id;
  if (!id) throw new Error(p.id ? OWNER : "Mahsulot saqlanmadi");
  const cost = await supabase
    .from("product_costs")
    .upsert({ product_id: id, shop_id: m.shop_id, cost: p.cost }, { onConflict: "product_id" });
  check(cost.error, "Kelgan narx saqlanmadi");
  return { id };
}
export async function saveCustomer({ data }: { data: z.input<typeof customerSchema> }) {
  const c = customerSchema.parse(data),
    m = await membership(),
    phone = normalizePhone(c.phone);
  if (!phone) throw new Error("Telefon raqamini tekshiring");
  const fields = { name: c.name, phone, address: c.address };
  const saved = c.id
    ? await supabase.from("customers").update(fields).eq("id", c.id).select("id")
    : await supabase
        .from("customers")
        .insert({ ...fields, shop_id: m.shop_id })
        .select("id");
  check(saved.error, "Mijoz saqlanmadi");
  const id = saved.data?.[0]?.id;
  if (!id) throw new Error("Mijoz topilmadi");
  return { id };
}
export async function deleteItem({
  data,
}: {
  data: { kind: "products" | "customers"; id: string };
}) {
  const gone = await supabase.from(data.kind).delete().eq("id", data.id).select("id");
  check(gone.error, "Yozuv o‘chirilmadi", {
    "23503": "Sotuvga bog‘langan yozuvni o‘chirib bo‘lmaydi",
  });
  if (!gone.data?.length) throw new Error(OWNER);
  return { ok: true };
}
export async function receiveStock({ data }: { data: { id: string; quantity: number } }) {
  const { error } = await supabase.rpc("receive_stock", {
    p_product: data.id,
    p_quantity: data.quantity,
  });
  check(error, "Kirim saqlanmadi");
  return { ok: true };
}
export async function findOptions({
  data,
}: {
  data: { kind: "products" | "customers"; q: string };
}) {
  const q = clean(data.q);
  if (data.kind === "products") {
    let query = supabase.from("products").select(PRODUCT).gt("stock", 0);
    if (q) query = query.ilike("name", `%${q}%`);
    const list = await query.order("name").limit(30);
    check(list.error, "Mahsulotlar yuklanmadi");
    return {
      products: ((list.data ?? []) as unknown as ProductRow[]).map(toProduct),
      customers: [] as Customer[],
    };
  }
  let query = supabase.from("customers").select("id,name,phone,address,created_at");
  if (q) query = query.ilike("name", `%${q}%`);
  const list = await query.order("name").limit(30);
  check(list.error, "Mijozlar yuklanmadi");
  return { products: [] as Product[], customers: (list.data ?? []) as Customer[] };
}
export async function saveSettings({ data }: { data: z.input<typeof settingsSchema> }) {
  const s = settingsSchema.parse(data),
    m = await membership();
  const saved = await supabase
    .from("shops")
    .update({
      name: s.name,
      phone: s.phone,
      address: s.address,
      dark: s.dark,
      auto_dark: s.autoDark,
    })
    .eq("id", m.shop_id)
    .select("id");
  check(saved.error, "Sozlamalar saqlanmadi");
  if (!saved.data?.length) throw new Error(OWNER);
  return { ok: true };
}
async function loadSale(id: string): Promise<Loan> {
  const { data: l, error } = await supabase
    .from("sales")
    .select(
      "*, customers(name,phone,address), sale_items(product_id,product_name,quantity,list_price,unit_price,position), sale_installments(id,sequence,due_date,amount,paid)",
    )
    .eq("id", id)
    .single();
  if (error || !l)
    throw new Error("Sotuv saqlandi, lekin cheki ochilmadi. Mijozlar bo‘limidan qarang.");
  const items = [...l.sale_items].sort((a, b) => a.position - b.position),
    first = items[0];
  return {
    id: l.id,
    customer_id: l.customer_id,
    product_id: first?.product_id ?? "",
    product_name: l.product_name,
    quantity: l.quantity,
    total: Number(l.total),
    paid: Number(l.paid),
    initial_paid: Number(l.initial_paid),
    remaining: l.cancelled_at ? 0 : Number(l.total) - Number(l.paid),
    months: l.months,
    payment_plan: "monthly",
    sale_type: l.sale_type,
    list_price: first ? Number(first.list_price) : null,
    unit_price: first ? Number(first.unit_price) : null,
    cancelled_at: l.cancelled_at,
    refunded: Number(l.refunded),
    sold_by_name: l.sold_by_name,
    created_at: l.created_at,
    due_date: l.due_date,
    customers: l.customers,
    sale_items: items.map((i) => ({
      product_id: i.product_id,
      product_name: i.product_name,
      quantity: i.quantity,
      list_price: Number(i.list_price),
      unit_price: Number(i.unit_price),
    })),
    sale_installments: [...l.sale_installments]
      .sort((a, b) => a.sequence - b.sequence)
      .map((p) => ({
        id: p.id,
        loan_id: l.id,
        sequence: p.sequence,
        due_date: p.due_date,
        amount: Number(p.amount),
        paid: Number(p.paid),
        sms_sent_at: null,
        sms_status: "",
      })),
  };
}
export async function createSale({ data }: { data: z.input<typeof saleSchema> }) {
  const d = saleSchema.parse(data);
  const { error } = await supabase.rpc("create_sale", {
    p_id: d.id,
    p_name: d.name,
    p_phone: d.phone,
    p_address: d.address,
    p_items: d.items,
    p_type: d.type,
    p_down: d.down,
    p_months: d.months,
    p_due: d.type === "cash" ? todayISO() : d.due,
  });
  check(error, "Sotuv saqlanmadi. Qayta urinib ko‘ring.");
  return loadSale(d.id);
}
export async function receivePayment({ data }: { data: z.input<typeof paymentSchema> }) {
  const d = paymentSchema.parse(data);
  const paid = await supabase.rpc("receive_payment", {
    p_sale: d.loanId,
    p_amount: d.amount,
    p_method: d.method,
    p_note: d.note,
  });
  check(paid.error, "To‘lov saqlanmadi");
  return { remaining: Number(paid.data ?? 0) };
}
export async function cancelSale({ data }: { data: { id: string } }) {
  const gone = await supabase.rpc("cancel_sale", { p_sale: data.id });
  check(gone.error, "Sotuv bekor qilinmadi");
  return { refunded: Number(gone.data ?? 0) };
}
export async function getReport({ data }: { data: z.input<typeof periodSchema> }): Promise<Report> {
  const d = periodSchema.parse(data),
    r = await supabase.rpc("shop_report", { p_from: d.from, p_to: d.to });
  check(r.error, "Hisobot yuklanmadi");
  return r.data as unknown as Report;
}
export async function getReportRows({
  data,
}: {
  data: { from: string; to: string; offset: number };
}) {
  periodSchema.parse(data);
  const r = await supabase.rpc("shop_report_rows", {
    p_from: data.from,
    p_to: data.to,
    p_offset: data.offset,
  });
  check(r.error, "Hisobot yuklanmadi");
  return r.data as unknown as ReportRow[];
}
export async function getMembers(): Promise<Member[]> {
  const [{ data: session }, list] = await Promise.all([
    supabase.auth.getSession(),
    supabase.from("shop_members").select("id,name,email,role,user_id").order("created_at"),
  ]);
  check(list.error, "Xodimlar yuklanmadi");
  const uid = session.session?.user.id;
  return (list.data ?? []).map((m) => ({
    id: m.id,
    name: m.name || m.email,
    email: m.email,
    role: m.role as MemberRole,
    joined: !!m.user_id,
    you: !!uid && m.user_id === uid,
  }));
}
export async function addMember({ data }: { data: z.input<typeof memberSchema> }) {
  const v = memberSchema.parse(data),
    m = await membership();
  const saved = await supabase
    .from("shop_members")
    .insert({ shop_id: m.shop_id, email: v.email, name: v.name })
    .select("id");
  check(saved.error, "Xodim qo‘shilmadi", {
    "23505": "Bu email allaqachon qo‘shilgan",
    "42501": OWNER,
  });
  const id = saved.data?.[0]?.id;
  if (!id) throw new Error(OWNER);
  return { id };
}
export async function promoteMember({ data }: { data: { id: string } }) {
  const saved = await supabase
    .from("shop_members")
    .update({ role: "superadmin" })
    .eq("id", data.id)
    .select("id");
  check(saved.error, "Rol o‘zgarmadi");
  if (!saved.data?.length) throw new Error(OWNER);
  return { ok: true };
}
export async function removeMember({ data }: { data: { id: string } }) {
  const gone = await supabase.from("shop_members").delete().eq("id", data.id).select("id");
  check(gone.error, "Xodim olib tashlanmadi");
  if (!gone.data?.length) throw new Error(OWNER);
  return { ok: true };
}
