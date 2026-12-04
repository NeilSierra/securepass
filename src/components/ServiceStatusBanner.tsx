'use client';

import React from 'react';
import {
  AlertTriangle,
  Loader2,
  RefreshCw,
  WifiOff,
} from 'lucide-react';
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
      <div
        role="status"
        aria-live="polite"
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-[1px]"
      >
        <div className="flex items-center gap-3 rounded-[4px] border border-border bg-background px-5 py-4 shadow-lg">
          <Loader2 className="h-4 w-4 animate-spin text-product-accent" />
          <span className="font-mono text-xs tracking-[0.02em] text-text-primary">
            Checking security services…
          </span>
        </div>
      </div>
    );
  }

  if (serviceStatus.state === 'offline') {
    return (
      <div
        role="alert"
        className="fixed top-3 left-1/2 z-50 w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 rounded-[4px] border border-status-error/50 bg-background px-3.5 py-2.5 text-xs shadow-lg"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 text-status-error">
            <WifiOff className="h-4 w-4 shrink-0" />
            <span className="font-medium text-text-primary">
              No network — live checks unavailable. Local vault active.
            </span>
          </div>
          <button
            type="button"
            onClick={() => void refreshHealth()}
            className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[2px] border border-status-error/40 bg-status-error/10 px-2.5 text-xs font-medium text-status-error transition-colors hover:bg-status-error/20"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Retry</span>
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
