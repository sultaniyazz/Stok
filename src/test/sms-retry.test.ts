import { describe, it, expect, vi, beforeEach } from "vitest";

type Log = {
  shop_id: string;
  key: string;
  status: string;
  at: string;
  error: string | null;
  message: string;
};
const store = vi.hoisted(() => ({ logs: [] as Log[], sent: [] as string[], sendOk: true }));

// A tiny stand-in for the Supabase admin client: just enough of the query builder for the reminder run.
vi.mock("@/integrations/supabase/client.server", () => {
  const settingsRow = {
    shop_id: "s1",
    eskiz_email: "a@b.uz",
    eskiz_password_enc: "x",
    token_enc: "x",
    token_at: new Date().toISOString(),
    sender: "4546",
    automation: {
      enabled: true,
      daysBefore: [0],
      sendTime: "00:00",
      overdueEvery: 0,
      minBalance: 0,
      template: "{mijoz} {summa}",
    },
  };
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tashkent" }).format(new Date());
  const parts = [
    {
      id: "p1",
      sale_id: "11111111-1111-4111-8111-111111111111",
      customer: "Ali",
      phone: "+998901234567",
      product: "TV",
      shop: "Do‘kon",
      amount: 100,
      due: today,
    },
  ];
  const query = (table: string) => {
    const filters: [string, unknown][] = [];
    let action: "select" | "insert" | "update" = "select";
    let payload: Partial<Log> = {};
    let single = false;
    const run = (): { data: unknown; error: { code: string } | null } => {
      if (table === "sms_settings") return { data: [settingsRow], error: null };
      const match = (l: Log) =>
        filters.every(([k, v]) => (l as unknown as Record<string, unknown>)[k] === v);
      if (action === "insert") {
        const l = payload as Log;
        if (store.logs.some((x) => x.shop_id === l.shop_id && x.key === l.key))
          return { data: null, error: { code: "23505" } };
        store.logs.push({ ...l });
        return { data: null, error: null };
      }
      if (action === "update") {
        const hit = store.logs.filter(match);
        hit.forEach((l) => Object.assign(l, payload));
        return { data: hit.map(() => ({ id: 1 })), error: null };
      }
      const hit = store.logs.filter(match);
      return { data: single ? (hit[0] ?? null) : hit, error: null };
    };
    const q: Record<string, unknown> = {
      select: () => q,
      neq: () => q,
      order: () => q,
      limit: () => q,
      eq: (k: string, v: unknown) => {
        filters.push([k, v]);
        return q;
      },
      insert: (p: Partial<Log>) => {
        action = "insert";
        payload = p;
        return q;
      },
      update: (p: Partial<Log>) => {
        action = "update";
        payload = p;
        return q;
      },
      maybeSingle: () => {
        single = true;
        return q;
      },
      then: (ok: (v: unknown) => unknown) => Promise.resolve(run()).then(ok),
    };
    return q;
  };
  return { supabaseAdmin: { from: query, rpc: async () => ({ data: parts, error: null }) } };
});
vi.mock("../lib/eskiz.server", () => ({
  seal: async (v: string) => v,
  unseal: async (v: string) => v,
  eskizLogin: async () => ({ token: "t" }),
  eskizBalance: async () => 1_000_000,
  eskizSend: async (_t: string, phone: string) => {
    store.sent.push(phone);
    return store.sendOk ? { ok: true } : { ok: false, status: 500, error: "Eskiz xatosi" };
  },
}));

import { runReminders } from "../lib/sms-cloud.server";

describe("Reminders are retried after a failure", () => {
  beforeEach(() => {
    store.logs.length = 0;
    store.sent.length = 0;
    store.sendOk = true;
  });

  it("sends once and does not repeat an accepted message", async () => {
    expect(await runReminders()).toBe(1);
    expect(await runReminders()).toBe(0);
    expect(store.sent).toHaveLength(1);
  });
  it("sends a failed message again on the next run", async () => {
    store.sendOk = false;
    expect(await runReminders()).toBe(0);
    expect(store.logs[0]?.status).toBe("failed");
    store.sendOk = true;
    expect(await runReminders()).toBe(1);
    expect(store.logs[0]?.status).toBe("accepted");
    expect(store.sent).toHaveLength(2);
  });
  it("sends again when a line has been stuck on sending for a long time", async () => {
    await runReminders();
    Object.assign(store.logs[0]!, {
      status: "sending",
      at: new Date(Date.now() - 60 * 60_000).toISOString(),
    });
    expect(await runReminders()).toBe(1);
    expect(store.logs[0]?.status).toBe("accepted");
  });
  it("leaves a line that has only just started sending alone", async () => {
    await runReminders();
    Object.assign(store.logs[0]!, { status: "sending", at: new Date().toISOString() });
    expect(await runReminders()).toBe(0);
    expect(store.sent).toHaveLength(1);
  });
});
