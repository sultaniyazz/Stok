import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";
import { runReminders } from "@/lib/sms-cloud.server";

// Called by the hourly schedule only: the caller must present the project's schedule secret.
export const Route = createFileRoute("/api/public/hooks/sms-reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const denied = await authenticateCronRequest(request);
        if (denied) return denied;
        try {
          return Response.json({ ok: true, sent: await runReminders() });
        } catch (e) {
          console.error("SMS reminders failed", e);
          return Response.json({ ok: false }, { status: 500 });
        }
      },
    },
  },
});
