import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2,
  MessageCircle,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingCart,
  Trash2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { abandonedCartsQuery } from "@/lib/customers-query";
import {
  deleteAbandonedCart,
  updateAbandonedCartStatus,
  type AbandonedCart,
} from "@/lib/customers.functions";
import type { StoreSettings } from "@/lib/store-schema";
import { matchesSearch } from "@/lib/search";
import { normalizeWhatsapp as telefoneWhatsapp } from "@/lib/whatsapp";

const brl = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const dataHora = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
};

type Filtro = "abertos" | "convertidos" | "todos";

export function AbandonedCartsPanel({
  settings,
  isAdmin = true,
}: {
  settings: StoreSettings;
  isAdmin?: boolean;
}) {
  const qc = useQueryClient();
  const alterarStatus = useServerFn(updateAbandonedCartStatus);
  const remover = useServerFn(deleteAbandonedCart);

  const { data: carts = [], isLoading, isFetching, error, refetch } = useQuery(abandonedCartsQuery);
  const [filtro, setFiltro] = useState<Filtro>("abertos");
  const [busca, setBusca] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState("");

  const resumo = useMemo(() => {
    const abertos = carts.filter((cart) => cart.status === "aberto");
    const convertidos = carts.filter((cart) => cart.status === "convertido");
    return {
      abertos: abertos.length,
      abertosTotal: abertos.reduce((sum, cart) => sum + cart.total, 0),
      convertidos: convertidos.length,
      convertidosTotal: convertidos.reduce((sum, cart) => sum + cart.total, 0),
    };
  }, [carts]);

  const filtrados = useMemo(() => {
    return carts.filter((cart) => {
      if (filtro === "abertos" && cart.status !== "aberto") return false;
      if (filtro === "convertidos" && cart.status !== "convertido") return false;
      return matchesSearch([cart.nome, cart.whatsapp, cart.email, cart.id], busca);
    });
  }, [carts, filtro, busca]);

  const mensagem = (cart: AbandonedCart) => {
    const primeiro = cart.nome.trim().split(/\s+/)[0] ?? "cliente";
    const linhas = [
      `OlÃ¡, ${primeiro}! Aqui Ã© da ${settings.nome}.`,
      "Vi que vocÃª deixou alguns itens no carrinho. Posso te ajudar a finalizar?",
      "",
      ...cart.itens.map(
        (item) => `â€¢ ${item.quantidade}x ${item.nome} â€” ${brl(item.preco * item.quantidade)}`,
      ),
      "",
      `Total: ${brl(cart.total)}`,
    ];
    if (settings.chavePix) linhas.push(`Pix: ${settings.chavePix}`);
    linhas.push("", "Se quiser, jÃ¡ separo tudo para vocÃª. Ã‰ sÃ³ me responder por aqui!");
    return linhas.join("\n");
  };

  const abrirWhatsapp = (cart: AbandonedCart) => {
    const telefone = telefoneWhatsapp(cart.whatsapp);
    if (!telefone) {
      setFeedback("Este cliente nÃ£o tem WhatsApp cadastrado.");
      return;
    }
    window.open(`https://wa.me/${telefone}?text=${encodeURIComponent(mensagem(cart))}`, "_blank");
  };

  const mudarStatus = async (cart: AbandonedCart, status: "aberto" | "convertido") => {
    setBusyId(cart.id);
    setFeedback("");
    try {
      await alterarStatus({ data: { id: cart.id, status } });
      await qc.invalidateQueries({ queryKey: ["abandoned-carts"] });
      setFeedback(
        status === "convertido"
          ? `Carrinho de ${cart.nome} marcado como convertido.`
          : `Carrinho de ${cart.nome} reaberto.`,
      );
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : "NÃ£o foi possÃ­vel atualizar o carrinho.");
    } finally {
      setBusyId(null);
    }
  };

  const excluir = async (cart: AbandonedCart) => {
    if (
      !window.confirm(`Excluir o carrinho de ${cart.nome}? Essa aÃ§Ã£o nÃ£o pode ser desfeita.`)
    ) {
      return;
    }
    setBusyId(cart.id);
    setFeedback("");
    try {
      await remover({ data: { id: cart.id } });
      await qc.invalidateQueries({ queryKey: ["abandoned-carts"] });
      setFeedback("Carrinho excluÃ­do.");
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : "NÃ£o foi possÃ­vel excluir o carrinho.");
    } finally {
      setBusyId(null);
    }
  };

  const filtros: { id: Filtro; label: string; total: number }[] = [
    { id: "abertos", label: "Abertos", total: resumo.abertos },
    { id: "convertidos", label: "Convertidos", total: resumo.convertidos },
    { id: "todos", label: "Todos", total: carts.length },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-400">
            Carrinhos abertos
          </p>
          <p className="mt-1 font-display text-2xl font-bold">{resumo.abertos}</p>
          <p className="text-xs text-muted-foreground">{brl(resumo.abertosTotal)} em potencial</p>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-400">
            Convertidos
          </p>
          <p className="mt-1 font-display text-2xl font-bold">{resumo.convertidos}</p>
          <p className="text-xs text-muted-foreground">{brl(resumo.convertidosTotal)} em vendas</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Total registrado
          </p>
          <p className="mt-1 font-display text-2xl font-bold">{carts.length}</p>
          <p className="text-xs text-muted-foreground">Carrinhos com cadastro</p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {filtros.map((item) => (
              <Button
                key={item.id}
                variant={filtro === item.id ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setFiltro(item.id)}
              >
                {item.label} ({item.total})
              </Button>
            ))}
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={isFetching ? "animate-spin" : undefined} />
            Atualizar
          </Button>
        </div>
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            (event.currentTarget.querySelector("input") as HTMLInputElement | null)?.blur();
          }}
        >
          <div className="relative min-w-60 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={busca}
              onChange={(event) => setBusca(event.target.value)}
              placeholder="Buscar por nome, WhatsApp, e-mail ou código..."
              enterKeyHint="search"
              className="h-11 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm"
            />
          </div>
          <Button type="submit" className="h-11 px-4">
            Pesquisar
          </Button>
          {busca && (
            <Button
              type="button"
              variant="outline"
              className="h-11 px-4"
              onClick={() => setBusca("")}
            >
              Limpar
            </Button>
          )}
        </form>
      </div>

      <p className="text-xs text-muted-foreground">
        O carrinho Ã© registrado quando o cliente cadastrado abre o carrinho na loja. Use{" "}
        <strong>Chamar no WhatsApp</strong> para tentar fechar a venda e{" "}
        <strong>Marcar como convertido</strong> depois que a compra for concluÃ­da.
      </p>

      {feedback && (
        <p role="status" className="border-l-2 border-primary bg-accent p-3 text-sm">
          {feedback}
        </p>
      )}

      {isLoading && <p className="py-8 text-sm text-muted-foreground">Carregando carrinhos...</p>}

      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error instanceof Error ? error.message : "NÃ£o foi possÃ­vel carregar os carrinhos."}
        </p>
      )}

      {!isLoading && !error && filtrados.length === 0 && (
        <div className="rounded-xl border border-dashed border-border p-10 text-center">
          <ShoppingCart className="mx-auto size-10 text-muted-foreground/50" />
          <p className="mt-3 font-semibold">Nenhum carrinho por aqui</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {carts.length === 0
              ? "Quando um cliente cadastrado abrir o carrinho, os dados aparecerão aqui."
              : "Ajuste o filtro ou a busca para ver outros carrinhos."}
          </p>
          {busca && (
            <Button type="button" variant="outline" className="mt-4" onClick={() => setBusca("")}>
              Limpar busca
            </Button>
          )}
        </div>
      )}

      <div className="space-y-3">
        {filtrados.map((cart) => {
          const busy = busyId === cart.id;
          return (
            <article
              key={cart.id}
              className="overflow-hidden rounded-xl border border-border bg-card"
            >
              <div className="flex flex-wrap items-start gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-semibold">{cart.nome}</h2>
                    <span className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                      #{cart.id.slice(0, 8).toUpperCase()}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${
                        cart.status === "aberto"
                          ? "border-amber-500/40 bg-amber-500/10 text-amber-400"
                          : "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                      }`}
                    >
                      {cart.status === "aberto" ? "Carrinho aberto" : "Convertido"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {cart.whatsapp} Â· {cart.email}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Ãšltimo contato com o carrinho em {dataHora(cart.updated_at)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-xl font-bold text-primary">{brl(cart.total)}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {cart.itens.reduce((sum, item) => sum + item.quantidade, 0)} item(ns)
                  </p>
                </div>
              </div>

              <div className="border-t border-border bg-background/50 px-4 py-3">
                <ul className="space-y-1 text-xs text-muted-foreground">
                  {cart.itens.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-3">
                      <span className="truncate">
                        {item.quantidade}x {item.nome}
                      </span>
                      <span className="shrink-0 font-semibold text-foreground">
                        {brl(item.preco * item.quantidade)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
                <Button size="sm" onClick={() => abrirWhatsapp(cart)}>
                  <MessageCircle />
                  Chamar no WhatsApp
                </Button>
                {cart.status === "aberto" ? (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => mudarStatus(cart, "convertido")}
                  >
                    <CheckCircle2 />
                    Marcar como convertido
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => mudarStatus(cart, "aberto")}
                  >
                    <RotateCcw />
                    Reabrir
                  </Button>
                )}
                {isAdmin && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="ml-auto text-destructive"
                    disabled={busy}
                    onClick={() => excluir(cart)}
                  >
                    {busy ? <XCircle /> : <Trash2 />}
                    Excluir
                  </Button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
