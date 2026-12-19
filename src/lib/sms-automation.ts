import { z } from "zod";
export const automationSchema = z.object({
  enabled: z.boolean(),
  daysBefore: z
    .array(z.number().int().min(0).max(60))
    .min(1)
    .max(10)
    .transform((v) => [...new Set(v)].sort((a, b) => b - a)),
  sendTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  overdueEvery: z.number().int().min(0).max(30),
  minBalance: z.number().min(0).max(1e12),
  template: z.string().trim().min(1).max(600),
});
export type Automation = z.infer<typeof automationSchema>;
export const defaultAutomation: Automation = {
  enabled: false,
  daysBefore: [1],
  sendTime: "09:00",
  overdueEvery: 0,
  minBalance: 0,
  template: "Hurmatli {mijoz}, {mahsulot} uchun {summa} so'm to'lov muddati {sana}. - {dokon}",
};
const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine(
    (v) =>
      !Number.isNaN(Date.parse(v)) && new Date(v + "T00:00:00Z").toISOString().slice(0, 10) === v,
  );
export const reminderSchema = z.object({
  id: z.string().min(1).max(100),
  loanId: z.string().uuid(),
  customer: z.string().max(160),
  phone: z.string().regex(/^998\d{9}$/),
  product: z.string().max(300),
  shop: z.string().max(100),
  amount: z.number().finite().min(0).max(1e12),
  due: dateSchema,
  cancelled: z.boolean(),
});
export type Reminder = z.infer<typeof reminderSchema>;
export function tashkentClock(now: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Tashkent",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value]),
  );
  return {
    day: `${parts["year"]}-${parts["month"]}-${parts["day"]}`,
    time: `${parts["hour"]}:${parts["minute"]}`,
  };
}
export function reminderKey(r: Reminder, c: Automation, now: Date): string | null {
  if (!c.enabled || r.cancelled || r.amount <= 0) return null;
  const clock = tashkentClock(now);
  if (clock.time < c.sendTime) return null;
  const days = Math.round(
    (Date.parse(r.due + "T00:00:00Z") - Date.parse(clock.day + "T00:00:00Z")) / 86400000,
  );
  if (
    !c.daysBefore.includes(days) &&
    !(days < 0 && c.overdueEvery > 0 && -days % c.overdueEvery === 0)
  )
    return null;
  return `${r.id}:${r.due}:${clock.day}`;
}
export function renderReminder(r: Reminder, c: Automation) {
  const values: Record<string, string> = {
    mijoz: r.customer,
    mahsulot: r.product,
    summa: new Intl.NumberFormat("en-US").format(Math.trunc(r.amount)).replace(/,/g, " "),
    sana: r.due.split("-").reverse().join("."),
    dokon: r.shop,
  };
  return c.template
    .replace(/\{(mijoz|mahsulot|summa|sana|dokon)\}/g, (_, k: string) => values[k] ?? "")
    .replace(/[‘’ʻ]/g, "'");
}
// One customer with several reminders due on the same run gets one text: the amounts add up and the earliest date leads.
export function mergeReminders(
  due: { p: Reminder; key: string }[],
): { p: Reminder; key: string }[] {
  const groups = new Map<string, { p: Reminder; key: string }[]>();
  for (const d of due) groups.set(d.p.phone, [...(groups.get(d.p.phone) ?? []), d]);
  return [...groups.values()].map((g) => {
    const sorted = [...g].sort(
        (a, b) => a.p.due.localeCompare(b.p.due) || a.p.id.localeCompare(b.p.id),
      ),
      first = sorted[0]!;
    if (sorted.length === 1) return first;
    const product = [...new Set(sorted.map((x) => x.p.product))].join(", ").slice(0, 300);
    return {
      key: `${first.key}+${sorted.length - 1}`,
      p: { ...first.p, product, amount: sorted.reduce((n, x) => n + x.p.amount, 0) },
    };
  });
}
