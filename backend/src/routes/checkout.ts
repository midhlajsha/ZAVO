import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { getDb } from '../config/firebase.js';
import { env, isRazorpayConfigured } from '../config/env.js';
import { optionalAuth } from '../middleware/auth.js';
import { checkoutLimiter } from '../middleware/rateLimit.js';
import { calculateOrderPricing } from '../services/pricing.js';
import { razorpayProvider } from '../services/payment/RazorpayProvider.js';
import {
  cartItemSchema,
  checkoutCreateOrderSchema,
  verifyPaymentSchema,
} from '../validation/schemas.js';
import { Coupon, Order, Product } from '../types/domain.js';

const router = Router();

function generateOrderNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ZAVO-${datePart}-${randPart}`;
}

function getOrderTokenSecret(): string {
  return env.razorpayKeySecret || env.adminSetupSecret || 'zavo-guest-order-secret';
}

function createOrderAccessToken(orderId: string): string {
  return crypto.createHmac('sha256', getOrderTokenSecret()).update(orderId).digest('hex');
}

function verifyOrderAccessToken(orderId: string, token?: string): boolean {
  if (!token) return false;
  const expected = createOrderAccessToken(orderId);
  if (expected.length !== token.length) return false;
  return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(token));
}

async function getShippingConfig() {
  const doc = await getDb().collection('site_settings').doc('storefront').get();
  const data = doc.data();
  return {
    standardShippingFee:
      typeof data?.standardShippingFee === 'number'
        ? data.standardShippingFee
        : env.standardShippingFeeInr,
    freeShippingThreshold:
      typeof data?.freeShippingThreshold === 'number'
        ? data.freeShippingThreshold
        : env.freeShippingThresholdInr,
  };
}

// POST /api/checkout/preview (authoritative server-side cart & coupon calculation)
router.post('/preview', optionalAuth, async (req: Request, res: Response) => {
  try {
    const schema = z.object({
      items: z.array(cartItemSchema).min(1).max(50),
      couponCode: z.string().trim().max(40).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid cart items.', details: parsed.error.flatten() });
      return;
    }

    const db = getDb();
    const productMap = new Map<string, Product>();
    const inventoryMap = new Map<string, number>();

    const uniqueIds = Array.from(new Set(parsed.data.items.map((i) => i.productId)));
    await Promise.all(
      uniqueIds.map(async (pid) => {
        const [pDoc, iDoc] = await Promise.all([
          db.collection('products').doc(pid).get(),
          db.collection('inventory').doc(pid).get(),
        ]);
        if (pDoc.exists) {
          const prod = { id: pDoc.id, ...pDoc.data() } as Product;
          productMap.set(pid, prod);
          inventoryMap.set(
            pid,
            iDoc.exists ? Number(iDoc.data()?.available ?? prod.availableStock) : prod.availableStock
          );
        }
      })
    );

    let coupon: Coupon | null = null;
    if (parsed.data.couponCode) {
      const code = parsed.data.couponCode.toUpperCase();
      const cSnap = await db.collection('coupons').where('code', '==', code).limit(1).get();
      if (!cSnap.empty) {
        coupon = { id: cSnap.docs[0].id, ...cSnap.docs[0].data() } as Coupon;
      } else {
        res.status(400).json({ error: `Coupon "${code}" is invalid.` });
        return;
      }
    }

    const shippingConfig = await getShippingConfig();
    const pricing = calculateOrderPricing(
      parsed.data.items,
      productMap,
      inventoryMap,
      shippingConfig,
      coupon
    );

    res.json({ pricing });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to calculate order summary.';
    res.status(400).json({ error: message });
  }
});

// POST /api/checkout/orders (supports both signed-in users and guest checkout)
router.post('/orders', optionalAuth, checkoutLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = checkoutCreateOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid checkout data.', details: parsed.error.flatten() });
      return;
    }

    const {
      items,
      guestEmail,
      shippingAddress,
      billingAddress,
      couponCode,
      paymentMethod,
      idempotencyKey,
      notes,
    } = parsed.data;

    if (!req.user && !guestEmail) {
      res.status(400).json({ error: 'Email address is required for guest checkout.' });
      return;
    }

    const uid = req.user?.uid || `guest:${guestEmail!.toLowerCase()}`;
    const db = getDb();

    // Prevent duplicate orders using idempotencyKey
    const existingOrderSnap = await db
      .collection('orders')
      .where('userId', '==', uid)
      .where('idempotencyKey', '==', idempotencyKey)
      .limit(1)
      .get();

    if (!existingOrderSnap.empty) {
      const existingOrder = {
        id: existingOrderSnap.docs[0].id,
        ...existingOrderSnap.docs[0].data(),
      } as Order;
      res.status(200).json({
        order: existingOrder,
        deduplicated: true,
        razorpay: existingOrder.razorpayOrderId
          ? {
              providerOrderId: existingOrder.razorpayOrderId,
              amount: existingOrder.finalTotal,
              currency: existingOrder.currency,
              keyId: env.razorpayKeyId,
            }
          : null,
      });
      return;
    }

    if (paymentMethod === 'razorpay' && !isRazorpayConfigured()) {
      res.status(503).json({
        error:
          'Razorpay payment gateway is not configured on the server. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET or choose Cash on Delivery.',
      });
      return;
    }

    const shippingConfig = await getShippingConfig();
    const userDoc = req.user ? await db.collection('users').doc(uid).get() : null;
    const customerName = userDoc?.data()?.displayName || shippingAddress.fullName;
    const customerEmail = req.user?.email || userDoc?.data()?.email || guestEmail || '';
    const orderNumber = generateOrderNumber();
    const now = new Date().toISOString();

    let createdOrderId = '';
    let createdOrder: Order | null = null;

    await db.runTransaction(async (tx) => {
      const productMap = new Map<string, Product>();
      const inventoryMap = new Map<string, number>();

      const uniqueIds = Array.from(new Set(items.map((i) => i.productId)));
      for (const pid of uniqueIds) {
        const pRef = db.collection('products').doc(pid);
        const iRef = db.collection('inventory').doc(pid);
        const [pSnap, iSnap] = await Promise.all([tx.get(pRef), tx.get(iRef)]);

        if (!pSnap.exists) {
          throw new Error(`Product ${pid} not found.`);
        }
        const prod = { id: pSnap.id, ...pSnap.data() } as Product;
        productMap.set(pid, prod);
        inventoryMap.set(
          pid,
          iSnap.exists ? Number(iSnap.data()?.available ?? prod.availableStock) : prod.availableStock
        );
      }

      let coupon: Coupon | null = null;
      let couponRef: FirebaseFirestore.DocumentReference | null = null;
      if (couponCode) {
        const cSnap = await tx.get(
          db.collection('coupons').where('code', '==', couponCode.toUpperCase()).limit(1)
        );
        if (cSnap.empty) {
          throw new Error(`Coupon "${couponCode}" is invalid.`);
        }
        couponRef = cSnap.docs[0].ref;
        coupon = { id: cSnap.docs[0].id, ...cSnap.docs[0].data() } as Coupon;
      }

      const pricing = calculateOrderPricing(
        items,
        productMap,
        inventoryMap,
        shippingConfig,
        coupon
      );

      // Deduct stock atomically
      const qtyByProduct = new Map<string, number>();
      for (const line of items) {
        qtyByProduct.set(line.productId, (qtyByProduct.get(line.productId) || 0) + line.quantity);
      }

      const newOrderRef = db.collection('orders').doc();
      createdOrderId = newOrderRef.id;

      for (const [pid, qty] of qtyByProduct.entries()) {
        const prod = productMap.get(pid)!;
        const currentAvailable = inventoryMap.get(pid)!;
        const nextAvailable = currentAvailable - qty;

        tx.update(db.collection('products').doc(pid), {
          availableStock: nextAvailable,
          updatedAt: now,
        });

        tx.set(
          db.collection('inventory').doc(pid),
          {
            productId: pid,
            sku: prod.sku,
            available: nextAvailable,
            reserved: 0,
            lowStockThreshold: 5,
            updatedAt: now,
          },
          { merge: true }
        );

        const movementRef = db.collection('inventory_movements').doc();
        tx.set(movementRef, {
          productId: pid,
          sku: prod.sku,
          delta: -qty,
          reason: 'order_placed',
          orderId: createdOrderId,
          actorId: uid,
          createdAt: now,
        });
      }

      if (couponRef && coupon) {
        tx.update(couponRef, {
          usedCount: (coupon.usedCount || 0) + 1,
          updatedAt: now,
        });
      }

      const orderDoc: Omit<Order, 'id'> = {
        orderNumber,
        userId: uid,
        customerEmail,
        customerName,
        items: pricing.items,
        shippingAddress,
        billingAddress: billingAddress || shippingAddress,
        currency: 'INR',
        subtotal: pricing.subtotal,
        discount: pricing.discount,
        couponCode: pricing.appliedCouponCode,
        shippingFee: pricing.shippingFee,
        finalTotal: pricing.finalTotal,
        paymentMethod,
        paymentStatus: paymentMethod === 'cod' ? 'cod_pending' : 'pending',
        orderStatus: paymentMethod === 'cod' ? 'Confirmed' : 'Pending',
        idempotencyKey,
        notes: notes || '',
        createdAt: now,
        updatedAt: now,
      };

      tx.set(newOrderRef, orderDoc);
      if (req.user) {
        tx.set(db.collection('carts').doc(uid), { userId: uid, items: [], updatedAt: now });
      }

      createdOrder = { id: createdOrderId, ...orderDoc };
    });

    if (!createdOrder) {
      res.status(500).json({ error: 'Order creation failed.' });
      return;
    }

    const finalOrder = createdOrder as Order;

    if (paymentMethod === 'razorpay') {
      const rpOrder = await razorpayProvider.createOrder({
        orderNumber: finalOrder.orderNumber,
        amount: finalOrder.finalTotal,
        currency: finalOrder.currency,
        receiptId: finalOrder.id,
      });

      await db.collection('orders').doc(finalOrder.id).update({
        razorpayOrderId: rpOrder.providerOrderId,
        updatedAt: new Date().toISOString(),
      });

      await db.collection('payments').add({
        orderId: finalOrder.id,
        orderNumber: finalOrder.orderNumber,
        userId: uid,
        provider: 'razorpay',
        providerOrderId: rpOrder.providerOrderId,
        amount: finalOrder.finalTotal,
        currency: finalOrder.currency,
        status: 'pending',
        verifiedServerSide: false,
        createdAt: now,
        updatedAt: now,
      });

      finalOrder.razorpayOrderId = rpOrder.providerOrderId;
      res.status(201).json({
        order: finalOrder,
        orderAccessToken: createOrderAccessToken(finalOrder.id),
        razorpay: rpOrder,
      });
      return;
    }

    // COD payment record
    await db.collection('payments').add({
      orderId: finalOrder.id,
      orderNumber: finalOrder.orderNumber,
      userId: uid,
      provider: 'cod',
      amount: finalOrder.finalTotal,
      currency: finalOrder.currency,
      status: 'cod_pending',
      verifiedServerSide: true,
      createdAt: now,
      updatedAt: now,
    });

    res.status(201).json({
      order: finalOrder,
      orderAccessToken: createOrderAccessToken(finalOrder.id),
      razorpay: null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Checkout failed.';
    res.status(400).json({ error: message });
  }
});

// POST /api/checkout/verify-payment
router.post('/verify-payment', optionalAuth, checkoutLimiter, async (req: Request, res: Response) => {
  try {
    const parsed = verifyPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid payment verification payload.' });
      return;
    }

    const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature, orderAccessToken } =
      parsed.data;
    const db = getDb();
    const orderRef = db.collection('orders').doc(orderId);
    const orderSnap = await orderRef.get();

    const isOwner = Boolean(req.user && orderSnap.data()?.userId === req.user.uid);
    const hasValidToken = verifyOrderAccessToken(orderId, orderAccessToken);

    if (!orderSnap.exists || (!isOwner && !hasValidToken)) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const order = orderSnap.data() as Order;
    if (order.paymentStatus === 'paid') {
      res.json({ verified: true, order: { ...order, id: orderSnap.id }, deduplicated: true });
      return;
    }

    if (order.razorpayOrderId !== razorpayOrderId) {
      res.status(400).json({ error: 'Razorpay order ID mismatch.' });
      return;
    }

    const isValid = razorpayProvider.verifySignature({
      providerOrderId: razorpayOrderId,
      providerPaymentId: razorpayPaymentId,
      signature: razorpaySignature,
    });

    const now = new Date().toISOString();

    if (!isValid) {
      await orderRef.update({ paymentStatus: 'failed', updatedAt: now });
      res.status(400).json({ error: 'Payment signature verification failed.' });
      return;
    }

    await orderRef.update({
      paymentStatus: 'paid',
      orderStatus: 'Confirmed',
      razorpayPaymentId,
      updatedAt: now,
    });

    const paySnap = await db
      .collection('payments')
      .where('orderId', '==', orderId)
      .where('providerOrderId', '==', razorpayOrderId)
      .limit(1)
      .get();

    if (!paySnap.empty) {
      await paySnap.docs[0].ref.update({
        providerPaymentId: razorpayPaymentId,
        status: 'paid',
        verifiedServerSide: true,
        updatedAt: now,
      });
    }

    const updated = await orderRef.get();
    res.json({ verified: true, order: { id: updated.id, ...updated.data() } });
  } catch (error) {
    res.status(500).json({ error: 'Payment verification error.' });
  }
});

// POST /api/checkout/webhook/razorpay (and /api/payments/razorpay/webhook alias)
export async function razorpayWebhookHandler(req: Request, res: Response): Promise<void> {
  try {
    const signature = req.headers['x-razorpay-signature'];
    if (typeof signature !== 'string' || !signature) {
      res.status(400).json({ error: 'Missing webhook signature.' });
      return;
    }

    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
    if (!rawBody) {
      res.status(400).json({ error: 'Missing raw webhook payload.' });
      return;
    }

    const valid = razorpayProvider.verifyWebhookSignature(rawBody, signature);
    if (!valid) {
      res.status(401).json({ error: 'Invalid webhook signature.' });
      return;
    }

    const event = req.body as {
      event?: string;
      payload?: {
        payment?: { entity?: { id?: string; order_id?: string; status?: string } };
      };
    };

    const rpOrderId = event.payload?.payment?.entity?.order_id;
    const rpPaymentId = event.payload?.payment?.entity?.id;
    if (!rpOrderId) {
      res.status(200).json({ received: true });
      return;
    }

    const db = getDb();
    const orderSnap = await db
      .collection('orders')
      .where('razorpayOrderId', '==', rpOrderId)
      .limit(1)
      .get();

    if (!orderSnap.empty) {
      const orderDoc = orderSnap.docs[0];
      const orderData = orderDoc.data() as Order;
      const now = new Date().toISOString();

      if (
        (event.event === 'payment.captured' || event.event === 'order.paid') &&
        orderData.paymentStatus !== 'paid'
      ) {
        await orderDoc.ref.update({
          paymentStatus: 'paid',
          orderStatus: orderData.orderStatus === 'Pending' ? 'Confirmed' : orderData.orderStatus,
          razorpayPaymentId: rpPaymentId || orderData.razorpayPaymentId,
          updatedAt: now,
        });
      } else if (event.event === 'payment.failed' && orderData.paymentStatus === 'pending') {
        await orderDoc.ref.update({
          paymentStatus: 'failed',
          updatedAt: now,
        });
      }
    }

    res.status(200).json({ received: true });
  } catch (error) {
    res.status(500).json({ error: 'Webhook processing failed.' });
  }
}

router.post('/webhook/razorpay', razorpayWebhookHandler);

// GET /api/checkout/orders/:orderNumber (supports signed-in owner or guest with token)
router.get('/orders/:orderNumber', optionalAuth, async (req: Request, res: Response) => {
  try {
    const orderNumber = String(req.params.orderNumber || '').trim();
    if (!orderNumber) {
      res.status(400).json({ error: 'Order number is required.' });
      return;
    }

    const snap = await getDb()
      .collection('orders')
      .where('orderNumber', '==', orderNumber)
      .limit(1)
      .get();

    if (snap.empty) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const doc = snap.docs[0];
    const order = { id: doc.id, ...doc.data() } as Order;
    const token = typeof req.query.token === 'string' ? req.query.token : undefined;

    const isOwnerOrAdmin = Boolean(
      req.user && (req.user.isAdmin || order.userId === req.user.uid)
    );
    const hasValidToken = verifyOrderAccessToken(order.id, token);

    if (!isOwnerOrAdmin && !hasValidToken) {
      res.status(403).json({ error: 'Access denied for this order.' });
      return;
    }

    res.json({ order });
  } catch {
    res.status(500).json({ error: 'Failed to load order.' });
  }
});

export default router;
