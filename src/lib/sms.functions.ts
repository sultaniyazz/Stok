import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { smsConfigSchema } from "./sms";
import { automationSchema } from "./sms-automation";
import {
  connectSms as connect,
  disconnectSms as disconnect,
  saveAutomation,
  sendReminder,
  sendTest,
  shopOf,
  smsState,
} from "./sms-cloud.server";

const OWNER_ONLY = { ok: false as const, error: "Bu amalni faqat do‘kon egasi bajara oladi" };
export const getSmsState = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const who = await shopOf(context.supabase);
    return smsState(who.shopId, who.owner);
  });
export const connectSms = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => smsConfigSchema.parse(v))
  .handler(async ({ data, context }) => {
    const who = await shopOf(context.supabase);
    return who.owner ? connect(who.shopId, data) : OWNER_ONLY;
  });
export const disconnectSms = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const who = await shopOf(context.supabase);
    return who.owner ? disconnect(who.shopId) : OWNER_ONLY;
  });
export const saveSmsAutomation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ automation: automationSchema }).parse(v))
  .handler(async ({ data, context }) => {
    const who = await shopOf(context.supabase);
    return who.owner ? saveAutomation(who.shopId, data.automation) : OWNER_ONLY;
  });
export const sendTestSms = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) =>
    z
      .object({ phone: z.string().regex(/^998\d{9}$/), message: z.string().trim().min(1).max(600) })
      .parse(v),
  )
  .handler(async ({ data, context }) => {
    const who = await shopOf(context.supabase);
    return who.owner ? sendTest(who.shopId, data.phone, data.message) : OWNER_ONLY;
  });
export const sendSmsReminder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((v: unknown) => z.object({ loanId: z.string().uuid() }).parse(v))
  .handler(async ({ data, context }) => {
    const who = await shopOf(context.supabase);
    return sendReminder(who.shopId, data.loanId);
  });
