import { PRODUTOS } from "@/config/loja";
import { resolveImageUrl } from "./image-url";
import {
  defaultSettings,
  productSchema,
  seedBanners,
  settingsSchema,
} from "./store-schema";

export function buildSettings(raw: Record<string, unknown>) {
  const settings = settingsSchema.parse({ ...defaultSettings, ...raw });
  settings.capa = resolveImageUrl(settings.capa);
  settings.logo = resolveImageUrl(settings.logo);
  settings.banners = settings.banners.map((banner) => ({
    ...banner,
    imagem: resolveImageUrl(banner.imagem),
  }));
  return settings;
}

export function buildLocalCatalog() {
  const settings = buildSettings({ banners: seedBanners });
  const products = PRODUTOS.map((v) =>
    productSchema.parse({ desconto: 0, promocao: false, maisVendido: false, ordem: 0, ...v }),
  ).map((v) => ({ ...v, imagem: resolveImageUrl(v.imagem) }));
  return { settings, products, images: {} as Record<string, string>, revision: 0 };
}
