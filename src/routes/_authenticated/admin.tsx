import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient, queryOptions } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import {
  Package,
  Settings,
  CreditCard,
  Truck,
  Image,
  Plus,
  Pencil,
  Trash2,
  Save,
  ExternalLink,
  LogOut,
  ShieldCheck,
  X,
  ClipboardList,
  Users,
  ShoppingCart,
  ShieldAlert,
  BarChart3,
  Star,
  Flame,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Check, ImageField } from "@/components/admin/fields";
import { OrdersPanel } from "@/components/admin/orders-panel";
import { CustomersPanel } from "@/components/admin/customers-panel";
import { BannersPanel } from "@/components/admin/banners-panel";
import { AbandonedCartsPanel } from "@/components/admin/abandoned-carts-panel";
import { VendedoresPanel } from "@/components/admin/vendedores-panel";
import { PromocoesPanel } from "@/components/admin/promocoes-panel";
import { MetricsPanel } from "@/components/admin/metrics-panel";
import { catalogQuery } from "@/lib/store-query";
import {
  adminData,
  activateAdmin,
  saveProduct,
  deleteProduct,
  saveSettings,
} from "@/lib/store.functions";
import { clearVendorHistory } from "@/lib/admin-maintenance.functions";
import { updateMyVendedorPayments, vendorPaymentsSchema } from "@/lib/vendedores.functions";
import {
  productSchema,
  settingsSchema,
  type StoreProduct,
  type StoreSettings,
} from "@/lib/store-schema";
import { matchesSearch, brandKey } from "@/lib/search";
import { supabase } from "@/integrations/supabase/client";

