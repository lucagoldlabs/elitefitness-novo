import { queryOptions } from "@tanstack/react-query";
import { listAbandonedCarts, listCustomers } from "./customers.functions";

export const customersQuery = queryOptions({
  queryKey: ["customers"],
  queryFn: () => listCustomers(),
  staleTime: 0,
  refetchOnWindowFocus: true,
  refetchInterval: 30_000,
});

export const abandonedCartsQuery = queryOptions({
  queryKey: ["abandoned-carts"],
  queryFn: () => listAbandonedCarts(),
  staleTime: 0,
  refetchOnWindowFocus: true,
  refetchInterval: 30_000,
});
