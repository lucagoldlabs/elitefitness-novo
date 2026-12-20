import { z } from "zod";
import { LOJA, FRETE } from "@/config/loja";

const image = z
  .string()
  .max(2000)
  .refine(
    (v) =>
      !v ||
      v.startsWith("storage:") ||
      /^https:\/\//.test(v) ||
      (/^\/(?!\/)/.test(v) && !/[\\\u0000-\u0020]/.test(v)),
    "Use uma imagem enviada, um caminho local ou um endereço HTTPS.",
  );

export const productSchema = z.object({
  id: z.string().min(1).max(100),
  nome: z.string().trim().min(1).max(200),
  marca: z.string().max(100),
  categoria: z.string().max(100),
  descricao: z.string().max(2000),
  preco: z.number().min(0),
  desconto: z.number().min(0),
  imagem: image,
  disponivel: z.boolean(),
  promocao: z.boolean(),
  maisVendido: z.boolean(),
  ordem: z.number().int().min(0),
});

export const quantityPromotionSchema = z.object({
  ativo: z.boolean().default(true),
  marca: z.string().trim().max(100).default("Gold Labs"),
  minQty: z.number().int().min(1).default(2),
  price: z.number().min(0).default(120), // preço fixo por produto em R$
  exceptions: z.array(z.string().min(1).max(100)).max(500).default([]),
});

export const bannerSchema = z.object({
  id: z.string().min(1).max(100),
  ativo: z.boolean(),
  tipo: z.enum(["destaque", "frete", "envio", "cupom", "imagem"]),
  selo: z.string().max(100),
  titulo: z.string().max(200),
  // Bundle discount for Gold Labs products
  goldLabsBundleDiscount: quantityPromotionSchema.optional(),
  // Flag to disable free shipping when subtotal exceeds freteGratisAcimaDe
  disableGoldLabsFreteGratis: z.boolean().default(false),
  subtitulo: z.string().max(300),
  imagem: image,
  cupom: z.string().max(50),
  desconto: z.string().max(20),
  marca: z.string().max(100),
  botao: z.string().max(50).default(""),
  link: z.string().max(2000).optional(),
  usarPadrao: z.boolean().optional(),
});

export type StoreBanner = z.infer<typeof bannerSchema>;

export const seedBanners: StoreBanner[] = [
  {
    id: "banner-envio-brasil",
    disableGoldLabsFreteGratis: false,
    ativo: true,
    tipo: "imagem",
    selo: "",
    titulo: "Envio para todo o Brasil",
    subtitulo: "",
    imagem: "/assets/envio-brasil.jpg",
    cupom: "",
    desconto: "",
    marca: "",
    botao: "#todos",
    link: "/buscar",
  },
];

export const defaultBanners: StoreBanner[] = [
  {
    id: "banner-destaque",
    disableGoldLabsFreteGratis: false,
    ativo: true,
    tipo: "destaque",
    selo: "",
    titulo: "",
    subtitulo: "",
    imagem: "",
    cupom: "",
    desconto: "",
    marca: "",
    botao: "",
  },
  {
    id: "banner-frete",
    disableGoldLabsFreteGratis: false,
    ativo: true,
    tipo: "frete",
    selo: "FRETE GRÁTIS",
    titulo: "",
    subtitulo: "",
    imagem: "",
    cupom: "",
    desconto: "",
    marca: "",
    botao: "",
  },
  {
    id: "banner-envio",
    disableGoldLabsFreteGratis: false,
    ativo: true,
    tipo: "envio",
    selo: "ENVIO NACIONAL",
    titulo: "",
    subtitulo: "",
    imagem: "",
    cupom: "",
    desconto: "",
    marca: "",
    botao: "",
  },
  {
    id: "banner-cupom",
    disableGoldLabsFreteGratis: false,
    ativo: true,
    tipo: "cupom",
    selo: "CUPOM DE DESCONTO",
    titulo: "",
    subtitulo: "",
    imagem: "",
    cupom: "ELITE10",
    desconto: "10",
    marca: "",
    botao: "",
  },
];

