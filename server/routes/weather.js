// GET /api/weather?district=Bogura - 5-day forecast from Open-Meteo (free, no key needed).
// Results are kept for 30 minutes so the weather service is not called on every page view.
const { env } = require("../lib/env")
const { HttpError } = require("../lib/http")

const DISTRICTS = {
  Bogura: [24.85, 89.37], Joypurhat: [25.1, 89.02], Rangpur: [25.75, 89.25],
  Rajshahi: [24.37, 88.6], Dinajpur: [25.63, 88.64],
}
const cache = new Map()
const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]

module.exports = async function weather(req, query) {
  const district = query.get("district") || "Bogura"
  const place = DISTRICTS[district]
  if (!place) throw new HttpError(400, "Unknown district.")
  const hit = cache.get(district)
  if (hit && Date.now() - hit.time < 30 * 60 * 1000) return hit.data

  const url = `${env.WEATHER_API_URL}?latitude=${place[0]}&longitude=${place[1]}` +
    "&daily=temperature_2m_max,temperature_2m_min,relative_humidity_2m_mean,precipitation_probability_max" +
    "&timezone=Asia%2FDhaka&forecast_days=5"
  let json
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) throw new Error("status " + res.status)
    json = await res.json()
  } catch (e) {
    throw new HttpError(502, "The weather service is not available right now.")
  }
  const d = json.daily || {}
  if (!Array.isArray(d.time) || !d.time.length) throw new HttpError(502, "The weather service sent no forecast.")
  const days = d.time.slice(0, 5).map((date, i) => {
    const w = {
      date,
      label: i === 0 ? "Today" : WEEKDAY[new Date(date + "T12:00:00").getDay()],
      max: Math.round(d.temperature_2m_max[i]),
      min: Math.round(d.temperature_2m_min[i]),
      hum: Math.round(d.relative_humidity_2m_mean ? d.relative_humidity_2m_mean[i] ?? 0 : 0),
      rain: Math.round(d.precipitation_probability_max ? d.precipitation_probability_max[i] ?? 0 : 0),
    }
    w.sky = w.rain >= 30 ? "Showers likely" : w.hum >= 88 ? "Foggy morning" : w.hum >= 80 ? "Partly cloudy" : "Sunny"
    w.icon = w.rain >= 30 ? "rain" : w.hum >= 88 ? "fog" : w.hum >= 80 ? "cloud" : "sun"
    return w
  })
  const data = { district, source: "Open-Meteo", days }
  cache.set(district, { time: Date.now(), data })
  return data
}
