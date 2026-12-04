'use client';

import React, { Suspense } from 'react';
import { useVault } from '@/context/VaultContext';
import { VaultGate } from '@/components/VaultGate';
import { CredentialForm } from '@/components/CredentialForm';

export default function AddCredentialPage() {
  const { vaultMode } = useVault();

  if (vaultMode === 'locked') {
    return <VaultGate />;
  }

  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-screen-md px-4 py-12 font-mono text-xs text-text-faint uppercase">
          Loading credential form…
        </div>
      }
    >
      <CredentialForm />
    </Suspense>
  );
}
