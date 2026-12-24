const express = require("express");
const path = require("path");
const { getStore } = require("./store");

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const CONTROL_RE = /[\u0000-\u001F\u007F]/;

// Restricted CORS: only origins in the allowlist get an ACAO header.
// The allowlist comes from CORS_ALLOWED_ORIGINS (comma-separated) in
// production, or is injected explicitly by tests. No wildcard.
function corsMiddleware(allowedOrigins) {
  const set = new Set((allowedOrigins || []).filter(Boolean));
  return (req, res, next) => {
    const origin = req.headers.origin;
    if (origin && set.has(origin)) {
      res.set("Access-Control-Allow-Origin", origin);
      res.set("Vary", "Origin");
      res.set("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
      res.set("Access-Control-Allow-Headers", "Content-Type");
      res.set("Access-Control-Max-Age", "600");
    }
    if (req.method === "OPTIONS") {
      // Preflight from a non-allowed origin is rejected.
      if (origin && !set.has(origin)) return res.sendStatus(403);
      return res.sendStatus(204);
    }
    next();
  };
}

function readCorsOriginsFromEnv() {
  return String(process.env.CORS_ALLOWED_ORIGINS || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

// Build a fresh app bound to an injected store. Tests pass a fake-backed
// store; production uses getStore(). CORS origins are injectable too.
function createApp(store, opts) {
  if (!store || typeof store.getPrograms !== "function") {
    throw new Error("createApp requires a store");
  }
  const app = express();
  app.use(express.json({ limit: "32kb" }));
  const origins =
    opts && opts.corsAllowedOrigins != null
      ? opts.corsAllowedOrigins
      : readCorsOriginsFromEnv();
  app.use(corsMiddleware(origins));

  // Health check (no store dependency).
  app.get("/health", (req, res) =>
    res.json({ status: "ok", time: new Date().toISOString() })
  );

  // Public read endpoints.
  app.get("/api/programs", async (req, res) => {
    try {
      res.json(await store.getPrograms());
    } catch (e) {
      logStorageError("programs", e);
      return res.status(502).json({ error: "storage unavailable" });
    }
  });
  app.get("/api/artists", async (req, res) => {
    try {
      res.json(await store.getArtists());
    } catch (e) {
      logStorageError("artists", e);
      return res.status(502).json({ error: "storage unavailable" });
    }
  });
  app.get("/api/schedule", async (req, res) => {
    try {
      res.json(await store.getSchedule());
    } catch (e) {
      logStorageError("schedule", e);
      return res.status(502).json({ error: "storage unavailable" });
    }
  });
  app.get("/api/stats", async (req, res) => {
    try {
      const [registered, clicks] = await Promise.all([
        store.getRegistrationCount(),
        store.getClickCounts(),
      ]);
      res.json({ registered, clicks });
    } catch (e) {
      logStorageError("stats", e);
      return res.status(502).json({ error: "storage unavailable" });
    }
  });

  // Program click tracking. Validates program_id; 404 for unknown program.
  app.post("/api/clicks", async (req, res) => {
    const { program_id } = req.body || {};
    const pid = String(program_id || "").trim();
    if (!pid || pid.length > 64 || CONTROL_RE.test(pid)) {
      return res.status(400).json({ error: "invalid program_id" });
    }
    try {
      const clicks = await store.addClick(pid);
      if (clicks === null) return res.status(404).json({ error: "program not found" });
      res.json({ ok: true, clicks });
    } catch (e) {
      logStorageError("clicks", e);
      return res.status(502).json({ error: "storage unavailable" });
    }
  });

  // Pre-registration. PII is validated, sent to the store, and never echoed
  // back. Errors are logged without PII.
  app.post("/api/registrations", async (req, res) => {
    const { name, email, phone, party_size, preferred_day_id } = req.body || {};

    const n = String(name || "").trim();
    if (!n || n.length > 100 || CONTROL_RE.test(n)) {
      return res.status(400).json({ error: "invalid name" });
    }
    const e = String(email || "").trim();
    if (!e || e.length > 254 || !EMAIL_RE.test(e)) {
      return res.status(400).json({ error: "invalid email" });
    }
    const p =
      phone == null || phone === ""
        ? null
        : String(phone).trim();
    if (p && (p.length > 20 || !/^[0-9+()\-\s]+$/.test(p))) {
      return res.status(400).json({ error: "invalid phone" });
    }
    let ps;
    if (party_size == null) {
      ps = 1;
    } else {
      ps = Number(party_size);
      if (!Number.isInteger(ps)) return res.status(400).json({ error: "invalid party_size" });
      ps = Math.max(1, Math.min(10, ps));
    }
    const pd =
      preferred_day_id == null ? null : String(preferred_day_id).trim() || null;
    if (pd && (pd.length > 64 || CONTROL_RE.test(pd))) {
      return res.status(400).json({ error: "invalid preferred_day_id" });
    }

    try {
      const result = await store.addRegistration({
        name: n,
        email: e,
        phone: p,
        party_size: ps,
        preferred_day_id: pd,
      });
      if (result.duplicate) return res.status(409).json({ error: "already registered" });
      // Only a non-PII identifier is returned.
      return res.json({ ok: true, id: result.id });
    } catch (e) {
      logStorageError("registrations", e);
      return res.status(502).json({ error: "storage unavailable" });
    }
  });

  // Minimal frontend client (separate from the deployed site).
  app.use(express.static(path.join(__dirname, "public")));

  return app;
}

// Log only non-PII metadata: endpoint label + error name/status/resource.
// Never logs URLs, keys, or request/response bodies.
function logStorageError(label, e) {
  const status = e && e.status ? " status=" + e.status : "";
  const resource = e && e.resource ? " resource=" + e.resource : "";
  console.error("[storage] " + label + " " + (e && e.name ? e.name : "Error") + status + resource);
}

// Lazy default app so requiring this module never constructs the store
// (and thus never reads env secrets at import time).
let _app;
function defaultApp() {
  if (!_app) _app = createApp(getStore());
  return _app;
}

// Production (Render) binds all interfaces by default (host undefined).
// Tests pass host "127.0.0.1" to bind loopback only.
function start(port, host) {
  const p =
    port != null
      ? Number(port)
      : Number(process.env.PORT) || 3000;
  const args = [p];
  if (host) args.push(host);
  args.push(() => console.log("festival server listening on :" + p + (host ? " (" + host + ")" : "")));
  return defaultApp().listen(...args);
}

if (require.main === module) start();

module.exports = { createApp, defaultApp, start, corsMiddleware, getStore };
