// GET /api/config - the public Supabase settings the website needs. The anon key is meant to be
// public (the database security rules protect the data). The service role key is NEVER sent.
const { env, missing } = require("../lib/env")
const { HttpError } = require("../lib/http")

module.exports = async function config() {
  const need = missing("SUPABASE_URL", "SUPABASE_ANON_KEY")
  if (need.length) throw new HttpError(500, "The server is not configured. Missing in .env: " + need.join(", "))
  return { supabaseUrl: env.SUPABASE_URL, supabaseAnonKey: env.SUPABASE_ANON_KEY }
}
