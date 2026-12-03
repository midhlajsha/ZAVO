import { Router, Request, Response } from 'express';
import multer from 'multer';
import crypto from 'crypto';
import { z } from 'zod';
import { getDb, getStorageBucket } from '../config/firebase.js';
import { env, isCloudinaryConfigured } from '../config/env.js';
import { requireAdmin } from '../middleware/auth.js';
import {
  categoryInputSchema,
  couponInputSchema,
  orderStatusUpdateSchema,
  productInputSchema,
  siteSettingsSchema,
} from '../validation/schemas.js';
import { Order, Product } from '../types/domain.js';

const router = Router();
router.use(requireAdmin);

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/avif',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_IMAGE_MIME.has(file.mimetype)) {
      cb(new Error('Invalid file type. Only JPEG, PNG, WebP, and AVIF images are allowed.'));
      return;
    }
    cb(null, true);
  },
});

// 1. Dashboard Overview
router.get('/dashboard', async (_req: Request, res: Response) => {
  try {
    const db = getDb();
    const [ordersSnap, usersSnap, productsSnap, inventorySnap] = await Promise.all([
      db.collection('orders').get(),
      db.collection('users').get(),
      db.collection('products').get(),
      db.collection('inventory').get(),
    ]);

    const orders = ordersSnap.docs.map((d) => ({ id: d.id, ...d.data() }) as Order);
    const totalOrders = orders.length;
    const pendingOrders = orders.filter(
      (o) => o.orderStatus === 'Pending' || o.orderStatus === 'Confirmed'
    ).length;
    const totalSales = orders
      .filter((o) => o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Refunded')
      .reduce((sum, o) => sum + (o.finalTotal || 0), 0);

    const totalCustomers = usersSnap.docs.filter((d) => d.data().role !== 'admin').length;
    const totalProducts = productsSnap.size;
    const lowStockProducts = inventorySnap.docs.filter((d) => {
      const data = d.data();
      return Number(data.available ?? 0) <= Number(data.lowStockThreshold ?? 5);
    }).length;

    const recentOrders = [...orders]
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''))
      .slice(0, 8);

    res.json({
      stats: {
        totalOrders,
        totalSales,
        totalCustomers,
        totalProducts,
        pendingOrders,
        lowStockProducts,
      },
      recentOrders,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load dashboard metrics.' });
  }
});

// 2. Product Management
router.get('/products', async (_req: Request, res: Response) => {
  try {
    const snap = await getDb().collection('products').get();
    const items = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Product)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    res.json({ items });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load products.' });
  }
});

