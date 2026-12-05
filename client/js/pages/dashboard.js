// Farmer dashboard
startPage(["farmer"], async profile => {
  $("#greeting").textContent = "Welcome, " + profile.name.split(" ")[0]
  $("#place").textContent = [profile.upazila, profile.district].filter(Boolean).join(", ")
  $("#recent-reports").innerHTML = loadingHtml()
  $("#my-alerts").innerHTML = loadingHtml()

  const today = new Date().toISOString().slice(0, 10)
  const [reports, alerts, outbreaks] = await Promise.all([
    must(db.from("reports").select("id, crop, problem_type, status, created_at, farmer_id").eq("farmer_id", profile.id).order("created_at", { ascending: false })),
    must(db.from("alerts").select("*").eq("district", profile.district).gte("valid_until", today).order("created_at", { ascending: false }).limit(4)),
    must(db.rpc("get_outbreaks", { p_district: profile.district })),
  ])

  $("#outbreak-warnings").innerHTML = outbreaks.map(outbreakCard).join("")
  const count = s => reports.filter(r => s.includes(r.status)).length
  $("#tiles").innerHTML = `
    <div class="tile"><span>My reports</span><b>${reports.length}</b></div>
    <div class="tile"><span>Waiting for an officer</span><b>${count(["Submitted", "Under review"])}</b></div>
    <div class="tile"><span>Officer needs my answer</span><b>${count(["More information needed"])}</b></div>
    <div class="tile"><span>Answered</span><b>${count(["Answered", "Closed"])}</b></div>`
  $("#recent-reports").innerHTML = reports.length
    ? reports.slice(0, 5).map(r => reportRow(r)).join("")
    : emptyHtml("No reports yet. Scan a leaf or ask an expert when a crop has a problem.")
  $("#my-alerts").innerHTML = alerts.length ? alerts.map(alertCard).join("") : emptyHtml("No active alerts for " + profile.district + ".")
})
