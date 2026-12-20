import { queryOptions } from "@tanstack/react-query";
import { listOrders } from "./orders.functions";

export const ordersQuery = queryOptions({
  queryKey: ["orders"],
  queryFn: () => listOrders(),
  staleTime: 0,
  refetchOnWindowFocus: true,
  refetchInterval: 30_000,
});
