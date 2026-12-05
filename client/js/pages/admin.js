// Admin dashboard. Every action here is checked again in the database (admin_* functions and
// security rules in supabase/setup.sql), so a non-admin cannot do any of it even by hand.
const PAGE_SIZE = 20

startPage(["admin"], async profile => {
  const body = $("#tab-body")
  const tabs = { overview, users, approvals, reports, activity }

  function open(name) {
    if (!tabs[name]) name = "overview"
    $$(".tab").forEach(t => { t.classList.toggle("active", t.dataset.tab === name); t.setAttribute("aria-selected", String(t.dataset.tab === name)) })
    history.replaceState(null, "", "#" + name)
    body.innerHTML = loadingHtml()
    tabs[name]().catch(e => (body.innerHTML = errorHtml(e.message)))
  }
  $$(".tab").forEach(t => t.addEventListener("click", () => open(t.dataset.tab)))

  // ---------- Overview ----------
  async function overview() {
    const s = await must(db.rpc("admin_stats"))
    const outbreaks = await must(db.rpc("get_outbreaks", { p_district: null }))
    const byStatus = STATUSES.map(st => [st, (s.reports_by_status || {})[st] || 0])
    const max = Math.max(1, ...byStatus.map(([, n]) => n))
    body.innerHTML = `
      <div class="tiles">
        <div class="tile"><span>Users</span><b>${s.users}</b><small>${s.farmers} farmers · ${s.officers} officers · ${s.admins} admins</small></div>
        <div class="tile"><span>Waiting for approval</span><b>${s.pending_officers}</b><small>officer accounts</small></div>
        <div class="tile"><span>Blocked users</span><b>${s.banned}</b></div>
        <div class="tile"><span>Reports</span><b>${s.reports}</b></div>
        <div class="tile"><span>Leaf scans (7 days)</span><b>${s.scans_7_days}</b><small>${s.outbreaks} active outbreak${s.outbreaks === 1 ? "" : "s"}</small></div>
        <div class="tile"><span>Forum questions</span><b>${s.forum_posts}</b><small>${s.groups} farmer groups</small></div>
      </div>
      <div class="cols even">
        <section class="card"><h2>Reports by status</h2>
          ${byStatus.map(([st, n]) => `<div class="bar-row"><span>${esc(st)}</span><span class="bar-track"><span class="bar-fill" style="width:${(n / max) * 100}%"></span></span><b>${n}</b></div>`).join("")}
        </section>
        <section class="card"><h2>Active outbreaks</h2>
          <div class="list">${outbreaks.map(outbreakCard).join("") || emptyHtml("No outbreaks in the last 7 days.")}</div>
        </section>
      </div>`
    $("#pending-count").innerHTML = s.pending_officers ? `<span class="chip red">${s.pending_officers}</span>` : ""
  }

  // ---------- Users ----------
  const userFilters = { q: "", role: "", status: "", page: 0 }
  async function users() {
    body.innerHTML = `
      <div class="filters">
        <div class="field grow"><label for="u-q">Search</label><input id="u-q" type="search" placeholder="Name or mobile number" value="${esc(userFilters.q)}"></div>
        <div class="field"><label for="u-role">Role</label><select id="u-role"><option value="">All roles</option><option value="farmer">Farmer</option><option value="officer">Officer</option><option value="admin">Admin</option></select></div>
        <div class="field"><label for="u-status">Status</label><select id="u-status"><option value="">Any</option><option value="active">Active</option><option value="banned">Blocked</option><option value="pending">Waiting for approval</option></select></div>
        <button class="btn btn-quiet" id="u-export">${icon("download", 18)} Export CSV</button>
      </div>
      <div id="u-list"></div>`
    $("#u-role").value = userFilters.role
    $("#u-status").value = userFilters.status
    let timer
    $("#u-q").addEventListener("input", e => { clearTimeout(timer); timer = setTimeout(() => { userFilters.q = e.target.value.trim(); userFilters.page = 0; loadUsers() }, 300) })
    $("#u-role").addEventListener("change", e => { userFilters.role = e.target.value; userFilters.page = 0; loadUsers() })
    $("#u-status").addEventListener("change", e => { userFilters.status = e.target.value; userFilters.page = 0; loadUsers() })
    $("#u-export").addEventListener("click", async () => {
      const { data } = await userQuery().range(0, 4999)
      downloadCsv("krishisheba-users.csv", data || [], [["name", "Name"], ["mobile", "Mobile"], ["role", "Role"], ["district", "District"], ["upazila", "Upazila"],
        [u => (u.banned ? "Blocked" : u.approved ? "Active" : "Waiting"), "Status"], ["ban_reason", "Block reason"], [u => fmtDate(u.created_at), "Registered"]])
    })
    await loadUsers()
  }

  function userQuery() {
    let q = db.from("profiles").select("*", { count: "exact" }).order("created_at", { ascending: false })
    // Remove characters that have a meaning in Supabase filters
    const term = userFilters.q.replace(/[%,()*\\]/g, "")
    if (term) q = q.or(`name.ilike.%${term}%,mobile.ilike.%${term}%`)
    if (userFilters.role) q = q.eq("role", userFilters.role)
    if (userFilters.status === "banned") q = q.eq("banned", true)
    if (userFilters.status === "active") q = q.eq("banned", false).eq("approved", true)
    if (userFilters.status === "pending") q = q.eq("approved", false).eq("banned", false)
    return q
  }

  async function loadUsers() {
    const list = $("#u-list")
    list.innerHTML = loadingHtml()
    const from = userFilters.page * PAGE_SIZE
    const { data, count, error } = await userQuery().range(from, from + PAGE_SIZE - 1)
    if (error) { list.innerHTML = errorHtml(friendlyError(error)); return }
    if (!data.length) { list.innerHTML = emptyHtml("No users match these filters."); return }
    list.innerHTML = `
      <div class="scroll-x"><table>
        <thead><tr><th>Name</th><th>Mobile</th><th>District</th><th>Role</th><th>Status</th><th>Actions</th></tr></thead>
        <tbody>${data.map(u => {
          const self = u.id === profile.id
          const status = u.banned ? `<span class="chip red" title="${esc(u.ban_reason || "")}">Blocked</span>` : u.approved ? '<span class="chip green">Active</span>' : '<span class="chip amber">Waiting</span>'
          return `<tr data-user="${u.id}" data-name="${esc(u.name)}">
            <td><strong>${esc(u.name)}</strong>${self ? ' <span class="chip">You</span>' : ""}${u.ban_reason ? `<br><small class="hint">${esc(u.ban_reason)}</small>` : ""}</td>
            <td>${esc(u.mobile)}</td><td>${esc(u.district)}</td>
            <td>${self ? ROLE_NAME[u.role] : `<select data-role aria-label="Role of ${esc(u.name)}">${["farmer", "officer", "admin"].map(r => `<option value="${r}"${r === u.role ? " selected" : ""}>${ROLE_NAME[r]}</option>`).join("")}</select>`}</td>
            <td>${status}</td>
            <td>${self || u.role === "admin" ? "" : `<span class="btn-row">
              ${u.banned ? `<button class="link" data-unban>Unblock</button>` : `<button class="link danger" data-ban>Block</button>`}
              <button class="link" data-reset>Reset password</button>
              <button class="link danger" data-delete>Delete</button></span>`}</td>
          </tr>`
        }).join("")}</tbody>
      </table></div>
      <div class="pager"><span class="hint">Showing ${from + 1}–${from + data.length} of ${count}</span>
        <div class="btn-row"><button class="btn btn-quiet btn-sm" id="prev"${userFilters.page === 0 ? " disabled" : ""}>Previous</button>
        <button class="btn btn-quiet btn-sm" id="next"${from + data.length >= count ? " disabled" : ""}>Next</button></div></div>`
    $("#prev").addEventListener("click", () => { userFilters.page--; loadUsers() })
    $("#next").addEventListener("click", () => { userFilters.page++; loadUsers() })
    $$("[data-role]", list).forEach(sel => sel.addEventListener("change", async () => {
      const row = sel.closest("tr")
      if (!confirm(`Change ${row.dataset.name}'s role to ${ROLE_NAME[sel.value]}?`)) { loadUsers(); return }
      try { await must(db.rpc("admin_set_role", { p_user: row.dataset.user, p_role: sel.value })); toast("Role changed.") } catch (e) { toast(e.message) }
      loadUsers()
    }))
    $$("[data-ban]", list).forEach(b => b.addEventListener("click", async () => {
      const row = b.closest("tr")
      const reason = prompt(`Why are you blocking ${row.dataset.name}? The user will see this reason.`)
      if (reason === null) return
      try { await must(db.rpc("admin_ban", { p_user: row.dataset.user, p_reason: reason })); toast("User blocked. They are signed out on their next action.") } catch (e) { toast(e.message) }
      loadUsers()
    }))
    // These two need the secret service role key, so they go through our server (/api/admin/...)
    $$("[data-reset]", list).forEach(b => b.addEventListener("click", async () => {
      const row = b.closest("tr")
      const password = prompt(`New password for ${row.dataset.name} (at least 8 characters, with a letter and a number). Give it to them in person or by phone.`)
      if (password === null) return
      try { toast((await api("admin/reset-password", { userId: row.dataset.user, password })).message) } catch (e) { toast(e.message) }
    }))
    $$("[data-delete]", list).forEach(b => b.addEventListener("click", async () => {
      const row = b.closest("tr")
      if (!confirm(`Delete ${row.dataset.name}'s account and all their reports, scans and forum posts? This cannot be undone.`)) return
      try { toast((await api("admin/delete-user", { userId: row.dataset.user })).message) } catch (e) { toast(e.message) }
      loadUsers()
    }))
    $$("[data-unban]", list).forEach(b => b.addEventListener("click", async () => {
      try { await must(db.rpc("admin_unban", { p_user: b.closest("tr").dataset.user })); toast("User unblocked.") } catch (e) { toast(e.message) }
      loadUsers()
    }))
  }

  // ---------- Officer approvals ----------
  async function approvals() {
    const rows = await must(db.from("profiles").select("*").eq("role", "officer").eq("approved", false).eq("banned", false).order("created_at"))
    body.innerHTML = rows.length ? `<div class="list">${rows.map(u => `
      <div class="row" data-user="${u.id}"><span class="thumb">${icon("shield")}</span>
        <span class="row-main"><strong>${esc(u.name)}</strong>
          <small>Employee ID ${esc(u.employee_id)} · ${esc(u.office || "No office given")} · ${esc(u.district)} · ${esc(u.mobile)} · registered ${timeAgo(u.created_at)}</small></span>
        <span class="btn-row"><button class="btn btn-primary btn-sm" data-approve="true">Approve</button><button class="btn btn-quiet btn-sm" data-approve="false">Reject</button></span>
      </div>`).join("")}</div>
      <p class="hint">Check the employee ID with the Department of Agricultural Extension before approving.</p>`
      : emptyHtml("No officer accounts are waiting for approval.")
    $$("[data-approve]", body).forEach(b => b.addEventListener("click", async () => {
      const yes = b.dataset.approve === "true"
      if (!yes && !confirm("Reject this officer account? The person will not be able to sign in.")) return
      try { await must(db.rpc("admin_approve_officer", { p_user: b.closest("[data-user]").dataset.user, p_approve: yes })); toast(yes ? "Officer approved." : "Officer rejected.") }
      catch (e) { toast(e.message) }
      approvals()
      $("#pending-count").innerHTML = ""
    }))
  }

  // ---------- Reports moderation ----------
  async function reports() {
    const rows = await must(db.from("reports").select("id, crop, problem_type, status, district, created_at, farmer_id, description").order("created_at", { ascending: false }).limit(500))
    const names = await loadNames(rows.map(r => r.farmer_id))
    body.innerHTML = `
      <div class="filters">
        <div class="field"><label for="r-status">Status</label><select id="r-status"><option value="">All</option>${options(STATUSES)}</select></div>
        <div class="field"><label for="r-district">District</label><select id="r-district"><option value="">All</option>${options(DISTRICTS)}</select></div>
        <button class="btn btn-quiet" id="r-export">${icon("download", 18)} Export CSV</button>
      </div>
      <div class="bulkbar" id="bulk" hidden><span id="bulk-count"></span><button class="btn btn-danger btn-sm" id="bulk-delete">Delete selected</button></div>
      <div id="r-list"></div>`
    const filtered = () => rows.filter(r => (!$("#r-status").value || r.status === $("#r-status").value) && (!$("#r-district").value || r.district === $("#r-district").value))
    const render = () => {
      const list = filtered()
      $("#r-list").innerHTML = list.length ? `<div class="scroll-x"><table>
        <thead><tr><th><input type="checkbox" id="all" aria-label="Select all"></th><th>Report</th><th>Farmer</th><th>District</th><th>Status</th><th>Sent</th></tr></thead>
        <tbody>${list.map(r => `<tr><td><input type="checkbox" data-id="${r.id}" aria-label="Select KS-${r.id}"></td>
          <td><a href="report.html?id=${r.id}">KS-${r.id}</a> ${esc(r.crop)}: ${esc(r.problem_type)}</td>
          <td>${esc(names[r.farmer_id] ? names[r.farmer_id].name : "")}</td><td>${esc(r.district)}</td><td>${statusChip(r.status)}</td><td>${fmtDate(r.created_at)}</td></tr>`).join("")}</tbody>
        </table></div>` : emptyHtml("No reports match these filters.")
      const updateBulk = () => {
        const n = $$("[data-id]:checked").length
        $("#bulk").hidden = n === 0
        $("#bulk-count").textContent = n + " selected"
      }
      const all = $("#all")
      if (all) all.addEventListener("change", () => { $$("[data-id]").forEach(c => (c.checked = all.checked)); updateBulk() })
      $$("[data-id]").forEach(c => c.addEventListener("change", updateBulk))
      updateBulk()
    }
    $("#r-status").addEventListener("change", render)
    $("#r-district").addEventListener("change", render)
    $("#r-export").addEventListener("click", () => downloadCsv("krishisheba-reports.csv", filtered(), [[r => "KS-" + r.id, "Report"], ["crop", "Crop"], ["problem_type", "Type"],
      [r => (names[r.farmer_id] || {}).name, "Farmer"], ["district", "District"], ["status", "Status"], ["description", "Description"], [r => fmtDate(r.created_at), "Sent"]]))
    $("#bulk-delete").addEventListener("click", async () => {
      const ids = $$("[data-id]:checked").map(c => Number(c.dataset.id))
      if (!confirm(`Delete ${ids.length} report${ids.length === 1 ? "" : "s"}? This cannot be undone.`)) return
      try { await must(db.from("reports").delete().in("id", ids)); toast("Reports deleted."); reports() } catch (e) { toast(e.message) }
    })
    render()
  }

  // ---------- Activity log ----------
  const actFilters = { event: "", page: 0 }
  async function activity() {
    const from = actFilters.page * PAGE_SIZE
    let q = db.from("activity").select("*", { count: "exact" }).order("created_at", { ascending: false })
    if (actFilters.event) q = q.eq("event", actFilters.event)
    const { data, count, error } = await q.range(from, from + PAGE_SIZE - 1)
    if (error) throw new Error(friendlyError(error))
    const names = await loadNames(data.map(a => a.user_id))
    const events = ["signup", "login", "logout", "password_change", "password_reset", "user_delete", "role_change", "ban", "unban", "officer_approve", "officer_reject",
      "report_review", "report_question", "report_answer", "group_create", "group_add_member", "group_remove_member", "answer_verify"]
    body.innerHTML = `
      <div class="filters">
        <div class="field"><label for="a-event">Event</label><select id="a-event"><option value="">All events</option>${options(events, actFilters.event)}</select></div>
        <button class="btn btn-quiet" id="a-export">${icon("download", 18)} Export CSV</button>
      </div>
      ${data.length ? `<div class="scroll-x"><table><thead><tr><th>Time</th><th>User</th><th>Event</th><th>Detail</th></tr></thead>
        <tbody>${data.map(a => `<tr><td>${fmtDateTime(a.created_at)}</td><td>${esc(names[a.user_id] ? names[a.user_id].name : "—")}</td>
          <td><span class="chip">${esc(a.event)}</span></td><td>${esc(a.detail || "")}</td></tr>`).join("")}</tbody></table></div>
        <div class="pager"><span class="hint">Showing ${from + 1}–${from + data.length} of ${count}</span>
          <div class="btn-row"><button class="btn btn-quiet btn-sm" id="a-prev"${actFilters.page === 0 ? " disabled" : ""}>Previous</button>
          <button class="btn btn-quiet btn-sm" id="a-next"${from + data.length >= count ? " disabled" : ""}>Next</button></div></div>`
        : emptyHtml("No activity recorded yet.")}`
    $("#a-event").addEventListener("change", e => { actFilters.event = e.target.value; actFilters.page = 0; activity() })
    const prev = $("#a-prev"), next = $("#a-next")
    if (prev) prev.addEventListener("click", () => { actFilters.page--; activity() })
    if (next) next.addEventListener("click", () => { actFilters.page++; activity() })
    $("#a-export").addEventListener("click", async () => {
      let all = db.from("activity").select("*").order("created_at", { ascending: false }).limit(5000)
      if (actFilters.event) all = all.eq("event", actFilters.event)
      const rows = await must(all)
      const n = await loadNames(rows.map(a => a.user_id))
      downloadCsv("krishisheba-activity.csv", rows, [[a => new Date(a.created_at).toISOString(), "Time"], [a => (n[a.user_id] || {}).name, "User"], ["event", "Event"], ["detail", "Detail"]])
    })
  }

  open(location.hash.slice(1))
})
