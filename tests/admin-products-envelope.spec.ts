// Regression tests for the admin product create/update response envelope.
//
// The admin client unwraps these responses (`result.data?.product` in
// ProductManager) before mapping them into rows — this locks the `{ product }`
// envelope shape produced by the route handlers so the client contract cannot
// silently change without these tests failing.

import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mockProduct = {
  id: 41,
  name: "Test GPU",
  slug: "test-gpu",
  sku: "GPU-TEST-1",
  description: null,
  price: "499.99",
  stock: 8,
  isActive: true,
  category: { id: 1, name: "Graphics Cards" },
  images: [],
};

vi.mock("@/lib/csrf", () => ({ verifyCsrf: vi.fn(async () => true) }));
vi.mock("@/lib/auth", () => ({ requireAdmin: vi.fn(async () => ({ id: 1, role: "ADMIN" })) }));
vi.mock("@/lib/services/products", () => ({
  createProduct: vi.fn(async () => ({ ...mockProduct })),
  updateProduct: vi.fn(async () => ({ ...mockProduct })),
  deleteProduct: vi.fn(async () => {}),
}));

import { POST as createProductRoute } from "@/app/api/admin/products/route";
import { PATCH as updateProductRoute } from "@/app/api/admin/products/[id]/route";
import { createProduct, updateProduct } from "@/lib/services/products";

describe("admin product create/update response envelope", () => {
  afterEach(() => vi.clearAllMocks());

  it("POST wraps the created product under .product with its category", async () => {
    const res = await createProductRoute(
      new NextRequest("http://localhost/api/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Test GPU", price: "499.99", stock: 8, categoryId: 1 }),
      }),
    );
    const body = await res.json();
    expect(res.status).toBe(201);
    expect(body.error).toBeUndefined();
    expect(body.product).toMatchObject(mockProduct);
    expect(body.product.category.id).toBe(1);
    expect(createProduct).toHaveBeenCalledTimes(1);
  });

  it("PATCH wraps the updated product under .product with its category", async () => {
    const res = await updateProductRoute(
      new NextRequest("http://localhost/api/admin/products/41", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: "Renamed" }),
      }),
      { params: Promise.resolve({ id: "41" }) },
    );
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.product).toMatchObject(mockProduct);
    expect(body.product.category.name).toBe("Graphics Cards");
    expect(updateProduct).toHaveBeenCalledTimes(1);
  });
});