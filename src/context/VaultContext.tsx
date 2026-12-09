'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import type {
  AutoLockMinutes,
  CredentialEntry,
  HealthResponse,
  LoginAuthMethod,
  SecurityResult,
  ServiceStatusState,
  ThemeMode,
  ToastMessage,
  VaultItemType,
} from '@/types/security';
import {
  clearStoredVault,
  decryptVault,
  encryptVault,
  hasStoredVault,
  loadEncryptedVault,
  saveEncryptedVault,
} from '@/lib/cryptoVault';
import {
  createLocalOnlySecurityResult,
  runUrlOnlySecurityCheck,
  runZeroKnowledgeSecurityCheck,
} from '@/lib/securityClient';
import { validateVaultEnvelope } from '@/lib/validation';

const THEME_STORAGE_KEY = 'securepass-theme';
const AUTOLOCK_STORAGE_KEY = 'securepass-autolock-minutes';

export interface AuditProgress {
  active: boolean;
  completed: number;
  total: number;
}

interface VaultContextValue {
  vaultMode: 'locked' | 'unlocked';
  isInitializing: boolean;
  hasVault: boolean;
  credentials: CredentialEntry[];
  theme: ThemeMode;
  setTheme: (mode: ThemeMode) => void;
  autoLockMinutes: AutoLockMinutes;
  setAutoLockMinutes: (mins: AutoLockMinutes) => void;
  serviceStatus: ServiceStatusState;
  refreshHealth: (options?: { silent?: boolean }) => Promise<void>;
  toasts: ToastMessage[];
  addToast: (type: ToastMessage['type'], message: string) => void;
  dismissToast: (id: string) => void;
  auditProgress: AuditProgress;
  createVault: (masterPassword: string) => Promise<void>;
  unlockVault: (masterPassword: string) => Promise<void>;
  lockVault: () => void;
  resetVault: () => Promise<void>;
  exportVault: () => Promise<void>;
  importVault: (rawJson: string, masterPassword: string) => Promise<void>;
  addOrUpdateCredential: (
    entryInput: {
      id?: string;
      itemType?: VaultItemType;
      authMethod?: LoginAuthMethod;
      ssoParentId?: string;
      serviceName: string;
      url: string;
      username: string;
      password: string;
      group?: string;
      notes?: string;
    },
    securityResult: SecurityResult
  ) => Promise<CredentialEntry>;
  recheckCredential: (id: string) => Promise<SecurityResult | null>;
  runFullAudit: () => Promise<void>;
  deleteCredential: (id: string) => Promise<void>;
}

const VaultContext = createContext<VaultContextValue | null>(null);

