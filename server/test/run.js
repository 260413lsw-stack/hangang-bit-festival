// Local E2E-style tests against the Express backend using the ISOLATED
// in-memory mock store. No external services, no real DB. Uses Node
// built-in fetch + assert.
//
// The mock backend is selected explicitly here. Production (supabase) is
// never silently substituted. The test server binds 127.0.0.1 on an
// ephemeral port only and is always closed (success or failure).
process.env.STORAGE_BACKEND = "mock";
const assert = require("node:assert/strict");
const { start } = require("../server.js");

const results = [];
async function test(name, fn) {
  try {
    await fn();
    results.push({ name, pass: true });
  } catch (e) {
    results.push({ name, pass: false, err: e.message });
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
  // Bind loopback only; ephemeral port (0) to avoid collisions.
  const server = start(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const { port } = server.address();
  const BASE = `http://127.0.0.1:${port}`;

  try {
    await test("GET /health → 200 ok", async () => {
      const { status, body } = await getJSON(`${BASE}/health`);
      assert.equal(status, 200);
      assert.equal(body.status, "ok");
    });

    await test("GET /api/programs → 3 items with illustration_key", async () => {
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

    await test("GET /api/stats → initial registered 0, clicks array", async () => {
      const { body } = await getJSON(`${BASE}/api/stats`);
      assert.equal(body.registered, 0);
      assert.equal(body.clicks.length, 3);
      assert.equal(body.clicks[0].clicks, 0);
    });

    await test("POST /api/clicks → increments count", async () => {
      const { status, body } = await postJSON(`${BASE}/api/clicks`, { program_id: "p1" });
      assert.equal(status, 200);
      assert.equal(body.clicks, 1);
    });

    await test("POST /api/clicks unknown program → 404", async () => {
      const { status } = await postJSON(`${BASE}/api/clicks`, { program_id: "nope" });
      assert.equal(status, 404);
    });

    await test("POST /api/registrations → 200 ok", async () => {
      const { status, body } = await postJSON(`${BASE}/api/registrations`, {
        name: "테스터",
        email: "tester@example.com",
        party_size: 2,
      });
      assert.equal(status, 200);
      assert.equal(body.ok, true);
      assert.ok(body.id);
    });

    await test("POST /api/registrations duplicate email → 409", async () => {
      const { status } = await postJSON(`${BASE}/api/registrations`, {
        name: "테스터2",
        email: "tester@example.com",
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

    await test("GET /api/stats after registration → registered 1", async () => {
      const { body } = await getJSON(`${BASE}/api/stats`);
      assert.equal(body.registered, 1);
    });

    // Report
    const passed = results.filter((r) => r.pass).length;
    console.log("\n==== festival server local tests (mock backend) ====");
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
