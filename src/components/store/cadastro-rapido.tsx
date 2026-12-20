"use client";

import { useState } from "react";
import { saveLocalCustomer } from "@/lib/local-customer";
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
  onConfirm: () => void;
};

export function CadastroRapido({ open, onOpenChange, onConfirm }: CadastroRapidoProps) {
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [enviando, setEnviando] = useState(false);

  function cadastrar(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setEnviando(true);
    saveLocalCustomer({
      nome: nome.trim() || "Cliente",
      whatsapp: whatsapp.trim(),
    });
    setEnviando(false);
    onOpenChange(false);
    onConfirm();
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Cadastro rápido</DialogTitle>
          <DialogDescription>
            Informe seu nome e WhatsApp para salvar o carrinho e agilizar a finalização da compra.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={cadastrar} className="mt-4 space-y-3">
          <div className="relative">
            <UserRound className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={nome}
              onChange={(event) => setNome(event.target.value)}
              placeholder="Seu nome"
              autoComplete="name"
              required
              className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm"
            />
          </div>
          <div className="relative">
            <Phone className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={whatsapp}
              onChange={(event) => setWhatsapp(event.target.value)}
              placeholder="WhatsApp"
              autoComplete="tel"
              inputMode="numeric"
              required
              className="h-11 w-full rounded-xl border border-input bg-background pl-9 pr-3 text-sm"
            />
          </div>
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
