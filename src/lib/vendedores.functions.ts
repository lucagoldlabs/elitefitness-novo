import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { VENDEDORES_CONFIG } from "@/config/vendedores";
import { z } from "zod";

export const vendedorSchema = z.object({
  id: z.string().optional(),
  nome: z.string().trim().min(1).max(200),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9-]+$/, "Use apenas letras minusculas, numeros e hifens."),
  whatsapp: z.string().regex(/^\d{8,15}$/, "WhatsApp deve conter DDI e apenas numeros."),
  chavePix: z.string().max(200).default(""),
  nomeRecebedorPix: z.string().max(200).default(""),
  linkCartao: z.string().max(2000).optional().default(""),
  parcelasCartao: z.number().int().min(1).max(24).optional().default(12),
  bannerUrl: z.string().max(2000).optional().default(""),
  logoUrl: z.string().max(2000).optional().default(""),
  slogan: z.string().max(300).optional().default(""),
  email: z.string().trim().toLowerCase().max(200).optional().default(""),
  ativo: z.boolean().default(true),
  mostrarPromocoes: z.boolean().optional().default(true),
  comissaoPercentual: z.number().min(0).max(100).optional().default(0),
  user_id: z.string().optional(),
  created_at: z.string().optional(),
});

export type Vendedor = {
  id: string;
  nome: string;
  slug: string;
  whatsapp: string;
  chavePix: string;
  nomeRecebedorPix: string;
  linkCartao?: string;
  parcelasCartao?: number;
  bannerUrl?: string;
  logoUrl?: string;
  slogan?: string;
  email?: string;
  ativo: boolean;
  mostrarPromocoes?: boolean;
  comissaoPercentual?: number;
  user_id?: string;
  created_at: string;
};

const solicitacaoSchema = z.object({
  id: z.string().optional(),
  user_id: z.string().optional(),
  nome: z.string().trim().min(1).max(200),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9-]+$/, "Use apenas letras minusculas, numeros e hifens."),
  whatsapp: z.string().regex(/^\d{8,15}$/, "WhatsApp deve conter DDI e apenas numeros."),
  chavePix: z.string().max(200).default(""),
  nomeRecebedorPix: z.string().max(200).default(""),
  slogan: z.string().max(300).optional().default(""),
  email: z.string().trim().toLowerCase().max(200).optional().default(""),
  status: z.enum(["pendente", "aprovado", "rejeitado"]).optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
});

export type SolicitacaoVendedor = {
  id: string;
  user_id: string;
  nome: string;
  slug: string;
  whatsapp: string;
  chavePix: string;
  nomeRecebedorPix: string;
  slogan?: string;
  email?: string;
  status: "pendente" | "aprovado" | "rejeitado";
  created_at: string;
  updated_at: string;
};

function normalizeSlug(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

function normalizeWhatsapp(value: string) {
  return value.replace(/\D/g, "").slice(0, 15);
}

async function getAdminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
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

async function provisionVendedorAuth(email: string, password: string): Promise<string> {
  const admin = await getAdminClient();
  const normalized = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error("Informe um e-mail valido para o acesso do vendedor.");
  }
  if (password.length < 8) {
    throw new Error("A senha do vendedor deve ter pelo menos 8 caracteres.");
  }
  let user = await findUserByEmail(admin, normalized);
  if (user) {
    const metadata = (user.user_metadata ?? {}) as Record<string, unknown>;
    const area = typeof metadata["area"] === "string" ? metadata["area"] : "";
    const isCustomer = Boolean(metadata["nome"] || metadata["whatsapp"]);
    if (area && area !== "vendedor") {
      throw new Error("Este e-mail ja pertence a outra conta. Use outro e-mail.");
    }
    if (!area && isCustomer) {
      throw new Error("Este e-mail ja pertence a um cliente. Use outro e-mail.");
    }
    const { error } = await admin.auth.admin.updateUserById(user.id, {
      password,
      email_confirm: true,
      user_metadata: { ...metadata, area: "vendedor" },
    });
    if (error) throw new Error("Nao foi possivel configurar o acesso do vendedor.");
    return user.id;
  }
  const { data: created, error } = await admin.auth.admin.createUser({
    email: normalized,
    password,
    email_confirm: true,
    user_metadata: { area: "vendedor" },
  });
  if (error || !created.user) {
    throw new Error("Nao foi possivel criar o acesso do vendedor.");
  }
  return created.user.id;
}

