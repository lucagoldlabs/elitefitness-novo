import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  LOCAL_CUSTOMER_STORAGE_KEY,
  clearLocalCustomer,
  hasCustomerContact,
  isLocalCustomerId,
  readLocalCustomer,
  saveLocalCustomer,
} from "@/lib/local-customer";

function createStorage(): Storage {
  const values = new Map<string, string>();
  return {
    get length() {
      return values.size;
    },
    clear() {
      values.clear();
    },
    getItem(key) {
      return values.get(key) ?? null;
    },
    key(index) {
      return Array.from(values.keys())[index] ?? null;
    },
    removeItem(key) {
      values.delete(key);
    },
    setItem(key, value) {
      values.set(key, String(value));
    },
  };
}

describe("Local customer registration", () => {
  beforeEach(() => {
    Object.defineProperty(window, "localStorage", {
      value: createStorage(),
      configurable: true,
    });
  });

  afterEach(() => {
    window.localStorage.clear();
  });

  it("accepts any name and phone number without validation", () => {
    const saved = saveLocalCustomer({ nome: "Zé Tudo @!#", whatsapp: "abc-123" });
    const stored = readLocalCustomer();

    expect(saved.profile.nome).toBe("Zé Tudo @!#");
    expect(saved.profile.whatsapp).toBe("abc-123");
    expect(stored?.profile.nome).toBe("Zé Tudo @!#");
    expect(stored?.profile.whatsapp).toBe("abc-123");
    expect(isLocalCustomerId(saved.user.id)).toBe(true);
    expect(window.localStorage.getItem(LOCAL_CUSTOMER_STORAGE_KEY)).toBeTruthy();
  });

  it("keeps the same local customer when profile is updated and clears it on logout", () => {
    const first = saveLocalCustomer({ nome: "Ana", whatsapp: "1" });
    const updated = saveLocalCustomer({ nome: "Ana Maria", whatsapp: "2" });

    expect(updated.user.id).toBe(first.user.id);
    expect(updated.profile.created_at).toBe(first.profile.created_at);
    expect(updated.profile.nome).toBe("Ana Maria");

    clearLocalCustomer();
    expect(readLocalCustomer()).toBeNull();
  });

  it("detects whether a customer already has name and phone saved", () => {
    expect(hasCustomerContact(null)).toBe(false);
    expect(hasCustomerContact({ nome: "Ana", whatsapp: "" })).toBe(false);
    expect(hasCustomerContact({ nome: "Ana", whatsapp: "1" })).toBe(true);
  });
});
