// Product service layer.
//
// Storefront queries (listing with filters/sort/search/pagination, detail) and
// admin operations (create/update/delete). Route handlers and pages stay thin
// and delegate here; the logic is directly testable against a throw-away
// SQLite database (see tests/products-service.spec.ts).
//
// The storefront listing only ever returns active products. Price is stored as
// `Prisma.Decimal` and compared with `Decimal` values — never floats.

import { prisma } from "@/lib/prisma";
import { Prisma } from "@/app/generated/prisma/client";
import { AppError, handleDbError, NotFoundError } from "@/lib/errors";
import { productCreateSchema, productQuerySchema, productUpdateSchema } from "@/lib/validation/catalog";
import { PRODUCT_EDIT_REASON } from "@/lib/services/inventory";
import { slugify } from "@/lib/slugify";
import type { PrismaClient } from "@/app/generated/prisma/client";
import type { ProductQuery, SortKey } from "@/lib/validation/catalog";

export type ProductSummary = {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  price: Prisma.Decimal;
  stock: number;
  category: { id: number; name: string; slug: string };
  images: { url: string; alt: string | null }[];
};

export type ProductListParams = {
  q?: string;
  category?: string;
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sort?: SortKey;
  page?: number;
  perPage?: number;
};

const summarySelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  price: true,
  stock: true,
  isActive: true,
  createdAt: true,
  category: { select: { id: true, name: true, slug: true } },
  images: { where: { isPrimary: true }, take: 1 },
} satisfies Prisma.ProductSelect;

const orderByFor: Record<SortKey, Prisma.ProductOrderByWithRelationInput[]> = {
  "price-asc": [{ price: "asc" }, { id: "desc" }],
  "price-desc": [{ price: "desc" }, { id: "desc" }],
  newest: [{ createdAt: "desc" }, { id: "desc" }],
  name: [{ name: "asc" }, { id: "desc" }],
};

export async function listProducts(params: ProductListParams = {}, db: PrismaClient = prisma) {
  const page = Math.max(1, params.page ?? 1);
  const perPage = Math.min(48, Math.max(1, params.perPage ?? 12));
  const sort = params.sort ?? "newest";

  const priceFilter: Prisma.DecimalFilter = {};
  if (params.minPrice !== undefined) priceFilter.gte = new Prisma.Decimal(params.minPrice);
  if (params.maxPrice !== undefined) priceFilter.lte = new Prisma.Decimal(params.maxPrice);

  const where: Prisma.ProductWhereInput = {
    isActive: true,
    ...(params.category ? { category: { slug: params.category } } : {}),
    ...(params.q ? { OR: [{ name: { contains: params.q } }, { description: { contains: params.q } }] } : {}),
    ...(params.minPrice !== undefined || params.maxPrice !== undefined ? { price: priceFilter } : {}),
    ...(params.inStock ? { stock: { gt: 0 } } : {}),
  };

  const [items, total] = await db.$transaction([
    db.product.findMany({
      where,
      orderBy: orderByFor[sort],
      skip: (page - 1) * perPage,
      take: perPage,
      select: summarySelect,
    }),
    db.product.count({ where }),
  ]);

  return { items, total, page, perPage, totalPages: Math.max(1, Math.ceil(total / perPage)) };
}

export async function getProductBySlug(slug: string, db: PrismaClient = prisma) {
  return db.product.findUnique({
    where: { slug },
    include: { category: true, images: { orderBy: { sortOrder: "asc" } } },
  });
}

export async function getProductById(id: number, db: PrismaClient = prisma) {
  return db.product.findUnique({ where: { id } });
}

// Curated/featured lookups for merchandising surfaces: returns the ACTIVE
// products matching `slugs` in the requested order. Missing or inactive slugs
// are skipped, so a product deleted from the catalog can never break a
// storefront section. Returns the same ProductSummary shape as listProducts.
export async function listProductsBySlugs(slugs: string[], db: PrismaClient = prisma) {
  if (slugs.length === 0) return [];
  const rows = await db.product.findMany({
    where: { slug: { in: slugs }, isActive: true },
    select: summarySelect,
  });
  const bySlug = new Map(rows.map((row) => [row.slug, row]));
  return slugs
    .map((slug) => bySlug.get(slug))
    .filter((row): row is (typeof rows)[number] => row !== undefined);
}

// Admin listing — includes inactive products (the storefront list does not).
// Returns the full image list (Phase 9) so the admin row can manage uploads.
export async function listAdminProducts(db: PrismaClient = prisma) {
  return db.product.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      category: { select: { id: true, name: true } },
      images: { orderBy: { sortOrder: "asc" } },
    },
  });
}

