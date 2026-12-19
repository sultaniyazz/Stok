// Per-shop SMS: settings, sending through Eskiz, the history, and the scheduled reminders.
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { Database, Json } from "@/integrations/supabase/types";
import {
  automationSchema,
  defaultAutomation,
  mergeReminders,
  reminderKey,
  renderReminder,
  tashkentClock,
  type Automation,
  type Reminder,
} from "./sms-automation";
import { smsPhone, type SmsConfig, type SmsResult } from "./sms";
import { eskizBalance, eskizLogin, eskizSend, seal, unseal } from "./eskiz.server";

type Settings = Database["public"]["Tables"]["sms_settings"]["Row"];
const MAX_PER_RUN = 40;
/** A history line still 'sending' after this long means the process died mid-send, so the message may be sent again. */
const STUCK_SENDING_MS = 15 * 60_000;

/** Who is calling: their shop and whether they own it. Decided by the caller's own session, never by input. */
export async function shopOf(db: SupabaseClient<Database>) {
  const [shop, owner] = await Promise.all([db.rpc("current_shop_id"), db.rpc("is_shop_owner")]);
  if (shop.error || !shop.data) throw new Error("Do‘kon topilmadi");
  return { shopId: shop.data, owner: owner.data === true };
}
async function settings(shopId: string) {
  const { data, error } = await supabaseAdmin
    .from("sms_settings")
    .select("*")
    .eq("shop_id", shopId)
    .maybeSingle();
  if (error) throw new Error("SMS sozlamalari olinmadi");
  return data;
}
const connected = (row: Settings | null): row is Settings =>
  !!row && !!row.eskiz_email && !!row.eskiz_password_enc;
const automationOf = (row: Settings | null): Automation => {
  const r = automationSchema.safeParse(row?.automation);
  return r.success ? r.data : defaultAutomation;
};

