'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Code2,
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
import type { CredentialEntry, VaultItemType } from '@/types/security';
import {
  MAX_API_KEY_LENGTH,
  MAX_PASSWORD_LENGTH,
  MAX_RECOVERY_CODES_LENGTH,
  MAX_URL_LENGTH,
  validateCredentialFormInput,
} from '@/lib/validation';
import {
  createLocalOnlySecurityResult,
  createOfflineSecurityResult,
  OfflineSecurityCheckError,
  runZeroKnowledgeSecurityCheck,
} from '@/lib/securityClient';
import {
  FolderIconGlyph,
  FolderIconPicker,
  useFolderIconMap,
} from '@/components/FolderIconPicker';
import { getFolderIconId } from '@/lib/folderIcons';
import { PasswordGeneratorModal } from '@/components/PasswordGeneratorModal';
import { SecurityResultModal } from '@/components/SecurityResultModal';

export function CredentialForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editId = searchParams.get('editId');
  const typeParam = searchParams.get('type');
  const initialType: VaultItemType =
    typeParam === 'api_key' || typeParam === 'recovery_codes'
      ? typeParam
      : 'login';

  const { credentials, addOrUpdateCredential, addToast } = useVault();
  const editingEntry = editId
    ? credentials.find((c) => c.id === editId) ?? null
    : null;

  const [itemType, setItemType] = useState<VaultItemType>(
    editingEntry?.itemType ?? initialType
  );
  const [serviceName, setServiceName] = useState(
    editingEntry?.serviceName ?? ''
  );
  const [url, setUrl] = useState(editingEntry?.url ?? '');
  const [username, setUsername] = useState(editingEntry?.username ?? '');
  const [password, setPassword] = useState(editingEntry?.password ?? '');
  const [group, setGroup] = useState(editingEntry?.group ?? '');
  const [notes, setNotes] = useState(editingEntry?.notes ?? '');
  const folderIconMap = useFolderIconMap();

  const existingGroups = Array.from(
    new Set(
      credentials
        .map((c) => c.group?.trim())
        .filter((g): g is string => Boolean(g))
    )
  ).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));

  const starterGroups = [
    'Work',
    'Personal',
    'Editing',
    'Gaming',
    'Finance',
    'Cloud / Dev',
    'Social',
  ];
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
    setItemType(editingEntry.itemType ?? 'login');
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
      itemType,
      serviceName,
      url,
      username,
      password,
      notes,
    });
    if (!validation.valid) {
      setError(validation.error ?? 'Please check your input.');
      return;
    }

    const finalUrl = validation.normalizedUrl ?? '';

    setSubmitting(true);
    try {
      let securityResult;
      let savedOffline = false;
      const isLocalOnly = itemType !== 'login';

      if (isLocalOnly) {
        securityResult = createLocalOnlySecurityResult(
          itemType === 'recovery_codes'
            ? 'Local-only recovery codes (not assessed externally).'
            : 'Local-only API key (not assessed externally).',
          'External Safe Browsing audit skipped for local secrets.'
        );
      } else if (typeof navigator !== 'undefined' && !navigator.onLine) {
        securityResult = createOfflineSecurityResult();
        savedOffline = true;
      } else {
        try {
          securityResult = await runZeroKnowledgeSecurityCheck(
            password,
            finalUrl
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
          itemType,
          serviceName,
          url: finalUrl,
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
            ? `Updated ${saved.serviceName} in encrypted vault.`
            : `Saved ${saved.serviceName} to encrypted vault.`
      );
      const sectionHref =
        itemType === 'recovery_codes'
          ? '/recovery-codes'
          : itemType === 'api_key'
            ? '/api-keys'
            : '/vault';

      if (isLocalOnly) {
        router.push(sectionHref);
      } else {
        setCompletedEntry(saved);
      }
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
        {/* Entry Type Selector */}
        <div className="mb-5 border-b border-border pb-4">
          <span className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase">
            Vault Item Type
          </span>
          <div className="mt-2 inline-flex flex-wrap gap-1.5 rounded-[4px] border border-border bg-background-secondary p-1">
            {(
              [
                { id: 'login', label: 'Login Credential', Icon: KeyRound },
                { id: 'api_key', label: 'API Key / Token', Icon: Code2 },
                {
                  id: 'recovery_codes',
                  label: 'Recovery Codes',
                  Icon: ShieldCheck,
                },
              ] as const
            ).map(({ id, label, Icon }) => {
              const active = itemType === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setItemType(id);
                    setError(null);
                  }}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-[2px] px-3 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-background-inverted text-text-primary-inverted'
                      : 'text-text-secondary hover:bg-background hover:text-text-primary'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="service-name"
              className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
            >
              {itemType === 'api_key'
                ? 'Provider / Service Name'
                : 'Service Name'}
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
                placeholder={
                  itemType === 'api_key'
                    ? 'e.g. OpenAI, Stripe, GitHub PAT'
                    : itemType === 'recovery_codes'
                      ? 'e.g. Google Account, GitHub 2FA'
                      : 'e.g. GitHub, Stripe'
                }
                className="h-10 w-full rounded-[2px] border border-border-input bg-background pr-3 pl-9 text-sm text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="service-url"
              className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
            >
              {itemType === 'login'
                ? 'Website URL'
                : 'Website / Endpoint URL (Optional)'}
            </label>
            <div className="relative mt-1.5">
              <Link2 className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-faint" />
              <input
                id="service-url"
                type="text"
                required={itemType === 'login'}
                maxLength={MAX_URL_LENGTH}
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder={
                  itemType === 'api_key'
                    ? 'https://api.example.com (optional)'
                    : 'https://github.com/login'
                }
                className="h-10 w-full rounded-[2px] border border-border-input bg-background pr-3 pl-9 font-mono text-sm text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="service-username"
              className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
            >
              {itemType === 'api_key'
                ? 'Key Label / Env Var (Optional)'
                : itemType === 'recovery_codes'
                  ? 'Account Label (Optional)'
                  : 'Username / Email'}
            </label>
            <div className="relative mt-1.5">
              <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-faint" />
              <input
                id="service-username"
                type="text"
                required={itemType === 'login'}
                maxLength={256}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder={
                  itemType === 'api_key'
                    ? 'e.g. OPENAI_API_KEY'
                    : 'alex@company.com'
                }
                className="h-10 w-full rounded-[2px] border border-border-input bg-background pr-3 pl-9 font-mono text-sm text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
              />
            </div>
          </div>

          {itemType === 'recovery_codes' ? (
            <div className="sm:col-span-2">
              <label
                htmlFor="service-password"
                className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
              >
                Recovery Codes (One per line)
              </label>
              <textarea
                id="service-password"
                rows={5}
                required
                maxLength={MAX_RECOVERY_CODES_LENGTH}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={'abcd-1234-efgh\nijkl-5678-mnop\n...'}
                className="mt-1.5 w-full rounded-[2px] border border-border-input bg-background p-3 font-mono text-sm text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
              />
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="service-password"
                  className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
                >
                  {itemType === 'api_key' ? 'API Key / Secret Token' : 'Password'}
                </label>
                {itemType === 'login' && (
                  <button
                    type="button"
                    onClick={() => setGeneratorOpen(true)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-link hover:underline"
                  >
                    <Wand2 className="h-3 w-3" />
                    <span>Generate</span>
                  </button>
                )}
              </div>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-text-faint" />
                <input
                  id="service-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  maxLength={
                    itemType === 'api_key'
                      ? MAX_API_KEY_LENGTH
                      : MAX_PASSWORD_LENGTH
                  }
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={
                    itemType === 'api_key'
                      ? 'sk_live_... or bearer token'
                      : 'Enter or generate'
                  }
                  className="h-10 w-full rounded-[2px] border border-border-input bg-background pr-10 pl-9 font-mono text-sm text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide secret' : 'Show secret'}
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
          )}

          <div ref={groupDropdownRef} className="relative sm:col-span-2">
            <label
              htmlFor="service-group"
              className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
            >
              Group / Folder &amp; Custom Icon (Optional)
            </label>
            <div className="mt-1.5 flex items-center gap-2">
              <div className="relative flex-1">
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
                  placeholder="Select existing group or type a new one (Work, Personal, Editing, Gaming…)"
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
              <FolderIconPicker groupName={group} align="right" size="md" />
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
                            <FolderIconGlyph
                              iconId={getFolderIconId(g, folderIconMap)}
                              className="h-3.5 w-3.5 text-product-accent"
                            />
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
                            <FolderIconGlyph
                              iconId={getFolderIconId(g, folderIconMap)}
                              className="h-3.5 w-3.5 text-text-faint"
                            />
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
            {itemType === 'login'
              ? 'Only the 5-char SHA-1 prefix is sent for HIBP verification.'
              : 'Stored locally in your encrypted AES-256-GCM vault (no external assessment).'}
          </p>
          <div className="flex items-center gap-2.5">
            <Link
              href={
                itemType === 'recovery_codes'
                  ? '/recovery-codes'
                  : itemType === 'api_key'
                    ? '/api-keys'
                    : '/vault'
              }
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
                    {itemType !== 'login'
                      ? 'Saving…'
                      : elapsedSeconds >= 2
                        ? `Assessing… ${elapsedSeconds}s`
                        : 'Assessing…'}
                  </span>
                </>
              ) : (
                <>
                  <ShieldCheck className="h-3.5 w-3.5" />
                  <span>
                    {itemType !== 'login'
                      ? editingEntry
                        ? 'Update'
                        : 'Save'
                      : editingEntry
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
          router.push(
            itemType === 'recovery_codes'
              ? '/recovery-codes'
              : itemType === 'api_key'
                ? '/api-keys'
                : '/vault'
          );
        }}
      />
    </div>
  );
}
