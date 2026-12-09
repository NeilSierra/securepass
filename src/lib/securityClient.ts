import type {
  SecurityCheckApiResponse,
  SecurityResult,
} from '@/types/security';
import {
  matchHibpSuffix,
  sha1HexUppercase,
  splitSha1PrefixSuffix,
} from '@/lib/hibpClient';
import { classifyOverallRisk } from '@/lib/risk';

const SECURITY_CHECK_TIMEOUT_MS = 15_000;

export class OfflineSecurityCheckError extends Error {
  constructor(message = 'You are offline. Live security APIs cannot be reached.') {
    super(message);
    this.name = 'OfflineSecurityCheckError';
  }
}

export function createOfflineSecurityResult(
  prefixChecked?: string
): SecurityResult {
  return {
    hibp: {
      status: 'unavailable',
      exposureCount: 0,
      message: 'Offline — HIBP breach check skipped.',
    },
    safeBrowsing: {
      status: 'unavailable',
      threats: [],
      message: 'Offline — Google Safe Browsing check skipped.',
    },
    overallRisk: 'unknown',
    checkedAt: new Date().toISOString(),
    timings: {
      hibp: 0,
      safeBrowsing: 0,
    },
    prefixChecked,
  };
}

export function createLocalOnlySecurityResult(
  hibpMessage: string,
  safeBrowsingMessage: string
): SecurityResult {
  return {
    hibp: {
      status: 'unavailable',
      exposureCount: 0,
      message: hibpMessage,
    },
    safeBrowsing: {
      status: 'unavailable',
      threats: [],
      message: safeBrowsingMessage,
    },
    overallRisk: 'low',
    checkedAt: new Date().toISOString(),
    timings: {
      hibp: 0,
      safeBrowsing: 0,
    },
  };
}

export async function runZeroKnowledgeSecurityCheck(
  password: string,
  normalizedUrl: string
): Promise<SecurityResult> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new OfflineSecurityCheckError();
  }

  const hash = await sha1HexUppercase(password);
  const { prefix, suffix } = splitSha1PrefixSuffix(hash);

  const controller = new AbortController();
  const timeout = setTimeout(
    () => controller.abort(),
    SECURITY_CHECK_TIMEOUT_MS
  );

  try {
    const response = await fetch('/api/security/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix, url: normalizedUrl }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const errorData = (await response.json().catch(() => null)) as {
        message?: string;
        offline?: boolean;
      } | null;
      if (response.status === 503 && errorData?.offline) {
        throw new OfflineSecurityCheckError(errorData.message);
      }
      throw new Error(
        errorData?.message ||
          `Security assessment failed with HTTP ${response.status}.`
      );
    }

    const data = (await response.json()) as SecurityCheckApiResponse;
    const hibp = matchHibpSuffix(suffix, data.hibpRange);
    const overallRisk = classifyOverallRisk(
      hibp.status,
      data.safeBrowsing.status
    );

    return {
      hibp,
      safeBrowsing: data.safeBrowsing,
      overallRisk,
      checkedAt: data.checkedAt,
      timings: data.timings,
      prefixChecked: prefix,
    };
  } catch (err) {
    if (err instanceof OfflineSecurityCheckError) {
      throw err;
    }
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Security assessment timed out after 15 seconds.');
    }
    if (err instanceof TypeError) {
      throw new OfflineSecurityCheckError();
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
