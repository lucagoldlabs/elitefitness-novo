import { describe, expect, it } from "vitest";
import { brandKey, brandsOf, groupByBrand } from "@/lib/search";

describe("brand filters", () => {
  it("merges brands that differ only by case or spacing", () => {
    const products = [
      { marca: "Gold Labs" },
      { marca: "GOLD LABS" },
      { marca: " Gold   Labs " },
      { marca: "Muscle Labs" },
    ];

    expect(brandsOf(products)).toEqual(["GOLD LABS", "MUSCLE LABS"]);
  });

  it("normalizes a brand name to uppercase", () => {
    expect(brandKey("  gold   labs ")).toBe("GOLD LABS");
  });

  it("groups products from the same brand together", () => {
    const products = [
      { marca: "Gold Labs", nome: "A" },
      { marca: "Muscle Labs", nome: "B" },
      { marca: "GOLD LABS", nome: "C" },
    ];

    expect(groupByBrand(products)).toEqual([
      { marca: "GOLD LABS", itens: [products[0], products[2]] },
      { marca: "MUSCLE LABS", itens: [products[1]] },
    ]);
  });
});
