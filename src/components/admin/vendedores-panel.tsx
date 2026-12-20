import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, ExternalLink, Pencil, Plus, Save, Trash2, X, Link2, Flame, KeyRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, ImageField } from "@/components/admin/fields";
import { vendedoresQuery, vendedorSolicitacoesQuery } from "@/lib/vendedores-query";
import { PromocoesPanel } from "@/components/admin/promocoes-panel";
import type { StoreProduct, StoreSettings } from "@/lib/store-schema";
import {
  approveVendedorSolicitacao,
  createVendedor,
  deleteVendedor,
  linkUserToVendedor,
  rejectVendedorSolicitacao,
  updateVendedor,
  updateVendedorPromocoes,
  type Vendedor,
} from "@/lib/vendedores.functions";

const empty = () => ({
  id: "",
  nome: "",
  slug: "",
  whatsapp: "",
  chavePix: "",
  nomeRecebedorPix: "",
  bannerUrl: "",
  logoUrl: "",
  slogan: "",
  email: "",
  password: "",
  ativo: true,
  mostrarPromocoes: true,
  comissaoPercentual: 0,
});

type Props = {
  origin: string;
  catalogProducts?: StoreProduct[];
  catalogSettings?: StoreSettings;
  catalogImages?: Record<string, string>;
  catalogRevision?: number;
};

