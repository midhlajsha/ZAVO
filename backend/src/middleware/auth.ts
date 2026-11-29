import { Request, Response, NextFunction } from 'express';
import { getAuth, getDb } from '../config/firebase.js';

export interface AuthenticatedUser {
  uid: string;
  email: string;
  isAdmin: boolean;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export async function requireAuth(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({ error: 'Authentication required. Missing Bearer token.' });
      return;
    }

    const idToken = authHeader.slice(7).trim();
    if (!idToken) {
      res.status(401).json({ error: 'Invalid authorization token.' });
      return;
    }

    const decoded = await getAuth().verifyIdToken(idToken, true);
    req.user = {
      uid: decoded.uid,
      email: decoded.email || '',
      isAdmin: decoded.admin === true,
    };

    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  await requireAuth(req, res, async () => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      // Defense in depth: verify BOTH Firebase custom claim AND Firestore user role
      if (!req.user.isAdmin) {
        res.status(403).json({ error: 'Forbidden. Administrator privileges required.' });
        return;
      }

      const userDoc = await getDb().collection('users').doc(req.user.uid).get();
      const userData = userDoc.data();
      if (!userDoc.exists || userData?.role !== 'admin' || userData?.isAdmin !== true) {
        res.status(403).json({ error: 'Forbidden. Admin record not verified.' });
        return;
      }

      next();
    } catch (error) {
      res.status(500).json({ error: 'Failed to verify administrator authorization.' });
    }
  });
}
