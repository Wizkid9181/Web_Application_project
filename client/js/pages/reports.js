// Report list: farmers see their own and their groups' reports, officers see their district's
// queue, admins see everything. The database's security rules decide which rows come back.
startPage(["farmer", "officer", "admin"], async profile => {
  const statusSel = $("#status"), scopeSel = $("#scope"), search = $("#search")
  statusSel.insertAdjacentHTML("beforeend", options(STATUSES))
  if (profile.role === "farmer") {
    $("#new-report").hidden = false
    $("#subtitle").textContent = "Send a crop problem to an agricultural officer in your district and follow the answer here."
    $("#scope-field").hidden = false
    scopeSel.innerHTML = `<option value="all">My reports and group reports</option><option value="mine">Only my reports</option>`
  } else if (profile.role === "officer") {
    $("#title").textContent = "Report queue"
    $("#subtitle").textContent = "Problems sent by farmers in " + profile.district + ". Start with new reports."
    $("#scope-field").hidden = false
    scopeSel.innerHTML = `<option value="all">All reports in my district</option><option value="new">New, not yet taken</option><option value="mine">Handled by me</option>`
  } else {
    $("#title").textContent = "All reports"
    $("#subtitle").textContent = "Every report in the system. Use the admin dashboard to delete reports."
  }

  let all = [], names = {}
  async function load() {
    $("#list").innerHTML = loadingHtml()
    all = await must(db.from("reports").select("id, crop, problem_type, description, status, created_at, farmer_id, officer_id, group_id, district")
      .order("created_at", { ascending: false }).limit(500))
    names = await loadNames(all.map(r => r.farmer_id))
    render()
  }

  function render() {
    const q = search.value.trim().toLowerCase()
    const rows = all.filter(r =>
      (!statusSel.value || r.status === statusSel.value) &&
      (scopeSel.value !== "mine" || (profile.role === "farmer" ? r.farmer_id === profile.id : r.officer_id === profile.id)) &&
      (scopeSel.value !== "new" || r.status === "Submitted") &&
      (!q || (r.crop + " " + r.description + " KS-" + r.id).toLowerCase().includes(q)))
    $("#list").innerHTML = rows.length
      ? rows.map(r => reportRow(r, profile.role === "farmer" && r.farmer_id === profile.id ? null : names)).join("")
      : emptyHtml(all.length ? "No reports match these filters." : profile.role === "farmer" ? "You have not sent any reports yet." : "No reports yet.")
  }

  ;[statusSel, scopeSel].forEach(s => s.addEventListener("change", render))
  search.addEventListener("input", render)
  await load()
})
