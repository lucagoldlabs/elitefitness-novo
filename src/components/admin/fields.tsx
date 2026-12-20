import { useState } from "react";
import { Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

export function Field({
  label,
  value,
  onChange,
  type = "text",
  required = false,
  placeholder,
}: {
  label: string;
  value: string | number;
  onChange: (v: string) => void;
  type?: string;
  required?: boolean;
  placeholder?: string;
}) {
  return (
    <label className="grid gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <input
        className="h-11 min-w-0 rounded-md border border-input bg-background px-3 text-foreground"
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        required={required}
        placeholder={placeholder}
        step={type === "number" ? "any" : undefined}
      />
    </label>
  );
}

export function Check({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center gap-3 py-2 text-sm">
      <input
        type="checkbox"
        className="size-4 accent-primary"
        checked={value}
        onChange={(e) => onChange(e.target.checked)}
      />
      {label}
    </label>
  );
}

export function ImageField({
  label,
  value,
  onChange,
  preview,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  preview?: string;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="space-y-3">
      <Field label={label} value={value} onChange={onChange} />
      {(preview || value.startsWith("https://")) && (
        <img alt={label} src={preview || value} className="h-32 w-32 rounded-md object-cover" />
      )}
      <Button asChild variant="outline" disabled={busy}>
        <label className="cursor-pointer">
          <Upload />
          {busy ? "Enviando…" : "Enviar foto"}
          <input
            type="file"
            className="sr-only"
            accept="image/jpeg,image/png,image/webp"
            disabled={busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              setError("");
              if (
                !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
                file.size > 5 * 1024 * 1024
              ) {
                setError("Envie JPG, PNG ou WebP até 5 MB.");
                return;
              }
              setBusy(true);
              try {
                const path = `${crypto.randomUUID()}.${file.type.split("/")[1]}`;
                const { error } = await supabase.storage.from("loja-imagens").upload(path, file);
                if (error) throw error;
                onChange(`storage:${path}`);
              } catch {
                setError("Não foi possível enviar a foto.");
              } finally {
                setBusy(false);
              }
            }}
          />
        </label>
      </Button>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
