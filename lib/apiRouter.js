const url = require("url");

const routes = {
  "/api/auth/register": require("../handlers/auth/register"),
  "/api/auth/login": require("../handlers/auth/login"),
  "/api/auth/google": require("../handlers/auth/google"),
  "/api/auth/me": require("../handlers/auth/me"),
  "/api/data": require("../handlers/data/index"),
  "/api/tenant": require("../handlers/tenant/index"),
  "/api/catalog/categories": require("../handlers/catalog/categories"),
  "/api/catalog/products": require("../handlers/catalog/products"),
  "/api/catalog/media": require("../handlers/catalog/media"),
  "/api/catalog/bulk": require("../handlers/catalog/bulk"),
  "/api/navigation/menu": require("../handlers/navigation/menu"),
  "/api/utilities": require("../handlers/utilities/index"),
  "/api/instagram/webhook": require("../handlers/instagram/webhook"),
  "/api/instagram/clients": require("../handlers/instagram/clients"),
  "/api/instagram/oauth": require("../handlers/instagram/oauth"),
  "/api/calendar/gallery": require("../handlers/calendar/gallery")
};

function attachResponseHelpers(res) {
  if (typeof res.status !== "function") {
    res.status = function (code) {
      this.statusCode = code;
      return this;
    };
  }
  if (typeof res.json !== "function") {
    res.json = function (data) {
      this.setHeader("Content-Type", "application/json");
      this.end(JSON.stringify(data));
    };
  }
}

function resolveApiPath(req) {
  const parsedUrl = url.parse(req.url || "/", true);
  if (!req.query) {
    req.query = parsedUrl.query;
  }

  let pathname = (parsedUrl.pathname || "/").replace(/\/+$/, "") || "/";

  // Handle Vercel rewrite fallback if pathname arrives as /api/index with route query param
  if ((pathname === "/api/index" || pathname === "/api") && req.query && req.query.__route) {
    const sub = String(req.query.__route).replace(/^\/+|\/+$/g, "");
    pathname = sub ? `/api/${sub}` : "/api";
  }

  return pathname;
}

async function dispatchApi(req, res) {
  attachResponseHelpers(res);
  const pathname = resolveApiPath(req);
  const apiHandler = routes[pathname];

  if (!apiHandler) {
    return res.status(404).json({ success: false, error: `API route not found: ${pathname}` });
  }

  try {
    return await apiHandler(req, res);
  } catch (err) {
    console.error("API Handler Error:", err);
    return res.status(500).json({ success: false, error: err.message || "Internal server error" });
  }
}

module.exports = {
  routes,
  attachResponseHelpers,
  dispatchApi
};
