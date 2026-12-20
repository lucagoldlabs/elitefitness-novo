import { createFileRoute } from "@tanstack/react-router";
import { ContaPage } from "@/routes/conta";

export const Route = createFileRoute("/$slug/conta")({
  head: ({ params }) => ({
    meta: [
      { title: `Minha conta — ${params.slug} | Elite Fitness` },
      { name: "description", content: `Acesse sua conta e acompanhe seus pedidos na loja ${params.slug} da Elite Fitness.` },
      { property: "og:title", content: `Minha conta — ${params.slug} | Elite Fitness` },
      { property: "og:description", content: `Acesse sua conta e acompanhe seus pedidos na loja ${params.slug} da Elite Fitness.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (search: Record<string, unknown>) => {
    if (typeof search["redirect"] === "string") return { redirect: search["redirect"] };
    return {};
  },
  component: ContaPage,
});
