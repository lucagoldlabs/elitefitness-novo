import { createFileRoute } from "@tanstack/react-router";
import { VitrineVendedor } from "@/components/store/vitrine-vendedor";

export const Route = createFileRoute("/$slug/")({
  head: ({ params }) => ({
    meta: [
      { title: `Catálogo — ${params.slug} | Elite Fitness` },
      { name: "description", content: `Confira os produtos disponíveis na loja ${params.slug} da Elite Fitness.` },
      { property: "og:title", content: `Catálogo — ${params.slug} | Elite Fitness` },
      { property: "og:description", content: `Confira os produtos disponíveis na loja ${params.slug} da Elite Fitness.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VendorStorePage,
});

function VendorStorePage() {
  return <VitrineVendedor />;
}
