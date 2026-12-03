import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import admin from 'firebase-admin';
import { env } from '../config/env.js';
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

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  if (cachedCerts && Date.now() < cachedCerts.expiresAt) {
    return cachedCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to fetch Google public keys for token verification.');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  const certs = (await resp.json()) as Record<string, string>;
  cachedCerts = { certs, expiresAt: Date.now() + maxAgeMs };
  return certs;
}

function decodeBase64Url(input: string): Buffer {
  const padded = input.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64');
}

async function verifyIdTokenWithGoogleCerts(idToken: string): Promise<{
  uid: string;
  email: string;
  admin: boolean;
}> {
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed JWT.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(decodeBase64Url(headerB64).toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported JWT algorithm or missing key ID.');
  }

  const certs = await getGooglePublicCerts();
  const cert = certs[header.kid];
  if (!cert) {
    throw new Error('Unknown signing key.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const signatureValid = verifier.verify(cert, decodeBase64Url(sigB64));
  if (!signatureValid) {
    throw new Error('Invalid JWT signature.');
  }

  const payload = JSON.parse(decodeBase64Url(payloadB64).toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    email?: string;
    admin?: boolean;
  };

  const nowSec = Math.floor(Date.now() / 1000);
  if (!payload.exp || payload.exp <= nowSec) {
    throw new Error('Token expired.');
  }
  if (!env.firebaseProjectId) {
    throw new Error('FIREBASE_PROJECT_ID is not configured.');
  }
  if (payload.aud !== env.firebaseProjectId) {
    throw new Error('Invalid token audience.');
  }
  if (payload.iss !== `https://securetoken.google.com/${env.firebaseProjectId}`) {
    throw new Error('Invalid token issuer.');
  }
  if (!payload.sub) {
    throw new Error('Missing token subject.');
  }

  return {
    uid: payload.sub,
    email: payload.email || '',
    admin: payload.admin === true,
  };
}

async function verifyBearerToken(idToken: string): Promise<AuthenticatedUser> {
  if (admin.apps.length > 0) {
    const decoded = await getAuth().verifyIdToken(idToken, true);
    return {
      uid: decoded.uid,
      email: decoded.email || '',
      isAdmin: decoded.admin === true,
    };
  }
  const decoded = await verifyIdTokenWithGoogleCerts(idToken);
  return {
    uid: decoded.uid,
    email: decoded.email,
    isAdmin: decoded.admin,
  };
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

    req.user = await verifyBearerToken(idToken);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const idToken = authHeader.slice(7).trim();
      if (idToken) {
        req.user = await verifyBearerToken(idToken);
      }
    }
  } catch {
    // Ignore invalid/expired token on optional guest endpoints and treat as guest
  }
  next();
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  await requireAuth(req, res, async () => {
    try {
      if (!req.user) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }

      if (!req.user.isAdmin) {
        res.status(403).json({ error: 'Forbidden. Administrator privileges required.' });
        return;
      }

      const userDoc = await getDb().collection('users').doc(req.user.uid).get();
      const userData = userDoc.data();
      const isDbAdmin = userDoc.exists && userData?.role === 'admin' && userData?.isAdmin === true;
      const isAllowlistedAdmin = env.adminEmails.includes(req.user.email.toLowerCase());

      if (!isDbAdmin && !isAllowlistedAdmin) {
        res.status(403).json({ error: 'Forbidden. Admin record not verified.' });
        return;
      }

      next();
    } catch {
      res.status(500).json({ error: 'Failed to verify administrator authorization.' });
    }
  });
}
