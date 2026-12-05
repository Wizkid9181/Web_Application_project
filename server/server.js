// Run the whole website on your computer:  npm start   (or: node server/server.js), then open http://localhost:3000
// It serves the client folder (the website) and sends /api/... requests to the server code (handler.js).
const http = require("http")
const fs = require("fs")
const path = require("path")
const { env, missing } = require("./lib/env")
const handler = require("./handler")

const CLIENT = path.join(__dirname, "..", "client")
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
  ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".json": "application/json" }

const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname)
  if (pathname.startsWith("/api/") || pathname === "/api") return handler(req, res)
  const file = path.normalize(path.join(CLIENT, pathname === "/" ? "index.html" : pathname))
  if (!file.startsWith(CLIENT)) { res.statusCode = 403; return res.end("Forbidden") }
  fs.readFile(file, (err, data) => {
    if (err) {
      res.statusCode = 404
      res.setHeader("Content-Type", "text/plain; charset=utf-8")
      return res.end("Page not found")
    }
    res.setHeader("Content-Type", TYPES[path.extname(file)] || "application/octet-stream")
    res.setHeader("X-Content-Type-Options", "nosniff")
    res.end(data)
  })
})

server.listen(env.PORT, () => {
  console.log(`KrishiSheba is running at http://localhost:${env.PORT}`)
  const need = missing("SUPABASE_URL", "SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY")
  if (need.length) console.log("Warning: fill these in the .env file: " + need.join(", "))
})
