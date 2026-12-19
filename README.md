# DO‘KON B2

Ombor, mijozlar va nasiya to‘lovlarini boshqarish ilovasi. SMS eslatmalar Eskiz orqali yuboriladi.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/e462dfba-941d-4dba-b800-5718d108f3e5).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

The project uses [Bun](https://bun.sh) (see `bun.lock`).

```sh
git clone <this-repository-url>
cd <repository-name>
bun install
bun run dev
```

Other commands:

```sh
bun run test      # vitest
bun run lint      # eslint
bun run format    # prettier --write .
bun run build     # production build
```

## SMS eslatmalar (Eskiz)

Hourly reminders are sent by `POST /api/public/hooks/sms-reminders`. Set up in the Lovable / Supabase panel:

1. Secrets: `SMS_ENCRYPTION_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `LOVABLE_CRON_SECRET`.
2. An hourly cron schedule that calls the endpoint above with the cron secret.
3. In the Eskiz cabinet, get the SMS text template approved, then send one real test SMS from Settings → SMS xabarnoma.
