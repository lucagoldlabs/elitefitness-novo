import { createFileRoute } from "@tanstack/react-router";
import { CheckoutPage } from "@/routes/checkout";

export const Route = createFileRoute("/$slug/checkout")({
  head: ({ params }) => ({
    meta: [
      { title: `Checkout seguro — ${params.slug} | Elite Fitness` },
      { name: "description", content: `Finalize seu pedido com segurança na loja ${params.slug} da Elite Fitness.` },
      { property: "og:title", content: `Checkout seguro — ${params.slug} | Elite Fitness` },
      { property: "og:description", content: `Finalize seu pedido com segurança na loja ${params.slug} da Elite Fitness.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CheckoutPage,
});
