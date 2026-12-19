import { createFileRoute, redirect } from "@tanstack/react-router";

// The shop has no public pages: the home address opens the shop, and the gate there sends signed-out visitors to /auth.
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DO‘KON B2 · Ombor va sotuv" },
      {
        name: "description",
        content: "Ombor, mijozlar va nasiya to‘lovlarini bir joyda boshqaring.",
      },
      { property: "og:title", content: "DO‘KON B2 · Ombor va sotuv" },
      { property: "og:description", content: "Do‘koningiz uchun sodda va ishonchli boshqaruv." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  beforeLoad: () => {
    throw redirect({ to: "/dashboard" });
  },
});
