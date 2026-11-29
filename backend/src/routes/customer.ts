import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { getDb } from '../config/firebase.js';
import { requireAuth } from '../middleware/auth.js';
import { addressSchema, cartItemSchema } from '../validation/schemas.js';

const router = Router();
router.use(requireAuth);

// GET /api/customer/profile
router.get('/profile', async (req: Request, res: Response) => {
  try {
    const uid = req.user!.uid;
    const doc = await getDb().collection('users').doc(uid).get();
    if (!doc.exists) {
      res.json({
        profile: {
          uid,
          email: req.user!.email,
          displayName: '',
          role: req.user!.isAdmin ? 'admin' : 'customer',
          isAdmin: req.user!.isAdmin,
        },
      });
      return;
    }
    res.json({ profile: doc.data() });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch profile.' });
  }
});

// PUT /api/customer/profile
router.put('/profile', async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      displayName: z.string().trim().min(1).max(100),
      phone: z.string().trim().max(20).optional().default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid profile data.', details: parsed.error.flatten() });
      return;
    }

    const uid = req.user!.uid;
    const now = new Date().toISOString();
    const ref = getDb().collection('users').doc(uid);
    const existing = await ref.get();

    if (!existing.exists) {
      await ref.set({
        uid,
        email: req.user!.email,
        displayName: parsed.data.displayName,
        phone: parsed.data.phone,
        role: 'customer',
        isAdmin: false,
        createdAt: now,
        updatedAt: now,
      });
    } else {
      await ref.update({
        displayName: parsed.data.displayName,
        phone: parsed.data.phone,
        updatedAt: now,
      });
    }

    const updated = await ref.get();
    res.json({ profile: updated.data() });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// Addresses CRUD
router.get('/addresses', async (req: Request, res: Response) => {
  try {
    const snap = await getDb()
      .collection('addresses')
      .where('userId', '==', req.user!.uid)
      .get();
    res.json({ items: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch addresses.' });
  }
});

router.post('/addresses', async (req: Request, res: Response) => {
  try {
    const parsed = addressSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid address.', details: parsed.error.flatten() });
      return;
    }

    const db = getDb();
    const uid = req.user!.uid;
    const now = new Date().toISOString();

    if (parsed.data.isDefault) {
      const existing = await db.collection('addresses').where('userId', '==', uid).get();
      const batch = db.batch();
      existing.docs.forEach((doc) => batch.update(doc.ref, { isDefault: false }));
      await batch.commit();
    }

    const docRef = await db.collection('addresses').add({
      ...parsed.data,
      userId: uid,
      createdAt: now,
      updatedAt: now,
    });

    const created = await docRef.get();
    res.status(201).json({ address: { id: created.id, ...created.data() } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to save address.' });
  }
});

router.delete('/addresses/:id', async (req: Request, res: Response) => {
  try {
    const id = String(req.params.id);
    const ref = getDb().collection('addresses').doc(id);
    const doc = await ref.get();
    if (!doc.exists || doc.data()?.userId !== req.user!.uid) {
      res.status(404).json({ error: 'Address not found.' });
      return;
    }
    await ref.delete();
    res.json({ deleted: true });
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete address.' });
  }
});

// Cart sync
router.get('/cart', async (req: Request, res: Response) => {
  try {
    const doc = await getDb().collection('carts').doc(req.user!.uid).get();
    res.json({ items: doc.exists ? doc.data()?.items || [] : [] });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch cart.' });
  }
});

router.put('/cart', async (req: Request, res: Response) => {
  try {
    const schema = z.object({ items: z.array(cartItemSchema).max(50) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid cart items.' });
      return;
    }

    await getDb().collection('carts').doc(req.user!.uid).set({
      userId: req.user!.uid,
      items: parsed.data.items,
      updatedAt: new Date().toISOString(),
    });
    res.json({ items: parsed.data.items });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update cart.' });
  }
});

// Wishlist sync
router.get('/wishlist', async (req: Request, res: Response) => {
  try {
    const doc = await getDb().collection('wishlists').doc(req.user!.uid).get();
    res.json({ productIds: doc.exists ? doc.data()?.productIds || [] : [] });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch wishlist.' });
  }
});

router.put('/wishlist', async (req: Request, res: Response) => {
  try {
    const schema = z.object({ productIds: z.array(z.string().trim().min(1)).max(100) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid wishlist data.' });
      return;
    }

    await getDb().collection('wishlists').doc(req.user!.uid).set({
      userId: req.user!.uid,
      productIds: Array.from(new Set(parsed.data.productIds)),
      updatedAt: new Date().toISOString(),
    });
    res.json({ productIds: parsed.data.productIds });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update wishlist.' });
  }
});

// Customer orders (strictly isolated to req.user.uid)
router.get('/orders', async (req: Request, res: Response) => {
  try {
    const snap = await getDb()
      .collection('orders')
      .where('userId', '==', req.user!.uid)
      .get();
    const items = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }) as { id: string; createdAt?: string })
      .sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    res.json({ items });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load orders.' });
  }
});

router.get('/orders/:orderNumber', async (req: Request, res: Response) => {
  try {
    const snap = await getDb()
      .collection('orders')
      .where('orderNumber', '==', req.params.orderNumber)
      .where('userId', '==', req.user!.uid)
      .limit(1)
      .get();

    if (snap.empty) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const doc = snap.docs[0];
    res.json({ order: { id: doc.id, ...doc.data() } });
  } catch (error) {
    res.status(500).json({ error: 'Failed to load order details.' });
  }
});

export default router;
