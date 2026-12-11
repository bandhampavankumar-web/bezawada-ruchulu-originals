const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const http = require("http");
const fs = require("fs");
const url = require("url");

const PORT = process.env.PORT || 3000;

// API routes mapping
const routes = {
  "/api/auth/register": require("./api/auth/register"),
  "/api/auth/login": require("./api/auth/login"),
  "/api/auth/google": require("./api/auth/google"),
  "/api/auth/me": require("./api/auth/me"),
  "/api/data": require("./api/data/index"),
  "/api/tenant": require("./api/tenant/index"),
  "/api/catalog/categories": require("./api/catalog/categories"),
  "/api/catalog/products": require("./api/catalog/products"),
  "/api/catalog/media": require("./api/catalog/media"),
  "/api/catalog/bulk": require("./api/catalog/bulk"),
  "/api/navigation/menu": require("./api/navigation/menu"),
  "/api/utilities": require("./api/utilities/index"),
  "/api/instagram/webhook": require("./api/instagram/webhook"),
  "/api/instagram/clients": require("./api/instagram/clients")
};

const MIME_TYPES = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml"
};

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;

  // Add query to req
  req.query = parsedUrl.query;

  // Check if API route matches
  const apiHandler = routes[pathname];
  if (apiHandler) {
    let bodyData = "";
    req.on("data", chunk => {
      bodyData += chunk;
    });

    req.on("end", () => {
      req.rawBody = bodyData;
      if (bodyData) {
        try {
          req.body = JSON.parse(bodyData);
        } catch (e) {
          req.body = bodyData;
        }
      } else {
        req.body = {};
      }

      // Add express-like res.status().json() helpers
      res.status = function(code) {
        this.statusCode = code;
        return this;
      };
      res.json = function(data) {
        this.setHeader("Content-Type", "application/json");
        this.end(JSON.stringify(data));
      };

      try {
        apiHandler(req, res);
      } catch (err) {
        console.error("Handler error:", err);
        res.status(500).json({ success: false, error: err.message });
      }
    });
    return;
  }

  // Serve static files
  let filePath = path.join(__dirname, pathname === "/" ? "index.html" : pathname);
  const ext = path.extname(filePath).toLowerCase();

  fs.stat(filePath, (err, stats) => {
    if (err || !stats.isFile()) {
      res.statusCode = 404;
      res.setHeader("Content-Type", "text/plain");
      res.end("404 Not Found");
      return;
    }

    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    res.statusCode = 200;
    res.setHeader("Content-Type", contentType);
    fs.createReadStream(filePath).pipe(res);
  });
});

server.listen(PORT, () => {
  console.log(`\n======================================================`);
  console.log(`  BRO Platform Local Server running at http://localhost:${PORT}`);
  console.log(`  - Static frontend: http://localhost:${PORT}/index.html`);
  console.log(`  - Register API:   POST http://localhost:${PORT}/api/auth/register`);
  console.log(`  - Login API:      POST http://localhost:${PORT}/api/auth/login`);
  console.log(`  - Google Auth:    POST http://localhost:${PORT}/api/auth/google`);
  console.log(`  - Protected Me:   GET  http://localhost:${PORT}/api/auth/me`);
  console.log(`  - Encrypted Data: /api/data`);
  console.log(`======================================================\n`);
});
