import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Check, Field, ImageField } from "@/components/admin/fields";
import type { StoreBanner } from "@/lib/store-schema";

const bannersTipos: { value: StoreBanner["tipo"]; label: string }[] = [
  { value: "destaque", label: "Destaque inicial" },
  { value: "frete", label: "Frete grátis" },
  { value: "envio", label: "Envio para todo Brasil" },
  { value: "cupom", label: "Cupom de desconto" },
  { value: "imagem", label: "Somente imagem" },
];

function newBanner(): StoreBanner {
  return {
    id: crypto.randomUUID(),
    disableGoldLabsFreteGratis: false,
    ativo: true,
    tipo: "imagem",
    selo: "",
    titulo: "",
    subtitulo: "",
    imagem: "",
    cupom: "",
    desconto: "",
    marca: "",
    botao: "",
    usarPadrao: false,
  };
}

export function BannersPanel({
  banners,
  images,
  onChange,
}: {
  banners: StoreBanner[];
  images: Record<string, string>;
  onChange: (banners: StoreBanner[]) => void;
}) {
  function update(index: number, patch: Partial<StoreBanner>) {
    onChange(
      banners.map((banner, current) => (current === index ? { ...banner, ...patch } : banner)),
    );
  }

  function remove(index: number) {
    onChange(banners.filter((_, current) => current !== index));
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= banners.length) return;
    const next = [...banners];
    const currentBanner = next[index];
    const targetBanner = next[target];
    if (!currentBanner || !targetBanner) return;
    next[index] = targetBanner;
    next[target] = currentBanner;
    onChange(next);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="max-w-2xl text-sm text-muted-foreground">
          Monte os banners que aparecem no topo da loja. Novos banners vêm como{" "}
          <strong>Somente imagem</strong> (banner limpo, só a imagem). Escolha outro tipo para
          adicionar textos automáticos ou personalizados.
        </p>
        <Button type="button" variant="outline" onClick={() => onChange([...banners, newBanner()])}>
          <Plus /> Adicionar banner
        </Button>
      </div>

      {banners.map((banner, index) => (
        <section key={banner.id} className="rounded-xl border border-border bg-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-4">
              <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold text-muted-foreground">
                Banner {index + 1}
              </span>
              <Check
                label="Ativo"
                value={banner.ativo}
                onChange={(value) => update(index, { ativo: value })}
              />
            </div>
            <div className="flex items-center gap-1">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Mover banner para cima"
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Mover banner para baixo"
                disabled={index === banners.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Excluir banner"
                onClick={() => remove(index)}
              >
                <Trash2 />
              </Button>
            </div>
          </div>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <label className="grid gap-2 text-sm">
              <span className="text-muted-foreground">Tipo do banner</span>
              <select
                className="h-11 rounded-md border border-input bg-background px-3 text-foreground"
                value={banner.tipo}
                onChange={(event) =>
                  update(index, { tipo: event.target.value as StoreBanner["tipo"] })
                }
              >
                {bannersTipos.map((tipo) => (
                  <option key={tipo.value} value={tipo.value}>
                    {tipo.label}
                  </option>
                ))}
              </select>
            </label>
            <Field
              label="Link do banner (opcional)"
              value={banner.link ?? ""}
              onChange={(value) => update(index, { link: value })}
              placeholder="/marca/Gold Labs ou /categoria/Peptídeo"
            />
            {banner.tipo !== "imagem" && (
              <>
                <Field
                  label="Selo / chamada curta"
                  value={banner.selo}
                  onChange={(value) => update(index, { selo: value })}
                  placeholder="Ex.: FRETE GRÁTIS"
                />
                <Field
                  label="Título"
                  value={banner.titulo}
                  onChange={(value) => update(index, { titulo: value })}
                  placeholder="Preencha o texto"
                />
                <Field
                  label="Subtítulo"
                  value={banner.subtitulo}
                  onChange={(value) => update(index, { subtitulo: value })}
                  placeholder="Preencha o texto"
                />
                <Field
                  label="Texto do botão"
                  value={banner.botao}
                  onChange={(value) => update(index, { botao: value })}
                  placeholder="Preencha o texto"
                />
              </>
            )}
            <div className="sm:col-span-2">
              <ImageField
                label={banner.tipo === "imagem" ? "Imagem do banner" : "Imagem de fundo (opcional)"}
                value={banner.imagem}
                onChange={(value) => update(index, { imagem: value })}
                preview={
                  images[banner.imagem] ||
                  (banner.imagem && !banner.imagem.startsWith("storage:") ? banner.imagem : "")
                }
              />
            </div>
          </div>

          {banner.tipo === "cupom" && (
            <div className="mt-5 grid gap-5 rounded-xl border border-primary/25 bg-primary/5 p-4 sm:grid-cols-3">
              <Field
                label="Cupom"
                value={banner.cupom}
                onChange={(value) => update(index, { cupom: value })}
                placeholder="Ex.: ELITE10"
              />
              <Field
                label="Desconto (%)"
                value={banner.desconto}
                onChange={(value) => update(index, { desconto: value })}
                placeholder="Ex.: 10"
              />
              <Field
                label="Marca (opcional)"
                value={banner.marca}
                onChange={(value) => update(index, { marca: value })}
                placeholder="Só se a promoção for de uma marca"
              />
            </div>
          )}
        </section>
      ))}

      {!banners.length && (
        <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
          Nenhum banner cadastrado. Adicione o primeiro para aparecer no topo da loja.
        </p>
      )}
    </div>
  );
}
