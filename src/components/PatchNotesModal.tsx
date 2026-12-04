'use client';

import React, { useEffect } from 'react';
import { Tag, X } from 'lucide-react';
import { APP_VERSION, PATCH_NOTES } from '@/lib/version';

interface PatchNotesModalProps {
  open: boolean;
  onClose: () => void;
}

export function PatchNotesModal({ open, onClose }: PatchNotesModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="patch-notes-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-[4px] border border-border bg-background"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-border bg-background px-4 py-4 sm:px-6">
          <div>
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tracking-[0.04em] text-link uppercase">
              <Tag className="h-3 w-3" />
              Release History
            </span>
            <h2
              id="patch-notes-title"
              className="mt-1 text-lg font-medium tracking-tight text-text-primary"
            >
              SecurePass Patch Notes
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close patch notes"
            className="rounded-[2px] p-1 text-text-faint hover:bg-background-secondary hover:text-text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
          {PATCH_NOTES.map((release) => {
            const isCurrent = release.version === APP_VERSION;
            return (
              <section key={release.version} className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center rounded-[2px] border px-2 py-0.5 font-mono text-[11px] font-medium ${
                        isCurrent
                          ? 'border-product-accent/40 bg-product-accent/10 text-product-accent'
                          : 'border-border bg-background-secondary text-text-secondary'
                      }`}
                    >
                      v{release.version}
                    </span>
                    <h3 className="text-sm font-medium text-text-primary">
                      {release.title}
                    </h3>
                  </div>
                  <span className="font-mono text-[11px] text-text-faint">
                    {release.date}
                  </span>
                </div>

                <ul className="space-y-1.5 rounded-[4px] border border-border bg-background-secondary/40 p-3.5 text-xs leading-relaxed text-text-secondary">
                  {release.changes.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-product-accent" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
