import { describe, expect, it } from 'vitest';
import { sha1HexUppercase, splitSha1PrefixSuffix } from '@/lib/hibpClient';
import { decryptVault, encryptVault } from '@/lib/cryptoVault';
import { validateVaultEnvelope } from '@/lib/validation';
import type { CredentialEntry } from '@/types/security';

describe('Zero-knowledge SHA-1 k-Anonymity', () => {
  it('computes standard SHA-1 digest for "password" and splits 5/35', async () => {
    const hash = await sha1HexUppercase('password');
    expect(hash).toBe('5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8');
    const { prefix, suffix } = splitSha1PrefixSuffix(hash);
    expect(prefix).toBe('5BAA6');
    expect(suffix).toBe('1E4C9B93F3F0682250B6CF8331B7EE68FD8');
  });
});

describe('AES-256-GCM Vault Encryption', () => {
  const sampleEntries: CredentialEntry[] = [
    {
      id: 'cred_1',
      serviceName: 'GitHub',
      url: 'https://github.com/',
      username: 'alex@example.com',
      password: 'correct-horse-battery-staple',
      createdAt: '2026-12-04T00:00:00.000Z',
      updatedAt: '2026-12-04T00:00:00.000Z',
    },
  ];

  it('encrypts and decrypts vault entries with the correct Master Password', async () => {
    const envelope = await encryptVault(sampleEntries, 'MyStrongMasterPass!99');
    expect(validateVaultEnvelope(envelope)).toBe(true);
    expect(envelope.ciphertext).not.toContain('correct-horse-battery-staple');

    const decrypted = await decryptVault(envelope, 'MyStrongMasterPass!99');
    expect(decrypted).toEqual(sampleEntries);
  });

  it('rejects decryption with an incorrect Master Password', async () => {
    const envelope = await encryptVault(sampleEntries, 'MyStrongMasterPass!99');
    await expect(
      decryptVault(envelope, 'WrongMasterPassword')
    ).rejects.toThrow();
  });
});