export function VaultProvider({ children }: { children: React.ReactNode }) {
  const [vaultMode, setVaultMode] = useState<'locked' | 'unlocked'>('locked');
  const [isInitializing, setIsInitializing] = useState(true);
  const [hasVault, setHasVault] = useState(false);
  const [credentials, setCredentials] = useState<CredentialEntry[]>([]);
  const masterPasswordRef = useRef<string | null>(null);

  const [theme, setThemeState] = useState<ThemeMode>('light');
  const [autoLockMinutes, setAutoLockMinutesState] =
    useState<AutoLockMinutes>(5);
  const [serviceStatus, setServiceStatus] = useState<ServiceStatusState>({
    state: 'checking',
    safeBrowsingConfigured: false,
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );
  const [auditProgress, setAuditProgress] = useState<AuditProgress>({
    active: false,
    completed: 0,
    total: 0,
  });

  const startExitAndRemove = useCallback((id: string) => {
    setToasts((prev) =>
      prev.map((t) => (t.id === id ? { ...t, exiting: true } : t))
    );
    const removeTimer = setTimeout(() => {
      toastTimersRef.current.delete(`${id}:remove`);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 200);
    toastTimersRef.current.set(`${id}:remove`, removeTimer);
  }, []);

  const dismissToast = useCallback(
    (id: string) => {
      const existingTimer = toastTimersRef.current.get(id);
      if (existingTimer) {
        clearTimeout(existingTimer);
        toastTimersRef.current.delete(id);
      }
      startExitAndRemove(id);
    },
    [startExitAndRemove]
  );

  const addToast = useCallback(
    (type: ToastMessage['type'], message: string) => {
      const id = `toast_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, type, message, exiting: false }]);
      const timer = setTimeout(() => {
        toastTimersRef.current.delete(id);
        startExitAndRemove(id);
      }, 2000);
      toastTimersRef.current.set(id, timer);
    },
    [startExitAndRemove]
  );

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const setTheme = useCallback((mode: ThemeMode) => {
    setThemeState(mode);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode);
      const root = document.documentElement;
      root.classList.remove('light', 'dark');
      root.classList.add(mode);
    }
  }, []);

  const setAutoLockMinutes = useCallback((mins: AutoLockMinutes) => {
    setAutoLockMinutesState(mins);
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(AUTOLOCK_STORAGE_KEY, String(mins));
    }
  }, []);

  const refreshHealth = useCallback(async (options?: { silent?: boolean }) => {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setServiceStatus({
        state: 'offline',
        safeBrowsingConfigured: false,
      });
      return;
    }

    if (!options?.silent) {
      setServiceStatus((prev) => ({ ...prev, state: 'checking' }));
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch('/api/health', {
        signal: controller.signal,
        cache: 'no-store',
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = (await res.json()) as HealthResponse;
      setServiceStatus({
        state: 'online',
        safeBrowsingConfigured: Boolean(data.safeBrowsingConfigured),
        lastCheckedAt: data.timestamp,
      });
    } catch {
      setServiceStatus({
        state: 'offline',
        safeBrowsingConfigured: false,
      });
    } finally {
      clearTimeout(timeout);
    }
  }, []);

  // Initialize theme, autolock, IndexedDB existence, and health probe
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === 'dark' || savedTheme === 'light') {
        setTheme(savedTheme);
      } else {
        setTheme('light');
      }

      const savedAutoLock = Number(
        window.localStorage.getItem(AUTOLOCK_STORAGE_KEY)
      );
      if (
        savedAutoLock === 0 ||
        savedAutoLock === 5 ||
        savedAutoLock === 15 ||
        savedAutoLock === 30
      ) {
        setAutoLockMinutesState(savedAutoLock);
      }
    }

    hasStoredVault()
      .then((exists) => setHasVault(exists))
      .catch(() => setHasVault(false))
      .finally(() => setIsInitializing(false));

    void refreshHealth();
  }, [refreshHealth, setTheme]);

  // React to browser online/offline transitions
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleOffline = () => {
      setServiceStatus({
        state: 'offline',
        safeBrowsingConfigured: false,
      });
      addToast('info', 'You are offline. Encrypted vault remains accessible.');
    };

    const handleOnline = () => {
      addToast('success', 'Back online. Reconnecting security services…');
      void refreshHealth();
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [addToast, refreshHealth]);

  // Silent reconnect probe while offline
  useEffect(() => {
    if (serviceStatus.state !== 'offline') return;
    const interval = setInterval(() => {
      if (typeof navigator === 'undefined' || navigator.onLine) {
        void refreshHealth({ silent: true });
      }
    }, 15_000);
    return () => clearInterval(interval);
  }, [serviceStatus.state, refreshHealth]);

  const persistCredentials = useCallback(async (next: CredentialEntry[]) => {
    const key = masterPasswordRef.current;
    if (!key) {
      throw new Error('Vault is locked.');
    }
    const envelope = await encryptVault(next, key);
    await saveEncryptedVault(envelope);
    setHasVault(true);
  }, []);

  const lockVault = useCallback(() => {
    masterPasswordRef.current = null;
    setCredentials([]);
    setVaultMode('locked');
    addToast('info', 'Vault locked.');
  }, [addToast]);

  // Inactivity auto-lock timer
  useEffect(() => {
    if (vaultMode !== 'unlocked' || autoLockMinutes === 0) {
      return;
    }

    let timeoutId: ReturnType<typeof setTimeout>;
    const resetTimer = () => {
      clearTimeout(timeoutId);
      timeoutId = setTimeout(
        () => {
          masterPasswordRef.current = null;
          setCredentials([]);
          setVaultMode('locked');
          addToast(
            'info',
            `Vault automatically locked after ${autoLockMinutes} minutes of inactivity.`
          );
        },
        autoLockMinutes * 60 * 1000
      );
    };

    const events = ['mousemove', 'keydown', 'click', 'scroll'] as const;
    events.forEach((evt) => window.addEventListener(evt, resetTimer));
    resetTimer();

    return () => {
      clearTimeout(timeoutId);
      events.forEach((evt) => window.removeEventListener(evt, resetTimer));
    };
  }, [vaultMode, autoLockMinutes, addToast]);

  const createVault = useCallback(
    async (masterPassword: string) => {
      const emptyEntries: CredentialEntry[] = [];
      const envelope = await encryptVault(emptyEntries, masterPassword);
      await saveEncryptedVault(envelope);
      masterPasswordRef.current = masterPassword;
      setCredentials(emptyEntries);
      setHasVault(true);
      setVaultMode('unlocked');
      addToast('success', 'Encrypted vault created and unlocked.');
    },
    [addToast]
  );

  const unlockVault = useCallback(
    async (masterPassword: string) => {
      const envelope = await loadEncryptedVault();
      if (!envelope) {
        throw new Error('No encrypted vault found in browser storage.');
      }
      const decrypted = await decryptVault(envelope, masterPassword);
      masterPasswordRef.current = masterPassword;
      setCredentials(decrypted);
      setHasVault(true);
      setVaultMode('unlocked');
      addToast('success', 'Vault unlocked.');
    },
    [addToast]
  );

  const resetVault = useCallback(async () => {
    await clearStoredVault();
    masterPasswordRef.current = null;
    setCredentials([]);
    setHasVault(false);
    setVaultMode('locked');
    addToast('info', 'Encrypted vault cleared from browser storage.');
  }, [addToast]);

  const exportVault = useCallback(async () => {
    const envelope = await loadEncryptedVault();
    if (!envelope) {
      throw new Error('No encrypted vault found to export.');
    }
    const blob = new Blob([JSON.stringify(envelope, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `securepass-backup-${new Date().toISOString().slice(0, 10)}.spvault.json`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    addToast('success', 'Encrypted vault backup exported (.spvault.json).');
  }, [addToast]);

  const importVault = useCallback(
    async (rawJson: string, masterPassword: string) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        throw new Error('Backup file is not valid JSON.');
      }
      if (!validateVaultEnvelope(parsed)) {
        throw new Error('Backup file does not match SecurePass vault format.');
      }
      const decrypted = await decryptVault(parsed, masterPassword);
      await saveEncryptedVault(parsed);
      masterPasswordRef.current = masterPassword;
      setCredentials(decrypted);
      setHasVault(true);
      setVaultMode('unlocked');
      addToast(
        'success',
        `Imported and unlocked ${decrypted.length} credential${decrypted.length === 1 ? '' : 's'}.`
      );
    },
    [addToast]
  );

  const addOrUpdateCredential = useCallback(
    async (
      entryInput: {
        id?: string;
        itemType?: VaultItemType;
        authMethod?: LoginAuthMethod;
        ssoParentId?: string;
        serviceName: string;
        url: string;
        username: string;
        password: string;
        group?: string;
        notes?: string;
      },
      securityResult: SecurityResult
    ): Promise<CredentialEntry> => {
      const now = new Date().toISOString();
      let savedEntry: CredentialEntry | null = null;
      let nextList: CredentialEntry[];
      const normalizedGroup = entryInput.group?.trim() || undefined;

      if (entryInput.id) {
        const existing = credentials.find((c) => c.id === entryInput.id);
        if (existing) {
          const nextItemType = entryInput.itemType ?? existing.itemType ?? 'login';
          const nextAuthMethod =
            nextItemType === 'login'
              ? entryInput.authMethod ?? existing.authMethod ?? 'password'
              : undefined;
          savedEntry = {
            ...existing,
            itemType: nextItemType,
            authMethod: nextAuthMethod,
            ssoParentId:
              nextItemType === 'login' && nextAuthMethod === 'sso'
                ? entryInput.ssoParentId?.trim() || undefined
                : undefined,
            serviceName: entryInput.serviceName.trim(),
            url: entryInput.url,
            username: entryInput.username.trim(),
            password: entryInput.password,
            group: normalizedGroup,
            notes: entryInput.notes?.trim() || undefined,
            securityResult,
            updatedAt: now,
          };
          nextList = credentials.map((c) =>
            c.id === entryInput.id ? savedEntry! : c
          );
        } else {
          const nextItemType = entryInput.itemType ?? 'login';
          const nextAuthMethod =
            nextItemType === 'login'
              ? entryInput.authMethod ?? 'password'
              : undefined;
          savedEntry = {
            id: entryInput.id,
            itemType: nextItemType,
            authMethod: nextAuthMethod,
            ssoParentId:
              nextItemType === 'login' && nextAuthMethod === 'sso'
                ? entryInput.ssoParentId?.trim() || undefined
                : undefined,
            serviceName: entryInput.serviceName.trim(),
            url: entryInput.url,
            username: entryInput.username.trim(),
            password: entryInput.password,
            group: normalizedGroup,
            notes: entryInput.notes?.trim() || undefined,
            securityResult,
            createdAt: now,
            updatedAt: now,
          };
          nextList = [savedEntry, ...credentials];
        }
      } else {
        const nextItemType = entryInput.itemType ?? 'login';
        const nextAuthMethod =
          nextItemType === 'login'
            ? entryInput.authMethod ?? 'password'
            : undefined;
        savedEntry = {
          id: `cred_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
          itemType: nextItemType,
          authMethod: nextAuthMethod,
          ssoParentId:
            nextItemType === 'login' && nextAuthMethod === 'sso'
              ? entryInput.ssoParentId?.trim() || undefined
              : undefined,
          serviceName: entryInput.serviceName.trim(),
          url: entryInput.url,
          username: entryInput.username.trim(),
          password: entryInput.password,
          group: normalizedGroup,
          notes: entryInput.notes?.trim() || undefined,
          securityResult,
          createdAt: now,
          updatedAt: now,
        };
        nextList = [savedEntry, ...credentials];
      }

      await persistCredentials(nextList);
      setCredentials(nextList);
      return savedEntry;
    },
    [credentials, persistCredentials]
  );

  const recheckCredential = useCallback(
    async (id: string): Promise<SecurityResult | null> => {
      const entry = credentials.find((c) => c.id === id);
      if (!entry) return null;

      if ((entry.itemType ?? 'login') !== 'login' || !entry.url.trim()) {
        const localResult = createLocalOnlySecurityResult(
          entry.itemType === 'recovery_codes'
            ? 'Local-only recovery codes (not assessed externally).'
            : 'Local-only API key (not assessed externally).',
          'External Safe Browsing audit skipped for local secrets.'
        );
        const updatedEntry: CredentialEntry = {
          ...entry,
          securityResult: localResult,
          updatedAt: new Date().toISOString(),
        };
        const nextList = credentials.map((c) =>
          c.id === id ? updatedEntry : c
        );
        await persistCredentials(nextList);
        setCredentials(nextList);
        return localResult;
      }

      const parentEntry = entry.ssoParentId
        ? credentials.find((c) => c.id === entry.ssoParentId)
        : undefined;
      const result =
        entry.authMethod === 'sso'
          ? await runUrlOnlySecurityCheck(entry.url, parentEntry)
          : await runZeroKnowledgeSecurityCheck(entry.password, entry.url);
      const updatedEntry: CredentialEntry = {
        ...entry,
        securityResult: result,
        updatedAt: new Date().toISOString(),
      };
      const nextList = credentials.map((c) => (c.id === id ? updatedEntry : c));
      await persistCredentials(nextList);
      setCredentials(nextList);
      return result;
    },
    [credentials, persistCredentials]
  );

  const runFullAudit = useCallback(async () => {
    if (auditProgress.active || credentials.length === 0) return;

    if (
      (typeof navigator !== 'undefined' && !navigator.onLine) ||
      serviceStatus.state === 'offline'
    ) {
      addToast(
        'error',
        'You are offline. Live security audit requires an internet connection.'
      );
      return;
    }

    const total = credentials.length;
    setAuditProgress({ active: true, completed: 0, total });

    let currentList = [...credentials];
    let failedCount = 0;

    try {
      for (let i = 0; i < currentList.length; i += 1) {
        const entry = currentList[i];
        try {
          const parentEntry = entry.ssoParentId
            ? currentList.find((c) => c.id === entry.ssoParentId)
            : undefined;
          const result =
            (entry.itemType ?? 'login') !== 'login' || !entry.url.trim()
              ? createLocalOnlySecurityResult(
                  entry.itemType === 'recovery_codes'
                    ? 'Local-only recovery codes (not assessed externally).'
                    : 'Local-only API key (not assessed externally).',
                  'External Safe Browsing audit skipped for local secrets.'
                )
              : entry.authMethod === 'sso'
                ? await runUrlOnlySecurityCheck(entry.url, parentEntry)
                : await runZeroKnowledgeSecurityCheck(entry.password, entry.url);
          currentList = currentList.map((item) =>
            item.id === entry.id
              ? {
                  ...item,
                  securityResult: result,
                  updatedAt: new Date().toISOString(),
                }
              : item
          );
        } catch {
          failedCount += 1;
        }
        setAuditProgress({ active: true, completed: i + 1, total });
      }

      await persistCredentials(currentList);
      setCredentials(currentList);

      if (failedCount > 0) {
        addToast(
          'info',
          `Audit completed with ${failedCount} failed check${failedCount === 1 ? '' : 's'}.`
        );
      } else {
        addToast(
          'success',
          `Full audit completed across ${total} credential${total === 1 ? '' : 's'}.`
        );
      }
    } finally {
      setAuditProgress({ active: false, completed: 0, total: 0 });
    }
  }, [
    auditProgress.active,
    credentials,
    persistCredentials,
    addToast,
    serviceStatus.state,
  ]);

  const deleteCredential = useCallback(
    async (id: string) => {
      const nextList = credentials
        .filter((c) => c.id !== id)
        .map((c) =>
          c.ssoParentId === id
            ? {
                ...c,
                ssoParentId: undefined,
                updatedAt: new Date().toISOString(),
              }
            : c
        );
      await persistCredentials(nextList);
      setCredentials(nextList);
      addToast('info', 'Credential deleted from encrypted vault.');
    },
    [credentials, persistCredentials, addToast]
  );

  return (
    <VaultContext.Provider
      value={{
        vaultMode,
        isInitializing,
        hasVault,
        credentials,
        theme,
        setTheme,
        autoLockMinutes,
        setAutoLockMinutes,
        serviceStatus,
        refreshHealth,
        toasts,
        addToast,
        dismissToast,
        auditProgress,
        createVault,
        unlockVault,
        lockVault,
        resetVault,
        exportVault,
        importVault,
        addOrUpdateCredential,
        recheckCredential,
        runFullAudit,
        deleteCredential,
      }}
    >
      {children}
    </VaultContext.Provider>
  );
}

export function useVault(): VaultContextValue {
  const ctx = useContext(VaultContext);
  if (!ctx) {
    throw new Error('useVault must be used within a VaultProvider.');
  }
  return ctx;
}
