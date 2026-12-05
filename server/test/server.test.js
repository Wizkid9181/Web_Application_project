// Server tests: npm test   (no internet or Supabase needed)
// A small fake Supabase and a fake weather service run on this computer, and the real server
// handler is called through a real HTTP server.
const test = require("node:test")
const assert = require("node:assert")
const http = require("http")
const fs = require("fs")
const path = require("path")
const vm = require("vm")

const ADMIN = "11111111-1111-4111-8111-111111111111"
const FARMER = "22222222-2222-4222-8222-222222222222"
const OTHER_ADMIN = "33333333-3333-4333-8333-333333333333"
const BANNED = "44444444-4444-4444-8444-444444444444"
const PROFILES = {
  [ADMIN]: { id: ADMIN, name: "Farhana Rahman", mobile: "01700000001", role: "admin", banned: false, approved: true },
  [FARMER]: { id: FARMER, name: "Rahim Uddin", mobile: "01711000001", role: "farmer", banned: false, approved: true },
  [OTHER_ADMIN]: { id: OTHER_ADMIN, name: "Tanvir Ahmed", mobile: "01700000002", role: "admin", banned: false, approved: true },
  [BANNED]: { id: BANNED, name: "Banned Admin", mobile: "01700000009", role: "admin", banned: true, approved: true },
}
const TOKENS = { "admin-token": ADMIN, "farmer-token": FARMER, "banned-token": BANNED }
const calls = []

function listen(fn) {
  return new Promise(resolve => { const s = http.createServer(fn).listen(0, "127.0.0.1", () => resolve(s)) })
}
const read = req => new Promise(r => { let b = ""; req.on("data", c => (b += c)); req.on("end", () => r(b)) })

let server, supa, weatherApi, base, weatherDown = false

test.before(async () => {
  supa = await listen(async (req, res) => {
    const url = new URL(req.url, "http://x")
    const body = await read(req)
    calls.push({ method: req.method, path: url.pathname, body, apikey: req.headers.apikey, authorization: req.headers.authorization })
    const json = (status, data) => { res.statusCode = status; res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(data)) }
    if (url.pathname === "/auth/v1/user") {
      const uid = TOKENS[(req.headers.authorization || "").replace("Bearer ", "")]
      return uid ? json(200, { id: uid }) : json(401, { msg: "invalid JWT" })
    }
    if (url.pathname === "/rest/v1/profiles") {
      if (!["test-service", "sb_secret_test"].includes(req.headers.apikey)) return json(401, { message: "need service key" })
      const id = url.searchParams.get("id").replace("eq.", "")
      return json(200, PROFILES[id] ? [PROFILES[id]] : [])
    }
    if (url.pathname === "/rest/v1/profile_names") return json(200, [])
    if (url.pathname.startsWith("/auth/v1/admin/users/")) return ["test-service", "sb_secret_test"].includes(req.headers.apikey) ? json(200, {}) : json(401, {})
    if (url.pathname === "/rest/v1/activity") { res.statusCode = 201; return res.end() }
    json(404, { message: "not found" })
  })
  weatherApi = await listen((req, res) => {
    if (weatherDown) { res.statusCode = 500; return res.end() }
    res.setHeader("Content-Type", "application/json")
    res.end(JSON.stringify({ daily: {
      time: ["2026-12-05", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09"],
      temperature_2m_max: [27.4, 26, 25, 26, 28], temperature_2m_min: [15.6, 16, 15, 16, 18],
      relative_humidity_2m_mean: [86, 90, 91, 80, 70], precipitation_probability_max: [5, 40, 10, 0, 0],
    } }))
  })
  process.env.SUPABASE_URL = `http://127.0.0.1:${supa.address().port}`
  process.env.SUPABASE_ANON_KEY = "test-anon"
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service"
  process.env.WEATHER_API_URL = `http://127.0.0.1:${weatherApi.address().port}/v1/forecast`
  const handler = require("../handler")
  server = await listen(handler)
  base = `http://127.0.0.1:${server.address().port}`
})
test.after(() => { server.close(); supa.close(); weatherApi.close() })

