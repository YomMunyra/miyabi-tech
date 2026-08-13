// Product image upload service (Phase 9).
//
// Stores image files on the local filesystem under public/uploads/products
// (git-ignored) and records each as a ProductImage row. Security boundaries:
//   - the file is validated by magic bytes in lib/image.ts (never the client
//     file name or MIME type) — a renamed executable is rejected,
//   - the stored file name is always `randomUUID().ext`, so user input never
//     influences the path (no traversal),
//   - the admin's product existence is re-checked before any write,
//   - the first image of a product becomes the primary (displayed) image;
//     later uploads sort after it. setPrimaryImage/deleteImage preserve that
//     invariant (deleting the primary promotes the next image).
//
// The upload directory is injectable so tests can point at a temp folder.

import { mkdir, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { PrismaClient } from "@/app/generated/prisma/client";
import { handleDbError, NotFoundError } from "@/lib/errors";
import { validateImageUpload } from "@/lib/image";

export const DEFAULT_UPLOAD_DIR = join(process.cwd(), "public", "uploads", "products");

export type ProductImageInfo = {
  id: number;
  url: string;
  alt: string | null;
  sortOrder: number;
  isPrimary: boolean;
};

function toInfo(image: {
  id: number;
  url: string;
  alt: string | null;
  sortOrder: number;
  isPrimary: boolean;
}): ProductImageInfo {
  return {
    id: image.id,
    url: image.url,
    alt: image.alt,
    sortOrder: image.sortOrder,
    isPrimary: image.isPrimary,
  };
}

const imageSelect = {
  id: true,
  url: true,
  alt: true,
  sortOrder: true,
  isPrimary: true,
} as const;

export async function listProductImages(productId: number, db: PrismaClient = prisma): Promise<ProductImageInfo[]> {
  const images = await db.productImage.findMany({
    where: { productId },
    orderBy: { sortOrder: "asc" },
    select: imageSelect,
  });
  return images.map(toInfo);
}

// Persists an uploaded image file and its ProductImage row. Returns the new
// image and the product's full image list (the client refreshes its state from
// this, never from assumptions).
export async function uploadProductImage(
  productId: number,
  bytes: Uint8Array,
  db: PrismaClient = prisma,
  uploadDir: string = DEFAULT_UPLOAD_DIR,
): Promise<{ image: ProductImageInfo; images: ProductImageInfo[] }> {
  return handleDbError(async () => {
    const product = await db.product.findUnique({ where: { id: productId }, select: { id: true } });
    if (!product) throw new NotFoundError("Product not found.");

    const { ext } = validateImageUpload(bytes);
    const fileName = `${randomUUID()}.${ext}`;
    const relativeUrl = `/uploads/products/${fileName}`;
    // Uploaded files are runtime-only (never part of the build output), so the
    // injected directory is deliberately NOT statically scoped for tracing.
    const absolutePath = join(/* turbopackIgnore: true */ uploadDir, fileName);

    await mkdir(uploadDir, { recursive: true });
    await writeFile(absolutePath, Buffer.from(bytes));

    try {
      const image = await db.$transaction(async (tx) => {
        const last = await tx.productImage.findFirst({
          where: { productId },
          orderBy: { sortOrder: "desc" },
          select: { sortOrder: true },
        });
        const sortOrder = last ? last.sortOrder + 1 : 0;
        return tx.productImage.create({
          data: { productId, url: relativeUrl, sortOrder, isPrimary: sortOrder === 0 },
          select: imageSelect,
        });
      });
      const images = await listProductImages(productId, db);
      return { image: toInfo(image), images };
    } catch (error) {
      await unlink(absolutePath).catch(() => {});
      throw error;
    }
  });
}

// Makes a product's image the primary (displayed) one; all others become
// non-primary. Returns the product's full image list.
export async function setPrimaryImage(imageId: number, db: PrismaClient = prisma): Promise<ProductImageInfo[]> {
  return handleDbError(async () => {
    return db.$transaction(async (tx) => {
      const image = await tx.productImage.findUnique({ where: { id: imageId } });
      if (!image) throw new NotFoundError("Image not found.");

      await tx.productImage.updateMany({
        where: { productId: image.productId },
        data: { isPrimary: false },
      });
      await tx.productImage.update({ where: { id: imageId }, data: { isPrimary: true } });

      const images = await tx.productImage.findMany({
        where: { productId: image.productId },
        orderBy: { sortOrder: "asc" },
        select: imageSelect,
      });
      return images.map(toInfo);
    });
  });
}

// Deletes an image row and its file. If it was the primary image, the next
// image (lowest sort order) becomes primary. Returns the remaining images.
export async function deleteImage(
  imageId: number,
  db: PrismaClient = prisma,
  uploadDir: string = DEFAULT_UPLOAD_DIR,
): Promise<ProductImageInfo[]> {
  return handleDbError(async () => {
    const removed = await db.$transaction(async (tx) => {
      const image = await tx.productImage.findUnique({ where: { id: imageId } });
      if (!image) throw new NotFoundError("Image not found.");

      await tx.productImage.delete({ where: { id: imageId } });
      if (image.isPrimary) {
        const next = await tx.productImage.findFirst({
          where: { productId: image.productId },
          orderBy: { sortOrder: "asc" },
        });
        if (next) {
          await tx.productImage.update({ where: { id: next.id }, data: { isPrimary: true } });
        }
      }
      return { productId: image.productId, url: image.url };
    });

    // Best-effort file cleanup after the row is committed.
    const fileName = removed.url.split("/").pop();
    if (fileName) {
      await unlink(join(/* turbopackIgnore: true */ uploadDir, fileName)).catch(() => {});
    }
    return listProductImages(removed.productId, db);
  });
}
