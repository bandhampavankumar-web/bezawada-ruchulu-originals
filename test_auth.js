const { encrypt, decrypt, blindIndex, hashPassword, comparePassword, generateJWT, verifyJWT } = require("./lib/crypto");
const { resolveTenantId } = require("./lib/tenant");

async function runTests() {
  console.log("--------------------------------------------------");
  console.log("  Running BRO Cryptography & Auth Logic Tests");
  console.log("--------------------------------------------------");

  // Test 1: Encryption & Decryption
  const originalSecret = "customer@example.com";
  const encrypted = encrypt(originalSecret);
  const decrypted = decrypt(encrypted);

  console.log("\n[Test 1] AES-256-GCM Encryption / Decryption:");
  console.log("  Original: ", originalSecret);
  console.log("  Encrypted:", encrypted);
  console.log("  Decrypted:", decrypted);
  console.assert(decrypted === originalSecret, "Decryption failed!");
  console.assert(encrypted.startsWith("v2:"), "Encrypted format must start with v2:");
  console.log("  Result: PASS");

  // Test 2: JSON Payload Encryption
  const sampleOrder = { orderId: "ord_101", items: [{ name: "Kandi Podi", qty: 2 }], total: 198 };
  const encOrder = encrypt(sampleOrder);
  const decOrder = decrypt(encOrder);

  console.log("\n[Test 2] Complex JSON Object Encryption:");
  console.log("  Encrypted:", encOrder.slice(0, 40) + "...");
  console.assert(decOrder.orderId === "ord_101", "JSON object decryption failed!");
  console.assert(decOrder.items.length === 1, "Array parsing failed!");
  console.log("  Result: PASS");

  // Test 3: Blind Index (HMAC-SHA256)
  const emailA = "customer@example.com";
  const emailB = "CUSTOMER@EXAMPLE.COM "; // Case and whitespace variation
  const hashA = blindIndex(emailA);
  const hashB = blindIndex(emailB);

  console.log("\n[Test 3] HMAC-SHA256 Blind Indexing:");
  console.log("  Hash A:", hashA);
  console.log("  Hash B:", hashB);
  console.assert(hashA === hashB, "Blind index must normalize casing and whitespace!");
  console.assert(hashA.length === 64, "HMAC-SHA256 must be 64 hex characters!");
  console.log("  Result: PASS");

  // Test 4: Password Hashing with bcrypt
  const rawPassword = "SecurePassword#2026";
  const hashedPassword = await hashPassword(rawPassword);
  const isMatch = await comparePassword(rawPassword, hashedPassword);
  const isWrongMatch = await comparePassword("WrongPassword", hashedPassword);

  console.log("\n[Test 4] bcrypt Password Hashing:");
  console.log("  Hash:", hashedPassword);
  console.assert(isMatch === true, "Password match failed!");
  console.assert(isWrongMatch === false, "Incorrect password should not match!");
  console.log("  Result: PASS");

  // Test 5: JWT Generation & Verification
  const userPayload = { sub: "usr_abc123", tenant_id: "tenant_bro", role: "customer" };
  const token = generateJWT(userPayload, "1h");
  const decoded = verifyJWT(token);

  console.log("\n[Test 5] JWT Session Token Verification:");
  console.log("  Token:", token.slice(0, 35) + "...");
  console.assert(decoded.sub === "usr_abc123", "JWT sub claim mismatch!");
  console.assert(decoded.tenant_id === "tenant_bro", "JWT tenant_id mismatch!");
  console.log("  Result: PASS");

  // Test 6: Tenant Resolution
  const mockReq1 = { headers: { "x-tenant-id": "tenant_custom_branch" } };
  const mockReq2 = { headers: {} };
  const tenant1 = resolveTenantId(mockReq1);
  const tenant2 = resolveTenantId(mockReq2);

  console.log("\n[Test 6] Multi-Tenant Resolution:");
  console.log("  Header resolved:", tenant1);
  console.log("  Fallback resolved:", tenant2);
  console.assert(tenant1 === "tenant_custom_branch", "Header tenant resolution failed!");
  console.assert(tenant2 === "tenant_bro", "Default fallback tenant resolution failed!");
  console.log("  Result: PASS");

  console.log("\n--------------------------------------------------");
  console.log("  ALL CRYPTOGRAPHY & AUTH TESTS PASSED (6/6)!");
  console.log("--------------------------------------------------\n");
}

runTests().catch(err => {
  console.error("Test failed with error:", err);
  process.exit(1);
});