export function VendedoresPanel({
  origin,
  catalogProducts = [],
  catalogSettings,
  catalogImages = {},
  catalogRevision = 0,
}: Props) {
  const qc = useQueryClient();
  const { data: vendedores = [], isLoading, error } = useQuery(vendedoresQuery);
  const { data: solicitacoes = [], isLoading: loadingSol } = useQuery(vendedorSolicitacoesQuery);
  const criar = useServerFn(createVendedor);
  const atualizar = useServerFn(updateVendedor);
  const remover = useServerFn(deleteVendedor);
  const vincular = useServerFn(linkUserToVendedor);
  const aprovar = useServerFn(approveVendedorSolicitacao);
  const rejeitar = useServerFn(rejectVendedorSolicitacao);
  const atualizarPromoVendedor = useServerFn(updateVendedorPromocoes);
  const [editing, setEditing] = useState<any | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [copied, setCopied] = useState<string | null>(null);
  const [linkingId, setLinkingId] = useState<string | null>(null);
  const [promocoesAberto, setPromocoesAberto] = useState(false);
  const [vendedorPromocoes, setVendedorPromocoes] = useState<Vendedor | null>(null);

  const run = async (fn: () => Promise<any>, ok: string) => {
    setBusy(true);
    setMsg("");
    try {
      await fn();
      await qc.invalidateQueries({ queryKey: ["vendedores"] });
      await qc.invalidateQueries({ queryKey: ["vendedor-solicitacoes"] });
      setMsg(ok);
      return true;
    } catch (e: any) {
      setMsg(e?.message || "Erro.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!editing) return;
    const draft: any = { ...editing };
    const password = String(draft.password || "");
    delete draft.password;
    const payload = {
      ...draft,
      whatsapp: String(draft.whatsapp || "").replace(/\D/g, ""),
      slug: String(draft.slug || "")
        .trim()
        .toLowerCase(),
      email: String(draft.email || "")
        .trim()
        .toLowerCase(),
    };
    if (!payload.id) {
      if (!payload.email) {
        setMsg("Informe o e-mail de acesso do vendedor.");
        return;
      }
      if (password.length < 8) {
        setMsg("Defina uma senha com pelo menos 8 caracteres para o vendedor.");
        return;
      }
      const { id, ...rest } = payload;
      if (
        await run(
          () => criar({ data: { ...rest, password } }),
          "Vendedor criado com acesso de login.",
        )
      )
        setEditing(null);
    } else {
      if (password && password.length < 8) {
        setMsg("A nova senha deve ter pelo menos 8 caracteres.");
        return;
      }
      if (
        await run(
          () => atualizar({ data: password ? { ...payload, password } : payload }),
          password ? "Vendedor atualizado e senha redefinida." : "Vendedor atualizado.",
        )
      )
        setEditing(null);
    }
  };

  const copy = async (slug: string) => {
    const url = `${origin}/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(slug);
      setTimeout(() => setCopied(null), 2000);
    } catch {}
  };

  const resetSenha = async (v: Vendedor) => {
    const nova = window.prompt(
      `Defina a nova senha de acesso de ${v.nome} (mínimo 8 caracteres):`,
    );
    if (nova == null) return;
    if (nova.trim().length < 8) {
      setMsg("A nova senha deve ter pelo menos 8 caracteres.");
      return;
    }
    await run(
      () => atualizar({ data: { ...v, password: nova.trim() } as any }),
      "Senha redefinida. O vendedor já pode entrar com a nova senha.",
    );
  };

  const doLink = async (vendedorId: string) => {
    if (
      await run(
        () => vincular({ data: { vendedorId } }),
        "Sua conta foi vinculada a este vendedor.",
      )
    )
      setLinkingId(null);
  };

  const pendentes = (solicitacoes || []).filter((s: any) => s.status === "pendente");
  const historico = (solicitacoes || []).filter((s: any) => s.status !== "pendente");

  const promocoesAtivasCount = catalogProducts.filter((p) => p.promocao && p.desconto > 0).length;

  return (
    <div className="space-y-6">
      {/* Banner de Gestão de Promoções na Aba de Vendedores */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-500/40 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent p-4">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-lg bg-amber-500/20 text-amber-500 shrink-0">
            <Flame className="size-5" />
          </div>
          <div>
            <h3 className="font-semibold text-base">Promoções da Loja e Vendedores</h3>
            <p className="text-xs text-muted-foreground">
              {promocoesAtivasCount} promoções ativas na loja · Ative, desative e crie novas
              promoções para os vendedores e para a loja inteira.
            </p>
          </div>
        </div>
        <Button
          onClick={() => setPromocoesAberto(true)}
          className="gap-2 bg-gold font-bold text-primary-foreground shadow-gold"
        >
          <Flame className="size-4" />
          Gerenciar Promoções
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">
            Cadastre o vendedor com e-mail e senha: o acesso de login é criado e vinculado
            automaticamente. O vendedor também pode criar a conta em{" "}
            <span className="font-mono text-primary">{origin}/vendedor</span>. Aqui a administradora
            aprova, vincula e gerencia cadastros.
          </p>
        </div>
        <Button onClick={() => setEditing(empty())}>
          <Plus />
          Novo vendedor
        </Button>
      </div>
      {msg && (
        <p role="status" className="border-l-2 border-primary bg-accent p-3 text-sm">
          {msg}
        </p>
      )}
      {error && (
        <p className="text-sm text-destructive">{String((error as any)?.message || error)}</p>
      )}

      <section className="space-y-3">
        <h2 className="font-display text-2xl font-bold">
          Solicitações de acesso{" "}
          {loadingSol ? "" : `(${pendentes.length} pendente${pendentes.length === 1 ? "" : "s"})`}
        </h2>
        {!loadingSol && !pendentes.length && (
          <p className="text-sm text-muted-foreground">Nenhuma solicitação pendente.</p>
        )}
        {pendentes.map((s: any) => (
          <article key={s.id} className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="font-semibold">{s.nome}</h3>
                <p className="mt-1 text-xs text-muted-foreground">
                  Slug: <span className="font-mono text-primary">/{s.slug}</span> · WhatsApp:{" "}
                  {s.whatsapp}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Pix: {s.chavePix || "—"} {s.nomeRecebedorPix ? `(${s.nomeRecebedorPix})` : ""}
                </p>
                {s.slogan && (
                  <p className="mt-1 text-xs text-muted-foreground">Slogan: {s.slogan}</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  disabled={busy}
                  onClick={() =>
                    run(
                      () => aprovar({ data: { id: s.id } }),
                      "Solicitação aprovada e vendedor vinculado.",
                    )
                  }
                >
                  Aprovar
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() =>
                    run(() => rejeitar({ data: { id: s.id } }), "Solicitação rejeitada.")
                  }
                >
                  Rejeitar
                </Button>
              </div>
            </div>
          </article>
        ))}
        {!!historico.length && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Histórico recente
            </p>
            {historico.slice(0, 5).map((s: any) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm"
              >
                <span>
                  {s.nome}{" "}
                  <span className="font-mono text-xs text-muted-foreground">/{s.slug}</span>
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${s.status === "aprovado" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400" : "border-destructive/40 bg-destructive/10 text-destructive"}`}
                >
                  {s.status === "aprovado" ? "Aprovado" : "Rejeitado"}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-display text-2xl font-bold">Vendedores cadastrados</h2>
        {isLoading && <p className="text-sm text-muted-foreground">Carregando vendedores...</p>}
        {!isLoading && !vendedores.length && (
          <p className="py-4 text-muted-foreground">Nenhum vendedor cadastrado.</p>
        )}
        <div className="space-y-3">
          {vendedores.map((v: Vendedor) => (
            <article key={v.id} className="rounded-xl border border-border bg-card p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold">{v.nome}</h2>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${v.ativo ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400" : "border-destructive/40 bg-destructive/10 text-destructive"}`}
                    >
                      {v.ativo ? "Ativo" : "Inativo"}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-bold ${v.mostrarPromocoes !== false ? "border-amber-500/40 bg-amber-500/10 text-amber-400" : "border-muted-foreground/30 bg-muted/40 text-muted-foreground"}`}
                    >
                      {v.mostrarPromocoes !== false ? "Promoções ativas" : "Promoções desativadas"}
                    </span>
                    {v.user_id ? (
                      <span className="rounded-full border border-border bg-secondary px-2 py-0.5 text-[11px]">
                        Conta vinculada
                      </span>
                    ) : (
                      <span className="rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] text-amber-400">
                        Sem vínculo
                      </span>
                    )}
                  </div>
                  <p className="mt-1 break-all text-xs text-muted-foreground">
                    Loja:{" "}
                    <span className="font-mono text-primary">
                      {origin}/{v.slug}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    WhatsApp: {v.whatsapp} · Pix: {v.chavePix || "—"}{" "}
                    {v.nomeRecebedorPix ? `(${v.nomeRecebedorPix})` : ""}
                  </p>
                  <p className="mt-1 break-all text-xs text-muted-foreground">
                    Login: {v.email || <span className="text-amber-400">não configurado</span>}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-amber-500/40 text-amber-500 hover:bg-amber-500/10"
                    onClick={() => setVendedorPromocoes(v)}
                  >
                    <Flame className="size-3.5" />
                    Promoções
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => copy(v.slug)}>
                    {copied === v.slug ? <Check /> : <Copy />}
                    {copied === v.slug ? "Copiado" : "Copiar link"}
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <a href={`/${v.slug}`} target="_blank" rel="noreferrer">
                      <ExternalLink />
                      Abrir loja
                    </a>
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setEditing({ ...v })}>
                    <Pencil />
                    Editar
                  </Button>
                  <Button size="sm" variant="outline" disabled={busy} onClick={() => resetSenha(v)}>
                    <KeyRound />
                    Redefinir senha
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      if (window.confirm(`Excluir vendedor ${v.nome}?`))
                        run(() => remover({ data: { id: v.id } }), "Vendedor excluído.");
                    }}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setLinkingId(linkingId === v.id ? null : v.id)}
                >
                  <Link2 />
                  Vincular minha conta atual
                </Button>
                {linkingId === v.id && (
                  <Button size="sm" disabled={busy} onClick={() => doLink(v.id)}>
                    Confirmar vínculo
                  </Button>
                )}
                <span className="text-xs text-muted-foreground">
                  Vincule a conta do vendedor (logada) para liberar acesso ao painel de gestão.
                </span>
              </div>
            </article>
          ))}
        </div>
      </section>

      {editing && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-background/90 px-4 py-8">
          <section
            role="dialog"
            aria-modal="true"
            className="mx-auto max-w-2xl rounded-lg border border-border bg-card p-6"
          >
            <div className="mb-6 flex items-center justify-between">
              <h2 className="font-display text-3xl font-bold">
                {editing.id ? "Editar vendedor" : "Novo vendedor"}
              </h2>
              <Button variant="ghost" size="icon" onClick={() => setEditing(null)}>
                <X />
              </Button>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field
                label="Nome do vendedor"
                value={editing.nome}
                onChange={(v) => setEditing({ ...editing, nome: v })}
                required
              />
              <Field
                label="Slug do link (ex: joao-silva)"
                value={editing.slug}
                onChange={(v) =>
                  setEditing({ ...editing, slug: v.toLowerCase().replace(/[^a-z0-9-]/g, "-") })
                }
                required
              />
              <Field
                label="E-mail de acesso do vendedor"
                value={editing.email || ""}
                onChange={(v) => setEditing({ ...editing, email: v.trim().toLowerCase() })}
                type="email"
                required={!editing.id}
              />
              <label className="grid gap-1.5 text-sm">
                <span className="text-muted-foreground">
                  {editing.id ? "Nova senha (opcional)" : "Senha de acesso"}
                </span>
                <input
                  type="password"
                  minLength={8}
                  value={editing.password || ""}
                  onChange={(e) => setEditing({ ...editing, password: e.target.value })}
                  placeholder={editing.id ? "Deixe em branco para manter" : "Mínimo 8 caracteres"}
                  required={!editing.id}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm outline-none ring-primary/30 focus:border-primary focus:ring-2"
                />
              </label>
              <Field
                label="WhatsApp (DDI+DDD+número)"
                value={editing.whatsapp}
                onChange={(v) =>
                  setEditing({ ...editing, whatsapp: v.replace(/\D/g, "").slice(0, 15) })
                }
                required
              />
              <Field
                label="Comissão (%)"
                value={editing.comissaoPercentual ?? 0}
                type="number"
                onChange={(v) =>
                  setEditing({ ...editing, comissaoPercentual: v === "" ? 0 : Number(v) })
                }
              />
              <Field
                label="Chave Pix"
                value={editing.chavePix || ""}
                onChange={(v) => setEditing({ ...editing, chavePix: v })}
              />
              <Field
                label="Nome do recebedor Pix"
                value={editing.nomeRecebedorPix || ""}
                onChange={(v) => setEditing({ ...editing, nomeRecebedorPix: v })}
              />
              <Field
                label="Slogan / subtítulo"
                value={editing.slogan || ""}
                onChange={(v) => setEditing({ ...editing, slogan: v })}
              />
              <label className="flex items-center gap-3 py-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  className="size-4 accent-primary"
                  checked={!!editing.ativo}
                  onChange={(e) => setEditing({ ...editing, ativo: e.target.checked })}
                />{" "}
                Vendedor ativo (link acessível)
              </label>
              <label className="flex items-center gap-3 py-2 text-sm sm:col-span-2">
                <input
                  type="checkbox"
                  className="size-4 accent-amber-500"
                  checked={editing.mostrarPromocoes !== false}
                  onChange={(e) => setEditing({ ...editing, mostrarPromocoes: e.target.checked })}
                />{" "}
                Ativar vitrine de promoções na página deste vendedor
              </label>
              <ImageField
                label="Banner do vendedor (vazio = padrão)"
                value={editing.bannerUrl || ""}
                onChange={(v) => setEditing({ ...editing, bannerUrl: v })}
                preview={editing.bannerUrl || ""}
              />
              <ImageField
                label="Logo do vendedor (vazio = padrão)"
                value={editing.logoUrl || ""}
                onChange={(v) => setEditing({ ...editing, logoUrl: v })}
                preview={editing.logoUrl || ""}
              />
            </div>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <Button variant="outline" onClick={() => setEditing(null)}>
                Cancelar
              </Button>
              <Button disabled={busy} onClick={save}>
                <Save />
                Salvar vendedor
              </Button>
            </div>
          </section>
        </div>
      )}

      {/* Modal / Dialog de Promoções da Loja Aberto pelo Banner */}
      {promocoesAberto && catalogSettings && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-background/95 p-4 sm:p-6 backdrop-blur-sm">
          <div className="mx-auto max-w-5xl rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-border pb-4">
              <div>
                <h2 className="font-display text-2xl font-bold flex items-center gap-2">
                  <Flame className="size-6 text-amber-500" />
                  Gerenciador de Promoções da Loja
                </h2>
                <p className="text-sm text-muted-foreground">
                  Ative, desative e crie novas promoções visíveis para todos os clientes e vendedores.
                </p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setPromocoesAberto(false)}>
                <X className="size-5" />
              </Button>
            </div>
            {catalogSettings && (
              <PromocoesPanel
                products={catalogProducts}
                settings={catalogSettings}
                images={catalogImages}
                revision={catalogRevision}
              />
            )}
          </div>
        </div>
      )}

      {/* Modal / Dialog de Promoções do Vendedor Aberto pelo Botão do Card */}
      {vendedorPromocoes && catalogSettings && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-background/95 p-4 sm:p-6 backdrop-blur-sm">
          <div className="mx-auto max-w-5xl rounded-2xl border border-border bg-card p-4 sm:p-6 shadow-2xl">
            <div className="mb-4 flex items-center justify-between border-b border-border pb-4">
              <div>
                <h2 className="font-display text-2xl font-bold flex items-center gap-2">
                  <Flame className="size-6 text-amber-500" />
                  Promoções de {vendedorPromocoes.nome}
                </h2>
                <p className="text-sm text-muted-foreground">
                  Configure se a vitrine de promoções aparece na página /{vendedorPromocoes.slug} e gerencie os descontos dos produtos.
                </p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => setVendedorPromocoes(null)}>
                <X className="size-5" />
              </Button>
            </div>

            {/* Controle de ativação rápida na página deste vendedor */}
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
              <div>
                <h3 className="font-semibold text-sm">Vitrine de promoções em /{vendedorPromocoes.slug}</h3>
                <p className="text-xs text-muted-foreground">
                  {vendedorPromocoes.mostrarPromocoes !== false
                    ? "Ativa: os produtos em promoção aparecem na vitrine de ofertas da página deste vendedor."
                    : "Desativada: a seção de promoções não será exibida na página deste vendedor."}
                </p>
              </div>
              <Button
                size="sm"
                disabled={busy}
                variant={vendedorPromocoes.mostrarPromocoes !== false ? "destructive" : "default"}
                className={
                  vendedorPromocoes.mostrarPromocoes === false
                    ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                    : ""
                }
                onClick={async () => {
                  const novoValor = vendedorPromocoes.mostrarPromocoes === false;
                  await run(
                    () =>
                      atualizarPromoVendedor({
                        data: { id: vendedorPromocoes.id, mostrarPromocoes: novoValor },
                      }),
                    novoValor
                      ? "Promoções ativadas na página do vendedor!"
                      : "Promoções desativadas na página do vendedor!",
                  );
                  setVendedorPromocoes({ ...vendedorPromocoes, mostrarPromocoes: novoValor });
                }}
              >
                {vendedorPromocoes.mostrarPromocoes !== false
                  ? "Desativar na página dele"
                  : "Ativar na página dele"}
              </Button>
            </div>

            {catalogSettings && (
              <PromocoesPanel
                products={catalogProducts}
                settings={catalogSettings}
                images={catalogImages}
                revision={catalogRevision}
                vendorId={vendedorPromocoes.id}
                vendorNome={vendedorPromocoes.nome}
                vendorMostrarPromocoes={vendedorPromocoes.mostrarPromocoes !== false}
                onUpdateVendorPromocoes={async (mostrar) => {
                  await run(
                    () =>
                      atualizarPromoVendedor({
                        data: { id: vendedorPromocoes.id, mostrarPromocoes: mostrar },
                      }),
                    mostrar
                      ? "Promoções ativadas na página do vendedor!"
                      : "Promoções desativadas na página do vendedor!",
                  );
                  setVendedorPromocoes({ ...vendedorPromocoes, mostrarPromocoes: mostrar });
                }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
