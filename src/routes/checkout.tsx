import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { catalogQuery } from "@/lib/store-query";
import { whatsappLink } from "@/lib/whatsapp";
import { saveOrder } from "@/lib/orders.functions";
import {
  isSyntheticCustomerEmail,
  markGuestCartsConverted,
  markMyCartsConverted,
  saveMyProfile,
} from "@/lib/customers.functions";
import { isLocalCustomerId } from "@/lib/local-customer";
import { useCustomer } from "@/hooks/use-customer";
import { useAbandonedCartRecorder } from "@/hooks/use-abandoned-cart";
import { Button } from "@/components/ui/button";
import {
  ShieldCheck,
  ArrowLeft,
  Truck,
  CreditCard,
  QrCode,
  CheckCircle2,
  Lock,
  ShoppingBag,
  Copy,
  Check,
  Package,
  MapPin,
  MessageCircle,
  Clock3,
  Sparkles,
} from "lucide-react";
import { useVendorSite } from "@/lib/vendor-site-context";
import {
  cartFreightBreakdown,
  cartTotals,
  formatCartFreightInfo,
  itemUnitPrice,
} from "@/lib/shipping";
import { GoldLabsFreeShippingBar } from "@/components/store/free-shipping-banner";
import { vendorCartKey, vendorFreteKey } from "@/lib/vendor-scope";

export const Route = createFileRoute("/checkout")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  head: () => ({
    meta: [
      { title: "Checkout Seguro — Elite Fitness" },
      { name: "description", content: "Finalize seu pedido de forma rápida e segura." },
      { property: "og:title", content: "Checkout Seguro — Elite Fitness" },
      { property: "og:description", content: "Finalize seu pedido de forma rápida e segura." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: CheckoutPage,
});

const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

type ResumoPedido = {
  codigo: string;
  itens: { id: string; nome: string; imagem: string; quantidade: number; preco: number }[];
  subtotal: number;
  frete: number | null;
  seguro: number;
  total: number;
  pagamento: "pix" | "cartao";
  destinatario: string;
  telefone: string;
  email: string;
  endereco: string;
  numero: string;
  bairro: string;
  complemento: string;
  cidade: string;
  estado: string;
  cep: string;
  whatsappDestino: string;
  chavePix: string;
  nomeRecebedorPix: string;
  linkCartao: string;
  nomeLoja: string;
};

function maskCpf(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9, 11)}`;
}

function maskPhone(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 7) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7, 11)}`;
}

function maskCep(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 8);
  if (d.length <= 5) return d;
  return `${d.slice(0, 5)}-${d.slice(5, 8)}`;
}