router.post('/products', async (req: Request, res: Response) => {
  try {
    const parsed = productInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid product payload.', details: parsed.error.flatten() });
      return;
    }

    const db = getDb();
    const now = new Date().toISOString();
    const data = parsed.data;

    const catDoc = await db.collection('categories').doc(data.categoryId).get();
    const categoryName = catDoc.exists ? catDoc.data()?.name : '';

    const docRef = await db.collection('products').add({
      ...data,
      categoryName,
      vendorId: null,
      createdAt: now,
      updatedAt: now,
    });

    await db.collection('inventory').doc(docRef.id).set({
      productId: docRef.id,
      sku: data.sku,
      available: data.availableStock,
      reserved: 0,
      lowStockThreshold: 5,
      updatedAt: now,
    });

    const created = await docRef.get();
    res.status(201).json({ product: { id: created.id, ...created.data() } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create product.' });
  }
});

router.put('/products/:id', async (req: Request, res: Response) => {
  try {
    const parsed = productInputSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid product update.', details: parsed.error.flatten() });
      return;
    }

    const db = getDb();
    const id = String(req.params.id);
    const ref = db.collection('products').doc(id);
    const existing = await ref.get();
    if (!existing.exists) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const now = new Date().toISOString();
    const updateData: Record<string, unknown> = { ...parsed.data, updatedAt: now };

    if (parsed.data.categoryId) {
      const catDoc = await db.collection('categories').doc(parsed.data.categoryId).get();
      if (catDoc.exists) updateData.categoryName = catDoc.data()?.name || '';
    }

    await ref.update(updateData);

    if (typeof parsed.data.availableStock === 'number') {
      await db.collection('inventory').doc(id).set(
        {
          productId: id,
          available: parsed.data.availableStock,
          updatedAt: now,
        },
        { merge: true }
      );
    }

    const updated = await ref.get();
    res.json({ product: { id: updated.id, ...updated.data() } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

router.delete('/products/:id', async (req: Request, res: Response) => {
  try {
    const ref = getDb().collection('products').doc(String(req.params.id));
    const existing = await ref.get();
    if (!existing.exists) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    // Archive product instead of hard-deleting to preserve historical references
    await ref.update({ isActive: false, updatedAt: new Date().toISOString() });
    res.json({ archived: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to archive product.' });
  }
});

// 3. Category Management
router.get('/categories', async (_req: Request, res: Response) => {
  try {
    const snap = await getDb().collection('categories').get();
    const items = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as { id: string; sortOrder?: number })
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    res.json({ items });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load categories.' });
  }
});

router.post('/categories', async (req: Request, res: Response) => {
  try {
    const parsed = categoryInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid category payload.' });
      return;
    }

    const now = new Date().toISOString();
    const docRef = await getDb().collection('categories').add({
      ...parsed.data,
      createdAt: now,
      updatedAt: now,
    });
    const created = await docRef.get();
    res.status(201).json({ category: { id: created.id, ...created.data() } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create category.' });
  }
});

router.put('/categories/:id', async (req: Request, res: Response) => {
  try {
    const parsed = categoryInputSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid category update.' });
      return;
    }
    const ref = getDb().collection('categories').doc(String(req.params.id));
    await ref.update({ ...parsed.data, updatedAt: new Date().toISOString() });
    const updated = await ref.get();
    res.json({ category: { id: updated.id, ...updated.data() } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update category.' });
  }
});

router.delete('/categories/:id', async (req: Request, res: Response) => {
  try {
    await getDb().collection('categories').doc(String(req.params.id)).delete();
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete category.' });
  }
});

// 4. Image Upload (Cloudinary 25 GB Free Tier or Firebase Storage)
router.post('/upload', upload.single('image'), async (req: Request, res: Response) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'No image file provided.' });
      return;
    }

    const folderSegment = req.body.folder === 'categories' ? 'categories' : 'products';

    if (isCloudinaryConfigured()) {
      const timestamp = Math.floor(Date.now() / 1000);
      const folder = `zavo/${folderSegment}`;
      const paramsToSign = `folder=${folder}&timestamp=${timestamp}${env.cloudinaryApiSecret}`;
      const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');

      const form = new FormData();
      form.append(
        'file',
        `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`
      );
      form.append('api_key', env.cloudinaryApiKey);
      form.append('timestamp', String(timestamp));
      form.append('folder', folder);
      form.append('signature', signature);

      const uploadRes = await fetch(
        `https://api.cloudinary.com/v1_1/${env.cloudinaryCloudName}/image/upload`,
        { method: 'POST', body: form }
      );
      const result = (await uploadRes.json()) as {
        secure_url?: string;
        public_id?: string;
        error?: { message?: string };
      };

      if (!uploadRes.ok || !result.secure_url) {
        throw new Error(result.error?.message || 'Cloudinary upload failed.');
      }

      res.status(201).json({ url: result.secure_url, path: result.public_id || '' });
      return;
    }

    const ext = req.file.mimetype.split('/')[1].replace('jpeg', 'jpg');
    const filename = `${folderSegment}/${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${ext}`;

    const bucket = getStorageBucket();
    const file = bucket.file(filename);
    await file.save(req.file.buffer, {
      metadata: {
        contentType: req.file.mimetype,
        cacheControl: 'public, max-age=31536000',
      },
    });
    await file.makePublic();

    const publicUrl = `https://storage.googleapis.com/${bucket.name}/${filename}`;
    res.status(201).json({ url: publicUrl, path: filename });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Image upload failed.';
    res.status(500).json({ error: msg });
  }
});

// 5. Inventory Management
router.get('/inventory', async (_req: Request, res: Response) => {
  try {
    const db = getDb();
    const [invSnap, prodSnap] = await Promise.all([
      db.collection('inventory').get(),
      db.collection('products').get(),
    ]);

    const productNames = new Map<string, string>();
    prodSnap.docs.forEach((d) => productNames.set(d.id, d.data().name));

    const items = invSnap.docs.map((d) => ({
      id: d.id,
      productName: productNames.get(d.id) || 'Unknown Product',
      ...d.data(),
    }));
    res.json({ items });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load inventory.' });
  }
});

router.post('/inventory/:productId/adjust', async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      delta: z.number().int().min(-10000).max(10000),
      reason: z.enum(['admin_adjustment', 'restock']).default('admin_adjustment'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid inventory adjustment.' });
      return;
    }

    const db = getDb();
    const productId = String(req.params.productId);
    const now = new Date().toISOString();

    let nextAvailable = 0;
    await db.runTransaction(async (tx) => {
      const pRef = db.collection('products').doc(productId);
      const iRef = db.collection('inventory').doc(productId);
      const [pSnap, iSnap] = await Promise.all([tx.get(pRef), tx.get(iRef)]);

      if (!pSnap.exists) throw new Error('Product not found.');
      const current = iSnap.exists
        ? Number(iSnap.data()?.available ?? 0)
        : Number(pSnap.data()?.availableStock ?? 0);

      nextAvailable = Math.max(0, current + parsed.data.delta);
      tx.update(pRef, { availableStock: nextAvailable, updatedAt: now });
      tx.set(
        iRef,
        {
          productId,
          sku: pSnap.data()?.sku || '',
          available: nextAvailable,
          updatedAt: now,
        },
        { merge: true }
      );
      tx.set(db.collection('inventory_movements').doc(), {
        productId,
        sku: pSnap.data()?.sku || '',
        delta: parsed.data.delta,
        reason: parsed.data.reason,
        actorId: req.user!.uid,
        createdAt: now,
      });
    });

    res.json({ productId, available: nextAvailable });
  } catch (error) {
    const msg = error instanceof Error ? error.message : 'Inventory adjustment failed.';
    res.status(400).json({ error: msg });
  }
});

// 6. Order Management
router.get('/orders', async (_req: Request, res: Response) => {
  try {
    const snap = await getDb().collection('orders').get();
    const items = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Order)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    res.json({ items });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load orders.' });
  }
});