export const signupVendedor = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      email: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "E-mail invalido."),
      password: z.string().min(8, "A senha deve ter pelo menos 8 caracteres.").max(200),
    }),
  )
  .handler(async ({ data }) => {
    const admin = await getAdminClient();
    const email = data.email;
    let existed = false;
    let user = await findUserByEmail(admin, email);
    if (user) {
      existed = true;
    } else {
      const { data: created, error } = await admin.auth.admin.createUser({
        email,
        password: data.password,
        email_confirm: true,
        user_metadata: { area: "vendedor" },
      });
      if (error || !created.user) {
        const msg = (error?.message || "").toLowerCase();
        const already =
          msg.includes("already") || msg.includes("registered") || msg.includes("exists");
        if (!already) throw new Error("Nao foi possivel criar sua conta. Tente novamente.");
        user = await findUserByEmail(admin, email);
        if (!user) throw new Error("Nao foi possivel criar sua conta. Tente novamente.");
        existed = true;
      } else {
        user = created.user;
      }
    }
    if (user) {
      await admin.auth.admin.updateUserById(user.id, { email_confirm: true }).catch(() => {});
    }
    return { ok: true, existed };
  });

export const confirmVendedorEmail = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      email: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "E-mail invalido."),
      password: z.string().min(1).max(200),
    }),
  )
  .handler(async ({ data }) => {
    const url = process.env["SUPABASE_URL"] || process.env["VITE_SUPABASE_URL"];
    const key =
      process.env["SUPABASE_PUBLISHABLE_KEY"] ||
      process.env["VITE_SUPABASE_PUBLISHABLE_KEY"] ||
      process.env["SUPABASE_ANON_KEY"];
    if (!url || !key) throw new Error("Nao foi possivel confirmar sua conta. Tente novamente.");
    const { createClient } = await import("@supabase/supabase-js");
    const pub = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { error } = await pub.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });
    if (!error) return { ok: true, confirmed: false };
    const message = (error.message || "").toLowerCase();
    if (!message.includes("not confirmed")) {
      throw new Error("E-mail ou senha invalidos.");
    }
    const admin = await getAdminClient();
    const user = await findUserByEmail(admin, data.email);
    if (!user) throw new Error("Conta nao encontrada. Crie sua conta novamente.");
    const { error: confirmError } = await admin.auth.admin.updateUserById(user.id, {
      email_confirm: true,
    });
    if (confirmError) throw new Error("Nao foi possivel liberar seu acesso. Tente novamente.");
    return { ok: true, confirmed: true };
  });

function parseVendedores(value: unknown): Vendedor[] {
  if (!Array.isArray(value)) return [];
  const out: Vendedor[] = [];
  for (const item of value) {
    const parsed = vendedorSchema.safeParse(item);
    if (parsed.success && parsed.data.id && parsed.data.created_at) {
      out.push(parsed.data as Vendedor);
    }
  }
  return out;
}

function parseSolicitacoes(value: unknown): SolicitacaoVendedor[] {
  if (!Array.isArray(value)) return [];
  const out: SolicitacaoVendedor[] = [];
  for (const item of value) {
    const parsed = solicitacaoSchema.safeParse(item);
    if (
      parsed.success &&
      parsed.data.id &&
      parsed.data.user_id &&
      parsed.data.created_at &&
      parsed.data.status
    ) {
      out.push({
        ...parsed.data,
        updated_at: parsed.data.updated_at || parsed.data.created_at,
      } as SolicitacaoVendedor);
    }
  }
  return out;
}

async function readStore() {
  const admin = await getAdminClient();
  const { data, error } = await admin
    .from("store_settings")
    .select("data")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error("Nao foi possivel carregar os vendedores.");
  return (data?.data as Record<string, unknown> | null) ?? {};
}

async function readVendedores(): Promise<Vendedor[]> {
  const raw = await readStore();
  return parseVendedores(raw["vendedores"]);
}

