'use client';

import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useVault } from '@/context/VaultContext';

export function Footer() {
  const { theme, setTheme, serviceStatus } = useVault();

  let statusText = 'Checking Security APIs…';
  let dotClass = 'bg-text-faint';
  if (serviceStatus.state === 'online') {
    if (serviceStatus.safeBrowsingConfigured) {
      statusText = 'All Systems Operational';
      dotClass = 'bg-status-success';
    } else {
      statusText = 'HIBP Operational · Safe Browsing Unconfigured';
      dotClass = 'bg-status-warning';
    }
  } else if (serviceStatus.state === 'offline') {
    statusText = 'Security API Offline';
    dotClass = 'bg-status-error';
  }

  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto flex max-w-screen-2xl flex-col gap-4 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-4 text-xs text-text-faint">
          <div className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.04em] uppercase">
            <span className={`h-2 w-2 rounded-full ${dotClass}`} />
            <span>{statusText}</span>
          </div>
          <span className="hidden text-border sm:inline">|</span>
          <span className="inline-flex items-center gap-1.5">
            <Monitor className="h-3.5 w-3.5" />
            Local AES-256-GCM IndexedDB Vault
          </span>
        </div>

        {/* DESIGN.md 2-option Light / Dark radiogroup */}
        <div
          role="radiogroup"
          aria-label="Theme preference"
          className="inline-flex items-center rounded-[4px] border border-border bg-background-secondary p-0.5 self-start sm:self-auto"
        >
          <button
            type="button"
            role="radio"
            aria-checked={theme === 'light'}
            onClick={() => setTheme('light')}
            className={`inline-flex h-7 items-center gap-1.5 rounded-[2px] px-2.5 text-xs font-medium transition-colors ${
              theme === 'light'
                ? 'bg-background text-text-primary border border-border'
                : 'text-text-faint hover:text-text-primary'
            }`}
          >
            <Sun className="h-3.5 w-3.5" />
            <span>Light</span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={theme === 'dark'}
            onClick={() => setTheme('dark')}
            className={`inline-flex h-7 items-center gap-1.5 rounded-[2px] px-2.5 text-xs font-medium transition-colors ${
              theme === 'dark'
                ? 'bg-background text-text-primary border border-border'
                : 'text-text-faint hover:text-text-primary'
            }`}
          >
            <Moon className="h-3.5 w-3.5" />
            <span>Dark</span>
          </button>
        </div>
      </div>
    </footer>
  );
}
