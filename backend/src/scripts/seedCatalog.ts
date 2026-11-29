import { getDb, initializeFirebaseAdmin } from '../config/firebase.js';

async function seed() {
  initializeFirebaseAdmin();
  const db = getDb();
  const now = new Date().toISOString();

  await db.collection('site_settings').doc('storefront').set(
    {
      id: 'storefront',
      announcementBarText: 'Complimentary Express Delivery Across India on Orders Above ₹2,999',
      heroTitle: 'SHOP BEYOND ORDINARY.',
      heroSubtitle: 'Discover premium products for every part of your lifestyle.',
      freeShippingThreshold: 2999,
      standardShippingFee: 199,
      supportEmail: 'concierge@zavo.in',
      supportPhone: '+91 80 4567 8900',
      updatedAt: now,
    },
    { merge: true }
  );

  const categories = [
    {
      id: 'cat-timepieces',
      name: 'Timepieces',
      slug: 'timepieces',
      description: 'Precision-crafted minimalist watches for modern silhouettes.',
      imageUrl: 'https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=900&q=80',
      isActive: true,
      sortOrder: 1,
    },
    {
      id: 'cat-leather',
      name: 'Leather Goods',
      slug: 'leather-goods',
      description: 'Full-grain Italian leather bags, folios, and everyday carry.',
      imageUrl: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=900&q=80',
      isActive: true,
      sortOrder: 2,
    },
    {
      id: 'cat-fragrance',
      name: 'Signature Scents',
      slug: 'signature-scents',
      description: 'Small-batch artisanal parfums blended with oud, amber, and bergamot.',
      imageUrl: 'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=900&q=80',
      isActive: true,
      sortOrder: 3,
    },
    {
      id: 'cat-home',
      name: 'Living & Objects',
      slug: 'living-objects',
      description: 'Architectural home accents and sculptural desk pieces.',
      imageUrl: 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=900&q=80',
      isActive: true,
      sortOrder: 4,
    },
  ];

  for (const cat of categories) {
    await db.collection('categories').doc(cat.id).set({ ...cat, createdAt: now, updatedAt: now });
  }

  const products = [
    {
      id: 'prod-aurum-chronograph',
      name: 'Aurum Noir Chronograph (Sample)',
      sku: 'ZAVO-TP-001',
      slug: 'aurum-noir-chronograph',
      description:
        'Sample catalog item. Brushed obsidian stainless steel case paired with a sunray dial, sapphire crystal, and quick-release Italian calfskin strap.',
      categoryId: 'cat-timepieces',
      categoryName: 'Timepieces',
      images: [
        'https://images.unsplash.com/photo-1524592094714-0f0654e20314?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1522312346375-d1a52e2b99b3?auto=format&fit=crop&w=1000&q=80',
      ],
      sellingPrice: 18990,
      originalPrice: 22500,
      currency: 'INR',
      availableStock: 18,
      variants: [
        { id: 'v-40-blk', sku: 'ZAVO-TP-001-40B', size: '40mm', color: 'Obsidian', colorHex: '#101010', stock: 10 },
        { id: 'v-42-gld', sku: 'ZAVO-TP-001-42G', size: '42mm', color: 'Brushed Gold', colorHex: '#C9A45B', stock: 8 },
      ],
      sizes: ['40mm', '42mm'],
      colors: ['Obsidian', 'Brushed Gold'],
      isActive: true,
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: false,
      seoTitle: 'Aurum Noir Chronograph | ZAVO',
      seoDescription: 'Brushed obsidian chronograph timepiece crafted with sapphire crystal.',
    },
    {
      id: 'prod-verona-weekender',
      name: 'Verona Full-Grain Weekender (Sample)',
      sku: 'ZAVO-LG-002',
      slug: 'verona-full-grain-weekender',
      description:
        'Sample catalog item. Hand-finished full-grain leather travel duffle with solid brass hardware and suede-lined compartments.',
      categoryId: 'cat-leather',
      categoryName: 'Leather Goods',
      images: [
        'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?auto=format&fit=crop&w=1000&q=80',
        'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=1000&q=80',
      ],
      sellingPrice: 14490,
      currency: 'INR',
      availableStock: 12,
      variants: [
        { id: 'v-std-esp', sku: 'ZAVO-LG-002-ESP', size: 'Standard', color: 'Espresso', colorHex: '#3B281E', stock: 7 },
        { id: 'v-std-blk', sku: 'ZAVO-LG-002-BLK', size: 'Standard', color: 'Noir', colorHex: '#101010', stock: 5 },
      ],
      sizes: ['Standard'],
      colors: ['Espresso', 'Noir'],
      isActive: true,
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: true,
      seoTitle: 'Verona Full-Grain Weekender | ZAVO',
      seoDescription: 'Hand-finished full-grain leather travel duffle.',
    },
    {
      id: 'prod-santal-oud',
      name: 'Santal & Royal Oud Extrait (Sample)',
      sku: 'ZAVO-SC-003',
      slug: 'santal-royal-oud-extrait',
      description:
        'Sample catalog item. Concentrated 30% extrait de parfum opening with Calabrian bergamot over aged sandalwood and smoky oud.',
      categoryId: 'cat-fragrance',
      categoryName: 'Signature Scents',
      images: [
        'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=1000&q=80',
      ],
      sellingPrice: 6490,
      currency: 'INR',
      availableStock: 25,
      variants: [
        { id: 'v-50ml', sku: 'ZAVO-SC-003-50', size: '50ml', stock: 15 },
        { id: 'v-100ml', sku: 'ZAVO-SC-003-100', size: '100ml', priceOverride: 9490, stock: 10 },
      ],
      sizes: ['50ml', '100ml'],
      colors: [],
      isActive: true,
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: true,
      seoTitle: 'Santal & Royal Oud Extrait | ZAVO',
      seoDescription: 'Artisanal extrait de parfum with sandalwood and oud.',
    },
    {
      id: 'prod-monolith-vessel',
      name: 'Monolith Travertine Vessel (Sample)',
      sku: 'ZAVO-HO-004',
      slug: 'monolith-travertine-vessel',
      description:
        'Sample catalog item. Hand-turned natural stone vessel with a honed matte finish, designed as a timeless centerpiece.',
      categoryId: 'cat-home',
      categoryName: 'Living & Objects',
      images: [
        'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1000&q=80',
      ],
      sellingPrice: 4290,
      currency: 'INR',
      availableStock: 14,
      variants: [],
      sizes: ['24cm'],
      colors: ['Ivory Stone'],
      isActive: true,
      isFeatured: false,
      isBestSeller: true,
      isNewArrival: true,
      seoTitle: 'Monolith Travertine Vessel | ZAVO',
      seoDescription: 'Sculptural natural stone centerpiece.',
    },
  ];

  for (const prod of products) {
    await db.collection('products').doc(prod.id).set({
      ...prod,
      vendorId: null,
      createdAt: now,
      updatedAt: now,
    });
    await db.collection('inventory').doc(prod.id).set({
      productId: prod.id,
      sku: prod.sku,
      available: prod.availableStock,
      reserved: 0,
      lowStockThreshold: 5,
      updatedAt: now,
    });
  }

  await db.collection('coupons').doc('coupon-zavo10').set({
    code: 'ZAVO10',
    type: 'percentage',
    value: 10,
    minOrderAmount: 2000,
    maxDiscountAmount: 2500,
    usageLimit: 500,
    usedCount: 0,
    isActive: true,
    createdAt: now,
    updatedAt: now,
  });

  console.log('ZAVO sample catalog seeded successfully.');
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
