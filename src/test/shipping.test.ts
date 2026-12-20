import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import {
  cartFreightBreakdown,
  cartTotals,
  formatCartFreightInfo,
  freightForState,
  goldLabsSubtotal,
  hasGoldLabsFreeShipping,
  itemUnitPrice,
  promoUnitPrice,
} from "@/lib/shipping";
import { GoldLabsFreeShippingBar } from "@/components/store/free-shipping-banner";

const item = (marca: string, preco: number, q = 1, desconto = 0, id?: string) => ({
  p: { marca, preco, desconto, id },
  q,
});

const promoAtiva = {
  goldLabsBundleDiscount: {
    ativo: true,
    marca: "Gold Labs",
    minQty: 2,
    price: 120,
    exceptions: [] as string[],
  },
  disableGoldLabsFreteGratis: true,
  freteGratisAcimaDe: 450,
};

describe("gold labs free shipping", () => {
  it("requires 3 Gold Labs products, counting quantities", () => {
    const two = [item("Gold Labs", 200), item("GOLD LABS", 300), item("Muscle Labs", 1000)];

    expect(goldLabsSubtotal(two)).toBe(500);
    expect(hasGoldLabsFreeShipping(two)).toBe(false);

    const three = [item("Gold Labs", 200, 3), item("Muscle Labs", 1000)];
    expect(hasGoldLabsFreeShipping(three)).toBe(true);
  });

  it("does not count tamoxifeno, clomifeno and anastrozol", () => {
    const itens = [
      item("Gold Labs", 200, 1, 0, "gold-labs-tamoxifeno-20mg-30cps"),
      item("Gold Labs", 200, 1, 0, "gold-labs-clomifeno-50mg-30cps"),
      item("Gold Labs", 200, 1, 0, "gold-labs-anastrozol-1mg-30cps"),
      item("Gold Labs", 200, 1, 0, "ok1"),
      item("Gold Labs", 200, 1, 0, "ok2"),
    ];

    const totals = cartTotals(itens);
    expect(totals.freeShippingQuantity).toBe(2);
    expect(totals.isFreteGratis).toBe(false);
  });

  it("turns free shipping off when the store disables the promotion", () => {
    const itens = [item("Gold Labs", 600, 3)];

    expect(hasGoldLabsFreeShipping(itens, promoAtiva)).toBe(false);
    expect(
      hasGoldLabsFreeShipping(itens, {
        ...promoAtiva,
        disableGoldLabsFreteGratis: false,
      }),
    ).toBe(true);
  });
});

describe("quantity promotion (fixed price)", () => {
  it("sets a fixed price per unit once the minimum quantity is reached", () => {
    const itens = [item("Gold Labs", 200, 2)];

    expect(promoUnitPrice(itens, promoAtiva)).toBe(120);
    expect(itemUnitPrice(itens[0]!.p, itens, promoAtiva)).toBe(120);
    expect(goldLabsSubtotal(itens, promoAtiva)).toBe(240);
    expect(cartTotals(itens, promoAtiva).bundleSavings).toBe(160);
  });

  it("does not apply the fixed price below the minimum quantity", () => {
    const itens = [item("Gold Labs", 200, 1)];

    expect(promoUnitPrice(itens, promoAtiva)).toBe(0);
    expect(itemUnitPrice(itens[0]!.p, itens, promoAtiva)).toBe(200);
    expect(goldLabsSubtotal(itens, promoAtiva)).toBe(200);
  });

  it("ignores other brands when counting the minimum quantity", () => {
    const itens = [item("Gold Labs", 200, 1), item("Muscle Labs", 100, 1)];

    expect(promoUnitPrice(itens, promoAtiva)).toBe(0);
  });

  it("respects the active toggle and the configured brand", () => {
    const itens = [item("Gold Labs", 200, 2)];

    expect(
      promoUnitPrice(itens, {
        ...promoAtiva,
        goldLabsBundleDiscount: { ...promoAtiva.goldLabsBundleDiscount, ativo: false },
      }),
    ).toBe(0);
    expect(
      promoUnitPrice(itens, {
        ...promoAtiva,
        goldLabsBundleDiscount: { ...promoAtiva.goldLabsBundleDiscount, marca: "Muscle Labs" },
      }),
    ).toBe(0);
  });

  it("excludes products listed as exceptions", () => {
    const itens = [item("Gold Labs", 200, 1, 0, "exc1"), item("Gold Labs", 200, 1, 0, "ok1")];

    // Sem exceções, os 2 itens contam e o preço fixo se aplica.
    expect(promoUnitPrice(itens, promoAtiva)).toBe(120);

    // Com "exc1" como exceção, sobra 1 item (abaixo do mínimo) e a promoção não aplica.
    const comExcecao = {
      ...promoAtiva,
      goldLabsBundleDiscount: {
        ...promoAtiva.goldLabsBundleDiscount,
        exceptions: ["exc1"],
      },
    };
    expect(promoUnitPrice(itens, comExcecao)).toBe(0);
    expect(itemUnitPrice(itens[0]!.p, itens, comExcecao)).toBe(200);

    // Dois itens válidos (exceção em outro id) ainda recebem o preço fixo.
    const doisOk = [item("Gold Labs", 200, 1, 0, "ok1"), item("Gold Labs", 200, 1, 0, "ok2")];
    expect(itemUnitPrice(doisOk[0]!.p, doisOk, comExcecao)).toBe(120);
  });
});

