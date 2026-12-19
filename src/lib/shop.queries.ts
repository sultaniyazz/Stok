import { queryOptions } from "@tanstack/react-query";
import { getShop } from "./shop.api";
import type { View } from "./shop";
export const shopQuery = (view: View, q = "", filter = "all", page = 1, sort = "due") =>
  queryOptions({
    queryKey: ["shop", view, q, filter, page, sort],
    queryFn: () => getShop({ data: { view, q, filter, page, sort } }),
    staleTime: 20_000,
  });
export const searchSchema = (
  s: Record<string, unknown>,
): { q?: string; filter?: string; page?: number; sort?: string; section?: string } => ({
  ...(typeof s["sort"] === "string" ? { sort: s["sort"] } : {}),
  ...(typeof s["q"] === "string" ? { q: s["q"] } : {}),
  ...(typeof s["filter"] === "string" ? { filter: s["filter"] } : {}),
  ...(typeof s["page"] === "number" ? { page: s["page"] } : {}),
  ...(typeof s["section"] === "string" ? { section: s["section"] } : {}),
});
