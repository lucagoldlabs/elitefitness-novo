import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Minus, Phone, Plus, Search, ShoppingCart, X } from "lucide-react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { catalogQuery } from "@/lib/store-query";
import { brandKey, brandsOf, CATEGORIAS_VITRINE, matchesSearch } from "@/lib/search";
import { whatsappLink } from "@/lib/whatsapp";
import { vendorCartKey } from "@/lib/vendor-scope";
import { useVendorSite } from "@/lib/vendor-site-context";
import { cartTotals, itemUnitPrice } from "@/lib/shipping";
import { GoldLabsFreeShippingBar } from "@/components/store/free-shipping-banner";
import { Button } from "@/components/ui/button";
import type { Produto } from "@/config/loja";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const precoFinal = (p: Produto) => Math.max(0, p.preco - (p.desconto ?? 0));

type Props = {
  tipo: "marca" | "categoria" | "promocao" | "todos" | "busca";
  valor?: string;
  buscaInicial?: string;
};

export function CatalogoFiltrado({ tipo, valor = "", buscaInicial = "" }: Props) {
  const { data } = useSuspenseQuery(catalogQuery);
  const vendorSite = useVendorSite();
  const navigate = useNavigate();
  const cartKey = vendorCartKey(vendorSite?.slug);
  const basePath = vendorSite ? `/${vendorSite.slug}` : "";
  const nomeLoja = vendorSite?.vendedor.nome || data.settings.nome;
  const whatsapp = vendorSite?.vendedor.whatsapp || data.settings.whatsapp;

  const [busca, setBusca] = useState(buscaInicial);
  const [marcaFiltro, setMarcaFiltro] = useState("TODAS AS MARCAS");
  const [categoriaFiltro, setCategoriaFiltro] = useState("TODAS");
  const produtos = useMemo(
    () => data.products.map((p) => ({ ...p, imagem: data.images[p.imagem] || p.imagem })),
    [data],
  );
  const marcas = useMemo(() => ["TODAS AS MARCAS", ...brandsOf(produtos)], [produtos]);
  const categorias = useMemo(() => ["TODAS", ...CATEGORIAS_VITRINE], []);
  const itens = useMemo(() => {
    if (tipo === "busca") {
      const termo = busca.trim();
      return produtos.filter((p) => {
        if (marcaFiltro !== "TODAS AS MARCAS" && brandKey(p.marca) !== brandKey(marcaFiltro))
          return false;
        if (categoriaFiltro !== "TODAS" && brandKey(p.categoria) !== brandKey(categoriaFiltro))
          return false;
        if (termo && !matchesSearch([p.nome, p.marca, p.categoria, p.descricao], termo))
          return false;
        return true;
      });
    }
    if (tipo === "todos") return produtos;
    if (tipo === "promocao") return produtos.filter((p) => p.promocao);
    return produtos.filter((p) =>
      tipo === "marca"
        ? brandKey(p.marca) === brandKey(valor)
        : brandKey(p.categoria) === brandKey(valor),
    );
  }, [produtos, tipo, valor, busca, marcaFiltro, categoriaFiltro]);

  const titulo =
    tipo === "busca"
      ? "Buscar produtos"
      : tipo === "todos"
        ? data.settings.tituloProdutos
        : tipo === "promocao"
          ? data.settings.tituloPromocoes
          : valor;
  const rotulo =
    tipo === "busca"
      ? "Pesquisa"
      : tipo === "todos"
        ? "Catálogo"
        : tipo === "promocao"
          ? "Promoção"
          : tipo === "marca"
            ? "Marca"
            : "Categoria";

  const [cart, setCart] = useState<Record<string, number>>({});
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(cartKey);
      if (stored) setCart(JSON.parse(stored));
    } catch {
      localStorage.removeItem(cartKey);
    }
    setLoaded(true);
  }, [cartKey]);

  useEffect(() => {
    if (loaded) localStorage.setItem(cartKey, JSON.stringify(cart));
  }, [cart, loaded, cartKey]);

  const add = (id: string, n = 1) => {
    setCart((current) => {
      const q = (current[id] ?? 0) + n;
      const { [id]: _, ...rest } = current;
      return q > 0 ? { ...rest, [id]: q } : rest;
    });
  };

  const carrinho = useMemo(
    () =>
      Object.entries(cart).flatMap(([id, q]) => {
        const p = produtos.find((x) => x.id === id);
        return p && p.disponivel ? [{ p, q }] : [];
      }),
    [cart, produtos],
  );
  const totaisCarrinho = cartTotals(carrinho, data.settings);
  const total = totaisCarrinho.subtotal;
  const qtd = carrinho.reduce((sum, item) => sum + item.q, 0);

  const finalizar = () => {
    setOpen(false);
    navigate({ to: `${basePath}/checkout` as never });
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-3 py-3 sm:px-5">
          <Link
            to={`${basePath}/` as never}
            aria-label="Voltar para a loja"
            className="inline-flex size-10 items-center justify-center rounded-xl border border-border text-muted-foreground transition hover:border-primary/60 hover:text-foreground"
          >
            <ArrowLeft className="size-5" />
          </Link>
          <Link
            to={`${basePath}/` as never}
            className="min-w-0 flex-1 truncate font-display text-lg font-bold tracking-wide text-gold sm:text-xl"
          >
            {nomeLoja.toUpperCase()}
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

      <main className="mx-auto max-w-6xl px-3 py-6 pb-24 sm:px-5">
        <div className="rounded-2xl border border-primary/30 bg-primary/5 p-5">
          <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
            {rotulo}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold text-gold sm:text-4xl">{titulo}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {itens.length} {itens.length === 1 ? "produto encontrado" : "produtos encontrados"}
          </p>
          {tipo === "busca" && (
            <>
              <div className="relative mt-4">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-primary" />
                <input
                  autoFocus
                  value={busca}
                  onChange={(event) => setBusca(event.target.value)}
                  placeholder="Buscar por nome, marca ou categoria..."
                  enterKeyHint="search"
                  className="h-12 w-full rounded-xl border border-input bg-background pl-10 pr-4 text-sm outline-none focus:border-ring"
                />
              </div>
              <div className="mt-3 space-y-2">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Marca
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {marcas.map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setMarcaFiltro(m)}
                        aria-pressed={marcaFiltro === m}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${marcaFiltro === m ? "border-primary bg-primary/15 text-primary" : "border-border/70 text-muted-foreground hover:border-primary/50 hover:text-foreground"}`}
                      >
                        {m === "TODAS AS MARCAS" ? "TODAS" : m}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Categoria
                  </p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {categorias.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setCategoriaFiltro(c)}
                        aria-pressed={categoriaFiltro === c}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${categoriaFiltro === c ? "border-primary bg-primary/15 text-primary" : "border-border/70 text-muted-foreground hover:border-primary/50 hover:text-foreground"}`}
                      >
                        {c === "TODAS" ? "TODAS" : c}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {(marcaFiltro !== "TODAS AS MARCAS" ||
                categoriaFiltro !== "TODAS" ||
                busca.trim()) && (
                <button
                  type="button"
                  onClick={() => {
                    setMarcaFiltro("TODAS AS MARCAS");
                    setCategoriaFiltro("TODAS");
                    setBusca("");
                  }}
                  className="mt-2 text-[11px] font-semibold text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
                >
                  Limpar filtros
                </button>
              )}
            </>
          )}
        </div>

        {itens.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-border p-10 text-center">
            <p className="font-semibold">Nenhum produto encontrado</p>
            <p className="mt-1 text-sm text-muted-foreground">
              {tipo === "promocao"
                ? "Não há promoções disponíveis no momento."
                : tipo === "todos"
                  ? "Não há produtos cadastrados no momento."
                  : `Não há produtos disponíveis nesta ${tipo === "marca" ? "marca" : "categoria"} no momento.`}
            </p>
            <Link
              to={`${basePath}/` as never}
              className="mt-4 inline-flex rounded-xl bg-gold px-5 py-2.5 text-sm font-bold text-primary-foreground"
            >
              Voltar para a loja
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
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
                    <span className="text-xl font-extrabold text-primary">
                      {brl(precoFinal(p))}
                    </span>
                  </div>
                  <p
                    className={`mt-1 text-xs font-semibold ${p.disponivel ? "text-primary" : "text-destructive"}`}
                  >
                    {p.disponivel ? "Disponível" : "Indisponível"}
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
        )}

        <footer className="mt-10 border-t border-border py-8 text-center text-sm text-muted-foreground">
          © {new Date().getFullYear()} {nomeLoja} ·{" "}
          <a
            className="text-primary"
            href={whatsappLink(whatsapp)}
            target="_blank"
            rel="noreferrer"
          >
            Suporte no WhatsApp
          </a>
        </footer>
      </main>

      {qtd > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex flex-col items-center gap-1.5 px-3">
          <GoldLabsFreeShippingBar itens={carrinho} settings={data.settings} compact />
          <Button
            onClick={() => setOpen(true)}
            className="pointer-events-auto rounded-full bg-gold px-6 py-3 text-xs font-extrabold text-primary-foreground shadow-gold"
          >
            🛒 Finalizar pedido ({qtd}) · {brl(total)}
          </Button>
        </div>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-background/70"
          onClick={() => setOpen(false)}
        >
          <aside
            className="relative h-full w-full max-w-md overflow-y-auto border-l border-border bg-card p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-3xl font-bold">Seu carrinho</h2>
              <Button onClick={() => setOpen(false)} className="text-2xl text-muted-foreground">
                <X className="size-5" />
              </Button>
            </div>
            {!carrinho.length ? (
              <p className="mt-8 text-muted-foreground">Carrinho vazio.</p>
            ) : (
              <>
                <div className="mt-4">
                  <GoldLabsFreeShippingBar itens={carrinho} settings={data.settings} />
                </div>
                <ul className="mt-4 space-y-4">
                  {carrinho.map(({ p, q }) => (
                    <li key={p.id} className="flex gap-3">
                      <img src={p.imagem} alt="" className="h-16 w-16 rounded-lg object-cover" />
                      <div className="flex-1">
                        <p className="text-sm font-semibold">{p.nome}</p>
                        <p className="text-sm text-primary">
                          {brl(itemUnitPrice(p, carrinho, data.settings) * q)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          onClick={() => add(p.id, -1)}
                          className="h-7 w-7 rounded border border-border"
                        >
                          <Minus className="size-3" />
                        </Button>
                        <span className="w-5 text-center text-sm">{q}</span>
                        <Button
                          onClick={() => add(p.id, 1)}
                          className="h-7 w-7 rounded border border-border"
                        >
                          <Plus className="size-3" />
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 space-y-1.5 border-t border-border pt-4">
                  {totaisCarrinho.isFreteGratis && (
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <span>Frete</span>
                      <span className="font-bold text-primary">Grátis</span>
                    </div>
                  )}
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">Total</span>
                    <span className="text-xl font-extrabold text-primary">{brl(total)}</span>
                  </div>
                </div>
                <Button
                  onClick={finalizar}
                  className="mt-4 w-full rounded-xl bg-gold py-4 text-sm font-extrabold text-primary-foreground shadow-gold"
                >
                  FINALIZAR PEDIDO →
                </Button>
                <a
                  href={whatsappLink(whatsapp)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 flex items-center justify-center gap-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  <Phone className="size-3.5" /> Falar com o suporte
                </a>
              </>
            )}
          </aside>
        </div>
      )}
    </div>
  );
}