async function mutateStore(
  mutator: (raw: Record<string, unknown>) => Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const admin = await getAdminClient();
  for (let attempt = 0; attempt < 12; attempt++) {
    const { data, error } = await admin
      .from("store_settings")
      .select("data,revision")
      .eq("id", 1)
      .maybeSingle();
    if (error) throw new Error("Nao foi possivel carregar os vendedores.");
    const raw = (data?.data as Record<string, unknown> | null) ?? {};
    const nextRaw = mutator(raw);
    const nextData = nextRaw as unknown as Json;
    const hasRevision = data?.revision !== null && data?.revision !== undefined;
    const revision = Number(data?.revision ?? 0);
    if (!data) {
      const { error: insertError } = await admin
        .from("store_settings")
        .insert({ id: 1, data: nextData, revision: 1 });
      if (!insertError) return nextRaw;
      continue;
    }
    const update = admin
      .from("store_settings")
      .update({ data: nextData, revision: revision + 1 }, { count: "exact" })
      .eq("id", 1);
    const { count, error: updateError } = await (hasRevision
      ? update.eq("revision", revision)
      : update.is("revision", null));
    if (updateError) throw new Error("Nao foi possivel atualizar os vendedores.");
    if (count && count > 0) return nextRaw;
    await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1) + Math.random() * 40));
  }
  const { data: latest, error: latestError } = await admin
    .from("store_settings")
    .select("data,revision")
    .eq("id", 1)
    .maybeSingle();
  if (latestError) throw new Error("Nao foi possivel carregar os vendedores.");
  const latestRaw = (latest?.data as Record<string, unknown> | null) ?? {};
  const latestNext = mutator(latestRaw);
  const latestData = latestNext as unknown as Json;
  if (!latest) {
    const { error } = await admin
      .from("store_settings")
      .insert({ id: 1, data: latestData, revision: 1 });
    if (error) throw new Error("Nao foi possivel atualizar os vendedores.");
    return latestNext;
  }
  const { error: finalError } = await admin
    .from("store_settings")
    .update({ data: latestData, revision: Number(latest.revision ?? 0) + 1 })
    .eq("id", 1);
  if (finalError) throw new Error("Nao foi possivel atualizar os vendedores.");
  return latestNext;
}

async function mutateVendedores(
  mutator: (vendedores: Vendedor[]) => Vendedor[],
): Promise<Vendedor[]> {
  let result: Vendedor[] = [];
  await mutateStore((raw) => {
    result = mutator(parseVendedores(raw["vendedores"]));
    return { ...raw, vendedores: result };
  });
  return result;
}

async function requireAdmin(context: any) {
  const { data: role } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (!role) throw new Error("Acesso nao autorizado.");
}

export const listVendedores = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const vendedores = await readVendedores();
    return vendedores.sort((a, b) => b.created_at.localeCompare(a.created_at));
  });

export const createVendedor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    vendedorSchema
      .omit({ id: true, user_id: true, created_at: true })
      .extend({ password: z.string().min(8).max(200).optional() }),
  )
  .handler(async ({ context, data }) => {
    await requireAdmin(context);
    const { password, ...rest } = data;
    const slug = normalizeSlug(rest.slug);
    const whatsapp = normalizeWhatsapp(rest.whatsapp);
    if (slug.length < 2) throw new Error("Slug invalido.");
    const vendedores = await readVendedores();
    if (vendedores.some((v) => v.slug === slug)) throw new Error("Este slug ja esta em uso.");
    const email = (rest.email || "").trim().toLowerCase();
    if (email) {
      if (!password) throw new Error("Defina uma senha para o acesso do vendedor.");
      if (vendedores.some((v) => (v.email || "").toLowerCase() === email)) {
        throw new Error("Este e-mail ja esta vinculado a outro vendedor.");
      }
    }
    const vendedor: Vendedor = {
      ...rest,
      slug,
      whatsapp,
      email,
      id: crypto.randomUUID(),
      created_at: new Date().toISOString(),
    } as Vendedor;
    if (email && password) {
      vendedor.user_id = await provisionVendedorAuth(email, password);
    }
    await mutateVendedores((list) => [vendedor, ...list]);
    return { ok: true, id: vendedor.id };
  });

