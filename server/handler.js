// The server: one function that answers every /api/... request. Vercel runs it through
// api/index.js; on your computer server.js runs it.
const { HttpError, sendJson } = require("./lib/http")
const config = require("./routes/config")
const health = require("./routes/health")
const weather = require("./routes/weather")
const admin = require("./routes/admin")

const ROUTES = {
  "GET /api/config": config,
  "GET /api/health": health,
  "GET /api/weather": weather,
  "POST /api/admin/reset-password": admin.resetPassword,
  "POST /api/admin/delete-user": admin.deleteUser,
}

module.exports = async function handler(req, res) {
  const url = new URL(req.url, "http://localhost")
  const path = url.pathname.replace(/\/+$/, "") || "/"
  const route = ROUTES[req.method + " " + path]
  try {
    if (!route) {
      const known = Object.keys(ROUTES).some(k => k.endsWith(" " + path))
      throw new HttpError(known ? 405 : 404, known ? "This method is not allowed here." : "Not found.")
    }
    // Only accept state-changing requests from our own website
    if (req.method === "POST") {
      const origin = req.headers.origin
      const host = req.headers["x-forwarded-host"] || req.headers.host
      if (origin && new URL(origin).host !== host) throw new HttpError(403, "Requests from other websites are not allowed.")
    }
    const data = await route(req, url.searchParams)
    const cache = path === "/api/weather" ? { "Cache-Control": "public, max-age=900" } : {}
    sendJson(res, 200, data, cache)
  } catch (e) {
    const status = e instanceof HttpError ? e.status : 500
    if (status === 500 && !(e instanceof HttpError)) console.error(e)
    const body = e instanceof HttpError && e.responseBody
      ? e.responseBody
      : { error: e instanceof HttpError ? e.message : "Something went wrong on the server." }
    sendJson(res, status, body)
  }
}
