const { resolveTenantId } = require("../../lib/tenant");
const {
  verifyMetaSignature,
  fetchInstagramUserProfile,
  recordEngagementEvent
} = require("../../lib/instagramHelpers");

/**
 * Read raw request body string if available (for Meta X-Hub-Signature-256 verification).
 */
async function readRawBodyIfReadable(req) {
  if (typeof req.rawBody === "string") return req.rawBody;
  if (Buffer.isBuffer(req.body)) return req.body.toString("utf8");
  if (typeof req.body === "string") return req.body;

  if (req.readable && typeof req.on === "function") {
    return new Promise((resolve, reject) => {
      let data = "";
      req.on("data", chunk => {
        data += chunk;
      });
      req.on("end", () => resolve(data));
      req.on("error", reject);
    });
  }
  return "";
}

module.exports = async function handler(req, res) {
  // 1. GET: Meta Webhook Verification Handshake
  if (req.method === "GET") {
    const mode = req.query && req.query["hub.mode"];
    const token = req.query && req.query["hub.verify_token"];
    const challenge = req.query && req.query["hub.challenge"];
    const expectedToken = process.env.META_VERIFY_TOKEN;

    if (!expectedToken) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify({ success: false, error: "META_VERIFY_TOKEN is not configured." }));
    }

    if (mode === "subscribe" && token === expectedToken) {
      res.statusCode = 200;
      res.setHeader("Content-Type", "text/plain");
      return res.end(String(challenge || ""));
    }

    res.statusCode = 403;
    res.setHeader("Content-Type", "text/plain");
    return res.end("Forbidden");
  }

  // 2. POST: Incoming Instagram Webhook Events
  if (req.method === "POST") {
    try {
      const rawBody = await readRawBodyIfReadable(req);
      let body = req.body;
      if ((!body || typeof body === "string" || Buffer.isBuffer(body)) && rawBody) {
        try {
          body = JSON.parse(rawBody);
        } catch (e) {
          body = {};
        }
      }

      const appSecret = process.env.META_APP_SECRET;
      const sigHeader = req.headers["x-hub-signature-256"];
      if (appSecret && rawBody) {
        const validSig = verifyMetaSignature(rawBody, sigHeader, appSecret);
        if (!validSig) {
          res.statusCode = 401;
          res.setHeader("Content-Type", "application/json");
          return res.end(JSON.stringify({ success: false, error: "Invalid webhook signature." }));
        }
      }

      if (!body || body.object !== "instagram" || !Array.isArray(body.entry)) {
        res.statusCode = 404;
        res.setHeader("Content-Type", "text/plain");
        return res.end("Not an Instagram event");
      }

      const tenantId = resolveTenantId(req);
      const processed = [];

      for (const entry of body.entry) {
        const entryTime = entry.time ? new Date(Number(entry.time) * 1000).toISOString() : new Date().toISOString();

        // A. Direct Messages & Story Replies
        if (Array.isArray(entry.messaging)) {
          for (const msgEvent of entry.messaging) {
            if (!msgEvent.sender || !msgEvent.sender.id) continue;
            // Ignore echo messages sent by our own business account
            if (msgEvent.message && msgEvent.message.is_echo) continue;

            const igsid = String(msgEvent.sender.id);
            const profile = await fetchInstagramUserProfile(igsid, tenantId);

            const logged = await recordEngagementEvent(tenantId, {
              event_type: "message",
              igsid,
              ig_username: profile && profile.username ? profile.username : "",
              text: msgEvent.message && msgEvent.message.text ? msgEvent.message.text : "[Non-text DM]",
              is_following: profile && typeof profile.is_user_follow_business === "boolean"
                ? profile.is_user_follow_business
                : undefined,
              timestamp: msgEvent.timestamp
                ? new Date(Number(msgEvent.timestamp)).toISOString()
                : entryTime
            });
            processed.push(logged);
          }
        }

        // B. Comments & Mentions
        if (Array.isArray(entry.changes)) {
          for (const change of entry.changes) {
            const val = change && change.value ? change.value : {};

            if (change.field === "comments") {
              const from = val.from || {};
              const logged = await recordEngagementEvent(tenantId, {
                event_type: "comment",
                ig_username: from.username || "",
                ig_from_id: from.id ? String(from.id) : "",
                media_id: val.media && val.media.id ? String(val.media.id) : "",
                comment_id: val.id ? String(val.id) : "",
                text: val.text || "",
                timestamp: entryTime
              });
              processed.push(logged);
            } else if (change.field === "mentions") {
              const logged = await recordEngagementEvent(tenantId, {
                event_type: "mention",
                ig_username: val.username || "",
                media_id: val.media_id ? String(val.media_id) : "",
                comment_id: val.comment_id ? String(val.comment_id) : "",
                text: "[Story / Media Mention]",
                timestamp: entryTime
              });
              processed.push(logged);
            }
          }
        }
      }

      res.statusCode = 200;
      res.setHeader("Content-Type", "text/plain");
      return res.end("EVENT_RECEIVED");
    } catch (err) {
      console.error("Instagram Webhook Error:", err);
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify({ success: false, error: err.message }));
    }
  }

  res.statusCode = 405;
  res.setHeader("Content-Type", "application/json");
  return res.end(JSON.stringify({ success: false, error: "Method not allowed." }));
};
