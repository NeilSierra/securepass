'use client';

import React, { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  Clock,
  Code2,
  KeyRound,
  LayoutDashboard,
  Lock,
  Menu,
  Moon,
  Plus,
  ShieldCheck,
  Sun,
  X,
} from 'lucide-react';
import { useVault } from '@/context/VaultContext';
import type { AutoLockMinutes } from '@/types/security';
import { APP_VERSION } from '@/lib/version';
import { PatchNotesModal } from '@/components/PatchNotesModal';

const NAV_LINKS = [
  { href: '/', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/vault', label: 'Accounts Vault', icon: KeyRound },
  { href: '/api-keys', label: 'API Keys', icon: Code2 },
  { href: '/recovery-codes', label: 'Recovery Codes', icon: ShieldCheck },
  { href: '/add', label: 'Add Item', icon: Plus },
];

const AUTOLOCK_OPTIONS: Array<{ value: AutoLockMinutes; label: string }> = [
  { value: 5, label: '5 minutes' },
  { value: 15, label: '15 minutes' },
  { value: 30, label: '30 minutes' },
  { value: 0, label: 'Off' },
];

export function Navbar() {
  const pathname = usePathname();
  const {
    vaultMode,
    lockVault,
    autoLockMinutes,
    setAutoLockMinutes,
    theme,
    setTheme,
  } = useVault();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [autoLockOpen, setAutoLockOpen] = useState(false);
  const [patchNotesOpen, setPatchNotesOpen] = useState(false);
  const autoLockRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!autoLockOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        autoLockRef.current &&
        !autoLockRef.current.contains(e.target as Node)
      ) {
        setAutoLockOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAutoLockOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [autoLockOpen]);

  if (vaultMode === 'locked') {
    return (
      <>
        <div className="absolute top-4 left-4 right-4 z-30 flex flex-wrap items-center justify-between gap-2.5 sm:top-5 sm:left-6 sm:right-6">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <Link
              href="/"
              className="flex items-center gap-2 font-medium tracking-tight text-text-primary"
            >
              <Image
                src="/securepass-logo.png"
                alt="SecurePass"
                width={26}
                height={26}
                className="h-6 w-6 rounded-[2px] object-contain"
                priority
              />
              <span className="text-[16px] font-medium tracking-[-0.02em]">
                SecurePass
              </span>
            </Link>
            <button
              type="button"
              onClick={() => setPatchNotesOpen(true)}
              title="View patch notes"
              className="rounded-[2px] border border-transparent px-1.5 py-0.5 font-mono text-[11px] text-text-faint transition-colors hover:border-border hover:bg-background hover:text-text-primary"
            >
              v{APP_VERSION}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            aria-label={
              theme === 'light' ? 'Switch to Dark mode' : 'Switch to Light mode'
            }
            title={
              theme === 'light' ? 'Switch to Dark mode' : 'Switch to Light mode'
            }
            className="inline-flex h-9 items-center gap-1.5 rounded-[2px] border border-border bg-background px-3 text-xs font-medium text-text-primary transition-colors hover:bg-background-secondary"
          >
            {theme === 'light' ? (
              <>
                <Moon className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Dark</span>
              </>
            ) : (
              <>
                <Sun className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Light</span>
              </>
            )}
          </button>
        </div>
        <PatchNotesModal
          open={patchNotesOpen}
          onClose={() => setPatchNotesOpen(false)}
        />
      </>
    );
  }

  const activeAutoLockLabel =
    autoLockMinutes === 0 ? 'Off' : `${autoLockMinutes}m`;

  const renderSidebar = (isCompact: boolean) => (
    <div
      className={`flex h-full flex-col justify-between ${
        isCompact ? 'items-center px-2 py-4' : 'p-4'
      }`}
    >
      {/* Top: Brand + Collapse Toggle + Status + Nav */}
      <div className="w-full">
        <div
          className={`flex items-center ${
            isCompact ? 'justify-center' : 'justify-start'
          }`}
        >
          <Link
            href="/"
            onClick={() => setMobileOpen(false)}
            title="SecurePass"
            className="flex items-center gap-2.5 font-medium tracking-tight text-text-primary"
          >
            <Image
              src="/securepass-logo.png"
              alt="SecurePass"
              width={28}
              height={28}
              className="h-7 w-7 shrink-0 rounded-[2px] object-contain"
              priority
            />
            {!isCompact && (
              <span className="text-[17px] font-medium tracking-[-0.02em]">
                SecurePass
              </span>
            )}
          </Link>
        </div>

        <nav
          className="mt-6 flex flex-col gap-1"
          aria-label="Sidebar navigation"
        >
          {NAV_LINKS.map((item) => {
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            const isAddItem = item.href === '/add';
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                title={item.label}
                className={`flex h-9 items-center rounded-[2px] text-sm font-medium transition-colors ${
                  isCompact ? 'justify-center px-0' : 'gap-2.5 px-3'
                } ${
                  isAddItem
                    ? `btn-wipe mt-2 bg-background-inverted text-text-primary-inverted ${
                        isActive ? 'ring-1 ring-product-accent ring-offset-1 ring-offset-background' : ''
                      }`
                    : isActive
                      ? 'border border-border bg-background-secondary text-text-primary'
                      : 'text-text-secondary hover:bg-background-secondary hover:text-text-primary'
                }`}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {!isCompact && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom: Auto-lock Dropdown, Lock & Theme */}
      <div className="mt-8 w-full space-y-2.5 border-t border-border pt-4">
        {/* Custom Accessible Auto-Lock Dropdown */}
        <div ref={autoLockRef} className="relative w-full">
          <button
            type="button"
            aria-haspopup="listbox"
            aria-expanded={autoLockOpen}
            aria-label="Auto-lock timeout"
            title={`Auto-lock: ${activeAutoLockLabel}`}
            onClick={() => setAutoLockOpen((prev) => !prev)}
            className={`flex h-9 w-full items-center rounded-[2px] border border-border bg-background text-xs text-text-secondary transition-colors hover:bg-background-secondary hover:text-text-primary ${
              isCompact ? 'justify-center px-0' : 'justify-between px-2.5'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 shrink-0 text-text-faint" />
              {!isCompact && <span>Auto-lock</span>}
            </span>
            {!isCompact && (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-text-primary">
                <span>{activeAutoLockLabel}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-text-faint transition-transform ${
                    autoLockOpen ? 'rotate-180' : ''
                  }`}
                />
              </span>
            )}
          </button>

          {autoLockOpen && (
            <div
              role="listbox"
              aria-label="Auto-lock options"
              className={`absolute bottom-11 z-50 rounded-[4px] border border-border bg-background p-1 shadow-lg ${
                isCompact ? 'left-0 w-40' : 'left-0 right-0'
              }`}
            >
              {AUTOLOCK_OPTIONS.map((opt) => {
                const selected = autoLockMinutes === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => {
                      setAutoLockMinutes(opt.value);
                      setAutoLockOpen(false);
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

        {isCompact ? (
          <button
            type="button"
            title={theme === 'light' ? 'Switch to Dark mode' : 'Switch to Light mode'}
            aria-label="Toggle theme"
            onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
            className="inline-flex h-9 w-full items-center justify-center rounded-[2px] border border-border bg-background-secondary text-text-primary hover:bg-background"
          >
            {theme === 'light' ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
          </button>
        ) : (
          <div
            role="radiogroup"
            aria-label="Sidebar theme preference"
            className="grid h-9 grid-cols-2 rounded-[4px] border border-border bg-background-secondary p-0.5"
          >
            <button
              type="button"
              role="radio"
              aria-checked={theme === 'light'}
              onClick={() => setTheme('light')}
              className={`inline-flex h-full items-center justify-center gap-1.5 rounded-[2px] text-xs font-medium transition-colors ${
                theme === 'light'
                  ? 'border border-border bg-background text-text-primary'
                  : 'text-text-faint hover:text-text-primary'
              }`}
            >
              <Sun className="h-3.5 w-3.5" />
              <span>Light</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={theme === 'dark'}
              onClick={() => setTheme('dark')}
              className={`inline-flex h-full items-center justify-center gap-1.5 rounded-[2px] text-xs font-medium transition-colors ${
                theme === 'dark'
                  ? 'border border-border bg-background text-text-primary'
                  : 'text-text-faint hover:text-text-primary'
              }`}
            >
              <Moon className="h-3.5 w-3.5" />
              <span>Dark</span>
            </button>
          </div>
        )}

        <button
          type="button"
          title="Lock Vault"
          onClick={() => {
            setMobileOpen(false);
            lockVault();
          }}
          className={`inline-flex h-9 w-full items-center justify-center rounded-[2px] border border-text-primary bg-background text-sm font-medium text-text-primary transition-colors hover:bg-background-secondary ${
            isCompact ? 'px-0' : 'gap-1.5 px-3'
          }`}
        >
          <Lock className="h-3.5 w-3.5 shrink-0" />
          {!isCompact && <span>Lock Vault</span>}
        </button>

        <div className="w-full pt-1 text-center">
          <button
            type="button"
            onClick={() => setPatchNotesOpen(true)}
            title="View patch notes"
            className={`rounded-[2px] py-0.5 font-mono tracking-[0.04em] whitespace-nowrap text-text-faint transition-colors hover:bg-background-secondary hover:text-text-primary ${
              isCompact ? 'w-full px-0 text-[9px] tracking-normal' : 'px-2 text-[10px]'
            }`}
          >
            {isCompact ? `v${APP_VERSION}` : `SecurePass v${APP_VERSION}`}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Compact Bar */}
      <div className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur-sm lg:hidden">
        <Link
          href="/"
          className="flex items-center gap-2 font-medium tracking-tight text-text-primary"
        >
          <Image
            src="/securepass-logo.png"
            alt="SecurePass"
            width={24}
            height={24}
            className="h-6 w-6 rounded-[2px] object-contain"
          />
          <span className="text-base font-medium">SecurePass</span>
        </Link>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle sidebar menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[2px] border border-border text-text-primary"
        >
          {mobileOpen ? (
            <X className="h-4 w-4" />
          ) : (
            <Menu className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Mobile Slide-Over Drawer */}
      <div
        aria-hidden={!mobileOpen}
        className={`fixed inset-0 z-50 flex transition-visibility duration-250 lg:hidden ${
          mobileOpen ? 'pointer-events-auto visible' : 'pointer-events-none invisible'
        }`}
      >
        <div
          className={`fixed inset-0 bg-black/50 transition-opacity duration-250 ease-out ${
            mobileOpen ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={() => setMobileOpen(false)}
        />
        <aside
          className={`relative z-10 h-full w-64 max-w-[85vw] border-r border-border bg-background transition-transform duration-250 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {renderSidebar(false)}
        </aside>
      </div>

      {/* Desktop Foldable Sticky Left Sidebar */}
      <aside
        className={`relative hidden shrink-0 border-r border-border bg-background transition-[width] duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] lg:sticky lg:top-0 lg:block lg:h-dvh ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        {renderSidebar(collapsed)}

        <button
          type="button"
          onClick={() => setCollapsed((prev) => !prev)}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="absolute top-4 -right-5 z-30 flex h-9 w-5 items-center justify-center rounded-r-[2px] border border-l-0 border-border bg-background text-text-secondary transition-colors hover:bg-background-secondary hover:text-text-primary"
        >
          <ChevronLeft
            className={`h-3.5 w-3.5 transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${
              collapsed ? 'rotate-180' : 'rotate-0'
            }`}
          />
        </button>
      </aside>

      <PatchNotesModal
        open={patchNotesOpen}
        onClose={() => setPatchNotesOpen(false)}
      />
    </>
  );
}
