import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import {
  ArrowUp,
  ChevronDown,
  Menu,
  Phone,
  Search,
  ShoppingCart,
  UserRound,
  X,
} from "lucide-react";
import hero from "@/assets/hero.jpg";
import { type Produto } from "@/config/loja";
import { useSuspenseQuery } from "@tanstack/react-query";
import { catalogQuery } from "@/lib/store-query";
import { whatsappLink } from "@/lib/whatsapp";
import { useCustomer } from "@/hooks/use-customer";
import { useAbandonedCartRecorder } from "@/hooks/use-abandoned-cart";
import type { AbandonedCartCustomer } from "@/hooks/use-abandoned-cart";
import { Banners } from "@/components/store/banners";
import { GoldLabsFreeShippingBar } from "@/components/store/free-shipping-banner";
import { defaultSettings, type StoreSettings } from "@/lib/store-schema";
import {
  brandKey,
  brandsOf,
  CATEGORIAS_VITRINE,
  groupByBrand,
  matchesSearch,
  sortByBrand,
} from "@/lib/search";
import {
  cartFreightBreakdown,
  cartTotals,
  formatCartFreightInfo,
  itemUnitPrice,
} from "@/lib/shipping";
import { Button } from "@/components/ui/button";
import { CadastroRapido } from "@/components/store/cadastro-rapido";
import { hasCustomerContact, readLocalCustomer } from "@/lib/local-customer";
import { useRequiredVendorSite } from "@/lib/vendor-site-context";
import { vendorCartKey, vendorFreteKey, vendorSuporteFechadoKey } from "@/lib/vendor-scope";

type VendedorCtx = {
  id: string;
  slug: string;
  nome: string;
  whatsapp: string;
  chavePix: string;
  nomeRecebedorPix: string;
};
const StoreContext = createContext<StoreSettings>(defaultSettings);
const VendorSiteStoreContext = createContext<{ slug: string; vendedor: VendedorCtx } | null>(null);

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const precoFinal = (p: Produto) => Math.max(0, p.preco - (p.desconto ?? 0));

