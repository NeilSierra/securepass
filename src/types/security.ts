export type HIBPStatus = 'pwned' | 'clean' | 'unavailable';
export type SafeBrowsingStatus = 'safe' | 'threat_detected' | 'unavailable';
export type OverallRisk = 'high' | 'low' | 'unknown';
export type VaultFilter = 'all' | 'breached' | 'safe' | 'unsafe_url' | 'incomplete';
export type VaultItemType = 'login' | 'api_key' | 'recovery_codes';
export type LoginAuthMethod = 'password' | 'sso';
export type VaultViewMode = 'list' | 'grid' | 'table';
export type ThemeMode = 'light' | 'dark';
export type AutoLockMinutes = 0 | 5 | 15 | 30;

export interface HIBPRangeEntry {
  suffix: string;
  count: number;
}

export interface ThreatMatch {
  threatType: string;
  platformType: string;
  threatEntryType: string;
}

export interface HIBPResult {
  status: HIBPStatus;
  exposureCount: number;
  message: string;
}

export interface SafeBrowsingResult {
  status: SafeBrowsingStatus;
  threats: ThreatMatch[];
  message: string;
}

export interface SecurityResult {
  hibp: HIBPResult;
  safeBrowsing: SafeBrowsingResult;
  overallRisk: OverallRisk;
  checkedAt: string;
  timings: {
    hibp: number;
    safeBrowsing: number;
  };
  prefixChecked?: string;
}

export interface SecurityCheckRequest {
  prefix: string;
  url: string;
}

export interface SecurityCheckApiResponse {
  hibpRange: {
    status: 'ok' | 'unavailable';
    entries: HIBPRangeEntry[];
    message: string;
  };
  safeBrowsing: SafeBrowsingResult;
  checkedAt: string;
  timings: {
    hibp: number;
    safeBrowsing: number;
  };
}

export interface CredentialEntry {
  id: string;
  itemType?: VaultItemType;
  authMethod?: LoginAuthMethod;
  ssoParentId?: string;
  serviceName: string;
  url: string;
  username: string;
  password: string;
  group?: string;
  notes?: string;
  securityResult?: SecurityResult;
  createdAt: string;
  updatedAt: string;
}

export interface EncryptedVaultEnvelope {
  version: 1;
  salt: string;
  iv: string;
  ciphertext: string;
  updatedAt: string;
}

export interface HealthResponse {
  status: 'ok';
  service: string;
  version: string;
  timestamp: string;
  safeBrowsingConfigured: boolean;
}

export interface ServiceStatusState {
  state: 'checking' | 'online' | 'offline';
  safeBrowsingConfigured: boolean;
  lastCheckedAt?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
  exiting?: boolean;
}
