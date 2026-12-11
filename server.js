const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const http = require("http");
const fs = require("fs");
const url = require("url");
const { routes, attachResponseHelpers } = require("./lib/apiRouter");

const PORT = process.env.PORT || 3000;

const MIME_TYPES = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml"
};

const server = http.createServer((req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname.replace(/\/+$/, "") || "/";

  // Add query to req
  req.query = parsedUrl.query;

  // Check if API route matches
  const apiHandler = routes[pathname];
  if (apiHandler) {
    let bodyData = "";
    req.on("data", chunk => {
      bodyData += chunk;
    });

    req.on("end", async () => {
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

      attachResponseHelpers(res);

      try {
        await apiHandler(req, res);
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