export function VitrineVendedor() {
  const { vendedor, slug } = useRequiredVendorSite();
  const basePath = `/${slug}`;
  const cartKey = vendorCartKey(slug);
  const freteKey = vendorFreteKey(slug);
  const suporteFechadoKey = vendorSuporteFechadoKey(slug);
  const { data } = useSuspenseQuery(catalogQuery);
  const base = data.settings;
  const LOJA: StoreSettings = {
    ...base,
    nome: vendedor.nome || base.nome,
    slogan: vendedor.slogan || base.slogan,
    whatsapp: vendedor.whatsapp || base.whatsapp,
    chavePix: vendedor.chavePix || base.chavePix,
    nomeRecebedorPix: vendedor.nomeRecebedorPix || base.nomeRecebedorPix,
    linkCartao: vendedor.linkCartao ?? base.linkCartao,
    parcelasCartao: vendedor.parcelasCartao ?? base.parcelasCartao,
    capa: vendedor.bannerUrl || base.capa,
    logo: vendedor.logoUrl || base.logo,
    mostrarPromocoes: vendedor.mostrarPromocoes ?? base.mostrarPromocoes,
  };
  const PRODUTOS = data.products.map((p) => ({ ...p, imagem: data.images[p.imagem] || p.imagem }));
  const hasBanners = LOJA.mostrarBanners && LOJA.banners.some((banner) => banner.ativo);
  const ordem = LOJA.vitrineOrder;
  const ordenar = (ids: string[] | undefined, base: Produto[]) => {
    if (!ids || !ids.length) return base;
    const pos = new Map(ids.map((id, i) => [id, i]));
    return [...base].sort((a, b) => {
      const ia = pos.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const ib = pos.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return ia - ib;
    });
  };
  const itensPromocoes = ordenar(
    ordem?.promocoes,
    PRODUTOS.filter((p) => p.promocao),
  ).slice(0, 6);
  const itensMaisVendidos = ordenar(
    ordem?.maisVendidos,
    PRODUTOS.filter((p) => p.maisVendido),
  );
  const marcasProdutos = LOJA.vitrineMarcasProdutos ?? {};
  const search = useSearch({ strict: false }) as Record<string, unknown>;
  const [loaded, setLoaded] = useState(false);
  const [busca, setBusca] = useState("");
  const [marca, setMarca] = useState(() => (search["marca"] as string) || "TODAS AS MARCAS");
  const [cat, setCat] = useState(() => (search["categoria"] as string) || "TODAS");
  const [filtroAberto, setFiltroAberto] = useState<"marca" | "categoria" | null>(null);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [open, setOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [suporteAberto, setSuporteAberto] = useState(true);
  const [mostrarTopo, setMostrarTopo] = useState(false);
  const { profile } = useCustomer();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setMostrarTopo(window.scrollY > 300);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const vendedorCtx: VendedorCtx = useMemo(
    () => ({
      id: vendedor.id,
      slug,
      nome: vendedor.nome || "",
      whatsapp: vendedor.whatsapp || "",
      chavePix: vendedor.chavePix || "",
      nomeRecebedorPix: vendedor.nomeRecebedorPix || "",
    }),
    [vendedor, slug],
  );

  useEffect(() => {
    try {
      localStorage.setItem("elite-vendedor", JSON.stringify(vendedorCtx));
    } catch {
      // ignore
    }
    return () => {
      try {
        localStorage.removeItem("elite-vendedor");
      } catch {
        // ignore
      }
    };
  }, [vendedorCtx]);
  useEffect(() => {
    const s = localStorage.getItem(cartKey);
    try {
      if (s) setCart(JSON.parse(s));
      else setCart({});
    } catch {
      localStorage.removeItem(cartKey);
      setCart({});
    }
    setLoaded(true);
  }, [cartKey]);
  useEffect(() => {
    if (loaded) localStorage.setItem(cartKey, JSON.stringify(cart));
  }, [cart, loaded, cartKey]);
  useEffect(() => {
    const fechado = localStorage.getItem(suporteFechadoKey);
    setSuporteAberto(fechado !== "1");
  }, [suporteFechadoKey]);
  useEffect(() => {
    if (!suporteAberto) localStorage.setItem(suporteFechadoKey, "1");
    else localStorage.removeItem(suporteFechadoKey);
  }, [suporteAberto, suporteFechadoKey]);
  useEffect(() => {
    if (window.location.hash !== "#todos") return;
    const timer = setTimeout(() => {
      document.getElementById("todos")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 150);
    return () => clearTimeout(timer);
  }, [marca, cat]);

  const marcas = ["TODAS AS MARCAS", ...brandsOf(PRODUTOS)];
  const categorias = ["TODAS", ...CATEGORIAS_VITRINE];
  const listaFiltrada = sortByBrand(
    PRODUTOS.filter(
      (p) =>
        (marca === "TODAS AS MARCAS" || brandKey(p.marca) === marca) &&
        (cat === "TODAS" || brandKey(p.categoria) === cat) &&
        matchesSearch([p.nome, p.marca, p.categoria], busca),
    ),
  ).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
  const grupos = groupByBrand(listaFiltrada);
  const produtosDestaque = useMemo(
    () =>
      (
        (LOJA.produtosDestaque ?? [])
          .map((id) => PRODUTOS.find((p) => p.id === id))
          .filter(Boolean) as Produto[]
      ).sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)),
    [LOJA.produtosDestaque, PRODUTOS],
  );
  const limparFiltros = () => {
    setBusca("");
    setMarca("TODAS AS MARCAS");
    setCat("TODAS");
    setFiltroAberto(null);
    window.history.replaceState({}, "", `/${slug}`);
  };
  const add = (id: string, n = 1) => {
    setCart((c) => {
      const q = (c[id] ?? 0) + n;
      const { [id]: _, ...rest } = c;
      return q > 0 ? { ...rest, [id]: q } : rest;
    });
  };
  const itens = useMemo(
    () =>
      Object.entries(cart).flatMap(([id, q]) => {
        const p = PRODUTOS.find((x) => x.id === id);
        return p && p.disponivel ? [{ p, q }] : [];
      }),
    [cart, PRODUTOS],
  );
  const total = cartTotals(itens, LOJA).subtotal;
  const qtd = itens.reduce((s, i) => s + i.q, 0);

  useEffect(() => {
    const params = new URLSearchParams();
    if (marca !== "TODAS AS MARCAS") params.set("marca", marca);
    if (cat !== "TODAS") params.set("categoria", cat);
    const qs = params.toString();
    window.history.replaceState({}, "", qs ? `/${slug}?${qs}` : `/${slug}`);
  }, [marca, cat, slug]);

  const heroImg = data.images[LOJA.capa] || LOJA.capa || hero;

  return (
    <StoreContext.Provider value={LOJA}>
      <VendorSiteStoreContext.Provider value={{ slug, vendedor: vendedorCtx }}>
        <div className={`min-h-screen font-sans theme-${LOJA.tema}`}>
          <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
            <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-3 sm:px-5">
              <Button
                variant="outline"
                size="icon"
                onClick={() => setMenuOpen(true)}
                aria-label="Abrir menu"
                className="rounded-xl"
              >
                <Menu className="size-5" />
              </Button>
              {LOJA.logo && (
                <img
                  src={data.images[LOJA.logo] || LOJA.logo}
                  alt={LOJA.nome}
                  className="size-10 object-contain"
                />
              )}
              <span className="flex-1 truncate font-display text-xl font-bold tracking-wide text-gold sm:text-2xl">
                {LOJA.nome.toUpperCase()}
              </span>
              <Link
                to={`${basePath}/conta` as "/conta"}
                className="inline-flex size-10 items-center justify-center rounded-xl border border-border text-muted-foreground transition hover:border-primary/60 hover:text-foreground"
                aria-label={profile?.nome ? `Minha conta de ${profile.nome}` : "Minha conta"}
              >
                <UserRound className="size-5" />
              </Link>
              <button
                type="button"
                onClick={() => setOpen(true)}
                aria-label={`Abrir carrinho${qtd ? ` com ${qtd} itens` : ""}`}
                className="relative inline-flex size-10 items-center justify-center rounded-xl border border-border text-muted-foreground transition hover:border-primary/60 hover:text-foreground"
              >
                <ShoppingCart className="size-5" />
                {qtd > 0 && (
                  <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-gold text-[10px] font-bold text-primary-foreground ring-2 ring-card">
                    {qtd}
                  </span>
                )}
              </button>
            </div>
          </header>

          {menuOpen && (
            <div
              className="fixed inset-0 z-50 bg-background/70 backdrop-blur-sm"
              onClick={() => setMenuOpen(false)}
            >
              <aside
                className="flex h-full w-[min(20rem,85vw)] flex-col border-r border-border bg-card p-5 shadow-2xl"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between">
                  <span className="font-display text-xl font-bold tracking-wide text-gold">
                    {LOJA.nome.toUpperCase()}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setMenuOpen(false)}
                    aria-label="Fechar menu"
                  >
                    <X className="size-5" />
                  </Button>
                </div>
                <nav className="mt-6 flex flex-1 flex-col gap-1">
                  <Link
                    to="/$slug/buscar"
                    search={{ q: "" }}
                    params={{ slug }}
                    onClick={() => setMenuOpen(false)}
                    className="rounded-xl px-3 py-3 text-sm font-bold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                  >
                    VER PRODUTOS
                  </Link>
                  {LOJA.mostrarPromocoes && (
                    <Link
                      to={PRODUTOS.some((p) => p.promocao) ? "/$slug/promocoes" : "/$slug"}
                      params={{ slug }}
                      onClick={() => setMenuOpen(false)}
                      className="rounded-xl px-3 py-3 text-sm font-bold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                    >
                      PROMOCOES
                    </Link>
                  )}
                  {LOJA.mostrarMaisVendidos && (
                    <a
                      href="#mais-vendidos"
                      onClick={() => setMenuOpen(false)}
                      className="rounded-xl px-3 py-3 text-sm font-bold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                    >
                      MAIS PROCURADOS
                    </a>
                  )}
                  <Link
                    to={`${basePath}/conta` as "/conta"}
                    onClick={() => setMenuOpen(false)}
                    className="rounded-xl px-3 py-3 text-sm font-bold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                  >
                    MINHA CONTA
                  </Link>
                  <a
                    href={whatsappLink(LOJA.whatsapp)}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-xl px-3 py-3 text-sm font-bold text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                  >
                    SUPORTE
                  </a>
                </nav>
                <p className="border-t border-border pt-4 text-xs text-muted-foreground">
                  {LOJA.prazoEnvio}
                </p>
              </aside>
            </div>
          )}

          <main className="mx-auto max-w-6xl px-3 py-4 sm:px-5">
            <div className="mb-4 w-full rounded-2xl border border-border bg-card p-4 shadow-sm">
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  (e.currentTarget.elements[0] as HTMLInputElement | undefined)?.blur();
                  setFiltroAberto(null);
                  navigate({
                    to: "/$slug/buscar",
                    params: { slug },
                    search: { q: busca },
                  });
                }}
              >
                <label htmlFor="busca" className="sr-only">
                  Buscar produtos
                </label>
                <div className="relative min-w-0 flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary" />
                  <input
                    id="busca"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar por nome, marca ou categoria..."
                    enterKeyHint="search"
                    className="h-12 w-full rounded-xl border border-input bg-background pl-10 pr-4 outline-none focus:border-ring text-sm"
                  />
                </div>
                <Button
                  type="submit"
                  className="h-12 shrink-0 rounded-xl border border-primary/40 bg-transparent px-5 text-sm font-semibold text-primary transition-colors hover:bg-primary/10 flex items-center gap-2"
                >
                  <Search className="size-4 text-primary" />
                  <span>Pesquisar</span>
                </Button>
              </form>
              <div className="mt-3 rounded-xl border border-border/70 bg-background/50 p-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFiltroAberto((atual) => (atual === "marca" ? null : "marca"))}
                    aria-expanded={filtroAberto === "marca"}
                    className={`flex h-10 items-center justify-between gap-2 rounded-lg border px-3 text-xs transition ${marca !== "TODAS AS MARCAS" ? "border-primary/60 bg-primary/10 text-foreground" : "border-border/70 text-muted-foreground hover:border-primary/40 hover:text-foreground"}`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="shrink-0 text-xs font-medium text-muted-foreground">
                        MARCAS
                      </span>
                      {marca !== "TODAS AS MARCAS" && (
                        <span className="truncate font-medium">{marca}</span>
                      )}
                    </span>
                    <ChevronDown
                      className={`shrink-0 transition-transform ${filtroAberto === "marca" ? "rotate-180" : ""}`}
                    />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setFiltroAberto((atual) => (atual === "categoria" ? null : "categoria"))
                    }
                    aria-expanded={filtroAberto === "categoria"}
                    className={`flex h-10 items-center justify-between gap-2 rounded-lg border px-3 text-xs transition ${cat !== "TODAS" ? "border-primary/60 bg-primary/10 text-foreground" : "border-border/70 text-muted-foreground hover:border-primary/40 hover:text-foreground"}`}
                  >
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="shrink-0 text-xs font-medium text-muted-foreground">
                        CATEGORIAS
                      </span>
                      {cat !== "TODAS" && <span className="truncate font-medium">{cat}</span>}
                    </span>
                    <ChevronDown
                      className={`shrink-0 transition-transform ${filtroAberto === "categoria" ? "rotate-180" : ""}`}
                    />
                  </button>
                </div>

                {filtroAberto === "marca" && (
                  <div className="mt-2 flex flex-wrap gap-1.5 border-t border-border/60 pt-2">
                    {marcas.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => {
                          setFiltroAberto(null);
                          if (m === "TODAS AS MARCAS") setMarca(m);
                          else
                            navigate({
                              to: "/$slug/marca/$marca",
                              params: { slug, marca: m },
                            });
                        }}
                        aria-pressed={marca === m}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${marca === m ? "border-primary bg-primary/15 text-primary" : "border-border/70 text-muted-foreground hover:border-primary/50 hover:text-foreground"}`}
                      >
                        {m === "TODAS AS MARCAS" ? "TODAS" : m}
                      </button>
                    ))}
                  </div>
                )}
                {filtroAberto === "categoria" && (
                  <div className="mt-2 flex flex-wrap gap-1.5 border-t border-border/60 pt-2">
                    {categorias.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => {
                          setFiltroAberto(null);
                          if (c === "TODAS") setCat(c);
                          else
                            navigate({
                              to: "/$slug/categoria/$categoria",
                              params: { slug, categoria: c },
                            });
                        }}
                        aria-pressed={cat === c}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${cat === c ? "border-primary bg-primary/15 text-primary" : "border-border/70 text-muted-foreground hover:border-primary/50 hover:text-foreground"}`}
                      >
                        {c === "TODAS" ? "TODAS" : c}
                      </button>
                    ))}
                  </div>
                )}

                {(marca !== "TODAS AS MARCAS" || cat !== "TODAS") && (
                  <button
                    type="button"
                    onClick={limparFiltros}
                    className="mt-2 text-[11px] font-semibold text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                  >
                    Limpar filtros
                  </button>
                )}
              </div>
            </div>

            {hasBanners ? (
              <Banners
                banners={LOJA.banners}
                settings={LOJA}
                images={data.images}
                produtos={PRODUTOS}
                basePath={`/${slug}`}
              />
            ) : (
              <section className="relative overflow-hidden rounded-3xl border border-primary/30 p-6 mb-4">
                <img
                  src={data.images[LOJA.capa] || LOJA.capa || hero}
                  alt=""
                  width={1600}
                  height={912}
                  className="absolute inset-0 h-full w-full object-cover opacity-30"
                />
                <div className="relative">
                  <h1 className="font-display text-3xl font-bold sm:text-5xl">
                    {LOJA.titulo || LOJA.nome}
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {LOJA.slogan} Peça direto pelo site.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2 text-xs font-extrabold">
                    <span className="rounded-full bg-gold px-3 py-1.5 text-primary-foreground">
                      📦 {LOJA.prazoEnvio}
                    </span>
                    <span className="rounded-full bg-secondary px-3 py-1.5">
                      💳 Cartão em até {LOJA.parcelasCartao}x · Pix
                    </span>
                  </div>
                </div>
              </section>
            )}

            {LOJA.mostrarPromocoes && (
              <Vitrine
                id="promocoes"
                titulo={LOJA.tituloPromocoes}
                itens={itensPromocoes}
                add={add}
                action={
                  <Link
                    to="/$slug/promocoes"
                    params={{ slug }}
                    className="text-sm font-semibold text-primary hover:underline"
                  >
                    Ver todos →
                  </Link>
                }
              />
            )}
            {LOJA.mostrarMaisVendidos && (
              <Vitrine
                id="mais-vendidos"
                titulo={LOJA.tituloMaisVendidos}
                itens={itensMaisVendidos}
                add={add}
              />
            )}

            <DestaquesMarcas
              produtos={PRODUTOS}
              add={add}
              slug={slug}
              marcasProdutos={marcasProdutos}
            />
            <DestaquesCategorias produtos={PRODUTOS} add={add} slug={slug} {...(ordem ? { ordem } : {})} />

            {(marca !== "TODAS AS MARCAS" || cat !== "TODAS") && (
              <section
                id="todos"
                className="mx-auto max-w-6xl scroll-mt-20 px-3 py-8 pb-24 sm:px-5"
              >
                <div className="flex items-center justify-between mb-6">
                  <h2 className="font-display text-3xl font-bold">{LOJA.tituloProdutos}</h2>
                  <Button variant="outline" onClick={limparFiltros} className="text-sm">
                    Limpar filtros
                  </Button>
                </div>
                {listaFiltrada.length === 0 ? (
                  <div className="mt-6 rounded-2xl border border-dashed border-border p-10 text-center">
                    <p className="font-semibold">Nenhum produto encontrado</p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Ajuste a busca ou os filtros para ver outros produtos.
                    </p>
                  </div>
                ) : (
                  <div className="mt-8 space-y-10">
                    {grupos.map(({ marca: marcaGrupo, itens }) => (
                      <section key={marcaGrupo}>
                        <h3 className="font-display text-2xl font-bold text-gold">{marcaGrupo}</h3>
                        <Grid itens={itens} add={add} />
                      </section>
                    ))}
                  </div>
                )}
              </section>
            )}
          </main>

          {qtd > 0 && (
            <div className="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex flex-col items-center gap-1.5 px-3">
              <GoldLabsFreeShippingBar itens={itens} settings={LOJA} compact />
              <Button
                onClick={() => setOpen(true)}
                className="pointer-events-auto rounded-full bg-gold px-6 py-3 text-xs font-extrabold text-primary-foreground shadow-gold"
              >
                Finalizar pedido ({qtd}) · {brl(total)}
              </Button>
            </div>
          )}

          <footer className="border-t border-border py-10 text-center text-sm text-muted-foreground">
            © {new Date().getFullYear()} {LOJA.nome} ·{" "}
            <a
              className="text-primary"
              href={whatsappLink(LOJA.whatsapp)}
              target="_blank"
              rel="noreferrer"
            >
              Suporte no WhatsApp
            </a>
          </footer>

          {suporteAberto && (
            <div className="fixed bottom-[4.5rem] right-3 z-[60]">
              <div className="relative inline-flex size-12 items-center justify-center rounded-full bg-gold text-primary-foreground shadow-lg transition-all hover:scale-110">
                <a
                  href={whatsappLink(LOJA.whatsapp)}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex size-12 items-center justify-center rounded-full"
                  aria-label="Suporte via WhatsApp"
                >
                  <Phone className="size-5" />
                </a>
                <button
                  onClick={() => setSuporteAberto(false)}
                  className="absolute -right-1 -top-1 flex size-6 items-center justify-center rounded-full border border-border bg-background text-foreground shadow-sm hover:bg-secondary"
                  aria-label="Fechar suporte"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </div>
          )}

          {mostrarTopo && (
            <button
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              aria-label="Voltar ao topo"
              className="fixed bottom-4 right-3 z-50 inline-flex size-12 items-center justify-center rounded-full bg-gold text-primary-foreground shadow-lg transition-all hover:scale-110 hover:bg-gold/90"
            >
              <ArrowUp className="size-5" />
            </button>
          )}

          {open && (
            <Carrinho
              itens={itens}
              total={total}
              add={add}
              fechar={() => setOpen(false)}
              basePath={basePath}
              slug={slug}
              cartKey={cartKey}
              freteKey={freteKey}
              vendedorId={vendedor.id}
            />
          )}
        </div>
      </VendorSiteStoreContext.Provider>
    </StoreContext.Provider>
  );
}

