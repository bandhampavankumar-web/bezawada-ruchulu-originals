const { encrypt, decrypt, blindIndex, verifyJWT } = require("../../lib/crypto");
const sheets = require("../../lib/sheetsClient");
const crypto = require("crypto");

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-tenant-id");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  // Verify JWT
  const authHeader = req.headers["authorization"] || "";
  if (!authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ success: false, error: "Authentication required." });
  }

  const token = authHeader.split(" ")[1];
  const session = verifyJWT(token);
  if (!session || !session.sub || !session.tenant_id) {
    return res.status(401).json({ success: false, error: "Invalid or expired session token." });
  }

  const tenantId = session.tenant_id;
  const userId = session.sub;
  const isAdmin = session.role === "admin" || session.role === "tenant_admin";

  try {
    // GET: Retrieve and decrypt data records
    if (req.method === "GET") {
      const dataType = req.query.dataType || req.query.data_type;
      const limit = req.query.limit;
      const query = {};

      if (!isAdmin) {
        // Non-admin can only access their own records
        query.user_id = userId;
      } else if (req.query.user_id) {
        query.user_id = req.query.user_id;
      }

      if (dataType) {
        query.data_type = dataType;
      }

      const rawRecords = await sheets.findMany("Data", tenantId, query, parseInt(limit) || 100);

      const decryptedRecords = rawRecords.map(r => {
        let decPayload = "";
        try {
          decPayload = decrypt(r.payload_enc);
        } catch (e) {
          decPayload = r.payload_enc || "";
        }
        return {
          record_id: r.record_id,
          user_id: r.user_id,
          data_type: r.data_type,
          payload: decPayload,
          created_at: r.created_at,
          updated_at: r.updated_at
        };
      });

      return res.status(200).json({ success: true, count: decryptedRecords.length, records: decryptedRecords });
    }

    // POST: Encrypt and store data record
    if (req.method === "POST") {
      const dataType = req.body.dataType || req.body.data_type;
      const payload = req.body.payload;

      if (!dataType || payload === undefined) {
        return res.status(400).json({ success: false, error: "dataType (or data_type) and payload are required." });
      }

      const recordId = "rec_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12);
      const payloadEnc = encrypt(payload);
      const hmacTag = blindIndex(JSON.stringify(payload));
      const now = new Date().toISOString();

      const newRecord = {
        tenant_id: tenantId,
        record_id: recordId,
        user_id: userId,
        data_type: dataType,
        payload_enc: payloadEnc,
        hmac_tag: hmacTag,
        created_at: now,
        updated_at: now
      };

      await sheets.insert("Data", newRecord);

      return res.status(201).json({
        success: true,
        record_id: recordId,
        created_at: now
      });
    }

    // DELETE: Delete record
    if (req.method === "DELETE") {
      const { recordId } = req.query || {};
      if (!recordId) {
        return res.status(400).json({ success: false, error: "recordId is required for deletion." });
      }

      const query = { record_id: recordId };
      if (!isAdmin) {
        query.user_id = userId;
      }

      const deletedCount = await sheets.deleteRecords("Data", tenantId, query);
      return res.status(200).json({ success: true, deletedCount });
    }

    return res.status(405).json({ success: false, error: "Method not allowed." });
  } catch (err) {
    console.error("Data API Error:", err);
    return res.status(500).json({ success: false, error: "Unable to process data request. Please try again later." });
  }
};
