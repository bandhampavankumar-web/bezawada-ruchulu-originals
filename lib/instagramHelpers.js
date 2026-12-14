const crypto = require("crypto");
const { encrypt, decrypt, blindIndex } = require("./crypto");
const sheets = require("./sheetsClient");

const DATA_TYPE_CLIENT_MAP = "ig_client_map";
const DATA_TYPE_ENGAGEMENT = "ig_engagement";
const DATA_TYPE_OAUTH_CONFIG = "ig_oauth_config";

/**
 * Normalize an Instagram handle (strip leading @, trim, lowercase).
 */
function normalizeIgUsername(username) {
  return String(username || "")
    .trim()
    .replace(/^@+/, "")
    .toLowerCase();
}

/**
 * Normalize a phone number to digits (prefix 91 for 10-digit Indian numbers).
 */
function normalizePhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 10) {
    return "91" + digits;
  }
  return digits;
}

function igUsernameTag(username) {
  const norm = normalizeIgUsername(username);
  return norm ? blindIndex("ig_user:" + norm) : "";
}

function phoneUserKey(phone) {
  const norm = normalizePhone(phone);
  return norm ? blindIndex("ig_phone:" + norm) : "";
}

/**
 * Verify Meta webhook X-Hub-Signature-256 header using META_APP_SECRET.
 */
