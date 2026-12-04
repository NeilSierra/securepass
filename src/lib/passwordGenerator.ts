export interface PasswordGeneratorOptions {
  length: number;
  uppercase: boolean;
  lowercase: boolean;
  numbers: boolean;
  symbols: boolean;
}

const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz';
const NUMBERS = '0123456789';
const SYMBOLS = '!@#$%^&*()_+-=[]{}|;:,.<>?';

/**
 * Rejection-sampled uniform random integer in [0, max) using Web Crypto.
 * Eliminates modulo bias on non-power-of-two character pools.
 */
function randomInt(max: number): number {
  if (max <= 1) return 0;
  const maxUint32 = 0xffffffff;
  const limit = maxUint32 - ((maxUint32 + 1) % max);
  const buf = new Uint32Array(1);
  while (true) {
    globalThis.crypto.getRandomValues(buf);
    if (buf[0] <= limit) {
      return buf[0] % max;
    }
  }
}

export function generateSecurePassword(
  options: PasswordGeneratorOptions
): string {
  const length = Math.min(64, Math.max(8, Math.floor(options.length)));

  const pools: string[] = [];
  if (options.uppercase) pools.push(UPPERCASE);
  if (options.lowercase) pools.push(LOWERCASE);
  if (options.numbers) pools.push(NUMBERS);
  if (options.symbols) pools.push(SYMBOLS);

  if (pools.length === 0) {
    pools.push(LOWERCASE, NUMBERS);
  }

  const combined = pools.join('');
  const chars: string[] = [];

  for (const pool of pools) {
    if (chars.length < length) {
      chars.push(pool[randomInt(pool.length)]);
    }
  }

  while (chars.length < length) {
    chars.push(combined[randomInt(combined.length)]);
  }

  // Unbiased Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}
