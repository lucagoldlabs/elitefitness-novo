import { useEffect, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Flame,
  Plus,
  Search,
  Check,
  X,
  Pencil,
  Power,
  Tag,
  Percent,
  Sparkles,
  ArrowRight,
  RotateCcw,
  ShoppingBag,
  Layers,
  Save,
  Truck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { saveProduct, saveSettings } from "@/lib/store.functions";
import type { StoreProduct, StoreSettings } from "@/lib/store-schema";
import { matchesSearch, brandKey } from "@/lib/search";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const precoFinal = (preco: number, desconto: number) => Math.max(0, preco - (desconto || 0));

type Props = {
  products: StoreProduct[];
  settings: StoreSettings;
  images: Record<string, string>;
  revision: number;
  isAdmin?: boolean;
  vendorId?: string;
  vendorNome?: string;
  vendorMostrarPromocoes?: boolean;
  onUpdateVendorPromocoes?: (mostrar: boolean) => Promise<void>;
  onClose?: () => void;
};

export function PromocoesPanel({
  products,
  settings,
  images,
  revision,
  isAdmin = true,
  vendorId,
  vendorNome,
  vendorMostrarPromocoes,
  onUpdateVendorPromocoes,
  onClose,
}: Props) {
  const qc = useQueryClient();
  const salvarP = useServerFn(saveProduct);
  const salvarS = useServerFn(saveSettings);

  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<"todas" | "ativas" | "sem_promocao">("ativas");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");

  // Estado para criar/editar nova promoção
  const [modalNovoAberto, setModalNovoAberto] = useState(false);
  const [produtoSelecionadoId, setProdutoSelecionadoId] = useState<string>("");
  const [descontoReais, setDescontoReais] = useState<number>(12);
  const [promocaoDoDia, setPromocaoDoDia] = useState<boolean>(true);
  const [buscaModal, setBuscaModal] = useState("");

  // Estado para edição rápida inline de desconto
  const [editandoDescontoId, setEditandoDescontoId] = useState<string | null>(null);
  const [novoDescontoInline, setNovoDescontoInline] = useState<number>(0);

  // Estado da promoção por quantidade (ex.: 2+ Gold Labs com R$120 off cada)
  const [promoQtdAtiva, setPromoQtdAtiva] = useState<boolean>(
    settings.goldLabsBundleDiscount?.ativo ?? true,
  );
  const [promoQtdMarca, setPromoQtdMarca] = useState<string>(
    settings.goldLabsBundleDiscount?.marca ?? "Gold Labs",
  );
  const [promoQtdMin, setPromoQtdMin] = useState<number>(
    settings.goldLabsBundleDiscount?.minQty ?? 2,
  );
  const [promoQtdPreco, setPromoQtdPreco] = useState<number>(
    settings.goldLabsBundleDiscount?.price ?? 120,
  );
  const [promoExceptions, setPromoExceptions] = useState<string[]>(
    settings.goldLabsBundleDiscount?.exceptions ?? [],
  );
  const [freteGratisBloqueado, setFreteGratisBloqueado] = useState<boolean>(
    settings.disableGoldLabsFreteGratis ?? false,
  );
  const [freteGratisMinQty, setFreteGratisMinQty] = useState<number>(
    settings.freteGratisGoldLabsMinQty ?? 3,
  );

  useEffect(() => {
    setPromoQtdAtiva(settings.goldLabsBundleDiscount?.ativo ?? true);
    setPromoQtdMarca(settings.goldLabsBundleDiscount?.marca ?? "Gold Labs");
    setPromoQtdMin(settings.goldLabsBundleDiscount?.minQty ?? 2);
    setPromoQtdPreco(settings.goldLabsBundleDiscount?.price ?? 120);
    setPromoExceptions(settings.goldLabsBundleDiscount?.exceptions ?? []);
    setFreteGratisBloqueado(settings.disableGoldLabsFreteGratis ?? false);
    setFreteGratisMinQty(settings.freteGratisGoldLabsMinQty ?? 3);
  }, [
    settings.goldLabsBundleDiscount?.ativo,
    settings.goldLabsBundleDiscount?.marca,
    settings.goldLabsBundleDiscount?.minQty,
    settings.goldLabsBundleDiscount?.price,
    settings.goldLabsBundleDiscount?.exceptions,
    settings.disableGoldLabsFreteGratis,
    settings.freteGratisGoldLabsMinQty,
  ]);

  const promocoesAtivas = useMemo(
    () => products.filter((p) => p.promocao && p.desconto > 0),
    [products],
  );

  const produtosSemPromocao = useMemo(
    () => products.filter((p) => !p.promocao || p.desconto === 0),
    [products],
  );

  const produtosFiltrados = useMemo(() => {
    let lista = products;
    if (filtro === "ativas") {
      lista = promocoesAtivas;
    } else if (filtro === "sem_promocao") {
      lista = produtosSemPromocao;
    }
    return lista.filter((p) => matchesSearch([p.nome, p.marca, p.categoria], busca));
  }, [products, filtro, promocoesAtivas, produtosSemPromocao, busca]);

  // Alternar se a vitrine de promoções está ativa ou inativa
  const alternarVitrinePromocoes = async () => {
    setBusyId("toggle-vitrine");
    setFeedback("");
    try {
      if (vendorId && onUpdateVendorPromocoes) {
        const novoStatus = !(vendorMostrarPromocoes ?? true);
        await onUpdateVendorPromocoes(novoStatus);
        setFeedback(
          novoStatus
            ? `Vitrine de promoções ATIVADA para ${vendorNome || "o vendedor"}.`
            : `Vitrine de promoções DESATIVADA para ${vendorNome || "o vendedor"}.`,
        );
      } else {
        const novoStatus = !settings.mostrarPromocoes;
        await salvarS({
          data: {
            settings: { ...settings, mostrarPromocoes: novoStatus },
            revision,
          },
        });
        await qc.invalidateQueries({ queryKey: ["catalog"] });
        setFeedback(
          novoStatus
            ? "Vitrine de promoções ATIVADA na loja."
            : "Vitrine de promoções DESATIVADA na loja.",
        );
      }
    } catch (e: any) {
      setFeedback(e?.message || "Erro ao atualizar vitrine.");
    } finally {
      setBusyId(null);
    }
  };

  // Salvar a promoção por quantidade e a regra de frete grátis
  const salvarPromocaoQuantidade = async () => {
    setBusyId("promo-quantidade");
    setFeedback("");
    try {
      const marca = promoQtdMarca.trim() || "Gold Labs";
      const minQty = Math.max(1, Math.floor(Number(promoQtdMin) || 1));
      const price = Math.max(0, Number(promoQtdPreco) || 0);
      const exceptions = promoExceptions.filter(Boolean);
      const freeShippingMinQty = Math.max(0, Math.floor(Number(freteGratisMinQty) || 0));
      await salvarS({
        data: {
          settings: {
            ...settings,
            goldLabsBundleDiscount: {
              ativo: promoQtdAtiva,
              marca,
              minQty,
              price,
              exceptions,
            },
            disableGoldLabsFreteGratis: freteGratisBloqueado,
            freteGratisGoldLabsMinQty: freeShippingMinQty,
          },
          revision,
        },
      });
      await qc.invalidateQueries({ queryKey: ["catalog"] });
      const regra = promoQtdAtiva
        ? `Promoção por quantidade ATIVADA: a partir de ${minQty} produto(s) ${marca}, cada um por ${brl(price)}.${exceptions.length ? ` ${exceptions.length} exceção(ões) ignorada(s).` : ""}`
        : "Promoção por quantidade DESATIVADA.";
      const frete = freteGratisBloqueado
        ? " Frete grátis desativado."
        : ` Frete grátis ativo a partir de ${freeShippingMinQty} produto(s) Gold Labs.`;
      setFeedback(regra + frete);
    } catch (e: any) {
      setFeedback(e?.message || "Não foi possível salvar a promoção por quantidade.");
    } finally {
      setBusyId(null);
    }
  };

  // Alternar e salvar imediatamente a regra de frete grátis Gold Labs
  const alternarFreteGratis = async () => {
    const proximoBloqueado = !freteGratisBloqueado;
    setFreteGratisBloqueado(proximoBloqueado);
    setBusyId("toggle-frete-gratis");
    setFeedback("");
    try {
      await salvarS({
        data: {
          settings: {
            ...settings,
            disableGoldLabsFreteGratis: proximoBloqueado,
            freteGratisGoldLabsMinQty: Math.max(0, Math.floor(Number(freteGratisMinQty) || 0)),
          },
          revision,
        },
      });
      await qc.invalidateQueries({ queryKey: ["catalog"] });
      setFeedback(
        proximoBloqueado
          ? "Frete grátis em Gold Labs DESATIVADO."
          : `Frete grátis em Gold Labs ATIVADO a partir de ${freteGratisMinQty} produto(s).`,
      );
    } catch (e: any) {
      setFreteGratisBloqueado(!proximoBloqueado);
      setFeedback(e?.message || "Não foi possível atualizar o frete grátis.");
    } finally {
      setBusyId(null);
    }
  };

  // Ativar ou desativar promoção de um produto diretamente
  const togglePromocaoProduto = async (
    produto: StoreProduct,
    ativar: boolean,
    desconto = produto.desconto || 12,
  ) => {
    setBusyId(produto.id);
    setFeedback("");
    try {
      const valorDesconto = Math.max(1, desconto);
      const atualizado: StoreProduct = {
        ...produto,
        promocao: ativar,
        desconto: ativar ? valorDesconto : 0,
      };
      await salvarP({ data: atualizado });
      await qc.invalidateQueries({ queryKey: ["catalog"] });
      setFeedback(
        ativar
          ? `Promoção ativada para ${produto.nome} (${valorDesconto}OFF — ${brl(valorDesconto)} de economia).`
          : `Promoção desativada para ${produto.nome}.`,
      );
    } catch (e: any) {
      setFeedback(e?.message || "Não foi possível atualizar o produto.");
    } finally {
      setBusyId(null);
    }
  };

  // Salvar alteração rápida de desconto
  const salvarDescontoInline = async (produto: StoreProduct) => {
    if (novoDescontoInline <= 0) {
      await togglePromocaoProduto(produto, false);
      setEditandoDescontoId(null);
      return;
    }
    setBusyId(produto.id);
    setFeedback("");
    try {
      const descLimitado = Math.min(Math.max(1, novoDescontoInline), Math.max(1, produto.preco));
      const atualizado: StoreProduct = {
        ...produto,
        promocao: true,
        desconto: descLimitado,
      };
      await salvarP({ data: atualizado });
      await qc.invalidateQueries({ queryKey: ["catalog"] });
      setFeedback(
        `Desconto de ${produto.nome} atualizado para ${descLimitado}OFF (${brl(descLimitado)} de economia).`,
      );
      setEditandoDescontoId(null);
    } catch (e: any) {
      setFeedback(e?.message || "Não foi possível salvar o desconto.");
    } finally {
      setBusyId(null);
    }
  };

  // Salvar nova promoção criada
  const salvarNovaPromocao = async () => {
    if (!produtoSelecionadoId) {
      setFeedback("Selecione um produto para colocar em promoção.");
      return;
    }
    const produto = products.find((p) => p.id === produtoSelecionadoId);
    if (!produto) return;

    setBusyId("nova-promo");
    setFeedback("");
    try {
      const desc = Math.min(Math.max(1, Number(descontoReais) || 12), Math.max(1, produto.preco));
      const atualizado: StoreProduct = {
        ...produto,
        promocao: true,
        desconto: desc,
      };
      await salvarP({ data: atualizado });
      await qc.invalidateQueries({ queryKey: ["catalog"] });
      setFeedback(`Nova promoção criada com sucesso: ${produto.nome} com ${desc}OFF!`);
      setModalNovoAberto(false);
      setProdutoSelecionadoId("");
    } catch (e: any) {
      setFeedback(e?.message || "Não foi possível criar a promoção.");
    } finally {
      setBusyId(null);
    }
  };

  const produtoSelecionado = products.find((p) => p.id === produtoSelecionadoId);

  const vitrineAtiva = vendorId ? (vendorMostrarPromocoes ?? true) : settings.mostrarPromocoes;

  return (
    <div className="space-y-6">
      {/* Banner / Cabeçalho de Status Geral */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-border bg-card p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-500">
            <Flame className="size-6" />
          </div>
          <div>
            <h2 className="font-display text-xl font-bold sm:text-2xl">
              Gestão de Promoções {vendorNome ? `· ${vendorNome}` : ""}
            </h2>
            <p className="text-xs text-muted-foreground">
              Ative, desative e crie novas promoções para impulsionar as vendas da loja.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Toggle de Ativar / Desativar Seção de Promoções */}
          <div className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-2">
            <span className="text-xs font-semibold">
              Vitrine de Promoções:{" "}
              {vitrineAtiva ? (
                <span className="text-emerald-500 font-bold">ATIVADA</span>
              ) : (
                <span className="text-muted-foreground font-bold">DESATIVADA</span>
              )}
            </span>
            <Button
              size="sm"
              variant={vitrineAtiva ? "secondary" : "default"}
              disabled={busyId === "toggle-vitrine"}
              onClick={alternarVitrinePromocoes}
              className="h-8 gap-1.5 px-3 text-xs"
            >
              <Power className="size-3.5" />
              {vitrineAtiva ? "Desativar vitrine" : "Ativar vitrine"}
            </Button>
          </div>

          <Button
            onClick={() => {
              setModalNovoAberto(true);
              setProdutoSelecionadoId(produtosSemPromocao[0]?.id || products[0]?.id || "");
              setDescontoReais(12);
            }}
            className="gap-2 bg-gold font-bold text-primary-foreground shadow-gold"
          >
            <Plus className="size-4" />
            Criar nova promoção
          </Button>

          {onClose && (
            <Button variant="ghost" size="icon" onClick={onClose} aria-label="Fechar">
              <X className="size-5" />
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <p role="status" className="rounded-lg border-l-4 border-primary bg-accent p-3 text-sm">
          {feedback}
        </p>
      )}

      {/* Promoção por quantidade + regra de frete grátis */}
      <section className="rounded-2xl border border-primary/30 bg-card p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
          <div className="flex items-center gap-3">
            <div className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Layers className="size-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold">Promoção por quantidade</h3>
              <p className="text-xs text-muted-foreground">
                Dê desconto em cada produto quando o cliente comprar uma quantidade mínima.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-extrabold ring-1 ${
                promoQtdAtiva
                  ? "bg-emerald-500/10 text-emerald-600 ring-emerald-500/30"
                  : "bg-muted text-muted-foreground ring-border"
              }`}
            >
              {promoQtdAtiva ? "ATIVA" : "DESATIVADA"}
            </span>
            <Button
              size="sm"
              variant={promoQtdAtiva ? "destructive" : "default"}
              className="h-8 gap-1.5 text-xs"
              onClick={() => setPromoQtdAtiva((v) => !v)}
            >
              <Power className="size-3.5" />
              {promoQtdAtiva ? "Desativar" : "Ativar"}
            </Button>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Marca participante
            </span>
            <input
              value={promoQtdMarca}
              onChange={(e) => setPromoQtdMarca(e.target.value)}
              placeholder="Ex.: Gold Labs"
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-ring"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Quantidade mínima
            </span>
            <input
              type="number"
              min="1"
              value={promoQtdMin}
              onChange={(e) => setPromoQtdMin(Math.max(1, Number(e.target.value) || 1))}
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm font-bold outline-none focus:border-ring"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Preço fixo por produto (R$)
            </span>
            <input
              type="number"
              min="0"
              value={promoQtdPreco}
              onChange={(e) => setPromoQtdPreco(Math.max(0, Number(e.target.value) || 0))}
              className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm font-bold outline-none focus:border-ring"
            />
          </label>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setPromoQtdMarca("Gold Labs");
              setPromoQtdMin(2);
              setPromoQtdPreco(120);
              setPromoQtdAtiva(true);
              setFreteGratisBloqueado(true);
            }}
            className="rounded-full border border-primary/40 bg-primary/5 px-3 py-1 text-xs font-bold text-primary transition hover:bg-primary/10"
          >
            Preset: 2+ Gold Labs · R$120 cada · frete grátis desativado
          </button>
        </div>

        {/* Exceções: produtos que NÃO entram na promoção */}
        <div className="mt-4 rounded-xl border border-border bg-background p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
              Exceções (não entram na promoção)
            </span>
            <span className="text-[11px] text-muted-foreground">
              {promoExceptions.length} selecionada(s)
            </span>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            Marque os produtos da marca {promoQtdMarca || "em promoção"} que devem ficar de fora do
            preço promocional.
          </p>
          <div className="mt-2 max-h-48 space-y-1 overflow-y-auto pr-1">
            {products
              .filter((p) => brandKey(p.marca) === brandKey(promoQtdMarca || "Gold Labs"))
              .map((p) => {
                const marcado = promoExceptions.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-secondary/60"
                  >
                    <input
                      type="checkbox"
                      checked={marcado}
                      onChange={(e) =>
                        setPromoExceptions((atual) =>
                          e.target.checked ? [...atual, p.id] : atual.filter((id) => id !== p.id),
                        )
                      }
                      className="size-4 accent-primary"
                    />
                    <span className="truncate">{p.nome}</span>
                    <span className="ml-auto shrink-0 text-xs text-muted-foreground">
                      {brl(p.preco)}
                    </span>
                  </label>
                );
              })}
            {!products.some(
              (p) => brandKey(p.marca) === brandKey(promoQtdMarca || "Gold Labs"),
            ) && (
              <p className="px-2 py-3 text-xs text-muted-foreground">
                Nenhum produto da marca selecionada.
              </p>
            )}
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
          <p className="font-semibold text-amber-600">
            {promoQtdAtiva
              ? `Comprando ${promoQtdMin}+ produto(s) ${promoQtdMarca || "da marca"}, cada um sai por ${brl(promoQtdPreco)}.${promoExceptions.length ? ` ${promoExceptions.length} exceção(ões) não entram.` : ""}`
              : "A promoção por quantidade está desativada e não será aplicada no carrinho."}
          </p>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-background p-3">
          <div className="flex flex-1 items-start gap-2">
            <Truck className="mt-2 size-4 text-primary" />
            <div className="flex-1">
              <p className="text-sm font-semibold">
                Frete grátis em {promoQtdMarca || "Gold Labs"}
              </p>
              <p className="text-xs text-muted-foreground">
                {freteGratisBloqueado
                  ? "Desativado: o frete será cobrado normalmente."
                  : `Ativo a partir de ${freteGratisMinQty} produto(s) Gold Labs (exceto tamoxifeno, clomifeno e anastrozol).`}
              </p>
              <label className="mt-2 flex items-center gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  A partir de
                </span>
                <input
                  type="number"
                  min="0"
                  value={freteGratisMinQty}
                  onChange={(e) => setFreteGratisMinQty(Math.max(0, Number(e.target.value) || 0))}
                  className="h-8 w-20 rounded-md border border-input bg-background px-2 text-sm font-bold outline-none focus:border-ring"
                />
                <span className="text-xs text-muted-foreground">produto(s)</span>
              </label>
            </div>
          </div>
          <Button
            size="sm"
            variant={freteGratisBloqueado ? "secondary" : "destructive"}
            className="h-8 gap-1.5 text-xs"
            disabled={busyId === "toggle-frete-gratis"}
            onClick={alternarFreteGratis}
          >
            <Power className="size-3.5" />
            {busyId === "toggle-frete-gratis"
              ? "Salvando…"
              : freteGratisBloqueado
                ? "Reativar frete grátis"
                : "Desativar frete grátis"}
          </Button>
        </div>

        <div className="mt-4 flex justify-end">
          <Button
            disabled={busyId === "promo-quantidade"}
            onClick={salvarPromocaoQuantidade}
            className="gap-2 bg-gold font-bold text-primary-foreground shadow-gold"
          >
            <Save className="size-4" />
            {busyId === "promo-quantidade" ? "Salvando…" : "Salvar promoção por quantidade"}
          </Button>
        </div>
      </section>

      {/* Cartões de Indicadores */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
          <p className="text-xs font-semibold uppercase text-amber-500">Promoções ativas</p>
          <p className="mt-1 font-display text-2xl font-bold">{promocoesAtivas.length}</p>
          <p className="text-[11px] text-muted-foreground">Produtos com desconto</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-semibold uppercase text-muted-foreground">Sem promoção</p>
          <p className="mt-1 font-display text-2xl font-bold">{produtosSemPromocao.length}</p>
          <p className="text-[11px] text-muted-foreground">Preço cheio original</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-semibold uppercase text-muted-foreground">Desconto médio</p>
          <p className="mt-1 font-display text-2xl font-bold">
            {promocoesAtivas.length
              ? brl(
                  promocoesAtivas.reduce((acc, p) => acc + (p.desconto || 0), 0) /
                    promocoesAtivas.length,
                )
              : brl(0)}
          </p>
          <p className="text-[11px] text-muted-foreground">Nas promoções ativas</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-semibold uppercase text-muted-foreground">Total catálogo</p>
          <p className="mt-1 font-display text-2xl font-bold">{products.length}</p>
          <p className="text-[11px] text-muted-foreground">Produtos cadastrados</p>
        </div>
      </div>

      {/* Filtros e Busca */}
      <div className="rounded-xl border border-border bg-card p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            <Button
              variant={filtro === "ativas" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setFiltro("ativas")}
              className="gap-1.5"
            >
              <Flame className="size-3.5 text-amber-500" />
              Promoções ativas ({promocoesAtivas.length})
            </Button>
            <Button
              variant={filtro === "sem_promocao" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setFiltro("sem_promocao")}
              className="gap-1.5"
            >
              <Tag className="size-3.5 text-muted-foreground" />
              Produtos sem promoção ({produtosSemPromocao.length})
            </Button>
            <Button
              variant={filtro === "todas" ? "secondary" : "ghost"}
              size="sm"
              onClick={() => setFiltro("todas")}
            >
              Todos os produtos ({products.length})
            </Button>
          </div>

          <div className="relative min-w-56 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por produto, marca ou categoria..."
              className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm outline-none focus:border-ring"
            />
          </div>
        </div>
      </div>

      {/* Lista de Produtos */}
      {!produtosFiltrados.length ? (
        <div className="rounded-xl border border-dashed border-border p-12 text-center">
          <Tag className="mx-auto size-10 text-muted-foreground/40" />
          <p className="mt-3 font-semibold">Nenhum produto encontrado</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {filtro === "ativas"
              ? "Não há promoções ativas no momento. Clique em 'Criar nova promoção' para começar."
              : "Ajuste o filtro ou a busca para ver outros produtos."}
          </p>
          {filtro === "ativas" && (
            <Button
              onClick={() => {
                setModalNovoAberto(true);
                setProdutoSelecionadoId(produtosSemPromocao[0]?.id || "");
              }}
              className="mt-4 gap-2 bg-gold text-primary-foreground font-bold"
            >
              <Plus className="size-4" />
              Criar primeira promoção
            </Button>
          )}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {produtosFiltrados.map((p) => {
            const emPromocao = p.promocao && p.desconto > 0;
            const precoPromocional = precoFinal(p.preco, p.desconto);
            const economiza = p.preco - precoPromocional;
            const busy = busyId === p.id;
            const editando = editandoDescontoId === p.id;

            return (
              <article
                key={p.id}
                className={`relative overflow-hidden rounded-xl border bg-card p-4 transition ${
                  emPromocao
                    ? "border-amber-500/40 shadow-sm shadow-amber-500/5 ring-1 ring-amber-500/20"
                    : "border-border"
                }`}
              >
                {emPromocao && (
                  <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-0.5 text-xs font-extrabold text-amber-500 ring-1 ring-amber-500/30">
                    <Flame className="size-3" />
                    {p.desconto}OFF
                  </span>
                )}

                <div className="flex gap-3">
                  {p.imagem ? (
                    <img
                      src={images[p.imagem] || p.imagem}
                      alt={p.nome}
                      className="size-16 rounded-lg object-cover bg-muted shrink-0"
                    />
                  ) : (
                    <div className="flex size-16 items-center justify-center rounded-lg bg-muted text-muted-foreground shrink-0">
                      <ShoppingBag className="size-6" />
                    </div>
                  )}

                  <div className="min-w-0 flex-1 pr-14">
                    <p className="truncate text-xs font-semibold text-muted-foreground uppercase">
                      {p.marca} · {p.categoria}
                    </p>
                    <h3 className="truncate font-semibold text-sm mt-0.5">{p.nome}</h3>

                    <div className="mt-2">
                      {emPromocao ? (
                        <div>
                          <span className="text-xs text-muted-foreground line-through mr-2">
                            {brl(p.preco)}
                          </span>
                          <span className="font-display font-bold text-base text-primary">
                            {brl(precoPromocional)}
                          </span>
                          <p className="text-[11px] text-emerald-500 font-medium">
                            Economia de {brl(economiza)}
                          </p>
                        </div>
                      ) : (
                        <span className="font-display font-bold text-base">{brl(p.preco)}</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Edição Inline de Desconto */}
                {editando && (
                  <div className="mt-3 rounded-lg border border-primary/30 bg-accent/40 p-3 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold">Alterar desconto (em R$):</span>
                      <span className="font-bold text-primary">{novoDescontoInline}OFF</span>
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="number"
                        min="1"
                        max={Math.max(1, Math.floor(p.preco))}
                        value={novoDescontoInline}
                        onChange={(e) => setNovoDescontoInline(Number(e.target.value) || 0)}
                        className="h-9 w-24 rounded-md border border-input bg-background px-2 text-center text-sm font-bold"
                      />
                      <Button
                        size="sm"
                        disabled={busy}
                        onClick={() => salvarDescontoInline(p)}
                        className="flex-1 h-9"
                      >
                        Salvar desconto
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setEditandoDescontoId(null)}
                        className="h-9"
                      >
                        <X className="size-4" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* Botões de Ação na Promoção */}
                <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
                  {emPromocao ? (
                    <>
                      <Button
                        size="sm"
                        variant="destructive"
                        disabled={busy}
                        onClick={() => togglePromocaoProduto(p, false)}
                        className="h-8 gap-1 px-2.5 text-xs font-semibold"
                        title="Desativar promoção deste produto"
                      >
                        <Power className="size-3" />
                        Desativar promoção
                      </Button>

                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditandoDescontoId(p.id);
                          setNovoDescontoInline(p.desconto);
                        }}
                        className="h-8 gap-1 px-2.5 text-xs"
                      >
                        <Pencil className="size-3" />
                        Editar R$
                      </Button>
                    </>
                  ) : (
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busy}
                      onClick={() => {
                        setProdutoSelecionadoId(p.id);
                        setDescontoReais(12);
                        setModalNovoAberto(true);
                      }}
                      className="h-8 w-full gap-1.5 text-xs font-semibold text-primary border-primary/40 hover:bg-primary/10"
                    >
                      <Plus className="size-3.5" />
                      Ativar promoção neste produto
                    </Button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Modal / Dialog de Criar Nova Promoção */}
      {modalNovoAberto && (
        <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-background/80 p-4 backdrop-blur-sm">
          <section
            role="dialog"
            aria-modal="true"
            className="w-full max-w-lg rounded-2xl border border-border bg-card p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div className="flex items-center gap-2">
                <Flame className="size-5 text-amber-500" />
                <h3 className="font-display text-xl font-bold">Criar Nova Promoção</h3>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setModalNovoAberto(false)}
                aria-label="Fechar"
              >
                <X className="size-5" />
              </Button>
            </div>

            <div className="mt-5 space-y-5">
              {/* Passo 1: Escolher Produto */}
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  1. Selecione o produto
                </label>

                <div className="mt-1.5 relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={buscaModal}
                    onChange={(e) => setBuscaModal(e.target.value)}
                    placeholder="Filtrar produtos por nome..."
                    className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-xs outline-none focus:border-ring mb-2"
                  />
                </div>

                <select
                  value={produtoSelecionadoId}
                  onChange={(e) => setProdutoSelecionadoId(e.target.value)}
                  className="h-11 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:border-ring"
                >
                  <option value="" disabled>
                    Escolha um produto...
                  </option>
                  {products
                    .filter((p) => matchesSearch([p.nome, p.marca, p.categoria], buscaModal))
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.nome} — {brl(p.preco)} {p.promocao ? `(Já com ${p.desconto}OFF)` : ""}
                      </option>
                    ))}
                </select>
              </div>

              {/* Passo 2: Definir Desconto */}
              <div>
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    2. Desconto em Reais (economia)
                  </label>
                  <span className="font-display font-bold text-lg text-primary">
                    {descontoReais}OFF
                  </span>
                </div>

                {/* Botões de Atalho Rápido */}
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {[5, 10, 12, 15, 20, 30, 50, 100].map((valor) => (
                    <button
                      key={valor}
                      type="button"
                      onClick={() => setDescontoReais(valor)}
                      className={`rounded-full border px-3 py-1 text-xs font-bold transition ${
                        descontoReais === valor
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-border bg-background hover:bg-secondary"
                      }`}
                    >
                      R$ {valor}
                    </button>
                  ))}
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <input
                    type="range"
                    min="1"
                    max={
                      produtoSelecionado
                        ? Math.max(10, Math.floor(produtoSelecionado.preco - 1))
                        : 200
                    }
                    value={descontoReais}
                    onChange={(e) => setDescontoReais(Number(e.target.value))}
                    className="flex-1 accent-primary"
                  />
                  <input
                    type="number"
                    min="1"
                    max={
                      produtoSelecionado ? Math.max(1, Math.floor(produtoSelecionado.preco)) : 9999
                    }
                    value={descontoReais}
                    onChange={(e) => setDescontoReais(Math.max(1, Number(e.target.value) || 1))}
                    className="h-10 w-24 rounded-md border border-input bg-background px-2 text-center text-sm font-bold"
                  />
                </div>
              </div>

              {/* Simulação em Tempo Real */}
              {produtoSelecionado && (
                <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4">
                  <p className="text-xs font-semibold uppercase text-amber-500">
                    Resultado da promoção:
                  </p>
                  <div className="mt-2 flex items-baseline gap-3">
                    <span className="text-sm text-muted-foreground line-through">
                      De {brl(produtoSelecionado.preco)}
                    </span>
                    <span className="font-display text-2xl font-bold text-primary">
                      Por {brl(precoFinal(produtoSelecionado.preco, descontoReais))}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-emerald-500 font-bold">
                    O cliente economiza{" "}
                    {brl(
                      produtoSelecionado.preco -
                        precoFinal(produtoSelecionado.preco, descontoReais),
                    )}{" "}
                    (selo {descontoReais}OFF)
                  </p>
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-border pt-4">
              <Button variant="outline" onClick={() => setModalNovoAberto(false)}>
                Cancelar
              </Button>
              <Button
                disabled={!produtoSelecionadoId || busyId === "nova-promo"}
                onClick={salvarNovaPromocao}
                className="bg-gold font-bold text-primary-foreground shadow-gold"
              >
                {busyId === "nova-promo" ? "Ativando…" : "Ativar promoção agora"}
              </Button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