export const updateVendedor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      id: z.string().min(1),
      nome: z.string().trim().min(1).max(200),
      slug: z
        .string()
        .trim()
        .min(2)
        .max(50)
        .regex(/^[a-z0-9-]+$/),
      whatsapp: z.string().regex(/^\d{8,15}$/),
      chavePix: z.string().max(200).default(""),
      nomeRecebedorPix: z.string().max(200).default(""),
      bannerUrl: z.string().max(2000).optional().default(""),
      logoUrl: z.string().max(2000).optional().default(""),
      slogan: z.string().max(300).optional().default(""),
      email: z.string().trim().toLowerCase().max(200).optional().default(""),
      password: z.string().min(8).max(200).optional(),
      ativo: z.boolean(),
      mostrarPromocoes: z.boolean().optional(),
      comissaoPercentual: z.number().min(0).max(100).optional().default(0),
    }),
  )
  .handler(async ({ context, data }) => {
    await requireAdmin(context);
    const { password, mostrarPromocoes, ...rest } = data;
    const slug = normalizeSlug(rest.slug);
    const whatsapp = normalizeWhatsapp(rest.whatsapp);
    const vendedores = await readVendedores();
    if (vendedores.some((v) => v.slug === slug && v.id !== rest.id))
      throw new Error("Este slug ja esta em uso.");
    const email = (rest.email || "").trim().toLowerCase();
    let userId: string | undefined;
    if (email) {
      if (vendedores.some((v) => v.id !== rest.id && (v.email || "").toLowerCase() === email)) {
        throw new Error("Este e-mail ja esta vinculado a outro vendedor.");
      }
      if (password) {
        userId = await provisionVendedorAuth(email, password);
      }
    }
    rest.email = email;
    await mutateVendedores((list) =>
      list.map((v) =>
        v.id === rest.id
          ? {
              ...v,
              ...rest,
              ...(mostrarPromocoes === undefined ? {} : { mostrarPromocoes }),
              slug,
              whatsapp,
              id: v.id,
              created_at: v.created_at,
              ...(userId ? { user_id: userId } : {}),
            }
          : v,
      ),
    );
    return { ok: true };
  });

export const deleteVendedor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ context, data }) => {
    await requireAdmin(context);
    await mutateVendedores((vendedores) => vendedores.filter((v) => v.id !== data.id));
    return { ok: true };
  });

const VENDEDOR_DB_TIMEOUT_MS = 5000;

function withVendedorTimeout<T>(promise: Promise<T>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error("Tempo esgotado ao carregar o vendedor.")),
      VENDEDOR_DB_TIMEOUT_MS,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export const getVendedorBySlug = createServerFn({ method: "GET" })
  .inputValidator(z.object({ slug: z.string().min(1) }))
  .handler(async ({ data }) => {
    const slug = data.slug === "pspharma" ? "psfarma" : data.slug;
    const local = VENDEDORES_CONFIG.find((v) => v.slug === slug && v.ativo);
    if (local) return local;
    let vendedores: Vendedor[] = [];
    try {
      vendedores = await withVendedorTimeout(readVendedores());
    } catch {
      vendedores = [];
    }
    const vendedor = vendedores.find((v) => v.slug === data.slug && v.ativo);
    if (!vendedor) throw new Error("Vendedor nao encontrado.");
    return vendedor;
  });

export const linkUserToVendedor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ vendedorId: z.string().min(1) }))
  .handler(async ({ context, data }) => {
    await requireAdmin(context);
    const vendedores = await readVendedores();
    const vendedor = vendedores.find((v) => v.id === data.vendedorId);
    if (!vendedor) throw new Error("Vendedor nao encontrado.");
    await mutateVendedores((vs) =>
      vs.map((v) => (v.id === data.vendedorId ? { ...v, user_id: context.userId } : v)),
    );
    return { ok: true };
  });

export const getMyVendedor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const vendedores = await readVendedores();
    const vendedor = vendedores.find((v) => v.user_id === context.userId);
    if (!vendedor) throw new Error("Voce nao esta vinculado a nenhum vendedor.");
    return vendedor;
  });