function Vitrine({
  id,
  titulo,
  itens,
  add,
  action,
}: {
  id: string;
  titulo: string;
  itens: Produto[];
  add: (id: string) => void;
  action?: React.ReactNode;
}) {
  if (!itens.length) return null;
  return (
    <section id={id} className="mx-auto max-w-6xl scroll-mt-20 px-3 pt-8 sm:px-5">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-3xl font-bold">{titulo}</h2>
        {action}
      </div>
      <Grid itens={itens} add={add} />
    </section>
  );
}

function Grid({ itens, add }: { itens: Produto[]; add: (id: string) => void }) {
  return (
    <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
      {itens.map((p) => (
        <article
          key={p.id}
          className="group overflow-hidden rounded-xl border border-border bg-card transition hover:border-primary"
        >
          <div className="relative aspect-square overflow-hidden bg-muted">
            <img
              src={p.imagem}
              alt={p.nome}
              loading="lazy"
              className={`h-full w-full object-cover transition group-hover:scale-105 ${p.disponivel ? "" : "opacity-40 grayscale"}`}
            />
            {p.desconto != null && p.desconto > 0 && (
              <span className="absolute left-3 top-3 rounded-full bg-gold px-3 py-1 text-xs font-extrabold text-primary-foreground">
                {p.desconto}OFF
              </span>
            )}
          </div>
          <div className="p-4">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">
              {brandKey(p.marca)} · {p.categoria}
            </p>
            <h3 className="mt-1 font-semibold">{p.nome}</h3>
            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{p.descricao}</p>
            <div className="mt-3">
              {p.desconto != null && p.desconto > 0 && (
                <span className="mr-2 text-sm text-muted-foreground line-through">
                  {brl(p.preco)}
                </span>
              )}
              <span className="text-xl font-extrabold text-primary">{brl(precoFinal(p))}</span>
            </div>
            <p
              className={`mt-1 text-xs font-semibold ${p.disponivel ? "text-primary" : "text-destructive"}`}
            >
              {p.disponivel ? "Disponivel" : "Indisponivel"}
            </p>
            <Button
              disabled={!p.disponivel}
              onClick={() => add(p.id)}
              className="mt-3 w-full rounded-lg bg-gold py-2.5 text-sm font-extrabold text-primary-foreground disabled:cursor-not-allowed disabled:bg-none disabled:bg-muted disabled:text-muted-foreground"
            >
              {p.disponivel ? "+ ADICIONAR" : "ESGOTADO"}
            </Button>
          </div>
        </article>
      ))}
    </div>
  );
}

