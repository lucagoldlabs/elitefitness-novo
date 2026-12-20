import { describe, expect, it } from "vitest";

import { resolveImageUrl } from "@/lib/image-url";

describe("resolveImageUrl", () => {
  it("maps legacy image-proxy paths to the original store", () => {
    expect(resolveImageUrl("/api/img-proxy?src=%2Fuploads%2Fprodutos%2F1516.jpg")).toBe(
      "https://atomopharma.app.br/api/img-proxy?src=%2Fuploads%2Fprodutos%2F1516.jpg",
    );
  });

  it("keeps absolute and storage references untouched", () => {
    expect(resolveImageUrl("https://example.com/foto.jpg")).toBe("https://example.com/foto.jpg");
    expect(resolveImageUrl("storage:produtos/foto.jpg")).toBe("storage:produtos/foto.jpg");
    expect(resolveImageUrl("")).toBe("");
  });
});
