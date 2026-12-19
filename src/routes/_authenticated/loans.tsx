import { createFileRoute } from "@tanstack/react-router";
import { shopQuery, searchSchema } from "@/lib/shop.queries";
import { routeHead, titles } from "@/lib/shop";
import { PrivateShop, ShopError } from "@/components/shop/shop-app";
export const Route = createFileRoute("/_authenticated/loans")({
  validateSearch: searchSchema,
  loaderDeps: ({ search }) => ({
    q: search.q ?? "",
    filter: search.filter ?? "all",
    page: Math.max(1, Math.floor(search.page ?? 1)),
    sort: search.sort ?? "due",
  }),
  loader: ({ context, deps }) =>
    context.queryClient.ensureQueryData(
      shopQuery("loans", deps.q, deps.filter, deps.page, deps.sort),
    ),
  head: () => routeHead(titles["loans"]),
  component: () => <PrivateShop view="loans" />,
  errorComponent: ShopError,
  notFoundComponent: () => <p>Sahifa topilmadi</p>,
});
