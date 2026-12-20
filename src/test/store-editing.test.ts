import { describe, it, expect } from "vitest";
import { productSchema, settingsSchema, defaultSettings } from "@/lib/store-schema";
const product = {
  id: "test-product",
  nome: "Produto",
  marca: "Marca",
  categoria: "Categoria",
  descricao: "Descrição",
  preco: 149.9,
  desconto: 15,
  imagem: "https://example.com/product.jpg",
  disponivel: true,
  promocao: true,
  maisVendido: false,
  ordem: 0,
};
describe("Editable store data", () => {
  it("persists the edited product price", () => {
    expect(productSchema.parse({ ...product, preco: 89.5 }).preco).toBe(89.5);
  });
  it("preserves an unavailable product", () => {
    expect(productSchema.parse({ ...product, disponivel: false }).disponivel).toBe(false);
  });
  it("preserves an edited photo", () => {
    expect(productSchema.parse({ ...product, imagem: "storage:product.webp" }).imagem).toBe(
      "storage:product.webp",
    );
  });
  it("accepts the legacy local catalog image path", () => {
    const imagem = "/api/img-proxy?src=%2Fuploads%2Fprodutos%2F964_1774156276335.jpg";
    expect(productSchema.parse({ ...product, imagem }).imagem).toBe(imagem);
  });
  it("accepts bundled image paths in all store image fields", () => {
    const imagem = "/assets/elite-gym.jpg";
    const settings = settingsSchema.parse({
      ...defaultSettings,
      capa: imagem,
      logo: imagem,
      banners: defaultSettings.banners.map((b) => ({ ...b, imagem })),
    });
    expect(settings.capa).toBe(imagem);
    expect(settings.logo).toBe(imagem);
    expect(settings.banners.every((b) => b.imagem === imagem)).toBe(true);
  });
  it.each([
    "http://example.com/image.jpg",
    "//example.com/image.jpg",
    "/\\example.com/image.jpg",
    "javascript:alert(1)",
    "/\n/example.com/image.jpg",
  ])("rejects unsafe image reference %j", (imagem) => {
    expect(productSchema.safeParse({ ...product, imagem }).success).toBe(false);
  });
  it("preserves the edited Pix key", () => {
    expect(
      settingsSchema.parse({ ...defaultSettings, chavePix: "loja@example.com" }).chavePix,
    ).toBe("loja@example.com");
  });
  it("preserves the edited shipping price", () => {
    expect(
      settingsSchema.parse({ ...defaultSettings, frete: { padrao: 45, SP: 19.9 } }).frete["SP"],
    ).toBe(19.9);
  });
  it("ships the default banner set with coupon details", () => {
    const parsed = settingsSchema.parse(defaultSettings);
    expect(parsed.banners).toHaveLength(4);
    const coupon = parsed.banners.find((b) => b.tipo === "cupom");
    expect(coupon?.cupom).toBe("ELITE10");
    expect(coupon?.desconto).toBe("10");
  });
  it("allows leaving optional store titles empty", () => {
    expect(
      settingsSchema.parse({ ...defaultSettings, titulo: "", tituloProdutos: "" }).titulo,
    ).toBe("");
  });
});
