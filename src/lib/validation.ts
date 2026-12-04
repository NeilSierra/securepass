import type { EncryptedVaultEnvelope } from '@/types/security';

export const MAX_PASSWORD_LENGTH = 256;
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
  if (!input.serviceName.trim()) {
    return { valid: false, error: 'Service name is required.' };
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
