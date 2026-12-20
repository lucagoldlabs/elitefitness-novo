"use client";

import { useState } from "react";
import { saveLocalCustomer, type LocalCustomer } from "@/lib/local-customer";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Phone, UserRound } from "lucide-react";

type CadastroRapidoProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: (customer: LocalCustomer) => void;
};

export function CadastroRapido({ open, onOpenChange, onConfirm }: CadastroRapidoProps) {
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  function cadastrar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const nomeLimpo = nome.trim();
    const numeroLimpo = whatsapp.trim();
    if (!nomeLimpo || !numeroLimpo) {
      setErro("Informe seu nome e número para continuar.");
      return;
    }
    setErro("");
    setEnviando(true);
    const customer = saveLocalCustomer({
      nome: nomeLimpo,
      whatsapp: numeroLimpo,
    });
    setEnviando(false);
    onOpenChange(false);
    onConfirm(customer);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cadastro rápido</DialogTitle>
          <DialogDescription>
            Informe seu nome e número para salvar seu carrinho e preencher seus dados na
            finalização.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={cadastrar} className="mt-4 space-y-3">
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={nome}
              onChange={(event) => {
                setNome(event.target.value);
                if (erro) setErro("");
              }}
              placeholder="Seu nome"
              autoComplete="name"
              maxLength={200}
              required
              className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm"
            />
          </div>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={whatsapp}
              onChange={(event) => {
                setWhatsapp(event.target.value);
                if (erro) setErro("");
              }}
              placeholder="Seu número"
              autoComplete="tel"
              inputMode="tel"
              maxLength={60}
              required
              className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm"
            />
          </div>
          {erro && (
            <p className="text-xs font-semibold text-destructive" role="alert">
              {erro}
            </p>
          )}
          <DialogFooter>
            <Button
              type="submit"
              disabled={enviando}
              className="w-full bg-gold text-primary-foreground"
            >
              {enviando ? "Salvando..." : "Salvar e continuar"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
