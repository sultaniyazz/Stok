import { z } from "zod";
import type { ShopRows } from "./shop-rows";
export type Product = ShopRows["products"]["Row"];
export type Customer = ShopRows["customers"]["Row"];
export type Loan = ShopRows["loans"]["Row"] & {
  customers: { name: string; phone: string; address?: string } | null;
  sale_installments?: ShopRows["sale_installments"]["Row"][];
  sale_items?: SaleItem[];
  sms_log?: { status: string; error: string | null; at: string } | null;
};
// One line of a sale. The purchase cost is never part of it: profit comes only from owner-checked reports.
export type SaleItem = {
  product_id: string;
  product_name: string;
  quantity: number;
  list_price: number;
  unit_price: number;
};
// One row of the customers list: the person, what they bought in total, what they still owe, and their purchases (newest open ones first).
export type CustomerSummary = Customer & {
  sales_count: number;
  total: number;
  paid: number;
  debt: number;
  overdue_amount: number;
  next_due: string | null;
  sales: Loan[];
};
export type Role = "owner" | "seller";
export type MemberRole = "admin" | "superadmin";
export type Member = {
  id: string;
  name: string;
  email: string;
  joined: boolean;
  role: MemberRole;
  you?: boolean;
};
export type Report = {
  sales_count: number;
  sales_total: number;
  cost_total: number;
  profit: number;
  debt: number;
  cancelled_count: number;
  refunded: number;
  collected: number;
  sellers: { name: string; count: number; total: number; profit: number }[];
};
export type ReportRow = {
  id: string;
  created_at: string;
  customer: string;
  phone: string;
  items: string;
  sale_type: string;
  total: number;
  paid: number;
  cost: number;
  seller: string;
  cancelled: boolean;
  refunded: number;
};
export type ShopSettings = ShopRows["shop_settings"]["Row"];
export type View = "dashboard" | "inventory" | "customers" | "loans" | "reports" | "settings";
export type Summary = {
  products: number;
  units: number;
  inventory_value: number;
  customers: number;
  debt: number;
  active: number;
  overdue: number;
  overdue_amount: number;
  today_total: number;
  today_count: number;
  low_stock: number;
  daily: { payment_day: string; amount: number }[];
  profit_today: number | null;
  profit_month: number | null;
};
export const emptySummary: Summary = {
  products: 0,
  units: 0,
  inventory_value: 0,
  customers: 0,
  debt: 0,
  active: 0,
  overdue: 0,
  overdue_amount: 0,
  today_total: 0,
  today_count: 0,
  low_stock: 0,
  daily: [],
  profit_today: null,
  profit_month: null,
};
export const money = (n: number) =>
  `${Math.trunc(Number.isFinite(n) ? n : 0)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ")} so‘m`;
export const integer = z.coerce.number().int().min(0).max(1_000_000_000_000);
export const productSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(160),
  sku: z.string().trim().min(1).max(80),
  category: z.string().trim().max(80),
  cost: integer,
  price: integer.refine((v) => v > 0, "Sotish narxi noldan katta bo‘lishi kerak"),
  stock: integer.max(1_000_000),
});
export const customerSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(160),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s()-]{9,25}$/, "Telefon raqamini tekshiring"),
  address: z.string().trim().max(240),
});
export const paymentSchema = z.object({
  loanId: z.string().uuid(),
  amount: integer.refine((n) => n > 0),
  method: z.enum(["Naqd", "Karta", "Bank o‘tkazmasi"]),
  note: z.string().trim().max(500),
});
export function validateLoan(stock: number, price: number, quantity: number, down: number) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > stock)
    throw new Error("Omborda yetarli mahsulot yo‘q");
  if (!Number.isInteger(down) || down < 0 || down > price * quantity)
    throw new Error("Boshlang‘ich to‘lov jami summadan oshmasligi kerak");
  return { total: price * quantity, remaining: price * quantity - down, stock: stock - quantity };
}
export function validatePayment(total: number, paid: number, amount: number) {
  if (!Number.isInteger(amount) || amount <= 0 || amount > total - paid)
    throw new Error("To‘lov qolgan qarzdan oshmasligi kerak");
  return total - paid - amount;
}
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => !Number.isNaN(Date.parse(s)));
export const periodSchema = z
  .object({ from: day, to: day })
  .refine(
    (p) => p.to >= p.from && Date.parse(p.to) - Date.parse(p.from) <= 366 * 86_400_000,
    "Davrni tekshiring: ko‘pi bilan bir yil",
  );
export const memberSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().toLowerCase().email("Email manzilini tekshiring").max(254),
});
export const settingsSchema = z.object({
  name: z.string().trim().min(1).max(100),
  phone: z.string().trim().max(30),
  address: z.string().trim().max(240),
  currency: z.literal("UZS"),
  dark: z.boolean(),
  autoDark: z.boolean(),
});
// Sales and payments made from the owner's own account carry no seller name.
export const sellerName = (name: string | null | undefined) => name || "Do‘kon egasi";
export const todayISO = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tashkent",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
// When a sale was made, in the shop's own time: 17.12.2026 02:52.
export const saleDateTime = (iso: string) => {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Tashkent",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return `${p["day"]}.${p["month"]}.${p["year"]} ${p["hour"]}:${p["minute"]}`;
};
export const loanStatus = (l: { total: number; paid: number; due_date: string }, today: string) =>
  l.paid >= l.total
    ? "Yopilgan"
    : l.due_date < today
      ? "Kechikkan"
      : l.due_date === today
        ? "Bugun"
        : "Rejada";
export const titles: Record<View, string> = {
  dashboard: "Bosh sahifa",
  inventory: "Ombor",
  customers: "Mijozlar",
  loans: "Sotuv",
  reports: "Hisobotlar",
  settings: "Sozlamalar",
};
export const routeHead = (title: string) => ({
  meta: [
    { title: `${title} · STOK` },
    {
      name: "description",
      content: "Ombor, mijozlar va nasiya to‘lovlarini bir joyda boshqaring.",
    },
    { property: "og:title", content: `${title} · DO‘KON B2` },
    { property: "og:description", content: "Do‘koningiz uchun sodda va ishonchli boshqaruv." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ],
});
