import { Router, Request, Response } from 'express';
import { getDb } from '../config/firebase.js';
import { isFirebaseConfigured } from '../config/env.js';
import { strictLimiter } from '../middleware/rateLimit.js';
import { newsletterSchema } from '../validation/schemas.js';
import { Product } from '../types/domain.js';

const router = Router();

// GET /api/catalog/products
router.get('/products', async (req: Request, res: Response) => {
  try {
    if (!isFirebaseConfigured()) {
      res.status(503).json({ error: 'Database is not configured on the server.' });
      return;
    }

    const db = getDb();
    const {
      category,
      search,
      minPrice,
      maxPrice,
      sort = 'newest',
      featured,
      bestSeller,
      newArrival,
      page = '1',
      limit = '12',
    } = req.query as Record<string, string | undefined>;

    let query: FirebaseFirestore.Query = db.collection('products').where('isActive', '==', true);

    if (category) {
      query = query.where('categoryId', '==', category);
    }

    const snapshot = await query.get();
    let products = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }) as Product);

    if (featured === 'true') {
      products = products.filter((p) => p.isFeatured);
    }
    if (bestSeller === 'true') {
      products = products.filter((p) => p.isBestSeller);
    }
    if (newArrival === 'true') {
      products = products.filter((p) => p.isNewArrival);
    }

    if (search) {
      const term = search.toLowerCase();
      products = products.filter(
        (p) =>
          p.name.toLowerCase().includes(term) ||
          p.description.toLowerCase().includes(term) ||
          p.sku.toLowerCase().includes(term)
      );
    }

    if (minPrice) {
      const min = Number(minPrice);
      if (!Number.isNaN(min)) products = products.filter((p) => p.sellingPrice >= min);
    }
    if (maxPrice) {
      const max = Number(maxPrice);
      if (!Number.isNaN(max)) products = products.filter((p) => p.sellingPrice <= max);
    }

    if (sort === 'price_asc') {
      products.sort((a, b) => a.sellingPrice - b.sellingPrice);
    } else if (sort === 'price_desc') {
      products.sort((a, b) => b.sellingPrice - a.sellingPrice);
    } else {
      products.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    }

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(48, Math.max(1, Number(limit) || 12));
    const total = products.length;
    const totalPages = Math.max(1, Math.ceil(total / limitNum));
    const paginated = products.slice((pageNum - 1) * limitNum, pageNum * limitNum);

    res.json({
      items: paginated,
      pagination: { page: pageNum, limit: limitNum, total, totalPages },
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load products.' });
  }
});

// GET /api/catalog/products/:slug
router.get('/products/:slug', async (req: Request, res: Response) => {
  try {
    if (!isFirebaseConfigured()) {
      res.status(503).json({ error: 'Database is not configured on the server.' });
      return;
    }

    const db = getDb();
    const { slug } = req.params;
    const snap = await db
      .collection('products')
      .where('slug', '==', slug)
      .where('isActive', '==', true)
      .limit(1)
      .get();

    if (snap.empty) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const productDoc = snap.docs[0];
    const product = { id: productDoc.id, ...productDoc.data() } as Product;

    const relatedSnap = await db
      .collection('products')
      .where('categoryId', '==', product.categoryId)
      .where('isActive', '==', true)
      .limit(5)
      .get();

    const related = relatedSnap.docs
      .filter((d) => d.id !== product.id)
      .slice(0, 4)
      .map((d) => ({ id: d.id, ...d.data() }));

    res.json({ product, related });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load product details.' });
  }
});

// GET /api/catalog/categories
router.get('/categories', async (_req: Request, res: Response) => {
  try {
    if (!isFirebaseConfigured()) {
      res.status(503).json({ error: 'Database is not configured on the server.' });
      return;
    }

    const snap = await getDb()
      .collection('categories')
      .where('isActive', '==', true)
      .get();

    const items = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as { id: string; sortOrder?: number })
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));

    res.json({ items });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load categories.' });
  }
});

// GET /api/catalog/settings
router.get('/settings', async (_req: Request, res: Response) => {
  try {
    if (!isFirebaseConfigured()) {
      res.status(503).json({ error: 'Database is not configured on the server.' });
      return;
    }

    const doc = await getDb().collection('site_settings').doc('storefront').get();
    res.json({ settings: doc.exists ? doc.data() : null });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load storefront settings.' });
  }
});

// POST /api/catalog/newsletter
router.post('/newsletter', strictLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = newsletterSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }

    if (!isFirebaseConfigured()) {
      res.status(503).json({ error: 'Database is not configured on the server.' });
      return;
    }

    const email = parsed.data.email.toLowerCase();
    const db = getDb();
    await db.collection('newsletter_subscribers').doc(email).set(
      {
        email,
        createdAt: new Date().toISOString(),
      },
      { merge: true }
    );

    res.status(201).json({ message: 'Subscribed to ZAVO private releases.' });
  } catch (error) {
    res.status(500).json({ error: 'Failed to subscribe.' });
  }
});

export default router;
