// Reads settings from environment variables. For local work they come from the .env file in the
// project folder; on Vercel they are set in Project Settings > Environment Variables.
const fs = require("fs")
const path = require("path")

function loadEnvFile() {
  const file = path.join(__dirname, "..", "..", ".env")
  if (!fs.existsSync(file)) return
  for (const raw of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const line = raw.trim()
    if (!line || line.startsWith("#") || !line.includes("=")) continue
    const i = line.indexOf("=")
    const key = line.slice(0, i).trim()
    const value = line.slice(i + 1).trim().replace(/^["']|["']$/g, "")
    if (process.env[key] === undefined) process.env[key] = value // real environment wins
  }
}
loadEnvFile()

const env = {
  SUPABASE_URL: (process.env.SUPABASE_URL || "").replace(/\/+$/, ""),
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY || "",
  SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  WEATHER_API_URL: process.env.WEATHER_API_URL || "https://api.open-meteo.com/v1/forecast",
  PORT: Number(process.env.PORT) || 3000,
}

/** Names of settings that are missing, so errors can say exactly what to fix. */
function missing(...names) {
  return names.filter(n => !env[n] || /^(your|paste)/i.test(env[n]) || env[n].includes("YOUR-PROJECT"))
}

module.exports = { env, missing }
