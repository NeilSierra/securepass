import { describe, expect, it } from 'vitest';
import {
  isPrivateOrRestrictedHost,
  normalizeUrl,
  validateCredentialFormInput,
  validateSecurityCheckPayload,
} from '@/lib/validation';
import { classifyOverallRisk } from '@/lib/risk';
import { generateSecurePassword } from '@/lib/passwordGenerator';
import { matchHibpSuffix } from '@/lib/hibpClient';
import { RateLimiter } from '@/lib/rateLimiter';
import { createOfflineSecurityResult } from '@/lib/securityClient';
import {
  getDefaultFolderIconId,
  getFolderIconId,
} from '@/lib/folderIcons';
import manifest from '@/app/manifest';

describe('normalizeUrl', () => {
  it('prepends https:// when scheme is omitted', () => {
    const res = normalizeUrl('example.com/login');
    expect(res.valid).toBe(true);
    expect(res.normalizedUrl).toBe('https://example.com/login');
  });

  it('rejects non-http(s) protocols', () => {
    const res = normalizeUrl('javascript:alert(1)');
    expect(res.valid).toBe(false);
  });

  it('rejects empty strings and oversized URLs', () => {
    expect(normalizeUrl('   ').valid).toBe(false);
    expect(normalizeUrl(`https://example.com/${'a'.repeat(2050)}`).valid).toBe(
      false
    );
  });
});

describe('validateSecurityCheckPayload', () => {
  it('accepts valid 5-char hex prefix and URL', () => {
    const res = validateSecurityCheckPayload({
      prefix: '5baa6',
      url: 'github.com',
    });
    expect(res.valid).toBe(true);
    expect(res.prefix).toBe('5BAA6');
    expect(res.normalizedUrl).toBe('https://github.com/');
  });

  it('rejects full password or invalid prefix length', () => {
    expect(
      validateSecurityCheckPayload({
        prefix: 'password123',
        url: 'https://github.com',
      }).valid
    ).toBe(false);
    expect(
      validateSecurityCheckPayload({
        prefix: 'ZZZZZ',
        url: 'https://github.com',
      }).valid
    ).toBe(false);
  });
});

describe('validateCredentialFormInput', () => {
  it('enforces 256-char password max', () => {
    const res = validateCredentialFormInput({
      serviceName: 'GitHub',
      url: 'https://github.com',
      username: 'alex',
      password: 'x'.repeat(257),
    });
    expect(res.valid).toBe(false);
  });
});

describe('classifyOverallRisk', () => {
  it('returns high when HIBP is pwned or Safe Browsing detects threat', () => {
    expect(classifyOverallRisk('pwned', 'safe')).toBe('high');
    expect(classifyOverallRisk('pwned', 'unavailable')).toBe('high');
    expect(classifyOverallRisk('clean', 'threat_detected')).toBe('high');
    expect(classifyOverallRisk('unavailable', 'threat_detected')).toBe('high');
  });

  it('returns low only when both providers confirm safe/clean', () => {
    expect(classifyOverallRisk('clean', 'safe')).toBe('low');
  });

  it('never returns low when either provider is unavailable', () => {
    expect(classifyOverallRisk('clean', 'unavailable')).toBe('unknown');
    expect(classifyOverallRisk('unavailable', 'safe')).toBe('unknown');
    expect(classifyOverallRisk('unavailable', 'unavailable')).toBe('unknown');
  });
});

describe('matchHibpSuffix', () => {
  it('matches suffix case-insensitively and returns exposure count', () => {
    const res = matchHibpSuffix('1e4c9b93f3f0682250b6cf8331b7ee68fd8', {
      status: 'ok',
      entries: [
        { suffix: '1E4C9B93F3F0682250B6CF8331B7EE68FD8', count: 3861493 },
      ],
      message: 'ok',
    });
    expect(res.status).toBe('pwned');
    expect(res.exposureCount).toBe(3861493);
  });

  it('returns clean when suffix is absent', () => {
    const res = matchHibpSuffix('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', {
      status: 'ok',
      entries: [{ suffix: 'BBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBBB', count: 5 }],
      message: 'ok',
    });
    expect(res.status).toBe('clean');
    expect(res.exposureCount).toBe(0);
  });
});

describe('generateSecurePassword', () => {
  it('clamps length and includes all selected character pools', () => {
    const pw = generateSecurePassword({
      length: 24,
      uppercase: true,
      lowercase: true,
      numbers: true,
      symbols: true,
    });
    expect(pw).toHaveLength(24);
    expect(/[A-Z]/.test(pw)).toBe(true);
    expect(/[a-z]/.test(pw)).toBe(true);
    expect(/[0-9]/.test(pw)).toBe(true);
    expect(/[^A-Za-z0-9]/.test(pw)).toBe(true);
  });

  it('clamps minimum length to 8 and maximum to 64', () => {
    expect(
      generateSecurePassword({
        length: 2,
        uppercase: false,
        lowercase: true,
        numbers: false,
        symbols: false,
      })
    ).toHaveLength(8);
    expect(
      generateSecurePassword({
        length: 128,
        uppercase: false,
        lowercase: true,
        numbers: false,
        symbols: false,
      })
    ).toHaveLength(64);
  });
});