export function CheckoutPage() {
  const navigate = useNavigate();
  const vendorSite = useVendorSite();
  const siteSlug = vendorSite?.slug ?? null;
  const vendedor = vendorSite?.vendedor ?? null;
  const basePath = siteSlug ? `/${siteSlug}` : "";
  const cartKey = vendorCartKey(siteSlug);
  const freteKey = vendorFreteKey(siteSlug);
  const salvarPedido = useServerFn(saveOrder);
  const salvarPerfil = useServerFn(saveMyProfile);
  const registrarCarrinho = useAbandonedCartRecorder();
  const converterCarrinho = useServerFn(markMyCartsConverted);
  const converterCarrinhoConvidado = useServerFn(markGuestCartsConverted);
  const { loading: authLoading, user, profile } = useCustomer();
  const { data } = useSuspenseQuery(catalogQuery);
  const STORE = data.settings;
  const PRODUTOS = data.products.map((p) => ({
    ...p,
    imagem: data.images[p.imagem] || p.imagem,
  }));

  const [cart, setCart] = useState<Record<string, number>>({});
  const [loaded, setLoaded] = useState(false);

  const whatsappDestino = (vendedor as any)?.whatsapp || STORE.whatsapp;
  const chavePix = (vendedor as any)?.chavePix || STORE.chavePix;
  const nomeRecebedorPix = (vendedor as any)?.nomeRecebedorPix || STORE.nomeRecebedorPix;
  const linkCartao = (vendedor as any)?.linkCartao ?? STORE.linkCartao;
  const nomeLoja = (vendedor as any)?.nome || STORE.nome;
  const vendedorId = (vendedor as any)?.id as string | undefined;
  const LOJA: any = vendedor
    ? {
        ...STORE,
        nome: nomeLoja,
        whatsapp: whatsappDestino,
        chavePix,
        nomeRecebedorPix,
        linkCartao,
        parcelasCartao: (vendedor as any)?.parcelasCartao ?? STORE.parcelasCartao,
      }
    : STORE;

  // Form states
  const [destinatario, setDestinatario] = useState("");
  const [cpf, setCpf] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");

  const [cep, setCep] = useState("");
  const [endereco, setEndereco] = useState("");
  const [numero, setNumero] = useState("");
  const [bairro, setBairro] = useState("");
  const [complemento, setComplemento] = useState("");
  const [cidade, setCidade] = useState("");
  const [estado, setEstado] = useState("");

  // Shipping
  const [freteValor, setFreteValor] = useState<number | null>(null);
  const [freteFallbackInfo, setFreteFallbackInfo] = useState<string | null>(null);
  const [freteErro, setFreteErro] = useState<string | null>(null);
  const [freteCarregando, setFreteCarregando] = useState(false);

  // Payment & Feedback
  const [pagamento, setPagamento] = useState<"pix" | "cartao">("pix");
  const [copiado, setCopiado] = useState(false);
  const [pixCopiadoFinal, setPixCopiadoFinal] = useState(false);
  const [resumoPedido, setResumoPedido] = useState<ResumoPedido | null>(null);
  const [tentouFinalizar, setTentouFinalizar] = useState(false);
  const [seguroAdicional, setSeguroAdicional] = useState(false);

  const numeroInputRef = useRef<HTMLInputElement>(null);
  const preencheuPerfil = useRef(false);
  const finalizandoRef = useRef(false);
  const cartTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (!authLoading && !user) {
      const redirect = siteSlug ? `/${siteSlug}/checkout` : "/checkout";
      navigate({ to: `${basePath}/conta` as any, search: { redirect } as any });
    }
  }, [authLoading, user, navigate, basePath, siteSlug]);

  useEffect(() => {
    if (!profile || preencheuPerfil.current) return;
    preencheuPerfil.current = true;
    setDestinatario(profile.nome);
    setTelefone(profile.whatsapp);
    setEmail(
      profile.email && !isSyntheticCustomerEmail(profile.email)
        ? profile.email
        : user?.email && !isSyntheticCustomerEmail(user.email)
          ? user.email
          : "",
    );
    setCpf(profile.cpf ?? "");
    if (profile.cep) {
      setCep(profile.cep);
      consultarCep(profile.cep);
    } else if (profile.estado) {
      const uf = profile.estado.trim().toUpperCase();
      const breakdown = cartFreightBreakdown(itens, uf, LOJA);
      setFreteValor(Math.max(breakdown.gold, breakdown.outros));
    }
    if (profile.endereco) setEndereco(profile.endereco);
    if (profile.numero) setNumero(profile.numero);
    if (profile.bairro) setBairro(profile.bairro);
    if (profile.complemento) setComplemento(profile.complemento);
    if (profile.cidade) setCidade(profile.cidade);
    if (profile.estado) setEstado(profile.estado);
  }, [profile, user]);

  // Carregar carrinho e frete do site atual
  useEffect(() => {
    try {
      const s = localStorage.getItem(cartKey);
      if (s) setCart(JSON.parse(s));
      else setCart({});
      const f = localStorage.getItem(freteKey) || localStorage.getItem("elite-frete");
      if (f) {
        const parsed = JSON.parse(f);
        if (parsed.cep) setCep(parsed.cep);
        else if (!profile?.cep) setCep("");
        if (typeof parsed.valor === "number") setFreteValor(parsed.valor);
        else setFreteValor(null);
        if (parsed.info) setFreteFallbackInfo(parsed.info);
        else setFreteFallbackInfo(null);
      } else {
        if (!profile?.cep) setCep("");
        setFreteValor(null);
        setFreteFallbackInfo(null);
      }
    } catch {
      // ignore
    }
    setLoaded(true);
  }, [cartKey, freteKey]);

  // Salvar alterações no carrinho
  useEffect(() => {
    if (loaded) {
      localStorage.setItem(cartKey, JSON.stringify(cart));
    }
  }, [cart, loaded, cartKey]);

  const itens = useMemo(() => {
    return Object.entries(cart).flatMap(([id, q]) => {
      const p = PRODUTOS.find((x) => x.id === id);
      return p && p.disponivel ? [{ p, q }] : [];
    });
  }, [cart, PRODUTOS]);

  const totaisCarrinho = cartTotals(itens, LOJA);
  const subtotal = totaisCarrinho.subtotal;
  const isFreteGratis = totaisCarrinho.isFreteGratis;
  const ufAtual = estado.trim().toUpperCase();
  const temUf = ufAtual.length === 2;
  const freteBreak = temUf ? cartFreightBreakdown(itens, ufAtual, LOJA) : null;
  const valorFreteEfetivo = isFreteGratis
    ? 0
    : freteBreak
      ? freteBreak.total
      : freteValor;
  const freteInfo =
    freteErro ??
    formatCartFreightInfo({
      local: cidade && temUf ? `${cidade}/${ufAtual}` : undefined,
      uf: ufAtual,
      isFreteGratis,
      valorFrete: valorFreteEfetivo,
      fallbackInfo: freteFallbackInfo,
      brl,
    });
  const valorSeguro = seguroAdicional ? subtotal * 0.3 : 0;
  const totalGeral = subtotal + (valorFreteEfetivo ?? 0) + valorSeguro;

  useEffect(() => {
    if (!user || !profile || !itens.length || finalizandoRef.current) return;
    if (cartTimerRef.current) window.clearTimeout(cartTimerRef.current);
    cartTimerRef.current = window.setTimeout(() => {
      cartTimerRef.current = null;
      void registrarCarrinho(
        {
          itens: itens.map(({ p, q }) => ({
            id: p.id,
            nome: p.nome,
            quantidade: q,
            preco: itemUnitPrice(p, itens, LOJA),
          })),
          total: totalGeral,
          ...(vendedorId ? { vendedor_id: vendedorId } : {}),
        },
        { user, profile },
      ).catch(() => undefined);
    }, 900);
    return () => {
      if (cartTimerRef.current) window.clearTimeout(cartTimerRef.current);
      cartTimerRef.current = null;
    };
  }, [user, profile, itens, totalGeral, registrarCarrinho, vendedorId]);

  const consultarCep = async (cepInput = cep) => {
    const cleanCep = cepInput.replace(/\D/g, "");
    if (cleanCep.length !== 8) return;
    setFreteCarregando(true);
    setFreteErro("Buscando CEP...");
    try {
      const resp = await fetch(`https://viacep.com.br/ws/${cleanCep}/json/`);
      const d = await resp.json();
      if (d.erro) {
        // Fallback para estado se já preenchido ou frete padrão
        const ufFallback = (estado || "").trim().toUpperCase();
        const breakdown = cartFreightBreakdown(itens, ufFallback, LOJA);
        const vBase = Math.max(breakdown.gold, breakdown.outros);
        setFreteValor(vBase);
        setFreteErro(
          ufFallback ? null : "CEP não encontrado. Frete calculado pela taxa padrão.",
        );
        return;
      }

      // Preenche os campos do endereço automaticamente (se vazios ou novos)
      if (d.logradouro) setEndereco(d.logradouro);
      if (d.bairro) setBairro(d.bairro);
      if (d.localidade) setCidade(d.localidade);
      if (d.uf) setEstado(d.uf.toUpperCase());

      // Calcula o frete para a UF
      const ufRetornada = (d.uf || estado || "").toUpperCase();
      const breakdown = cartFreightBreakdown(itens, ufRetornada, LOJA);
      const vBase = Math.max(breakdown.gold, breakdown.outros);
      setFreteValor(vBase);
      setFreteErro(null);
      const cidadeUf = d.localidade && ufRetornada ? `${d.localidade}/${ufRetornada}` : ufRetornada;
      const msgInfo =
        formatCartFreightInfo({
          local: cidadeUf,
          uf: ufRetornada,
          isFreteGratis: breakdown.isFreteGratis,
          valorFrete: breakdown.total,
          brl,
        }) ?? `${cidadeUf}: ${brl(breakdown.total)}`;
      setFreteFallbackInfo(msgInfo);

      // Salva no localStorage para consistência total entre as abas e checkout
      const payload = JSON.stringify({
        cep: maskCep(cleanCep),
        uf: ufRetornada,
        local: cidadeUf,
        valor: vBase,
        info: msgInfo,
      });
      try {
        localStorage.setItem(freteKey, payload);
        localStorage.setItem("elite-frete", payload);
      } catch {
        // ignore
      }

      // Foca automaticamente no campo de número
      setTimeout(() => {
        numeroInputRef.current?.focus();
      }, 100);
    } catch {
      // Fallback em caso de erro de rede na API ViaCEP
      const ufFallback = (estado || "").trim().toUpperCase();
      const breakdown = cartFreightBreakdown(itens, ufFallback, LOJA);
      const vBase = Math.max(breakdown.gold, breakdown.outros);
      setFreteValor(vBase);
      setFreteErro(ufFallback ? null : `Frete calculado: ${brl(breakdown.total)}`);
    } finally {
      setFreteCarregando(false);
    }
  };

  // Sempre que o CEP atingir 8 dígitos, consulta e calcula o frete imediatamente
  useEffect(() => {
    const clean = cep.replace(/\D/g, "");
    if (clean.length === 8) {
      consultarCep(clean);
    }
  }, [cep]);

  // Se o estado tiver 2 letras e freteValor ainda estiver nulo, calcula imediatamente pelo estado
  useEffect(() => {
    const uf = estado.trim().toUpperCase();
    if (uf.length === 2 && freteValor === null) {
      const breakdown = cartFreightBreakdown(itens, uf, LOJA);
      setFreteValor(Math.max(breakdown.gold, breakdown.outros));
    }
  }, [estado, freteValor, LOJA, itens]);

  const alterarQtd = (id: string, delta: number) => {
    setCart((prev) => {
      const q = (prev[id] ?? 0) + delta;
      const { [id]: _, ...rest } = prev;
      return q > 0 ? { ...rest, [id]: q } : rest;
    });
  };

  const copiarPix = () => {
    navigator.clipboard.writeText(chavePix);
    setCopiado(true);
    setTimeout(() => setCopiado(false), 3000);
  };

  const copiarPixFinal = () => {
    navigator.clipboard.writeText((resumoPedido?.chavePix ?? chavePix) || "");
    setPixCopiadoFinal(true);
    setTimeout(() => setPixCopiadoFinal(false), 3000);
  };

  // Validação dos campos obrigatórios
  const isNomeValido = destinatario.trim().length >= 2;
  const isCpfValido = cpf.replace(/\D/g, "").length === 11;
  const isTelefoneValido = telefone.replace(/\D/g, "").length >= 10;
  const isCepValido = cep.replace(/\D/g, "").length === 8;
  const isEnderecoValido = endereco.trim().length >= 2;
  const isNumeroValido = numero.trim().length >= 1;
  const isBairroValido = bairro.trim().length >= 1;
  const isCidadeValido = cidade.trim().length >= 2;
  const isEstadoValido = estado.trim().length === 2;

  const formValido =
    isNomeValido &&
    isCpfValido &&
    isTelefoneValido &&
    isCepValido &&
    isEnderecoValido &&
    isNumeroValido &&
    isBairroValido &&
    isCidadeValido &&
    isEstadoValido &&
    itens.length > 0;

  const finalizarPedido = () => {
    setTentouFinalizar(true);
    if (!formValido) {
      setTimeout(() => {
        const primeiroInvalido = document.querySelector(".campo-invalido");
        primeiroInvalido?.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 50);
      return;
    }
    finalizandoRef.current = true;
    if (cartTimerRef.current) {
      window.clearTimeout(cartTimerRef.current);
      cartTimerRef.current = null;
    }

    const dataAtual = new Date();
    const dataFormatada = dataAtual.toLocaleDateString("pt-BR");

    const formatMoeda = (v: number) => `R$${v.toFixed(2).replace(".", ",")}`;

    const freteTexto =
      valorFreteEfetivo === null
        ? "TRANSPORTADORA - A CALCULAR"
        : valorFreteEfetivo === 0
          ? "TRANSPORTADORA - GRÁTIS"
          : `TRANSPORTADORA - ${formatMoeda(valorFreteEfetivo)}`;

    const linhasPedido = itens
      .map((i) => {
        const marca = (i.p.marca || "").trim();
        return `${i.q} ${i.p.nome.toUpperCase()}${marca ? `\n${marca.toUpperCase()}` : ""}\n${formatMoeda(itemUnitPrice(i.p, itens, LOJA) * i.q)}`;
      })
      .join("\n");

    const comanda = [
      `DESTINATÁRIO: ${destinatario.trim().toUpperCase()}`,
      `CPF: ${cpf.toUpperCase()}`,
      `TELEFONE: ${telefone.toUpperCase()}`,
      ...(email.trim() ? [`E-MAIL: ${email.trim().toUpperCase()}`] : []),
      `ENDEREÇO: ${endereco.trim().toUpperCase()}`,
      `NÚMERO: ${numero.trim().toUpperCase()}`,
      `BAIRRO: ${bairro.trim().toUpperCase()}`,
      `COMPLEMENTO: ${complemento.trim().toUpperCase()}`,
      `CIDADE: ${cidade.trim().toUpperCase()}`,
      `ESTADO: ${estado.trim().toUpperCase()}`,
      `CEP: ${cep.toUpperCase()}`,
      `FRETE: ${freteTexto}`,
      ...(valorSeguro > 0 ? [`SEGURO ADICIONAL (30%): ${formatMoeda(valorSeguro)}`] : []),
      `DATA: ${dataFormatada}`,
      `PEDIDO:`,
      linhasPedido,
      `TOTAL: ${formatMoeda(totalGeral)}`,
    ].join("\n");

    const idPedido = crypto.randomUUID();
    const codigoPedido = idPedido.slice(0, 8).toUpperCase();

    setResumoPedido({
      codigo: codigoPedido,
      itens: itens.map((i) => ({
        id: i.p.id,
        nome: i.p.nome,
        imagem: i.p.imagem,
        quantidade: i.q,
        preco: itemUnitPrice(i.p, itens, LOJA),
      })),
      subtotal,
      frete: valorFreteEfetivo,
      seguro: valorSeguro,
      total: totalGeral,
      pagamento,
      destinatario: destinatario.trim(),
      telefone,
      email: email.trim(),
      endereco: endereco.trim(),
      numero: numero.trim(),
      bairro: bairro.trim(),
      complemento: complemento.trim(),
      cidade: cidade.trim(),
      estado: estado.toUpperCase(),
      cep,
      whatsappDestino,
      chavePix,
      nomeRecebedorPix,
      linkCartao,
      nomeLoja,
    });

    // Abrir o WhatsApp da loja com a notificação do pedido
    window.open(whatsappLink(whatsappDestino, comanda), "_blank");

    // Se escolheu cartão e houver link configurado
    if (pagamento === "cartao" && linkCartao) {
      window.open(linkCartao, "_blank");
    }

    // Atualiza o cadastro e registra o pedido em sequência para evitar
    // conflitos de revisão no armazenamento da loja.
    void (async () => {
      try {
        await salvarPerfil({
          data: {
            nome: destinatario.trim(),
            whatsapp: telefone,
            cpf,
            cep,
            endereco: endereco.trim(),
            numero: numero.trim(),
            bairro: bairro.trim(),
            complemento: complemento.trim(),
            cidade: cidade.trim(),
            estado: estado.toUpperCase(),
          },
        });
      } catch {
        // A compra segue normalmente mesmo se o cadastro não puder ser atualizado.
      }

      try {
        await salvarPedido({
          data: {
            id: idPedido,
            comanda,
            destinatario: destinatario.trim(),
            cpf,
            telefone,
            email: email.trim(),
            cep,
            endereco: endereco.trim(),
            numero: numero.trim(),
            bairro: bairro.trim(),
            complemento: complemento.trim(),
            cidade: cidade.trim(),
            estado: estado.toUpperCase(),
            pagamento,
            frete: valorFreteEfetivo ?? 0,
            total: totalGeral,
            ...(vendedorId ? { vendedor_id: vendedorId } : {}),
            itens: itens.map((i) => ({
              id: i.p.id,
              nome: i.p.nome,
              quantidade: i.q,
              preco: itemUnitPrice(i.p, itens, LOJA),
            })),
          },
        });
      } catch {
        // O pedido continua disponível pelo WhatsApp mesmo se o registro falhar.
      }

      try {
        const localCustomerId = user && isLocalCustomerId(user.id) ? user.id : null;
        if (localCustomerId) {
          await converterCarrinhoConvidado({
            data: {
              local_id: localCustomerId,
              ...(vendedorId ? { vendedor_id: vendedorId } : {}),
            },
          });
        } else {
          await converterCarrinho(
            vendedorId ? ({ data: { vendedor_id: vendedorId } } as any) : (undefined as any),
          );
        }
      } catch {
        // best-effort
      }
    })();

    // Limpar o carrinho
    localStorage.removeItem(cartKey);
    localStorage.removeItem(freteKey);
    setCart({});
  };

  if (!loaded || authLoading) return null;
  if (!user) return null;

  if (resumoPedido) {
    const pedido = resumoPedido;
    const primeiroNome = pedido.destinatario.split(" ")[0] || pedido.destinatario;
    const freteTexto =
      pedido.frete === null ? "A calcular" : pedido.frete === 0 ? "Grátis" : brl(pedido.frete);
    const etapas = [
      {
        titulo: "Pedido confirmado",
        detalhe: "Recebemos seus dados",
        icon: CheckCircle2,
        ativo: true,
        concluido: true,
      },
      {
        titulo: pedido.pagamento === "pix" ? "Pagamento via Pix" : "Pagamento no cartão",
        detalhe: "Aguardando confirmação",
        icon: Clock3,
        ativo: true,
        concluido: false,
      },
      {
        titulo: "Preparação e envio",
        detalhe: LOJA.prazoEnvio,
        icon: Package,
        ativo: false,
        concluido: false,
      },
    ];

    return (
      <div className={`min-h-screen bg-background font-sans text-foreground theme-${LOJA.tema}`}>
        <header className="border-b border-border bg-card/90 py-4 backdrop-blur">
          <div className="mx-auto flex max-w-4xl items-center justify-between px-4">
            <Link to={(basePath || "/") as any} className="flex items-center gap-2">
              {LOJA.logo && (
                <img
                  src={data.images[LOJA.logo] || LOJA.logo}
                  alt={LOJA.nome}
                  className="size-8 object-contain"
                />
              )}
              <span className="font-display text-2xl font-bold tracking-wide text-gold">
                {LOJA.nome.toUpperCase()}
              </span>
            </Link>
            <div className="flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              <ShieldCheck className="size-3.5" />
              <span>Compra protegida</span>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
          {/* Hero de confirmação */}
          <section className="relative overflow-hidden rounded-3xl border border-primary/30 bg-card p-6 text-center shadow-gold sm:p-10">
            <div className="pointer-events-none absolute -top-28 left-1/2 size-72 -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />
            <div className="relative">
              <div className="mx-auto flex size-20 items-center justify-center rounded-full bg-primary/10 ring-1 ring-primary/40">
                <CheckCircle2 className="size-11 text-primary" />
              </div>
              <p className="mt-6 inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.28em] text-primary">
                <Sparkles className="size-3.5" /> Pedido recebido
              </p>
              <h1 className="mt-2 font-display text-3xl font-bold sm:text-4xl">
                Obrigado, {primeiroNome}!
              </h1>
              <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-muted-foreground">
                Seu pedido foi registrado com sucesso e já está com nossa equipe. Agora é só
                concluir o pagamento e enviar o comprovante no WhatsApp para liberarmos o envio.
              </p>
              <div className="mt-6 inline-flex flex-wrap items-center justify-center gap-x-3 gap-y-1 rounded-full border border-border bg-background/70 px-4 py-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Código do pedido
                </span>
                <span className="font-mono text-sm font-extrabold tracking-wider text-primary">
                  #{pedido.codigo}
                </span>
              </div>
            </div>
          </section>

          {/* Linha do tempo */}
          <section className="mt-4 grid gap-3 sm:grid-cols-3">
            {etapas.map((etapa) => {
              const Icone = etapa.icon;
              return (
                <div
                  key={etapa.titulo}
                  className={`flex items-start gap-3 rounded-2xl border p-4 transition ${
                    etapa.ativo
                      ? "border-primary/40 bg-primary/5"
                      : "border-border bg-card/60 opacity-70"
                  }`}
                >
                  <span
                    className={`flex size-9 shrink-0 items-center justify-center rounded-full ${
                      etapa.ativo
                        ? "bg-primary/15 text-primary"
                        : "bg-secondary text-muted-foreground"
                    }`}
                  >
                    <Icone className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold leading-tight">{etapa.titulo}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{etapa.detalhe}</p>
                  </div>
                </div>
              );
            })}
          </section>

          <div className="mt-4 grid gap-4 lg:grid-cols-5">
            {/* Resumo dos itens */}
            <section className="rounded-2xl border border-border bg-card p-5 sm:p-6 lg:col-span-3">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="font-display text-lg font-bold">Resumo do pedido</h2>
                <span className="text-xs font-semibold text-muted-foreground">
                  {pedido.itens.reduce((s, i) => s + i.quantidade, 0)} item(ns)
                </span>
              </div>

              <div className="mt-4 space-y-3">
                {pedido.itens.map((item) => (
                  <div key={item.id} className="flex items-center gap-3">
                    <img
                      src={item.imagem}
                      alt={item.nome}
                      className="size-14 rounded-lg object-cover ring-1 ring-border"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{item.nome}</p>
                      <p className="text-xs text-muted-foreground">
                        {item.quantidade}x {brl(item.preco)}
                      </p>
                    </div>
                    <span className="text-sm font-bold text-primary">
                      {brl(item.preco * item.quantidade)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-5 space-y-2 border-t border-border pt-4 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="font-semibold text-foreground">{brl(pedido.subtotal)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>Frete</span>
                  <span
                    className={`font-semibold ${
                      pedido.frete === 0 ? "text-primary" : "text-foreground"
                    }`}
                  >
                    {freteTexto}
                  </span>
                </div>
                {pedido.seguro > 0 && (
                  <div className="flex justify-between text-muted-foreground">
                    <span>Seguro adicional</span>
                    <span className="font-semibold text-foreground">{brl(pedido.seguro)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between border-t border-border pt-3">
                  <span className="text-sm font-bold">Total</span>
                  <span className="font-display text-2xl font-extrabold text-primary">
                    {brl(pedido.total)}
                  </span>
                </div>
              </div>
            </section>

            <div className="space-y-4 lg:col-span-2">
              {/* Pagamento */}
              <section className="rounded-2xl border border-primary/30 bg-card p-5">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                  {pedido.pagamento === "pix" ? (
                    <QrCode className="size-4 text-primary" />
                  ) : (
                    <CreditCard className="size-4 text-primary" />
                  )}
                  {pedido.pagamento === "pix" ? "Pagamento via Pix" : "Pagamento no cartão"}
                </h2>

                {pedido.pagamento === "pix" ? (
                  <>
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      Pague <strong className="text-foreground">{brl(pedido.total)}</strong> na
                      chave Pix abaixo e envie o comprovante no WhatsApp.
                    </p>
                    <div className="mt-3 rounded-xl border border-border bg-background/70 p-3">
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {resumoPedido?.nomeRecebedorPix ?? nomeRecebedorPix}
                      </p>
                      <p className="mt-1 break-all font-mono text-xs font-bold text-foreground">
                        {resumoPedido?.chavePix ?? chavePix}
                      </p>
                    </div>
                    <Button
                      type="button"
                      onClick={copiarPixFinal}
                      className="mt-3 w-full rounded-xl bg-secondary text-xs font-bold hover:bg-accent"
                    >
                      {pixCopiadoFinal ? (
                        <>
                          <Check className="size-3.5" /> Chave copiada!
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5" /> Copiar chave Pix
                        </>
                      )}
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      Conclua o pagamento de{" "}
                      <strong className="text-foreground">{brl(pedido.total)}</strong> no cartão em
                      até {LOJA.parcelasCartao}x e envie o comprovante no WhatsApp.
                    </p>
                    {(resumoPedido?.linkCartao ?? linkCartao) ? (
                      <a
                        href={resumoPedido?.linkCartao ?? linkCartao}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-secondary px-4 py-2.5 text-xs font-bold text-foreground hover:bg-accent"
                      >
                        <CreditCard className="size-3.5" /> Abrir pagamento seguro
                      </a>
                    ) : (
                      <p className="mt-3 rounded-xl border border-border bg-background/70 p-3 text-xs text-muted-foreground">
                        O link de pagamento será enviado pela nossa equipe no WhatsApp.
                      </p>
                    )}
                  </>
                )}
              </section>

              {/* Entrega */}
              <section className="rounded-2xl border border-border bg-card p-5">
                <h2 className="flex items-center gap-2 font-display text-lg font-bold">
                  <MapPin className="size-4 text-primary" /> Entrega
                </h2>
                <div className="mt-3 space-y-1 text-xs leading-relaxed text-muted-foreground">
                  <p className="font-semibold text-foreground">{pedido.destinatario}</p>
                  <p>
                    {pedido.endereco}, {pedido.numero}
                    {pedido.complemento ? ` — ${pedido.complemento}` : ""}
                  </p>
                  <p>
                    {pedido.bairro} · {pedido.cidade}/{pedido.estado}
                  </p>
                  <p>CEP {pedido.cep}</p>
                  <p className="pt-1">Telefone: {pedido.telefone}</p>
                </div>
              </section>
            </div>
          </div>

          {/* Ações */}
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <a
              href={whatsappLink(resumoPedido?.whatsappDestino || whatsappDestino)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gold px-6 py-3.5 text-sm font-extrabold text-primary-foreground shadow-gold transition hover:opacity-95"
            >
              <MessageCircle className="size-4" /> Enviar comprovante no WhatsApp
            </a>
            <Link
              to={(basePath || "/") as any}
              className="inline-flex flex-1 items-center justify-center rounded-xl border border-border px-6 py-3.5 text-sm font-semibold text-muted-foreground transition hover:bg-secondary"
            >
              Continuar comprando
            </Link>
          </div>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Precisa de ajuda? Fale com a gente no WhatsApp informando o código{" "}
            <span className="font-mono font-bold text-foreground">#{pedido.codigo}</span>.
          </p>
        </main>
      </div>
    );
  }

  if (itens.length === 0) {
    return (
      <div className={`min-h-screen bg-background font-sans text-foreground theme-${LOJA.tema}`}>
        <header className="border-b border-border bg-card/90 py-4 backdrop-blur">
          <div className="mx-auto flex max-w-5xl items-center justify-between px-4">
            <Link
              to={(basePath || "/") as any}
              className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="size-4" /> Voltar à loja
            </Link>
            <span className="font-display text-2xl font-bold tracking-wide text-gold">
              {LOJA.nome.toUpperCase()}
            </span>
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Lock className="size-3.5 text-primary" /> Checkout Seguro
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-md px-4 py-20 text-center">
          <ShoppingBag className="mx-auto size-16 text-muted-foreground/40" />
          <h1 className="mt-4 font-display text-2xl font-bold">Seu carrinho está vazio</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Adicione produtos ao seu carrinho na loja antes de finalizar o pedido.
          </p>
          <div className="mt-6">
            <Link
              to={(basePath || "/") as any}
              className="inline-flex items-center justify-center rounded-xl bg-gold px-6 py-3 text-sm font-bold text-primary-foreground shadow-gold"
            >
              Explorar Produtos
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className={`min-h-screen bg-background font-sans text-foreground theme-${LOJA.tema}`}>
      {/* Header Premium do Checkout */}
      <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
          <Link
            to={(basePath || "/") as any}
            className="flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
          >
            <ArrowLeft className="size-4" />
            <span className="hidden sm:inline">Voltar à loja</span>
          </Link>

          <div className="flex items-center gap-2">
            {LOJA.logo && (
              <img
                src={data.images[LOJA.logo] || LOJA.logo}
                alt={LOJA.nome}
                className="size-8 object-contain"
              />
            )}
            <span className="font-display text-xl font-bold tracking-wide text-gold sm:text-2xl">
              {LOJA.nome.toUpperCase()}
            </span>
          </div>

          <div className="flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
            <Lock className="size-3.5" />
            <span>Seguro</span>
          </div>
        </div>
      </header>

      {/* Conteúdo Principal: 2 Colunas */}
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          {/* Coluna Esquerda: Formulários */}
          <div className="space-y-6 lg:col-span-7">
            {/* Bloco 1: Dados do Destinatário */}
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-border pb-3">
                <span className="flex size-7 items-center justify-center rounded-full bg-gold text-xs font-extrabold text-primary-foreground">
                  1
                </span>
                <h2 className="font-display text-xl font-bold">Dados do Destinatário</h2>
              </div>

              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <span>Nome Completo</span>
                    {tentouFinalizar && !isNomeValido && (
                      <span className="text-destructive font-black text-sm">*</span>
                    )}
                  </label>
                  <input
                    value={destinatario}
                    onChange={(e) => setDestinatario(e.target.value)}
                    placeholder="Digite seu nome completo"
                    className={`mt-1.5 h-12 w-full rounded-xl border bg-background px-4 text-sm outline-none transition ${
                      tentouFinalizar && !isNomeValido
                        ? "border-destructive campo-invalido focus:border-destructive"
                        : "border-input focus:border-ring"
                    }`}
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <span>CPF</span>
                    {tentouFinalizar && !isCpfValido && (
                      <span className="text-destructive font-black text-sm">*</span>
                    )}
                  </label>
                  <input
                    value={cpf}
                    onChange={(e) => setCpf(maskCpf(e.target.value))}
                    inputMode="numeric"
                    maxLength={14}
                    placeholder="000.000.000-00"
                    className={`mt-1.5 h-12 w-full rounded-xl border bg-background px-4 text-sm outline-none transition ${
                      tentouFinalizar && !isCpfValido
                        ? "border-destructive campo-invalido focus:border-destructive"
                        : "border-input focus:border-ring"
                    }`}
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <span>Telefone / WhatsApp</span>
                    {tentouFinalizar && !isTelefoneValido && (
                      <span className="text-destructive font-black text-sm">*</span>
                    )}
                  </label>
                  <input
                    value={telefone}
                    onChange={(e) => setTelefone(maskPhone(e.target.value))}
                    type="tel"
                    inputMode="tel"
                    maxLength={15}
                    placeholder="(00) 00000-0000"
                    className={`mt-1.5 h-12 w-full rounded-xl border bg-background px-4 text-sm outline-none transition ${
                      tentouFinalizar && !isTelefoneValido
                        ? "border-destructive campo-invalido focus:border-destructive"
                        : "border-input focus:border-ring"
                    }`}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                    <span>E-mail (opcional)</span>
                  </label>
                  <input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    type="email"
                    placeholder="seuemail@exemplo.com"
                    className="mt-1.5 h-12 w-full rounded-xl border border-input bg-background px-4 text-sm outline-none transition focus:border-ring"
                  />
                </div>
              </div>
            </section>

            {/* Bloco 2: Endereço de Entrega */}
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-border pb-3">
                <span className="flex size-7 items-center justify-center rounded-full bg-gold text-xs font-extrabold text-primary-foreground">
                  2
                </span>
                <h2 className="font-display text-xl font-bold">Endereço de Entrega</h2>
              </div>

              <div className="mt-4 space-y-4">
                {/* Campo CEP com busca */}
                <div>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <span>CEP</span>
                      {tentouFinalizar && !isCepValido && (
                        <span className="text-destructive font-black text-sm">*</span>
                      )}
                    </label>
                    <a
                      href="https://buscacepinter.correios.com.br/app/endereco/index.php"
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs text-primary underline"
                    >
                      Não sei meu CEP
                    </a>
                  </div>

                  <div className="mt-1.5 flex gap-2">
                    <input
                      value={cep}
                      onChange={(e) => {
                        const masked = maskCep(e.target.value);
                        setCep(masked);
                        if (masked.replace(/\D/g, "").length === 8) {
                          consultarCep(masked);
                        }
                      }}
                      inputMode="numeric"
                      maxLength={9}
                      placeholder="00000-000"
                      className={`h-12 w-44 rounded-xl border bg-background px-4 text-sm outline-none transition ${
                        tentouFinalizar && !isCepValido
                          ? "border-destructive campo-invalido focus:border-destructive"
                          : "border-input focus:border-ring"
                      }`}
                    />
                    <Button
                      type="button"
                      disabled={cep.replace(/\D/g, "").length !== 8 || freteCarregando}
                      onClick={() => consultarCep(cep)}
                      className="h-12 rounded-xl bg-secondary px-5 text-xs font-bold hover:bg-accent"
                    >
                      {freteCarregando ? "Buscando..." : "Buscar CEP"}
                    </Button>
                  </div>

                  {freteInfo && (
                    <p
                      className={`mt-2 flex items-center gap-1.5 text-xs font-semibold ${
                        valorFreteEfetivo === 0 ? "text-primary" : "text-muted-foreground"
                      }`}
                    >
                      <Truck className="size-3.5" />
                      {freteInfo}
                    </p>
                  )}
                </div>

                {/* Campos do Endereço (editáveis pelo cliente a qualquer momento) */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-6">
                  <div className="sm:col-span-4">
                    <label className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <span>Endereço (Rua, Avenida, Alameda)</span>
                      {tentouFinalizar && !isEnderecoValido && (
                        <span className="text-destructive font-black text-sm">*</span>
                      )}
                    </label>
                    <input
                      value={endereco}
                      onChange={(e) => setEndereco(e.target.value)}
                      placeholder="Ex: Rua das Flores"
                      className={`mt-1.5 h-12 w-full rounded-xl border bg-background px-4 text-sm outline-none transition ${
                        tentouFinalizar && !isEnderecoValido
                          ? "border-destructive campo-invalido focus:border-destructive"
                          : "border-input focus:border-ring"
                      }`}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <span>Número</span>
                      {tentouFinalizar && !isNumeroValido && (
                        <span className="text-destructive font-black text-sm">*</span>
                      )}
                    </label>
                    <input
                      ref={numeroInputRef}
                      value={numero}
                      onChange={(e) => setNumero(e.target.value)}
                      placeholder="Nº da casa/prédio"
                      className={`mt-1.5 h-12 w-full rounded-xl border bg-background px-4 text-sm outline-none transition ${
                        tentouFinalizar && !isNumeroValido
                          ? "border-destructive campo-invalido focus:border-destructive"
                          : "border-input focus:border-ring"
                      }`}
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <span>Bairro</span>
                      {tentouFinalizar && !isBairroValido && (
                        <span className="text-destructive font-black text-sm">*</span>
                      )}
                    </label>
                    <input
                      value={bairro}
                      onChange={(e) => setBairro(e.target.value)}
                      placeholder="Ex: Centro"
                      className={`mt-1.5 h-12 w-full rounded-xl border bg-background px-4 text-sm outline-none transition ${
                        tentouFinalizar && !isBairroValido
                          ? "border-destructive campo-invalido focus:border-destructive"
                          : "border-input focus:border-ring"
                      }`}
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Complemento (Opcional)
                    </label>
                    <input
                      value={complemento}
                      onChange={(e) => setComplemento(e.target.value)}
                      placeholder="Apto 102, Bloco B, etc."
                      className="mt-1.5 h-12 w-full rounded-xl border border-input bg-background px-4 text-sm outline-none focus:border-ring"
                    />
                  </div>

                  <div className="sm:col-span-4">
                    <label className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <span>Cidade</span>
                      {tentouFinalizar && !isCidadeValido && (
                        <span className="text-destructive font-black text-sm">*</span>
                      )}
                    </label>
                    <input
                      value={cidade}
                      onChange={(e) => setCidade(e.target.value)}
                      placeholder="Ex: São Paulo"
                      className={`mt-1.5 h-12 w-full rounded-xl border bg-background px-4 text-sm outline-none transition ${
                        tentouFinalizar && !isCidadeValido
                          ? "border-destructive campo-invalido focus:border-destructive"
                          : "border-input focus:border-ring"
                      }`}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      <span>Estado (UF)</span>
                      {tentouFinalizar && !isEstadoValido && (
                        <span className="text-destructive font-black text-sm">*</span>
                      )}
                    </label>
                    <input
                      value={estado}
                      onChange={(e) => setEstado(e.target.value.toUpperCase().slice(0, 2))}
                      maxLength={2}
                      placeholder="SP"
                      className={`mt-1.5 h-12 w-full rounded-xl border bg-background px-4 text-sm uppercase outline-none transition ${
                        tentouFinalizar && !isEstadoValido
                          ? "border-destructive campo-invalido focus:border-destructive"
                          : "border-input focus:border-ring"
                      }`}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Bloco 3: Forma de Pagamento */}
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex items-center gap-2.5 border-b border-border pb-3">
                <span className="flex size-7 items-center justify-center rounded-full bg-gold text-xs font-extrabold text-primary-foreground">
                  3
                </span>
                <h2 className="font-display text-xl font-bold">Forma de Pagamento</h2>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPagamento("pix")}
                  className={`flex flex-col items-center justify-center rounded-xl border p-4 text-center transition ${
                    pagamento === "pix"
                      ? "border-primary bg-primary/10 text-primary shadow-sm"
                      : "border-border bg-background text-muted-foreground hover:border-primary/50"
                  }`}
                >
                  <QrCode className="size-6" />
                  <span className="mt-2 text-sm font-bold">Pix</span>
                  <span className="text-[11px] text-primary">Aprovação imediata</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPagamento("cartao")}
                  className={`flex flex-col items-center justify-center rounded-xl border p-4 text-center transition ${
                    pagamento === "cartao"
                      ? "border-primary bg-primary/10 text-primary shadow-sm"
                      : "border-border bg-background text-muted-foreground hover:border-primary/50"
                  }`}
                >
                  <CreditCard className="size-6" />
                  <span className="mt-2 text-sm font-bold">Cartão de Crédito</span>
                  <span className="text-[11px] text-muted-foreground">
                    Em até {LOJA.parcelasCartao}x
                  </span>
                </button>
              </div>

              {pagamento === "pix" ? (
                <div className="mt-4 rounded-xl border border-primary/40 bg-accent/40 p-4 text-sm">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-muted-foreground">
                        Beneficiário:{" "}
                        <strong className="text-foreground">{nomeRecebedorPix}</strong>
                      </p>
                      <p className="mt-1 font-mono text-xs font-bold text-foreground break-all">
                        {chavePix}
                      </p>
                    </div>
                    <Button
                      type="button"
                      onClick={copiarPix}
                      className="ml-2 flex shrink-0 items-center gap-1.5 rounded-lg bg-gold px-3 py-2 text-xs font-bold text-primary-foreground"
                    >
                      {copiado ? (
                        <>
                          <Check className="size-3.5" /> Copiado!
                        </>
                      ) : (
                        <>
                          <Copy className="size-3.5" /> Copiar Pix
                        </>
                      )}
                    </Button>
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Ao clicar em finalizar, sua comanda será gerada e enviada diretamente para o
                    nosso WhatsApp para envio imediato.
                  </p>
                </div>
              ) : (
                <div className="mt-4 rounded-xl border border-border bg-secondary/40 p-4 text-xs text-muted-foreground">
                  <p className="font-semibold text-foreground">Pagamento no Cartão</p>
                  <p className="mt-1">
                    {linkCartao
                      ? "Você será redirecionado para a plataforma de pagamento com link seguro e sua comanda será enviada no WhatsApp."
                      : "Ao finalizar a compra, enviaremos o link de pagamento por cartão diretamente no seu WhatsApp."}
                  </p>
                </div>
              )}
            </section>
          </div>

          {/* Coluna Direita: Resumo do Pedido (Sticky) */}
          <div className="lg:col-span-5">
            <aside className="sticky top-20 rounded-2xl border border-border bg-card p-5 shadow-lg sm:p-6">
              <h2 className="font-display text-xl font-bold">Resumo da Compra</h2>

              {/* Lista dos Produtos */}
              <div className="mt-4 max-h-72 space-y-3 overflow-y-auto pr-1">
                {itens.map(({ p, q }) => (
                  <div
                    key={p.id}
                    className="flex items-center gap-3 border-b border-border/50 pb-3"
                  >
                    <img src={p.imagem} alt={p.nome} className="size-14 rounded-lg object-cover" />
                    <div className="flex-1 min-w-0">
                      <p className="truncate text-xs font-semibold sm:text-sm">{p.nome}</p>
                      <p className="text-xs text-primary font-bold">
                        {q}x {brl(itemUnitPrice(p, itens, LOJA))}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => alterarQtd(p.id, -1)}
                        className="flex size-6 items-center justify-center rounded border border-border text-xs hover:bg-secondary"
                      >
                        -
                      </button>
                      <span className="w-5 text-center text-xs font-bold">{q}</span>
                      <button
                        type="button"
                        onClick={() => alterarQtd(p.id, 1)}
                        className="flex size-6 items-center justify-center rounded border border-border text-xs hover:bg-secondary"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Detalhamento de Valores */}
              <div className="mt-4">
                <GoldLabsFreeShippingBar itens={itens} settings={LOJA} />
              </div>

              <div className="mt-5 space-y-2.5 border-t border-border pt-4 text-sm">
                <div className="flex justify-between text-muted-foreground">
                  <span>Subtotal</span>
                  <span className="font-semibold text-foreground">{brl(subtotal)}</span>
                </div>

                <div className="flex justify-between text-muted-foreground">
                  <span>Frete</span>
                  <span className="font-semibold text-foreground">
                    {valorFreteEfetivo === null ? (
                      <span className="text-xs text-muted-foreground italic">Calcular no CEP</span>
                    ) : valorFreteEfetivo === 0 ? (
                      <span className="font-bold text-primary">Grátis</span>
                    ) : (
                      brl(valorFreteEfetivo)
                    )}
                  </span>
                </div>

                <label
                  className="flex cursor-pointer select-none items-center justify-between gap-2 text-[11px] text-muted-foreground/70"
                  title="Opcional"
                >
                  <span className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={seguroAdicional}
                      onChange={(e) => setSeguroAdicional(e.target.checked)}
                      className="size-3.5 shrink-0"
                    />
                    Seguro adicional (30%)
                  </span>
                  {seguroAdicional && (
                    <span className="font-medium text-muted-foreground">{brl(valorSeguro)}</span>
                  )}
                </label>

                <div className="flex justify-between border-t border-border pt-3 text-lg font-extrabold">
                  <span>Total</span>
                  <span className="text-2xl text-primary font-display">{brl(totalGeral)}</span>
                </div>
              </div>

              {/* Botão de Finalização */}
              <Button
                onClick={finalizarPedido}
                className="mt-6 w-full rounded-xl bg-gold py-4 text-sm font-extrabold text-primary-foreground shadow-gold transition hover:opacity-95"
              >
                FINALIZAR COMPRA NO WHATSAPP
              </Button>

              {tentouFinalizar && !formValido && (
                <p className="mt-2 text-center text-xs font-semibold text-destructive">
                  Preencha os campos obrigatórios marcados com * para concluir o pedido.
                </p>
              )}

              {/* Selos de Segurança e Confiança */}
              <div className="mt-6 space-y-2 border-t border-border/60 pt-4 text-xs text-muted-foreground">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="size-4 text-primary shrink-0" />
                  <span>Compra 100% Segura e Criptografada</span>
                </div>
                <div className="flex items-center gap-2">
                  <Truck className="size-4 text-primary shrink-0" />
                  <span>Envio com código de rastreamento rápido</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-primary shrink-0" />
                  <span>Atendimento e suporte direto no WhatsApp</span>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </main>
    </div>
  );
}
