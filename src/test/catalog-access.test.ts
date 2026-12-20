import { describe, expect, it } from "vitest";
import { loadEnv } from "vite";

const env = loadEnv("development", process.cwd(), "VITE_");
const url = env["VITE_SUPABASE_URL"];
const key = env["VITE_SUPABASE_PUBLISHABLE_KEY"];

async function publicRequest(path: string, body?: object) {
  if (!url || !key) throw new Error("Catalog integration test configuration is missing");
  return fetch(`${url}/rest/v1/${path}`, {
    method: body ? "POST" : "GET",
    headers: { apikey: key, "Content-Type": "application/json" },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

async function backendAvailable() {
  if (!url || !key) return false;
  try {
    const response = await fetch(`${url}/rest/v1/`, {
      headers: { apikey: key },
      signal: AbortSignal.timeout(2500),
    });
    return response.status < 500;
  } catch {
    return false;
  }
}

const describeWithBackend = (await backendAvailable()) ? describe : describe.skip;

describeWithBackend("Public catalog database access", () => {
  it("does not treat an unregistered product as publicly visible", async () => {
    const response = await publicRequest("rpc/is_public_catalog_product", {
      product_id: "security-regression-unregistered-product",
    });
    expect(response.ok).toBe(true);
    expect(await response.json()).toBe(false);
  });

  it("keeps registered catalog products readable without signing in", async () => {
    const response = await publicRequest("products?select=id&limit=1");
    expect(response.ok).toBe(true);
    const products = await response.json() as Array<{ id: string }>;
    const product = products[0];
    if (!product) throw new Error("Expected a real public catalog product");
    const visibility = await publicRequest("rpc/is_public_catalog_product", {
      product_id: product.id,
    });
    expect(visibility.ok).toBe(true);
    expect(await visibility.json()).toBe(true);
  });
});