const get = path => fetch(base + path).then(async r => ({ status: r.status, body: await r.json() }))
const post = (path, body, token, headers = {}) => fetch(base + path, {
  method: "POST", body: JSON.stringify(body),
  headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}), ...headers },
}).then(async r => ({ status: r.status, body: await r.json() }))

test("config sends the public settings but never the service role key", async () => {
  const r = await get("/api/config")
  assert.strictEqual(r.status, 200)
  assert.deepStrictEqual(r.body, { supabaseUrl: process.env.SUPABASE_URL, supabaseAnonKey: "test-anon" })
  assert.ok(!JSON.stringify(r.body).includes("test-service"))
})

test("health reports the database as ok", async () => {
  const r = await get("/api/health")
  assert.strictEqual(r.status, 200)
  assert.strictEqual(r.body.status, "ok")
  assert.strictEqual(r.body.database, "ok")
})

test("health uses a failing HTTP status when configuration or the database is unavailable", async () => {
  const { env } = require("../lib/env")
  const oldAnon = env.SUPABASE_ANON_KEY
  const oldUrl = env.SUPABASE_URL
  try {
    env.SUPABASE_ANON_KEY = ""
    const config = await get("/api/config")
    assert.strictEqual(config.status, 503)
    assert.match(config.body.error, /SUPABASE_ANON_KEY/)

    const unconfigured = await get("/api/health")
    assert.strictEqual(unconfigured.status, 503)
    assert.deepStrictEqual(unconfigured.body, { status: "not configured", missing: ["SUPABASE_ANON_KEY"] })

    env.SUPABASE_ANON_KEY = oldAnon
    env.SUPABASE_URL = "http://127.0.0.1:1"
    const unavailable = await get("/api/health")
    assert.strictEqual(unavailable.status, 503)
    assert.strictEqual(unavailable.body.status, "error")
    assert.match(unavailable.body.database, /Could not reach Supabase/)
  } finally {
    env.SUPABASE_ANON_KEY = oldAnon
    env.SUPABASE_URL = oldUrl
  }
})

test("publishable and secret API keys are sent only in the apikey header", async () => {
  const { env } = require("../lib/env")
  const oldAnon = env.SUPABASE_ANON_KEY
  const oldService = env.SUPABASE_SERVICE_ROLE_KEY
  env.SUPABASE_ANON_KEY = "sb_publishable_test"
  env.SUPABASE_SERVICE_ROLE_KEY = "sb_secret_test"
  calls.length = 0
  try {
    assert.strictEqual((await get("/api/health")).body.status, "ok")
    assert.strictEqual((await post("/api/admin/delete-user", { userId: FARMER }, "admin-token")).status, 200)

    const publicRequest = calls.find(c => c.path === "/rest/v1/profile_names")
    assert.strictEqual(publicRequest.apikey, "sb_publishable_test")
    assert.strictEqual(publicRequest.authorization, undefined)

    const userRequest = calls.find(c => c.path === "/auth/v1/user")
    assert.strictEqual(userRequest.apikey, "sb_publishable_test")
    assert.strictEqual(userRequest.authorization, "Bearer admin-token")

    const secretRequests = calls.filter(c => c.apikey === "sb_secret_test")
    assert.ok(secretRequests.length > 0)
    assert.ok(secretRequests.every(c => c.authorization === undefined))
  } finally {
    env.SUPABASE_ANON_KEY = oldAnon
    env.SUPABASE_SERVICE_ROLE_KEY = oldService
  }
})

test("weather returns a 5-day forecast for a district", async () => {
  const r = await get("/api/weather?district=Bogura")
  assert.strictEqual(r.status, 200)
  assert.strictEqual(r.body.days.length, 5)
  assert.deepStrictEqual([r.body.days[0].label, r.body.days[0].max, r.body.days[0].min, r.body.days[0].hum], ["Today", 27, 16, 86])
  assert.strictEqual(r.body.days[1].sky, "Showers likely")
})

test("weather is cached, and unknown districts are refused", async () => {
  weatherDown = true
  assert.strictEqual((await get("/api/weather?district=Bogura")).status, 200) // from the cache
  assert.strictEqual((await get("/api/weather?district=Rangpur")).status, 502) // not cached, service down
  weatherDown = false
  assert.strictEqual((await get("/api/weather?district=Atlantis")).status, 400)
})

