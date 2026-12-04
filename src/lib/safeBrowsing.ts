import type { SafeBrowsingResult, ThreatMatch } from '@/types/security';
import { normalizeUrl } from '@/lib/validation';

const SB_CACHE_TTL_MS = 5 * 60 * 1000;
const SB_CACHE_MAX_ENTRIES = 500;
const SB_TIMEOUT_MS = 9000;
const PLACEHOLDER_KEY = 'your_google_safe_browsing_api_key_here';

interface CacheItem {
  result: SafeBrowsingResult;
  expiresAt: number;
}

const sbCache = new Map<string, CacheItem>();

export function clearSafeBrowsingCache(): void {
  sbCache.clear();
}

export function isSafeBrowsingConfigured(): boolean {
  const key = process.env.GOOGLE_SAFE_BROWSING_API_KEY?.trim();
  return Boolean(key && key !== PLACEHOLDER_KEY);
}

export async function checkSafeBrowsing(
  rawUrl: string
): Promise<SafeBrowsingResult> {
  const urlCheck = normalizeUrl(rawUrl);
  if (!urlCheck.valid || !urlCheck.normalizedUrl) {
    return {
      status: 'unavailable',
      threats: [],
      message: urlCheck.error ?? 'Invalid URL.',
    };
  }

  const normalizedUrl = urlCheck.normalizedUrl;

  if (!isSafeBrowsingConfigured()) {
    return {
      status: 'unavailable',
      threats: [],
      message: 'Google Safe Browsing API key is not configured.',
    };
  }

  const now = Date.now();
  const cached = sbCache.get(normalizedUrl);
  if (cached && cached.expiresAt > now) {
    return cached.result;
  }
  if (cached) {
    sbCache.delete(normalizedUrl);
  }

  const apiKey = process.env.GOOGLE_SAFE_BROWSING_API_KEY!.trim();
  const endpoint = 'https://safebrowsing.googleapis.com/v4/threatMatches:find';

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
      },
      body: JSON.stringify({
        client: {
          clientId: 'securepass-app',
          clientVersion: '2.0.0',
        },
        threatInfo: {
          threatTypes: [
            'MALWARE',
            'SOCIAL_ENGINEERING',
            'UNWANTED_SOFTWARE',
            'POTENTIALLY_HARMFUL_APPLICATION',
          ],
          platformTypes: ['ANY_PLATFORM'],
          threatEntryTypes: ['URL'],
          threatEntries: [{ url: normalizedUrl }],
        },
      }),
      signal: AbortSignal.timeout(SB_TIMEOUT_MS),
      cache: 'no-store',
    });

    if (!response.ok) {
      return {
        status: 'unavailable',
        threats: [],
        message: `Safe Browsing API responded with HTTP ${response.status}.`,
      };
    }

    const data = (await response.json()) as {
      matches?: Array<{
        threatType?: string;
        platformType?: string;
        threatEntryType?: string;
      }>;
    };

    const matches = data.matches ?? [];
    const result: SafeBrowsingResult =
      matches.length > 0
        ? {
            status: 'threat_detected',
            threats: matches.map(
              (m): ThreatMatch => ({
                threatType: m.threatType || 'UNKNOWN_THREAT',
                platformType: m.platformType || 'ANY_PLATFORM',
                threatEntryType: m.threatEntryType || 'URL',
              })
            ),
            message: `Detected ${matches.length} URL threat${matches.length === 1 ? '' : 's'} via Google Safe Browsing.`,
          }
        : {
            status: 'safe',
            threats: [],
            message: 'No threats detected by Google Safe Browsing.',
          };

    if (sbCache.size >= SB_CACHE_MAX_ENTRIES) {
      const oldestKey = sbCache.keys().next().value;
      if (oldestKey) {
        sbCache.delete(oldestKey);
      }
    }
    sbCache.set(normalizedUrl, {
      result,
      expiresAt: now + SB_CACHE_TTL_MS,
    });

    return result;
  } catch (err) {
    const reason =
      err instanceof Error && err.name === 'TimeoutError'
        ? 'Google Safe Browsing API request timed out.'
        : 'Unable to reach Google Safe Browsing API.';
    return {
      status: 'unavailable',
      threats: [],
      message: reason,
    };
  }
}
