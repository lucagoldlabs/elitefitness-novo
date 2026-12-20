import { LOJA } from "@/config/loja";

export type VendedorConfig = {
  id: string;
  nome: string;
  slug: string;
  whatsapp: string;
  chavePix: string;
  nomeRecebedorPix: string;
  slogan: string;
  ativo: boolean;
  mostrarPromocoes: boolean;
  created_at: string;
};

export const VENDEDORES_CONFIG: VendedorConfig[] = [
  {
    id: "vendedor-tropa-lucca",
    nome: "Tropa do Lucca",
    slug: "tropadolucca",
    whatsapp: "551192640202",
    chavePix: "0dc64db9-b318-4df8-ab70-58c8eb557a3c",
    nomeRecebedorPix: "Tropa do Lucca",
    slogan: "Performance de elite e atendimento exclusivo.",
    ativo: true,
    mostrarPromocoes: true,
    created_at: "2026-12-03T00:00:00.000Z",
  },
  {
    id: "vendedor-representante-oficial",
    nome: "Elite Fitness",
    slug: "representanteoficial",
    whatsapp: "5511925709356",
    chavePix: "250ee390-f8d1-4cdb-9117-c6af4f81bec1",
    nomeRecebedorPix: "Elite Fitness",
    slogan: "Produtos 100% originais com garantia de procedência.",
    ativo: true,
    mostrarPromocoes: true,
    created_at: "2026-12-03T00:00:00.000Z",
  },
  {
    id: "vendedor-ps-pharma",
    nome: "PS Farma",
    slug: "psfarma",
    whatsapp: "5519971469917",
    chavePix: "representantegoldlabs0014@gmail.com",
    nomeRecebedorPix: "PS Farma",
    slogan: "Qualidade superior e entrega rápida em todo o Brasil.",
    ativo: true,
    mostrarPromocoes: true,
    created_at: "2026-12-03T00:00:00.000Z",
  },
];
