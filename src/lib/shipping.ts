import { brandKey } from "./search";

export const GOLD_LABS_BRAND = "GOLD LABS";

export type ShippingProduct = {
  id?: string | undefined;
  marca: string;
  preco: number;
  desconto?: number | undefined;
};

export type ShippingItem = {
  p: ShippingProduct;
  q: number;
};

export type QuantityPromotion = {
  ativo?: boolean | undefined;
  marca?: string | undefined;
  minQty?: number | undefined;
  /** Preço fixo por produto (R$) quando a promoção é aplicada. */
  price?: number | undefined;
  /** IDs de produtos que NÃO participam da promoção. */
  exceptions?: string[] | undefined;
};

export type PricingSettings = {
  goldLabsBundleDiscount?: QuantityPromotion | undefined;
  disableGoldLabsFreteGratis?: boolean | undefined;
  /** Legado: valor em R$ (não é mais usado para liberar o frete grátis). */
  freteGratisAcimaDe?: number | undefined;
  /** Quantidade mínima de produtos Gold Labs para liberar o frete grátis. */
  freteGratisGoldLabsMinQty?: number | undefined;
  /** IDs de produtos Gold Labs que NÃO contam para o frete grátis. */
  freteGratisGoldLabsExceptions?: string[] | undefined;
  frete?: Record<string, number> | undefined;
  freteGoldLabs?: Record<string, number> | undefined;
  /** IDs de produtos específicos que usam a tabela freteGoldLabs. */
  freteGoldLabsProdutos?: string[] | undefined;
};

/** Exceções padrão do frete grátis (não contam para a quantidade mínima). */
export const GOLD_LABS_FREE_SHIPPING_EXCEPTIONS = [
  "gold-labs-tamoxifeno-20mg-30cps",
  "gold-labs-clomifeno-50mg-30cps",
  "gold-labs-anastrozol-1mg-30cps",
];

export const GOLD_LABS_FREE_SHIPPING_MIN_QTY = 3;

export function goldLabsFreeShippingMinQty(settings?: PricingSettings) {
  const raw = settings?.freteGratisGoldLabsMinQty;
  return raw === undefined ? GOLD_LABS_FREE_SHIPPING_MIN_QTY : Math.max(0, Math.floor(raw));
}

export function goldLabsFreeShippingExceptions(settings?: PricingSettings) {
  const list = settings?.freteGratisGoldLabsExceptions;
  return Array.isArray(list) ? list.map(String) : [...GOLD_LABS_FREE_SHIPPING_EXCEPTIONS];
}

export function goldLabsFreeShippingQuantity(itens: ShippingItem[], settings?: PricingSettings) {
  const exceptions = new Set(goldLabsFreeShippingExceptions(settings));
  return itens
    .filter(({ p }) => brandKey(p.marca) === GOLD_LABS_BRAND && !(p.id && exceptions.has(p.id)))
    .reduce((sum, { q }) => sum + q, 0);
}

export function freightForState(table: Record<string, number> | undefined, uf: string) {
  if (!table) return 0;
  const key = (uf || "").trim().toUpperCase();
  return table[key] ?? table["padrao"] ?? 0;
}

export function isSpecialFreightProduct(p: ShippingProduct, settings?: PricingSettings) {
  const ids = settings?.freteGoldLabsProdutos;
  if (!ids || !ids.length) return false;
  return !!p.id && ids.includes(p.id);
}

export type FreightBreakdown = {
  gold: number;
  outros: number;
  total: number;
  isFreteGratis: boolean;
};

/** Frete por estado: usa o mais caro entre a tabela Gold Labs e a tabela antiga. */
export function cartFreightBreakdown(
  itens: ShippingItem[],
  uf: string,
  settings?: PricingSettings,
): FreightBreakdown {
  const hasGold = itens.some(({ p }) => isSpecialFreightProduct(p, settings));
  const hasOutros = itens.some(({ p }) => !isSpecialFreightProduct(p, settings));
  const gold = hasGold ? freightForState(settings?.freteGoldLabs, uf) : 0;
  const outros = hasOutros ? freightForState(settings?.frete, uf) : 0;
  const isFreteGratis = hasGoldLabsFreeShipping(itens, settings);
  // Em carrinho misto, cobra apenas o frete mais caro (não soma as duas tabelas).
  const total = isFreteGratis ? 0 : Math.max(gold, outros);
  return { gold, outros, total, isFreteGratis };
}

export function quantityPromotion(settings?: PricingSettings) {
  const cfg = settings?.goldLabsBundleDiscount;
  if (!cfg) return null;
  return {
    ativo: cfg.ativo ?? true,
    marca: brandKey(cfg.marca || "Gold Labs") || GOLD_LABS_BRAND,
    minQty: Math.max(1, Math.floor(cfg.minQty ?? 2)),
    price: Math.max(0, cfg.price ?? 120),
    exceptions: Array.isArray(cfg.exceptions) ? cfg.exceptions.map(String) : [],
  };
}