router.patch('/orders/:id/status', async (req: Request, res: Response) => {
  try {
    const parsed = orderStatusUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid status update.' });
      return;
    }

    const ref = getDb().collection('orders').doc(String(req.params.id));
    const snap = await ref.get();
    if (!snap.exists) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const update: Record<string, unknown> = {
      orderStatus: parsed.data.orderStatus,
      updatedAt: new Date().toISOString(),
    };
    if (parsed.data.trackingNumber !== undefined) {
      update.trackingNumber = parsed.data.trackingNumber;
    }
    if (parsed.data.orderStatus === 'Refunded') {
      update.paymentStatus = 'refunded';
    }

    await ref.update(update);
    const updated = await ref.get();
    res.json({ order: { id: updated.id, ...updated.data() } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update order status.' });
  }
});

// 7. Customer Management
router.get('/customers', async (_req: Request, res: Response) => {
  try {
    const snap = await getDb().collection('users').get();
    const items = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as { id: string; role?: string })
      .filter((u) => u.role !== 'admin');
    res.json({ items });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load customers.' });
  }
});

router.get('/customers/:uid/orders', async (req: Request, res: Response) => {
  try {
    const snap = await getDb()
      .collection('orders')
      .where('userId', '==', req.params.uid)
      .get();
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    res.json({ items });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load customer orders.' });
  }
});

