/* =============================================================
 *  CONFIGURAÇÃO DA LOJA — ELITE FITNESS
 *  Tudo o que você precisa alterar está AQUI neste arquivo.
 * ============================================================= */

export const LOJA = {
  nome: "Elite Fitness",
  slogan: "Performance de elite. Resultados reais.",
  // 👉 Coloque sua chave Pix (CPF, CNPJ, e-mail, telefone ou aleatória)
  chavePix: "250ee390-f8d1-4cdb-9117-c6af4f81bec1",
  nomeRecebedorPix: "Elite Fitness",
  // 🚀 WhatsApp com DDI + DDD, só números (ex: 5511999999999)
  whatsapp: "5511925709356",
  // 👉 Link de pagamento por cartão (Mercado Pago, PagSeguro, InfinitePay...). Deixe "" para ocultar.
  linkCartao: "",
  // Até quantas vezes no cartão (apenas informativo)
  parcelasCartao: 12,
  prazoEnvio: "Envios em até 7 dias úteis",
  freteGratisAcimaDe: 450,
};

/* 👉 CÓDIGOS DE RASTREIO — adicione { nome: "Nome do cliente", codigo: "CÓDIGO" } */
export const RASTREIOS: { nome: string; codigo: string }[] = [
  { nome: "Cliente Exemplo", codigo: "BR000000000BR" },
];

/* 👉 FRETE POR ESTADO — o cliente digita o CEP e vê o valor. "padrao" vale para os demais. */
export const FRETE: Record<string, number> = {
  AC: 80,
  AL: 70,
  AM: 80,
  AP: 90,
  BA: 60,
  CE: 60,
  DF: 50,
  ES: 50,
  GO: 50,
  MA: 80,
  MG: 50,
  MS: 60,
  MT: 60,
  PA: 80,
  PB: 70,
  PE: 70,
  PI: 70,
  PR: 50,
  RJ: 50,
  RN: 70,
  RO: 90,
  RR: 90,
  RS: 50,
  SC: 50,
  SE: 70,
  SP: 40,
  TO: 80,
  padrao: 90,
};

export type Produto = {
  id: string;
  nome: string;
  marca: string;
  categoria: string;
  descricao: string;
  preco: number; // preço cheio em R$
  desconto?: number; // desconto em R$ (opcional)
  imagem: string; // URL da imagem
  disponivel: boolean; // 👉 false = aparece como "Indisponível"
  promocao?: boolean; // aparece em "Promoções do dia"
  maisVendido?: boolean; // aparece em "Mais procurados"
  ordem?: number; // ordem de exibição na vitrine (menor = primeiro)
};

