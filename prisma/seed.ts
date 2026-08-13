// Miyabi Tech — development/demo database seed.
//
// Run with: npx prisma db seed   (or  npm run db:seed)
// - Creates the product catalog (categories + products with images).
// - Bootstraps the first ADMIN user from ADMIN_EMAIL / ADMIN_PASSWORD / ADMIN_NAME.
//
// This is demo data for development only. It must be wiped before any real
// deployment (see docs/PROJECT_ARCHITECTURE.md §admin bootstrap).
//
// The script is idempotent: categories/products are upserted by their unique
// slugs/SKUs, and the admin user is only created if it does not already exist.

import { PrismaClient } from "@/app/generated/prisma/client";
import { Prisma } from "@/app/generated/prisma/client";
import { PrismaLibSql } from "@prisma/adapter-libsql";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient({
  adapter: new PrismaLibSql({
    url: process.env["DATABASE_URL"] ?? "file:./dev.db",
  }),
});

type CategorySeed = {
  name: string;
  slug: string;
  description: string;
};

type ProductSeed = {
  name: string;
  slug: string;
  sku: string;
  description: string;
  price: string;
  stock: number;
  isActive: boolean;
  categorySlug: string;
};

const categories: CategorySeed[] = [
  { name: "Graphics Cards", slug: "graphics-cards", description: "GPUs and graphics acceleration cards for gaming and creation." },
  { name: "Processors", slug: "processors", description: "CPUs for desktop gaming and productivity builds." },
  { name: "Memory", slug: "memory", description: "DDR4 and DDR5 RAM kits for desktop systems." },
  { name: "Storage", slug: "storage", description: "NVMe SSDs and storage solutions." },
  { name: "Monitors", slug: "monitors", description: "High-refresh and high-resolution gaming monitors." },
  { name: "Keyboards", slug: "keyboards", description: "Mechanical and low-profile keyboards." },
  { name: "Mice", slug: "mice", description: "Precision gaming mice and pointers." },
  { name: "Headsets", slug: "headsets", description: "Wired and wireless gaming headsets." },
  { name: "PC Components", slug: "pc-components", description: "Power supplies, coolers, cases, and other internal parts." },
  { name: "Gaming Accessories", slug: "gaming-accessories", description: "Stream decks, mousepads, and other gaming extras." },
];

