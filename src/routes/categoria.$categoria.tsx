import { createFileRoute } from "@tanstack/react-router";
import { CatalogoFiltrado } from "@/components/store/catalogo-filtrado";
import { catalogQuery } from "@/lib/store-query";

export const Route = createFileRoute("/categoria/$categoria")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  head: ({ params }) => ({
    meta: [
      { title: `${params.categoria} — Elite Fitness` },
      { name: "description", content: `Confira a categoria ${params.categoria} na Elite Fitness.` },
      { property: "og:title", content: `${params.categoria} — Elite Fitness` },
      { property: "og:description", content: `Confira a categoria ${params.categoria} na Elite Fitness.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CategoriaPage,
});

function CategoriaPage() {
  const { categoria } = Route.useParams();
  return <CatalogoFiltrado tipo="categoria" valor={categoria} />;
}
