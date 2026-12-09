import type {
  EncryptedVaultEnvelope,
  LoginAuthMethod,
  VaultItemType,
} from '@/types/security';

export const MAX_PASSWORD_LENGTH = 256;
export const MAX_API_KEY_LENGTH = 512;
export const MAX_RECOVERY_CODES_LENGTH = 4096;
export const MAX_URL_LENGTH = 2048;
export const MAX_REQUEST_BODY_BYTES = 10_240;
const HEX_PREFIX_REGEX = /^[0-9A-Fa-f]{5}$/;

export interface UrlNormalizationResult {
  valid: boolean;
  normalizedUrl?: string;
  error?: string;
}

export function normalizeUrl(rawUrl: string): UrlNormalizationResult {
  if (typeof rawUrl !== 'string') {
    return { valid: false, error: 'URL must be a string.' };
  }

  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { valid: false, error: 'URL is required.' };
  }

  if (trimmed.length > MAX_URL_LENGTH) {
    return {
      valid: false,
      error: `URL must be ${MAX_URL_LENGTH} characters or fewer.`,
    };
  }

  const hasScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//.test(trimmed);
  const candidate = hasScheme ? trimmed : `https://${trimmed}`;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        valid: false,
        error: 'URL must use the http:// or https:// protocol.',
      };
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      // Allow localhost for local service auditing
      if (parsed.hostname !== 'localhost') {
        return {
          valid: false,
          error: 'URL must include a valid hostname.',
        };
      }
    }
    return { valid: true, normalizedUrl: parsed.toString() };
  } catch {
    return { valid: false, error: 'URL is malformed.' };
  }
}

export interface SecurityCheckValidationResult {
  valid: boolean;
  prefix?: string;
  normalizedUrl?: string;
  error?: string;
}

export function validateSecurityCheckPayload(
  body: unknown
): SecurityCheckValidationResult {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { valid: false, error: 'Request body must be a JSON object.' };
  }

  const record = body as Record<string, unknown>;
  const { prefix, url } = record;

  if (typeof prefix !== 'string' || !HEX_PREFIX_REGEX.test(prefix.trim())) {
    return {
      valid: false,
      error: 'prefix must be a 5-character hexadecimal SHA-1 prefix.',
    };
  }

  if (typeof url !== 'string') {
    return { valid: false, error: 'url is required.' };
  }

  const urlResult = normalizeUrl(url);
  if (!urlResult.valid || !urlResult.normalizedUrl) {
    return { valid: false, error: urlResult.error ?? 'Invalid URL.' };
  }

  return {
    valid: true,
    prefix: prefix.trim().toUpperCase(),
    normalizedUrl: urlResult.normalizedUrl,
  };
}

export interface CredentialFormInput {
  id?: string;
  itemType?: VaultItemType;
  authMethod?: LoginAuthMethod;
  ssoParentId?: string;
  serviceName: string;
  url: string;
  username: string;
  password: string;
  notes?: string;
}

export interface CredentialFormValidationResult {
  valid: boolean;
  normalizedUrl?: string;
  error?: string;
}

