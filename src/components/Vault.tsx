'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Folder,
  Layers,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { useVault } from '@/context/VaultContext';
import type { CredentialEntry, VaultFilter } from '@/types/security';
import { SecurityResultModal } from '@/components/SecurityResultModal';
import { CredentialDetailModal } from '@/components/CredentialDetailModal';
import { ConfirmModal } from '@/components/ConfirmModal';
import { ServiceLogo } from '@/components/ServiceLogo';
import { useVoiceInput } from '@/hooks/useVoiceInput';

type VaultSort = 'updated' | 'created' | 'alpha_asc' | 'alpha_desc';
type VaultGroupBy = 'group' | 'risk';

const SORT_OPTIONS: Array<{ id: VaultSort; label: string; shortLabel: string }> = [
  { id: 'updated', label: 'Recently Updated', shortLabel: 'Updated' },
  { id: 'created', label: 'Recently Created', shortLabel: 'Created' },
  { id: 'alpha_asc', label: 'Alphabetical (A–Z)', shortLabel: 'A–Z' },
  { id: 'alpha_desc', label: 'Alphabetical (Z–A)', shortLabel: 'Z–A' },
];

const GROUP_OPTIONS: Array<{ id: VaultGroupBy; label: string; shortLabel: string }> = [
  { id: 'group', label: 'By Group', shortLabel: 'Group' },
  { id: 'risk', label: 'By Risk Level', shortLabel: 'Risk' },
];

const PAGE_SIZE = 10;

const FILTER_OPTIONS: Array<{ id: VaultFilter; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'breached', label: 'Breached' },
  { id: 'safe', label: 'Safe' },
  { id: 'unsafe_url', label: 'Threat URLs' },
  { id: 'incomplete', label: 'Incomplete' },
];

