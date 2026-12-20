import { createFileRoute } from "@tanstack/react-router";
import { CatalogoFiltrado } from "@/components/store/catalogo-filtrado";
import { catalogQuery } from "@/lib/store-query";

export const Route = createFileRoute("/$slug/marca/$marca")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  head: ({ params }) => ({
    meta: [
      { title: `${params.marca} — ${params.slug} | Elite Fitness` },
      { name: "description", content: `Confira os produtos da marca ${params.marca} na loja ${params.slug} da loja ${params.slug} da Elite Fitness.` },
      { property: "og:title", content: `${params.marca} — ${params.slug} | Elite Fitness` },
      { property: "og:description", content: `Confira os produtos da marca ${params.marca} na loja ${params.slug} da loja ${params.slug} da Elite Fitness.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VendorMarcaPage,
});

function VendorMarcaPage() {
  const { marca } = Route.useParams();
  return <CatalogoFiltrado tipo="marca" valor={marca} />;
}
