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

export async function runZeroKnowledgeSecurityCheck(
  password: string,
  normalizedUrl: string
): Promise<SecurityResult> {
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
      } | null;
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
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('Security assessment timed out after 12 seconds.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }
}
