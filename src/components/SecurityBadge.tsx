import React from 'react';
import type {
  HIBPStatus,
  OverallRisk,
  SafeBrowsingStatus,
} from '@/types/security';

interface SecurityBadgeProps {
  kind: 'overall' | 'hibp' | 'safebrowsing';
  status?: OverallRisk | HIBPStatus | SafeBrowsingStatus;
}

export function SecurityBadge({ kind, status }: SecurityBadgeProps) {
  let label = 'Pending';
  let tone =
    'border-border bg-background-secondary text-text-faint';

  if (kind === 'overall') {
    if (status === 'high') {
      label = 'HIGH RISK';
      tone = 'border-status-error/40 bg-status-error/10 text-status-error';
    } else if (status === 'low') {
      label = 'LOW RISK';
      tone = 'border-status-success/40 bg-status-success/10 text-status-success';
    } else if (status === 'unknown') {
      label = 'INCOMPLETE';
      tone = 'border-status-warning/40 bg-status-warning/10 text-status-warning';
    }
  } else if (kind === 'hibp') {
    if (status === 'pwned') {
      label = 'HIBP: BREACHED';
      tone = 'border-status-error/40 bg-status-error/10 text-status-error';
    } else if (status === 'clean') {
      label = 'HIBP: CLEAN';
      tone = 'border-status-success/40 bg-status-success/10 text-status-success';
    } else if (status === 'unavailable') {
      label = 'HIBP: UNAVAILABLE';
      tone = 'border-status-warning/40 bg-status-warning/10 text-status-warning';
    }
  } else if (kind === 'safebrowsing') {
    if (status === 'threat_detected') {
      label = 'URL: THREAT';
      tone = 'border-status-error/40 bg-status-error/10 text-status-error';
    } else if (status === 'safe') {
      label = 'URL: SAFE';
      tone = 'border-status-success/40 bg-status-success/10 text-status-success';
    } else if (status === 'unavailable') {
      label = 'URL: UNAVAILABLE';
      tone = 'border-status-warning/40 bg-status-warning/10 text-status-warning';
    }
  }

  return (
    <span
      className={`inline-flex items-center rounded-[2px] border px-2 py-0.5 font-mono text-[11px] leading-[13px] tracking-[0.04em] uppercase ${tone}`}
    >
      {label}
    </span>
  );
}
