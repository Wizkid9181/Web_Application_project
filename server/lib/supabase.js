// Talks to Supabase's REST and Auth APIs with fetch (built into Node 18+), so the server needs
// no packages. The secret/service-role key gives full access: it is used only here on the server
// and must never be sent to the browser.
const { env, missing } = require("./env")
const { HttpError } = require("./http")

async function supabase(path, { method = "GET", body, token, service = false, headers = {} } = {}) {
  const need = service ? missing("SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY") : missing("SUPABASE_URL", "SUPABASE_ANON_KEY")
  if (need.length) throw new HttpError(500, "The server is not configured. Missing in .env: " + need.join(", "))
  const key = service ? env.SUPABASE_SERVICE_ROLE_KEY : env.SUPABASE_ANON_KEY
  const isNewApiKey = key.startsWith("sb_publishable_") || key.startsWith("sb_secret_")
  const authorization = token || (isNewApiKey ? "" : key)
  let res
  try {
    res = await fetch(env.SUPABASE_URL + path, {
      method,
      headers: {
        apikey: key,
        ...(authorization ? { Authorization: "Bearer " + authorization } : {}),
        "Content-Type": "application/json",
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch (e) {
    throw new HttpError(502, "Could not reach Supabase. Check SUPABASE_URL and the internet connection.")
  }
  const text = await res.text()
  let data = null
  try { data = text ? JSON.parse(text) : null } catch (e) { data = text }
  if (!res.ok) {
    const message = (data && (data.msg || data.message || data.error_description || data.error)) || "Supabase error " + res.status
    const err = new HttpError(res.status === 401 || res.status === 403 ? res.status : 502, String(message))
    err.supabaseStatus = res.status
    throw err
  }
  return data
}

/** The signed-in user who sent this request, checked with Supabase Auth. */
async function callerFromRequest(req) {
  const header = req.headers.authorization || ""
  const token = header.startsWith("Bearer ") ? header.slice(7).trim() : ""
  if (!token) throw new HttpError(401, "Please sign in first.")
  let user
  try {
    user = await supabase("/auth/v1/user", { token })
  } catch (e) {
    if (e.status === 401 || e.status === 403) throw new HttpError(401, "Your sign-in has expired. Please sign in again.")
    throw e
  }
  if (!user || !user.id) throw new HttpError(401, "Your sign-in has expired. Please sign in again.")
  const rows = await supabase(`/rest/v1/profiles?id=eq.${encodeURIComponent(user.id)}&select=id,name,mobile,role,banned,approved`, { service: true })
  const profile = rows && rows[0]
  if (!profile) throw new HttpError(403, "Your account has no profile.")
  if (profile.banned || !profile.approved) throw new HttpError(403, "Your account is not active.")
  return profile
}

async function requireAdmin(req) {
  const caller = await callerFromRequest(req)
  if (caller.role !== "admin") throw new HttpError(403, "Only administrators can do this.")
  return caller
}

async function logActivity(userId, event, detail) {
  try {
    await supabase("/rest/v1/activity", { method: "POST", service: true, body: { user_id: userId, event, detail: String(detail || "").slice(0, 500) }, headers: { Prefer: "return=minimal" } })
  } catch (e) {
    console.error("Could not write the activity log:", e.message)
  }
}

module.exports = { supabase, callerFromRequest, requireAdmin, logActivity }
