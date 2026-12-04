import type { HIBPStatus, OverallRisk, SafeBrowsingStatus } from '@/types/security';

/**
 * Combines HIBP password exposure status and Google Safe Browsing URL status
 * into a single overall risk classification.
 *
 * Invariant: An `unavailable` provider lookup without a confirmed threat
 * must never resolve to `'low'`.
 */
export function classifyOverallRisk(
  hibpStatus: HIBPStatus,
  safeBrowsingStatus: SafeBrowsingStatus
): OverallRisk {
  if (hibpStatus === 'pwned' || safeBrowsingStatus === 'threat_detected') {
    return 'high';
  }
  if (hibpStatus === 'clean' && safeBrowsingStatus === 'safe') {
    return 'low';
  }
  return 'unknown';
}
