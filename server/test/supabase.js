// Loopback test for the Supabase REST storage adapter.
//
// Constraints honored:
//  - All servers (fake PostgREST + Express apps) bind 127.0.0.1 on ephemeral
//    ports and are closed in finally (success or failure).
//  - Only FAKE values are used: fake URL (127.0.0.1), fake service key, fake
//    PII. No real DB, no real credentials, no external network.
//  - `fromEnv()` is never called (it would read real env). The store is built
//    via createSupabaseStore with explicit fake values.
//  - Failure-visibility: a store pointed at a 500 server must surface 502,
//    never silently fall back to in-memory data.
//  - NODE_ENV=production must reject STORAGE_BACKEND=mock.

const http = require("node:http");
const assert = require("node:assert/strict");
const { createApp } = require("../server.js");
const {
  createSupabaseStore,
  StorageConfigError,
  StorageError,
} = require("../store/supabase");
const { getStore } = require("../store");

// ===== Fake canned data (mirrors the demo shape; NOT real DB rows) =====
const PROGRAMS = [
  { id: "p1", tag: "음악", title: "메인 콘서트", description: "d1", illustration_key: "music", featured: false, sort_order: 1 },
  { id: "p2", tag: "예술", title: "미디어 아트 전시", description: "d2", illustration_key: "art", featured: true, sort_order: 2 },
  { id: "p3", tag: "미식", title: "푸드 마켓", description: "d3", illustration_key: "food", featured: false, sort_order: 3 },
];
const ARTISTS = [
  { id: "a1", name: "이클립스", genre: "ROCK", sort_order: 1 },
  { id: "a2", name: "루나", genre: "POP", sort_order: 2 },
  { id: "a3", name: "미드나잇", genre: "JAZZ", sort_order: 3 },
  { id: "a4", name: "오로라", genre: "EDM", sort_order: 4 },
  { id: "a5", name: "솔라", genre: "ACOUSTIC", sort_order: 5 },
  { id: "a6", name: "코스모스", genre: "HIPHOP", sort_order: 6 },
  { id: "a7", name: "스텔라", genre: "R&B", sort_order: 7 },
  { id: "a8", name: "네온", genre: "INDIE", sort_order: 8 },
];
const DAYS = [
  { id: "d1", day_label: "DAY 1", date_label: "6월 15일 (월)", sort_order: 1 },
  { id: "d2", day_label: "DAY 2", date_label: "6월 16일 (화)", sort_order: 2 },
  { id: "d3", day_label: "DAY 3", date_label: "6월 17일 (수)", sort_order: 3 },
  { id: "d4", day_label: "DAY 4", date_label: "6월 18일 (목)", sort_order: 4 },
];
const ITEMS = [
  { id: "i1", day_id: "d1", name: "축제 개막식", place: "메인 스테이지", stage: "MAIN", start_time: "14:00", sort_order: 1 },
  { id: "i2", day_id: "d1", name: "미디어 아트 전시 오픈", place: "아트존", stage: "ART", start_time: "15:00", sort_order: 2 },
  { id: "i3", day_id: "d1", name: "인디 밴드 공연", place: "서브 스테이지", stage: "SUB", start_time: "18:00", sort_order: 3 },
  { id: "i4", day_id: "d1", name: "개막 메인 콘서트", place: "메인 스테이지", stage: "MAIN", start_time: "20:00", sort_order: 4 },
  { id: "i5", day_id: "d2", name: "푸드 마켓 오픈", place: "푸드존", stage: "FOOD", start_time: "14:00", sort_order: 1 },
  { id: "i6", day_id: "d2", name: "가족 체험 프로그램", place: "체험존", stage: "FAMILY", start_time: "16:00", sort_order: 2 },
  { id: "i7", day_id: "d2", name: "재즈 나이트", place: "서브 스테이지", stage: "SUB", start_time: "19:00", sort_order: 3 },
  { id: "i8", day_id: "d2", name: "히트곡 라이브", place: "메인 스테이지", stage: "MAIN", start_time: "20:30", sort_order: 4 },
  { id: "i9", day_id: "d3", name: "아티스트 토크 콘서트", place: "아트존", stage: "ART", start_time: "14:00", sort_order: 1 },
  { id: "i10", day_id: "d3", name: "DJ 파티", place: "서브 스테이지", stage: "SUB", start_time: "17:00", sort_order: 2 },
  { id: "i11", day_id: "d3", name: "K-POP 스페셜 무대", place: "메인 스테이지", stage: "MAIN", start_time: "19:30", sort_order: 3 },
  { id: "i12", day_id: "d3", name: "야간 드론쇼", place: "한강 상공", stage: "SPECIAL", start_time: "21:00", sort_order: 4 },
  { id: "i13", day_id: "d4", name: "버스킹 공연", place: "잔디광장", stage: "SUB", start_time: "15:00", sort_order: 1 },
  { id: "i14", day_id: "d4", name: "푸드 마켓 마지막 날", place: "푸드존", stage: "FOOD", start_time: "18:00", sort_order: 2 },
  { id: "i15", day_id: "d4", name: "폐막 메인 콘서트", place: "메인 스테이지", stage: "MAIN", start_time: "20:00", sort_order: 3 },
  { id: "i16", day_id: "d4", name: "대형 불꽃놀이 피날레", place: "한강 상공", stage: "FINALE", start_time: "22:00", sort_order: 4 },
];