async function token(row: Settings, fresh = false): Promise<{ token: string } | { error: string }> {
  if (
    !fresh &&
    row.token_enc &&
    row.token_at &&
    Date.now() - Date.parse(row.token_at) < 25 * 86_400_000
  ) {
    try {
      return { token: await unseal(row.token_enc) };
    } catch {
      /* fall through to a new login */
    }
  }
  const login = await eskizLogin(row.eskiz_email, await unseal(row.eskiz_password_enc));
  if ("error" in login) return login;
  await supabaseAdmin
    .from("sms_settings")
    .update({ token_enc: await seal(login.token), token_at: new Date().toISOString() })
    .eq("shop_id", row.shop_id);
  return login;
}
async function deliver(row: Settings, phone: string, message: string): Promise<SmsResult> {
  let t = await token(row);
  if ("error" in t) return { ok: false, error: t.error };
  let r = await eskizSend(t.token, phone, message, row.sender);
  if (!r.ok && r.status === 401) {
    t = await token(row, true);
    if ("error" in t) return { ok: false, error: t.error };
    r = await eskizSend(t.token, phone, message, row.sender);
  }
  return r.ok ? { ok: true } : { ok: false, error: r.error };
}
type Entry = {
  key: string;
  sale_id: string | null;
  installment_id: string | null;
  phone: string;
  message: string;
};
/** Writes the history line first, so one payment never gets two reminders on the same day. */
async function logged(row: Settings, e: Entry, retry: boolean): Promise<SmsResult | "skip"> {
  const line = {
    shop_id: row.shop_id,
    ...e,
    status: "sending",
    error: null,
    at: new Date().toISOString(),
  };
  if (retry) {
    const old = await supabaseAdmin
      .from("sms_logs")
      .select("status")
      .eq("shop_id", row.shop_id)
      .eq("key", e.key)
      .maybeSingle();
    if (old.data?.status === "accepted")
      return { ok: false, error: "Bugun bu to‘lov uchun SMS allaqachon yuborilgan" };
    const { error } = await supabaseAdmin
      .from("sms_logs")
      .upsert(line, { onConflict: "shop_id,key" });
    if (error) return { ok: false, error: "SMS tarixi saqlanmadi" };
  } else {
    const { error } = await supabaseAdmin.from("sms_logs").insert(line);
    if (error) {
      if (error.code !== "23505") return { ok: false, error: "SMS tarixi saqlanmadi" };
      // The line exists: only a failed send or one stuck on 'sending' is tried again. Accepted or fresh lines are skipped.
      const old = await supabaseAdmin
        .from("sms_logs")
        .select("status, at")
        .eq("shop_id", row.shop_id)
        .eq("key", e.key)
        .maybeSingle();
      const prev = old.data;
      const again =
        !!prev &&
        (prev.status === "failed" ||
          (prev.status === "sending" && Date.now() - Date.parse(prev.at) > STUCK_SENDING_MS));
      if (!again || !prev) return "skip";
      // Take the line only if nobody changed it meanwhile, so two runs never send the same message twice.
      const claim = await supabaseAdmin
        .from("sms_logs")
        .update(line)
        .eq("shop_id", row.shop_id)
        .eq("key", e.key)
        .eq("status", prev.status)
        .eq("at", prev.at)
        .select("id");
      if (claim.error || !claim.data?.length) return "skip";
    }
  }
  const result = await deliver(row, e.phone, e.message);
  await supabaseAdmin
    .from("sms_logs")
    .update(
      result.ok ? { status: "accepted", error: null } : { status: "failed", error: result.error },
    )
    .eq("shop_id", row.shop_id)
    .eq("key", e.key);
  return result;
}
async function openParts(shopId: string, saleId?: string): Promise<Reminder[]> {
  const { data, error } = await supabaseAdmin.rpc(
    "sms_open_installments",
    saleId ? { p_shop: shopId, p_sale: saleId } : { p_shop: shopId },
  );
  if (error) throw new Error("To‘lov jadvali olinmadi");
  return (data ?? []).flatMap((r) => {
    const phone = smsPhone(r.phone);
    return phone
      ? [
          {
            id: r.id,
            loanId: r.sale_id,
            customer: r.customer,
            phone,
            product: r.product,
            shop: r.shop,
            amount: Number(r.amount),
            due: r.due,
            cancelled: false,
          },
        ]
      : [];
  });
}

