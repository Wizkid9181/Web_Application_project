// GET /api/health - shows whether the server is running and can reach the database.
const { env, missing } = require("../lib/env")
const { supabase } = require("../lib/supabase")

module.exports = async function health() {
  const need = missing("SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY")
  if (need.length) return { status: "not configured", missing: need }
  let database = "ok"
  try {
    await supabase("/rest/v1/profile_names?select=id&limit=1")
  } catch (e) {
    database = "error: " + e.message
  }
  return { status: database === "ok" ? "ok" : "error", service: "KrishiSheba server", database, supabase: env.SUPABASE_URL }
}
