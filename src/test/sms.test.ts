import { describe, it, expect } from "vitest";
import { smsPhone } from "../lib/sms";
import { installmentPlan, paymentSplit } from "../lib/sales";
describe("sms", () => {
  it("turns Uzbek numbers into the 998XXXXXXXXX form and rejects others", () => {
    expect(smsPhone("+998 90 555 10 20")).toBe("998905551020");
    expect(smsPhone("90 555 10 20")).toBe("998905551020");
    expect(smsPhone("+1 555 123 4567")).toBeNull();
    expect(smsPhone("12345")).toBeNull();
  });
});
describe("nasiya rejasi", () => {
  it("qarzni oylarga teng bo‘ladi, qoldiq birinchi oylarga qo‘shiladi", () => {
    expect(installmentPlan(1000, 0, 3, "2027-01-31").map((p) => [p.due_date, p.amount])).toEqual([
      ["2027-01-31", 334],
      ["2027-02-28", 333],
      ["2027-03-31", 333],
    ]);
  });
  it("to‘lov avval eng eski ochiq oyni yopadi", () => {
    const plan = [
      { sequence: 1, due_date: "2027-01-10", amount: 300, paid: 100 },
      { sequence: 2, due_date: "2027-02-10", amount: 300, paid: 0 },
    ];
    expect(paymentSplit(plan, 250).map((p) => p.pay)).toEqual([200, 50]);
  });
});
