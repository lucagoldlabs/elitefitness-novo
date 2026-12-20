import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  ExternalLink,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  RefreshCw,
  ShieldCheck,
  Store,
  UserPlus,
  XCircle,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { catalogQuery } from "@/lib/store-query";
import { myVendedorAccessQuery } from "@/lib/vendedores-query";
import {
  requestVendedorAccess,
  confirmVendedorEmail,
  signupVendedor,
  type SolicitacaoVendedor,
  type Vendedor,
} from "@/lib/vendedores.functions";
import { supabase } from "@/integrations/supabase/client";
import { useCustomer } from "@/hooks/use-customer";

type AuthMode = "login" | "signup";

export const Route = createFileRoute("/vendedor")({
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(catalogQuery);
  },
  head: () => ({
    meta: [
      { title: "Área do vendedor — Elite Fitness" },
      {
        name: "description",
        content: "Cadastro e acesso do vendedor ao painel de gestão da loja.",
      },
      { property: "og:title", content: "Área do vendedor — Elite Fitness" },
      {
        property: "og:description",
        content: "Cadastro e acesso do vendedor ao painel de gestão da loja.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: VendedorRoute,
});

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

function normalizeWhatsapp(value: string) {
  return value.replace(/\D/g, "").slice(0, 15);
}

function VendedorRoute() {
  const { loading, user, reload } = useCustomer({ localFallback: false });
  const qc = useQueryClient();
  const navigate = useNavigate();
  const accessQ = useQuery({
    ...myVendedorAccessQuery(user?.id),
    enabled: !!user,
  });

  const vendedor = accessQ.data?.vendedor ?? null;
  const approved = Boolean(vendedor?.ativo && vendedor?.user_id === user?.id);

  useEffect(() => {
    if (approved) navigate({ to: "/admin", replace: true });
  }, [approved, navigate]);

  const signOut = async () => {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    await reload();
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-4">
          <Link
            to="/"
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Voltar à loja
          </Link>
          <div className="flex items-center gap-2">
            <Store className="size-4 text-primary" />
            <span className="font-display text-lg font-bold tracking-wide text-gold sm:text-xl">
              ÁREA DO VENDEDOR
            </span>
          </div>
          {user ? (
            <Button variant="ghost" size="sm" onClick={signOut}>
              <LogOut className="size-4" />
              Sair
            </Button>
          ) : (
            <span className="w-[72px]" />
          )}
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-8 sm:py-10">
        {loading ? (
          <LoadingState label="Carregando sessão..." />
        ) : !user ? (
          <AuthCard onAuthenticated={reload} />
        ) : accessQ.isLoading ? (
          <LoadingState label="Sincronizando seu cadastro..." />
        ) : accessQ.isError ? (
          <ErrorState
            message={(accessQ.error as Error)?.message || "Não foi possível carregar seu acesso."}
            onRetry={() => accessQ.refetch()}
          />
        ) : approved ? (
          <ApprovedState vendedor={vendedor as Vendedor} />
        ) : (
          <RequestFlow
            userEmail={user.email ?? ""}
            access={accessQ.data ?? { vendedor: null, solicitacao: null }}
            refreshing={accessQ.isFetching}
            onRefresh={() => accessQ.refetch()}
            onSubmitted={async () => {
              await qc.invalidateQueries({ queryKey: ["my-vendedor-access"] });
              await accessQ.refetch();
            }}
          />
        )}
      </main>
    </div>
  );
}

function LoadingState({ label }: { label: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-muted-foreground">
      <Loader2 className="size-6 animate-spin text-primary" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="rounded-2xl border border-destructive/30 bg-card p-6 text-center">
      <XCircle className="mx-auto mb-3 size-10 text-destructive" />
      <h1 className="font-display text-2xl font-bold">Não foi possível sincronizar</h1>
      <p className="mt-2 text-sm text-muted-foreground">{message}</p>
      <Button className="mt-5" variant="outline" onClick={onRetry}>
        <RefreshCw className="size-4" />
        Tentar novamente
      </Button>
    </div>
  );
}

function AuthCard({ onAuthenticated }: { onAuthenticated: () => Promise<void> | void }) {
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{
    type: "info" | "error" | "success";
    text: string;
  } | null>(null);
  const criarVendedor = useServerFn(signupVendedor);
  const confirmarEmail = useServerFn(confirmVendedorEmail);

  const entrar = async (cleanEmail: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
    if (!error) return;
    if (/not confirmed/i.test(error.message || "")) {
      await confirmarEmail({ data: { email: cleanEmail, password } });
      const retry = await supabase.auth.signInWithPassword({ email: cleanEmail, password });
      if (retry.error) throw retry.error;
      return;
    }
    throw error;
  };

  const recuperarSenha = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setMessage({ type: "info", text: "Digite seu e-mail para receber o link de recuperação." });
      return;
    }
    setBusy(true);
    setMessage(null);
    try {
      const redirectTo =
        typeof window !== "undefined" ? `${window.location.origin}/reset-password` : undefined;
      const { error } = await supabase.auth.resetPasswordForEmail(
        cleanEmail,
        redirectTo ? { redirectTo } : undefined,
      );
      if (error) throw error;
      setMessage({
        type: "success",
        text: "Enviamos um link para redefinir sua senha. Verifique seu e-mail.",
      });
    } catch (err: any) {
      setMessage({
        type: "error",
        text: err?.message || "Não foi possível enviar o e-mail de recuperação.",
      });
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage(null);
    const cleanEmail = email.trim().toLowerCase();
    try {
      if (mode === "signup") {
        const { existed } = await criarVendedor({ data: { email: cleanEmail, password } });
        if (existed) {
          setMessage({
            type: "info",
            text: "Este e-mail já possui conta. Faça login para continuar.",
          });
          setMode("login");
          return;
        }
        await entrar(cleanEmail);
        setMessage({ type: "success", text: "Conta criada com sucesso. Carregando seu acesso..." });
        await onAuthenticated();
        return;
      } else {
        await entrar(cleanEmail);
        setMessage({ type: "success", text: "Login realizado. Sincronizando..." });
        await onAuthenticated();
      }
    } catch (err: any) {
      const raw = String(err?.message || "");
      let text = raw || "Não foi possível continuar. Verifique os dados e tente novamente.";
      if (/invalid login credentials|invalid credentials/i.test(raw))
        text = "E-mail ou senha inválidos. Confira os dados ou use “Esqueci minha senha”.";
      else if (/user already registered|already registered/i.test(raw))
        text = "Este e-mail já possui conta. Faça login para continuar.";
      else if (/password/i.test(raw) && /least|short|6|8/i.test(raw))
        text = "A senha deve ter pelo menos 8 caracteres.";
      setMessage({ type: "error", text });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-full bg-primary/10 ring-1 ring-primary/30">
          <Store className="size-8 text-primary" />
        </div>
        <h1 className="mt-4 font-display text-3xl font-bold">Área do vendedor</h1>
        <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">
          Crie sua conta com e-mail e senha ou entre para enviar seu cadastro. Após a aprovação da
          administradora, você acessa o painel de gestão da loja.
        </p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="mb-5 grid grid-cols-2 gap-2 rounded-lg bg-muted p-1">
          <button
            type="button"
            className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${mode === "login" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            onClick={() => {
              setMode("login");
              setMessage(null);
            }}
          >
            <span className="inline-flex items-center gap-2">
              <LogIn className="size-4" />
              Entrar
            </span>
          </button>
          <button
            type="button"
            className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${mode === "signup" ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
            onClick={() => {
              setMode("signup");
              setMessage(null);
            }}
          >
            <span className="inline-flex items-center gap-2">
              <UserPlus className="size-4" />
              Criar conta
            </span>
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4">
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium text-foreground">E-mail</span>
            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 rounded-md border border-input bg-background px-3 outline-none ring-primary/30 transition focus:border-primary focus:ring-2"
              placeholder="seu@email.com"
            />
          </label>
          <label className="grid gap-1.5 text-sm">
            <span className="font-medium text-foreground">Senha</span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-11 rounded-md border border-input bg-background px-3 outline-none ring-primary/30 transition focus:border-primary focus:ring-2"
              placeholder="Mínimo 8 caracteres"
            />
          </label>

          {message && (
            <p
              role="status"
              className={`rounded-lg border px-3 py-2 text-sm ${
                message.type === "error"
                  ? "border-destructive/30 bg-destructive/10 text-destructive"
                  : message.type === "success"
                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                    : "border-primary/30 bg-primary/10 text-foreground"
              }`}
            >
              {message.text}
            </p>
          )}

          <Button type="submit" disabled={busy} className="w-full">
            {busy ? (
              <Loader2 className="size-4 animate-spin" />
            ) : mode === "signup" ? (
              <UserPlus className="size-4" />
            ) : (
              <LogIn className="size-4" />
            )}
            {busy ? "Aguarde..." : mode === "signup" ? "Criar conta e continuar" : "Entrar"}
          </Button>
          {mode === "login" && (
            <button
              type="button"
              onClick={recuperarSenha}
              disabled={busy}
              className="w-full text-center text-xs text-muted-foreground underline-offset-2 transition hover:text-foreground hover:underline disabled:opacity-50"
            >
              Esqueci minha senha
            </button>
          )}
        </form>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Vendedores aprovados gerenciam produtos e configurações da loja. Vendas, clientes e cadastro
        de vendedores são exclusivos da administradora.
      </p>
    </div>
  );
}

function ApprovedState({ vendedor }: { vendedor: Vendedor }) {
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-card p-6 text-center shadow-sm">
      <CheckCircle2 className="mx-auto mb-3 size-12 text-emerald-500" />
      <h1 className="font-display text-3xl font-bold">Acesso liberado</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Seu cadastro <span className="font-medium text-foreground">{vendedor.nome}</span> está
        aprovado. Redirecionando para o painel de gestão da loja...
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button asChild>
          <Link to="/admin">Abrir painel</Link>
        </Button>
        {vendedor.slug && (
          <Button asChild variant="outline">
            <a href={`${origin}/${vendedor.slug}`} target="_blank" rel="noreferrer">
              <ExternalLink className="size-4" />
              Ver minha vitrine
            </a>
          </Button>
        )}
      </div>
    </div>
  );
}

function StatusBanner({
  status,
  refreshing,
  onRefresh,
}: {
  status?: string;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  if (!status) return null;
  const map: Record<string, { icon: any; title: string; text: string; cls: string }> = {
    pendente: {
      icon: Clock3,
      title: "Cadastro em análise",
      text: "Sua solicitação foi enviada e está pendente de aprovação da administradora. Esta página atualiza automaticamente.",
      cls: "border-amber-500/30 bg-amber-500/10 text-amber-200",
    },
    rejeitado: {
      icon: XCircle,
      title: "Cadastro não aprovado",
      text: "Sua solicitação anterior foi rejeitada. Revise os dados e envie novamente para nova análise.",
      cls: "border-destructive/30 bg-destructive/10 text-destructive",
    },
    aprovado: {
      icon: CheckCircle2,
      title: "Cadastro aprovado",
      text: "Seu cadastro foi aprovado. Se o acesso ainda não liberou, a sincronização ocorrerá em instantes (vínculo da conta).",
      cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    },
  };
  const item = map[status];
  if (!item) return null;
  const Icon = item.icon;
  return (
    <div className={`rounded-xl border p-4 ${item.cls}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <Icon className="mt-0.5 size-5 shrink-0" />
          <div>
            <p className="font-semibold">{item.title}</p>
            <p className="mt-0.5 text-sm opacity-90">{item.text}</p>
          </div>
        </div>
        <Button
          size="sm"
          variant="ghost"
          className="shrink-0 text-inherit hover:bg-black/10"
          onClick={onRefresh}
          disabled={refreshing}
          title="Atualizar status"
        >
          <RefreshCw className={`size-4 ${refreshing ? "animate-spin" : ""}`} />
        </Button>
      </div>
    </div>
  );
}

function RequestFlow({
  userEmail,
  access,
  refreshing,
  onRefresh,
  onSubmitted,
}: {
  userEmail: string;
  access: { vendedor: Vendedor | null; solicitacao: SolicitacaoVendedor | null };
  refreshing: boolean;
  onRefresh: () => void;
  onSubmitted: () => Promise<void>;
}) {
  const solicitar = useServerFn(requestVendedorAccess);
  const solicitacao = access.solicitacao;
  const status = solicitacao?.status;

  const [nome, setNome] = useState(solicitacao?.nome || "");
  const [slug, setSlug] = useState(solicitacao?.slug || "");
  const [whatsapp, setWhatsapp] = useState(solicitacao?.whatsapp || "");
  const [chavePix, setChavePix] = useState(solicitacao?.chavePix || "");
  const [nomeRecebedorPix, setNomeRecebedorPix] = useState(solicitacao?.nomeRecebedorPix || "");
  const [slogan, setSlogan] = useState(solicitacao?.slogan || "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: "error" | "success"; text: string } | null>(null);

  useEffect(() => {
    if (!solicitacao) return;
    setNome(solicitacao.nome || "");
    setSlug(solicitacao.slug || "");
    setWhatsapp(solicitacao.whatsapp || "");
    setChavePix(solicitacao.chavePix || "");
    setNomeRecebedorPix(solicitacao.nomeRecebedorPix || "");
    setSlogan(solicitacao.slogan || "");
  }, [solicitacao?.id, solicitacao?.updated_at]);

  const origin =
    typeof window !== "undefined"
      ? window.location.origin
      : "https://luccaelitefitness.lovable.app";
  const slugPreview = useMemo(() => slugify(slug || nome), [slug, nome]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const normalizedSlug = slugify(slug || nome);
    const normalizedWhatsapp = normalizeWhatsapp(whatsapp);
    if (!nome.trim() || normalizedSlug.length < 2 || normalizedWhatsapp.length < 8) {
      setMsg({
        type: "error",
        text: "Preencha nome, slug (mín. 2 caracteres) e WhatsApp com DDI.",
      });
      return;
    }
    setBusy(true);
    setMsg(null);
    try {
      await solicitar({
        data: {
          nome: nome.trim(),
          slug: normalizedSlug,
          whatsapp: normalizedWhatsapp,
          chavePix: chavePix.trim(),
          nomeRecebedorPix: nomeRecebedorPix.trim(),
          slogan: slogan.trim(),
        },
      });
      setSlug(normalizedSlug);
      setWhatsapp(normalizedWhatsapp);
      setMsg({
        type: "success",
        text: "Cadastro enviado com sucesso. Aguarde a aprovação da administradora; o acesso será liberado automaticamente.",
      });
      await onSubmitted();
    } catch (err: any) {
      setMsg({
        type: "error",
        text: err?.message || "Não foi possível enviar o cadastro. Tente novamente.",
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10">
            <ShieldCheck className="size-5 text-primary" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-2xl font-bold sm:text-3xl">Cadastro de vendedor</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Conta autenticada:{" "}
              <span className="font-medium text-foreground">{userEmail || "sessão ativa"}</span>.
              Envie seus dados para aprovação. Após aprovado e vinculado, você terá acesso ao painel
              para gerenciar <strong>produtos e configurações da loja</strong> (aparência, banners,
              pagamentos e frete). Vendas, clientes e cadastro de vendedores permanecem exclusivos
              da administradora.
            </p>
          </div>
        </div>
      </div>

      <StatusBanner status={status ?? ""} refreshing={refreshing} onRefresh={onRefresh} />

      <form
        onSubmit={submit}
        className="space-y-5 rounded-2xl border border-border bg-card p-6 shadow-sm"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="grid gap-1.5 text-sm sm:col-span-2">
            <span className="font-medium">Nome do vendedor/loja</span>
            <input
              required
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              maxLength={200}
              className="h-11 rounded-md border border-input bg-background px-3 outline-none ring-primary/30 transition focus:border-primary focus:ring-2"
              placeholder="Ex.: João Suplementos"
            />
          </label>

          <label className="grid gap-1.5 text-sm sm:col-span-2">
            <span className="font-medium">Slug do link (vitrine)</span>
            <input
              required
              value={slug}
              onChange={(e) => setSlug(slugify(e.target.value))}
              onBlur={() => setSlug(slugify(slug || nome))}
              minLength={2}
              maxLength={50}
              className="h-11 rounded-md border border-input bg-background px-3 font-mono text-sm outline-none ring-primary/30 transition focus:border-primary focus:ring-2"
              placeholder="joao-suplementos"
            />
            <span className="text-xs text-muted-foreground">
              Sua vitrine:{" "}
              <span className="font-mono text-primary">
                {origin}/{slugPreview || "seu-slug"}
              </span>
            </span>
          </label>

          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">WhatsApp (DDI+DDD+número)</span>
            <input
              required
              value={whatsapp}
              onChange={(e) => setWhatsapp(normalizeWhatsapp(e.target.value))}
              inputMode="numeric"
              className="h-11 rounded-md border border-input bg-background px-3 outline-none ring-primary/30 transition focus:border-primary focus:ring-2"
              placeholder="5511999999999"
            />
          </label>

          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Slogan (opcional)</span>
            <input
              value={slogan}
              onChange={(e) => setSlogan(e.target.value)}
              maxLength={300}
              className="h-11 rounded-md border border-input bg-background px-3 outline-none ring-primary/30 transition focus:border-primary focus:ring-2"
              placeholder="Frase curta da sua vitrine"
            />
          </label>

          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Chave Pix</span>
            <input
              value={chavePix}
              onChange={(e) => setChavePix(e.target.value)}
              maxLength={200}
              className="h-11 rounded-md border border-input bg-background px-3 outline-none ring-primary/30 transition focus:border-primary focus:ring-2"
            />
          </label>

          <label className="grid gap-1.5 text-sm">
            <span className="font-medium">Nome do recebedor Pix</span>
            <input
              value={nomeRecebedorPix}
              onChange={(e) => setNomeRecebedorPix(e.target.value)}
              maxLength={200}
              className="h-11 rounded-md border border-input bg-background px-3 outline-none ring-primary/30 transition focus:border-primary focus:ring-2"
            />
          </label>
        </div>

        {msg && (
          <p
            role="status"
            className={`rounded-lg border px-3 py-2 text-sm ${msg.type === "error" ? "border-destructive/30 bg-destructive/10 text-destructive" : "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"}`}
          >
            {msg.text}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" disabled={busy}>
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Mail className="size-4" />}
            {busy
              ? "Enviando..."
              : status === "pendente"
                ? "Atualizar cadastro"
                : status === "rejeitado"
                  ? "Reenviar para análise"
                  : "Enviar cadastro"}
          </Button>
          <p className="text-xs text-muted-foreground">
            Alterações em cadastros pendentes ou rejeitados atualizam sua solicitação.
          </p>
        </div>
      </form>
    </div>
  );
}
