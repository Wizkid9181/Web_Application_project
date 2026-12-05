// =====================================================================================
// Shared code for every page: Supabase connection, sign-in state, page guard, header,
// and small helpers. Each page's own script calls startPage(...).
// =====================================================================================
let db = null // the Supabase client, created by connectSupabase()

/**
 * Ask our server for the Supabase settings (they live in .env on the server), then connect.
 * The server only ever sends the public publishable/anon key, never the secret/service-role key.
 */
async function connectSupabase() {
  if (db) return db
  let settings
  try {
    const res = await fetch("/api/config")
    settings = await res.json()
    if (!res.ok) throw new Error(settings.error || "The server is not configured.")
  } catch (e) {
    throw new Error(e instanceof TypeError || /JSON/.test(e.message)
      ? "Cannot reach the server. Start it with \"npm start\" and open http://localhost:3000 (see README)."
      : e.message)
  }
  db = supabase.createClient(settings.supabaseUrl, settings.supabaseAnonKey)
  return db
}

/** Call our server (/api/...) as the signed-in user. Throws an Error with a readable message. */
async function api(path, body) {
  const { data: { session } } = await db.auth.getSession()
  const res = await fetch("/api/" + path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(session ? { Authorization: "Bearer " + session.access_token } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  let data = {}
  try { data = await res.json() } catch (e) { /* no JSON body */ }
  if (!res.ok) throw new Error(data.error || "The server could not do this. Try again.")
  return data
}

// Farmers sign in with their mobile number. Supabase Auth needs an email address, so the
// mobile number is turned into one that is never used for sending email.
const mobileToEmail = mobile => "user" + mobile.trim() + "@krishisheba.app"
const legacyMobileToEmail = mobile => mobile.trim() + "@krishisheba.app"

async function signInWithMobile(mobile, password) {
  const result = await db.auth.signInWithPassword({ email: mobileToEmail(mobile), password })
  if (!result.error || !/invalid login credentials/i.test(result.error.message)) return result
  return db.auth.signInWithPassword({ email: legacyMobileToEmail(mobile), password })
}

const ROLE_NAME = { farmer: "Farmer", officer: "Agricultural officer", admin: "Administrator" }
const MENUS = {
  guest: [["index.html", "Home"], ["detect.html", "Disease detection"], ["fertiliser.html", "Fertiliser calculator"], ["alerts.html", "Weather and alerts"], ["forum.html", "Forum"], ["library.html", "Library"]],
  farmer: [["dashboard.html", "Dashboard"], ["detect.html", "Disease detection"], ["reports.html", "Ask an expert"], ["groups.html", "Groups"], ["fertiliser.html", "Fertiliser"], ["alerts.html", "Alerts"], ["forum.html", "Forum"]],
  officer: [["reports.html", "Report queue"], ["alerts.html", "Alerts"], ["forum.html", "Forum"], ["library.html", "Library"], ["calendar.html", "Calendar"]],
  admin: [["admin.html", "Admin dashboard"], ["alerts.html", "Alerts"], ["forum.html", "Forum"], ["reports.html", "Reports"]],
}
const HOME = { farmer: "dashboard.html", officer: "reports.html", admin: "admin.html" }

// ---------- Small helpers ----------
const $ = (selector, root = document) => root.querySelector(selector)
const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector))

/** Escape text before putting it into HTML, so user input can never run as code. */
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]))
}

function param(name) {
  return new URLSearchParams(location.search).get(name)
}

function fmtDate(value) {
  if (!value) return ""
  return new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })
}

function fmtDateTime(value) {
  if (!value) return ""
  return new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })
}

function timeAgo(value) {
  const s = Math.max(0, (Date.now() - new Date(value).getTime()) / 1000)
  if (s < 60) return "just now"
  if (s < 3600) return Math.floor(s / 60) + " min ago"
  if (s < 86400) return Math.floor(s / 3600) + " h ago"
  const days = Math.floor(s / 86400)
  if (days < 30) return days === 1 ? "yesterday" : days + " days ago"
  return fmtDate(value)
}

function options(list, selected) {
  return list.map(v => `<option${v === selected ? " selected" : ""}>${esc(v)}</option>`).join("")
}