function Carrinho({
  itens,
  total,
  add,
  fechar,
  basePath,
  slug,
  cartKey,
  freteKey,
  vendedorId,
}: {
  itens: { p: Produto; q: number }[];
  total: number;
  add: (id: string, n?: number) => void;
  fechar: () => void;
  basePath: string;
  slug: string;
  cartKey: string;
  freteKey: string;
  vendedorId: string;
}) {
  const navigate = useNavigate();
  const LOJA = useContext(StoreContext);
  const [cep, setCep] = useState("");
  const [uf, setUf] = useState("");
  const [freteLocal, setFreteLocal] = useState("");
  const [freteValor, setFreteValor] = useState<number | null>(null);
  const [freteFallbackInfo, setFreteFallbackInfo] = useState<string | null>(null);
  const [freteErro, setFreteErro] = useState<string | null>(null);
  const [freteCarregando, setFreteCarregando] = useState(false);
  const [cadastroAberto, setCadastroAberto] = useState(false);

  useEffect(() => {
    try {
      const f = localStorage.getItem(freteKey);
      if (f) {
        const parsed = JSON.parse(f);
        if (parsed.cep) setCep(parsed.cep);
        if (parsed.uf) setUf(String(parsed.uf).toUpperCase());
        if (parsed.local) setFreteLocal(parsed.local);
        else if (typeof parsed.info === "string" && parsed.info.includes(":")) {
          setFreteLocal(parsed.info.split(":")[0].trim());
        }
        if (typeof parsed.valor === "number") setFreteValor(parsed.valor);
        if (parsed.info) setFreteFallbackInfo(parsed.info);
      }
    } catch {
      // ignore
    }
  }, [freteKey]);

  const totaisCarrinho = cartTotals(itens, LOJA);
  const isFreteGratis = totaisCarrinho.isFreteGratis;
  const freteBreak = cartFreightBreakdown(itens, uf, LOJA);
  const valorFreteEfetivo = isFreteGratis ? 0 : uf ? freteBreak.total : freteValor;
  const totalGeral = total + (valorFreteEfetivo ?? 0);
  const freteInfo =
    freteErro ??
    formatCartFreightInfo({
      local: freteLocal,
      uf,
      isFreteGratis,
      valorFrete: valorFreteEfetivo,
      fallbackInfo: freteFallbackInfo,
      brl,
    });
  const precoPromocional = totaisCarrinho.promoUnitPrice;
  const qtdPromocional = totaisCarrinho.promotionQuantity;
  const economiaQuantidade = totaisCarrinho.bundleSavings;
  const { user, profile, reload } = useCustomer();
  const registrarCarrinho = useAbandonedCartRecorder();

  const salvarCarrinho = useCallback(
    (customerOverride?: AbandonedCartCustomer) => {
      const customer = customerOverride ?? { user, profile };
      if (!customer.user || !customer.profile || !itens.length) return;
      void registrarCarrinho(
        {
          itens: itens.map(({ p, q }) => ({
            id: p.id,
            nome: p.nome,
            quantidade: q,
            preco: itemUnitPrice(p, itens, LOJA),
          })),
          total: totalGeral,
          vendedor_id: vendedorId,
        },
        customer,
      ).catch(() => undefined);
    },
    [user, profile, itens, totalGeral, registrarCarrinho, vendedorId, LOJA],
  );

  useEffect(() => {
    if (!user || !profile || !itens.length) return;
    const timer = window.setTimeout(salvarCarrinho, 900);
    return () => window.clearTimeout(timer);
  }, [user, profile, itens, totalGeral, salvarCarrinho]);

  const consultarFrete = async (cepInput = cep) => {
    const cleanCep = cepInput.replace(/\D/g, "");
    if (cleanCep.length !== 8) return;
    setFreteCarregando(true);
    setFreteErro("Consultando...");
    try {
      const resp = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
      const d = await resp.json();
      if (d.erro) {
        setFreteValor(null);
        setUf("");
        setFreteLocal("");
        setFreteFallbackInfo(null);
        setFreteErro("CEP nao encontrado.");
        return;
      }
      const ufRet = (d.uf || "").toUpperCase();
      const local = `${d.localidade}/${ufRet}`;
      const breakdown = cartFreightBreakdown(itens, ufRet, LOJA);
      const vBase = Math.max(breakdown.gold, breakdown.outros);
      setUf(ufRet);
      setFreteLocal(local);
      setFreteValor(vBase);
      setFreteErro(null);
      const msgInfo =
        formatCartFreightInfo({
          local,
          uf: ufRet,
          isFreteGratis: breakdown.isFreteGratis,
          valorFrete: breakdown.total,
          brl,
        }) ?? `${local}: ${brl(breakdown.total)}`;
      setFreteFallbackInfo(msgInfo);
      localStorage.setItem(
        freteKey,
        JSON.stringify({
          cep: cleanCep.replace(/(\d{5})(\d{3})/, "$1-$2"),
          uf: ufRet,
          local,
          valor: vBase,
          info: msgInfo,
        }),
      );
    } catch {
      setFreteValor(null);
      setFreteErro("Nao foi possivel consultar o frete agora.");
    } finally {
      setFreteCarregando(false);
    }
  };

  const irParaCheckout = () => {
    salvarCarrinho();
    fechar();
    navigate({ to: `${basePath}/checkout` });
  };

  const temClienteCadastro = () =>
    hasCustomerContact(profile) || hasCustomerContact(readLocalCustomer()?.profile);

  const calcularFrete = (cepInput = cep, cadastrado = temClienteCadastro()) => {
    if (!cadastrado) {
      setCadastroAberto(true);
      return;
    }
    void consultarFrete(cepInput);
  };
  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-background/70" onClick={fechar}>
      <aside
        className="relative h-full w-full max-w-md overflow-y-auto border-l border-border bg-card p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div>
          <div className="flex items-center justify-between">
            <h2 className="font-display text-3xl font-bold">Seu carrinho</h2>
            <Button onClick={fechar} className="text-2xl text-muted-foreground">
              ×
            </Button>
          </div>
          {user && profile && (
            <p className="mt-2 text-xs text-muted-foreground">
              Ola, <strong className="text-foreground">{profile.nome.split(" ")[0]}</strong> ·{" "}
              <Link to={`${basePath}/conta` as "/conta"} className="text-primary underline">
                Minha conta
              </Link>
            </p>
          )}
          {!itens.length ? (
            <p className="mt-8 text-muted-foreground">Carrinho vazio.</p>
          ) : (
            <>
              <div className="mt-4">
                <GoldLabsFreeShippingBar itens={itens} settings={LOJA} />
              </div>

              <ul className="mt-4 space-y-4">
                {itens.map(({ p, q }) => (
                  <li key={p.id} className="flex gap-3">
                    <img src={p.imagem} alt="" className="h-16 w-16 rounded-lg object-cover" />
                    <div className="flex-1">
                      <p className="text-sm font-semibold">{p.nome}</p>
                      <p className="text-sm text-primary">
                        {brl(itemUnitPrice(p, itens, LOJA) * q)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        onClick={() => add(p.id, -1)}
                        className="h-7 w-7 rounded border border-border"
                      >
                        −
                      </Button>
                      <span>{q}</span>
                      <Button
                        onClick={() => add(p.id, 1)}
                        className="h-7 w-7 rounded border border-border"
                      >
                        +
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-4 rounded-xl border border-border bg-muted/40 p-3">
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  <span>Frete</span>
                  {totaisCarrinho.freeShippingMinQty > 0 && (
                    <span className="text-[11px] text-primary">
                      {isFreteGratis
                        ? "Frete Grátis aplicado"
                        : `grátis em GOLD LABS a partir de ${totaisCarrinho.freeShippingMinQty} produtos`}
                    </span>
                  )}
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    value={cep}
                    onChange={(e) => {
                      const dig = e.target.value.replace(/\D/g, "").slice(0, 8);
                      const fmt = dig.length > 5 ? `${dig.slice(0, 5)}-${dig.slice(5)}` : dig;
                      setCep(fmt);
                    }}
                    onBlur={() => {
                      if (cep.replace(/\D/g, "").length === 8 && temClienteCadastro()) {
                        void consultarFrete(cep);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") calcularFrete(cep);
                    }}
                    inputMode="numeric"
                    maxLength={9}
                    placeholder="Digite seu CEP..."
                    className="h-11 flex-1 rounded-lg border border-input bg-background px-3 text-sm"
                  />
                  <Button
                    disabled={cep.replace(/\D/g, "").length !== 8 || freteCarregando}
                    onClick={() => calcularFrete(cep)}
                    className="h-11 rounded-lg bg-gold px-4 text-xs font-bold text-primary-foreground disabled:opacity-50"
                  >
                    {freteCarregando ? "..." : "Calcular"}
                  </Button>
                </div>
                {freteInfo && (
                  <p
                    className={`mt-2 text-xs font-semibold ${valorFreteEfetivo === 0 ? "text-primary" : "text-muted-foreground"}`}
                  >
                    {freteInfo}
                  </p>
                )}
              </div>
              <div className="mt-4 space-y-1.5 border-t border-border pt-4 text-sm">
                {precoPromocional > 0 && (
                  <div className="flex justify-between text-emerald-500">
                    <span>
                      Promoção {qtdPromocional}+ por {brl(precoPromocional)} cada
                    </span>
                    {economiaQuantidade > 0 && (
                      <span className="font-semibold">- {brl(economiaQuantidade)}</span>
                    )}
                  </div>
                )}
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="font-semibold text-foreground">{brl(total)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Frete</span>
                  <span className="font-semibold text-foreground">
                    {valorFreteEfetivo === null ? (
                      <span className="text-xs text-muted-foreground">Calcular no CEP</span>
                    ) : valorFreteEfetivo === 0 ? (
                      <span className="font-bold text-primary">Gratis</span>
                    ) : (
                      brl(valorFreteEfetivo)
                    )}
                  </span>
                </div>
                <p className="flex justify-between border-t border-border pt-2 text-lg font-extrabold">
                  <span>Total</span>
                  <span className="text-primary">{brl(totalGeral)}</span>
                </p>
              </div>
              <Button
                onClick={irParaCheckout}
                className="mt-6 w-full rounded-xl bg-gold py-4 text-sm font-extrabold text-primary-foreground shadow-gold transition hover:opacity-95"
              >
                FINALIZAR PEDIDO →
              </Button>
              <p className="mt-2 text-center text-xs text-muted-foreground">
                Você preencherá os dados de entrega na próxima tela.
              </p>
            </>
          )}
        </div>
      </aside>
      <CadastroRapido
        open={cadastroAberto}
        onOpenChange={setCadastroAberto}
        onConfirm={(customer) => {
          void reload();
          salvarCarrinho(customer);
          calcularFrete(cep, true);
        }}
      />
    </div>
  );
}

function DestaquesMarcas({
  produtos,
  add,
  slug,
  marcasProdutos,
}: {
  produtos: Produto[];
  add: (id: string) => void;
  slug: string;
  marcasProdutos?: Record<string, string[]>;
}) {
  const marcasDestaque = [
    "Lander Gold",
    "Muscle Labs Black",
    "Gold Labs",
    "Muscle Labs",
    "King Pharma",
    "Bratva Labs",
    "Oxygen KW",
  ];
  return (
    <>
      {marcasDestaque.map((marca) => {
        const selecionados = marcasProdutos?.[marca];
        const base = produtos
          .filter((p) => brandKey(p.marca) === brandKey(marca))
          .sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
        const itens =
          Array.isArray(selecionados) && selecionados.length
            ? (selecionados
                .map((id) => base.find((p) => p.id === id))
                .filter(Boolean)
                .slice(0, 12) as Produto[])
            : base.slice(0, 6);
        if (!itens.length) return null;
        return (
          <section
            key={marca}
            id={marca.toLowerCase().replace(/\s+/g, "-")}
            className="mx-auto max-w-6xl scroll-mt-20 px-3 pt-8 sm:px-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl font-bold text-gold">{marca}</h2>
              <Link
                to="/$slug/marca/$marca"
                params={{ slug, marca }}
                className="text-sm font-semibold text-primary hover:underline"
              >
                Ver todos →
              </Link>
            </div>
            <Grid itens={itens} add={add} />
          </section>
        );
      })}
    </>
  );
}

function DestaquesCategorias({
  produtos,
  add,
  slug,
  ordem,
}: {
  produtos: Produto[];
  add: (id: string) => void;
  slug: string;
  ordem?: { emagrecedores?: string[]; peptideos?: string[] };
}) {
  const categoriasDestaque = ["Emagrecedor", "Peptídeo"];
  const ordenar = (ids: string[] | undefined, base: Produto[]) => {
    if (!ids || !ids.length) return base;
    const pos = new Map(ids.map((id, i) => [id, i]));
    return [...base].sort((a, b) => {
      const ia = pos.get(a.id) ?? Number.MAX_SAFE_INTEGER;
      const ib = pos.get(b.id) ?? Number.MAX_SAFE_INTEGER;
      return ia - ib;
    });
  };
  return (
    <>
      {categoriasDestaque.map((categoria) => {
        const ids =
          brandKey(categoria) === brandKey("Emagrecedor") ? ordem?.emagrecedores : ordem?.peptideos;
        const itens = ordenar(
          ids,
          produtos.filter((p) => brandKey(p.categoria) === brandKey(categoria)),
        ).slice(0, 6);
        if (!itens.length) return null;
        return (
          <section
            key={categoria}
            id={categoria.toLowerCase()}
            className="mx-auto max-w-6xl scroll-mt-20 px-3 pt-8 sm:px-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl font-bold text-gold">{categoria}</h2>
              <Link
                to="/$slug/categoria/$categoria"
                params={{ slug, categoria }}
                className="text-sm font-semibold text-primary hover:underline"
              >
                Ver todos →
              </Link>
            </div>
            <Grid itens={itens} add={add} />
          </section>
        );
      })}
    </>
  );
}
