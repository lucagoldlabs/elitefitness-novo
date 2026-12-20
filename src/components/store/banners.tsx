import { useEffect, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Globe,
  Sparkles,
  Ticket,
  Truck,
  type LucideIcon,
} from "lucide-react";
import type { StoreBanner, StoreSettings } from "@/lib/store-schema";
import type { Produto } from "@/config/loja";
import { brandKey } from "@/lib/search";
import bannerDestaque from "@/assets/elite-gym.jpg";
import bannerFrete from "@/assets/elite-strength.jpg";
import bannerCupom from "@/assets/elite-training.jpg";

const defaultBannerImages: Record<StoreBanner["tipo"], string> = {
  destaque: bannerDestaque,
  frete: bannerFrete,
  envio: bannerFrete,
  cupom: bannerCupom,
  imagem: "",
};

const themeByType: Record<
  StoreBanner["tipo"],
  { icon: LucideIcon; background: string; text: string }
> = {
  destaque: {
    icon: Sparkles,
    background: "bg-[#0a0a0a] text-white",
    text: "text-white",
  },
  frete: {
    icon: Truck,
    background: "bg-[#0f5132] text-white",
    text: "text-white",
  },
  envio: {
    icon: Globe,
    background: "bg-[#1e3a8a] text-white",
    text: "text-white",
  },
  cupom: {
    icon: Ticket,
    background: "bg-[#9d174d] text-white",
    text: "text-white",
  },
  imagem: {
    icon: Sparkles,
    background: "bg-black text-white",
    text: "text-white",
  },
};

function contentFor(banner: StoreBanner, settings: StoreSettings) {
  const cta = banner.botao.trim();

  if (banner.usarPadrao === false) {
    return {
      selo: banner.selo,
      titulo: banner.titulo,
      subtitulo: banner.subtitulo,
      cta: banner.botao,
    };
  }

  if (banner.tipo === "frete") {
    const minQty = settings.freteGratisGoldLabsMinQty;
    if (settings.disableGoldLabsFreteGratis) {
      return {
        selo: banner.selo || "ENVIO RÁPIDO",
        titulo: banner.titulo || "Envio rápido para todo o Brasil",
        subtitulo:
          banner.subtitulo ||
          "Consulte o frete pelo CEP no carrinho e receba seus produtos com agilidade.",
        cta: cta || "Comprar agora",
      };
    }
    return {
      selo: banner.selo || "FRETE GRÁTIS",
      titulo:
        banner.titulo ||
        (minQty > 0 ? `Frete grátis a partir de ${minQty} produtos Gold Labs` : "Frete grátis"),
      subtitulo:
        banner.subtitulo ||
        (minQty > 0
          ? `Aproveite! Compre ${minQty} produtos Gold Labs e o frete é por nossa conta.`
          : "Frete grátis para todo o Brasil."),
      cta: cta || "Comprar agora",
    };
  }

  if (banner.tipo === "envio") {
    return {
      selo: banner.selo || "ENVIO RÁPIDO",
      titulo: banner.titulo || "Entrega para todo o Brasil",
      subtitulo:
        banner.subtitulo ||
        "Receba seus pedidos onde estiver, com envio rápido e rastreamento completo.",
      cta: cta || "Ver produtos",
    };
  }

  if (banner.tipo === "cupom") {
    const desconto = banner.desconto.trim();
    const marca = banner.marca.trim();
    return {
      selo: banner.selo || "CUPOM DE DESCONTO",
      titulo: banner.titulo || (desconto ? `${desconto}% OFF` : "Cupom exclusivo"),
      subtitulo:
        banner.subtitulo ||
        (marca
          ? `Válido em produtos ${marca}. Economize agora na sua compra.`
          : "Use o cupom e garanta desconto imediato na sua compra."),
      cta: cta || "Usar cupom",
    };
  }

  return {
    selo: banner.selo || settings.nome.toUpperCase(),
    titulo: banner.titulo || settings.slogan || settings.nome,
    subtitulo:
      banner.subtitulo ||
      "Suplementos premium para quem busca performance de elite. Aproveite nossas ofertas.",
    cta: cta || "Ver produtos",
  };
}

