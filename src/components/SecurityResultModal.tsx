'use client';

import React, { useEffect } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  HelpCircle,
  ShieldAlert,
  X,
} from 'lucide-react';
import type { CredentialEntry } from '@/types/security';
import { SecurityBadge } from '@/components/SecurityBadge';

interface SecurityResultModalProps {
  entry: CredentialEntry | null;
  onClose: () => void;
}

export function SecurityResultModal({
  entry,
  onClose,
}: SecurityResultModalProps) {
  useEffect(() => {
    if (!entry) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [entry, onClose]);

  if (!entry) return null;

  const result = entry.securityResult;
  const risk = result?.overallRisk ?? 'unknown';

  const verdictConfig =
    risk === 'high'
      ? {
          title: 'High Risk Detected',
          subtitle:
            'Immediate remediation recommended. Update compromised credentials or avoid flagged URLs.',
          icon: ShieldAlert,
          tone: 'border-status-error/40 bg-status-error/10 text-status-error',
        }
      : risk === 'low'
        ? {
            title: 'Low Risk — Checks Passed',
            subtitle:
              'Password was not found in known breaches and the URL passed Safe Browsing checks.',
            icon: CheckCircle2,
            tone: 'border-status-success/40 bg-status-success/10 text-status-success',
          }
        : {
            title: 'Incomplete Check',
            subtitle:
              'One or more security providers were unavailable. Re-run assessment when services are online.',
            icon: HelpCircle,
            tone: 'border-status-warning/40 bg-status-warning/10 text-status-warning',
          };

  const VerdictIcon = verdictConfig.icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="security-report-title"
    >
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[4px] border border-border bg-background p-4 sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-border pb-4">
          <div>
            <span className="font-mono text-[11px] tracking-[0.04em] text-text-faint uppercase">
              Security Assessment Report
            </span>
            <h2
              id="security-report-title"
              className="mt-1 text-xl font-medium tracking-tight text-text-primary"
            >
              {entry.serviceName}
            </h2>
            <a
              href={entry.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1 font-mono text-xs text-link hover:underline"
            >
              <span>{entry.url}</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close security report"
            className="rounded-[2px] p-1 text-text-faint hover:bg-background-secondary hover:text-text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Verdict Banner */}
        <div
          className={`mt-5 flex items-start gap-3 rounded-[4px] border p-4 ${verdictConfig.tone}`}
        >
          <VerdictIcon className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <h3 className="text-sm font-medium">{verdictConfig.title}</h3>
            <p className="mt-1 text-xs opacity-90">{verdictConfig.subtitle}</p>
          </div>
        </div>

        {/* Provider Breakdown */}
        {result && (
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-[4px] border border-border bg-background-secondary p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] tracking-[0.04em] text-text-faint uppercase">
                  HaveIBeenPwned
                </span>
                <SecurityBadge kind="hibp" status={result.hibp.status} />
              </div>
              <p className="mt-2.5 text-sm text-text-primary">
                {result.hibp.message}
              </p>
              {result.hibp.status === 'pwned' && (
                <p className="mt-2 font-mono text-xs text-status-error">
                  Exposures: {result.hibp.exposureCount.toLocaleString()}
                </p>
              )}
            </div>

            <div className="rounded-[4px] border border-border bg-background-secondary p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] tracking-[0.04em] text-text-faint uppercase">
                  Safe Browsing v4
                </span>
                <SecurityBadge
                  kind="safebrowsing"
                  status={result.safeBrowsing.status}
                />
              </div>
              <p className="mt-2.5 text-sm text-text-primary">
                {result.safeBrowsing.message}
              </p>
              {result.safeBrowsing.threats.length > 0 && (
                <ul className="mt-2 space-y-1">
                  {result.safeBrowsing.threats.map((threat, idx) => (
                    <li
                      key={`${threat.threatType}-${idx}`}
                      className="flex items-center gap-1.5 font-mono text-xs text-status-error"
                    >
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {threat.threatType} ({threat.platformType})
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* Audit Telemetry */}
        {result && (
          <div className="mt-5 rounded-[4px] border border-border bg-background-secondary p-4 font-mono text-xs text-text-primary">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2 text-[11px] text-text-faint">
              <span>AUDIT TELEMETRY (ZERO-KNOWLEDGE)</span>
              <span>{new Date(result.checkedAt).toLocaleString()}</span>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div>
                <span className="text-text-faint">sha1_prefix: </span>
                <span className="font-medium text-link">
                  {result.prefixChecked || 'LOCAL'}
                </span>
              </div>
              <div>
                <span className="text-text-faint">hibp_latency: </span>
                <span className="font-medium text-text-primary">
                  {result.timings.hibp}ms
                </span>
              </div>
              <div>
                <span className="text-text-faint">sb_latency: </span>
                <span className="font-medium text-text-primary">
                  {result.timings.safeBrowsing}ms
                </span>
              </div>
            </div>
          </div>
        )}

        <div className="mt-6 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="btn-wipe h-9 rounded-[2px] bg-background-inverted px-5 text-sm font-medium text-text-primary-inverted"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
