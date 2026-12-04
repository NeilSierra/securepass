'use client';

import React from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#ffffff] p-6 text-[#0d0d0d] font-sans">
        <div className="w-full max-w-md rounded-[4px] border border-[#e3e3e3] p-6">
          <h1 className="text-lg font-medium">Critical Application Error</h1>
          <p className="mt-2 text-sm text-[#4d4d4d]">
            {error.message || 'An unrecoverable error occurred.'}
          </p>
          <button
            type="button"
            onClick={reset}
            className="mt-5 h-9 rounded-[2px] bg-[#0d0d0d] px-4 text-sm font-medium text-white"
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  );
}