// 8. Coupon Management
router.get('/coupons', async (_req: Request, res: Response) => {
  try {
    const snap = await getDb().collection('coupons').get();
    res.json({ items: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load coupons.' });
  }
});

router.post('/coupons', async (req: Request, res: Response) => {
  try {
    const parsed = couponInputSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid coupon payload.' });
      return;
    }

    const now = new Date().toISOString();
    const docRef = await getDb().collection('coupons').add({
      ...parsed.data,
      usedCount: 0,
      createdAt: now,
      updatedAt: now,
    });
    const created = await docRef.get();
    res.status(201).json({ coupon: { id: created.id, ...created.data() } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to create coupon.' });
  }
});

router.delete('/coupons/:id', async (req: Request, res: Response) => {
  try {
    await getDb().collection('coupons').doc(String(req.params.id)).delete();
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete coupon.' });
  }
});

// 9. Sales Reports & CSV Export
router.get('/reports/sales', async (_req: Request, res: Response) => {
  try {
    const snap = await getDb().collection('orders').get();
    const orders = snap.docs.map((d) => d.data() as Order);

    const byStatus: Record<string, number> = {};
    let grossRevenue = 0;
    let totalDiscounts = 0;
    let totalShipping = 0;

    for (const o of orders) {
      byStatus[o.orderStatus] = (byStatus[o.orderStatus] || 0) + 1;
      if (o.orderStatus !== 'Cancelled' && o.orderStatus !== 'Refunded') {
        grossRevenue += o.finalTotal || 0;
        totalDiscounts += o.discount || 0;
        totalShipping += o.shippingFee || 0;
      }
    }

    res.json({
      totalOrders: orders.length,
      grossRevenue,
      totalDiscounts,
      totalShipping,
      byStatus,
    });
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate sales report.' });
  }
});

function escapeCsv(val: unknown): string {
  const str = String(val ?? '');
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

router.get('/reports/orders.csv', async (_req: Request, res: Response) => {
  try {
    const snap = await getDb().collection('orders').get();
    const orders = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as Order)
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));

    const headers = [
      'OrderNumber',
      'Date',
      'CustomerName',
      'CustomerEmail',
      'Subtotal',
      'Discount',
      'ShippingFee',
      'FinalTotal',
      'Currency',
      'PaymentMethod',
      'PaymentStatus',
      'OrderStatus',
    ];

    const rows = orders.map((o) =>
      [
        o.orderNumber,
        o.createdAt,
        o.customerName,
        o.customerEmail,
        o.subtotal,
        o.discount,
        o.shippingFee,
        o.finalTotal,
        o.currency,
        o.paymentMethod,
        o.paymentStatus,
        o.orderStatus,
      ]
        .map(escapeCsv)
        .join(',')
    );

    const csv = [headers.join(','), ...rows].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="zavo-orders-report.csv"');
    res.send(csv);
  } catch (error) {
    res.status(500).json({ error: 'Failed to export orders CSV.' });
  }
});

// 10. Site Settings & Content Management
router.get('/settings', async (_req: Request, res: Response) => {
  try {
    const doc = await getDb().collection('site_settings').doc('storefront').get();
    res.json({ settings: doc.exists ? doc.data() : null });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch site settings.' });
  }
});

router.put('/settings', async (req: Request, res: Response) => {
  try {
    const parsed = siteSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid site settings.' });
      return;
    }

    const data = {
      id: 'storefront',
      ...parsed.data,
      updatedAt: new Date().toISOString(),
    };
    await getDb().collection('site_settings').doc('storefront').set(data, { merge: true });
    res.json({ settings: data });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update site settings.' });
  }
});

export default router;
