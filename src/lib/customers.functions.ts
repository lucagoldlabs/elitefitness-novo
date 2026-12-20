import { createServerFn } from "@tanstack/react-start";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database, Json } from "@/integrations/supabase/types";
import { z } from "zod";

// ─── schemas ────────────────────────────────────────────────────────────────

const contactName = z.string().trim().max(200);
const contactPhone = z.string().trim().max(60);

const profileFields = {
  nome: contactName,
  whatsapp: contactPhone,
  cpf: z.string().max(20).optional().default(""),
  cep: z.string().max(20).optional().default(""),
  endereco: z.string().max(300).optional().default(""),
  numero: z.string().max(30).optional().default(""),
  bairro: z.string().max(120).optional().default(""),
  complemento: z.string().max(200).optional().default(""),
  cidade: z.string().max(120).optional().default(""),
  estado: z.string().max(2).optional().default(""),
};

export const profileInputSchema = z.object({
  nome: z.string().trim().max(200).optional().default(""),
  whatsapp: z.string().trim().max(60).optional().default(""),
  cpf: profileFields.cpf,
  cep: profileFields.cep,
  endereco: profileFields.endereco,
  numero: profileFields.numero,
  bairro: profileFields.bairro,
  complemento: profileFields.complemento,
  cidade: profileFields.cidade,
  estado: profileFields.estado,
});

export const customerProfileSchema = z.object({
  id: z.string(),
  email: z.string(),
  ...profileFields,
  created_at: z.string(),
  updated_at: z.string(),
});

export type CustomerProfile = z.infer<typeof customerProfileSchema>;

export const abandonedItemSchema = z.object({
  id: z.string().max(100),
  nome: z.string().max(200),
  quantidade: z.number().int().positive(),
  preco: z.number().nonnegative(),
});

export const abandonedCartSchema = z.object({
  id: z.string(),
  user_id: z.string(),
  nome: z.string(),
  whatsapp: z.string(),
  email: z.string(),
  vendedor_id: z.string().optional(),
  itens: z.array(abandonedItemSchema).max(100),
  total: z.number().nonnegative(),
  status: z.enum(["aberto", "convertido"]),
  created_at: z.string(),
  updated_at: z.string(),
});

export type AbandonedCart = z.infer<typeof abandonedCartSchema>;

const recordCartSchema = z.object({
  itens: z.array(abandonedItemSchema).min(1).max(100),
  total: z.number().nonnegative(),
  nome: z.string().trim().max(200).optional().default(""),
  whatsapp: z.string().trim().max(60).optional().default(""),
  vendedor_id: z.string().max(100).optional(),
});

const localIdSchema = z
  .string()
  .trim()
  .min(6)
  .max(100)
  .regex(/^local-[A-Za-z0-9_-]+$/);

const recordGuestCartSchema = recordCartSchema.extend({
  local_id: localIdSchema,
});

const markGuestCartsSchema = z.object({
  local_id: localIdSchema,
  vendedor_id: z.string().max(100).optional(),
});

// ─── storage helpers ────────────────────────────────────────────────────────

async function getAdminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function parseProfiles(value: unknown): CustomerProfile[] {
  if (!Array.isArray(value)) return [];
  const profiles: CustomerProfile[] = [];
  for (const item of value) {
    const result = customerProfileSchema.safeParse(item);
    if (result.success) profiles.push(result.data);
  }
  return profiles;
}

function parseCarts(value: unknown): AbandonedCart[] {
  if (!Array.isArray(value)) return [];
  const carts: AbandonedCart[] = [];
  for (const item of value) {
    const result = abandonedCartSchema.safeParse(item);
    if (result.success) carts.push(result.data);
  }
  return carts;
}

function parseDeletedIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is string => typeof item === "string");
}

async function readStoreData(): Promise<Record<string, unknown>> {
  const admin = await getAdminClient();
  const { data, error } = await admin
    .from("store_settings")
    .select("data")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error("Não foi possível carregar os cadastros.");
  return (data?.data as Record<string, unknown> | null) ?? {};
}

