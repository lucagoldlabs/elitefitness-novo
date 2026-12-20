import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Copy,
  CreditCard,
  MessageCircle,
  Package,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { ordersQuery } from "@/lib/orders-query";
import {
  deleteOrder,
  updateOrderStatus,
  updateOrderTracking,
  type Order,
  type OrderStatus,
} from "@/lib/orders.functions";
import type { StoreSettings } from "@/lib/store-schema";
import { matchesSearch } from "@/lib/search";
import { normalizeWhatsapp as telefoneWhatsapp } from "@/lib/whatsapp";

type Filtro = "todos" | OrderStatus;

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

const dataHora = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
};

const statusLabel: Record<OrderStatus, string> = {
  pendente: "Pendente",
  pago: "Pago",
  cancelado: "Cancelado",
  enviado: "Enviado",
};

const statusClass: Record<OrderStatus, string> = {
  pendente: "border-amber-500/40 bg-amber-500/10 text-amber-400",
  pago: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
  cancelado: "border-destructive/40 bg-destructive/10 text-destructive",
  enviado: "border-sky-500/40 bg-sky-500/10 text-sky-400",
};

function comandaSemPagamento(order: Order) {
  return order.comanda
    .split("\n")
    .filter((linha) => !/^\s*PAGAMENTO\s*:/i.test(linha))
    .join("\n");
}

