// Minimal admin auth for the KnowMyPolicy console (single admin role → RBAC).
// Credentials come from env; defaults match the product spec. In-memory bearer
// tokens with a sliding expiry — fine for a single-instance admin console.
import { randomBytes, timingSafeEqual } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

const ADMIN_USER = process.env.ADMIN_USERNAME || 'prafulgurav';
const ADMIN_PASS = process.env.ADMIN_PASSWORD || 'Bajaj@123';
const TOKEN_TTL_MS = Number(process.env.ADMIN_TOKEN_TTL_MS || 8 * 60 * 60 * 1000); // 8h

interface Session {
  user: string;
  expiresAt: number;
}
const sessions = new Map<string, Session>();

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ab.length !== bb.length) return false;
  return timingSafeEqual(ab, bb);
}

export function login(username: string, password: string): { token: string } | null {
  if (!safeEqual(username || '', ADMIN_USER) || !safeEqual(password || '', ADMIN_PASS)) {
    return null;
  }
  const token = randomBytes(24).toString('hex');
  sessions.set(token, { user: ADMIN_USER, expiresAt: Date.now() + TOKEN_TTL_MS });
  return { token };
}

export function logout(token: string): void {
  sessions.delete(token);
}

function tokenFrom(req: Request): string | null {
  const h = req.headers.authorization;
  if (h && h.startsWith('Bearer ')) return h.slice(7).trim();
  const x = req.headers['x-admin-token'];
  if (typeof x === 'string' && x) return x;
  return null;
}

export function verify(token: string | null): string | null {
  if (!token) return null;
  const s = sessions.get(token);
  if (!s) return null;
  if (s.expiresAt < Date.now()) {
    sessions.delete(token);
    return null;
  }
  // Sliding expiry.
  s.expiresAt = Date.now() + TOKEN_TTL_MS;
  return s.user;
}

// Express middleware guarding admin-only routes.
export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const user = verify(tokenFrom(req));
  if (!user) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  (req as Request & { adminUser?: string }).adminUser = user;
  next();
}
