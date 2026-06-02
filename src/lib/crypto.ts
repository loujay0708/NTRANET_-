import crypto from "crypto";

const keyLength = 32;
const defaultCost = { N: 16384, r: 8, p: 1 };

export function hashPassword(password: string) {
  const salt = crypto.randomBytes(16).toString("base64url");
  const key = crypto
    .scryptSync(password, salt, keyLength, {
      ...defaultCost,
      maxmem: 64 * 1024 * 1024,
    })
    .toString("base64url");

  return `scrypt$${defaultCost.N}$${defaultCost.r}$${defaultCost.p}$${salt}$${key}`;
}

export function verifyPassword(password: string, storedHash: string) {
  const [algo, n, r, p, salt, key] = storedHash.split("$");

  if (algo !== "scrypt" || !n || !r || !p || !salt || !key) {
    return false;
  }

  const expected = Buffer.from(key, "base64url");
  const actual = crypto.scryptSync(password, salt, expected.length, {
    N: Number(n),
    r: Number(r),
    p: Number(p),
    maxmem: 64 * 1024 * 1024,
  });

  return (
    expected.length === actual.length && crypto.timingSafeEqual(expected, actual)
  );
}
