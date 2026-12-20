import { createContext, useContext } from "react";
import type { Vendedor } from "@/lib/vendedores.functions";

export type VendorSiteContext = { vendedor: Vendedor; slug: string };

export const VendorSiteCtx = createContext<VendorSiteContext | null>(null);

export function useVendorSite() {
  return useContext(VendorSiteCtx);
}

export function useRequiredVendorSite() {
  const ctx = useVendorSite();
  if (!ctx) throw new Error("Vendor site context unavailable");
  return ctx;
}
