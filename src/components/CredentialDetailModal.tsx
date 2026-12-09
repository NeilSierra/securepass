'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  Copy,
  Edit2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  RefreshCw,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type { CredentialEntry } from '@/types/security';
import { copyText } from '@/lib/clipboard';
import { SecurityBadge } from '@/components/SecurityBadge';
import { ServiceLogo } from '@/components/ServiceLogo';
import { FolderIconGlyph, useFolderIconMap } from '@/components/FolderIconPicker';
import { getFolderIconId } from '@/lib/folderIcons';

interface CredentialDetailModalProps {
  entry: CredentialEntry | null;
  allEntries?: CredentialEntry[];
  onSelectEntry?: (entry: CredentialEntry) => void;
  isRechecking: boolean;
  onClose: () => void;
  onOpenReport: (entry: CredentialEntry) => void;
  onRecheck: (entry: CredentialEntry) => void;
  onDelete: (entry: CredentialEntry) => void;
  onCopyToast: (ok: boolean, label: string) => void;
}

export function CredentialDetailModal({
  entry,
  allEntries = [],
  onSelectEntry,
  isRechecking,
  onClose,
  onOpenReport,
  onRecheck,
  onDelete,
  onCopyToast,
}: CredentialDetailModalProps) {
  const [revealed, setRevealed] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const folderIconMap = useFolderIconMap();
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clipboardClearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  useEffect(() => {
    setRevealed(false);
    setCopiedField(null);
  }, [entry?.id]);

  useEffect(() => {
    if (!entry) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [entry, onClose]);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      if (clipboardClearTimerRef.current) {
        clearTimeout(clipboardClearTimerRef.current);
      }
    };
  }, []);

  if (!entry) return null;

  const handleCopy = async (
    field: string,
    value: string,
    label: string,
    isSecret = false
  ) => {
    const ok = await copyText(value);
    if (ok) {
      setCopiedField(field);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedField(null), 1800);

      if (isSecret) {
        if (clipboardClearTimerRef.current) {
          clearTimeout(clipboardClearTimerRef.current);
        }
        clipboardClearTimerRef.current = setTimeout(() => {
          void copyText('');
        }, 30_000);
        onCopyToast(true, `${label} (clipboard clears in 30s)`);
        return;
      }
    }
    onCopyToast(ok, label);
  };

  const itemType = entry.itemType ?? 'login';
  const isSso = itemType === 'login' && entry.authMethod === 'sso';
  const ssoParent =
    isSso && entry.ssoParentId
      ? allEntries.find((e) => e.id === entry.ssoParentId)
      : undefined;
  const connectedChildren = allEntries.filter(
    (e) => e.authMethod === 'sso' && e.ssoParentId === entry.id
  );
  const displayUsername = entry.username || ssoParent?.username || '';
  const recoveryCodeLines =
    itemType === 'recovery_codes'
      ? entry.password
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
      : [];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="credential-detail-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-[4px] border border-border bg-background p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
          <div className="flex min-w-0 items-center gap-3">
            <ServiceLogo url={entry.url} name={entry.serviceName} size="md" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="credential-detail-title"
                  className="text-lg font-medium tracking-tight text-text-primary"
                >
                  {entry.serviceName}
                </h2>
                {itemType !== 'login' ? (
                  <span className="font-mono text-[10px] leading-none font-medium tracking-[0.04em] text-link uppercase">
                    {itemType === 'api_key' ? 'API Key' : 'Recovery Codes'}
                  </span>
                ) : isSso ? (
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] leading-none font-medium tracking-[0.04em] text-link uppercase">
                    <Users className="h-2.5 w-2.5 shrink-0" />
                    <span>
                      {ssoParent ? `SSO · ${ssoParent.serviceName}` : 'SSO'}
                    </span>
                  </span>
                ) : null}
                {entry.group && (
                  <span className="inline-flex items-center gap-1 rounded-[2px] border border-tag-border bg-background-secondary px-1.5 py-0.5 font-mono text-[10px] tracking-[0.04em] text-text-secondary uppercase">
                    <FolderIconGlyph
                      iconId={getFolderIconId(entry.group, folderIconMap)}
                      className="h-2.5 w-2.5 text-product-accent"
                    />
                    {entry.group}
                  </span>
                )}
              </div>
              {entry.url && (
                <a
                  href={entry.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-flex max-w-full items-center gap-1 font-mono text-xs text-link hover:underline"
                >
                  <span className="truncate">{entry.url}</span>
                  <ExternalLink className="h-3 w-3 shrink-0" />
                </a>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close credential details"
            className="rounded-[2px] p-1 text-text-faint hover:bg-background-secondary hover:text-text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Credentials Box */}
        <div className="mt-4 divide-y divide-border rounded-[4px] border border-border bg-background-secondary/40">
          {displayUsername && (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="min-w-0">
                <span className="block font-mono text-[10px] tracking-[0.04em] text-text-faint uppercase">
                  {itemType === 'api_key'
                    ? 'Key Label / Env Var'
                    : itemType === 'recovery_codes'
                      ? 'Account Label'
                      : isSso && !entry.username
                        ? 'Username / Email (Inherited from SSO)'
                        : 'Username / Email'}
                </span>
                <code className="mt-0.5 block truncate font-mono text-xs text-text-primary">
                  {displayUsername}
                </code>
              </div>
              <button
                type="button"
                onClick={() =>
                  void handleCopy('username', displayUsername, 'Identifier')
                }
                aria-label="Copy identifier"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-[2px] border border-border bg-background text-text-secondary hover:bg-background-secondary hover:text-text-primary"
              >
                {copiedField === 'username' ? (
                  <Check className="h-3.5 w-3.5 text-status-success" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          )}

          {isSso ? (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="min-w-0">
                <span className="block font-mono text-[10px] tracking-[0.04em] text-text-faint uppercase">
                  Parent SSO Account
                </span>
                {ssoParent ? (
                  <p className="mt-0.5 truncate text-xs font-medium text-text-primary">
                    Sign in with {ssoParent.serviceName}
                    {ssoParent.username ? ` (${ssoParent.username})` : ''}
                  </p>
                ) : (
                  <p className="mt-0.5 text-xs text-text-faint">
                    Parent account not linked or removed
                  </p>
                )}
              </div>
              {ssoParent && onSelectEntry && (
                <button
                  type="button"
                  onClick={() => onSelectEntry(ssoParent)}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[2px] border border-border bg-background px-2.5 text-xs font-medium text-link hover:border-product-accent hover:bg-background-secondary"
                >
                  <Users className="h-3.5 w-3.5" />
                  <span>Open Parent</span>
                </button>
              )}
            </div>
          ) : itemType === 'recovery_codes' ? (
            <div className="px-3.5 py-3">
              <div className="flex items-center justify-between gap-2">
                <span className="block font-mono text-[10px] tracking-[0.04em] text-text-faint uppercase">
                  Recovery Codes ({recoveryCodeLines.length})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setRevealed((prev) => !prev)}
                    className="inline-flex h-7 items-center gap-1 rounded-[2px] border border-border bg-background px-2 text-[11px] font-medium text-text-secondary hover:bg-background-secondary hover:text-text-primary"
                  >
                    {revealed ? (
                      <>
                        <EyeOff className="h-3 w-3" />
                        <span>Hide</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3 w-3" />
                        <span>Reveal</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      void handleCopy(
                        'password',
                        entry.password,
                        'Recovery codes',
                        true
                      )
                    }
                    className="inline-flex h-7 items-center gap-1 rounded-[2px] border border-border bg-background px-2 text-[11px] font-medium text-text-secondary hover:bg-background-secondary hover:text-text-primary"
                  >
                    <Copy className="h-3 w-3" />
                    <span>Copy All</span>
                  </button>
                </div>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {recoveryCodeLines.map((code, idx) => (
                  <button
                    key={`${code}-${idx}`}
                    type="button"
                    onClick={() =>
                      void handleCopy(`code_${idx}`, code, 'Recovery code', true)
                    }
                    className="flex items-center justify-between gap-2 rounded-[2px] border border-border bg-background px-2.5 py-1.5 text-left font-mono text-xs text-text-primary hover:border-product-accent"
                  >
                    <span className="truncate">
                      {revealed ? code : '••••-••••'}
                    </span>
                    {copiedField === `code_${idx}` ? (
                      <Check className="h-3 w-3 shrink-0 text-status-success" />
                    ) : (
                      <Copy className="h-3 w-3 shrink-0 text-text-faint" />
                    )}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="min-w-0">
                <span className="block font-mono text-[10px] tracking-[0.04em] text-text-faint uppercase">
                  {itemType === 'api_key' ? 'API Key / Token' : 'Password'}
                </span>
                <code className="mt-0.5 block break-all font-mono text-xs text-text-primary">
                  {revealed ? entry.password : '••••••••••••'}
                </code>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRevealed((prev) => !prev)}
                  aria-label={revealed ? 'Hide secret' : 'Reveal secret'}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-border bg-background text-text-secondary hover:bg-background-secondary hover:text-text-primary"
                >
                  {revealed ? (
                    <EyeOff className="h-3.5 w-3.5" />
                  ) : (
                    <Eye className="h-3.5 w-3.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopy(
                      'password',
                      entry.password,
                      itemType === 'api_key' ? 'API Key' : 'Password',
                      true
                    )
                  }
                  aria-label="Copy secret"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-[2px] border border-border bg-background text-text-secondary hover:bg-background-secondary hover:text-text-primary"
                >
                  {copiedField === 'password' ? (
                    <Check className="h-3.5 w-3.5 text-status-success" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Notes */}
        {entry.notes && (
          <div className="mt-4 rounded-[4px] border border-border bg-background-secondary/40 px-3.5 py-2.5">
            <span className="block font-mono text-[10px] tracking-[0.04em] text-text-faint uppercase">
              Notes
            </span>
            <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-text-secondary">
              {entry.notes}
            </p>
          </div>
        )}

        {/* Connected SSO Children */}
        {connectedChildren.length > 0 && (
          <div className="mt-4 rounded-[4px] border border-border bg-background-secondary/40 p-3.5">
            <span className="block font-mono text-[10px] tracking-[0.04em] text-text-faint uppercase">
              Connected SSO Accounts ({connectedChildren.length})
            </span>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {connectedChildren.map((child) => (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => onSelectEntry?.(child)}
                  className="inline-flex items-center gap-1.5 rounded-[2px] border border-border bg-background px-2.5 py-1 text-xs font-medium text-text-primary hover:border-product-accent hover:bg-background-secondary"
                >
                  <Users className="h-3 w-3 text-product-accent" />
                  <span>{child.serviceName}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Security Status & Timestamps */}
        <div className="mt-4 rounded-[4px] border border-border bg-background-secondary/40 p-3.5">
          {itemType === 'login' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[10px] tracking-[0.04em] text-text-faint uppercase">
                  Security Assessment
                </span>
                <button
                  type="button"
                  onClick={() => onOpenReport(entry)}
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-link hover:underline"
                >
                  <FileText className="h-3 w-3" />
                  <span>Full Report</span>
                </button>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <SecurityBadge
                  kind="overall"
                  status={entry.securityResult?.overallRisk}
                />
                <SecurityBadge
                  kind="hibp"
                  status={entry.securityResult?.hibp.status}
                />
                <SecurityBadge
                  kind="safebrowsing"
                  status={entry.securityResult?.safeBrowsing.status}
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2.5 font-mono text-[11px] text-text-faint">
                <span>Created {new Date(entry.createdAt).toLocaleDateString()}</span>
                <span>Updated {new Date(entry.updatedAt).toLocaleDateString()}</span>
              </div>
            </>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-text-faint">
              <span>Created {new Date(entry.createdAt).toLocaleDateString()}</span>
              <span>Updated {new Date(entry.updatedAt).toLocaleDateString()}</span>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4">
          <button
            type="button"
            onClick={() => onDelete(entry)}
            className="inline-flex h-9 items-center gap-1.5 rounded-[2px] border border-status-error/40 px-3 text-xs font-medium text-status-error hover:bg-status-error/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Delete</span>
          </button>

          <div className="flex items-center gap-2">
            {itemType === 'login' && (
              <button
                type="button"
                disabled={isRechecking}
                onClick={() => onRecheck(entry)}
                className="inline-flex h-9 items-center gap-1.5 rounded-[2px] border border-border bg-background px-3 text-xs font-medium text-text-primary hover:bg-background-secondary disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isRechecking ? 'animate-spin' : ''}`}
                />
                <span>Recheck</span>
              </button>
            )}
            <Link
              href={`/add?editId=${encodeURIComponent(entry.id)}`}
              onClick={onClose}
              className="btn-wipe inline-flex h-9 items-center gap-1.5 rounded-[2px] bg-background-inverted px-4 text-xs font-medium text-text-primary-inverted"
            >
              <Edit2 className="h-3.5 w-3.5" />
              <span>Edit</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
