// Storage backend selector.
//
// STORAGE_BACKEND must be set explicitly to "supabase" (production) or
// "mock" (isolated local tests only). If unset or unknown, this throws —
// there is NEVER an automatic fallback to in-memory data.

const supabase = require("./supabase");

function getStore() {
  const backend = process.env.STORAGE_BACKEND;
  const isProd = process.env.NODE_ENV === "production";
  if (backend === "mock") {
    if (isProd) {
      throw new Error(
        "STORAGE_BACKEND=mock is not allowed when NODE_ENV=production. " +
          "Use STORAGE_BACKEND=supabase. No silent fallback is performed."
      );
    }
    // Isolated test-only in-memory store (../data.js).
    return require("../data");
  }
  if (backend === "supabase") {
    // Throws StorageConfigError if SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY
    // are missing. The error surfaces to the caller; no fallback.
    return supabase.fromEnv();
  }
  throw new Error(
    'STORAGE_BACKEND not configured. Set STORAGE_BACKEND=supabase (production) ' +
      'or STORAGE_BACKEND=mock (local tests only). No silent fallback is performed.'
  );
}

module.exports = { getStore };
