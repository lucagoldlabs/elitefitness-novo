import { createFileRoute, Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowLeft,
  ExternalLink,
  Loader2,
  LogOut,
  Package,
  Save,
  ShieldCheck,
  ShoppingBag,
  UserRound,
} from "lucide-react";
import { catalogQuery } from "@/lib/store-query";
import { supabase } from "@/integrations/supabase/client";
import { saveMyProfile, type CustomerProfile } from "@/lib/customers.functions";
import { listMyOrders, type Order } from "@/lib/orders.functions";
import { useCustomer } from "@/hooks/use-customer";
import { clearLocalCustomer, isLocalCustomerId, saveLocalCustomer } from "@/lib/local-customer";
import { CustomerAuthForm } from "@/components/customer/customer-auth-form";
import { Button } from "@/components/ui/button";
import { useVendorSite } from "@/lib/vendor-site-context";

export const Route = createFileRoute("/conta")({
  validateSearch: (search: Record<string, unknown>) => {
    if (typeof search["redirect"] === "string") return { redirect: search["redirect"] };
    return {} as { redirect?: string };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  head: () => ({
    meta: [
      { title: "Minha conta — Elite Fitness" },
      { name: "description", content: "Acesse sua conta para comprar mais rápido." },
      { property: "og:title", content: "Minha conta — Elite Fitness" },
      { property: "og:description", content: "Acesse sua conta para comprar mais rápido." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: ContaPage,
});

function maskPhone(value: string) {
  return String(value ?? "").slice(0, 60);
}

const brl = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const orderStatus: Record<Order["status"], { label: string; className: string }> = {
  pendente: {
    label: "Aguardando pagamento",
    className: "border-primary/30 bg-primary/10 text-primary",
  },
  pago: { label: "Pago", className: "border-primary/40 bg-primary/15 text-primary" },
  cancelado: {
    label: "Cancelado",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  enviado: { label: "Enviado", className: "border-sky-500/30 bg-sky-500/10 text-sky-400" },
};

export function ContaPage() {
  const { data } = useSuspenseQuery(catalogQuery);
  const vendorSite = useVendorSite();
  const siteSlug = vendorSite?.slug ?? null;
  const vendedor = vendorSite?.vendedor ?? null;
  const basePath = siteSlug ? `/${siteSlug}` : "";
  const baseStore = data.settings;
  const LOJA = vendedor
    ? { ...baseStore, nome: (vendedor as any).nome || baseStore.nome }
    : baseStore;
  const navigate = useNavigate();
  const search = useSearch({ strict: false }) as Record<string, unknown>;
  const redirect = typeof search["redirect"] === "string" ? search["redirect"] : undefined;
  const { loading, user, profile, reload } = useCustomer();

  useEffect(() => {
    if (!loading && user && profile && redirect) {
      const target = String(redirect);
      if (siteSlug) {
        if (target === "/checkout" || target === `/${siteSlug}/checkout`) {
          navigate({ to: `${basePath}/checkout` as any });
        }
      } else if (target === "/checkout") {
        navigate({ to: "/checkout" });
      }
    }
  }, [loading, user, profile, redirect, navigate, siteSlug, basePath]);

  return (
    <div className={`min-h-screen bg-background font-sans text-foreground theme-${LOJA.tema}`}>
      <header className="border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-4">
          <Link
            to={(basePath || "/") as any}
            className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-4" /> Voltar à loja
          </Link>
          <span className="font-display text-xl font-bold tracking-wide text-gold sm:text-2xl">
            {LOJA.nome.toUpperCase()}
          </span>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-primary">
            <ShieldCheck className="size-4" />
            <span className="hidden sm:inline">Área do cliente</span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
        {loading ? (
          <div className="flex items-center justify-center py-20 text-muted-foreground">
            <Loader2 className="mr-2 size-5 animate-spin" /> Carregando sua conta...
          </div>
        ) : !user ? (
          <div className="mx-auto max-w-md">
            <div className="mb-6 text-center">
              <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-primary/10 ring-1 ring-primary/30">
                <UserRound className="size-8 text-primary" />
              </div>
              <h1 className="mt-4 font-display text-3xl font-bold">Minha conta</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                Entre ou crie seu cadastro para finalizar compras mais rápido.
              </p>
            </div>
            <CustomerAuthForm
              onAuthenticated={reload}
              description="Seus dados de contato ficam salvos e você pode alterá-los quando quiser."
            />
          </div>
        ) : (
          <div className="space-y-6">
            <CustomerOrders
              vendedorId={siteSlug ? (vendedor as any)?.id : undefined}
              basePath={basePath}
              local={isLocalCustomerId(user?.id)}
            />
            <ProfileEditor
              key={profile?.updated_at ?? user.id}
              profile={profile}
              onSaved={reload}
              onLogout={async () => {
                if (isLocalCustomerId(user?.id)) {
                  clearLocalCustomer();
                } else {
                  await supabase.auth.signOut();
                }
                await reload();
                navigate({ to: (basePath || "/") as any });
              }}
            />
          </div>
        )}
      </main>
    </div>
  );
}

function CustomerOrders({
  vendedorId,
  basePath = "",
  local = false,
}: {
  vendedorId?: string;
  basePath?: string;
  local?: boolean;
}) {
  const fetchOrders = useServerFn(listMyOrders);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (local) {
      setOrders([]);
      setError("");
      setLoading(false);
      return;
    }
    let active = true;
    async function load() {
      setLoading(true);
      setError("");
      try {
        const rows = await fetchOrders(
          vendedorId ? ({ data: { vendedor_id: vendedorId } } as any) : (undefined as any),
        );
        if (!active) return;
        setOrders(rows);
      } catch {
        if (active) setError("Não foi possível carregar seus pedidos agora.");
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [fetchOrders, vendedorId, local]);

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-xl font-bold">
          <Package className="size-5 text-primary" /> Meus pedidos
        </h2>
        {!loading && (
          <span className="text-xs font-semibold text-muted-foreground">
            {orders.length} pedido(s)
          </span>
        )}
      </div>

      {loading ? (
        <div className="mt-4 flex items-center text-sm text-muted-foreground">
          <Loader2 className="mr-2 size-4 animate-spin" /> Carregando pedidos...
        </div>
      ) : error ? (
        <p className="mt-4 text-sm font-semibold text-destructive">{error}</p>
      ) : orders.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">
          Você ainda não fez pedidos nesta loja. Quando comprar, seus pedidos e valores aparecem
          aqui.
        </p>
      ) : (
        <ul className="mt-4 space-y-3">
          {orders.map((order) => {
            const status = orderStatus[order.status];
            const subtotal = order.itens.reduce(
              (sum, item) => sum + item.preco * item.quantidade,
              0,
            );
            return (
              <li key={order.id} className="rounded-xl border border-border bg-background/60 p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-sm font-bold text-foreground">
                      #{order.id.slice(0, 8).toUpperCase()}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(order.created_at).toLocaleString("pt-BR")}
                    </p>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${status.className}`}
                  >
                    {status.label}
                  </span>
                </div>

                <ul className="mt-3 space-y-1 text-sm">
                  {order.itens.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-start justify-between gap-3 text-muted-foreground"
                    >
                      <span>
                        {item.quantidade}x {item.nome}
                      </span>
                      <span className="shrink-0 font-semibold text-foreground">
                        {brl(item.preco * item.quantidade)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="mt-3 space-y-1 border-t border-border pt-3 text-sm">
                  <div className="flex justify-between text-muted-foreground">
                    <span>Subtotal</span>
                    <span>{brl(subtotal)}</span>
                  </div>
                  <div className="flex justify-between text-muted-foreground">
                    <span>Frete</span>
                    <span>{order.frete === 0 ? "Grátis" : brl(order.frete)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-foreground">
                    <span>Total</span>
                    <span className="text-primary">{brl(order.total)}</span>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2 text-xs text-muted-foreground">
                  <span className="rounded-full border border-border px-2.5 py-1">
                    {order.pagamento === "pix" ? "Pix" : "Cartão"}
                  </span>
                  {order.tracking && (
                    <span className="rounded-full border border-border px-2.5 py-1">
                      Rastreio: <span className="font-mono text-foreground">{order.tracking}</span>
                    </span>
                  )}
                </div>

                {order.trackingLink && (
                  <a
                    href={order.trackingLink}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                  >
                    Acompanhar entrega <ExternalLink className="size-3.5" />
                  </a>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-5">
        <Button asChild variant="outline">
          <Link to={(basePath || "/") as any}>
            <ShoppingBag className="size-4" /> Continuar comprando
          </Link>
        </Button>
      </div>
    </section>
  );
}

function ProfileEditor({
  profile,
  onSaved,
  onLogout,
}: {
  profile: CustomerProfile | null;
  onSaved: () => Promise<void>;
  onLogout: () => Promise<void>;
}) {
  const saveProfile = useServerFn(saveMyProfile);
  const [nome, setNome] = useState(profile?.nome ?? "");
  const [whatsapp, setWhatsapp] = useState(profile?.whatsapp ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setBusy(true);
    try {
      if (isLocalCustomerId(profile?.id)) {
        saveLocalCustomer({
          nome: nome.trim() || "Cliente",
          whatsapp: whatsapp.trim(),
        });
      } else {
        await saveProfile({
          data: {
            nome: nome.trim() || "Cliente",
            whatsapp: whatsapp.trim(),
          },
        }).catch(() => {});
      }
      await onSaved();
      setMessage("Dados salvos.");
    } catch {
      setMessage("Não foi possível salvar agora. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5 sm:p-6">
      <h2 className="flex items-center gap-2 font-display text-xl font-bold">
        <UserRound className="size-5 text-primary" /> Meus dados
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Ajuste seu contato quando quiser.</p>

      <form onSubmit={submit} className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <label className="grid gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground sm:col-span-2">
          Nome
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Seu nome (opcional)"
            autoComplete="name"
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal normal-case tracking-normal text-foreground outline-none focus:border-ring"
          />
        </label>
        <label className="grid gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
          Telefone / WhatsApp
          <input
            value={whatsapp}
            onChange={(e) => setWhatsapp(maskPhone(e.target.value))}
            placeholder="Telefone ou WhatsApp (opcional)"
            autoComplete="tel"
            maxLength={60}
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm font-normal normal-case tracking-normal text-foreground outline-none focus:border-ring"
          />
        </label>

        {message && (
          <p className="sm:col-span-2 text-sm font-semibold text-primary" role="status">
            {message}
          </p>
        )}

        <div className="flex flex-wrap gap-3 sm:col-span-2">
          <Button
            type="submit"
            disabled={busy}
            className="rounded-xl bg-gold px-5 font-bold text-primary-foreground"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {busy ? "Salvando..." : "Salvar dados"}
          </Button>
          <Button type="button" variant="outline" onClick={onLogout} className="rounded-xl">
            <LogOut className="size-4" /> Sair da conta
          </Button>
        </div>
      </form>
    </section>
  );
}
