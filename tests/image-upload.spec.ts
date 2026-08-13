// Integration tests for product image uploads (Phase 9).
//
// These verify the upload security boundaries:
//   - files are validated by MAGIC BYTES, never by the client file name or
//     MIME type — a renamed executable or arbitrary text is rejected,
//   - there is a size ceiling and an empty-file rejection,
//   - stored file names are server-generated UUIDs (no user-controlled path),
//   - the first image of a product becomes the primary; later uploads sort
//     after it; setPrimaryImage/deleteImage preserve the invariant,
//   - a failed upload never leaves a row or an orphan file.

import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createTestDatabase, TestDatabase } from "./helpers/test-db";
import {
  assertUploadSize,
  detectImageType,
  isPublicAsset,
  isSafePublicAssetUrl,
  MAX_UPLOAD_BYTES,
  validateImageUpload,
} from "@/lib/image";
import {
  deleteImage,
  listProductImages,
  setPrimaryImage,
  uploadProductImage,
} from "@/lib/services/uploads";

let testDb: TestDatabase;
let uploadDir: string;
let productId: number;
let categoryId: number;

beforeAll(async () => {
  testDb = createTestDatabase();
  uploadDir = mkdtempSync(join(tmpdir(), "miyabi-uploads-"));
  const category = await testDb.client.category.create({
    data: { name: `Img Cat ${Date.now()}`, slug: `img-cat-${Date.now()}` },
  });
  categoryId = category.id;
  const product = await testDb.client.product.create({
    data: {
      name: "Img GPU",
      slug: `img-gpu-${Date.now()}`,
      sku: `IMGGPU-${Date.now()}`,
      price: 10,
      stock: 10,
      categoryId: category.id,
    },
  });
  productId = product.id;
}, 120_000);

afterAll(() => {
  testDb.cleanup();
  rmSync(uploadDir, { recursive: true, force: true });
});

function pngBytes(): Uint8Array {
  return new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0, 0, 0, 0, 0]);
}

function jpegBytes(): Uint8Array {
  return new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]);
}

function gifBytes(): Uint8Array {
  return new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0, 0, 0]);
}

function webpBytes(): Uint8Array {
  return new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0, 0, 0, 0]);
}

describe("detectImageType", () => {
  it("detects PNG, JPEG, GIF and WebP by signature", () => {
    expect(detectImageType(pngBytes())?.ext).toBe("png");
    expect(detectImageType(jpegBytes())?.ext).toBe("jpg");
    expect(detectImageType(gifBytes())?.ext).toBe("gif");
    expect(detectImageType(webpBytes())?.ext).toBe("webp");
  });

  it("rejects non-images, renamed executables and truncated buffers", () => {
    expect(detectImageType(new Uint8Array([0x4d, 0x5a, 0x90, 0x00]))).toBeNull(); // "MZ" (DOS/EXE)
    expect(detectImageType(new Uint8Array(Buffer.from("#!/bin/sh rm -rf /")))).toBeNull();
    expect(detectImageType(new Uint8Array([0x89, 0x50]))).toBeNull(); // truncated PNG
    expect(detectImageType(new Uint8Array([]))).toBeNull();
  });

  it("rejects a RIFF file that is not actually a WebP", () => {
    // RIFF + a different chunk type (e.g. "WAVE").
    const wave = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]);
    expect(detectImageType(wave)).toBeNull();
  });
});

describe("assertUploadSize", () => {
  it("accepts a file exactly at the size ceiling", () => {
    expect(() => assertUploadSize(MAX_UPLOAD_BYTES)).not.toThrow();
  });

  it("rejects a file above the ceiling with a 400 error", () => {
    try {
      assertUploadSize(MAX_UPLOAD_BYTES + 1);
      expect.unreachable("expected assertUploadSize to throw");
    } catch (error) {
      expect((error as { statusCode?: number }).statusCode).toBe(400);
      expect((error as { message?: string }).message).toMatch(/too large/);
    }
  });
});

describe("isSafePublicAssetUrl", () => {
  it("accepts seed and uploaded asset paths", () => {
    expect(isSafePublicAssetUrl("/images/products/gpu.jpg")).toBe(true);
    expect(isSafePublicAssetUrl("/uploads/products/4c6a9c2e-3d1f-4a2b-9c8d-1f2e3d4c5b6a.png")).toBe(true);
  });

  it("rejects traversal, non-absolute and backslash paths", () => {
    expect(isSafePublicAssetUrl("/../../etc/passwd")).toBe(false);
    expect(isSafePublicAssetUrl("/images/../secret.jpg")).toBe(false);
    expect(isSafePublicAssetUrl("images/gpu.jpg")).toBe(false);
    expect(isSafePublicAssetUrl("/images/foo\\..\\bar.jpg")).toBe(false);
    expect(isSafePublicAssetUrl("")).toBe(false);
  });
});

describe("isPublicAsset", () => {
  it("returns false for traversal or malformed urls without touching the disk", () => {
    expect(isPublicAsset("/../etc/passwd")).toBe(false);
    expect(isPublicAsset("/images/..%2fsecret")).toBe(false);
    expect(isPublicAsset("")).toBe(false);
    expect(isPublicAsset("relative/path.jpg")).toBe(false);
  });
});