function listen(server, port, host) {
  return new Promise((resolve, reject) => {
    // `listen` returns the underlying http.Server (for app.listen too).
    const handle = server.listen(port, host);
    handle.once("error", reject);
    handle.once("listening", () => {
      handle.removeListener("error", reject);
      resolve(handle);
    });
  });
}
function close(server) {
  return new Promise((resolve) => server.close(resolve));
}
const stripEq = (v) => (v && v.startsWith("eq.") ? v.slice(3) : v);

// Fake PostgREST over loopback. Fake key is ignored (presence only).
function startPgMock() {
  const clicks = { p1: 0, p2: 0, p3: 0 };
  const seenEmails = new Set();
  let regSeq = 0;
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, "http://127.0.0.1");
    const parts = u.pathname.split("/").filter(Boolean);
    res.setHeader("Content-Type", "application/json");
    if (parts[0] !== "rest" || parts[1] !== "v1" || !parts[2]) {
      res.statusCode = 404;
      res.end("[]");
      return;
    }
    const table = parts[2];

    if (req.method === "GET") {
      if (table === "programs") {
        const id = stripEq(u.searchParams.get("id"));
        let rows = PROGRAMS.slice();
        if (id) rows = rows.filter((p) => p.id === id);
        const limit = Number(u.searchParams.get("limit") || 0);
        if (limit) rows = rows.slice(0, limit);
        res.end(JSON.stringify(rows));
        return;
      }
      if (table === "artists") { res.end(JSON.stringify(ARTISTS)); return; }
      if (table === "schedule_days") { res.end(JSON.stringify(DAYS)); return; }
      if (table === "schedule_items") { res.end(JSON.stringify(ITEMS)); return; }
      if (table === "registration_count") {
        res.end(JSON.stringify([{ registered: seenEmails.size }]));
        return;
      }
      if (table === "program_click_counts") {
        const pid = stripEq(u.searchParams.get("program_id"));
        let rows = Object.entries(clicks).map(([program_id, c]) => ({ program_id, clicks: c }));
        if (pid) rows = rows.filter((r) => r.program_id === pid);
        const limit = Number(u.searchParams.get("limit") || 0);
        if (limit) rows = rows.slice(0, limit);
        res.end(JSON.stringify(rows));
        return;
      }
      res.statusCode = 404;
      res.end("[]");
      return;
    }

    if (req.method === "POST") {
      let raw = "";
      for await (const chunk of req) raw += chunk;
      let body = {};
      try { body = JSON.parse(raw || "{}"); } catch (_) {}

      if (table === "program_clicks") {
        if (body.program_id && clicks.hasOwnProperty(body.program_id)) {
          clicks[body.program_id] += 1;
        }
        res.statusCode = 201;
        res.end(""); // return=minimal
        return;
      }
      if (table === "registrations") {
        const email = String(body.email || "").toLowerCase();
        if (seenEmails.has(email)) {
          res.statusCode = 409;
          res.end(JSON.stringify({ code: "23505", message: "duplicate" }));
          return;
        }
        seenEmails.add(email);
        regSeq += 1;
        res.statusCode = 201;
        res.end(JSON.stringify([{ id: "reg-" + regSeq, name: body.name, email: body.email }]));
        return;
      }
      res.statusCode = 404;
      res.end("[]");
      return;
    }

    res.statusCode = 405;
    res.end("[]");
  });
  return listen(server, 0, "127.0.0.1");
}

