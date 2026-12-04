'use client';

import React from 'react';
import { useVault } from '@/context/VaultContext';
import { VaultGate } from '@/components/VaultGate';
import { Dashboard } from '@/components/Dashboard';

export default function HomePage() {
  const { vaultMode } = useVault();

  if (vaultMode === 'locked') {
    return <VaultGate />;
  }

  return <Dashboard />;
}
