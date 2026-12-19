import { z } from "zod";
import { customerSchema, integer, todayISO } from "./shop";
import { smsPhone } from "./sms";
// Only a real Uzbek number (998 + 9 digits, with or without the leading +) is accepted; anything else gives null.
export const normalizePhone = (phone: string): string | null => {
  const full = smsPhone(phone);
  return full ? `+${full}` : null;
};
export const saleSchema = z
  .object({
    id: z.string().uuid(),
    name: customerSchema.shape.name,
    phone: z.string().transform((v, c) => {
      const phone = normalizePhone(v);
      if (!phone) {
        c.addIssue({ code: "custom", message: "Telefon raqamini tekshiring" });
        return z.NEVER;
      }
      return phone;
    }),
    address: z.string().trim().min(1, "Manzilni kiriting").max(240),
    items: z
      .array(
        z.object({
          productId: z.string().uuid(),
          quantity: integer.min(1).max(1_000_000),
          price: integer.optional(),
        }),
      )
      .min(1, "Savatga kamida bitta mahsulot qo‘shing")
      .max(50),
    type: z.enum(["cash", "installment"]),
    down: integer,
    months: z.number().int().min(1).max(60),
    due: z.string(),
    plan: z.literal("monthly"),
  })
  .superRefine((v, c) => {
    if (
      v.type === "installment" &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(v.due) || Number.isNaN(Date.parse(v.due)) || v.due <= todayISO())
    )
      c.addIssue({ code: "custom", path: ["due"], message: "Kelajakdagi to‘lov sanasini tanlang" });
    if (new Set(v.items.map((i) => i.productId)).size !== v.items.length)
      c.addIssue({
        code: "custom",
        path: ["items"],
        message: "Bir mahsulot savatda ikki marta turibdi",
      });
  });
// One sale can hold several products; its total is the sum of every line at the price actually charged.
export const cartTotal = (lines: { price: number; quantity: number }[]) =>
  lines.reduce((n, l) => n + l.price * l.quantity, 0);
// A bonus is a product given free inside a sale: its line is charged at 0 and every receipt names it.
export const isBonus = (unit: number | null | undefined) => unit === 0;
export const cartName = (names: string[]) =>
  names.length ? `${names[0]}${names.length > 1 ? ` +${names.length - 1} ta` : ""}` : "";
export function installmentPlan(total: number, down: number, months: number, firstDue: string) {
  if (
    !Number.isSafeInteger(total) ||
    !Number.isSafeInteger(down) ||
    down < 0 ||
    down >= total ||
    !Number.isInteger(months) ||
    months < 1 ||
    months > 60 ||
    !/^\d{4}-\d{2}-\d{2}$/.test(firstDue)
  )
    return [];
  const date = new Date(`${firstDue}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return [];
  const n = Math.min(months, total - down),
    base = Math.floor((total - down) / n),
    extra = (total - down) % n;
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + i, 1));
    const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
    d.setUTCDate(Math.min(date.getUTCDate(), last));
    return {
      sequence: i + 1,
      due_date: d.toISOString().slice(0, 10),
      amount: base + (i < extra ? 1 : 0),
    };
  });
}
// A sale may be made at a negotiated price; when it differs from the listed one, screens show the difference separately.
export function priceChange(
  list: number | null | undefined,
  unit: number | null | undefined,
  quantity: number,
) {
  if (!list || !unit || list === unit) return null;
  return {
    list,
    unit,
    diff: Math.abs(list - unit) * quantity,
    label: unit < list ? "Chegirma" : "Ustama",
  } as const;
}
export function paymentState(total: number, paid: number, due: string, today: string) {
  if (paid >= total) return "To‘liq to‘langan";
  if (due < today) return "Kechikkan";
  if (due === today) return "Bugun to‘lov";
  const next = new Date(`${today}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10) === due ? "1 kun qoldi" : "Bo‘lib to‘lash";
}
export type DueLevel = "done" | "late" | "soon" | "near" | "ok";
export const sortOptions = [
  ["due", "To‘lov muddati yaqin"],
  ["new", "Eng so‘nggi"],
  ["total", "Eng katta xarid"],
  ["debt", "Eng katta qarz"],
] as const;
export function dueInfo(
  total: number,
  paid: number,
  due: string,
  today: string,
): { level: DueLevel; days: number; label: string } {
  if (paid >= total) return { level: "done", days: 0, label: "To‘liq to‘langan" };
  const days = Math.round(
    (Date.parse(`${due}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000,
  );
  if (days < 0) return { level: "late", days, label: `${-days} kun kechikdi` };
  if (days === 0) return { level: "soon", days, label: "Bugun to‘lov" };
  return {
    level: days <= 3 ? "soon" : days <= 7 ? "near" : "ok",
    days,
    label: `${days} kun qoldi`,
  };
}
// A payment closes the oldest unpaid month first; the rest moves on to the next one. For every month: paid before, taken now, still owed after.
export function paymentSplit(
  plan: { sequence: number; due_date: string; amount: number; paid: number }[],
  amount: number,
) {
  let rest = Math.max(0, Math.trunc(Number.isFinite(amount) ? amount : 0));
  return [...plan]
    .sort((a, b) => a.sequence - b.sequence)
    .map((p) => {
      const pay = Math.min(rest, Math.max(0, p.amount - p.paid));
      rest -= pay;
      return {
        sequence: p.sequence,
        due_date: p.due_date,
        amount: p.amount,
        paid: p.paid,
        pay,
        left: p.amount - p.paid - pay,
      };
    });
}
// Months whose due date has passed and that are still not fully paid, with the money they still owe.
export function lateMonths(
  plan: { sequence: number; due_date: string; amount: number; paid: number }[],
  today: string,
) {
  const rows = [...plan]
    .sort((a, b) => a.sequence - b.sequence)
    .filter((p) => p.paid < p.amount && p.due_date < today);
  return {
    months: rows.map((r) => r.sequence),
    amount: rows.reduce((n, r) => n + r.amount - r.paid, 0),
  };
}
// What a payment note says when the seller leaves it empty: the month or months the money went to.
export function paymentMonths(
  plan: { sequence: number; due_date: string; amount: number; paid: number }[],
  amount: number,
) {
  const hit = paymentSplit(plan, amount).filter((r) => r.pay > 0),
    first = hit[0],
    last = hit[hit.length - 1];
  if (!first || !last) return "";
  return first.sequence === last.sequence
    ? `${first.sequence}-oy uchun${last.left > 0 ? " (qisman)" : ""}`
    : `${first.sequence}–${last.sequence}-oylar uchun${last.left > 0 ? ` (${last.sequence}-oy qisman)` : ""}`;
}
