import { queryOptions } from "@tanstack/react-query";
import {
  getMyVendedor,
  getMyVendedorAccess,
  getVendedorBySlug,
  listVendedorSolicitacoes,
  listVendedores,
} from "./vendedores.functions";

export const vendedoresQuery = queryOptions({
  queryKey: ["vendedores"],
  queryFn: () => listVendedores(),
  staleTime: 0,
  refetchOnWindowFocus: true,
});

export const myVendedorQuery = (userId?: string) =>
  queryOptions({
    queryKey: ["my-vendedor", userId ?? "anon"],
    queryFn: () => getMyVendedor(),
    staleTime: 0,
    enabled: !!userId,
  });

export const myVendedorAccessQuery = (userId?: string) =>
  queryOptions({
    queryKey: ["my-vendedor-access", userId ?? "anon"],
    queryFn: () => getMyVendedorAccess(),
    staleTime: 0,
    enabled: !!userId,
    refetchInterval: 10000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });

export const vendedorSolicitacoesQuery = queryOptions({
  queryKey: ["vendedor-solicitacoes"],
  queryFn: () => listVendedorSolicitacoes(),
  staleTime: 0,
  refetchOnWindowFocus: true,
});

export function vendedorBySlugQuery(slug: string) {
  return queryOptions({
    queryKey: ["vendedor", slug],
    queryFn: () => getVendedorBySlug({ data: { slug } }),
    staleTime: 0,
  });
}
