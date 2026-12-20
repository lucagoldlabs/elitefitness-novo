import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { z } from "zod";

// --- schemas ----------------------------------------------------------------

export const orderItemSchema = z.object({
  id: z.string().max(100),
  nome: z.string().max(200),
  quantidade: z.number().int().positive(),
  preco: z.number().nonnegative(),
});

export const saveOrderSchema = z.object({
  id: z.string().uuid().optional(),
  comanda: z.string().min(1).max(8000),
  destinatario: z.string().min(1).max(200),
  cpf: z.string().min(1).max(20),
  telefone: z.string().min(1).max(30),
  email: z.string().max(200).optional().default(""),
  cep: z.string().min(1).max(20),
  endereco: z.string().min(1).max(300),
  numero: z.string().min(1).max(30),
  bairro: z.string().min(1).max(120),
  complemento: z.string().max(200).optional().default(""),
  cidade: z.string().min(1).max(120),
  estado: z.string().min(2).max(2),
  pagamento: z.enum(["pix", "cartao"]),
  frete: z.number().nonnegative(),
  total: z.number().nonnegative(),
  vendedor_id: z.string().optional(),
  itens: z.array(orderItemSchema).min(1).max(100),
});

const orderSchema = saveOrderSchema.extend({
  id: z.string(),
  customer_id: z.string().optional(),
  status: z.enum(["pendente", "pago", "cancelado", "enviado"]),
  tracking: z.string().optional().default(""),
  trackingNome: z.string().optional().default(""),
  trackingLink: z.string().optional().default(""),
  created_at: z.string(),
  paid_at: z.string().nullable().optional(),
  vendedor_id: z.string().optional(),
});

export type Order = z.infer<typeof orderSchema>;
export type OrderStatus = Order["status"];

// --- storage helpers (orders live inside store_settings.data.pedidos) --------

async function getAdminClient() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

function parseOrders(value: unknown): Order[] {
  if (!Array.isArray(value)) return [];
  const parsed: Order[] = [];
  for (const item of value) {
    const result = orderSchema.safeParse({
      ...(item as object),
      status: (item as any)?.status === "enviado" ? "enviado" : (item as any)?.status,
    });
    if (result.success) parsed.push(result.data);
  }
  return parsed;
}

async function readOrders(): Promise<Order[]> {
  const admin = await getAdminClient();
  const { data, error } = await admin
    .from("store_settings")
    .select("data")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error("Não foi possível carregar os pedidos.");
  const raw = (data?.data as Record<string, unknown> | null) ?? {};
  return parseOrders(raw["pedidos"]);
}

async function mutateOrders(mutator: (orders: Order[]) => Order[]): Promise<Order[]> {
  const admin = await getAdminClient();
  for (let attempt = 0; attempt < 12; attempt++) {
    const { data, error } = await admin
      .from("store_settings")
      .select("data,revision")
      .eq("id", 1)
      .maybeSingle();
    if (error) throw new Error("Não foi possível carregar os pedidos.");

    const raw = (data?.data as Record<string, unknown> | null) ?? {};
    const orders = parseOrders(raw["pedidos"]);
    const next = mutator(orders);
    const nextData = { ...raw, pedidos: next } as unknown as Json;
    const hasRevision = data?.revision !== null && data?.revision !== undefined;
    const revision = Number(data?.revision ?? 0);

    if (!data) {
      const { error: insertError } = await admin
        .from("store_settings")
        .insert({ id: 1, data: nextData, revision: 1 });
      if (!insertError) return next;
      continue;
    }

    const update = admin
      .from("store_settings")
      .update({ data: nextData, revision: revision + 1 }, { count: "exact" })
      .eq("id", 1);
    const { count, error: updateError } = await (hasRevision
      ? update.eq("revision", revision)
      : update.is("revision", null));
    if (updateError) throw new Error("Não foi possível atualizar os pedidos.");
    if (count && count > 0) return next;

    await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1) + Math.random() * 40));
  }

  const { data: latest, error: latestError } = await admin
    .from("store_settings")
    .select("data,revision")
    .eq("id", 1)
    .maybeSingle();
  if (latestError) throw new Error("Não foi possível carregar os pedidos.");
  const latestRaw = (latest?.data as Record<string, unknown> | null) ?? {};
  const latestNext = mutator(parseOrders(latestRaw["pedidos"]));
  const latestData = { ...latestRaw, pedidos: latestNext } as unknown as Json;
  if (!latest) {
    const { error } = await admin
      .from("store_settings")
      .insert({ id: 1, data: latestData, revision: 1 });
    if (error) throw new Error("Não foi possível atualizar os pedidos.");
    return latestNext;
  }
  const { error: finalError } = await admin
    .from("store_settings")
    .update({ data: latestData, revision: Number(latest.revision ?? 0) + 1 })
    .eq("id", 1);
  if (finalError) throw new Error("Não foi possível atualizar os pedidos.");
  return latestNext;
}

async function getAccess(context: any): Promise<{ isAdmin: boolean; vendedorId: string | null }> {
  const { data: role } = await context.supabase.rpc("has_role", {
    _user_id: context.userId,
    _role: "admin",
  });
  if (role) return { isAdmin: true, vendedorId: null };
  const admin = await getAdminClient();
  const { data } = await admin.from("store_settings").select("data").eq("id", 1).maybeSingle();
  const raw = (data?.data as Record<string, unknown> | null) ?? {};
  const vendedores = Array.isArray(raw["vendedores"]) ? raw["vendedores"] : [];
  const me = vendedores.find((v: any) => v?.user_id === context.userId && v?.ativo);
  if (!me?.id) throw new Error("Acesso não autorizado.");
  return { isAdmin: false, vendedorId: String(me.id) };
}