export const vendorPaymentsSchema = z.object({
  whatsapp: z.string().regex(/^\d{8,15}$/, "WhatsApp deve conter DDI e apenas numeros."),
  chavePix: z.string().max(200).default(""),
  nomeRecebedorPix: z.string().max(200).default(""),
  linkCartao: z.string().max(2000).default(""),
  parcelasCartao: z.number().int().min(1).max(24).default(12),
});

export const updateMyVendedorPayments = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(vendorPaymentsSchema)
  .handler(async ({ context, data }) => {
    const vendedores = await readVendedores();
    const vendedor = vendedores.find((v) => v.user_id === context.userId);
    if (!vendedor) throw new Error("Voce nao esta vinculado a nenhum vendedor.");
    const whatsapp = normalizeWhatsapp(data.whatsapp);
    const updated: Vendedor = {
      ...vendedor,
      whatsapp,
      chavePix: data.chavePix.trim(),
      nomeRecebedorPix: data.nomeRecebedorPix.trim(),
      linkCartao: data.linkCartao.trim(),
      parcelasCartao: data.parcelasCartao,
    };
    await mutateVendedores((list) => list.map((v) => (v.id === vendedor.id ? updated : v)));
    return { ok: true };
  });

export const getMyVendedorAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const raw = await readStore();
    const rawVendedores = Array.isArray(raw["vendedores"])
      ? (raw["vendedores"] as unknown[])
      : [];
    const vendedor =
      (rawVendedores.find(
        (v) =>
          v &&
          typeof v === "object" &&
          (v as Record<string, unknown>)["user_id"] === context.userId,
      ) as Vendedor | undefined) ?? null;
    const solicitacoes = parseSolicitacoes(raw["solicitacoes_vendedores"]);
    const solicitacao =
      [...solicitacoes]
        .filter((s) => s.user_id === context.userId)
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0] || null;
    return { vendedor, solicitacao };
  });

export const requestVendedorAccess = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    solicitacaoSchema.pick({
      nome: true,
      slug: true,
      whatsapp: true,
      chavePix: true,
      nomeRecebedorPix: true,
      slogan: true,
    }),
  )
  .handler(async ({ context, data }) => {
    const now = new Date().toISOString();
    const { data: authData } = await context.supabase.auth.getUser();
    const email = (authData.user?.email ?? "").trim().toLowerCase();
    const slug = normalizeSlug(data.slug);
    const whatsapp = normalizeWhatsapp(data.whatsapp);
    if (slug.length < 2)
      throw new Error("Slug invalido. Use pelo menos 2 caracteres (letras, numeros ou hifens).");
    if (!/^\d{8,15}$/.test(whatsapp))
      throw new Error("WhatsApp invalido. Informe DDI + DDD + numero.");
    await mutateStore((raw) => {
      const vendedores = parseVendedores(raw["vendedores"]);
      const linked = vendedores.find((v) => v.user_id === context.userId);
      if (linked && linked.ativo) {
        throw new Error("Sua conta ja esta vinculada a um vendedor aprovado.");
      }
      const solicitacoes = parseSolicitacoes(raw["solicitacoes_vendedores"]);
      if (vendedores.some((v) => v.slug === slug && v.user_id !== context.userId)) {
        throw new Error("Este slug ja esta em uso. Escolha outro.");
      }
      if (
        solicitacoes.some(
          (s) => s.slug === slug && s.user_id !== context.userId && s.status === "pendente",
        )
      ) {
        throw new Error("Este slug ja esta em uso por outra solicitacao pendente. Escolha outro.");
      }
      const existing = solicitacoes.find((s) => s.user_id === context.userId);
      const next: SolicitacaoVendedor = {
        id: existing?.id || crypto.randomUUID(),
        user_id: context.userId,
        nome: data.nome.trim(),
        slug,
        whatsapp,
        chavePix: (data.chavePix || "").trim(),
        nomeRecebedorPix: (data.nomeRecebedorPix || "").trim(),
        slogan: (data.slogan || "").trim(),
        email,
        status: "pendente",
        created_at: existing?.created_at || now,
        updated_at: now,
      };
      return {
        ...raw,
        solicitacoes_vendedores: [
          next,
          ...solicitacoes.filter((s) => s.user_id !== context.userId),
        ],
      };
    });
    return { ok: true };
  });

