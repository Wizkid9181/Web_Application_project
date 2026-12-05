// GET /api/health - shows whether the server is running and can reach the database.
const { env, missing } = require("../lib/env")
const { HttpError } = require("../lib/http")
const { supabase } = require("../lib/supabase")

module.exports = async function health() {
  const need = missing("SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY")
  if (need.length) {
    throw new HttpError(503, "The server is not configured.", { status: "not configured", missing: need })
  }
  try {
    await supabase("/rest/v1/profile_names?select=id&limit=1")
  } catch (e) {
    const database = "error: " + e.message
    throw new HttpError(503, "The database is unavailable.", {
      status: "error",
      service: "KrishiSheba server",
      database,
      supabase: env.SUPABASE_URL,
    })
  }
  return { status: "ok", service: "KrishiSheba server", database: "ok", supabase: env.SUPABASE_URL }
}
