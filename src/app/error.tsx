'use client';

import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="mx-auto flex max-w-screen-md flex-col items-start justify-center px-4 py-16">
      <div className="w-full rounded-[4px] border border-border bg-background p-6">
        <div className="flex items-center gap-2.5 text-status-error">
          <AlertTriangle className="h-5 w-5" />
          <h2 className="text-lg font-medium text-text-primary">
            Something went wrong
          </h2>
        </div>
        <p className="mt-2 text-sm text-text-secondary">
          {error.message || 'An unexpected error occurred in this route.'}
        </p>
        <button
          type="button"
          onClick={reset}
          className="btn-wipe mt-5 inline-flex h-9 items-center gap-2 rounded-[2px] bg-background-inverted px-4 text-sm font-medium text-text-primary-inverted"
        >
          <RefreshCw className="h-4 w-4" />
          Try again
        </button>
      </div>
    </div>
  );
}
