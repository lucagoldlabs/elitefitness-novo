import { createFileRoute } from "@tanstack/react-router";
import { CatalogoFiltrado } from "@/components/store/catalogo-filtrado";
import { catalogQuery } from "@/lib/store-query";

export const Route = createFileRoute("/$slug/promocoes")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  head: ({ params }) => ({
    meta: [
      { title: `Promoções do dia — ${params.slug} | Elite Fitness` },
      { name: "description", content: `Confira as promoções disponíveis na loja ${params.slug} da loja ${params.slug} da Elite Fitness.` },
      { property: "og:title", content: `Promoções do dia — ${params.slug} | Elite Fitness` },
      { property: "og:description", content: `Confira as promoções disponíveis na loja ${params.slug} da loja ${params.slug} da Elite Fitness.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VendorPromocoesPage,
});

function VendorPromocoesPage() {
  return <CatalogoFiltrado tipo="promocao" />;
}
