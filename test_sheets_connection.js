const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });
const sheets = require("./lib/sheetsClient");

async function checkHealth() {
  try {
    const res = await sheets.ping();
    console.log("Database ping result:", res);
  } catch (err) {
    console.error("Health check error:", err.message);
  }
}

checkHealth();