const products: ProductSeed[] = [
  {
    name: "NVIDIA GeForce RTX 5080 16GB",
    slug: "nvidia-rtx-5080-16gb",
    sku: "GPU-RTX5080-16GB",
    description: "NVIDIA Blackwell architecture GPU with 16GB GDDR7, DLSS 4, and 4th-gen ray tracing cores. A flagship 4K gaming and CUDA workload card.",
    price: "1999.99",
    stock: 14,
    isActive: true,
    categorySlug: "graphics-cards",
  },
  {
    name: "AMD Radeon RX 9070 XT 16GB",
    slug: "amd-rx-9070-xt-16gb",
    sku: "GPU-RX9070XT-16GB",
    description: "AMD RDNA 4 flagship with 16GB GDDR6 and FSR 4. Strong 4K value alternative to the RTX 50-series.",
    price: "1199.99",
    stock: 22,
    isActive: true,
    categorySlug: "graphics-cards",
  },
  {
    name: "AMD Ryzen 7 9800X3D",
    slug: "amd-ryzen-7-9800x3d",
    sku: "CPU-R7-9800X3D",
    description: "8-core/16-thread Zen 5 processor with 3D V-Cache. The dominant gaming CPU with outstanding low-latency performance.",
    price: "699.99",
    stock: 30,
    isActive: true,
    categorySlug: "processors",
  },
  {
    name: "Intel Core Ultra 7 265K",
    slug: "intel-core-ultra-7-265k",
    sku: "CPU-ULTRA7-265K",
    description: "Intel Arrow Lake 20-core/20-thread processor (8P + 12E) for gaming and multi-threaded productivity.",
    price: "489.99",
    stock: 18,
    isActive: true,
    categorySlug: "processors",
  },
  {
    name: "Corsair Vengeance 32GB DDR5-6000 (2x16GB)",
    slug: "corsair-vengeance-32gb-ddr5-6000",
    sku: "RAM-CORSAIR-32G-D5-6000",
    description: "Low-profile 32GB DDR5-6000 CL30 kit. Sweet spot for Ryzen 7000/9000 build performance.",
    price: "139.99",
    stock: 45,
    isActive: true,
    categorySlug: "memory",
  },
  {
    name: "G.Skill Trident Z5 RGB 64GB DDR5-6400 (2x32GB)",
    slug: "gskill-trident-z5-rgb-64gb-ddr5-6400",
    sku: "RAM-GSKILL-64G-D5-6400",
    description: "High-capacity 64GB DDR5-6400 kit with RGB lighting for content creation and heavy multitasking.",
    price: "289.99",
    stock: 12,
    isActive: true,
    categorySlug: "memory",
  },
  {
    name: "Samsung 990 PRO 2TB NVMe SSD",
    slug: "samsung-990-pro-2tb",
    sku: "SSD-SAMSUNG-990PRO-2TB",
    description: "PCIe 4.0 NVMe SSD with up to 7,450 MB/s read speeds. Excellent for game load times and OS drives.",
    price: "189.99",
    stock: 60,
    isActive: true,
    categorySlug: "storage",
  },
  {
    name: "WD Black SN850X 1TB NVMe SSD",
    slug: "wd-black-sn850x-1tb",
    sku: "SSD-WDBLACK-1TB",
    description: "1TB PCIe 4.0 gaming NVMe drive with up to 7,300 MB/s. Includes Game Mode for optimized load times.",
    price: "99.99",
    stock: 80,
    isActive: true,
    categorySlug: "storage",
  },
  {
    name: "LG UltraGear 27 inches 240Hz QHD Monitor",
    slug: "lg-ultragear-27-240hz-qhd",
    sku: "MON-LG-27QHD-240",
    description: "27-inch QHD (2560x1440) IPS panel with 240Hz refresh rate, 1ms response, and G-Sync/FreeSync support.",
    price: "459.99",
    stock: 25,
    isActive: true,
    categorySlug: "monitors",
  },
  {
    name: "ASUS ROG Swift OLED 32 inches 4K 240Hz",
    slug: "asus-rog-swift-oled-32-4k-240",
    sku: "MON-ASUS-32OLED-4K",
    description: "32-inch 4K OLED gaming monitor with 240Hz refresh and 0.03ms response for ultra-fluid competitive play.",
    price: "1499.99",
    stock: 8,
    isActive: true,
    categorySlug: "monitors",
  },
  {
    name: "Wooting 60HE Hall-Effect Keyboard",
    slug: "wooting-60he",
    sku: "KBD-WOOTING-60HE",
    description: "60% analog hall-effect keyboard with adjustable actuation points, rapid trigger, and rapid tap for esports.",
    price: "229.99",
    stock: 35,
    isActive: true,
    categorySlug: "keyboards",
  },
  {
    name: "Keychron Q1 Pro Mechanical Keyboard",
    slug: "keychron-q1-pro",
    sku: "KBD-KEYCHRON-Q1PRO",
    description: "75% gasket-mount wireless mechanical keyboard with aluminum body and hot-swappable switches.",
    price: "199.99",
    stock: 40,
    isActive: true,
    categorySlug: "keyboards",
  },
  {
    name: "Logitech G PRO X SUPERLIGHT 2",
    slug: "logitech-g-pro-x-superlight-2",
    sku: "MSE-LOGI-SL2",
    description: "Ultra-light 60g wireless esports mouse with HERO 2 sensor (44,000 DPI) and LIGHTSPEED wireless.",
    price: "179.99",
    stock: 50,
    isActive: true,
    categorySlug: "mice",
  },
  {
    name: "Razer DeathAdder V3 Pro",
    slug: "razer-deathadder-v3-pro",
    sku: "MSE-RAZER-DAV3P",
    description: "63g wireless ergonomic gaming mouse with Focus Pro 30K optical sensor and 90-hour battery life.",
    price: "159.99",
    stock: 55,
    isActive: true,
    categorySlug: "mice",
  },
  {
    name: "HyperX Cloud Alpha Wired Headset",
    slug: "hyperx-cloud-alpha",
    sku: "HPS-HYPERX-ALPHA",
    description: "Durable dual-chamber wired headset with plush memory foam and detachable noise-cancelling microphone.",
    price: "89.99",
    stock: 90,
    isActive: true,
    categorySlug: "headsets",
  },
  {
    name: "SteelSeries Arctis Nova Pro Wireless",
    slug: "steelseries-arctis-nova-pro-wireless",
    sku: "HPS-SS-NOVAPRO",
    description: "Wireless hi-fi gaming headset with simultaneous 2.4GHz and Bluetooth, ANC microphone, and dual battery system.",
    price: "349.99",
    stock: 20,
    isActive: true,
    categorySlug: "headsets",
  },
  {
    name: "Corsair RM850x 850W Modular PSU",
    slug: "corsair-rm850x-850w",
    sku: "PSU-CORSAIR-RM850X",
    description: "ATX 3.1 fully modular 80 Plus Gold power supply with native 12V-2x6 connector and quiet operation.",
    price: "149.99",
    stock: 33,
    isActive: true,
    categorySlug: "pc-components",
  },
  {
    name: "Noctua NH-D15 CPU Air Cooler",
    slug: "noctua-nh-d15",
    sku: "CLR-NOCTUA-NHD15",
    description: "Dual-tower, dual-fan premium air cooler. Top-tier cooling with near-silent performance.",
    price: "119.99",
    stock: 28,
    isActive: true,
    categorySlug: "pc-components",
  },
  {
    name: "Elgato Stream Deck MK.2",
    slug: "elgato-stream-deck-mk2",
    sku: "ACC-ELGATO-STREAMDECK",
    description: "15 programmable LCD keys for streaming, productivity, and hotkey shortcuts.",
    price: "149.99",
    stock: 70,
    isActive: true,
    categorySlug: "gaming-accessories",
  },
  {
    name: "SteelSeries QcK XL Gaming Mousepad",
    slug: "steelseries-qck-xl",
    sku: "ACC-SS-QCKXL",
    description: "Large (450x400x2 mm) cloth mousepad with a smooth micro-weave surface for consistent mouse control.",
    price: "24.99",
    stock: 120,
    isActive: true,
    categorySlug: "gaming-accessories",
  },
];

