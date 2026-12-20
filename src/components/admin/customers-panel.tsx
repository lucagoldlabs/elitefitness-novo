import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Mail, MessageCircle, RefreshCw, Search, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { customersQuery } from "@/lib/customers-query";
import { deleteCustomer, isSyntheticCustomerEmail } from "@/lib/customers.functions";
import type { CustomerProfile } from "@/lib/customers.functions";
import { matchesSearch } from "@/lib/search";
import { normalizeWhatsapp as telefoneWhatsapp } from "@/lib/whatsapp";

const emailVisivel = (email: string) => (isSyntheticCustomerEmail(email) ? "" : email);

const dataHora = (iso: string) => {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
};

export function CustomersPanel({ isAdmin = true }: { isAdmin?: boolean }) {
  const { data: customers = [], isLoading, isFetching, error, refetch } = useQuery(customersQuery);
  const [busca, setBusca] = useState("");

  const filtrados = useMemo(() => {
    return customers.filter((customer) =>
      matchesSearch(
        [
          customer.nome,
          customer.whatsapp,
          emailVisivel(customer.email),
          customer.cidade,
          customer.estado,
        ],
        busca,
      ),
    );
  }, [customers, busca]);

  const abrirWhatsapp = (customer: CustomerProfile) => {
    const telefone = telefoneWhatsapp(customer.whatsapp);
    if (!telefone) return;
    const mensagem = `OlÃ¡, ${customer.nome.split(" ")[0]}! Aqui Ã© da loja. Tudo bem? Podemos ajudar com sua compra?`;
    window.open(`https://wa.me/${telefone}?text=${encodeURIComponent(mensagem)}`, "_blank");
  };

  const deleteCustomerFn = useServerFn(deleteCustomer);
  const [deleteError, setDeleteError] = useState("");

  const handleDeleteCustomer = async (customer: CustomerProfile) => {
    if (
      !window.confirm(
        `Excluir o cadastro de "${customer.nome}"? Essa aÃ§Ã£o nÃ£o pode ser desfeita.`,
      )
    ) {
      return;
    }
    setDeleteError("");
    try {
      await deleteCustomerFn({ data: { userId: customer.id } });
      refetch();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "NÃ£o foi possÃ­vel excluir este cadastro.";
      setDeleteError(message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Clientes cadastrados
          </p>
          <p className="mt-1 font-display text-2xl font-bold">{customers.length}</p>
          <p className="text-xs text-muted-foreground">Contatos salvos para compras futuras</p>
        </div>
        <div className="rounded-xl border border-primary/30 bg-primary/5 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Com WhatsApp</p>
          <p className="mt-1 font-display text-2xl font-bold">
            {
              customers.filter((customer) => customer.whatsapp.replace(/\D/g, "").length >= 10)
                .length
            }
          </p>
          <p className="text-xs text-muted-foreground">Prontos para contato direto</p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <form
          className="flex flex-wrap items-center gap-2"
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
              placeholder="Buscar por nome, WhatsApp, e-mail ou cidade..."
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
          <Button type="button" variant="outline" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={isFetching ? "animate-spin" : undefined} />
            Atualizar
          </Button>
        </form>
      </div>

      <p className="text-xs text-muted-foreground">
        Os clientes aparecem aqui depois de criar a conta no carrinho ou na Ã¡rea Minha conta. Use o
        WhatsApp para tirar dÃºvidas, recuperar carrinhos e fechar novas vendas.
      </p>

      {isLoading && <p className="py-8 text-sm text-muted-foreground">Carregando clientes...</p>}

      {error && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {error instanceof Error ? error.message : "NÃ£o foi possÃ­vel carregar os clientes."}
        </p>
      )}

      {deleteError && (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive">
          {deleteError}
        </p>
      )}

      {!isLoading && !error && filtrados.length === 0 && (
        <div className="rounded-xl border border-dashed border-border p-10 text-center">
          <Users className="mx-auto size-10 text-muted-foreground/50" />
          <p className="mt-3 font-semibold">Nenhum cliente encontrado</p>
          <p className="mt-1 text-sm text-muted-foreground">
            {customers.length === 0
              ? "Quando um cliente criar a conta para finalizar a compra, o cadastro aparecerá aqui."
              : "Ajuste a busca para encontrar outro cliente."}
          </p>
          {busca && (
            <Button type="button" variant="outline" className="mt-4" onClick={() => setBusca("")}>
              Limpar busca
            </Button>
          )}
        </div>
      )}

      <div className="space-y-3">
        {filtrados.map((customer) => (
          <article
            key={customer.id}
            className="flex flex-wrap items-start gap-4 rounded-xl border border-border bg-card p-4"
          >
            <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 font-display text-lg font-bold text-primary">
              {customer.nome.trim().charAt(0).toUpperCase() || "?"}
            </div>
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-semibold">{customer.nome}</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {customer.whatsapp || "WhatsApp nÃ£o informado"}
                {emailVisivel(customer.email) ? ` Â· ${emailVisivel(customer.email)}` : ""}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {customer.cidade || customer.endereco
                  ? `${customer.cidade}${customer.estado ? `/${customer.estado}` : ""}${
                      customer.endereco
                        ? ` Â· ${customer.endereco}${customer.numero ? `, ${customer.numero}` : ""}`
                        : ""
                    }`
                  : "EndereÃ§o ainda nÃ£o informado"}
              </p>
              <p className="mt-1 text-[11px] text-muted-foreground">
                Cadastro atualizado em {dataHora(customer.updated_at)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" onClick={() => abrirWhatsapp(customer)}>
                <MessageCircle />
                WhatsApp
              </Button>
              {emailVisivel(customer.email) && (
                <Button asChild variant="outline" size="sm">
                  <a href={`mailto:${customer.email}`}>
                    <Mail />
                    E-mail
                  </a>
                </Button>
              )}
              {isAdmin && (
                <Button
                  size="sm"
                  variant="destructive"
                  onClick={() => handleDeleteCustomer(customer)}
                >
                  <Trash2 />
                </Button>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
