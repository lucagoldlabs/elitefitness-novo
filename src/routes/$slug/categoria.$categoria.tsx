import { createFileRoute } from "@tanstack/react-router";
import { CatalogoFiltrado } from "@/components/store/catalogo-filtrado";
import { catalogQuery } from "@/lib/store-query";

export const Route = createFileRoute("/$slug/categoria/$categoria")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  head: ({ params }) => ({
    meta: [
      { title: `${params.categoria} — ${params.slug} | Elite Fitness` },
      { name: "description", content: `Confira a categoria ${params.categoria} na loja ${params.slug} da loja ${params.slug} da Elite Fitness.` },
      { property: "og:title", content: `${params.categoria} — ${params.slug} | Elite Fitness` },
      { property: "og:description", content: `Confira a categoria ${params.categoria} na loja ${params.slug} da loja ${params.slug} da Elite Fitness.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VendorCategoriaPage,
});

function VendorCategoriaPage() {
  const { categoria } = Route.useParams();
  return <CatalogoFiltrado tipo="categoria" valor={categoria} />;
}
