// Small helpers for reading requests and sending JSON, used by every route.
class HttpError extends Error {
  constructor(status, message, responseBody) {
    super(message)
    this.status = status
    this.responseBody = responseBody
  }
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data)
  res.statusCode = status
  res.setHeader("Content-Type", "application/json; charset=utf-8")
  res.setHeader("Cache-Control", extraHeaders["Cache-Control"] || "no-store")
  res.setHeader("X-Content-Type-Options", "nosniff")
  for (const [k, v] of Object.entries(extraHeaders)) if (k !== "Cache-Control") res.setHeader(k, v)
  res.end(body)
}

/** Read a JSON body. On Vercel the body may already be parsed; locally we read the stream. */
async function readJson(req) {
  if (req.body !== undefined) {
    if (typeof req.body === "string") return req.body ? JSON.parse(req.body) : {}
    if (Buffer.isBuffer(req.body)) return req.body.length ? JSON.parse(req.body.toString("utf8")) : {}
    return req.body || {}
  }
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > 100 * 1024) throw new HttpError(413, "The request is too large.")
    chunks.push(chunk)
  }
  const text = Buffer.concat(chunks).toString("utf8")
  try {
    return text ? JSON.parse(text) : {}
  } catch (e) {
    throw new HttpError(400, "The request is not valid JSON.")
  }
}

module.exports = { HttpError, sendJson, readJson }
