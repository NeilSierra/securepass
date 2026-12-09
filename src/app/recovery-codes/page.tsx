'use client';

import React, { Suspense } from 'react';
import { useVault } from '@/context/VaultContext';
import { VaultGate } from '@/components/VaultGate';
import { Vault } from '@/components/Vault';

export default function RecoveryCodesPage() {
  const { vaultMode } = useVault();

  if (vaultMode === 'locked') {
    return <VaultGate />;
  }

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-screen-2xl px-4 py-12 font-mono text-xs text-text-faint uppercase">
          Loading recovery codes…
        </div>
      }
    >
      <Vault section="recovery_codes" />
    </Suspense>
  );
}
