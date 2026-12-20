import { useEffect, useState } from "react";
import { Loader2, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { StoreSettings } from "@/lib/store-schema";
import { freightForState } from "@/lib/shipping";

const brl = (value: number) =>
  value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function ShippingLookup({ settings }: { settings: StoreSettings }) {
  const [cep, setCep] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("elite-frete");
      if (!saved) return;
      const parsed = JSON.parse(saved) as { cep?: string; info?: string };
      if (parsed.cep) setCep(parsed.cep);
      if (parsed.info) setInfo(parsed.info);
    } catch {
      // ignore invalid local data
    }
  }, []);

  async function consultar(cepInput = cep) {
    const clean = cepInput.replace(/\D/g, "");
    if (clean.length !== 8) return;
    setLoading(true);
    setInfo("Consultando...");
    try {
      const response = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      const address = await response.json();
      if (address.erro) {
        setInfo("CEP não encontrado. Confira o número e tente novamente.");
        return;
      }
      const uf = (address.uf || "").toUpperCase();
      const gold = freightForState(settings.freteGoldLabs, uf);
      const outros = freightForState(settings.frete, uf);
      const value = Math.max(gold, outros);
      const local = `${address.localidade}/${address.uf}`;
      const gratisGold =
        settings.freteGratisGoldLabsMinQty > 0 && !settings.disableGoldLabsFreteGratis;
      const message =
        value <= 0
          ? `${local}: Frete grátis`
          : `${local}: ${brl(value)}${
              gratisGold
                ? ` · grátis Gold Labs a partir de ${settings.freteGratisGoldLabsMinQty} produtos`
                : ""
            }`;
      setInfo(message);
      localStorage.setItem(
        "elite-frete",
        JSON.stringify({
          cep: clean.replace(/(\d{5})(\d{3})/, "$1-$2"),
          uf,
          valorGold: gold,
          valorOutros: outros,
          valor: value,
          info: message,
        }),
      );
    } catch {
      setInfo("Não foi possível consultar o frete agora.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mt-4 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-extrabold sm:text-base">
          <Truck className="size-4 text-primary" /> CONSULTAR FRETE
        </h2>
        {settings.freteGratisGoldLabsMinQty > 0 && !settings.disableGoldLabsFreteGratis && (
          <span className="rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-[11px] font-bold text-primary">
            Frete grátis a partir de {settings.freteGratisGoldLabsMinQty} produtos Gold Labs
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Informe seu CEP para ver o valor do frete até você.
      </p>
      <div className="mt-3 flex flex-col gap-2 sm:flex-row">
        <input
          value={cep}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "").slice(0, 8);
            setCep(digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") void consultar();
          }}
          inputMode="numeric"
          maxLength={9}
          placeholder="Digite seu CEP..."
          className="h-12 flex-1 rounded-xl border border-input bg-background px-4 text-sm outline-none focus:border-ring"
        />
        <Button
          disabled={cep.replace(/\D/g, "").length !== 8 || loading}
          onClick={() => consultar()}
          className="h-12 rounded-xl bg-gold px-5 text-sm font-bold text-primary-foreground disabled:opacity-50"
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : "Consultar"}
        </Button>
      </div>
      {info && (
        <p
          className={`mt-3 text-sm font-semibold ${
            info.includes("grátis") ? "text-primary" : "text-muted-foreground"
          }`}
        >
          {info}
        </p>
      )}
    </section>
  );
}