export function OrdersPanel({
  settings,
  isAdmin = true,
}: {
  settings: StoreSettings;
  isAdmin?: boolean;
}) {
  const qc = useQueryClient();
  const alterarStatus = useServerFn(updateOrderStatus);
  const atualizarTracking = useServerFn(updateOrderTracking);
  const removerPedido = useServerFn(deleteOrder);

  const { data: orders = [], isLoading, isFetching, error, refetch } = useQuery(ordersQuery);

  const [filtro, setFiltro] = useState<Filtro>("todos");
  const [busca, setBusca] = useState("");
  const [expandido, setExpandido] = useState<string | null>(null);
  const [copiadoId, setCopiadoId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [trackingInputs, setTrackingInputs] = useState<
    Record<string, { codigo: string; link: string }>
  >({});
  const [feedback, setFeedback] = useState("");

  const resumo = useMemo(() => {
    const pendentes = orders.filter((o) => o.status === "pendente");
    const pagos = orders.filter((o) => o.status === "pago");
    return {
      pendentes: pendentes.length,
      pendentesTotal: pendentes.reduce((s, o) => s + o.total, 0),
      pagos: pagos.length,
      pagosTotal: pagos.reduce((s, o) => s + o.total, 0),
      total: orders.length,
    };
  }, [orders]);

  const filtrados = useMemo(() => {
    return orders.filter((o) => {
      if (filtro !== "todos" && o.status !== filtro) return false;
      return matchesSearch([o.destinatario, o.telefone, o.email, o.id, o.comanda], busca);
    });
  }, [orders, filtro, busca]);

  const copiarComanda = async (order: Order) => {
    try {
      await navigator.clipboard.writeText(comandaSemPagamento(order));
      setCopiadoId(order.id);
      setFeedback(`Comanda de ${order.destinatario} copiada. Cole onde precisar.`);
      window.setTimeout(() => setCopiadoId((atual) => (atual === order.id ? null : atual)), 2500);
    } catch {
      setFeedback('Seu navegador bloqueou a cópia. Abra "Ver comanda" e copie manualmente.');
      setExpandido(order.id);
    }
  };

  const mensagemCobranca = (order: Order) => {
    const primeiro = order.destinatario.trim().split(/\s+/)[0] ?? "cliente";
    const linhas = [
      `Olá, ${primeiro}! Aqui é da ${settings.nome}.`,
      `Estamos com o seu pedido no valor de ${brl(order.total)} aguardando confirmação de pagamento.`,
    ];
    if (order.pagamento === "pix") {
      linhas.push(
        `Pague via Pix na chave ${settings.chavePix}${settings.nomeRecebedorPix ? ` (${settings.nomeRecebedorPix})` : ""}.`,
      );
    } else {
      linhas.push(
        settings.linkCartao
          ? `Finalize o pagamento no cartão pelo link: ${settings.linkCartao}`
          : "Envie o pagamento no cartão pelo link que combinamos.",
      );
    }
    linhas.push("Depois de pagar, envie o comprovante por aqui para liberarmos o envio. Obrigado!");
    return linhas.join("\n");
  };

  const abrirWhatsapp = (order: Order) => {
    const telefone = telefoneWhatsapp(order.telefone);
    if (!telefone) {
      setFeedback("Este pedido não tem telefone cadastrado.");
      return;
    }
    window.open(
      `https://wa.me/${telefone}?text=${encodeURIComponent(mensagemCobranca(order))}`,
      "_blank",
    );
  };

  const mudarStatus = async (order: Order, status: OrderStatus) => {
    setBusyId(order.id);
    setFeedback("");
    try {
      await alterarStatus({ data: { id: order.id, status } });
      await qc.invalidateQueries({ queryKey: ["orders"] });
      setFeedback(
        `Pedido de ${order.destinatario} marcado como ${statusLabel[status].toLowerCase()}.`,
      );
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : "Não foi possível atualizar o pedido.");
    } finally {
      setBusyId(null);
    }
  };

  const excluir = async (order: Order) => {
    if (
      !window.confirm(
        `Excluir o pedido de ${order.destinatario}? Essa ação não pode ser desfeita.`,
      )
    ) {
      return;
    }
    setBusyId(order.id);
    setFeedback("");
    try {
      await removerPedido({ data: { id: order.id } });
      await qc.invalidateQueries({ queryKey: ["orders"] });
      setTrackingInputs((prev) => {
        const { [order.id]: _, ...rest } = prev;
        return rest;
      });
      setFeedback("Pedido excluído.");
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : "Não foi possível excluir o pedido.");
    } finally {
      setBusyId(null);
    }
  };

  const salvarTracking = async (order: Order) => {
    const entrada = trackingInputs[order.id] ?? {
      codigo: order.tracking ?? "",
      link: order.trackingLink ?? "",
    };
    const codigo = entrada.codigo.trim();
    const link = entrada.link.trim();

    if (link && !codigo) {
      setFeedback("Informe o código de rastreio para salvar o link.");
      return;
    }

    setBusyId(order.id);
    setFeedback("");
    try {
      await atualizarTracking({ data: { id: order.id, tracking: codigo, trackingLink: link } });
      await qc.invalidateQueries({ queryKey: ["orders"] });
      setTrackingInputs((prev) => {
        const { [order.id]: _, ...rest } = prev;
        return rest;
      });
      setFeedback(
        codigo
          ? `Rastreio salvo para o pedido de ${order.destinatario}.`
          : `Rastreio removido do pedido de ${order.destinatario}.`,
      );
    } catch (e) {
      setFeedback(e instanceof Error ? e.message : "Não foi possível salvar o rastreio.");
    } finally {
      setBusyId(null);
    }
  };

  const filtros: { id: Filtro; label: string; total: number }[] = [
    { id: "todos", label: "Todos", total: orders.length },
    { id: "pendente", label: "Aguardando pagamento", total: resumo.pendentes },
    { id: "pago", label: "Pagos", total: resumo.pagos },
    {
      id: "enviado",
      label: "Enviados",
      total: orders.filter((o) => o.status === "enviado").length,
    },
    {
      id: "cancelado",
      label: "Cancelados",
      total: orders.filter((o) => o.status === "cancelado").length,
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-400">
            Aguardando pagamento
          </p>
          <p className="mt-1 font-display text-2xl font-bold">{resumo.pendentes}</p>
          <p className="text-xs text-muted-foreground">{brl(resumo.pendentesTotal)} a receber</p>
        </div>
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-400">Pagos</p>
          <p className="mt-1 font-display text-2xl font-bold">{resumo.pagos}</p>
          <p className="text-xs text-muted-foreground">{brl(resumo.pagosTotal)} recebidos</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Total de pedidos
          </p>
          <p className="mt-1 font-display text-2xl font-bold">{resumo.total}</p>
          <p className="text-xs text-muted-foreground">Histórico completo da loja</p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {filtros.map((f) => (
              <Button
                key={f.id}
                variant={filtro === f.id ? "secondary" : "ghost"}
                size="sm"
                onClick={() => setFiltro(f.id)}
              >
                {f.label} ({f.total})
              </Button>
            ))}
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            title="Atualizar lista de pedidos"
          >
            <RefreshCw className={isFetching ? "animate-spin" : undefined} />
            Atualizar
          </Button>
        </div>
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            (e.currentTarget.querySelector("input") as HTMLInputElement | null)?.blur();
          }}
        >
          <div className="relative min-w-60 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar por nome, telefone, e-mail ou código do pedido..."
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
        Os pedidos aparecem aqui automaticamente quando o cliente finaliza o checkout, mesmo que ele
        não envie a comanda no WhatsApp. Use <strong>Copiar comanda</strong> para colar onde
        precisar e <strong>Cobrar no WhatsApp</strong> para pedir o comprovante ao cliente.
      </p>

      {feedback && (
        <p role="status" className="border-l-2 border-primary bg-accent p-3 text-sm">
          {feedback}
        </p>
      )}

      {isLoading && <p className="py-8 text-sm text-muted-foreground">Carregando pedidos...</p>}

      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error instanceof Error ? error.message : "Não foi possível carregar os pedidos."}
        </p>
      )}

      {!isLoading && !error && filtrados.length === 0 && (
        <div className="rounded-xl border border-dashed border-border p-10 text-center">
          <ClipboardList className="mx-auto size-10 text-muted-foreground/50" />
          <p className="mt-3 font-semibold">Nenhum pedido encontrado</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {orders.length === 0
              ? "Assim que um cliente finalizar uma compra, o pedido aparecerá aqui."
              : "Ajuste o filtro ou a busca para ver outros pedidos."}
          </p>
          {busca && (
            <Button type="button" variant="outline" className="mt-4" onClick={() => setBusca("")}>
              Limpar busca
            </Button>
          )}
        </div>
      )}

      <div className="space-y-3">
        {filtrados.map((order) => {
          const aberto = expandido === order.id;
          const busy = busyId === order.id;
          const entrada = trackingInputs[order.id] ?? {
            codigo: order.tracking ?? "",
            link: order.trackingLink ?? "",
          };
          return (
            <article
              key={order.id}
              className="overflow-hidden rounded-xl border border-border bg-card"
            >
              <div className="flex flex-wrap items-start gap-4 p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate font-semibold">{order.destinatario}</h2>
                    <span className="rounded border border-border bg-secondary px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground">
                      #{order.id.slice(0, 8).toUpperCase()}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${statusClass[order.status]}`}
                    >
                      {statusLabel[order.status]}
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-2 py-0.5 text-[11px] font-semibold">
                      {order.pagamento === "pix" ? (
                        <QrCode className="size-3" />
                      ) : (
                        <CreditCard className="size-3" />
                      )}
                      {order.pagamento === "pix" ? "Pix" : "Cartão"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {dataHora(order.created_at)} ·{" "}
                    {order.itens.reduce((s, i) => s + i.quantidade, 0)}{" "}
                    {order.itens.reduce((s, i) => s + i.quantidade, 0) === 1 ? "item" : "itens"} ·{" "}
                    {order.telefone}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {order.cidade}/{order.estado} · {order.endereco}, {order.numero}
                    {order.complemento ? ` — ${order.complemento}` : ""}
                  </p>
                  {order.status !== "cancelado" && (
                    <div className="mt-3 rounded-lg border border-border bg-background/60 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-tighter text-muted-foreground">
                        Rastreio de {order.destinatario}
                      </p>
                      <div className="mt-2 grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
                        <input
                          value={entrada.codigo}
                          onChange={(e) =>
                            setTrackingInputs((prev) => ({
                              ...prev,
                              [order.id]: {
                                ...(prev[order.id] ?? {
                                  codigo: order.tracking ?? "",
                                  link: order.trackingLink ?? "",
                                }),
                                codigo: e.target.value,
                              },
                            }))
                          }
                          placeholder="Código de rastreio"
                          className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs focus:border-ring outline-none"
                          disabled={busy}
                        />
                        <input
                          value={entrada.link}
                          onChange={(e) =>
                            setTrackingInputs((prev) => ({
                              ...prev,
                              [order.id]: {
                                ...(prev[order.id] ?? {
                                  codigo: order.tracking ?? "",
                                  link: order.trackingLink ?? "",
                                }),
                                link: e.target.value,
                              },
                            }))
                          }
                          placeholder="Link (https://...)"
                          className="h-9 w-full rounded-md border border-input bg-background px-2 text-xs focus:border-ring outline-none"
                          disabled={busy}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => salvarTracking(order)}
                        >
                          {busy ? (
                            <RotateCcw className="size-3 animate-spin" />
                          ) : (
                            <Package className="size-3" />
                          )}
                          Salvar
                        </Button>
                      </div>
                      {order.tracking && (
                        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                          <span className="font-mono font-bold text-primary">{order.tracking}</span>
                          {order.trackingLink ? (
                            <a
                              href={order.trackingLink}
                              target="_blank"
                              rel="noreferrer"
                              className="text-primary underline"
                            >
                              Abrir link salvo
                            </a>
                          ) : (
                            <span>Link não informado</span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <p className="font-display text-xl font-bold text-primary">{brl(order.total)}</p>
                  <p className="text-[11px] text-muted-foreground">
                    Frete {order.frete === 0 ? "grátis" : brl(order.frete)}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-border px-4 py-3">
                <Button variant="outline" size="sm" onClick={() => copiarComanda(order)}>
                  {copiadoId === order.id ? <Check /> : <Copy />}
                  {copiadoId === order.id ? "Copiado!" : "Copiar comanda"}
                </Button>
                <Button size="sm" onClick={() => abrirWhatsapp(order)}>
                  <MessageCircle />
                  Cobrar no WhatsApp
                </Button>
                {order.status === "pendente" && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => mudarStatus(order, "pago")}
                  >
                    <CheckCircle2 />
                    Marcar como pago
                  </Button>
                )}
                {order.status === "pago" && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={busy}
                    onClick={() => mudarStatus(order, "pendente")}
                  >
                    <RotateCcw />
                    Voltar para pendente
                  </Button>
                )}
                {order.status !== "cancelado" ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => mudarStatus(order, "cancelado")}
                  >
                    <XCircle />
                    Cancelar
                  </Button>
                ) : (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={busy}
                    onClick={() => mudarStatus(order, "pendente")}
                  >
                    <RotateCcw />
                    Reabrir
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setExpandido(aberto ? null : order.id)}
                >
                  {aberto ? <ChevronUp /> : <ChevronDown />}
                  {aberto ? "Ocultar comanda" : "Ver comanda"}
                </Button>
                {isAdmin && (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="ml-auto text-destructive"
                    disabled={busy}
                    onClick={() => excluir(order)}
                  >
                    <Trash2 />
                    Excluir
                  </Button>
                )}
              </div>

              {aberto && (
                <div className="border-t border-border bg-background/60 p-4">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <h3 className="text-sm font-bold">Comanda completa</h3>
                    <Button variant="outline" size="sm" onClick={() => copiarComanda(order)}>
                      {copiadoId === order.id ? <Check /> : <Copy />}
                      {copiadoId === order.id ? "Copiado!" : "Copiar"}
                    </Button>
                  </div>
                  <pre className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg border border-border bg-card p-3 font-mono text-xs leading-relaxed">
                    {comandaSemPagamento(order)}
                  </pre>
                  {order.status === "pago" && order.paid_at && (
                    <p className="mt-2 text-xs text-emerald-400">
                      Pagamento confirmado em {dataHora(order.paid_at)}.
                    </p>
                  )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