export async function smsState(shopId: string, owner: boolean) {
  const row = await settings(shopId),
    on = connected(row);
  if (!owner)
    return {
      connected: on,
      owner,
      email: "",
      from: "",
      automation: defaultAutomation,
      balance: null as number | null,
      count: 0,
      last: null as string | null,
    };
  const [t, open, last] = await Promise.all([
    on ? token(row) : Promise.resolve(null),
    supabaseAdmin.rpc("sms_open_count", { p_shop: shopId }),
    supabaseAdmin
      .from("sms_logs")
      .select("at")
      .eq("shop_id", shopId)
      .eq("status", "accepted")
      .order("at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (open.error) throw new Error("To‘lov jadvali olinmadi");
  return {
    connected: on,
    owner,
    email: row?.eskiz_email ?? "",
    from: row?.sender ?? "4546",
    automation: automationOf(row),
    balance: t && "token" in t ? await eskizBalance(t.token) : null,
    count: Number(open.data ?? 0),
    last: last.data?.at ?? null,
  };
}
export async function connectSms(shopId: string, c: SmsConfig): Promise<SmsResult> {
  const login = await eskizLogin(c.email, c.password);
  if ("error" in login) return { ok: false, error: login.error };
  const { error } = await supabaseAdmin.from("sms_settings").upsert(
    {
      shop_id: shopId,
      eskiz_email: c.email,
      eskiz_password_enc: await seal(c.password),
      sender: c.from,
      token_enc: await seal(login.token),
      token_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: "shop_id" },
  );
  if (error) return { ok: false, error: "Eskiz hisobi saqlanmadi" };
  await supabaseAdmin.from("shops").update({ sms_connected: true }).eq("id", shopId);
  return { ok: true };
}
export async function disconnectSms(shopId: string): Promise<SmsResult> {
  const row = await settings(shopId);
  const { error } = await supabaseAdmin
    .from("sms_settings")
    .update({
      eskiz_email: "",
      eskiz_password_enc: "",
      token_enc: null,
      token_at: null,
      automation: { ...automationOf(row), enabled: false } as unknown as { [key: string]: Json },
      updated_at: new Date().toISOString(),
    })
    .eq("shop_id", shopId);
  if (error) return { ok: false, error: "Eskiz hisobi uzilmadi" };
  await supabaseAdmin.from("shops").update({ sms_connected: false }).eq("id", shopId);
  return { ok: true };
}
export async function saveAutomation(shopId: string, automation: Automation): Promise<SmsResult> {
  const { error } = await supabaseAdmin.from("sms_settings").upsert(
    {
      shop_id: shopId,
      automation: automation as unknown as { [key: string]: Json },
      updated_at: new Date().toISOString(),
    },
    { onConflict: "shop_id" },
  );
  return error ? { ok: false, error: "Sozlamalar saqlanmadi" } : { ok: true };
}
export async function sendTest(shopId: string, phone: string, message: string): Promise<SmsResult> {
  const row = await settings(shopId);
  if (!connected(row)) return { ok: false, error: "Avval Eskiz hisobini ulang" };
  const r = await logged(
    row,
    { key: `test:${crypto.randomUUID()}`, sale_id: null, installment_id: null, phone, message },
    false,
  );
  return r === "skip" ? { ok: false, error: "SMS yuborilmadi" } : r;
}
/** Reminder for the next unpaid part of one sale, sent by hand from the customers list. */
export async function sendReminder(shopId: string, saleId: string): Promise<SmsResult> {
  const row = await settings(shopId);
  if (!connected(row))
    return {
      ok: false,
      error: "SMS xizmati ulanmagan. Sozlamalar → SMS xabarnoma bo‘limida ulang.",
    };
  const part = (await openParts(shopId, saleId))[0];
  if (!part) return { ok: false, error: "Ochiq to‘lov yoki to‘g‘ri telefon raqami topilmadi" };
  const r = await logged(
    row,
    {
      key: `${part.id}:${part.due}:${tashkentClock(new Date()).day}`,
      sale_id: part.loanId,
      installment_id: part.id,
      phone: part.phone,
      message: renderReminder(part, automationOf(row)),
    },
    true,
  );
  return r === "skip" ? { ok: false, error: "SMS yuborilmadi" } : r;
}
async function runShop(row: Settings, now: Date) {
  const automation = automationOf(row);
  if (!automation.enabled) return 0;
  const due = (await openParts(row.shop_id)).flatMap((p) => {
    const key = reminderKey(p, automation, now);
    return key ? [{ p, key }] : [];
  });
  if (!due.length) return 0;
  if (automation.minBalance > 0) {
    const t = await token(row),
      balance = "token" in t ? await eskizBalance(t.token) : null;
    if (balance !== null && balance <= automation.minBalance) return 0;
  }
  let sent = 0,
    tried = 0;
  for (const { p, key } of mergeReminders(due)) {
    if (tried >= MAX_PER_RUN) break;
    const r = await logged(
      row,
      {
        key,
        sale_id: p.loanId,
        installment_id: p.id,
        phone: p.phone,
        message: renderReminder(p, automation),
      },
      false,
    );
    if (r === "skip") continue;
    tried++;
    if (r.ok) sent++;
  }
  return sent;
}
/** The scheduled pass over every shop that connected Eskiz and switched reminders on. */
export async function runReminders() {
  const { data, error } = await supabaseAdmin
    .from("sms_settings")
    .select("*")
    .neq("eskiz_email", "");
  if (error) throw new Error("SMS sozlamalari olinmadi");
  const now = new Date();
  let sent = 0;
  for (const row of data ?? []) {
    try {
      sent += await runShop(row, now);
    } catch (e) {
      console.error(`SMS run failed for shop ${row.shop_id}`, e);
    }
  }
  return sent;
}
