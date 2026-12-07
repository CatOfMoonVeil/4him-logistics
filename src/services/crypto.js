/**
 * Cryptographic password hashing utility using Web Crypto API (SHA-256 + per-user random salt).
 * Format stored: "<hex-salt>:<hex-sha256-hash>"
 * Ready to be replaced by server-side bcrypt/Argon2 when connected to a backend API.
 */

function bytesToHex(bytes) {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(text) {
  const encoder = new TextEncoder();
  const data = encoder.encode(text);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  return bytesToHex(new Uint8Array(hashBuffer));
}

export async function hashPassword(plainPassword) {
  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const saltHex = bytesToHex(saltBytes);
  const hashHex = await sha256Hex(`${saltHex}:${plainPassword}`);
  return `${saltHex}:${hashHex}`;
}

export async function verifyPassword(plainPassword, storedSaltAndHash) {
  if (!storedSaltAndHash || !storedSaltAndHash.includes(':')) return false;
  const [saltHex, expectedHash] = storedSaltAndHash.split(':');
  const computedHash = await sha256Hex(`${saltHex}:${plainPassword}`);
  // Constant-time string comparison
  if (computedHash.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < computedHash.length; i++) {
    diff |= computedHash.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}