/* 👉 PRODUTOS — copie um bloco { ... }, cole abaixo e altere os dados. */
export const PRODUTOS: Produto[] = [
  /* ============================ PROTEÍNAS ============================ */
  {
    id: "growth-whey-concentrado-900g-chocolate",
    nome: "100% Whey Protein Concentrado 900g — Chocolate",
    marca: "Growth",
    categoria: "Proteínas",
    descricao:
      "Proteína concentrada do soro do leite com 21g de proteína por dose de 30g. Suplemento alimentar indicado para complementar o aporte proteico diário de praticantes de atividades físicas. Embalagem com 900g, sabor chocolate.",
    preco: 159.9,
    desconto: 30,
    imagem:
      "https://images.pexels.com/photos/13779116/pexels-photo-13779116.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    promocao: true,
    maisVendido: true,
    ordem: 1,
  },
  {
    id: "growth-whey-concentrado-900g-baunilha",
    nome: "100% Whey Protein Concentrado 900g — Baunilha",
    marca: "Growth",
    categoria: "Proteínas",
    descricao:
      "Whey protein concentrado sabor baunilha, com alto teor proteico por porção e fácil diluição em água ou leite. Suplemento alimentar para o dia a dia, em pote de 900g.",
    preco: 149.9,
    imagem:
      "https://images.pexels.com/photos/13779103/pexels-photo-13779103.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    ordem: 2,
  },
  {
    id: "max-titanium-100-whey-concentrado-900g",
    nome: "100% Whey Protein Concentrado 900g — Top Whey",
    marca: "Max Titanium",
    categoria: "Proteínas",
    descricao:
      "Whey protein concentrado da linha Top Whey, com perfil proteico completo e aminoácidos essenciais. Ideal para o pós-treino ou lanches intermediários. Pote de 900g sabor chocolate.",
    preco: 169.9,
    desconto: 25,
    imagem: "https://live.staticflickr.com/65535/49935767168_a712413258_b.jpg",
    disponivel: true,
    promocao: true,
    maisVendido: true,
    ordem: 3,
  },
  {
    id: "growth-whey-isolado-900g",
    nome: "Whey Protein Isolado 900g — Chocolate",
    marca: "Growth",
    categoria: "Proteínas",
    descricao:
      "Proteína isolada do soro do leite com alto grau de pureza, baixo teor de lactose e rápida absorção. Suplemento alimentar em pote de 900g, sabor chocolate.",
    preco: 219.9,
    desconto: 30,
    imagem:
      "https://images.pexels.com/photos/13779109/pexels-photo-13779109.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    maisVendido: true,
    ordem: 4,
  },
  {
    id: "integralmedica-whey-isolado-900g",
    nome: "Whey Protein Isolado 900g — Chocolate",
    marca: "IntegralMedica",
    categoria: "Proteínas",
    descricao:
      "Whey protein isolado de fácil digestão, indicado para quem busca aporte proteico elevado com menor teor de gorduras e carboidratos. Pote de 900g, sabor chocolate.",
    preco: 199.9,
    desconto: 20,
    imagem: "https://live.staticflickr.com/7329/14124141324_08b9eebe9a.jpg",
    disponivel: true,
    promocao: true,
    ordem: 5,
  },
  {
    id: "optimum-gold-standard-whey-900g",
    nome: "Gold Standard 100% Whey 900g — Chocolate",
    marca: "Optimum Nutrition",
    categoria: "Proteínas",
    descricao:
      "Mistura de whey isolado, concentrado e hidrolisado com 24g de proteína por porção. Referência mundial em suplementação proteica, em pote de 900g sabor chocolate.",
    preco: 349.9,
    desconto: 40,
    imagem: "https://live.staticflickr.com/1672/25430213512_ea0df270af_b.jpg",
    disponivel: true,
    promocao: true,
    maisVendido: true,
    ordem: 6,
  },
  {
    id: "optimum-gold-standard-whey-2270g",
    nome: "Gold Standard 100% Whey 2,27kg — Baunilha",
    marca: "Optimum Nutrition",
    categoria: "Proteínas",
    descricao:
      "Versão econômica de 2,27kg do Gold Standard 100% Whey, com 24g de proteína por dose e excelente solubilidade. Suplemento alimentar sabor baunilha.",
    preco: 699.9,
    imagem: "https://live.staticflickr.com/1672/25430213512_ea0df270af_b.jpg",
    disponivel: true,
    ordem: 7,
  },
  {
    id: "max-titanium-top-whey-3w-900g",
    nome: "Top Whey 3W 900g — Chocolate",
    marca: "Max Titanium",
    categoria: "Proteínas",
    descricao:
      "Whey protein 3W com blend de proteínas de alto valor biológico, indicado para o pós-treino e para completar a ingestão proteica ao longo do dia. Pote de 900g.",
    preco: 179.9,
    desconto: 20,
    imagem:
      "https://images.pexels.com/photos/13779116/pexels-photo-13779116.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    maisVendido: true,
    ordem: 8,
  },
  {
    id: "integralmedica-whey-3w-900g",
    nome: "Whey Protein 3W 900g — Morango",
    marca: "IntegralMedica",
    categoria: "Proteínas",
    descricao:
      "Blend proteico 3W com whey concentrado, isolado e hidrolisado, sabor morango. Suplemento alimentar em pote de 900g para complementar a dieta de forma prática.",
    preco: 159.9,
    imagem:
      "https://images.pexels.com/photos/13779103/pexels-photo-13779103.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    ordem: 9,
  },
  {
    id: "growth-albumina-500g",
    nome: "Albumina 500g — Pura",
    marca: "Growth",
    categoria: "Proteínas",
    descricao:
      "Albumina extraída da clara do ovo, fonte proteica de liberação gradual e alto valor biológico. Suplemento alimentar em pote de 500g, sem sabor.",
    preco: 54.9,
    imagem:
      "https://images.pexels.com/photos/13779109/pexels-photo-13779109.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    ordem: 10,
  },
  {
    id: "max-titanium-albumina-500g",
    nome: "Albumina 500g — Natural",
    marca: "Max Titanium",
    categoria: "Proteínas",
    descricao:
      "Suplemento proteico à base de albumina da clara do ovo, de digestão lenta e perfil aminoacídico completo. Indicado para uso noturno ou entre refeições. Pote de 500g.",
    preco: 64.9,
    imagem: "https://live.staticflickr.com/7329/14124141324_08b9eebe9a.jpg",
    disponivel: true,
    ordem: 11,
  },

  /* ============================ CREATINAS ============================ */
  {
    id: "growth-creatina-monohidratada-100g",
    nome: "Creatina Monohidratada 100g — Pura",
    marca: "Growth",
    categoria: "Creatinas",
    descricao:
      "Creatina monohidratada micronizada pura, sem sabor e de rápida dissolução. Suplemento alimentar em pote de 100g, ideal para iniciar ou testar a suplementação de creatina.",
    preco: 49.9,
    desconto: 10,
    imagem:
      "https://images.pexels.com/photos/33921585/pexels-photo-33921585.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    promocao: true,
    ordem: 12,
  },
  {
    id: "growth-creatina-monohidratada-300g",
    nome: "Creatina Monohidratada 300g — Pura",
    marca: "Growth",
    categoria: "Creatinas",
    descricao:
      "Creatina monohidratada de alta pureza em embalagem econômica de 300g. Suplemento alimentar indicado para praticantes de exercícios físicos, com melhor custo por dose.",
    preco: 109.9,
    desconto: 20,
    imagem: "https://live.staticflickr.com/2815/11329733666_20bd454ec1_b.jpg",
    disponivel: true,
    maisVendido: true,
    ordem: 13,
  },
  {
    id: "max-titanium-creatina-monohidratada-300g",
    nome: "Creatina Monohidratada 300g — Pura",
    marca: "Max Titanium",
    categoria: "Creatinas",
    descricao:
      "Creatina monohidratada da Max Titanium, micronizada e sem adição de sabores. Pote de 300g para uso diário como suplemento alimentar.",
    preco: 119.9,
    desconto: 20,
    imagem:
      "https://images.pexels.com/photos/33921585/pexels-photo-33921585.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    promocao: true,
    maisVendido: true,
    ordem: 14,
  },
  {
    id: "integralmedica-creatina-monohidratada-300g",
    nome: "Creatina Monohidratada 300g — Pura",
    marca: "IntegralMedica",
    categoria: "Creatinas",
    descricao:
      "Creatina monohidratada em pote de 300g, sem sabor, de fácil mistura em água ou suco. Suplemento alimentar para praticantes de atividades físicas.",
    preco: 99.9,
    imagem: "https://live.staticflickr.com/2815/11329733666_20bd454ec1_b.jpg",
    disponivel: true,
    ordem: 15,
  },
  {
    id: "dux-creapure-300g",
    nome: "Creatina Creapure 300g — Pura",
    marca: "Dux Nutrition",
    categoria: "Creatinas",
    descricao:
      "Creatina monohidratada Creapure, matéria-prima alemã reconhecida pela elevada pureza e baixo teor de impurezas. Pote de 300g sem sabor.",
    preco: 189.9,
    desconto: 20,
    imagem: "https://live.staticflickr.com/65535/54538090405_b4b8aaf064_b.jpg",
    disponivel: true,
    maisVendido: true,
    ordem: 16,
  },

  /* ============================ PRÉ-TREINO ============================ */
  {
    id: "max-titanium-haze-hardcore-300g",
    nome: "Haze Hardcore 300g — Pré-Treino",
    marca: "Max Titanium",
    categoria: "Pré-Treino",
    descricao:
      "Pré-treino concentrado com cafeína, beta-alanina, arginina e taurina para auxiliar na disposição e no desempenho em treinos intensos. Pote de 300g sabor frutas tropicais.",
    preco: 149.9,
    desconto: 25,
    imagem: "https://live.staticflickr.com/65535/54537916919_d53cfe8bde_b.jpg",
    disponivel: true,
    promocao: true,
    maisVendido: true,
    ordem: 17,
  },
  {
    id: "integralmedica-egide-300g",
    nome: "Égide 300g — Pré-Treino",
    marca: "IntegralMedica",
    categoria: "Pré-Treino",
    descricao:
      "Pré-treino em pó com cafeína e aminoácidos, desenvolvido para auxiliar na energia e na concentração durante o treino. Pote de 300g sabor limão.",
    preco: 119.9,
    imagem:
      "https://images.pexels.com/photos/17820707/pexels-photo-17820707.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    ordem: 18,
  },
  {
    id: "max-titanium-diabo-verde-300g",
    nome: "Diabo Verde 300g — Pré-Treino",
    marca: "Max Titanium",
    categoria: "Pré-Treino",
    descricao:
      "Pré-treino concentrado com cafeína, taurina e vitaminas do complexo B, formulado para auxiliar na disposição antes dos exercícios. Pote de 300g sabor maçã verde.",
    preco: 129.9,
    desconto: 15,
    imagem:
      "https://images.pexels.com/photos/7615577/pexels-photo-7615577.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    promocao: true,
    ordem: 19,
  },
  {
    id: "integralmedica-darkness-300g",
    nome: "Darkness 300g — Pré-Treino",
    marca: "IntegralMedica",
    categoria: "Pré-Treino",
    descricao:
      "Pré-treino concentrado com cafeína e compostos energéticos, indicado para treinos de alta intensidade. Pote de 300g sabor uva.",
    preco: 109.9,
    imagem: "https://live.staticflickr.com/65535/54537916919_d53cfe8bde_b.jpg",
    disponivel: true,
    ordem: 20,
  },
  {
    id: "growth-cafeina-420mg-60caps",
    nome: "Cafeína 420mg 60 Cápsulas",
    marca: "Growth",
    categoria: "Pré-Treino",
    descricao:
      "Suplemento alimentar à base de cafeína em cápsulas, prático para auxiliar no estado de alerta e na disposição antes do treino. Frasco com 60 cápsulas de 420mg.",
    preco: 39.9,
    desconto: 8,
    imagem:
      "https://images.pexels.com/photos/17820731/pexels-photo-17820731.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    promocao: true,
    ordem: 21,
  },
  {
    id: "max-titanium-cafeina-210mg-100caps",
    nome: "Cafeína 210mg 100 Cápsulas",
    marca: "Max Titanium",
    categoria: "Pré-Treino",
    descricao:
      "Cápsulas de cafeína anidra para uso pré-treino, com dosagem controlada de 210mg por cápsula. Frasco com 100 cápsulas. Suplemento alimentar.",
    preco: 44.9,
    imagem:
      "https://images.pexels.com/photos/17820711/pexels-photo-17820711.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    ordem: 22,
  },
  {
    id: "growth-beta-alanina-250g",
    nome: "Beta-Alanina 250g — Pura",
    marca: "Growth",
    categoria: "Pré-Treino",
    descricao:
      "Beta-alanina em pó sem sabor, aminoácido não essencial utilizado como auxiliar ergogênico em treinos de alta intensidade. Pote de 250g.",
    preco: 69.9,
    imagem:
      "https://images.pexels.com/photos/13779103/pexels-photo-13779103.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    ordem: 23,
  },
  {
    id: "dux-beta-alanina-300g",
    nome: "Beta-Alanina 300g — Pura",
    marca: "Dux Nutrition",
    categoria: "Pré-Treino",
    descricao:
      "Beta-alanina de grau farmacêutico em pó, sem sabor e de fácil diluição. Suplemento alimentar em pote de 300g para praticantes de exercícios físicos.",
    preco: 84.9,
    imagem:
      "https://images.pexels.com/photos/13779109/pexels-photo-13779109.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    ordem: 24,
  },

  /* ============================ AMINOÁCIDOS ============================ */
  {
    id: "growth-bcaa-1200mg-100caps",
    nome: "BCAA 1200mg 100 Cápsulas",
    marca: "Growth",
    categoria: "Aminoácidos",
    descricao:
      "Aminoácidos de cadeia ramificada (leucina, isoleucina e valina) em cápsulas de 1200mg. Suplemento alimentar com 100 cápsulas por frasco.",
    preco: 39.9,
    desconto: 8,
    imagem: "https://live.staticflickr.com/65535/48584863846_e03924c66a_b.jpg",
    disponivel: true,
    promocao: true,
    ordem: 25,
  },
  {
    id: "max-titanium-bcaa-211-300g",
    nome: "BCAA 2:1:1 300g — Pó",
    marca: "Max Titanium",
    categoria: "Aminoácidos",
    descricao:
      "BCAA na proporção 2:1:1 (leucina, isoleucina e valina) em pó, sabor limão. Pote de 300g para auxiliar na suplementação durante e após o treino.",
    preco: 89.9,
    imagem: "https://live.staticflickr.com/3910/14462791621_f63938b6a8.jpg",
    disponivel: true,
    ordem: 26,
  },
  {
    id: "integralmedica-bcaa-211-270g",
    nome: "BCAA 2:1:1 270g — Pó",
    marca: "IntegralMedica",
    categoria: "Aminoácidos",
    descricao:
      "Suplemento de aminoácidos ramificados 2:1:1 em pó, com vitamina B6 e sabor frutas cítricas. Pote de 270g indicado para o pré, intra ou pós-treino.",
    preco: 79.9,
    desconto: 15,
    imagem: "https://live.staticflickr.com/65535/48584863846_e03924c66a_b.jpg",
    disponivel: true,
    promocao: true,
    ordem: 27,
  },
  {
    id: "growth-glutamina-300g",
    nome: "L-Glutamina 300g — Pura",
    marca: "Growth",
    categoria: "Aminoácidos",
    descricao:
      "L-glutamina em pó sem sabor, aminoácido condicionalmente essencial utilizado como suplemento alimentar por praticantes de atividades físicas. Pote de 300g.",
    preco: 59.9,
    desconto: 10,
    imagem:
      "https://images.pexels.com/photos/17820711/pexels-photo-17820711.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    promocao: true,
    maisVendido: true,
    ordem: 28,
  },
  {
    id: "max-titanium-glutamina-300g",
    nome: "L-Glutamina 300g — Pura",
    marca: "Max Titanium",
    categoria: "Aminoácidos",
    descricao:
      "Glutamina em pó sem sabor, de fácil diluição, para complementar a nutrição de quem treina. Suplemento alimentar em pote de 300g.",
    preco: 74.9,
    imagem: "https://live.staticflickr.com/65535/48584863846_e03924c66a_b.jpg",
    disponivel: true,
    ordem: 29,
  },
  {
    id: "dux-glutamina-300g",
    nome: "L-Glutamina 300g — Pure",
    marca: "Dux Nutrition",
    categoria: "Aminoácidos",
    descricao:
      "L-glutamina de alta pureza em pó sem sabor. Suplemento alimentar em embalagem de 300g, indicado para uso diário junto à alimentação equilibrada.",
    preco: 89.9,
    imagem:
      "https://images.pexels.com/photos/13779103/pexels-photo-13779103.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    ordem: 30,
  },

  /* ======================== VITAMINAS & SAÚDE ======================== */
  {
    id: "growth-multivitaminico-60caps",
    nome: "Multivitamínico 60 Cápsulas",
    marca: "Growth",
    categoria: "Vitaminas & Saúde",
    descricao:
      "Suplemento de vitaminas e minerais em cápsulas, com fórmula completa para complementar a alimentação diária. Frasco com 60 cápsulas.",
    preco: 44.9,
    desconto: 8,
    imagem: "https://live.staticflickr.com/3387/3330699573_6ed04a96b8_b.jpg",
    disponivel: true,
    promocao: true,
    ordem: 31,
  },
  {
    id: "probiotica-multivitaminico-az-90caps",
    nome: "Multivitamínico A-Z 90 Cápsulas",
    marca: "Probiótica",
    categoria: "Vitaminas & Saúde",
    descricao:
      "Multivitamínico e mineral com ampla variedade de vitaminas e minerais, em frasco com 90 cápsulas. Suplemento alimentar para auxiliar na manutenção de uma rotina saudável.",
    preco: 69.9,
    imagem:
      "https://images.pexels.com/photos/13013778/pexels-photo-13013778.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    ordem: 32,
  },
  {
    id: "max-titanium-multivitaminico-60caps",
    nome: "Multivitamínico 60 Cápsulas — Complexo B",
    marca: "Max Titanium",
    categoria: "Vitaminas & Saúde",
    descricao:
      "Suplemento vitamínico com vitaminas A, C, D, E e complexo B, além de minerais. Frasco com 60 cápsulas para uso diário junto às refeições.",
    preco: 54.9,
    imagem: "https://live.staticflickr.com/6060/6254362902_e67c4906e9_b.jpg",
    disponivel: true,
    ordem: 33,
  },
  {
    id: "growth-omega3-1000mg-120caps",
    nome: "Ômega 3 1000mg 120 Cápsulas",
    marca: "Growth",
    categoria: "Vitaminas & Saúde",
    descricao:
      "Suplemento alimentar de óleo de peixe rico em EPA e DHA, com 1000mg por cápsula. Frasco com 120 cápsulas de rápida absorção.",
    preco: 64.9,
    desconto: 12,
    imagem:
      "https://images.pexels.com/photos/16776311/pexels-photo-16776311.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    promocao: true,
    maisVendido: true,
    ordem: 34,
  },
  {
    id: "max-titanium-omega3-1000mg-100caps",
    nome: "Ômega 3 1000mg 100 Cápsulas",
    marca: "Max Titanium",
    categoria: "Vitaminas & Saúde",
    descricao:
      "Cápsulas de óleo de peixe com 1000mg, fonte de ácidos graxos poli-insaturados EPA e DHA. Suplemento alimentar em frasco com 100 cápsulas.",
    preco: 59.9,
    imagem: "https://live.staticflickr.com/7648/16354961934_e42d545915_b.jpg",
    disponivel: true,
    ordem: 35,
  },
  {
    id: "dux-omega3-1000mg-60caps",
    nome: "Ômega 3 1000mg 60 Cápsulas — Ultra",
    marca: "Dux Nutrition",
    categoria: "Vitaminas & Saúde",
    descricao:
      "Suplemento de óleo de peixe concentrado em EPA e DHA, em cápsulas de 1000mg. Frasco com 60 cápsulas, indicado para complementar a dieta diária.",
    preco: 49.9,
    imagem: "https://live.staticflickr.com/1920/45526079124_ae4d2d9fbf_b.jpg",
    disponivel: true,
    ordem: 36,
  },

  /* ============================ ACESSÓRIOS ============================ */
  {
    id: "growth-coqueteleira-500ml",
    nome: "Coqueteleira 500ml — Preta",
    marca: "Growth",
    categoria: "Acessórios",
    descricao:
      "Garrafa coqueteleira de 500ml com tampa de rosca e tela interna para facilitar a mistura de suplementos em pó. Livre de BPA, cor preta.",
    preco: 19.9,
    imagem:
      "https://images.pexels.com/photos/7965973/pexels-photo-7965973.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    ordem: 37,
  },
  {
    id: "max-titanium-coqueteleira-700ml",
    nome: "Coqueteleira 700ml com Divisória",
    marca: "Max Titanium",
    categoria: "Acessórios",
    descricao:
      "Coqueteleira de 700ml com compartimento inferior para armazenar suplementos e cápsulas, tampa vedada e bico dosador. Ideal para levar à academia.",
    preco: 34.9,
    desconto: 5,
    imagem:
      "https://images.pexels.com/photos/5327558/pexels-photo-5327558.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    promocao: true,
    ordem: 38,
  },
  {
    id: "growth-straps-levantamento",
    nome: "Straps de Levantamento — Algodão",
    marca: "Growth",
    categoria: "Acessórios",
    descricao:
      "Par de straps de levantamento em algodão reforçado, com enchimento nas costas das mãos para maior conforto e firmeza em exercícios de puxada e levantamento terra.",
    preco: 29.9,
    imagem:
      "https://images.pexels.com/photos/6572625/pexels-photo-6572625.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    ordem: 39,
  },
  {
    id: "dux-straps-couro",
    nome: "Straps de Levantamento — Couro",
    marca: "Dux Nutrition",
    categoria: "Acessórios",
    descricao:
      "Straps de couro legítimo com costura reforçada e acolchoamento interno, desenvolvidos para oferecer pegada segura em cargas elevadas. Par com 60cm de comprimento.",
    preco: 49.9,
    imagem:
      "https://images.pexels.com/photos/6572565/pexels-photo-6572565.jpeg?auto=compress&cs=tinysrgb&w=800",
    disponivel: true,
    ordem: 40,
  },
];
