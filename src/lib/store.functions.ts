import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { createHash, timingSafeEqual } from "node:crypto";
import { productSchema, settingsSchema } from "./store-schema";
import { buildLocalCatalog } from "./store-catalog";
import type { Json } from "@/integrations/supabase/types";

async function findApprovedVendedor(userId: string) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("store_settings")
    .select("data")
    .eq("id", 1)
    .maybeSingle();
  const raw = (data?.data as Record<string, unknown> | null) ?? {};
  const vendedores = Array.isArray(raw["vendedores"]) ? (raw["vendedores"] as any[]) : [];
  return vendedores.find((v: any) => v && v.user_id === userId && v.ativo) ?? null;
}

async function isApprovedVendedor(userId: string) {
  return Boolean(await findApprovedVendedor(userId));
}

async function canManageStore(context: any) {
  const { data: role } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (role) return true;
  return isApprovedVendedor(context.userId);
}

export const getCatalog = createServerFn({ method: "GET" }).handler(async () => {
  return buildLocalCatalog();
});
export const adminData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: role, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (error) throw new Error("Nao foi possivel verificar o acesso.");
    const isAdmin = Boolean(role);
    const vendedor = isAdmin ? null : await findApprovedVendedor(context.userId);
    const isVendedor = Boolean(vendedor);
    const vendorPayment = vendedor
      ? {
          whatsapp: vendedor.whatsapp ?? "",
          chavePix: vendedor.chavePix ?? "",
          nomeRecebedorPix: vendedor.nomeRecebedorPix ?? "",
          linkCartao: vendedor.linkCartao ?? "",
          parcelasCartao: vendedor.parcelasCartao ?? 12,
        }
      : null;
    return {
      authorized: isAdmin || isVendedor,
      isAdmin,
      isVendedor,
      vendorSlug: vendedor?.slug ?? null,
      vendorPayment,
    };
  });
export const activateAdmin = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ code: z.string().min(1).max(500) }))
  .handler(async ({ context, data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: allowed } = await supabaseAdmin.rpc("allow_admin_setup", {
      _user_id: context.userId,
    });
    if (!allowed) throw new Error("Aguarde 15 minutos antes de tentar novamente.");
    const expected = process.env["ADMIN_SETUP_CODE"];
    if (!expected) throw new Error("O codigo de ativacao ainda nao foi configurado.");
    const a = createHash("sha256").update(data.code).digest();
    const b = createHash("sha256").update(expected).digest();
    if (!timingSafeEqual(a, b)) throw new Error("Codigo de ativacao invalido.");
    const { data: user } = await context.supabase.auth.getUser();
    if (!user.user?.email_confirmed_at) throw new Error("Confirme seu email antes de ativar.");
    const { data: ok, error } = await supabaseAdmin.rpc("bootstrap_admin", {
      _user_id: context.userId,
    });
    if (error || !ok) throw new Error("O administrador ja foi ativado.");
    return { ok: true };
  });
async function settingsData(supabaseAdmin: any) {
  const { data } = await supabaseAdmin
    .from("store_settings")
    .select("data")
    .eq("id", 1)
    .maybeSingle();
  return (data?.data as Record<string, unknown> | null) ?? {};
}
function hiddenIds(data: Record<string, unknown>) {
  return Array.isArray(data["produtos_excluidos"])
    ? (data["produtos_excluidos"] as unknown[]).map(String)
    : [];
}
export const saveProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(productSchema)
  .handler(async ({ context, data }) => {
    if (!(await canManageStore(context))) throw new Error("Acesso nao autorizado.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("products").upsert(data);
    if (error) throw new Error("Nao foi possivel salvar o produto.");
    const current = await settingsData(supabaseAdmin);
    const hidden = hiddenIds(current);
    if (hidden.includes(data.id)) {
      const { error: settingsError } = await supabaseAdmin
        .from("store_settings")
        .update({
          data: {
            ...current,
            produtos_excluidos: hidden.filter((id) => id !== data.id),
          } as unknown as Json,
        })
        .eq("id", 1);
      if (settingsError)
        throw new Error("Produto salvo, mas nao foi possivel reativa-lo na vitrine.");
    }
    return { ok: true };
  });
export const deleteProduct = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ context, data }) => {
    if (!(await canManageStore(context))) throw new Error("Acesso nao autorizado.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("products").delete().eq("id", data.id);
    if (error) throw new Error("Nao foi possivel excluir.");
    const current = await settingsData(supabaseAdmin);
    const hidden = hiddenIds(current);
    if (!hidden.includes(data.id)) {
      const { error: settingsError } = await supabaseAdmin
        .from("store_settings")
        .update({
          data: { ...current, produtos_excluidos: [...hidden, data.id] } as unknown as Json,
        })
        .eq("id", 1);
      if (settingsError) throw new Error("Nao foi possivel excluir o produto do catalogo.");
    }
    return { ok: true };
  });
export const saveSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ settings: settingsSchema, revision: z.number().int() }))
  .handler(async ({ context, data }) => {
    if (!(await canManageStore(context))) throw new Error("Acesso nao autorizado.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: current } = await supabaseAdmin
      .from("store_settings")
      .select("data,revision")
      .eq("id", 1)
      .maybeSingle();
    const currentData = (current?.data as Record<string, unknown> | null) ?? {};
    const settingsKeys = new Set(Object.keys(data.settings));
    const preserved = Object.fromEntries(
      Object.entries(currentData).filter(([key]) => !settingsKeys.has(key)),
    );
    const hasRevision = current?.revision !== null && current?.revision !== undefined;
    const revision = Number(current?.revision ?? 0);
    const update = supabaseAdmin
      .from("store_settings")
      .update(
        { data: { ...preserved, ...data.settings } as unknown as Json, revision: revision + 1 },
        { count: "exact" },
      )
      .eq("id", 1);
    const { count, error } = await (hasRevision
      ? update.eq("revision", revision)
      : update.is("revision", null));
    if (error || !count)
      throw new Error("A loja mudou em outra janela. Recarregue antes de salvar.");
    return { ok: true };
  });
