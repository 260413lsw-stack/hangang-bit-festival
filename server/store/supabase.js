// Production storage adapter: Supabase PostgREST over built-in fetch.
// No external packages. Uses Node global fetch (Node >= 18).
//
// Schema source of truth: festival/database.types.ts (verified tables:
//   programs, artists, registrations, schedule_days, schedule_items).
// UNVERIFIED objects (referenced in festival/script.js but ABSENT from
//   database.types.ts): table `program_clicks`, view `program_click_counts`,
//   view `registration_count`. Their names/columns below come ONLY from
//   observed usage in script.js and are overridable via `schema`. If they
//   do not exist in the real DB, REST calls fail -> errors surface as 500.
//   There is NO silent fallback to in-memory data.
//
// PII: registration inserts send name/email/phone to the DB (required to
//   persist). The adapter never logs request/response bodies and exposes
//   only non-PII (id, counts) back to callers.

class StorageConfigError extends Error {
  constructor(msg) {
    super(msg);
    this.name = "StorageConfigError";
  }
}
class StorageError extends Error {
  constructor(msg, resource, status) {
    super(msg);
    this.name = "StorageError";
    this.resource = resource;
    this.status = status;
  }
}

// Defaults derived from festival/database.types.ts (verified) +
// festival/script.js (unverified views/table marked below).
const DEFAULT_SCHEMA = {
  programs: {
    table: "programs",
    columns: ["id", "tag", "title", "description", "illustration_key", "featured", "sort_order"],
    order: "sort_order",
  },
  artists: {
    table: "artists",
    columns: ["id", "name", "genre", "sort_order"],
    order: "sort_order",
  },
  schedule_days: {
    table: "schedule_days",
    columns: ["id", "day_label", "date_label", "sort_order"],
    order: "sort_order",
  },
  schedule_items: {
    table: "schedule_items",
    columns: ["id", "day_id", "name", "place", "stage", "start_time", "sort_order"],
    order: "sort_order",
    day_fk: "day_id", // verified FK -> schedule_days.id
  },
  registrations: {
    table: "registrations",
  },
  // UNVERIFIED — not in database.types.ts; name/columns from script.js only.
  program_clicks: {
    table: "program_clicks",
  },
  // UNVERIFIED view — script.js: select program_id, clicks; order sort_order.
  program_click_counts: {
    table: "program_click_counts",
    columns: ["program_id", "clicks"],
    order: "sort_order",
  },
  // UNVERIFIED view — script.js: select registered.
  registration_count: {
    table: "registration_count",
    columns: ["registered"],
  },
};

