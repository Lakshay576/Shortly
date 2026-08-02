import { randomBytes } from 'crypto';

const ALPHABET = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/**
 * Generates a cryptographically random base62 string of the given length.
 * Used as the `short_code` for a new url row (primary key is a UUID now,
 * so there's no sequence to base62-encode — see migration notes).
 *
 * Uniqueness is NOT guaranteed by this function alone. The caller must
 * attempt the DB insert and handle a unique-violation (Postgres code
 * 23505) by retrying with a freshly generated code. At length 7, the
 * keyspace is 62^7 ≈ 3.5 trillion — collision probability stays
 * negligible even at very high link volumes, so 1-2 retries in practice
 * is more than enough headroom.
 */
export function generateShortCode(length = 7): string {
  const bytes = randomBytes(length);
  let code = '';
  for (let i = 0; i < length; i++) {
    code += ALPHABET[bytes[i] % ALPHABET.length];
  }
  return code;
}