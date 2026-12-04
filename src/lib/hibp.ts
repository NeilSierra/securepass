import type { HIBPRangeEntry } from '@/types/security';

const HIBP_CACHE_TTL_MS = 10 * 60 * 1000;
const HIBP_CACHE_MAX_ENTRIES = 500;
const HIBP_TIMEOUT_MS = 9000;

interface CacheItem {
  entries: HIBPRangeEntry[];
  expiresAt: number;
}

const rangeCache = new Map<string, CacheItem>();

export function clearHibpCache(): void {
  rangeCache.clear();
}

export async function checkHIBPPrefix(prefix: string): Promise<{
  status: 'ok' | 'unavailable';
  entries: HIBPRangeEntry[];
  message: string;
}> {
  const normalizedPrefix = prefix.trim().toUpperCase();
  if (!/^[0-9A-F]{5}$/.test(normalizedPrefix)) {
    return {
      status: 'unavailable',
      entries: [],
      message: 'Invalid SHA-1 prefix.',
    };
  }

  const now = Date.now();
  const cached = rangeCache.get(normalizedPrefix);
  if (cached && cached.expiresAt > now) {
    return {
      status: 'ok',
      entries: cached.entries,
      message: 'Range fetched from cache.',
    };
  }
  if (cached) {
    rangeCache.delete(normalizedPrefix);
  }

  const baseUrl = (
    process.env.HIBP_API_BASE_URL || 'https://api.pwnedpasswords.com'
  ).replace(/\/+$/, '');

  try {
    const response = await fetch(`${baseUrl}/range/${normalizedPrefix}`, {
      method: 'GET',
      headers: {
        'Add-Padding': 'true',
        'User-Agent':
          'SecurePass-Password-Checker/2.0 (Zero-Knowledge Security Audit)',
      },
      signal: AbortSignal.timeout(HIBP_TIMEOUT_MS),
      cache: 'no-store',
    });

    if (!response.ok) {
      return {
        status: 'unavailable',
        entries: [],
        message: `HIBP API responded with HTTP ${response.status}.`,
      };
    }

    const text = await response.text();
    const entries: HIBPRangeEntry[] = [];
    for (const line of text.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const [suffixPart, countPart] = trimmed.split(':');
      if (!suffixPart || !countPart) continue;
      const count = Number.parseInt(countPart, 10);
      if (Number.isFinite(count) && count > 0) {
        entries.push({
          suffix: suffixPart.trim().toUpperCase(),
          count,
        });
      }
    }

    if (rangeCache.size >= HIBP_CACHE_MAX_ENTRIES) {
      const oldestKey = rangeCache.keys().next().value;
      if (oldestKey) {
        rangeCache.delete(oldestKey);
      }
    }
    rangeCache.set(normalizedPrefix, {
      entries,
      expiresAt: now + HIBP_CACHE_TTL_MS,
    });

    return {
      status: 'ok',
      entries,
      message: 'HIBP k-Anonymity range retrieved.',
    };
  } catch (err) {
    const reason =
      err instanceof Error && err.name === 'TimeoutError'
        ? 'HIBP API request timed out.'
        : 'Unable to reach HaveIBeenPwned API.';
    return {
      status: 'unavailable',
      entries: [],
      message: reason,
    };
  }
}
