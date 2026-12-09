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
  Search,
  ShieldCheck,
  User,
  Users,
  Wand2,
} from 'lucide-react';
import { useVault } from '@/context/VaultContext';
import type {
  CredentialEntry,
  LoginAuthMethod,
  VaultItemType,
} from '@/types/security';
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
  runUrlOnlySecurityCheck,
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
import { ServiceLogo } from '@/components/ServiceLogo';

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
  const [authMethod, setAuthMethod] = useState<LoginAuthMethod>(
    editingEntry?.authMethod ?? 'password'
  );
  const [ssoParentId, setSsoParentId] = useState(
    editingEntry?.ssoParentId ?? ''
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

  const parentAccountOptions = credentials.filter(
    (c) =>
      (c.itemType ?? 'login') === 'login' &&
      c.authMethod !== 'sso' &&
      c.id !== editingEntry?.id
  );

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
  const [groupSearch, setGroupSearch] = useState('');
  const groupDropdownRef = useRef<HTMLDivElement>(null);
  const [ssoDropdownOpen, setSsoDropdownOpen] = useState(false);
  const [ssoSearch, setSsoSearch] = useState('');
  const ssoDropdownRef = useRef<HTMLDivElement>(null);

  const groupQuery = groupSearch.trim().toLowerCase();
  const filteredExistingGroups = groupQuery
    ? existingGroups.filter((g) => g.toLowerCase().includes(groupQuery))
    : existingGroups;
  const filteredStarters = groupQuery
    ? remainingStarters.filter((g) => g.toLowerCase().includes(groupQuery))
    : remainingStarters;

  const selectedParent = parentAccountOptions.find(
    (p) => p.id === ssoParentId
  );

  const filteredParentAccounts = parentAccountOptions.filter((parent) => {
    const q = ssoSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      parent.serviceName.toLowerCase().includes(q) ||
      parent.username.toLowerCase().includes(q) ||
      parent.url.toLowerCase().includes(q)
    );
  });

  useEffect(() => {
    if (!ssoDropdownOpen) setSsoSearch('');
  }, [ssoDropdownOpen]);

  useEffect(() => {
    if (!groupDropdownOpen) setGroupSearch('');
  }, [groupDropdownOpen]);

  useEffect(() => {
    if (!groupDropdownOpen && !ssoDropdownOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        groupDropdownRef.current &&
        !groupDropdownRef.current.contains(e.target as Node)
      ) {
        setGroupDropdownOpen(false);
      }
      if (
        ssoDropdownRef.current &&
        !ssoDropdownRef.current.contains(e.target as Node)
      ) {
        setSsoDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setGroupDropdownOpen(false);
        setSsoDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [groupDropdownOpen, ssoDropdownOpen]);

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
    setAuthMethod(editingEntry.authMethod ?? 'password');
    setSsoParentId(editingEntry.ssoParentId ?? '');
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
      id: editingEntry?.id,
      itemType,
      authMethod: itemType === 'login' ? authMethod : undefined,
      ssoParentId: itemType === 'login' && authMethod === 'sso' ? ssoParentId : undefined,
      serviceName,
      url,
      username: itemType === 'login' && authMethod === 'sso' ? '' : username,
      password: itemType === 'login' && authMethod === 'sso' ? '' : password,
      notes,
    });
    if (!validation.valid) {
      setError(validation.error ?? 'Please check your input.');
      return;
    }

    const finalUrl = validation.normalizedUrl ?? '';
    const isSsoLogin = itemType === 'login' && authMethod === 'sso';
    const parentEntry = isSsoLogin
      ? credentials.find((c) => c.id === ssoParentId)
      : undefined;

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
          securityResult = isSsoLogin
            ? await runUrlOnlySecurityCheck(finalUrl, parentEntry)
            : await runZeroKnowledgeSecurityCheck(password, finalUrl);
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
          authMethod: itemType === 'login' ? authMethod : undefined,
          ssoParentId: isSsoLogin ? ssoParentId : undefined,
          serviceName,
          url: finalUrl,
          username: isSsoLogin ? '' : username,
          password: isSsoLogin ? '' : password,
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
        autoComplete="off"
        className="mt-6 rounded-[4px] border border-border bg-background p-4 sm:p-6"
      >
        {/* Entry Type Selector */}
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
          <div>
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

          {itemType === 'login' && (
            <div>
              <span className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase">
                Sign-In Method
              </span>
              <div className="mt-2 inline-flex gap-1.5 rounded-[4px] border border-border bg-background-secondary p-1">
                {(
                  [
                    { id: 'password', label: 'Password', Icon: KeyRound },
                    { id: 'sso', label: 'SSO (Parent)', Icon: Users },
                  ] as const
                ).map(({ id, label, Icon }) => {
                  const active = authMethod === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setAuthMethod(id);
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
          )}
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
                name="sp-service-name"
                type="text"
                required
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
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
                name="sp-service-url"
                type="text"
                required={itemType === 'login'}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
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

          {!(itemType === 'login' && authMethod === 'sso') && (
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
                  name="sp-service-identifier"
                  type="text"
                  required={itemType === 'login'}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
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
          )}

          {itemType === 'login' && authMethod === 'sso' ? (
            <div ref={ssoDropdownRef} className="relative sm:col-span-2">
              <label
                htmlFor="sso-parent-trigger"
                className="block font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase"
              >
                Parent SSO Account
              </label>
              <button
                id="sso-parent-trigger"
                type="button"
                aria-haspopup="listbox"
                aria-expanded={ssoDropdownOpen}
                onClick={() => setSsoDropdownOpen((prev) => !prev)}
                className="mt-1.5 flex h-10 w-full items-center justify-between gap-2 overflow-hidden rounded-[2px] border border-border-input bg-background px-3 text-left text-sm transition-colors hover:border-product-accent focus:border-product-accent focus:outline-none"
              >
                {selectedParent ? (
                  <span className="flex min-w-0 flex-1 items-center gap-2">
                    <ServiceLogo
                      url={selectedParent.url}
                      name={selectedParent.serviceName}
                      size="sm"
                    />
                    <span className="truncate font-medium text-text-primary">
                      {selectedParent.serviceName}
                    </span>
                    {selectedParent.username && (
                      <span className="truncate font-mono text-xs text-text-faint">
                        ({selectedParent.username})
                      </span>
                    )}
                  </span>
                ) : (
                  <span className="flex min-w-0 flex-1 items-center gap-2 text-text-faint">
                    <Users className="h-4 w-4 shrink-0" />
                    <span className="truncate">
                      {parentAccountOptions.length === 0
                        ? 'No parent accounts yet'
                        : 'Select parent account…'}
                    </span>
                  </span>
                )}
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-text-faint transition-transform ${
                    ssoDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {ssoDropdownOpen && (
                <div
                  role="listbox"
                  aria-label="Parent SSO accounts"
                  className="absolute right-0 left-0 z-30 mt-1 rounded-[4px] border border-border bg-background p-1 shadow-lg"
                >
                  {parentAccountOptions.length > 0 && (
                    <div className="relative border-b border-border p-1 pb-1.5">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-text-faint" />
                      <input
                        type="search"
                        autoFocus
                        value={ssoSearch}
                        onChange={(e) => setSsoSearch(e.target.value)}
                        placeholder="Search parent account…"
                        aria-label="Search parent SSO accounts"
                        className="h-8 w-full rounded-[2px] border border-border-input bg-background-secondary pr-2.5 pl-8 text-xs text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
                      />
                    </div>
                  )}

                  <div className="max-h-56 overflow-y-auto pt-1">
                    {parentAccountOptions.length === 0 ? (
                      <div className="px-3 py-2.5 text-xs text-text-faint">
                        Create a password-based login first to link SSO accounts.
                      </div>
                    ) : filteredParentAccounts.length === 0 ? (
                      <div className="px-3 py-2.5 text-xs text-text-faint">
                        No matching parent accounts.
                      </div>
                    ) : (
                      filteredParentAccounts.map((parent) => {
                        const selected = parent.id === ssoParentId;
                        return (
                          <button
                            key={parent.id}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => {
                              setSsoParentId(parent.id);
                              setSsoDropdownOpen(false);
                              setError(null);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-[2px] px-2.5 py-2 text-left transition-colors ${
                              selected
                                ? 'bg-promo-bg text-text-primary'
                                : 'text-text-secondary hover:bg-background-secondary hover:text-text-primary'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2.5">
                              <ServiceLogo
                                url={parent.url}
                                name={parent.serviceName}
                                size="sm"
                              />
                              <span className="min-w-0">
                                <span className="block truncate text-xs font-medium text-text-primary">
                                  {parent.serviceName}
                                </span>
                                {parent.username && (
                                  <span className="block truncate font-mono text-[11px] text-text-faint">
                                    {parent.username}
                                  </span>
                                )}
                              </span>
                            </span>
                            {selected && (
                              <Check className="h-3.5 w-3.5 shrink-0 text-product-accent" />
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {parentAccountOptions.length === 0 && (
                <p className="mt-1 text-[11px] text-status-warning">
                  Create a password-based account first (e.g. Google) to link SSO accounts to it.
                </p>
              )}
            </div>
          ) : itemType === 'recovery_codes' ? (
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
                  name="sp-service-secret"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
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
                  name="sp-service-group"
                  type="text"
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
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
                className="absolute right-0 left-0 z-30 mt-1 rounded-[4px] border border-border bg-background p-1 shadow-lg"
              >
                <div className="relative border-b border-border p-1 pb-1.5">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-text-faint" />
                  <input
                    type="search"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    value={groupSearch}
                    onChange={(e) => setGroupSearch(e.target.value)}
                    placeholder="Search folders…"
                    aria-label="Search folders"
                    className="h-8 w-full rounded-[2px] border border-border-input bg-background-secondary pr-2.5 pl-8 text-xs text-text-primary placeholder:text-text-faint focus:border-product-accent focus:outline-none"
                  />
                </div>

                <div className="max-h-56 overflow-y-auto pt-1">
                  {filteredExistingGroups.length === 0 &&
                  filteredStarters.length === 0 ? (
                    <div className="px-3 py-2.5 text-xs text-text-faint">
                      No matching folders.
                    </div>
                  ) : null}

                  {filteredExistingGroups.length > 0 && (
                    <>
                      <div className="px-2.5 py-1 font-mono text-[10px] tracking-[0.04em] text-text-faint uppercase">
                        Existing Groups
                      </div>
                      {filteredExistingGroups.map((g) => {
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

                  {filteredStarters.length > 0 && (
                    <>
                      <div className="mt-1 border-t border-border px-2.5 pt-2 pb-1 font-mono text-[10px] tracking-[0.04em] text-text-faint uppercase">
                        Suggestions
                      </div>
                      {filteredStarters.map((g) => {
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
                </div>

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