function createSupabaseStore({ url, serviceKey, fetch, schema } = {}) {
  const doFetch = fetch || globalThis.fetch;
  if (typeof doFetch !== "function") {
    throw new StorageConfigError("fetch is unavailable (requires Node >= 18)");
  }
  if (!url || !serviceKey) {
    // Never echo the values.
    throw new StorageConfigError(
      "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for the supabase backend"
    );
  }
  const sc = schema ? { ...DEFAULT_SCHEMA, ...schema } : DEFAULT_SCHEMA;
  const restBase = String(url).replace(/\/+$/, "") + "/rest/v1";

  function reqHeaders(extra) {
    return Object.assign(
      { apikey: serviceKey, Authorization: "Bearer " + serviceKey, Accept: "application/json" },
      extra || {}
    );
  }

  function buildQuery({ select, filters, order, limit } = {}) {
    const params = new URLSearchParams();
    if (select) params.set("select", select);
    if (Array.isArray(filters)) {
      for (const f of filters) params.set(f.column, f.op + "." + f.value);
    }
    if (order) params.set("order", order + ".asc");
    if (limit != null) params.set("limit", String(limit));
    return params.toString();
  }

  async function restGet(table, opts) {
    const q = buildQuery(opts);
    const u = restBase + "/" + table + (q ? "?" + q : "");
    let res;
    try {
      res = await doFetch(u, { method: "GET", headers: reqHeaders() });
    } catch (e) {
      throw new StorageError("GET " + table + ": network error", table);
    }
    if (!res.ok) {
      throw new StorageError("GET " + table + " status=" + res.status, table, res.status);
    }
    return res.json();
  }

  async function restPost(table, body, { prefer } = {}) {
    const u = restBase + "/" + table;
    const headers = reqHeaders({ "Content-Type": "application/json" });
    if (prefer) headers["Prefer"] = prefer;
    let res;
    try {
      res = await doFetch(u, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
    } catch (e) {
      throw new StorageError("POST " + table + ": network error", table);
    }
    return res;
  }

  async function getPrograms() {
    const rows = await restGet(sc.programs.table, {
      select: sc.programs.columns.join(","),
      order: sc.programs.order,
    });
    return rows;
  }

  async function getArtists() {
    const rows = await restGet(sc.artists.table, {
      select: sc.artists.columns.join(","),
      order: sc.artists.order,
    });
    return rows;
  }

  async function getSchedule() {
    const [days, items] = await Promise.all([
      restGet(sc.schedule_days.table, {
        select: sc.schedule_days.columns.join(","),
        order: sc.schedule_days.order,
      }),
      restGet(sc.schedule_items.table, {
        select: sc.schedule_items.columns.join(","),
        order: sc.schedule_items.order,
      }),
    ]);
    const byDay = {};
    for (const it of items) {
      const key = it[sc.schedule_items.day_fk];
      if (!byDay[key]) byDay[key] = [];
      byDay[key].push(it);
    }
    return days.map((d) => ({ ...d, items: byDay[d.id] || [] }));
  }

  async function getRegistrationCount() {
    // UNVERIFIED view `registration_count`. script.js reads data[0].registered.
    const rows = await restGet(sc.registration_count.table, {
      select: sc.registration_count.columns.join(","),
      limit: 1,
    });
    const n = Number(Array.isArray(rows) ? rows[0] && rows[0].registered : undefined);
    return Number.isFinite(n) ? n : 0;
  }

  async function getClickCounts() {
    // UNVERIFIED view `program_click_counts`.
    const rows = await restGet(sc.program_click_counts.table, {
      select: sc.program_click_counts.columns.join(","),
      order: sc.program_click_counts.order,
    });
    return (rows || []).map((r) => ({
      program_id: r.program_id,
      clicks: Number(r.clicks) || 0,
    }));
  }

  async function addClick(program_id) {
    const pid = String(program_id || "");
    if (!pid) throw new StorageError("addClick: program_id required", sc.program_clicks.table);
    // Verify program exists against the verified `programs` table.
    const found = await restGet(sc.programs.table, {
      select: "id",
      filters: [{ column: "id", op: "eq", value: pid }],
      limit: 1,
    });
    if (!Array.isArray(found) || found.length === 0) return null; // -> 404
    // Append a click row. UNVERIFIED table `program_clicks`.
    const res = await restPost(sc.program_clicks.table, { program_id: pid }, { prefer: "return=minimal" });
    if (!res.ok) {
      throw new StorageError("POST " + sc.program_clicks.table + " status=" + res.status, sc.program_clicks.table, res.status);
    }
    // Read back the new count from the UNVERIFIED view.
    const counts = await restGet(sc.program_click_counts.table, {
      select: "program_id,clicks",
      filters: [{ column: "program_id", op: "eq", value: pid }],
      limit: 1,
    });
    if (!Array.isArray(counts) || counts.length === 0) {
      throw new StorageError(
        "click count unavailable: view " + sc.program_click_counts.table + " returned no row",
        sc.program_click_counts.table
      );
    }
    return Number(counts[0].clicks) || 0;
  }

  async function addRegistration({ name, email, phone, party_size, preferred_day_id }) {
    // Send exactly the fields script.js sends (status/registered_at rely on
    // DB defaults; their presence is unverified).
    const body = {
      name,
      email,
      phone: phone || null,
      party_size,
      preferred_day_id: preferred_day_id || null,
    };
    const res = await restPost(sc.registrations.table, body, { prefer: "return=representation" });
    if (!res.ok) {
      let parsed = null;
      try { parsed = await res.json(); } catch (_) {}
      // PostgREST unique violation -> 409 / code 23505.
      // The unique constraint on email is inferred from script.js:391 error
      // handling; it is NOT declared in database.types.ts (unverified).
      if (res.status === 409 || (parsed && parsed.code === "23505")) {
        return { duplicate: true };
      }
      const code = parsed && parsed.code ? " code=" + parsed.code : "";
      throw new StorageError(
        "POST " + sc.registrations.table + " status=" + res.status + code,
        sc.registrations.table,
        res.status
      );
    }
    let row = null;
    try { row = await res.json(); } catch (_) {}
    const inserted = Array.isArray(row) ? row[0] : row;
    return { id: inserted ? inserted.id : undefined };
  }

  return {
    backend: "supabase",
    getPrograms,
    getArtists,
    getSchedule,
    getRegistrationCount,
    getClickCounts,
    addClick,
    addRegistration,
  };
}

// Production factory: reads env var NAMES only. Never logs values.
// Throws StorageConfigError if config is missing (no fallback).
function fromEnv() {
  return createSupabaseStore({
    url: process.env.SUPABASE_URL,
    serviceKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
}

module.exports = {
  createSupabaseStore,
  fromEnv,
  StorageConfigError,
  StorageError,
  DEFAULT_SCHEMA,
};
