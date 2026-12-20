import { useCallback } from "react";
import { useServerFn } from "@tanstack/react-start";
import { recordAbandonedCart, recordGuestAbandonedCart } from "@/lib/customers.functions";
import { isLocalCustomerId } from "@/lib/local-customer";

export type AbandonedCartCustomer = {
  user: { id: string } | null;
  profile: { nome: string; whatsapp: string } | null;
};

export type AbandonedCartPayload = {
  itens: { id: string; nome: string; quantidade: number; preco: number }[];
  total: number;
  vendedor_id?: string;
};

export function useAbandonedCartRecorder() {
  const registrarAutenticado = useServerFn(recordAbandonedCart);
  const registrarConvidado = useServerFn(recordGuestAbandonedCart);

  return useCallback(
    (payload: AbandonedCartPayload, customer: AbandonedCartCustomer) => {
      if (!customer.user || !customer.profile) return Promise.resolve({ ok: false });
      const nome = customer.profile.nome.trim();
      const whatsapp = customer.profile.whatsapp.trim();
      if (!nome || !whatsapp || !payload.itens.length) {
        return Promise.resolve({ ok: false });
      }
      if (isLocalCustomerId(customer.user.id)) {
        return registrarConvidado({
          data: {
            local_id: customer.user.id,
            nome,
            whatsapp,
            itens: payload.itens,
            total: payload.total,
            ...(payload.vendedor_id ? { vendedor_id: payload.vendedor_id } : {}),
          },
        });
      }
      return registrarAutenticado({
        data: {
          nome,
          whatsapp,
          itens: payload.itens,
          total: payload.total,
          ...(payload.vendedor_id ? { vendedor_id: payload.vendedor_id } : {}),
        },
      });
    },
    [registrarAutenticado, registrarConvidado],
  );
}
