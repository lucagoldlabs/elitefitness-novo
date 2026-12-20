export function normalizeSearch(value: unknown) {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function matchesSearch(haystack: Array<string | number | null | undefined>, query: string) {
  const termo = normalizeSearch(query);
  if (!termo) return true;
  const target = normalizeSearch(haystack.filter(Boolean).join(" "));
  return termo.split(/\s+/).every((part) => target.includes(part));
}

export const CATEGORIAS_VITRINE = ["INJETÁVEL", "ORAL", "EMAGRECEDOR", "PEPTÍDEO"] as const;

export function brandKey(value: string) {
  return value.trim().replace(/\s+/g, " ").toLocaleUpperCase("pt-BR");
}

export function brandsOf(products: Array<{ marca: string }>) {
  return Array.from(new Set(products.map((p) => brandKey(p.marca)).filter(Boolean))).sort((a, b) =>
    a.localeCompare(b, "pt-BR"),
  );
}

export function sortByBrand<T extends { marca: string; nome: string }>(products: T[]) {
  return [...products].sort(
    (a, b) =>
      brandKey(a.marca).localeCompare(brandKey(b.marca), "pt-BR") ||
      a.nome.localeCompare(b.nome, "pt-BR"),
  );
}

export function groupByBrand<T extends { marca: string }>(products: T[]) {
  const groups = new Map<string, T[]>();
  for (const product of products) {
    const key = brandKey(product.marca);
    const group = groups.get(key);
    if (group) group.push(product);
    else groups.set(key, [product]);
  }
  return Array.from(groups, ([marca, itens]) => ({ marca, itens }));
}