export const settingsSchema = z.object({
  nome: z.string().trim().min(1).max(100),
  slogan: z.string().max(300),
  chavePix: z.string().max(200),
  nomeRecebedorPix: z.string().max(200),
  whatsapp: z.string().regex(/^\d{8,15}$/, "WhatsApp deve conter DDI e apenas números."),
  linkCartao: z
    .string()
    .max(2000)
    .refine((v) => !v || /^https:\/\//.test(v), "Use um link HTTPS."),
  parcelasCartao: z.number().int().min(1).max(24),
  prazoEnvio: z.string().max(200),
  freteGratisAcimaDe: z.number().min(0),
  // Frete grátis Gold Labs por quantidade de produtos (substitui o valor em R$).
  freteGratisGoldLabsMinQty: z.number().int().min(0).default(3),
  // IDs de produtos Gold Labs que NÃO contam para o frete grátis.
  freteGratisGoldLabsExceptions: z
    .array(z.string().min(1).max(100))
    .max(500)
    .default([
      "gold-labs-tamoxifeno-20mg-30cps",
      "gold-labs-clomifeno-50mg-30cps",
      "gold-labs-anastrozol-1mg-30cps",
    ]),
  frete: z.record(z.number().min(0)),
  // Tabela de frete separada (por estado) para produtos específicos (ex.: Gold Labs).
  freteGoldLabs: z.record(z.number().min(0)),
  // IDs de produtos que usam a tabela freteGoldLabs; os demais usam a tabela "frete".
  freteGoldLabsProdutos: z.array(z.string().min(1).max(100)).max(1000),
  titulo: z.string().max(200),
  // Bundle discount for Gold Labs products
  goldLabsBundleDiscount: quantityPromotionSchema.optional(),
  // Flag to disable free shipping when subtotal exceeds freteGratisAcimaDe
  disableGoldLabsFreteGratis: z.boolean().default(false),
  tituloPromocoes: z.string().max(200),
  tituloMaisVendidos: z.string().max(200),
  tituloProdutos: z.string().max(200),
  capa: image,
  logo: image,
  tema: z.enum(["gold", "green", "rose"]),
  mostrarPromocoes: z.boolean(),
  mostrarMaisVendidos: z.boolean(),
  mostrarRastreio: z.boolean(),
  mostrarFrete: z.boolean(),
  mostrarBanners: z.boolean(),
  banners: z.array(bannerSchema).max(20),
  produtosDestaque: z.array(z.string().min(1)).max(50),
  // Ordem dos produtos em cada seção existente da vitrine (vazio = ordem padrão).
  vitrineOrder: z
    .object({
      promocoes: z.array(z.string().min(1).max(100)).max(200).default([]),
      maisVendidos: z.array(z.string().min(1).max(100)).max(200).default([]),
      emagrecedores: z.array(z.string().min(1).max(100)).max(200).default([]),
      peptideos: z.array(z.string().min(1).max(100)).max(200).default([]),
    })
    .optional(),
  // Produtos selecionados por marca na vitrine (marca -> IDs). Ausente/vazio = automático.
  vitrineMarcasProdutos: z.record(z.array(z.string().min(1).max(100)).max(200)).optional(),
});

export type StoreSettings = z.infer<typeof settingsSchema>;
export type StoreProduct = z.infer<typeof productSchema>;

export const defaultSettings: StoreSettings = {
  ...LOJA,
  frete: FRETE,
  freteGoldLabs: { ...FRETE },
  freteGoldLabsProdutos: [],
  freteGratisAcimaDe: 450,
  freteGratisGoldLabsMinQty: 3,
  freteGratisGoldLabsExceptions: [
    "gold-labs-tamoxifeno-20mg-30cps",
    "gold-labs-clomifeno-50mg-30cps",
    "gold-labs-anastrozol-1mg-30cps",
  ],
  titulo: "Catálogo de Produtos",
  tituloPromocoes: "🔥 Promoções do dia",
  tituloMaisVendidos: "⭐ Mais procurados",
  tituloProdutos: "✨ Todos os produtos",
  capa: "",
  logo: "",
  tema: "gold",
  mostrarPromocoes: true,
  mostrarMaisVendidos: true,
  mostrarRastreio: false,
  mostrarFrete: false,
  mostrarBanners: true,
  banners: defaultBanners,
  produtosDestaque: [],
  // New promotion fields
  goldLabsBundleDiscount: {
    ativo: true,
    marca: "Gold Labs",
    minQty: 2,
    price: 120,
    exceptions: [],
  },
  disableGoldLabsFreteGratis: false,
};
