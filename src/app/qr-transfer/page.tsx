'use client';

import React, { Suspense } from 'react';
import { useVault } from '@/context/VaultContext';
import { VaultGate } from '@/components/VaultGate';
import { QrTransfer } from '@/components/QrTransfer';

export default function QrTransferPage() {
  const { vaultMode } = useVault();

  if (vaultMode === 'locked') {
    return <VaultGate />;
  }

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-screen-2xl px-4 py-12 font-mono text-xs text-text-faint uppercase">
          Loading QR transfer…
        </div>
      }
    >
      <QrTransfer />
    </Suspense>
  );
}
