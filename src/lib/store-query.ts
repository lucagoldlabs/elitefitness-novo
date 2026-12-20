import { queryOptions } from "@tanstack/react-query";
import { getCatalog } from "./store.functions";
export const catalogQuery = queryOptions({
  queryKey: ["catalog"],
  queryFn: () => getCatalog(),
  staleTime: 0,
  refetchOnWindowFocus: true,
});