function resolveBannerHref(banner: StoreBanner, produtos: Produto[], basePath: string) {
  const withBase = (path: string) => {
    if (!basePath || !path.startsWith("/") || path.startsWith("//")) return path;
    return `${basePath}${path}`;
  };

  const explicit = (banner.link ?? "").trim();
  if (explicit) return withBase(explicit);

  const marcaInformada = banner.marca.trim();
  if (marcaInformada) return withBase(`/marca/${encodeURIComponent(marcaInformada)}`);

  const marcas = [...new Set(produtos.map((p) => p.marca).filter(Boolean))];

  if (banner.tipo === "frete") {
    const goldLabs = marcas.find((m) => brandKey(m) === brandKey("Gold Labs"));
    if (goldLabs) return withBase(`/marca/${encodeURIComponent(goldLabs)}`);
  }

  const cta = banner.botao.trim();
  if (cta === "#promocoes") return withBase("/promocoes");
  if (cta === "#todos" || !cta) return withBase("/buscar");
  if (cta.startsWith("http")) return cta;
  if (cta.startsWith("/")) return withBase(cta);
  if (cta.startsWith("#")) return cta;

  return withBase("/buscar");
}

export function Banners({
  banners,
  settings,
  images,
  produtos = [],
  basePath = "",
}: {
  banners: StoreBanner[];
  settings: StoreSettings;
  images: Record<string, string>;
  produtos?: Produto[];
  basePath?: string;
}) {
  const active: StoreBanner[] = banners.filter((banner) => banner.ativo);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [copied, setCopied] = useState("");

  useEffect(() => {
    setIndex((current) => (current >= active.length ? 0 : current));
  }, [active.length]);

  useEffect(() => {
    if (active.length < 2 || paused) return;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % active.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [active.length, paused]);

  if (!active.length) return null;

  async function copyCoupon(code: string) {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(code);
      window.setTimeout(() => setCopied(""), 1800);
    } catch {
      setCopied("");
    }
  }

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="overflow-hidden rounded-3xl border border-primary/25">
        <div
          className="flex transition-transform duration-700 ease-out"
          style={{ transform: `translateX(-${index * 100}%)` }}
        >
          {active.map((banner) => {
            const imageRef =
              banner.tipo === "imagem"
                ? banner.imagem
                : banner.imagem ||
                  (banner.usarPadrao === false
                    ? ""
                    : defaultBannerImages[banner.tipo] ||
                      (banner.tipo === "destaque" ? settings.capa : ""));
            const image = imageRef ? images[imageRef] || imageRef : imageRef;

            if (banner.tipo === "imagem") {
              const href = resolveBannerHref(banner, produtos, basePath);
              return (
                <article
                  key={banner.id}
                  className="relative aspect-[12/5] min-w-full overflow-hidden bg-black"
                >
                  <a
                    href={href}
                    className="absolute inset-0 block"
                    aria-label={banner.titulo || "Banner"}
                  >
                    {image ? (
                      <>
                        <img
                          src={image}
                          alt=""
                          loading="eager"
                          decoding="async"
                          onError={(event) => {
                            event.currentTarget.style.display = "none";
                          }}
                          className="h-full w-full object-cover object-center"
                        />
                      </>
                    ) : (
                      <div className="flex h-full items-center justify-center px-6 text-center text-sm text-white/60">
                        Adicione uma imagem a este banner.
                      </div>
                    )}
                  </a>
                </article>
              );
            }

            const content = contentFor(banner, settings);
            const theme = themeByType[banner.tipo];
            const Icon = theme.icon;
            const href = resolveBannerHref(banner, produtos, basePath);
            return (
              <article
                key={banner.id}
                className={`relative aspect-[12/5] min-w-full overflow-hidden ${theme.background} ${theme.text}`}
              >
                {image && (
                  <img
                    src={image}
                    alt=""
                    loading="eager"
                    decoding="async"
                    onError={(event) => {
                      event.currentTarget.style.display = "none";
                    }}
                    className={`absolute inset-0 h-full w-full object-cover object-right ${
                      banner.tipo === "destaque" ? "opacity-70" : "opacity-60"
                    }`}
                  />
                )}
                <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,0,0,0.94)_0%,rgba(0,0,0,0.8)_45%,rgba(0,0,0,0.45)_100%)]" />
                <div className="absolute -right-24 -top-24 size-72 rounded-full bg-gold opacity-10 blur-3xl" />
                <div className="absolute -bottom-28 left-1/3 size-64 rounded-full bg-primary/15 blur-3xl" />
                <a href={href} aria-label={content.titulo} className="absolute inset-0 z-0" />
                <Icon
                  aria-hidden
                  strokeWidth={1}
                  className="absolute -right-8 -top-10 size-52 opacity-[0.08]"
                />
                <div className="pointer-events-none relative flex h-full flex-col justify-center gap-1.5 px-4 py-3 [&_a]:pointer-events-auto [&_button]:pointer-events-auto sm:gap-4 sm:p-10 lg:p-12">
                  <span className="w-fit rounded-full border border-primary/40 bg-primary/10 px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.2em] text-primary sm:px-3 sm:py-1 sm:text-[11px]">
                    {content.selo}
                  </span>
                  <h2 className="max-w-[70%] font-display text-[clamp(15px,5vw,26px)] font-bold leading-[1.1] sm:max-w-2xl sm:text-5xl sm:leading-tight">
                    {content.titulo}
                  </h2>
                  <p className={"hidden max-w-xl text-base leading-relaxed text-white/90 sm:block"}>
                    {content.subtitulo}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 sm:mt-2 sm:gap-3">
                    {banner.tipo === "cupom" && banner.cupom.trim() && (
                      <button
                        type="button"
                        onClick={() => copyCoupon(banner.cupom.trim())}
                        className="inline-flex items-center gap-2 rounded-full bg-gold px-3 py-1.5 text-[10px] sm:px-4 sm:py-2.5 sm:text-xs font-extrabold uppercase tracking-wide text-primary-foreground shadow-gold transition hover:opacity-95"
                      >
                        {copied === banner.cupom.trim() ? (
                          <Check className="size-4" />
                        ) : (
                          <Copy className="size-4" />
                        )}
                        {copied === banner.cupom.trim()
                          ? "Cupom copiado"
                          : `Cupom ${banner.cupom.trim()}`}
                      </button>
                    )}
                    <a
                      href={href}
                      className={
                        banner.tipo === "destaque"
                          ? "inline-flex items-center gap-2 rounded-full bg-gold px-3 py-1.5 text-[10px] sm:px-4 sm:py-2.5 sm:text-xs font-extrabold uppercase tracking-wide text-primary-foreground shadow-gold transition hover:opacity-95"
                          : "inline-flex items-center gap-2 rounded-full border border-primary/40 bg-background/60 px-3 py-1.5 text-[10px] sm:px-4 sm:py-2.5 sm:text-xs font-extrabold uppercase tracking-wide text-foreground transition hover:border-primary hover:text-primary"
                      }
                    >
                      {content.cta}
                      <ArrowRight className="size-3 sm:size-4" />
                    </a>
                  </div>
                  {banner.tipo === "cupom" && banner.desconto.trim() && (
                    <div className="pointer-events-none absolute right-6 top-1/2 hidden -translate-y-1/2 text-right sm:block">
                      <p className="font-display text-6xl font-black leading-none text-primary sm:text-8xl">
                        {banner.desconto.trim()}%
                      </p>
                      <p className="text-xs font-extrabold uppercase tracking-[0.4em] text-muted-foreground">
                        OFF
                      </p>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {active.length > 1 && (
        <>
          <button
            type="button"
            aria-label="Banner anterior"
            onClick={() => setIndex((current) => (current - 1 + active.length) % active.length)}
            className="absolute bottom-4 right-14 z-10 inline-flex size-10 items-center justify-center rounded-full bg-transparent text-white/60 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] transition hover:text-white focus-visible:text-white focus-visible:outline-none sm:bottom-auto sm:left-3 sm:right-auto sm:top-1/2 sm:size-9 sm:-translate-y-1/2"
          >
            <ChevronLeft className="size-5 sm:size-4" />
          </button>
          <button
            type="button"
            aria-label="Próximo banner"
            onClick={() => setIndex((current) => (current + 1) % active.length)}
            className="absolute bottom-4 right-4 z-10 inline-flex size-10 items-center justify-center rounded-full bg-transparent text-white/60 drop-shadow-[0_1px_4px_rgba(0,0,0,0.9)] transition hover:text-white focus-visible:text-white focus-visible:outline-none sm:bottom-auto sm:left-auto sm:right-3 sm:top-1/2 sm:size-9 sm:-translate-y-1/2"
          >
            <ChevronRight className="size-5 sm:size-4" />
          </button>
          <div className="mt-3 flex justify-center gap-2">
            {active.map((banner, dotIndex) => (
              <button
                key={banner.id}
                type="button"
                aria-label={`Ir para o banner ${dotIndex + 1}`}
                onClick={() => setIndex(dotIndex)}
                className={`h-1.5 rounded-full transition-all ${
                  dotIndex === index ? "w-8 bg-gold" : "w-3 bg-border hover:bg-muted-foreground"
                }`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
