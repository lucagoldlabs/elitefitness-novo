import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Field } from "@/components/admin/fields";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/reset-password")({
  head: () => ({
    meta: [
      { title: "Redefinir senha — Elite Fitness" },
      { name: "description", content: "Redefina sua senha de administração." },
      { property: "og:title", content: "Redefinir senha Elite Fitness" },
      { property: "og:description", content: "Recuperação de acesso protegido." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Reset,
});
function Reset() {
  const [valid, setValid] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const recovery = new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery";
    supabase.auth.getUser().then(({ data }) => setValid(recovery && !!data.user));
  }, []);
  return (
    <main className="mx-auto max-w-md px-6 py-20">
      <h1 className="mb-8 font-display text-4xl font-bold">Nova senha</h1>
      {valid ? (
        <form
          className="space-y-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (password !== confirm || password.length < 8) {
              setMessage("Use pelo menos 8 caracteres e confirme a mesma senha.");
              return;
            }
            setBusy(true);
            const { error } = await supabase.auth.updateUser({ password });
            setBusy(false);
            setMessage(
              error
                ? "Não foi possível alterar sua senha."
                : "Senha alterada. Você já pode entrar no painel.",
            );
          }}
        >
          <Field
            label="Nova senha"
            value={password}
            onChange={setPassword}
            type="password"
            required
          />
          <Field
            label="Confirmar senha"
            value={confirm}
            onChange={setConfirm}
            type="password"
            required
          />
          <Button disabled={busy}>Salvar senha</Button>
        </form>
      ) : (
        <p className="text-muted-foreground">Abra o link de recuperação recebido no seu email.</p>
      )}
      {message && (
        <p role="status" className="mt-5 text-primary">
          {message}
        </p>
      )}
      <Button asChild variant="link" className="mt-5">
        <Link to="/auth">Voltar ao acesso</Link>
      </Button>
    </main>
  );
}
