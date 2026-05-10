import { Database } from "bun:sqlite";
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));

const db = new Database("waitlist.db");

// Initialize table
db.query(`
  CREATE TABLE IF NOT EXISTS waitlist (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )
`).run();

const countAll = db.query<"count">("SELECT COUNT(*) as count FROM waitlist");
const checkEmail = db.query<"email">("SELECT email FROM waitlist WHERE email = ?");
const insertEmail = db.query("INSERT INTO waitlist (email) VALUES (?)");

const html = readFileSync(join(__dirname, "index.html"), "utf-8");

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

Bun.serve({
  port: 3000,
  async fetch(req) {
    const url = new URL(req.url);

    // Health / redirect
    if (url.pathname === "/" && req.method === "GET") {
      return new Response(html, {
        headers: { "content-type": "text/html" },
      });
    }

    // POST /api/join
    if (url.pathname === "/api/join" && req.method === "POST") {
      const body = await req.json();
      const email = (body?.email ?? "").toLowerCase().trim();

      if (!email || !emailRegex.test(email)) {
        return Response.json({ ok: false, error: "Please enter a valid email address." }, { status: 400 });
      }

      const existing = checkEmail.get(email);
      if (existing) {
        return Response.json({ ok: false, error: "You're already on the list!" }, { status: 409 });
      }

      insertEmail.run(email);
      const total = countAll.get();

      return Response.json({
        ok: true,
        message: "You're in! 🎉",
        count: total.count,
      });
    }

    // GET /api/count
    if (url.pathname === "/api/count" && req.method === "GET") {
      const total = countAll.get();
      return Response.json({ count: total.count });
    }

    return new Response("Not found", { status: 404 });
  },
});

console.log("Waitlist server running at http://localhost:3000");
