import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

async function deleteVendorAccounts(supabaseAdmin: any, userIds: Set<string>, emails: Set<string>) {
  if (userIds.size === 0 && emails.size === 0) return;
  const targets = new Set<string>();
  for (let page = 1; page <= 50; page++) {
    const { data, error } = await supabaseAdmin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) return;
    const users = data?.users ?? [];
    for (const user of users) {
      const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
      if (metadata["area"] !== "vendedor") continue;
      const email = String(user.email ?? "").toLowerCase();
      if (userIds.has(user.id) || (email && emails.has(email))) targets.add(user.id);
    }
    if (users.length < 200) break;
  }
  for (const id of targets) {
    try {
      await supabaseAdmin.auth.admin.deleteUser(id);
    } catch {
      // Ignore individual failures; the vendor records are already cleared.
    }
  }
}

export const clearVendorHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: role } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!role) throw new Error("Acesso nao autorizado.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const vendorIds = new Set<string>();
    const vendorEmails = new Set<string>();
    for (let attempt = 0; attempt < 12; attempt++) {
      const { data, error } = await supabaseAdmin
        .from("store_settings")
        .select("data,revision")
        .eq("id", 1)
        .maybeSingle();
      if (error) throw new Error("Nao foi possivel carregar a loja.");
      const raw = (data?.data as Record<string, unknown> | null) ?? {};
      const vendors = Array.isArray(raw["vendedores"]) ? (raw["vendedores"] as any[]) : [];
      for (const v of vendors) {
        if (v?.user_id) vendorIds.add(String(v.user_id));
        if (v?.email) vendorEmails.add(String(v.email).trim().toLowerCase());
      }
      const next = { ...raw };
      delete (next as any).vendedores;
      delete (next as any).solicitacoes_vendedores;
      const hasRevision = data?.revision !== null && data?.revision !== undefined;
      const revision = Number(data?.revision ?? 0);
      if (!data) {
        const { error: ie } = await supabaseAdmin
          .from("store_settings")
          .insert({ id: 1, data: next as any, revision: 1 });
        if (!ie) {
          await deleteVendorAccounts(supabaseAdmin, vendorIds, vendorEmails);
          return { ok: true };
        }
        continue;
      }
      const update = supabaseAdmin
        .from("store_settings")
        .update({ data: next as any, revision: revision + 1 }, { count: "exact" })
        .eq("id", 1);
      const { count, error: ue } = await (hasRevision
        ? update.eq("revision", revision)
        : update.is("revision", null));
      if (ue) throw new Error("Nao foi possivel limpar o historico.");
      if (count && count > 0) {
        await deleteVendorAccounts(supabaseAdmin, vendorIds, vendorEmails);
        return { ok: true };
      }
      await new Promise((r) => setTimeout(r, 25 * (attempt + 1) + Math.random() * 40));
    }
    throw new Error("Nao foi possivel limpar o historico.");
  });
