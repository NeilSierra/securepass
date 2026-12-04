'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  FileText,
  Folder,
  Globe,
  KeyRound,
  Link2,
  Loader2,
  ShieldCheck,
  User,
  Wand2,
} from 'lucide-react';
import { useVault } from '@/context/VaultContext';
import type { CredentialEntry } from '@/types/security';
import {
  MAX_PASSWORD_LENGTH,
  MAX_URL_LENGTH,
  validateCredentialFormInput,
} from '@/lib/validation';
import {
  createOfflineSecurityResult,
  OfflineSecurityCheckError,
  runZeroKnowledgeSecurityCheck,
} from '@/lib/securityClient';
import { PasswordGeneratorModal } from '@/components/PasswordGeneratorModal';
import { SecurityResultModal } from '@/components/SecurityResultModal';

export function CredentialForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('editId');

  const { credentials, addOrUpdateCredential, addToast } = useVault();
  const editingEntry = editId
    ? credentials.find((c) => c.id === editId) ?? null
    : null;

  const [serviceName, setServiceName] = useState(
    editingEntry?.serviceName ?? ''
  );
  const [url, setUrl] = useState(editingEntry?.url ?? '');
  const [username, setUsername] = useState(editingEntry?.username ?? '');
  const [password, setPassword] = useState(editingEntry?.password ?? '');
  const [group, setGroup] = useState(editingEntry?.group ?? '');
  const [notes, setNotes] = useState(editingEntry?.notes ?? '');

  const existingGroups = Array.from(
    new Set(
      credentials
        .map((c) => c.group?.trim())
        .filter((g): g is string => Boolean(g))
    )
  ).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));

  const starterGroups = ['Work', 'Personal', 'Finance', 'Cloud / Dev', 'Social'];
  const remainingStarters = starterGroups.filter(
    (s) => !existingGroups.some((e) => e.toLowerCase() === s.toLowerCase())
  );

  const [groupDropdownOpen, setGroupDropdownOpen] = useState(false);
  const groupDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!groupDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        groupDropdownRef.current &&
        !groupDropdownRef.current.contains(e.target as Node)
      ) {
        setGroupDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setGroupDropdownOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [groupDropdownOpen]);

  const [showPassword, setShowPassword] = useState(false);
  const [generatorOpen, setGeneratorOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [completedEntry, setCompletedEntry] =
    useState<CredentialEntry | null>(null);

  useEffect(() => {
    if (!editingEntry) return;
    setServiceName(editingEntry.serviceName);
    setUrl(editingEntry.url);
    setUsername(editingEntry.username);
    setPassword(editingEntry.password);
    setGroup(editingEntry.group ?? '');
    setNotes(editingEntry.notes ?? '');
  }, [editingEntry]);

  useEffect(() => {
    if (!submitting) {
      setElapsedSeconds(0);
      return;
    }
    const timer = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [submitting]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const validation = validateCredentialFormInput({
      serviceName,
      url,
      username,
      password,
      notes,
    });
    if (!validation.valid || !validation.normalizedUrl) {
      setError(validation.error ?? 'Please check your input.');
      return;
    }

    setSubmitting(true);
    try {
      let securityResult;
      let savedOffline = false;

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        securityResult = createOfflineSecurityResult();
        savedOffline = true;
      } else {
        try {
          securityResult = await runZeroKnowledgeSecurityCheck(
            password,
            validation.normalizedUrl
          );
        } catch (err) {
          if (err instanceof OfflineSecurityCheckError) {
            securityResult = createOfflineSecurityResult();
            savedOffline = true;
          } else {
            throw err;
          }
        }
      }

      const saved = await addOrUpdateCredential(
        {
          id: editingEntry?.id,
          serviceName,
          url: validation.normalizedUrl,
          username,
          password,
          group,
          notes,
        },
        securityResult
      );

      addToast(
        savedOffline ? 'info' : 'success',
        savedOffline
          ? `Saved ${saved.serviceName} offline. Live security check skipped until back online.`
          : editingEntry
            ? `Updated ${saved.serviceName} and refreshed security audit.`
            : `Saved ${saved.serviceName} to encrypted vault.`
      );
      setCompletedEntry(saved);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Failed to run security assessment.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full px-3 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <span className="font-mono text-[11px] tracking-[0.04em] text-link uppercase">
            Zero-Knowledge Security Audit
          </span>
          <h1 className="mt-1 text-2xl font-medium tracking-[-0.02em] text-text-primary">
            {editingEntry ? `Edit ${editingEntry.serviceName}` : 'Add Credential'}
          </h1>
        </div>
        <Link
          href="/vault"
          className="inline-flex h-9 items-center gap-1.5 rounded-[2px] border border-border px-3 text-xs font-medium text-text-secondary hover:bg-background-secondary hover:text-text-primary"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Vault</span>
        </Link>
      </div>

      <form
        onSubmit={handleSubmit}
        className="mt-6 rounded-[4px] border border-border bg-background p-4 sm:p-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="service-name"
              className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
            >
              Service Name
            </label>
            <div className="relative mt-1.5">
              <Globe className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-faint" />
              <input
                id="service-name"
                type="text"
                required
                maxLength={120}
                value={serviceName}
                onChange={(e) => setServiceName(e.target.value)}
                placeholder="e.g. GitHub, Stripe"
                className="h-10 w-full rounded-[2px] border border-border-input bg-background pr-3 pl-9 text-sm text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="service-url"
              className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
            >
              Website URL
            </label>
            <div className="relative mt-1.5">
              <Link2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-faint" />
              <input
                id="service-url"
                type="text"
                required
                maxLength={MAX_URL_LENGTH}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://github.com/login"
                className="h-10 w-full rounded-[2px] border border-border-input bg-background pr-3 pl-9 font-mono text-sm text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="service-username"
              className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
            >
              Username / Email
            </label>
            <div className="relative mt-1.5">
              <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-faint" />
              <input
                id="service-username"
                type="text"
                required
                maxLength={256}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="alex@company.com"
                className="h-10 w-full rounded-[2px] border border-border-input bg-background pr-3 pl-9 font-mono text-sm text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label
                htmlFor="service-password"
                className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
              >
                Password
              </label>
              <button
                type="button"
                onClick={() => setGeneratorOpen(true)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-link hover:underline"
              >
                <Wand2 className="h-3 w-3" />
                <span>Generate</span>
              </button>
            </div>
            <div className="relative mt-1.5">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-faint" />
              <input
                id="service-password"
                type={showPassword ? 'text' : 'password'}
                required
                maxLength={MAX_PASSWORD_LENGTH}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter or generate"
                className="h-10 w-full rounded-[2px] border border-border-input bg-background pr-10 pl-9 font-mono text-sm text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-text-faint hover:text-text-primary"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <div ref={groupDropdownRef} className="relative sm:col-span-2">
            <label
              htmlFor="service-group"
              className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
            >
              Group (Optional)
            </label>
            <div className="relative mt-1.5">
              <Folder className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-faint" />
              <input
                id="service-group"
                type="text"
                maxLength={60}
                value={group}
                onFocus={() => setGroupDropdownOpen(true)}
                onChange={(e) => {
                  setGroup(e.target.value);
                  setGroupDropdownOpen(true);
                }}
                placeholder="Select existing group or type a new one…"
                className="h-10 w-full rounded-[2px] border border-border-input bg-background pr-10 pl-9 text-sm text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
              />
              <button
                type="button"
                aria-label="Toggle group dropdown"
                aria-expanded={groupDropdownOpen}
                onClick={() => setGroupDropdownOpen((prev) => !prev)}
                className="absolute inset-y-0 right-0 flex w-9 items-center justify-center text-text-faint hover:text-text-primary"
              >
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${
                    groupDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            {groupDropdownOpen && (
              <div
                role="listbox"
                aria-label="Credential groups"
                className="absolute right-0 left-0 z-30 mt-1 max-h-56 overflow-y-auto rounded-[4px] border border-border bg-background p-1 shadow-lg"
              >
                {existingGroups.length > 0 && (
                  <>
                    <div className="px-2.5 py-1 font-mono text-[10px] tracking-[0.04em] text-text-faint uppercase">
                      Existing Groups
                    </div>
                    {existingGroups.map((g) => {
                      const selected =
                        group.trim().toLowerCase() === g.toLowerCase();
                      return (
                        <button
                          key={g}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          onClick={() => {
                            setGroup(g);
                            setGroupDropdownOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-[2px] px-2.5 py-1.5 text-left text-xs transition-colors ${
                            selected
                              ? 'bg-background-secondary font-medium text-text-primary'
                              : 'text-text-secondary hover:bg-background-secondary hover:text-text-primary'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2">
                            <Folder className="h-3.5 w-3.5 text-product-accent" />
                            <span>{g}</span>
                          </span>
                          {selected && (
                            <Check className="h-3.5 w-3.5 text-product-accent" />
                          )}
                        </button>
                      );
                    })}
                  </>
                )}

                {remainingStarters.length > 0 && (
                  <>
                    <div className="mt-1 border-t border-border px-2.5 pt-2 pb-1 font-mono text-[10px] tracking-[0.04em] text-text-faint uppercase">
                      Suggestions
                    </div>
                    {remainingStarters.map((g) => {
                      const selected =
                        group.trim().toLowerCase() === g.toLowerCase();
                      return (
                        <button
                          key={g}
                          type="button"
                          role="option"
                          aria-selected={selected}
                          onClick={() => {
                            setGroup(g);
                            setGroupDropdownOpen(false);
                          }}
                          className={`flex w-full items-center justify-between rounded-[2px] px-2.5 py-1.5 text-left text-xs transition-colors ${
                            selected
                              ? 'bg-background-secondary font-medium text-text-primary'
                              : 'text-text-secondary hover:bg-background-secondary hover:text-text-primary'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2">
                            <Folder className="h-3.5 w-3.5 text-text-faint" />
                            <span>{g}</span>
                          </span>
                          {selected && (
                            <Check className="h-3.5 w-3.5 text-product-accent" />
                          )}
                        </button>
                      );
                    })}
                  </>
                )}

                {group.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setGroup('');
                      setGroupDropdownOpen(false);
                    }}
                    className="mt-1 w-full rounded-[2px] border-t border-border px-2.5 py-1.5 text-left font-mono text-[11px] text-text-faint hover:bg-background-secondary hover:text-text-primary"
                  >
                    Clear group
                  </button>
                )}
              </div>
            )}
          </div>

          <div className="sm:col-span-2">
            <label
              htmlFor="service-notes"
              className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
            >
              Notes (Optional)
            </label>
            <div className="relative mt-1.5">
              <FileText className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-text-faint" />
              <textarea
                id="service-notes"
                rows={2}
                maxLength={1000}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Recovery codes hint, 2FA device, etc."
                className="w-full rounded-[2px] border border-border-input bg-background py-2.5 pr-3 pl-9 text-sm text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
              />
            </div>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-4 rounded-[2px] border border-status-error/40 bg-status-error/10 px-3.5 py-2.5 text-sm text-status-error"
          >
            {error}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
          <p className="font-mono text-[11px] text-text-faint">
            Only the 5-char SHA-1 prefix is sent for HIBP verification.
          </p>
          <div className="flex items-center gap-2.5">
            <Link
              href="/vault"
              className="inline-flex h-9 items-center rounded-[2px] border border-border px-4 text-xs font-medium text-text-secondary hover:bg-background-secondary hover:text-text-primary"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting}
              className="btn-wipe inline-flex h-9 items-center gap-2 rounded-[2px] bg-background-inverted px-4 text-xs font-medium text-text-primary-inverted disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>
                    {elapsedSeconds >= 2
                      ? `Assessing… ${elapsedSeconds}s`
                      : 'Assessing…'}
                  </span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>
                    {editingEntry
                      ? 'Update & Re-Assess'
                      : 'Assess & Save'}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </form>

      <PasswordGeneratorModal
        open={generatorOpen}
        onClose={() => setGeneratorOpen(false)}
        onUsePassword={(pw) => setPassword(pw)}
      />

      <SecurityResultModal
        entry={completedEntry}
        onClose={() => {
          setCompletedEntry(null);
          router.push('/vault');
        }}
      />
    </div>
  );
}