export const listVendedorSolicitacoes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAdmin(context);
    const raw = await readStore();
    return parseSolicitacoes(raw["solicitacoes_vendedores"]).sort((a, b) =>
      b.updated_at.localeCompare(a.updated_at),
    );
  });

export const approveVendedorSolicitacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ context, data }) => {
    await requireAdmin(context);
    await mutateStore((raw) => {
      const solicitacoes = parseSolicitacoes(raw["solicitacoes_vendedores"]);
      const sol = solicitacoes.find((s) => s.id === data.id);
      if (!sol) throw new Error("Solicitacao nao encontrada.");
      const vendedores = parseVendedores(raw["vendedores"]);
      if (vendedores.some((v) => v.slug === sol.slug && v.user_id !== sol.user_id)) {
        throw new Error("Ja existe um vendedor com este slug.");
      }
      let nextVendedores = vendedores.filter((v) => v.user_id !== sol.user_id);
      const existingBySlug = nextVendedores.find((v) => v.slug === sol.slug);
      const vendedor: Vendedor = existingBySlug
        ? {
            ...existingBySlug,
            nome: sol.nome,
            slug: sol.slug,
            whatsapp: sol.whatsapp,
            chavePix: sol.chavePix,
            nomeRecebedorPix: sol.nomeRecebedorPix,
            slogan: sol.slogan || existingBySlug.slogan || "",
            email: sol.email || existingBySlug.email || "",
            ativo: true,
            user_id: sol.user_id,
          }
        : {
            id: crypto.randomUUID(),
            nome: sol.nome,
            slug: sol.slug,
            whatsapp: sol.whatsapp,
            chavePix: sol.chavePix,
            nomeRecebedorPix: sol.nomeRecebedorPix,
            bannerUrl: "",
            logoUrl: "",
            slogan: sol.slogan || "",
            email: sol.email || "",
            ativo: true,
            comissaoPercentual: 0,
            user_id: sol.user_id,
            created_at: new Date().toISOString(),
          };
      nextVendedores = [vendedor, ...nextVendedores.filter((v) => v.id !== vendedor.id)];
      const nextSolicitacoes = solicitacoes.map((s) =>
        s.id === data.id
          ? { ...s, status: "aprovado" as const, updated_at: new Date().toISOString() }
          : s,
      );
      return { ...raw, vendedores: nextVendedores, solicitacoes_vendedores: nextSolicitacoes };
    });
    return { ok: true };
  });

export const updateVendedorPromocoes = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      id: z.string().optional(),
      vendedorId: z.string().optional(),
      mostrarPromocoes: z.boolean(),
    }),
  )
  .handler(async ({ context, data }) => {
    const targetId = data.id || data.vendedorId;
    if (!targetId) throw new Error("ID do vendedor obrigatorio.");
    const vendedores = await readVendedores();
    const vendedor = vendedores.find((v) => v.id === targetId);
    if (!vendedor) throw new Error("Vendedor nao encontrado.");
    const { data: role } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (!role && vendedor.user_id !== context.userId) {
      throw new Error("Acesso nao autorizado.");
    }
    await mutateVendedores((list) =>
      list.map((v) => (v.id === targetId ? { ...v, mostrarPromocoes: data.mostrarPromocoes } : v)),
    );
    return { ok: true };
  });

export const rejectVendedorSolicitacao = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ context, data }) => {
    await requireAdmin(context);
    await mutateStore((raw) => {
      const solicitacoes = parseSolicitacoes(raw["solicitacoes_vendedores"]);
      if (!solicitacoes.some((s) => s.id === data.id))
        throw new Error("Solicitacao nao encontrada.");
      return {
        ...raw,
        solicitacoes_vendedores: solicitacoes.map((s) =>
          s.id === data.id
            ? { ...s, status: "rejeitado" as const, updated_at: new Date().toISOString() }
            : s,
        ),
      };
    });
    return { ok: true };
  });