describe("validateImageUpload", () => {
  it("returns the detected type for a valid image", () => {
    expect(validateImageUpload(pngBytes()).mime).toBe("image/png");
  });

  it("rejects an empty file with 400", () => {
    expect(() => validateImageUpload(new Uint8Array([]))).toThrowError(/choose an image/);
  });

  it("rejects an oversized file with 400", () => {
    expect(() => validateImageUpload(new Uint8Array(MAX_UPLOAD_BYTES + 1))).toThrowError(/too large/);
  });

  it("rejects a file that is not a known image with 400", () => {
    expect(() => validateImageUpload(new Uint8Array(Buffer.from("plain text, definitely not an image")))).toThrowError(
      /Unsupported file type/,
    );
  });
});

describe("uploadProductImage", () => {
  it("writes a UUID-named file and creates the row (first image becomes primary)", async () => {
    const before = readdirSync(uploadDir).length;
    const result = await uploadProductImage(productId, pngBytes(), testDb.client, uploadDir);

    expect(result.image.isPrimary).toBe(true);
    expect(result.image.sortOrder).toBe(0);
    expect(result.image.url).toMatch(/^\/uploads\/products\/[0-9a-f-]{36}\.png$/);

    const fileName = result.image.url.split("/").pop()!;
    expect(existsSync(join(uploadDir, fileName))).toBe(true);
    expect(readdirSync(uploadDir).length).toBe(before + 1);

    const stored = await testDb.client.productImage.findUnique({ where: { id: result.image.id } });
    expect(stored?.productId).toBe(productId);
    expect(stored?.url).toBe(result.image.url);
  });

  it("later uploads are non-primary and sort after the first", async () => {
    const second = await uploadProductImage(productId, jpegBytes(), testDb.client, uploadDir);

    expect(second.image.isPrimary).toBe(false);
    expect(second.image.sortOrder).toBe(1);
    expect(second.images).toHaveLength(2);
    expect(second.images.filter((image) => image.isPrimary)).toHaveLength(1);
  });

  it("throws 404 for a nonexistent product and writes no file", async () => {
    const before = readdirSync(uploadDir).length;
    await expect(uploadProductImage(999_999, pngBytes(), testDb.client, uploadDir)).rejects.toMatchObject({ statusCode: 404 });
    expect(readdirSync(uploadDir).length).toBe(before);
  });

  it("rejects invalid bytes with 400 and leaves no row or file", async () => {
    const before = readdirSync(uploadDir).length;
    const imagesBefore = await testDb.client.productImage.count({ where: { productId } });

    await expect(
      uploadProductImage(productId, new Uint8Array(Buffer.from("#!/bin/sh echo pwned")), testDb.client, uploadDir),
    ).rejects.toMatchObject({ statusCode: 400 });

    expect(readdirSync(uploadDir).length).toBe(before);
    expect(await testDb.client.productImage.count({ where: { productId } })).toBe(imagesBefore);
  });
});

describe("setPrimaryImage", () => {
  it("swaps the primary image without changing the others", async () => {
    const a = await uploadProductImage(productId, gifBytes(), testDb.client, uploadDir);
    const b = await uploadProductImage(productId, webpBytes(), testDb.client, uploadDir);

    const after = await setPrimaryImage(b.image.id, testDb.client);
    expect(after.find((image) => image.id === b.image.id)?.isPrimary).toBe(true);
    expect(after.find((image) => image.id === a.image.id)?.isPrimary).toBe(false);
    expect(after.filter((image) => image.isPrimary)).toHaveLength(1);
  });

  it("throws 404 for a missing image", async () => {
    await expect(setPrimaryImage(999_999, testDb.client)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("deleteImage", () => {
  it("deletes the row and the file, promoting the next image to primary", async () => {
    const product = await testDb.client.product.create({
      data: { name: `Del GPU ${Date.now()}`, slug: `del-gpu-${Date.now()}`, sku: `DELGPU-${Date.now()}`, price: 10, stock: 10, categoryId },
    });
    const first = await uploadProductImage(product.id, pngBytes(), testDb.client, uploadDir);
    const second = await uploadProductImage(product.id, pngBytes(), testDb.client, uploadDir);

    const remaining = await deleteImage(first.image.id, testDb.client, uploadDir);
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe(second.image.id);
    expect(remaining[0].isPrimary).toBe(true);

    expect(await testDb.client.productImage.findUnique({ where: { id: first.image.id } })).toBeNull();
    const fileName = first.image.url.split("/").pop()!;
    expect(existsSync(join(uploadDir, fileName))).toBe(false);
  });

  it("throws 404 for a missing image", async () => {
    await expect(deleteImage(999_999, testDb.client, uploadDir)).rejects.toMatchObject({ statusCode: 404 });
  });
});

describe("listProductImages", () => {
  it("returns images ordered by sort order", async () => {
    const images = await listProductImages(productId, testDb.client);
    const sorted = [...images].sort((a, b) => a.sortOrder - b.sortOrder);
    expect(images.map((image) => image.id)).toEqual(sorted.map((image) => image.id));
  });
});
