import { describe, it, expect } from "vitest";
import { normalizePhone, saleSchema } from "../lib/sales";

describe("normalizePhone", () => {
  it("accepts a real Uzbek number in any common form", () => {
    expect(normalizePhone("+998 90 123 45 67")).toBe("+998901234567");
    expect(normalizePhone("998901234567")).toBe("+998901234567");
    expect(normalizePhone("90 123 45 67")).toBe("+998901234567");
    expect(normalizePhone("(90) 123-45-67")).toBe("+998901234567");
  });
  it("rejects numbers that are not 998 + 9 digits", () => {
    expect(normalizePhone("8 90 123 45 67")).toBeNull();
    expect(normalizePhone("+1 555 123 4567")).toBeNull();
    expect(normalizePhone("12345")).toBeNull();
    expect(normalizePhone("")).toBeNull();
    expect(normalizePhone("+998 90 123 45")).toBeNull();
  });
  it("is used by the sale form schema", () => {
    const base = {
      id: crypto.randomUUID(),
      name: "Ali",
      address: "Toshkent",
      items: [{ productId: crypto.randomUUID(), quantity: 1 }],
      type: "cash",
      down: 0,
      months: 1,
      due: "",
      plan: "monthly",
    };
    expect(saleSchema.parse({ ...base, phone: "90 123 45 67" }).phone).toBe("+998901234567");
    expect(saleSchema.safeParse({ ...base, phone: "8 90 123 45 67" }).success).toBe(false);
  });
});
