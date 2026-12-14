const { requireAuth } = require("../../lib/catalogHelpers");
const { saveOAuthToken, getOAuthStatus } = require("../../lib/instagramHelpers");

module.exports = async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-tenant-id");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const session = requireAuth(req);
  if (!session) {
    return res.status(401).json({ success: false, error: "Authentication required." });
  }

  const isAdmin = session.role === "admin" || session.role === "tenant_admin";
  if (!isAdmin) {
    return res.status(403).json({ success: false, error: "Admin access required." });
  }

  const tenantId = session.tenant_id;
  const appId = process.env.META_APP_ID || "1697039875477999";
  const configId = process.env.META_UNIFIED_CONFIG_ID || "1930207441684478";
  const version = process.env.IG_GRAPH_API_VERSION || "v27.0";

  try {
    // GET: Return OAuth connection status and non-secret app config for the admin UI
    if (req.method === "GET") {
      const status = await getOAuthStatus(tenantId);
      return res.status(200).json({
        success: true,
        app_id: appId,
        config_id: configId,
        has_app_secret: Boolean(process.env.META_APP_SECRET),
        connected: status.connected,
        connected_at: status.connected_at,
        accounts: status.accounts,
        token_source: status.token_source
      });
    }

    // POST: Exchange Meta Unified Login authorization code for access token
    if (req.method === "POST") {
      const { code, redirect_uri } = req.body || {};
      if (!code || !redirect_uri) {
        return res.status(400).json({
          success: false,
          error: "Authorization code and redirect_uri are required."
        });
      }

      const appSecret = process.env.META_APP_SECRET;
      if (!appSecret) {
        return res.status(500).json({
          success: false,
          error: "META_APP_SECRET is not configured in server environment variables."
        });
      }

      const tokenUrl =
        `https://graph.facebook.com/${encodeURIComponent(version)}/oauth/access_token` +
        `?client_id=${encodeURIComponent(appId)}` +
        `&client_secret=${encodeURIComponent(appSecret)}` +
        `&redirect_uri=${encodeURIComponent(redirect_uri)}` +
        `&code=${encodeURIComponent(code)}`;

      const tokenResp = await fetch(tokenUrl);
      const tokenData = await tokenResp.json();

      if (!tokenResp.ok || !tokenData.access_token) {
        return res.status(400).json({
          success: false,
          error: (tokenData.error && tokenData.error.message) || "Failed to exchange authorization code with Meta."
        });
      }

      // Inspect connected Facebook Pages & Instagram Business accounts
      let accounts = [];
      try {
        const acctUrl =
          `https://graph.facebook.com/${encodeURIComponent(version)}/me/accounts` +
          `?fields=id,name,instagram_business_account{id,username,name}` +
          `&access_token=${encodeURIComponent(tokenData.access_token)}`;
        const acctResp = await fetch(acctUrl);
        if (acctResp.ok) {
          const acctJson = await acctResp.json();
          if (Array.isArray(acctJson.data)) {
            accounts = acctJson.data.map(p => ({
              page_id: p.id,
              page_name: p.name,
              ig_id: p.instagram_business_account ? p.instagram_business_account.id : "",
              ig_username: p.instagram_business_account ? p.instagram_business_account.username : ""
            }));
          }
        }
      } catch (e) {
        console.warn("Connected account inspection warning:", e.message);
      }

      await saveOAuthToken(tenantId, {
        access_token: tokenData.access_token,
        token_type: tokenData.token_type || "bearer",
        expires_in: tokenData.expires_in || null,
        accounts
      });

      return res.status(200).json({
        success: true,
        accounts,
        token_type: tokenData.token_type || "bearer",
        expires_in: tokenData.expires_in || null
      });
    }

    return res.status(405).json({ success: false, error: "Method not allowed." });
  } catch (err) {
    console.error("Instagram OAuth Error:", err);
    return res.status(500).json({ success: false, error: err.message });
  }
};
