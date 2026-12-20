import { createFileRoute } from "@tanstack/react-router";
import { CatalogoFiltrado } from "@/components/store/catalogo-filtrado";
import { catalogQuery } from "@/lib/store-query";

export const Route = createFileRoute("/promocoes")({
  loader: ({ context }) => context.queryClient.ensureQueryData(catalogQuery),
  head: () => ({
    meta: [
      { title: "Promoções do dia — Elite Fitness" },
      { name: "description", content: "Confira as promoções disponíveis na Elite Fitness." },
      { property: "og:title", content: "Promoções do dia — Elite Fitness" },
      { property: "og:description", content: "Confira as promoções disponíveis na Elite Fitness." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PromocoesPage,
});

function PromocoesPage() {
  return <CatalogoFiltrado tipo="promocao" />;
}
