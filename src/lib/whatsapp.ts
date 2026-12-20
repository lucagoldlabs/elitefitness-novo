export function normalizeWhatsapp(value: string | null | undefined): string {
  const digits = String(value ?? "")
    .replace(/\D/g, "")
    .replace(/^0+/, "");
  if (!digits) return "";
  if (digits.startsWith("55") && digits.length >= 12) return digits;
  return `55${digits}`;
}

export function whatsappLink(value: string | null | undefined, mensagem?: string): string {
  const numero = normalizeWhatsapp(value);
  const base = `https://wa.me/${numero}`;
  return mensagem ? `${base}?text=${encodeURIComponent(mensagem)}` : base;
}
