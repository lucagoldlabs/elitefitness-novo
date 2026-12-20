import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

const orders = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    comanda: "Comanda Maria",
    destinatario: "Maria Silva",
    cpf: "00000000000",
    telefone: "11999999999",
    email: "maria@example.com",
    cep: "01001000",
    endereco: "Rua A",
    numero: "1",
    bairro: "Centro",
    complemento: "",
    cidade: "Sao Paulo",
    estado: "SP",
    pagamento: "pix" as const,
    frete: 0,
    total: 100,
    status: "pago" as const,
    tracking: "",
    trackingNome: "",
    trackingLink: "",
    created_at: "2026-01-01T00:00:00.000Z",
    itens: [{ id: "p1", nome: "Produto", quantidade: 1, preco: 100 }],
  },
];

vi.mock("@tanstack/react-query", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@tanstack/react-query")>();
  return {
    ...actual,
    useQuery: () => ({
      data: orders,
      isLoading: false,
      isFetching: false,
      error: null,
      refetch: vi.fn(),
    }),
  };
});

vi.mock("@tanstack/react-start", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, useServerFn: () => vi.fn() };
});

import { OrdersPanel } from "@/components/admin/orders-panel";
import { defaultSettings } from "@/lib/store-schema";

describe("Admin order search", () => {
  it("keeps accepting text after a search without results", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <OrdersPanel settings={defaultSettings} isAdmin />
      </QueryClientProvider>,
    );

    const input = screen.getByPlaceholderText(
      "Buscar por nome, telefone, e-mail ou código do pedido...",
    );
    fireEvent.change(input, { target: { value: "zzzz-nao-existe" } });
    expect(screen.getByText("Nenhum pedido encontrado")).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "maria" } });
    expect(screen.getByText("Maria Silva")).toBeInTheDocument();
  });
});
