import { createFileRoute } from "@tanstack/react-router";
import { shopQuery, searchSchema } from "@/lib/shop.queries";
import { routeHead, titles } from "@/lib/shop";
import { PrivateShop, ShopError } from "@/components/shop/shop-app";
export const Route = createFileRoute("/_authenticated/settings")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({
    q: search.q ?? "",
    filter: search.filter ?? "all",
    page: Math.max(1, Math.floor(search.page ?? 1)),
  }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(shopQuery("settings", deps.q, deps.filter, deps.page)),
  head: () => routeHead(titles["settings"]),
  component: () => <PrivateShop view="settings" />,
  errorComponent: ShopError,
  notFoundComponent: () => <p>Sahifa topilmadi</p>,
});