export function isPromotionProduct(p: ShippingProduct, settings?: PricingSettings) {
  const promo = quantityPromotion(settings);
  const marca = promo?.marca ?? GOLD_LABS_BRAND;
  if (brandKey(p.marca) !== marca) return false;
  if (promo && p.id && promo.exceptions.includes(p.id)) return false;
  return true;
}

export function promotionQuantity(itens: ShippingItem[], settings?: PricingSettings) {
  return itens
    .filter(({ p }) => isPromotionProduct(p, settings))
    .reduce((sum, { q }) => sum + q, 0);
}

/** Preço fixo aplicado por unidade da marca em promoção, ou 0 se não qualificar. */
export function promoUnitPrice(itens: ShippingItem[], settings?: PricingSettings) {
  const promo = quantityPromotion(settings);
  if (!promo || !promo.ativo || promo.price <= 0) return 0;
  return promotionQuantity(itens, settings) >= promo.minQty ? promo.price : 0;
}

export function unitPrice(p: ShippingProduct, promoPrice = 0) {
  if (promoPrice > 0) return promoPrice;
  return Math.max(0, p.preco - (p.desconto ?? 0));
}

export function itemUnitPrice(
  p: ShippingProduct,
  itens: ShippingItem[],
  settings?: PricingSettings,
) {
  const promoPrice = promoUnitPrice(itens, settings);
  return unitPrice(p, isPromotionProduct(p, settings) ? promoPrice : 0);
}

export function goldLabsSubtotal(itens: ShippingItem[], settings?: PricingSettings) {
  return itens
    .filter(({ p }) => brandKey(p.marca) === GOLD_LABS_BRAND)
    .reduce((sum, { p, q }) => sum + itemUnitPrice(p, itens, settings) * q, 0);
}

export function cartTotals(itens: ShippingItem[], settings?: PricingSettings) {
  const promoPrice = promoUnitPrice(itens, settings);
  const subtotal = itens.reduce(
    (sum, { p, q }) => sum + unitPrice(p, isPromotionProduct(p, settings) ? promoPrice : 0) * q,
    0,
  );
  const promoQty = promotionQuantity(itens, settings);
  const bundleSavings =
    promoPrice > 0
      ? itens
          .filter(({ p }) => isPromotionProduct(p, settings))
          .reduce(
            (sum, { p, q }) =>
              sum + Math.max(0, Math.max(0, p.preco - (p.desconto ?? 0)) - promoPrice) * q,
            0,
          )
      : 0;
  const goldSubtotal = goldLabsSubtotal(itens, settings);
  const freeShippingMinQty = settings?.disableGoldLabsFreteGratis
    ? 0
    : goldLabsFreeShippingMinQty(settings);
  const freeShippingQuantity = goldLabsFreeShippingQuantity(itens, settings);
  const isFreteGratis = freeShippingMinQty > 0 && freeShippingQuantity >= freeShippingMinQty;
  const remainingForFreeShipping =
    freeShippingMinQty > 0 ? Math.max(0, freeShippingMinQty - freeShippingQuantity) : 0;
  const freeShippingProgress =
    freeShippingMinQty > 0
      ? Math.min(100, Math.round((freeShippingQuantity / freeShippingMinQty) * 100))
      : 0;
  return {
    subtotal,
    goldSubtotal,
    promoUnitPrice: promoPrice,
    promotionQuantity: promoQty,
    bundleSavings,
    freeShippingMinQty,
    freeShippingQuantity,
    isFreteGratis,
    remainingForFreeShipping,
    freeShippingProgress,
  };
}

export function hasGoldLabsFreeShipping(itens: ShippingItem[], settings?: PricingSettings) {
  if (settings?.disableGoldLabsFreteGratis) return false;
  const minimum = goldLabsFreeShippingMinQty(settings);
  return minimum > 0 && goldLabsFreeShippingQuantity(itens, settings) >= minimum;
}

export function formatCartFreightInfo({
  local,
  uf,
  isFreteGratis,
  valorFrete,
  fallbackInfo,
  brl,
}: {
  local?: string | undefined;
  uf?: string | undefined;
  isFreteGratis: boolean;
  valorFrete: number | null;
  fallbackInfo?: string | null | undefined;
  brl: (v: number) => string;
}) {
  const place = (local || "").trim() || (uf || "").trim().toUpperCase();
  if (isFreteGratis) {
    if (place) return `${place}: Frete Grátis em produtos GOLD LABS!`;
    if (fallbackInfo) return "Frete Grátis em produtos GOLD LABS!";
    return null;
  }
  if (place && valorFrete !== null) {
    return `${place}: ${valorFrete === 0 ? "Frete Grátis!" : brl(valorFrete)}`;
  }
  return fallbackInfo || null;
}
