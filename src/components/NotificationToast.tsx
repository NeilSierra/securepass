'use client';

import React from 'react';
import { CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { useVault } from '@/context/VaultContext';

export function NotificationToast() {
  const { toasts, dismissToast } = useVault();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed inset-x-3 bottom-3 z-50 flex flex-col gap-2 sm:inset-x-auto sm:right-4 sm:bottom-4 sm:w-full sm:max-w-sm"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
              ? XCircle
              : Info;
        const accent =
          toast.type === 'success'
            ? 'text-status-success border-status-success/40'
            : toast.type === 'error'
              ? 'text-status-error border-status-error/40'
              : 'text-product-accent border-border';
        const barColor =
          toast.type === 'success'
            ? 'bg-status-success'
            : toast.type === 'error'
              ? 'bg-status-error'
              : 'bg-product-accent';

        return (
          <div
            key={toast.id}
            className={`relative overflow-hidden rounded-[4px] border bg-background shadow-sm ${accent} ${
              toast.exiting ? 'animate-toast-exit' : 'animate-toast-enter'
            }`}
          >
            <div className="flex items-start gap-3 p-3.5">
              <Icon className="mt-0.5 h-4 w-4 shrink-0" />
              <p className="flex-1 text-sm text-text-primary">
                {toast.message}
              </p>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="rounded-[2px] p-0.5 text-text-faint hover:text-text-primary"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="h-0.5 w-full bg-border/50">
              <div
                className={`h-full w-full ${barColor} animate-toast-progress`}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
