'use client';

import React from 'react';
import { AlertCircle, AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { useVault } from '@/context/VaultContext';

export function ServiceStatusBanner() {
  const { serviceStatus, refreshHealth } = useVault();

  if (
    serviceStatus.state === 'online' &&
    serviceStatus.safeBrowsingConfigured
  ) {
    return null;
  }

  if (serviceStatus.state === 'checking') {
    return (
      <div className="border-b border-border bg-background-secondary px-4 py-2 text-xs text-text-secondary sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-screen-2xl items-center gap-2">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-product-accent" />
          <span>Checking security services…</span>
        </div>
      </div>
    );
  }

  if (serviceStatus.state === 'offline') {
    return (
      <div
        role="alert"
        className="border-b border-status-error/30 bg-status-error/10 px-4 py-2.5 text-xs text-status-error sm:px-6 lg:px-8"
      >
        <div className="mx-auto flex max-w-screen-2xl flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="font-medium">
              Security service unreachable. Breach and URL threat assessments
              cannot run while offline.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void refreshHealth()}
            className="inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-status-error/40 bg-background px-2.5 text-xs font-medium text-status-error hover:bg-background-secondary"
          >
            <RefreshCw className="h-3 w-3" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="border-b border-status-warning/30 bg-status-warning/10 px-4 py-2 text-xs text-status-warning sm:px-6 lg:px-8"
    >
      <div className="mx-auto flex max-w-screen-2xl items-center gap-2">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>
          <strong>Safe Browsing key not configured.</strong> HaveIBeenPwned
          k-Anonymity runs live, while URL checks report{' '}
          <code className="font-mono">Unavailable</code> until{' '}
          <code className="font-mono">GOOGLE_SAFE_BROWSING_API_KEY</code> is
          set.
        </span>
      </div>
    </div>
  );
}
