export function vendorCartKey(slug?: string | null) {
  return slug ? `elite-cart:${slug}` : "elite-cart";
}
export function vendorFreteKey(slug?: string | null) {
  return slug ? `elite-frete:${slug}` : "elite-frete";
}
export function vendorSuporteFechadoKey(slug?: string | null) {
  return slug ? `elite-suporte-fechado:${slug}` : "elite-suporte-fechado";
}