export function validateCredentialFormInput(
  input: CredentialFormInput
): CredentialFormValidationResult {
  const itemType: VaultItemType = input.itemType ?? 'login';

  if (!input.serviceName.trim()) {
    return { valid: false, error: 'Service name is required.' };
  }

  if (itemType === 'login') {
    const authMethod: LoginAuthMethod = input.authMethod ?? 'password';
    if (authMethod === 'sso') {
      const parentId = input.ssoParentId?.trim();
      if (!parentId) {
        return { valid: false, error: 'Please select a parent SSO account.' };
      }
      if (input.id && parentId === input.id) {
        return {
          valid: false,
          error: 'An account cannot link to itself as its SSO parent.',
        };
      }
      const urlCheck = normalizeUrl(input.url);
      if (!urlCheck.valid || !urlCheck.normalizedUrl) {
        return { valid: false, error: urlCheck.error ?? 'Invalid URL.' };
      }
      return { valid: true, normalizedUrl: urlCheck.normalizedUrl };
    }

    if (!input.username.trim()) {
      return { valid: false, error: 'Username or email is required.' };
    }
    if (!input.password) {
      return { valid: false, error: 'Password is required.' };
    }
    if (input.password.length > MAX_PASSWORD_LENGTH) {
      return {
        valid: false,
        error: `Password must be ${MAX_PASSWORD_LENGTH} characters or fewer.`,
      };
    }
    const urlCheck = normalizeUrl(input.url);
    if (!urlCheck.valid || !urlCheck.normalizedUrl) {
      return { valid: false, error: urlCheck.error ?? 'Invalid URL.' };
    }
    return { valid: true, normalizedUrl: urlCheck.normalizedUrl };
  }

  if (itemType === 'api_key') {
    if (!input.password.trim()) {
      return { valid: false, error: 'API key or token is required.' };
    }
    if (input.password.length > MAX_API_KEY_LENGTH) {
      return {
        valid: false,
        error: `API key must be ${MAX_API_KEY_LENGTH} characters or fewer.`,
      };
    }
    if (input.url.trim()) {
      const urlCheck = normalizeUrl(input.url);
      if (!urlCheck.valid || !urlCheck.normalizedUrl) {
        return { valid: false, error: urlCheck.error ?? 'Invalid URL.' };
      }
      return { valid: true, normalizedUrl: urlCheck.normalizedUrl };
    }
    return { valid: true, normalizedUrl: '' };
  }

  // recovery_codes
  const codes = input.password
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (codes.length === 0) {
    return { valid: false, error: 'Enter at least one recovery code.' };
  }
  if (input.password.length > MAX_RECOVERY_CODES_LENGTH) {
    return {
      valid: false,
      error: `Recovery codes must be ${MAX_RECOVERY_CODES_LENGTH} characters or fewer.`,
    };
  }
  if (input.url.trim()) {
    const urlCheck = normalizeUrl(input.url);
    if (!urlCheck.valid || !urlCheck.normalizedUrl) {
      return { valid: false, error: urlCheck.error ?? 'Invalid URL.' };
    }
    return { valid: true, normalizedUrl: urlCheck.normalizedUrl };
  }
  return { valid: true, normalizedUrl: '' };
}

export function validateVaultEnvelope(
  data: unknown
): data is EncryptedVaultEnvelope {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    return false;
  }
  const record = data as Record<string, unknown>;
  return (
    record.version === 1 &&
    typeof record.salt === 'string' &&
    record.salt.length > 0 &&
    typeof record.iv === 'string' &&
    record.iv.length > 0 &&
    typeof record.ciphertext === 'string' &&
    record.ciphertext.length > 0 &&
    typeof record.updatedAt === 'string'
  );
}

/**
 * Returns true if the hostname refers to localhost, a local/internal domain,
 * or a private, loopback, link-local, CGNAT, or unspecified IP address.
 */
export function isPrivateOrRestrictedHost(hostname: string): boolean {
  const normalized = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!normalized) return true;

  if (
    normalized === 'localhost' ||
    normalized.endsWith('.localhost') ||
    normalized.endsWith('.local') ||
    normalized.endsWith('.internal')
  ) {
    return true;
  }

  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(
    normalized
  );
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    const c = Number(ipv4Match[3]);
    const d = Number(ipv4Match[4]);
    if (a > 255 || b > 255 || c > 255 || d > 255) return true;

    return (
      a === 0 || // 0.0.0.0/8
      a === 10 || // 10.0.0.0/8
      a === 127 || // 127.0.0.0/8 (loopback)
      (a === 100 && b >= 64 && b <= 127) || // 100.64.0.0/10 (CGNAT)
      (a === 169 && b === 254) || // 169.254.0.0/16 (link-local / metadata)
      (a === 172 && b >= 16 && b <= 31) || // 172.16.0.0/12
      (a === 192 && b === 168) // 192.168.0.0/16
    );
  }

  if (normalized.includes(':')) {
    if (normalized.startsWith('::ffff:')) {
      return isPrivateOrRestrictedHost(normalized.slice('::ffff:'.length));
    }
    if (
      normalized === '::1' ||
      normalized === '::' ||
      normalized === '0:0:0:0:0:0:0:1' ||
      normalized === '0:0:0:0:0:0:0:0'
    ) {
      return true;
    }
    if (/^f[cd][0-9a-f]{2}:/.test(normalized)) {
      return true; // fc00::/7 unique local
    }
    if (/^fe[89ab][0-9a-f]:/.test(normalized)) {
      return true; // fe80::/10 link-local
    }
  }

  return false;
}
