import { createFileRoute } from "@tanstack/react-router";
import { CatalogoFiltrado } from "@/components/store/catalogo-filtrado";
import { catalogQuery } from "@/lib/store-query";

export const Route = createFileRoute("/$slug/buscar")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  validateSearch: (search: Record<string, unknown>) => ({
    q: typeof search["q"] === "string" ? search["q"] : "",
  }),
  head: ({ params }) => ({
    meta: [
      { title: `Buscar produtos — ${params.slug} | Elite Fitness` },
      { name: "description", content: `Encontre produtos no catálogo da loja ${params.slug} da Elite Fitness.` },
      { property: "og:title", content: `Buscar produtos — ${params.slug} | Elite Fitness` },
      { property: "og:description", content: `Encontre produtos no catálogo da loja ${params.slug} da Elite Fitness.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VendorBuscaPage,
});

function VendorBuscaPage() {
  const { q } = Route.useSearch();
  return <CatalogoFiltrado tipo="busca" buscaInicial={q} />;
}
