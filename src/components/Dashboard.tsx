'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Code2,
  Download,
  ExternalLink,
  FileText,
  Lock,
  Plus,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { useVault } from '@/context/VaultContext';
import type { CredentialEntry } from '@/types/security';
import { SecurityBadge } from '@/components/SecurityBadge';
import { SecurityResultModal } from '@/components/SecurityResultModal';
import { ServiceLogo } from '@/components/ServiceLogo';

export function Dashboard() {
  const {
    credentials,
    auditProgress,
    runFullAudit,
    exportVault,
    addToast,
  } = useVault();
  const [selectedReport, setSelectedReport] = useState<CredentialEntry | null>(
    null
  );

  const metrics = useMemo(() => {
    const loginEntries = credentials.filter(
      (c) => (c.itemType ?? 'login') === 'login'
    );
    const total = loginEntries.length;
    const breached = loginEntries.filter(
      (c) => c.securityResult?.hibp.status === 'pwned'
    ).length;
    const safe = loginEntries.filter(
      (c) => c.securityResult?.hibp.status === 'clean'
    ).length;
    const unsafeUrl = loginEntries.filter(
      (c) => c.securityResult?.safeBrowsing.status === 'threat_detected'
    ).length;
    const incomplete = loginEntries.filter(
      (c) =>
        !c.securityResult ||
        c.securityResult.overallRisk === 'unknown' ||
        c.securityResult.hibp.status === 'unavailable' ||
        c.securityResult.safeBrowsing.status === 'unavailable'
    ).length;
    const highRisk = loginEntries.filter(
      (c) => c.securityResult?.overallRisk === 'high'
    );
    const apiKeys = credentials.filter((c) => c.itemType === 'api_key').length;
    const recoveryCodes = credentials.filter(
      (c) => c.itemType === 'recovery_codes'
    ).length;

    return {
      loginEntries,
      total,
      breached,
      safe,
      unsafeUrl,
      incomplete,
      highRisk,
      apiKeys,
      recoveryCodes,
    };
  }, [credentials]);

  let overviewTitle = 'No credentials stored yet';
  let overviewSubtitle =
    'Add your first credential to run a zero-knowledge HIBP breach check and Safe Browsing URL assessment.';

  if (metrics.total > 0) {
    if (metrics.highRisk.length > 0) {
      overviewTitle = `${metrics.highRisk.length} high-risk credential${metrics.highRisk.length === 1 ? '' : 's'} detected`;
      overviewSubtitle =
        'Rotate compromised passwords or remove flagged URLs below.';
    } else if (metrics.incomplete > 0) {
      overviewTitle = `${metrics.incomplete} incomplete assessment${metrics.incomplete === 1 ? '' : 's'}`;
      overviewSubtitle =
        'One or more provider lookups were unavailable. Re-run an audit.';
    } else {
      overviewTitle = 'All credentials passed checks';
      overviewSubtitle =
        'No exposed passwords or Safe Browsing URL threats detected.';
    }
  }

  const featuredList =
    metrics.highRisk.length > 0
      ? metrics.highRisk
      : metrics.loginEntries.slice(0, 5);

  const handleExport = async () => {
    try {
      await exportVault();
    } catch (err) {
      addToast(
        'error',
        err instanceof Error ? err.message : 'Failed to export vault.'
      );
    }
  };

  const gridMetrics = [
    {
      label: 'Total Logins',
      count: metrics.total,
      filter: 'all',
      tone: 'text-text-primary',
      glow: 'corner-glow',
    },
    {
      label: 'Breached',
      count: metrics.breached,
      filter: 'breached',
      tone: metrics.breached > 0 ? 'text-status-error' : 'text-text-primary',
      glow: 'corner-glow-red',
    },
    {
      label: 'Safe Passwords',
      count: metrics.safe,
      filter: 'safe',
      tone: metrics.safe > 0 ? 'text-status-success' : 'text-text-primary',
      glow: 'corner-glow-green',
    },
    {
      label: 'Threat URLs',
      count: metrics.unsafeUrl,
      filter: 'unsafe_url',
      tone: metrics.unsafeUrl > 0 ? 'text-status-error' : 'text-text-primary',
      glow: 'corner-glow-yellow',
    },
  ];

  return (
    <div className="w-full px-3 py-6 sm:px-6 sm:py-8">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-center">
        <div>
          <span className="font-mono text-[11px] tracking-[0.04em] text-link uppercase">
            Dashboard
          </span>
          <h1 className="mt-1 text-2xl font-medium tracking-[-0.02em] text-text-primary sm:text-3xl">
            Vault Overview
          </h1>
        </div>

        <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto">
          {credentials.length > 0 && (
            <>
              <button
                type="button"
                disabled={auditProgress.active}
                onClick={() => void runFullAudit()}
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[2px] border border-border bg-background px-3 text-xs font-medium text-text-primary hover:bg-background-secondary disabled:opacity-60 sm:flex-initial"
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
                onClick={() => void handleExport()}
                title="Export encrypted .spvault.json backup"
                className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[2px] border border-border bg-background px-3 text-xs font-medium text-text-secondary hover:bg-background-secondary hover:text-text-primary sm:flex-initial"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export</span>
              </button>
            </>
          )}
          <Link
            href="/add"
            className="btn-wipe inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-[2px] bg-background-inverted px-4 text-xs font-medium text-text-primary-inverted sm:w-auto"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Credential</span>
          </Link>
        </div>
      </div>

      {/* Dynamic Vault Status Summary Strip */}
      <div className="mt-5 flex items-start gap-3 rounded-[4px] border border-border bg-background-secondary px-4 py-3">
        <span
          className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
            metrics.highRisk.length > 0
              ? 'bg-status-error'
              : metrics.incomplete > 0
                ? 'bg-status-warning'
                : metrics.total > 0
                  ? 'bg-status-success'
                  : 'bg-text-faint'
          }`}
        />
        <div className="min-w-0">
          <p className="text-sm font-medium text-text-primary">
            {overviewTitle}
          </p>
          <p className="mt-0.5 text-xs text-text-secondary">
            {overviewSubtitle}
          </p>
        </div>
      </div>

      {auditProgress.active && (
        <div className="mt-4 rounded-[4px] border border-border bg-background-secondary p-3">
          <div className="flex items-center justify-between font-mono text-xs text-text-secondary">
            <span>Running sequential zero-knowledge vault audit…</span>
            <span>
              {auditProgress.completed} / {auditProgress.total}
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full bg-border">
            <div
              className="h-full bg-product-accent transition-all"
              style={{
                width: `${Math.round((auditProgress.completed / Math.max(1, auditProgress.total)) * 100)}%`,
              }}
            />
          </div>
        </div>
      )}

      {/* Metric Grid + Incomplete Row */}
      <div className="mt-6 flex flex-col divide-y divide-border overflow-hidden rounded-[4px] border border-border bg-background">
        <div className="grid grid-cols-2 divide-x divide-y divide-border sm:grid-cols-4 sm:divide-y-0">
          {gridMetrics.map((card) => (
            <Link
              key={card.filter}
              href={`/vault?filter=${card.filter}`}
              className={`${card.glow} group flex flex-col justify-between p-3 transition-colors hover:bg-background-secondary sm:p-4`}
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] tracking-[0.04em] text-text-faint uppercase">
                  {card.label}
                </span>
                <ArrowRight className="h-3.5 w-3.5 text-text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-product-accent" />
              </div>
              <div
                className={`mt-3 font-mono text-2xl font-medium tracking-tight ${card.tone}`}
              >
                {card.count}
              </div>
            </Link>
          ))}
        </div>

        <Link
          href="/vault?filter=incomplete"
          className="group flex items-center justify-between px-4 py-3 transition-colors hover:bg-background-secondary"
        >
          <span className="font-mono text-[11px] tracking-[0.04em] text-text-faint uppercase">
            Incomplete Assessments
          </span>
          <span className="inline-flex items-center gap-2 font-mono text-sm font-medium text-text-primary">
            <span
              className={
                metrics.incomplete > 0
                  ? 'text-status-warning'
                  : 'text-text-primary'
              }
            >
              {metrics.incomplete}
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-product-accent" />
          </span>
        </Link>

        <div className="grid grid-cols-1 divide-y divide-border sm:grid-cols-2 sm:divide-x sm:divide-y-0">
          <Link
            href="/api-keys"
            className="group flex items-center justify-between px-4 py-3 transition-colors hover:bg-background-secondary"
          >
            <span className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.04em] text-text-faint uppercase">
              <Code2 className="h-3.5 w-3.5 text-product-accent" />
              <span>API Keys</span>
            </span>
            <span className="inline-flex items-center gap-2 font-mono text-sm font-medium text-text-primary">
              <span>{metrics.apiKeys}</span>
              <ArrowRight className="h-3.5 w-3.5 text-text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-product-accent" />
            </span>
          </Link>

          <Link
            href="/recovery-codes"
            className="group flex items-center justify-between px-4 py-3 transition-colors hover:bg-background-secondary"
          >
            <span className="inline-flex items-center gap-2 font-mono text-[11px] tracking-[0.04em] text-text-faint uppercase">
              <ShieldCheck className="h-3.5 w-3.5 text-product-accent" />
              <span>Recovery Codes</span>
            </span>
            <span className="inline-flex items-center gap-2 font-mono text-sm font-medium text-text-primary">
              <span>{metrics.recoveryCodes}</span>
              <ArrowRight className="h-3.5 w-3.5 text-text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-product-accent" />
            </span>
          </Link>
        </div>
      </div>

      {/* Flagged or Recent Credentials */}
      <div className="mt-8">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            {metrics.highRisk.length > 0 ? (
              <ShieldAlert className="h-4 w-4 text-status-error" />
            ) : (
              <Lock className="h-4 w-4 text-product-accent" />
            )}
            <h2 className="text-base font-medium tracking-tight text-text-primary">
              {metrics.highRisk.length > 0
                ? 'Flagged High-Risk Credentials'
                : 'Recent Vault Entries'}
            </h2>
          </div>
          {credentials.length > 0 && (
            <Link
              href="/vault"
              className="inline-flex items-center gap-1 text-xs font-medium text-link hover:underline"
            >
              <span>View all ({credentials.length})</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          )}
        </div>

        {featuredList.length === 0 ? (
          <div className="mt-4 rounded-[4px] border border-border bg-background-secondary p-8 text-center">
            <p className="text-sm text-text-secondary">
              Your encrypted vault is empty.
            </p>
            <Link
              href="/add"
              className="btn-wipe mt-4 inline-flex h-9 items-center gap-1.5 rounded-[2px] bg-background-inverted px-4 text-xs font-medium text-text-primary-inverted"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add First Credential</span>
            </Link>
          </div>
        ) : (
          <div className="mt-4 divide-y divide-border rounded-[4px] border border-border bg-background">
            {featuredList.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <ServiceLogo url={entry.url} name={entry.serviceName} size="md" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-medium text-text-primary">
                        {entry.serviceName}
                      </span>
                      <SecurityBadge
                        kind="overall"
                        status={entry.securityResult?.overallRisk}
                      />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-text-secondary">
                      <span className="font-mono">{entry.username}</span>
                      <a
                        href={entry.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-link hover:underline"
                      >
                        <span className="max-w-[200px] truncate min-[400px]:max-w-[240px]">
                          {entry.url}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedReport(entry)}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[2px] border border-border px-2.5 text-xs font-medium text-text-primary hover:bg-background-secondary"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Report</span>
                  </button>
                  <Link
                    href={`/add?editId=${encodeURIComponent(entry.id)}`}
                    className="inline-flex h-8 items-center rounded-[2px] border border-border px-2.5 text-xs font-medium text-text-secondary hover:bg-background-secondary hover:text-text-primary"
                  >
                    Edit
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <SecurityResultModal
        entry={selectedReport}
        onClose={() => setSelectedReport(null)}
      />
    </div>
  );
}
