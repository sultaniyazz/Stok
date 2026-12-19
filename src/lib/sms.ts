// Client-safe SMS shapes. Eskiz credentials are only ever sent to the server, never kept in the browser.
import { z } from "zod";
export const smsConfigSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
  from: z.string().trim().min(1).max(20),
});
export type SmsConfig = z.infer<typeof smsConfigSchema>;
export type SmsResult = { ok: true } | { ok: false; error: string };
// Uzbek numbers go to the service as 998XXXXXXXXX; anything else is not a number we can text.
export function smsPhone(raw: string): string | null {
  const d = raw.replace(/\D/g, "");
  const full = d.length === 9 ? `998${d}` : d;
  return /^998\d{9}$/.test(full) ? full : null;
}
