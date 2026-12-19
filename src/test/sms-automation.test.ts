import { describe, it, expect } from "vitest";
import {
  automationSchema,
  defaultAutomation,
  mergeReminders,
  reminderKey,
  renderReminder,
  tashkentClock,
  type Reminder,
} from "../lib/sms-automation";
const row: Reminder = {
  id: "part-1",
  loanId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  phone: "998901234567",
  customer: "Ali",
  product: "Telefon",
  shop: "Do‘kon",
  amount: 100000,
  due: "2026-12-20",
  cancelled: false,
};
const c = { ...defaultAutomation, enabled: true };
describe("SMS avtomatlashtirish qoidalari", () => {
  it("Toshkent vaqtini qo‘llaydi", () =>
    expect(tashkentClock(new Date("2026-12-18T20:30:00Z"))).toEqual({
      day: "2026-12-19",
      time: "01:30",
    }));
  it("belgilangan soatdan oldin yubormaydi", () =>
    expect(reminderKey(row, c, new Date("2026-12-19T03:59:00Z"))).toBeNull());
  it("bir kun oldin soat 9 da yuboradi", () =>
    expect(reminderKey(row, c, new Date("2026-12-19T04:00:00Z"))).toBe(
      "part-1:2026-12-20:2026-12-19",
    ));
  it("bir nechta oldingi kunlarni qo‘llaydi", () =>
    expect(
      reminderKey(row, { ...c, daysBefore: [3, 1, 0] }, new Date("2026-12-17T04:00:00Z")),
    ).not.toBeNull());
  it("belgilanmagan kunda yubormaydi", () =>
    expect(reminderKey(row, c, new Date("2026-12-18T04:00:00Z"))).toBeNull());
  it("to‘lov kuni 0 bilan belgilanadi", () =>
    expect(
      reminderKey(row, { ...c, daysBefore: [0] }, new Date("2026-12-20T04:00:00Z")),
    ).not.toBeNull());
  it("o‘chirilganda yubormaydi", () =>
    expect(
      reminderKey(row, { ...c, enabled: false }, new Date("2026-12-19T04:00:00Z")),
    ).toBeNull());
  it("bekor qilingan sotuvga yubormaydi", () =>
    expect(
      reminderKey({ ...row, cancelled: true }, c, new Date("2026-12-19T04:00:00Z")),
    ).toBeNull());
  it("to‘langan to‘lovga yubormaydi", () =>
    expect(reminderKey({ ...row, amount: 0 }, c, new Date("2026-12-19T04:00:00Z"))).toBeNull());
  it("kechikkan eslatma 0 bo‘lsa yubormaydi", () =>
    expect(reminderKey(row, c, new Date("2026-12-21T04:00:00Z"))).toBeNull());
  it("kechikkan eslatmani belgilangan davrda yuboradi", () => {
    expect(
      reminderKey(row, { ...c, overdueEvery: 2 }, new Date("2026-12-22T04:00:00Z")),
    ).not.toBeNull();
    expect(
      reminderKey(row, { ...c, overdueEvery: 2 }, new Date("2026-12-21T04:00:00Z")),
    ).toBeNull();
  });
  it("bir kun uchun bir xil kalit beradi", () =>
    expect(reminderKey(row, c, new Date("2026-12-19T05:00:00Z"))).toBe(
      reminderKey(row, c, new Date("2026-12-19T10:00:00Z")),
    ));
  it("kun, vaqt va balans chegaralarini tekshiradi", () => {
    expect(automationSchema.safeParse({ ...c, sendTime: "25:00" }).success).toBe(false);
    expect(automationSchema.safeParse({ ...c, daysBefore: [61] }).success).toBe(false);
    expect(automationSchema.safeParse({ ...c, minBalance: -1 }).success).toBe(false);
  });
  it("matnni to‘lov ma’lumotlaridan to‘ldiradi", () =>
    expect(renderReminder(row, c)).toBe(
      "Hurmatli Ali, Telefon uchun 100 000 so'm to'lov muddati 20.12.2026. - Do'kon",
    ));
});
describe("Bir mijozning eslatmalarini birlashtirish", () => {
  const part = (
    id: string,
    due: string,
    amount: number,
    phone = "998901234567",
    product = "Telefon",
  ): { p: Reminder; key: string } => ({
    p: { ...row, id, due, amount, phone, product },
    key: `${id}:${due}:2026-12-22`,
  });
  it("bitta mijozning bir nechta oyini bitta xabarga jamlaydi", () => {
    const out = mergeReminders([part("a", "2026-11-20", 100), part("b", "2026-12-20", 150)]);
    expect(out).toHaveLength(1);
    expect(out[0]!.p.amount).toBe(250);
    expect(out[0]!.p.due).toBe("2026-11-20");
    expect(out[0]!.key).toBe("a:2026-11-20:2026-12-22+1");
  });
  it("har xil mijozlarni alohida qoldiradi", () =>
    expect(
      mergeReminders([part("a", "2026-11-20", 100), part("b", "2026-11-20", 100, "998907654321")]),
    ).toHaveLength(2));
  it("yakka eslatmani o‘zgartirmaydi", () => {
    const one = part("a", "2026-11-20", 100);
    expect(mergeReminders([one])).toEqual([one]);
  });
  it("mahsulot nomlarini takrorlamay birlashtiradi", () =>
    expect(
      mergeReminders([
        part("a", "2026-11-20", 1, "998901234567", "TV"),
        part("b", "2026-11-21", 1, "998901234567", "TV"),
        part("c", "2026-11-22", 1, "998901234567", "Fen"),
      ])[0]!.p.product,
    ).toBe("TV, Fen"));
});