describe("freight tables", () => {
  const settings = {
    frete: { SP: 25, RJ: 30, padrao: 45 },
    freteGoldLabs: { SP: 10, RJ: 15, padrao: 20 },
    freteGoldLabsProdutos: ["g1"],
    freteGratisAcimaDe: 0,
    disableGoldLabsFreteGratis: false,
  };

  it("reads the per-state value with padrão fallback", () => {
    expect(freightForState(settings.freteGoldLabs, "SP")).toBe(10);
    expect(freightForState(settings.freteGoldLabs, "XX")).toBe(20);
  });

  it("uses the special table only for the selected products", () => {
    const onlyGold = [item("Gold Labs", 200, 1, 0, "g1")];
    expect(cartFreightBreakdown(onlyGold, "SP", settings)).toMatchObject({
      gold: 10,
      outros: 0,
      total: 10,
    });

    const onlyOther = [item("Muscle Labs", 200, 1, 0, "m1")];
    expect(cartFreightBreakdown(onlyOther, "SP", settings)).toMatchObject({
      gold: 0,
      outros: 25,
      total: 25,
    });
  });

  it("uses only the most expensive table in a mixed cart", () => {
    const mixed = [item("Gold Labs", 200, 1, 0, "g1"), item("Muscle Labs", 200, 1, 0, "m1")];
    expect(cartFreightBreakdown(mixed, "SP", settings)).toMatchObject({
      gold: 10,
      outros: 25,
      total: 25,
    });
  });

  it("honors the configured product list for the special table", () => {
    const mixed = [item("Gold Labs", 200, 1, 0, "g1"), item("Muscle Labs", 200, 1, 0, "m1")];
    const both = { ...settings, freteGoldLabsProdutos: ["g1", "m1"] };
    expect(cartFreightBreakdown(mixed, "SP", both)).toMatchObject({
      gold: 10,
      outros: 0,
      total: 10,
    });
  });

  it("counts all Gold Labs products in goldLabsSubtotal even with exceptions or another promo brand", () => {
    const itens = [item("Gold Labs", 250, 1, 0, "exc1"), item("Gold Labs", 250, 1, 0, "ok1")];
    const configWithExceptions = {
      goldLabsBundleDiscount: {
        ativo: true,
        marca: "Gold Labs",
        minQty: 2,
        price: 120,
        exceptions: ["exc1"],
      },
      disableGoldLabsFreteGratis: false,
      freteGratisGoldLabsMinQty: 2,
      freteGratisAcimaDe: 450,
    };

    expect(goldLabsSubtotal(itens, configWithExceptions)).toBe(500);
    expect(hasGoldLabsFreeShipping(itens, configWithExceptions)).toBe(true);

    const otherPromoBrand = {
      ...configWithExceptions,
      goldLabsBundleDiscount: {
        ...configWithExceptions.goldLabsBundleDiscount,
        marca: "Muscle Labs",
      },
    };
    expect(goldLabsSubtotal(itens, otherPromoBrand)).toBe(500);
    expect(hasGoldLabsFreeShipping(itens, otherPromoBrand)).toBe(true);
  });

  it("computes remaining free-shipping quantity and dynamic freight info", () => {
    const activeFreeShipping = {
      disableGoldLabsFreteGratis: false,
      freteGratisGoldLabsMinQty: 3,
    };
    const oneGold = [item("Gold Labs", 200, 1)];
    const partial = cartTotals(oneGold, activeFreeShipping);
    expect(partial.goldSubtotal).toBe(200);
    expect(partial.isFreteGratis).toBe(false);
    expect(partial.freeShippingQuantity).toBe(1);
    expect(partial.remainingForFreeShipping).toBe(2);
    expect(partial.bundleSavings).toBe(0);

    const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
    expect(
      formatCartFreightInfo({
        local: "São Paulo/SP",
        uf: "SP",
        isFreteGratis: partial.isFreteGratis,
        valorFrete: 25,
        brl,
      }),
    ).toContain("São Paulo/SP:");

    const unlocked = cartTotals([item("Gold Labs", 200, 3)], activeFreeShipping);
    expect(unlocked.isFreteGratis).toBe(true);
    expect(unlocked.remainingForFreeShipping).toBe(0);
    expect(
      formatCartFreightInfo({
        local: "São Paulo/SP",
        uf: "SP",
        isFreteGratis: unlocked.isFreteGratis,
        valorFrete: 0,
        brl,
      }),
    ).toBe("São Paulo/SP: Frete Grátis em produtos GOLD LABS!");
  });
});

describe("GoldLabsFreeShippingBar", () => {
  it("shows progress when starting to add Gold Labs products and celebrates when unlocked", () => {
    const settings = { disableGoldLabsFreteGratis: false, freteGratisGoldLabsMinQty: 3 };

    const { rerender } = render(
      createElement(GoldLabsFreeShippingBar, {
        itens: [item("Gold Labs", 200, 1)],
        settings,
      }),
    );
    expect(screen.getByText(/para Frete Grátis/i)).toBeInTheDocument();

    rerender(
      createElement(GoldLabsFreeShippingBar, {
        itens: [item("Gold Labs", 200, 3)],
        settings,
      }),
    );
    expect(screen.getByText(/Frete Grátis GOLD LABS liberado!/i)).toBeInTheDocument();
  });

  it("hides the banner when free shipping is disabled or no Gold Labs products are in cart", () => {
    const { container } = render(
      createElement(GoldLabsFreeShippingBar, {
        itens: [item("Muscle Labs", 600, 1)],
        settings: { disableGoldLabsFreteGratis: false, freteGratisGoldLabsMinQty: 3 },
      }),
    );
    expect(container).toBeEmptyDOMElement();
  });
});
