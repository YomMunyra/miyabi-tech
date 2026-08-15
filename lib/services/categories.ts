// Category service layer.
//
// Business logic for categories: create/read/update/delete. Route handlers and
// pages stay thin and delegate here, which keeps the logic directly testable
// against a throw-away SQLite database (see tests/categories-service.spec.ts).
// Deleting a category that still has products is rejected — the schema uses
// `onDelete: Restrict`, so this is checked explicitly for a friendly message.

import { prisma } from "@/lib/prisma";
import { AppError, handleDbError, NotFoundError } from "@/lib/errors";
import { categorySchema, categoryUpdateSchema } from "@/lib/validation/catalog";
import { slugify } from "@/lib/slugify";
import { Prisma } from "@/app/generated/prisma/client";
import type { PrismaClient } from "@/app/generated/prisma/client";

const summarySelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  _count: { select: { products: true } },
} satisfies Prisma.CategorySelect;

export type CategorySummary = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  productCount: number;
};

function toCategorySummary(row: { id: number; name: string; slug: string; description: string | null; _count: { products: number } }): CategorySummary {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    productCount: row._count.products,
  };
}

export async function listCategories(db: PrismaClient = prisma): Promise<CategorySummary[]> {
  const rows = await db.category.findMany({
    orderBy: { name: "asc" },
    select: summarySelect,
  });
  return rows.map(toCategorySummary);
}

// Categories with a representative (preview) product image for merchandising
// surfaces (the home page's image-backed category cards). The preview is the
// primary image of the category's first active product, or null when the
// category has no active product / no image — the caller renders a styled
// monogram fallback. Product counts use the same semantics as listCategories.
export type CategoryPreview = CategorySummary & {
  previewImageUrl: string | null;
  previewImageAlt: string | null;
};

export async function listCategoryPreviews(db: PrismaClient = prisma): Promise<CategoryPreview[]> {
  const rows = await db.category.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      _count: { select: { products: true } },
      products: {
        where: { isActive: true },
        orderBy: { id: "asc" },
        take: 1,
        select: { images: { where: { isPrimary: true }, take: 1, select: { url: true, alt: true } } },
      },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    productCount: row._count.products,
    previewImageUrl: row.products[0]?.images[0]?.url ?? null,
    previewImageAlt: row.products[0]?.images[0]?.alt ?? null,
  }));
}

export async function getCategoryBySlug(slug: string, db: PrismaClient = prisma) {
  return db.category.findUnique({ where: { slug } });
}

export async function getCategoryById(id: number, db: PrismaClient = prisma) {
  return db.category.findUnique({ where: { id } });
}

function normalizeSlug(name: string, explicit?: string): string {
  if (explicit !== undefined) return explicit;
  const generated = slugify(name);
  if (!generated) {
    throw new AppError("Could not derive a slug from the name. Please provide one.", 400);
  }
  return generated;
}

export async function createCategory(input: unknown, db: PrismaClient = prisma): Promise<CategorySummary> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("Please provide valid category details.", 400);
  }

  const row = await handleDbError(() =>
    db.category.create({
      data: {
        name: parsed.data.name,
        slug: normalizeSlug(parsed.data.name, parsed.data.slug),
        description: parsed.data.description ? parsed.data.description : null,
      },
      select: summarySelect,
    }),
  );
  return toCategorySummary(row);
}

export async function updateCategory(id: number, input: unknown, db: PrismaClient = prisma): Promise<CategorySummary> {
  const existing = await db.category.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Category not found.");

  const parsed = categoryUpdateSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("Please provide valid category details.", 400);
  }

  const data: Prisma.CategoryUpdateInput = {};
  if (parsed.data.name !== undefined) data.name = parsed.data.name;
  if (parsed.data.slug !== undefined) data.slug = parsed.data.slug;
  if (parsed.data.description !== undefined) {
    data.description = parsed.data.description ? parsed.data.description : null;
  }

  const row = await handleDbError(() =>
    db.category.update({ where: { id }, data, select: summarySelect }),
  );
  return toCategorySummary(row);
}

export async function deleteCategory(id: number, db: PrismaClient = prisma): Promise<void> {
  const existing = await db.category.findUnique({
    where: { id },
    include: { _count: { select: { products: true } } },
  });
  if (!existing) throw new NotFoundError("Category not found.");
  if (existing._count.products > 0) {
    throw new AppError("Cannot delete a category that still has products.", 409);
  }
  await handleDbError(() => db.category.delete({ where: { id } }));
}