describe('RateLimiter', () => {
  it('blocks requests exceeding maxRequests in window', () => {
    const limiter = new RateLimiter(2, 60_000);
    const t = 1_000_000;
    expect(limiter.check('1.2.3.4', t).allowed).toBe(true);
    expect(limiter.check('1.2.3.4', t + 100).allowed).toBe(true);
    const blocked = limiter.check('1.2.3.4', t + 200);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
    expect(limiter.check('1.2.3.4', t + 61_000).allowed).toBe(true);
  });
});

describe('Offline PWA support', () => {
  it('createOfflineSecurityResult returns unknown overallRisk and unavailable providers', () => {
    const res = createOfflineSecurityResult('5BAA6');
    expect(res.overallRisk).toBe('unknown');
    expect(res.hibp.status).toBe('unavailable');
    expect(res.safeBrowsing.status).toBe('unavailable');
    expect(res.prefixChecked).toBe('5BAA6');
  });

  it('manifest exposes standalone installable PWA metadata', () => {
    const m = manifest();
    expect(m.short_name).toBe('SecurePass');
    expect(m.display).toBe('standalone');
    expect(m.start_url).toBe('/');
    expect(m.icons && m.icons.length).toBeGreaterThan(0);
  });
});

describe('isPrivateOrRestrictedHost', () => {
  it('blocks localhost, local/internal domains, and private or metadata IP ranges', () => {
    const blocked = [
      '',
      'localhost',
      'app.localhost',
      'printer.local',
      'metadata.internal',
      '127.0.0.1',
      '10.0.0.1',
      '172.16.0.1',
      '172.31.255.255',
      '192.168.1.1',
      '169.254.169.254',
      '100.64.0.1',
      '0.0.0.0',
      '::1',
      '[::1]',
      '::',
      'fd00::1',
      'fe80::1',
      '::ffff:127.0.0.1',
    ];
    for (const host of blocked) {
      expect(isPrivateOrRestrictedHost(host)).toBe(true);
    }
  });

  it('allows public hostnames and public IPv4 addresses', () => {
    const allowed = ['github.com', '1.1.1.1', '8.8.8.8', '172.32.0.1'];
    for (const host of allowed) {
      expect(isPrivateOrRestrictedHost(host)).toBe(false);
    }
  });
});

describe('v1.3.1 vault item types & folder icons', () => {
  it('validates api_key and recovery_codes without requiring URL or username', () => {
    const apiRes = validateCredentialFormInput({
      itemType: 'api_key',
      serviceName: 'OpenAI',
      url: '',
      username: 'OPENAI_API_KEY',
      password: 'sk-test-1234567890',
    });
    expect(apiRes.valid).toBe(true);
    expect(apiRes.normalizedUrl).toBe('');

    const recRes = validateCredentialFormInput({
      itemType: 'recovery_codes',
      serviceName: 'GitHub 2FA',
      url: '',
      username: '',
      password: '1234-5678\nabcd-efgh',
    });
    expect(recRes.valid).toBe(true);

    const emptyRec = validateCredentialFormInput({
      itemType: 'recovery_codes',
      serviceName: 'GitHub 2FA',
      url: '',
      username: '',
      password: '   \n  ',
    });
    expect(emptyRec.valid).toBe(false);
  });

  it('maps default folder icons for Work, Personal, Editing, Gaming and respects custom overrides', () => {
    expect(getDefaultFolderIconId('Work')).toBe('briefcase');
    expect(getDefaultFolderIconId('Personal')).toBe('user');
    expect(getDefaultFolderIconId('Editing')).toBe('clapperboard');
    expect(getDefaultFolderIconId('Gaming')).toBe('gamepad');
    expect(getFolderIconId('Gaming', { gaming: 'star' })).toBe('star');
  });

  it('validates SSO login accounts with parent link and optional username/password', () => {
    const validSso = validateCredentialFormInput({
      id: 'cred_child',
      itemType: 'login',
      authMethod: 'sso',
      ssoParentId: 'cred_google',
      serviceName: 'Figma',
      url: 'figma.com',
      username: '',
      password: '',
    });
    expect(validSso.valid).toBe(true);
    expect(validSso.normalizedUrl).toBe('https://figma.com/');

    const missingParent = validateCredentialFormInput({
      itemType: 'login',
      authMethod: 'sso',
      ssoParentId: '',
      serviceName: 'Figma',
      url: 'figma.com',
      username: '',
      password: '',
    });
    expect(missingParent.valid).toBe(false);

    const selfLink = validateCredentialFormInput({
      id: 'cred_same',
      itemType: 'login',
      authMethod: 'sso',
      ssoParentId: 'cred_same',
      serviceName: 'Figma',
      url: 'figma.com',
      username: '',
      password: '',
    });
    expect(selfLink.valid).toBe(false);
  });
});