function normalizeSlug(name: string, explicit?: string): string {
  if (explicit !== undefined) return explicit;
  const generated = slugify(name);
  if (!generated) {
    throw new AppError("Could not derive a slug from the name. Please provide one.", 400);
  }
  return generated;
}

async function ensureCategoryExists(categoryId: number, db: PrismaClient): Promise<void> {
  const category = await db.category.findUnique({ where: { id: categoryId } });
  if (!category) throw new AppError("Selected category does not exist.", 400);
}

export async function createProduct(input: unknown, db: PrismaClient = prisma) {
  const parsed = productCreateSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("Please provide valid product details.", 400);
  }
  const { name, sku, description, price, stock, isActive, categoryId } = parsed.data;

  await ensureCategoryExists(categoryId, db);

  return handleDbError(() =>
    db.product.create({
      data: {
        name,
        slug: normalizeSlug(name, parsed.data.slug),
        sku,
        description: description ? description : null,
        price: new Prisma.Decimal(price),
        stock,
        isActive,
        categoryId,
      },
      select: summarySelect,
    }),
  );
}

// Updates a product. When `adminId` is provided and the stock value changes,
// the update and its InventoryEvent audit record commit in one transaction
// (Phase 8 — every manual stock change is audited, see docs §7.2).
export async function updateProduct(
  id: number,
  input: unknown,
  db: PrismaClient = prisma,
  adminId?: number,
) {
  const existing = await db.product.findUnique({ where: { id } });
  if (!existing) throw new NotFoundError("Product not found.");

  const parsed = productUpdateSchema.safeParse(input);
  if (!parsed.success) {
    throw new AppError("Please provide valid product details.", 400);
  }

  if (parsed.data.categoryId !== undefined) {
    await ensureCategoryExists(parsed.data.categoryId, db);
  }

  const data: Prisma.ProductUpdateInput = {};
  if (parsed.data.name !== undefined) data.name = parsed.data.name;
  if (parsed.data.slug !== undefined) data.slug = parsed.data.slug;
  if (parsed.data.sku !== undefined) data.sku = parsed.data.sku;
  if (parsed.data.description !== undefined) data.description = parsed.data.description ? parsed.data.description : null;
  if (parsed.data.price !== undefined) data.price = new Prisma.Decimal(parsed.data.price);
  if (parsed.data.stock !== undefined) data.stock = parsed.data.stock;
  if (parsed.data.isActive !== undefined) data.isActive = parsed.data.isActive;
  if (parsed.data.categoryId !== undefined) data.category = { connect: { id: parsed.data.categoryId } };

  const stockChanged = parsed.data.stock !== undefined && parsed.data.stock !== existing.stock;

  return handleDbError(() =>
    db.$transaction(async (tx) => {
      const updated = await tx.product.update({ where: { id }, data, select: summarySelect });
      if (stockChanged && adminId !== undefined) {
        await tx.inventoryEvent.create({
          data: {
            productId: id,
            delta: parsed.data.stock! - existing.stock,
            reason: PRODUCT_EDIT_REASON(parsed.data.stock!),
            adminId,
          },
        });
      }
      return updated;
    }),
  );
}

export async function deleteProduct(id: number, db: PrismaClient = prisma): Promise<void> {
  // The reference check and the delete run in one transaction, so a concurrent
  // checkout cannot slip an order item in between the count and the delete.
  // Deleting a product also erases its inventory audit trail, so products with
  // any history (cart, order or InventoryEvent) are rejected — admins should
  // deactivate (isActive=false) those instead.
  return handleDbError(() =>
    db.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({
        where: { id },
        include: { _count: { select: { cartItems: true, orderItems: true, inventoryEvents: true } } },
      });
      if (!existing) throw new NotFoundError("Product not found.");
      if (existing._count.cartItems > 0 || existing._count.orderItems > 0 || existing._count.inventoryEvents > 0) {
        throw new AppError(
          "This product cannot be deleted because it has cart, order or inventory history. Deactivate it instead to hide it from the storefront.",
          409,
        );
      }
      await tx.product.delete({ where: { id } });
    }),
  );
}

// Convenience used by pages/API for re-parsing raw query params into the
// shape expected by listProducts. Falls back to defaults when invalid.
export function parseProductQuery(raw: Record<string, unknown>): ProductQuery {
  const parsed = productQuerySchema.safeParse(raw);
  if (parsed.success) return parsed.data;
  return productQuerySchema.parse({});
}