async function requireAdmin(context: any) {
  const access = await getAccess(context);
  if (!access.isAdmin) throw new Error("Acesso não autorizado.");
}

// --- save order (authenticated – called by checkout) ------------------------

export const saveOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(saveOrderSchema)
  .handler(async ({ context, data }) => {
    const { id: providedId, ...rest } = data;
    const order: Order = {
      ...rest,
      vendedor_id: rest.vendedor_id || undefined,
      complemento: rest.complemento ?? "",
      tracking: "",
      trackingNome: "",
      trackingLink: "",
      id: providedId ?? crypto.randomUUID(),
      customer_id: context.userId,
      status: "pendente",
      created_at: new Date().toISOString(),
      paid_at: null,
    };
    await mutateOrders((orders) =>
      [order, ...orders.filter((existing) => existing.id !== order.id)].slice(0, 500),
    );
    return { ok: true, id: order.id };
  });

// --- list orders (scoped: admin = all, vendedor = own) --------------------

export const listOrders = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const access = await getAccess(context);
    const orders = await readOrders();
    const scoped = access.isAdmin
      ? orders
      : orders.filter((o) => o.vendedor_id === access.vendedorId);
    return scoped.sort((a, b) => b.created_at.localeCompare(a.created_at));
  });

export const listMyOrders = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ vendedor_id: z.string().optional() }).optional())
  .handler(async ({ context, data }) => {
    const { data: userData } = await context.supabase.auth.getUser();
    const email = (userData.user?.email ?? "").trim().toLowerCase();
    const orders = await readOrders();
    return orders
      .filter((order) => {
        const mine =
          order.customer_id === context.userId ||
          (!!email && order.email.trim().toLowerCase() === email);
        if (!mine) return false;
        if (data?.vendedor_id) return (order.vendedor_id || "") === data.vendedor_id;
        return true;
      })
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  });

export const listOrdersByVendedor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ vendedorId: z.string().optional() }).optional())
  .handler(async ({ context, data }) => {
    const access = await getAccess(context);
    const orders = await readOrders();
    let scoped = access.isAdmin
      ? orders
      : orders.filter((o) => o.vendedor_id === access.vendedorId);
    if (access.isAdmin && data?.vendedorId)
      scoped = scoped.filter((o) => o.vendedor_id === data.vendedorId);
    return scoped.sort((a, b) => b.created_at.localeCompare(a.created_at));
  });

// --- update order status (scoped) -----------------------------------------

export const updateOrderStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      id: z.string().min(1),
      status: z.enum(["pendente", "pago", "cancelado", "enviado"]),
    }),
  )
  .handler(async ({ context, data }) => {
    const access = await getAccess(context);
    const now = new Date().toISOString();
    let touched = false;
    await mutateOrders((orders) =>
      orders.map((order) => {
        if (order.id !== data.id) return order;
        if (!access.isAdmin && order.vendedor_id !== access.vendedorId) return order;
        touched = true;
        return {
          ...order,
          status: data.status,
          paid_at: data.status === "pago" ? now : data.status === "pendente" ? null : order.paid_at,
        };
      }),
    );
    if (!touched) throw new Error("Pedido não encontrado.");
    return { ok: true };
  });

export const updateOrderStatusByVendedor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      id: z.string().min(1),
      status: z.enum(["pendente", "pago", "cancelado", "enviado"]),
    }),
  )
  .handler(async ({ data }) => updateOrderStatus({ data }));

export const updateOrderTrackingByVendedor = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      id: z.string().min(1),
      tracking: z.string().trim().max(100).optional().default(""),
      trackingLink: z
        .string()
        .trim()
        .max(2000)
        .refine((v) => !v || /^https:\/\//.test(v), "Use um link HTTPS.")
        .optional()
        .default(""),
    }),
  )
  .handler(async ({ data }) => updateOrderTracking({ data }));

// --- delete order (admin only) ---------------------------------------------

export const deleteOrder = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(z.object({ id: z.string().min(1) }))
  .handler(async ({ context, data }) => {
    await requireAdmin(context);
    await mutateOrders((orders) => orders.filter((order) => order.id !== data.id));
    return { ok: true };
  });

// --- update order tracking (scoped) ---------------------------------------

export const updateOrderTracking = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      id: z.string().min(1),
      tracking: z.string().trim().max(100).optional().default(""),
      trackingLink: z
        .string()
        .trim()
        .max(2000)
        .refine((v) => !v || /^https:\/\//.test(v), "Use um link HTTPS.")
        .optional()
        .default(""),
    }),
  )
  .handler(async ({ context, data }) => {
    const access = await getAccess(context);
    const codigo = data.tracking.trim();
    const link = codigo ? data.trackingLink.trim() : "";
    let touched = false;
    await mutateOrders((orders) =>
      orders.map((order) => {
        if (order.id !== data.id) return order;
        if (!access.isAdmin && order.vendedor_id !== access.vendedorId) return order;
        touched = true;
        return {
          ...order,
          tracking: codigo,
          trackingNome: codigo ? order.destinatario : "",
          trackingLink: link,
        };
      }),
    );
    if (!touched) throw new Error("Pedido não encontrado.");
    return { ok: true };
  });

export async function syncOrderTrackingRecord(
  codigo: string,
  nome: string,
  link: string,
  oldCodigo?: string,
) {}

export async function clearOrderTracking(codigo: string) {}
