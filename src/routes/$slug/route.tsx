import { createFileRoute, Outlet, Link } from "@tanstack/react-router";
import { catalogQuery } from "@/lib/store-query";
import { getVendedorBySlug } from "@/lib/vendedores.functions";
import type { Vendedor } from "@/lib/vendedores.functions";
import { VendorSiteCtx } from "@/lib/vendor-site-context";
import { LOJA } from "@/config/loja";

export const Route = createFileRoute("/$slug")({
  loader: async ({ context, params }) => {
    const [catalogResult, vendedorResult] = await Promise.allSettled([
      context.queryClient.ensureQueryData(catalogQuery),
      getVendedorBySlug({ data: { slug: params.slug } }),
    ]);
    if (catalogResult.status === "rejected") throw catalogResult.reason;
    if (vendedorResult.status === "fulfilled") {
      return { vendedor: vendedorResult.value, notFound: false as const };
    }
    return { vendedor: null, notFound: true as const };
  },
  head: ({ loaderData }) => {
    const v = (loaderData as any)?.vendedor as Vendedor | undefined;
    const nome = v?.nome || LOJA.nome;
    return {
      meta: [
        { title: `${nome} — Loja` },
        { name: "description", content: v?.slogan || LOJA.slogan },
        { property: "og:title", content: nome },
        { property: "og:description", content: v?.slogan || LOJA.slogan },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: VendorLayout,
});

function VendorLayout() {
  const data = Route.useLoaderData() as { vendedor: Vendedor | null; notFound?: boolean };
  const { slug } = Route.useParams();
  if (data?.notFound || !data?.vendedor) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="font-display text-3xl font-bold">Loja não encontrada</h1>
        <p className="text-muted-foreground">Este link não está disponível no momento.</p>
        <Link
          to="/"
          className="rounded-xl bg-gold px-5 py-2.5 text-sm font-bold text-primary-foreground"
        >
          Ir para a loja principal
        </Link>
      </div>
    );
  }
  return (
    <VendorSiteCtx.Provider value={{ vendedor: data.vendedor, slug }}>
      <Outlet />
    </VendorSiteCtx.Provider>
  );
}
