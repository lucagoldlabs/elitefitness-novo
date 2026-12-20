import type { CustomerProfile } from "@/lib/customers.functions";

export const LOCAL_CUSTOMER_STORAGE_KEY = "elite-local-customer";
export const LOCAL_CUSTOMER_EVENT = "elite-local-customer-changed";
export const LOCAL_CUSTOMER_ID_PREFIX = "local-";

export type LocalCustomer = {
  user: { id: string; email: string | null };
  profile: CustomerProfile;
};

export function isLocalCustomerId(id: string | null | undefined) {
  return Boolean(id?.startsWith(LOCAL_CUSTOMER_ID_PREFIX));
}

export function hasCustomerContact(
  profile: { nome?: string | null; whatsapp?: string | null } | null | undefined,
) {
  return Boolean(profile?.nome?.trim() && profile?.whatsapp?.trim());
}

function notify() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(LOCAL_CUSTOMER_EVENT));
}

function asText(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

function parseLocalCustomer(raw: unknown): LocalCustomer | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Record<string, unknown>;
  const profileRaw = data["profile"];
  if (!profileRaw || typeof profileRaw !== "object") return null;
  const profileData = profileRaw as Record<string, unknown>;
  const id = asText(profileData["id"]);
  if (!isLocalCustomerId(id)) return null;

  const profile: CustomerProfile = {
    id,
    email: asText(profileData["email"]),
    nome: asText(profileData["nome"]),
    whatsapp: asText(profileData["whatsapp"]),
    cpf: asText(profileData["cpf"]),
    cep: asText(profileData["cep"]),
    endereco: asText(profileData["endereco"]),
    numero: asText(profileData["numero"]),
    bairro: asText(profileData["bairro"]),
    complemento: asText(profileData["complemento"]),
    cidade: asText(profileData["cidade"]),
    estado: asText(profileData["estado"]),
    created_at: asText(profileData["created_at"]),
    updated_at: asText(profileData["updated_at"]),
  };

  return {
    user: { id: profile.id, email: profile.email || null },
    profile,
  };
}

export function readLocalCustomer(): LocalCustomer | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_CUSTOMER_STORAGE_KEY);
    if (!raw) return null;
    return parseLocalCustomer(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveLocalCustomer(input: { nome?: string; whatsapp?: string }): LocalCustomer {
  const existing = readLocalCustomer();
  const now = new Date().toISOString();
  const id = existing?.user.id ?? `${LOCAL_CUSTOMER_ID_PREFIX}${Date.now()}`;
  const profile: CustomerProfile = {
    id,
    email: existing?.profile.email || "cliente_local@elitefitness.com",
    nome: input.nome ?? existing?.profile.nome ?? "",
    whatsapp: input.whatsapp ?? existing?.profile.whatsapp ?? "",
    cpf: existing?.profile.cpf ?? "",
    cep: existing?.profile.cep ?? "",
    endereco: existing?.profile.endereco ?? "",
    numero: existing?.profile.numero ?? "",
    bairro: existing?.profile.bairro ?? "",
    complemento: existing?.profile.complemento ?? "",
    cidade: existing?.profile.cidade ?? "",
    estado: existing?.profile.estado ?? "",
    created_at: existing?.profile.created_at || now,
    updated_at: now,
  };
  const customer: LocalCustomer = {
    user: { id, email: profile.email },
    profile,
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(LOCAL_CUSTOMER_STORAGE_KEY, JSON.stringify(customer));
    } catch (error) {
      void error;
    }
    notify();
  }
  return customer;
}

export function clearLocalCustomer() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(LOCAL_CUSTOMER_STORAGE_KEY);
  } catch (error) {
    void error;
  }
  notify();
}