test("admin actions need a signed-in, active admin", async () => {
  assert.strictEqual((await post("/api/admin/reset-password", { userId: FARMER, password: "Newpass123" })).status, 401)
  assert.strictEqual((await post("/api/admin/reset-password", { userId: FARMER, password: "Newpass123" }, "bad-token")).status, 401)
  const farmer = await post("/api/admin/delete-user", { userId: ADMIN }, "farmer-token")
  assert.strictEqual(farmer.status, 403)
  assert.match(farmer.body.error, /Only administrators/)
  assert.strictEqual((await post("/api/admin/delete-user", { userId: FARMER }, "banned-token")).status, 403)
})

test("admin resets a farmer's password with the service key", async () => {
  calls.length = 0
  const r = await post("/api/admin/reset-password", { userId: FARMER, password: "Newpass123" }, "admin-token")
  assert.strictEqual(r.status, 200)
  const put = calls.find(c => c.method === "PUT")
  assert.strictEqual(put.path, `/auth/v1/admin/users/${FARMER}`)
  assert.strictEqual(put.apikey, "test-service")
  assert.deepStrictEqual(JSON.parse(put.body), { password: "Newpass123" })
  assert.ok(calls.some(c => c.path === "/rest/v1/activity" && c.body.includes("password_reset")))
})

test("weak passwords, own account and other admins are refused", async () => {
  assert.strictEqual((await post("/api/admin/reset-password", { userId: FARMER, password: "short" }, "admin-token")).status, 400)
  assert.strictEqual((await post("/api/admin/reset-password", { userId: FARMER, password: "nodigitshere" }, "admin-token")).status, 400)
  assert.strictEqual((await post("/api/admin/delete-user", { userId: ADMIN }, "admin-token")).status, 400)
  assert.strictEqual((await post("/api/admin/delete-user", { userId: OTHER_ADMIN }, "admin-token")).status, 403)
  assert.strictEqual((await post("/api/admin/delete-user", { userId: "not-a-uuid" }, "admin-token")).status, 400)
  assert.strictEqual((await post("/api/admin/delete-user", { userId: "55555555-5555-4555-8555-555555555555" }, "admin-token")).status, 404)
})

test("admin deletes a farmer", async () => {
  calls.length = 0
  const r = await post("/api/admin/delete-user", { userId: FARMER }, "admin-token")
  assert.strictEqual(r.status, 200)
  assert.ok(calls.some(c => c.method === "DELETE" && c.path === `/auth/v1/admin/users/${FARMER}` && c.apikey === "test-service"))
})

test("requests from other websites and unknown routes are refused", async () => {
  const r = await post("/api/admin/delete-user", { userId: FARMER }, "admin-token", { Origin: "https://evil.example" })
  assert.strictEqual(r.status, 403)
  assert.strictEqual((await get("/api/nothing")).status, 404)
  assert.strictEqual((await get("/api/admin/delete-user")).status, 405)
})

test("mobile sign-in uses a valid email alias and supports existing aliases", async () => {
  const sandbox = { document: {} }
  vm.createContext(sandbox)
  const app = fs.readFileSync(path.join(__dirname, "..", "..", "client", "js", "app.js"), "utf8")
  vm.runInContext(app, sandbox)
  assert.strictEqual(vm.runInContext('mobileToEmail("01677298778")', sandbox), "user01677298778@krishisheba.app")

  const attempts = []
  sandbox.mockSignIn = async ({ email }) => {
    attempts.push(email)
    if (email.startsWith("user")) return { data: null, error: { message: "Invalid login credentials" } }
    return { data: { user: { id: "existing-account" } }, error: null }
  }
  vm.runInContext("db = { auth: { signInWithPassword: mockSignIn } }", sandbox)
  const result = await vm.runInContext('signInWithMobile("01677298778", "password123")', sandbox)
  assert.strictEqual(result.data.user.id, "existing-account")
  assert.deepStrictEqual(attempts, ["user01677298778@krishisheba.app", "01677298778@krishisheba.app"])
})
