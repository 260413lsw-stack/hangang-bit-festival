// Frontend contract check: replays the API calls that festival/script.js
// makes (when window.HANGANG_API_BASE is set) against the mock-backed
// Express server on 127.0.0.1. Uses fake data only. Server is closed in
// finally.

// Mock backend (isolated); production (supabase) is never substituted.
process.env.STORAGE_BACKEND = "mock";
const assert = require("node:assert/strict");
const { start } = require("../server.js");

const results = [];
async function test(name, fn) {
  try {
    await fn();
    results.push({ name, pass: true });
  } catch (e) {
    results.push({ name, pass: false, err: e && e.message ? e.message : String(e) });
  }
}
async function getJSON(url) {
  const r = await fetch(url);
  return { status: r.status, body: await r.json() };
}
async function postJSON(url, body) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { status: r.status, body: await r.json() };
}

async function main() {
  const server = start(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const { port } = server.address();
  const BASE = `http://127.0.0.1:${port}`;

  try {
    // loadData() consumes: programs (id, illustration_key, featured, tag,
    // title, description), artists (name, genre), schedule (day_label,
    // date_label, id, items[].start_time/name/place/stage).
    await test("GET /api/programs → fields script.js renders", async () => {
      const { status, body } = await getJSON(`${BASE}/api/programs`);
      assert.equal(status, 200);
      assert.ok(Array.isArray(body) && body.length);
      const p = body[0];
      assert.ok(p.id, "program.id missing (recordClick needs it)");
      assert.ok(p.illustration_key);
      assert.ok("featured" in p);
      assert.ok("tag" in p && "title" in p && "description" in p);
    });

    await test("GET /api/artists → name/genre present", async () => {
      const { status, body } = await getJSON(`${BASE}/api/artists`);
      assert.equal(status, 200);
      assert.ok(body.length);
      assert.ok(body[0].name && body[0].genre);
    });

    await test("GET /api/schedule → nested items with start_time", async () => {
      const { status, body } = await getJSON(`${BASE}/api/schedule`);
      assert.equal(status, 200);
      assert.ok(body.length);
      const d = body[0];
      assert.ok(d.id && d.day_label && d.date_label);
      assert.ok(Array.isArray(d.items) && d.items.length);
      assert.ok(d.items[0].start_time && d.items[0].name && d.items[0].stage);
    });

    // loadRegistrationCount() + loadClickCounts() consume /api/stats:
    // { registered:number, clicks:[{program_id, clicks}] }
    await test("GET /api/stats → registered(number) + clicks array", async () => {
      const { status, body } = await getJSON(`${BASE}/api/stats`);
      assert.equal(status, 200);
      assert.equal(typeof body.registered, "number");
      assert.ok(Array.isArray(body.clicks));
      assert.ok(body.clicks[0].program_id && typeof body.clicks[0].clicks === "number");
    });

    // recordClick() consumes: POST /api/clicks → { ok, clicks:number }
    await test("POST /api/clicks → {ok, clicks} (recordClick contract)", async () => {
      const { status, body } = await postJSON(`${BASE}/api/clicks`, { program_id: "p1" });
      assert.equal(status, 200);
      assert.equal(body.ok, true);
      assert.equal(typeof body.clicks, "number");
    });

    // registration submit consumes: 200 {ok, id} (no PII echoed),
    // 409 duplicate, 400 invalid.
    await test("POST /api/registrations → {ok, id}, no PII echoed", async () => {
      const { status, body } = await postJSON(`${BASE}/api/registrations`, {
        name: "가짜사용자",
        email: "fake@example.test",
        phone: "010-0000-0000",
        party_size: 2,
      });
      assert.equal(status, 200);
      assert.equal(body.ok, true);
      assert.ok(body.id);
      assert.ok(!body.name && !body.email && !body.phone, "PII must not be echoed");
    });

    await test("POST /api/registrations duplicate → 409 (script.js shows dup msg)", async () => {
      const { status } = await postJSON(`${BASE}/api/registrations`, {
        name: "가짜2",
        email: "fake@example.test",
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

    const passed = results.filter((r) => r.pass).length;
    console.log("\n==== frontend API contract (script.js ↔ Express, loopback) ====");
    results.forEach((r) =>
      console.log(`${r.pass ? "PASS" : "FAIL"}  ${r.name}${r.err ? "  [" + r.err + "]" : ""}`)
    );
    console.log(`\n${passed}/${results.length} passed`);
    process.exitCode = passed === results.length ? 0 : 1;
  } finally {
    await new Promise((r) => server.close(r));
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
