import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ShieldCheck, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/admin/fields";
import "@lovable.dev/cloud-auth-js/styles.css";
export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Acesso administrativo — Elite Fitness" },
      { name: "description", content: "Acesso protegido à administração da Elite Fitness." },
      { property: "og:title", content: "Administração Elite Fitness" },
      { property: "og:description", content: "Acesso protegido à loja." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Auth,
});
function Auth() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState<"login" | "signup" | "reset">("login");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) navigate({ to: "/admin" });
    });
  }, [navigate]);
  async function social(provider: "google" | "lovable") {
    setBusy(true);
    setMessage("");
    try {
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: `${window.location.origin}/auth`,
      });
      if (result.error) throw result.error;
      if (!result.redirected) await navigate({ to: "/admin" });
    } catch {
      setMessage("Não foi possível entrar. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <Link to="/" className="mb-10 flex items-center gap-2 text-sm text-muted-foreground">
        <ArrowLeft className="size-4" />
        Voltar à loja
      </Link>
      <ShieldCheck className="mb-5 size-10 text-primary" />
      <p className="text-sm uppercase text-primary">Elite Fitness</p>
      <h1 className="mb-8 mt-2 font-display text-4xl font-bold">
        {mode === "signup"
          ? "Criar acesso"
          : mode === "reset"
            ? "Recuperar senha"
            : "Administração"}
      </h1>
      <form
        className="space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setMessage("");
          try {
            if (mode === "reset") {
              const { error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: `${window.location.origin}/reset-password`,
              });
              if (error) throw error;
              setMessage("Confira seu email para redefinir a senha.");
            } else if (mode === "signup") {
              const { data, error } = await supabase.auth.signUp({
                email,
                password,
                options: { emailRedirectTo: `${window.location.origin}/auth` },
              });
              if (error) throw error;
              if (data.session) await navigate({ to: "/admin" });
              else setMessage("Confirme seu email e depois entre para ativar o painel.");
            } else {
              const { error } = await supabase.auth.signInWithPassword({ email, password });
              if (error) throw error;
              await navigate({ to: "/admin" });
            }
          } catch {
            setMessage("Não foi possível continuar. Confira seus dados e tente novamente.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <Field label="Email" value={email} onChange={setEmail} type="email" required />
        {mode !== "reset" && (
          <label className="grid gap-2 text-sm text-muted-foreground">
            Senha
            <input
              className="h-11 rounded-md border border-input bg-background px-3 text-foreground"
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </label>
        )}
        <Button className="h-11 w-full" disabled={busy}>
          {busy
            ? "Aguarde…"
            : mode === "signup"
              ? "Criar conta"
              : mode === "reset"
                ? "Enviar email"
                : "Entrar"}
        </Button>
      </form>
      {message && (
        <p role="status" className="mt-4 text-sm text-primary">
          {message}
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          variant="link"
          onClick={() => {
            setMode(mode === "signup" ? "login" : "signup");
            setMessage("");
          }}
        >
          {mode === "signup" ? "Já tenho acesso" : "Criar meu acesso"}
        </Button>
        <Button
          variant="link"
          onClick={() => {
            setMode(mode === "reset" ? "login" : "reset");
            setMessage("");
          }}
        >
          {mode === "reset" ? "Voltar ao login" : "Esqueci minha senha"}
        </Button>
      </div>
      <div className="mt-6 grid gap-3">
        <Button
          variant="outline"
          className="h-11 google-auth"
          disabled={busy}
          onClick={() => social("google")}
        >
          <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
            />
            <path
              fill="#FBBC05"
              d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
            />
          </svg>
          Continuar com Google
        </Button>
        <Button
          className="lovable-auth-button h-11 w-full"
          disabled={busy}
          onClick={() => social("lovable")}
        >
          Continue with Lovable
        </Button>
      </div>
    </main>
  );
}
