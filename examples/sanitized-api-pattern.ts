/**
 * Sanitized API Security, Rate Limiting & Email Sanitization Pattern
 *
 * Extracted from aurea-socials.com (Aurea Socials)
 * Demonstrates:
 *  1. Bounded fixed-window in-memory IP rate limiting with periodic expiry sweeps
 *     and oldest-20% eviction under high-volume IP spoofing.
 *  2. HTML entity escaping and strict http(s) href protocol allowlisting for
 *     transactional email templates.
 *  3. Defensive inquiry payload validation with silent honeypot dropping.
 */

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

export interface RateLimitConfig {
  maxRequests: number;
  windowMs: number;
}

const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;
const MAX_STORE_CAPACITY = 5000;

export function createInMemoryRateLimiter() {
  const store = new Map<string, RateLimitRecord>();
  let lastCleanup = Date.now();

  function sweep(force = false) {
    const now = Date.now();
    if (!force && now - lastCleanup < CLEANUP_INTERVAL_MS) return;
    lastCleanup = now;

    for (const [key, record] of store.entries()) {
      if (record.resetAt <= now) {
        store.delete(key);
      }
    }

    // Prevent unbounded heap growth under spoofed-IP traffic spikes
    if (store.size >= MAX_STORE_CAPACITY) {
      const evictCount = Math.floor(store.size * 0.2);
      let evicted = 0;
      for (const key of store.keys()) {
        store.delete(key);
        evicted += 1;
        if (evicted >= evictCount) break;
      }
    }
  }

  return function checkRateLimit(
    req: Request,
    config: RateLimitConfig = { maxRequests: 5, windowMs: 10 * 60 * 1000 }
  ): { allowed: boolean; remaining: number } {
    sweep(store.size >= MAX_STORE_CAPACITY);

    const cfIp = req.headers.get('cf-connecting-ip');
    const realIp = req.headers.get('x-real-ip');
    const forwarded = req.headers.get('x-forwarded-for');
    const clientIp =
      cfIp || realIp || (forwarded ? forwarded.split(',')[0].trim() : 'anonymous');

    const now = Date.now();
    const record = store.get(clientIp);

    if (!record || record.resetAt <= now) {
      store.set(clientIp, { count: 1, resetAt: now + config.windowMs });
      return { allowed: true, remaining: config.maxRequests - 1 };
    }

    if (record.count >= config.maxRequests) {
      return { allowed: false, remaining: 0 };
    }

    record.count += 1;
    return { allowed: true, remaining: config.maxRequests - record.count };
  };
}

/**
 * Escapes untrusted user input before interpolating into HTML email templates.
 */
export function escapeHtml(input: unknown): string {
  if (typeof input !== 'string') return '';
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Restricts user-supplied URLs to http: or https: schemes, rejecting
 * javascript: or data: URIs while auto-prefixing plain domain strings.
 */
export function safeHref(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';

  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    if (!/^https?:\/\//i.test(trimmed)) {
      return '';
    }
    return escapeHtml(trimmed);
  }

  return `https://${escapeHtml(trimmed)}`;
}

export interface SanitizedInquiryPayload {
  locale: string;
  name: string;
  email: string;
  services: string[];
  websiteLink: string;
  message: string;
}

export type ValidationResult =
  | { status: 'honeypot' }
  | { status: 'invalid'; error: string }
  | { status: 'valid'; data: SanitizedInquiryPayload };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateInquiryBody(body: unknown): ValidationResult {
  if (!body || typeof body !== 'object') {
    return { status: 'invalid', error: 'Invalid payload' };
  }

  const raw = body as Record<string, unknown>;

  // Silent drop for automated bots filling hidden honeypot fields
  if (raw._hp || raw._gotcha) {
    return { status: 'honeypot' };
  }

  if (typeof raw.name !== 'string' || typeof raw.email !== 'string') {
    return { status: 'invalid', error: 'Missing required fields' };
  }

  const name = raw.name.trim();
  const email = raw.email.trim();

  if (!name || !email) {
    return { status: 'invalid', error: 'Missing required fields' };
  }

  if (
    name.length > 100 ||
    email.length > 320 ||
    (typeof raw.websiteLink === 'string' && raw.websiteLink.length > 500) ||
    (typeof raw.message === 'string' && raw.message.length > 5000)
  ) {
    return { status: 'invalid', error: 'Payload exceeds allowed field length' };
  }

  if (!EMAIL_PATTERN.test(email)) {
    return { status: 'invalid', error: 'Invalid email address' };
  }

  return {
    status: 'valid',
    data: {
      locale: typeof raw.locale === 'string' ? raw.locale.slice(0, 10) : 'en',
      name,
      email,
      services: Array.isArray(raw.services)
        ? raw.services.filter((item): item is string => typeof item === 'string').slice(0, 20)
        : [],
      websiteLink: typeof raw.websiteLink === 'string' ? raw.websiteLink.trim().slice(0, 500) : '',
      message: typeof raw.message === 'string' ? raw.message.trim().slice(0, 5000) : '',
    },
  };
}