async function mutateStoreData(
  mutator: (data: Record<string, unknown>) => Record<string, unknown>,
): Promise<void> {
  const admin = await getAdminClient();
  for (let attempt = 0; attempt < 12; attempt++) {
    const { data, error } = await admin
      .from("store_settings")
      .select("data,revision")
      .eq("id", 1)
      .maybeSingle();
    if (error) throw new Error("Não foi possível carregar os cadastros.");

    const raw = (data?.data as Record<string, unknown> | null) ?? {};
    const next = mutator(raw) as unknown as Json;
    const hasRevision = data?.revision !== null && data?.revision !== undefined;
    const revision = Number(data?.revision ?? 0);

    if (!data) {
      const { error: insertError } = await admin
        .from("store_settings")
        .insert({ id: 1, data: next, revision: 1 });
      if (!insertError) return;
      continue;
    }

    const update = admin
      .from("store_settings")
      .update({ data: next, revision: revision + 1 }, { count: "exact" })
      .eq("id", 1);
    const { count, error: updateError } = await (hasRevision
      ? update.eq("revision", revision)
      : update.is("revision", null));
    if (updateError) throw new Error("Não foi possível salvar os cadastros.");
    if (count && count > 0) return;

    await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1) + Math.random() * 40));
  }
  throw new Error("Muitas atualizações ao mesmo tempo. Tente novamente.");
}

async function isAdminUser(supabase: SupabaseClient<Database>, userId: string) {
  const { data: role } = await supabase.rpc("has_role", {
    _user_id: userId,
    _role: "admin",
  });
  return Boolean(role);
}

async function requireAdmin(supabase: SupabaseClient<Database>, userId: string) {
  if (!(await isAdminUser(supabase, userId))) throw new Error("Acesso não autorizado.");
}

async function getVendorScope(
  userId: string,
): Promise<{ isAdmin: boolean; vendedorId: string | null }> {
  const raw = await readStoreData();
  const vendedores = Array.isArray(raw["vendedores"]) ? raw["vendedores"] : [];
  const me = vendedores.find((v: any) => v?.user_id === userId && v?.ativo);
  return { isAdmin: false, vendedorId: me?.id ? String(me.id) : null };
}

async function authEmail(supabase: SupabaseClient<Database>) {
  const { data } = await supabase.auth.getUser();
  return data.user?.email ?? "";
}

async function findUserByEmail(admin: Awaited<ReturnType<typeof getAdminClient>>, email: string) {
  const target = email.toLowerCase();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) return null;
    const found = data.users.find((user) => user.email?.toLowerCase() === target);
    if (found) return found;
    if (data.users.length < 1000) return null;
  }
  return null;
}

const CUSTOMER_EMAIL_DOMAIN = "@elitefitness.com";

