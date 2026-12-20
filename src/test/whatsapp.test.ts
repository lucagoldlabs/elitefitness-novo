import { describe, it, expect } from "vitest";
import { normalizeWhatsapp, whatsappLink } from "@/lib/whatsapp";

describe("WhatsApp links", () => {
  it("keeps a number that already has the country code", () => {
    expect(normalizeWhatsapp("5511999999999")).toBe("5511999999999");
  });
  it("adds the country code to a local number", () => {
    expect(normalizeWhatsapp("(11) 99999-9999")).toBe("5511999999999");
  });
  it("removes a leading zero before adding the country code", () => {
    expect(normalizeWhatsapp("011999999999")).toBe("5511999999999");
  });
  it("builds the order and receipt links from the same setting", () => {
    const numero = "11999999999";
    expect(whatsappLink(numero, "Pedido #1")).toBe(
      "https://wa.me/5511999999999?text=Pedido%20%231",
    );
    expect(whatsappLink(numero)).toBe("https://wa.me/5511999999999");
  });
});