function verifyMetaSignature(rawBody, signatureHeader, appSecret) {
  if (!appSecret) return true; // Skip only when secret is not configured (local dev)
  if (!signatureHeader || typeof signatureHeader !== "string") return false;
  if (!rawBody) return false;

  const expected =
    "sha256=" +
    crypto
      .createHmac("sha256", appSecret)
      .update(rawBody, "utf8")
      .digest("hex");

  const sigBuf = Buffer.from(signatureHeader, "utf8");
  const expBuf = Buffer.from(expected, "utf8");
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

/**
 * Save encrypted Meta Unified Login access token for a tenant.
 */
async function saveOAuthToken(tenantId, { access_token, token_type, expires_in, accounts }) {
  const now = new Date().toISOString();
  const payload = {
    access_token,
    token_type: token_type || "bearer",
    expires_in: expires_in || null,
    accounts: Array.isArray(accounts) ? accounts : [],
    connected_at: now
  };
  const payloadEnc = encrypt(payload);
  const existing = await sheets.findOne("Data", tenantId, { data_type: DATA_TYPE_OAUTH_CONFIG });

  if (existing) {
    await sheets.update("Data", tenantId, { record_id: existing.record_id }, {
      payload_enc: payloadEnc,
      updated_at: now
    });
    return;
  }

  await sheets.insert("Data", {
    tenant_id: tenantId,
    record_id: "igo_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12),
    user_id: "meta_oauth",
    data_type: DATA_TYPE_OAUTH_CONFIG,
    payload_enc: payloadEnc,
    hmac_tag: blindIndex("ig_oauth:" + tenantId),
    created_at: now,
    updated_at: now
  });
}

/**
 * Get non-secret OAuth connection status for a tenant.
 */
async function getOAuthStatus(tenantId) {
  if (process.env.IG_ACCESS_TOKEN) {
    return {
      connected: true,
      connected_at: "",
      accounts: [],
      token_source: "environment"
    };
  }
  const existing = await sheets.findOne("Data", tenantId, { data_type: DATA_TYPE_OAUTH_CONFIG });
  const payload = existing ? safeDecryptPayload(existing.payload_enc) : null;
  if (payload && payload.access_token) {
    return {
      connected: true,
      connected_at: payload.connected_at || existing.updated_at || "",
      accounts: payload.accounts || [],
      token_source: "oauth_stored"
    };
  }
  return { connected: false, connected_at: "", accounts: [], token_source: "none" };
}

/**
 * Resolve Instagram access token (prefers env var, falls back to encrypted OAuth token).
 */
async function getInstagramAccessToken(tenantId) {
  if (process.env.IG_ACCESS_TOKEN) {
    return process.env.IG_ACCESS_TOKEN;
  }
  if (!tenantId) return "";
  try {
    const existing = await sheets.findOne("Data", tenantId, { data_type: DATA_TYPE_OAUTH_CONFIG });
    const payload = existing ? safeDecryptPayload(existing.payload_enc) : null;
    return (payload && payload.access_token) || "";
  } catch (e) {
    return "";
  }
}

/**
 * Query Instagram Messaging User Profile API for an IGSID (available after DM consent).
 * Returns { username, name, follower_count, is_user_follow_business } or null.
 */
async function fetchInstagramUserProfile(igsid, tenantId) {
  const accessToken = await getInstagramAccessToken(tenantId);
  const version = process.env.IG_GRAPH_API_VERSION || "v27.0";
  if (!accessToken || !igsid) {
    return null;
  }

  // Unified Login / System-User tokens (EAA...) use graph.facebook.com; Instagram Login tokens (IG...) use graph.instagram.com
  const baseHost = accessToken.trim().startsWith("IG")
    ? "https://graph.instagram.com"
    : "https://graph.facebook.com";

  const url =
    `${baseHost}/${encodeURIComponent(version)}/${encodeURIComponent(igsid)}` +
    `?fields=name,username,follower_count,is_user_follow_business` +
    `&access_token=${encodeURIComponent(accessToken)}`;

  try {
    const resp = await fetch(url);
    if (!resp.ok) {
      const errText = await resp.text();
      console.warn("Instagram profile lookup failed:", resp.status, errText);
      return null;
    }
    return await resp.json();
  } catch (err) {
    console.warn("Instagram profile fetch error:", err.message);
    return null;
  }
}

function safeDecryptPayload(raw) {
  if (!raw) return null;
  try {
    return decrypt(raw);
  } catch (e) {
    return null;
  }
}

/**
 * Find an existing mapped client record in Data table by Instagram username, IGSID, or comment from.id.
 */
async function findMappedClient(tenantId, { ig_username, igsid, ig_from_id, phone } = {}) {
  const normUser = normalizeIgUsername(ig_username);
  const tag = normUser ? igUsernameTag(normUser) : "";
  const phoneKey = phone ? phoneUserKey(phone) : "";

  if (tag) {
    const byTag = await sheets.findOne("Data", tenantId, {
      data_type: DATA_TYPE_CLIENT_MAP,
      hmac_tag: tag
    });
    if (byTag) {
      return { row: byTag, payload: safeDecryptPayload(byTag.payload_enc) || {} };
    }
  }

  if (phoneKey) {
    const byPhone = await sheets.findOne("Data", tenantId, {
      data_type: DATA_TYPE_CLIENT_MAP,
      user_id: phoneKey
    });
    if (byPhone) {
      return { row: byPhone, payload: safeDecryptPayload(byPhone.payload_enc) || {} };
    }
  }

  if (igsid || ig_from_id) {
    const allMaps = await sheets.findMany("Data", tenantId, { data_type: DATA_TYPE_CLIENT_MAP }, 500);
    for (const row of allMaps) {
      const payload = safeDecryptPayload(row.payload_enc);
      if (!payload) continue;
      if (igsid && payload.igsid && String(payload.igsid) === String(igsid)) {
        return { row, payload };
      }
      if (ig_from_id && payload.ig_from_id && String(payload.ig_from_id) === String(ig_from_id)) {
        return { row, payload };
      }
    }
  }

  return null;
}

/**
 * Create or update a Client Phone <-> Instagram handle mapping in Data table.
 */
async function upsertClientMapping(tenantId, input) {
  const normUser = normalizeIgUsername(input.ig_username);
  const normPhone = normalizePhone(input.phone);

  const existing = await findMappedClient(tenantId, {
    ig_username: normUser,
    igsid: input.igsid,
    ig_from_id: input.ig_from_id,
    phone: normPhone
  });

  const now = new Date().toISOString();
  const prev = existing ? existing.payload : {};

  const merged = {
    phone: normPhone || prev.phone || "",
    phone_display: input.phone ? String(input.phone).trim() : (prev.phone_display || normPhone || ""),
    ig_username: normUser || prev.ig_username || "",
    name: input.name !== undefined ? String(input.name).trim() : (prev.name || ""),
    notes: input.notes !== undefined ? String(input.notes).trim() : (prev.notes || ""),
    igsid: input.igsid ? String(input.igsid) : (prev.igsid || ""),
    ig_from_id: input.ig_from_id ? String(input.ig_from_id) : (prev.ig_from_id || ""),
    is_following: input.is_following !== undefined ? input.is_following : (prev.is_following !== undefined ? prev.is_following : null),
    follow_checked_at: input.follow_checked_at || prev.follow_checked_at || "",
    comment_count: (Number(prev.comment_count) || 0) + (input.incrementComment ? 1 : 0),
    dm_count: (Number(prev.dm_count) || 0) + (input.incrementDm ? 1 : 0),
    mention_count: (Number(prev.mention_count) || 0) + (input.incrementMention ? 1 : 0),
    last_event_at: input.last_event_at || prev.last_event_at || ""
  };

  const payloadEnc = encrypt(merged);
  const hmacTag = igUsernameTag(merged.ig_username);
  const userKey = phoneUserKey(merged.phone) || "unlinked_phone";

  if (existing) {
    await sheets.update("Data", tenantId, { record_id: existing.row.record_id }, {
      user_id: userKey,
      payload_enc: payloadEnc,
      hmac_tag: hmacTag,
      updated_at: now
    });
    return { record_id: existing.row.record_id, ...merged, updated_at: now };
  }

  const recordId = "igc_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  await sheets.insert("Data", {
    tenant_id: tenantId,
    record_id: recordId,
    user_id: userKey,
    data_type: DATA_TYPE_CLIENT_MAP,
    payload_enc: payloadEnc,
    hmac_tag: hmacTag,
    created_at: now,
    updated_at: now
  });

  return { record_id: recordId, ...merged, created_at: now, updated_at: now };
}