function shortHash(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function customerEmailFromWhatsapp(whatsapp: string) {
  const digits = whatsapp.replace(/\D/g, "");
  const local =
    digits.length >= 6 && digits.length <= 20
      ? digits
      : `t${shortHash(whatsapp.trim().toLowerCase() || "sem-telefone")}`;
  return `cliente_${local}${CUSTOMER_EMAIL_DOMAIN}`;
}

export function isSyntheticCustomerEmail(email: string | null | undefined) {
  if (!email) return false;
  const value = email.toLowerCase();
  return value.startsWith("cliente_") && value.endsWith(CUSTOMER_EMAIL_DOMAIN);
}

async function customerPassword(email: string) {
  const secret =
    process.env["SUPABASE_SERVICE_ROLE_KEY"] ??
    process.env["SUPABASE_PUBLISHABLE_KEY"] ??
    "elite-fitness-clientes";
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(email));
  const hex = Array.from(new Uint8Array(signature), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `Elite!${hex.slice(0, 40)}`;
}

type ProfileFields = {
  nome: string;
  whatsapp: string;
  cpf?: string;
  cep?: string;
  endereco?: string;
  numero?: string;
  bairro?: string;
  complemento?: string;
  cidade?: string;
  estado?: string;
};

async function upsertProfile(params: {
  userId: string;
  email: string;
  input: ProfileFields;
}): Promise<CustomerProfile> {
  const current = await readStoreData();
  if (parseDeletedIds(current["clientes_excluidos"]).includes(params.userId)) {
    throw new Error("Cadastro removido.");
  }

  const now = new Date().toISOString();
  let saved: CustomerProfile | null = null;

  await mutateStoreData((raw) => {
    const profiles = parseProfiles(raw["clientes"]);
    const existing = profiles.find((profile) => profile.id === params.userId);
    const value = (next: string | undefined, fallback: string) =>
      next !== undefined ? next : fallback;
    saved = {
      id: params.userId,
      email: params.email || existing?.email || "",
      nome: params.input.nome,
      whatsapp: params.input.whatsapp,
      cpf: value(params.input.cpf, existing?.cpf ?? ""),
      cep: value(params.input.cep, existing?.cep ?? ""),
      endereco: value(params.input.endereco, existing?.endereco ?? ""),
      numero: value(params.input.numero, existing?.numero ?? ""),
      bairro: value(params.input.bairro, existing?.bairro ?? ""),
      complemento: value(params.input.complemento, existing?.complemento ?? ""),
      cidade: value(params.input.cidade, existing?.cidade ?? ""),
      estado: value(params.input.estado, existing?.estado ?? ""),
      created_at: existing?.created_at ?? now,
      updated_at: now,
    };
    const nextProfiles = [saved, ...profiles.filter((profile) => profile.id !== params.userId)];
    const carts = parseCarts(raw["carrinhos_abandonados"]).map((cart) =>
      cart.user_id === params.userId && cart.status === "aberto"
        ? {
            ...cart,
            nome: params.input.nome,
            whatsapp: params.input.whatsapp,
            email: params.email || cart.email,
            updated_at: now,
          }
        : cart,
    );
    return { ...raw, clientes: nextProfiles, carrinhos_abandonados: carts };
  });

  if (!saved) throw new Error("Não foi possível salvar seus dados.");
  return saved;
}

function metadataValue(metadata: Record<string, unknown>, key: string) {
  const value = metadata[key];
  return typeof value === "string" ? value.trim() : "";
}

function profileWithMetadata(
  base: CustomerProfile | null,
  userId: string,
  email: string,
  metadata: Record<string, unknown>,
): CustomerProfile {
  const now = new Date().toISOString();
  const pick = (key: keyof ProfileFields, fallback: string | undefined) =>
    metadataValue(metadata, key) || fallback || "";
  return {
    id: userId,
    email: email || base?.email || "",
    nome: pick("nome", base?.nome),
    whatsapp: pick("whatsapp", base?.whatsapp),
    cpf: pick("cpf", base?.cpf),
    cep: pick("cep", base?.cep),
    endereco: pick("endereco", base?.endereco),
    numero: pick("numero", base?.numero),
    bairro: pick("bairro", base?.bairro),
    complemento: pick("complemento", base?.complemento),
    cidade: pick("cidade", base?.cidade),
    estado: pick("estado", base?.estado),
    created_at: base?.created_at ?? now,
    updated_at: metadataValue(metadata, "updated_at") || base?.updated_at || now,
  };
}

// ─── customer auth (no e-mail confirmation) ─────────────────────────────────

export const quickSignupCustomer = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      nome: z.string().trim().max(200).optional().default(""),
      whatsapp: z.string().trim().max(60).optional().default(""),
    }),
  )
  .handler(async ({ data }) => {
    const nome = (data.nome || "").trim() || "Cliente";
    const whatsapp = (data.whatsapp || "").trim();
    const seed =
      whatsapp || nome || `cliente-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const email = customerEmailFromWhatsapp(seed);
    const password = await customerPassword(email);
    const admin = await getAdminClient();

    const existing = await findUserByEmail(admin, email).catch(() => null);
    let userId = existing?.id ?? null;

    if (!userId) {
      const { data: created, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { nome, whatsapp },
      });
      if (error || !created.user) {
        const msg = (error?.message || "").toLowerCase();
        const already =
          msg.includes("already") || msg.includes("registered") || msg.includes("exists");
        if (!already) throw new Error("Não foi possível criar sua conta. Tente novamente.");
        const found = await findUserByEmail(admin, email).catch(() => null);
        userId = found?.id ?? null;
      } else {
        userId = created.user.id;
      }
    }

    if (userId) {
      await admin.auth.admin
        .updateUserById(userId, {
          password,
          email_confirm: true,
          user_metadata: { nome, whatsapp },
        })
        .catch(() => {});
      await upsertProfile({ userId, email, input: { nome, whatsapp } }).catch(() => {});
    }

    const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
    const key =
      process.env["SUPABASE_PUBLISHABLE_KEY"] ||
      process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
      process.env["SUPABASE_ANON_KEY"];
    if (!url || !key) throw new Error("Não foi possível criar sua conta. Tente novamente.");
    const { createClient } = await import("@supabase/supabase-js");
    const pub = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: sessionData, error: signInError } = await pub.auth.signInWithPassword({
      email,
      password,
    });
    if (signInError || !sessionData.session) {
      throw new Error("Conta criada, mas não foi possível entrar. Tente novamente.");
    }
    return {
      access_token: sessionData.session.access_token,
      refresh_token: sessionData.session.refresh_token,
    };
  });

// ─── customer profile (authenticated) ───────────────────────────────────────

export const getMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const email = await authEmail(context.supabase);
    const raw = await readStoreData();
    if (parseDeletedIds(raw["clientes_excluidos"]).includes(context.userId)) {
      return null;
    }
    const profiles = parseProfiles(raw["clientes"]);
    const profile = profiles.find((item) => item.id === context.userId) ?? null;
    if (profile) return profile;

    const { data } = await context.supabase.auth.getUser();
    const metadata = (data.user?.user_metadata ?? {}) as Record<string, unknown>;
    if (!email && !metadataValue(metadata, "nome") && !metadataValue(metadata, "whatsapp")) {
      return null;
    }
    const hydrated = profileWithMetadata(null, context.userId, email, metadata);
    if (!hydrated.nome && !hydrated.whatsapp) return null;
    const saved = await upsertProfile({
      userId: context.userId,
      email,
      input: hydrated,
    });
    return saved;
  });

export const saveMyProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(profileInputSchema)
  .handler(async ({ context, data }) => {
    const email = await authEmail(context.supabase);
    const profile = await upsertProfile({
      userId: context.userId,
      email,
      input: data,
    });
    return profile;
  });

// ─── abandoned cart ─────────────────────────────────────────────────────────

async function saveAbandonedCart(params: {
  userId: string;
  nome?: string;
  whatsapp?: string;
  email?: string;
  vendedorId?: string | undefined;
  itens: AbandonedCart["itens"];
  total: number;
  checkDeleted?: boolean;
}) {
  const raw = await readStoreData();
  if (params.checkDeleted && parseDeletedIds(raw["clientes_excluidos"]).includes(params.userId)) {
    return { ok: true, skipped: "removed" };
  }
  const profiles = parseProfiles(raw["clientes"]);
  const profile = profiles.find((item) => item.id === params.userId) ?? null;
  const nome = (params.nome || profile?.nome || "").trim();
  const whatsapp = (params.whatsapp || profile?.whatsapp || "").trim();
  if (!nome || !whatsapp) return { ok: true, skipped: "missing-contact" };

  const now = new Date().toISOString();
  await mutateStoreData((current) => {
    const carts = parseCarts(current["carrinhos_abandonados"]);
    const openIndex = carts.findIndex(
      (cart) => cart.user_id === params.userId && cart.status === "aberto",
    );
    const existing = openIndex >= 0 ? carts[openIndex] : null;
    const cart: AbandonedCart = {
      id: existing?.id ?? crypto.randomUUID(),
      user_id: params.userId,
      nome,
      whatsapp,
      email: params.email || existing?.email || profile?.email || "",
      vendedor_id: params.vendedorId || existing?.vendedor_id || undefined,
      itens: params.itens,
      total: params.total,
      status: "aberto",
      created_at: existing?.created_at ?? now,
      updated_at: now,
    };
    const next =
      openIndex >= 0
        ? carts.map((item, index) => (index === openIndex ? cart : item))
        : [cart, ...carts];
    return { ...current, carrinhos_abandonados: next.slice(0, 500) };
  });

  return { ok: true };
}

export const recordAbandonedCart = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(recordCartSchema)
  .handler(async ({ context, data }) => {
    const email = await authEmail(context.supabase);
    return saveAbandonedCart({
      userId: context.userId,
      nome: data.nome,
      whatsapp: data.whatsapp,
      email,
      vendedorId: data.vendedor_id,
      itens: data.itens,
      total: data.total,
      checkDeleted: true,
    });
  });

export const recordGuestAbandonedCart = createServerFn({ method: "POST" })
  .inputValidator(recordGuestCartSchema)
  .handler(async ({ data }) => {
    return saveAbandonedCart({
      userId: data.local_id,
      nome: data.nome,
      whatsapp: data.whatsapp,
      vendedorId: data.vendedor_id,
      itens: data.itens,
      total: data.total,
    });
  });

export const markGuestCartsConverted = createServerFn({ method: "POST" })
  .inputValidator(markGuestCartsSchema)
  .handler(async ({ data }) => {
    const now = new Date().toISOString();
    await mutateStoreData((current) => {
      const carts = parseCarts(current["carrinhos_abandonados"]).map((cart) => {
        if (cart.user_id !== data.local_id || cart.status !== "aberto") return cart;
        if (data.vendedor_id && (cart.vendedor_id || "") !== data.vendedor_id) return cart;
        return { ...cart, status: "convertido" as const, updated_at: now };
      });
      return { ...current, carrinhos_abandonados: carts };
    });
    return { ok: true };
  });

export const markMyCartsConverted = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ vendedor_id: z.string().optional() }).optional())
  .handler(async ({ context, data }) => {
    const now = new Date().toISOString();
    await mutateStoreData((current) => {
      const carts = parseCarts(current["carrinhos_abandonados"]).map((cart) => {
        if (cart.user_id !== context.userId || cart.status !== "aberto") return cart;
        if (data?.vendedor_id && (cart.vendedor_id || "") !== data.vendedor_id) return cart;
        return { ...cart, status: "convertido" as const, updated_at: now };
      });
      return { ...current, carrinhos_abandonados: carts };
    });
    return { ok: true };
  });

export const markAbandonedCartConverted = markMyCartsConverted;

// ─── admin operations (restricted) ───────────────────────────────────────────

export const listCustomers = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await isAdminUser(context.supabase, context.userId);
    const raw = await readStoreData();
    const profiles = parseProfiles(raw["clientes"]);
    if (admin) return profiles.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
    const vendedores = Array.isArray(raw["vendedores"]) ? raw["vendedores"] : [];
    const me = vendedores.find((v: any) => v?.user_id === context.userId && v?.ativo);
    if (!me?.id) throw new Error("Acesso não autorizado.");
    const myId = String(me.id);
    const orders = Array.isArray(raw["pedidos"]) ? raw["pedidos"] : [];
    const carts = parseCarts(raw["carrinhos_abandonados"]);
    const ids = new Set<string>();
    for (const o of orders as any[]) {
      if (o?.vendedor_id === myId && o?.customer_id) ids.add(String(o.customer_id));
    }
    for (const c of carts) {
      if (c.vendedor_id === myId && c.user_id) ids.add(c.user_id);
    }
    return profiles
      .filter((p) => ids.has(p.id))
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  });

export const listAbandonedCarts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const admin = await isAdminUser(context.supabase, context.userId);
    const raw = await readStoreData();
    let carts = parseCarts(raw["carrinhos_abandonados"]);
    if (!admin) {
      const vendedores = Array.isArray(raw["vendedores"]) ? raw["vendedores"] : [];
      const me = vendedores.find((v: any) => v?.user_id === context.userId && v?.ativo);
      if (!me?.id) throw new Error("Acesso não autorizado.");
      const myId = String(me.id);
      carts = carts.filter((c) => c.vendedor_id === myId);
    }
    return carts.sort((a, b) => b.updated_at.localeCompare(a.updated_at));
  });

export const updateAbandonedCartStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      id: z.string().min(1),
      status: z.enum(["aberto", "convertido"]),
    }),
  )
  .handler(async ({ context, data }) => {
    const admin = await isAdminUser(context.supabase, context.userId);
    const now = new Date().toISOString();
    let touched = false;
    await mutateStoreData((current) => {
      let myId = "";
      if (!admin) {
        const vendedores = Array.isArray(current["vendedores"]) ? current["vendedores"] : [];
        const me = vendedores.find((v: any) => v?.user_id === context.userId && v?.ativo);
        if (!me?.id) throw new Error("Acesso não autorizado.");
        myId = String(me.id);
      }
      const carts = parseCarts(current["carrinhos_abandonados"]).map((cart) => {
        if (cart.id !== data.id) return cart;
        if (!admin && cart.vendedor_id !== myId) return cart;
        touched = true;
        return { ...cart, status: data.status, updated_at: now };
      });
      return { ...current, carrinhos_abandonados: carts };
    });
    if (!touched) throw new Error("Carrinho não encontrado.");
    return { ok: true };
  });

export const deleteAbandonedCart = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ context, data }) => {
    const admin = await isAdminUser(context.supabase, context.userId);
    let touched = false;
    await mutateStoreData((current) => {
      let myId = "";
      if (!admin) {
        const vendedores = Array.isArray(current["vendedores"]) ? current["vendedores"] : [];
        const me = vendedores.find((v: any) => v?.user_id === context.userId && v?.ativo);
        if (!me?.id) throw new Error("Acesso não autorizado.");
        myId = String(me.id);
      }
      const carts = parseCarts(current["carrinhos_abandonados"]).filter((cart) => {
        if (cart.id !== data.id) return true;
        if (!admin && cart.vendedor_id !== myId) return true;
        touched = true;
        return false;
      });
      return { ...current, carrinhos_abandonados: carts };
    });
    if (!touched) throw new Error("Carrinho não encontrado.");
    return { ok: true };
  });

export const deleteCustomer = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ userId: z.string().min(1) }))
  .handler(async ({ context, data }) => {
    await requireAdmin(context.supabase, context.userId);
    const admin = await getAdminClient();

    try {
      await admin.auth.admin.deleteUser(data.userId);
    } catch {
      // best-effort auth removal
    }

    await mutateStoreData((current) => {
      const deleted = parseDeletedIds(current["clientes_excluidos"]);
      return {
        ...current,
        clientes: parseProfiles(current["clientes"]).filter(
          (profile) => profile.id !== data.userId,
        ),
        carrinhos_abandonados: parseCarts(current["carrinhos_abandonados"]).filter(
          (cart) => cart.user_id !== data.userId,
        ),
        clientes_excluidos: Array.from(new Set([...deleted, data.userId])),
      };
    });

    return { ok: true };
  });

// --- scoped aliases ---

export const listAbandonedCartsByVendedor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ vendedorId: z.string().optional() }).optional())
  .handler(async () => listAbandonedCarts());

export const updateAbandonedCartStatusByVendedor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().min(1), status: z.enum(["aberto", "convertido"]) }))
  .handler(async ({ data }) => updateAbandonedCartStatus({ data }));
