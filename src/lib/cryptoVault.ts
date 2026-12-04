import type { CredentialEntry, EncryptedVaultEnvelope } from '@/types/security';
import { validateVaultEnvelope } from '@/lib/validation';

const DB_NAME = 'securepass-vault-db';
const DB_VERSION = 1;
const STORE_NAME = 'vault';
const VAULT_RECORD_KEY = 'primary';
const PBKDF2_ITERATIONS = 600_000;

function getSubtle(): SubtleCrypto {
  if (typeof globalThis.crypto?.subtle === 'undefined') {
    throw new Error('Web Crypto API is unavailable in this environment.');
  }
  return globalThis.crypto.subtle;
}

function toBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function fromBase64(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength
  ) as ArrayBuffer;
}

export async function deriveAesKey(
  masterPassword: string,
  salt: Uint8Array
): Promise<CryptoKey> {
  const subtle = getSubtle();
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    'raw',
    encoder.encode(masterPassword),
    'PBKDF2',
    false,
    ['deriveKey']
  );

  return subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: toArrayBuffer(salt),
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

export async function encryptVault(
  entries: CredentialEntry[],
  masterPassword: string
): Promise<EncryptedVaultEnvelope> {
  const subtle = getSubtle();
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(masterPassword, salt);

  const plaintext = new TextEncoder().encode(JSON.stringify(entries));
  const cipherBuffer = await subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    plaintext
  );

  return {
    version: 1,
    salt: toBase64(salt),
    iv: toBase64(iv),
    ciphertext: toBase64(new Uint8Array(cipherBuffer)),
    updatedAt: new Date().toISOString(),
  };
}

export async function decryptVault(
  envelope: EncryptedVaultEnvelope,
  masterPassword: string
): Promise<CredentialEntry[]> {
  if (!validateVaultEnvelope(envelope)) {
    throw new Error('Invalid encrypted vault format.');
  }

  const subtle = getSubtle();
  const salt = fromBase64(envelope.salt);
  const iv = fromBase64(envelope.iv);
  const ciphertext = fromBase64(envelope.ciphertext);
  const key = await deriveAesKey(masterPassword, salt);

  const plainBuffer = await subtle.decrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(ciphertext)
  );

  const decoded = new TextDecoder().decode(plainBuffer);
  const parsed = JSON.parse(decoded);
  if (!Array.isArray(parsed)) {
    throw new Error('Decrypted vault payload is corrupted.');
  }
  return parsed as CredentialEntry[];
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Failed to open IndexedDB.'));
  });
}

export async function loadEncryptedVault(): Promise<EncryptedVaultEnvelope | null> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(VAULT_RECORD_KEY);
    req.onsuccess = () => {
      const result = req.result;
      if (!result) {
        resolve(null);
        return;
      }
      resolve(validateVaultEnvelope(result) ? result : null);
    };
    req.onerror = () =>
      reject(req.error ?? new Error('Failed to read vault from IndexedDB.'));
    tx.oncomplete = () => db.close();
  });
}

export async function saveEncryptedVault(
  envelope: EncryptedVaultEnvelope
): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(envelope, VAULT_RECORD_KEY);
    req.onerror = () =>
      reject(req.error ?? new Error('Failed to save vault to IndexedDB.'));
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('IndexedDB transaction failed.'));
    };
  });
}

export async function clearStoredVault(): Promise<void> {
  const db = await openVaultDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.delete(VAULT_RECORD_KEY);
    req.onerror = () =>
      reject(req.error ?? new Error('Failed to clear vault from IndexedDB.'));
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
  });
}

export async function hasStoredVault(): Promise<boolean> {
  const envelope = await loadEncryptedVault();
  return envelope !== null;
}
