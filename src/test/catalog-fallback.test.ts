import { describe, expect, it } from "vitest";
import { PRODUTOS } from "@/config/loja";
import { buildLocalCatalog } from "@/lib/store-catalog";
import { defaultSettings, seedBanners } from "@/lib/store-schema";

describe("Local catalog fallback", () => {
  it("returns every local product with resolved image URLs", () => {
    const { products } = buildLocalCatalog();
    expect(products.map((p) => p.id)).toEqual(PRODUTOS.map((p) => p.id));
    expect(products.every((p) => !p.imagem.startsWith("/api/img-proxy?"))).toBe(true);
    expect(products.every((p) => p.imagem.length > 0)).toBe(true);
  });

  it("preserves the default dark and gold storefront settings and banners", () => {
    const { settings, images, revision } = buildLocalCatalog();
    expect(settings.tema).toBe("gold");
    expect(settings.whatsapp).toBe(defaultSettings.whatsapp);
    expect(settings.chavePix).toBe(defaultSettings.chavePix);
    expect(settings.frete).toEqual(defaultSettings.frete);
    expect(settings.frete).toMatchObject({
      SP: 40,
      DF: 50,
      ES: 50,
      GO: 50,
      MG: 50,
      PR: 50,
      RJ: 50,
      RS: 50,
      SC: 50,
      BA: 60,
      CE: 60,
      MS: 60,
      MT: 60,
      AL: 70,
      PB: 70,
      PE: 70,
      PI: 70,
      RN: 70,
      SE: 70,
      AC: 80,
      AM: 80,
      MA: 80,
      PA: 80,
      TO: 80,
      RO: 90,
      RR: 90,
      AP: 90,
      padrao: 90,
    });
    expect(settings.freteGratisAcimaDe).toBe(defaultSettings.freteGratisAcimaDe);
    expect(settings.goldLabsBundleDiscount).toEqual(defaultSettings.goldLabsBundleDiscount);
    expect(settings.banners.map((b) => b.id)).toEqual(seedBanners.map((b) => b.id));
    expect(settings.banners).toHaveLength(1);
    expect(settings.banners.map((b) => b.imagem)).toEqual(["/assets/envio-brasil.jpg"]);
    expect(images).toEqual({});
    expect(revision).toBe(0);
  });
});