/**
 * Record an incoming Instagram engagement event and update any matched client mapping.
 */
async function recordEngagementEvent(tenantId, event) {
  const now = event.timestamp || new Date().toISOString();
  const normUser = normalizeIgUsername(event.ig_username);

  const matched = await findMappedClient(tenantId, {
    ig_username: normUser,
    igsid: event.igsid,
    ig_from_id: event.ig_from_id
  });

  let clientRecordId = "unmapped";
  let matchedPhone = "";
  let matchedName = "";

  if (matched) {
    const updated = await upsertClientMapping(tenantId, {
      phone: matched.payload.phone,
      ig_username: normUser || matched.payload.ig_username,
      igsid: event.igsid,
      ig_from_id: event.ig_from_id,
      is_following: event.is_following !== undefined ? event.is_following : matched.payload.is_following,
      follow_checked_at: event.is_following !== undefined ? now : matched.payload.follow_checked_at,
      incrementComment: event.event_type === "comment",
      incrementDm: event.event_type === "message",
      incrementMention: event.event_type === "mention",
      last_event_at: now
    });
    clientRecordId = updated.record_id;
    matchedPhone = updated.phone_display || updated.phone || "";
    matchedName = updated.name || "";
  }

  const eventPayload = {
    event_type: event.event_type,
    ig_username: normUser,
    ig_from_id: event.ig_from_id || "",
    igsid: event.igsid || "",
    matched_phone: matchedPhone,
    matched_name: matchedName,
    media_id: event.media_id || "",
    comment_id: event.comment_id || "",
    text: event.text || "",
    is_following: event.is_following !== undefined ? event.is_following : null,
    timestamp: now
  };

  const recordId = "ige_" + crypto.randomUUID().replace(/-/g, "").slice(0, 12);
  await sheets.insert("Data", {
    tenant_id: tenantId,
    record_id: recordId,
    user_id: clientRecordId,
    data_type: DATA_TYPE_ENGAGEMENT,
    payload_enc: encrypt(eventPayload),
    hmac_tag: igUsernameTag(normUser) || (event.igsid ? blindIndex("igsid:" + event.igsid) : ""),
    created_at: now,
    updated_at: now
  });

  return { record_id: recordId, matched: Boolean(matched), ...eventPayload };
}

/**
 * List all mapped clients and recent engagement events for admin dashboard.
 */
async function listMappingsAndEvents(tenantId, eventLimit = 100) {
  const [rawClients, rawEvents] = await Promise.all([
    sheets.findMany("Data", tenantId, { data_type: DATA_TYPE_CLIENT_MAP }, 500),
    sheets.findMany("Data", tenantId, { data_type: DATA_TYPE_ENGAGEMENT }, eventLimit)
  ]);

  const clients = rawClients
    .map(r => {
      const p = safeDecryptPayload(r.payload_enc);
      if (!p) return null;
      return {
        record_id: r.record_id,
        created_at: r.created_at,
        updated_at: r.updated_at,
        ...p
      };
    })
    .filter(Boolean)
    .sort((a, b) => String(b.updated_at || "").localeCompare(String(a.updated_at || "")));

  const events = rawEvents
    .map(r => {
      const p = safeDecryptPayload(r.payload_enc);
      if (!p) return null;
      return {
        record_id: r.record_id,
        client_record_id: r.user_id,
        created_at: r.created_at,
        ...p
      };
    })
    .filter(Boolean)
    .sort((a, b) => String(b.timestamp || b.created_at || "").localeCompare(String(a.timestamp || a.created_at || "")));

  return { clients, events };
}

module.exports = {
  DATA_TYPE_CLIENT_MAP,
  DATA_TYPE_ENGAGEMENT,
  DATA_TYPE_OAUTH_CONFIG,
  normalizeIgUsername,
  normalizePhone,
  verifyMetaSignature,
  saveOAuthToken,
  getOAuthStatus,
  getInstagramAccessToken,
  fetchInstagramUserProfile,
  findMappedClient,
  upsertClientMapping,
  recordEngagementEvent,
  listMappingsAndEvents
};
