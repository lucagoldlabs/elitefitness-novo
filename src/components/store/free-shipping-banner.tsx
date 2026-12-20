import { CheckCircle2, Truck } from "lucide-react";
import { cartTotals, type PricingSettings, type ShippingItem } from "@/lib/shipping";

export function GoldLabsFreeShippingBar({
  itens,
  settings,
  compact = false,
}: {
  itens: ShippingItem[];
  settings: PricingSettings;
  compact?: boolean;
}) {
  const totals = cartTotals(itens, settings);
  if (totals.freeShippingMinQty <= 0 || totals.freeShippingQuantity <= 0) return null;

  const plural = (n: number) => (n === 1 ? "produto" : "produtos");

  if (compact) {
    return (
      <div
        className={`pointer-events-auto flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-bold shadow-sm backdrop-blur ${
          totals.isFreteGratis
            ? "border-emerald-500/40 bg-emerald-950/90 text-emerald-300"
            : "border-primary/40 bg-card/95 text-primary"
        }`}
      >
        <Truck className="size-3.5 shrink-0" />
        <span>
          {totals.isFreteGratis
            ? "Frete Grátis GOLD LABS liberado!"
            : `Faltam ${totals.remainingForFreeShipping} ${plural(totals.remainingForFreeShipping)} GOLD LABS p/ Frete Grátis`}
        </span>
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl border p-3 ${
        totals.isFreteGratis
          ? "border-emerald-500/40 bg-emerald-500/10"
          : "border-primary/30 bg-primary/5"
      }`}
    >
      <div className="flex items-start gap-2">
        {totals.isFreteGratis ? (
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-500" />
        ) : (
          <Truck className="mt-0.5 size-4 shrink-0 text-primary" />
        )}
        <div className="min-w-0 flex-1">
          <p
            className={`text-xs font-bold ${
              totals.isFreteGratis ? "text-emerald-500" : "text-primary"
            }`}
          >
            {totals.isFreteGratis
              ? "Frete Grátis GOLD LABS liberado!"
              : `Faltam ${totals.remainingForFreeShipping} ${plural(totals.remainingForFreeShipping)} GOLD LABS para Frete Grátis`}
          </p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {totals.isFreteGratis
              ? `Você atingiu ${totals.freeShippingMinQty} produtos Gold Labs.`
              : `${totals.freeShippingQuantity} de ${totals.freeShippingMinQty} produtos Gold Labs`}
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                totals.isFreteGratis ? "bg-emerald-500" : "bg-gold"
              }`}
              style={{ width: `${totals.freeShippingProgress}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
