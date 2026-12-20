import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-start", () => ({ useServerFn: () => vi.fn() }));
vi.mock("@/lib/store.functions", () => ({ saveProduct: vi.fn(), saveSettings: vi.fn() }));

import { PromocoesPanel } from "@/components/admin/promocoes-panel";
import { defaultSettings, productSchema } from "@/lib/store-schema";

const products = [
  productSchema.parse({
    id: "halter", nome: "Halter de teste", marca: "Teste", categoria: "Acessórios",
    descricao: "", preco: 100, desconto: 10, promocao: true,
    imagem: "", disponivel: true, maisVendido: false, ordem: 0,
  }),
  productSchema.parse({
    id: "garrafa", nome: "Garrafa de teste", marca: "Teste", categoria: "Acessórios",
    descricao: "", preco: 50, desconto: 0, promocao: false,
    imagem: "", disponivel: true, maisVendido: false, ordem: 1,
  }),
];

describe("Promotions catalog inputs", () => {
  it("filters the supplied catalog and includes it in the promotion selector", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PromocoesPanel products={products} settings={defaultSettings} images={{}} revision={0} />
      </QueryClientProvider>,
    );
    expect(screen.getByRole("heading", { name: "Halter de teste" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Garrafa de teste" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Produtos sem promoção (1)" }));
    expect(screen.getByRole("heading", { name: "Garrafa de teste" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Criar nova promoção" }));
    expect(screen.getByRole("combobox")).toHaveValue("garrafa");
    expect(screen.getAllByRole("option")).toHaveLength(3);
  });

  it("opens the promotion selector with an empty catalog without crashing", () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PromocoesPanel products={[]} settings={defaultSettings} images={{}} revision={0} />
      </QueryClientProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Criar nova promoção" }));
    expect(screen.getByRole("combobox")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Ativar promoção agora" })).toBeDisabled();
  });
});