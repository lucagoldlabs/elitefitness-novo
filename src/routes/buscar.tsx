import { createFileRoute } from "@tanstack/react-router";
import { CatalogoFiltrado } from "@/components/store/catalogo-filtrado";
import { catalogQuery } from "@/lib/store-query";

export const Route = createFileRoute("/buscar")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  validateSearch: (search: Record<string, unknown>) => ({
    q:
      typeof search["q"] === "string"
        ? search["q"]
        : typeof search["busca"] === "string"
          ? search["busca"]
          : "",
  }),
  head: () => ({
    meta: [
      { title: "Buscar produtos — Elite Fitness" },
      { name: "description", content: "Encontre produtos no catálogo da Elite Fitness." },
      { property: "og:title", content: "Buscar produtos — Elite Fitness" },
      { property: "og:description", content: "Encontre produtos no catálogo da Elite Fitness." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: BuscaPage,
});

function BuscaPage() {
  const { q } = Route.useSearch();
  return <CatalogoFiltrado tipo="busca" buscaInicial={q} />;
}