function fail(message: string): never {
  console.error(`\n[seed] ERROR: ${message}`);
  process.exit(1);
}

async function upsertCategories() {
  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      update: { name: category.name, description: category.description },
      create: category,
    });
  }
  console.log(`[seed] Upserted ${categories.length} categories.`);
}

async function upsertProducts() {
  for (const product of products) {
    const category = await prisma.category.findUnique({ where: { slug: product.categorySlug } });
    if (!category) {
      fail(`Category '${product.categorySlug}' not found for product '${product.name}'. Missing category seed step?`);
    }

    const imageUrl = `/images/products/${product.slug}.jpg`;
    await prisma.product.upsert({
      where: { sku: product.sku },
      update: {
        name: product.name,
        slug: product.slug,
        description: product.description,
        price: new Prisma.Decimal(product.price),
        stock: product.stock,
        isActive: product.isActive,
        categoryId: category!.id,
      },
      create: {
        name: product.name,
        slug: product.slug,
        sku: product.sku,
        description: product.description,
        price: new Prisma.Decimal(product.price),
        stock: product.stock,
        isActive: product.isActive,
        categoryId: category!.id,
        images: {
          create: { url: imageUrl, alt: product.name, sortOrder: 0, isPrimary: true },
        },
      },
    });

    // Ensure every product also has a primary image on re-seed.
    const primary = await prisma.productImage.findFirst({ where: { product: { sku: product.sku }, isPrimary: true } });
    if (!primary) {
      await prisma.productImage.create({
        data: { url: imageUrl, alt: product.name, sortOrder: 0, isPrimary: true, productId: (await prisma.product.findUniqueOrThrow({ where: { sku: product.sku } })).id },
      });
    }
  }
  console.log(`[seed] Upserted ${products.length} products with primary images.`);
}

async function bootstrapAdmin() {
  const email = process.env["ADMIN_EMAIL"];
  const password = process.env["ADMIN_PASSWORD"];
  const name = process.env["ADMIN_NAME"] ?? "Administrator";

  if (!email || !password) {
    fail("ADMIN_EMAIL and ADMIN_PASSWORD must be set in the environment (.env) to bootstrap the admin account.");
  }
  if (password.length < 8) {
    fail("ADMIN_PASSWORD must be at least 8 characters long.");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    console.log(`[seed] Admin user already exists for '${email}' — skipping (password not reset).`);
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.create({ data: { email, passwordHash, name, role: "ADMIN" } });
  console.log(`[seed] Created admin user '${email}' (role=ADMIN). These are development/bootstrap credentials.`);
}

async function main() {
  console.log("\n[seed] Starting Miyabi Tech database seed...");
  await upsertCategories();
  await upsertProducts();
  await bootstrapAdmin();

  const [categoriesCount, productsCount, usersCount] = [
    await prisma.category.count(),
    await prisma.product.count(),
    await prisma.user.count(),
  ];
  console.log(`[seed] Done. Counts — categories: ${categoriesCount}, products: ${productsCount}, users: ${usersCount}.\n`);
}

main()
  .catch((error) => {
    console.error("\n[seed] Fatal error:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });