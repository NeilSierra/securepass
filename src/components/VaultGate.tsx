'use client';

import React, { useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  KeyRound,
  Trash2,
  Upload,
} from 'lucide-react';
import { useVault } from '@/context/VaultContext';
import { ConfirmModal } from '@/components/ConfirmModal';

function evaluatePasswordStrength(pw: string): {
  score: number;
  label: string;
} {
  if (!pw) return { score: 0, label: 'Enter password' };
  let score = 0;
  if (pw.length >= 10) score += 1;
  if (pw.length >= 14) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw) && /[^A-Za-z0-9]/.test(pw)) score += 1;
  const labels = ['Weak', 'Fair', 'Good', 'Strong', 'Excellent'];
  return { score, label: labels[score] };
}

export function VaultGate() {
  const {
    isInitializing,
    hasVault,
    createVault,
    unlockVault,
    resetVault,
    importVault,
  } = useVault();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const [importFileText, setImportFileText] = useState<string | null>(null);
  const [importFileName, setImportFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const strength = evaluatePasswordStrength(password);

  const handleCreateOrUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (importFileText) {
      if (!password) {
        setError('Enter the Master Password for the backup file.');
        return;
      }
      setSubmitting(true);
      try {
        await importVault(importFileText, password);
        setPassword('');
        setImportFileText(null);
        setImportFileName(null);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : 'Unable to decrypt backup file with that password.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!hasVault) {
      if (password.length < 8) {
        setError('Master Password must be at least 8 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Master Passwords do not match.');
        return;
      }
      setSubmitting(true);
      try {
        await createVault(password);
        setPassword('');
        setConfirmPassword('');
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Failed to initialize vault.'
        );
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (!password) {
      setError('Enter your Master Password to unlock.');
      return;
    }
    setSubmitting(true);
    try {
      await unlockVault(password);
      setPassword('');
    } catch {
      setError('Incorrect Master Password or corrupted vault data.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    const text = await file.text();
    setImportFileText(text);
    setImportFileName(file.name);
  };

  if (isInitializing) {
    return (
      <div className="mx-auto flex flex-1 w-full max-w-screen-md items-center justify-center px-4">
        <div className="font-mono text-xs tracking-[0.04em] text-text-faint uppercase">
          Initializing encrypted vault storage…
        </div>
      </div>
    );
  }

  return (
    <section className="flex flex-1 flex-col items-center justify-center px-3 pt-16 pb-8 sm:px-6 sm:pt-10 lg:py-10">
      <div
        aria-hidden="true"
        className="bg-grid pointer-events-none fixed inset-0 z-0"
      />
      <div className="relative z-10 w-full max-w-md rounded-[4px] border border-border bg-background p-4 sm:p-8">
        <div className="text-center">
          <h1 className="text-2xl font-medium tracking-[-0.02em] text-text-primary sm:text-[28px]">
            {importFileText
              ? 'Restore encrypted vault'
              : hasVault
                ? 'Unlock your vault'
                : 'Create Master Password'}
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-text-secondary">
            {importFileText
              ? `Enter the Master Password for ${importFileName}.`
              : hasVault
                ? 'Enter your Master Password to decrypt your local vault.'
                : 'Derives an AES-256-GCM key locally in your browser.'}
          </p>
        </div>

        <form onSubmit={handleCreateOrUnlock} className="mt-6 space-y-4 text-left">
          <div>
            <label
              htmlFor="master-password"
              className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
            >
              Master Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="master-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete={
                  hasVault || importFileText
                    ? 'current-password'
                    : 'new-password'
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter Master Password"
                className="h-10 w-full rounded-[2px] border border-border-input bg-background px-3.5 pr-11 font-mono text-sm text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
              />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                    className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-text-faint hover:text-text-primary"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>

                {!hasVault && !importFileText && password.length > 0 && (
                  <div className="mt-2">
                    <div className="grid grid-cols-4 gap-1">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-1 rounded-[1px] ${
                            strength.score >= step
                              ? strength.score >= 3
                                ? 'bg-status-success'
                                : 'bg-product-accent'
                              : 'bg-border'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="mt-1 font-mono text-[11px] text-text-faint">
                      Strength: {strength.label}
                    </p>
                  </div>
                )}
              </div>

          {!hasVault && !importFileText && (
            <div>
              <label
                htmlFor="confirm-master-password"
                className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
              >
                Confirm Master Password
              </label>
              <input
                id="confirm-master-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter Master Password"
                className="mt-1.5 h-10 w-full rounded-[2px] border border-border-input bg-background px-3.5 font-mono text-sm text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
              />
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-[2px] border border-status-error/40 bg-status-error/10 px-3.5 py-2.5 text-sm text-status-error"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-wipe inline-flex h-9 w-full items-center justify-center gap-2 rounded-[2px] bg-background-inverted px-4 text-sm font-medium text-text-primary-inverted disabled:opacity-60"
          >
            <KeyRound className="h-4 w-4" />
            <span>
              {submitting
                ? 'Deriving Key…'
                : importFileText
                  ? 'Decrypt & Import Vault'
                  : hasVault
                    ? 'Unlock Vault'
                    : 'Create Encrypted Vault'}
            </span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.spvault.json,application/json"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-t border-border pt-4">
            {importFileText ? (
              <button
                type="button"
                onClick={() => {
                  setImportFileText(null);
                  setImportFileName(null);
                  setError(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-text-primary"
              >
                Cancel Import
              </button>
            ) : (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-text-secondary hover:text-text-primary"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Import .spvault.json</span>
              </button>
            )}

            {hasVault && !importFileText && (
              <button
                type="button"
                onClick={() => setConfirmResetOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-status-error hover:underline"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Reset Vault</span>
              </button>
            )}
          </div>
        </form>
      </div>

      <ConfirmModal
        open={confirmResetOpen}
        title="Reset Encrypted Vault?"
        description="This permanently deletes your encrypted vault from browser IndexedDB. Unless you have exported a .spvault.json backup, all stored credentials will be lost."
        confirmLabel="Delete Vault"
        destructive
        onConfirm={() => {
          setConfirmResetOpen(false);
          void resetVault();
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </section>
  );
}