const ICONS = {
  leaf: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-14 14zM5 19l7-7"/>',
  scan: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><path d="M9 16c0-5 2-8 7-8 0 5-2 8-7 8zM9 16l3-3"/>',
  file: '<path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7"/>',
  book: '<path d="M4 5h7a2 2 0 0 1 2 2v12a2 2 0 0 0-2-2H4zM20 5h-5a2 2 0 0 0-2 2v12a2 2 0 0 1 2-2h5z"/>',
  cal: '<path d="M4 6h16v14H4zM4 10h16M8 3v4M16 3v4"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l2 2H4zM10 21h4"/>',
  calc: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  next: '<path d="M9 6l6 6-6 6"/>',
  check: '<path d="M5 12l5 5 9-10"/>',
  shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  cloud: '<path d="M7 18h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 18z"/>',
  rain: '<path d="M7 14h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.5 3.5 0 0 0 7 14zM9 17l-1 3M13 17l-1 3M17 17l-1 3"/>',
  fog: '<path d="M7 10h10a4 4 0 0 0-8-2M4 14h16M6 18h12"/>',
}
function icon(name, size = 22) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`
}

// ---------- States: loading, error, empty, toast ----------
const loadingHtml = (label = "Loading…") => `<div class="state" role="status"><span class="spinner" aria-hidden="true"></span>${esc(label)}</div>`
const errorHtml = message => `<div class="state error" role="alert">${esc(message)}</div>`
const emptyHtml = message => `<div class="state empty">${esc(message)}</div>`

function toast(message) {
  let el = $("#toast")
  if (!el) {
    el = document.createElement("div")
    el.id = "toast"
    el.className = "toast"
    el.setAttribute("role", "status")
    document.body.appendChild(el)
  }
  el.textContent = message
  el.classList.add("show")
  clearTimeout(el._timer)
  el._timer = setTimeout(() => el.classList.remove("show"), 3200)
}

/** Turn a Supabase error into a sentence a farmer can understand. */
function friendlyError(error) {
  const msg = (error && (error.message || String(error))) || "Something went wrong."
  if (/row-level security|permission denied/i.test(msg)) return "You do not have permission to do this."
  if (/Invalid login credentials/i.test(msg)) return "The mobile number or password is wrong."
  if (/already registered|already been registered|duplicate key.*mobile/i.test(msg)) return "This mobile number is already registered. Sign in instead."
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return "Could not reach the server. Check your internet connection and try again."
  if (/Database error saving new user/i.test(msg)) return "The account could not be created. Check the details and try again."
  if (/Email not confirmed/i.test(msg)) return "This account is not confirmed. In Supabase, turn off \"Confirm email\" (see DEPLOY.md)."
  if (/JWT|token/i.test(msg)) return "Your sign-in has expired. Please sign in again."
  return msg
}

/** Run a Supabase call and throw a friendly error if it failed. */
async function must(promise) {
  const { data, error } = await promise
  if (error) throw new Error(friendlyError(error))
  return data
}

/** Disable a form's buttons while it is busy, and show any error under it. */
async function busy(form, work) {
  const buttons = $$("button", form)
  const errorBox = $(".form-error", form)
  if (errorBox) errorBox.textContent = ""
  buttons.forEach(b => (b.disabled = true))
  try {
    return await work()
  } catch (e) {
    const text = e && e.message ? e.message : friendlyError(e)
    if (errorBox) errorBox.textContent = text
    else toast(text)
  } finally {
    buttons.forEach(b => (b.disabled = false))
  }
}

/** Names of users, for showing who wrote a report or a forum post. Never includes mobile numbers. */
async function loadNames(ids) {
  const unique = [...new Set(ids.filter(Boolean))]
  if (!unique.length) return {}
  const rows = await must(db.from("profile_names").select("id, name, role, district").in("id", unique))
  return Object.fromEntries(rows.map(r => [r.id, r]))
}

// ---------- Report status chips and photos ----------
const STATUS_CHIP = { "Submitted": "blue", "Under review": "amber", "More information needed": "red", "Answered": "green", "Closed": "" }
const statusChip = status => `<span class="chip ${STATUS_CHIP[status] || ""}">${esc(status)}</span>`
const safePhoto = src => (typeof src === "string" && src.startsWith("data:image/") ? src : "")

// ---------- Rows and cards used on several pages ----------
function reportRow(r, names) {
  const who = names && names[r.farmer_id] ? " · " + esc(names[r.farmer_id].name) : ""
  return `<a class="row" href="report.html?id=${r.id}">
    <span class="thumb">${icon("file")}</span>
    <span class="row-main"><strong>${esc(r.crop)}: ${esc(r.problem_type)}</strong>
      <small>KS-${r.id} · ${timeAgo(r.created_at)}${who}</small></span>
    ${statusChip(r.status)}</a>`
}

function alertCard(a) {
  return `<div class="warn"><span class="label">${esc(a.alert_type)} · ${esc(a.district)}</span>
    <strong>${esc(a.title)}</strong><span class="pre">${esc(a.advice)}</span>
    <small class="hint">Valid until ${fmtDate(a.valid_until)}</small></div>`
}

function outbreakCard(o) {
  return `<a class="warn" href="alerts.html?district=${encodeURIComponent(o.district)}">
    <span class="label">Outbreak warning · ${esc(o.district)}</span>
    <strong>${esc(o.disease)} (${esc(o.crop)}): ${o.cases} cases found by KrishiSheba scans in the last 7 days</strong>
    <span>Check your ${esc(o.crop.toLowerCase())} field today. Last case ${timeAgo(o.last_case)}.</span></a>`
}

// ---------- Signed-in user ----------
let currentProfile = null
let signingOut = false

async function loadProfile() {
  if (!db) return null
  const { data: { session } } = await db.auth.getSession()
  if (!session) return null
  const { data, error } = await db.from("profiles").select("*").eq("id", session.user.id).maybeSingle()
  if (error || !data) return null
  return data
}

async function signOut(message) {
  signingOut = true
  if (db) {
    try { await db.rpc("log_event", { p_event: "logout" }) } catch (e) { /* not important */ }
    await db.auth.signOut()
  }
  if (message) sessionStorage.setItem("ks-notice", message)
  location.href = "login.html"
}

function renderHeader(profile) {
  const role = profile ? profile.role : "guest"
  const here = location.pathname.split("/").pop() || "index.html"
  const links = MENUS[role].map(([href, label]) => {
    const active = here === href || here === href.replace(".html", "")
    return `<a class="navlink${active ? " active" : ""}" href="${href}"${active ? ' aria-current="page"' : ""}>${esc(label)}</a>`
  }).join("")
  const auth = profile
    ? `<a class="who" href="account.html" title="My account"><strong>${esc(profile.name)}</strong><small>${ROLE_NAME[profile.role]}</small></a>
       <button class="btn btn-quiet btn-sm" type="button" id="sign-out">Sign out</button>`
    : `<a class="btn btn-quiet btn-sm" href="login.html">Sign in</a><a class="btn btn-primary btn-sm" href="register.html">Register</a>`
  $("#site-header").innerHTML = `
    <div class="container bar">
      <a class="brand" href="${profile ? HOME[profile.role] : "index.html"}"><span class="logo">${icon("leaf")}</span>KrishiSheba</a>
      <nav class="links" aria-label="Main">${links}</nav>
      <div class="auth">${auth}</div>
    </div>`
  const out = $("#sign-out")
  if (out) out.addEventListener("click", () => signOut("You are signed out."))
}

/**
 * Start a page.
 *   access: "public"  - anyone
 *           "user"    - any signed-in user
 *           ["farmer", "officer", ...] - only these roles
 *           "guest"   - only people who are NOT signed in (login and register pages)
 * The page content (#page) stays hidden until the check passes, so nobody sees
 * content they are not allowed to see, even for a moment.
 */
async function startPage(access, run) {
  const page = $("#page")
  const loading = $("#page-loading")
  try {
    await connectSupabase()
  } catch (e) {
    renderHeader(null)
    loading.outerHTML = errorHtml(e.message)
    return
  }
  let profile = null
  try {
    profile = await loadProfile()
  } catch (e) {
    profile = null
  }
  if (profile && profile.banned) {
    await db.auth.signOut()
    sessionStorage.setItem("ks-notice", "Your account has been blocked" + (profile.ban_reason ? ": " + profile.ban_reason : "."))
    location.replace("login.html")
    return
  }
  if (profile && !profile.approved) {
    await db.auth.signOut()
    sessionStorage.setItem("ks-notice", "Your officer account is waiting for an administrator's approval.")
    location.replace("login.html")
    return
  }
  currentProfile = profile
  renderHeader(profile)

  if (access === "guest" && profile) {
    location.replace(HOME[profile.role])
    return
  }
  if (access !== "public" && access !== "guest" && !profile) {
    location.replace("login.html?next=" + encodeURIComponent(location.pathname.split("/").pop() + location.search))
    return
  }
  if (Array.isArray(access) && !access.includes(profile.role)) {
    loading.outerHTML = `<div class="state error" role="alert">This page is not available for your account.
      <a class="btn btn-quiet btn-sm" href="${HOME[profile.role]}">Go to my home page</a></div>`
    return
  }

  // If the session ends in another tab (or an admin revokes it), go back to sign-in.
  db.auth.onAuthStateChange(event => {
    if (event === "SIGNED_OUT" && profile && !signingOut) location.replace("login.html")
  })

  loading.remove()
  page.hidden = false
  try {
    await run(profile)
  } catch (e) {
    page.insertAdjacentHTML("afterbegin", errorHtml(e.message || "Something went wrong."))
  }
}

// ---------- CSV export (admin) ----------
function downloadCsv(filename, rows, columns) {
  // A cell starting with = + - @ could run as a formula in Excel, so it gets a leading quote.
  const cell = value => {
    let s = String(value ?? "")
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s
    return '"' + s.replace(/"/g, '""') + '"'
  }
  const lines = [columns.map(c => cell(c[1])).join(",")]
  for (const row of rows) lines.push(columns.map(c => cell(typeof c[0] === "function" ? c[0](row) : row[c[0]])).join(","))
  const blob = new Blob(["﻿" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" })
  const a = document.createElement("a")
  a.href = URL.createObjectURL(blob)
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
