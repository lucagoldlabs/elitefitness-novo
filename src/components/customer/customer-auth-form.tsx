import { useState } from "react";
import { Phone, UserRound } from "lucide-react";
import { saveLocalCustomer } from "@/lib/local-customer";
import { Button } from "@/components/ui/button";

type Props = {
  title?: string;
  description?: string;
  requireProfileOnly?: boolean;
  onAuthenticated?: () => void;
};

export function CustomerAuthForm({
  title = "Cadastre-se",
  description = "Cadastro rápido: informe seus dados.",
  requireProfileOnly = false,
  onAuthenticated,
}: Props) {
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");

  function handleSignup(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    saveLocalCustomer({
      nome: nome.trim() || "Cliente",
      whatsapp: whatsapp.trim(),
    });
    onAuthenticated?.();
  }

  if (requireProfileOnly) {
    return (
      <form
        onSubmit={handleSignup}
        className="rounded-2xl border border-primary/30 bg-primary/5 p-4"
      >
        <h3 className="font-display text-lg font-bold">{title}</h3>
        <p className="mt-1 text-xs text-muted-foreground">
          Preencha seus dados para agilizar a compra.
        </p>
        <div className="mt-4 space-y-3">
          <input
            value={nome}
            onChange={(event) => setNome(event.target.value)}
            placeholder="Seu nome"
            autoComplete="name"
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
          />
          <input
            value={whatsapp}
            onChange={(event) => setWhatsapp(event.target.value)}
            placeholder="Telefone ou WhatsApp"
            autoComplete="tel"
            className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm"
          />
        </div>
        <Button className="mt-4 w-full">
          <UserRound className="size-4" />
          Salvar cadastro
        </Button>
      </form>
    );
  }

  return (
    <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4">
      <h3 className="font-display text-lg font-bold">{title}</h3>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>

      <form onSubmit={handleSignup} className="mt-4 space-y-3">
        <div className="relative">
          <UserRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={nome}
            onChange={(event) => setNome(event.target.value)}
            placeholder="Seu nome"
            autoComplete="name"
            className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm"
          />
        </div>
        <div className="relative">
          <Phone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            value={whatsapp}
            onChange={(event) => setWhatsapp(event.target.value)}
            placeholder="Telefone ou WhatsApp"
            autoComplete="tel"
            className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm"
          />
        </div>
        <Button className="mt-4 w-full">Criar meu cadastro</Button>
      </form>
    </div>
  );
}