const adminQuery = queryOptions({ queryKey: ["admin-data"], queryFn: () => adminData() });
export const Route = createFileRoute("/_authenticated/admin")({
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(catalogQuery),
      context.queryClient.ensureQueryData(adminQuery),
    ]);
  },
  head: () => ({
    meta: [
      { title: "Painel da loja — Elite Fitness" },
      { name: "description", content: "Gerencie o catálogo e as configurações da sua loja." },
      { property: "og:title", content: "Painel da loja — Elite Fitness" },
      {
        property: "og:description",
        content: "Gerencie o catálogo e as configurações da sua loja.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Admin,
});

const allTabs = [
  { id: "metrics", name: "Métricas", icon: BarChart3 },
  { id: "products", name: "Produtos", icon: Package },
  { id: "vitrine", name: "Vitrine", icon: Star },
  { id: "promocoes", name: "Promoções", icon: Flame },
  { id: "orders", name: "Pedidos", icon: ClipboardList },
  { id: "abandoned", name: "Carrinhos abandonados", icon: ShoppingCart },
  { id: "customers", name: "Clientes", icon: Users },
  { id: "store", name: "Loja e aparência", icon: Settings },
  { id: "banners", name: "Banners", icon: Image },
  { id: "payments", name: "Pagamentos", icon: CreditCard },
  { id: "shipping", name: "Frete", icon: Truck },
  { id: "vendedores", name: "Vendedores", icon: Users },
] as const;

const vendorBlocked = new Set(["vendedores", "store", "vitrine"]);

const DEFAULT_MARCAS = [
  "Lander Gold",
  "Muscle Labs Black",
  "Gold Labs",
  "Muscle Labs",
  "King Pharma",
  "Bratva Labs",
  "Oxygen KW",
];

function mergeOrder(saved: string[] | undefined, members: string[]) {
  const set = new Set(members);
  const ordered = (saved ?? []).filter((id) => set.has(id));
  const rest = members.filter((id) => !ordered.includes(id));
  return [...ordered, ...rest];
}

function Admin() {
  const { data: catalog } = useSuspenseQuery(catalogQuery);
  const { data: access } = useSuspenseQuery(adminQuery);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const activate = useServerFn(activateAdmin);
  const saveP = useServerFn(saveProduct);
  const deleteP = useServerFn(deleteProduct);
  const saveS = useServerFn(saveSettings);
  const clearVendors = useServerFn(clearVendorHistory);
  const updatePay = useServerFn(updateMyVendedorPayments);

  const tabs = useMemo(
    () => (access.isAdmin ? allTabs : allTabs.filter((t) => !vendorBlocked.has(t.id))),
    [access.isAdmin],
  );
  const [tab, setTab] = useState<string>("metrics");
  const [settings, setSettings] = useState<StoreSettings>(catalog.settings);
  const [product, setProduct] = useState<StoreProduct | null>(null);
  const [search, setSearch] = useState("");
  const [code, setCode] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [freteKey, setFreteKey] = useState("");
  const [freteValue, setFreteValue] = useState("");
  const [freteGoldKey, setFreteGoldKey] = useState("");
  const [freteGoldValue, setFreteGoldValue] = useState("");
  const [freteGoldProdutos, setFreteGoldProdutos] = useState<string[]>(
    () => catalog.settings.freteGoldLabsProdutos ?? [],
  );
  const [ordPromo, setOrdPromo] = useState<string[]>(() =>
    mergeOrder(
      catalog.settings.vitrineOrder?.promocoes,
      catalog.products.filter((p) => p.promocao).map((p) => p.id),
    ),
  );
  const [ordMais, setOrdMais] = useState<string[]>(() =>
    mergeOrder(
      catalog.settings.vitrineOrder?.maisVendidos,
      catalog.products.filter((p) => p.maisVendido).map((p) => p.id),
    ),
  );
  const [ordEmag, setOrdEmag] = useState<string[]>(() =>
    mergeOrder(
      catalog.settings.vitrineOrder?.emagrecedores,
      catalog.products
        .filter((p) => brandKey(p.categoria) === brandKey("Emagrecedor"))
        .map((p) => p.id),
    ),
  );
  const [ordPept, setOrdPept] = useState<string[]>(() =>
    mergeOrder(
      catalog.settings.vitrineOrder?.peptideos,
      catalog.products
        .filter((p) => brandKey(p.categoria) === brandKey("Peptídeo"))
        .map((p) => p.id),
    ),
  );
  const [marcasSel, setMarcasSel] = useState<Record<string, string[]>>(
    () => catalog.settings.vitrineMarcasProdutos ?? {},
  );
  const [vendorPay, setVendorPay] = useState(
    () =>
      access.vendorPayment ?? {
        whatsapp: "",
        chavePix: "",
        nomeRecebedorPix: "",
        linkCartao: "",
        parcelasCartao: 12,
      },
  );
  const isVendorPay = !access.isAdmin && tab === "payments";

  useEffect(() => {
    if (!tabs.some((t) => t.id === tab)) setTab(tabs[0]?.id || "products");
  }, [tabs, tab]);
  useEffect(() => {
    setSettings(catalog.settings);
    setFreteGoldProdutos(catalog.settings.freteGoldLabsProdutos ?? []);
    const vo = catalog.settings.vitrineOrder;
    setOrdPromo(
      mergeOrder(
        vo?.promocoes,
        catalog.products.filter((p) => p.promocao).map((p) => p.id),
      ),
    );
    setOrdMais(
      mergeOrder(
        vo?.maisVendidos,
        catalog.products.filter((p) => p.maisVendido).map((p) => p.id),
      ),
    );
    setOrdEmag(
      mergeOrder(
        vo?.emagrecedores,
        catalog.products
          .filter((p) => brandKey(p.categoria) === brandKey("Emagrecedor"))
          .map((p) => p.id),
      ),
    );
    setOrdPept(
      mergeOrder(
        vo?.peptideos,
        catalog.products
          .filter((p) => brandKey(p.categoria) === brandKey("Peptídeo"))
          .map((p) => p.id),
      ),
    );
    setMarcasSel(catalog.settings.vitrineMarcasProdutos ?? {});
  }, [catalog.settings, catalog.products]);

  async function run(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setMessage("");
    try {
      await action();
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["catalog"] }),
        qc.invalidateQueries({ queryKey: ["admin-data"] }),
        qc.invalidateQueries({ queryKey: ["vendedores"] }),
        qc.invalidateQueries({ queryKey: ["vendedor-solicitacoes"] }),
        qc.invalidateQueries({ queryKey: ["orders"] }),
        qc.invalidateQueries({ queryKey: ["abandoned-carts"] }),
        qc.invalidateQueries({ queryKey: ["customers"] }),
      ]);
      setMessage(success);
      return true;
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Não foi possível salvar.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  const update = <K extends keyof StoreSettings>(key: K, value: StoreSettings[K]) =>
    setSettings((s) => ({ ...s, [key]: value }));

  const saveVendorPay = async () => {
    const parsed = vendorPaymentsSchema.safeParse(vendorPay);
    if (!parsed.success) {
      setMessage(parsed.error.issues[0]?.message ?? "Confira os campos.");
      return;
    }
    await run(() => updatePay({ data: parsed.data }), "Pagamentos da sua loja salvos.");
  };

  const saveDestaques = async () => {
    await run(
      () =>
        saveS({
          data: {
            settings: { ...settings, produtosDestaque: settings.produtosDestaque ?? [] },
            revision: catalog.revision,
          },
        }),
      "Destaque da vitrine salvo.",
    );
  };

  const prodItems = (ids: string[]) =>
    ids
      .map((id) => catalog.products.find((p) => p.id === id))
      .filter((p): p is StoreProduct => Boolean(p))
      .map((p) => ({
        id: p.id,
        label: p.nome,
        extra: p.marca,
        img: catalog.images[p.imagem] || p.imagem,
      }));

  const saveVitrine = async () => {
    await run(
      () =>
        saveS({
          data: {
            settings: {
              ...settings,
              vitrineOrder: {
                promocoes: ordPromo,
                maisVendidos: ordMais,
                emagrecedores: ordEmag,
                peptideos: ordPept,
              },
              vitrineMarcasProdutos: marcasSel,
            },
            revision: catalog.revision,
          },
        }),
      "Ordem da vitrine salva.",
    );
  };

  const toggleDestaque = (id: string) => {
    const atuais = settings.produtosDestaque ?? [];
    if (atuais.includes(id)) {
      update(
        "produtosDestaque",
        atuais.filter((x) => x !== id),
      );
    } else {
      update("produtosDestaque", [...atuais, id]);
    }
  };
  const newProduct = () =>
    setProduct({
      id: crypto.randomUUID(),
      nome: "",
      marca: "",
      categoria: "",
      descricao: "",
      preco: 0,
      desconto: 0,
      imagem: "",
      disponivel: true,
      promocao: false,
      maisVendido: false,
      ordem: catalog.products.length,
    });
  const canSaveSettings = ["store", "banners", "payments", "shipping"].includes(tab);
  const produtosFiltrados = useMemo(
    () => catalog.products.filter((p) => matchesSearch([p.nome, p.categoria, p.marca], search)),
    [catalog.products, search],
  );

  if (!access.authorized) {
    return (
      <div className="min-h-screen">
        <header className="border-b border-border bg-card">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-5 py-5">
            <div>
              <p className="font-display text-2xl font-bold text-primary">
                {catalog.settings.nome}
              </p>
              <p className="text-xs text-muted-foreground">ADMINISTRAÇÃO</p>
            </div>
            <Button
              variant="ghost"
              onClick={async () => {
                await qc.cancelQueries();
                qc.clear();
                await supabase.auth.signOut();
                await navigate({ to: "/auth", replace: true });
              }}
            >
              <LogOut />
              Sair
            </Button>
          </div>
        </header>
        <main className="mx-auto max-w-lg px-6 py-16">
          <ShieldCheck className="mb-5 size-10 text-primary" />
          <h1 className="font-display text-4xl font-bold">Ativar administração</h1>
          <p className="mt-2 text-sm text-muted-foreground">Acesso restrito à administradora.</p>
          <p className="mt-2 text-xs text-muted-foreground">
            Já ativou o painel antes? Clique em Sair e entre com o e-mail administrador. O código
            privado é o valor da variável ADMIN_SETUP_CODE configurada nas secrets do projeto.
          </p>
          <form
            className="mt-8 space-y-5"
            onSubmit={async (e) => {
              e.preventDefault();
              await run(() => activate({ data: { code } }), "Painel ativado.");
              setCode("");
            }}
          >
            <Field
              label="Código privado de ativação"
              value={code}
              onChange={setCode}
              type="password"
              required
            />
            <Button disabled={busy}>Ativar meu painel</Button>
          </form>
          {message && (
            <p role="status" className="mt-5 text-primary">
              {message}
            </p>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 py-5">
          <div>
            <p className="font-display text-2xl font-bold text-primary">{catalog.settings.nome}</p>
            <p className="text-xs text-muted-foreground">
              {access.isAdmin ? "ADMINISTRAÇÃO" : "PAINEL DO VENDEDOR"}
            </p>
          </div>
          <div className="flex gap-2">
            {access.isAdmin || !access.vendorSlug ? (
              <Button asChild variant="outline">
                <Link to="/" target="_blank">
                  <ExternalLink />
                  Ver loja
                </Link>
              </Button>
            ) : (
              <Button asChild variant="outline">
                <a href={`/${access.vendorSlug}`} target="_blank" rel="noreferrer">
                  <ExternalLink />
                  Ver loja
                </a>
              </Button>
            )}
            <Button
              variant="ghost"
              onClick={async () => {
                await qc.cancelQueries();
                qc.clear();
                await supabase.auth.signOut();
                await navigate({ to: "/auth", replace: true });
              }}
            >
              <LogOut />
              Sair
            </Button>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-7xl md:grid-cols-[230px_minmax(0,1fr)]">
        <nav className="flex gap-2 overflow-x-auto border-b border-border p-4 md:min-h-screen md:flex-col md:border-b-0 md:border-r">
          {tabs.map((t) => (
            <Button
              key={t.id}
              variant={tab === t.id ? "secondary" : "ghost"}
              className="justify-start"
              onClick={() => setTab(t.id)}
            >
              <t.icon />
              {t.name}
            </Button>
          ))}
        </nav>
        <main className="min-w-0 px-5 py-8 md:px-10">
          <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="mb-1 text-xs uppercase text-primary">
                {access.isAdmin ? "Minha loja" : "Gestão da loja"}
              </p>
              <h1 className="font-display text-4xl font-bold">
                {tabs.find((t) => t.id === tab)?.name}
              </h1>
              {!access.isAdmin && (
                <p className="mt-1 text-sm text-muted-foreground">
                  Painel do vendedor: você tem acesso a todas as abas, exceto Vendedores. As
                  métricas exibem apenas seus próprios dados e vendas.
                </p>
              )}
            </div>
            {tab === "products" ? (
              <Button onClick={newProduct}>
                <Plus />
                Novo produto
              </Button>
            ) : (
              canSaveSettings && (
                <Button
                  disabled={busy}
                  onClick={
                    isVendorPay
                      ? saveVendorPay
                      : async () => {
                          const parsed = settingsSchema.safeParse(settings);
                          if (!parsed.success) {
                            setMessage(parsed.error.issues[0]?.message ?? "Confira os campos.");
                            return;
                          }
                          await run(
                            () =>
                              saveS({
                                data: { settings: parsed.data, revision: catalog.revision },
                              }),
                            "Alterações salvas na loja.",
                          );
                        }
                  }
                >
                  <Save />
                  Salvar alterações
                </Button>
              )
            )}
          </div>

          {!access.isAdmin && vendorBlocked.has(tab) && (
            <p className="mb-6 border-l-2 border-destructive bg-destructive/10 p-4 text-sm">
              Acesso não autorizado a esta área.
            </p>
          )}
          {message && (
            <p role="status" className="mb-6 border-l-2 border-primary bg-accent p-4 text-sm">
              {message}
            </p>
          )}

          {tab === "metrics" && (
            <MetricsPanel
              isAdmin={access.isAdmin}
              scopeLabel={access.isAdmin ? "Métricas gerais da loja" : "Minhas métricas"}
            />
          )}

          {tab === "products" && (
            <>
              <form
                className="flex flex-wrap items-end gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  (e.currentTarget.querySelector("input") as HTMLInputElement | null)?.blur();
                }}
              >
                <div className="min-w-60 flex-1">
                  <Field label="Buscar produto" value={search} onChange={setSearch} />
                </div>
                <Button type="submit" className="h-11">
                  Pesquisar
                </Button>
                {search && (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11"
                    onClick={() => setSearch("")}
                  >
                    Limpar
                  </Button>
                )}
              </form>
              <p className="my-5 text-sm text-muted-foreground">
                {catalog.products.length} produtos ·{" "}
                {catalog.products.filter((p) => p.disponivel).length} disponíveis
              </p>
              <p className="text-sm text-muted-foreground mb-4">
                Os produtos marcados como destaque (estrela na edição) aparecem primeiro na vitrine,
                na ordem do campo "Ordem" de cada produto.
              </p>
              <div className="divide-y divide-border">
                {produtosFiltrados.map((p) => (
                  <div key={p.id} className="flex flex-wrap items-center gap-4 py-5">
                    {p.imagem && (
                      <img
                        alt={p.nome}
                        src={catalog.images[p.imagem] || p.imagem}
                        className="size-16 rounded-md object-cover"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <h2 className="font-semibold">{p.nome}</h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {p.categoria} ·{" "}
                        {p.preco.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                      </p>
                      <p className="mt-1 text-xs text-primary">
                        {p.disponivel ? "Disponível" : "Indisponível"}
                        {p.promocao ? " · Promoção" : ""}
                        {p.maisVendido ? " · Mais procurado" : ""}
                      </p>
                    </div>
                    <Button
                      variant="outline"
                      size="icon"
                      title="Editar produto"
                      aria-label={`Editar ${p.nome}`}
                      onClick={() => setProduct(p)}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      title="Excluir produto"
                      aria-label={`Excluir ${p.nome}`}
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(`Excluir ${p.nome}?`))
                          run(() => deleteP({ data: { id: p.id } }), "Produto excluído.");
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                ))}
              </div>
              {!catalog.products.length && (
                <p className="py-12 text-muted-foreground">Nenhum produto cadastrado.</p>
              )}
              {!!catalog.products.length && !produtosFiltrados.length && (
                <div className="py-12 text-center">
                  <p className="text-muted-foreground">Nenhum produto encontrado.</p>
                  {search && (
                    <Button variant="outline" className="mt-4" onClick={() => setSearch("")}>
                      Limpar busca
                    </Button>
                  )}
                </div>
              )}
            </>
          )}

          {tab === "store" && (
            <div className="grid gap-6 sm:grid-cols-2">
              <Field
                label="Nome da loja"
                value={settings.nome}
                onChange={(v) => update("nome", v)}
                required
              />
              <Field label="Slogan" value={settings.slogan} onChange={(v) => update("slogan", v)} />
              <Field
                label="Título principal"
                value={settings.titulo}
                onChange={(v) => update("titulo", v)}
              />
              <Field
                label="Título de todos os produtos"
                value={settings.tituloProdutos}
                onChange={(v) => update("tituloProdutos", v)}
              />
              <Field
                label="Título das promoções"
                value={settings.tituloPromocoes}
                onChange={(v) => update("tituloPromocoes", v)}
              />
              <Field
                label="Título dos mais procurados"
                value={settings.tituloMaisVendidos}
                onChange={(v) => update("tituloMaisVendidos", v)}
              />
              <ImageField
                label="Foto de capa"
                value={settings.capa}
                onChange={(v) => update("capa", v)}
                preview={catalog.images[settings.capa] || ""}
              />
              <ImageField
                label="Logo"
                value={settings.logo}
                onChange={(v) => update("logo", v)}
                preview={catalog.images[settings.logo] || ""}
              />
              <label className="grid gap-2 text-sm text-muted-foreground">
                Cor de destaque
                <select
                  className="h-11 rounded-md border border-input bg-background px-3"
                  value={settings.tema}
                  onChange={(e) => update("tema", e.target.value as StoreSettings["tema"])}
                >
                  <option value="gold">Dourado</option>
                  <option value="green">Verde</option>
                  <option value="rose">Rosa</option>
                </select>
              </label>
              <div>
                <Check
                  label="Mostrar promoções"
                  value={settings.mostrarPromocoes}
                  onChange={(v) => update("mostrarPromocoes", v)}
                />
                <Check
                  label="Mostrar mais procurados"
                  value={settings.mostrarMaisVendidos}
                  onChange={(v) => update("mostrarMaisVendidos", v)}
                />
                <Check
                  label="Mostrar banners"
                  value={settings.mostrarBanners}
                  onChange={(v) => update("mostrarBanners", v)}
                />
              </div>
            </div>
          )}

          {tab === "banners" && (
            <BannersPanel
              banners={settings.banners}
              images={catalog.images}
              onChange={(v) => update("banners", v)}
            />
          )}

          {tab === "payments" &&
            (access.isAdmin ? (
              <div className="grid gap-6 sm:grid-cols-2">
                <Field
                  label="WhatsApp (DDI + DDD + número)"
                  value={settings.whatsapp}
                  onChange={(v) => update("whatsapp", v.replace(/\D/g, "").slice(0, 15))}
                />
                <Field
                  label="Chave Pix"
                  value={settings.chavePix}
                  onChange={(v) => update("chavePix", v)}
                />
                <Field
                  label="Nome do recebedor Pix"
                  value={settings.nomeRecebedorPix}
                  onChange={(v) => update("nomeRecebedorPix", v)}
                />
                <Field
                  label="Link de pagamento por cartão"
                  value={settings.linkCartao}
                  onChange={(v) => update("linkCartao", v)}
                />
                <Field
                  label="Parcelas no cartão"
                  value={settings.parcelasCartao || ""}
                  type="number"
                  onChange={(v) => update("parcelasCartao", v === "" ? 1 : Number(v))}
                />
              </div>
            ) : (
              <div>
                <p className="mb-5 border-l-2 border-primary bg-accent p-4 text-sm">
                  Estes são os dados de pagamento da <strong>sua loja</strong>. Cada vendedor tem os
                  seus próprios dados, independentes da loja principal.
                </p>
                <div className="grid gap-6 sm:grid-cols-2">
                  <Field
                    label="WhatsApp (DDI + DDD + número)"
                    value={vendorPay.whatsapp}
                    onChange={(v) =>
                      setVendorPay((s) => ({ ...s, whatsapp: v.replace(/\D/g, "").slice(0, 15) }))
                    }
                  />
                  <Field
                    label="Chave Pix"
                    value={vendorPay.chavePix}
                    onChange={(v) => setVendorPay((s) => ({ ...s, chavePix: v }))}
                  />
                  <Field
                    label="Nome do recebedor Pix"
                    value={vendorPay.nomeRecebedorPix}
                    onChange={(v) => setVendorPay((s) => ({ ...s, nomeRecebedorPix: v }))}
                  />
                  <Field
                    label="Link de pagamento por cartão"
                    value={vendorPay.linkCartao}
                    onChange={(v) => setVendorPay((s) => ({ ...s, linkCartao: v }))}
                  />
                  <Field
                    label="Parcelas no cartão"
                    value={vendorPay.parcelasCartao || ""}
                    type="number"
                    onChange={(v) =>
                      setVendorPay((s) => ({ ...s, parcelasCartao: v === "" ? 1 : Number(v) }))
                    }
                  />
                </div>
              </div>
            ))}

          {tab === "shipping" && (
            <div className="space-y-8">
              <div className="grid gap-6 sm:grid-cols-2">
                <Field
                  label="Prazo de envio"
                  value={settings.prazoEnvio}
                  onChange={(v) => update("prazoEnvio", v)}
                />
                <Field
                  label="Frete grátis GOLD LABS a partir de (produtos)"
                  value={settings.freteGratisGoldLabsMinQty || ""}
                  type="number"
                  onChange={(v) => update("freteGratisGoldLabsMinQty", v === "" ? 0 : Number(v))}
                />
              </div>
              <div className="rounded-xl border border-border bg-card p-4">
                <Check
                  label="Desativar a promoção de frete grátis GOLD LABS (o frete é cobrado normalmente)"
                  value={settings.disableGoldLabsFreteGratis ?? false}
                  onChange={(v) => update("disableGoldLabsFreteGratis", v)}
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  A promoção por quantidade continua ativa. Ajuste os dois recursos na aba
                  Promoções.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {Object.entries(settings.frete).map(([key, value]) => (
                  <div key={key} className="flex items-end gap-2">
                    <div className="flex-1">
                      <Field
                        label={key === "padrao" ? "Demais estados" : key}
                        value={value || ""}
                        type="number"
                        onChange={(v) =>
                          update("frete", { ...settings.frete, [key]: v === "" ? 0 : Number(v) })
                        }
                      />
                    </div>
                    {key !== "padrao" && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Remover frete ${key}`}
                        onClick={() => {
                          const next = { ...settings.frete };
                          delete next[key];
                          update("frete", next);
                        }}
                      >
                        <Trash2 />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <Field
                  label="Estado (sigla)"
                  value={freteKey}
                  onChange={(v) => setFreteKey(v.toUpperCase().slice(0, 2))}
                />
                <Field
                  label="Valor (R$)"
                  value={freteValue}
                  type="number"
                  onChange={setFreteValue}
                />
                <Button
                  variant="outline"
                  onClick={() => {
                    if (/^[A-Z]{2}$/.test(freteKey) && Number(freteValue) >= 0) {
                      update("frete", { ...settings.frete, [freteKey]: Number(freteValue) });
                      setFreteKey("");
                      setFreteValue("");
                    }
                  }}
                >
                  <Plus />
                  Adicionar estado
                </Button>
              </div>

              <div className="space-y-4 rounded-xl border border-primary/30 bg-primary/5 p-4">
                <div>
                  <p className="text-sm font-bold">
                    Tabela de frete separada (produtos específicos)
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Selecione os produtos que usam esta tabela. Os demais produtos continuam na
                    tabela antiga. Em carrinho misto, os dois fretes são somados.
                  </p>
                </div>
                <div className="rounded-lg border border-border bg-background p-2">
                  <p className="px-1 pb-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Produtos nesta tabela ({freteGoldProdutos.length})
                  </p>
                  <div className="max-h-56 space-y-1 overflow-y-auto pr-1">
                    {catalog.products.map((p) => {
                      const marcado = freteGoldProdutos.includes(p.id);
                      return (
                        <label
                          key={p.id}
                          className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-secondary/60"
                        >
                          <input
                            type="checkbox"
                            checked={marcado}
                            onChange={(e) =>
                              setFreteGoldProdutos((atual) => {
                                const next = e.target.checked
                                  ? [...atual, p.id]
                                  : atual.filter((id) => id !== p.id);
                                update("freteGoldLabsProdutos", next);
                                return next;
                              })
                            }
                            className="size-4 accent-primary"
                          />
                          <span className="truncate">{p.nome}</span>
                          <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                            {p.marca}
                          </span>
                        </label>
                      );
                    })}
                    {!catalog.products.length && (
                      <p className="px-2 py-3 text-xs text-muted-foreground">
                        Nenhum produto cadastrado.
                      </p>
                    )}
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  {Object.entries(settings.freteGoldLabs ?? {}).map(([key, value]) => (
                    <div key={key} className="flex items-end gap-2">
                      <div className="flex-1">
                        <Field
                          label={key === "padrao" ? "Demais estados" : key}
                          value={value || ""}
                          type="number"
                          onChange={(v) =>
                            update("freteGoldLabs", {
                              ...settings.freteGoldLabs,
                              [key]: v === "" ? 0 : Number(v),
                            })
                          }
                        />
                      </div>
                      {key !== "padrao" && (
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={`Remover frete Gold Labs ${key}`}
                          onClick={() => {
                            const next = { ...settings.freteGoldLabs };
                            delete next[key];
                            update("freteGoldLabs", next);
                          }}
                        >
                          <Trash2 />
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-end gap-3">
                  <Field
                    label="Estado (sigla)"
                    value={freteGoldKey}
                    onChange={(v) => setFreteGoldKey(v.toUpperCase().slice(0, 2))}
                  />
                  <Field
                    label="Valor (R$)"
                    value={freteGoldValue}
                    type="number"
                    onChange={setFreteGoldValue}
                  />
                  <Button
                    variant="outline"
                    onClick={() => {
                      if (/^[A-Z]{2}$/.test(freteGoldKey) && Number(freteGoldValue) >= 0) {
                        update("freteGoldLabs", {
                          ...settings.freteGoldLabs,
                          [freteGoldKey]: Number(freteGoldValue),
                        });
                        setFreteGoldKey("");
                        setFreteGoldValue("");
                      }
                    }}
                  >
                    <Plus />
                    Adicionar estado Gold Labs
                  </Button>
                </div>
              </div>
            </div>
          )}

          {tab === "vitrine" && (
            <div className="space-y-6">
              <div className="rounded-xl border border-border bg-card p-4">
                <p className="text-sm font-bold">Ordem da vitrine da página inicial</p>
                <p className="text-xs text-muted-foreground">
                  Digite o número da posição de cada produto em Promoções do dia, Mais procurados,
                  Emagrecedores e Peptídeos (1 = primeiro). Em Marcas, selecione os produtos de cada
                  marca. Salve para aplicar.
                </p>
              </div>
              <div className="flex justify-end">
                <Button disabled={busy} onClick={saveVitrine}>
                  <Save />
                  Salvar ordem
                </Button>
              </div>
              <OrderList
                titulo="Promoções do dia"
                descricao="Ordem dos produtos desta seção."
                itens={prodItems(ordPromo)}
                onChange={setOrdPromo}
              />
              <OrderList
                titulo="Mais procurados"
                descricao="Ordem dos produtos desta seção."
                itens={prodItems(ordMais)}
                onChange={setOrdMais}
              />
              <div className="rounded-xl border border-border bg-card p-4">
                <p className="text-sm font-bold">Marcas</p>
                <p className="text-xs text-muted-foreground">
                  Selecione os produtos que aparecem na vitrine de cada marca. Vazio = mostra os
                  produtos da marca automaticamente.
                </p>
              </div>
              <MarcasSelector
                marcas={DEFAULT_MARCAS}
                products={catalog.products}
                images={catalog.images}
                value={marcasSel}
                onChange={(marca, id, on) =>
                  setMarcasSel((prev) => {
                    const cur = prev[marca] ?? [];
                    const next = on ? [...cur, id] : cur.filter((x) => x !== id);
                    return { ...prev, [marca]: next };
                  })
                }
              />
              <OrderList
                titulo="Emagrecedores"
                descricao="Ordem dos produtos desta seção."
                itens={prodItems(ordEmag)}
                onChange={setOrdEmag}
              />
              <OrderList
                titulo="Peptídeos"
                descricao="Ordem dos produtos desta seção."
                itens={prodItems(ordPept)}
                onChange={setOrdPept}
              />
            </div>
          )}

          {tab === "promocoes" && (
            <PromocoesPanel
              products={catalog.products}
              settings={catalog.settings}
              images={catalog.images}
              revision={catalog.revision}
              isAdmin={access.isAdmin}
            />
          )}
          {tab === "orders" && <OrdersPanel settings={settings} isAdmin={access.isAdmin} />}
          {tab === "abandoned" && (
            <AbandonedCartsPanel settings={settings} isAdmin={access.isAdmin} />
          )}
          {tab === "customers" && <CustomersPanel isAdmin={access.isAdmin} />}
          {access.isAdmin && tab === "vendedores" && (
            <div className="space-y-8">
              <div className="rounded-xl border border-destructive/30 bg-destructive/5 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold text-destructive flex items-center gap-2">
                      <ShieldAlert className="size-4" />
                      Limpar histórico de vendedores
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Remove todos os vendedores cadastrados e solicitações de acesso salvos na
                      loja. Use para reiniciar o cadastro de vendedores.
                    </p>
                  </div>
                  <Button
                    variant="destructive"
                    disabled={busy}
                    onClick={async () => {
                      if (
                        !window.confirm(
                          "Limpar TODO o histórico de vendedores e solicitações? Esta ação não pode ser desfeita.",
                        )
                      )
                        return;
                      await run(() => clearVendors(), "Histórico de vendedores limpo.");
                    }}
                  >
                    Limpar histórico
                  </Button>
                </div>
              </div>
              <VendedoresPanel
                origin={typeof window !== "undefined" ? window.location.origin : ""}
                catalogProducts={catalog.products}
                catalogSettings={catalog.settings}
                catalogImages={catalog.images}
                catalogRevision={catalog.revision}
              />
            </div>
          )}
        </main>
      </div>

      {product && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-background/90 px-4 py-8">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="product-title"
            className="mx-auto max-w-2xl rounded-lg border border-border bg-card p-6"
          >
            <div className="mb-6 flex items-center justify-between">
              <h2 id="product-title" className="font-display text-3xl font-bold">
                Editar produto
              </h2>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Fechar edição"
                onClick={() => setProduct(null)}
              >
                <X />
              </Button>
            </div>
            <form
              className="grid gap-5 sm:grid-cols-2"
              onSubmit={async (e) => {
                e.preventDefault();
                const parsed = productSchema.safeParse(product);
                if (!parsed.success) {
                  setMessage(parsed.error.issues[0]?.message ?? "Confira os campos.");
                  return;
                }
                if (await run(() => saveP({ data: parsed.data }), "Produto salvo."))
                  setProduct(null);
              }}
            >
              <Field
                label="Nome do produto"
                value={product.nome}
                onChange={(v) => setProduct({ ...product, nome: v })}
                required
              />
              <Field
                label="Marca"
                value={product.marca}
                onChange={(v) => setProduct({ ...product, marca: v })}
              />
              <Field
                label="Categoria"
                value={product.categoria}
                onChange={(v) => setProduct({ ...product, categoria: v })}
              />
              <Field
                label="Preço (R$)"
                value={product.preco || ""}
                type="number"
                placeholder="0,00"
                onChange={(v) => setProduct({ ...product, preco: v === "" ? 0 : Number(v) })}
              />
              <Field
                label="Desconto (R$)"
                value={product.desconto || ""}
                type="number"
                placeholder="Sem desconto"
                onChange={(v) => setProduct({ ...product, desconto: v === "" ? 0 : Number(v) })}
              />
              <Field
                label="Ordem na lista"
                value={product.ordem || ""}
                type="number"
                placeholder="0"
                onChange={(v) => setProduct({ ...product, ordem: v === "" ? 0 : Number(v) })}
              />
              <label className="grid gap-2 text-sm sm:col-span-2">
                <span className="text-muted-foreground">Descrição</span>
                <textarea
                  className="min-h-24 rounded-md border border-input bg-background p-3"
                  value={product.descricao}
                  onChange={(e) => setProduct({ ...product, descricao: e.target.value })}
                />
              </label>
              <ImageField
                label="Foto do produto"
                value={product.imagem}
                onChange={(v) => setProduct({ ...product, imagem: v })}
                preview={catalog.images[product.imagem] || ""}
              />
              <div>
                <Check
                  label="Disponível"
                  value={product.disponivel}
                  onChange={(v) => setProduct({ ...product, disponivel: v })}
                />
                <Check
                  label="Promoção do dia"
                  value={product.promocao}
                  onChange={(v) => setProduct({ ...product, promocao: v })}
                />
                <Check
                  label="Mais procurado"
                  value={product.maisVendido}
                  onChange={(v) => setProduct({ ...product, maisVendido: v })}
                />
                <button
                  type="button"
                  onClick={() => toggleDestaque(product.id)}
                  className="flex items-center gap-1 px-3 py-2 rounded-md border border-border bg-background/50 text-sm text-muted-foreground hover:bg-primary hover:text-primary-foreground transition"
                  title="Destaque na vitrine"
                >
                  <Star
                    className={`size-4 ${
                      settings.produtosDestaque?.includes(product.id)
                        ? "fill-primary text-primary"
                        : "text-muted-foreground"
                    }`}
                  />
                  {settings.produtosDestaque?.includes(product.id)
                    ? "Destaque na vitrine"
                    : "Adicionar a destaque"}
                </button>
              </div>
              {message && (
                <p role="status" className="text-sm text-primary sm:col-span-2">
                  {message}
                </p>
              )}
              <Button type="submit" disabled={busy} className="sm:col-span-2">
                <Save />
                {busy ? "Salvando…" : "Salvar produto"}
              </Button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}

function MarcasSelector({
  marcas,
  products,
  images,
  value,
  onChange,
}: {
  marcas: string[];
  products: StoreProduct[];
  images: Record<string, string>;
  value: Record<string, string[]>;
  onChange: (marca: string, id: string, on: boolean) => void;
}) {
  return (
    <div className="space-y-4">
      {marcas.map((marca) => {
        const membros = products.filter((p) => brandKey(p.marca) === brandKey(marca));
        const sel = value[marca] ?? [];
        return (
          <div key={marca} className="rounded-xl border border-border bg-card p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm font-bold">{marca}</p>
              <span className="text-xs text-muted-foreground">{sel.length} selecionado(s)</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Vazio = mostra os produtos desta marca automaticamente.
            </p>
            <div className="mt-2 max-h-48 space-y-1 overflow-y-auto pr-1">
              {membros.map((p) => {
                const marcado = sel.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-secondary/60"
                  >
                    <input
                      type="checkbox"
                      checked={marcado}
                      onChange={(e) => onChange(marca, p.id, e.target.checked)}
                      className="size-4 accent-primary"
                    />
                    {p.imagem && (
                      <img
                        src={images[p.imagem] || p.imagem}
                        alt=""
                        className="size-8 rounded-md object-cover"
                      />
                    )}
                    <span className="min-w-0 flex-1 truncate">{p.nome}</span>
                  </label>
                );
              })}
              {!membros.length && (
                <p className="px-2 py-2 text-xs text-muted-foreground">Sem produtos desta marca.</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function PositionInput({
  value,
  max,
  onCommit,
  label,
}: {
  value: number;
  max: number;
  onCommit: (n: number) => void;
  label: string;
}) {
  const [draft, setDraft] = useState(String(value));
  useEffect(() => {
    setDraft(String(value));
  }, [value]);
  const commit = () => {
    const n = Math.max(1, Math.min(max, Math.floor(Number(draft) || 1)));
    setDraft(String(n));
    if (n !== value) onCommit(n);
  };
  return (
    <input
      type="number"
      min={1}
      max={max}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      aria-label={label}
      className="h-8 w-14 shrink-0 rounded-md border border-input bg-background px-1 text-center text-sm font-bold outline-none focus:border-ring"
    />
  );
}

function OrderList({
  titulo,
  descricao,
  itens,
  onChange,
}: {
  titulo: string;
  descricao: string;
  itens: { id: string; label: string; extra?: string; img?: string }[];
  onChange: (ids: string[]) => void;
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between">
        <p className="text-sm font-bold">{titulo}</p>
        <span className="text-xs text-muted-foreground">{itens.length} item(ns)</span>
      </div>
      <p className="text-xs text-muted-foreground">{descricao}</p>
      <div className="mt-2 space-y-1">
        {itens.map((it, i) => (
          <div
            key={it.id}
            className="flex items-center gap-2 rounded-md border border-border bg-background px-2 py-1.5"
          >
            <PositionInput
              value={i + 1}
              max={itens.length}
              label={`Posição de ${it.label}`}
              onCommit={(n) => {
                const target = Math.max(0, Math.min(itens.length - 1, n - 1));
                if (target === i) return;
                const next = [...itens];
                const [item] = next.splice(i, 1);
                if (!item) return;
                next.splice(target, 0, item);
                onChange(next.map((x) => x.id));
              }}
            />
            {it.img && <img src={it.img} alt="" className="size-9 rounded-md object-cover" />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm">{it.label}</p>
              {it.extra && <p className="truncate text-xs text-muted-foreground">{it.extra}</p>}
            </div>
          </div>
        ))}
        {!itens.length && (
          <p className="px-2 py-3 text-xs text-muted-foreground">Nenhum item nesta seção.</p>
        )}
      </div>
    </div>
  );
}
