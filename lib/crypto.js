const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// Configured via environment variables with fallback defaults for local development
const ENCRYPTION_KEY_HEX = process.env.ENCRYPTION_KEY || "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
const HASH_SECRET = process.env.HASH_SECRET || "bro_blind_index_hash_secret_2026_xyz!";
const JWT_SECRET = process.env.JWT_SECRET || "bro_jwt_super_secret_auth_token_key_2026";
const JWT_EXPIRATION = process.env.JWT_EXPIRATION || "7d";

// Ensure 32-byte encryption buffer for AES-256
const ENCRYPTION_KEY = Buffer.from(ENCRYPTION_KEY_HEX.slice(0, 64), "hex");

/**
 * Encrypt plaintext using AES-256-GCM
 * Format: v2:ivHex:authTagHex:ciphertextHex
 */
function encrypt(plaintext, customKey) {
  if (plaintext === null || plaintext === undefined) return "";
  const textStr = typeof plaintext === "object" ? JSON.stringify(plaintext) : String(plaintext);
  
  const key = customKey || ENCRYPTION_KEY;
  const iv = crypto.randomBytes(12); // Standard 96-bit IV for GCM
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);

  let encrypted = cipher.update(textStr, "utf8", "hex");
  encrypted += cipher.final("hex");
  const authTag = cipher.getAuthTag().toString("hex");

  return `v2:${iv.toString("hex")}:${authTag}:${encrypted}`;
}

/**
 * Decrypt ciphertext using AES-256-GCM
 */
function decrypt(ciphertextPayload, customKey) {
  if (!ciphertextPayload || typeof ciphertextPayload !== "string") return "";

  const parts = ciphertextPayload.split(":");
  if (parts.length !== 4 || parts[0] !== "v2") {
    // If not encrypted or old format, return as is safely
    return ciphertextPayload;
  }

  try {
    const [_, ivHex, authTagHex, encryptedHex] = parts;
    const key = customKey || ENCRYPTION_KEY;
    const iv = Buffer.from(ivHex, "hex");
    const authTag = Buffer.from(authTagHex, "hex");

    const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(authTag);

    let decrypted = decipher.update(encryptedHex, "hex", "utf8");
    decrypted += decipher.final("utf8");

    try {
      return JSON.parse(decrypted);
    } catch (e) {
      return decrypted;
    }
  } catch (err) {
    console.warn("Decryption error for payload:", err.message);
    return ciphertextPayload;
  }
}

/**
 * Blind Index (HMAC-SHA256) for searching fields without decrypting the entire database
 */
function blindIndex(plaintext, customSecret) {
  if (!plaintext) return "";
  const secret = customSecret || HASH_SECRET;
  const normalized = String(plaintext).trim().toLowerCase();
  return crypto.createHmac("sha256", secret).update(normalized).digest("hex");
}

/**
 * Hash password with bcrypt
 */
async function hashPassword(password) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(password, salt);
}

/**
 * Compare password with bcrypt hash
 */
async function comparePassword(password, hash) {
  if (!password || !hash) return false;
  return bcrypt.compare(password, hash);
}

/**
 * Generate Signed JWT Session Token
 */
function generateJWT(payload, expiresIn) {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: expiresIn || JWT_EXPIRATION });
}

/**
 * Verify Signed JWT Session Token
 */
function verifyJWT(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
}

module.exports = {
  encrypt,
  decrypt,
  blindIndex,
  hashPassword,
  comparePassword,
  generateJWT,
  verifyJWT
};