// Always returns 500 — used to prove failure surfaces (no memory fallback).
function startFailServer() {
  const server = http.createServer((req, res) => {
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify({ error: "internal" }));
  });
  return listen(server, 0, "127.0.0.1");
}

const results = [];
async function test(name, fn) {
  try {
    await fn();
    results.push({ name, pass: true });
  } catch (e) {
    results.push({ name, pass: false, err: e && e.message ? e.message : String(e) });
  }
}
async function getJSON(url, headers) {
  const r = await fetch(url, { headers });
  return { status: r.status, body: await r.json(), headers: r.headers };
}
async function postJSON(url, body, headers) {
  const r = await fetch(url, {
    method: "POST",
    headers: Object.assign({ "Content-Type": "application/json" }, headers || {}),
    body: JSON.stringify(body),
  });
  return { status: r.status, body: await r.json(), headers: r.headers };
}

async function main() {
  const pgServer = await startPgMock();
  const failServer = await startFailServer();
  const pgPort = pgServer.address().port;
  const failPort = failServer.address().port;

  const FAKE_URL = `http://127.0.0.1:${pgPort}`;
  const FAILE_URL = `http://127.0.0.1:${failPort}`;
  const FAKE_KEY = "fake-test-key-not-real";

  const store = createSupabaseStore({ url: FAKE_URL, serviceKey: FAKE_KEY });
  const app = createApp(store, { corsAllowedOrigins: ["http://allowed.test"] });
  const exServer = await listen(app, 0, "127.0.0.1");
  const PORT = exServer.address().port;
  const BASE = `http://127.0.0.1:${PORT}`;

  const failStore = createSupabaseStore({ url: FAILE_URL, serviceKey: FAKE_KEY });
  const failApp = createApp(failStore);
  const failExServer = await listen(failApp, 0, "127.0.0.1");
  const FAIL_PORT = failExServer.address().port;
  const FAIL_BASE = `http://127.0.0.1:${FAIL_PORT}`;

  const servers = [pgServer, failServer, exServer, failExServer];
  try {
    await test("GET /health → 200 ok", async () => {
      const { status, body } = await getJSON(`${BASE}/health`);
      assert.equal(status, 200);
      assert.equal(body.status, "ok");
    });

    await test("GET /api/programs → 3 items via Supabase adapter", async () => {
      const { status, body } = await getJSON(`${BASE}/api/programs`);
      assert.equal(status, 200);
      assert.equal(body.length, 3);
      assert.ok(body[0].illustration_key);
      assert.equal(body.find((p) => p.featured).illustration_key, "art");
    });

    await test("GET /api/artists → 8 items", async () => {
      const { body } = await getJSON(`${BASE}/api/artists`);
      assert.equal(body.length, 8);
    });

    await test("GET /api/schedule → 4 days, 16 items nested", async () => {
      const { body } = await getJSON(`${BASE}/api/schedule`);
      assert.equal(body.length, 4);
      const total = body.reduce((s, d) => s + d.items.length, 0);
      assert.equal(total, 16);
      assert.equal(body[0].items[0].start_time, "14:00");
    });

    await test("GET /api/stats → registered 0, clicks 3", async () => {
      const { body } = await getJSON(`${BASE}/api/stats`);
      assert.equal(body.registered, 0);
      assert.equal(body.clicks.length, 3);
    });

    await test("POST /api/clicks p1 → 200 clicks=1", async () => {
      const { status, body } = await postJSON(`${BASE}/api/clicks`, { program_id: "p1" });
      assert.equal(status, 200);
      assert.equal(body.clicks, 1);
    });

    await test("POST /api/clicks unknown program → 404", async () => {
      const { status } = await postJSON(`${BASE}/api/clicks`, { program_id: "nope" });
      assert.equal(status, 404);
    });

    await test("POST /api/registrations (fake PII) → 200 ok + id, no PII echoed", async () => {
      const { status, body } = await postJSON(`${BASE}/api/registrations`, {
        name: "가짜사용자",
        email: "fake-user@example.test",
        phone: "010-0000-0000",
        party_size: 2,
      });
      assert.equal(status, 200);
      assert.equal(body.ok, true);
      assert.ok(body.id);
      assert.ok(!body.name && !body.email && !body.phone, "PII must not be echoed");
    });

    await test("POST /api/registrations duplicate email → 409", async () => {
      const { status } = await postJSON(`${BASE}/api/registrations`, {
        name: "가짜사용자2",
        email: "fake-user@example.test",
      });
      assert.equal(status, 409);
    });

    await test("POST /api/registrations invalid email → 400", async () => {
      const { status } = await postJSON(`${BASE}/api/registrations`, {
        name: "x",
        email: "not-an-email",
      });
      assert.equal(status, 400);
    });

    await test("POST /api/registrations invalid party_size → 400", async () => {
      const { status } = await postJSON(`${BASE}/api/registrations`, {
        name: "y",
        email: "y@example.test",
        party_size: "bad",
      });
      assert.equal(status, 400);
    });

    await test("GET /api/stats after registration → registered 1", async () => {
      const { body } = await getJSON(`${BASE}/api/stats`);
      assert.equal(body.registered, 1);
    });

    await test("CORS: allowed origin receives ACAO header", async () => {
      const { headers } = await getJSON(`${BASE}/health`, { Origin: "http://allowed.test" });
      assert.equal(headers.get("access-control-allow-origin"), "http://allowed.test");
    });

    await test("CORS: non-allowed origin receives no ACAO header", async () => {
      const { headers } = await getJSON(`${BASE}/health`, { Origin: "http://evil.test" });
      assert.equal(headers.get("access-control-allow-origin"), null);
    });

    // ===== Failure visibility (no silent memory fallback) =====
    await test("createSupabaseStore without config → StorageConfigError", async () => {
      assert.throws(() => createSupabaseStore({}), StorageConfigError);
    });

    await test("store pointing at 500 server: getPrograms throws StorageError", async () => {
      await assert.rejects(() => failStore.getPrograms(), StorageError);
    });

    await test("Express + failing store: GET /api/programs → 502 (no fallback)", async () => {
      const { status, body } = await getJSON(`${FAIL_BASE}/api/programs`);
      assert.equal(status, 502);
      assert.equal(body.error, "storage unavailable");
      // Must not have leaked mock/in-memory data.
      assert.ok(!Array.isArray(body) && !body.length);
    });

    await test("Express + failing store: GET /api/stats → 502", async () => {
      const { status } = await getJSON(`${FAIL_BASE}/api/stats`);
      assert.equal(status, 502);
    });

    // ===== NODE_ENV=production rejects STORAGE_BACKEND=mock =====
    await test("NODE_ENV=production rejects STORAGE_BACKEND=mock", async () => {
      const savedNode = process.env.NODE_ENV;
      const savedBack = process.env.STORAGE_BACKEND;
      process.env.NODE_ENV = "production";
      process.env.STORAGE_BACKEND = "mock";
      try {
        assert.throws(() => getStore(), /not allowed when NODE_ENV=production/);
      } finally {
        if (savedNode === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = savedNode;
        if (savedBack === undefined) delete process.env.STORAGE_BACKEND;
        else process.env.STORAGE_BACKEND = savedBack;
      }
    });

    // Report
    const passed = results.filter((r) => r.pass).length;
    console.log("\n==== festival server supabase adapter tests (loopback, fake values) ====");
    results.forEach((r) =>
      console.log(`${r.pass ? "PASS" : "FAIL"}  ${r.name}${r.err ? "  [" + r.err + "]" : ""}`)
    );
    console.log(`\n${passed}/${results.length} passed`);
    process.exitCode = passed === results.length ? 0 : 1;
  } finally {
    await Promise.all(servers.map(close));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
