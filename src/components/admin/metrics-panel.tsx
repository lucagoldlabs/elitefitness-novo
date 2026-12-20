import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  DollarSign,
  Package,
  ShoppingCart,
  TrendingUp,
  Users,
  Clock3,
  CheckCircle2,
  Truck,
  XCircle,
} from "lucide-react";
import { ordersQuery } from "@/lib/orders-query";
import { abandonedCartsQuery, customersQuery } from "@/lib/customers-query";
import type { Order } from "@/lib/orders.functions";

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
function pct(part: number, total: number) {
  if (!total) return "0%";
  return `${((part / total) * 100).toFixed(1)}%`;
}
function shortMonth(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("pt-BR", { month: "2-digit", year: "numeric" });
}
function isPaidLike(status: Order["status"]) {
  return status === "pago" || status === "enviado";
}

export function MetricsPanel({ isAdmin, scopeLabel }: { isAdmin: boolean; scopeLabel: string }) {
  const { data: orders = [], isLoading: loadingOrders } = useQuery(ordersQuery);
  const { data: carts = [] } = useQuery(abandonedCartsQuery);
  const { data: customers = [] } = useQuery(customersQuery);

  const m = useMemo(() => {
    const total = orders.length;
    const pendentes = orders.filter((o) => o.status === "pendente");
    const pagos = orders.filter((o) => o.status === "pago");
    const enviados = orders.filter((o) => o.status === "enviado");
    const cancelados = orders.filter((o) => o.status === "cancelado");
    const concluidos = orders.filter((o) => isPaidLike(o.status));
    const receita = concluidos.reduce((s, o) => s + o.total, 0);
    const pendenteValor = pendentes.reduce((s, o) => s + o.total, 0);
    const ticket = concluidos.length ? receita / concluidos.length : 0;

    const byProduct = new Map<string, { nome: string; qtd: number; receita: number }>();
    for (const o of concluidos) {
      for (const it of o.itens || []) {
        const key = it.id || it.nome;
        const cur = byProduct.get(key) || { nome: it.nome, qtd: 0, receita: 0 };
        cur.qtd += it.quantidade || 0;
        cur.receita += (it.preco || 0) * (it.quantidade || 0);
        byProduct.set(key, cur);
      }
    }
    const topProducts = Array.from(byProduct.values())
      .sort((a, b) => b.receita - a.receita || b.qtd - a.qtd)
      .slice(0, 8);

    const byMonth = new Map<string, { label: string; receita: number; pedidos: number }>();
    for (const o of concluidos) {
      const d = new Date(o.created_at);
      if (Number.isNaN(d.getTime())) continue;
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const cur = byMonth.get(key) || { label: shortMonth(o.created_at), receita: 0, pedidos: 0 };
      cur.receita += o.total;
      cur.pedidos += 1;
      byMonth.set(key, cur);
    }
    const months = Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-12)
      .map(([, v]) => v);
    const maxMonth = Math.max(1, ...months.map((d) => d.receita));

    const cartsAbertos = carts.filter((c: any) => c.status === "aberto");
    const cartsConvertidos = carts.filter((c: any) => c.status === "convertido");
    const taxaConversao = carts.length ? (cartsConvertidos.length / carts.length) * 100 : 0;

    return {
      total,
      receita,
      pendenteValor,
      ticket,
      concluidos: concluidos.length,
      pendentes: pendentes.length,
      pagos: pagos.length,
      enviados: enviados.length,
      cancelados: cancelados.length,
      topProducts,
      months,
      maxMonth,
      cartsAbertos: cartsAbertos.length,
      cartsAbertosValor: cartsAbertos.reduce((s: number, c: any) => s + (c.total || 0), 0),
      cartsConvertidos: cartsConvertidos.length,
      taxaConversao,
      clientes: customers.length,
    };
  }, [orders, carts, customers]);

  if (loadingOrders)
    return <p className="py-10 text-sm text-muted-foreground">Carregando métricas...</p>;

  return (
    <div className="space-y-6">
      <div>
        <p className="mb-1 text-xs uppercase text-primary">{scopeLabel}</p>
        <p className="text-sm text-muted-foreground">
          Visão consolidada de vendas, produtos e desempenho
          {isAdmin ? " de toda a loja" : " das suas vendas"}.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          icon={DollarSign}
          label="Receita realizada"
          value={brl(m.receita)}
          sub={`${m.concluidos} pedido(s) pago(s)/enviado(s)`}
          accent="emerald"
        />
        <Kpi
          icon={Clock3}
          label="A receber (pendente)"
          value={brl(m.pendenteValor)}
          sub={`${m.pendentes} pedido(s) pendente(s)`}
          accent="amber"
        />
        <Kpi
          icon={TrendingUp}
          label="Ticket médio"
          value={brl(m.ticket)}
          sub="Sobre pedidos concluídos"
        />
        <Kpi
          icon={BarChart3}
          label="Total de pedidos"
          value={String(m.total)}
          sub={`${pct(m.concluidos, m.total)} concluídos`}
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          icon={CheckCircle2}
          label="Pagos"
          value={String(m.pagos)}
          sub="Aguardando envio"
          accent="emerald"
        />
        <Kpi
          icon={Truck}
          label="Enviados"
          value={String(m.enviados)}
          sub="Em rota/entregues"
          accent="sky"
        />
        <Kpi
          icon={XCircle}
          label="Cancelados"
          value={String(m.cancelados)}
          sub={`${pct(m.cancelados, m.total)} do total`}
        />
        <Kpi
          icon={Users}
          label="Clientes"
          value={String(m.clientes)}
          sub={isAdmin ? "Base cadastrada" : "Clientes das suas vendas"}
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-border bg-card p-4">
          <div className="mb-4 flex items-center gap-2">
            <BarChart3 className="size-4 text-primary" />
            <h2 className="font-display text-xl font-bold">Receita mensal</h2>
          </div>
          {!m.months.length ? (
            <p className="py-6 text-sm text-muted-foreground">Sem vendas concluídas no período.</p>
          ) : (
            <div className="space-y-2">
              {m.months.map((d) => (
                <div
                  key={d.label}
                  className="grid grid-cols-[70px_1fr_auto] items-center gap-3 text-xs"
                >
                  <span className="text-muted-foreground">{d.label}</span>
                  <div className="h-6 overflow-hidden rounded bg-secondary">
                    <div
                      className="h-full rounded bg-primary/70"
                      style={{ width: `${(d.receita / m.maxMonth) * 100}%` }}
                    />
                  </div>
                  <span className="font-medium tabular-nums">{brl(d.receita)}</span>
                </div>
              ))}
            </div>
          )}
        </section>
        <section className="rounded-xl border border-border bg-card p-4">
          <div className="mb-4 flex items-center gap-2">
            <Package className="size-4 text-primary" />
            <h2 className="font-display text-xl font-bold">Produtos mais vendidos</h2>
          </div>
          {!m.topProducts.length ? (
            <p className="py-6 text-sm text-muted-foreground">Nenhum produto vendido ainda.</p>
          ) : (
            <div className="space-y-3">
              {m.topProducts.map((p, i) => (
                <div key={p.nome + i} className="flex items-center gap-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-[11px] font-bold">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{p.nome}</p>
                    <p className="text-xs text-muted-foreground">{p.qtd} un. vendida(s)</p>
                  </div>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {brl(p.receita)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
      <section className="rounded-xl border border-border bg-card p-4">
        <div className="mb-4 flex items-center gap-2">
          <ShoppingCart className="size-4 text-primary" />
          <h2 className="font-display text-xl font-bold">Carrinhos e conversão</h2>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-amber-400">Abertos</p>
            <p className="mt-1 font-display text-xl font-bold">{m.cartsAbertos}</p>
            <p className="text-xs text-muted-foreground">{brl(m.cartsAbertosValor)} em potencial</p>
          </div>
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-400">
              Convertidos
            </p>
            <p className="mt-1 font-display text-xl font-bold">{m.cartsConvertidos}</p>
            <p className="text-xs text-muted-foreground">Carrinhos que viraram venda</p>
          </div>
          <div className="rounded-lg border border-border bg-secondary/30 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Taxa de conversão
            </p>
            <p className="mt-1 font-display text-xl font-bold">{m.taxaConversao.toFixed(1)}%</p>
            <p className="text-xs text-muted-foreground">Convertidos / total de carrinhos</p>
          </div>
        </div>
      </section>
    </div>
  );
}

function Kpi({
  icon: Icon,
  label,
  value,
  sub,
  accent,
}: {
  icon: any;
  label: string;
  value: string;
  sub: string;
  accent?: "emerald" | "amber" | "sky";
}) {
  const cls =
    accent === "emerald"
      ? "border-emerald-500/30 bg-emerald-500/5"
      : accent === "amber"
        ? "border-amber-500/30 bg-amber-500/5"
        : accent === "sky"
          ? "border-sky-500/30 bg-sky-500/5"
          : "border-border bg-card";
  return (
    <div className={`rounded-xl border p-4 ${cls}`}>
      <div className="mb-2 flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4" />
        <p className="text-xs font-semibold uppercase tracking-wide">{label}</p>
      </div>
      <p className="font-display text-2xl font-bold leading-tight">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{sub}</p>
    </div>
  );
}