export function Vault() {
  const searchParams = useSearchParams();
  const initialFilterParam = searchParams.get('filter') as VaultFilter | null;
  const validFilter: VaultFilter = FILTER_OPTIONS.some(
    (f) => f.id === initialFilterParam
  )
    ? (initialFilterParam as VaultFilter)
    : 'all';

  const {
    credentials,
    auditProgress,
    runFullAudit,
    recheckCredential,
    deleteCredential,
    exportVault,
    importVault,
    addToast,
  } = useVault();

  const [filter, setFilter] = useState<VaultFilter>(validFilter);
  const [sortBy, setSortBy] = useState<VaultSort>('updated');
  const [sortOpen, setSortOpen] = useState(false);
  const sortRef = useRef<HTMLDivElement>(null);

  const [groupBy, setGroupBy] = useState<VaultGroupBy>('group');
  const [groupOpen, setGroupOpen] = useState(false);
  const groupRef = useRef<HTMLDivElement>(null);
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(
    new Set()
  );

  const [search, setSearch] = useState('');
  const voice = useVoiceInput({
    onTranscript: (text) => setSearch(text),
    onNotify: addToast,
  });
  const [currentPage, setCurrentPage] = useState(1);
  const [detailEntryId, setDetailEntryId] = useState<string | null>(null);
  const [recheckingId, setRecheckingId] = useState<string | null>(null);
  const [reportEntry, setReportEntry] = useState<CredentialEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CredentialEntry | null>(
    null
  );

  const detailEntry = detailEntryId
    ? credentials.find((c) => c.id === detailEntryId) ?? null
    : null;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [pendingImportJson, setPendingImportJson] = useState<string | null>(
    null
  );
  const [importPassword, setImportPassword] = useState('');
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    setFilter(validFilter);
  }, [validFilter]);

  useEffect(() => {
    if (!sortOpen && !groupOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (sortRef.current && !sortRef.current.contains(e.target as Node)) {
        setSortOpen(false);
      }
      if (groupRef.current && !groupRef.current.contains(e.target as Node)) {
        setGroupOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSortOpen(false);
        setGroupOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [sortOpen, groupOpen]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const matched = credentials.filter((entry) => {
      if (q) {
        const matchesQuery =
          entry.serviceName.toLowerCase().includes(q) ||
          entry.username.toLowerCase().includes(q) ||
          entry.url.toLowerCase().includes(q) ||
          (entry.group?.toLowerCase().includes(q) ?? false);
        if (!matchesQuery) return false;
      }

      const res = entry.securityResult;
      if (filter === 'breached') return res?.hibp.status === 'pwned';
      if (filter === 'safe') return res?.hibp.status === 'clean';
      if (filter === 'unsafe_url')
        return res?.safeBrowsing.status === 'threat_detected';
      if (filter === 'incomplete') {
        return (
          !res ||
          res.overallRisk === 'unknown' ||
          res.hibp.status === 'unavailable' ||
          res.safeBrowsing.status === 'unavailable'
        );
      }
      return true;
    });

    return [...matched].sort((a, b) => {
      if (sortBy === 'alpha_asc') {
        return a.serviceName.localeCompare(b.serviceName, undefined, {
          sensitivity: 'base',
        });
      }
      if (sortBy === 'alpha_desc') {
        return b.serviceName.localeCompare(a.serviceName, undefined, {
          sensitivity: 'base',
        });
      }
      if (sortBy === 'created') {
        return b.createdAt.localeCompare(a.createdAt);
      }
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }, [credentials, search, filter, sortBy]);

  useEffect(() => {
    setCurrentPage(1);
  }, [filter, search, sortBy, groupBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  const groupedSections = useMemo(() => {
    const map = new Map<string, CredentialEntry[]>();
    for (const entry of paginatedItems) {
      let key: string;
      if (groupBy === 'group') {
        key = entry.group?.trim() || 'Ungrouped';
      } else {
        const risk = entry.securityResult?.overallRisk ?? 'unknown';
        key =
          risk === 'high'
            ? 'High Risk'
            : risk === 'low'
              ? 'Low Risk'
              : 'Incomplete';
      }
      const list = map.get(key) ?? [];
      list.push(entry);
      map.set(key, list);
    }

    const keys = Array.from(map.keys());
    if (groupBy === 'group') {
      keys.sort((a, b) => {
        if (a === 'Ungrouped') return 1;
        if (b === 'Ungrouped') return -1;
        return a.localeCompare(b, undefined, { sensitivity: 'base' });
      });
    } else {
      const order = ['High Risk', 'Incomplete', 'Low Risk'];
      keys.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    }

    return keys.map((k) => ({ key: k, label: k, items: map.get(k)! }));
  }, [paginatedItems, groupBy]);

  const toggleGroupCollapsed = (groupKey: string) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupKey)) next.delete(groupKey);
      else next.add(groupKey);
      return next;
    });
  };

  const handleRecheck = async (entry: CredentialEntry) => {
    setRecheckingId(entry.id);
    try {
      const result = await recheckCredential(entry.id);
      if (result) {
        addToast('success', `Re-evaluated ${entry.serviceName}.`);
      }
    } catch (err) {
      addToast(
        'error',
        err instanceof Error ? err.message : 'Security recheck failed.'
      );
    } finally {
      setRecheckingId(null);
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setPendingImportJson(text);
    setImportPassword('');
    setImportError(null);
    e.target.value = '';
  };

  const handleConfirmImport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pendingImportJson) return;
    setImporting(true);
    setImportError(null);
    try {
      await importVault(pendingImportJson, importPassword);
      setPendingImportJson(null);
      setImportPassword('');
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Failed to decrypt backup.'
      );
    } finally {
      setImporting(false);
    }
  };

  const renderCredentialCard = (entry: CredentialEntry) => (
    <button
      key={entry.id}
      type="button"
      onClick={() => setDetailEntryId(entry.id)}
      className="group flex w-full items-center justify-between gap-3 rounded-[4px] border border-border bg-background px-3.5 py-2.5 text-left transition-colors hover:border-border-input hover:bg-background-secondary/50"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <ServiceLogo url={entry.url} name={entry.serviceName} size="md" />
        <div className="min-w-0 flex-1">
          <h2 className="truncate text-sm font-medium text-text-primary">
            {entry.serviceName}
          </h2>
          <p className="truncate font-mono text-xs text-text-secondary">
            {entry.username}
          </p>
        </div>
      </div>

      {voice.status !== 'idle' && voice.statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`mt-2.5 flex items-center justify-between gap-2 rounded-[4px] border px-3 py-2 text-xs ${
            voice.status === 'listening'
              ? 'border-product-accent/40 bg-product-accent/10 text-product-accent'
              : voice.status === 'success'
                ? 'border-status-success/40 bg-status-success/10 text-status-success'
                : 'border-status-error/40 bg-status-error/10 text-status-error'
          }`}
        >
          <span className="font-medium">{voice.statusMessage}</span>
          <button
            type="button"
            onClick={voice.clearStatus}
            aria-label="Dismiss voice status"
            className="rounded-[2px] p-0.5 opacity-75 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <ChevronRight className="h-4 w-4 shrink-0 text-text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-product-accent" />
    </button>
  );

  return (
    <div className="w-full px-3 pt-6 pb-16 sm:px-6 sm:pt-8 sm:pb-20">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-border pb-5">
        <div>
          <span className="font-mono text-[11px] tracking-[0.04em] text-link uppercase">
            Encrypted Store
          </span>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h1 className="whitespace-nowrap text-2xl font-medium tracking-[-0.02em] text-text-primary sm:text-3xl">
              Password Vault
            </h1>
            <span
              aria-label="Vault credential count"
              className="inline-flex h-6 shrink-0 items-center whitespace-nowrap rounded-[2px] border border-border bg-background-secondary px-2 font-mono text-xs font-medium text-text-secondary"
            >
              {filtered.length === credentials.length
                ? `${credentials.length} ${credentials.length === 1 ? 'entry' : 'entries'}`
                : `${filtered.length} of ${credentials.length}`}
            </span>
          </div>
        </div>

        <div className="flex w-full flex-wrap items-center gap-2">
          {credentials.length > 0 && (
            <>
              <button
                type="button"
                disabled={auditProgress.active}
                onClick={() => void runFullAudit()}
                title="Run full vault audit"
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] border border-border bg-background px-3 text-xs font-medium text-text-primary hover:bg-background-secondary disabled:opacity-60 sm:flex-initial"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${auditProgress.active ? 'animate-spin' : ''}`}
                />
                <span>
                  {auditProgress.active
                    ? `${auditProgress.completed}/${auditProgress.total}`
                    : 'Audit All'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void exportVault()}
                title="Export encrypted backup"
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] border border-border bg-background px-3 text-xs font-medium text-text-secondary hover:bg-background-secondary hover:text-text-primary sm:flex-initial"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export</span>
              </button>
            </>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.spvault.json,application/json"
            onChange={handleFileSelected}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            title="Import encrypted backup"
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] border border-border bg-background px-3 text-xs font-medium text-text-secondary hover:bg-background-secondary hover:text-text-primary sm:flex-initial"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Import</span>
          </button>

          <Link
            href="/add"
            className="btn-wipe inline-flex h-9 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-[2px] bg-background-inverted px-4 text-xs font-medium text-text-primary-inverted sm:ml-auto sm:w-auto"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Credential</span>
          </Link>
        </div>
      </div>

      {voice.status !== 'idle' && voice.statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`mt-2.5 flex items-center justify-between gap-2 rounded-[4px] border px-3 py-2 text-xs ${
            voice.status === 'listening'
              ? 'border-product-accent/40 bg-product-accent/10 text-product-accent'
              : voice.status === 'success'
                ? 'border-status-success/40 bg-status-success/10 text-status-success'
                : 'border-status-error/40 bg-status-error/10 text-status-error'
          }`}
        >
          <span className="font-medium">{voice.statusMessage}</span>
          <button
            type="button"
            onClick={voice.clearStatus}
            aria-label="Dismiss voice status"
            className="rounded-[2px] p-0.5 opacity-75 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Unified Search, Group & Sort Strip */}
      <div className="mt-6 rounded-[4px] border border-border bg-background">
        <div className="flex flex-col border-b border-border sm:flex-row sm:items-center">
          <div className="relative flex-1 border-b border-border sm:border-b-0">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-text-faint" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by service, username, URL, or group…"
              className="h-10 w-full rounded-t-[4px] bg-background pr-11 pl-10 text-sm text-text-primary placeholder:text-text-faint focus:outline-none sm:rounded-tr-none sm:rounded-tl-[4px]"
            />
            <button
              type="button"
              onClick={() => void voice.startListening()}
              aria-label={
                voice.isListening ? 'Stop voice search' : 'Start voice search'
              }
              title={
                voice.isListening ? 'Stop voice search' : 'Search by voice'
              }
              className={`absolute top-1/2 right-1.5 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-[2px] border transition-colors ${
                voice.isListening
                  ? 'animate-pulse border-product-accent bg-product-accent/15 text-product-accent'
                  : voice.status === 'permission-denied' ||
                      voice.status === 'unsupported-browser'
                    ? 'border-status-error/40 bg-status-error/10 text-status-error'
                    : 'border-border bg-background-secondary text-text-secondary hover:text-text-primary'
              }`}
            >
              {voice.status === 'permission-denied' ||
              voice.status === 'unsupported-browser' ? (
                <MicOff className="h-3.5 w-3.5" />
              ) : (
                <Mic className="h-3.5 w-3.5" />
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 divide-x divide-border sm:flex sm:divide-x-0">
            {/* Group By Dropdown */}
            <div ref={groupRef} className="relative sm:border-l sm:border-border">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={groupOpen}
                aria-label="Group credentials"
                onClick={() => {
                  setGroupOpen((prev) => !prev);
                  setSortOpen(false);
                }}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 bg-background px-3 font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase transition-colors hover:bg-background-secondary hover:text-text-primary sm:w-auto"
              >
                <Layers className="h-3.5 w-3.5 text-text-faint" />
                <span>
                  {GROUP_OPTIONS.find((g) => g.id === groupBy)?.shortLabel}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-text-faint transition-transform ${
                    groupOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {groupOpen && (
                <div
                  role="listbox"
                  aria-label="Grouping options"
                  className="absolute top-11 left-0 z-30 w-44 rounded-[4px] border border-border bg-background p-1 shadow-lg sm:left-auto sm:right-0"
                >
                  {GROUP_OPTIONS.map((opt) => {
                    const selected = groupBy === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          setGroupBy(opt.id);
                          setGroupOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-[2px] px-2.5 py-1.5 text-left text-xs transition-colors ${
                          selected
                            ? 'bg-background-secondary font-medium text-text-primary'
                            : 'text-text-secondary hover:bg-background-secondary hover:text-text-primary'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {selected && (
                          <Check className="h-3.5 w-3.5 text-product-accent" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Sort Dropdown */}
            <div ref={sortRef} className="relative sm:border-l sm:border-border">
              <button
                type="button"
                aria-haspopup="listbox"
                aria-expanded={sortOpen}
                aria-label="Sort credentials"
                onClick={() => {
                  setSortOpen((prev) => !prev);
                  setGroupOpen(false);
                }}
                className="inline-flex h-10 w-full items-center justify-center gap-1.5 bg-background px-3 font-mono text-[11px] tracking-[0.04em] text-text-secondary uppercase transition-colors hover:bg-background-secondary hover:text-text-primary sm:w-auto sm:rounded-tr-[4px]"
              >
                <ArrowUpDown className="h-3.5 w-3.5 text-text-faint" />
                <span>
                  {SORT_OPTIONS.find((s) => s.id === sortBy)?.shortLabel}
                </span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-text-faint transition-transform ${
                    sortOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {sortOpen && (
                <div
                  role="listbox"
                  aria-label="Sort options"
                  className="absolute top-11 right-0 z-30 w-48 rounded-[4px] border border-border bg-background p-1 shadow-lg"
                >
                  {SORT_OPTIONS.map((opt) => {
                    const selected = sortBy === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => {
                          setSortBy(opt.id);
                          setSortOpen(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-[2px] px-2.5 py-1.5 text-left text-xs transition-colors ${
                          selected
                            ? 'bg-background-secondary font-medium text-text-primary'
                            : 'text-text-secondary hover:bg-background-secondary hover:text-text-primary'
                        }`}
                      >
                        <span>{opt.label}</span>
                        {selected && (
                          <Check className="h-3.5 w-3.5 text-product-accent" />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-nowrap items-center gap-1.5 overflow-x-auto rounded-b-[4px] bg-background-secondary p-2 sm:flex-wrap sm:overflow-visible">
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`h-8 shrink-0 whitespace-nowrap rounded-[2px] border px-2.5 font-mono text-[11px] tracking-[0.04em] uppercase transition-colors ${
                  active
                    ? 'border-text-primary bg-background-inverted text-text-primary-inverted'
                    : 'border-transparent text-text-secondary hover:border-border hover:bg-background hover:text-text-primary'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {voice.status !== 'idle' && voice.statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`mt-2.5 flex items-center justify-between gap-2 rounded-[4px] border px-3 py-2 text-xs ${
            voice.status === 'listening'
              ? 'border-product-accent/40 bg-product-accent/10 text-product-accent'
              : voice.status === 'success'
                ? 'border-status-success/40 bg-status-success/10 text-status-success'
                : 'border-status-error/40 bg-status-error/10 text-status-error'
          }`}
        >
          <span className="font-medium">{voice.statusMessage}</span>
          <button
            type="button"
            onClick={voice.clearStatus}
            aria-label="Dismiss voice status"
            className="rounded-[2px] p-0.5 opacity-75 hover:opacity-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Grouped or Flat Credential Cards */}
      {filtered.length === 0 ? (
        <div className="mt-6 rounded-[4px] border border-border bg-background-secondary p-10 text-center">
          <p className="text-sm text-text-secondary">
            {credentials.length === 0
              ? 'Your encrypted vault has no entries yet.'
              : 'No credentials match the current search or filter.'}
          </p>
          {credentials.length === 0 && (
            <Link
              href="/add"
              className="btn-wipe mt-4 inline-flex h-9 items-center gap-1.5 rounded-[2px] bg-background-inverted px-4 text-xs font-medium text-text-primary-inverted"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Credential</span>
            </Link>
          )}
        </div>
      ) : (
        <div className="mt-6 space-y-6">
          {groupedSections.map((section) => {
            const isSectionCollapsed = collapsedGroups.has(section.key);
            return (
              <div key={section.key}>
                <button
                  type="button"
                  aria-expanded={!isSectionCollapsed}
                  onClick={() => toggleGroupCollapsed(section.key)}
                  className="flex w-full items-center justify-between border-b border-border pb-2 text-left"
                >
                  <span className="inline-flex items-center gap-2 font-mono text-xs font-medium tracking-[0.04em] text-text-primary uppercase">
                    <ChevronDown
                      className={`h-3.5 w-3.5 text-text-faint transition-transform duration-200 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
                        isSectionCollapsed ? '-rotate-90' : 'rotate-0'
                      }`}
                    />
                    <Folder className="h-3.5 w-3.5 text-product-accent" />
                    <span>{section.label}</span>
                  </span>
                  <span className="rounded-[2px] border border-border bg-background-secondary px-2 py-0.5 font-mono text-[11px] text-text-secondary">
                    {section.items.length}
                  </span>
                </button>

                <div
                  aria-hidden={isSectionCollapsed}
                  className={`grid transition-[grid-template-rows,opacity] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
                    isSectionCollapsed
                      ? 'pointer-events-none grid-rows-[0fr] opacity-0'
                      : 'grid-rows-[1fr] opacity-100'
                  }`}
                >
                  <div className="overflow-hidden">
                    <div className="space-y-2.5 pt-3 pb-1">
                      {section.items.map(renderCredentialCard)}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}

          {totalPages > 1 && (
            <nav
              aria-label="Vault pagination"
              className="flex flex-col items-center justify-between gap-2.5 rounded-[4px] border border-border bg-background-secondary px-3 py-2.5 sm:flex-row sm:px-4"
            >
              <span className="font-mono text-xs text-text-secondary">
                Showing {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filtered.length)} of{' '}
                {filtered.length}
              </span>

              <div className="flex flex-wrap items-center justify-center gap-1">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                  className="inline-flex h-8 items-center gap-1 rounded-[2px] border border-border bg-background px-2.5 text-xs font-medium text-text-primary hover:bg-background-secondary disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  <span>Prev</span>
                </button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                  (page) => (
                    <button
                      key={page}
                      type="button"
                      onClick={() => setCurrentPage(page)}
                      aria-current={page === safePage ? 'page' : undefined}
                      className={`inline-flex h-8 min-w-8 items-center justify-center rounded-[2px] border px-2 font-mono text-xs transition-colors ${
                        page === safePage
                          ? 'border-text-primary bg-background-inverted font-medium text-text-primary-inverted'
                          : 'border-border bg-background text-text-secondary hover:bg-background-secondary hover:text-text-primary'
                      }`}
                    >
                      {page}
                    </button>
                  )
                )}

                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  aria-label="Next page"
                  className="inline-flex h-8 items-center gap-1 rounded-[2px] border border-border bg-background px-2.5 text-xs font-medium text-text-primary hover:bg-background-secondary disabled:opacity-40"
                >
                  <span>Next</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </nav>
          )}
        </div>
      )}

      <CredentialDetailModal
        entry={detailEntry}
        isRechecking={
          detailEntry !== null && recheckingId === detailEntry.id
        }
        onClose={() => setDetailEntryId(null)}
        onOpenReport={(entry) => setReportEntry(entry)}
        onRecheck={(entry) => void handleRecheck(entry)}
        onDelete={(entry) => setDeleteTarget(entry)}
        onCopyToast={(ok, label) =>
          addToast(
            ok ? 'info' : 'error',
            ok
              ? `${label} copied to clipboard.`
              : `Unable to copy ${label.toLowerCase()}.`
          )
        }
      />

      <SecurityResultModal
        entry={reportEntry}
        onClose={() => setReportEntry(null)}
      />

      <ConfirmModal
        open={deleteTarget !== null}
        title="Delete Credential?"
        description={
          deleteTarget
            ? `Remove ${deleteTarget.serviceName} (${deleteTarget.username}) from your encrypted vault? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleteTarget) {
            if (detailEntryId === deleteTarget.id) {
              setDetailEntryId(null);
            }
            void deleteCredential(deleteTarget.id);
          }
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />

      {pendingImportJson && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="import-modal-title"
        >
          <form
            onSubmit={handleConfirmImport}
            className="w-full max-w-md rounded-[4px] border border-border bg-background p-6"
          >
            <h2
              id="import-modal-title"
              className="text-lg font-medium text-text-primary"
            >
              Decrypt & Replace Vault
            </h2>
            <p className="mt-2 text-sm text-text-secondary">
              Enter the Master Password for the selected{' '}
              <code className="font-mono">.spvault.json</code> backup.
              Importing replaces the current browser vault.
            </p>
            <input
              type="password"
              value={importPassword}
              onChange={(e) => setImportPassword(e.target.value)}
              placeholder="Backup Master Password"
              className="mt-4 h-10 w-full rounded-[2px] border border-border-input bg-background px-3 font-mono text-sm text-text-primary focus:border-product-accent focus:outline-none"
            />
            {importError && (
              <p className="mt-2 text-xs text-status-error">{importError}</p>
            )}
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setPendingImportJson(null)}
                className="h-9 rounded-[2px] border border-border px-4 text-sm font-medium text-text-secondary"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={importing}
                className="btn-wipe h-9 rounded-[2px] bg-background-inverted px-4 text-sm font-medium text-text-primary-inverted disabled:opacity-60"
              >
                {importing ? 'Decrypting…' : 'Import Backup'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
