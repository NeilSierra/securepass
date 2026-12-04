import type { HIBPRangeEntry, HIBPResult } from '@/types/security';

export async function sha1HexUppercase(password: string): Promise<string> {
  if (typeof globalThis.crypto?.subtle === 'undefined') {
    throw new Error('Web Crypto API is unavailable.');
  }
  const data = new TextEncoder().encode(password);
  const digest = await globalThis.crypto.subtle.digest('SHA-1', data);
  const bytes = new Uint8Array(digest);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export function splitSha1PrefixSuffix(hash: string): {
  prefix: string;
  suffix: string;
} {
  const upper = hash.toUpperCase();
  return {
    prefix: upper.slice(0, 5),
    suffix: upper.slice(5),
  };
}

export function matchHibpSuffix(
  suffix: string,
  hibpRange: {
    status: 'ok' | 'unavailable';
    entries: HIBPRangeEntry[];
    message: string;
  }
): HIBPResult {
  if (hibpRange.status !== 'ok') {
    return {
      status: 'unavailable',
      exposureCount: 0,
      message: hibpRange.message || 'HIBP lookup is currently unavailable.',
    };
  }

  const normalizedSuffix = suffix.toUpperCase();
  const match = hibpRange.entries.find(
    (entry) => entry.suffix.toUpperCase() === normalizedSuffix
  );

  if (match && match.count > 0) {
    return {
      status: 'pwned',
      exposureCount: match.count,
      message: `Password found in ${match.count.toLocaleString()} known data breach${match.count === 1 ? '' : 'es'}.`,
    };
  }

  return {
    status: 'clean',
    exposureCount: 0,
    message: 'No exposures found in HaveIBeenPwned breach corpus.',
  };
}
